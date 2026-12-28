import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { doPost } from "../../../apps/post-to-sheet/src/doPost";
import {
	mockFetchHttpError,
	mockFetchSuccess,
	setupContentService,
	setupPropertiesService,
	setupSpreadsheetApp,
	setupUrlFetchApp,
} from "../../mocks";

const NOW = new Date("2026-01-02T03:04:05Z");
const HEADER = ["Date", "Name", "Phone", "Message"];
const VALID = {
	type: "contact",
	recaptchaToken: "token",
	// Not in the configured order
	message: "Hello",
	phone: "123",
	name: "Alice",
};

const send = (contents: string) => {
	const output = doPost({
		postData: { contents },
	} as unknown as GoogleAppsScript.Events.DoPost);
	expect(output.getMimeType()).toBe("JSON");
	return JSON.parse(output.getContent());
};
const request = (body: unknown) => send(JSON.stringify(body));

const setup = () => {
	const answers = { name: "Answers", data: [HEADER] as unknown[][] };
	const fields = [
		["Name", "Maxlength", "Required"],
		["name", 10, true],
		["phone", 20, false],
		["", "", false],
		["message", 20, false],
	];
	setupSpreadsheetApp({
		spreadsheets: {
			"config-id": {
				id: "config-id",
				sheets: [
					{
						name: "list",
						data: [
							["expired", "type", "fileId", "sheetName"],
							[false, "contact", "data-id", "Answers"],
							[true, "closed", "data-id", "Answers"],
							[false, "no-fields", "data-id", "Answers"],
							[false, "no-file", "secret-id", "Answers"],
							[false, "no-sheet", "data-id", "Missing"],
							[false, "no-limit", "data-id", "Answers"],
							[false, "zero-limit", "data-id", "Answers"],
							[false, "header-only", "data-id", "Answers"],
							[false, 2026, "data-id", "Answers"],
						],
					},
					{ name: "contact", data: fields },
					{ name: "closed", data: fields },
					{ name: "header-only", data: [["Name", "Maxlength", "Required"]] },
					{ name: "2026", data: fields },
					{ name: "no-file", data: fields },
					{ name: "no-sheet", data: fields },
					{
						name: "no-limit",
						data: [
							["Name", "Maxlength", "Required"],
							["name", "", true],
						],
					},
					{
						name: "zero-limit",
						data: [
							["Name", "Maxlength", "Required"],
							["name", 0, true],
						],
					},
				],
			},
			"data-id": { id: "data-id", sheets: [answers as never] },
		},
	});
	return answers;
};

const expectFailure = (response: unknown, cause: string) => {
	expect(response).toEqual({ result: "error", error: "Request failed." });
	expect(console.error).toHaveBeenCalledWith(
		expect.objectContaining({ message: expect.stringContaining(cause) }),
	);
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.useFakeTimers({ now: NOW });
	vi.spyOn(console, "error").mockImplementation(() => {});
	setupContentService();
	setupPropertiesService({
		SPREADSHEET_ID_CONFIG: "config-id",
		RECAPTCHA_SECRET: "secret",
	});
	setupUrlFetchApp();
	mockFetchSuccess({ success: true, score: 0.9, action: "submit" });
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe("doPost", () => {
	describe("successful requests", () => {
		it("appends the date and the configured fields in order", () => {
			const answers = setup();
			expect(request({ ...VALID, extra: "ignored" })).toEqual({
				result: "done",
			});
			expect(answers.data).toEqual([HEADER, [NOW, "Alice", "123", "Hello"]]);
			expect(console.error).not.toHaveBeenCalled();
		});

		it.each([undefined, null, "", []])(
			"writes an empty value for a missing optional field (%j)",
			(phone) => {
				const answers = setup();
				expect(request({ ...VALID, phone })).toEqual({ result: "done" });
				expect(answers.data[1]).toEqual([NOW, "Alice", "", "Hello"]);
			},
		);

		it("accepts a type that Sheets stores as a number", () => {
			const answers = setup();
			expect(request({ ...VALID, type: "2026" })).toEqual({ result: "done" });
			expect(answers.data[1]).toEqual([NOW, "Alice", "123", "Hello"]);
		});

		it("joins array values", () => {
			const answers = setup();
			expect(request({ ...VALID, message: ["a", "b"] })).toEqual({
				result: "done",
			});
			expect(answers.data[1]).toEqual([NOW, "Alice", "123", "a,b"]);
		});

		it("writes formula-like values as plain text", () => {
			const answers = setup();
			expect(
				request({ ...VALID, phone: "+81 90", message: '=IMPORTDATA("x")' }),
			).toEqual({ result: "done" });
			expect(answers.data[1]).toEqual([
				NOW,
				"Alice",
				"+81 90",
				'=IMPORTDATA("x")',
			]);
		});

		it.each(["=1", "+1", "-1", "@a", " =1", "09012345678", "0012"])(
			"prefixes %j with an apostrophe",
			(message) => {
				setup();
				request({ ...VALID, message });
				const sheet = SpreadsheetApp.openById("data-id").getSheetByName(
					"Answers",
				);
				expect(sheet?.appendRow).toHaveBeenCalledWith([
					NOW,
					"Alice",
					"123",
					`'${message}`,
				]);
			},
		);
	});

	describe("error handling", () => {
		it.each([
			["type is missing", { type: undefined }, "Invalid parameter."],
			["the token is missing", { recaptchaToken: "" }, "Invalid parameter."],
			["the type is unknown", { type: "unknown" }, "Config not found"],
			["the form has expired", { type: "closed" }, "expired"],
			["the field sheet is missing", { type: "no-fields" }, "Field sheet"],
			["no fields are configured", { type: "header-only" }, "No fields"],
			["a required field is missing", { name: "" }, '"name" is required'],
			["a field is too long", { name: "a".repeat(11) }, "too long"],
			["a field has no length limit set", { type: "no-limit" }, "too long"],
			["a field has a length limit of 0", { type: "zero-limit" }, "too long"],
			["a field is not a string", { message: 1 }, "invalid type"],
			["the target file cannot be opened", { type: "no-file" }, "secret-id"],
			["the target sheet is missing", { type: "no-sheet" }, "Sheet not found."],
		])("writes nothing and hides the cause if %s", (_, override, cause) => {
			const answers = setup();
			expectFailure(request({ ...VALID, ...override }), cause);
			expect(answers.data).toEqual([HEADER]);
		});

		it.each([
			["is rejected", { success: false }, "verification failed"],
			["has a low score", { score: 0.4 }, "below threshold"],
			["is for another action", { action: "login" }, "does not match"],
		])("writes nothing if the reCAPTCHA token %s", (_, override, cause) => {
			const answers = setup();
			mockFetchSuccess({
				success: true,
				score: 0.9,
				action: "submit",
				...override,
			});
			expectFailure(request(VALID), cause);
			expect(answers.data).toEqual([HEADER]);
		});

		it("writes nothing if the reCAPTCHA API fails", () => {
			const answers = setup();
			mockFetchHttpError(500, "down");
			expectFailure(request(VALID), "HTTP 500");
			expect(answers.data).toEqual([HEADER]);
		});

		it("returns a generic error if the body is not JSON", () => {
			const answers = setup();
			expectFailure(send("not json"), "JSON");
			expect(answers.data).toEqual([HEADER]);
		});

		it.each(["SPREADSHEET_ID_CONFIG", "RECAPTCHA_SECRET"])(
			"returns a generic error if only %s is set",
			(name) => {
				const answers = setup();
				setupPropertiesService({ [name]: "value" });
				expectFailure(request(VALID), "Invalid script properties.");
				expect(answers.data).toEqual([HEADER]);
			},
		);
	});
});
