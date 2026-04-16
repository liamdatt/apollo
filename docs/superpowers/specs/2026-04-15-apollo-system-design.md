# Apollo — Agent Orchestration Harness for Claude Code

## Overview

Apollo is a mission-control-style orchestration dashboard for managing multiple Claude Code terminal sessions in parallel. Inspired by [Octogent](https://github.com/hesamsheikh/octogent), it provides scoped work containers ("missions"), real-time terminal streaming, inter-agent communication, and git worktree isolation — all wrapped in a retro NASA aesthetic.

Apollo solves the problem of running many AI agents at once by giving each agent a dedicated context container with its own objectives, briefing documents, and git branch, then coordinating them through a centralized dashboard and messaging system.

---

## 1. Brand & Theme

### Identity

- **Name**: Apollo
- **Tagline**: Mission Control for Claude Code agents
- **Aesthetic**: Retro NASA / Houston Control — monospace typography, amber/green on dark backgrounds, CRT-style accents
- **Logo**: Stylized astronaut helmet icon with status-colored visor glow

### Typography

- **Primary font**: JetBrains Mono (monospace throughout)
- **Fallback**: `'Courier New', monospace`
- **Style**: Uppercase labels with letter-spacing for section headers and status indicators

### Color Palette

| Token           | Hex       | Usage                              |
|-----------------|-----------|------------------------------------|
| `bg-deep`       | `#0a0e17` | Primary background                 |
| `bg-surface`    | `#0c1222` | Card/panel backgrounds             |
| `amber`         | `#f59e0b` | Primary accent, branding, headers  |
| `green`         | `#22c55e` | Active/EVA state, success          |
| `blue`          | `#3b82f6` | Info, mission color, links         |
| `purple`        | `#a855f7` | Astronaut/agent color              |
| `red`           | `#ef4444` | Alerts, abort, crew deploy accent  |
| `gray`          | `#6b7280` | Standby/inactive state             |
| `text-primary`  | `#ffffff` | Primary text                       |
| `text-muted`    | `rgba(255,255,255,0.5)` | Secondary text        |
| `text-dim`      | `rgba(255,255,255,0.3)` | Tertiary text         |

### UI Accents

- Subtle CRT scanline overlay on terminal views
- Amber border accents on key panels
- Elapsed time counters in T+ format (e.g., `T+ 00:42:17`)
- Status dot indicators with colored glow/shadow
- Uppercase monospace labels with letter-spacing for section headers

### Naming System

| Concept                  | Apollo Term          | Description                                      |
|--------------------------|----------------------|--------------------------------------------------|
| Work container           | **Mission**          | Scoped unit with context, todos, and git worktree |
| Agent instance           | **Astronaut**        | Individual Claude Code terminal session           |
| Dashboard                | **Mission Control**  | The web UI command center                         |
| Inter-agent messages     | **Comms / Radio**    | Queue-based messaging between astronauts          |
| Multi-agent launch       | **Crew Deploy**      | Launch multiple astronauts on a single mission    |
| Context files            | **Mission Briefing** | CONTEXT.md and vault files scoped to a mission    |
| Todo list                | **Flight Plan**      | Ordered objectives for a mission                  |
| Git worktree             | **Orbital Path**     | Dedicated git branch per mission                  |
| Transcripts              | **Flight Log**       | JSONL conversation event streams                  |
| Start work               | **Launch**           | Begin a mission or deploy an astronaut            |
| Stop/close               | **Abort / Deorbit**  | Terminate an astronaut session                    |
| Project initialization   | **Pre-Flight**       | `apollo init` setup sequence                      |

### Agent States

| State             | Color   | Meaning                                       |
|-------------------|---------|-----------------------------------------------|
| **EVA**           | Green   | Astronaut is actively processing work         |
| **Standby**       | Gray    | Astronaut is idle, waiting for work           |
| **Awaiting CMD**  | Amber   | Astronaut needs user input or permission      |
| **Docked**        | Blue    | Session closed / terminated                   |

---

## 2. Architecture

### Monorepo Structure

```
apollo/
├── apps/
│   ├── api/                # Node.js HTTP + WebSocket server
│   │   └── src/
│   │       ├── server.ts           # Entry point, env config, server start
│   │       ├── cli.ts              # CLI command definitions
│   │       ├── createApiServer/    # HTTP server factory
│   │       │   ├── requestHandler.ts   # Route dispatch, CORS, security
│   │       │   ├── upgradeHandler.ts   # WebSocket upgrade handshake
│   │       │   ├── security.ts         # Host/origin validation
│   │       │   └── routes/             # Route handler modules
│   │       │       ├── missionRoutes.ts
│   │       │       ├── astronautRoutes.ts
│   │       │       ├── commsRoutes.ts
│   │       │       ├── gitRoutes.ts
│   │       │       ├── flightLogRoutes.ts
│   │       │       └── miscRoutes.ts
│   │       └── terminalRuntime/    # PTY + agent management
│   │           ├── sessionRuntime.ts       # Terminal session lifecycle
│   │           ├── agentStateDetection.ts  # Output pattern matching
│   │           ├── commsMessaging.ts       # Inter-agent message queue
│   │           ├── worktreeManager.ts      # Git worktree operations
│   │           ├── gitOperations.ts        # Commit, push, PR, sync
│   │           ├── registry.ts             # Mission/astronaut persistence
│   │           ├── flightLog.ts            # Transcript event logging
│   │           ├── protocol.ts             # WebSocket message protocol
│   │           ├── constants.ts            # Shared constants
│   │           └── types.ts                # Runtime type definitions
│   └── web/                # React dashboard
│       └── src/
│           ├── App.tsx                     # Root component + state
│           ├── components/
│           │   ├── MissionCard.tsx          # Mission pod in grid view
│           │   ├── AstronautBadge.tsx       # Helmet icon + state indicator
│           │   ├── Terminal.tsx             # xterm.js WebSocket wrapper
│           │   ├── OrbitalMap.tsx           # d3-force visualization
│           │   ├── FlightPlan.tsx           # Todo/objectives list
│           │   ├── CommsPanel.tsx           # Radio message interface
│           │   ├── StatusStrip.tsx          # Bottom telemetry bar
│           │   └── Nav.tsx                  # Primary navigation tabs
│           ├── views/
│           │   ├── MissionsView.tsx         # Mission card grid
│           │   ├── TerminalView.tsx         # Live terminal sessions
│           │   ├── OrbitalMapView.tsx       # Spatial visualization
│           │   ├── FlightLogsView.tsx       # Transcript browser + search
│           │   └── SettingsView.tsx         # Workspace configuration
│           ├── app/
│           │   ├── astronautStateStore.ts   # Agent state tracking
│           │   ├── hotkeys.ts              # Keyboard shortcuts
│           │   └── notificationSounds.ts   # Audio feedback
│           └── runtime/
│               ├── runtimeEndpoints.ts     # API URL builders
│               └── httpSnapshotReader.ts    # HTTP client for snapshots
├── packages/
│   └── core/               # Shared domain logic
│       └── src/
│           ├── domain/             # Entity definitions
│           │   ├── mission.ts          # Mission entity + status types
│           │   ├── astronaut.ts        # Astronaut snapshot + state
│           │   ├── comms.ts            # Radio message types
│           │   ├── git.ts              # Git status/PR models
│           │   ├── flightLog.ts        # Transcript event + session types
│           │   ├── uiState.ts          # UI preference persistence
│           │   └── setup.ts            # Pre-flight setup workflow
│           ├── ports/              # Interface definitions
│           │   └── AstronautSnapshotReader.ts
│           ├── adapters/           # Implementations
│           │   └── InMemoryAstronautSnapshotReader.ts
│           └── util/
│               └── typeCoercion.ts
├── bin/
│   └── apollo              # CLI entry point
├── pnpm-workspace.yaml
├── package.json
└── tsconfig.json
```

### Tech Stack

| Layer      | Technology                                        |
|------------|---------------------------------------------------|
| Language   | TypeScript (strict mode) throughout               |
| Runtime    | Node.js 22+                                       |
| Monorepo   | pnpm workspaces                                   |
| Frontend   | React 19, Vite 6, Tailwind CSS                    |
| Terminal   | xterm.js + addon-fit                               |
| Visualization | d3-force (orbital map)                          |
| Icons      | lucide-react                                      |
| Markdown   | marked (for rendering briefing files)             |
| Backend    | Node.js native HTTP, ws (WebSocket)               |
| PTY        | node-pty                                          |
| Testing    | Vitest                                            |
| Linting    | Biome                                             |

### Architecture Pattern

Hexagonal architecture in `packages/core`:
- **Domain**: Pure entity definitions and business logic (no I/O)
- **Ports**: Interfaces for external interactions (e.g., `AstronautSnapshotReader`)
- **Adapters**: Concrete implementations (in-memory, HTTP, file-based)

The API server consumes the core package and provides HTTP/WebSocket transport. The web app consumes the core package for shared types and client-side domain logic.

---

## 3. Core Features

### 3.1 Missions

A mission is a scoped work container — the central organizing unit. Each mission has:

- **Display name** and **description**
- **Status**: `idle` | `active` | `blocked` | `needs-review`
- **Flight Plan**: ordered list of objectives (todo items) with completion state
- **Mission Briefing**: `CONTEXT.md` plus additional vault files (notes, specs, etc.)
- **Orbital Path**: dedicated git worktree at `.apollo/worktrees/{missionId}/` with branch `apollo/{missionId}`
- **Assigned astronauts**: zero or more terminal sessions bound to this mission

**Mission lifecycle**:
1. **Create**: `POST /api/missions` or `apollo mission create <name>`
2. **Populate**: Add briefing files and flight plan objectives
3. **Launch**: Deploy one or more astronauts to the mission
4. **Monitor**: Watch progress in Mission Control dashboard
5. **Complete**: All objectives done, PR merged, mission archived
6. **Delete**: `DELETE /api/missions/:id` cleans up worktree and state

### 3.2 Astronauts

An astronaut is an individual Claude Code terminal session. Each astronaut has:

- **Session ID**: prefixed with `ast-` (e.g., `ast-7f3a`)
- **Mission binding**: the mission this astronaut is working on
- **PTY process**: spawned via `node-pty`, running Claude Code
- **State**: detected by pattern-matching terminal output
  - **EVA**: output contains "esc to interrupt" pattern (agent is processing)
  - **Standby**: no matching pattern for 1.6 seconds (agent is idle)
  - **Awaiting CMD**: agent is waiting for user permission or input
  - **Docked**: session terminated
- **Helmet avatar**: visual icon with visor glow color matching current state
- **Scrollback buffer**: 512KB max retained output
- **Auto-close**: session automatically docked after 5 minutes of Standby

**State detection**: A rolling 256-character buffer is checked every 300ms. ANSI escape codes are stripped before pattern matching.
- If the "esc to interrupt" pattern is detected, state is **EVA**.
- If a permission prompt pattern is detected (e.g., "Allow", "approve", "Y/n"), state is **Awaiting CMD**.
- If 1.6 seconds pass without any active pattern, state transitions to **Standby**.
- If the PTY process exits, state is **Docked**.

**Bootstrap sequence**: When an astronaut is launched, the system:
1. Creates a PTY session
2. Changes directory to the mission's worktree (if worktree mode)
3. Runs `claude` to start Claude Code
4. Optionally injects an initial prompt from the mission briefing

### 3.3 Comms (Radio)

Inter-astronaut messaging system for coordination:

- **Send**: `POST /api/comms/send` with `{ fromAstronautId, toAstronautId, content }`
- **Queue**: messages stored in an in-memory Map keyed by target astronaut ID
- **Delivery**: when target astronaut transitions to Standby, queued messages are injected as prompts
- **Format**: `[Radio from AST-{id}]: {content}`
- **Tracking**: each message has `{ messageId, fromAstronautId, toAstronautId, content, timestamp, delivered }`
- **Read queue**: `GET /api/comms/:astronautId` returns pending messages

### 3.4 Crew Deploy

Launch multiple astronauts on a single mission simultaneously:

- **Endpoint**: `POST /api/missions/:id/crew-deploy`
- **Modes**:
  - **Worktree**: each astronaut gets its own sub-worktree and branch (full isolation)
  - **Shared**: all astronauts work in the same worktree (lighter-weight, for non-conflicting tasks)
- **Coordination**: astronauts pick up individual flight plan objectives
- **Use case**: parallelize work within a mission (e.g., one astronaut on tests, another on implementation)

### 3.5 Git Integration

Per-mission git worktree management:

- **Worktree path**: `.apollo/worktrees/{missionId}/`
- **Branch naming**: `apollo/{missionId}`
- **Operations**:
  - `readMissionGitStatus()`: branch, dirty state, ahead/behind counts, changed files
  - `commitMissionWorktree()`: stage all + commit with message
  - `pushMissionWorktree()`: push to upstream remote
  - `syncMissionWorktree()`: pull from base branch (default: `main`)
  - `createMissionPullRequest()`: create PR with title, body, base branch
  - `mergeMissionPullRequest()`: squash merge
- **Validation**: clean state required before sync, duplicate PR prevention

### 3.6 Flight Logs

Conversation transcript system:

- **Format**: JSONL files, one per session, at `~/.apollo/projects/{projectId}/flight-logs/{sessionId}.jsonl`
- **Event types**:
  - `session_start`: astronaut launched with metadata
  - `input_submit`: user/system sent input to terminal
  - `output_chunk`: terminal produced output
  - `state_change`: astronaut state transition (EVA → Standby, etc.)
  - `session_end`: astronaut docked
- **Each event**: `{ eventId, timestamp, type, ...payload }`
- **Search**: full-text search across all sessions via `GET /api/flight-logs/search?q=...`
- **Export**: JSON or Markdown format via `GET /api/flight-logs/:id/export?format=json|md`

---

## 4. Dashboard Views

### 4.1 Missions View (Default)

Grid of mission cards, each showing:
- Mission name, ID (e.g., `MSN-001`), and status badge
- Astronaut helmet icons with visor glow indicating state
- Flight plan progress bar (e.g., `8/12 objectives`)
- Quick actions: launch astronaut, view briefing, open terminal

### 4.2 Terminal View

Live terminal sessions via xterm.js:
- Tab-based navigation between astronaut terminals (keyboard shortcuts 1-N)
- Full xterm.js rendering with WebSocket streaming
- WebSocket message types: `state`, `output`, `history`, `rename`, `activity`, `input`
- Scrollback buffer replay on reconnect
- Astronaut state badge in tab header

### 4.3 Orbital Map

d3-force graph visualization:
- Missions rendered as large orbital nodes (planets/stations)
- Astronauts rendered as smaller nodes orbiting their mission
- Node color reflects state (green=EVA, gray=Standby, amber=Awaiting CMD)
- Comms messages shown as animated lines between nodes
- Click a node to navigate to its terminal or mission detail
- Force simulation keeps layout readable as missions/astronauts are added/removed

### 4.4 Flight Logs View

Searchable transcript browser:
- Session list with mission name, astronaut ID, duration, event count
- Full-text search with highlighted snippets
- Session detail view with turn-by-turn conversation
- Export button (JSON / Markdown)

### 4.5 Settings View

Workspace configuration:
- Default workspace mode (worktree vs shared)
- Auto-close idle timeout
- Sound notifications toggle
- UI preferences (sidebar width, panel layout)

### Navigation

Tab-based primary nav with keyboard shortcuts:
- `1` — Missions
- `2` — Terminal
- `3` — Orbital Map
- `4` — Flight Logs
- `5` — Settings

---

## 5. API Surface

### Mission Endpoints

| Method   | Path                                | Description                    |
|----------|-------------------------------------|--------------------------------|
| `GET`    | `/api/missions`                     | List all missions              |
| `POST`   | `/api/missions`                     | Create a new mission           |
| `GET`    | `/api/missions/:id`                | Get mission details            |
| `PATCH`  | `/api/missions/:id`                | Update mission (name, status)  |
| `DELETE` | `/api/missions/:id`                | Delete mission + cleanup       |
| `POST`   | `/api/missions/:id/launch`         | Launch astronaut on mission    |
| `POST`   | `/api/missions/:id/crew-deploy`    | Deploy multiple astronauts     |
| `GET`    | `/api/missions/:id/briefing`       | Read mission briefing files    |
| `GET`    | `/api/missions/:id/briefing/:file` | Read specific briefing file    |
| `POST`   | `/api/missions/:id/flight-plan`    | Add objective                  |
| `PATCH`  | `/api/missions/:id/flight-plan`    | Toggle/edit/delete objective   |

### Astronaut Endpoints

| Method   | Path                           | Description                     |
|----------|--------------------------------|---------------------------------|
| `GET`    | `/api/astronauts`              | List astronaut snapshots        |
| `PATCH`  | `/api/astronauts/:id`          | Rename astronaut                |
| `DELETE` | `/api/astronauts/:id`          | Abort (terminate) astronaut     |
| `WS`     | `/api/astronauts/:id/ws`       | Terminal WebSocket stream       |

### Comms Endpoints

| Method   | Path                           | Description                     |
|----------|--------------------------------|---------------------------------|
| `POST`   | `/api/comms/send`              | Send radio message              |
| `GET`    | `/api/comms/:astronautId`      | Read message queue              |

### Git Endpoints

| Method   | Path                              | Description                  |
|----------|-----------------------------------|------------------------------|
| `GET`    | `/api/git/:missionId/status`      | Git status for mission       |
| `POST`   | `/api/git/:missionId/commit`      | Commit worktree changes      |
| `POST`   | `/api/git/:missionId/push`        | Push to remote               |
| `POST`   | `/api/git/:missionId/sync`        | Sync with base branch        |
| `GET`    | `/api/git/:missionId/pr`          | Get PR status                |
| `POST`   | `/api/git/:missionId/pr`          | Create pull request          |
| `POST`   | `/api/git/:missionId/pr/merge`    | Squash merge PR              |

### Flight Log Endpoints

| Method   | Path                                   | Description              |
|----------|----------------------------------------|--------------------------|
| `GET`    | `/api/flight-logs`                     | List all sessions        |
| `GET`    | `/api/flight-logs/search?q=...`        | Search transcripts       |
| `GET`    | `/api/flight-logs/:sessionId`          | Get session detail       |
| `DELETE` | `/api/flight-logs/:sessionId`          | Delete session           |
| `GET`    | `/api/flight-logs/:sessionId/export`   | Export (format=json\|md) |

### WebSocket Protocol

Connection: `ws://localhost:{port}/api/astronauts/{astronautId}/ws`

**Server → Client messages**:
- `{ type: "state", state: "eva" | "standby" | "awaiting_cmd" | "docked" }`
- `{ type: "output", data: string }` — terminal output chunk
- `{ type: "history", data: string }` — scrollback buffer on reconnect
- `{ type: "rename", name: string }` — astronaut renamed
- `{ type: "activity", activity: object }` — usage/activity metrics

**Client → Server messages**:
- `{ type: "input", data: string }` — terminal input from user

---

## 6. State & Persistence

### Local State (`.apollo/`)

Per-project directory, created by `apollo init`:

```
.apollo/
├── project.json                    # { projectId, displayName, createdAt }
├── state/
│   ├── missions.json               # Mission registry (versioned)
│   └── ui-state.json               # UI preferences
├── missions/
│   └── {missionId}/
│       ├── CONTEXT.md              # Mission briefing
│       ├── todo.md                 # Flight plan (human-readable)
│       └── notes/                  # Additional vault files
└── worktrees/
    └── {missionId}/                # Git worktree directory
```

### Global State (`~/.apollo/`)

Cross-project registry and transcripts:

```
~/.apollo/
├── projects.json                   # All projects: { id, path, createdAt, lastOpenedAt }
└── projects/
    └── {projectId}/
        ├── missions.json           # Persisted mission data
        ├── flight-logs/
        │   └── {sessionId}.jsonl   # Transcript event streams
        └── ui-state.json           # Global UI state
```

### Mission Registry

- **File**: `.apollo/state/missions.json`
- **Versioned**: schema version field for forward migration
- **Contents**: mission metadata, astronaut references, UI layout state
- **Persistence**: synchronous write with 100ms debounce for batching

### Stale Data Cleanup

- Astronaut references pruned if PTY process is gone
- Sessions older than 2 days flagged as stale
- Worktrees cleaned up on mission deletion

---

## 7. CLI

Entry point: `bin/apollo` (symlinked via `package.json` `bin` field)

### Commands

```
apollo start                        # Launch Mission Control (default)
apollo init [project-name]          # Pre-flight: initialize .apollo/ in CWD
apollo projects                     # List all known projects

apollo mission create <name>        # Create mission with optional --description
apollo mission list                 # List all missions with status
apollo mission launch <id>          # Launch astronaut on mission
                                    #   --prompt "initial instructions"
                                    #   --mode worktree|shared

apollo comms send <id> <message>    # Send radio message to astronaut
apollo comms list <id>              # Show queued messages for astronaut
```

### Behavior

- `apollo start` finds a free port, starts the API server, serves the web dashboard, and opens the browser
- Respects `NO_BROWSER` env var to skip auto-open
- Validates prerequisites on startup: git, claude CLI, curl
- Port configurable via `APOLLO_API_PORT` env var (default: 8787)
- Remote access via `APOLLO_ALLOW_REMOTE_ACCESS` env var

---

## 8. Security

- **Host/origin validation**: API server validates Host and Origin headers, rejecting requests from unknown origins
- **Localhost-only by default**: binds to `127.0.0.1` unless `APOLLO_ALLOW_REMOTE_ACCESS` is set
- **WebSocket upgrade security**: validates origin before accepting WebSocket connections
- **No authentication**: local-only tool, no user accounts or tokens
- **CORS**: configured to allow only the dashboard origin

---

## 9. Dependencies

### Required

- **Node.js 22+**: runtime
- **Claude Code CLI**: the `claude` binary must be on PATH
- **Git**: for worktree operations
- **pnpm**: package manager

### Optional

- **GitHub CLI (`gh`)**: for PR creation/merge features
- **cURL**: for webhook callbacks (future)

---

## 10. Environment Variables

| Variable                       | Default       | Description                         |
|--------------------------------|---------------|-------------------------------------|
| `APOLLO_API_PORT` / `PORT`     | `8787`        | API server port                     |
| `HOST`                         | `127.0.0.1`   | Bind address                        |
| `APOLLO_ALLOW_REMOTE_ACCESS`   | unset         | Allow non-localhost connections      |
| `APOLLO_WORKSPACE_CWD`         | CWD           | Override workspace directory         |
| `APOLLO_PROJECT_STATE_DIR`     | auto          | Override project state directory     |
| `APOLLO_WEB_DIST_DIR`          | auto          | Override web build output directory  |
| `NO_BROWSER`                   | unset         | Skip auto-opening browser on start  |
