# Contributing

## Branch model

- The maintainer commits and merges to `main`.
- Everyone else: branch from `dev/experimental`, open a pull request for review. Nobody else merges to `main`.
- Every pull request needs green CI (lint, typecheck, unit tests, build, bundle budget) before review.

## Commit types and releases

Releases and release notes are generated from commit types, and the version bump follows the biggest change in the release:

- `feat:` - minor bump
- `fix:` - patch bump
- `feat!:` / `BREAKING CHANGE:` - major bump
- `docs:`, `test:`, `chore:`, `ci:`, `refactor:` - no direct bump

## Crypto-core rules

The crypto core (`src/lib/crypto*`, envelope format, key derivation) is **not** a good-first-issue area.

- Changes require published test vectors covering the change (round-trip, tamper detection, wrong passphrase, IV uniqueness).
- Changes require a second review pass focused only on the cryptography.
- The envelope format is versioned. Any format change needs a migration path and a note in `docs/CRYPTO.md`.

## Dependencies

Runtime dependencies are effectively frozen at zero beyond the platform (Web Crypto, IndexedDB). For a vault, the dependency tree is attack surface.

- No new runtime dependency without a written justification in the pull request.
- Dev dependencies are allowed when they replace more tooling than they add (one linter, one test runner, one bundler).

## Good first issues

UI, accessibility, documentation, translations and test coverage for non-crypto modules are labelled `good first issue` and are the intended entry point.
