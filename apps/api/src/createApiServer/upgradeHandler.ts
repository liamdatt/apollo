import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer } from "ws";
import { isOriginAllowed } from "./security.js";
import { getAstronautId } from "../terminalRuntime/protocol.js";
import { attachWebSocket } from "../terminalRuntime/sessionRuntime.js";
import type { ServerOptions } from "./types.js";

export function createUpgradeHandler(options: ServerOptions) {
	const wss = new WebSocketServer({ noServer: true });

	return function handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
		const origin = req.headers.origin ?? "";
		if (origin && !isOriginAllowed(origin, options.port, options.allowRemoteAccess)) {
			socket.destroy();
			return;
		}
		const url = req.url ?? "";
		const astronautId = getAstronautId(url);
		if (!astronautId) {
			socket.destroy();
			return;
		}
		wss.handleUpgrade(req, socket, head, (ws) => {
			attachWebSocket(astronautId, ws);
		});
	};
}
