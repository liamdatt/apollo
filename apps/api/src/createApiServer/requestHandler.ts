import { createServer, type Server } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import type { ServerOptions, RouteContext } from "./types.js";
import { isOriginAllowed } from "./security.js";
import { sendError, readBody, matchRoute } from "./routeHelpers.js";
import { handleHealthCheck, handleFsListDirs } from "./routes/miscRoutes.js";
import { createUpgradeHandler } from "./upgradeHandler.js";
import { createCommsManager } from "../terminalRuntime/commsMessaging.js";
import { setCommsManager } from "../terminalRuntime/sessionRuntime.js";
import { createMissionRoutes } from "./routes/missionRoutes.js";
import { createSwarmRoutes } from "./routes/swarmRoutes.js";
import { createAstronautRoutes } from "./routes/astronautRoutes.js";
import { createCommsRoutes } from "./routes/commsRoutes.js";
import { createGitRoutes } from "./routes/gitRoutes.js";
import { createFlightLogRoutes } from "./routes/flightLogRoutes.js";
import { createProjectRoutes } from "./routes/projectRoutes.js";
import {
	initActiveProject,
	getActiveWorkspaceCwd,
} from "../terminalRuntime/projectManager.js";

const MIME_TYPES: Record<string, string> = {
	".html": "text/html",
	".js": "application/javascript",
	".css": "text/css",
	".json": "application/json",
	".svg": "image/svg+xml",
	".png": "image/png",
	".ico": "image/x-icon",
	".woff2": "font/woff2",
};

export function createApiServer(options: ServerOptions) {
	const { host, port, allowRemoteAccess, webDistDir } = options;

	initActiveProject(options.workspaceCwd);

	const comms = createCommsManager();
	setCommsManager(comms);
	const missionRoutes = createMissionRoutes(() => getActiveWorkspaceCwd());
	const swarmRoutes = createSwarmRoutes(() => getActiveWorkspaceCwd());
	const astronautRoutes = createAstronautRoutes();
	const commsRoutes = createCommsRoutes(comms);
	const gitRoutes = createGitRoutes(() => getActiveWorkspaceCwd());
	const flightLogRoutes = createFlightLogRoutes(
		() => options.projectStateDir ?? getActiveWorkspaceCwd(),
	);
	const projectRoutes = createProjectRoutes();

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
			// Health check
			if (method === "GET" && pathname === "/api/health") {
				await handleHealthCheck(ctx);
				return;
			}

			// FS routes
			if (method === "GET" && pathname === "/api/fs/list-dirs") {
				await handleFsListDirs(ctx);
				return;
			}

			let params: Record<string, string> | null;

			// Project routes (more specific /active and /register before /:id)
			if (method === "GET" && pathname === "/api/projects/active") {
				await projectRoutes.getActiveProject(ctx);
				return;
			}
			if (method === "GET" && pathname === "/api/projects") {
				await projectRoutes.listProjects(ctx);
				return;
			}
			if (method === "POST" && pathname === "/api/projects/register") {
				await projectRoutes.registerProject(ctx);
				return;
			}
			if (method === "POST" && pathname === "/api/projects/switch") {
				await projectRoutes.switchProject(ctx);
				return;
			}
			if (method === "DELETE" && (params = matchRoute("/api/projects/:id", pathname))) {
				ctx.params = params;
				await projectRoutes.removeProject(ctx);
				return;
			}

			// Mission routes
			if (method === "GET" && pathname === "/api/missions") {
				await missionRoutes.listMissions(ctx);
				return;
			}
			if (method === "POST" && pathname === "/api/missions") {
				await missionRoutes.createMission(ctx);
				return;
			}

			// Parameterized mission sub-routes (more specific first)

			if (method === "POST" && (params = matchRoute("/api/missions/:id/swarm", pathname))) {
				ctx.params = params;
				await swarmRoutes.launchSwarm(ctx);
				return;
			}
			if (method === "POST" && (params = matchRoute("/api/missions/:id/todo/:index/solve", pathname))) {
				ctx.params = params;
				await swarmRoutes.solveTodoItem(ctx);
				return;
			}
			if (method === "POST" && (params = matchRoute("/api/missions/:id/launch", pathname))) {
				ctx.params = params;
				await missionRoutes.launchAstronaut(ctx);
				return;
			}
			if (method === "POST" && (params = matchRoute("/api/missions/:id/crew-deploy", pathname))) {
				ctx.params = params;
				await missionRoutes.crewDeploy(ctx);
				return;
			}
			if (method === "GET" && (params = matchRoute("/api/missions/:id/briefing/:file", pathname))) {
				ctx.params = params;
				await missionRoutes.readBriefingFile(ctx);
				return;
			}
			if (method === "GET" && (params = matchRoute("/api/missions/:id/briefing", pathname))) {
				ctx.params = params;
				await missionRoutes.readBriefing(ctx);
				return;
			}
			if (method === "POST" && (params = matchRoute("/api/missions/:id/flight-plan", pathname))) {
				ctx.params = params;
				await missionRoutes.addObjective(ctx);
				return;
			}
			if (method === "PATCH" && (params = matchRoute("/api/missions/:id/flight-plan", pathname))) {
				ctx.params = params;
				await missionRoutes.updateFlightPlan(ctx);
				return;
			}
			if (method === "GET" && (params = matchRoute("/api/missions/:id", pathname))) {
				ctx.params = params;
				await missionRoutes.getMission(ctx);
				return;
			}
			if (method === "PATCH" && (params = matchRoute("/api/missions/:id", pathname))) {
				ctx.params = params;
				await missionRoutes.updateMission(ctx);
				return;
			}
			if (method === "DELETE" && (params = matchRoute("/api/missions/:id", pathname))) {
				ctx.params = params;
				await missionRoutes.deleteMission(ctx);
				return;
			}

			// Astronaut routes
			if (method === "GET" && pathname === "/api/astronauts") {
				await astronautRoutes.listAstronauts(ctx);
				return;
			}
			if (method === "PATCH" && (params = matchRoute("/api/astronauts/:id", pathname))) {
				ctx.params = params;
				await astronautRoutes.renameAstronaut(ctx);
				return;
			}
			if (method === "DELETE" && (params = matchRoute("/api/astronauts/:id", pathname))) {
				ctx.params = params;
				await astronautRoutes.abortAstronaut(ctx);
				return;
			}

			// Comms routes
			if (method === "POST" && pathname === "/api/comms/send") {
				await commsRoutes.sendMessage(ctx);
				return;
			}
			if (method === "GET" && (params = matchRoute("/api/comms/:astronautId", pathname))) {
				ctx.params = params;
				await commsRoutes.readQueue(ctx);
				return;
			}

			// Git routes (more specific pr/merge before pr before base)
			if (method === "POST" && (params = matchRoute("/api/git/:missionId/pr/merge", pathname))) {
				ctx.params = params;
				await gitRoutes.mergePr(ctx);
				return;
			}
			if (method === "GET" && (params = matchRoute("/api/git/:missionId/pr", pathname))) {
				ctx.params = params;
				await gitRoutes.getPr(ctx);
				return;
			}
			if (method === "POST" && (params = matchRoute("/api/git/:missionId/pr", pathname))) {
				ctx.params = params;
				await gitRoutes.createPr(ctx);
				return;
			}
			if (method === "GET" && (params = matchRoute("/api/git/:missionId/status", pathname))) {
				ctx.params = params;
				await gitRoutes.getStatus(ctx);
				return;
			}
			if (method === "POST" && (params = matchRoute("/api/git/:missionId/commit", pathname))) {
				ctx.params = params;
				await gitRoutes.commit(ctx);
				return;
			}
			if (method === "POST" && (params = matchRoute("/api/git/:missionId/push", pathname))) {
				ctx.params = params;
				await gitRoutes.push(ctx);
				return;
			}
			if (method === "POST" && (params = matchRoute("/api/git/:missionId/sync", pathname))) {
				ctx.params = params;
				await gitRoutes.sync(ctx);
				return;
			}

			// Flight log routes (search before :sessionId)
			if (method === "GET" && pathname === "/api/flight-logs") {
				await flightLogRoutes.listSessions(ctx);
				return;
			}
			if (method === "GET" && pathname === "/api/flight-logs/search") {
				await flightLogRoutes.searchSessions(ctx);
				return;
			}
			if (method === "GET" && (params = matchRoute("/api/flight-logs/:sessionId/export", pathname))) {
				ctx.params = params;
				await flightLogRoutes.exportSession(ctx);
				return;
			}
			if (method === "GET" && (params = matchRoute("/api/flight-logs/:sessionId", pathname))) {
				ctx.params = params;
				await flightLogRoutes.getSession(ctx);
				return;
			}
			if (method === "DELETE" && (params = matchRoute("/api/flight-logs/:sessionId", pathname))) {
				ctx.params = params;
				await flightLogRoutes.deleteSession(ctx);
				return;
			}

			// Static file serving (SPA)
			if (webDistDir) {
				const filePath =
					pathname === "/" ? join(webDistDir, "index.html") : join(webDistDir, pathname);
				const resolvedPath =
					existsSync(filePath) && statSync(filePath).isFile()
						? filePath
						: join(webDistDir, "index.html");

				if (existsSync(resolvedPath) && statSync(resolvedPath).isFile()) {
					const ext = extname(resolvedPath);
					const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
					res.writeHead(200, { "Content-Type": contentType });
					createReadStream(resolvedPath).pipe(res);
					return;
				}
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
