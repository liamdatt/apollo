import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createFlightLogger, readFlightLog } from "../flightLog.js";

describe("flightLog", () => {
	let tempDir: string;
	beforeEach(() => { tempDir = mkdtempSync(join(tmpdir(), "apollo-log-")); });
	afterEach(() => { rmSync(tempDir, { recursive: true, force: true }); });

	it("should create a log file on session start", () => {
		const logger = createFlightLogger(tempDir, "session-1", "ast-001", "msn-001");
		logger.logSessionStart();
		const logPath = join(tempDir, "flight-logs", "session-1.jsonl");
		expect(existsSync(logPath)).toBe(true);
	});

	it("should write events and read them back", () => {
		const logger = createFlightLogger(tempDir, "session-1", "ast-001", "msn-001");
		logger.logSessionStart();
		logger.logStateChange("eva");
		logger.logInputSubmit("hello");
		logger.logOutputChunk("world");
		logger.logSessionEnd();
		const events = readFlightLog(tempDir, "session-1");
		expect(events).toHaveLength(5);
		expect(events[0].type).toBe("session_start");
		expect(events[4].type).toBe("session_end");
	});
});
