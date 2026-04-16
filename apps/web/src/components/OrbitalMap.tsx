import { useEffect, useRef } from "react";
import {
	forceSimulation,
	forceLink,
	forceManyBody,
	forceCenter,
	forceCollide,
	type SimulationNodeDatum,
	type SimulationLinkDatum,
} from "d3-force";
import type { Mission, AstronautSnapshot, AstronautState } from "@apollo/core";

interface OrbitalMapProps {
	missions: Mission[];
	astronauts: AstronautSnapshot[];
}

const STATE_COLORS: Record<AstronautState, string> = {
	eva: "#22c55e",
	standby: "#6b7280",
	awaiting_cmd: "#f59e0b",
	docked: "#3b82f6",
};

const MISSION_COLOR = "#f59e0b";
const MISSION_R = 18;
const ASTRONAUT_R = 10;

interface GraphNode extends SimulationNodeDatum {
	id: string;
	label: string;
	type: "mission" | "astronaut";
	color: string;
	r: number;
}

interface GraphLink extends SimulationLinkDatum<GraphNode> {
	source: string | GraphNode;
	target: string | GraphNode;
}

export function OrbitalMap({ missions, astronauts }: OrbitalMapProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const simRef = useRef<any>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const W = canvas.width;
		const H = canvas.height;

		// Build nodes
		const nodes: GraphNode[] = [
			...missions.map((m) => ({
				id: m.missionId,
				label: m.displayName,
				type: "mission" as const,
				color: MISSION_COLOR,
				r: MISSION_R,
			})),
			...astronauts.map((a) => ({
				id: a.astronautId,
				label: a.displayName,
				type: "astronaut" as const,
				color: STATE_COLORS[a.state],
				r: ASTRONAUT_R,
			})),
		];

		// Build links: astronaut -> their mission
		const links: GraphLink[] = astronauts
			.filter((a) => missions.some((m) => m.missionId === a.missionId))
			.map((a) => ({
				source: a.astronautId,
				target: a.missionId,
			}));

		const sim = forceSimulation<GraphNode>(nodes)
			.force(
				"link",
				forceLink<GraphNode, GraphLink>(links)
					.id((d) => d.id)
					.distance(70)
					.strength(0.5)
			)
			.force("charge", forceManyBody<GraphNode>().strength(-200))
			.force("center", forceCenter(W / 2, H / 2))
			.force(
				"collide",
				forceCollide<GraphNode>().radius((d) => d.r + 12)
			)
			.alphaDecay(0.02);

		simRef.current = sim;

		function draw() {
			if (!ctx) return;
			ctx.clearRect(0, 0, W, H);

			// Background grid dots (subtle)
			ctx.fillStyle = "rgba(245,158,11,0.04)";
			for (let x = 0; x < W; x += 30) {
				for (let y = 0; y < H; y += 30) {
					ctx.beginPath();
					ctx.arc(x, y, 1, 0, Math.PI * 2);
					ctx.fill();
				}
			}

			const resolvedLinks = links.map((l) => ({
				source: typeof l.source === "string" ? nodes.find((n) => n.id === l.source) : l.source,
				target: typeof l.target === "string" ? nodes.find((n) => n.id === l.target) : l.target,
			}));

			// Draw links
			for (const link of resolvedLinks) {
				if (!link.source || !link.target) continue;
				const s = link.source as GraphNode;
				const t = link.target as GraphNode;
				if (s.x == null || s.y == null || t.x == null || t.y == null) continue;
				ctx.beginPath();
				ctx.moveTo(s.x, s.y);
				ctx.lineTo(t.x, t.y);
				ctx.strokeStyle = "rgba(245,158,11,0.2)";
				ctx.lineWidth = 1;
				ctx.setLineDash([4, 4]);
				ctx.stroke();
				ctx.setLineDash([]);
			}

			// Draw nodes
			for (const node of nodes) {
				if (node.x == null || node.y == null) continue;

				// Glow for missions and active astronauts
				if (node.type === "mission" || node.color !== "#6b7280") {
					ctx.shadowBlur = node.type === "mission" ? 16 : 10;
					ctx.shadowColor = node.color;
				} else {
					ctx.shadowBlur = 0;
				}

				// Node circle
				ctx.beginPath();
				ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
				ctx.fillStyle = node.type === "mission" ? "rgba(245,158,11,0.15)" : "rgba(10,14,23,0.9)";
				ctx.fill();
				ctx.strokeStyle = node.color;
				ctx.lineWidth = node.type === "mission" ? 2 : 1.5;
				ctx.stroke();
				ctx.shadowBlur = 0;

				// Inner dot for astronauts
				if (node.type === "astronaut") {
					ctx.beginPath();
					ctx.arc(node.x, node.y, 4, 0, Math.PI * 2);
					ctx.fillStyle = node.color;
					ctx.fill();
				}

				// Label
				ctx.fillStyle = node.type === "mission" ? "#f59e0b" : "rgba(226,232,240,0.7)";
				ctx.font = `${node.type === "mission" ? "bold " : ""}10px "JetBrains Mono", monospace`;
				ctx.textAlign = "center";
				ctx.fillText(
					node.label.length > 14 ? node.label.slice(0, 13) + "…" : node.label,
					node.x,
					node.y + node.r + 13
				);
			}
		}

		sim.on("tick", draw);
		draw();

		return () => {
			sim.stop();
			simRef.current = null;
		};
	}, [missions, astronauts]);

	// Handle canvas resize
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const observer = new ResizeObserver(() => {
			const parent = canvas.parentElement;
			if (!parent) return;
			canvas.width = parent.clientWidth;
			canvas.height = parent.clientHeight;
		});
		const parent = canvas.parentElement;
		if (parent) {
			canvas.width = parent.clientWidth;
			canvas.height = parent.clientHeight;
			observer.observe(parent);
		}
		return () => observer.disconnect();
	}, []);

	return (
		<canvas
			ref={canvasRef}
			className="w-full h-full"
			style={{ display: "block" }}
		/>
	);
}
