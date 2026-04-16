import { useState, useEffect } from "react";
import { Nav } from "./components/Nav";
import { StatusStrip } from "./components/StatusStrip";
import { MissionsView } from "./views/MissionsView";
import { TerminalView } from "./views/TerminalView";
import { OrbitalMapView } from "./views/OrbitalMapView";
import { FlightLogsView } from "./views/FlightLogsView";
import { SettingsView } from "./views/SettingsView";
import type { View } from "./app/hotkeys";
import { VIEW_HOTKEYS } from "./app/hotkeys";

const LAUNCH_TIME = new Date();

export function App() {
	const [view, setView] = useState<View>("missions");

	useEffect(() => {
		function handleKey(e: KeyboardEvent) {
			// Don't intercept when typing in inputs
			if (
				e.target instanceof HTMLInputElement ||
				e.target instanceof HTMLTextAreaElement ||
				(e.target as HTMLElement).isContentEditable
			) {
				return;
			}
			const next = VIEW_HOTKEYS[e.key];
			if (next) setView(next);
		}
		window.addEventListener("keydown", handleKey);
		return () => window.removeEventListener("keydown", handleKey);
	}, []);

	return (
		<div className="min-h-screen flex flex-col bg-bg-deep text-white font-mono">
			<Nav activeView={view} onViewChange={setView} />

			<main className="flex-1 overflow-hidden" style={{ paddingBottom: "2.5rem" }}>
				<div className="h-full" style={{ height: "calc(100vh - 2.5rem - 3rem)" }}>
					{view === "missions" && <MissionsView onNavigate={setView} />}
					{view === "terminal" && <TerminalView />}
					{view === "orbital-map" && <OrbitalMapView />}
					{view === "flight-logs" && <FlightLogsView />}
					{view === "settings" && <SettingsView />}
				</div>
			</main>

			<StatusStrip launchTime={LAUNCH_TIME} />
		</div>
	);
}
