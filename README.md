# WarrantyLocker

Zero-knowledge local vault for vital documents, receipts and warranty numbers. Encrypted in your browser with a master passphrase - no server, no account, no network calls.

> Status: v0.1.0 - S1-S5 complete (crypto core, lifecycle, CRUD, PWA/offline). Still young software: keep an exported backup, and do not store anything you cannot afford to lose.

## Screenshots

Fake demo data only - the app never sees a server, so screenshots can only ever come from a local demo vault.

![Create your vault](docs/img/create.png)

![Vault with expiry buckets and countdowns](docs/img/vault.png)

## What it is

WarrantyLocker stores the *metadata* of the documents you scramble to find when something breaks: purchase receipts, lease agreements, ID and passport numbers, warranty and policy numbers, with expiry countdowns for all of them.

Everything is encrypted locally with AES-256-GCM (Web Crypto) under a key derived from your master passphrase. Plaintext exists only in memory while the vault is unlocked. There is no backend, no account, and no recovery: **if you lose the passphrase, the vault is gone. That is the product, not a bug.**

## Provably offline

"No network calls" is a testable claim here, not a promise:

- The app ships with a Content Security Policy of `connect-src 'none'`.
- No analytics, no telemetry, no external fonts or assets. Everything is bundled.
- The end-to-end test suite fails the build if the app makes any external request during unlock, CRUD or export flows.
- The release build is a single self-contained `.html` file. Download it, verify it, run it airgapped forever.

Open your browser's network tab while using it and check for yourself.

## Threat model (short version)

Protects against: a lost or stolen device or backup file, a leaked export, brief casual access to your machine (auto-lock), and tampering (GCM authentication fails loudly).

Does **not** protect against: malware or keyloggers on an unlocked device, a weak passphrase (the key-derivation cost mitigates brute force, it does not save a bad passphrase), or a forgotten passphrase.

Full version: [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md). Crypto format: [docs/CRYPTO.md](docs/CRYPTO.md).

## Roadmap

- S1: scaffold, CI, KDF benchmark (PBKDF2 iteration tuning)
- S2: crypto core - versioned encrypted envelope, test vectors
- S3: vault lifecycle - create, unlock, lock, auto-lock, IndexedDB, encrypted export/import
- S4: item CRUD, search, expiry buckets and countdowns
- S5: PWA, offline proof tests, first release (done - v0.1.0)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Note that crypto-core changes have extra rules, and UI/docs work is the right entry point for first-time contributors.

## Security

See [SECURITY.md](SECURITY.md). Please report vulnerabilities privately through GitHub, never as public issues.

## License

MIT
