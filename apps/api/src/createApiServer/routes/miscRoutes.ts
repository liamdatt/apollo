import { readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import type { RouteContext } from "../types.js";
import { sendJson } from "../routeHelpers.js";

export async function handleHealthCheck(ctx: RouteContext): Promise<void> {
	sendJson(ctx.res, 200, { status: "nominal", timestamp: new Date().toISOString() });
}

const SKIP_DIRS = new Set([
	"node_modules",
	".git",
	"dist",
	"build",
	".next",
	".nuxt",
	"out",
	"coverage",
	".cache",
	".parcel-cache",
	"__pycache__",
	".tox",
	".venv",
	"venv",
]);

export async function handleFsListDirs(ctx: RouteContext): Promise<void> {
	const rawPath = ctx.query.get("path");
	const targetPath = rawPath ? rawPath : homedir();

	let entries: string[];
	try {
		entries = readdirSync(targetPath);
	} catch {
		sendJson(ctx.res, 200, {
			currentPath: targetPath,
			parentPath: dirname(targetPath),
			dirs: [],
		});
		return;
	}

	const dirs: { name: string; path: string; hasApollo: boolean }[] = [];

	for (const name of entries) {
		if (SKIP_DIRS.has(name)) continue;

		const fullPath = join(targetPath, name);
		try {
			const stat = statSync(fullPath);
			if (!stat.isDirectory()) continue;
		} catch {
			// permission error or broken symlink — skip
			continue;
		}

		const hasApollo = existsSync(join(fullPath, ".apollo", "project.json"));
		dirs.push({ name, path: fullPath, hasApollo });
	}

	// Sort: normal dirs alphabetically first, then dot-prefixed dirs alphabetically
	dirs.sort((a, b) => {
		const aHidden = a.name.startsWith(".");
		const bHidden = b.name.startsWith(".");
		if (aHidden !== bHidden) return aHidden ? 1 : -1;
		return a.name.localeCompare(b.name);
	});

	const parentPath = dirname(targetPath);

	sendJson(ctx.res, 200, {
		currentPath: targetPath,
		parentPath: parentPath === targetPath ? null : parentPath,
		dirs,
	});
}
