import { filter_ } from "#lib/filter";
import { getIndexes_ } from "#lib/getIndexes";
import { getConfig } from "./getConfig";

type GetSuccessResponse = {
	result: "done";
	data: ReturnType<typeof filter_>;
};

type GetErrorResponse = {
	result: "error";
	error: string;
};

type GetResponse = GetSuccessResponse | GetErrorResponse;

function _doGet() {
	const e = { parameter: { type: "", value: "" } };
	const result = doGet(e as unknown as GoogleAppsScript.Events.DoGet);
	console.log(result.getContent());
}

function doGet(
	e: GoogleAppsScript.Events.DoGet,
): GoogleAppsScript.Content.TextOutput {
	let response: GetResponse;

	try {
		const type = e.parameter.type;
		const value = e.parameter.value;

		if (!type || !value) {
			throw new Error("Invalid parameter.");
		}

		const properties = PropertiesService.getScriptProperties().getProperties();
		const configSheetId = properties.SPREADSHEET_ID_CONFIG;

		if (!configSheetId) {
			throw new Error("Invalid script properties.");
		}

		const config = getConfig(configSheetId, type);
		const ss = SpreadsheetApp.openById(config.sheetId);
		const sheet = ss.getSheetByName(config.sheetName);

		if (!sheet) {
			throw new Error("Sheet not found.");
		}

		const sheetData = sheet.getDataRange().getValues();
		const [row] = sheetData;

		if (!row) {
			throw new Error("Sheet is empty.");
		}

		response = {
			result: "done",
			data: filter_({
				rows: sheetData.slice(1),
				columnIndex:
					getIndexes_({ row, names: [config.filterHeader] })[0] ?? -1,
				filterValue: value,
				retrieveIndexes: getIndexes_({ row, names: config.retrieveHeaders }),
			}),
		};
	} catch (error) {
		// Log details only; error messages can expose internals such as file IDs
		console.error(error);
		response = { result: "error", error: "Request failed." };
	}

	return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(
		ContentService.MimeType.JSON,
	);
}

export { _doGet, doGet };
