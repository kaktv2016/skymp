# Acceptance Criteria — `launcher-cas-r2-live-migration` (Rev 1)

## Machine & Live R2 Criteria (`CAS-A1` – `CAS-A8`)

1. **`CAS-A1` Pre-Migration R2 Inventory:** Full paginated inventory of `frostveil-mods` saved before any mutation (`52` objects, `9,668,769,250 B`).
2. **`CAS-A2` Live R2 CAS Publication:** All unique Frostveil Modpack blobs uploaded to `cas/blobs/` and verified via HEAD/size before publishing Ed25519-signed `cas/manifests/<releaseId>.manifest.json` and `cas/latest.json`; zero restricted core game files (`RESTRICTED_BASENAMES`); zero private key/R2 secret leaks.
3. **`CAS-A3` Real R2 CAS Activation:** `PRODUCTION_CAS_CONFIG` points to `https://pub-276cbfc24fc84b30bbef7eaa4f57067c.r2.dev/cas/` with pinned public key `frostveil-modpack-publisher-20261016`, `enabled: true`, `allowTestKeys: false`, `allowLoopbackHttp: false`; fail-closed on signature/expiry/rollback/integrity errors (zero legacy fallback on security errors).
4. **`CAS-A4` Existing Installation Migration Reuse:** Verified against live R2 `cas/latest.json` — existing matching files reused via SHA-256 (`0` redundant downloads for unchanged files), missing/corrupt files downloaded individually from R2, player files/saves/settings/backups preserved.
5. **`CAS-A5` Live R2 Incremental Updates, Repair & Pre-Download:** Verified against live R2 (`cas/` + isolated `cas-test/` namespace): incremental 1-file & multi-file update, corrupt repair, Pause/Resume, bandwidth cap, transaction rollback, warm verification, and live R2 signed pre-download + cutover.
6. **`CAS-A6` Manifest-Aware R2 GC & Post-GC Integrity:** Complete reachable set verified, dry-run produced, explicit-key deletions executed, bucket re-enumerated, deletion receipt saved, and post-GC live R2 CAS install/repair confirmed passing.
7. **`CAS-A7` Security, Regression & Packaging:** Gate C PASS, Playwright PASS, Gate D Independent Security Review PASS, Gate F PASS on updated local NSIS installer (`--publish never`), ASAR audit clean, `PUBLIC_RELEASE_READY: false`, `NO NEW SKYMP SERVER`.
8. **`CAS-A8` Final Thai Delivery Report:** `FROSTVEIL_CAS_R2_MIGRATION_FINAL_REPORT.md` generated in Thai with real measurements (no synthetic fixture ratios substituted for real Modpack numbers), exact R2 before/peak/after usage, deletion receipt, and owner acceptance checklist.

## Owner Checks (`OWNER_PENDING` after automated & live R2 completion)

1. **`OC-CAS-01`:** Install updated local NSIS candidate (`perMachine: false`) over existing installation; confirm settings/backups preserved.
2. **`OC-CAS-02`:** Press **Play** on existing verified Skyrim installation -> confirm CAS reuses existing files (near-zero download, fast warm verify) and launches Skyrim + connects to existing server cleanly.
3. **`OC-CAS-03`:** Review `FROSTVEIL_CAS_R2_MIGRATION_FINAL_REPORT.md` (R2 before/after storage, deleted objects receipt, retained rollback/runtime objects, and future incremental publish instructions).
