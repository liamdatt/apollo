# Project Switcher & Create Mission UI

## Overview

Add multi-project management to Apollo's dashboard. Users can register multiple workspace folders, switch between them via a top-left dropdown, and create missions from the browser. All projects stay active simultaneously — astronauts keep running across project switches.

---

## 1. Global Project Registry

### File: `~/.apollo/projects.json`

Tracks all workspace folders that have been initialized with `apollo init`.

```json
{
  "projects": [
    {
      "projectId": "proj-a1b2c3d4",
      "displayName": "my-app",
      "path": "/Users/me/code/my-app",
      "createdAt": "2026-04-15T00:00:00Z",
      "lastOpenedAt": "2026-04-15T12:00:00Z"
    }
  ]
}
```

### Behavior

- `apollo init` registers the project in the global registry (creates entry if not present)
- The API server reads this registry to list available projects
- `lastOpenedAt` is updated each time a project is switched to
- Projects are sorted by `lastOpenedAt` descending (most recent first)
- If a registered project's path no longer contains `.apollo/project.json`, it is marked stale but not removed

---

## 2. Project Manager (Backend)

### File: `apps/api/src/terminalRuntime/projectManager.ts`

Manages the global registry and active project state.

**Exports:**

- `loadGlobalProjects(): ProjectEntry[]` — reads `~/.apollo/projects.json`
- `registerProject(path: string, displayName: string): ProjectEntry` — adds to global registry, returns entry
- `getActiveProject(): ProjectEntry` — returns the currently active project
- `switchProject(projectId: string): ProjectEntry` — changes the active project context, updates `lastOpenedAt`, returns the entry
- `removeProject(projectId: string): void` — removes from global registry (does not delete files)

**Active project state:** The server holds a mutable `activeProjectId` that determines which workspace's missions/registry is loaded. On startup, defaults to the CWD if it's an initialized project, otherwise the most recently opened project.

**Multi-project sessions:** Astronaut sessions are keyed globally (not per-project). The session store in `sessionRuntime.ts` already uses a global `Map<string, AstronautSession>`. When switching projects, only the mission registry changes — sessions persist.

### Domain Type

Add to `packages/core/src/domain/project.ts`:

```ts
export interface ProjectEntry {
  projectId: string;
  displayName: string;
  path: string;
  createdAt: string;
  lastOpenedAt: string;
}
```

Export from `packages/core/src/index.ts`.

---

## 3. API Endpoints

### File: `apps/api/src/createApiServer/routes/projectRoutes.ts`

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/projects` | List all registered projects with astronaut counts |
| `GET` | `/api/projects/active` | Get the currently active project |
| `POST` | `/api/projects/register` | Register a new project by path |
| `POST` | `/api/projects/switch` | Switch active project by projectId |
| `DELETE` | `/api/projects/:id` | Remove project from registry |

### GET /api/projects response

Each project entry includes a live `astronautCount`. To compute this: load that project's mission registry from its workspace path, collect all `astronautIds` from its missions, then look up each session's state from the global session store. This means each project listing does a registry read + session lookup — acceptable at 5-second polling intervals.

```json
[
  {
    "projectId": "proj-a1b2c3d4",
    "displayName": "my-app",
    "path": "/Users/me/code/my-app",
    "lastOpenedAt": "2026-04-15T12:00:00Z",
    "isActive": true,
    "astronautCount": 2,
    "astronautStates": { "eva": 2, "standby": 0, "awaiting_cmd": 0 }
  }
]
```

### POST /api/projects/register

Body: `{ "path": "/absolute/path/to/project" }`

If the path has `.apollo/project.json`, reads the project name from it. If not, runs `apollo init` equivalent (creates `.apollo/` structure). Returns the project entry.

### POST /api/projects/switch

Body: `{ "projectId": "proj-a1b2c3d4" }`

Changes the active project. The server re-points its `workspaceCwd` to the project's path. All subsequent mission/registry operations use the new workspace. Returns the project entry.

### Wiring

Add project routes to `requestHandler.ts` route dispatch. Project routes must come before mission routes since `/api/projects` would otherwise match `/api/projects/active` incorrectly — use `matchRoute` specificity ordering.

---

## 4. CLI Updates

### `apollo init`

After creating `.apollo/` locally, also register in `~/.apollo/projects.json`. If the global registry doesn't exist, create it.

### `apollo projects`

Replace the placeholder with a real implementation that reads `~/.apollo/projects.json` and lists all projects with their paths and last-opened dates.

---

## 5. Project Switcher Component (Frontend)

### File: `apps/web/src/components/ProjectSwitcher.tsx`

Dropdown in the top-left of the Nav bar, replacing the static "APOLLO MISSION CONTROL" text area.

**Closed state:** Shows current project name (amber, uppercase, tracked), path below it (dim monospace), and a ▼ indicator.

**Open state (dropdown):**
- Header: "PROJECTS" label
- List of all projects, each showing:
  - Project name
  - Path (monospace, dim)
  - Astronaut status dots (colored by state) + count text
  - Active project highlighted with amber background
- Footer: "+ Add Project..." link

**Add Project flow:** Clicking "+ Add Project..." shows an inline input for the absolute path. On submit, calls `POST /api/projects/register`. The new project appears in the list.

**Switching:** Clicking a project calls `POST /api/projects/switch`, then refetches missions/astronauts for the new project.

**Polling:** Fetches `GET /api/projects` every 5 seconds to keep astronaut counts fresh.

### Integration with Nav.tsx

Replace the logo + title area in `Nav.tsx` with `<ProjectSwitcher />`. The helmet icon stays, but the title text is replaced by the switcher.

---

## 6. Create Mission Modal (Frontend)

### File: `apps/web/src/components/CreateMissionModal.tsx`

Triggered by a "+ NEW MISSION" button in the Missions view header.

**Fields:**
- **Mission Name** (required) — text input
- **Description** (optional) — textarea
- **Initial Objectives** (optional) — dynamic list with "+ Add objective..." button, each item is a text input that can be removed

**Submission:** Calls `POST /api/missions` with `{ name, description }`, then for each objective calls `POST /api/missions/:id/flight-plan` with `{ content }`. Closes modal and refreshes missions list.

**Styling:** Dark modal with `bg-surface` background, amber accents, monospace inputs matching the retro NASA theme. "LAUNCH MISSION" amber button, "CANCEL" text button.

### Integration with MissionsView.tsx

Add a "+ NEW MISSION" button in the top-right of the Missions view. When clicked, opens the modal. On success, the missions grid refreshes.

---

## 7. Runtime Endpoints Update

### File: `apps/web/src/runtime/runtimeEndpoints.ts`

Add new endpoint builders:

```ts
projects: () => `${API_ORIGIN}/api/projects`,
projectsActive: () => `${API_ORIGIN}/api/projects/active`,
projectsRegister: () => `${API_ORIGIN}/api/projects/register`,
projectsSwitch: () => `${API_ORIGIN}/api/projects/switch`,
```

---

## 8. Existing Route Context Changes

### Mission routes scoping

Currently `createMissionRoutes(workspaceCwd)` takes a static `workspaceCwd`. With multi-project, the workspace changes on switch. The route factory should accept a function `() => string` that returns the current active project's path, so it dynamically resolves.

Same for `createGitRoutes(workspaceCwd)` and `createFlightLogRoutes(stateDir)`.

This is a small refactor: change the parameter from `workspaceCwd: string` to `getWorkspaceCwd: () => string`, and call it at the top of each handler instead of capturing it in the closure.
