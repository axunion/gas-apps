/** Inject a minimal Utilities mock into globalThis (base64Decode and newBlob only). Like real GAS, base64Decode returns signed bytes (-128 to 127). */
export const setupUtilities = () => {
	(globalThis as unknown as { Utilities: object }).Utilities = {
		base64Decode: (s: string): number[] =>
			Array.from(new Int8Array(Buffer.from(s, "base64"))),
		newBlob: (data: number[], contentType: string, name: string) => ({
			getBytes: () => data,
			getContentType: () => contentType,
			getName: () => name,
		}),
	};
};
