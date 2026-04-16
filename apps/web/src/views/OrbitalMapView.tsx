import { useState, useEffect } from "react";
import type { Mission, AstronautSnapshot } from "@apollo/core";
import { endpoints } from "../runtime/runtimeEndpoints";
import { OrbitalMap } from "../components/OrbitalMap";

export function OrbitalMapView() {
	const [missions, setMissions] = useState<Mission[]>([]);
	const [astronauts, setAstronauts] = useState<AstronautSnapshot[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let alive = true;

		async function fetchAll() {
			try {
				const [mRes, aRes] = await Promise.all([
					fetch(endpoints.missions()),
					fetch(endpoints.astronauts()),
				]);
				if (!alive) return;
				if (mRes.ok) setMissions(await mRes.json());
				if (aRes.ok) setAstronauts(await aRes.json());
			} catch {
				// ignore
			} finally {
				if (alive) setLoading(false);
			}
		}

		fetchAll();
		const id = setInterval(fetchAll, 3000);
		return () => {
			alive = false;
			clearInterval(id);
		};
	}, []);

	if (loading) {
		return (
			<div className="flex items-center justify-center h-full">
				<span className="text-amber/40 text-xs tracking-[4px] animate-pulse">
					INITIALIZING ORBITAL SCAN...
				</span>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full overflow-hidden">
			{/* Header */}
			<div className="flex items-center justify-between px-4 py-2 border-b border-amber/10 shrink-0">
				<div className="text-[10px] text-amber/40 tracking-[3px]">ORBITAL MAP</div>
				<div className="flex items-center gap-4 text-[10px] font-mono">
					<span className="text-amber/60">{missions.length} MISSIONS</span>
					<span className="text-gray/50">{astronauts.length} CREW</span>
				</div>
			</div>

			{/* Legend */}
			<div className="flex items-center gap-4 px-4 py-1.5 border-b border-amber/10 bg-bg-surface shrink-0">
				{[
					{ color: "#22c55e", label: "EVA" },
					{ color: "#6b7280", label: "STANDBY" },
					{ color: "#f59e0b", label: "AWAITING CMD" },
					{ color: "#3b82f6", label: "DOCKED" },
					{ color: "#f59e0b", label: "MISSION", large: true },
				].map(({ color, label, large }) => (
					<span key={label} className="flex items-center gap-1.5">
						<span
							className={`rounded-full inline-block border`}
							style={{
								width: large ? 12 : 8,
								height: large ? 12 : 8,
								borderColor: color,
								background: large ? `${color}20` : color,
							}}
						/>
						<span className="text-[9px] tracking-[1px] text-gray/60">{label}</span>
					</span>
				))}
			</div>

			{/* Canvas */}
			<div className="flex-1 overflow-hidden" style={{ minHeight: 0 }}>
				{missions.length === 0 && astronauts.length === 0 ? (
					<div className="flex flex-col items-center justify-center h-full gap-3">
						<div className="text-amber/20 text-4xl">⊙</div>
						<div className="text-amber/40 text-xs tracking-[4px]">NO OBJECTS IN ORBIT</div>
					</div>
				) : (
					<OrbitalMap missions={missions} astronauts={astronauts} />
				)}
			</div>
		</div>
	);
}
