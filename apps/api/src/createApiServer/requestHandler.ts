import { createServer, type Server } from "node:http";
import type { ServerOptions, RouteContext } from "./types.js";
import { isOriginAllowed } from "./security.js";
import { sendError, readBody } from "./routeHelpers.js";
import { handleHealthCheck } from "./routes/miscRoutes.js";
import { createUpgradeHandler } from "./upgradeHandler.js";

export function createApiServer(options: ServerOptions) {
	const { host, port, allowRemoteAccess } = options;

	const server: Server = createServer(async (req, res) => {
		const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
		const pathname = url.pathname;
		const method = req.method ?? "GET";

		// CORS
		const origin = req.headers.origin;
		if (origin && !isOriginAllowed(origin, port, allowRemoteAccess)) {
			sendError(res, 403, "Origin not allowed");
			return;
		}
		if (origin) {
			res.setHeader("Access-Control-Allow-Origin", origin);
			res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
			res.setHeader("Access-Control-Allow-Headers", "Content-Type");
		}
		if (method === "OPTIONS") {
			res.writeHead(204);
			res.end();
			return;
		}

		const ctx: RouteContext = {
			req,
			res,
			pathname,
			params: {},
			query: url.searchParams,
			body: () => readBody(req),
		};

		try {
			if (method === "GET" && pathname === "/api/health") {
				await handleHealthCheck(ctx);
				return;
			}
			sendError(res, 404, "Not found");
		} catch (err) {
			const message = err instanceof Error ? err.message : "Internal server error";
			sendError(res, 500, message);
		}
	});

	const handleUpgrade = createUpgradeHandler(options);
	server.on("upgrade", handleUpgrade);

	return {
		server,
		start: () =>
			new Promise<void>((resolve) => {
				server.listen(port, host, () => resolve());
			}),
		stop: () =>
			new Promise<void>((resolve) => {
				server.close(() => resolve());
			}),
	};
}
