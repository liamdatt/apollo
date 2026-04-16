import { useState, useEffect } from "react";
import type { AstronautSnapshot } from "@apollo/core";
import { endpoints } from "../runtime/runtimeEndpoints";
import { setAstronauts } from "../app/astronautStateStore";
import { AstronautBadge } from "../components/AstronautBadge";
import { Terminal } from "../components/Terminal";

export function TerminalView() {
	const [astronauts, setLocalAstronauts] = useState<AstronautSnapshot[]>([]);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let alive = true;

		async function fetchAstronauts() {
			try {
				const res = await fetch(endpoints.astronauts());
				if (!alive) return;
				if (res.ok) {
					const data: AstronautSnapshot[] = await res.json();
					setLocalAstronauts(data);
					setAstronauts(data);
					setSelectedId((prev) => {
						if (prev && data.some((a) => a.astronautId === prev)) return prev;
						return data[0]?.astronautId ?? null;
					});
				}
			} catch {
				// ignore
			} finally {
				if (alive) setLoading(false);
			}
		}

		fetchAstronauts();
		const id = setInterval(fetchAstronauts, 2000);
		return () => {
			alive = false;
			clearInterval(id);
		};
	}, []);

	if (loading) {
		return (
			<div className="flex items-center justify-center h-full">
				<span className="text-amber/40 text-xs tracking-[4px] animate-pulse">LOADING...</span>
			</div>
		);
	}

	if (astronauts.length === 0) {
		return (
			<div className="flex flex-col items-center justify-center h-full gap-3">
				<div className="text-amber/20 text-4xl">⊙</div>
				<div className="text-amber/40 text-xs tracking-[4px]">NO ACTIVE ASTRONAUTS</div>
				<div className="text-gray/30 text-[10px] tracking-[2px] mt-2">CREW NOT DEPLOYED</div>
			</div>
		);
	}

	const selected = astronauts.find((a) => a.astronautId === selectedId);

	return (
		<div className="flex flex-col h-full overflow-hidden">
			{/* Tab bar */}
			<div className="flex items-stretch border-b border-amber/15 bg-bg-surface overflow-x-auto shrink-0">
				{astronauts.map((a) => {
					const isActive = a.astronautId === selectedId;
					return (
						<button
							key={a.astronautId}
							onClick={() => setSelectedId(a.astronautId)}
							className={`
								flex items-center gap-2 px-4 py-2.5 text-xs tracking-[1px] font-mono border-b-2 transition-colors shrink-0 cursor-pointer
								${isActive
									? "border-amber text-amber bg-amber/5"
									: "border-transparent text-gray hover:text-amber/60 hover:bg-amber/5"
								}
							`}
						>
							<AstronautBadge state={a.state} size="sm" />
							<span>{a.displayName}</span>
						</button>
					);
				})}
			</div>

			{/* Terminal area */}
			<div className="flex-1 overflow-hidden p-2" style={{ minHeight: 0 }}>
				{selected ? (
					<Terminal key={selected.astronautId} astronautId={selected.astronautId} />
				) : (
					<div className="flex items-center justify-center h-full">
						<span className="text-gray/40 text-xs tracking-[2px]">SELECT AN ASTRONAUT</span>
					</div>
				)}
			</div>
		</div>
	);
}
