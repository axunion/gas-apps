const MAX_DAILY_FILES = 12;
const MAX_DAILY_BYTES = 500 * 1024 * 1024;

type Usage = { date: string; files: number; bytes: number };

/**
 * Counts a file toward today's limits, which all links share.
 * The trailing underscore keeps visitors from calling it through google.script.run.
 *
 * @param params - Parameters for the reservation.
 * @param params.bytes - The size of the file.
 * @returns Whether the file fits. If not, nothing is counted.
 * @throws Error if the lock cannot be acquired or the stored usage is broken.
 */
function reserveQuota_(params: { bytes: number }): boolean {
	const lock = LockService.getScriptLock();
	lock.waitLock(10000);

	try {
		const store = PropertiesService.getScriptProperties();
		const date = Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd");
		const saved = store.getProperties().USAGE;
		const last: Usage | null = saved ? JSON.parse(saved) : null;
		const today = last?.date === date ? last : { date, files: 0, bytes: 0 };

		const files = today.files + 1;
		const bytes = today.bytes + params.bytes;
		if (files > MAX_DAILY_FILES || bytes > MAX_DAILY_BYTES) return false;

		store.setProperty("USAGE", JSON.stringify({ date, files, bytes }));
		return true;
	} finally {
		lock.releaseLock();
	}
}

export { reserveQuota_ };
