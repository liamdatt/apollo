import { useState } from "react";
import { endpoints } from "../runtime/runtimeEndpoints";

interface CreateMissionModalProps {
	isOpen: boolean;
	onClose: () => void;
	onCreated: () => void;
}

export function CreateMissionModal({ isOpen, onClose, onCreated }: CreateMissionModalProps) {
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [objectives, setObjectives] = useState<string[]>([""]);
	const [submitting, setSubmitting] = useState(false);

	if (!isOpen) return null;

	function addObjective() {
		setObjectives((prev) => [...prev, ""]);
	}

	function updateObjective(index: number, value: string) {
		setObjectives((prev) => prev.map((o, i) => (i === index ? value : o)));
	}

	function removeObjective(index: number) {
		setObjectives((prev) => prev.filter((_, i) => i !== index));
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!name.trim() || submitting) return;

		setSubmitting(true);
		try {
			// Create mission
			const mRes = await fetch(endpoints.missions(), {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ name: name.trim(), description: description.trim() || undefined }),
			});

			if (!mRes.ok) {
				throw new Error("Failed to create mission");
			}

			const mission = await mRes.json();
			const missionId: string = mission.missionId ?? mission.id;

			// Add objectives
			const nonEmptyObjectives = objectives.filter((o) => o.trim());
			for (const content of nonEmptyObjectives) {
				await fetch(endpoints.missionFlightPlan(missionId), {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ content: content.trim() }),
				});
			}

			// Reset form
			setName("");
			setDescription("");
			setObjectives([""]);

			onCreated();
			onClose();
		} catch {
			// ignore errors silently — user can retry
		} finally {
			setSubmitting(false);
		}
	}

	function handleBackdropClick(e: React.MouseEvent) {
		if (e.target === e.currentTarget) onClose();
	}

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
			onClick={handleBackdropClick}
		>
			<div className="bg-bg-surface border border-amber/20 rounded w-full max-w-lg mx-4 shadow-2xl">
				{/* Header */}
				<div className="flex items-center justify-between px-5 py-4 border-b border-amber/15">
					<div className="text-amber text-sm font-bold tracking-[3px] font-mono">NEW MISSION</div>
					<button
						onClick={onClose}
						className="text-amber/40 hover:text-amber/70 text-lg leading-none transition-colors cursor-pointer"
						aria-label="Close"
					>
						✕
					</button>
				</div>

				{/* Body */}
				<form onSubmit={handleSubmit}>
					<div className="px-5 py-4 flex flex-col gap-4">
						{/* Mission Name */}
						<div className="flex flex-col gap-1.5">
							<label className="text-[10px] text-amber/50 tracking-[2px] font-mono">
								MISSION NAME <span className="text-amber">*</span>
							</label>
							<input
								autoFocus
								type="text"
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="Enter mission name..."
								className="bg-bg-deep border border-amber/20 rounded px-3 py-2 text-sm font-mono text-amber/80 placeholder-amber/20 focus:outline-none focus:border-amber/50 transition-colors"
							/>
						</div>

						{/* Description */}
						<div className="flex flex-col gap-1.5">
							<label className="text-[10px] text-amber/50 tracking-[2px] font-mono">
								DESCRIPTION <span className="text-amber/30">(OPTIONAL)</span>
							</label>
							<textarea
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="Mission description..."
								rows={3}
								className="bg-bg-deep border border-amber/20 rounded px-3 py-2 text-sm font-mono text-amber/80 placeholder-amber/20 focus:outline-none focus:border-amber/50 transition-colors resize-none"
							/>
						</div>

						{/* Objectives */}
						<div className="flex flex-col gap-1.5">
							<label className="text-[10px] text-amber/50 tracking-[2px] font-mono">
								INITIAL OBJECTIVES <span className="text-amber/30">(OPTIONAL)</span>
							</label>
							<div className="flex flex-col gap-2">
								{objectives.map((obj, idx) => (
									<div key={idx} className="flex items-center gap-2">
										<input
											type="text"
											value={obj}
											onChange={(e) => updateObjective(idx, e.target.value)}
											placeholder={`Objective ${idx + 1}...`}
											className="flex-1 bg-bg-deep border border-amber/20 rounded px-3 py-1.5 text-sm font-mono text-amber/80 placeholder-amber/20 focus:outline-none focus:border-amber/50 transition-colors"
										/>
										{objectives.length > 1 && (
											<button
												type="button"
												onClick={() => removeObjective(idx)}
												className="text-amber/30 hover:text-amber/60 transition-colors text-sm cursor-pointer shrink-0"
												aria-label="Remove objective"
											>
												✕
											</button>
										)}
									</div>
								))}
								<button
									type="button"
									onClick={addObjective}
									className="text-left text-[11px] text-amber/40 hover:text-amber/60 tracking-[1px] font-mono transition-colors cursor-pointer"
								>
									+ Add objective...
								</button>
							</div>
						</div>
					</div>

					{/* Footer */}
					<div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-amber/15">
						<button
							type="button"
							onClick={onClose}
							className="text-[11px] tracking-[2px] font-mono text-gray/40 hover:text-gray/70 transition-colors cursor-pointer"
						>
							CANCEL
						</button>
						<button
							type="submit"
							disabled={!name.trim() || submitting}
							className="py-1.5 px-4 text-[11px] tracking-[3px] font-mono border border-amber/40 text-amber hover:bg-amber hover:text-bg-deep disabled:opacity-40 disabled:cursor-not-allowed transition-colors rounded cursor-pointer"
						>
							{submitting ? "LAUNCHING..." : "LAUNCH MISSION"}
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}
