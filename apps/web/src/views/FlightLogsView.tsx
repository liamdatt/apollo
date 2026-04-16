import { useState, useEffect, useCallback } from "react";
import type { FlightLogSessionSummary } from "@apollo/core";
import { endpoints } from "../runtime/runtimeEndpoints";

function formatDate(iso: string): string {
	const d = new Date(iso);
	return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function FlightLogsView() {
	const [sessions, setSessions] = useState<FlightLogSessionSummary[]>([]);
	const [query, setQuery] = useState("");
	const [loading, setLoading] = useState(true);
	const [searching, setSearching] = useState(false);

	const fetchLogs = useCallback(async (q: string) => {
		try {
			const url = q.trim()
				? endpoints.flightLogSearch(q.trim())
				: endpoints.flightLogs();
			const res = await fetch(url);
			if (res.ok) {
				const data: FlightLogSessionSummary[] = await res.json();
				setSessions(data);
			}
		} catch {
			// ignore
		} finally {
			setLoading(false);
			setSearching(false);
		}
	}, []);

	// Initial load + polling (only when no search query)
	useEffect(() => {
		if (query.trim()) return;
		let alive = true;
		fetchLogs("");
		const id = setInterval(() => {
			if (alive) fetchLogs("");
		}, 5000);
		return () => {
			alive = false;
			clearInterval(id);
		};
	}, [query, fetchLogs]);

	// Debounced search
	useEffect(() => {
		if (!query.trim()) return;
		setSearching(true);
		const t = setTimeout(() => fetchLogs(query), 400);
		return () => clearTimeout(t);
	}, [query, fetchLogs]);

	return (
		<div className="flex flex-col h-full overflow-hidden">
			{/* Header + search */}
			<div className="px-4 py-3 border-b border-amber/15 bg-bg-surface shrink-0">
				<div className="flex items-center justify-between mb-3">
					<div className="text-[10px] text-amber/40 tracking-[3px]">FLIGHT LOGS</div>
					<div className="text-[10px] text-gray/50 tracking-[1px]">
						{sessions.length} SESSION{sessions.length !== 1 ? "S" : ""}
					</div>
				</div>
				<div className="relative">
					<input
						type="text"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder="SEARCH LOGS..."
						className="w-full bg-bg-deep border border-amber/20 text-amber/80 placeholder-amber/20 text-xs font-mono tracking-[2px] px-3 py-2 rounded outline-none focus:border-amber/50 transition-colors"
					/>
					{searching && (
						<span className="absolute right-3 top-1/2 -translate-y-1/2 text-amber/40 text-[10px] animate-pulse">
							SEARCHING...
						</span>
					)}
				</div>
			</div>

			{/* Log list */}
			<div className="flex-1 overflow-y-auto">
				{loading ? (
					<div className="flex items-center justify-center h-full">
						<span className="text-amber/40 text-xs tracking-[4px] animate-pulse">LOADING...</span>
					</div>
				) : sessions.length === 0 ? (
					<div className="flex flex-col items-center justify-center h-full gap-3">
						<div className="text-amber/20 text-4xl">⊙</div>
						<div className="text-amber/40 text-xs tracking-[4px]">NO FLIGHT LOGS RECORDED</div>
						<div className="text-gray/30 text-[10px] tracking-[2px] mt-2">
							{query ? "NO RESULTS FOR QUERY" : "AWAITING CREW ACTIVITY"}
						</div>
					</div>
				) : (
					<div className="divide-y divide-amber/5">
						{sessions.map((s) => (
							<div
								key={s.sessionId}
								className="px-4 py-3 hover:bg-amber/5 transition-colors cursor-pointer group"
							>
								<div className="flex items-start justify-between gap-4">
									<div className="min-w-0 flex-1">
										<div className="flex items-center gap-2 mb-1">
											<span className="text-[10px] text-amber/30 tracking-[1px] font-mono">
												{s.sessionId.slice(0, 8).toUpperCase()}
											</span>
											<span className="text-[10px] text-gray/30">·</span>
											<span className="text-[10px] text-blue/60 tracking-[1px]">
												{s.astronautId}
											</span>
											<span className="text-[10px] text-gray/30">→</span>
											<span className="text-[10px] text-amber/50 tracking-[1px]">
												{s.missionId}
											</span>
										</div>
										<div className="text-xs text-amber/70 tracking-[1px] truncate group-hover:text-amber transition-colors">
											{s.displayName}
										</div>
									</div>
									<div className="text-right shrink-0">
										<div className="text-[10px] text-green/60 tracking-[1px] mb-0.5">
											{s.eventCount} EVENT{s.eventCount !== 1 ? "S" : ""}
										</div>
										{s.endedAt ? (
											<div className="text-[9px] text-gray/40">ENDED</div>
										) : (
											<div
												className="text-[9px] text-green tracking-[1px]"
												style={{ textShadow: "0 0 6px #22c55e" }}
											>
												● LIVE
											</div>
										)}
									</div>
								</div>
								<div className="mt-1.5 text-[9px] text-gray/30 tracking-[1px]">
									{formatDate(s.startedAt)}
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
