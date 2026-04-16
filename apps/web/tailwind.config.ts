import type { Config } from "tailwindcss";

export default {
	content: ["./index.html", "./src/**/*.{ts,tsx}"],
	theme: {
		extend: {
			colors: {
				"bg-deep": "#0a0e17",
				"bg-surface": "#0c1222",
				amber: "#f59e0b",
				green: "#22c55e",
				blue: "#3b82f6",
				purple: "#a855f7",
				red: "#ef4444",
				gray: "#6b7280",
			},
			fontFamily: {
				mono: ["JetBrains Mono", "Courier New", "monospace"],
			},
		},
	},
	plugins: [],
} satisfies Config;
