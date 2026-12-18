import { expect, test } from "@playwright/test";

const PASSPHRASE = "e2e-correct-horse";

async function createVault(page: import("@playwright/test").Page) {
	await page.goto("/");
	await page.fill("#create-pass", PASSPHRASE);
	await page.fill("#create-pass-2", PASSPHRASE);
	await page.getByRole("button", { name: "Create vault" }).click();
	await expect(page.locator("text=Your vault")).toBeVisible();
}

async function addItem(page: import("@playwright/test").Page, title: string) {
	await page.fill("#add-title", title);
	await page.fill("#add-identifier", "SN-E2E-001");
	await page.getByRole("button", { name: "Add item" }).click();
	await expect(page.locator(`text=${title}`)).toBeVisible();
}

test("create -> add item -> reload -> unlock -> item present", async ({ page }) => {
	await createVault(page);
	await addItem(page, "E2E Fridge");
	await page.reload();
	await expect(page.locator("text=Unlock your vault")).toBeVisible();
	await page.fill("#unlock-pass", PASSPHRASE);
	await page.getByRole("button", { name: "Unlock", exact: true }).click();
	await expect(page.locator("text=E2E Fridge")).toBeVisible();
});

test("wrong passphrase is rejected cleanly", async ({ page }) => {
	await createVault(page);
	await page.click("#lock-btn");
	await expect(page.locator("text=Unlock your vault")).toBeVisible();
	await page.fill("#unlock-pass", "e2e-wrong-horse");
	await page.getByRole("button", { name: "Unlock", exact: true }).click();
	await expect(page.locator("text=Wrong passphrase")).toBeVisible();
	await expect(page.locator("text=Unlock your vault")).toBeVisible();
});

test("export -> import replace on a fresh device -> item present", async ({ browser }) => {
	const deviceA = await browser.newContext();
	const pageA = await deviceA.newPage();
	await createVault(pageA);
	await addItem(pageA, "E2E Exported Passport");
	const downloadPromise = pageA.waitForEvent("download");
	await pageA.click("#export-btn");
	const download = await downloadPromise;
	const path = await download.path();
	if (!path) throw new Error("export download produced no file");

	// Fresh device: separate context, empty IndexedDB.
	const deviceB = await browser.newContext();
	const pageB = await deviceB.newPage();
	await pageB.goto("/");
	await expect(pageB.locator("text=Create your vault")).toBeVisible();
	await pageB.click("text=Import a vault export");
	await pageB.setInputFiles("#import-file", path);
	await pageB.fill("#import-pass", PASSPHRASE);
	await pageB.selectOption("#import-mode", "replace");
	await pageB.getByRole("button", { name: "Import" }).click();
	await expect(pageB.locator("text=E2E Exported Passport")).toBeVisible();

	await deviceA.close();
	await deviceB.close();
});
