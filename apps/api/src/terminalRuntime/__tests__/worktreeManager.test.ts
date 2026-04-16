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
