import type { AstronautSnapshot } from "@apollo/core";
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import { getAllSessions, destroySession } from "../../terminalRuntime/sessionRuntime.js";

export function createAstronautRoutes() {
	async function listAstronauts(ctx: RouteContext): Promise<void> {
		const sessions = getAllSessions();
		const snapshots: AstronautSnapshot[] = Array.from(sessions.values()).map((session) => ({
			astronautId: session.astronautId,
			missionId: session.missionId,
			displayName: session.displayName,
			state: session.stateTracker.currentState,
			workspaceMode: session.workspaceMode,
			createdAt: session.createdAt,
		}));
		sendJson(ctx.res, 200, snapshots);
	}

	async function renameAstronaut(ctx: RouteContext): Promise<void> {
		const { id } = ctx.params;
		const sessions = getAllSessions();
		const session = sessions.get(id);
		if (!session) {
			sendError(ctx.res, 404, "Astronaut not found");
			return;
		}

		const body = (await ctx.body()) as Record<string, unknown>;
		const displayName = body.displayName;
		if (!displayName || typeof displayName !== "string") {
			sendError(ctx.res, 400, "displayName is required");
			return;
		}

		session.displayName = displayName;
		sendJson(ctx.res, 200, { astronautId: id, displayName });
	}

	async function abortAstronaut(ctx: RouteContext): Promise<void> {
		const { id } = ctx.params;
		const sessions = getAllSessions();
		if (!sessions.has(id)) {
			sendError(ctx.res, 404, "Astronaut not found");
			return;
		}

		destroySession(id);
		sendJson(ctx.res, 200, { aborted: true });
	}

	return {
		listAstronauts,
		renameAstronaut,
		abortAstronaut,
	};
}
