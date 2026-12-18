import { expect, test } from "@playwright/test";

// S5 gate: the "provably offline" claim, enforced.
// 1. No external request may leave the browser during create/add/export.
// 2. After first load, the app must reload and unlock fully offline (SW).

test("app makes zero external requests during create/add/export", async ({
	page,
}) => {
	const external: string[] = [];
	page.on("request", (request) => {
		const url = new URL(request.url());
		if (
			url.protocol !== "data:" &&
			url.protocol !== "blob:" &&
			url.host !== new URL(page.url() || "http://localhost").host &&
			!request.url().startsWith("http://localhost") &&
			!request.url().startsWith("http://127.0.0.1")
		) {
			external.push(request.url());
		}
	});

	await page.goto("/");
	await page.locator("#create-pass").fill("offline-passphrase-1");
	await page.locator("#create-pass-2").fill("offline-passphrase-1");
	await page.getByRole("button", { name: "Create vault", exact: true }).click();
	await expect(page.getByRole("heading", { name: "Your vault" })).toBeVisible();

	await page.locator("#add-title").fill("Offline Fridge");
	await page.getByRole("button", { name: "Add item", exact: true }).click();
	await expect(page.getByText("Offline Fridge")).toBeVisible();

	const downloadPromise = page.waitForEvent("download");
	await page.getByRole("button", { name: "Export", exact: true }).click();
	await downloadPromise;

	expect(external).toEqual([]);
});

test("offline reload: unlock and read the vault with the network off", async ({
	page,
	context,
}) => {
	await page.goto("/");
	await page.locator("#create-pass").fill("offline-passphrase-2");
	await page.locator("#create-pass-2").fill("offline-passphrase-2");
	await page.getByRole("button", { name: "Create vault", exact: true }).click();
	await expect(page.getByRole("heading", { name: "Your vault" })).toBeVisible();
	await page.locator("#add-title").fill("Offline Passport");
	await page.getByRole("button", { name: "Add item", exact: true }).click();
	await expect(page.getByText("Offline Passport")).toBeVisible();

	// Wait for the service worker to control the page, then reload once
	// online so the SW serves the app shell from cache afterwards.
	await page.waitForFunction(async () => {
		const registration = await navigator.serviceWorker.ready;
		return registration.active?.state === "activated";
	});
	await page.reload();
	await expect(page.getByRole("heading", { name: "Unlock your vault" })).toBeVisible();

	await context.setOffline(true);
	await page.reload();
	await expect(page.getByRole("heading", { name: "Unlock your vault" })).toBeVisible();
	await page.locator("#unlock-pass").fill("offline-passphrase-2");
	await page.getByRole("button", { name: "Unlock", exact: true }).click();
	await expect(page.getByText("Offline Passport")).toBeVisible();
	await context.setOffline(false);
});
