import { createApiServer } from "./createApiServer/requestHandler.js";

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.APOLLO_API_PORT ?? process.env.PORT ?? 8787);
const allowRemoteAccess = !!process.env.APOLLO_ALLOW_REMOTE_ACCESS;
const workspaceCwd = process.env.APOLLO_WORKSPACE_CWD ?? process.cwd();

const api = createApiServer({ host, port, allowRemoteAccess, workspaceCwd });

await api.start();
console.log(`🚀 Apollo Mission Control API listening on http://${host}:${port}`);
