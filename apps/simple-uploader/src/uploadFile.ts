import { findLink_ } from "./findLink";
import { reserveQuota_ } from "./reserveQuota";

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MAX_TEXT_LENGTH = 255;
// Line breaks in a file name could forge lines in the notification, and text
// direction controls could disguise its extension
const UNSAFE_NAME_CHARACTER = /[\p{Cc}\u2028-\u202E\u2066-\u2069]/u;

type UploadSuccessResponse = {
	result: "done";
};

type UploadErrorResponse = {
	result: "error";
	error: "Invalid link." | "Limit reached." | "Request failed.";
};

type UploadResponse = UploadSuccessResponse | UploadErrorResponse;

// Visitors can call this through google.script.run with any arguments
function uploadFile(
	key: unknown,
	base64Data: unknown,
	fileName: unknown,
	mimeType: unknown,
): UploadResponse {
	try {
		const properties = PropertiesService.getScriptProperties().getProperties();
		const link = findLink_({ key, properties });

		if (link === null) {
			return { result: "error", error: "Invalid link." };
		}

		if (
			typeof base64Data !== "string" ||
			typeof fileName !== "string" ||
			typeof mimeType !== "string" ||
			!base64Data ||
			!fileName.trim() ||
			fileName.length > MAX_TEXT_LENGTH ||
			UNSAFE_NAME_CHARACTER.test(fileName) ||
			mimeType.length > MAX_TEXT_LENGTH
		) {
			throw new Error("Invalid parameter.");
		}

		const folderId = properties.UPLOAD_FOLDER_ID;
		const notifyEmail = properties.NOTIFY_EMAIL;

		if (!folderId || !notifyEmail) {
			throw new Error("Invalid script properties.");
		}

		const data = Utilities.base64Decode(base64Data);

		if (data.length > MAX_FILE_BYTES) {
			throw new Error("The file is too large.");
		}

		const folder = DriveApp.getFolderById(folderId);

		if (!reserveQuota_({ bytes: data.length })) {
			console.warn(`Daily limit reached: link='${link}'`);
			return { result: "error", error: "Limit reached." };
		}

		const file = folder.createFile(Utilities.newBlob(data, mimeType, fileName));

		// The file is saved, so an error here must not make the visitor send it again
		try {
			MailApp.sendEmail(
				notifyEmail,
				`ファイルが届きました（${link}）`,
				[
					`リンク: ${link}`,
					`ファイル名: ${fileName}`,
					`サイズ: ${(data.length / 1024 / 1024).toFixed(2)} MB`,
					`保存先: ${file.getUrl()}`,
					"",
					"心当たりのないファイルは開かないでください。",
				].join("\n"),
			);
		} catch (error) {
			console.error(error);
		}

		return { result: "done" };
	} catch (error) {
		// Log details only; error messages can expose internals such as file IDs
		console.error(error);
		return { result: "error", error: "Request failed." };
	}
}

export { uploadFile };
