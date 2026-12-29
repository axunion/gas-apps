import { vi } from "vitest";

const createMockMailApp = () => ({
	sendEmail: vi.fn((_recipient: string, _subject: string, _body: string) => {}),
});

export let mockMailApp: ReturnType<typeof createMockMailApp>;

/** Inject a minimal MailApp mock into globalThis (sendEmail only). */
export const setupMailApp = () => {
	mockMailApp = createMockMailApp();
	(globalThis as unknown as { MailApp: object }).MailApp = mockMailApp;
};
