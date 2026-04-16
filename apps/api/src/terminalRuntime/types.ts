import type { AstronautState, WorkspaceMode, Mission } from "@apollo/core";

export interface AstronautSession {
	astronautId: string;
	missionId: string;
	displayName: string;
	pty: any; // IPty from node-pty - typed as any to avoid import issues in tests
	wsClients: Set<any>; // WebSocket
	stateTracker: AgentStateTracker;
	scrollback: string;
	workspaceMode: WorkspaceMode;
	createdAt: string;
	parentAstronautId?: string;
	assignedTodoIndex?: number;
	workspaceCwd?: string;
}

export interface AgentStateTracker {
	currentState: AstronautState;
	buffer: string;
	lastActivityAt: number;
}

export type AstronautServerMessage =
	| { type: "state"; state: AstronautState }
	| { type: "output"; data: string }
	| { type: "history"; data: string }
	| { type: "rename"; name: string }
	| { type: "activity"; activity: Record<string, unknown> };

export interface PersistedAstronaut {
	astronautId: string;
	missionId: string;
	displayName: string;
	workspaceMode: WorkspaceMode;
	createdAt: string;
	parentAstronautId?: string;
	assignedTodoIndex?: number;
}

export interface MissionRegistryDocument {
	version: number;
	missions: Record<string, Mission>;
	astronauts: Record<string, PersistedAstronaut>;
	uiState: Record<string, unknown>;
}
