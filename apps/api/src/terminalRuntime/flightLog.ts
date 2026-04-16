import { appendFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { randomBytes } from "node:crypto";
import type { FlightLogEvent } from "@apollo/core";
import type { AstronautState } from "@apollo/core";
import { FLIGHT_LOG_DIR } from "./constants.js";

function eventId(): string { return randomBytes(8).toString("hex"); }

function makeEvent(type: FlightLogEvent["type"], payload: Record<string, unknown>): FlightLogEvent {
	return { eventId: eventId(), timestamp: new Date().toISOString(), type, payload };
}

export interface FlightLogger {
	logSessionStart(): void;
	logSessionEnd(): void;
	logInputSubmit(input: string): void;
	logOutputChunk(output: string): void;
	logStateChange(state: AstronautState): void;
}

export function createFlightLogger(
	stateDir: string, sessionId: string, astronautId: string, missionId: string,
): FlightLogger {
	const logPath = join(stateDir, FLIGHT_LOG_DIR, `${sessionId}.jsonl`);
	function append(event: FlightLogEvent): void {
		const dir = dirname(logPath);
		if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
		appendFileSync(logPath, JSON.stringify(event) + "\n", "utf-8");
	}
	return {
		logSessionStart() { append(makeEvent("session_start", { astronautId, missionId, sessionId })); },
		logSessionEnd() { append(makeEvent("session_end", { astronautId, missionId, sessionId })); },
		logInputSubmit(input) { append(makeEvent("input_submit", { input })); },
		logOutputChunk(output) { append(makeEvent("output_chunk", { output })); },
		logStateChange(state) { append(makeEvent("state_change", { state })); },
	};
}

export function readFlightLog(stateDir: string, sessionId: string): FlightLogEvent[] {
	const logPath = join(stateDir, FLIGHT_LOG_DIR, `${sessionId}.jsonl`);
	if (!existsSync(logPath)) return [];
	const lines = readFileSync(logPath, "utf-8").trim().split("\n");
	return lines.filter(Boolean).map((line) => JSON.parse(line));
}
