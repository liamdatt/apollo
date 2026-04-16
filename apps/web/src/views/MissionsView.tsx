import { useState, useEffect } from "react";
import type { Mission, AstronautSnapshot } from "@apollo/core";
import { endpoints } from "../runtime/runtimeEndpoints";
import { MissionCard } from "../components/MissionCard";

export function MissionsView() {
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
				// network errors silently ignored during polling
			} finally {
				if (alive) setLoading(false);
			}
		}

		fetchAll();
		const id = setInterval(fetchAll, 2000);
		return () => {
			alive = false;
			clearInterval(id);
		};
	}, []);

	if (loading) {
		return (
			<div className="flex items-center justify-center h-full">
				<span className="text-amber/40 text-xs tracking-[4px] animate-pulse">
					LOADING...
				</span>
			</div>
		);
	}

	if (missions.length === 0) {
		return (
			<div className="flex flex-col items-center justify-center h-full gap-3">
				<div className="text-amber/20 text-4xl">⊙</div>
				<div className="text-amber/40 text-xs tracking-[4px]">NO ACTIVE MISSIONS</div>
				<div className="text-gray/30 text-[10px] tracking-[2px] mt-2">
					AWAITING LAUNCH DIRECTIVE
				</div>
			</div>
		);
	}

	return (
		<div className="p-4 overflow-y-auto h-full">
			<div className="mb-4 flex items-center justify-between">
				<div className="text-[10px] text-amber/40 tracking-[3px]">
					ACTIVE MISSIONS — {missions.length} TOTAL
				</div>
				<div className="text-[10px] text-green/60 tracking-[2px]">
					● LIVE
				</div>
			</div>
			<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
				{missions.map((mission) => (
					<MissionCard
						key={mission.missionId}
						mission={mission}
						astronauts={astronauts}
					/>
				))}
			</div>
		</div>
	);
}
