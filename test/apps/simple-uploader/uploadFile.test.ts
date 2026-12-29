import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uploadFile } from "../../../apps/simple-uploader/src/uploadFile";
import {
	mockDriveApp,
	setupDriveApp,
	setupPropertiesService,
	setupUtilities,
} from "../../mocks";

const DATA = Buffer.from("hello").toString("base64");

beforeEach(() => {
	vi.clearAllMocks();
	vi.spyOn(console, "error").mockImplementation(() => {});
	setupUtilities();
	setupPropertiesService({ UPLOAD_FOLDER_ID: "folder-id" });
	setupDriveApp({
		folders: { "folder-id": { id: "folder-id", name: "Uploads" } },
	});
});

afterEach(() => {
	vi.restoreAllMocks();
});

const expectFailure = (response: unknown, cause: string) => {
	expect(response).toEqual({ result: "error", error: "Request failed." });
	expect(console.error).toHaveBeenCalledWith(
		expect.objectContaining({ message: expect.stringContaining(cause) }),
	);
};

describe("uploadFile", () => {
	describe("validation", () => {
		it.each([
			["the data is empty", "", "a.txt", "text/plain"],
			["the file name is empty", DATA, "", "text/plain"],
			["the file name is blank", DATA, "  ", "text/plain"],
			["the data is not a string", [104, 105], "a.txt", "text/plain"],
			["the file name is not a string", DATA, { name: "a.txt" }, "text/plain"],
			["the arguments are missing", undefined, undefined, undefined],
			["the type is not a string", DATA, "a.txt", { type: "text/plain" }],
			["the type is missing", DATA, "a.txt", undefined],
		])("saves nothing if %s", (_, data, name, mimeType) => {
			expectFailure(uploadFile(data, name, mimeType), "Invalid parameter.");
			expect(mockDriveApp.getFolderById).not.toHaveBeenCalled();
		});
	});

	describe("successful uploads", () => {
		// Browsers report an empty type for unknown extensions
		it.each(["text/plain", ""])(
			"saves the file to the configured folder (type: '%s')",
			(mimeType) => {
				expect(uploadFile(DATA, "a.txt", mimeType)).toEqual({ result: "done" });

				expect(mockDriveApp.getFolderById).toHaveBeenCalledWith("folder-id");
				const folder = mockDriveApp.getFolderById.mock.results[0]?.value;
				expect(folder.createFile).toHaveBeenCalledTimes(1);
				const blob = folder.createFile.mock.calls[0][0];
				expect(Buffer.from(blob.getBytes()).toString()).toBe("hello");
				expect(blob.getName()).toBe("a.txt");
				expect(blob.getContentType()).toBe(mimeType);
			},
		);
	});

	describe("error handling", () => {
		it("logs the cause and returns a generic error if the script property is missing", () => {
			setupPropertiesService();
			expectFailure(
				uploadFile(DATA, "a.txt", "text/plain"),
				"Invalid script properties.",
			);
		});

		it("logs the cause and returns a generic error if the folder is not found", () => {
			setupDriveApp();
			expectFailure(
				uploadFile(DATA, "a.txt", "text/plain"),
				"Folder not found: folder-id",
			);
		});
	});
});
