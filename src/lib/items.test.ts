import { describe, expect, it } from "vitest";
import { expiryLabel, filterByType, groupByExpiry, searchItems } from "./items";
import type { VaultItem } from "./vault";

const now = new Date(2026, 0, 15); // 2026-01-15

function item(over: Partial<VaultItem>): VaultItem {
	return {
		id: "x",
		type: "warranty",
		title: "Item",
		issuer: "",
		identifier: "",
		issuedOn: null,
		expiresOn: null,
		amount: null,
		location: "",
		notes: "",
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		...over,
	};
}

const items: VaultItem[] = [
	item({
		id: "1",
		title: "Passport",
		type: "passport",
		expiresOn: "2026-01-10",
	}),
	item({
		id: "2",
		title: "Fridge warranty",
		type: "warranty",
		expiresOn: "2026-01-20",
		issuer: "Bosch",
	}),
	item({
		id: "3",
		title: "Car insurance",
		type: "insurance",
		expiresOn: "2026-04-01",
	}),
	item({
		id: "4",
		title: "House lease",
		type: "lease",
		expiresOn: "2027-06-01",
	}),
	item({ id: "5", title: "Birth certificate", type: "other", expiresOn: null }),
];

describe("searchItems", () => {
	it("matches title, issuer and identifier case-insensitively", () => {
		expect(searchItems(items, "passport").map((i) => i.id)).toEqual(["1"]);
		expect(searchItems(items, "BOSCH").map((i) => i.id)).toEqual(["2"]);
		expect(searchItems(items, "  ").length).toBe(items.length);
		expect(searchItems(items, "nonexistent")).toEqual([]);
	});
});

describe("filterByType", () => {
	it("filters to one type and passes everything for all", () => {
		expect(filterByType(items, "insurance").map((i) => i.id)).toEqual(["3"]);
		expect(filterByType(items, "all").length).toBe(items.length);
	});
});

describe("groupByExpiry", () => {
	it("orders buckets expired, 30d, 90d, later, none and drops empty ones", () => {
		const groups = groupByExpiry(items, now);
		expect(groups.map((g) => g.bucket)).toEqual([
			"expired",
			"within30",
			"within90",
			"later",
			"none",
		]);
		expect(groups[0]?.items.map((i) => i.id)).toEqual(["1"]);
	});

	it("sorts expiring items soonest first inside a bucket", () => {
		const pair = [
			item({ id: "b", expiresOn: "2026-01-28" }),
			item({ id: "a", expiresOn: "2026-01-16" }),
		];
		expect(groupByExpiry(pair, now)[0]?.items.map((i) => i.id)).toEqual([
			"a",
			"b",
		]);
	});
});

describe("expiryLabel", () => {
	it("renders past, today, tomorrow, future and none", () => {
		expect(expiryLabel(items[0] as VaultItem, now)).toBe("Expired 5d ago");
		expect(expiryLabel(item({ expiresOn: "2026-01-15" }), now)).toBe(
			"Expires today",
		);
		expect(expiryLabel(item({ expiresOn: "2026-01-16" }), now)).toBe(
			"Expires tomorrow",
		);
		expect(expiryLabel(item({ expiresOn: "2026-01-27" }), now)).toBe(
			"Expires in 12d",
		);
		expect(expiryLabel(items[4] as VaultItem, now)).toBe("No expiry");
	});
});
