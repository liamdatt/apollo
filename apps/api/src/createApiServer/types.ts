import type { IncomingMessage, ServerResponse } from "node:http";

export interface RouteContext {
	req: IncomingMessage;
	res: ServerResponse;
	pathname: string;
	params: Record<string, string>;
	query: URLSearchParams;
	body: () => Promise<unknown>;
}

export type RouteHandler = (ctx: RouteContext) => Promise<void>;

export interface ServerOptions {
	host: string;
	port: number;
	allowRemoteAccess: boolean;
	workspaceCwd: string;
	projectStateDir?: string;
	webDistDir?: string;
}
