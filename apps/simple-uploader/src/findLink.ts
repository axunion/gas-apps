const LINK_PREFIX = "LINK_";

/**
 * Finds the unexpired link that a key belongs to.
 * The trailing underscore keeps visitors from calling it through google.script.run.
 *
 * @param params - Parameters for the lookup.
 * @param params.key - The key from the visitor. Not trusted.
 * @param params.properties - Script Properties. Each link is `LINK_<name>` = `<key>,<last valid day as YYYY-MM-DD>`.
 * @returns The link name, or null if the key is unknown or expired.
 */
function findLink_(params: {
	key: unknown;
	properties: Record<string, string>;
}): string | null {
	const { key, properties } = params;
	const today = Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd");

	for (const [name, value] of Object.entries(properties)) {
		if (!name.startsWith(LINK_PREFIX)) continue;

		const [, linkKey, lastDay] =
			value.trim().match(/^([\w-]{16,})\s*,\s*(\d{4}-\d{2}-\d{2})$/) ?? [];
		if (!linkKey || !lastDay || Number.isNaN(Date.parse(lastDay))) {
			console.warn(`${name} is ignored: use "<key>,<YYYY-MM-DD>".`);
			continue;
		}

		if (linkKey === key && today <= lastDay) {
			return name.slice(LINK_PREFIX.length);
		}
	}

	return null;
}

export { findLink_ };
