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
