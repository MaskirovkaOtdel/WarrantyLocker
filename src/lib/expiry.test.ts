import { describe, expect, it } from "vitest";
import { daysUntil, expiryBucket } from "./expiry";

const now = new Date(2026, 0, 15); // 2026-01-15 local

describe("daysUntil", () => {
	it("is 0 for the same day", () => {
		expect(daysUntil(new Date(2026, 0, 15), now)).toBe(0);
	});
	it("is negative for past dates", () => {
		expect(daysUntil(new Date(2026, 0, 10), now)).toBe(-5);
	});
	it("counts whole days forward", () => {
		expect(daysUntil(new Date(2026, 1, 14), now)).toBe(30);
	});
});

describe("expiryBucket", () => {
	it("returns none for items that never expire", () => {
		expect(expiryBucket(null, now)).toBe("none");
	});
	it("buckets expired, 30d, 90d and later", () => {
		expect(expiryBucket(new Date(2026, 0, 1), now)).toBe("expired");
		expect(expiryBucket(new Date(2026, 1, 14), now)).toBe("within30");
		expect(expiryBucket(new Date(2026, 3, 15), now)).toBe("within90");
		expect(expiryBucket(new Date(2027, 0, 15), now)).toBe("later");
	});
	it("handles the bucket boundaries exactly", () => {
		expect(expiryBucket(new Date(2026, 0, 14), now)).toBe("expired"); // yesterday
		expect(expiryBucket(new Date(2026, 0, 15), now)).toBe("within30"); // today
		expect(expiryBucket(new Date(2026, 1, 14), now)).toBe("within30"); // exactly 30d
		expect(expiryBucket(new Date(2026, 1, 15), now)).toBe("within90"); // 31d
		expect(expiryBucket(new Date(2026, 3, 15), now)).toBe("within90"); // exactly 90d
		expect(expiryBucket(new Date(2026, 3, 16), now)).toBe("later"); // 91d
	});
});
