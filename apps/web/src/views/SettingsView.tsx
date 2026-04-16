import { useState } from "react";
import type { WorkspaceMode } from "@apollo/core";

interface Settings {
	defaultWorkspaceMode: WorkspaceMode;
	idleAutoCloseTimeout: number;
	soundNotifications: boolean;
}

const DEFAULTS: Settings = {
	defaultWorkspaceMode: "worktree",
	idleAutoCloseTimeout: 30,
	soundNotifications: false,
};

function loadSettings(): Settings {
	try {
		const raw = localStorage.getItem("apollo.settings");
		if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
	} catch {
		// ignore
	}
	return DEFAULTS;
}

function saveSettings(s: Settings) {
	localStorage.setItem("apollo.settings", JSON.stringify(s));
}

function SettingsCard({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="bg-bg-surface border border-amber/15 rounded p-5">
			<div className="text-[10px] text-amber/40 tracking-[3px] mb-4 pb-2 border-b border-amber/10">
				{title}
			</div>
			<div className="space-y-4">{children}</div>
		</div>
	);
}

function SettingsRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
	return (
		<div className="flex items-center justify-between gap-4">
			<div>
				<div className="text-xs text-amber/70 tracking-[1px]">{label}</div>
				{hint && <div className="text-[10px] text-gray/40 tracking-[1px] mt-0.5">{hint}</div>}
			</div>
			{children}
		</div>
	);
}

export function SettingsView() {
	const [settings, setSettings] = useState<Settings>(loadSettings);
	const [saved, setSaved] = useState(false);

	function update<K extends keyof Settings>(key: K, value: Settings[K]) {
		setSettings((prev) => ({ ...prev, [key]: value }));
		setSaved(false);
	}

	function handleSave() {
		saveSettings(settings);
		setSaved(true);
		setTimeout(() => setSaved(false), 2000);
	}

	function handleReset() {
		setSettings(DEFAULTS);
		saveSettings(DEFAULTS);
		setSaved(false);
	}

	return (
		<div className="h-full overflow-y-auto p-4">
			<div className="max-w-xl mx-auto space-y-4">
				<div className="mb-6">
					<div className="text-[10px] text-amber/40 tracking-[3px]">MISSION CONTROL SETTINGS</div>
					<div className="text-[9px] text-gray/30 tracking-[1px] mt-1">
						CONFIGURATION PERSISTS ACROSS SESSIONS
					</div>
				</div>

				<SettingsCard title="WORKSPACE">
					<SettingsRow
						label="DEFAULT WORKSPACE MODE"
						hint="MODE APPLIED WHEN DEPLOYING NEW CREW"
					>
						<select
							value={settings.defaultWorkspaceMode}
							onChange={(e) =>
								update("defaultWorkspaceMode", e.target.value as WorkspaceMode)
							}
							className="bg-bg-deep border border-amber/25 text-amber/80 text-xs font-mono tracking-[1px] px-3 py-1.5 rounded outline-none focus:border-amber/60 cursor-pointer"
						>
							<option value="worktree">WORKTREE</option>
							<option value="shared">SHARED</option>
						</select>
					</SettingsRow>
				</SettingsCard>

				<SettingsCard title="CREW MANAGEMENT">
					<SettingsRow
						label="IDLE AUTO-CLOSE TIMEOUT"
						hint="MINUTES BEFORE IDLE ASTRONAUT IS STOOD DOWN"
					>
						<div className="flex items-center gap-2">
							<input
								type="number"
								min={1}
								max={480}
								value={settings.idleAutoCloseTimeout}
								onChange={(e) =>
									update("idleAutoCloseTimeout", Number(e.target.value))
								}
								className="w-20 bg-bg-deep border border-amber/25 text-amber/80 text-xs font-mono tracking-[1px] px-3 py-1.5 rounded outline-none focus:border-amber/60 text-right"
							/>
							<span className="text-[10px] text-gray/40 tracking-[1px]">MIN</span>
						</div>
					</SettingsRow>
				</SettingsCard>

				<SettingsCard title="NOTIFICATIONS">
					<SettingsRow
						label="SOUND NOTIFICATIONS"
						hint="AUDIO ALERTS FOR STATE CHANGES AND MESSAGES"
					>
						<button
							role="switch"
							aria-checked={settings.soundNotifications}
							onClick={() => update("soundNotifications", !settings.soundNotifications)}
							className={`
								relative w-11 h-6 rounded-full border transition-colors cursor-pointer
								${settings.soundNotifications
									? "bg-amber/20 border-amber"
									: "bg-bg-deep border-amber/25"
								}
							`}
						>
							<span
								className={`
									absolute top-0.5 h-5 w-5 rounded-full transition-all
									${settings.soundNotifications
										? "left-5 bg-amber"
										: "left-0.5 bg-gray/50"
									}
								`}
								style={
									settings.soundNotifications
										? { boxShadow: "0 0 6px #f59e0b" }
										: undefined
								}
							/>
						</button>
					</SettingsRow>
				</SettingsCard>

				{/* Actions */}
				<div className="flex items-center justify-between pt-2">
					<button
						onClick={handleReset}
						className="text-[10px] tracking-[2px] text-gray/50 hover:text-gray transition-colors cursor-pointer"
					>
						RESET DEFAULTS
					</button>
					<button
						onClick={handleSave}
						className={`
							px-6 py-2 text-[11px] tracking-[3px] font-mono border rounded transition-colors cursor-pointer
							${saved
								? "bg-green/20 border-green text-green"
								: "border-amber/40 text-amber hover:bg-amber hover:text-bg-deep"
							}
						`}
					>
						{saved ? "SAVED ✓" : "SAVE SETTINGS"}
					</button>
				</div>
			</div>
		</div>
	);
}
