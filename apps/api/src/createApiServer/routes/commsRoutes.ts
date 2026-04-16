import type { CommsManager } from "../../terminalRuntime/commsMessaging.js";
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";

export function createCommsRoutes(comms: CommsManager) {
	async function sendMessage(ctx: RouteContext): Promise<void> {
		const body = (await ctx.body()) as Record<string, unknown>;
		const { fromAstronautId, toAstronautId, content } = body;

		if (!fromAstronautId || typeof fromAstronautId !== "string") {
			sendError(ctx.res, 400, "fromAstronautId is required");
			return;
		}
		if (!toAstronautId || typeof toAstronautId !== "string") {
			sendError(ctx.res, 400, "toAstronautId is required");
			return;
		}
		if (!content || typeof content !== "string") {
			sendError(ctx.res, 400, "content is required");
			return;
		}

		const message = comms.send(fromAstronautId, toAstronautId, content);
		sendJson(ctx.res, 201, message);
	}

	async function readQueue(ctx: RouteContext): Promise<void> {
		const { astronautId } = ctx.params;
		const queue = comms.getQueue(astronautId);
		sendJson(ctx.res, 200, queue);
	}

	return {
		sendMessage,
		readQueue,
	};
}
