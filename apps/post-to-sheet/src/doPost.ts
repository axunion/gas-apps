import { validateParameters_ } from "#lib/validateParameters";
import { verifyRecaptcha_ } from "#lib/verifyRecaptcha";
import { getConfigEntry, getFieldConfigs } from "./getConfig";

type PostSuccessResponse = {
	result: "done";
};

type PostErrorResponse = {
	result: "error";
	error: string;
};

type PostResponse = PostSuccessResponse | PostErrorResponse;

// The action that the form passes to grecaptcha.execute
const RECAPTCHA_ACTION = "submit";

function _doPost() {
	const e = {
		postData: { contents: JSON.stringify({ type: "", recaptchaToken: "" }) },
	};
	const result = doPost(e as unknown as GoogleAppsScript.Events.DoPost);
	console.log(result.getContent());
}

function doPost(
	e: GoogleAppsScript.Events.DoPost,
): GoogleAppsScript.Content.TextOutput {
	let response: PostResponse = { result: "done" };

	try {
		const date = new Date();
		const parameter = JSON.parse(e.postData.contents);
		const type = parameter.type;
		const token = parameter.recaptchaToken;

		if (!type || !token) {
			throw new Error("Invalid parameter.");
		}

		const properties = PropertiesService.getScriptProperties().getProperties();
		const secret = properties.RECAPTCHA_SECRET;
		const configSheetId = properties.SPREADSHEET_ID_CONFIG;

		if (!secret || !configSheetId) {
			throw new Error("Invalid script properties.");
		}

		const config = getConfigEntry(configSheetId, type);

		if (config.expired) {
			throw new Error("The form has expired.");
		}

		// Validate one field at a time: validateParameters_ omits empty optional
		// fields, which would shift the columns after them
		const values = getFieldConfigs(configSheetId, type).map((field) => {
			const [value = ""] = validateParameters_({
				inputValues: parameter,
				acceptedRows: [field],
			});
			// Keep Sheets from evaluating the value as a formula, or from dropping the
			// leading zeros of digits such as phone numbers
			return /^\s*(?:[=+\-@]|0\d+\s*$)/.test(value) ? `'${value}` : value;
		});

		verifyRecaptcha_({ secret, token, expectedAction: RECAPTCHA_ACTION });

		const ss = SpreadsheetApp.openById(config.fileId);
		const sheet = ss.getSheetByName(config.sheetName);

		if (!sheet) {
			throw new Error("Sheet not found.");
		}

		sheet.appendRow([date, ...values]);
	} catch (error) {
		// Log details only; error messages can expose internals such as file IDs
		console.error(error);
		response = { result: "error", error: "Request failed." };
	}

	return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(
		ContentService.MimeType.JSON,
	);
}

export { _doPost, doPost };
