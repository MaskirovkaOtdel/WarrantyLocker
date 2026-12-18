import { afterEach, describe, expect, it, vi } from "vitest";
import { type ItemDraft, VaultSession } from "./session";
import type { VaultEnvelope } from "./vault";
import { WrongPassphraseError } from "./vault";

const FAST = 1_000;

function memoryDeps() {
	let stored: VaultEnvelope | null = null;
	return {
		loadEnvelope: async () => stored,
		saveEnvelope: async (envelope: VaultEnvelope) => {
			stored = structuredClone(envelope);
		},
		clearEnvelope: async () => {
			stored = null;
		},
		get stored() {
			return stored;
		},
	};
}

const draft: ItemDraft = {
	type: "passport",
	title: "Passport",
	issuer: "Hellenic Republic",
	identifier: "AN1234567",
	issuedOn: "2024-05-01",
	expiresOn: "2029-05-01",
	amount: null,
	location: "Desk drawer",
	notes: "",
};

describe("updateItem", () => {
	it("replaces fields, keeps id/createdAt, and persists across unlock", async () => {
		const deps = memoryDeps();
		const first = new VaultSession(deps);
		await first.create("correct horse", FAST);
		const item = await first.addItem(draft);
		const updated = await first.updateItem(item.id, {
			...draft,
			title: "Passport (renewed)",
			expiresOn: "2034-05-01",
		});
		expect(updated.id).toBe(item.id);
		expect(updated.createdAt).toBe(item.createdAt);
		expect(updated.title).toBe("Passport (renewed)");

		const second = new VaultSession(deps);
		await second.init();
		await second.unlock("correct horse");
		expect(second.unlockedItems).toHaveLength(1);
		expect(second.unlockedItems[0]?.title).toBe("Passport (renewed)");
		expect(second.unlockedItems[0]?.expiresOn).toBe("2034-05-01");
	});

	it("rejects an unknown id", async () => {
		const session = new VaultSession(memoryDeps());
		await session.create("correct horse", FAST);
		await expect(session.updateItem("nope", draft)).rejects.toThrow(
			"no such item",
		);
	});
});

describe("lifecycle", () => {
	it("create -> add -> reload -> unlock -> item present", async () => {
		const deps = memoryDeps();
		const first = new VaultSession(deps);
		expect(await first.init()).toBe("no-vault");
		await first.create("correct horse", FAST);
		expect(first.status).toBe("unlocked");
		const item = await first.addItem(draft);
		expect(item.id).toBeTruthy();

		// Simulated reload: a fresh session over the same persisted envelope.
		const second = new VaultSession(deps);
		expect(await second.init()).toBe("locked");
		expect(second.unlockedItems).toEqual([]);
		await second.unlock("correct horse");
		expect(second.unlockedItems.map((i) => i.title)).toEqual(["Passport"]);
	});

	it("wrong passphrase is rejected cleanly and the session stays locked", async () => {
		const deps = memoryDeps();
		const session = new VaultSession(deps);
		await session.create("correct horse", FAST);
		session.lock();
		await expect(session.unlock("wrong horse")).rejects.toBeInstanceOf(
			WrongPassphraseError,
		);
		expect(session.status).toBe("locked");
	});

	it("lock drops plaintext and blocks mutations", async () => {
		const deps = memoryDeps();
		const session = new VaultSession(deps);
		await session.create("pw", FAST);
		await session.addItem(draft);
		session.lock();
		expect(session.unlockedItems).toEqual([]);
		await expect(session.addItem(draft)).rejects.toThrow("vault is locked");
	});

	it("removeItem persists across reload", async () => {
		const deps = memoryDeps();
		const session = new VaultSession(deps);
		await session.create("pw", FAST);
		const item = await session.addItem(draft);
		await session.removeItem(item.id);
		const reloaded = new VaultSession(deps);
		await reloaded.init();
		await reloaded.unlock("pw");
		expect(reloaded.unlockedItems).toEqual([]);
	});
});

describe("auto-lock", () => {
	afterEach(() => vi.useRealTimers());

	it("locks after the timeout, and touch() resets the countdown", async () => {
		vi.useFakeTimers();
		const session = new VaultSession(memoryDeps(), 1_000);
		await session.create("pw", FAST);
		expect(session.status).toBe("unlocked");
		await vi.advanceTimersByTimeAsync(500);
		session.touch();
		await vi.advanceTimersByTimeAsync(700);
		expect(session.status).toBe("unlocked");
		await vi.advanceTimersByTimeAsync(400);
		expect(session.status).toBe("locked");
	});

	it("locks immediately when the tab hides", async () => {
		const session = new VaultSession(memoryDeps());
		await session.create("pw", FAST);
		session.handleVisibility(false);
		expect(session.status).toBe("unlocked");
		session.handleVisibility(true);
		expect(session.status).toBe("locked");
	});
});

describe("export / import", () => {
	it("replace: export from one vault, import into a fresh one", async () => {
		const source = new VaultSession(memoryDeps());
		await source.create("source pw", FAST);
		await source.addItem(draft);
		const exported = source.exportJson();

		const target = new VaultSession(memoryDeps());
		await target.init();
		const count = await target.importJson(exported, "source pw", "replace");
		expect(count).toBe(1);
		expect(target.status).toBe("unlocked");
		expect(target.unlockedItems.map((i) => i.title)).toEqual(["Passport"]);
	});

	it("merge: items are appended with fresh ids, nothing overwritten", async () => {
		const source = new VaultSession(memoryDeps());
		await source.create("source pw", FAST);
		const original = await source.addItem(draft);
		const exported = source.exportJson();

		const target = new VaultSession(memoryDeps());
		await target.create("target pw", FAST);
		const existing = await target.addItem({ ...draft, title: "Lease" });
		const count = await target.importJson(exported, "source pw", "merge");
		expect(count).toBe(1);
		const titles = target.unlockedItems.map((i) => i.title).sort();
		expect(titles).toEqual(["Lease", "Passport"]);
		const merged = target.unlockedItems.find((i) => i.title === "Passport");
		expect(merged?.id).not.toBe(original.id);
		expect(target.unlockedItems.find((i) => i.title === "Lease")?.id).toBe(
			existing.id,
		);
	});

	it("import with a wrong passphrase changes nothing", async () => {
		const source = new VaultSession(memoryDeps());
		await source.create("source pw", FAST);
		await source.addItem(draft);
		const exported = source.exportJson();

		const target = new VaultSession(memoryDeps());
		await target.create("target pw", FAST);
		await expect(
			target.importJson(exported, "nope", "merge"),
		).rejects.toBeInstanceOf(WrongPassphraseError);
		expect(target.unlockedItems).toEqual([]);
		expect(target.status).toBe("unlocked");
	});
});
