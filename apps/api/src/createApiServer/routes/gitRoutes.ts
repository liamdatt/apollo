import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import { getMissionWorktreePath } from "../../terminalRuntime/worktreeManager.js";
import {
	readMissionGitStatus,
	commitMissionWorktree,
	pushMissionWorktree,
	syncMissionWorktree,
	readMissionPullRequest,
	createMissionPullRequest,
	mergeMissionPullRequest,
} from "../../terminalRuntime/gitOperations.js";

export function createGitRoutes(getWorkspaceCwd: () => string) {
	async function getStatus(ctx: RouteContext): Promise<void> {
		const { missionId } = ctx.params;
		try {
			const cwd = getMissionWorktreePath(getWorkspaceCwd(), missionId);
			const status = readMissionGitStatus(cwd);
			sendJson(ctx.res, 200, status);
		} catch (err) {
			const message = err instanceof Error ? err.message : "Failed to get status";
			sendError(ctx.res, 500, message);
		}
	}

	async function commit(ctx: RouteContext): Promise<void> {
		const { missionId } = ctx.params;
		const body = (await ctx.body()) as Record<string, unknown>;
		const message = body.message;
		if (!message || typeof message !== "string") {
			sendError(ctx.res, 400, "message is required");
			return;
		}
		try {
			const cwd = getMissionWorktreePath(getWorkspaceCwd(), missionId);
			const result = commitMissionWorktree(cwd, message);
			sendJson(ctx.res, 200, { result });
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Failed to commit";
			sendError(ctx.res, 500, msg);
		}
	}

	async function push(ctx: RouteContext): Promise<void> {
		const { missionId } = ctx.params;
		try {
			const cwd = getMissionWorktreePath(getWorkspaceCwd(), missionId);
			const result = pushMissionWorktree(cwd);
			sendJson(ctx.res, 200, { result });
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Failed to push";
			sendError(ctx.res, 500, msg);
		}
	}

	async function sync(ctx: RouteContext): Promise<void> {
		const { missionId } = ctx.params;
		const body = (await ctx.body()) as Record<string, unknown>;
		const baseBranch = typeof body.baseBranch === "string" ? body.baseBranch : undefined;
		try {
			const cwd = getMissionWorktreePath(getWorkspaceCwd(), missionId);
			const result = syncMissionWorktree(cwd, baseBranch);
			sendJson(ctx.res, 200, { result });
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Failed to sync";
			sendError(ctx.res, 500, msg);
		}
	}

	async function getPr(ctx: RouteContext): Promise<void> {
		const { missionId } = ctx.params;
		try {
			const cwd = getMissionWorktreePath(getWorkspaceCwd(), missionId);
			const pr = readMissionPullRequest(cwd);
			sendJson(ctx.res, 200, pr);
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Failed to get PR";
			sendError(ctx.res, 500, msg);
		}
	}

	async function createPr(ctx: RouteContext): Promise<void> {
		const { missionId } = ctx.params;
		const body = (await ctx.body()) as Record<string, unknown>;
		const title = body.title;
		const prBody = body.body;
		if (!title || typeof title !== "string") {
			sendError(ctx.res, 400, "title is required");
			return;
		}
		if (!prBody || typeof prBody !== "string") {
			sendError(ctx.res, 400, "body is required");
			return;
		}
		try {
			const cwd = getMissionWorktreePath(getWorkspaceCwd(), missionId);
			const url = createMissionPullRequest(cwd, title, prBody);
			sendJson(ctx.res, 201, { url });
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Failed to create PR";
			sendError(ctx.res, 500, msg);
		}
	}

	async function mergePr(ctx: RouteContext): Promise<void> {
		const { missionId } = ctx.params;
		try {
			const cwd = getMissionWorktreePath(getWorkspaceCwd(), missionId);
			const result = mergeMissionPullRequest(cwd);
			sendJson(ctx.res, 200, { result });
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Failed to merge PR";
			sendError(ctx.res, 500, msg);
		}
	}

	return {
		getStatus,
		commit,
		push,
		sync,
		getPr,
		createPr,
		mergePr,
	};
}
