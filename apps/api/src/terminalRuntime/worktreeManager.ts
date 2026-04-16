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
	execSync(`git worktree add -b "${branch}" "${worktreePath}"`, { cwd: workspaceCwd, stdio: "pipe" });
	return worktreePath;
}

export function removeMissionWorktree(workspaceCwd: string, missionId: string): void {
	const worktreePath = getMissionWorktreePath(workspaceCwd, missionId);
	const branch = getMissionBranchName(missionId);
	try { execSync(`git worktree remove "${worktreePath}" --force`, { cwd: workspaceCwd, stdio: "pipe" }); }
	catch { if (existsSync(worktreePath)) rmSync(worktreePath, { recursive: true, force: true }); }
	try { execSync(`git branch -D "${branch}"`, { cwd: workspaceCwd, stdio: "pipe" }); } catch {}
}
