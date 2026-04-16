# Apollo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a retro-NASA-themed agent orchestration dashboard for managing multiple Claude Code terminal sessions in parallel.

**Architecture:** TypeScript pnpm monorepo with three packages: `packages/core` (shared domain types), `apps/api` (Node.js HTTP + WebSocket server with PTY management), and `apps/web` (React 19 + Vite + Tailwind dashboard). Hexagonal architecture in core with domain/ports/adapters separation.

**Tech Stack:** TypeScript, Node.js 22+, pnpm workspaces, React 19, Vite 6, Tailwind CSS, xterm.js, d3-force, node-pty, ws, Vitest, Biome

---

### Task 1: Monorepo Scaffold & Build Configuration

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.json`
- Create: `tsconfig.base.json`
- Create: `biome.json`
- Create: `.gitignore`
- Create: `packages/core/package.json`
- Create: `packages/core/tsconfig.json`
- Create: `packages/core/src/index.ts`
- Create: `apps/api/package.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/src/index.ts`
- Create: `apps/web/package.json`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/tsconfig.app.json`
- Create: `apps/web/tsconfig.node.json`
- Create: `apps/web/vite.config.ts`
- Create: `apps/web/tailwind.config.ts`
- Create: `apps/web/postcss.config.js`
- Create: `apps/web/index.html`
- Create: `apps/web/src/main.tsx`
- Create: `apps/web/src/App.tsx`
- Create: `apps/web/src/index.css`

- [ ] **Step 1: Initialize git repo**

```bash
cd /Users/liamdatt/Desktop/apollo
git init
```

- [ ] **Step 2: Create root package.json**

```json
{
  "name": "apollo",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "pnpm -r --parallel dev",
    "build": "pnpm -r build",
    "test": "pnpm -r test",
    "lint": "biome check .",
    "lint:fix": "biome check --write ."
  },
  "devDependencies": {
    "@biomejs/biome": "^1.9.0",
    "typescript": "^5.7.0"
  },
  "engines": {
    "node": ">=22.0.0"
  }
}
```

- [ ] **Step 3: Create pnpm-workspace.yaml**

```yaml
packages:
  - "packages/*"
  - "apps/*"
```

- [ ] **Step 4: Create tsconfig.base.json with shared compiler options**

```json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "dist",
    "rootDir": "src"
  }
}
```

- [ ] **Step 5: Create root tsconfig.json referencing workspaces**

```json
{
  "files": [],
  "references": [
    { "path": "packages/core" },
    { "path": "apps/api" },
    { "path": "apps/web/tsconfig.app.json" },
    { "path": "apps/web/tsconfig.node.json" }
  ]
}
```

- [ ] **Step 6: Create biome.json**

```json
{
  "$schema": "https://biomejs.dev/schemas/1.9.0/schema.json",
  "organizeImports": { "enabled": true },
  "linter": {
    "enabled": true,
    "rules": { "recommended": true }
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "tab"
  },
  "files": {
    "ignore": ["node_modules", "dist", ".apollo"]
  }
}
```

- [ ] **Step 7: Create .gitignore**

```
node_modules/
dist/
.apollo/
.superpowers/
*.tsbuildinfo
```

- [ ] **Step 8: Create packages/core scaffold**

`packages/core/package.json`:
```json
{
  "name": "@apollo/core",
  "version": "0.0.1",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "test": "vitest run"
  },
  "devDependencies": {
    "vitest": "^3.0.0"
  }
}
```

`packages/core/tsconfig.json`:
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src"]
}
```

`packages/core/src/index.ts`:
```ts
export * from "./domain/mission.js";
export * from "./domain/astronaut.js";
export * from "./domain/comms.js";
export * from "./domain/git.js";
export * from "./domain/flightLog.js";
export * from "./domain/uiState.js";
```

- [ ] **Step 9: Create apps/api scaffold**

`apps/api/package.json`:
```json
{
  "name": "@apollo/api",
  "version": "0.0.1",
  "type": "module",
  "scripts": {
    "build": "tsc",
    "dev": "node --watch --experimental-strip-types src/server.ts",
    "test": "vitest run"
  },
  "dependencies": {
    "@apollo/core": "workspace:*",
    "node-pty": "^1.1.0",
    "ws": "^8.19.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@types/ws": "^8.5.0",
    "vitest": "^3.0.0"
  }
}
```

`apps/api/tsconfig.json`:
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src"],
  "references": [{ "path": "../../packages/core" }]
}
```

`apps/api/src/index.ts`:
```ts
export { createApiServer } from "./createApiServer/requestHandler.js";
```

- [ ] **Step 10: Create apps/web scaffold with Vite + React + Tailwind**

`apps/web/package.json`:
```json
{
  "name": "@apollo/web",
  "version": "0.0.1",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b tsconfig.app.json && vite build",
    "preview": "vite preview",
    "test": "vitest run"
  },
  "dependencies": {
    "@apollo/core": "workspace:*",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "xterm": "^5.3.0",
    "@xterm/addon-fit": "^0.10.0",
    "d3-force": "^3.0.0",
    "lucide-react": "^0.468.0",
    "marked": "^17.0.0"
  },
  "devDependencies": {
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@types/d3-force": "^3.0.0",
    "@vitejs/plugin-react": "^4.3.0",
    "autoprefixer": "^10.4.0",
    "postcss": "^8.4.0",
    "tailwindcss": "^3.4.0",
    "vite": "^6.2.0",
    "vitest": "^3.0.0"
  }
}
```

`apps/web/vite.config.ts`:
```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react()],
	server: {
		proxy: {
			"/api": {
				target: "http://localhost:8787",
				ws: true,
			},
		},
	},
});
```

`apps/web/tailwind.config.ts`:
```ts
import type { Config } from "tailwindcss";

export default {
	content: ["./index.html", "./src/**/*.{ts,tsx}"],
	theme: {
		extend: {
			colors: {
				"bg-deep": "#0a0e17",
				"bg-surface": "#0c1222",
				amber: "#f59e0b",
				green: "#22c55e",
				blue: "#3b82f6",
				purple: "#a855f7",
				red: "#ef4444",
				gray: "#6b7280",
			},
			fontFamily: {
				mono: ["JetBrains Mono", "Courier New", "monospace"],
			},
		},
	},
	plugins: [],
} satisfies Config;
```

`apps/web/postcss.config.js`:
```js
export default {
	plugins: {
		tailwindcss: {},
		autoprefixer: {},
	},
};
```

`apps/web/index.html`:
```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Apollo — Mission Control</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
  </head>
  <body class="bg-bg-deep text-white font-mono">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`apps/web/src/index.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  margin: 0;
  min-height: 100vh;
  background-color: #0a0e17;
  color: white;
  font-family: "JetBrains Mono", "Courier New", monospace;
}
```

`apps/web/src/main.tsx`:
```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
```

`apps/web/src/App.tsx`:
```tsx
export function App() {
	return (
		<div className="min-h-screen flex items-center justify-center">
			<div className="text-center">
				<div className="text-amber text-2xl font-bold tracking-[4px]">
					APOLLO MISSION CONTROL
				</div>
				<div className="text-amber/50 text-xs tracking-[2px] mt-2">
					SYSTEMS NOMINAL
				</div>
			</div>
		</div>
	);
}
```

`apps/web/tsconfig.app.json`:
```json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true
  },
  "include": ["src"],
  "references": [{ "path": "../../packages/core" }, { "path": "./tsconfig.node.json" }]
}
```

`apps/web/tsconfig.node.json`:
```json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["vite.config.ts", "tailwind.config.ts", "postcss.config.js"]
}
```

- [ ] **Step 11: Install dependencies**

```bash
pnpm install
```

- [ ] **Step 12: Verify builds work**

```bash
pnpm build
```

Expected: all three packages compile without errors.

- [ ] **Step 13: Verify web dev server starts**

```bash
cd apps/web && pnpm dev
```

Expected: Vite dev server starts, shows "APOLLO MISSION CONTROL" at localhost:5173.

- [ ] **Step 14: Commit**

```bash
git add -A
git commit -m "feat: scaffold monorepo with core, api, and web packages"
```

---

### Task 2: Core Domain Types

**Files:**
- Create: `packages/core/src/domain/mission.ts`
- Create: `packages/core/src/domain/astronaut.ts`
- Create: `packages/core/src/domain/comms.ts`
- Create: `packages/core/src/domain/git.ts`
- Create: `packages/core/src/domain/flightLog.ts`
- Create: `packages/core/src/domain/uiState.ts`
- Create: `packages/core/src/domain/setup.ts`
- Test: `packages/core/src/domain/__tests__/mission.test.ts`
- Test: `packages/core/src/domain/__tests__/astronaut.test.ts`

- [ ] **Step 1: Write failing test for mission types**

`packages/core/src/domain/__tests__/mission.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd packages/core && npx vitest run src/domain/__tests__/mission.test.ts
```

Expected: FAIL — cannot find module `../mission.js`

- [ ] **Step 3: Implement mission.ts**

`packages/core/src/domain/mission.ts`:
```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd packages/core && npx vitest run src/domain/__tests__/mission.test.ts
```

Expected: PASS

- [ ] **Step 5: Write failing test for astronaut types**

`packages/core/src/domain/__tests__/astronaut.test.ts`:
```ts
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
```

- [ ] **Step 6: Run test to verify it fails**

```bash
cd packages/core && npx vitest run src/domain/__tests__/astronaut.test.ts
```

Expected: FAIL — cannot find module `../astronaut.js`

- [ ] **Step 7: Implement astronaut.ts**

`packages/core/src/domain/astronaut.ts`:
```ts
export type AstronautState = "eva" | "standby" | "awaiting_cmd" | "docked";

export type WorkspaceMode = "worktree" | "shared";

export interface AstronautSnapshot {
	astronautId: string;
	missionId: string;
	displayName: string;
	state: AstronautState;
	workspaceMode: WorkspaceMode;
	createdAt: string;
	parentAstronautId?: string;
}
```

- [ ] **Step 8: Run test to verify it passes**

```bash
cd packages/core && npx vitest run src/domain/__tests__/astronaut.test.ts
```

Expected: PASS

- [ ] **Step 9: Implement remaining domain types (no tests needed — pure type definitions)**

`packages/core/src/domain/comms.ts`:
```ts
export interface RadioMessage {
	messageId: string;
	fromAstronautId: string;
	toAstronautId: string;
	content: string;
	timestamp: string;
	delivered: boolean;
}
```

`packages/core/src/domain/git.ts`:
```ts
export interface MissionGitStatus {
	branch: string;
	isDirty: boolean;
	ahead: number;
	behind: number;
	changedFiles: string[];
}

export interface MissionPullRequest {
	number: number;
	title: string;
	url: string;
	state: "open" | "closed" | "merged";
}
```

`packages/core/src/domain/flightLog.ts`:
```ts
export type FlightLogEventType =
	| "session_start"
	| "input_submit"
	| "output_chunk"
	| "state_change"
	| "session_end";

export interface FlightLogEvent {
	eventId: string;
	timestamp: string;
	type: FlightLogEventType;
	payload: Record<string, unknown>;
}

export interface FlightLogTurn {
	role: "user" | "assistant";
	content: string;
	timestamp: string;
	durationMs?: number;
}

export interface FlightLogSessionSummary {
	sessionId: string;
	astronautId: string;
	missionId: string;
	displayName: string;
	startedAt: string;
	endedAt?: string;
	eventCount: number;
	turnCount: number;
}

export interface FlightLogSessionDetail extends FlightLogSessionSummary {
	turns: FlightLogTurn[];
	events: FlightLogEvent[];
}
```

`packages/core/src/domain/uiState.ts`:
```ts
export interface UiState {
	sidebarVisible: boolean;
	sidebarWidth: number;
	soundEnabled: boolean;
	activeView: string;
	terminalLayout: Record<string, unknown>;
}
```

`packages/core/src/domain/setup.ts`:
```ts
export type SetupStep =
	| "initialize-workspace"
	| "ensure-gitignore"
	| "check-claude"
	| "check-git"
	| "create-mission";

export interface SetupResult {
	step: SetupStep;
	success: boolean;
	message: string;
}
```

- [ ] **Step 10: Update packages/core/src/index.ts to export all domain types**

```ts
export * from "./domain/mission.js";
export * from "./domain/astronaut.js";
export * from "./domain/comms.js";
export * from "./domain/git.js";
export * from "./domain/flightLog.js";
export * from "./domain/uiState.js";
export * from "./domain/setup.js";
```

- [ ] **Step 11: Run all core tests**

```bash
cd packages/core && npx vitest run
```

Expected: all tests PASS

- [ ] **Step 12: Commit**

```bash
git add packages/core/
git commit -m "feat: add core domain types for missions, astronauts, comms, git, flight logs"
```

---

### Task 3: API Server Foundation — HTTP Server + Security + Route Dispatch

**Files:**
- Create: `apps/api/src/server.ts`
- Create: `apps/api/src/createApiServer/requestHandler.ts`
- Create: `apps/api/src/createApiServer/security.ts`
- Create: `apps/api/src/createApiServer/upgradeHandler.ts`
- Create: `apps/api/src/createApiServer/routeHelpers.ts`
- Create: `apps/api/src/createApiServer/types.ts`
- Create: `apps/api/src/createApiServer/routes/miscRoutes.ts`
- Test: `apps/api/src/createApiServer/__tests__/security.test.ts`
- Test: `apps/api/src/createApiServer/__tests__/requestHandler.test.ts`

- [ ] **Step 1: Write failing test for security module**

`apps/api/src/createApiServer/__tests__/security.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && npx vitest run src/createApiServer/__tests__/security.test.ts
```

Expected: FAIL — cannot find module `../security.js`

- [ ] **Step 3: Implement security.ts**

`apps/api/src/createApiServer/security.ts`:
```ts
export function isOriginAllowed(
	origin: string,
	serverPort: number,
	allowRemoteAccess: boolean,
): boolean {
	if (allowRemoteAccess) return true;

	try {
		const url = new URL(origin);
		const host = url.hostname;
		return host === "localhost" || host === "127.0.0.1" || host === "::1";
	} catch {
		return false;
	}
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd apps/api && npx vitest run src/createApiServer/__tests__/security.test.ts
```

Expected: PASS

- [ ] **Step 5: Implement types.ts**

`apps/api/src/createApiServer/types.ts`:
```ts
import type { IncomingMessage, ServerResponse } from "node:http";

export interface RouteContext {
	req: IncomingMessage;
	res: ServerResponse;
	pathname: string;
	params: Record<string, string>;
	query: URLSearchParams;
	body: () => Promise<unknown>;
}

export type RouteHandler = (ctx: RouteContext) => Promise<void>;

export interface ServerOptions {
	host: string;
	port: number;
	allowRemoteAccess: boolean;
	workspaceCwd: string;
	projectStateDir?: string;
	webDistDir?: string;
}
```

- [ ] **Step 6: Implement routeHelpers.ts**

`apps/api/src/createApiServer/routeHelpers.ts`:
```ts
import type { IncomingMessage, ServerResponse } from "node:http";

export function sendJson(res: ServerResponse, status: number, data: unknown): void {
	res.writeHead(status, { "Content-Type": "application/json" });
	res.end(JSON.stringify(data));
}

export function sendError(res: ServerResponse, status: number, message: string): void {
	sendJson(res, status, { error: message });
}

export async function readBody(req: IncomingMessage): Promise<unknown> {
	return new Promise((resolve, reject) => {
		let data = "";
		req.on("data", (chunk) => { data += chunk; });
		req.on("end", () => {
			try {
				resolve(data ? JSON.parse(data) : {});
			} catch {
				reject(new Error("Invalid JSON body"));
			}
		});
		req.on("error", reject);
	});
}

export function matchRoute(
	pattern: string,
	pathname: string,
): Record<string, string> | null {
	const patternParts = pattern.split("/");
	const pathParts = pathname.split("/");

	if (patternParts.length !== pathParts.length) return null;

	const params: Record<string, string> = {};
	for (let i = 0; i < patternParts.length; i++) {
		if (patternParts[i].startsWith(":")) {
			params[patternParts[i].slice(1)] = pathParts[i];
		} else if (patternParts[i] !== pathParts[i]) {
			return null;
		}
	}
	return params;
}
```

- [ ] **Step 7: Implement miscRoutes.ts (health check)**

`apps/api/src/createApiServer/routes/miscRoutes.ts`:
```ts
import type { RouteContext } from "../types.js";
import { sendJson } from "../routeHelpers.js";

export async function handleHealthCheck(ctx: RouteContext): Promise<void> {
	sendJson(ctx.res, 200, { status: "nominal", timestamp: new Date().toISOString() });
}
```

- [ ] **Step 8: Implement requestHandler.ts**

`apps/api/src/createApiServer/requestHandler.ts`:
```ts
import { createServer, type Server } from "node:http";
import type { ServerOptions, RouteContext } from "./types.js";
import { isOriginAllowed } from "./security.js";
import { sendError, sendJson, readBody, matchRoute } from "./routeHelpers.js";
import { handleHealthCheck } from "./routes/miscRoutes.js";

export function createApiServer(options: ServerOptions) {
	const { host, port, allowRemoteAccess } = options;

	const server: Server = createServer(async (req, res) => {
		const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
		const pathname = url.pathname;
		const method = req.method ?? "GET";

		// CORS
		const origin = req.headers.origin;
		if (origin && !isOriginAllowed(origin, port, allowRemoteAccess)) {
			sendError(res, 403, "Origin not allowed");
			return;
		}
		if (origin) {
			res.setHeader("Access-Control-Allow-Origin", origin);
			res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
			res.setHeader("Access-Control-Allow-Headers", "Content-Type");
		}
		if (method === "OPTIONS") {
			res.writeHead(204);
			res.end();
			return;
		}

		const ctx: RouteContext = {
			req,
			res,
			pathname,
			params: {},
			query: url.searchParams,
			body: () => readBody(req),
		};

		try {
			// Health check
			if (method === "GET" && pathname === "/api/health") {
				await handleHealthCheck(ctx);
				return;
			}

			sendError(res, 404, "Not found");
		} catch (err) {
			const message = err instanceof Error ? err.message : "Internal server error";
			sendError(res, 500, message);
		}
	});

	return {
		server,
		start: () =>
			new Promise<void>((resolve) => {
				server.listen(port, host, () => resolve());
			}),
		stop: () =>
			new Promise<void>((resolve) => {
				server.close(() => resolve());
			}),
	};
}
```

- [ ] **Step 9: Write test for request handler health check**

`apps/api/src/createApiServer/__tests__/requestHandler.test.ts`:
```ts
import { describe, expect, it, afterEach } from "vitest";
import { createApiServer } from "../requestHandler.js";

describe("requestHandler", () => {
	let stop: () => Promise<void>;

	afterEach(async () => {
		if (stop) await stop();
	});

	it("should respond to health check", async () => {
		const api = createApiServer({
			host: "127.0.0.1",
			port: 0,
			allowRemoteAccess: false,
			workspaceCwd: process.cwd(),
		});
		await api.start();
		const addr = api.server.address();
		const port = typeof addr === "object" && addr ? addr.port : 0;
		stop = api.stop;

		const res = await fetch(`http://127.0.0.1:${port}/api/health`);
		const body = await res.json();
		expect(res.status).toBe(200);
		expect(body.status).toBe("nominal");
	});

	it("should return 404 for unknown routes", async () => {
		const api = createApiServer({
			host: "127.0.0.1",
			port: 0,
			allowRemoteAccess: false,
			workspaceCwd: process.cwd(),
		});
		await api.start();
		const addr = api.server.address();
		const port = typeof addr === "object" && addr ? addr.port : 0;
		stop = api.stop;

		const res = await fetch(`http://127.0.0.1:${port}/api/nonexistent`);
		expect(res.status).toBe(404);
	});
});
```

- [ ] **Step 10: Run test to verify it passes**

```bash
cd apps/api && npx vitest run
```

Expected: all tests PASS

- [ ] **Step 11: Implement server.ts entry point**

`apps/api/src/server.ts`:
```ts
import { createApiServer } from "./createApiServer/requestHandler.js";

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.APOLLO_API_PORT ?? process.env.PORT ?? 8787);
const allowRemoteAccess = !!process.env.APOLLO_ALLOW_REMOTE_ACCESS;
const workspaceCwd = process.env.APOLLO_WORKSPACE_CWD ?? process.cwd();

const api = createApiServer({ host, port, allowRemoteAccess, workspaceCwd });

await api.start();
console.log(`🚀 Apollo Mission Control API listening on http://${host}:${port}`);
```

- [ ] **Step 12: Commit**

```bash
git add apps/api/
git commit -m "feat: add API server foundation with HTTP handler, security, and health check"
```

---

### Task 4: Terminal Runtime — Constants, Types, Agent State Detection

**Files:**
- Create: `apps/api/src/terminalRuntime/constants.ts`
- Create: `apps/api/src/terminalRuntime/types.ts`
- Create: `apps/api/src/terminalRuntime/agentStateDetection.ts`
- Test: `apps/api/src/terminalRuntime/__tests__/agentStateDetection.test.ts`

- [ ] **Step 1: Implement constants.ts**

`apps/api/src/terminalRuntime/constants.ts`:
```ts
export const ASTRONAUT_ID_PREFIX = "ast-";
export const MISSION_ID_PREFIX = "msn-";
export const MISSION_REGISTRY_VERSION = 1;
export const REGISTRY_PATH = ".apollo/state/missions.json";
export const FLIGHT_LOG_DIR = "flight-logs";
export const WORKTREE_DIR = ".apollo/worktrees";
export const MISSION_DIR = ".apollo/missions";
export const BRANCH_PREFIX = "apollo/";
export const BOOTSTRAP_COMMAND = "claude";
export const IDLE_GRACE_MS = 300_000; // 5 minutes
export const SCROLLBACK_MAX_BYTES = 512 * 1024; // 512KB
export const STATE_POLL_INTERVAL_MS = 300;
export const IDLE_TIMEOUT_MS = 1_600;
export const STATE_BUFFER_SIZE = 256;
```

- [ ] **Step 2: Implement types.ts**

`apps/api/src/terminalRuntime/types.ts`:
```ts
import type { AstronautState, WorkspaceMode } from "@apollo/core";
import type { IPty } from "node-pty";
import type { WebSocket } from "ws";

export interface AstronautSession {
	astronautId: string;
	missionId: string;
	displayName: string;
	pty: IPty;
	wsClients: Set<WebSocket>;
	stateTracker: AgentStateTracker;
	scrollback: string;
	workspaceMode: WorkspaceMode;
	createdAt: string;
}

export interface AgentStateTracker {
	currentState: AstronautState;
	buffer: string;
	lastActivityAt: number;
}

export type AstronautServerMessage =
	| { type: "state"; state: AstronautState }
	| { type: "output"; data: string }
	| { type: "history"; data: string }
	| { type: "rename"; name: string }
	| { type: "activity"; activity: Record<string, unknown> };

export interface PersistedAstronaut {
	astronautId: string;
	missionId: string;
	displayName: string;
	workspaceMode: WorkspaceMode;
	createdAt: string;
}

export interface MissionRegistryDocument {
	version: number;
	missions: Record<string, import("@apollo/core").Mission>;
	astronauts: Record<string, PersistedAstronaut>;
	uiState: Record<string, unknown>;
}
```

- [ ] **Step 3: Write failing test for agent state detection**

`apps/api/src/terminalRuntime/__tests__/agentStateDetection.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import {
	createStateTracker,
	feedOutput,
	detectState,
} from "../agentStateDetection.js";

describe("agentStateDetection", () => {
	it("should start in standby state", () => {
		const tracker = createStateTracker();
		expect(tracker.currentState).toBe("standby");
	});

	it("should detect EVA when 'esc to interrupt' is in output", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "Processing... press esc to interrupt");
		const state = detectState(tracker);
		expect(state).toBe("eva");
	});

	it("should detect awaiting_cmd when permission prompt detected", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "Allow this action? (Y/n)");
		const state = detectState(tracker);
		expect(state).toBe("awaiting_cmd");
	});

	it("should stay standby when no patterns match", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "Hello world");
		const state = detectState(tracker);
		expect(state).toBe("standby");
	});

	it("should strip ANSI codes before matching", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "\x1b[32mpress esc to interrupt\x1b[0m");
		const state = detectState(tracker);
		expect(state).toBe("eva");
	});

	it("should keep buffer within max size", () => {
		const tracker = createStateTracker();
		feedOutput(tracker, "a".repeat(1000));
		expect(tracker.buffer.length).toBeLessThanOrEqual(256);
	});
});
```

- [ ] **Step 4: Run test to verify it fails**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/agentStateDetection.test.ts
```

Expected: FAIL — cannot find module `../agentStateDetection.js`

- [ ] **Step 5: Implement agentStateDetection.ts**

`apps/api/src/terminalRuntime/agentStateDetection.ts`:
```ts
import type { AstronautState } from "@apollo/core";
import type { AgentStateTracker } from "./types.js";
import { STATE_BUFFER_SIZE } from "./constants.js";

const ANSI_REGEX = /\x1b\[[0-9;]*[a-zA-Z]/g;

const EVA_PATTERN = /esc to interrupt/i;
const PERMISSION_PATTERNS = [
	/\(Y\/n\)/,
	/\(y\/N\)/,
	/Allow/i,
	/approve/i,
	/permission/i,
	/Do you want to proceed/i,
];

function stripAnsi(text: string): string {
	return text.replace(ANSI_REGEX, "");
}

export function createStateTracker(): AgentStateTracker {
	return {
		currentState: "standby",
		buffer: "",
		lastActivityAt: Date.now(),
	};
}

export function feedOutput(tracker: AgentStateTracker, data: string): void {
	const clean = stripAnsi(data);
	tracker.buffer = (tracker.buffer + clean).slice(-STATE_BUFFER_SIZE);
	tracker.lastActivityAt = Date.now();
}

export function detectState(tracker: AgentStateTracker): AstronautState {
	const buf = tracker.buffer;

	if (EVA_PATTERN.test(buf)) {
		tracker.currentState = "eva";
		return "eva";
	}

	for (const pattern of PERMISSION_PATTERNS) {
		if (pattern.test(buf)) {
			tracker.currentState = "awaiting_cmd";
			return "awaiting_cmd";
		}
	}

	tracker.currentState = "standby";
	return "standby";
}
```

- [ ] **Step 6: Run test to verify it passes**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/agentStateDetection.test.ts
```

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/terminalRuntime/
git commit -m "feat: add terminal runtime constants, types, and agent state detection"
```

---

### Task 5: Terminal Runtime — Registry Persistence + WebSocket Protocol

**Files:**
- Create: `apps/api/src/terminalRuntime/registry.ts`
- Create: `apps/api/src/terminalRuntime/protocol.ts`
- Test: `apps/api/src/terminalRuntime/__tests__/registry.test.ts`
- Test: `apps/api/src/terminalRuntime/__tests__/protocol.test.ts`

- [ ] **Step 1: Write failing test for registry**

`apps/api/src/terminalRuntime/__tests__/registry.test.ts`:
```ts
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
	loadMissionRegistry,
	persistMissionRegistry,
} from "../registry.js";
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
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/registry.test.ts
```

Expected: FAIL

- [ ] **Step 3: Implement registry.ts**

`apps/api/src/terminalRuntime/registry.ts`:
```ts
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
		const doc = JSON.parse(raw) as MissionRegistryDocument;
		if (doc.version !== MISSION_REGISTRY_VERSION) {
			// Future: handle migration. For now, return as-is.
		}
		return doc;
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
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/registry.test.ts
```

Expected: PASS

- [ ] **Step 5: Implement protocol.ts**

`apps/api/src/terminalRuntime/protocol.ts`:
```ts
import type { WebSocket } from "ws";
import type { AstronautSession, AstronautServerMessage } from "./types.js";

export function getAstronautId(url: string): string | null {
	const match = url.match(/\/api\/astronauts\/([^/]+)\/ws/);
	return match?.[1] ?? null;
}

export function sendMessage(ws: WebSocket, message: AstronautServerMessage): void {
	if (ws.readyState === ws.OPEN) {
		ws.send(JSON.stringify(message));
	}
}

export function broadcastMessage(
	session: AstronautSession,
	message: AstronautServerMessage,
): void {
	const data = JSON.stringify(message);
	for (const client of session.wsClients) {
		if (client.readyState === client.OPEN) {
			client.send(data);
		}
	}
}
```

- [ ] **Step 6: Write test for protocol**

`apps/api/src/terminalRuntime/__tests__/protocol.test.ts`:
```ts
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
```

- [ ] **Step 7: Run test to verify it passes**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/protocol.test.ts
```

Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/terminalRuntime/
git commit -m "feat: add mission registry persistence and WebSocket protocol helpers"
```

---

### Task 6: Terminal Runtime — Session Runtime (PTY Management)

**Files:**
- Create: `apps/api/src/terminalRuntime/sessionRuntime.ts`
- Modify: `apps/api/src/createApiServer/requestHandler.ts`
- Modify: `apps/api/src/createApiServer/upgradeHandler.ts`

- [ ] **Step 1: Implement sessionRuntime.ts**

`apps/api/src/terminalRuntime/sessionRuntime.ts`:
```ts
import { spawn } from "node-pty";
import { randomBytes } from "node:crypto";
import type { WebSocket } from "ws";
import type { AstronautState, WorkspaceMode } from "@apollo/core";
import type { AstronautSession, AgentStateTracker } from "./types.js";
import { createStateTracker, feedOutput, detectState } from "./agentStateDetection.js";
import { broadcastMessage, sendMessage } from "./protocol.js";
import {
	ASTRONAUT_ID_PREFIX,
	BOOTSTRAP_COMMAND,
	IDLE_GRACE_MS,
	SCROLLBACK_MAX_BYTES,
	STATE_POLL_INTERVAL_MS,
} from "./constants.js";

const sessions = new Map<string, AstronautSession>();

export function getAllSessions(): Map<string, AstronautSession> {
	return sessions;
}

export function getSession(astronautId: string): AstronautSession | undefined {
	return sessions.get(astronautId);
}

function generateId(): string {
	return ASTRONAUT_ID_PREFIX + randomBytes(4).toString("hex");
}

export function createAstronautSession(options: {
	missionId: string;
	displayName: string;
	workspaceMode: WorkspaceMode;
	cwd: string;
	initialPrompt?: string;
}): AstronautSession {
	const astronautId = generateId();
	const { missionId, displayName, workspaceMode, cwd, initialPrompt } = options;

	const pty = spawn(BOOTSTRAP_COMMAND, [], {
		name: "xterm-256color",
		cols: 120,
		rows: 30,
		cwd,
		env: { ...process.env, TERM: "xterm-256color" },
	});

	const session: AstronautSession = {
		astronautId,
		missionId,
		displayName,
		pty,
		wsClients: new Set(),
		stateTracker: createStateTracker(),
		scrollback: "",
		workspaceMode,
		createdAt: new Date().toISOString(),
	};

	// Handle PTY output
	pty.onData((data) => {
		feedOutput(session.stateTracker, data);
		// Trim scrollback
		session.scrollback += data;
		if (session.scrollback.length > SCROLLBACK_MAX_BYTES) {
			session.scrollback = session.scrollback.slice(-SCROLLBACK_MAX_BYTES);
		}
		broadcastMessage(session, { type: "output", data });
	});

	// Handle PTY exit
	pty.onExit(() => {
		session.stateTracker.currentState = "docked";
		broadcastMessage(session, { type: "state", state: "docked" });
	});

	// State polling
	let lastState: AstronautState = "standby";
	const pollInterval = setInterval(() => {
		const state = detectState(session.stateTracker);
		if (state !== lastState) {
			lastState = state;
			broadcastMessage(session, { type: "state", state });
		}
	}, STATE_POLL_INTERVAL_MS);

	// Auto-close idle sessions
	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	const resetIdleTimer = () => {
		if (idleTimer) clearTimeout(idleTimer);
		idleTimer = setTimeout(() => {
			if (session.stateTracker.currentState === "standby") {
				destroySession(astronautId);
			}
		}, IDLE_GRACE_MS);
	};
	pty.onData(() => resetIdleTimer());
	resetIdleTimer();

	// Inject initial prompt after a brief delay for Claude Code to boot
	if (initialPrompt) {
		setTimeout(() => {
			pty.write(initialPrompt + "\r");
		}, 2000);
	}

	sessions.set(astronautId, session);
	return session;
}

export function destroySession(astronautId: string): void {
	const session = sessions.get(astronautId);
	if (!session) return;

	try {
		session.pty.kill();
	} catch {
		// PTY already dead
	}
	for (const ws of session.wsClients) {
		ws.close();
	}
	sessions.delete(astronautId);
}

export function attachWebSocket(astronautId: string, ws: WebSocket): void {
	const session = sessions.get(astronautId);
	if (!session) {
		ws.close(4004, "Astronaut not found");
		return;
	}

	session.wsClients.add(ws);

	// Send scrollback history
	if (session.scrollback) {
		sendMessage(ws, { type: "history", data: session.scrollback });
	}
	// Send current state
	sendMessage(ws, { type: "state", state: session.stateTracker.currentState });

	// Handle input from client
	ws.on("message", (raw) => {
		try {
			const msg = JSON.parse(raw.toString());
			if (msg.type === "input" && typeof msg.data === "string") {
				session.pty.write(msg.data);
			}
		} catch {
			// Ignore malformed messages
		}
	});

	ws.on("close", () => {
		session.wsClients.delete(ws);
	});
}
```

- [ ] **Step 2: Implement upgradeHandler.ts**

`apps/api/src/createApiServer/upgradeHandler.ts`:
```ts
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer } from "ws";
import { isOriginAllowed } from "./security.js";
import { getAstronautId } from "../terminalRuntime/protocol.js";
import { attachWebSocket } from "../terminalRuntime/sessionRuntime.js";
import type { ServerOptions } from "./types.js";

export function createUpgradeHandler(options: ServerOptions) {
	const wss = new WebSocketServer({ noServer: true });

	return function handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
		const origin = req.headers.origin ?? "";
		if (origin && !isOriginAllowed(origin, options.port, options.allowRemoteAccess)) {
			socket.destroy();
			return;
		}

		const url = req.url ?? "";
		const astronautId = getAstronautId(url);
		if (!astronautId) {
			socket.destroy();
			return;
		}

		wss.handleUpgrade(req, socket, head, (ws) => {
			attachWebSocket(astronautId, ws);
		});
	};
}
```

- [ ] **Step 3: Wire upgrade handler into requestHandler.ts**

Add to `createApiServer` in `requestHandler.ts`, after the `server` creation but before the return:

```ts
import { createUpgradeHandler } from "./upgradeHandler.js";

// Inside createApiServer, after `const server = createServer(...)`:
const handleUpgrade = createUpgradeHandler(options);
server.on("upgrade", handleUpgrade);
```

- [ ] **Step 4: Commit**

```bash
git add apps/api/
git commit -m "feat: add session runtime with PTY management, WebSocket streaming, and upgrade handler"
```

---

### Task 7: Terminal Runtime — Comms Messaging + Flight Log

**Files:**
- Create: `apps/api/src/terminalRuntime/commsMessaging.ts`
- Create: `apps/api/src/terminalRuntime/flightLog.ts`
- Test: `apps/api/src/terminalRuntime/__tests__/commsMessaging.test.ts`
- Test: `apps/api/src/terminalRuntime/__tests__/flightLog.test.ts`

- [ ] **Step 1: Write failing test for comms messaging**

`apps/api/src/terminalRuntime/__tests__/commsMessaging.test.ts`:
```ts
import { describe, expect, it, beforeEach } from "vitest";
import {
	createCommsManager,
	type CommsManager,
} from "../commsMessaging.js";

describe("commsMessaging", () => {
	let comms: CommsManager;

	beforeEach(() => {
		comms = createCommsManager();
	});

	it("should queue a message", () => {
		comms.send("ast-001", "ast-002", "Hello from mission 1");
		const queue = comms.getQueue("ast-002");
		expect(queue).toHaveLength(1);
		expect(queue[0].content).toBe("Hello from mission 1");
		expect(queue[0].delivered).toBe(false);
	});

	it("should format message for injection", () => {
		comms.send("ast-001", "ast-002", "sync complete");
		const queue = comms.getQueue("ast-002");
		const formatted = comms.formatForInjection(queue[0]);
		expect(formatted).toBe("[Radio from ast-001]: sync complete");
	});

	it("should mark messages as delivered", () => {
		comms.send("ast-001", "ast-002", "test");
		const queue = comms.getQueue("ast-002");
		comms.markDelivered(queue[0].messageId);
		expect(queue[0].delivered).toBe(true);
	});

	it("should return empty array for unknown astronaut", () => {
		expect(comms.getQueue("ast-999")).toEqual([]);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/commsMessaging.test.ts
```

Expected: FAIL

- [ ] **Step 3: Implement commsMessaging.ts**

`apps/api/src/terminalRuntime/commsMessaging.ts`:
```ts
import { randomBytes } from "node:crypto";
import type { RadioMessage } from "@apollo/core";

export interface CommsManager {
	send(fromId: string, toId: string, content: string): RadioMessage;
	getQueue(astronautId: string): RadioMessage[];
	markDelivered(messageId: string): void;
	formatForInjection(message: RadioMessage): string;
	drainReady(astronautId: string): RadioMessage[];
}

export function createCommsManager(): CommsManager {
	const queues = new Map<string, RadioMessage[]>();

	function ensureQueue(astronautId: string): RadioMessage[] {
		if (!queues.has(astronautId)) queues.set(astronautId, []);
		return queues.get(astronautId)!;
	}

	return {
		send(fromId, toId, content) {
			const message: RadioMessage = {
				messageId: randomBytes(8).toString("hex"),
				fromAstronautId: fromId,
				toAstronautId: toId,
				content,
				timestamp: new Date().toISOString(),
				delivered: false,
			};
			ensureQueue(toId).push(message);
			return message;
		},

		getQueue(astronautId) {
			return queues.get(astronautId) ?? [];
		},

		markDelivered(messageId) {
			for (const queue of queues.values()) {
				const msg = queue.find((m) => m.messageId === messageId);
				if (msg) {
					msg.delivered = true;
					return;
				}
			}
		},

		formatForInjection(message) {
			return `[Radio from ${message.fromAstronautId}]: ${message.content}`;
		},

		drainReady(astronautId) {
			const queue = queues.get(astronautId);
			if (!queue) return [];
			const undelivered = queue.filter((m) => !m.delivered);
			for (const m of undelivered) m.delivered = true;
			return undelivered;
		},
	};
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/commsMessaging.test.ts
```

Expected: PASS

- [ ] **Step 5: Write failing test for flight log**

`apps/api/src/terminalRuntime/__tests__/flightLog.test.ts`:
```ts
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createFlightLogger, readFlightLog } from "../flightLog.js";

describe("flightLog", () => {
	let tempDir: string;

	beforeEach(() => {
		tempDir = mkdtempSync(join(tmpdir(), "apollo-log-"));
	});

	afterEach(() => {
		rmSync(tempDir, { recursive: true, force: true });
	});

	it("should create a log file on session start", () => {
		const logger = createFlightLogger(tempDir, "session-1", "ast-001", "msn-001");
		logger.logSessionStart();
		const logPath = join(tempDir, "flight-logs", "session-1.jsonl");
		expect(existsSync(logPath)).toBe(true);
	});

	it("should write events and read them back", () => {
		const logger = createFlightLogger(tempDir, "session-1", "ast-001", "msn-001");
		logger.logSessionStart();
		logger.logStateChange("eva");
		logger.logInputSubmit("hello");
		logger.logOutputChunk("world");
		logger.logSessionEnd();

		const events = readFlightLog(tempDir, "session-1");
		expect(events).toHaveLength(5);
		expect(events[0].type).toBe("session_start");
		expect(events[4].type).toBe("session_end");
	});
});
```

- [ ] **Step 6: Run test to verify it fails**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/flightLog.test.ts
```

Expected: FAIL

- [ ] **Step 7: Implement flightLog.ts**

`apps/api/src/terminalRuntime/flightLog.ts`:
```ts
import { appendFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { randomBytes } from "node:crypto";
import type { FlightLogEvent, AstronautState } from "@apollo/core";
import { FLIGHT_LOG_DIR } from "./constants.js";

function eventId(): string {
	return randomBytes(8).toString("hex");
}

function makeEvent(type: FlightLogEvent["type"], payload: Record<string, unknown>): FlightLogEvent {
	return {
		eventId: eventId(),
		timestamp: new Date().toISOString(),
		type,
		payload,
	};
}

export interface FlightLogger {
	logSessionStart(): void;
	logSessionEnd(): void;
	logInputSubmit(input: string): void;
	logOutputChunk(output: string): void;
	logStateChange(state: AstronautState): void;
}

export function createFlightLogger(
	stateDir: string,
	sessionId: string,
	astronautId: string,
	missionId: string,
): FlightLogger {
	const logPath = join(stateDir, FLIGHT_LOG_DIR, `${sessionId}.jsonl`);

	function append(event: FlightLogEvent): void {
		const dir = dirname(logPath);
		if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
		appendFileSync(logPath, JSON.stringify(event) + "\n", "utf-8");
	}

	return {
		logSessionStart() {
			append(makeEvent("session_start", { astronautId, missionId, sessionId }));
		},
		logSessionEnd() {
			append(makeEvent("session_end", { astronautId, missionId, sessionId }));
		},
		logInputSubmit(input) {
			append(makeEvent("input_submit", { input }));
		},
		logOutputChunk(output) {
			append(makeEvent("output_chunk", { output }));
		},
		logStateChange(state) {
			append(makeEvent("state_change", { state }));
		},
	};
}

export function readFlightLog(stateDir: string, sessionId: string): FlightLogEvent[] {
	const logPath = join(stateDir, FLIGHT_LOG_DIR, `${sessionId}.jsonl`);
	if (!existsSync(logPath)) return [];

	const lines = readFileSync(logPath, "utf-8").trim().split("\n");
	return lines.filter(Boolean).map((line) => JSON.parse(line));
}
```

- [ ] **Step 8: Run test to verify it passes**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/flightLog.test.ts
```

Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add apps/api/src/terminalRuntime/
git commit -m "feat: add comms messaging system and flight log transcript recording"
```

---

### Task 8: Terminal Runtime — Git Worktree Manager + Git Operations

**Files:**
- Create: `apps/api/src/terminalRuntime/worktreeManager.ts`
- Create: `apps/api/src/terminalRuntime/gitOperations.ts`
- Test: `apps/api/src/terminalRuntime/__tests__/worktreeManager.test.ts`

- [ ] **Step 1: Write failing test for worktree manager**

`apps/api/src/terminalRuntime/__tests__/worktreeManager.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { getMissionWorktreePath, getMissionBranchName } from "../worktreeManager.js";

describe("worktreeManager", () => {
	it("should generate correct worktree path", () => {
		const path = getMissionWorktreePath("/project", "msn-001");
		expect(path).toBe("/project/.apollo/worktrees/msn-001");
	});

	it("should generate correct branch name", () => {
		const branch = getMissionBranchName("msn-001");
		expect(branch).toBe("apollo/msn-001");
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/worktreeManager.test.ts
```

Expected: FAIL

- [ ] **Step 3: Implement worktreeManager.ts**

`apps/api/src/terminalRuntime/worktreeManager.ts`:
```ts
import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { WORKTREE_DIR, BRANCH_PREFIX } from "./constants.js";

export function getMissionWorktreePath(workspaceCwd: string, missionId: string): string {
	return join(workspaceCwd, WORKTREE_DIR, missionId);
}

export function getMissionBranchName(missionId: string): string {
	return `${BRANCH_PREFIX}${missionId}`;
}

export function createMissionWorktree(workspaceCwd: string, missionId: string): string {
	const worktreePath = getMissionWorktreePath(workspaceCwd, missionId);
	const branch = getMissionBranchName(missionId);

	if (existsSync(worktreePath)) return worktreePath;

	execSync(`git worktree add -b "${branch}" "${worktreePath}"`, {
		cwd: workspaceCwd,
		stdio: "pipe",
	});

	return worktreePath;
}

export function removeMissionWorktree(workspaceCwd: string, missionId: string): void {
	const worktreePath = getMissionWorktreePath(workspaceCwd, missionId);
	const branch = getMissionBranchName(missionId);

	try {
		execSync(`git worktree remove "${worktreePath}" --force`, {
			cwd: workspaceCwd,
			stdio: "pipe",
		});
	} catch {
		if (existsSync(worktreePath)) {
			rmSync(worktreePath, { recursive: true, force: true });
		}
	}

	try {
		execSync(`git branch -D "${branch}"`, { cwd: workspaceCwd, stdio: "pipe" });
	} catch {
		// Branch may not exist
	}
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd apps/api && npx vitest run src/terminalRuntime/__tests__/worktreeManager.test.ts
```

Expected: PASS

- [ ] **Step 5: Implement gitOperations.ts**

`apps/api/src/terminalRuntime/gitOperations.ts`:
```ts
import { execSync } from "node:child_process";
import type { MissionGitStatus, MissionPullRequest } from "@apollo/core";

function git(cwd: string, args: string): string {
	return execSync(`git ${args}`, { cwd, encoding: "utf-8", stdio: "pipe" }).trim();
}

export function readMissionGitStatus(cwd: string): MissionGitStatus {
	const branch = git(cwd, "branch --show-current");
	const statusOutput = git(cwd, "status --porcelain");
	const changedFiles = statusOutput ? statusOutput.split("\n").map((l) => l.slice(3)) : [];

	let ahead = 0;
	let behind = 0;
	try {
		const counts = git(cwd, "rev-list --left-right --count HEAD...@{upstream}");
		const [a, b] = counts.split("\t").map(Number);
		ahead = a;
		behind = b;
	} catch {
		// No upstream set
	}

	return {
		branch,
		isDirty: changedFiles.length > 0,
		ahead,
		behind,
		changedFiles,
	};
}

export function commitMissionWorktree(cwd: string, message: string): string {
	git(cwd, "add -A");
	return git(cwd, `commit -m "${message.replace(/"/g, '\\"')}"`);
}

export function pushMissionWorktree(cwd: string): string {
	const branch = git(cwd, "branch --show-current");
	try {
		return git(cwd, `push -u origin "${branch}"`);
	} catch {
		return git(cwd, `push origin "${branch}"`);
	}
}

export function syncMissionWorktree(cwd: string, baseBranch = "main"): string {
	git(cwd, `fetch origin "${baseBranch}"`);
	return git(cwd, `merge "origin/${baseBranch}"`);
}

export function createMissionPullRequest(
	cwd: string,
	title: string,
	body: string,
	baseBranch = "main",
): string {
	return git(cwd, `gh pr create --title "${title}" --body "${body}" --base "${baseBranch}"`);
}

export function mergeMissionPullRequest(cwd: string): string {
	return git(cwd, "gh pr merge --squash");
}

export function readMissionPullRequest(cwd: string): MissionPullRequest | null {
	try {
		const output = git(cwd, "gh pr view --json number,title,url,state");
		const pr = JSON.parse(output);
		return {
			number: pr.number,
			title: pr.title,
			url: pr.url,
			state: pr.state.toLowerCase(),
		};
	} catch {
		return null;
	}
}
```

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/terminalRuntime/
git commit -m "feat: add git worktree manager and git operations (commit, push, PR)"
```

---

### Task 9: API Routes — Mission + Astronaut + Comms + Git + Flight Log Endpoints

**Files:**
- Create: `apps/api/src/createApiServer/routes/missionRoutes.ts`
- Create: `apps/api/src/createApiServer/routes/astronautRoutes.ts`
- Create: `apps/api/src/createApiServer/routes/commsRoutes.ts`
- Create: `apps/api/src/createApiServer/routes/gitRoutes.ts`
- Create: `apps/api/src/createApiServer/routes/flightLogRoutes.ts`
- Modify: `apps/api/src/createApiServer/requestHandler.ts`

This task wires up all API endpoints. Each route handler file follows the same pattern: export handler functions that take a `RouteContext` and call into the terminal runtime layer.

- [ ] **Step 1: Implement missionRoutes.ts**

`apps/api/src/createApiServer/routes/missionRoutes.ts`:
```ts
import type { Mission, FlightPlanItem } from "@apollo/core";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import { loadMissionRegistry, persistMissionRegistry } from "../../terminalRuntime/registry.js";
import { createMissionWorktree, removeMissionWorktree } from "../../terminalRuntime/worktreeManager.js";
import { createAstronautSession } from "../../terminalRuntime/sessionRuntime.js";
import { getMissionWorktreePath } from "../../terminalRuntime/worktreeManager.js";
import { MISSION_ID_PREFIX, MISSION_DIR } from "../../terminalRuntime/constants.js";

function missionId(): string {
	return MISSION_ID_PREFIX + randomBytes(4).toString("hex");
}

export function createMissionRoutes(workspaceCwd: string) {
	return {
		async listMissions(ctx: RouteContext) {
			const reg = loadMissionRegistry(workspaceCwd);
			sendJson(ctx.res, 200, Object.values(reg.missions));
		},

		async createMission(ctx: RouteContext) {
			const body = (await ctx.body()) as { name: string; description?: string };
			if (!body.name) {
				sendError(ctx.res, 400, "Mission name is required");
				return;
			}

			const id = missionId();
			const mission: Mission = {
				missionId: id,
				displayName: body.name,
				description: body.description ?? "",
				status: "idle",
				flightPlan: [],
				vaultFiles: ["CONTEXT.md"],
				astronautIds: [],
				createdAt: new Date().toISOString(),
			};

			// Create mission directory with default CONTEXT.md
			const missionDir = join(workspaceCwd, MISSION_DIR, id);
			mkdirSync(missionDir, { recursive: true });
			writeFileSync(
				join(missionDir, "CONTEXT.md"),
				`# ${body.name}\n\n${body.description ?? ""}\n`,
				"utf-8",
			);
			writeFileSync(join(missionDir, "todo.md"), "# Flight Plan\n\n", "utf-8");

			const reg = loadMissionRegistry(workspaceCwd);
			reg.missions[id] = mission;
			persistMissionRegistry(workspaceCwd, reg);

			sendJson(ctx.res, 201, mission);
		},

		async getMission(ctx: RouteContext) {
			const reg = loadMissionRegistry(workspaceCwd);
			const mission = reg.missions[ctx.params.id];
			if (!mission) {
				sendError(ctx.res, 404, "Mission not found");
				return;
			}
			sendJson(ctx.res, 200, mission);
		},

		async updateMission(ctx: RouteContext) {
			const reg = loadMissionRegistry(workspaceCwd);
			const mission = reg.missions[ctx.params.id];
			if (!mission) {
				sendError(ctx.res, 404, "Mission not found");
				return;
			}
			const body = (await ctx.body()) as Partial<Mission>;
			if (body.displayName) mission.displayName = body.displayName;
			if (body.description !== undefined) mission.description = body.description;
			if (body.status) mission.status = body.status;
			persistMissionRegistry(workspaceCwd, reg);
			sendJson(ctx.res, 200, mission);
		},

		async deleteMission(ctx: RouteContext) {
			const reg = loadMissionRegistry(workspaceCwd);
			const mission = reg.missions[ctx.params.id];
			if (!mission) {
				sendError(ctx.res, 404, "Mission not found");
				return;
			}
			removeMissionWorktree(workspaceCwd, ctx.params.id);
			delete reg.missions[ctx.params.id];
			persistMissionRegistry(workspaceCwd, reg);
			sendJson(ctx.res, 200, { deleted: true });
		},

		async launchAstronaut(ctx: RouteContext) {
			const reg = loadMissionRegistry(workspaceCwd);
			const mission = reg.missions[ctx.params.id];
			if (!mission) {
				sendError(ctx.res, 404, "Mission not found");
				return;
			}
			const body = (await ctx.body()) as { prompt?: string; mode?: string };
			const mode = body.mode === "shared" ? "shared" as const : "worktree" as const;

			let cwd = workspaceCwd;
			if (mode === "worktree") {
				cwd = createMissionWorktree(workspaceCwd, ctx.params.id);
			}

			const session = createAstronautSession({
				missionId: ctx.params.id,
				displayName: `Astronaut ${mission.astronautIds.length + 1}`,
				workspaceMode: mode,
				cwd,
				initialPrompt: body.prompt,
			});

			mission.astronautIds.push(session.astronautId);
			mission.status = "active";
			persistMissionRegistry(workspaceCwd, reg);

			sendJson(ctx.res, 201, {
				astronautId: session.astronautId,
				missionId: ctx.params.id,
				state: session.stateTracker.currentState,
			});
		},

		async crewDeploy(ctx: RouteContext) {
			const reg = loadMissionRegistry(workspaceCwd);
			const mission = reg.missions[ctx.params.id];
			if (!mission) {
				sendError(ctx.res, 404, "Mission not found");
				return;
			}
			const body = (await ctx.body()) as { count?: number; mode?: string; prompts?: string[] };
			const count = body.count ?? 2;
			const mode = body.mode === "shared" ? "shared" as const : "worktree" as const;

			const deployed = [];
			for (let i = 0; i < count; i++) {
				let cwd = workspaceCwd;
				if (mode === "worktree") {
					cwd = createMissionWorktree(workspaceCwd, `${ctx.params.id}-crew-${i}`);
				}
				const session = createAstronautSession({
					missionId: ctx.params.id,
					displayName: `Crew ${i + 1}`,
					workspaceMode: mode,
					cwd,
					initialPrompt: body.prompts?.[i],
				});
				mission.astronautIds.push(session.astronautId);
				deployed.push(session.astronautId);
			}

			mission.status = "active";
			persistMissionRegistry(workspaceCwd, reg);
			sendJson(ctx.res, 201, { deployed });
		},

		async readBriefing(ctx: RouteContext) {
			const missionDir = join(workspaceCwd, MISSION_DIR, ctx.params.id);
			if (!existsSync(missionDir)) {
				sendError(ctx.res, 404, "Mission directory not found");
				return;
			}
			const files = readdirSync(missionDir);
			sendJson(ctx.res, 200, { files });
		},

		async readBriefingFile(ctx: RouteContext) {
			const filePath = join(workspaceCwd, MISSION_DIR, ctx.params.id, ctx.params.file);
			if (!existsSync(filePath)) {
				sendError(ctx.res, 404, "File not found");
				return;
			}
			const content = readFileSync(filePath, "utf-8");
			sendJson(ctx.res, 200, { filename: ctx.params.file, content });
		},

		async addObjective(ctx: RouteContext) {
			const reg = loadMissionRegistry(workspaceCwd);
			const mission = reg.missions[ctx.params.id];
			if (!mission) {
				sendError(ctx.res, 404, "Mission not found");
				return;
			}
			const body = (await ctx.body()) as { content: string };
			const item: FlightPlanItem = {
				id: randomBytes(4).toString("hex"),
				content: body.content,
				done: false,
				createdAt: new Date().toISOString(),
			};
			mission.flightPlan.push(item);
			persistMissionRegistry(workspaceCwd, reg);
			sendJson(ctx.res, 201, item);
		},

		async updateFlightPlan(ctx: RouteContext) {
			const reg = loadMissionRegistry(workspaceCwd);
			const mission = reg.missions[ctx.params.id];
			if (!mission) {
				sendError(ctx.res, 404, "Mission not found");
				return;
			}
			const body = (await ctx.body()) as { itemId: string; action: string; content?: string };
			const item = mission.flightPlan.find((i) => i.id === body.itemId);
			if (!item) {
				sendError(ctx.res, 404, "Objective not found");
				return;
			}
			if (body.action === "toggle") item.done = !item.done;
			if (body.action === "edit" && body.content) item.content = body.content;
			if (body.action === "delete") {
				mission.flightPlan = mission.flightPlan.filter((i) => i.id !== body.itemId);
			}
			persistMissionRegistry(workspaceCwd, reg);
			sendJson(ctx.res, 200, mission.flightPlan);
		},
	};
}
```

- [ ] **Step 2: Implement astronautRoutes.ts**

`apps/api/src/createApiServer/routes/astronautRoutes.ts`:
```ts
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import { getAllSessions, destroySession } from "../../terminalRuntime/sessionRuntime.js";

export function createAstronautRoutes() {
	return {
		async listAstronauts(ctx: RouteContext) {
			const sessions = getAllSessions();
			const snapshots = Array.from(sessions.values()).map((s) => ({
				astronautId: s.astronautId,
				missionId: s.missionId,
				displayName: s.displayName,
				state: s.stateTracker.currentState,
				workspaceMode: s.workspaceMode,
				createdAt: s.createdAt,
			}));
			sendJson(ctx.res, 200, snapshots);
		},

		async renameAstronaut(ctx: RouteContext) {
			const sessions = getAllSessions();
			const session = sessions.get(ctx.params.id);
			if (!session) {
				sendError(ctx.res, 404, "Astronaut not found");
				return;
			}
			const body = (await ctx.body()) as { name: string };
			session.displayName = body.name;
			sendJson(ctx.res, 200, { astronautId: session.astronautId, displayName: body.name });
		},

		async abortAstronaut(ctx: RouteContext) {
			destroySession(ctx.params.id);
			sendJson(ctx.res, 200, { aborted: true });
		},
	};
}
```

- [ ] **Step 3: Implement commsRoutes.ts**

`apps/api/src/createApiServer/routes/commsRoutes.ts`:
```ts
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import type { CommsManager } from "../../terminalRuntime/commsMessaging.js";

export function createCommsRoutes(comms: CommsManager) {
	return {
		async sendMessage(ctx: RouteContext) {
			const body = (await ctx.body()) as {
				fromAstronautId: string;
				toAstronautId: string;
				content: string;
			};
			if (!body.fromAstronautId || !body.toAstronautId || !body.content) {
				sendError(ctx.res, 400, "fromAstronautId, toAstronautId, and content are required");
				return;
			}
			const message = comms.send(body.fromAstronautId, body.toAstronautId, body.content);
			sendJson(ctx.res, 201, message);
		},

		async readQueue(ctx: RouteContext) {
			const queue = comms.getQueue(ctx.params.astronautId);
			sendJson(ctx.res, 200, queue);
		},
	};
}
```

- [ ] **Step 4: Implement gitRoutes.ts**

`apps/api/src/createApiServer/routes/gitRoutes.ts`:
```ts
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import { getMissionWorktreePath } from "../../terminalRuntime/worktreeManager.js";
import {
	readMissionGitStatus,
	commitMissionWorktree,
	pushMissionWorktree,
	syncMissionWorktree,
	createMissionPullRequest,
	mergeMissionPullRequest,
	readMissionPullRequest,
} from "../../terminalRuntime/gitOperations.js";

export function createGitRoutes(workspaceCwd: string) {
	function getCwd(missionId: string): string {
		return getMissionWorktreePath(workspaceCwd, missionId);
	}

	return {
		async getStatus(ctx: RouteContext) {
			try {
				const status = readMissionGitStatus(getCwd(ctx.params.missionId));
				sendJson(ctx.res, 200, status);
			} catch (err) {
				sendError(ctx.res, 500, err instanceof Error ? err.message : "Git error");
			}
		},

		async commit(ctx: RouteContext) {
			const body = (await ctx.body()) as { message: string };
			try {
				const result = commitMissionWorktree(getCwd(ctx.params.missionId), body.message);
				sendJson(ctx.res, 200, { result });
			} catch (err) {
				sendError(ctx.res, 500, err instanceof Error ? err.message : "Git error");
			}
		},

		async push(ctx: RouteContext) {
			try {
				const result = pushMissionWorktree(getCwd(ctx.params.missionId));
				sendJson(ctx.res, 200, { result });
			} catch (err) {
				sendError(ctx.res, 500, err instanceof Error ? err.message : "Git error");
			}
		},

		async sync(ctx: RouteContext) {
			const body = (await ctx.body()) as { baseBranch?: string };
			try {
				const result = syncMissionWorktree(getCwd(ctx.params.missionId), body.baseBranch);
				sendJson(ctx.res, 200, { result });
			} catch (err) {
				sendError(ctx.res, 500, err instanceof Error ? err.message : "Git error");
			}
		},

		async getPr(ctx: RouteContext) {
			const pr = readMissionPullRequest(getCwd(ctx.params.missionId));
			sendJson(ctx.res, 200, pr ?? { state: "none" });
		},

		async createPr(ctx: RouteContext) {
			const body = (await ctx.body()) as { title: string; body: string; baseBranch?: string };
			try {
				const result = createMissionPullRequest(
					getCwd(ctx.params.missionId),
					body.title,
					body.body,
					body.baseBranch,
				);
				sendJson(ctx.res, 201, { result });
			} catch (err) {
				sendError(ctx.res, 500, err instanceof Error ? err.message : "Git error");
			}
		},

		async mergePr(ctx: RouteContext) {
			try {
				const result = mergeMissionPullRequest(getCwd(ctx.params.missionId));
				sendJson(ctx.res, 200, { result });
			} catch (err) {
				sendError(ctx.res, 500, err instanceof Error ? err.message : "Git error");
			}
		},
	};
}
```

- [ ] **Step 5: Implement flightLogRoutes.ts**

`apps/api/src/createApiServer/routes/flightLogRoutes.ts`:
```ts
import { readdirSync, readFileSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import { readFlightLog } from "../../terminalRuntime/flightLog.js";
import { FLIGHT_LOG_DIR } from "../../terminalRuntime/constants.js";

export function createFlightLogRoutes(stateDir: string) {
	const logDir = join(stateDir, FLIGHT_LOG_DIR);

	return {
		async listSessions(ctx: RouteContext) {
			if (!existsSync(logDir)) {
				sendJson(ctx.res, 200, []);
				return;
			}
			const files = readdirSync(logDir).filter((f) => f.endsWith(".jsonl"));
			const summaries = files.map((f) => {
				const sessionId = f.replace(".jsonl", "");
				const events = readFlightLog(stateDir, sessionId);
				const start = events.find((e) => e.type === "session_start");
				return {
					sessionId,
					startedAt: start?.timestamp ?? "",
					eventCount: events.length,
					astronautId: (start?.payload as Record<string, unknown>)?.astronautId ?? "",
					missionId: (start?.payload as Record<string, unknown>)?.missionId ?? "",
				};
			});
			sendJson(ctx.res, 200, summaries);
		},

		async searchSessions(ctx: RouteContext) {
			const query = ctx.query.get("q")?.toLowerCase() ?? "";
			if (!existsSync(logDir)) {
				sendJson(ctx.res, 200, []);
				return;
			}
			const files = readdirSync(logDir).filter((f) => f.endsWith(".jsonl"));
			const results = [];
			for (const f of files) {
				const content = readFileSync(join(logDir, f), "utf-8");
				if (content.toLowerCase().includes(query)) {
					results.push({ sessionId: f.replace(".jsonl", ""), match: true });
				}
			}
			sendJson(ctx.res, 200, results);
		},

		async getSession(ctx: RouteContext) {
			const events = readFlightLog(stateDir, ctx.params.sessionId);
			if (events.length === 0) {
				sendError(ctx.res, 404, "Session not found");
				return;
			}
			sendJson(ctx.res, 200, { sessionId: ctx.params.sessionId, events });
		},

		async deleteSession(ctx: RouteContext) {
			const filePath = join(logDir, `${ctx.params.sessionId}.jsonl`);
			if (existsSync(filePath)) unlinkSync(filePath);
			sendJson(ctx.res, 200, { deleted: true });
		},

		async exportSession(ctx: RouteContext) {
			const events = readFlightLog(stateDir, ctx.params.sessionId);
			if (events.length === 0) {
				sendError(ctx.res, 404, "Session not found");
				return;
			}
			const format = ctx.query.get("format") ?? "json";
			if (format === "md") {
				const lines = events.map(
					(e) => `## ${e.type} (${e.timestamp})\n\n${JSON.stringify(e.payload, null, 2)}`,
				);
				ctx.res.writeHead(200, { "Content-Type": "text/markdown" });
				ctx.res.end(lines.join("\n\n---\n\n"));
			} else {
				sendJson(ctx.res, 200, events);
			}
		},
	};
}
```

- [ ] **Step 6: Update requestHandler.ts to wire all routes**

Replace the route dispatch section of `requestHandler.ts` with the full route table. This connects all endpoints to their handlers using `matchRoute()` for parameterized paths.

The key additions:
- Import all route factories
- Instantiate them with `workspaceCwd` and shared state (comms manager)
- Add match cases for every endpoint from the spec

- [ ] **Step 7: Run all API tests**

```bash
cd apps/api && npx vitest run
```

Expected: all tests PASS

- [ ] **Step 8: Commit**

```bash
git add apps/api/
git commit -m "feat: add all API route handlers for missions, astronauts, comms, git, and flight logs"
```

---

### Task 10: CLI — Command Definitions + Entry Point

**Files:**
- Create: `apps/api/src/cli.ts`
- Create: `bin/apollo`

- [ ] **Step 1: Implement cli.ts**

`apps/api/src/cli.ts`:
```ts
import { parseArgs } from "node:util";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { createApiServer } from "./createApiServer/requestHandler.js";

function findFreePort(): Promise<number> {
	return new Promise((resolve) => {
		const server = require("node:net").createServer();
		server.listen(0, () => {
			const port = (server.address() as { port: number }).port;
			server.close(() => resolve(port));
		});
	});
}

function checkPrerequisite(cmd: string, name: string): boolean {
	try {
		execSync(`which ${cmd}`, { stdio: "pipe" });
		return true;
	} catch {
		console.error(`✗ ${name} not found. Please install ${name}.`);
		return false;
	}
}

async function cmdStart() {
	if (!checkPrerequisite("git", "Git")) process.exit(1);
	if (!checkPrerequisite("claude", "Claude Code CLI")) process.exit(1);

	const host = process.env.HOST ?? "127.0.0.1";
	const port = Number(process.env.APOLLO_API_PORT ?? process.env.PORT ?? 0) || await findFreePort();
	const allowRemoteAccess = !!process.env.APOLLO_ALLOW_REMOTE_ACCESS;
	const workspaceCwd = process.env.APOLLO_WORKSPACE_CWD ?? process.cwd();

	const api = createApiServer({ host, port, allowRemoteAccess, workspaceCwd });
	await api.start();

	const url = `http://${host}:${port}`;
	console.log(`🚀 Apollo Mission Control listening on ${url}`);

	if (!process.env.NO_BROWSER) {
		try {
			execSync(`open "${url}"`, { stdio: "ignore" });
		} catch {
			// Non-macOS or open not available
		}
	}
}

function cmdInit(name?: string) {
	const cwd = process.cwd();
	const apolloDir = join(cwd, ".apollo");

	if (existsSync(apolloDir)) {
		console.log("Apollo project already initialized.");
		return;
	}

	mkdirSync(join(apolloDir, "state"), { recursive: true });
	mkdirSync(join(apolloDir, "missions"), { recursive: true });
	mkdirSync(join(apolloDir, "worktrees"), { recursive: true });

	const projectName = name ?? require("node:path").basename(cwd);
	writeFileSync(
		join(apolloDir, "project.json"),
		JSON.stringify(
			{
				projectId: require("node:crypto").randomBytes(8).toString("hex"),
				displayName: projectName,
				createdAt: new Date().toISOString(),
			},
			null,
			"\t",
		),
		"utf-8",
	);

	// Add .apollo to .gitignore if not already
	const gitignorePath = join(cwd, ".gitignore");
	if (existsSync(gitignorePath)) {
		const content = require("node:fs").readFileSync(gitignorePath, "utf-8");
		if (!content.includes(".apollo")) {
			require("node:fs").appendFileSync(gitignorePath, "\n.apollo/\n", "utf-8");
		}
	}

	console.log(`✓ Apollo project "${projectName}" initialized at ${apolloDir}`);
}

export async function runCli(argv: string[]) {
	const command = argv[2] ?? "start";
	const subcommand = argv[3];

	switch (command) {
		case "start":
			await cmdStart();
			break;

		case "init":
			cmdInit(argv[3]);
			break;

		case "mission":
			if (subcommand === "create") {
				const name = argv[4];
				if (!name) {
					console.error("Usage: apollo mission create <name>");
					process.exit(1);
				}
				const port = process.env.APOLLO_API_PORT ?? "8787";
				const res = await fetch(`http://127.0.0.1:${port}/api/missions`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ name, description: argv[5] ?? "" }),
				});
				const mission = await res.json();
				console.log(`✓ Mission created: ${(mission as Record<string, string>).missionId}`);
			} else if (subcommand === "list") {
				const port = process.env.APOLLO_API_PORT ?? "8787";
				const res = await fetch(`http://127.0.0.1:${port}/api/missions`);
				const missions = (await res.json()) as Array<Record<string, string>>;
				for (const m of missions) {
					console.log(`  ${m.missionId}  ${m.status.padEnd(12)}  ${m.displayName}`);
				}
			} else if (subcommand === "launch") {
				const missionId = argv[4];
				if (!missionId) {
					console.error("Usage: apollo mission launch <missionId>");
					process.exit(1);
				}
				const port = process.env.APOLLO_API_PORT ?? "8787";
				const res = await fetch(`http://127.0.0.1:${port}/api/missions/${missionId}/launch`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({}),
				});
				const result = await res.json();
				console.log(`✓ Astronaut launched: ${(result as Record<string, string>).astronautId}`);
			} else {
				console.error("Usage: apollo mission [create|list|launch]");
			}
			break;

		case "comms":
			if (subcommand === "send") {
				const id = argv[4];
				const message = argv.slice(5).join(" ");
				const port = process.env.APOLLO_API_PORT ?? "8787";
				await fetch(`http://127.0.0.1:${port}/api/comms/send`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ fromAstronautId: "cli", toAstronautId: id, content: message }),
				});
				console.log(`✓ Radio message sent to ${id}`);
			} else if (subcommand === "list") {
				const id = argv[4];
				const port = process.env.APOLLO_API_PORT ?? "8787";
				const res = await fetch(`http://127.0.0.1:${port}/api/comms/${id}`);
				const queue = (await res.json()) as Array<Record<string, string>>;
				for (const m of queue) {
					const status = m.delivered === "true" ? "✓" : "…";
					console.log(`  ${status} [${m.fromAstronautId}]: ${m.content}`);
				}
			} else {
				console.error("Usage: apollo comms [send|list]");
			}
			break;

		case "projects":
			console.log("Projects: (not yet implemented — global registry)");
			break;

		default:
			console.log("Apollo — Mission Control for Claude Code agents");
			console.log("");
			console.log("Commands:");
			console.log("  apollo start                Launch Mission Control");
			console.log("  apollo init [name]          Initialize project");
			console.log("  apollo mission create|list|launch");
			console.log("  apollo comms send|list");
			console.log("  apollo projects             List projects");
			break;
	}
}
```

- [ ] **Step 2: Create bin/apollo entry point**

`bin/apollo`:
```bash
#!/usr/bin/env node
import { runCli } from "@apollo/api/cli";
runCli(process.argv);
```

Note: This will need adjustment based on how the module resolves. The actual implementation should use the built path or `node --experimental-strip-types`.

- [ ] **Step 3: Update root package.json to add bin field**

Add to root `package.json`:
```json
{
  "bin": {
    "apollo": "./bin/apollo"
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/cli.ts bin/
git commit -m "feat: add CLI with start, init, mission, and comms commands"
```

---

### Task 11: Web Dashboard — Navigation Shell + Theme + Missions View

**Files:**
- Modify: `apps/web/src/App.tsx`
- Create: `apps/web/src/components/Nav.tsx`
- Create: `apps/web/src/components/StatusStrip.tsx`
- Create: `apps/web/src/components/MissionCard.tsx`
- Create: `apps/web/src/components/AstronautBadge.tsx`
- Create: `apps/web/src/components/FlightPlan.tsx`
- Create: `apps/web/src/views/MissionsView.tsx`
- Create: `apps/web/src/runtime/runtimeEndpoints.ts`
- Create: `apps/web/src/app/hotkeys.ts`

- [ ] **Step 1: Implement runtimeEndpoints.ts**

`apps/web/src/runtime/runtimeEndpoints.ts`:
```ts
const API_ORIGIN = import.meta.env.VITE_APOLLO_API_ORIGIN ?? "";

export const endpoints = {
	missions: () => `${API_ORIGIN}/api/missions`,
	mission: (id: string) => `${API_ORIGIN}/api/missions/${id}`,
	missionLaunch: (id: string) => `${API_ORIGIN}/api/missions/${id}/launch`,
	missionCrewDeploy: (id: string) => `${API_ORIGIN}/api/missions/${id}/crew-deploy`,
	missionBriefing: (id: string) => `${API_ORIGIN}/api/missions/${id}/briefing`,
	missionFlightPlan: (id: string) => `${API_ORIGIN}/api/missions/${id}/flight-plan`,
	astronauts: () => `${API_ORIGIN}/api/astronauts`,
	astronaut: (id: string) => `${API_ORIGIN}/api/astronauts/${id}`,
	astronautWs: (id: string) => {
		const wsOrigin = API_ORIGIN.replace(/^http/, "ws") || `ws://${location.host}`;
		return `${wsOrigin}/api/astronauts/${id}/ws`;
	},
	commsSend: () => `${API_ORIGIN}/api/comms/send`,
	commsQueue: (id: string) => `${API_ORIGIN}/api/comms/${id}`,
	gitStatus: (missionId: string) => `${API_ORIGIN}/api/git/${missionId}/status`,
	flightLogs: () => `${API_ORIGIN}/api/flight-logs`,
	flightLogSearch: (q: string) => `${API_ORIGIN}/api/flight-logs/search?q=${encodeURIComponent(q)}`,
	flightLog: (id: string) => `${API_ORIGIN}/api/flight-logs/${id}`,
	health: () => `${API_ORIGIN}/api/health`,
};
```

- [ ] **Step 2: Implement hotkeys.ts**

`apps/web/src/app/hotkeys.ts`:
```ts
export type View = "missions" | "terminal" | "orbital-map" | "flight-logs" | "settings";

export const VIEW_HOTKEYS: Record<string, View> = {
	"1": "missions",
	"2": "terminal",
	"3": "orbital-map",
	"4": "flight-logs",
	"5": "settings",
};
```

- [ ] **Step 3: Implement Nav.tsx**

`apps/web/src/components/Nav.tsx`:
```tsx
import type { View } from "../app/hotkeys";

const TABS: { key: View; label: string; shortcut: string }[] = [
	{ key: "missions", label: "MISSIONS", shortcut: "1" },
	{ key: "terminal", label: "TERMINAL", shortcut: "2" },
	{ key: "orbital-map", label: "ORBITAL MAP", shortcut: "3" },
	{ key: "flight-logs", label: "FLIGHT LOGS", shortcut: "4" },
	{ key: "settings", label: "SETTINGS", shortcut: "5" },
];

export function Nav({
	active,
	onNavigate,
}: { active: View; onNavigate: (view: View) => void }) {
	return (
		<header className="flex items-center justify-between border-b-2 border-amber/30 px-6 py-3">
			<div className="flex items-center gap-3">
				<div className="w-9 h-9 rounded-full bg-gradient-radial from-amber/30 to-amber/5 border-2 border-amber/40 flex items-center justify-center">
					<div className="w-5 h-4 rounded-full bg-amber/40 border border-amber/60" />
				</div>
				<div>
					<div className="text-amber text-sm font-bold tracking-[3px]">
						APOLLO MISSION CONTROL
					</div>
					<div className="text-amber/40 text-[10px] tracking-[2px]">
						SYSTEMS NOMINAL
					</div>
				</div>
			</div>
			<nav className="flex gap-2">
				{TABS.map((tab) => (
					<button
						key={tab.key}
						onClick={() => onNavigate(tab.key)}
						className={`px-3 py-1.5 rounded text-xs tracking-wider transition-colors ${
							active === tab.key
								? "bg-amber/20 text-amber border border-amber/30"
								: "text-white/40 hover:text-white/60 border border-transparent"
						}`}
					>
						<span className="text-white/20 mr-1">{tab.shortcut}</span>
						{tab.label}
					</button>
				))}
			</nav>
		</header>
	);
}
```

- [ ] **Step 4: Implement AstronautBadge.tsx**

`apps/web/src/components/AstronautBadge.tsx`:
```tsx
import type { AstronautState } from "@apollo/core";

const STATE_COLORS: Record<AstronautState, { border: string; visor: string; glow: string }> = {
	eva: { border: "border-green/40", visor: "bg-green/40", glow: "shadow-[0_0_8px_rgba(34,197,94,0.5)]" },
	standby: { border: "border-gray/40", visor: "bg-gray/40", glow: "" },
	awaiting_cmd: { border: "border-amber/40", visor: "bg-amber/40", glow: "shadow-[0_0_8px_rgba(245,158,11,0.5)]" },
	docked: { border: "border-blue/40", visor: "bg-blue/40", glow: "" },
};

const STATE_LABELS: Record<AstronautState, string> = {
	eva: "EVA",
	standby: "STANDBY",
	awaiting_cmd: "AWAITING CMD",
	docked: "DOCKED",
};

export function AstronautBadge({ state, size = "sm" }: { state: AstronautState; size?: "sm" | "md" }) {
	const colors = STATE_COLORS[state];
	const dim = size === "sm" ? "w-6 h-6" : "w-8 h-8";
	const visorDim = size === "sm" ? "w-3 h-2.5" : "w-4 h-3";

	return (
		<div
			className={`${dim} rounded-full ${colors.border} border-[1.5px] bg-white/5 flex items-center justify-center ${colors.glow}`}
			title={STATE_LABELS[state]}
		>
			<div className={`${visorDim} rounded-full ${colors.visor} border border-current/60`} />
		</div>
	);
}
```

- [ ] **Step 5: Implement FlightPlan.tsx**

`apps/web/src/components/FlightPlan.tsx`:
```tsx
import type { FlightPlanItem } from "@apollo/core";

export function FlightPlan({
	items,
	onToggle,
}: { items: FlightPlanItem[]; onToggle?: (id: string) => void }) {
	if (items.length === 0) {
		return <div className="text-white/20 text-xs">No objectives yet</div>;
	}
	return (
		<ul className="space-y-1">
			{items.map((item) => (
				<li
					key={item.id}
					className="flex items-center gap-2 text-xs cursor-pointer"
					onClick={() => onToggle?.(item.id)}
				>
					<span className={item.done ? "text-green" : "text-white/30"}>
						{item.done ? "✓" : "○"}
					</span>
					<span className={item.done ? "text-white/30 line-through" : "text-white/60"}>
						{item.content}
					</span>
				</li>
			))}
		</ul>
	);
}
```

- [ ] **Step 6: Implement MissionCard.tsx**

`apps/web/src/components/MissionCard.tsx`:
```tsx
import type { Mission, AstronautSnapshot } from "@apollo/core";
import { AstronautBadge } from "./AstronautBadge";
import { FlightPlan } from "./FlightPlan";

const STATUS_COLORS: Record<string, string> = {
	idle: "text-gray",
	active: "text-green",
	blocked: "text-red",
	"needs-review": "text-amber",
};

export function MissionCard({
	mission,
	astronauts,
	onLaunch,
	onToggleObjective,
}: {
	mission: Mission;
	astronauts: AstronautSnapshot[];
	onLaunch?: () => void;
	onToggleObjective?: (id: string) => void;
}) {
	const done = mission.flightPlan.filter((i) => i.done).length;
	const total = mission.flightPlan.length;

	return (
		<div className="bg-bg-surface border border-white/10 rounded-lg p-4 hover:border-amber/20 transition-colors">
			<div className="flex justify-between items-start mb-3">
				<div>
					<div className="text-[9px] text-white/30 tracking-[1px] font-mono">
						{mission.missionId.toUpperCase()}
					</div>
					<div className="text-sm text-white font-medium mt-0.5">
						{mission.displayName}
					</div>
				</div>
				<span className={`text-[9px] font-mono tracking-[1px] ${STATUS_COLORS[mission.status]}`}>
					{mission.status.toUpperCase()}
				</span>
			</div>

			{astronauts.length > 0 && (
				<div className="flex gap-1.5 mb-3">
					{astronauts.map((a) => (
						<AstronautBadge key={a.astronautId} state={a.state} />
					))}
				</div>
			)}

			{total > 0 && (
				<div className="mb-3">
					<div className="flex gap-1 mb-1.5">
						{mission.flightPlan.map((_, i) => (
							<div
								key={i}
								className={`flex-1 h-[3px] rounded-sm ${
									i < done ? "bg-amber" : "bg-white/10"
								}`}
							/>
						))}
					</div>
					<div className="text-[10px] text-white/30">
						{done}/{total} objectives
					</div>
				</div>
			)}

			<FlightPlan items={mission.flightPlan.slice(0, 4)} onToggle={onToggleObjective} />

			<div className="mt-3 flex gap-2">
				<button
					onClick={onLaunch}
					className="text-[10px] text-amber border border-amber/30 rounded px-2 py-1 hover:bg-amber/10 tracking-wider"
				>
					LAUNCH
				</button>
			</div>
		</div>
	);
}
```

- [ ] **Step 7: Implement MissionsView.tsx**

`apps/web/src/views/MissionsView.tsx`:
```tsx
import { useEffect, useState } from "react";
import type { Mission, AstronautSnapshot } from "@apollo/core";
import { endpoints } from "../runtime/runtimeEndpoints";
import { MissionCard } from "../components/MissionCard";

export function MissionsView() {
	const [missions, setMissions] = useState<Mission[]>([]);
	const [astronauts, setAstronauts] = useState<AstronautSnapshot[]>([]);

	async function fetchData() {
		const [mRes, aRes] = await Promise.all([
			fetch(endpoints.missions()),
			fetch(endpoints.astronauts()),
		]);
		setMissions(await mRes.json());
		setAstronauts(await aRes.json());
	}

	useEffect(() => {
		fetchData();
		const interval = setInterval(fetchData, 2000);
		return () => clearInterval(interval);
	}, []);

	async function handleLaunch(missionId: string) {
		await fetch(endpoints.missionLaunch(missionId), {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({}),
		});
		fetchData();
	}

	async function handleToggle(missionId: string, itemId: string) {
		await fetch(endpoints.missionFlightPlan(missionId), {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ itemId, action: "toggle" }),
		});
		fetchData();
	}

	return (
		<div className="p-6">
			<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
				{missions.map((m) => (
					<MissionCard
						key={m.missionId}
						mission={m}
						astronauts={astronauts.filter((a) => a.missionId === m.missionId)}
						onLaunch={() => handleLaunch(m.missionId)}
						onToggleObjective={(itemId) => handleToggle(m.missionId, itemId)}
					/>
				))}
			</div>
			{missions.length === 0 && (
				<div className="text-center text-white/20 mt-20">
					<div className="text-lg tracking-[2px]">NO ACTIVE MISSIONS</div>
					<div className="text-xs mt-2">Create a mission to get started</div>
				</div>
			)}
		</div>
	);
}
```

- [ ] **Step 8: Implement StatusStrip.tsx**

`apps/web/src/components/StatusStrip.tsx`:
```tsx
import { useEffect, useState } from "react";

export function StatusStrip() {
	const [elapsed, setElapsed] = useState("T+ 00:00:00");
	const [startTime] = useState(Date.now());

	useEffect(() => {
		const interval = setInterval(() => {
			const diff = Date.now() - startTime;
			const h = String(Math.floor(diff / 3600000)).padStart(2, "0");
			const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
			const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
			setElapsed(`T+ ${h}:${m}:${s}`);
		}, 1000);
		return () => clearInterval(interval);
	}, [startTime]);

	return (
		<div className="fixed bottom-0 left-0 right-0 h-8 bg-bg-deep border-t border-white/10 flex items-center justify-between px-6 text-[10px] text-white/30 font-mono tracking-wider">
			<span>{elapsed}</span>
			<span>APOLLO v0.0.1</span>
		</div>
	);
}
```

- [ ] **Step 9: Update App.tsx to use navigation shell**

`apps/web/src/App.tsx`:
```tsx
import { useState, useEffect } from "react";
import { Nav } from "./components/Nav";
import { StatusStrip } from "./components/StatusStrip";
import { MissionsView } from "./views/MissionsView";
import { type View, VIEW_HOTKEYS } from "./app/hotkeys";

export function App() {
	const [activeView, setActiveView] = useState<View>("missions");

	useEffect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
			const view = VIEW_HOTKEYS[e.key];
			if (view) setActiveView(view);
		}
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, []);

	return (
		<div className="min-h-screen flex flex-col pb-8">
			<Nav active={activeView} onNavigate={setActiveView} />
			<main className="flex-1">
				{activeView === "missions" && <MissionsView />}
				{activeView === "terminal" && (
					<div className="flex items-center justify-center h-full text-white/20 text-xs tracking-[2px] mt-20">
						TERMINAL VIEW — COMING NEXT
					</div>
				)}
				{activeView === "orbital-map" && (
					<div className="flex items-center justify-center h-full text-white/20 text-xs tracking-[2px] mt-20">
						ORBITAL MAP — COMING NEXT
					</div>
				)}
				{activeView === "flight-logs" && (
					<div className="flex items-center justify-center h-full text-white/20 text-xs tracking-[2px] mt-20">
						FLIGHT LOGS — COMING NEXT
					</div>
				)}
				{activeView === "settings" && (
					<div className="flex items-center justify-center h-full text-white/20 text-xs tracking-[2px] mt-20">
						SETTINGS — COMING NEXT
					</div>
				)}
			</main>
			<StatusStrip />
		</div>
	);
}
```

- [ ] **Step 10: Verify web app builds**

```bash
cd apps/web && pnpm build
```

Expected: builds without errors.

- [ ] **Step 11: Commit**

```bash
git add apps/web/
git commit -m "feat: add dashboard shell with Nav, StatusStrip, MissionCard, and MissionsView"
```

---

### Task 12: Web Dashboard — Terminal View with xterm.js

**Files:**
- Create: `apps/web/src/components/Terminal.tsx`
- Create: `apps/web/src/views/TerminalView.tsx`
- Create: `apps/web/src/app/astronautStateStore.ts`
- Modify: `apps/web/src/App.tsx`

- [ ] **Step 1: Implement astronautStateStore.ts**

`apps/web/src/app/astronautStateStore.ts`:
```ts
import type { AstronautState } from "@apollo/core";

export interface AstronautRuntime {
	astronautId: string;
	displayName: string;
	state: AstronautState;
	missionId: string;
}

let store: AstronautRuntime[] = [];
const listeners = new Set<() => void>();

export function setAstronauts(astronauts: AstronautRuntime[]) {
	store = astronauts;
	for (const listener of listeners) listener();
}

export function getAstronauts(): AstronautRuntime[] {
	return store;
}

export function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
```

- [ ] **Step 2: Implement Terminal.tsx**

`apps/web/src/components/Terminal.tsx`:
```tsx
import { useEffect, useRef } from "react";
import { Terminal as XTerm } from "xterm";
import { FitAddon } from "@xterm/addon-fit";
import { endpoints } from "../runtime/runtimeEndpoints";

export function TerminalComponent({ astronautId }: { astronautId: string }) {
	const containerRef = useRef<HTMLDivElement>(null);
	const termRef = useRef<XTerm | null>(null);
	const wsRef = useRef<WebSocket | null>(null);

	useEffect(() => {
		if (!containerRef.current) return;

		const term = new XTerm({
			fontFamily: "JetBrains Mono, Courier New, monospace",
			fontSize: 13,
			theme: {
				background: "#0a0e17",
				foreground: "#e2e8f0",
				cursor: "#f59e0b",
				selectionBackground: "#f59e0b40",
			},
			cursorBlink: true,
		});

		const fitAddon = new FitAddon();
		term.loadAddon(fitAddon);
		term.open(containerRef.current);
		fitAddon.fit();
		termRef.current = term;

		const ws = new WebSocket(endpoints.astronautWs(astronautId));
		wsRef.current = ws;

		ws.onmessage = (event) => {
			const msg = JSON.parse(event.data);
			if (msg.type === "output") term.write(msg.data);
			if (msg.type === "history") term.write(msg.data);
		};

		term.onData((data) => {
			if (ws.readyState === WebSocket.OPEN) {
				ws.send(JSON.stringify({ type: "input", data }));
			}
		});

		const resizeObserver = new ResizeObserver(() => fitAddon.fit());
		resizeObserver.observe(containerRef.current);

		return () => {
			resizeObserver.disconnect();
			ws.close();
			term.dispose();
		};
	}, [astronautId]);

	return <div ref={containerRef} className="w-full h-full" />;
}
```

- [ ] **Step 3: Implement TerminalView.tsx**

`apps/web/src/views/TerminalView.tsx`:
```tsx
import { useEffect, useState } from "react";
import type { AstronautSnapshot } from "@apollo/core";
import { endpoints } from "../runtime/runtimeEndpoints";
import { TerminalComponent } from "../components/Terminal";
import { AstronautBadge } from "../components/AstronautBadge";

export function TerminalView() {
	const [astronauts, setAstronauts] = useState<AstronautSnapshot[]>([]);
	const [activeId, setActiveId] = useState<string | null>(null);

	useEffect(() => {
		async function fetch_() {
			const res = await fetch(endpoints.astronauts());
			const data: AstronautSnapshot[] = await res.json();
			setAstronauts(data.filter((a) => a.state !== "docked"));
			if (!activeId && data.length > 0) setActiveId(data[0].astronautId);
		}
		fetch_();
		const interval = setInterval(fetch_, 3000);
		return () => clearInterval(interval);
	}, [activeId]);

	if (astronauts.length === 0) {
		return (
			<div className="flex items-center justify-center h-[calc(100vh-120px)] text-white/20 text-xs tracking-[2px]">
				NO ACTIVE ASTRONAUTS
			</div>
		);
	}

	return (
		<div className="flex flex-col h-[calc(100vh-120px)]">
			<div className="flex gap-1 px-4 pt-2 border-b border-white/10">
				{astronauts.map((a, i) => (
					<button
						key={a.astronautId}
						onClick={() => setActiveId(a.astronautId)}
						className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-t transition-colors ${
							activeId === a.astronautId
								? "bg-bg-surface text-white border border-white/10 border-b-0"
								: "text-white/40 hover:text-white/60"
						}`}
					>
						<span className="text-white/20">{i + 1}</span>
						<AstronautBadge state={a.state} size="sm" />
						<span>{a.displayName}</span>
					</button>
				))}
			</div>
			<div className="flex-1 bg-bg-deep">
				{activeId && <TerminalComponent astronautId={activeId} />}
			</div>
		</div>
	);
}
```

- [ ] **Step 4: Update App.tsx to render TerminalView**

Replace the terminal placeholder in `App.tsx`:
```tsx
{activeView === "terminal" && <TerminalView />}
```

Add import:
```tsx
import { TerminalView } from "./views/TerminalView";
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/
git commit -m "feat: add Terminal view with xterm.js WebSocket streaming and astronaut tabs"
```

---

### Task 13: Web Dashboard — Orbital Map + Flight Logs + Settings Views

**Files:**
- Create: `apps/web/src/components/OrbitalMap.tsx`
- Create: `apps/web/src/views/OrbitalMapView.tsx`
- Create: `apps/web/src/views/FlightLogsView.tsx`
- Create: `apps/web/src/views/SettingsView.tsx`
- Modify: `apps/web/src/App.tsx`

- [ ] **Step 1: Implement OrbitalMap.tsx**

`apps/web/src/components/OrbitalMap.tsx`:
```tsx
import { useEffect, useRef } from "react";
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide } from "d3-force";
import type { Mission, AstronautSnapshot } from "@apollo/core";

interface MapNode {
	id: string;
	type: "mission" | "astronaut";
	label: string;
	color: string;
	radius: number;
	x?: number;
	y?: number;
}

interface MapLink {
	source: string;
	target: string;
}

const STATE_COLORS: Record<string, string> = {
	eva: "#22c55e",
	standby: "#6b7280",
	awaiting_cmd: "#f59e0b",
	docked: "#3b82f6",
};

const MISSION_COLORS = ["#3b82f6", "#a855f7", "#f59e0b", "#ef4444", "#22c55e"];

export function OrbitalMap({
	missions,
	astronauts,
	onSelectNode,
}: {
	missions: Mission[];
	astronauts: AstronautSnapshot[];
	onSelectNode?: (type: string, id: string) => void;
}) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const nodesRef = useRef<MapNode[]>([]);
	const linksRef = useRef<MapLink[]>([]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const width = canvas.parentElement?.clientWidth ?? 800;
		const height = canvas.parentElement?.clientHeight ?? 600;
		canvas.width = width;
		canvas.height = height;

		const nodes: MapNode[] = [];
		const links: MapLink[] = [];

		missions.forEach((m, i) => {
			nodes.push({
				id: m.missionId,
				type: "mission",
				label: m.displayName,
				color: MISSION_COLORS[i % MISSION_COLORS.length],
				radius: 24,
			});
		});

		astronauts.forEach((a) => {
			nodes.push({
				id: a.astronautId,
				type: "astronaut",
				label: a.displayName,
				color: STATE_COLORS[a.state] ?? "#6b7280",
				radius: 10,
			});
			links.push({ source: a.missionId, target: a.astronautId });
		});

		nodesRef.current = nodes;
		linksRef.current = links;

		const sim = forceSimulation(nodes as any)
			.force("link", forceLink(links as any).id((d: any) => d.id).distance(80))
			.force("charge", forceManyBody().strength(-200))
			.force("center", forceCenter(width / 2, height / 2))
			.force("collide", forceCollide().radius((d: any) => d.radius + 5));

		sim.on("tick", () => {
			ctx.clearRect(0, 0, width, height);

			// Draw links
			for (const link of links) {
				const source = nodes.find((n) => n.id === (link.source as any).id ?? link.source);
				const target = nodes.find((n) => n.id === (link.target as any).id ?? link.target);
				if (source?.x && source?.y && target?.x && target?.y) {
					ctx.beginPath();
					ctx.moveTo(source.x, source.y);
					ctx.lineTo(target.x, target.y);
					ctx.strokeStyle = "rgba(255,255,255,0.08)";
					ctx.lineWidth = 1;
					ctx.stroke();
				}
			}

			// Draw nodes
			for (const node of nodes) {
				if (!node.x || !node.y) continue;
				ctx.beginPath();
				ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
				ctx.fillStyle = node.color + "30";
				ctx.fill();
				ctx.strokeStyle = node.color;
				ctx.lineWidth = 1.5;
				ctx.stroke();

				// Label
				ctx.fillStyle = "rgba(255,255,255,0.6)";
				ctx.font = "10px JetBrains Mono, monospace";
				ctx.textAlign = "center";
				ctx.fillText(node.label, node.x, node.y + node.radius + 14);
			}
		});

		return () => sim.stop();
	}, [missions, astronauts]);

	return <canvas ref={canvasRef} className="w-full h-full" />;
}
```

- [ ] **Step 2: Implement OrbitalMapView.tsx**

`apps/web/src/views/OrbitalMapView.tsx`:
```tsx
import { useEffect, useState } from "react";
import type { Mission, AstronautSnapshot } from "@apollo/core";
import { endpoints } from "../runtime/runtimeEndpoints";
import { OrbitalMap } from "../components/OrbitalMap";

export function OrbitalMapView() {
	const [missions, setMissions] = useState<Mission[]>([]);
	const [astronauts, setAstronauts] = useState<AstronautSnapshot[]>([]);

	useEffect(() => {
		async function fetchData() {
			const [mRes, aRes] = await Promise.all([
				fetch(endpoints.missions()),
				fetch(endpoints.astronauts()),
			]);
			setMissions(await mRes.json());
			setAstronauts(await aRes.json());
		}
		fetchData();
		const interval = setInterval(fetchData, 3000);
		return () => clearInterval(interval);
	}, []);

	return (
		<div className="h-[calc(100vh-120px)]">
			<OrbitalMap missions={missions} astronauts={astronauts} />
		</div>
	);
}
```

- [ ] **Step 3: Implement FlightLogsView.tsx**

`apps/web/src/views/FlightLogsView.tsx`:
```tsx
import { useEffect, useState } from "react";
import { endpoints } from "../runtime/runtimeEndpoints";

interface LogSummary {
	sessionId: string;
	startedAt: string;
	eventCount: number;
	astronautId: string;
	missionId: string;
}

export function FlightLogsView() {
	const [logs, setLogs] = useState<LogSummary[]>([]);
	const [search, setSearch] = useState("");

	useEffect(() => {
		async function fetchLogs() {
			const url = search
				? endpoints.flightLogSearch(search)
				: endpoints.flightLogs();
			const res = await fetch(url);
			setLogs(await res.json());
		}
		fetchLogs();
	}, [search]);

	return (
		<div className="p-6">
			<div className="mb-4">
				<input
					type="text"
					placeholder="Search flight logs..."
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					className="bg-bg-surface border border-white/10 rounded px-3 py-2 text-sm text-white w-full max-w-md font-mono placeholder:text-white/20 focus:border-amber/30 focus:outline-none"
				/>
			</div>
			<div className="space-y-2">
				{logs.map((log) => (
					<div
						key={log.sessionId}
						className="bg-bg-surface border border-white/10 rounded-lg p-3 flex items-center justify-between"
					>
						<div>
							<div className="text-xs text-white/60 font-mono">{log.sessionId}</div>
							<div className="text-[10px] text-white/30 mt-1">
								{log.astronautId} • {log.missionId} • {log.eventCount} events
							</div>
						</div>
						<div className="text-[10px] text-white/20">
							{log.startedAt ? new Date(log.startedAt).toLocaleString() : "—"}
						</div>
					</div>
				))}
				{logs.length === 0 && (
					<div className="text-center text-white/20 text-xs tracking-[2px] mt-10">
						NO FLIGHT LOGS RECORDED
					</div>
				)}
			</div>
		</div>
	);
}
```

- [ ] **Step 4: Implement SettingsView.tsx**

`apps/web/src/views/SettingsView.tsx`:
```tsx
export function SettingsView() {
	return (
		<div className="p-6 max-w-lg">
			<h2 className="text-amber text-sm font-bold tracking-[2px] mb-6">SETTINGS</h2>
			<div className="space-y-4">
				<div className="bg-bg-surface border border-white/10 rounded-lg p-4">
					<div className="text-xs text-white/60 mb-2">Default Workspace Mode</div>
					<select className="bg-bg-deep border border-white/10 rounded px-3 py-1.5 text-sm text-white font-mono focus:border-amber/30 focus:outline-none">
						<option value="worktree">Worktree (isolated)</option>
						<option value="shared">Shared</option>
					</select>
				</div>
				<div className="bg-bg-surface border border-white/10 rounded-lg p-4">
					<div className="text-xs text-white/60 mb-2">Idle Auto-Close (minutes)</div>
					<input
						type="number"
						defaultValue={5}
						min={1}
						max={60}
						className="bg-bg-deep border border-white/10 rounded px-3 py-1.5 text-sm text-white font-mono w-20 focus:border-amber/30 focus:outline-none"
					/>
				</div>
				<div className="bg-bg-surface border border-white/10 rounded-lg p-4 flex items-center justify-between">
					<div className="text-xs text-white/60">Sound Notifications</div>
					<input type="checkbox" defaultChecked className="accent-amber" />
				</div>
			</div>
		</div>
	);
}
```

- [ ] **Step 5: Update App.tsx to render all views**

Add imports and replace placeholders:
```tsx
import { OrbitalMapView } from "./views/OrbitalMapView";
import { FlightLogsView } from "./views/FlightLogsView";
import { SettingsView } from "./views/SettingsView";

// In the render:
{activeView === "orbital-map" && <OrbitalMapView />}
{activeView === "flight-logs" && <FlightLogsView />}
{activeView === "settings" && <SettingsView />}
```

- [ ] **Step 6: Verify build**

```bash
cd apps/web && pnpm build
```

Expected: builds without errors.

- [ ] **Step 7: Commit**

```bash
git add apps/web/
git commit -m "feat: add Orbital Map, Flight Logs, and Settings views to dashboard"
```

---

### Task 14: Integration — Wire API Server to Serve Web Dashboard + End-to-End Smoke Test

**Files:**
- Modify: `apps/api/src/createApiServer/requestHandler.ts`
- Modify: `apps/api/src/server.ts`

- [ ] **Step 1: Add static file serving to requestHandler.ts**

Add to `requestHandler.ts` — serve the built web dashboard for non-API routes:

```ts
import { createReadStream, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const MIME_TYPES: Record<string, string> = {
	".html": "text/html",
	".js": "application/javascript",
	".css": "text/css",
	".json": "application/json",
	".svg": "image/svg+xml",
	".png": "image/png",
	".ico": "image/x-icon",
	".woff2": "font/woff2",
};

// Inside the request handler, after all API routes, before the 404:
if (options.webDistDir) {
	let filePath = join(options.webDistDir, pathname === "/" ? "index.html" : pathname);
	if (!existsSync(filePath)) {
		filePath = join(options.webDistDir, "index.html"); // SPA fallback
	}
	if (existsSync(filePath) && statSync(filePath).isFile()) {
		const ext = extname(filePath);
		const mime = MIME_TYPES[ext] ?? "application/octet-stream";
		res.writeHead(200, { "Content-Type": mime });
		createReadStream(filePath).pipe(res);
		return;
	}
}
```

- [ ] **Step 2: Update server.ts to pass webDistDir**

```ts
const webDistDir = process.env.APOLLO_WEB_DIST_DIR ?? join(import.meta.dirname, "../../web/dist");

const api = createApiServer({ host, port, allowRemoteAccess, workspaceCwd, webDistDir });
```

- [ ] **Step 3: Build the full project**

```bash
pnpm build
```

Expected: all packages build successfully.

- [ ] **Step 4: Smoke test — start API server and verify dashboard loads**

```bash
cd /Users/liamdatt/Desktop/apollo
APOLLO_API_PORT=8787 NO_BROWSER=1 node apps/api/dist/server.js
```

In another terminal:
```bash
curl http://localhost:8787/api/health
# Expected: {"status":"nominal","timestamp":"..."}

curl http://localhost:8787/
# Expected: HTML content of the dashboard
```

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "feat: integrate API static file serving for dashboard, end-to-end smoke test"
```

---

## Summary

| Task | Description | Key Files |
|------|-------------|-----------|
| 1 | Monorepo scaffold | root configs, workspace packages |
| 2 | Core domain types | mission, astronaut, comms, git, flightLog types |
| 3 | API server foundation | HTTP server, security, route dispatch, health check |
| 4 | Agent state detection | constants, types, ANSI stripping, pattern matching |
| 5 | Registry + protocol | mission persistence, WebSocket helpers |
| 6 | Session runtime | PTY management, WebSocket streaming, auto-close |
| 7 | Comms + flight log | inter-agent messaging, JSONL transcripts |
| 8 | Git integration | worktree manager, commit/push/PR operations |
| 9 | API routes | all endpoint handlers wired up |
| 10 | CLI | start, init, mission, comms commands |
| 11 | Dashboard shell | Nav, StatusStrip, MissionCard, MissionsView |
| 12 | Terminal view | xterm.js, WebSocket streaming, astronaut tabs |
| 13 | Remaining views | Orbital Map (d3-force), Flight Logs, Settings |
| 14 | Integration | static file serving, end-to-end smoke test |
