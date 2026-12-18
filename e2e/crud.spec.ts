import { expect, test } from "@playwright/test";

// S4 gate: full CRUD flow - add with expiry bucket + countdown, edit,
// search, type filter, delete - against the production build.

function isoInDays(days: number): string {
	const d = new Date();
	d.setDate(d.getDate() + days);
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

test("item CRUD with search, filter and expiry bucket", async ({ page }) => {
	await page.goto("/");
	await page.locator("#create-pass").fill("crud-passphrase-1");
	await page.locator("#create-pass-2").fill("crud-passphrase-1");
	await page.getByRole("button", { name: "Create vault", exact: true }).click();
	await expect(page.getByRole("heading", { name: "Your vault" })).toBeVisible();

	// Add an item expiring in 10 days -> "Next 30 days" bucket.
	await page.locator("#add-type").selectOption("warranty");
	await page.locator("#add-title").fill("CRUD Fridge");
	await page.locator("#add-issuer").fill("Bosch");
	await page.locator("#add-expires").fill(isoInDays(10));
	await page.getByRole("button", { name: "Add item", exact: true }).click();
	await expect(page.getByText("CRUD Fridge")).toBeVisible();
	await expect(page.getByRole("heading", { name: "Next 30 days" })).toBeVisible();
	await expect(page.getByText("Expires in 10d")).toBeVisible();

	// Edit the title.
	await page.getByRole("button", { name: "Edit", exact: true }).click();
	await page.locator("#add-title").fill("CRUD Fridge XL");
	await page.getByRole("button", { name: "Save changes", exact: true }).click();
	await expect(page.getByText("CRUD Fridge XL")).toBeVisible();
	await expect(page.getByText("CRUD Fridge", { exact: true })).toHaveCount(0);

	// Search narrows, then hides everything.
	await page.locator("#search-input").fill("fridge xl");
	await expect(page.getByText("CRUD Fridge XL")).toBeVisible();
	await page.locator("#search-input").fill("zzz-no-match");
	await expect(page.getByText("No items match.")).toBeVisible();
	await page.locator("#search-input").fill("");

	// Type filter: warranty shows it, passport hides it.
	await page.locator("#type-filter").selectOption("warranty");
	await expect(page.getByText("CRUD Fridge XL")).toBeVisible();
	await page.locator("#type-filter").selectOption("passport");
	await expect(page.getByText("No items match.")).toBeVisible();
	await page.locator("#type-filter").selectOption("all");

	// Delete.
	await page.getByRole("button", { name: "Delete", exact: true }).click();
	await expect(page.getByText("CRUD Fridge XL")).toHaveCount(0);
});
