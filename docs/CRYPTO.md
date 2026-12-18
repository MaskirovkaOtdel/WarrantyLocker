# Crypto format v1 (frozen in S2)

Status: frozen. S1 benchmarked the KDF; S2 froze format version 1 and published test vectors (`src/lib/vault.test.ts`). Any change after v1 needs a migration path.

## Envelope

The vault is a single versioned JSON envelope, stored in IndexedDB and used as the export/import file format:

```json
{
  "version": 1,
  "kdf": { "algo": "PBKDF2-HMAC-SHA256", "iterations": 600000, "salt": "<base64, 128-bit random>" },
  "verifier": { "iv": "<base64>", "ct": "<base64>" },
  "records": [ { "id": "<uuid>", "type": "warranty", "iv": "<base64>", "ct": "<base64>" } ]
}
```

The record `type` is stored in the clear as routing metadata: it is half of the GCM additional authenticated data, so it must be known before decryption can start. Titles, identifiers, dates, amounts and notes stay inside the ciphertext. The AAD itself is the string `warrantylocker:record:v1:<id>:<type>`; the verifier uses AAD `warrantylocker:verifier:v1` and the check-string `WarrantyLocker verifier v1`.

## Rules

- Key: derived from the master passphrase with the KDF parameters stored in the envelope header. Salt is random per vault, generated at vault creation.
- Cipher: AES-256-GCM via Web Crypto. Fresh random 96-bit IV per encryption, never reused under the same key.
- Additional authenticated data: the record id and item type, so a ciphertext cannot be transplanted into another record.
- Verifier: a known check-string encrypted under the derived key. Unlock decrypts the verifier first; failure means wrong passphrase, reported cleanly without touching records.
- Plaintext record: the item object described in the data model (type, title, issuer, identifier, dates, amount, location, notes, timestamps). Dates live inside the encryption in v1; countdowns are computed after unlock.
- Errors: any GCM authentication failure is a hard error (tampered or corrupt data), never a partial render. The core exposes three distinct failures: `WrongPassphraseError` (verifier did not decrypt - records are never touched), `TamperError` (a record failed authentication, including ciphertext transplants and rewritten record types, which the AAD binding catches), and `EnvelopeError` (not a well-formed v1 envelope: bad JSON, future version, foreign KDF, malformed record).

## KDF decision (S1, closed)

Benchmark: `npm run bench:kdf` (scripts/bench-kdf.mjs), WebCrypto PBKDF2-HMAC-SHA256 -> AES-256-GCM deriveKey, median of 3 runs, Node v24 on linux/x64 (server-class core):

| iterations | median ms |
|---:|---:|
| 210,000 | 53 |
| 310,000 | 79 |
| 600,000 | 150 |
| 900,000 | 220 |
| 1,200,000 | 300 |

Mid-range phone cores run SHA-256 roughly 3-5x slower than this reference core, which puts 600k at ~0.5-0.75 s per unlock on a mid phone - inside the 0.5-1 s target band - and 1.2M at ~0.9-1.5 s, over it on slower devices.

**Decision: 600,000 iterations** (`DEFAULT_ITERATIONS` in src/lib/kdf.ts). It is the OWASP recommendation for PBKDF2-HMAC-SHA256, it keeps unlock acceptable on low hardware, and the count is stored per vault in the envelope header, so the default can rise later without invalidating existing vaults. A device-calibrated count at vault creation (measure, then raise up to a cap on fast hardware) is a recorded S3 option, not v1 behaviour.

Argon2id via a WASM library remains a v2 envelope option; v1 is native Web Crypto only, zero third-party crypto.
