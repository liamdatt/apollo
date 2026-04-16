import { spawn } from "node-pty";
import { randomBytes } from "node:crypto";
import type { WebSocket } from "ws";
import type { AstronautState, WorkspaceMode } from "@apollo/core";
import type { AstronautSession, AgentStateTracker } from "./types.js";
import { createStateTracker, feedOutput, detectState } from "./agentStateDetection.js";
import { broadcastMessage, sendMessage } from "./protocol.js";
import {
	ASTRONAUT_ID_PREFIX,
	BOOTSTRAP_COMMAND,
	IDLE_GRACE_MS,
	SCROLLBACK_MAX_BYTES,
	STATE_POLL_INTERVAL_MS,
} from "./constants.js";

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

export function createAstronautSession(options: {
	missionId: string;
	displayName: string;
	workspaceMode: WorkspaceMode;
	cwd: string;
	initialPrompt?: string;
}): AstronautSession {
	const astronautId = generateId();
	const { missionId, displayName, workspaceMode, cwd, initialPrompt } = options;

	let pty;
	try {
		pty = spawn(BOOTSTRAP_COMMAND, [], {
			name: "xterm-256color",
			cols: 120,
			rows: 30,
			cwd,
			env: { ...process.env, TERM: "xterm-256color" },
		});
	} catch (error) {
		throw new Error(
			`Failed to spawn terminal (${BOOTSTRAP_COMMAND}): ${error instanceof Error ? error.message : String(error)}. Is '${BOOTSTRAP_COMMAND}' installed and on your PATH?`,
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
	const pollInterval = setInterval(() => {
		const state = detectState(session.stateTracker);
		if (state !== lastState) {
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

	if (initialPrompt) {
		const BRACKETED_PASTE_START = "\x1b[200~";
		const BRACKETED_PASTE_END = "\x1b[201~";
		setTimeout(() => {
			pty.write(`${BRACKETED_PASTE_START}${initialPrompt}${BRACKETED_PASTE_END}\r`);
		}, 4000);
	}

	sessions.set(astronautId, session);
	return session;
}

export function destroySession(astronautId: string): void {
	const session = sessions.get(astronautId);
	if (!session) return;
	try { session.pty.kill(); } catch {}
	for (const ws of session.wsClients) { ws.close(); }
	sessions.delete(astronautId);
}

export function attachWebSocket(astronautId: string, ws: WebSocket): void {
	const session = sessions.get(astronautId);
	if (!session) {
		ws.close(4004, "Astronaut not found");
		return;
	}
	session.wsClients.add(ws);
	if (session.scrollback) {
		sendMessage(ws, { type: "history", data: session.scrollback });
	}
	sendMessage(ws, { type: "state", state: session.stateTracker.currentState });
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
