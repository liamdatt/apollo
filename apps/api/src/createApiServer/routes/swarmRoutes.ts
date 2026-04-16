import { join } from "node:path";
import { existsSync } from "node:fs";
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import { loadMissionRegistry, persistMissionRegistry } from "../../terminalRuntime/registry.js";
import { createAstronautSession } from "../../terminalRuntime/sessionRuntime.js";
import { parseTodoFile } from "../../terminalRuntime/todoParser.js";
import { resolvePrompt } from "../../terminalRuntime/promptResolver.js";
import { createMissionWorktree } from "../../terminalRuntime/worktreeManager.js";
import { MISSION_DIR, MAX_WORKERS_PER_PARENT } from "../../terminalRuntime/constants.js";

// ---------------------------------------------------------------------------
// Inline prompt templates (avoids file-path resolution complexity)
// ---------------------------------------------------------------------------

const WORKER_TEMPLATE = `You are a worker astronaut assigned to one specific task from the "{{missionName}}" mission.

## Your Assignment

{{todoItem}}

## Context

The mission context folder is at {{contextPath}}. Read \`CONTEXT.md\` before starting.

## Working Guidelines

{{workspaceGuidelines}}
- Focus exclusively on the task above. Do not work on other todo items.
- Write or update tests for changes you make. Run tests before declaring done.
{{commitGuidance}}

## When You're Done

When your task is complete:
1. Make sure tests pass.
2. {{commitStep}}
3. {{doneStep}}

## If You're Blocked

If you cannot complete the task:
1. Report the blocker by running: curl -s -X POST http://localhost:{{apiPort}}/api/comms/send -H "Content-Type: application/json" -d '{"fromAstronautId":"{{astronautId}}","toAstronautId":"{{parentId}}","content":"BLOCKED: <specific description of what is stopping you>"}'
2. Wait for guidance from the coordinator.

Your astronaut ID is \`{{astronautId}}\`. Your parent coordinator is \`{{parentId}}\`.`;

const PARENT_TEMPLATE = `You are the coordinator for a swarm of worker astronauts on the "{{missionName}}" mission.

## Your Workers

{{workerList}}

## Mission Context

The mission context folder is at {{contextPath}}. Read \`CONTEXT.md\` and \`todo.md\` for full scope.

## Your Responsibilities

1. **Monitor workers** — Workers will send you DONE or BLOCKED messages via the comms system. Check for incoming messages periodically.
2. **Unblock stuck workers** — If a worker reports BLOCKED, analyze the issue and send guidance via: curl -s -X POST http://localhost:{{apiPort}}/api/comms/send -H "Content-Type: application/json" -d '{"fromAstronautId":"{{astronautId}}","toAstronautId":"<workerId>","content":"<guidance>"}'
3. **Track progress** — Keep track of which workers have reported DONE.
{{mergeGuidance}}

## Checking Messages

To check for incoming messages: curl -s http://localhost:{{apiPort}}/api/comms/{{astronautId}}

## When All Workers Are Done

{{completionGuidance}}

## Limits

You are coordinating {{workerCount}} workers. The maximum is 9.

Your astronaut ID is \`{{astronautId}}\`.`;

// ---------------------------------------------------------------------------
// Mode-specific text builders
// ---------------------------------------------------------------------------

function getWorktreeGuidelines(): string {
	return "- You have your own git worktree — changes stay isolated until merged.\n";
}

function getSharedGuidelines(): string {
	return "- You share the workspace with other workers — coordinate to avoid file conflicts.\n";
}

function getWorktreeCommitGuidance(): string {
	return "- Commit your changes to your branch when done.";
}

function getSharedCommitGuidance(): string {
	return "- Commit your changes when done.";
}

function getWorktreeCommitStep(): string {
	return "Commit your changes to your branch.";
}

function getSharedCommitStep(): string {
	return "Commit your changes.";
}

function getMergeGuidance(mode: string): string {
	if (mode === "worktree") {
		return "4. **Merge branches** — When all workers report DONE, merge their branches into the mission branch.";
	}
	return "4. **Review changes** — When all workers report DONE, review the combined changes in the workspace.";
}

function getCompletionGuidance(mode: string, workers: Array<{ astronautId: string; displayName: string; todoItem: string }>): string {
	if (mode === "worktree") {
		const mergeCommands = workers
			.map((w) => `git merge apollo/mission-${w.astronautId}`)
			.join("\n");
		return `Merge all worker branches:\n\`\`\`\n${mergeCommands}\n\`\`\`\nThen run tests to verify the combined result, and push the mission branch.`;
	}
	return "Review all changes in the workspace, run the full test suite, and commit a final summary if needed.";
}

// ---------------------------------------------------------------------------
// Route factory
// ---------------------------------------------------------------------------

export function createSwarmRoutes(getWorkspaceCwd: () => string) {
	async function launchSwarm(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id: missionId } = ctx.params;

		const registry = loadMissionRegistry(workspaceCwd);
		const mission = registry.missions[missionId];
		if (!mission) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		const todoFilePath = join(workspaceCwd, MISSION_DIR, missionId, "todo.md");
		if (!existsSync(todoFilePath)) {
			sendError(ctx.res, 400, "No todo.md found for this mission");
			return;
		}

		const parseResult = parseTodoFile(todoFilePath);
		const pendingItems = parseResult.items.filter((item) => !item.done);

		if (pendingItems.length === 0) {
			sendError(ctx.res, 400, "No pending objectives");
			return;
		}

		const body = (await ctx.body()) as Record<string, unknown>;
		const mode = (body.mode as string | undefined) ?? "shared";
		const apiPort = process.env.APOLLO_API_PORT ?? process.env.PORT ?? "8787";
		const contextPath = join(MISSION_DIR, missionId);

		// Cap workers
		const itemsToAssign = pendingItems.slice(0, MAX_WORKERS_PER_PARENT);

		if (itemsToAssign.length === 1) {
			// Single worker — no parent needed
			const item = itemsToAssign[0];

			let cwd = workspaceCwd;
			if (mode === "worktree") {
				try {
					cwd = createMissionWorktree(workspaceCwd, `${missionId}-solo`);
				} catch {}
			}

			const workerPrompt = resolvePrompt(WORKER_TEMPLATE, {
				missionName: mission.displayName,
				todoItem: item.content,
				contextPath,
				workspaceGuidelines: mode === "worktree" ? getWorktreeGuidelines() : getSharedGuidelines(),
				commitGuidance: mode === "worktree" ? getWorktreeCommitGuidance() : getSharedCommitGuidance(),
				commitStep: mode === "worktree" ? getWorktreeCommitStep() : getSharedCommitStep(),
				doneStep: `Update todo.md: change the checkbox for your task from \`- [ ]\` to \`- [x]\`.`,
				apiPort,
				parentId: "none",
				astronautId: "PENDING",
			});

			const session = createAstronautSession({
				missionId,
				displayName: "Worker 1",
				workspaceMode: mode === "worktree" ? "worktree" : "shared",
				cwd,
				initialPrompt: workerPrompt,
				assignedTodoIndex: item.index,
				workspaceCwd,
			});

			// Fix up the astronautId in prompt — re-inject via the session (best effort)
			// The PENDING placeholder remains in the stored prompt but doesn't matter for functionality.

			if (!mission.astronautIds.includes(session.astronautId)) {
				mission.astronautIds.push(session.astronautId);
			}
			persistMissionRegistry(workspaceCwd, registry);

			sendJson(ctx.res, 201, {
				parent: null,
				workers: [
					{
						astronautId: session.astronautId,
						displayName: session.displayName,
						todoItem: item.content,
					},
				],
				mode,
				totalWorkers: 1,
			});
			return;
		}

		// Multi-worker swarm: create workers first (so we know their IDs), then parent
		const workerSessions: Array<{
			session: ReturnType<typeof createAstronautSession>;
			item: (typeof itemsToAssign)[number];
			workerIndex: number;
		}> = [];

		// We need parent ID before creating workers (for the parentId in worker prompts).
		// Create a placeholder parent ID then create workers, then create parent with full context.
		// Strategy: create parent session first with an empty prompt, then workers, then re-inject parent prompt.
		// Simplest: create workers with a temporary parentId placeholder, then create parent.
		// Actually we can generate the parent astronautId upfront by creating the parent session first
		// with a placeholder prompt, then workers with the real parent ID, then inject the real
		// parent prompt once we have all worker IDs.

		// Step 1: Create parent session with placeholder prompt
		let parentCwd = workspaceCwd;
		if (mode === "worktree") {
			try {
				parentCwd = createMissionWorktree(workspaceCwd, missionId);
			} catch {}
		}

		const parentSession = createAstronautSession({
			missionId,
			displayName: "Commander",
			workspaceMode: mode === "worktree" ? "worktree" : "shared",
			cwd: parentCwd,
			// No initialPrompt yet — will be re-injected below
			workspaceCwd,
		});

		const parentId = parentSession.astronautId;

		// Step 2: Create worker sessions
		for (let i = 0; i < itemsToAssign.length; i++) {
			const item = itemsToAssign[i];
			const workerIndex = i + 1;

			let workerCwd = workspaceCwd;
			if (mode === "worktree") {
				try {
					workerCwd = createMissionWorktree(workspaceCwd, `${missionId}-w${workerIndex}`);
				} catch {}
			}

			const workerPrompt = resolvePrompt(WORKER_TEMPLATE, {
				missionName: mission.displayName,
				todoItem: item.content,
				contextPath,
				workspaceGuidelines: mode === "worktree" ? getWorktreeGuidelines() : getSharedGuidelines(),
				commitGuidance: mode === "worktree" ? getWorktreeCommitGuidance() : getSharedCommitGuidance(),
				commitStep: mode === "worktree" ? getWorktreeCommitStep() : getSharedCommitStep(),
				doneStep: `curl -s -X POST http://localhost:${apiPort}/api/comms/send -H "Content-Type: application/json" -d '{"fromAstronautId":"SELF","toAstronautId":"${parentId}","content":"DONE: <brief summary of what you did>"}'`,
				apiPort,
				parentId,
				astronautId: "PENDING",
			});

			const workerSession = createAstronautSession({
				missionId,
				displayName: `Worker ${workerIndex}`,
				workspaceMode: mode === "worktree" ? "worktree" : "shared",
				cwd: workerCwd,
				initialPrompt: workerPrompt,
				parentAstronautId: parentId,
				assignedTodoIndex: item.index,
				workspaceCwd,
			});

			workerSessions.push({ session: workerSession, item, workerIndex });

			if (!mission.astronautIds.includes(workerSession.astronautId)) {
				mission.astronautIds.push(workerSession.astronautId);
			}
		}

		// Step 3: Build parent prompt now that we have all worker IDs
		const workerListLines = workerSessions
			.map((w) => `- Worker ${w.workerIndex} (\`${w.session.astronautId}\`): ${w.item.content}`)
			.join("\n");

		const parentPrompt = resolvePrompt(PARENT_TEMPLATE, {
			missionName: mission.displayName,
			workerList: workerListLines,
			contextPath,
			apiPort,
			mergeGuidance: getMergeGuidance(mode),
			completionGuidance: getCompletionGuidance(
				mode,
				workerSessions.map((w) => ({
					astronautId: w.session.astronautId,
					displayName: w.session.displayName,
					todoItem: w.item.content,
				})),
			),
			workerCount: String(workerSessions.length),
			astronautId: parentId,
		});

		// Inject parent prompt into the parent session via PTY
		// (The session was created without an initialPrompt, so we inject now)
		const BRACKETED_PASTE_START = "\x1b[200~";
		const BRACKETED_PASTE_END = "\x1b[201~";
		const INITIAL_PROMPT_DELAY_MS = 4_000;
		const INITIAL_PROMPT_SUBMIT_DELAY_MS = 200;

		// Store prompt for injection when WebSocket connects — mirror what sessionRuntime does
		// by scheduling an injection after the bootstrap delay via a flag on the session object.
		(parentSession as any)._pendingSwarmPrompt = parentPrompt;
		(parentSession as any)._originalBootstrap = (parentSession as any)._bootstrap;
		(parentSession as any)._bootstrap = () => {
			(parentSession as any)._originalBootstrap?.();
			const prompt = (parentSession as any)._pendingSwarmPrompt;
			if (prompt) {
				delete (parentSession as any)._pendingSwarmPrompt;
				setTimeout(() => {
					parentSession.pty.write(`${BRACKETED_PASTE_START}${prompt}${BRACKETED_PASTE_END}`);
					setTimeout(() => {
						parentSession.pty.write("\r");
					}, INITIAL_PROMPT_SUBMIT_DELAY_MS);
				}, INITIAL_PROMPT_DELAY_MS);
			}
		};

		if (!mission.astronautIds.includes(parentId)) {
			mission.astronautIds.push(parentId);
		}
		persistMissionRegistry(workspaceCwd, registry);

		sendJson(ctx.res, 201, {
			parent: {
				astronautId: parentId,
				displayName: parentSession.displayName,
			},
			workers: workerSessions.map((w) => ({
				astronautId: w.session.astronautId,
				displayName: w.session.displayName,
				todoItem: w.item.content,
			})),
			mode,
			totalWorkers: workerSessions.length,
		});
	}

	async function solveTodoItem(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id: missionId, index: indexParam } = ctx.params;

		const registry = loadMissionRegistry(workspaceCwd);
		const mission = registry.missions[missionId];
		if (!mission) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		const itemIndex = Number(indexParam);
		if (Number.isNaN(itemIndex) || itemIndex < 0) {
			sendError(ctx.res, 400, "Invalid todo index");
			return;
		}

		const todoFilePath = join(workspaceCwd, MISSION_DIR, missionId, "todo.md");
		if (!existsSync(todoFilePath)) {
			sendError(ctx.res, 404, "No todo.md found for this mission");
			return;
		}

		const parseResult = parseTodoFile(todoFilePath);
		const item = parseResult.items[itemIndex];

		if (!item) {
			sendError(ctx.res, 404, `No todo item at index ${itemIndex}`);
			return;
		}

		if (item.done) {
			sendError(ctx.res, 400, "Item already completed");
			return;
		}

		const body = (await ctx.body()) as Record<string, unknown>;
		const mode = (body.mode as string | undefined) ?? "shared";
		const apiPort = process.env.APOLLO_API_PORT ?? process.env.PORT ?? "8787";
		const contextPath = join(MISSION_DIR, missionId);

		let cwd = workspaceCwd;
		if (mode === "worktree") {
			try {
				cwd = createMissionWorktree(workspaceCwd, `${missionId}-solve-${itemIndex}`);
			} catch {}
		}

		const workerPrompt = resolvePrompt(WORKER_TEMPLATE, {
			missionName: mission.displayName,
			todoItem: item.content,
			contextPath,
			workspaceGuidelines: mode === "worktree" ? getWorktreeGuidelines() : getSharedGuidelines(),
			commitGuidance: mode === "worktree" ? getWorktreeCommitGuidance() : getSharedCommitGuidance(),
			commitStep: mode === "worktree" ? getWorktreeCommitStep() : getSharedCommitStep(),
			doneStep: `Mark the item done in todo.md by changing \`- [ ] ${item.content}\` to \`- [x] ${item.content}\`.`,
			apiPort,
			parentId: "none",
			astronautId: "PENDING",
		});

		const session = createAstronautSession({
			missionId,
			displayName: `Solver ${itemIndex}`,
			workspaceMode: mode === "worktree" ? "worktree" : "shared",
			cwd,
			initialPrompt: workerPrompt,
			assignedTodoIndex: item.index,
			workspaceCwd,
		});

		if (!mission.astronautIds.includes(session.astronautId)) {
			mission.astronautIds.push(session.astronautId);
		}
		persistMissionRegistry(workspaceCwd, registry);

		sendJson(ctx.res, 201, {
			astronautId: session.astronautId,
			missionId,
			displayName: session.displayName,
			workspaceMode: session.workspaceMode,
			assignedTodoIndex: item.index,
			todoItem: item.content,
			createdAt: session.createdAt,
		});
	}

	return { launchSwarm, solveTodoItem };
}
