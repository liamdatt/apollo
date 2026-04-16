export type MissionStatus = "idle" | "active" | "blocked" | "needs-review";

export interface FlightPlanItem {
	id: string;
	content: string;
	done: boolean;
	createdAt: string;
}

export interface Mission {
	missionId: string;
	displayName: string;
	description: string;
	status: MissionStatus;
	flightPlan: FlightPlanItem[];
	vaultFiles: string[];
	astronautIds: string[];
	createdAt: string;
}
