# Apollo Orchestration Layer

## Overview

Add the core delegation system to Apollo: file-based todo management, parent-worker hierarchy, comms delivery, swarm spawning, and prompt templates. This transforms Apollo from a terminal launcher into a multi-agent orchestration system where one Claude Code session can coordinate others through structured work decomposition.

### Mental Model

- A **mission** holds the durable context for one job (files, todos, notes)
- An **astronaut** is a running Claude Code session
- A **worker** is an astronaut assigned to one specific todo item
- A **parent** is an astronaut coordinating one or more workers
- **Comms** are short-lived coordination messages between astronauts
- Multiple astronauts can point at the same mission context
- The mission decides *what the job is about*. The worktree decides *where code changes happen*.

---

## 1. File-Based Todo System

### Source of Truth

`todo.md` is the authoritative source for a mission's task list. The registry's `flightPlan` array is a cached mirror, synced after every file mutation. This ensures agents can read and edit `todo.md` directly while the UI stays consistent.

### File Format

Standard markdown checkboxes, one per line:

```markdown
# Flight Plan

- [ ] Set up JWT middleware
- [ ] Create login endpoint
- [x] Define user schema
- [ ] Add refresh token rotation
```

Lines that don't match `- [ ] ` or `- [x] ` are preserved but ignored by the parser (headers, blank lines, comments).

### Module: `apps/api/src/terminalRuntime/todoParser.ts`

**Exports:**

```ts
interface TodoItem {
  index: number;       // 0-based position among todo items (not line number)
  content: string;     // text after the checkbox
  done: boolean;       // true if [x]
  lineNumber: number;  // 1-based line in the file (for targeted rewrites)
}

interface TodoParseResult {
  items: TodoItem[];
  raw: string;         // full file content
  totalCount: number;
  doneCount: number;
  pendingCount: number;
}
```

- `parseTodoFile(filePath: string): TodoParseResult` — reads and parses `todo.md`
- `writeTodoFile(filePath: string, items: TodoItem[], raw: string): void` — rewrites the file, preserving non-todo lines (headers, comments)
- `toggleTodoItem(filePath: string, itemIndex: number): TodoItem` — toggles done state, rewrites file
- `addTodoItem(filePath: string, content: string): TodoItem` — appends `- [ ] content` to end of file
- `editTodoItem(filePath: string, itemIndex: number, newContent: string): TodoItem` — updates item text
- `deleteTodoItem(filePath: string, itemIndex: number): void` — removes item line from file

### Syncing with Registry

After every file mutation, the caller reads the updated `TodoParseResult` and writes it back to `mission.flightPlan` in the registry:

```ts
function syncFlightPlanFromFile(mission: Mission, parseResult: TodoParseResult): void {
  mission.flightPlan = parseResult.items.map(item => ({
    id: String(item.index),
    content: item.content,
    done: item.done,
    createdAt: mission.flightPlan[item.index]?.createdAt ?? new Date().toISOString(),
  }));
}
```

### Refactoring Existing Endpoints

The existing flight plan endpoints in `missionRoutes.ts` are refactored:

- `POST /api/missions/:id/flight-plan` (addObjective) → calls `addTodoItem()` then syncs
- `PATCH /api/missions/:id/flight-plan` (toggle/edit/delete) → calls corresponding `todoParser` function then syncs
- `GET /api/missions/:id` → parses `todo.md` on read to ensure freshness (agents may have edited the file directly)

---

## 2. Parent-Worker Hierarchy

### Type Changes

Add to `AstronautSession` and `PersistedAstronaut` in `apps/api/src/terminalRuntime/types.ts`:

```ts
parentAstronautId?: string;  // set on workers, points to parent coordinator
assignedTodoIndex?: number;  // which todo item this worker is responsible for
```

### Terminal Persistence

Currently astronaut sessions are in-memory only. Add persistence to the mission registry so sessions survive inspection (though PTY processes don't survive server restarts):

```ts
// In MissionRegistryDocument
astronauts: Record<string, PersistedAstronaut>;
```

`PersistedAstronaut` already exists in `types.ts`. Add `parentAstronautId` and `assignedTodoIndex` to it.

When `createAstronautSession()` is called, also write a `PersistedAstronaut` entry to the registry. When `destroySession()` is called, mark the entry as docked (don't delete — preserve history).

### Max Children Limit

```ts
const MAX_WORKERS_PER_PARENT = 9;
```

Enforced in the swarm endpoint before spawning workers.

### Naming Convention

- Parent: display name `"Commander"`, ID generated normally
- Workers: display name `"Worker {index}"` (1-based), ID generated normally

---

## 3. Comms Delivery Integration

### Current State

`CommsManager` exists with `send()`, `getQueue()`, `markDelivered()`, `drainReady()`, and `formatForInjection()`. But nothing calls `drainReady()` or writes messages into terminals.

### Wiring

In `sessionRuntime.ts`, when the state poll detects a transition to `standby`:

1. Call `commsManager.drainReady(astronautId)`
2. If messages exist, compose them into a single prompt
3. Write the prompt into the PTY via bracketed paste

```ts
// In the state poll interval:
if (state === "standby" && lastState !== "standby") {
  const messages = commsManager.drainReady(astronautId);
  if (messages.length > 0) {
    const composed = messages
      .map(m => commsManager.formatForInjection(m))
      .join("\n");
    session.pty.write(`${BRACKETED_PASTE_START}${composed}${BRACKETED_PASTE_END}\r`);
  }
}
```

### Passing CommsManager to Session Runtime

The `CommsManager` is currently created in `requestHandler.ts`. It needs to be accessible from `sessionRuntime.ts`. Two options:

**Chosen approach:** Make `sessionRuntime.ts` export a `setCommsManager(comms)` function called during server initialization. The module holds a reference and uses it in the state poll.

### Status Protocol

Workers are instructed (via prompt templates) to send structured messages:

- `DONE: <summary of what was completed>` — worker finished its todo item
- `BLOCKED: <specific description of what's stopping progress>` — worker is stuck

The parent monitors these via comms and responds accordingly.

---

## 4. Per-Worker Worktrees

### Current State

`createMissionWorktree(workspaceCwd, missionId)` creates one worktree per mission at `.apollo/worktrees/{missionId}/` with branch `apollo/{missionId}`.

### Change

Support per-worker worktree IDs. The existing function signature already accepts any ID:

```ts
// Already works — just pass a worker-specific ID
createMissionWorktree(workspaceCwd, `${missionId}-${astronautId}`)
```

**Branch naming for workers:** `apollo/{missionId}-{astronautId}`
**Worktree path for workers:** `.apollo/worktrees/{missionId}-{astronautId}/`

### Swarm Worktree Mode

When the swarm uses worktree mode:
- Each worker gets its own worktree and branch
- Parent works in the mission's main worktree (or shared workspace)
- Parent prompt includes instructions to merge worker branches when all report DONE

When the swarm uses shared mode:
- All workers share the main workspace
- Workers must coordinate to avoid file conflicts (via comms)
- Parent prompt includes instructions to review changes in-place

---

## 5. Prompt Template System

### Module: `apps/api/src/terminalRuntime/promptResolver.ts`

Simple `{{variable}}` template resolution:

```ts
function resolvePrompt(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
}

function loadAndResolvePrompt(promptsDir: string, templateName: string, vars: Record<string, string>): string {
  const filePath = join(promptsDir, `${templateName}.md`);
  const template = readFileSync(filePath, "utf-8");
  return resolvePrompt(template, vars);
}
```

### Prompts Directory: `prompts/`

#### `prompts/mission-context-init.md`

Default prompt when launching an astronaut on a mission (replaces the hardcoded `buildMissionPrompt`):

```markdown
You are working on the "{{missionName}}" mission. For context, todos, and docs, check {{contextPath}}.

Before writing any code, read `CONTEXT.md` and `todo.md` in that folder for orientation.

## Working Guidelines

- Focus on the incomplete items in todo.md
- Write or update tests for changes you make. Run tests before declaring done.
- Commit your work when a task is complete.

Your astronaut ID is `{{astronautId}}`. 
```

#### `prompts/swarm-worker.md`

```markdown
You are a worker astronaut assigned to one specific task from the "{{missionName}}" mission.

## Your Assignment

{{todoItem}}

## Context

The mission context folder is at {{contextPath}}. Read `CONTEXT.md` before starting.

## Working Guidelines

{{workspaceGuidelines}}
- Focus exclusively on the task above. Do not work on other todo items.
- Write or update tests for changes you make. Run tests before declaring done.
{{commitGuidance}}

## When You're Done

When your task is complete:
1. Make sure tests pass.
2. {{commitStep}}
3. Report completion by running: curl -s -X POST http://localhost:{{apiPort}}/api/comms/send -H "Content-Type: application/json" -d '{"fromAstronautId":"{{astronautId}}","toAstronautId":"{{parentId}}","content":"DONE: <brief summary of what you did>"}'

## If You're Blocked

If you cannot complete the task:
1. Report the blocker by running: curl -s -X POST http://localhost:{{apiPort}}/api/comms/send -H "Content-Type: application/json" -d '{"fromAstronautId":"{{astronautId}}","toAstronautId":"{{parentId}}","content":"BLOCKED: <specific description of what is stopping you>"}'
2. Wait for guidance from the coordinator.

Your astronaut ID is `{{astronautId}}`. Your parent coordinator is `{{parentId}}`.
```

#### `prompts/swarm-parent.md`

```markdown
You are the coordinator for a swarm of worker astronauts on the "{{missionName}}" mission.

## Your Workers

{{workerList}}

## Mission Context

The mission context folder is at {{contextPath}}. Read `CONTEXT.md` and `todo.md` for full scope.

## Your Responsibilities

1. **Monitor workers** — Workers will send you DONE or BLOCKED messages via the comms system. Check for incoming messages periodically.
2. **Unblock stuck workers** — If a worker reports BLOCKED, analyze the issue and send guidance via: curl -s -X POST http://localhost:{{apiPort}}/api/comms/send -H "Content-Type: application/json" -d '{"fromAstronautId":"{{astronautId}}","toAstronautId":"<workerId>","content":"<guidance>"}'
3. **Track progress** — Keep track of which workers have reported DONE.
{{mergeGuidance}}

## Checking Messages

To check for incoming messages: curl -s http://localhost:{{apiPort}}/api/comms/{{astronautId}}

## When All Workers Are Done

{{completionGuidance}}

## Limits

You are coordinating {{workerCount}} workers. The maximum is 9.

Your astronaut ID is `{{astronautId}}`.
```

**Template variables for swarm-parent:**

- `{{workerList}}` — formatted list like:
  ```
  - Worker 1 (`ast-xxxx`): Set up JWT middleware
  - Worker 2 (`ast-yyyy`): Create login endpoint
  ```
- `{{mergeGuidance}}` — varies by workspace mode:
  - Worktree: "4. **Merge branches** — When all workers report DONE, merge their branches into the mission branch."
  - Shared: "4. **Review changes** — When all workers report DONE, review the combined changes in the workspace."
- `{{completionGuidance}}` — varies by workspace mode:
  - Worktree: instructions to `git merge` each worker branch
  - Shared: instructions to review, run tests, and commit

---

## 6. Solve Endpoint

### `POST /api/missions/:id/todo/:index/solve`

Spawns a single worker astronaut for one specific todo item. No parent coordinator.

**Request body:**
```json
{
  "mode": "shared",          // optional, default "shared"
  "agentProvider": "claude-code"  // optional, default "claude-code"
}
```

**Flow:**
1. Parse `todo.md`, find item at `index`
2. If item is already done, return 400
3. Create astronaut session using `swarm-worker.md` template. Set `{{parentId}}` to `"none"`. The worker prompt's "When You're Done" section changes: instead of sending a DONE comms message, the worker marks the item done in `todo.md` directly by changing `- [ ]` to `- [x]`
4. Return astronaut snapshot

---

## 7. Swarm Endpoint

### `POST /api/missions/:id/swarm`

The main orchestration endpoint. Reads todo.md, spawns parent + workers.

**Request body:**
```json
{
  "mode": "shared",    // optional, "shared" or "worktree", default "shared"
}
```

**Flow:**

1. Parse `todo.md` for the mission
2. Filter to incomplete items only
3. If 0 items → return 400 "No pending objectives"
4. If 1 item → spawn single worker (no parent), return snapshot
5. If 2+ items → cap at `MAX_WORKERS_PER_PARENT` (9):
   a. Create parent astronaut with `swarm-parent.md` prompt
   b. For each todo item, create worker astronaut with `swarm-worker.md` prompt
   c. Set `parentAstronautId` on each worker
   d. Set `assignedTodoIndex` on each worker
   e. If worktree mode, create per-worker worktrees
6. Persist all astronaut entries to registry
7. Return list of all spawned astronauts

**Response:**
```json
{
  "parent": { "astronautId": "ast-xxx", "displayName": "Commander" },
  "workers": [
    { "astronautId": "ast-yyy", "displayName": "Worker 1", "todoItem": "Set up JWT middleware" },
    { "astronautId": "ast-zzz", "displayName": "Worker 2", "todoItem": "Create login endpoint" }
  ],
  "mode": "shared",
  "totalWorkers": 2
}
```

---

## 8. Route Wiring

Add to `requestHandler.ts`:

```
POST /api/missions/:id/swarm          → swarmRoutes.launchSwarm
POST /api/missions/:id/todo/:index/solve → swarmRoutes.solveTodoItem
```

These must come before the generic `/api/missions/:id` routes in dispatch order.

---

## 9. Session Runtime Changes

### `sessionRuntime.ts` modifications:

1. **Accept CommsManager reference** via `setCommsManager(comms)` initializer
2. **Deliver messages on standby transition** — in state poll, when transitioning to standby, drain message queue and inject via bracketed paste
3. **Persist astronaut on creation** — write `PersistedAstronaut` entry to mission registry
4. **Mark docked on destroy** — update registry entry state instead of deleting

### `missionRoutes.ts` modifications:

1. **`launchAstronaut`** — use prompt template system (`mission-context-init.md`) instead of hardcoded `buildMissionPrompt()`
2. **`addObjective`** — call `addTodoItem()` then sync registry
3. **`updateFlightPlan`** — call `toggleTodoItem()`/`editTodoItem()`/`deleteTodoItem()` then sync registry
4. **`getMission`** — parse `todo.md` on read to catch agent-made edits

---

## 10. New Files Summary

| File | Purpose |
|------|---------|
| `apps/api/src/terminalRuntime/todoParser.ts` | Parse and mutate `todo.md` files |
| `apps/api/src/terminalRuntime/promptResolver.ts` | Template variable resolution |
| `apps/api/src/createApiServer/routes/swarmRoutes.ts` | Swarm + solve endpoints |
| `prompts/mission-context-init.md` | Default astronaut launch prompt |
| `prompts/swarm-parent.md` | Parent coordinator prompt |
| `prompts/swarm-worker.md` | Worker assignment prompt |

## 11. Modified Files Summary

| File | Changes |
|------|---------|
| `apps/api/src/terminalRuntime/types.ts` | Add `parentAstronautId`, `assignedTodoIndex` to session/persisted types |
| `apps/api/src/terminalRuntime/sessionRuntime.ts` | Comms delivery on standby, persist astronauts, `setCommsManager()` |
| `apps/api/src/terminalRuntime/worktreeManager.ts` | No code changes needed — already supports arbitrary IDs |
| `apps/api/src/createApiServer/routes/missionRoutes.ts` | Refactor todo endpoints to use file parser, use prompt templates |
| `apps/api/src/createApiServer/requestHandler.ts` | Wire swarm routes, pass comms to session runtime |
| `apps/api/src/terminalRuntime/constants.ts` | Add `MAX_WORKERS_PER_PARENT`, `PROMPTS_DIR` |
