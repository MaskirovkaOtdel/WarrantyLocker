# Security policy

## Reporting a vulnerability

Report vulnerabilities privately through GitHub's "Report a vulnerability" button under the Security tab (private vulnerability reporting). Do not open a public issue for a vulnerability.

Please include: affected version or commit, a description of the issue, and reproduction steps or a proof of concept if you have one. Reports about the crypto core (envelope format, key derivation, IV handling) are especially welcome and should say which test vector or code path they concern.

## Scope

In scope: the Community Edition code in this repository - crypto core, vault lifecycle, storage, export/import, build and release pipeline.

Out of scope: vulnerabilities in a user's own browser or device, attacks that require malware already running on an unlocked device, and weak user passphrases. The threat model in `docs/THREAT-MODEL.md` defines what this software does and does not claim to protect against; reports are judged against it.

## Supported versions

Only the latest release is supported during early development (0.x).
