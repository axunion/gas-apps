type ConfigEntry = {
	expired: boolean;
	fileId: string;
	sheetName: string;
};

type FieldConfig = {
	name: string;
	maxlength: number;
	required: boolean;
};

function _getConfig(): void {
	const properties = PropertiesService.getScriptProperties().getProperties();
	const configSheetId = properties.SPREADSHEET_ID_CONFIG;

	if (!configSheetId) {
		throw new Error("Invalid script properties.");
	}

	const type = "";
	console.log(getConfigEntry(configSheetId, type));
	console.log(getFieldConfigs(configSheetId, type));
}

/** Finds the row of the "list" sheet for the given type. */
function getConfigEntry(configSheetId: string, type: string): ConfigEntry {
	const ss = SpreadsheetApp.openById(configSheetId);
	const sheet = ss.getSheetByName("list");

	if (!sheet) {
		throw new Error("Config sheet not found.");
	}

	const data = sheet.getDataRange().getValues();
	const item = data.slice(1).find((row) => row[1] === type);

	if (!item) {
		throw new Error(`Config not found: type='${type}'`);
	}

	return {
		// Any value other than an unchecked checkbox or a blank closes the form
		expired: Boolean(item[0]),
		fileId: String(item[2]).trim(),
		sheetName: String(item[3]).trim(),
	};
}

/** Reads the field definitions from the sheet named after the type. */
function getFieldConfigs(configSheetId: string, type: string): FieldConfig[] {
	const ss = SpreadsheetApp.openById(configSheetId);
	const sheet = ss.getSheetByName(type);

	if (!sheet) {
		throw new Error(`Field sheet not found: type='${type}'`);
	}

	return sheet
		.getDataRange()
		.getValues()
		.slice(1)
		.map((row) => ({
			name: String(row[0]).trim(),
			maxlength: Number.parseInt(String(row[1]), 10) || 0,
			required: String(row[2]).trim().toLowerCase() === "true",
		}))
		.filter(({ name }) => name !== "");
}

export { _getConfig, getConfigEntry, getFieldConfigs };
