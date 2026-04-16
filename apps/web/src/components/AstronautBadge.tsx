import type { AstronautState } from "@apollo/core";

interface AstronautBadgeProps {
	state: AstronautState;
	displayName?: string;
	size?: "sm" | "md";
}

const STATE_CONFIG: Record<AstronautState, { color: string; label: string; glow?: string }> = {
	eva: {
		color: "#22c55e",
		label: "EVA",
		glow: "0 0 8px #22c55e",
	},
	standby: {
		color: "#6b7280",
		label: "Standby",
	},
	awaiting_cmd: {
		color: "#f59e0b",
		label: "Awaiting CMD",
		glow: "0 0 8px #f59e0b",
	},
	docked: {
		color: "#3b82f6",
		label: "Docked",
	},
};

export function AstronautBadge({ state, displayName, size = "sm" }: AstronautBadgeProps) {
	const config = STATE_CONFIG[state];
	const dim = size === "sm" ? 20 : 28;
	const visorR = size === "sm" ? 5 : 7;

	const title = displayName ? `${displayName} — ${config.label}` : config.label;

	return (
		<span title={title} style={{ display: "inline-block" }}>
			<svg
				width={dim}
				height={dim}
				viewBox="0 0 28 28"
				fill="none"
				xmlns="http://www.w3.org/2000/svg"
				style={config.glow ? { filter: `drop-shadow(${config.glow})` } : undefined}
			>
				{/* Helmet shell */}
				<circle cx="14" cy="14" r="12" fill="#1e293b" stroke={config.color} strokeWidth="1.5" />
				{/* Visor */}
				<ellipse cx="14" cy="13" rx={visorR} ry={visorR - 1} fill={config.color} opacity="0.75" />
				<ellipse cx="14" cy="13" rx={visorR - 2} ry={visorR - 2.5} fill={config.color} opacity="0.35" />
			</svg>
		</span>
	);
}
