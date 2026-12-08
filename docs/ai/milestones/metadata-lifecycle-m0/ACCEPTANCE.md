# M0 — Metadata Lifecycle & Automation Acceptance

Milestone: metadata-lifecycle-m0
Revision: 1

## Machine criteria

- `M0-A1 (Validator & TTL Audit)` — `docs/ops/METADATA_LIFECYCLE_POLICY.md` accurately documents all 5 metadata types (Runtime Policy, Server Pack, CAS Manifest, Pre-download Manifest, Launcher Update Metadata), exact source line constraints (`runtime/policy.ts:29`, `modpack/schema.ts:56`, `cas/manifest.ts:198`, `update-integrity.ts:131`), key expiries (`2027-10-16`), and backward-compatible rollout phases for `v0.2.0`.
- `M0-A2 (Safe Automated Renewal Guards)` — Focused fixture tests with disposable Ed25519 keys prove:
  - Expiring non-revoked runtime, pack, and CAS manifests renew cleanly with identical content/file hashes and **zero unchanged CAS blob re-uploads**.
  - Revoked or unauthorized release IDs / key IDs are refused before signing or publishing.
  - Concurrent renewal invocation is rejected cleanly by the renewal lock without corrupting state.
  - Same-version mutation conflicts are prevented (`VersionLedger` semver bump and monotonic CAS `sequence` increment enforced).
  - Post-publish readback mismatch fails with non-zero exit code and actionable diagnostic output.
  - Installed `v0.2.0` validators (`authenticateRuntimeCohort`, `authenticateRelease`, `verifyCasManifestEnvelope`) accept all generated compatible outputs and reject tampered/expired/over-TTL inputs.
- `M0-A3 (Zero Regression & Security)` — Full Launcher Gate C (`typecheck`, `build`, `npm test`) passes 100% (`0` failed, `0` skipped); `release-preflight.mjs` retains fail-closed public release gating; Gate D independent review passes with zero unresolved CRITICAL/HIGH findings; zero private keys or secrets appear in code, tests, or logs.

## Owner checks

- Owner reviews `docs/ops/METADATA_LIFECYCLE_POLICY.md` and the scheduled automation setup (GitHub Actions secrets or local Task Scheduler).
- Before **`2026-12-14T12:44:55Z` (19:44 Asia/Bangkok)**, Owner executes the verified dry-run and authorized renewal command (`npm run check:metadata` -> `node scripts/renew-metadata.mjs --renew --dry-run` -> authorized live renewal -> readback check) and confirms `npm run check:metadata` reports `OK`.
- No Skyrim gameplay test is required for `M0`; Launcher `v0.2.0` retail behavior remains unchanged.

## Definition of Done

All machine criteria (`M0-A1`–`M0-A3`) pass with retained receipts, Gate D independent review passes, `skyrim-rp-launcher` working tree is clean and scoped commits are ready on `dev/steam-runtime-normalization`, live R2/GitHub state was NOT mutated without authorization, Context Manager closeout checkpoint is saved, and Owner confirms acceptance of the lifecycle policy and renewal tooling.

## Rollback

Revert only the scoped `M0` commits on `skyrim-rp-launcher` (`git revert <commit>`) without touching R2 blobs, existing signed releases, or `v0.2.0` (`66c17321`) packaged installers. Existing manual `scripts/renew-metadata.mjs` from `6e52485` remains immediately usable as rollback fallback.
