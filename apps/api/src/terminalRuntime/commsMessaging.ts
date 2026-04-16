import { randomBytes } from "node:crypto";
import type { RadioMessage } from "@apollo/core";

export interface CommsManager {
	send(fromId: string, toId: string, content: string): RadioMessage;
	getQueue(astronautId: string): RadioMessage[];
	markDelivered(messageId: string): void;
	formatForInjection(message: RadioMessage): string;
	drainReady(astronautId: string): RadioMessage[];
}

export function createCommsManager(): CommsManager {
	const queues = new Map<string, RadioMessage[]>();

	function ensureQueue(astronautId: string): RadioMessage[] {
		if (!queues.has(astronautId)) queues.set(astronautId, []);
		return queues.get(astronautId)!;
	}

	return {
		send(fromId, toId, content) {
			const message: RadioMessage = {
				messageId: randomBytes(8).toString("hex"),
				fromAstronautId: fromId,
				toAstronautId: toId,
				content,
				timestamp: new Date().toISOString(),
				delivered: false,
			};
			ensureQueue(toId).push(message);
			return message;
		},
		getQueue(astronautId) { return queues.get(astronautId) ?? []; },
		markDelivered(messageId) {
			for (const queue of queues.values()) {
				const msg = queue.find((m) => m.messageId === messageId);
				if (msg) { msg.delivered = true; return; }
			}
		},
		formatForInjection(message) {
			return `[Radio from ${message.fromAstronautId}]: ${message.content}`;
		},
		drainReady(astronautId) {
			const queue = queues.get(astronautId);
			if (!queue) return [];
			const undelivered = queue.filter((m) => !m.delivered);
			for (const m of undelivered) m.delivered = true;
			return undelivered;
		},
	};
}
