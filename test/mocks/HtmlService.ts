import { vi } from "vitest";

export const mockAddMetaTag = vi.fn(
	(_name: string, _content: string): unknown => undefined,
);

const createMockHtmlService = () => ({
	createHtmlOutputFromFile: vi.fn((_fileName: string) => {
		const output = {
			setTitle: (_title: string) => output,
			addMetaTag: mockAddMetaTag,
		};
		mockAddMetaTag.mockReturnValue(output);
		return output;
	}),
});

export let mockHtmlService: ReturnType<typeof createMockHtmlService>;

/** Inject a minimal HtmlService mock into globalThis (createHtmlOutputFromFile with setTitle and addMetaTag only). */
export const setupHtmlService = () => {
	mockHtmlService = createMockHtmlService();
	(globalThis as unknown as { HtmlService: object }).HtmlService =
		mockHtmlService;
};
