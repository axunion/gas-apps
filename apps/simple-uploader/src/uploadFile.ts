type UploadSuccessResponse = {
	result: "done";
};

type UploadErrorResponse = {
	result: "error";
	error: string;
};

type UploadResponse = UploadSuccessResponse | UploadErrorResponse;

// Visitors can call this through google.script.run with any arguments
function uploadFile(
	base64Data: unknown,
	fileName: unknown,
	mimeType: unknown,
): UploadResponse {
	try {
		if (
			typeof base64Data !== "string" ||
			typeof fileName !== "string" ||
			typeof mimeType !== "string" ||
			!base64Data ||
			!fileName.trim()
		) {
			throw new Error("Invalid parameter.");
		}

		const properties = PropertiesService.getScriptProperties().getProperties();
		const folderId = properties.UPLOAD_FOLDER_ID;

		if (!folderId) {
			throw new Error("Invalid script properties.");
		}

		const blob = Utilities.newBlob(
			Utilities.base64Decode(base64Data),
			mimeType,
			fileName,
		);
		DriveApp.getFolderById(folderId).createFile(blob);

		return { result: "done" };
	} catch (error) {
		// Log details only; error messages can expose internals such as file IDs
		console.error(error);
		return { result: "error", error: "Request failed." };
	}
}

export { uploadFile };
