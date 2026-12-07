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

## Observed Verification Record (2026-12-07 Asia/Bangkok)

- **`CAS-A1` Pre-Migration R2 Inventory:** `AUTO_VERIFIED` — `cas-01-pre-migration-inventory.json` (`52` objects, `9,668,769,250 B` / `9,220.86 MiB`).
- **`CAS-A2` Live R2 CAS Publication:** `LIVE_R2_VERIFIED` — `cas-02-r2-upload-receipt.json` (`6,636` unique blobs / `7,574,032,656 B`, `frostveil-modpack-1.0.22.manifest.json` `3,944,786 B`, `cas/latest.json` `333 B`, Ed25519 key `frostveil-modpack-publisher-20261016`, `0` restricted core files, `0` secret leaks).
- **`CAS-A3` Real R2 CAS Activation:** `AUTO_VERIFIED` — `66c17321` (`PRODUCTION_CAS_CONFIG.enabled: true`, HTTPS R2 `/cas/`, pinned public key, `allowTestKeys: false`, `allowLoopbackHttp: false`, `allowLegacyFallback: false`).
- **`CAS-A4` Existing Installation Migration Reuse:** `LIVE_R2_VERIFIED` — `T1` (`7,391/7,391` reused on real Skyrim read-only, `0 B` downloaded) + `T3` (`15` reused, `2` fetched = `829 B`, player saves/INIs preserved).
- **`CAS-A5` Live R2 Incremental Updates, Repair & Pre-Download:** `LIVE_R2_VERIFIED` — `T2`–`T10` (`10/10 PASS` in `cas-04-05-live-verification.json`).
- **`CAS-A6` Manifest-Aware R2 GC & Post-GC Integrity:** `LIVE_R2_VERIFIED` — `cas-06-deletion-receipt.json` (`79` obsolete objects / `9,252.09 MiB` deleted, `0` errors) + `cas-06-post-gc-verify.json` (`6,640` objects / `7,229.73 MiB`, `6,636/6,636` active blobs + `runtime/steam-1170.json` + client pin verified).
- **`CAS-A7` Security, Regression & Packaging:** `AUTO_VERIFIED` — Gate C `frostveil-C-4a258478` (`649/649` exit 0), Playwright `4/4` PASS, Gate D `e1034b68` (`PASS_WITH_NOTES` -> 4/4 notes resolved), Gate F `frostveil-F-7d09f0c5` (exit 0 on `SkyrimRPLauncher-0.2.0-x64-local.exe` SHA-256 `6022ADF7...BEC10BF`), ASAR audit clean, `PUBLIC_RELEASE_READY: false`, `NO NEW SKYMP SERVER`.
- **`CAS-A8` Final Thai Delivery Report:** `AUTO_VERIFIED` — `FROSTVEIL_CAS_R2_MIGRATION_FINAL_REPORT.md`.

## Owner Checks (`ACCEPTED` on 2026-12-07 Asia/Bangkok)

1. **`OC-CAS-01` (`ACCEPTED`):** Owner installed updated local NSIS candidate (`perMachine: false`, `66c17321`, SHA-256 `6022ADF7...BEC10BF`) at `D:\Skyrim RP Launcher` over existing installation; settings/backups preserved cleanly.
2. **`OC-CAS-02` (`ACCEPTED`):** Owner pressed **Play** on existing Skyrim installation -> real machine evidence in `D:\Skyrim RP Launcher Data`: `diagnostics.json` (`2026-12-07T12:29:28.924Z CAS play v1.0.22: 0 applied, 7391 reused, 0 B (0 req)` -> `12:29:40.398Z SKSE process started`), `cas-manifest-ledger.json` (`seq 1`), `cas-active-release.json` (`7,391` files), `cas-stat-cache.json` (`1.75 MB`), and clean game launch confirmed with zero errors.
3. **`OC-CAS-03` (`ACCEPTED`):** Owner reviewed `FROSTVEIL_CAS_R2_MIGRATION_FINAL_REPORT.md` and issued explicit `ACCEPTED` approval on 2026-12-07. Milestone formally closed as **`ACCEPTED`** (`PUBLIC_RELEASE_READY: false`).
