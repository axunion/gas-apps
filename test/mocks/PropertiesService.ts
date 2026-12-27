/** Inject a minimal PropertiesService mock into globalThis (getScriptProperties().getProperties() only). */
export const setupPropertiesService = (
	scriptProperties: Record<string, string> = {},
) => {
	(globalThis as unknown as { PropertiesService: object }).PropertiesService = {
		getScriptProperties: () => ({
			getProperties: () => ({ ...scriptProperties }),
		}),
	};
};
