import { createServer } from "node:net";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import os from "node:os";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

const DEFAULT_PORT = 8787;
const API_BASE = `http://127.0.0.1:${DEFAULT_PORT}`;

// ── helpers ────────────────────────────────────────────────────────────────

async function apiFetch(path: string, init?: RequestInit): Promise<unknown> {
	const res = await fetch(`${API_BASE}${path}`, {
		headers: { "Content-Type": "application/json" },
		...init,
	});
	const body = await res.json();
	if (!res.ok) {
		const msg = (body as Record<string, unknown>).error ?? res.statusText;
		throw new Error(String(msg));
	}
	return body;
}

function findFreePort(preferred: number): Promise<number> {
	return new Promise((resolve) => {
		const srv = createServer();
		srv.listen(preferred, "127.0.0.1", () => {
			const addr = srv.address();
			const p = typeof addr === "object" && addr ? addr.port : preferred;
			srv.close(() => resolve(p));
		});
		srv.on("error", () => {
			// preferred taken — let OS pick
			const fallback = createServer();
			fallback.listen(0, "127.0.0.1", () => {
				const addr = fallback.address();
				const p = typeof addr === "object" && addr ? addr.port : DEFAULT_PORT;
				fallback.close(() => resolve(p));
			});
		});
	});
}

function checkPrerequisite(cmd: string): boolean {
	try {
		execSync(`which ${cmd}`, { stdio: "pipe" });
		return true;
	} catch {
		return false;
	}
}

function prettyJson(data: unknown): void {
	console.log(JSON.stringify(data, null, 2));
}

// ── commands ───────────────────────────────────────────────────────────────

async function cmdStart(args: string[]): Promise<void> {
	const openBrowser = !args.includes("--no-open");

	if (!checkPrerequisite("git")) {
		console.warn("Warning: git not found in PATH. Some features may not work.");
	}
	if (!checkPrerequisite("claude")) {
		console.warn("Warning: claude not found in PATH. Astronaut sessions may fail.");
	}

	const port = await findFreePort(DEFAULT_PORT);
	const workspaceCwd = process.env.APOLLO_WORKSPACE_CWD ?? process.cwd();
	const webDistDir = process.env.APOLLO_WEB_DIST_DIR ?? join(__dirname, "../../web/dist");

	const { createApiServer } = await import("./createApiServer/requestHandler.js");
	const api = createApiServer({
		host: "127.0.0.1",
		port,
		allowRemoteAccess: false,
		workspaceCwd,
		webDistDir,
	});

	await api.start();
	const url = `http://127.0.0.1:${port}`;
	console.log(`Apollo Mission Control API running at ${url}`);

	if (openBrowser) {
		const platform = process.platform;
		try {
			if (platform === "darwin") execSync(`open "${url}"`, { stdio: "pipe" });
			else if (platform === "win32") execSync(`start "${url}"`, { stdio: "pipe" });
			else execSync(`xdg-open "${url}"`, { stdio: "pipe" });
		} catch {
			// silently ignore if browser open fails
		}
	}

	// Keep process alive
	process.on("SIGINT", async () => {
		console.log("\nShutting down...");
		await api.stop();
		process.exit(0);
	});
}

async function cmdInit(args: string[]): Promise<void> {
	const name = args[0] ?? "Apollo Project";
	const cwd = process.cwd();
	const apolloDir = join(cwd, ".apollo");

	mkdirSync(join(apolloDir, "state"), { recursive: true });
	mkdirSync(join(apolloDir, "missions"), { recursive: true });
	mkdirSync(join(apolloDir, "worktrees"), { recursive: true });

	const projectId = "proj-" + randomBytes(4).toString("hex");
	const project = {
		projectId,
		displayName: name,
		createdAt: new Date().toISOString(),
	};
	writeFileSync(join(apolloDir, "project.json"), JSON.stringify(project, null, 2), "utf-8");

	// Ensure .apollo is in .gitignore
	const gitignorePath = join(cwd, ".gitignore");
	const line = ".apollo/state/\n.apollo/worktrees/\n";
	if (existsSync(gitignorePath)) {
		const existing = readFileSync(gitignorePath, "utf-8");
		if (!existing.includes(".apollo/state/")) {
			writeFileSync(gitignorePath, existing + "\n" + line, "utf-8");
		}
	} else {
		writeFileSync(gitignorePath, line, "utf-8");
	}

	// Register in global registry
	const globalApolloDir = join(os.homedir(), ".apollo");
	const globalProjectsFile = join(globalApolloDir, "projects.json");
	try {
		if (!existsSync(globalApolloDir)) {
			mkdirSync(globalApolloDir, { recursive: true });
		}
		let projects: Array<{
			projectId: string;
			displayName: string;
			path: string;
			createdAt: string;
			lastOpenedAt: string;
		}> = [];
		if (existsSync(globalProjectsFile)) {
			try {
				const raw = readFileSync(globalProjectsFile, "utf-8");
				const data = JSON.parse(raw) as { projects?: typeof projects };
				projects = Array.isArray(data.projects) ? data.projects : [];
			} catch {
				projects = [];
			}
		}
		// Idempotent — skip if already registered
		if (!projects.find((p) => p.path === cwd)) {
			const now = new Date().toISOString();
			projects.push({ projectId, displayName: name, path: cwd, createdAt: now, lastOpenedAt: now });
			writeFileSync(globalProjectsFile, JSON.stringify({ projects }, null, 2), "utf-8");
		}
	} catch {
		// Non-fatal — global registration failing shouldn't block init
	}

	console.log(`Initialized Apollo project: ${name} (${projectId})`);
	console.log(`  Created: ${apolloDir}`);
}

async function cmdProjects(): Promise<void> {
	const globalProjectsFile = join(os.homedir(), ".apollo", "projects.json");
	if (!existsSync(globalProjectsFile)) {
		console.log("No projects registered. Run `apollo init` in a project directory.");
		return;
	}
	try {
		const raw = readFileSync(globalProjectsFile, "utf-8");
		const data = JSON.parse(raw) as {
			projects?: Array<{
				projectId: string;
				displayName: string;
				path: string;
				createdAt: string;
				lastOpenedAt: string;
			}>;
		};
		const projects = Array.isArray(data.projects) ? data.projects : [];
		if (projects.length === 0) {
			console.log("No projects registered.");
			return;
		}
		const sorted = projects
			.slice()
			.sort((a, b) => new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime());
		console.log(`\nRegistered Apollo Projects (${sorted.length}):\n`);
		for (const p of sorted) {
			const lastOpened = new Date(p.lastOpenedAt).toLocaleString();
			const stale = !existsSync(join(p.path, ".apollo", "project.json")) ? " [stale]" : "";
			console.log(`  ${p.displayName}${stale}`);
			console.log(`    id:          ${p.projectId}`);
			console.log(`    path:        ${p.path}`);
			console.log(`    last opened: ${lastOpened}`);
			console.log();
		}
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`Failed to read projects: ${message}`);
	}
}

async function cmdMissionCreate(args: string[]): Promise<void> {
	const name = args.join(" ");
	if (!name) {
		console.error("Usage: apollo mission create <name>");
		process.exit(1);
	}
	const mission = await apiFetch("/api/missions", {
		method: "POST",
		body: JSON.stringify({ name }),
	});
	prettyJson(mission);
}

async function cmdMissionList(): Promise<void> {
	const missions = await apiFetch("/api/missions");
	prettyJson(missions);
}

async function cmdMissionLaunch(args: string[]): Promise<void> {
	const id = args[0];
	if (!id) {
		console.error("Usage: apollo mission launch <id>");
		process.exit(1);
	}
	const result = await apiFetch(`/api/missions/${id}/launch`, {
		method: "POST",
		body: JSON.stringify({}),
	});
	prettyJson(result);
}

async function cmdCommsSend(args: string[]): Promise<void> {
	const [id, ...rest] = args;
	const message = rest.join(" ");
	if (!id || !message) {
		console.error("Usage: apollo comms send <astronautId> <message>");
		process.exit(1);
	}
	const result = await apiFetch("/api/comms/send", {
		method: "POST",
		body: JSON.stringify({
			fromAstronautId: "cli",
			toAstronautId: id,
			content: message,
		}),
	});
	prettyJson(result);
}

async function cmdCommsList(args: string[]): Promise<void> {
	const id = args[0];
	if (!id) {
		console.error("Usage: apollo comms list <astronautId>");
		process.exit(1);
	}
	const queue = await apiFetch(`/api/comms/${id}`);
	prettyJson(queue);
}

// ── router ─────────────────────────────────────────────────────────────────

export async function runCli(argv: string[] = process.argv.slice(2)): Promise<void> {
	const [cmd, sub, ...rest] = argv;

	try {
		if (!cmd || cmd === "start") {
			await cmdStart(sub ? [sub, ...rest] : rest);
			return;
		}

		if (cmd === "init") {
			await cmdInit(sub ? [sub, ...rest] : rest);
			return;
		}

		if (cmd === "projects") {
			await cmdProjects();
			return;
		}

		if (cmd === "mission") {
			if (sub === "create") {
				await cmdMissionCreate(rest);
				return;
			}
			if (sub === "list") {
				await cmdMissionList();
				return;
			}
			if (sub === "launch") {
				await cmdMissionLaunch(rest);
				return;
			}
			console.error(`Unknown mission subcommand: ${sub}`);
			process.exit(1);
		}

		if (cmd === "comms") {
			if (sub === "send") {
				await cmdCommsSend(rest);
				return;
			}
			if (sub === "list") {
				await cmdCommsList(rest);
				return;
			}
			console.error(`Unknown comms subcommand: ${sub}`);
			process.exit(1);
		}

		console.error(`Unknown command: ${cmd}`);
		console.error("Usage: apollo [start|init|projects|mission|comms]");
		process.exit(1);
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`Error: ${message}`);
		process.exit(1);
	}
}
