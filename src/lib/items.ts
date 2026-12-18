import { daysUntil, type ExpiryBucket, expiryBucket } from "./expiry";
import type { ItemType, VaultItem } from "./vault";

/** Parse an ISO date (yyyy-mm-dd) as a LOCAL date - `new Date(str)` would be UTC and can shift the day. */
export function parseLocalDate(iso: string): Date {
	const [y, m, d] = iso.split("-").map(Number);
	return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** Case-insensitive substring search across the human-readable fields. */
export function searchItems(
	items: readonly VaultItem[],
	query: string,
): VaultItem[] {
	const q = query.trim().toLowerCase();
	if (!q) return [...items];
	return items.filter((item) =>
		[item.title, item.issuer, item.identifier, item.location, item.notes]
			.join(" ")
			.toLowerCase()
			.includes(q),
	);
}

export function filterByType(
	items: readonly VaultItem[],
	type: ItemType | "all",
): VaultItem[] {
	return type === "all"
		? [...items]
		: items.filter((item) => item.type === type);
}

export interface ExpiryGroup {
	bucket: ExpiryBucket;
	label: string;
	items: VaultItem[];
}

const BUCKET_ORDER: { bucket: ExpiryBucket; label: string }[] = [
	{ bucket: "expired", label: "Expired" },
	{ bucket: "within30", label: "Next 30 days" },
	{ bucket: "within90", label: "Next 90 days" },
	{ bucket: "later", label: "Later" },
	{ bucket: "none", label: "No expiry" },
];

function bucketOf(item: VaultItem, now: Date): ExpiryBucket {
	return item.expiresOn
		? expiryBucket(parseLocalDate(item.expiresOn), now)
		: "none";
}

/**
 * Group items into the timeline buckets. Expiring groups sort by soonest
 * expiry first; "No expiry" sorts by title.
 */
export function groupByExpiry(
	items: readonly VaultItem[],
	now: Date,
): ExpiryGroup[] {
	return BUCKET_ORDER.map(({ bucket, label }) => {
		const group = items.filter((item) => bucketOf(item, now) === bucket);
		group.sort((a, b) => {
			if (a.expiresOn && b.expiresOn)
				return a.expiresOn.localeCompare(b.expiresOn);
			return a.title.localeCompare(b.title);
		});
		return { bucket, label, items: group };
	}).filter((group) => group.items.length > 0);
}

/** Human countdown for one item: "Expired 3d ago", "Expires in 12d", "Expires today", "No expiry". */
export function expiryLabel(item: VaultItem, now: Date): string {
	if (!item.expiresOn) return "No expiry";
	const days = daysUntil(parseLocalDate(item.expiresOn), now);
	if (days < 0) return `Expired ${-days}d ago`;
	if (days === 0) return "Expires today";
	if (days === 1) return "Expires tomorrow";
	return `Expires in ${days}d`;
}
