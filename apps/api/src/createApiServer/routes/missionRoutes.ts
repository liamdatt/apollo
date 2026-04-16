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
	getMissionWorktreePath,
} from "../../terminalRuntime/worktreeManager.js";
import { createAstronautSession } from "../../terminalRuntime/sessionRuntime.js";
import { MISSION_ID_PREFIX, MISSION_DIR } from "../../terminalRuntime/constants.js";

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

	/**
	 * Build an initial prompt from the mission's context and flight plan.
	 * Matches Octogent's buildTentacleInitialPrompt pattern.
	 */
	function buildMissionPrompt(mission: Mission, missionId: string, workspaceCwd: string): string {
		const missionDir = join(workspaceCwd, MISSION_DIR, missionId);
		let context = "";

		// Read CONTEXT.md if it exists
		const contextPath = join(missionDir, "CONTEXT.md");
		if (existsSync(contextPath)) {
			context = readFileSync(contextPath, "utf-8");
		}

		// Build flight plan summary
		const pendingObjectives = mission.flightPlan
			.filter((item) => !item.done)
			.map((item) => `- [ ] ${item.content}`)
			.join("\n");

		const doneObjectives = mission.flightPlan
			.filter((item) => item.done)
			.map((item) => `- [x] ${item.content}`)
			.join("\n");

		let prompt = `You are working on the "${mission.displayName}" mission.`;

		if (context) {
			prompt += ` For context and docs, check ${MISSION_DIR}/${missionId}/CONTEXT.md`;
		}

		if (pendingObjectives) {
			prompt += `\n\n## Pending Objectives\n\n${pendingObjectives}`;
		}

		if (doneObjectives) {
			prompt += `\n\n## Completed\n\n${doneObjectives}`;
		}

		if (mission.description) {
			prompt += `\n\n## Mission Description\n\n${mission.description}`;
		}

		return prompt;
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

		// Use explicit prompt from body, or auto-build from mission context
		const initialPrompt = (body.initialPrompt as string | undefined)
			?? buildMissionPrompt(mission, id, workspaceCwd);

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

		const item: FlightPlanItem = {
			id: randomBytes(4).toString("hex"),
			content,
			done: false,
			createdAt: new Date().toISOString(),
		};

		mission.flightPlan.push(item);
		persistMissionRegistry(workspaceCwd, registry);
		sendJson(ctx.res, 201, item);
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
		const { itemId, action } = body as { itemId?: string; action?: string };

		if (!itemId || !action) {
			sendError(ctx.res, 400, "itemId and action are required");
			return;
		}

		const itemIndex = mission.flightPlan.findIndex((i) => i.id === itemId);
		if (itemIndex === -1) {
			sendError(ctx.res, 404, "Flight plan item not found");
			return;
		}

		if (action === "toggle") {
			mission.flightPlan[itemIndex].done = !mission.flightPlan[itemIndex].done;
		} else if (action === "edit") {
			const content = body.content;
			if (typeof content === "string") {
				mission.flightPlan[itemIndex].content = content;
			}
		} else if (action === "delete") {
			mission.flightPlan.splice(itemIndex, 1);
		} else {
			sendError(ctx.res, 400, `Unknown action: ${action}`);
			return;
		}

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
