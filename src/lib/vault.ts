// Vault crypto core: versioned envelope, AES-256-GCM record encryption,
// verifier-based unlock. Format v1 is frozen in docs/CRYPTO.md.
// Native WebCrypto only - no third-party crypto, by design.

import { DEFAULT_ITERATIONS, deriveKey, generateSalt, KDF_ALGO } from "./kdf";

export const ENVELOPE_VERSION = 1 as const;

export const ITEM_TYPES = [
	"passport",
	"national-id",
	"lease",
	"warranty",
	"receipt",
	"insurance",
	"other",
] as const;

export type ItemType = (typeof ITEM_TYPES)[number];

/** Plaintext record. Everything in here lives inside the encryption. */
export interface VaultItem {
	id: string;
	type: ItemType;
	title: string;
	issuer: string;
	identifier: string;
	issuedOn: string | null;
	expiresOn: string | null;
	amount: number | null;
	location: string;
	notes: string;
	createdAt: string;
	updatedAt: string;
}

export interface EncryptedRecord {
	id: string;
	/**
	 * Item type is stored in the clear as routing metadata: it is half of the
	 * GCM additional authenticated data, so it must be known before decryption.
	 * Titles, identifiers, dates and notes stay encrypted. See docs/CRYPTO.md.
	 */
	type: ItemType;
	iv: string; // base64, 96-bit, fresh per encryption
	ct: string; // base64
}

export interface VaultEnvelope {
	version: typeof ENVELOPE_VERSION;
	kdf: { algo: typeof KDF_ALGO; iterations: number; salt: string };
	verifier: { iv: string; ct: string };
	records: EncryptedRecord[];
}

/** The passphrase did not decrypt the verifier. Records were not touched. */
export class WrongPassphraseError extends Error {
	constructor() {
		super("wrong passphrase");
		this.name = "WrongPassphraseError";
	}
}

/** A record failed GCM authentication: tampered or corrupt data. Hard error. */
export class TamperError extends Error {
	constructor(recordId: string) {
		super(`record ${recordId} failed authentication (tampered or corrupt)`);
		this.name = "TamperError";
	}
}

/** The envelope is not a well-formed v1 vault. */
export class EnvelopeError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "EnvelopeError";
	}
}

const VERIFIER_PLAINTEXT = "WarrantyLocker verifier v1";
const VERIFIER_AAD = "warrantylocker:verifier:v1";
const IV_BYTES = 12; // 96-bit, the AES-GCM standard size

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// --- base64 (chunked so large records never hit argument limits) ---

export function b64encode(bytes: Uint8Array): string {
	let binary = "";
	const chunk = 0x8000;
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
	}
	return btoa(binary);
}

export function b64decode(text: string): Uint8Array {
	const binary = atob(text);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

function generateIv(): Uint8Array {
	const iv = new Uint8Array(IV_BYTES);
	crypto.getRandomValues(iv);
	return iv;
}

function recordAad(id: string, type: ItemType): Uint8Array {
	return encoder.encode(`warrantylocker:record:v1:${id}:${type}`);
}

async function encryptBytes(
	key: CryptoKey,
	plaintext: Uint8Array,
	aad: Uint8Array,
): Promise<{ iv: string; ct: string }> {
	const iv = generateIv();
	const ct = await crypto.subtle.encrypt(
		{
			name: "AES-GCM",
			iv: iv as BufferSource,
			additionalData: aad as BufferSource,
		},
		key,
		plaintext as BufferSource,
	);
	return { iv: b64encode(iv), ct: b64encode(new Uint8Array(ct)) };
}

async function decryptBytes(
	key: CryptoKey,
	ivB64: string,
	ctB64: string,
	aad: Uint8Array,
): Promise<Uint8Array> {
	const out = await crypto.subtle.decrypt(
		{
			name: "AES-GCM",
			iv: b64decode(ivB64) as BufferSource,
			additionalData: aad as BufferSource,
		},
		key,
		b64decode(ctB64) as BufferSource,
	);
	return new Uint8Array(out);
}

// --- vault lifecycle ---

export interface UnlockedVault {
	key: CryptoKey;
	items: VaultItem[];
}

/** Create an empty vault: fresh salt, derived key, encrypted verifier. */
export async function createVault(
	passphrase: string,
	iterations: number = DEFAULT_ITERATIONS,
): Promise<{ envelope: VaultEnvelope; key: CryptoKey }> {
	const salt = generateSalt();
	const key = await deriveKey(passphrase, salt, iterations);
	const verifier = await encryptBytes(
		key,
		encoder.encode(VERIFIER_PLAINTEXT),
		encoder.encode(VERIFIER_AAD),
	);
	return {
		envelope: {
			version: ENVELOPE_VERSION,
			kdf: { algo: KDF_ALGO, iterations, salt: b64encode(salt) },
			verifier,
			records: [],
		},
		key,
	};
}

/**
 * Unlock: derive the key from the envelope header, check the verifier first
 * (wrong passphrase fails here, cleanly, before any record is touched), then
 * decrypt every record. Any record authentication failure is a TamperError -
 * never a partial unlock.
 */
export async function unlockVault(
	passphrase: string,
	envelope: VaultEnvelope,
): Promise<UnlockedVault> {
	validateEnvelope(envelope);
	const key = await deriveKey(
		passphrase,
		b64decode(envelope.kdf.salt),
		envelope.kdf.iterations,
	);
	let verifierText: string;
	try {
		const plain = await decryptBytes(
			key,
			envelope.verifier.iv,
			envelope.verifier.ct,
			encoder.encode(VERIFIER_AAD),
		);
		verifierText = decoder.decode(plain);
	} catch {
		throw new WrongPassphraseError();
	}
	if (verifierText !== VERIFIER_PLAINTEXT) throw new WrongPassphraseError();

	const items: VaultItem[] = [];
	for (const record of envelope.records) {
		items.push(await decryptRecord(key, record));
	}
	return { key, items };
}

// --- records ---

export async function encryptRecord(
	key: CryptoKey,
	item: VaultItem,
): Promise<EncryptedRecord> {
	const { iv, ct } = await encryptBytes(
		key,
		encoder.encode(JSON.stringify(item)),
		recordAad(item.id, item.type),
	);
	return { id: item.id, type: item.type, iv, ct };
}

export async function decryptRecord(
	key: CryptoKey,
	record: EncryptedRecord,
): Promise<VaultItem> {
	let plain: Uint8Array;
	try {
		plain = await decryptBytes(
			key,
			record.iv,
			record.ct,
			recordAad(record.id, record.type),
		);
	} catch {
		throw new TamperError(record.id);
	}
	let item: VaultItem;
	try {
		item = JSON.parse(decoder.decode(plain)) as VaultItem;
	} catch {
		throw new TamperError(record.id);
	}
	// The AAD binds id+type outside the ciphertext; the plaintext must agree,
	// otherwise the record was assembled from mismatched parts.
	if (item.id !== record.id || item.type !== record.type) {
		throw new TamperError(record.id);
	}
	return item;
}

// --- envelope validation / serialisation ---

export function validateEnvelope(envelope: VaultEnvelope): void {
	if (typeof envelope !== "object" || envelope === null)
		throw new EnvelopeError("envelope is not an object");
	if (envelope.version !== ENVELOPE_VERSION)
		throw new EnvelopeError(
			`unsupported envelope version: ${String(envelope.version)}`,
		);
	if (envelope.kdf?.algo !== KDF_ALGO)
		throw new EnvelopeError(
			`unsupported kdf algo: ${String(envelope.kdf?.algo)}`,
		);
	if (!Number.isInteger(envelope.kdf.iterations) || envelope.kdf.iterations < 1)
		throw new EnvelopeError("invalid kdf iteration count");
	if (
		typeof envelope.kdf.salt !== "string" ||
		b64decode(envelope.kdf.salt).length < 16
	)
		throw new EnvelopeError("invalid kdf salt");
	if (
		typeof envelope.verifier?.iv !== "string" ||
		typeof envelope.verifier?.ct !== "string"
	)
		throw new EnvelopeError("missing verifier");
	if (!Array.isArray(envelope.records))
		throw new EnvelopeError("records is not an array");
	for (const record of envelope.records) {
		if (
			typeof record?.id !== "string" ||
			typeof record?.iv !== "string" ||
			typeof record?.ct !== "string" ||
			!ITEM_TYPES.includes(record?.type)
		)
			throw new EnvelopeError("malformed record in envelope");
	}
}

export function serializeEnvelope(envelope: VaultEnvelope): string {
	validateEnvelope(envelope);
	return JSON.stringify(envelope);
}

export function parseEnvelope(text: string): VaultEnvelope {
	let parsed: VaultEnvelope;
	try {
		parsed = JSON.parse(text) as VaultEnvelope;
	} catch {
		throw new EnvelopeError("envelope is not valid JSON");
	}
	validateEnvelope(parsed);
	return parsed;
}

export function newItemId(): string {
	return crypto.randomUUID();
}
