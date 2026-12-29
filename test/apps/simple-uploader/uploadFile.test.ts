import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uploadFile } from "../../../apps/simple-uploader/src/uploadFile";
import {
	mockDriveApp,
	mockLock,
	mockMailApp,
	setupDriveApp,
	setupLockService,
	setupMailApp,
	setupPropertiesService,
	setupUtilities,
} from "../../mocks";

const KEY = "0123456789abcdef";
const DATA = Buffer.from("hello").toString("base64");
const MB = 1024 * 1024;

const properties = (extra: Record<string, string> = {}) => ({
	UPLOAD_FOLDER_ID: "folder-id",
	NOTIFY_EMAIL: "owner@example.com",
	LINK_TANAKA: `${KEY},2027-01-31`,
	...extra,
});

const usage = (files: number, bytes: number, date = "2027-01-10") => ({
	USAGE: JSON.stringify({ date, files, bytes }),
});

const upload = () => uploadFile(KEY, DATA, "a.txt", "text/plain");

const savedBlobs = () =>
	mockDriveApp.getFolderById.mock.results.flatMap(({ type, value }) =>
		type === "return"
			? value.createFile.mock.calls.map(([blob]: [unknown]) => blob)
			: [],
	);

const expectFailure = (response: unknown, cause: string) => {
	expect(response).toEqual({ result: "error", error: "Request failed." });
	expect(console.error).toHaveBeenCalledWith(
		expect.objectContaining({ message: expect.stringContaining(cause) }),
	);
	expect(savedBlobs()).toEqual([]);
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.useFakeTimers();
	vi.setSystemTime("2027-01-10T12:00:00+09:00");
	vi.spyOn(console, "error").mockImplementation(() => {});
	vi.spyOn(console, "warn").mockImplementation(() => {});
	setupUtilities();
	setupLockService();
	setupMailApp();
	setupPropertiesService(properties());
	setupDriveApp({
		folders: { "folder-id": { id: "folder-id", name: "Uploads" } },
	});
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe("uploadFile", () => {
	describe("validation", () => {
		it.each([
			["unknown", "fedcba9876543210"],
			["missing", undefined],
			["not a string", [KEY]],
		])("saves nothing if the key is %s", (_, key) => {
			expect(uploadFile(key, DATA, "a.txt", "text/plain")).toEqual({
				result: "error",
				error: "Invalid link.",
			});
			expect(savedBlobs()).toEqual([]);
		});

		it("saves nothing if the link expired after the page was opened", () => {
			vi.setSystemTime("2027-02-01T00:00:00+09:00");
			expect(upload()).toEqual({ result: "error", error: "Invalid link." });
			expect(savedBlobs()).toEqual([]);
		});

		it.each([
			["the data is empty", "", "a.txt", "text/plain"],
			["the file name is empty", DATA, "", "text/plain"],
			["the file name is blank", DATA, "  ", "text/plain"],
			["the data is not a string", [104, 105], "a.txt", "text/plain"],
			["the file name is not a string", DATA, { name: "a.txt" }, "text/plain"],
			["the type is not a string", DATA, "a.txt", { type: "text/plain" }],
			["the type is missing", DATA, "a.txt", undefined],
			["the file name has a line break", DATA, "a\n保存先: x", "text/plain"],
			[
				"the file name hides its extension",
				DATA,
				"a\u202Efdp.exe",
				"text/plain",
			],
			["the file name is too long", DATA, "a".repeat(256), "text/plain"],
			["the type is too long", DATA, "a.txt", "a".repeat(256)],
		])("saves nothing if %s", (_, data, name, mimeType) => {
			expectFailure(
				uploadFile(KEY, data, name, mimeType),
				"Invalid parameter.",
			);
		});

		it("saves nothing if the file is over 50 MB", () => {
			vi.spyOn(Utilities, "base64Decode").mockReturnValue(
				new Int8Array(50 * MB + 1) as unknown as number[],
			);
			expectFailure(upload(), "The file is too large.");
		});
	});

	describe("successful uploads", () => {
		// Browsers report an empty type for unknown extensions
		it.each(["text/plain", ""])(
			"saves the file to the configured folder (type: '%s')",
			(mimeType) => {
				expect(uploadFile(KEY, DATA, "a.txt", mimeType)).toEqual({
					result: "done",
				});

				expect(mockDriveApp.getFolderById).toHaveBeenCalledWith("folder-id");
				const [blob, ...others] = savedBlobs();
				expect(others).toEqual([]);
				expect(Buffer.from(blob.getBytes()).toString()).toBe("hello");
				expect(blob.getName()).toBe("a.txt");
				expect(blob.getContentType()).toBe(mimeType);
			},
		);

		it("notifies the owner with the link name, file name, and location", () => {
			upload();
			expect(mockMailApp.sendEmail).toHaveBeenCalledTimes(1);
			const [to, subject, body] = mockMailApp.sendEmail.mock.calls[0] ?? [];
			expect(to).toBe("owner@example.com");
			expect(subject).toContain("TANAKA");
			expect(body).toContain("a.txt");
			expect(body).toContain("https://drive.google.com/file/d/new-file-id/");
		});

		it("still succeeds and logs the cause if the notification fails", () => {
			mockMailApp.sendEmail.mockImplementation(() => {
				throw new Error("Mail quota exceeded");
			});
			expect(upload()).toEqual({ result: "done" });
			expect(console.error).toHaveBeenCalledWith(
				expect.objectContaining({ message: "Mail quota exceeded" }),
			);
		});
	});

	describe("daily limits", () => {
		it("accepts 12 files a day, and more on the next day in Japan", () => {
			for (let i = 0; i < 12; i++) expect(upload().result).toBe("done");

			vi.setSystemTime("2027-01-10T23:59:59+09:00");
			expect(upload()).toEqual({ result: "error", error: "Limit reached." });
			expect(savedBlobs()).toHaveLength(12);
			expect(mockMailApp.sendEmail).toHaveBeenCalledTimes(12);

			vi.setSystemTime("2027-01-11T00:00:00+09:00");
			expect(upload().result).toBe("done");
		});

		it("accepts files up to 500 MB in total", () => {
			setupPropertiesService(properties(usage(1, 500 * MB - 5)));
			expect(upload().result).toBe("done");
			expect(upload()).toEqual({ result: "error", error: "Limit reached." });
			expect(savedBlobs()).toHaveLength(1);
		});

		it("shares the limits between links", () => {
			const otherKey = "fedcba9876543210";
			setupPropertiesService(
				properties({ ...usage(11, 0), LINK_SATO: `${otherKey},2027-01-31` }),
			);
			expect(upload().result).toBe("done");
			expect(uploadFile(otherKey, DATA, "a.txt", "text/plain")).toEqual({
				result: "error",
				error: "Limit reached.",
			});
		});

		it("does not count a rejected file", () => {
			setupPropertiesService(properties(usage(1, 500 * MB - 5)));
			const large = Buffer.from("too large").toString("base64");
			expect(uploadFile(KEY, large, "a.txt", "text/plain")).toEqual({
				result: "error",
				error: "Limit reached.",
			});
			expect(upload().result).toBe("done");
		});

		it("counts a file that fails while saving", () => {
			setupPropertiesService(properties(usage(11, 0)));
			mockDriveApp.getFolderById.mockReturnValueOnce({
				createFile: () => {
					throw new Error("Drive is full");
				},
			} as unknown as GoogleAppsScript.Drive.Folder);
			expect(upload()).toEqual({ result: "error", error: "Request failed." });
			expect(upload()).toEqual({ result: "error", error: "Limit reached." });
		});

		it("saves nothing if the lock is not available", () => {
			mockLock.waitLock.mockImplementation(() => {
				throw new Error("Lock timeout");
			});
			expectFailure(upload(), "Lock timeout");
		});

		it("releases the lock even if the stored usage is broken", () => {
			setupPropertiesService(properties({ USAGE: "{" }));
			expectFailure(upload(), "JSON");
			expect(mockLock.releaseLock).toHaveBeenCalledTimes(1);
		});
	});

	describe("error handling", () => {
		it.each(["UPLOAD_FOLDER_ID", "NOTIFY_EMAIL"])(
			"logs the cause and returns a generic error if %s is missing",
			(name) => {
				setupPropertiesService(properties({ [name]: "" }));
				expectFailure(upload(), "Invalid script properties.");
			},
		);

		it("logs the cause and returns a generic error if the folder is not found", () => {
			setupDriveApp();
			expectFailure(upload(), "Folder not found: folder-id");
		});
	});
});
