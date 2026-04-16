import type { View } from "../app/hotkeys";

interface NavProps {
	activeView: View;
	onViewChange: (view: View) => void;
}

const TABS: { view: View; label: string; key: string }[] = [
	{ view: "missions", label: "MISSIONS", key: "1" },
	{ view: "terminal", label: "TERMINAL", key: "2" },
	{ view: "orbital-map", label: "ORBITAL MAP", key: "3" },
	{ view: "flight-logs", label: "FLIGHT LOGS", key: "4" },
	{ view: "settings", label: "SETTINGS", key: "5" },
];

function HelmetIcon() {
	return (
		<svg
			width="28"
			height="28"
			viewBox="0 0 28 28"
			fill="none"
			xmlns="http://www.w3.org/2000/svg"
			aria-hidden="true"
		>
			<ellipse cx="14" cy="15" rx="11" ry="10" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.5" />
			<ellipse cx="14" cy="12" rx="7" ry="5" fill="#3b82f6" opacity="0.7" />
			<ellipse cx="14" cy="12" rx="5" ry="3.5" fill="#60a5fa" opacity="0.5" />
			<rect x="8" y="22" width="12" height="3" rx="1.5" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.2" />
			<rect x="3" y="14" width="3" height="5" rx="1.5" fill="#334155" stroke="#f59e0b" strokeWidth="1" />
			<rect x="22" y="14" width="3" height="5" rx="1.5" fill="#334155" stroke="#f59e0b" strokeWidth="1" />
		</svg>
	);
}

export function Nav({ activeView, onViewChange }: NavProps) {
	return (
		<header className="bg-bg-surface border-b border-amber/20 px-4 py-0 flex items-stretch">
			{/* Logo / Title */}
			<div className="flex items-center gap-3 pr-6 border-r border-amber/20">
				<HelmetIcon />
				<div>
					<div className="text-amber text-sm font-bold tracking-[3px] leading-tight">
						APOLLO
					</div>
					<div className="text-amber/50 text-[9px] tracking-[2px] leading-tight">
						MISSION CONTROL
					</div>
				</div>
			</div>

			{/* Tabs */}
			<nav className="flex items-stretch ml-2">
				{TABS.map(({ view, label, key }) => {
					const isActive = activeView === view;
					return (
						<button
							key={view}
							onClick={() => onViewChange(view)}
							className={`
								flex items-center gap-1.5 px-4 text-xs tracking-[2px] font-mono border-b-2 transition-colors cursor-pointer
								${isActive
									? "bg-amber/10 border-amber text-amber"
									: "border-transparent text-amber/40 hover:text-amber/70 hover:bg-amber/5"
								}
							`}
						>
							<span className={`text-[10px] px-1 py-0.5 rounded border ${isActive ? "border-amber/60 text-amber" : "border-amber/20 text-amber/30"}`}>
								{key}
							</span>
							{label}
						</button>
					);
				})}
			</nav>
		</header>
	);
}
