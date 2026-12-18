// Key derivation for the vault (docs/CRYPTO.md).
// Native WebCrypto only - no third-party crypto, by design.

export const KDF_ALGO = "PBKDF2-HMAC-SHA256" as const;

/**
 * Default PBKDF2 iteration count for new vaults.
 * Decision and benchmark table: docs/CRYPTO.md (S1).
 * The count actually used is stored in each vault's envelope header,
 * so raising this default never invalidates existing vaults.
 */
export const DEFAULT_ITERATIONS = 600_000;

export const SALT_BYTES = 16; // 128-bit per-vault salt

const encoder = new TextEncoder();

export function generateSalt(): Uint8Array {
	const salt = new Uint8Array(SALT_BYTES);
	crypto.getRandomValues(salt);
	return salt;
}

/**
 * Derive the vault's AES-256-GCM key from the master passphrase.
 * `extractable` stays false in production paths; tests opt in to compare
 * derived material without ever touching a real vault key.
 */
export async function deriveKey(
	passphrase: string,
	salt: Uint8Array,
	iterations: number = DEFAULT_ITERATIONS,
	extractable = false,
): Promise<CryptoKey> {
	if (iterations < 1) throw new Error("iterations must be >= 1");
	if (salt.byteLength < SALT_BYTES)
		throw new Error(`salt must be >= ${SALT_BYTES} bytes`);
	const baseKey = await crypto.subtle.importKey(
		"raw",
		encoder.encode(passphrase),
		"PBKDF2",
		false,
		["deriveKey"],
	);
	return crypto.subtle.deriveKey(
		{ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
		baseKey,
		{ name: "AES-GCM", length: 256 },
		extractable,
		["encrypt", "decrypt"],
	);
}
