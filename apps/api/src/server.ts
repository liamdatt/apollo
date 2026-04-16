import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createApiServer } from "./createApiServer/requestHandler.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.APOLLO_API_PORT ?? process.env.PORT ?? 8787);
const allowRemoteAccess = !!process.env.APOLLO_ALLOW_REMOTE_ACCESS;
const workspaceCwd = process.env.APOLLO_WORKSPACE_CWD ?? process.cwd();
const webDistDir = process.env.APOLLO_WEB_DIST_DIR ?? join(__dirname, "../../web/dist");

const api = createApiServer({ host, port, allowRemoteAccess, workspaceCwd, webDistDir });

await api.start();
console.log(`🚀 Apollo Mission Control API listening on http://${host}:${port}`);
