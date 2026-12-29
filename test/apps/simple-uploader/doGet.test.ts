import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { doGet } from "../../../apps/simple-uploader/src/doGet";
import {
	mockAddMetaTag,
	mockHtmlService,
	setupHtmlService,
	setupPropertiesService,
	setupUtilities,
} from "../../mocks";

const KEY = "0123456789abcdef";

const servedPage = (parameter: Record<string, string>) => {
	doGet({ parameter } as unknown as GoogleAppsScript.Events.DoGet);
	return mockHtmlService.createHtmlOutputFromFile.mock.calls[0]?.[0];
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.useFakeTimers();
	vi.spyOn(console, "warn").mockImplementation(() => {});
	setupUtilities();
	setupHtmlService();
	setupPropertiesService({
		UPLOAD_FOLDER_ID: "folder-id-long-enough",
		LINK_TANAKA: `${KEY},2027-01-31`,
		LINK_SHORT: "short,2027-01-31",
		LINK_NO_DATE: "abcdef0123456789",
		LINK_BAD_DATE: "badbadbadbadbad0,2027-13-01",
	});
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe("doGet", () => {
	it("serves the uploader until the end of the last valid day in Japan", () => {
		vi.setSystemTime("2027-01-31T23:59:59+09:00");
		expect(servedPage({ k: KEY })).toBe("index");
	});

	it("rejects the link from the next day in Japan", () => {
		vi.setSystemTime("2027-02-01T00:00:00+09:00");
		expect(servedPage({ k: KEY })).toBe("invalidLink");
	});

	it.each([
		["is missing", {}],
		["is empty", { k: "" }],
		["is unknown", { k: "fedcba9876543210" }],
		["is too short in the settings", { k: "short" }],
		["has no expiry in the settings", { k: "abcdef0123456789" }],
		["has an impossible expiry", { k: "badbadbadbadbad0" }],
		["matches another property", { k: "folder-id-long-enough" }],
	])("rejects the link if the key %s", (_, parameter) => {
		vi.setSystemTime("2027-01-01T12:00:00+09:00");
		expect(servedPage(parameter as Record<string, string>)).toBe("invalidLink");
	});

	it.each([KEY, "unknown"])("fits the page to phone screens (key: %s)", (k) => {
		vi.setSystemTime("2027-01-01T12:00:00+09:00");
		servedPage({ k });
		expect(mockAddMetaTag).toHaveBeenCalledWith(
			"viewport",
			"width=device-width, initial-scale=1",
		);
	});

	it("warns the owner about malformed links without logging their keys", () => {
		vi.setSystemTime("2027-01-01T12:00:00+09:00");
		servedPage({});
		const warnings = vi.mocked(console.warn).mock.calls.join("\n");
		expect(warnings).toContain("LINK_NO_DATE is ignored");
		expect(warnings).not.toContain("abcdef0123456789");
	});
});
