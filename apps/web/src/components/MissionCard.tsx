import { useState } from "react";
import type { Mission, AstronautSnapshot, MissionStatus } from "@apollo/core";
import { AstronautBadge } from "./AstronautBadge";
import { FlightPlan } from "./FlightPlan";
import { endpoints } from "../runtime/runtimeEndpoints";

interface MissionCardProps {
	mission: Mission;
	astronauts: AstronautSnapshot[];
	onLaunch?: (missionId: string) => void;
}

const STATUS_CONFIG: Record<MissionStatus, { label: string; color: string }> = {
	idle: { label: "IDLE", color: "text-gray" },
	active: { label: "ACTIVE", color: "text-green" },
	blocked: { label: "BLOCKED", color: "text-red" },
	"needs-review": { label: "NEEDS REVIEW", color: "text-amber" },
};

function ProgressBar({ total, done }: { total: number; done: number }) {
	if (total === 0) return null;
	const pct = Math.round((done / total) * 100);
	const segments = total;

	return (
		<div className="space-y-1">
			<div className="flex gap-0.5">
				{Array.from({ length: segments }).map((_, i) => (
					<div
						key={i}
						className={`h-1.5 flex-1 rounded-sm ${i < done ? "bg-amber" : "bg-amber/15"}`}
					/>
				))}
			</div>
			<div className="text-[10px] text-amber/50 tracking-[1px]">
				{done}/{total} OBJECTIVES — {pct}%
			</div>
		</div>
	);
}

export function MissionCard({ mission, astronauts, onLaunch }: MissionCardProps) {
	const statusCfg = STATUS_CONFIG[mission.status];
	const missionAstronauts = astronauts.filter((a) =>
		mission.astronautIds.includes(a.astronautId)
	);
	const donePlan = mission.flightPlan.filter((f) => f.done).length;

	const [launching, setLaunching] = useState(false);

	const handleLaunch = async () => {
		if (onLaunch) {
			onLaunch(mission.missionId);
			return;
		}
		setLaunching(true);
		try {
			const res = await fetch(endpoints.missionLaunch(mission.missionId), {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({}),
			});
			if (!res.ok) {
				const err = await res.json().catch(() => ({ error: "Launch failed" }));
				console.error("Launch failed:", err);
			}
		} catch (err) {
			console.error("Launch error:", err);
		} finally {
			setLaunching(false);
		}
	};

	return (
		<div className="bg-bg-surface border border-amber/15 rounded p-4 flex flex-col gap-3 hover:border-amber/30 transition-colors">
			{/* Header */}
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<div className="text-[10px] text-amber/30 tracking-[2px] font-mono uppercase truncate">
						{mission.missionId}
					</div>
					<div className="text-amber text-sm font-bold tracking-[1px] truncate mt-0.5">
						{mission.displayName}
					</div>
				</div>
				<span className={`text-[10px] font-mono tracking-[2px] shrink-0 ${statusCfg.color}`}>
					{statusCfg.label}
				</span>
			</div>

			{/* Astronaut badges */}
			{missionAstronauts.length > 0 && (
				<div className="flex items-center gap-1.5 flex-wrap">
					{missionAstronauts.map((a) => (
						<AstronautBadge
							key={a.astronautId}
							state={a.state}
							displayName={a.displayName}
							size="sm"
						/>
					))}
					<span className="text-[10px] text-gray/50 tracking-[1px] ml-1">
						{missionAstronauts.length} CREW
					</span>
				</div>
			)}

			{/* Progress bar */}
			<ProgressBar total={mission.flightPlan.length} done={donePlan} />

			{/* Flight plan preview */}
			{mission.flightPlan.length > 0 && (
				<div className="border-t border-amber/10 pt-2">
					<FlightPlan items={mission.flightPlan} maxItems={3} />
				</div>
			)}

			{/* Launch button */}
			<div className="mt-auto pt-1">
				<button
					onClick={handleLaunch}
					disabled={launching}
					className="w-full py-1.5 text-[11px] tracking-[3px] font-mono border border-amber/40 text-amber hover:bg-amber hover:text-bg-deep transition-colors rounded cursor-pointer disabled:opacity-40 disabled:cursor-wait"
				>
					{launching ? "LAUNCHING..." : "LAUNCH"}
				</button>
			</div>
		</div>
	);
}
