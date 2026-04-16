export function isOriginAllowed(
	origin: string,
	serverPort: number,
	allowRemoteAccess: boolean,
): boolean {
	if (allowRemoteAccess) return true;
	try {
		const url = new URL(origin);
		const host = url.hostname;
		return host === "localhost" || host === "127.0.0.1" || host === "::1";
	} catch {
		return false;
	}
}
