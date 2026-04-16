import { describe, expect, it, beforeEach } from "vitest";
import { createCommsManager, type CommsManager } from "../commsMessaging.js";

describe("commsMessaging", () => {
	let comms: CommsManager;
	beforeEach(() => { comms = createCommsManager(); });

	it("should queue a message", () => {
		comms.send("ast-001", "ast-002", "Hello from mission 1");
		const queue = comms.getQueue("ast-002");
		expect(queue).toHaveLength(1);
		expect(queue[0].content).toBe("Hello from mission 1");
		expect(queue[0].delivered).toBe(false);
	});

	it("should format message for injection", () => {
		comms.send("ast-001", "ast-002", "sync complete");
		const queue = comms.getQueue("ast-002");
		const formatted = comms.formatForInjection(queue[0]);
		expect(formatted).toBe("[Radio from ast-001]: sync complete");
	});

	it("should mark messages as delivered", () => {
		comms.send("ast-001", "ast-002", "test");
		const queue = comms.getQueue("ast-002");
		comms.markDelivered(queue[0].messageId);
		expect(queue[0].delivered).toBe(true);
	});

	it("should return empty array for unknown astronaut", () => {
		expect(comms.getQueue("ast-999")).toEqual([]);
	});
});
