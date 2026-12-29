function doGet(): GoogleAppsScript.HTML.HtmlOutput {
	return HtmlService.createHtmlOutputFromFile("index").setTitle(
		"File Uploader",
	);
}

export { doGet };
