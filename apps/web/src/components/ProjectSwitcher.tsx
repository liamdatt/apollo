import { useState, useEffect, useRef } from "react";
import { endpoints } from "../runtime/runtimeEndpoints";

interface AstronautStates {
	eva: number;
	standby: number;
	awaiting_cmd: number;
}

interface ProjectEntry {
	projectId: string;
	displayName: string;
	path: string;
	lastOpenedAt: string;
	isActive: boolean;
	astronautCount: number;
	astronautStates: AstronautStates;
}

function AstronautDots({ states, count }: { states: AstronautStates; count: number }) {
	if (count === 0) return <span className="text-[10px] text-gray/30 tracking-[1px]">NO CREW</span>;

	const dots: { color: string; n: number }[] = [
		{ color: "bg-green", n: states.eva },
		{ color: "bg-amber", n: states.awaiting_cmd },
		{ color: "bg-blue-400", n: states.standby },
	];

	return (
		<div className="flex items-center gap-1">
			{dots.map(
				({ color, n }) =>
					n > 0 &&
					Array.from({ length: n }).map((_, i) => (
						<span key={`${color}-${i}`} className={`w-1.5 h-1.5 rounded-full ${color}`} />
					))
			)}
			<span className="text-[10px] text-gray/50 tracking-[1px] ml-0.5">{count}</span>
		</div>
	);
}

export function ProjectSwitcher() {
	const [open, setOpen] = useState(false);
	const [projects, setProjects] = useState<ProjectEntry[]>([]);
	const [adding, setAdding] = useState(false);
	const [newPath, setNewPath] = useState("");
	const [submittingPath, setSubmittingPath] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);

	const activeProject = projects.find((p) => p.isActive);

	// Polling
	useEffect(() => {
		let alive = true;

		async function fetchProjects() {
			try {
				const res = await fetch(endpoints.projects());
				if (!alive) return;
				if (res.ok) {
					const data: ProjectEntry[] = await res.json();
					setProjects(data);
				}
			} catch {
				// silently ignore
			}
		}

		fetchProjects();
		const id = setInterval(fetchProjects, 5000);
		return () => {
			alive = false;
			clearInterval(id);
		};
	}, []);

	// Click outside to close
	useEffect(() => {
		function handleClickOutside(e: MouseEvent) {
			if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
				setOpen(false);
				setAdding(false);
			}
		}
		if (open) {
			document.addEventListener("mousedown", handleClickOutside);
		}
		return () => document.removeEventListener("mousedown", handleClickOutside);
	}, [open]);

	async function handleSwitch(projectId: string) {
		try {
			await fetch(endpoints.projectsSwitch(), {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ projectId }),
			});
			const res = await fetch(endpoints.projects());
			if (res.ok) setProjects(await res.json());
		} catch {
			// ignore
		}
		setOpen(false);
	}

	async function handleAddProject(e: React.FormEvent) {
		e.preventDefault();
		if (!newPath.trim()) return;
		setSubmittingPath(true);
		try {
			await fetch(endpoints.projectsRegister(), {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ path: newPath.trim() }),
			});
			const res = await fetch(endpoints.projects());
			if (res.ok) setProjects(await res.json());
			setNewPath("");
			setAdding(false);
		} catch {
			// ignore
		} finally {
			setSubmittingPath(false);
		}
	}

	return (
		<div ref={containerRef} className="relative flex items-center">
			{/* Trigger button */}
			<button
				onClick={() => setOpen((v) => !v)}
				className="flex items-center gap-2 py-2 px-1 hover:bg-amber/5 rounded transition-colors cursor-pointer"
			>
				<div className="text-left">
					<div className="text-amber text-sm font-bold tracking-[3px] leading-tight uppercase">
						{activeProject ? activeProject.displayName : "APOLLO"}
					</div>
					{activeProject && (
						<div className="text-amber/30 text-[9px] tracking-[1px] leading-tight font-mono truncate max-w-[200px]">
							{activeProject.path}
						</div>
					)}
					{!activeProject && (
						<div className="text-amber/50 text-[9px] tracking-[2px] leading-tight">
							MISSION CONTROL
						</div>
					)}
				</div>
				<span className="text-amber/50 text-[10px] ml-1">▼</span>
			</button>

			{/* Dropdown */}
			{open && (
				<div className="absolute top-full left-0 mt-1 w-72 bg-bg-surface border border-amber/20 rounded shadow-xl z-50">
					{/* Header */}
					<div className="px-3 py-2 border-b border-amber/15">
						<span className="text-[10px] text-amber/50 tracking-[3px] font-mono">PROJECTS</span>
					</div>

					{/* Project list */}
					<div className="max-h-64 overflow-y-auto">
						{projects.length === 0 && (
							<div className="px-3 py-3 text-[10px] text-gray/30 tracking-[2px]">
								NO PROJECTS REGISTERED
							</div>
						)}
						{projects.map((project) => (
							<button
								key={project.projectId}
								onClick={() => handleSwitch(project.projectId)}
								className={`w-full text-left px-3 py-2.5 flex flex-col gap-1 transition-colors cursor-pointer border-b border-amber/5 last:border-b-0
									${project.isActive ? "bg-amber/10 hover:bg-amber/15" : "hover:bg-amber/5"}`}
							>
								<div className="flex items-center justify-between gap-2">
									<span
										className={`text-xs font-bold tracking-[1px] uppercase truncate ${
											project.isActive ? "text-amber" : "text-amber/70"
										}`}
									>
										{project.displayName}
										{project.isActive && (
											<span className="ml-2 text-[9px] text-amber/50 tracking-[2px]">● ACTIVE</span>
										)}
									</span>
								</div>
								<div className="text-[9px] text-gray/40 font-mono truncate">{project.path}</div>
								<AstronautDots states={project.astronautStates} count={project.astronautCount} />
							</button>
						))}
					</div>

					{/* Add project */}
					<div className="border-t border-amber/15">
						{!adding ? (
							<button
								onClick={() => setAdding(true)}
								className="w-full text-left px-3 py-2.5 text-[11px] text-amber/50 hover:text-amber tracking-[1px] hover:bg-amber/5 transition-colors cursor-pointer"
							>
								+ Add Project...
							</button>
						) : (
							<form onSubmit={handleAddProject} className="p-3 flex flex-col gap-2">
								<input
									autoFocus
									type="text"
									value={newPath}
									onChange={(e) => setNewPath(e.target.value)}
									placeholder="/absolute/path/to/project"
									className="w-full bg-bg-deep border border-amber/20 rounded px-2 py-1.5 text-[11px] font-mono text-amber/80 placeholder-amber/20 focus:outline-none focus:border-amber/50"
								/>
								<div className="flex gap-2">
									<button
										type="submit"
										disabled={!newPath.trim() || submittingPath}
										className="flex-1 py-1 text-[10px] tracking-[2px] font-mono border border-amber/40 text-amber hover:bg-amber hover:text-bg-deep disabled:opacity-40 disabled:cursor-not-allowed transition-colors rounded cursor-pointer"
									>
										{submittingPath ? "ADDING..." : "ADD"}
									</button>
									<button
										type="button"
										onClick={() => { setAdding(false); setNewPath(""); }}
										className="px-3 py-1 text-[10px] tracking-[1px] font-mono text-gray/40 hover:text-gray/70 transition-colors cursor-pointer"
									>
										CANCEL
									</button>
								</div>
							</form>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
