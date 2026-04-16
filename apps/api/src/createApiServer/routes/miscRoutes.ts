import type { RouteContext } from "../types.js";
import { sendJson } from "../routeHelpers.js";

export async function handleHealthCheck(ctx: RouteContext): Promise<void> {
	sendJson(ctx.res, 200, { status: "nominal", timestamp: new Date().toISOString() });
}
