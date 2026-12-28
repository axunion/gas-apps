import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { doGet } from "../../../apps/post-to-sheet/src/doGet";
import {
	setupContentService,
	setupPropertiesService,
	setupSpreadsheetApp,
} from "../../mocks";

const request = (parameter: Record<string, string>) => {
	const output = doGet({
		parameter,
	} as unknown as GoogleAppsScript.Events.DoGet);
	expect(output.getMimeType()).toBe("JSON");
	return JSON.parse(output.getContent());
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.spyOn(console, "error").mockImplementation(() => {});
	setupContentService();
	setupPropertiesService({ SPREADSHEET_ID_CONFIG: "config-id" });
	setupSpreadsheetApp({
		spreadsheets: {
			"config-id": {
				id: "config-id",
				sheets: [
					{
						name: "list",
						data: [
							["expired", "type", "fileId", "sheetName"],
							[false, "open", "data-id", "Answers"],
							["", "blank", "data-id", "Answers"],
							[true, "closed", "data-id", "Answers"],
							["TRUE", "closed-text", "data-id", "Answers"],
						],
					},
				],
			},
		},
	});
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe("doGet", () => {
	describe("successful requests", () => {
		it.each([
			["open", false],
			["blank", false],
			["closed", true],
			["closed-text", true],
		])("returns whether the form has expired (%s)", (type, expired) => {
			expect(request({ type })).toEqual({ result: "done", expired });
			expect(console.error).not.toHaveBeenCalled();
		});
	});

	describe("error handling", () => {
		it.each([
			["type is missing", {}, "Invalid parameter."],
			["the type is unknown", { type: "unknown" }, "Config not found"],
			["the type matches only the header", { type: "type" }, "Config not found"],
		])(
			"logs the cause and returns a generic error if %s",
			(_, parameter, cause) => {
				expect(request(parameter as Record<string, string>)).toEqual({
					result: "error",
					error: "Request failed.",
				});
				expect(console.error).toHaveBeenCalledWith(
					expect.objectContaining({ message: expect.stringContaining(cause) }),
				);
			},
		);

		it("logs the cause and returns a generic error if the list sheet is missing", () => {
			setupSpreadsheetApp({
				spreadsheets: { "config-id": { id: "config-id", sheets: [] } },
			});
			expect(request({ type: "open" })).toEqual({
				result: "error",
				error: "Request failed.",
			});
			expect(console.error).toHaveBeenCalledWith(
				expect.objectContaining({ message: "Config sheet not found." }),
			);
		});

		it("logs the cause and returns a generic error if the script property is missing", () => {
			setupPropertiesService();
			expect(request({ type: "open" })).toEqual({
				result: "error",
				error: "Request failed.",
			});
			expect(console.error).toHaveBeenCalledWith(
				expect.objectContaining({ message: "Invalid script properties." }),
			);
		});
	});
});
