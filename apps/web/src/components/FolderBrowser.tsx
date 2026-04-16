import { useState, useEffect } from "react";
import { endpoints } from "../runtime/runtimeEndpoints";

interface DirEntry {
	name: string;
	path: string;
	hasApollo: boolean;
}

interface ListDirsResponse {
	currentPath: string;
	parentPath: string | null;
	dirs: DirEntry[];
}

interface FolderBrowserProps {
	isOpen: boolean;
	onClose: () => void;
	onSelect: (path: string) => void;
}

export function FolderBrowser({ isOpen, onClose, onSelect }: FolderBrowserProps) {
	const [currentPath, setCurrentPath] = useState<string>("");
	const [parentPath, setParentPath] = useState<string | null>(null);
	const [dirs, setDirs] = useState<DirEntry[]>([]);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		if (isOpen) {
			navigate(undefined);
		}
	}, [isOpen]);

	async function navigate(path: string | undefined) {
		setLoading(true);
		try {
			const res = await fetch(endpoints.fsListDirs(path));
			if (res.ok) {
				const data: ListDirsResponse = await res.json();
				setCurrentPath(data.currentPath);
				setParentPath(data.parentPath);
				setDirs(data.dirs);
			}
		} catch {
			// silently ignore
		} finally {
			setLoading(false);
		}
	}

	function handleSelect() {
		onSelect(currentPath);
		onClose();
	}

	function handleBackdropClick(e: React.MouseEvent) {
		if (e.target === e.currentTarget) onClose();
	}

	// Build breadcrumb segments from currentPath
	function getBreadcrumbs(): { label: string; path: string }[] {
		if (!currentPath) return [];
		const parts = currentPath.split("/").filter(Boolean);
		return parts.map((part, i) => ({
			label: part,
			path: "/" + parts.slice(0, i + 1).join("/"),
		}));
	}

	if (!isOpen) return null;

	const breadcrumbs = getBreadcrumbs();

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
			onClick={handleBackdropClick}
		>
			<div className="bg-bg-surface border border-amber/20 rounded w-full max-w-xl mx-4 shadow-2xl flex flex-col"
				style={{ maxHeight: "80vh" }}>
				{/* Header */}
				<div className="flex items-center justify-between px-5 py-4 border-b border-amber/15 shrink-0">
					<div className="text-amber text-sm font-bold tracking-[3px] font-mono">
						SELECT PROJECT FOLDER
					</div>
					<button
						onClick={onClose}
						className="text-amber/40 hover:text-amber/70 text-lg leading-none transition-colors cursor-pointer"
						aria-label="Close"
					>
						✕
					</button>
				</div>

				{/* Breadcrumb */}
				<div className="px-5 py-2 border-b border-amber/10 bg-bg-deep shrink-0 overflow-x-auto">
					<div className="flex items-center gap-1 text-[11px] font-mono whitespace-nowrap">
						<button
							onClick={() => navigate("/")}
							className="text-amber/50 hover:text-amber transition-colors cursor-pointer"
						>
							/
						</button>
						{breadcrumbs.map((crumb, i) => (
							<span key={crumb.path} className="flex items-center gap-1">
								<span className="text-amber/30">/</span>
								<button
									onClick={() => navigate(crumb.path)}
									className={`hover:text-amber transition-colors cursor-pointer ${
										i === breadcrumbs.length - 1
											? "text-amber font-bold"
											: "text-amber/50"
									}`}
								>
									{crumb.label}
								</button>
							</span>
						))}
					</div>
				</div>

				{/* Folder list */}
				<div className="flex-1 overflow-y-auto min-h-0">
					{loading ? (
						<div className="px-5 py-8 text-center">
							<span className="text-[11px] text-amber/40 tracking-[2px] font-mono">
								SCANNING...
							</span>
						</div>
					) : dirs.length === 0 ? (
						<div className="px-5 py-8 text-center">
							<span className="text-[11px] text-amber/30 tracking-[2px] font-mono">
								NO SUBDIRECTORIES
							</span>
						</div>
					) : (
						<div className="py-1">
							{dirs.map((dir) => (
								<button
									key={dir.path}
									onClick={() => navigate(dir.path)}
									className={`w-full text-left px-5 py-2.5 flex items-center gap-3 transition-colors cursor-pointer hover:bg-amber/5 border-b border-amber/5 last:border-b-0 ${
										dir.hasApollo ? "bg-amber/5" : ""
									}`}
								>
									{/* Folder icon */}
									<span className={`text-base shrink-0 ${dir.hasApollo ? "text-amber" : "text-amber/40"}`}>
										{dir.hasApollo ? "◈" : "▷"}
									</span>
									<span
										className={`flex-1 text-[13px] font-mono truncate ${
											dir.hasApollo ? "text-amber" : "text-amber/70"
										}`}
									>
										{dir.name}
									</span>
									{dir.hasApollo && (
										<span className="text-[9px] font-mono tracking-[2px] border border-amber/40 text-amber px-1.5 py-0.5 rounded shrink-0">
											APOLLO
										</span>
									)}
									<span className="text-amber/30 text-[10px] shrink-0">›</span>
								</button>
							))}
						</div>
					)}
				</div>

				{/* Footer */}
				<div className="px-5 py-3 border-t border-amber/15 bg-bg-deep shrink-0 flex items-center justify-between gap-3">
					<div className="flex items-center gap-2 min-w-0">
						<button
							onClick={() => parentPath && navigate(parentPath)}
							disabled={!parentPath || loading}
							className="text-[10px] tracking-[2px] font-mono px-3 py-1.5 border border-amber/30 text-amber/60 hover:text-amber hover:border-amber/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors rounded cursor-pointer shrink-0"
						>
							↑ GO UP
						</button>
						<span className="text-[10px] font-mono text-amber/30 truncate">
							{currentPath}
						</span>
					</div>
					<button
						onClick={handleSelect}
						disabled={loading || !currentPath}
						className="py-1.5 px-4 text-[10px] tracking-[2px] font-mono border border-amber/40 text-amber hover:bg-amber hover:text-bg-deep disabled:opacity-40 disabled:cursor-not-allowed transition-colors rounded cursor-pointer shrink-0"
					>
						SELECT THIS FOLDER
					</button>
				</div>
			</div>
		</div>
	);
}
