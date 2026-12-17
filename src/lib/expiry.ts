export type ExpiryBucket =
	"expired" | "within30" | "within90" | "later" | "none";

const DAY_MS = 86_400_000;

/** Whole days from `now` until `expiresOn` (negative when already expired). */
export function daysUntil(expiresOn: Date, now: Date): number {
	const startOfDay = (d: Date) =>
		new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
	return Math.round((startOfDay(expiresOn) - startOfDay(now)) / DAY_MS);
}

/** Bucket an expiry date for the vault timeline. `null` means the item never expires. */
export function expiryBucket(expiresOn: Date | null, now: Date): ExpiryBucket {
	if (expiresOn === null) return "none";
	const days = daysUntil(expiresOn, now);
	if (days < 0) return "expired";
	if (days <= 30) return "within30";
	if (days <= 90) return "within90";
	return "later";
}
