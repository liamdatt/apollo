import type { AstronautState } from "@apollo/core";
import type { AgentStateTracker } from "./types.js";
import { STATE_BUFFER_SIZE } from "./constants.js";

const ANSI_REGEX = /\x1b\[[0-9;]*[a-zA-Z]/g;

const EVA_PATTERN = /esc to interrupt/i;
const PERMISSION_PATTERNS = [
	/\(Y\/n\)/,
	/\(y\/N\)/,
	/Allow/i,
	/approve/i,
	/permission/i,
	/Do you want to proceed/i,
];

function stripAnsi(text: string): string {
	return text.replace(ANSI_REGEX, "");
}

export function createStateTracker(): AgentStateTracker {
	return {
		currentState: "standby",
		buffer: "",
		lastActivityAt: Date.now(),
	};
}

export function feedOutput(tracker: AgentStateTracker, data: string): void {
	const clean = stripAnsi(data);
	tracker.buffer = (tracker.buffer + clean).slice(-STATE_BUFFER_SIZE);
	tracker.lastActivityAt = Date.now();
}

export function detectState(tracker: AgentStateTracker): AstronautState {
	const buf = tracker.buffer;

	if (EVA_PATTERN.test(buf)) {
		tracker.currentState = "eva";
		return "eva";
	}

	for (const pattern of PERMISSION_PATTERNS) {
		if (pattern.test(buf)) {
			tracker.currentState = "awaiting_cmd";
			return "awaiting_cmd";
		}
	}

	tracker.currentState = "standby";
	return "standby";
}
