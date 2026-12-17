# Crypto format (draft, finalised in S2)

Status: draft. S1 benchmarks the KDF; S2 freezes format version 1 and publishes test vectors. Any change after v1 needs a migration path.

## Envelope

The vault is a single versioned JSON envelope, stored in IndexedDB and used as the export/import file format:

```json
{
  "version": 1,
  "kdf": { "algo": "PBKDF2-HMAC-SHA256", "iterations": 600000, "salt": "<base64, 128-bit random>" },
  "verifier": { "iv": "<base64>", "ct": "<base64>" },
  "records": [ { "id": "<uuid>", "iv": "<base64>", "ct": "<base64>" } ]
}
```

## Rules

- Key: derived from the master passphrase with the KDF parameters stored in the envelope header. Salt is random per vault, generated at vault creation.
- Cipher: AES-256-GCM via Web Crypto. Fresh random 96-bit IV per encryption, never reused under the same key.
- Additional authenticated data: the record id and item type, so a ciphertext cannot be transplanted into another record.
- Verifier: a known check-string encrypted under the derived key. Unlock decrypts the verifier first; failure means wrong passphrase, reported cleanly without touching records.
- Plaintext record: the item object described in the data model (type, title, issuer, identifier, dates, amount, location, notes, timestamps). Dates live inside the encryption in v1; countdowns are computed after unlock.
- Errors: any GCM authentication failure is a hard error (tampered or corrupt data), never a partial render.

## Decisions still open (closed in S1/S2)

- PBKDF2 iteration count from the S1 benchmark (600k floor, ~1M target if mid-phone unlock stays near 1 s).
- Argon2id via a WASM library remains a v2 envelope option only if the benchmark argues for it; v1 is native Web Crypto only, zero third-party crypto.
