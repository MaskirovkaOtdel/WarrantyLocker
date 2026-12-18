// PBKDF2-HMAC-SHA256 benchmark for the S1 KDF decision (docs/CRYPTO.md).
// Run: npm run bench:kdf
// Measures WebCrypto deriveKey (PBKDF2 -> AES-256-GCM) wall time per
// iteration count, median of 3 runs. Reference hardware only - phone-class
// CPUs are slower; the decision in docs/CRYPTO.md accounts for that.

const COUNTS = [210_000, 310_000, 600_000, 900_000, 1_200_000];
const encoder = new TextEncoder();

async function derive(iterations) {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const baseKey = await crypto.subtle.importKey(
		"raw",
		encoder.encode("benchmark passphrase - not a real vault"),
		"PBKDF2",
		false,
		["deriveKey"],
	);
	const start = performance.now();
	await crypto.subtle.deriveKey(
		{ name: "PBKDF2", hash: "SHA-256", salt, iterations },
		baseKey,
		{ name: "AES-GCM", length: 256 },
		false,
		["encrypt", "decrypt"],
	);
	return performance.now() - start;
}

console.log(`# PBKDF2-HMAC-SHA256 deriveKey benchmark`);
console.log(`node ${process.version}, ${process.platform}/${process.arch}\n`);
console.log(`| iterations | median ms | runs (ms) |`);
console.log(`|---:|---:|---|`);
for (const count of COUNTS) {
	const runs = [];
	for (let i = 0; i < 3; i++) runs.push(await derive(count));
	const median = runs.sort((a, b) => a - b)[1];
	console.log(
		`| ${count.toLocaleString("en-US")} | ${median.toFixed(0)} | ${runs.map((r) => r.toFixed(0)).join(", ")} |`,
	);
}
