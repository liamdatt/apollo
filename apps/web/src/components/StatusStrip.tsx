import { useState, useEffect } from "react";

interface StatusStripProps {
	launchTime?: Date;
}

function formatElapsed(ms: number): string {
	const totalSeconds = Math.floor(ms / 1000);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	return `T+${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function StatusStrip({ launchTime }: StatusStripProps) {
	const [elapsed, setElapsed] = useState(0);

	useEffect(() => {
		const origin = launchTime ?? new Date();
		const tick = () => setElapsed(Date.now() - origin.getTime());
		tick();
		const id = setInterval(tick, 1000);
		return () => clearInterval(id);
	}, [launchTime]);

	return (
		<footer className="fixed bottom-0 left-0 right-0 bg-bg-surface border-t border-amber/20 px-4 py-1.5 flex items-center justify-between z-50">
			<div className="flex items-center gap-4">
				{/* Status dot */}
				<span className="flex items-center gap-1.5">
					<span
						className="w-2 h-2 rounded-full bg-green inline-block"
						style={{ boxShadow: "0 0 6px #22c55e" }}
					/>
					<span className="text-green text-[10px] tracking-[2px]">SYSTEMS NOMINAL</span>
				</span>

				{/* Elapsed time */}
				<span className="text-amber text-[10px] tracking-[2px] font-mono">
					{formatElapsed(elapsed)}
				</span>
			</div>

			<div className="text-amber/30 text-[10px] tracking-[2px] font-mono">
				APOLLO v0.0.1
			</div>
		</footer>
	);
}
