import { useEffect, useRef } from "react";
import { Terminal as XTerm } from "xterm";
import { FitAddon } from "@xterm/addon-fit";
import "xterm/css/xterm.css";
import { endpoints } from "../runtime/runtimeEndpoints";

interface TerminalProps {
	astronautId: string;
}

type WsMessage =
	| { type: "output"; data: string }
	| { type: "history"; data: string }
	| { type: "input"; data: string };

export function Terminal({ astronautId }: TerminalProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const termRef = useRef<XTerm | null>(null);
	const fitRef = useRef<FitAddon | null>(null);
	const wsRef = useRef<WebSocket | null>(null);

	useEffect(() => {
		if (!containerRef.current) return;

		// Create terminal instance
		const term = new XTerm({
			theme: {
				background: "#0a0e17",
				foreground: "#e2e8f0",
				cursor: "#f59e0b",
				cursorAccent: "#0a0e17",
				black: "#0a0e17",
				brightBlack: "#374151",
				red: "#ef4444",
				brightRed: "#f87171",
				green: "#22c55e",
				brightGreen: "#4ade80",
				yellow: "#f59e0b",
				brightYellow: "#fbbf24",
				blue: "#3b82f6",
				brightBlue: "#60a5fa",
				magenta: "#a855f7",
				brightMagenta: "#c084fc",
				cyan: "#06b6d4",
				brightCyan: "#22d3ee",
				white: "#e2e8f0",
				brightWhite: "#f8fafc",
			},
			fontFamily: '"JetBrains Mono", "Courier New", monospace',
			fontSize: 13,
			lineHeight: 1.4,
			cursorBlink: true,
			convertEol: true,
		});

		const fitAddon = new FitAddon();
		term.loadAddon(fitAddon);
		term.open(containerRef.current);

		// Small delay to allow layout before fitting
		requestAnimationFrame(() => {
			fitAddon.fit();
		});

		termRef.current = term;
		fitRef.current = fitAddon;

		// Connect WebSocket
		const wsUrl = endpoints.astronautWs(astronautId);
		const ws = new WebSocket(wsUrl);
		wsRef.current = ws;

		ws.onopen = () => {
			term.writeln("\x1b[33mCONNECTING TO ASTRONAUT " + astronautId.toUpperCase() + "...\x1b[0m");
		};

		ws.onmessage = (event: MessageEvent<string>) => {
			try {
				const msg = JSON.parse(event.data) as WsMessage;
				if (msg.type === "output" || msg.type === "history") {
					term.write(msg.data);
				}
			} catch {
				// raw text fallback
				term.write(event.data);
			}
		};

		ws.onclose = () => {
			term.writeln("\r\n\x1b[33m--- CONNECTION CLOSED ---\x1b[0m");
		};

		ws.onerror = () => {
			term.writeln("\r\n\x1b[31mCONNECTION ERROR\x1b[0m");
		};

		// Send input to server
		term.onData((data: string) => {
			if (ws.readyState === WebSocket.OPEN) {
				const msg: WsMessage = { type: "input", data };
				ws.send(JSON.stringify(msg));
			}
		});

		// ResizeObserver for dynamic sizing
		const observer = new ResizeObserver(() => {
			fitAddon.fit();
		});
		observer.observe(containerRef.current);

		return () => {
			observer.disconnect();
			ws.close();
			term.dispose();
			termRef.current = null;
			fitRef.current = null;
			wsRef.current = null;
		};
	}, [astronautId]);

	return (
		<div
			ref={containerRef}
			className="w-full h-full"
			style={{ minHeight: 0 }}
		/>
	);
}
