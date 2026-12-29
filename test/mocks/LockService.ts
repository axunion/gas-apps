import { vi } from "vitest";

const createMockLock = () => ({
	waitLock: vi.fn((_timeoutInMillis: number) => {}),
	releaseLock: vi.fn(() => {}),
});

export let mockLock: ReturnType<typeof createMockLock>;

/** Inject a minimal LockService mock into globalThis (getScriptLock only). */
export const setupLockService = () => {
	mockLock = createMockLock();
	(globalThis as unknown as { LockService: object }).LockService = {
		getScriptLock: () => mockLock,
	};
};
