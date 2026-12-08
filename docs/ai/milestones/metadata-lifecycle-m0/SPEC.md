# M0 — Metadata Lifecycle & Automation

Milestone: metadata-lifecycle-m0
Revision: 2

## Goals

Eliminate recurring manual metadata expiry outages for Frostveil Launcher while preserving strict Ed25519 signing, integrity verification, anti-rollback ledgers, revocation-bypass resistance, cross-runner concurrency protection, idempotent recovery, fail-closed enforcement, and 100% backward compatibility with installed supported Launcher `v0.2.0` (`66c17321`).

## Requirements

1. **6-Hour Automation Cadence & Renewal Thresholds (Protected GitHub Actions Primary Model):**
   - Check all 5 metadata classes every **6 hours at minute `:17`** (`17 */6 * * *`) via Protected GitHub Actions workflow template (`docs/ops/metadata-renewal.workflow.yml`), targeting GitHub's verified default branch (`main`, public repository) with `Required reviewers: OFF` and `Selected branches: main ONLY` so scheduled runs execute autonomously without PR exposure.
   - Renew Runtime Policy and Server Pack when remaining validity is **`<= 96 hours`** (missed-run danger watchdog at `<= 72 hours`).
   - Renew Live Per-File CAS Manifest when remaining validity is **`<= 336 hours`** (14 days).
   - Keep the workflow strictly as a template (`Automation Configured = PENDING`, `Automation Operational = PENDING`) — NEVER upload production private keys or copy into `.github/workflows/metadata-renewal.yml` without explicit Scoped Owner Approval.
2. **Strict Hard 7-Day TTL for Legacy Launcher `v0.2.0`:**
   - Strictly enforce `1..7` integer days for Runtime Policy (`runtime/steam-1170.json`) and Server Pack (`pack-v1.0.x`) so installed `v0.2.0` (`src/main/runtime/policy.ts:29`, `src/main/modpack/schema.ts:56`) never rejects renewed payloads.
   - Keep `src/main/` completely untouched; keep Phase B (long-lived content + short-lived freshness/revocation separation) strictly as Architecture Design & offline contract (`scripts/lib/freshness-envelope.mjs`) — NO Launcher maintenance release (`v0.2.x`).
3. **Cross-Runner Concurrency Protection & Pre-Publish Remote State Verification:**
   - Protect against simultaneous Local CLI and GitHub Actions publication via a shared R2 distributed lease (`ops/metadata-renewal.lock.json`, `IfNoneMatch: '*'` on initial acquire, `IfMatch: existingETag` on stale takeover, active-expiry + owner-token guard on release) in addition to the local exclusive lockfile.
   - Re-read live remote state inside the lease before publishing: skip idempotently (`ALREADY_FRESH`, 0 PUTs) if already renewed above threshold (unless `--force`), and abort fail-closed (`REMOTE_STATE_DRIFT`) if live state drifted mid-flight.
4. **Idempotent Recovery:**
   - Runtime: R2 publish + HTTPS readback verification before atomic local write; automatic local convergence if R2 was already renewed.
   - Pack: Draft GitHub release -> upload assets -> sign/verify -> drift check -> publish (`draft: false`) -> readback verify; clean up orphaned drafts for `nextTag` on retry while failing closed if `nextTag` is already published.
   - CAS: Upload immutable manifest (`PUT #1`) -> HTTPS readback verify -> conditional pointer promotion (`PUT #2`, authoritative strong S3 `ETag` `IfMatch`) -> pointer readback verify. Partial publish or network failure leaves the live pointer untouched and retry recovers cleanly.
5. **Revocation Bypass Prevention:**
   - Enforce `docs/ops/metadata-revocations.json` across `revokedKeyIds`, `revokedReleaseIds`, `revokedPackVersions`, `revokedSequences`, **`revokedContentFingerprints`** (canonical inventory SHA-256), and **`revokedManifestHashes`** so renaming `releaseId`, bumping `sequence`, or bumping `version` cannot bypass a revoked artifact.
6. **Signing Key Rotation Plan:**
   - Publish `docs/ops/SIGNING_KEY_ROTATION_PLAN.md` covering separation of duties, planned dual-key overlap rotation (>= 90 days before `2027-10-16`), and emergency compromise kill-switch/replacement without exposing or moving any production private key.
7. **5-Class Metadata Health Check (`NOT_ACTIVE` vs `FAILED`):**
   - Inspect all 5 metadata classes (`runtimePolicy`, `serverPack`, `casManifest`, `predownloadManifest`, `launcherUpdateMetadata`).
   - Classify intentionally inactive optional classes (e.g., unstaged `cas/latest-predownload.json` HTTP 404 or unpublished Launcher release) as **`NOT_ACTIVE`** (`exit 0`), cleanly separated from **`EXPIRING_SOON`/`EXPIRED`** (`exit 2`) and **`FAILED`/`REVOKED`** (`exit 1`).
8. **Dry-Run Zero-Mutation Guarantee, 3 Production Ledgers, Legacy `v0.2.0` Zero-Redownload, & Zero Blob Re-Upload Proof:**
   - Prove `--dry-run` performs zero disk/R2/GitHub mutations.
   - Verify all 3 real production ledgers (`VersionLedger`, `CasManifestLedger`, `LauncherUpdateLedger`).
   - Prove frozen `v0.2.0` `CasClient` syncs renewed 90-day `seq=2` CAS manifests with `0` blob HTTP GETs and `0` modpack bytes re-downloaded.
   - Enforce a hard guard against any `cas/blobs/` PUT (`POLICY_VIOLATION`) and emit explicit `putRequests` counts (`total: 2`, `manifestPuts: 1`, `pointerPuts: 1`, `blobPuts: 0`) and `inventoryHashBefore === inventoryHashAfter`.
   - Separate 4 statuses clearly: `Renewal Tooling Implemented`, `AUTO_VERIFIED`, `Automation Configured`, and `Automation Operational`.

## Scope

- Hardening `skyrim-rp-launcher/scripts/lib/metadata-lifecycle.mjs`, `scripts/renew-metadata.mjs`, `docs/ops/metadata-revocations.json`, `docs/ops/METADATA_LIFECYCLE_POLICY.md`, `docs/ops/METADATA_RENEWAL_AUTOMATION.md`, `docs/ops/SIGNING_KEY_ROTATION_PLAN.md`, and `docs/ops/metadata-renewal.workflow.yml`.
- Automated unit, failure-injection, 3-ledger, revocation-bypass, and Legacy `v0.2.0` zero-redownload compatibility tests (`tests/metadata-lifecycle.test.mjs`, `tests/metadata-failure-injection.test.mjs`, `tests/metadata-legacy-v020-compat.test.mjs`).
- Governance records in `skymp/docs/ai/`.

## Exclusions

- No changes to `skyrim-rp-launcher/src/main/` (Launcher `v0.2.0` remains feature-frozen; Phase B stays Architecture Design only).
- No uploading production signing keys or activating `.github/workflows/metadata-renewal.yml` without explicit Scoped Owner Approval.
- No unauthorized live R2/GitHub mutations or CAS blob re-uploads.
- No expansion into `M1-B`, `M1-C`, `M2`, or Public Release (`PUBLIC_RELEASE_READY: false`).

## Constraints

- Preserve accepted Launcher `v0.2.0` live CAS baseline (`66c17321` + `6e52485`) and R2 bucket state.
- All automated tests run offline with disposable Ed25519 keys and inert local/loopback fixtures.
- Preserve existing `M1-A` (`multiplayer-prep-m1a`) implementation & local test server deployment without regression.

## Dependencies

- Launcher commit: aaa597244115a7968e6b534363caa8380631727d
- Required tools: git, node, npm, powershell

Requires clean sibling `skyrim-rp-launcher` checkout over `aaa59724` and existing `npm test` / `release-preflight.mjs` tooling.
