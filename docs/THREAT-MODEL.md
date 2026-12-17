# Threat model

## Assets

- Document metadata stored in the vault: titles, issuers, identifier numbers (policy, serial, member), issue/expiry dates, amounts, notes, and where the physical document lives.
- The master passphrase and the derived encryption key (memory only, while unlocked).

## Adversaries in scope

- Someone who obtains the device, the browser profile, or an exported vault file, without the passphrase.
- Someone with brief physical access to a machine where the vault exists but is locked.
- Tampering with a stored or exported vault file.

## Protections

- AES-256-GCM authenticated encryption for every record; tampering fails decryption loudly instead of returning altered data.
- Key derived from the passphrase with a deliberately expensive KDF (PBKDF2-HMAC-SHA256, iteration count tuned by benchmark, target 500 ms to 1 s on a mid-range phone) and a random per-vault salt.
- Record id and type are bound as GCM additional authenticated data, so ciphertext cannot be moved between records.
- A fresh random IV per record; IV reuse under one key is treated as a critical bug.
- Auto-lock on timeout and on tab hide; locking drops key material and plaintext state.
- Content Security Policy `connect-src 'none'`; no analytics, telemetry, or external assets; CI fails if the app attempts an external request.

## Out of scope (stated plainly)

- Malware, keyloggers, or a compromised browser/OS on the device while the vault is unlocked.
- A weak passphrase. KDF cost slows brute force; it does not rescue `password123`.
- Shoulder surfing, coercion, or the user being tricked into exporting an unlocked vault.
- Recovery. There is no reset, no backdoor, and no support path that restores a forgotten passphrase. The encrypted export file is the backup story.
