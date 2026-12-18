import { describe, expect, it } from "vitest";
import {
	b64decode,
	b64encode,
	createVault,
	decryptRecord,
	type EncryptedRecord,
	EnvelopeError,
	encryptRecord,
	parseEnvelope,
	serializeEnvelope,
	TamperError,
	unlockVault,
	type VaultEnvelope,
	type VaultItem,
	WrongPassphraseError,
} from "./vault";

const FAST = 1_000; // low iteration count for tests; the header stores it per vault

function sampleItem(overrides: Partial<VaultItem> = {}): VaultItem {
	return {
		id: "11111111-2222-3333-4444-555555555555",
		type: "warranty",
		title: "Fridge",
		issuer: "Appliances Co",
		identifier: "SN-001",
		issuedOn: "2026-01-02",
		expiresOn: "2028-01-02",
		amount: 499.99,
		location: "Kitchen drawer",
		notes: "Fake data.",
		createdAt: "2026-01-02T00:00:00.000Z",
		updatedAt: "2026-01-02T00:00:00.000Z",
		...overrides,
	};
}

async function vaultWith(items: VaultItem[], passphrase = "correct horse") {
	const { envelope, key } = await createVault(passphrase, FAST);
	for (const item of items)
		envelope.records.push(await encryptRecord(key, item));
	return { envelope, key };
}

describe("create + unlock round-trip", () => {
	it("returns exactly the items that were encrypted", async () => {
		const items = [
			sampleItem(),
			sampleItem({
				id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
				type: "passport",
			}),
		];
		const { envelope } = await vaultWith(items);
		const unlocked = await unlockVault("correct horse", envelope);
		expect(unlocked.items).toEqual(items);
	});

	it("survives serialise -> parse -> unlock", async () => {
		const { envelope } = await vaultWith([sampleItem()]);
		const revived = parseEnvelope(serializeEnvelope(envelope));
		const unlocked = await unlockVault("correct horse", revived);
		expect(unlocked.items).toEqual([sampleItem()]);
	});

	it("unlocks an empty vault", async () => {
		const { envelope } = await createVault("pw", FAST);
		const unlocked = await unlockVault("pw", envelope);
		expect(unlocked.items).toEqual([]);
	});
});

describe("wrong passphrase", () => {
	it("throws WrongPassphraseError and never touches records", async () => {
		const { envelope } = await vaultWith([sampleItem()]);
		await expect(unlockVault("wrong horse", envelope)).rejects.toBeInstanceOf(
			WrongPassphraseError,
		);
	});

	it("a tampered verifier also reports as WrongPassphraseError", async () => {
		const { envelope } = await vaultWith([sampleItem()]);
		const ct = b64decode(envelope.verifier.ct);
		ct[0] = (ct[0] as number) ^ 0xff;
		envelope.verifier.ct = b64encode(ct);
		await expect(unlockVault("correct horse", envelope)).rejects.toBeInstanceOf(
			WrongPassphraseError,
		);
	});
});

describe("tamper detection", () => {
	it("flipping one ciphertext byte is a hard TamperError", async () => {
		const { envelope } = await vaultWith([sampleItem()]);
		const record = envelope.records[0] as EncryptedRecord;
		const ct = b64decode(record.ct);
		ct[5] = (ct[5] as number) ^ 0x01;
		record.ct = b64encode(ct);
		await expect(unlockVault("correct horse", envelope)).rejects.toBeInstanceOf(
			TamperError,
		);
	});

	it("transplanting a ciphertext into another record fails (AAD binding)", async () => {
		const a = sampleItem();
		const b = sampleItem({
			id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
			type: "passport",
		});
		const { envelope } = await vaultWith([a, b]);
		const first = envelope.records[0] as EncryptedRecord;
		const second = envelope.records[1] as EncryptedRecord;
		second.ct = first.ct;
		second.iv = first.iv;
		await expect(unlockVault("correct horse", envelope)).rejects.toBeInstanceOf(
			TamperError,
		);
	});

	it("rewriting a record's type in the clear fails (AAD binding)", async () => {
		const { envelope } = await vaultWith([sampleItem()]);
		(envelope.records[0] as EncryptedRecord).type = "passport";
		await expect(unlockVault("correct horse", envelope)).rejects.toBeInstanceOf(
			TamperError,
		);
	});

	it("decryptRecord under a different vault's key fails", async () => {
		const { envelope } = await vaultWith([sampleItem()]);
		const other = await createVault("other passphrase", FAST);
		await expect(
			decryptRecord(other.key, envelope.records[0] as EncryptedRecord),
		).rejects.toBeInstanceOf(TamperError);
	});
});

describe("IV uniqueness", () => {
	it("100 encryptions of the same item use 100 distinct IVs and ciphertexts", async () => {
		const { key } = await createVault("pw", FAST);
		const item = sampleItem();
		const ivs = new Set<string>();
		const cts = new Set<string>();
		for (let i = 0; i < 100; i++) {
			const record = await encryptRecord(key, item);
			ivs.add(record.iv);
			cts.add(record.ct);
			expect(b64decode(record.iv)).toHaveLength(12);
		}
		expect(ivs.size).toBe(100);
		expect(cts.size).toBe(100);
	});
});

describe("envelope validation", () => {
	it("rejects a future version, a foreign KDF and malformed JSON", async () => {
		const { envelope } = await vaultWith([]);
		const future = { ...envelope, version: 2 } as unknown as VaultEnvelope;
		expect(() => parseEnvelope(JSON.stringify(future))).toThrow(EnvelopeError);
		const foreign = JSON.parse(serializeEnvelope(envelope)) as VaultEnvelope;
		(foreign.kdf as { algo: string }).algo = "argon2id";
		expect(() => parseEnvelope(JSON.stringify(foreign))).toThrow(EnvelopeError);
		expect(() => parseEnvelope("{not json")).toThrow(EnvelopeError);
	});
});

/**
 * Frozen v1 test vector. Generated with a counter-based RNG stub
 * (salt = bytes 0..15, verifier IV = 16..27, record IV = 28..39),
 * passphrase "vector-passphrase", 1000 iterations, the sample item below.
 * If this test fails, the v1 format changed - that needs a migration, not
 * a silent expectation update.
 */
const VECTOR_ENVELOPE: VaultEnvelope = {
	version: 1,
	kdf: {
		algo: "PBKDF2-HMAC-SHA256",
		iterations: 1000,
		salt: "AAECAwQFBgcICQoLDA0ODw==",
	},
	verifier: {
		iv: "EBESExQVFhcYGRob",
		ct: "iRW5UuFR76BPnb3+xCS0Yb4mNb56Ttt0384j16+bCMVBia1aOMXecE+m",
	},
	records: [
		{
			id: "11111111-2222-3333-4444-555555555555",
			type: "warranty",
			iv: "HB0eHyAhIiMkJSYn",
			ct: "BIUjy6VfkCcZ+g9JH3h9l5MknwxpQaiyXlIB9/JarngOhtP1JHrfJsxsFemjrX2kpzioHOmjbPnl30xU8XQbG7UjexjcgKQDDF5tQShdO5bdEVLhGZ8cXF/P9kMBwQOdqKVK+0i8Xwat4kHSkmR7n3dsVyTjuhPkRggpFC2gtxb3HV2Iw05u93IfdHNCQZnC6dzCOn4AU0KjpHoZavK4hBYXdacn7MWsvImNW0YHZSj5eWztWwIQIS+lzc0QelX3WtH1wdZPMsq3fqX0rdL34lkRby64gX8aJW52RPosGxsF7q+TyIqi36rboaPxxaYv3+tl4KoVRIT3IyL3VCgF9AOTaaK4xZPGhIpIBmlbahEp/c/ZTq1yk+m7fJq3Seas/cV3dRWuTlZ9jgDykoohhEP7xVzT0K5oCuR0hvhp9C7LDuKh/0B+fiznoAVb/dyTLm09NyaabAcV+Y/M8DvkgTTVeGXUNHbiIG6ukl4PU1hJ/4r780YCrObp9g==",
		},
	],
};

const VECTOR_ITEM: VaultItem = {
	id: "11111111-2222-3333-4444-555555555555",
	type: "warranty",
	title: "Vector Fridge",
	issuer: "Vector Appliances",
	identifier: "SN-VECTOR-001",
	issuedOn: "2026-01-02",
	expiresOn: "2028-01-02",
	amount: 499.99,
	location: "Kitchen drawer",
	notes: "Frozen test vector item - fake data.",
	createdAt: "2026-01-02T00:00:00.000Z",
	updatedAt: "2026-01-02T00:00:00.000Z",
};

describe("frozen v1 test vector", () => {
	it("unlocks to the exact published item", async () => {
		const unlocked = await unlockVault(
			"vector-passphrase",
			structuredClone(VECTOR_ENVELOPE),
		);
		expect(unlocked.items).toEqual([VECTOR_ITEM]);
	});

	it("rejects any other passphrase", async () => {
		await expect(
			unlockVault("vector-passphrase-2", structuredClone(VECTOR_ENVELOPE)),
		).rejects.toBeInstanceOf(WrongPassphraseError);
	});
});
