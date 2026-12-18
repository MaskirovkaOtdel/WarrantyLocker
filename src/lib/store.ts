// Hand-rolled IndexedDB wrapper: one database, one object store, one key.
// It persists exactly one thing - the serialized encrypted envelope.
// Plaintext and key material are never written here, or anywhere.

import { parseEnvelope, serializeEnvelope, type VaultEnvelope } from "./vault";

const DB_NAME = "warrantylocker";
const DB_VERSION = 1;
const STORE_NAME = "vault";
const ENVELOPE_KEY = "envelope";

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION);
		request.onupgradeneeded = () => {
			if (!request.result.objectStoreNames.contains(STORE_NAME)) {
				request.result.createObjectStore(STORE_NAME);
			}
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

async function run<T>(
	mode: IDBTransactionMode,
	action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
	const db = await openDb();
	try {
		return await new Promise<T>((resolve, reject) => {
			const tx = db.transaction(STORE_NAME, mode);
			const request = action(tx.objectStore(STORE_NAME));
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
			tx.onerror = () => reject(tx.error);
		});
	} finally {
		db.close();
	}
}

/** The stored envelope, or null when no vault exists on this device yet. */
export async function loadEnvelope(): Promise<VaultEnvelope | null> {
	const raw = await run<string | undefined>("readonly", (store) =>
		store.get(ENVELOPE_KEY),
	);
	if (raw === undefined) return null;
	return parseEnvelope(raw);
}

export async function saveEnvelope(envelope: VaultEnvelope): Promise<void> {
	await run("readwrite", (store) =>
		store.put(serializeEnvelope(envelope), ENVELOPE_KEY),
	);
}

/** Destroy the vault on this device. Irreversible - there is no recovery. */
export async function clearEnvelope(): Promise<void> {
	await run("readwrite", (store) => store.delete(ENVELOPE_KEY));
}
