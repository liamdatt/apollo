import type { AstronautSnapshot } from "@apollo/core";

type Listener = (astronauts: AstronautSnapshot[]) => void;

let state: AstronautSnapshot[] = [];
const listeners = new Set<Listener>();

export function setAstronauts(astronauts: AstronautSnapshot[]) {
	state = astronauts;
	for (const fn of listeners) fn(state);
}

export function getAstronauts(): AstronautSnapshot[] {
	return state;
}

export function subscribe(fn: Listener): () => void {
	listeners.add(fn);
	return () => listeners.delete(fn);
}
