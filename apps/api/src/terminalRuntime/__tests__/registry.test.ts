import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadMissionRegistry, persistMissionRegistry } from "../registry.js";
import { MISSION_REGISTRY_VERSION } from "../constants.js";

describe("registry", () => {
	let tempDir: string;

	beforeEach(() => {
		tempDir = mkdtempSync(join(tmpdir(), "apollo-test-"));
	});

	afterEach(() => {
		rmSync(tempDir, { recursive: true, force: true });
	});

	it("should return empty registry when file does not exist", () => {
		const reg = loadMissionRegistry(tempDir);
		expect(reg.version).toBe(MISSION_REGISTRY_VERSION);
		expect(Object.keys(reg.missions)).toHaveLength(0);
		expect(Object.keys(reg.astronauts)).toHaveLength(0);
	});

	it("should persist and reload registry", () => {
		const reg = loadMissionRegistry(tempDir);
		reg.missions["msn-001"] = {
			missionId: "msn-001",
			displayName: "Test",
			description: "",
			status: "idle",
			flightPlan: [],
			vaultFiles: [],
			astronautIds: [],
			createdAt: "2026-04-15T00:00:00Z",
		};
		persistMissionRegistry(tempDir, reg);
		const reloaded = loadMissionRegistry(tempDir);
		expect(reloaded.missions["msn-001"].displayName).toBe("Test");
	});
});
