import { describe, expect, it } from "vitest";
import { getAstronautId } from "../protocol.js";

describe("protocol", () => {
	it("should extract astronaut ID from WebSocket URL", () => {
		expect(getAstronautId("/api/astronauts/ast-7f3a/ws")).toBe("ast-7f3a");
	});

	it("should return null for non-matching URLs", () => {
		expect(getAstronautId("/api/missions")).toBeNull();
	});
});
