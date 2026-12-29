import { vi } from "vitest";

const createMockHtmlService = () => ({
	createHtmlOutputFromFile: vi.fn((_fileName: string) => {
		const output = { setTitle: (_title: string) => output };
		return output;
	}),
});

export let mockHtmlService: ReturnType<typeof createMockHtmlService>;

/** Inject a minimal HtmlService mock into globalThis (createHtmlOutputFromFile with setTitle only). */
export const setupHtmlService = () => {
	mockHtmlService = createMockHtmlService();
	(globalThis as unknown as { HtmlService: object }).HtmlService =
		mockHtmlService;
};
