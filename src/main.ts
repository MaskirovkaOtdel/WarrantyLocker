import "./style.css";
import {
	expiryLabel,
	filterByType,
	groupByExpiry,
	searchItems,
} from "./lib/items";
import { type ItemDraft, VaultSession } from "./lib/session";
import {
	ITEM_TYPES,
	type ItemType,
	type VaultItem,
	WrongPassphraseError,
} from "./lib/vault";

// Vault UI. Screens: create, unlock, vault (S3 lifecycle + S4 full CRUD:
// add/edit/delete, search, type filter, expiry buckets with countdowns).

const session = new VaultSession();
const app = document.querySelector<HTMLElement>("#app");

let notice = "";
let editingId: string | null = null;
let searchQuery = "";
let typeFilter: ItemType | "all" = "all";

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

const BUCKET_STYLE: Record<string, string> = {
	expired: "text-red-400",
	within30: "text-amber-400",
	within90: "text-neutral-300",
	later: "text-neutral-400",
	none: "text-neutral-500",
};

function itemRow(item: VaultItem, now: Date, bucket: string): string {
	const meta = [item.type, item.identifier, item.issuer]
		.filter(Boolean)
		.map(esc)
		.join(" - ");
	return `
			<li class="flex items-center justify-between gap-3 rounded border border-neutral-800 px-4 py-3">
				<div>
					<p class="font-medium">${esc(item.title)}</p>
					<p class="text-xs text-neutral-400">${meta}</p>
					<p class="text-xs ${BUCKET_STYLE[bucket] ?? ""}">${esc(expiryLabel(item, now))}${item.expiresOn ? ` (${esc(item.expiresOn)})` : ""}</p>
				</div>
				<div class="flex shrink-0 gap-3">
					<button data-edit="${esc(item.id)}" class="text-sm text-sky-400 hover:text-sky-300">Edit</button>
					<button data-delete="${esc(item.id)}" class="text-sm text-red-400 hover:text-red-300">Delete</button>
				</div>
			</li>`;
}

function vaultScreen(): string {
	const now = new Date();
	const visible = filterByType(
		searchItems(session.unlockedItems, searchQuery),
		typeFilter,
	);
	const groups = groupByExpiry(visible, now);
	const listHtml = groups.length
		? groups
				.map(
					(group) => `
			<h3 class="mt-2 text-xs font-semibold uppercase tracking-wider ${BUCKET_STYLE[group.bucket]}">${group.label}</h3>
			<ul class="flex flex-col gap-2">${group.items.map((item) => itemRow(item, now, group.bucket)).join("")}</ul>`,
				)
				.join("")
		: '<p class="text-sm text-neutral-500">No items match.</p>';
	const filterOptions = ["all", ...ITEM_TYPES]
		.map(
			(t) =>
				`<option value="${t}"${t === typeFilter ? " selected" : ""}>${t}</option>`,
		)
		.join("");
	const editing = editingId
		? session.unlockedItems.find((i) => i.id === editingId)
		: undefined;
	const v = (value: string | null | undefined) => esc(value ?? "");
	return shell(`
		<div class="flex items-center justify-between">
			<h2 class="text-lg font-medium">Your vault</h2>
			<div class="flex gap-2">
				<button id="export-btn" class="rounded border border-neutral-600 px-3 py-1.5 text-sm hover:bg-neutral-800">Export</button>
				<button id="lock-btn" class="rounded border border-neutral-600 px-3 py-1.5 text-sm hover:bg-neutral-800">Lock</button>
			</div>
		</div>
		<form id="add-form" class="flex flex-col gap-3 rounded border border-neutral-800 px-4 py-4">
			<h3 class="text-sm font-medium">${editing ? "Edit item" : "Add an item"}</h3>
			<div class="grid grid-cols-2 gap-3">
				<label class="flex flex-col gap-1 text-sm">Type
					<select id="add-type" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2">${ITEM_TYPES.map((t) => `<option value="${t}"${editing?.type === t ? " selected" : ""}>${t}</option>`).join("")}</select>
				</label>
				<label class="flex flex-col gap-1 text-sm">Title
					<input id="add-title" required value="${v(editing?.title)}" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
				<label class="flex flex-col gap-1 text-sm">Issuer
					<input id="add-issuer" value="${v(editing?.issuer)}" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
				<label class="flex flex-col gap-1 text-sm">Identifier (serial / policy no.)
					<input id="add-identifier" value="${v(editing?.identifier)}" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
				<label class="flex flex-col gap-1 text-sm">Issued on
					<input id="add-issued" type="date" value="${v(editing?.issuedOn)}" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
				<label class="flex flex-col gap-1 text-sm">Expires on
					<input id="add-expires" type="date" value="${v(editing?.expiresOn)}" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
				<label class="flex flex-col gap-1 text-sm">Amount
					<input id="add-amount" type="number" step="0.01" min="0" value="${editing?.amount ?? ""}" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
				</label>
			</div>
			<label class="flex flex-col gap-1 text-sm">Where the physical document lives
				<input id="add-location" value="${v(editing?.location)}" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<label class="flex flex-col gap-1 text-sm">Notes
				<input id="add-notes" value="${v(editing?.notes)}" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<div class="flex gap-2">
				<button class="rounded bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-500">${editing ? "Save changes" : "Add item"}</button>
				${editing ? '<button type="button" id="cancel-edit-btn" class="rounded border border-neutral-600 px-4 py-2 text-sm hover:bg-neutral-800">Cancel edit</button>' : ""}
			</div>
		</form>
		<div class="flex gap-3">
			<label class="flex flex-1 flex-col gap-1 text-sm">Search
				<input id="search-input" placeholder="title, issuer, serial..." class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2" />
			</label>
			<label class="flex flex-col gap-1 text-sm">Type filter
				<select id="type-filter" class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2">${filterOptions}</select>
			</label>
		</div>
		<div class="flex flex-col gap-2">${listHtml}</div>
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
		editingId = null;
		searchQuery = "";
		typeFilter = "all";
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
			const amountRaw = field<HTMLInputElement>("add-amount").value;
			const draft: ItemDraft = {
				type: field<HTMLSelectElement>("add-type").value as ItemType,
				title: field<HTMLInputElement>("add-title").value,
				issuer: field<HTMLInputElement>("add-issuer").value,
				identifier: field<HTMLInputElement>("add-identifier").value,
				issuedOn: field<HTMLInputElement>("add-issued").value || null,
				expiresOn: field<HTMLInputElement>("add-expires").value || null,
				amount: amountRaw === "" ? null : Number(amountRaw),
				location: field<HTMLInputElement>("add-location").value,
				notes: field<HTMLInputElement>("add-notes").value,
			};
			try {
				if (editingId) {
					await session.updateItem(editingId, draft);
					notice = "Item updated.";
					editingId = null;
				} else {
					await session.addItem(draft);
					notice = "Item added.";
				}
			} catch (err) {
				notice = errorText(err);
			}
			render();
		});

	document.querySelector("#cancel-edit-btn")?.addEventListener("click", () => {
		editingId = null;
		notice = "";
		render();
	});

	for (const btn of document.querySelectorAll<HTMLButtonElement>(
		"[data-edit]",
	)) {
		btn.addEventListener("click", () => {
			editingId = btn.dataset.edit ?? null;
			notice = "";
			render();
		});
	}

	for (const btn of document.querySelectorAll<HTMLButtonElement>(
		"[data-delete]",
	)) {
		btn.addEventListener("click", async () => {
			const id = btn.dataset.delete ?? "";
			await session.removeItem(id);
			if (editingId === id) editingId = null;
			notice = "Item deleted.";
			render();
		});
	}

	const searchInput = document.querySelector<HTMLInputElement>("#search-input");
	if (searchInput) searchInput.value = searchQuery;
	searchInput?.addEventListener("input", () => {
		searchQuery = searchInput.value;
		render();
		const restored = document.querySelector<HTMLInputElement>("#search-input");
		restored?.focus();
		restored?.setSelectionRange(restored.value.length, restored.value.length);
	});

	document
		.querySelector<HTMLSelectElement>("#type-filter")
		?.addEventListener("change", (event) => {
			typeFilter = (event.target as HTMLSelectElement).value as
				| ItemType
				| "all";
			render();
		});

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

// PWA: register the hand-written service worker so the hosted build works
// fully offline after first load. The single-file release has no worker to
// register (file: protocol) - registration is best-effort and silent.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
	navigator.serviceWorker.register("/sw.js").catch(() => {});
}

session.onChange = render;
document.addEventListener("visibilitychange", () => {
	session.handleVisibility(document.hidden);
});
document.addEventListener("pointerdown", () => session.touch());
document.addEventListener("keydown", () => session.touch());

void session.init().then(render);
