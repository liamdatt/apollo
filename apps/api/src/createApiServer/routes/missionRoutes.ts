import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Mission, FlightPlanItem } from "@apollo/core";
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import { loadMissionRegistry, persistMissionRegistry } from "../../terminalRuntime/registry.js";
import {
	createMissionWorktree,
	removeMissionWorktree,
} from "../../terminalRuntime/worktreeManager.js";
import { createAstronautSession } from "../../terminalRuntime/sessionRuntime.js";
import {
	parseTodoFile,
	addTodoItem,
	toggleTodoItem,
	editTodoItem,
	deleteTodoItem,
	type TodoParseResult,
} from "../../terminalRuntime/todoParser.js";
import { resolvePrompt } from "../../terminalRuntime/promptResolver.js";
import { MISSION_ID_PREFIX, MISSION_DIR } from "../../terminalRuntime/constants.js";

const MISSION_CONTEXT_INIT_TEMPLATE = `You are working on the "{{missionName}}" mission. For context, todos, and docs, check {{contextPath}}.

Before writing any code, read \`CONTEXT.md\` and \`todo.md\` in that folder for orientation.

## Working Guidelines

- Focus on the incomplete items in todo.md
- Write or update tests for changes you make. Run tests before declaring done.
- Commit your work when a task is complete.

Your astronaut ID is \`{{astronautId}}\`.`;

/**
 * Sync mission.flightPlan from a parsed TodoParseResult.
 * Preserves existing createdAt timestamps where available.
 */
function syncFlightPlan(mission: Mission, parseResult: TodoParseResult): void {
	mission.flightPlan = parseResult.items.map((item) => ({
		id: String(item.index),
		content: item.content,
		done: item.done,
		createdAt: mission.flightPlan[item.index]?.createdAt ?? new Date().toISOString(),
	}));
}

export function createMissionRoutes(getWorkspaceCwd: () => string) {
	async function listMissions(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const registry = loadMissionRegistry(workspaceCwd);
		sendJson(ctx.res, 200, Object.values(registry.missions));
	}

	async function createMission(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const body = (await ctx.body()) as Record<string, unknown>;
		const name = body?.name;
		if (!name || typeof name !== "string") {
			sendError(ctx.res, 400, "name is required");
			return;
		}

		const missionId = MISSION_ID_PREFIX + randomBytes(4).toString("hex");
		const missionDir = join(workspaceCwd, MISSION_DIR, missionId);
		mkdirSync(missionDir, { recursive: true });

		const contextContent = `# Mission: ${name}\n\nMission ID: ${missionId}\nCreated: ${new Date().toISOString()}\n\n## Context\n\nDescribe the mission context here.\n`;
		const todoContent = `# Todo\n\n- [ ] Define mission objectives\n`;
		writeFileSync(join(missionDir, "CONTEXT.md"), contextContent, "utf-8");
		writeFileSync(join(missionDir, "todo.md"), todoContent, "utf-8");

		const mission: Mission = {
			missionId,
			displayName: name,
			description: (body.description as string | undefined) ?? "",
			status: "idle",
			flightPlan: [],
			vaultFiles: [],
			astronautIds: [],
			createdAt: new Date().toISOString(),
		};

		const registry = loadMissionRegistry(workspaceCwd);
		registry.missions[missionId] = mission;
		persistMissionRegistry(workspaceCwd, registry);

		sendJson(ctx.res, 201, mission);
	}

	async function getMission(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id } = ctx.params;
		const registry = loadMissionRegistry(workspaceCwd);
		const mission = registry.missions[id];
		if (!mission) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		// Parse todo.md to catch any agent-made edits and keep flightPlan fresh
		const todoFilePath = join(workspaceCwd, MISSION_DIR, id, "todo.md");
		if (existsSync(todoFilePath)) {
			try {
				const parseResult = parseTodoFile(todoFilePath);
				syncFlightPlan(mission, parseResult);
				persistMissionRegistry(workspaceCwd, registry);
			} catch {
				// Best-effort — if parse fails, return cached flightPlan
			}
		}

		sendJson(ctx.res, 200, mission);
	}

	async function updateMission(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id } = ctx.params;
		const registry = loadMissionRegistry(workspaceCwd);
		const mission = registry.missions[id];
		if (!mission) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		const body = (await ctx.body()) as Record<string, unknown>;
		if (typeof body.name === "string") mission.displayName = body.name;
		if (typeof body.description === "string") mission.description = body.description;
		if (typeof body.status === "string") mission.status = body.status as Mission["status"];

		persistMissionRegistry(workspaceCwd, registry);
		sendJson(ctx.res, 200, mission);
	}

	async function deleteMission(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id } = ctx.params;
		const registry = loadMissionRegistry(workspaceCwd);
		if (!registry.missions[id]) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		try {
			removeMissionWorktree(workspaceCwd, id);
		} catch {}

		const missionDir = join(workspaceCwd, MISSION_DIR, id);
		if (existsSync(missionDir)) {
			try { rmSync(missionDir, { recursive: true, force: true }); } catch {}
		}

		delete registry.missions[id];
		persistMissionRegistry(workspaceCwd, registry);
		sendJson(ctx.res, 200, { deleted: true });
	}

	async function launchAstronaut(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id } = ctx.params;
		const registry = loadMissionRegistry(workspaceCwd);
		const mission = registry.missions[id];
		if (!mission) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		const body = (await ctx.body()) as Record<string, unknown>;
		const mode = (body.mode as string | undefined) ?? "shared";
		const displayName = (body.displayName as string | undefined) ?? `Astronaut ${Date.now()}`;

		// Use explicit prompt from body, or build from mission-context-init template
		const contextPath = `${MISSION_DIR}/${id}`;
		const initialPrompt = (body.initialPrompt as string | undefined)
			?? resolvePrompt(MISSION_CONTEXT_INIT_TEMPLATE, {
				missionName: mission.displayName,
				contextPath,
				astronautId: "PENDING",
			});

		let cwd = workspaceCwd;
		if (mode === "worktree") {
			cwd = createMissionWorktree(workspaceCwd, id);
		}

		const session = createAstronautSession({
			missionId: id,
			displayName,
			workspaceMode: mode === "worktree" ? "worktree" : "shared",
			cwd,
			initialPrompt,
			workspaceCwd,
		});

		if (!mission.astronautIds.includes(session.astronautId)) {
			mission.astronautIds.push(session.astronautId);
		}
		persistMissionRegistry(workspaceCwd, registry);

		sendJson(ctx.res, 201, {
			astronautId: session.astronautId,
			missionId: id,
			displayName: session.displayName,
			workspaceMode: session.workspaceMode,
			createdAt: session.createdAt,
		});
	}

	async function crewDeploy(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id } = ctx.params;
		const registry = loadMissionRegistry(workspaceCwd);
		const mission = registry.missions[id];
		if (!mission) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		const body = (await ctx.body()) as Record<string, unknown>;
		const count = typeof body.count === "number" ? body.count : 1;
		const mode = (body.mode as string | undefined) ?? "shared";
		const prompts = Array.isArray(body.prompts) ? body.prompts as string[] : [];

		const launched: unknown[] = [];
		for (let i = 0; i < count; i++) {
			const displayName = `Astronaut ${i + 1}`;
			const initialPrompt = prompts[i];
			let cwd = workspaceCwd;
			if (mode === "worktree") {
				try { cwd = createMissionWorktree(workspaceCwd, id); } catch {}
			}
			const session = createAstronautSession({
				missionId: id,
				displayName,
				workspaceMode: mode === "worktree" ? "worktree" : "shared",
				cwd,
				initialPrompt,
			});
			if (!mission.astronautIds.includes(session.astronautId)) {
				mission.astronautIds.push(session.astronautId);
			}
			launched.push({
				astronautId: session.astronautId,
				displayName: session.displayName,
				workspaceMode: session.workspaceMode,
			});
		}

		persistMissionRegistry(workspaceCwd, registry);
		sendJson(ctx.res, 201, { launched });
	}

	async function readBriefing(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id } = ctx.params;
		const registry = loadMissionRegistry(workspaceCwd);
		if (!registry.missions[id]) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		const missionDir = join(workspaceCwd, MISSION_DIR, id);
		if (!existsSync(missionDir)) {
			sendJson(ctx.res, 200, { files: [] });
			return;
		}

		const files = readdirSync(missionDir);
		sendJson(ctx.res, 200, { files });
	}

	async function readBriefingFile(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id, file } = ctx.params;
		const registry = loadMissionRegistry(workspaceCwd);
		if (!registry.missions[id]) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		const filePath = join(workspaceCwd, MISSION_DIR, id, file);
		if (!existsSync(filePath)) {
			sendError(ctx.res, 404, "File not found");
			return;
		}

		const content = readFileSync(filePath, "utf-8");
		sendJson(ctx.res, 200, { file, content });
	}

	async function addObjective(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id } = ctx.params;
		const registry = loadMissionRegistry(workspaceCwd);
		const mission = registry.missions[id];
		if (!mission) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		const body = (await ctx.body()) as Record<string, unknown>;
		const content = body.content;
		if (!content || typeof content !== "string") {
			sendError(ctx.res, 400, "content is required");
			return;
		}

		const todoFilePath = join(workspaceCwd, MISSION_DIR, id, "todo.md");
		const newTodoItem = addTodoItem(todoFilePath, content);

		const parseResult = parseTodoFile(todoFilePath);
		syncFlightPlan(mission, parseResult);
		persistMissionRegistry(workspaceCwd, registry);

		const addedItem: FlightPlanItem = {
			id: String(newTodoItem.index),
			content: newTodoItem.content,
			done: newTodoItem.done,
			createdAt: new Date().toISOString(),
		};
		sendJson(ctx.res, 201, addedItem);
	}

	async function updateFlightPlan(ctx: RouteContext): Promise<void> {
		const workspaceCwd = getWorkspaceCwd();
		const { id } = ctx.params;
		const registry = loadMissionRegistry(workspaceCwd);
		const mission = registry.missions[id];
		if (!mission) {
			sendError(ctx.res, 404, "Mission not found");
			return;
		}

		const body = (await ctx.body()) as Record<string, unknown>;
		const { itemIndex, action } = body as { itemIndex?: number; action?: string };

		if (itemIndex === undefined || itemIndex === null || !action) {
			sendError(ctx.res, 400, "itemIndex and action are required");
			return;
		}

		if (typeof itemIndex !== "number" || Number.isNaN(itemIndex) || itemIndex < 0) {
			sendError(ctx.res, 400, "itemIndex must be a non-negative number");
			return;
		}

		const todoFilePath = join(workspaceCwd, MISSION_DIR, id, "todo.md");

		try {
			if (action === "toggle") {
				toggleTodoItem(todoFilePath, itemIndex);
			} else if (action === "edit") {
				const content = body.content;
				if (typeof content !== "string") {
					sendError(ctx.res, 400, "content is required for edit action");
					return;
				}
				editTodoItem(todoFilePath, itemIndex, content);
			} else if (action === "delete") {
				deleteTodoItem(todoFilePath, itemIndex);
			} else {
				sendError(ctx.res, 400, `Unknown action: ${action}`);
				return;
			}
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			if (message.includes("No todo item at index")) {
				sendError(ctx.res, 404, "Flight plan item not found");
			} else {
				throw err;
			}
			return;
		}

		const parseResult = parseTodoFile(todoFilePath);
		syncFlightPlan(mission, parseResult);
		persistMissionRegistry(workspaceCwd, registry);
		sendJson(ctx.res, 200, { flightPlan: mission.flightPlan });
	}

	return {
		listMissions,
		createMission,
		getMission,
		updateMission,
		deleteMission,
		launchAstronaut,
		crewDeploy,
		readBriefing,
		readBriefingFile,
		addObjective,
		updateFlightPlan,
	};
}
