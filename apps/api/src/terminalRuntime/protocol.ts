import type { WebSocket } from "ws";
import type { AstronautSession, AstronautServerMessage } from "./types.js";

export function getAstronautId(url: string): string | null {
	const match = url.match(/\/api\/astronauts\/([^/]+)\/ws/);
	return match?.[1] ?? null;
}

export function sendMessage(ws: WebSocket, message: AstronautServerMessage): void {
	if (ws.readyState === ws.OPEN) {
		ws.send(JSON.stringify(message));
	}
}

export function broadcastMessage(
	session: AstronautSession,
	message: AstronautServerMessage,
): void {
	const data = JSON.stringify(message);
	for (const client of session.wsClients) {
		if (client.readyState === client.OPEN) {
			client.send(data);
		}
	}
}
