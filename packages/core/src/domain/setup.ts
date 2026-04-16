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
