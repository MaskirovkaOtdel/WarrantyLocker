import { describe, expect, it } from "vitest";
import { DEFAULT_ITERATIONS, deriveKey, generateSalt, SALT_BYTES } from "./kdf";

async function rawKey(
	passphrase: string,
	salt: Uint8Array,
	iterations: number,
): Promise<string> {
	const key = await deriveKey(passphrase, salt, iterations, true);
	const raw = await crypto.subtle.exportKey("raw", key);
	return [...new Uint8Array(raw)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

describe("generateSalt", () => {
	it("returns 16 random bytes, different each call", () => {
		const a = generateSalt();
		const b = generateSalt();
		expect(a.byteLength).toBe(SALT_BYTES);
		expect(a.join(",")).not.toBe(b.join(","));
	});
});

describe("deriveKey", () => {
	const salt = generateSalt();

	it("is deterministic for the same passphrase, salt and iterations", async () => {
		const a = await rawKey("correct horse battery staple", salt, 1_000);
		const b = await rawKey("correct horse battery staple", salt, 1_000);
		expect(a).toBe(b);
	});

	it("changes with a different passphrase", async () => {
		const a = await rawKey("passphrase-one", salt, 1_000);
		const b = await rawKey("passphrase-two", salt, 1_000);
		expect(a).not.toBe(b);
	});

	it("changes with a different salt", async () => {
		const a = await rawKey("same passphrase", salt, 1_000);
		const b = await rawKey("same passphrase", generateSalt(), 1_000);
		expect(a).not.toBe(b);
	});

	it("changes with a different iteration count", async () => {
		const a = await rawKey("same passphrase", salt, 1_000);
		const b = await rawKey("same passphrase", salt, 2_000);
		expect(a).not.toBe(b);
	});

	it("rejects a short salt and non-positive iterations", async () => {
		await expect(deriveKey("x", new Uint8Array(4), 1_000)).rejects.toThrow();
		await expect(deriveKey("x", salt, 0)).rejects.toThrow();
	});

	it("defaults to DEFAULT_ITERATIONS and yields an AES-GCM key", async () => {
		const key = await deriveKey("hunter2-hunter2", salt);
		expect(key.algorithm.name).toBe("AES-GCM");
		expect(DEFAULT_ITERATIONS).toBeGreaterThanOrEqual(600_000);
	});
});
