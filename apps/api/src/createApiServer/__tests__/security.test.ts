import { describe, expect, it } from "vitest";
import { isOriginAllowed } from "../security.js";

describe("security", () => {
	it("should allow localhost origins", () => {
		expect(isOriginAllowed("http://localhost:5173", 8787, false)).toBe(true);
		expect(isOriginAllowed("http://localhost:8787", 8787, false)).toBe(true);
		expect(isOriginAllowed("http://127.0.0.1:8787", 8787, false)).toBe(true);
	});

	it("should reject non-localhost origins when remote access disabled", () => {
		expect(isOriginAllowed("http://example.com", 8787, false)).toBe(false);
	});

	it("should allow any origin when remote access enabled", () => {
		expect(isOriginAllowed("http://example.com", 8787, true)).toBe(true);
	});
});
