/** Inject a minimal ContentService mock into globalThis (createTextOutput with setMimeType, getMimeType, and getContent). */
export const setupContentService = () => {
	(globalThis as unknown as { ContentService: object }).ContentService = {
		MimeType: { JSON: "JSON" },
		createTextOutput: (content: string) => {
			let mimeType = "TEXT";
			const output = {
				getContent: () => content,
				getMimeType: () => mimeType,
				setMimeType: (value: string) => {
					mimeType = value;
					return output;
				},
			};
			return output;
		},
	};
};
