export interface RadioMessage {
	messageId: string;
	fromAstronautId: string;
	toAstronautId: string;
	content: string;
	timestamp: string;
	delivered: boolean;
}
