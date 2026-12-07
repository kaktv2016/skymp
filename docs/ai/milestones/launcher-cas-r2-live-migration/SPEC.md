# Frostveil Launcher — Live Per-File CAS Migration & R2 Storage Optimization

- **Milestone:** `launcher-cas-r2-live-migration`
- **Revision:** 1
- **Authorized By:** Owner (`2026-12-07`, Asia/Bangkok)
- **Baseline:** Launcher `fe383bffcee657bbd0f8cd7345eecb121c130709` (`v0.2.0` Feature-Frozen Stable Dev Baseline, SHA-256 `34E0E482...`) · SkyMP `131e1cfa2c0922112847e63298eca104c4abc596`

## Scope (`CAS-01` – `CAS-08`)

1. **`CAS-01` R2 Inventory & Dependency Audit:** Enumerate all objects in existing Cloudflare R2 bucket `frostveil-mods` (`https://pub-276cbfc24fc84b30bbef7eaa4f57067c.r2.dev`), classify active/rollback/legacy/obsolete/temp/unknown objects, zero deletion during inventory.
2. **`CAS-02` Real CAS Publishing:** Convert approved Frostveil Modpack (`7,391` immutable managed files, preserving existing `RESTRICTED_BASENAMES` denylist and player-rewritten INI exclusion) into deduplicated `cas/blobs/<sha256>.zst` (using `identity` only where zstd expansion exceeds the decompression-bomb ratio guard), upload all blobs first with immutability & size verification, then publish Ed25519-signed `cas/manifests/<releaseId>.manifest.json` and `cas/latest.json` using authorized key `frostveil-modpack-publisher-20261016` (zero secret printing or embedding).
3. **`CAS-03` Activate Real R2 Distribution:** Configure `PRODUCTION_CAS_CONFIG` in `src/main/cas/distribution-config.ts` with the verified HTTPS R2 origin (`https://pub-276cbfc24fc84b30bbef7eaa4f57067c.r2.dev/cas/`), pinned Ed25519 **public** key `frostveil-modpack-publisher-20261016` (`allowTestKeys: false`, `allowLoopbackHttp: false`), and wire `enforceSkyrimPrefs` + `RuntimePreparation` cleanly alongside active CAS sync.
4. **`CAS-04` Existing Player Migration:** Verify existing-file SHA-256 reuse against real R2 CAS without redownloading unchanged Modpack files, preserving saves, SKSE config, settings, backups, and transaction journals, and measuring peak disk usage.
5. **`CAS-05` Real Incremental Updates & Pre-Download:** Validate live R2 clean install (isolated temp dir), existing-install migration reuse, single/multi-file incremental update, corrupt-file repair, Pause/Resume, bandwidth limiting, rollback, warm verification, and live R2 signed pre-download + eligible cutover using an isolated test namespace (`cas-test/`) without touching the owner's real Skyrim installation or breaking active `cas/` release.
6. **`CAS-06` Manifest-Aware R2 Garbage Collection & Storage Optimization:** Compute complete reachable-object set across active CAS, runtime cohort (`runtime/steam-1170.json`), active repair/client pins, and rollback retention; execute explicit-key deletion batches for verified unused objects (obsolete monolithic ZIPs after cutover, superseded repair plans/archives/client JS/cursor DLLs, `test-connection.txt`, and temporary `cas-test/` objects); re-enumerate R2 and verify active CAS still works.
7. **`CAS-07` Security & Maintenance:** Preserve strict Electron CSP, retail IPC isolation, anti-rollback ledgers, metadata expiry checks (`pack-v1.0.10` / `runtime-1170.json` renewal documented separately), keep `PUBLIC_RELEASE_READY: false`.
8. **`CAS-08` Real Measurements & Delivery:** Record actual Frostveil Modpack sizes, deduplication, R2 before/peak/after storage, deleted-object receipt, real R2 download/migration/update/warm-verify benchmarks, Gate C/D/F receipts, updated local NSIS installer, and Thai final report `FROSTVEIL_CAS_R2_MIGRATION_FINAL_REPORT.md`. Stop at `OWNER_PENDING`.

## Absolute Restrictions

- NO NEW SKYMP SERVER · NO GAMEPLAY/WORLD/NPC/PLAYER CHANGES · NO PUBLIC RELEASE · NO NEW R2 BUCKET OR PAID PURCHASES · NO UNRELATED UI REDESIGN · NO SECRET LEAKS · NO SECURITY BYPASS.
