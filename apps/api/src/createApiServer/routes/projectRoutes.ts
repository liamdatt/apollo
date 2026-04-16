import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { RouteContext } from "../types.js";
import { sendJson, sendError } from "../routeHelpers.js";
import {
  loadGlobalProjects,
  registerProject,
  getActiveProject,
  switchProject,
  removeProject,
} from "../../terminalRuntime/projectManager.js";
import { loadMissionRegistry } from "../../terminalRuntime/registry.js";
import { getAllSessions } from "../../terminalRuntime/sessionRuntime.js";
import type { AstronautState } from "@apollo/core";

function buildAstronautStats(astronautIds: string[]): {
  astronautCount: number;
  astronautStates: Record<AstronautState, number>;
} {
  const sessions = getAllSessions();
  const states: Record<AstronautState, number> = { eva: 0, standby: 0, awaiting_cmd: 0, docked: 0 };

  for (const id of astronautIds) {
    const session = sessions.get(id);
    if (session) {
      const state: AstronautState = session.stateTracker.currentState as AstronautState;
      if (state in states) states[state]++;
    }
  }

  return {
    astronautCount: astronautIds.length,
    astronautStates: states,
  };
}

export function createProjectRoutes() {
  async function listProjects(ctx: RouteContext): Promise<void> {
    const projects = loadGlobalProjects();
    let activeId: string | null = null;
    try {
      activeId = getActiveProject().projectId;
    } catch {
      // no active project
    }

    const enriched = projects
      .slice()
      .sort((a, b) => new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime())
      .map((p) => {
        let astronautIds: string[] = [];
        try {
          const registry = loadMissionRegistry(p.path);
          for (const mission of Object.values(registry.missions)) {
            astronautIds = astronautIds.concat(mission.astronautIds);
          }
        } catch {
          // project path may not be accessible
        }

        const { astronautCount, astronautStates } = buildAstronautStats(astronautIds);
        return {
          ...p,
          isActive: p.projectId === activeId,
          astronautCount,
          astronautStates,
        };
      });

    sendJson(ctx.res, 200, enriched);
  }

  async function getActiveProjectRoute(ctx: RouteContext): Promise<void> {
    try {
      const entry = getActiveProject();
      sendJson(ctx.res, 200, entry);
    } catch (err) {
      const message = err instanceof Error ? err.message : "No active project";
      sendError(ctx.res, 404, message);
    }
  }

  async function registerProjectRoute(ctx: RouteContext): Promise<void> {
    const body = (await ctx.body()) as Record<string, unknown>;
    const path = body?.path;
    if (!path || typeof path !== "string") {
      sendError(ctx.res, 400, "path is required");
      return;
    }

    // Determine display name
    let displayName = path.split("/").pop() ?? "Apollo Project";
    const projectJsonPath = join(path, ".apollo", "project.json");

    if (existsSync(projectJsonPath)) {
      try {
        const raw = readFileSync(projectJsonPath, "utf-8");
        const data = JSON.parse(raw) as { displayName?: string };
        if (data.displayName) displayName = data.displayName;
      } catch {
        // use default name
      }
    } else {
      // Create .apollo/ structure
      try {
        mkdirSync(join(path, ".apollo", "state"), { recursive: true });
        mkdirSync(join(path, ".apollo", "missions"), { recursive: true });
        mkdirSync(join(path, ".apollo", "worktrees"), { recursive: true });

        const projectId = "proj-" + randomBytes(4).toString("hex");
        const project = {
          projectId,
          displayName,
          createdAt: new Date().toISOString(),
        };
        writeFileSync(projectJsonPath, JSON.stringify(project, null, 2), "utf-8");
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to initialize project";
        sendError(ctx.res, 500, message);
        return;
      }
    }

    const entry = registerProject(path, displayName);
    sendJson(ctx.res, 201, entry);
  }

  async function switchProjectRoute(ctx: RouteContext): Promise<void> {
    const body = (await ctx.body()) as Record<string, unknown>;
    const projectId = body?.projectId;
    if (!projectId || typeof projectId !== "string") {
      sendError(ctx.res, 400, "projectId is required");
      return;
    }

    try {
      const entry = switchProject(projectId);
      sendJson(ctx.res, 200, entry);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to switch project";
      sendError(ctx.res, 404, message);
    }
  }

  async function removeProjectRoute(ctx: RouteContext): Promise<void> {
    const { id } = ctx.params;
    try {
      removeProject(id);
      sendJson(ctx.res, 200, { removed: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to remove project";
      sendError(ctx.res, 500, message);
    }
  }

  return {
    listProjects,
    getActiveProject: getActiveProjectRoute,
    registerProject: registerProjectRoute,
    switchProject: switchProjectRoute,
    removeProject: removeProjectRoute,
  };
}
