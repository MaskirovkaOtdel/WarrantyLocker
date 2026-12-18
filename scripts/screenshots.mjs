// Generate the README screenshots with FAKE demo data only.
// Run after `npm run build`:  node scripts/screenshots.mjs
// Serves dist/ via vite preview, drives Chromium through the real UI.

import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const BASE = "http://localhost:4173";
const PASS = "demo-passphrase-screenshots";

function isoInDays(days) {
	const d = new Date();
	d.setDate(d.getDate() + days);
	const pad = (n) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const preview = spawn("npx", ["vite", "preview", "--port", "4173"], {
	stdio: "ignore",
});
await new Promise((resolve) => setTimeout(resolve, 2500));

try {
	await mkdir("docs/img", { recursive: true });
	const browser = await chromium.launch();
	const page = await browser.newPage({
		viewport: { width: 880, height: 1000 },
		deviceScaleFactor: 2,
	});
	await page.goto(BASE);
	await page.screenshot({ path: "docs/img/create.png" });

	await page.locator("#create-pass").fill(PASS);
	await page.locator("#create-pass-2").fill(PASS);
	await page.getByRole("button", { name: "Create vault", exact: true }).click();
	await page.getByRole("heading", { name: "Your vault" }).waitFor();

	const demoItems = [
		{ type: "passport", title: "Passport", issuer: "Hellenic Republic", identifier: "AN0000000 (fake)", expires: isoInDays(400) },
		{ type: "warranty", title: "Washing machine warranty", issuer: "Demo Appliances", identifier: "WM-FAKE-2024", expires: isoInDays(12) },
		{ type: "receipt", title: "Laptop receipt", issuer: "Demo Store", identifier: "INV-0000 (fake)", expires: isoInDays(-30) },
		{ type: "insurance", title: "Car insurance", issuer: "Demo Insurance", identifier: "POL-FAKE-88", expires: isoInDays(60) },
	];
	for (const item of demoItems) {
		await page.locator("#add-type").selectOption(item.type);
		await page.locator("#add-title").fill(item.title);
		await page.locator("#add-issuer").fill(item.issuer);
		await page.locator("#add-identifier").fill(item.identifier);
		await page.locator("#add-expires").fill(item.expires);
		await page.getByRole("button", { name: "Add item", exact: true }).click();
		await page.locator("li").filter({ hasText: item.title }).waitFor();
	}
	await page.screenshot({ path: "docs/img/vault.png", fullPage: true });
	await browser.close();
	console.log("screenshots written to docs/img/");
} finally {
	preview.kill();
}
