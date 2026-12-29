import { findLink_ } from "./findLink";

function doGet(
	e: GoogleAppsScript.Events.DoGet,
): GoogleAppsScript.HTML.HtmlOutput {
	const properties = PropertiesService.getScriptProperties().getProperties();
	const link = findLink_({ key: e.parameter.k, properties });

	return HtmlService.createHtmlOutputFromFile(
		link === null ? "invalidLink" : "index",
	).setTitle("File Uploader");
}

export { doGet };
