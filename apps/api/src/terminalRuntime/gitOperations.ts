import { execSync } from "node:child_process";
import type { MissionGitStatus, MissionPullRequest } from "@apollo/core";

function git(cwd: string, args: string): string {
	return execSync(`git ${args}`, { cwd, encoding: "utf-8", stdio: "pipe" }).trim();
}

function gh(cwd: string, args: string): string {
	return execSync(`gh ${args}`, { cwd, encoding: "utf-8", stdio: "pipe" }).trim();
}

export function readMissionGitStatus(cwd: string): MissionGitStatus {
	const branch = git(cwd, "branch --show-current");
	const statusOutput = git(cwd, "status --porcelain");
	const changedFiles = statusOutput ? statusOutput.split("\n").map((l) => l.slice(3)) : [];
	let ahead = 0, behind = 0;
	try {
		const counts = git(cwd, "rev-list --left-right --count HEAD...@{upstream}");
		const [a, b] = counts.split("\t").map(Number);
		ahead = a; behind = b;
	} catch {}
	return { branch, isDirty: changedFiles.length > 0, ahead, behind, changedFiles };
}

export function commitMissionWorktree(cwd: string, message: string): string {
	git(cwd, "add -A");
	return git(cwd, `commit -m "${message.replace(/"/g, '\\"')}"`);
}

export function pushMissionWorktree(cwd: string): string {
	const branch = git(cwd, "branch --show-current");
	try { return git(cwd, `push -u origin "${branch}"`); }
	catch { return git(cwd, `push origin "${branch}"`); }
}

export function syncMissionWorktree(cwd: string, baseBranch = "main"): string {
	git(cwd, `fetch origin "${baseBranch}"`);
	return git(cwd, `merge "origin/${baseBranch}"`);
}

export function createMissionPullRequest(cwd: string, title: string, body: string, baseBranch = "main"): string {
	return gh(cwd, `pr create --title "${title}" --body "${body}" --base "${baseBranch}"`);
}

export function mergeMissionPullRequest(cwd: string): string {
	return gh(cwd, "pr merge --squash");
}

export function readMissionPullRequest(cwd: string): MissionPullRequest | null {
	try {
		const output = gh(cwd, "pr view --json number,title,url,state");
		const pr = JSON.parse(output);
		return { number: pr.number, title: pr.title, url: pr.url, state: pr.state.toLowerCase() };
	} catch { return null; }
}
