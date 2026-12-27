import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { doGet } from "../../../apps/fetch-from-sheet/src/doGet";
import {
	setupContentService,
	setupPropertiesService,
	setupSpreadsheetApp,
} from "../../mocks";

const CONFIG_HEADER = [
	"expired",
	"type",
	"sheetId",
	"sheetName",
	"filterHeader",
	"retrieveHeaders",
];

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
						name: "config",
						data: [
							CONFIG_HEADER,
							["", "members", "data-id", "Members", "Team", "Name, Age"],
							["", "no-file", "secret-id", "Members", "Team", "Name"],
							["", "no-sheet", "data-id", "Missing", "Team", "Name"],
							["", "no-column", "data-id", "Members", "Missing", "Name"],
							["", "no-retrieve", "data-id", "Members", "Team", "Missing"],
						],
					},
				],
			},
			"data-id": {
				id: "data-id",
				sheets: [
					{
						name: "Members",
						data: [
							["Name", "Team", "Age"],
							["Alice", "red", 30],
							["Bob", "blue", 25],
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
		it("returns the selected cells of matching rows", () => {
			expect(request({ type: "members", value: "red" })).toEqual({
				result: "done",
				data: [["Alice", 30]],
			});
			expect(console.error).not.toHaveBeenCalled();
		});
	});

	describe("error handling", () => {
		it.each([
			["type is missing", { value: "red" }, "Invalid parameter."],
			["value is missing", { type: "members" }, "Invalid parameter."],
			[
				"the type is unknown",
				{ type: "unknown", value: "red" },
				"Specified type not found.",
			],
			[
				"the target spreadsheet cannot be opened",
				{ type: "no-file", value: "red" },
				"secret-id",
			],
			[
				"the target sheet is missing",
				{ type: "no-sheet", value: "red" },
				"Sheet not found.",
			],
			[
				"the filter column is missing",
				{ type: "no-column", value: "red" },
				"columnIndex -1 is out of bounds",
			],
			[
				"a column to retrieve is missing",
				{ type: "no-retrieve", value: "red" },
				"retrieveIndex -1 is out of bounds",
			],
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

		it("logs the cause and returns a generic error if the script property is missing", () => {
			setupPropertiesService();
			expect(request({ type: "members", value: "red" })).toEqual({
				result: "error",
				error: "Request failed.",
			});
			expect(console.error).toHaveBeenCalledWith(
				expect.objectContaining({ message: "Invalid script properties." }),
			);
		});
	});
});
