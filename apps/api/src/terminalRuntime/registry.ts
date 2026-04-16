import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { MISSION_REGISTRY_VERSION, REGISTRY_PATH } from "./constants.js";
import type { MissionRegistryDocument } from "./types.js";

function emptyRegistry(): MissionRegistryDocument {
	return {
		version: MISSION_REGISTRY_VERSION,
		missions: {},
		astronauts: {},
		uiState: {},
	};
}

export function loadMissionRegistry(workspaceCwd: string): MissionRegistryDocument {
	const filePath = join(workspaceCwd, REGISTRY_PATH);
	if (!existsSync(filePath)) return emptyRegistry();
	try {
		const raw = readFileSync(filePath, "utf-8");
		return JSON.parse(raw) as MissionRegistryDocument;
	} catch {
		return emptyRegistry();
	}
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;

export function persistMissionRegistry(
	workspaceCwd: string,
	registry: MissionRegistryDocument,
): void {
	const filePath = join(workspaceCwd, REGISTRY_PATH);
	const dir = dirname(filePath);
	if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
	writeFileSync(filePath, JSON.stringify(registry, null, "\t"), "utf-8");
}

export function persistMissionRegistryDebounced(
	workspaceCwd: string,
	registry: MissionRegistryDocument,
): void {
	if (persistTimer) clearTimeout(persistTimer);
	persistTimer = setTimeout(() => {
		persistMissionRegistry(workspaceCwd, registry);
		persistTimer = null;
	}, 100);
}
