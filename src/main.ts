import "./style.css";
import { VaultSession } from "./lib/session";
import { ITEM_TYPES, type ItemType, WrongPassphraseError } from "./lib/vault";

// Vault lifecycle UI (S3). Screens: create, unlock, vault.
// Full CRUD/search/expiry views land in S4; this is the lifecycle shell
// plus the minimal add/list the S3 gate exercises.

const session = new VaultSession();
const app = document.querySelector<HTMLElement>("#app");

let notice = "";

function esc(text: string): string {
	return text
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

function shell(inner: string): string {
	return `
	<section class="mx-auto flex min-h-screen w-full max-w-xl flex-col gap-6 px-6 py-10">
		<header class="flex items-baseline justify-between">
			<h1 class="text-2xl font-semibold tracking-tight">WarrantyLocker</h1>
			<span class="text-xs text-neutral-500">local only - no server, no account</span>
		</header>
		${notice ? `<p class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-neutral-300" role="status">${esc(notice)}</p>` : ""}
		${inner}
	</section>`;
}

function errorText(err: unknown): string {
	if (err instanceof WrongPassphraseError)
		return "Wrong passphrase. Nothing was decrypted.";
	return err instanceof Error ? err.message : "Something went wrong.";
}

function createScreen(): string {
	return shell(`
		<form id="create-form" class="flex flex-col gap-3">
			<h2 class="text-lg font-medium">Create your vault</h2>
			<p class="text-sm text-neutral-400">
				Your passphrase encrypts everything on this device. There is no
				recovery, no reset and no backdoor - if you lose it, the vault is lost.
			</p>
			<label class="flex flex-col gap-1 text-sm">Master passphrase
				<input id="create-pass" type="password" required minlength="8" autocomplete="new-password"
					class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<label class="flex flex-col gap-1 text-sm">Repeat passphrase
				<input id="create-pass-2" type="password" required autocomplete="new-password"
					class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<button class="rounded bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-500">Create vault</button>
		</form>
		${importSection(false)}`);
}

function unlockScreen(): string {
	return shell(`
		<form id="unlock-form" class="flex flex-col gap-3">
			<h2 class="text-lg font-medium">Unlock your vault</h2>
			<label class="flex flex-col gap-1 text-sm">Master passphrase
				<input id="unlock-pass" type="password" required autocomplete="current-password"
					class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<button class="rounded bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-500">Unlock</button>
		</form>
		${importSection(false)}`);
}

function importSection(mergeAllowed: boolean): string {
	return `
	<details class="rounded border border-neutral-800 px-4 py-3">
		<summary class="cursor-pointer text-sm font-medium">Import a vault export</summary>
		<form id="import-form" class="mt-3 flex flex-col gap-3">
			<label class="flex flex-col gap-1 text-sm">Export file (.json)
				<input id="import-file" type="file" accept="application/json" required
					class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<label class="flex flex-col gap-1 text-sm">That vault's passphrase
				<input id="import-pass" type="password" required
					class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<label class="flex flex-col gap-1 text-sm">Mode
				<select id="import-mode" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2">
					<option value="replace">Replace this device's vault</option>
					${mergeAllowed ? '<option value="merge">Merge into current vault (new ids, nothing overwritten)</option>' : ""}
				</select>
			</label>
			<button class="rounded border border-neutral-600 px-4 py-2 text-sm hover:bg-neutral-800">Import</button>
		</form>
	</details>`;
}

function vaultScreen(): string {
	const items = session.unlockedItems;
	const rows = items
		.map(
			(item) => `
			<li class="flex items-center justify-between gap-3 rounded border border-neutral-800 px-4 py-3">
				<div>
					<p class="font-medium">${esc(item.title)}</p>
					<p class="text-xs text-neutral-400">${esc(item.type)} - ${esc(item.identifier)}${item.expiresOn ? ` - expires ${esc(item.expiresOn)}` : ""}</p>
				</div>
				<button data-delete="${esc(item.id)}" class="text-sm text-red-400 hover:text-red-300">Delete</button>
			</li>`,
		)
		.join("");
	const typeOptions = ITEM_TYPES.map(
		(t) => `<option value="${t}">${t}</option>`,
	).join("");
	return shell(`
		<div class="flex items-center justify-between">
			<h2 class="text-lg font-medium">Your vault</h2>
			<div class="flex gap-2">
				<button id="export-btn" class="rounded border border-neutral-600 px-3 py-1.5 text-sm hover:bg-neutral-800">Export</button>
				<button id="lock-btn" class="rounded border border-neutral-600 px-3 py-1.5 text-sm hover:bg-neutral-800">Lock</button>
			</div>
		</div>
		<form id="add-form" class="flex flex-col gap-3 rounded border border-neutral-800 px-4 py-4">
			<h3 class="text-sm font-medium">Add an item</h3>
			<div class="grid grid-cols-2 gap-3">
				<label class="flex flex-col gap-1 text-sm">Type
					<select id="add-type" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2">${typeOptions}</select>
				</label>
				<label class="flex flex-col gap-1 text-sm">Title
					<input id="add-title" required class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
				<label class="flex flex-col gap-1 text-sm">Issuer
					<input id="add-issuer" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
				<label class="flex flex-col gap-1 text-sm">Identifier (serial / policy no.)
					<input id="add-identifier" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
				<label class="flex flex-col gap-1 text-sm">Issued on
					<input id="add-issued" type="date" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
				<label class="flex flex-col gap-1 text-sm">Expires on
					<input id="add-expires" type="date" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
			</div>
			<label class="flex flex-col gap-1 text-sm">Where the physical document lives
				<input id="add-location" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<label class="flex flex-col gap-1 text-sm">Notes
				<input id="add-notes" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<button class="rounded bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-500">Add item</button>
		</form>
		<ul class="flex flex-col gap-2">${rows || '<li class="text-sm text-neutral-500">No items yet.</li>'}</ul>
		${importSection(true)}
		<button id="destroy-btn" class="self-start text-sm text-red-400 hover:text-red-300">Destroy vault on this device</button>
		<p class="text-xs text-neutral-500">Auto-locks after 5 minutes idle and when the tab is hidden. Plaintext exists only in memory while unlocked.</p>`);
}

function field<T extends HTMLElement>(id: string): T {
	const el = document.querySelector<T>(`#${id}`);
	if (!el) throw new Error(`missing element #${id}`);
	return el;
}

function wireImport(): void {
	const form = document.querySelector<HTMLFormElement>("#import-form");
	if (!form) return;
	form.addEventListener("submit", async (event) => {
		event.preventDefault();
		try {
			const file = field<HTMLInputElement>("import-file").files?.[0];
			if (!file) throw new Error("Choose an export file first.");
			const text = await file.text();
			const mode = field<HTMLSelectElement>("import-mode").value as
				| "replace"
				| "merge";
			const count = await session.importJson(
				text,
				field<HTMLInputElement>("import-pass").value,
				mode,
			);
			notice = `Imported ${count} item(s).`;
		} catch (err) {
			notice = errorText(err);
		}
		render();
	});
}

function render(): void {
	if (!app) return;
	if (session.status === "no-vault") app.innerHTML = createScreen();
	else if (session.status === "locked") app.innerHTML = unlockScreen();
	else app.innerHTML = vaultScreen();

	document
		.querySelector("#create-form")
		?.addEventListener("submit", async (event) => {
			event.preventDefault();
			const pass = field<HTMLInputElement>("create-pass").value;
			if (pass !== field<HTMLInputElement>("create-pass-2").value) {
				notice = "The two passphrases do not match.";
				render();
				return;
			}
			try {
				await session.create(pass);
				notice = "Vault created. Keep an exported backup somewhere safe.";
			} catch (err) {
				notice = errorText(err);
			}
			render();
		});

	document
		.querySelector("#unlock-form")
		?.addEventListener("submit", async (event) => {
			event.preventDefault();
			try {
				await session.unlock(field<HTMLInputElement>("unlock-pass").value);
				notice = "";
			} catch (err) {
				notice = errorText(err);
			}
			render();
		});

	document.querySelector("#lock-btn")?.addEventListener("click", () => {
		notice = "";
		session.lock();
	});

	document.querySelector("#export-btn")?.addEventListener("click", () => {
		const blob = new Blob([session.exportJson()], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = "warrantylocker-vault.json";
		link.click();
		URL.revokeObjectURL(url);
		notice = "Export downloaded. It is encrypted - safe to store anywhere.";
		render();
	});

	document
		.querySelector("#add-form")
		?.addEventListener("submit", async (event) => {
			event.preventDefault();
			try {
				await session.addItem({
					type: field<HTMLSelectElement>("add-type").value as ItemType,
					title: field<HTMLInputElement>("add-title").value,
					issuer: field<HTMLInputElement>("add-issuer").value,
					identifier: field<HTMLInputElement>("add-identifier").value,
					issuedOn: field<HTMLInputElement>("add-issued").value || null,
					expiresOn: field<HTMLInputElement>("add-expires").value || null,
					amount: null,
					location: field<HTMLInputElement>("add-location").value,
					notes: field<HTMLInputElement>("add-notes").value,
				});
				notice = "Item added.";
			} catch (err) {
				notice = errorText(err);
			}
			render();
		});

	for (const btn of document.querySelectorAll<HTMLButtonElement>(
		"[data-delete]",
	)) {
		btn.addEventListener("click", async () => {
			await session.removeItem(btn.dataset.delete ?? "");
			notice = "Item deleted.";
			render();
		});
	}

	document
		.querySelector("#destroy-btn")
		?.addEventListener("click", async () => {
			if (
				!window.confirm(
					"Destroy the vault on this device? There is no recovery.",
				)
			)
				return;
			await session.destroy();
			notice = "Vault destroyed on this device.";
			render();
		});

	wireImport();
}

session.onChange = render;
document.addEventListener("visibilitychange", () => {
	session.handleVisibility(document.hidden);
});
document.addEventListener("pointerdown", () => session.touch());
document.addEventListener("keydown", () => session.touch());

void session.init().then(render);
