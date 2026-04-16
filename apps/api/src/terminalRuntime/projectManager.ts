import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";
import type { ProjectEntry } from "@apollo/core";

const GLOBAL_APOLLO_DIR = join(os.homedir(), ".apollo");
const GLOBAL_PROJECTS_FILE = join(GLOBAL_APOLLO_DIR, "projects.json");

interface ProjectsFile {
  projects: ProjectEntry[];
}

export function loadGlobalProjects(): ProjectEntry[] {
  if (!existsSync(GLOBAL_PROJECTS_FILE)) return [];
  try {
    const raw = readFileSync(GLOBAL_PROJECTS_FILE, "utf-8");
    const data = JSON.parse(raw) as ProjectsFile;
    return Array.isArray(data.projects) ? data.projects : [];
  } catch {
    return [];
  }
}

export function saveGlobalProjects(projects: ProjectEntry[]): void {
  if (!existsSync(GLOBAL_APOLLO_DIR)) {
    mkdirSync(GLOBAL_APOLLO_DIR, { recursive: true });
  }
  const data: ProjectsFile = { projects };
  writeFileSync(GLOBAL_PROJECTS_FILE, JSON.stringify(data, null, 2), "utf-8");
}

export function registerProject(path: string, displayName: string): ProjectEntry {
  const projects = loadGlobalProjects();
  const existing = projects.find((p) => p.path === path);
  if (existing) return existing;

  const entry: ProjectEntry = {
    projectId: "proj-" + randomBytes(4).toString("hex"),
    displayName,
    path,
    createdAt: new Date().toISOString(),
    lastOpenedAt: new Date().toISOString(),
  };
  projects.push(entry);
  saveGlobalProjects(projects);
  return entry;
}

export function removeProject(projectId: string): void {
  const projects = loadGlobalProjects().filter((p) => p.projectId !== projectId);
  saveGlobalProjects(projects);
  if (activeProjectId === projectId) {
    activeProjectId = projects.length > 0 ? projects[0].projectId : null;
  }
}

// ── Active project state ────────────────────────────────────────────────────

let activeProjectId: string | null = null;

export function getActiveProject(): ProjectEntry {
  const projects = loadGlobalProjects();
  if (activeProjectId) {
    const found = projects.find((p) => p.projectId === activeProjectId);
    if (found) return found;
  }
  if (projects.length === 0) {
    throw new Error("No projects registered");
  }
  return projects[0];
}

export function switchProject(projectId: string): ProjectEntry {
  const projects = loadGlobalProjects();
  const entry = projects.find((p) => p.projectId === projectId);
  if (!entry) throw new Error(`Project not found: ${projectId}`);

  entry.lastOpenedAt = new Date().toISOString();
  saveGlobalProjects(projects);
  activeProjectId = projectId;
  return entry;
}

export function initActiveProject(defaultCwd: string): void {
  const projects = loadGlobalProjects();

  // Check if defaultCwd is a registered project
  const fromCwd = projects.find((p) => p.path === defaultCwd);
  if (fromCwd) {
    activeProjectId = fromCwd.projectId;
    return;
  }

  // Check if defaultCwd has .apollo/project.json — register it if so
  const projectJsonPath = join(defaultCwd, ".apollo", "project.json");
  if (existsSync(projectJsonPath)) {
    try {
      const raw = readFileSync(projectJsonPath, "utf-8");
      const data = JSON.parse(raw) as { displayName?: string; projectId?: string };
      const displayName = data.displayName ?? defaultCwd.split("/").pop() ?? "Apollo Project";
      const entry = registerProject(defaultCwd, displayName);
      activeProjectId = entry.projectId;
      return;
    } catch {
      // fall through
    }
  }

  // Fall back to most recently opened project
  if (projects.length > 0) {
    const sorted = [...projects].sort(
      (a, b) => new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime(),
    );
    activeProjectId = sorted[0].projectId;
    return;
  }

  // No projects at all — leave activeProjectId null; callers handle this
  activeProjectId = null;
}

export function getActiveWorkspaceCwd(): string {
  const projects = loadGlobalProjects();
  if (activeProjectId) {
    const found = projects.find((p) => p.projectId === activeProjectId);
    if (found) return found.path;
  }
  if (projects.length > 0) {
    const sorted = [...projects].sort(
      (a, b) => new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime(),
    );
    return sorted[0].path;
  }
  // Final fallback: process cwd
  return process.cwd();
}
