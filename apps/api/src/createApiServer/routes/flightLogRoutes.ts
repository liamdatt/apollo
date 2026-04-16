import { readdirSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import { readFlightLog } from "../../terminalRuntime/flightLog.js";
import { FLIGHT_LOG_DIR } from "../../terminalRuntime/constants.js";
import type { FlightLogEvent } from "@apollo/core";

export function createFlightLogRoutes(getStateDir: () => string) {
	function getLogsDir(): string {
		return join(getStateDir(), FLIGHT_LOG_DIR);
	}

	function listSessionIds(): string[] {
		const logsDir = getLogsDir();
		if (!existsSync(logsDir)) return [];
		return readdirSync(logsDir)
			.filter((f) => f.endsWith(".jsonl"))
			.map((f) => f.replace(/\.jsonl$/, ""));
	}

	async function listSessions(ctx: RouteContext): Promise<void> {
		const stateDir = getStateDir();
		const sessionIds = listSessionIds();
		const sessions = sessionIds.map((sessionId) => {
			const events = readFlightLog(stateDir, sessionId);
			const start = events.find((e) => e.type === "session_start");
			const end = events.find((e) => e.type === "session_end");
			return {
				sessionId,
				astronautId: start?.payload?.astronautId ?? null,
				missionId: start?.payload?.missionId ?? null,
				startedAt: start?.timestamp ?? null,
				endedAt: end?.timestamp ?? null,
				eventCount: events.length,
			};
		});
		sendJson(ctx.res, 200, sessions);
	}

	async function searchSessions(ctx: RouteContext): Promise<void> {
		const stateDir = getStateDir();
		const q = ctx.query.get("q");
		if (!q) {
			sendError(ctx.res, 400, "q query parameter is required");
			return;
		}

		const sessionIds = listSessionIds();
		const results: Array<{ sessionId: string; event: FlightLogEvent }> = [];

		for (const sessionId of sessionIds) {
			const events = readFlightLog(stateDir, sessionId);
			for (const event of events) {
				const text = JSON.stringify(event);
				if (text.toLowerCase().includes(q.toLowerCase())) {
					results.push({ sessionId, event });
				}
			}
		}

		sendJson(ctx.res, 200, results);
	}

	async function getSession(ctx: RouteContext): Promise<void> {
		const stateDir = getStateDir();
		const { sessionId } = ctx.params;
		const events = readFlightLog(stateDir, sessionId);
		if (events.length === 0) {
			sendError(ctx.res, 404, "Session not found");
			return;
		}
		sendJson(ctx.res, 200, { sessionId, events });
	}

	async function deleteSession(ctx: RouteContext): Promise<void> {
		const { sessionId } = ctx.params;
		const logPath = join(getLogsDir(), `${sessionId}.jsonl`);
		if (!existsSync(logPath)) {
			sendError(ctx.res, 404, "Session not found");
			return;
		}
		rmSync(logPath);
		sendJson(ctx.res, 200, { deleted: true });
	}

	async function exportSession(ctx: RouteContext): Promise<void> {
		const stateDir = getStateDir();
		const { sessionId } = ctx.params;
		const format = ctx.query.get("format") ?? "json";
		const events = readFlightLog(stateDir, sessionId);
		if (events.length === 0) {
			sendError(ctx.res, 404, "Session not found");
			return;
		}

		if (format === "md") {
			const lines: string[] = [`# Flight Log: ${sessionId}\n`];
			for (const event of events) {
				lines.push(`## ${event.type} — ${event.timestamp}`);
				lines.push("```json");
				lines.push(JSON.stringify(event.payload, null, 2));
				lines.push("```\n");
			}
			ctx.res.writeHead(200, { "Content-Type": "text/markdown" });
			ctx.res.end(lines.join("\n"));
		} else {
			sendJson(ctx.res, 200, { sessionId, events });
		}
	}

	return {
		listSessions,
		searchSessions,
		getSession,
		deleteSession,
		exportSession,
	};
}
