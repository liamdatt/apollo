import { describe, expect, it } from "vitest";
import { matchRoute } from "../routeHelpers.js";

describe("matchRoute", () => {
	it("should match exact paths", () => {
		expect(matchRoute("/api/missions", "/api/missions")).toEqual({});
	});

	it("should extract params", () => {
		expect(matchRoute("/api/missions/:id", "/api/missions/msn-001")).toEqual({ id: "msn-001" });
	});

	it("should return null for non-matching paths", () => {
		expect(matchRoute("/api/missions/:id", "/api/astronauts/ast-001")).toBeNull();
	});

	it("should return null for different length paths", () => {
		expect(matchRoute("/api/missions/:id", "/api/missions/msn-001/extra")).toBeNull();
	});
});
