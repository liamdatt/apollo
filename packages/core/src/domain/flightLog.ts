export type FlightLogEventType =
	| "session_start"
	| "input_submit"
	| "output_chunk"
	| "state_change"
	| "session_end";

export interface FlightLogEvent {
	eventId: string;
	timestamp: string;
	type: FlightLogEventType;
	payload: Record<string, unknown>;
}

export interface FlightLogTurn {
	role: "user" | "assistant";
	content: string;
	timestamp: string;
	durationMs?: number;
}

export interface FlightLogSessionSummary {
	sessionId: string;
	astronautId: string;
	missionId: string;
	displayName: string;
	startedAt: string;
	endedAt?: string;
	eventCount: number;
	turnCount: number;
}

export interface FlightLogSessionDetail extends FlightLogSessionSummary {
	turns: FlightLogTurn[];
	events: FlightLogEvent[];
}
