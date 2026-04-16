import { spawn } from "node-pty";
import { randomBytes } from "node:crypto";
import { chmodSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import type { WebSocket } from "ws";
import type { AstronautState, WorkspaceMode } from "@apollo/core";
import type { AstronautSession } from "./types.js";
import type { CommsManager } from "./commsMessaging.js";
import { createStateTracker, feedOutput, detectState } from "./agentStateDetection.js";
import { broadcastMessage, sendMessage } from "./protocol.js";
import { loadMissionRegistry, persistMissionRegistry } from "./registry.js";
import {
	ASTRONAUT_ID_PREFIX,
	BOOTSTRAP_COMMAND,
	IDLE_GRACE_MS,
	SCROLLBACK_MAX_BYTES,
	STATE_POLL_INTERVAL_MS,
} from "./constants.js";

const BRACKETED_PASTE_START = "\x1b[200~";
const BRACKETED_PASTE_END = "\x1b[201~";
const INITIAL_PROMPT_DELAY_MS = 4_000;
const INITIAL_PROMPT_SUBMIT_DELAY_MS = 200;

/**
 * Ensure the node-pty spawn-helper binary is executable.
 * Matches Octogent's ensureNodePtySpawnHelperExecutable().
 * pnpm sometimes installs prebuilt binaries without +x.
 */
function ensureSpawnHelperExecutable(): void {
	try {
		const require_ = createRequire(import.meta.url);
		const nodePtyPath = dirname(require_.resolve("node-pty/package.json"));
		const arch = process.arch;
		const platform = process.platform;
		const helperPath = join(nodePtyPath, "prebuilds", `${platform}-${arch}`, "spawn-helper");
		const st = statSync(helperPath);
		if (!(st.mode & 0o111)) {
			chmodSync(helperPath, st.mode | 0o755);
		}
	} catch {
		// Best-effort — if we can't find or fix it, the spawn call will give a clear error
	}
}

let commsManager: CommsManager | null = null;

export function setCommsManager(comms: CommsManager): void {
	commsManager = comms;
}

const sessions = new Map<string, AstronautSession>();

export function getAllSessions(): Map<string, AstronautSession> {
	return sessions;
}

export function getSession(astronautId: string): AstronautSession | undefined {
	return sessions.get(astronautId);
}

function generateId(): string {
	return ASTRONAUT_ID_PREFIX + randomBytes(4).toString("hex");
}

/**
 * Resolve the user's interactive shell, matching Octogent's getShellLaunch().
 * Spawns the user's shell (not claude directly) so PATH, aliases, etc. are available.
 */
function getShellLaunch(): { command: string; args: string[] } {
	if (process.platform === "win32") {
		return { command: process.env.ComSpec ?? "cmd.exe", args: [] };
	}
	const shell = process.env.SHELL?.trim();
	if (shell && shell.length > 0) {
		return { command: shell, args: ["-i"] };
	}
	return { command: "/bin/bash", args: ["-i"] };
}

export function createAstronautSession(options: {
	missionId: string;
	displayName: string;
	workspaceMode: WorkspaceMode;
	cwd: string;
	initialPrompt?: string;
	parentAstronautId?: string;
	assignedTodoIndex?: number;
	workspaceCwd?: string;
}): AstronautSession {
	const astronautId = generateId();
	const { missionId, displayName, workspaceMode, cwd, initialPrompt } = options;

	// Step 1: Spawn the user's interactive shell (NOT claude directly).
	// Claude will be bootstrapped into the shell when a WebSocket connects.
	ensureSpawnHelperExecutable();
	const shellLaunch = getShellLaunch();
	let pty;
	try {
		pty = spawn(shellLaunch.command, shellLaunch.args, {
			name: "xterm-256color",
			cols: 120,
			rows: 30,
			cwd,
			env: { ...process.env, TERM: "xterm-256color", APOLLO_SESSION_ID: astronautId },
		});
	} catch (error) {
		throw new Error(
			`Failed to spawn shell (${shellLaunch.command}): ${error instanceof Error ? error.message : String(error)}`,
		);
	}

	const session: AstronautSession = {
		astronautId,
		missionId,
		displayName,
		pty,
		wsClients: new Set(),
		stateTracker: createStateTracker(),
		scrollback: "",
		workspaceMode,
		createdAt: new Date().toISOString(),
		parentAstronautId: options.parentAstronautId,
		assignedTodoIndex: options.assignedTodoIndex,
		workspaceCwd: options.workspaceCwd,
	};

	// Track bootstrap state
	let isBootstrapCommandSent = false;
	let isInitialPromptSent = false;

	// Expose bootstrap function for use when WebSocket connects
	(session as any)._bootstrap = () => {
		if (isBootstrapCommandSent) return;
		isBootstrapCommandSent = true;

		// Step 2: Write the claude command into the shell
		session.pty.write(`${BOOTSTRAP_COMMAND}\r`);

		// Step 3: After claude boots, inject initial prompt if provided
		if (initialPrompt && !isInitialPromptSent) {
			setTimeout(() => {
				if (isInitialPromptSent) return;
				isInitialPromptSent = true;
				session.pty.write(`${BRACKETED_PASTE_START}${initialPrompt}${BRACKETED_PASTE_END}`);
				setTimeout(() => {
					session.pty.write("\r");
				}, INITIAL_PROMPT_SUBMIT_DELAY_MS);
			}, INITIAL_PROMPT_DELAY_MS);
		}
	};

	pty.onData((data) => {
		feedOutput(session.stateTracker, data);
		session.scrollback += data;
		if (session.scrollback.length > SCROLLBACK_MAX_BYTES) {
			session.scrollback = session.scrollback.slice(-SCROLLBACK_MAX_BYTES);
		}
		broadcastMessage(session, { type: "output", data });
	});

	pty.onExit(() => {
		session.stateTracker.currentState = "docked";
		broadcastMessage(session, { type: "state", state: "docked" });
	});

	let lastState: AstronautState = "standby";
	setInterval(() => {
		const state = detectState(session.stateTracker);
		if (state !== lastState) {
			// Deliver queued comms when astronaut goes idle
			if (state === "standby" && commsManager) {
				const messages = commsManager.drainReady(astronautId);
				if (messages.length > 0) {
					const composed = messages
						.map(m => commsManager!.formatForInjection(m))
						.join("\n");
					session.pty.write(`${BRACKETED_PASTE_START}${composed}${BRACKETED_PASTE_END}\r`);
				}
			}
			lastState = state;
			broadcastMessage(session, { type: "state", state });
		}
	}, STATE_POLL_INTERVAL_MS);

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	const resetIdleTimer = () => {
		if (idleTimer) clearTimeout(idleTimer);
		idleTimer = setTimeout(() => {
			if (session.stateTracker.currentState === "standby") {
				destroySession(astronautId);
			}
		}, IDLE_GRACE_MS);
	};
	pty.onData(() => resetIdleTimer());
	resetIdleTimer();

	sessions.set(astronautId, session);

	// Persist astronaut to mission registry
	if (options.workspaceCwd) {
		const reg = loadMissionRegistry(options.workspaceCwd);
		reg.astronauts[astronautId] = {
			astronautId,
			missionId,
			displayName,
			workspaceMode,
			createdAt: session.createdAt,
			parentAstronautId: options.parentAstronautId,
			assignedTodoIndex: options.assignedTodoIndex,
		};
		persistMissionRegistry(options.workspaceCwd, reg);
	}

	return session;
}

export function destroySession(astronautId: string): void {
	const session = sessions.get(astronautId);
	if (!session) return;
	try { session.pty.kill(); } catch {}
	for (const ws of session.wsClients) { ws.close(); }
	sessions.delete(astronautId);

	// Mark astronaut as docked in registry (preserve history, don't delete)
	if (session.workspaceCwd) {
		try {
			const reg = loadMissionRegistry(session.workspaceCwd);
			if (reg.astronauts[astronautId]) {
				(reg.astronauts[astronautId] as any).state = "docked";
				persistMissionRegistry(session.workspaceCwd, reg);
			}
		} catch {
			// Best-effort — registry update failure should not block session teardown
		}
	}
}

export function attachWebSocket(astronautId: string, ws: WebSocket): void {
	const session = sessions.get(astronautId);
	if (!session) {
		ws.close(4004, "Astronaut not found");
		return;
	}
	session.wsClients.add(ws);

	// Send scrollback history
	if (session.scrollback) {
		sendMessage(ws, { type: "history", data: session.scrollback });
	}
	// Send current state
	sendMessage(ws, { type: "state", state: session.stateTracker.currentState });

	// Bootstrap the agent into the shell on first WebSocket connect
	// (matching Octogent's ensureAgentBootstrapped pattern)
	(session as any)._bootstrap?.();

	ws.on("message", (raw) => {
		try {
			const msg = JSON.parse(raw.toString());
			if (msg.type === "input" && typeof msg.data === "string") {
				session.pty.write(msg.data);
			}
		} catch {}
	});

	ws.on("close", () => { session.wsClients.delete(ws); });
}
