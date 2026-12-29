/** Inject a minimal PropertiesService mock into globalThis (getScriptProperties() with getProperties and setProperty only). Writes go to the given object. */
export const setupPropertiesService = (
	scriptProperties: Record<string, string> = {},
) => {
	(globalThis as unknown as { PropertiesService: object }).PropertiesService = {
		getScriptProperties: () => ({
			getProperties: () => ({ ...scriptProperties }),
			setProperty: (key: string, value: string) => {
				scriptProperties[key] = value;
			},
		}),
	};
};
