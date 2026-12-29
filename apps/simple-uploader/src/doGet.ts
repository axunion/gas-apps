import { findLink_ } from "./findLink";

function doGet(
	e: GoogleAppsScript.Events.DoGet,
): GoogleAppsScript.HTML.HtmlOutput {
	const properties = PropertiesService.getScriptProperties().getProperties();
	const link = findLink_({ key: e.parameter.k, properties });

	// GAS ignores the viewport tag written in the HTML files
	return HtmlService.createHtmlOutputFromFile(
		link === null ? "invalidLink" : "index",
	)
		.setTitle("File Uploader")
		.addMetaTag("viewport", "width=device-width, initial-scale=1");
}

export { doGet };
