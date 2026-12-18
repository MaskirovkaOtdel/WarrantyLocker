// Vault lifecycle: create, unlock, lock, auto-lock, export/import.
// Plaintext and the derived key exist only in this object's memory while
// unlocked. lock() drops both; persistence only ever sees the envelope.

import {
	clearEnvelope as clearStored,
	loadEnvelope as loadStored,
	saveEnvelope as saveStored,
} from "./store";
import {
	createVault,
	encryptRecord,
	newItemId,
	parseEnvelope,
	serializeEnvelope,
	unlockVault,
	type VaultEnvelope,
	type VaultItem,
} from "./vault";

export const DEFAULT_AUTO_LOCK_MS = 5 * 60_000;

export type SessionStatus = "no-vault" | "locked" | "unlocked";

export interface SessionDeps {
	loadEnvelope: () => Promise<VaultEnvelope | null>;
	saveEnvelope: (envelope: VaultEnvelope) => Promise<void>;
	clearEnvelope: () => Promise<void>;
}

const defaultDeps: SessionDeps = {
	loadEnvelope: loadStored,
	saveEnvelope: saveStored,
	clearEnvelope: clearStored,
};

export type ItemDraft = Omit<VaultItem, "id" | "createdAt" | "updatedAt">;

export class VaultSession {
	readonly autoLockMs: number;
	private deps: SessionDeps;
	private envelope: VaultEnvelope | null = null;
	private key: CryptoKey | null = null;
	private items: VaultItem[] = [];
	private timer: ReturnType<typeof setTimeout> | null = null;
	/** Called after any state change, so the UI can re-render. */
	onChange: (() => void) | null = null;

	constructor(
		deps: Partial<SessionDeps> = {},
		autoLockMs = DEFAULT_AUTO_LOCK_MS,
	) {
		this.deps = { ...defaultDeps, ...deps };
		this.autoLockMs = autoLockMs;
	}

	get status(): SessionStatus {
		if (this.envelope === null) return "no-vault";
		return this.key === null ? "locked" : "unlocked";
	}

	/** The decrypted items. Empty unless unlocked - that is the point. */
	get unlockedItems(): readonly VaultItem[] {
		return this.key === null ? [] : this.items;
	}

	/** Load the persisted envelope (if any). The session starts locked. */
	async init(): Promise<SessionStatus> {
		this.envelope = await this.deps.loadEnvelope();
		this.emit();
		return this.status;
	}

	async create(passphrase: string, iterations?: number): Promise<void> {
		if (this.envelope !== null)
			throw new Error("a vault already exists on this device");
		const { envelope, key } = await createVault(passphrase, iterations);
		this.envelope = envelope;
		this.key = key;
		this.items = [];
		await this.deps.saveEnvelope(envelope);
		this.armAutoLock();
		this.emit();
	}

	/** WrongPassphraseError propagates - the UI reports it cleanly. */
	async unlock(passphrase: string): Promise<void> {
		if (this.envelope === null)
			throw new Error("no vault exists on this device");
		const { key, items } = await unlockVault(passphrase, this.envelope);
		this.key = key;
		this.items = items;
		this.armAutoLock();
		this.emit();
	}

	/** Drop key material and plaintext. The envelope stays persisted. */
	lock(): void {
		this.key = null;
		this.items = [];
		this.disarmAutoLock();
		this.emit();
	}

	/** Destroy the vault on this device (envelope included). No recovery. */
	async destroy(): Promise<void> {
		this.lock();
		this.envelope = null;
		await this.deps.clearEnvelope();
		this.emit();
	}

	async addItem(draft: ItemDraft): Promise<VaultItem> {
		const { key, envelope } = this.requireUnlocked();
		const now = new Date().toISOString();
		const item: VaultItem = {
			...draft,
			id: newItemId(),
			createdAt: now,
			updatedAt: now,
		};
		envelope.records.push(await encryptRecord(key, item));
		this.items.push(item);
		await this.deps.saveEnvelope(envelope);
		this.touch();
		this.emit();
		return item;
	}

	/** Replace an item's fields in place, keeping id and createdAt. */
	async updateItem(id: string, draft: ItemDraft): Promise<VaultItem> {
		const { key, envelope } = this.requireUnlocked();
		const index = this.items.findIndex((i) => i.id === id);
		const existing = this.items[index];
		if (!existing) throw new Error(`no such item: ${id}`);
		const updated: VaultItem = {
			...existing,
			...draft,
			id: existing.id,
			createdAt: existing.createdAt,
			updatedAt: new Date().toISOString(),
		};
		const record = await encryptRecord(key, updated);
		envelope.records = envelope.records.map((r) =>
			r.id === id ? record : r,
		);
		this.items[index] = updated;
		await this.deps.saveEnvelope(envelope);
		this.touch();
		this.emit();
		return updated;
	}

	async removeItem(id: string): Promise<void> {
		const { envelope } = this.requireUnlocked();
		envelope.records = envelope.records.filter((r) => r.id !== id);
		this.items = this.items.filter((i) => i.id !== id);
		await this.deps.saveEnvelope(envelope);
		this.touch();
		this.emit();
	}

	/** The export is the encrypted envelope itself - safe to store anywhere. */
	exportJson(): string {
		if (this.envelope === null)
			throw new Error("no vault exists on this device");
		return serializeEnvelope(this.envelope);
	}

	/**
	 * Import an exported envelope.
	 * - "replace": the imported envelope becomes the vault on this device.
	 *   The session ends unlocked with the imported key and items.
	 * - "merge": imported items are re-encrypted under the CURRENT vault's
	 *   key with fresh ids (AAD binds the id, and ids must never collide),
	 *   then appended. Requires an unlocked current vault. Nothing is
	 *   silently overwritten.
	 * In both modes the imported file is unlocked with ITS passphrase first;
	 * a wrong one fails before anything changes.
	 */
	async importJson(
		text: string,
		passphrase: string,
		mode: "replace" | "merge",
	): Promise<number> {
		const imported = parseEnvelope(text);
		const { key: importedKey, items: importedItems } = await unlockVault(
			passphrase,
			imported,
		);

		if (mode === "replace") {
			this.envelope = imported;
			this.key = importedKey;
			this.items = importedItems;
			await this.deps.saveEnvelope(imported);
			this.armAutoLock();
			this.emit();
			return importedItems.length;
		}

		const { key, envelope } = this.requireUnlocked();
		for (const item of importedItems) {
			const reassigned: VaultItem = {
				...item,
				id: newItemId(),
				updatedAt: new Date().toISOString(),
			};
			envelope.records.push(await encryptRecord(key, reassigned));
			this.items.push(reassigned);
		}
		await this.deps.saveEnvelope(envelope);
		this.touch();
		this.emit();
		return importedItems.length;
	}

	// --- auto-lock ---

	/** Reset the auto-lock countdown (call on user activity). */
	touch(): void {
		if (this.key !== null) this.armAutoLock();
	}

	/** Tab hidden = lock now. Wired to visibilitychange in the UI. */
	handleVisibility(hidden: boolean): void {
		if (hidden && this.key !== null) this.lock();
	}

	private armAutoLock(): void {
		this.disarmAutoLock();
		if (this.autoLockMs > 0) {
			this.timer = setTimeout(() => this.lock(), this.autoLockMs);
		}
	}

	private disarmAutoLock(): void {
		if (this.timer !== null) {
			clearTimeout(this.timer);
			this.timer = null;
		}
	}

	private requireUnlocked(): { key: CryptoKey; envelope: VaultEnvelope } {
		if (this.key === null || this.envelope === null)
			throw new Error("vault is locked");
		return { key: this.key, envelope: this.envelope };
	}

	private emit(): void {
		this.onChange?.();
	}
}
