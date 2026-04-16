import { describe, expect, it } from "vitest";
import type { Mission, MissionStatus, FlightPlanItem } from "../mission.js";

describe("Mission types", () => {
	it("should create a valid mission object", () => {
		const mission: Mission = {
			missionId: "msn-001",
			displayName: "Auth System",
			description: "Implement authentication",
			status: "idle",
			flightPlan: [],
			vaultFiles: ["CONTEXT.md"],
			astronautIds: [],
			createdAt: "2026-04-15T00:00:00Z",
		};
		expect(mission.missionId).toBe("msn-001");
		expect(mission.status).toBe("idle");
	});

	it("should support flight plan items with completion state", () => {
		const item: FlightPlanItem = {
			id: "obj-1",
			content: "Set up database schema",
			done: false,
			createdAt: "2026-04-15T00:00:00Z",
		};
		expect(item.done).toBe(false);
	});
});
