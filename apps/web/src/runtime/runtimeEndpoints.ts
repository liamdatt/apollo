const API_ORIGIN = import.meta.env.VITE_APOLLO_API_ORIGIN ?? "";

export const endpoints = {
	missions: () => `${API_ORIGIN}/api/missions`,
	mission: (id: string) => `${API_ORIGIN}/api/missions/${id}`,
	missionLaunch: (id: string) => `${API_ORIGIN}/api/missions/${id}/launch`,
	missionSwarm: (id: string) => `${API_ORIGIN}/api/missions/${id}/swarm`,
	missionCrewDeploy: (id: string) => `${API_ORIGIN}/api/missions/${id}/crew-deploy`,
	missionBriefing: (id: string) => `${API_ORIGIN}/api/missions/${id}/briefing`,
	missionFlightPlan: (id: string) => `${API_ORIGIN}/api/missions/${id}/flight-plan`,
	astronauts: () => `${API_ORIGIN}/api/astronauts`,
	astronaut: (id: string) => `${API_ORIGIN}/api/astronauts/${id}`,
	astronautWs: (id: string) => {
		const wsOrigin = API_ORIGIN.replace(/^http/, "ws") || `ws://${location.host}`;
		return `${wsOrigin}/api/astronauts/${id}/ws`;
	},
	commsSend: () => `${API_ORIGIN}/api/comms/send`,
	commsQueue: (id: string) => `${API_ORIGIN}/api/comms/${id}`,
	gitStatus: (missionId: string) => `${API_ORIGIN}/api/git/${missionId}/status`,
	flightLogs: () => `${API_ORIGIN}/api/flight-logs`,
	flightLogSearch: (q: string) => `${API_ORIGIN}/api/flight-logs/search?q=${encodeURIComponent(q)}`,
	flightLog: (id: string) => `${API_ORIGIN}/api/flight-logs/${id}`,
	health: () => `${API_ORIGIN}/api/health`,
	projects: () => `${API_ORIGIN}/api/projects`,
	projectsActive: () => `${API_ORIGIN}/api/projects/active`,
	projectsRegister: () => `${API_ORIGIN}/api/projects/register`,
	projectsSwitch: () => `${API_ORIGIN}/api/projects/switch`,
	fsListDirs: (path?: string) => `${API_ORIGIN}/api/fs/list-dirs${path ? `?path=${encodeURIComponent(path)}` : ""}`,
};
