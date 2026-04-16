import { describe, expect, it, afterEach } from "vitest";
import { createApiServer } from "../requestHandler.js";

describe("requestHandler", () => {
	let stop: () => Promise<void>;

	afterEach(async () => {
		if (stop) await stop();
	});

	it("should respond to health check", async () => {
		const api = createApiServer({
			host: "127.0.0.1",
			port: 0,
			allowRemoteAccess: false,
			workspaceCwd: process.cwd(),
		});
		await api.start();
		const addr = api.server.address();
		const port = typeof addr === "object" && addr ? addr.port : 0;
		stop = api.stop;

		const res = await fetch(`http://127.0.0.1:${port}/api/health`);
		const body = await res.json();
		expect(res.status).toBe(200);
		expect(body.status).toBe("nominal");
	});

	it("should return 404 for unknown routes", async () => {
		const api = createApiServer({
			host: "127.0.0.1",
			port: 0,
			allowRemoteAccess: false,
			workspaceCwd: process.cwd(),
		});
		await api.start();
		const addr = api.server.address();
		const port = typeof addr === "object" && addr ? addr.port : 0;
		stop = api.stop;

		const res = await fetch(`http://127.0.0.1:${port}/api/nonexistent`);
		expect(res.status).toBe(404);
	});
});
