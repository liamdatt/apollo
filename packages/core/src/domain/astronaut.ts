export type AstronautState = "eva" | "standby" | "awaiting_cmd" | "docked";

export type WorkspaceMode = "worktree" | "shared";

export interface AstronautSnapshot {
	astronautId: string;
	missionId: string;
	displayName: string;
	state: AstronautState;
	workspaceMode: WorkspaceMode;
	createdAt: string;
	parentAstronautId?: string;
}
