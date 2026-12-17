import "./style.css";

// S1 placeholder shell. Vault creation and unlock land in S3;
// the crypto core lands in S2 (see docs/CRYPTO.md).
const app = document.querySelector<HTMLElement>("#app");

if (app) {
	app.innerHTML = `
		<section class="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
			<h1 class="text-3xl font-semibold tracking-tight">WarrantyLocker</h1>
			<p class="text-neutral-400">
				Zero-knowledge local vault for vital documents, receipts and warranty numbers.
				Under construction - crypto core first, UI second.
			</p>
		</section>`;
}
