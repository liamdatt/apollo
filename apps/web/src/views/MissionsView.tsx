import { useState, useEffect, useCallback } from "react";
import type { Mission, AstronautSnapshot } from "@apollo/core";
import { endpoints } from "../runtime/runtimeEndpoints";
import { MissionCard } from "../components/MissionCard";
import { CreateMissionModal } from "../components/CreateMissionModal";
import type { View } from "../app/hotkeys";

export function MissionsView({ onNavigate }: { onNavigate?: (view: View) => void }) {
	const [missions, setMissions] = useState<Mission[]>([]);
	const [astronauts, setAstronauts] = useState<AstronautSnapshot[]>([]);
	const [loading, setLoading] = useState(true);
	const [modalOpen, setModalOpen] = useState(false);

	const fetchAll = useCallback(async (signal?: AbortSignal) => {
		try {
			const [mRes, aRes] = await Promise.all([
				fetch(endpoints.missions(), { signal }),
				fetch(endpoints.astronauts(), { signal }),
			]);
			if (mRes.ok) setMissions(await mRes.json());
			if (aRes.ok) setAstronauts(await aRes.json());
		} catch {
			// network errors silently ignored during polling
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		const controller = new AbortController();

		fetchAll(controller.signal);
		const id = setInterval(() => fetchAll(controller.signal), 2000);
		return () => {
			controller.abort();
			clearInterval(id);
		};
	}, [fetchAll]);

	const handleLaunch = useCallback(async (missionId: string) => {
		try {
			const res = await fetch(endpoints.missionLaunch(missionId), {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({}),
			});
			if (res.ok) {
				await fetchAll();
				onNavigate?.("terminal");
			} else {
				const err = await res.json().catch(() => ({ error: "Unknown error" }));
				console.error("Launch failed:", err);
			}
		} catch (err) {
			console.error("Launch error:", err);
		}
	}, [fetchAll, onNavigate]);

	const handleSwarm = useCallback(async (missionId: string) => {
		try {
			const res = await fetch(endpoints.missionSwarm(missionId), {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ mode: "shared" }),
			});
			if (res.ok) {
				await fetchAll();
				onNavigate?.("terminal");
			} else {
				const err = await res.json().catch(() => ({ error: "Unknown error" }));
				console.error("Swarm failed:", err);
			}
		} catch (err) {
			console.error("Swarm error:", err);
		}
	}, [fetchAll, onNavigate]);

	if (loading) {
		return (
			<div className="flex flex-col h-full">
				<MissionsHeader onNewMission={() => setModalOpen(true)} />
				<div className="flex items-center justify-center flex-1">
					<span className="text-amber/40 text-xs tracking-[4px] animate-pulse">
						LOADING...
					</span>
				</div>
				<CreateMissionModal
					isOpen={modalOpen}
					onClose={() => setModalOpen(false)}
					onCreated={() => fetchAll()}
				/>
			</div>
		);
	}

	if (missions.length === 0) {
		return (
			<div className="flex flex-col h-full">
				<MissionsHeader onNewMission={() => setModalOpen(true)} />
				<div className="flex flex-col items-center justify-center flex-1 gap-3">
					<div className="text-amber/20 text-4xl">⊙</div>
					<div className="text-amber/40 text-xs tracking-[4px]">NO ACTIVE MISSIONS</div>
					<div className="text-gray/30 text-[10px] tracking-[2px] mt-2">
						AWAITING LAUNCH DIRECTIVE
					</div>
				</div>
				<CreateMissionModal
					isOpen={modalOpen}
					onClose={() => setModalOpen(false)}
					onCreated={() => fetchAll()}
				/>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full">
			<MissionsHeader onNewMission={() => setModalOpen(true)} />
			<div className="p-4 overflow-y-auto flex-1">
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
							onLaunch={handleLaunch}
							onSwarm={handleSwarm}
						/>
					))}
				</div>
			</div>
			<CreateMissionModal
				isOpen={modalOpen}
				onClose={() => setModalOpen(false)}
				onCreated={() => fetchAll()}
			/>
		</div>
	);
}

function MissionsHeader({ onNewMission }: { onNewMission: () => void }) {
	return (
		<div className="flex items-center justify-between px-4 py-3 border-b border-amber/15">
			<div className="text-amber text-sm font-bold tracking-[3px] font-mono">MISSIONS</div>
			<button
				onClick={onNewMission}
				className="py-1.5 px-3 text-[10px] tracking-[2px] font-mono border border-amber/40 text-amber hover:bg-amber hover:text-bg-deep transition-colors rounded cursor-pointer"
			>
				+ NEW MISSION
			</button>
		</div>
	);
}
