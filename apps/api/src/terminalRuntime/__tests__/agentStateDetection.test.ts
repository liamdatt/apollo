import { describe, expect, it } from "vitest";
import { createStateTracker, feedOutput, detectState } from "../agentStateDetection.js";

describe("agentStateDetection", () => {
	it("should start in standby state", () => {
		const tracker = createStateTracker();
		expect(tracker.currentState).toBe("standby");
	});

	it("should detect EVA when 'esc to interrupt' is in output", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "Processing... press esc to interrupt");
		const state = detectState(tracker);
		expect(state).toBe("eva");
	});

	it("should detect awaiting_cmd when permission prompt detected", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "Allow this action? (Y/n)");
		const state = detectState(tracker);
		expect(state).toBe("awaiting_cmd");
	});

	it("should stay standby when no patterns match", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "Hello world");
		const state = detectState(tracker);
		expect(state).toBe("standby");
	});

	it("should strip ANSI codes before matching", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "\x1b[32mpress esc to interrupt\x1b[0m");
		const state = detectState(tracker);
		expect(state).toBe("eva");
	});

	it("should keep buffer within max size", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "a".repeat(1000));
		expect(tracker.buffer.length).toBeLessThanOrEqual(256);
	});
});
