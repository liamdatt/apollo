import { describe, expect, it } from "vitest";
import type { AstronautSnapshot, AstronautState } from "../astronaut.js";

describe("Astronaut types", () => {
	it("should create a valid astronaut snapshot", () => {
		const ast: AstronautSnapshot = {
			astronautId: "ast-7f3a",
			missionId: "msn-001",
			displayName: "Astronaut 1",
			state: "eva",
			workspaceMode: "worktree",
			createdAt: "2026-04-15T00:00:00Z",
		};
		expect(ast.state).toBe("eva");
		expect(ast.astronautId).toMatch(/^ast-/);
	});

	it("should support all four states", () => {
		const states: AstronautState[] = ["eva", "standby", "awaiting_cmd", "docked"];
		expect(states).toHaveLength(4);
	});
});
