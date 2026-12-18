import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { clearEnvelope, loadEnvelope, saveEnvelope } from "./store";
import { createVault } from "./vault";

describe("IndexedDB envelope store", () => {
	beforeEach(async () => {
		await clearEnvelope();
	});

	it("loads null when no vault exists", async () => {
		expect(await loadEnvelope()).toBeNull();
	});

	it("round-trips an envelope byte-for-byte in meaning", async () => {
		const { envelope } = await createVault("pw", 1_000);
		await saveEnvelope(envelope);
		expect(await loadEnvelope()).toEqual(envelope);
	});

	it("clear removes the vault", async () => {
		const { envelope } = await createVault("pw", 1_000);
		await saveEnvelope(envelope);
		await clearEnvelope();
		expect(await loadEnvelope()).toBeNull();
	});
});
