import type { FlightPlanItem } from "@apollo/core";

interface FlightPlanProps {
	items: FlightPlanItem[];
	onToggle?: (id: string, done: boolean) => void;
	maxItems?: number;
}

export function FlightPlan({ items, onToggle, maxItems }: FlightPlanProps) {
	const displayed = maxItems != null ? items.slice(0, maxItems) : items;
	const remaining = maxItems != null ? items.length - displayed.length : 0;

	return (
		<ul className="space-y-1">
			{displayed.map((item) => (
				<li
					key={item.id}
					className={`flex items-start gap-2 text-xs font-mono cursor-pointer group ${
						item.done ? "text-gray/60" : "text-amber/80"
					}`}
					onClick={() => onToggle?.(item.id, !item.done)}
				>
					<span
						className={`mt-0.5 text-sm select-none transition-colors ${
							item.done ? "text-green" : "text-gray/50 group-hover:text-amber/50"
						}`}
					>
						{item.done ? "✓" : "○"}
					</span>
					<span className={item.done ? "line-through" : ""}>{item.content}</span>
				</li>
			))}
			{remaining > 0 && (
				<li className="text-xs text-gray/50 font-mono pl-5">
					+{remaining} more
				</li>
			)}
		</ul>
	);
}
