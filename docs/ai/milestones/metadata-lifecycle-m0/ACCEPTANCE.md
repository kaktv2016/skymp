# M0 — Metadata Lifecycle & Automation Acceptance

Milestone: metadata-lifecycle-m0
Revision: 2

## Machine criteria

- `M0-A1 (6h Policy, 7d Cap, Key Rotation & 4-Stage Status)` — `docs/ops/METADATA_LIFECYCLE_POLICY.md`, `docs/ops/METADATA_RENEWAL_AUTOMATION.md`, `docs/ops/SIGNING_KEY_ROTATION_PLAN.md`, `docs/ops/M0_FINAL_QUALIFICATION_EVIDENCE.md`, and `docs/ops/metadata-renewal.workflow.yml` define the 6-hour (`17 */6 * * *`) Protected GitHub Actions template on default branch `main` (`Required reviewers: OFF`, `main`-only branch rule, `<= 96h` Runtime/Pack, `<= 336h` CAS, `<= 72h` missed-run watchdog, `if: failure()` summary + optional webhook), strict `<= 7d` legacy `v0.2.0` cap, Phase B as Architecture Design only, Legacy `v0.2.0` emergency revocation limitations, routine & emergency key rotation without exposing production keys, Closed Alpha matrix reconciliation (`> 96h` steady state), and separated readiness statuses (`IMPLEMENTED`, `AUTO_VERIFIED`, `Automation Configured: PENDING`, `Automation Operational: PENDING`, `M0 OWNER_ACCEPTED: PENDING`). `.github/workflows/metadata-renewal.yml` is NOT created and `src/main/` has zero diff vs `66c17321`.
- `M0-A2 (Cross-Runner Concurrency, Pre-Publish Verification & Idempotent Recovery)` — `tests/metadata-failure-injection.test.mjs` proves:
  - Shared R2 distributed lease (`ops/metadata-renewal.lock.json`) blocks simultaneous Local vs GitHub Actions runners, recovers expired leases atomically via `IfMatch` CAS, and prevents expired-lease TOCTOU deletion on `release()`.
  - Pre-publish remote state verification skips idempotently (`ALREADY_FRESH`, 0 PUTs) when already fresh and aborts fail-closed on `REMOTE_STATE_DRIFT`.
  - Partial CAS publish failure (manifest PUT #1 succeeds, pointer PUT #2 fails) leaves live pointer intact and recovers cleanly on retry; Runtime network failure leaves local file untouched and converges local if R2 already succeeded; Pack draft reconciliation cleans orphaned drafts and aborts if `nextTag` is already published.
  - `--dry-run` performs `0` disk, R2, and GitHub mutations.
- `M0-A3 (Revocation Bypass Defense & 3 Production Ledgers)` — `tests/metadata-lifecycle.test.mjs` proves:
  - Revocation cannot be bypassed by changing `releaseId`, bumping `sequence`, or bumping `version` (`revokedContentFingerprints`, `revokedManifestHashes`, `revokedSequences`, `revokedPackVersions`, `revokedReleaseIds`, `revokedKeyIds`).
  - All 3 real compiled production ledgers (`VersionLedger`, `CasManifestLedger`, `LauncherUpdateLedger`) enforce downgrade refusal and same-version/same-sequence mutation refusal.
- `M0-A4 (5-Class Health Check — NOT_ACTIVE vs FAILED)` — `npm run check:metadata` and unit tests inspect all 5 metadata classes (`runtimePolicy`, `serverPack`, `casManifest`, `predownloadManifest`, `launcherUpdateMetadata`), returning `exit 0` for `OK`/`NOT_ACTIVE`, `exit 2` for any class `EXPIRING_SOON`/`EXPIRED` (including Class 5), and `exit 1` for `FAILED`/`REVOKED`.
- `M0-A5 (Legacy Launcher v0.2.0 Zero-Redownload & Zero CAS Blob Re-Upload)` — `tests/metadata-legacy-v020-compat.test.mjs` proves real frozen `v0.2.0` `CasClient` syncing from `seq=1` to renewed 90-day `seq=2` achieves `blobsDownloaded === 0`, `bytesDownloaded === 0`, `httpRequests === 0` (`0` `/blobs/*` HTTP GETs), and `100%` file reuse; CAS renewal workflow enforces `POLICY_VIOLATION` on any `cas/blobs/` PUT and reports `putRequests: { total: 2, manifestPuts: 1, pointerPuts: 1, blobPuts: 0 }` with `inventoryHashBefore === inventoryHashAfter`.
- `M0-A6 (Full Regression & Gate D PASS)` — Full Launcher Gate C (`typecheck`, `build`, `npm test`) passes 100% (`0` fail, `0` skip); `release-preflight.mjs` remains fail-closed (`publicReleaseReady: false`); Gate D independent security & reliability review returns **`PASS`** (`0` HIGH/MEDIUM/LOW).

## Owner checks

- **Manual Acceptance Checklist for `M0` Closure (`OWNER_ACCEPTED`):**
  1. Review [METADATA_LIFECYCLE_POLICY.md](../../../../skyrim-rp-launcher/docs/ops/METADATA_LIFECYCLE_POLICY.md), [METADATA_RENEWAL_AUTOMATION.md](../../../../skyrim-rp-launcher/docs/ops/METADATA_RENEWAL_AUTOMATION.md), [SIGNING_KEY_ROTATION_PLAN.md](../../../../skyrim-rp-launcher/docs/ops/SIGNING_KEY_ROTATION_PLAN.md), and [metadata-renewal.workflow.yml](../../../../skyrim-rp-launcher/docs/ops/metadata-renewal.workflow.yml).
  2. Run `npm run check:metadata` in `skyrim-rp-launcher/` and confirm all 5 classes report accurately (`OK` / `NOT_ACTIVE`).
  3. **Live Renewal (Before `2026-12-14T12:44:55Z` / `19:44` Asia/Bangkok, Owner-Authorized):** Run `--dry-run` first, then execute authorized live `--renew --days 7 --force` & `--renew-pack --days 7 --force` (and optionally `--renew-cas --days 90`), verify `npm run check:metadata` reports `OK`, and verify installed `v0.2.0` launches cleanly with `0 B` modpack re-download.
  4. **Protected GitHub Actions Activation (Separate Scoped Owner Approval):** Create Protected Environment `metadata-renewal` with scoped secrets, copy template to `.github/workflows/metadata-renewal.yml`, verify `workflow_dispatch` `dry_run: true` (`Automation Configured = YES`), then verify first live scheduled 6-hour run (`Automation Operational = YES`).

## Definition of Done

All machine criteria (`M0-A1`–`M0-A6`) pass with retained receipts, Gate D passes with `0` open findings, `src/main/` and `.github/workflows/` remain untouched, live R2/GitHub state was NOT mutated without authorization, all 4 readiness statuses are explicitly separated, both repositories are cleanly committed, and Owner confirms `M0` acceptance (after which `M1-A` is already implemented/verified and ready for Owner acceptance under Option A).

## Rollback

Revert only the scoped `M0` commits on `skyrim-rp-launcher` (`git revert <commit>`) without touching R2 blobs, existing signed releases, or `v0.2.0` (`66c17321`) packaged installers. Existing `scripts/renew-metadata.mjs` from `6e52485` remains immediately usable as rollback fallback.
