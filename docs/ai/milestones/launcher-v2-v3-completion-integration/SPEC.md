# Frostveil Launcher — V2/V3 Completion & Live Integration

Milestone: launcher-v2-v3-completion-integration
Revision: 1

## Goals

Complete all remaining in-scope engineering work identified in `FROSTVEIL_LAUNCHER_V2_COMPLETION_AUDIT.md` against `FROSTVEIL_LAUNCHER_V2_MASTER_SPEC_ROADMAP.md` (`W00`–`W11`, `FL-001`–`FL-030`), `launcher-v2-aaa-player-experience` (administratively marked `ACCEPTED` at `52b973de`), and `launcher-v3-cinematic-ui-motion` (currently `AUTO_VERIFIED / OWNER_PENDING` at `aabbea7a`). Close all functional, localization, accessibility, notification, Support Bundle preview, and updater-feedback gaps (`C01`), unify shared transfer primitives for real Pause/Resume and bandwidth caps across `GraphicsPackService` and `ProductionDownloads` (`C02`), wire the existing `src/main/cas/` engine into actual Main-process Play/Prepare/Repair/Migration/Storage orchestration (`C03`), connect `CasPreDownloadService` to trusted distribution configuration with verified staging cutover (`C04`), complete external-infrastructure readiness plans and fail-closed release preflight without activating production services (`C05`), execute 17 end-to-end runtime validation scenarios with real measured benchmarks (`C06`), and deliver one integrated Windows x64 local NSIS candidate build with a consolidated V2/V3 Owner Acceptance checklist and `FROSTVEIL_LAUNCHER_V2_V3_FINAL_INTEGRATION_REPORT.md` (`C07`).

## Requirements

### R0 — Governance Reconciliation & Strict Preservation (Zero Regression)

1. **Reconcile Prior Milestone Records Honestly (Do Not Silently Overwrite):**
   - Preserve `launcher-v2-aaa-player-experience` historical `ACCEPTED` record (`9b969c24`, build `52b973de`) while transparently documenting in this milestone that `FROSTVEIL_LAUNCHER_V2_COMPLETION_AUDIT.md` identified 6 live-wiring/i18n/UX gaps (`FL-004`, `FL-005`, `FL-007`, `FL-012`, `FL-016`, `FL-023`), 6 fixture-only / external-infra items (`FL-017`, `FL-018`, `FL-022`, `FL-026`, `FL-027`, `FL-028`), and 2 `OWNER_PENDING` Windows-native items (`FL-024`, `FL-025`).
   - Preserve `launcher-v3-cinematic-ui-motion` (`AUTO_VERIFIED / OWNER_PENDING`, build `aabbea7a` / `68dc1ba5...`) without erasing its receipts or falsely marking it `ACCEPTED`; on owner approval of this milestone, explicitly record `launcher-v3-cinematic-ui-motion` as `DEFERRED` (carrying its unverified Gate G checks `OC-01`–`OC-06` into `C07` consolidated acceptance so the owner executes one integrated Gate G session).
   - Maintain an explicit reconciliation table mapping `FL-001`–`FL-030` (and exclusions `FL-031`–`FL-036`), V2 gates `A01`–`A10`, V3 gates `M01`–`M10`, and Completion gates `C01`–`C07` into five strictly separated statuses: `AUTO_VERIFIED`, `STAGING_INTEGRATION_VERIFIED`, `OWNER_PENDING`, `PRODUCTION_INFRA_PENDING`, and `PUBLIC_RELEASE_READY`.
2. **Preserve 100% of Completed V2 & V3 Functionality (No Rebuild, No Redesign):**
   - Preserve Smart Play & `GameLifecycleMonitor` (`SkyrimSE.exe` warm read-only monitor), confirmed crimson `ปิดเกม` (`WM_CLOSE`, zero force-kill), `กลับเข้าเกม`, evidence-based `CRASH_SUSPECTED` (including `CrashLogger.log` false-positive guard), System Tray + minimize/restore, Resource Saver, atomic `Settings` v2 migration, internal transaction rollback/backups, retail removal of Restore-to-Steam, developer-only panel & 17 dev-IPC retail isolation, structured error contract, Steam `1.6.1170.0` runtime normalization & SVG QR, Ed25519 signing/anti-rollback ledgers, V3 Glacial Iron & Borealis Cinematic UI/Motion (`0` paused WebGL rAF ticks, Low-Performance unmount, bundled SIL OFL local fonts), strict Electron sandbox/CSP (`style-src 'self'; font-src 'self'`), and all `633+` existing automated tests.

### R1 — C01: Complete Functional, Localization, Accessibility & UX Gaps

1. **100% Thai/English Localization (`FL-004`, `FL-027`):**
   - Audit every player-facing renderer component, native Electron dialog title/filter, System Tray menu/tooltip, native notification title/body, operation status message, structured error, and ARIA label.
   - Eliminate all hardcoded language-locked player strings in: `src/renderer/StoragePanel.tsx`, `src/renderer/DownloadPanel.tsx`, `src/renderer/views/UpdatesView.tsx`, `src/renderer/views/InstallationView.tsx`, `src/renderer/views/DiagnosticsView.tsx`, `src/main/discord-rpc.ts` (`DiscordRpcClient.snapshot().statusText` / status key), `src/main/index.ts` (native dialogs, notifications, status messages), and `src/main/storage.ts` (category labels/descriptions localized by key or renderer dictionary).
   - Preserve technical identifiers (file paths, hashes, version numbers, plugin names, error codes, raw diagnostic evidence) unchanged.
   - Maintain 100% key parity between `src/shared/i18n/th.ts` and `src/shared/i18n/en.ts`. Update automated Electron UI tests (`scripts/smoke.mjs`, `scripts/test-runtime-ui.mjs`, `scripts/test-cinematic-ui.mjs`) to use stable `data-testid` attributes instead of brittle English button labels.
2. **Redacted Support Bundle Preview & V3 Diagnostics (`FL-012`):**
   - Add read-only IPC `launcher:preview-support-bundle` (zero-argument, returns exact redacted JSON string + byte count + redaction policy summary) and render an in-app preview modal in `DiagnosticsView` before invoking the Save Dialog (`export-support-bundle`), allowing the player to inspect the exact scrubbed contents prior to writing to disk.
   - Include V3 visual/motion settings (`reducedMotion`, `lowPerformanceMode`, `startupAnimation`) in `RedactedSupportBundle.settings` (`src/main/diagnostics-export.ts`). Keep all redaction invariants (`<= 2 MiB`, zero usernames/paths/tokens/SteamID64/IPs/VDFs/keys/`.dmp`).
3. **Strict Keyboard Focus Trapping on Confirmation Dialogs (`FL-019`):**
   - Implement a reusable accessible focus-trap hook/wrapper (`useFocusTrap`) applied to all modal/confirmation dialogs (Graceful Close Game modal, Offline/Maintenance Play confirmation, Support Bundle preview modal, Steam QR modal): traps `Tab` / `Shift+Tab` inside focusable dialog elements, focuses initial safe element on open, supports `Escape` when safe to dismiss, and restores focus to the triggering element on close.
4. **Complete Opt-In Native Windows Notifications (`FL-024`):**
   - Emit localized opt-in native notifications upon completion or terminal failure of long-running operations (Graphics Pack verification/download, Server Pack download/install, Runtime preparation, CAS update/apply, Pre-download completion, and existing Update Downloaded / `CRASH_SUSPECTED`).
   - Strictly respect `settings.notifications` and suppress notifications silently whenever Skyrim is running (`gameLifecycle.isRunningOrUnsafe()`), emitting zero sensitive data.
5. **Updater Throttle Feedback & Legitimate Local Dev-Build Handling (`FL-007`):**
   - Fix `LauncherUpdateService.check()` 30-second throttle feedback so repeated manual clicks always produce clear localized feedback regardless of prior state (`idle`, `up-to-date`, `error`, or `ahead-of-release`).
   - Distinguish a legitimate local development/pre-release build newer than the latest published GitHub stable release (e.g., local dev `0.2.0` vs published `0.1.35`, verified via cryptographically valid Ed25519 manifest with `semver.gt(installedVersion, manifest.version)` when running an unpacked/dev/local-candidate build and when the published manifest itself passes signature, channel, tag, expiry, and anti-rollback ledger checks) as a clear localized informational state (e.g., `up-to-date` / dev-ahead notice with `canDownload: false, canInstall: false`) instead of a false `ERR_UPDATER_DOWNGRADE` error.
   - **Security Invariant (Non-Negotiable):** NEVER weaken `authenticateLauncherUpdate` / `LauncherUpdateLedger` rollback protection! A tampered manifest, unsigned metadata, expired/revoked key, wrong tag, ledger regression (published version lower than previously accepted published version), or any attempt to download/install a version `< installedVersion` MUST ALWAYS fail closed with `ERR_UPDATER_DOWNGRADE` or the corresponding security error code. Never suppress genuine security failures on Dashboard or Updates.

### R2 — C02: Unified Download Pipeline & Transport Capabilities

1. **Comprehensive Transport Audit:**
   - Audit and document all 7 transfer paths: `GraphicsPackService`, `ProductionDownloads` (`PackageDownloader`), `ResumableDownloadManager`, `CasClient`, `CasPreDownloadService`, Launcher self-updater (`NsisEngine`), and Steam `DepotDownloader` (`src/main/runtime/depot.ts`).
2. **Integrate Shared Transfer Primitives (`FL-016`, `FL-023`):**
   - Route `GraphicsPackService` network transfers through `ResumableDownloadManager` (or its shared pause/resume gate + `TokenBucketThrottle` + `Range`/`ETag`/`If-Range`/prefix-hash/stall-timeout/bounded-retry primitives), supporting real live `pause()` / `resume()`, `cancel()`, HTTP `200`/`206`/`416`/`5xx`, prefix integrity, and dynamic `downloadLimitKBps` updates.
   - Integrate live `pause()` / `resume()` AND shared `TokenBucketThrottle` (`downloadLimitKBps`) into `ProductionDownloads` / `PackageDownloader` (`src/main/distribution/download.ts`, `src/main/management/downloads.ts`) while preserving its authenticated `SandboxGrant`, `MetadataStore`, `fileIdentity`, strong `ETag` + `If-Range`, `200`/`206`/`416`/`5xx`, prefix-hash truncation recovery, and bounded retries.
   - Wire `src/main/index.ts` (`pause-download`, `resume-download`, `update-settings` -> `downloadLimitKBps`) to coordinate pause/resume and live bandwidth limit updates across `ResumableDownloadManager`, `CasPreDownloadService`, `CasClient`, `GraphicsPackService`, and `ProductionDownloads`.
3. **Honest Capability Advertisement & Atomic Commit Protection:**
   - Extend `OperationProgress` with explicit transport capability flags (`pausable: boolean`, `cancellable: boolean`, `phase`) accurately driven by the active transport and phase:
     - Resumable HTTP download phases (`GraphicsPackService`, `ProductionDownloads`, `CasClient`, `CasPreDownloadService`): `pausable: true, cancellable: true`.
     - External `DepotDownloader` helper or non-pausable extraction/verify stages: `pausable: false` (never falsely advertise Pause/Resume where the transport cannot pause cleanly).
     - Atomic commit / transactional apply / rollback / recovery phases: `pausable: false, cancellable: false` — Main process rejects unsafe cancellation during atomic commit or recovery and preserves verified partial files and protected backups.

### R3 — C03: Production-Shaped Per-File CAS Runtime Integration (`FL-018`)

1. **Reuse Existing CAS Implementation (No Second Engine):**
   - Reuse `src/main/cas/{client,manifest,publisher,predownload,types,index}.ts` and `scripts/cas-publish.mjs`. Do not create a parallel CAS engine.
2. **Trusted Distribution Configuration & Strict Production Isolation (`src/main/cas/distribution-config.ts`):**
   - Provide a typed trusted distribution configuration resolving: CAS `baseUrl`, channel (`stable` / `predownload`), pinned Ed25519 public trust keys, revoked release IDs, legacy fallback policy, and staging override gating.
   - **Fail-Closed Packaging Invariant:** Packaged production builds (`app.isPackaged && !devMode`) MUST NEVER accept test signing keys or arbitrary unpinned staging URLs from environment variables; test-key staging configuration is strictly restricted to non-packaged dev/test/fixture harnesses and explicit test-mode assertions.
3. **Wire `CasClient` into Real Launcher Orchestration (`src/main/index.ts`):**
   - Connect `CasClient` (`cacheDir: <storage>/cache/cas`, `downloadManager`, `isGameRunning: isGameRunningOrUnsafe`) into actual Launcher orchestration for:
     - **Play (`handler('play')`):** When a trusted CAS distribution source is active, verify signed CAS manifest (Ed25519 signature, expiry, `minimumLauncherVersion`, monotonic `sequence` ledger), plan against current Skyrim installation via `CasHmacStatCache` + SHA-256 verification (reusing verified existing files without redundant full downloads), run disk preflight, download only missing/changed `.zst` blobs via shared `ResumableDownloadManager` (with Pause/Resume + bandwidth cap + OperationProgress), verify decompressed bytes and decompression limits, execute transactional staged apply with rollback journal and `gameRunning` commit-lock recheck, and enforce post-apply compatibility/scan before launch.
     - **Prepare / Repair / Update Detection:** Support explicit CAS inspect/update-check, repair of corrupted/missing CAS-managed files (downloading only needed blobs), and compatibility enforcement alongside existing runtime & plugin activation checks.
     - **Existing Installation Migration:** Detect existing verified files already present from legacy ZIP/source-repair installations, verify SHA-256 bytes, record ownership safely, and reuse matching files without forcing a full 6.77 GB re-download (reporting actual reused vs downloaded bytes honestly).
     - **Bounded Legacy Compatibility Fallback:** Retain signed legacy compatibility (`GraphicsPackService` + `ProductionDownloads`) ONLY when CAS is not yet configured/available (`canFallbackToLegacy`: `'cas-disabled' | 'cas-rollout-not-enabled' | 'cas-endpoint-unavailable-5xx'`). **NEVER** fall back to legacy content after any CAS signature failure, tamper, expiry, revocation, rollback-sequence rejection, or integrity error!
     - **Storage Accounting & Safe GC (`src/main/storage.ts`):** Report CAS cache (`cache/cas`), Pre-download staging (`cache/cas-predownload`), and rollback-protected blobs separately in Storage Dashboard; integrate `CasClient.garbageCollect()` dry-run/safe GC protecting active, staged, in-flight, and rollback-required blobs and never deleting original backups.
     - **Operation Locking:** Enforce a single Main-process mutation lock preventing concurrent Play, Prepare, Repair, CAS Apply, Pre-Download Cutover, or Launcher Update installation, and blocking all file-writing operations when Skyrim is running or `UNKNOWN`.

### R4 — C04: Pre-Download & Safe Cutover Integration (`FL-028`)

1. **Connect `CasPreDownloadService` to Real Trusted Distribution Config:**
   - Replace the inert `trustKeys: {}` stub in `src/main/index.ts:145-152` with the trusted CAS distribution config (`baseUrl`, `trustKeys`, `revokedReleaseIds`, `fetchManifest` fetching signed future-release manifest with bounded size/timeout, shared `downloadManager`, `isGameRunning: () => gameLifecycle.isRunningOrUnsafe()`).
   - Coordinate `CasPreDownloadService` with Resource Saver and `GameLifecycleMonitor`: auto-pause background pre-downloads when `SkyrimSE.exe` enters `LAUNCHING` / `RUNNING_MANAGED` / `RUNNING_EXTERNAL`, persist state across restarts (`recoverFromDisk()`), and emit real `OperationProgress` + localized completion notification when staging completes.
2. **Complete Safe Cutover Workflow:**
   - Discover signed future manifest → validate signature, expiry, `minimumLauncherVersion`, and `activateAfter`/`eligible` → calculate missing bytes against active install + CAS cache → check disk space preflight → download into isolated `cas-predownload/` without modifying any active game file → support Pause/Resume/Cancel/Restart recovery → revalidate signature, expiry, revocation, eligibility, and `gameRunning === false` under mutation lock at `apply-predownload` → apply atomically via `CasClient` while preserving rollback blobs → rescan and confirm readiness.
   - Ensure `play()` continues launching the currently authorized active pack until a valid eligible cutover occurs.

### R5 — C05: External Infrastructure Readiness & Urgent Metadata Maintenance

1. **External Infrastructure Readiness Package (Prepare Only — Zero Production Activation):**
   - Produce/update validated operational docs and tooling under `skyrim-rp-launcher/docs/ops/` and `scripts/`:
     - CAS publisher dry-run & staging runbook (`CAS_PUBLISHER_AND_MIGRATION.md` updated with exact commands, staging verification, and R2 upload layout).
     - Rights-clearance manifest review checklist & automated denylist check (confirming zero Steam masters, executables, Creation content, or unlicensed third-party assets).
     - Cloudflare R2 upload plan + signed `frostveil-graphics-manifest.json` migration plan (`requireSignedManifest: true` cutover) + signed CAS/future-release manifest & public trust key pinning guide.
     - Validated community news feed JSON schema (`docs/ops/frostveil-news.schema.json`) and schema-validated sample (`docs/ops/frostveil-news.sample.json`).
     - Discord Application ID integration instructions (`docs/ops/EXTERNAL_INFRASTRUCTURE_READINESS.md`).
     - HTTPS status reverse-proxy deployment guide referencing verified `skymp/docs/ops/status-proxy/` templates.
     - Windows Trusted Signing / EV certificate readiness checklist and hardened fail-closed `scripts/release-preflight.mjs` gate checking all public-release prerequisites (confirming packaged production builds reject test keys and keeping `PUBLIC_RELEASE_READY = BLOCKED / PENDING_OWNER`).
2. **Urgent Metadata Maintenance Audit (Read-Only Verified):**
   - Record exact read-only `npm run check:metadata` findings:
     - `assets/runtime-1170.json` & R2 `runtime/steam-1170.json` (`sha256: 51a3802e...`, synchronized, `7,394` managed files): expires **`2026-12-13T09:07:13.029Z`** (~6.61 days remaining as of `2026-12-07T01:31+07:00`).
     - GitHub `frostveil-distribution` `pack-v1.0.10`: expires **`2026-12-12T20:23:15.425Z`** (~6.08 days remaining).
   - Document the exact authorized renewal workflow (`npm run renew:metadata -- --dry-run` / `npm run renew:metadata` + pack renewal), required Ed25519 publisher private key permissions and R2/GitHub write permissions, without touching production private keys, live R2, or GitHub releases.

### R6 — C06 & C07: End-to-End Runtime Validation, Benchmarks & Final Report

1. **17 Required E2E Runtime Scenarios (`C06`):**
   - Execute all 17 scenarios against temporary fixture installation directories and disposable loopback HTTP staging servers using the REAL Launcher Main/Preload/Renderer orchestration (never modifying real Skyrim or claiming fixture proof equals live R2 production):
     1. Clean install via signed staging CAS manifest
     2. Existing installation migration with verified file reuse
     3. Small update downloading only changed/missing blobs
     4. Repair of a corrupted file
     5. Live Pause and Resume on integrated `GraphicsPackService`, `ProductionDownloads`, and `CasClient` paths
     6. Bandwidth cap (`downloadLimitKBps`) enforcement across integrated paths including `ProductionDownloads`
     7. Interrupted transfer recovery (disconnect/restart + prefix/ETag)
     8. Interrupted apply recovery
     9. Transaction rollback preserving prior working install
     10. Rejection of tampered, expired, revoked, or rolled-back manifests (zero legacy fallback on integrity failure)
     11. Pre-download staging followed by eligible cutover (active game untouched during staging; blocked while running)
     12. Prevention of conflicting operations while Skyrim is running
     13. Safe migration and bounded legacy fallback behavior (availability-only fallback vs security refusal)
     14. Preservation of settings, backups, and recovery data
     15. Complete Thai/English localization across all views, modals, Tray, and notifications
     16. V3 Cinematic UI & motion regression (`0` CSP violations, `0` paused rAF ticks, Low-Performance WebGL unmount)
     17. Retail IPC, ASAR, dev-panel, and production test-key rejection isolation
2. **Real Measurements & Benchmarks:**
   - Record real transferred bytes, HTTP request counts, verified cache/file reuse counts, disk usage peaks, and cold/warm timings without weakening any SHA-256/Ed25519 check.
3. **Final Integrated Deliverable (`C07`):**
   - Build one integrated local Windows x64 NSIS candidate (`SkyrimRPLauncher-0.2.0-x64-local.exe`, exact SHA-256 recorded via Gate F + `release-preflight --artifact`).
   - Generate comprehensive Thai final report: `FROSTVEIL_LAUNCHER_V2_V3_FINAL_INTEGRATION_REPORT.md` at workspace root with exact status separation, consolidated V2/V3 owner acceptance checklist, metadata renewal instructions, and future production activation runbook.

## Scope

- **Launcher (`skyrim-rp-launcher`):**
  - `src/main/{index,download-manager,diagnostics-export,discord-rpc,launcher-update-service,updater-engine,update-integrity,storage,tray,authorization}.ts`
  - `src/main/management/{graphics-pack,downloads}.ts` & `src/main/distribution/download.ts`
  - `src/main/cas/{distribution-config,client,predownload,index}.ts`
  - `src/preload/index.ts`, `src/shared/{contracts,lifecycle,errors,i18n/th,i18n/en}.ts`
  - `src/renderer/{main,PlayDock,StoragePanel,DownloadPanel,SettingsPanel,Notifications}.tsx`, `src/renderer/views/{DashboardView,InstallationView,UpdatesView,DiagnosticsView,SettingsView}.tsx`, `src/renderer/components/{SupportPreviewModal,FocusTrap}.tsx`
  - `scripts/{smoke,test-runtime-ui,test-cinematic-ui,release-preflight,tests}.mjs` & `tests/*` (including new E2E staging orchestration & unified transfer tests)
  - `docs/ops/*` readiness schemas, samples, and runbooks
  - One local Windows x64 NSIS build (`release/SkyrimRPLauncher-0.2.0-x64-local.exe`, `--publish never`)
- **SkyMP (`skymp`):** Governance documents under `docs/ai/` ONLY (`milestones/launcher-v2-v3-completion-integration/*`, `ACTIVE_MILESTONE.md`, `PROJECT_STATE.md`, `ACCEPTANCE_MATRIX.md`, `ROADMAP.md`). Zero changes to SkyMP server/client gameplay code.
- **Workspace Root:** Final Thai report `FROSTVEIL_LAUNCHER_V2_V3_FINAL_INTEGRATION_REPORT.md`.

## Exclusions

- **NO NEW SKYMP SERVER:** Zero creation, cloning, configuration, deployment, or startup of any SkyMP server, game instance, world DB, server profile, VPS, container, or game port.
- **No Production Deployment / Public Release Activation:** Zero use of production Ed25519 private keys, zero live Cloudflare R2 uploads or bucket creation, zero GitHub public releases or tags, zero certificate purchases, zero live port 3000/7777 changes, zero paid external resources.
- **No New UI Redesign:** Preserve the existing V3 Glacial Iron & Borealis design system; only add scoped functional UI needed for C01–C04 (localized strings, Support Bundle preview modal, focus traps, honest pause/resume capability controls).
- **No Second CAS Engine or Downloader:** Reuse `src/main/cas/*` and `ResumableDownloadManager` / `TokenBucketThrottle`.
- **Rejected Anti-Patterns (`FL-031`–`FL-036`):** Remain strictly excluded (no force-kill, no UAC auto-elevation, no auto-telemetry/crash uploads, no account backend, no silent deletion of unrecognized user mods, no play-while-streaming).

## Constraints

1. **ABSOLUTE RESTRICTION — NO NEW SKYMP SERVER:** Never create, clone, configure, deploy, or start any new SkyMP server or modify existing production server config or player/NPC/world/economy data. Disposable loopback HTTP fixtures are allowed solely for download, manifest, and CAS distribution tests.
2. **No Silent Governance Overwrites:** Preserve `launcher-v2-aaa-player-experience` (`ACCEPTED`) and `launcher-v3-cinematic-ui-motion` (`AUTO_VERIFIED / OWNER_PENDING`) records intact. Transition `ACTIVE_MILESTONE.md` from `launcher-v3-cinematic-ui-motion` to `DEFERRED` (with V3 Gate G carried into C07) ONLY upon explicit owner approval of this milestone.
3. **Security & Trust Fail-Closed Invariants:** Preserve strict Electron CSP (`style-src 'self'; font-src 'self'`), `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, IPC authorization, anti-rollback ledgers, Ed25519 pinning, and least-privilege `perMachine: false`. Packaged production paths MUST NEVER accept test signing keys or weaken rollback/integrity checks. Never fall back to legacy content after a CAS integrity/signature/expiry/rollback failure.
4. **Process & Data Safety:** Never terminate Skyrim without owner interaction; never use force-kill; never modify the owner's real Skyrim installation during automated tests; preserve all existing backups, journals, and user settings.
5. **Honest Status Taxonomy:** Strictly distinguish `AUTO_VERIFIED`, `STAGING_INTEGRATION_VERIFIED`, `OWNER_PENDING`, `PRODUCTION_INFRA_PENDING`, and `PUBLIC_RELEASE_READY` everywhere. Never fabricate PASS results or independent reviews; never claim fixture tests prove live R2 production operation.
6. **Git & Remote Safety:** SkyMP pushes only to `frostveil` (`kaktv2016/skymp`); Launcher pushes only to `origin` (`kaktv2016/frostveil-launcher`), only when authorized, never force-push.

## Dependencies

- Launcher commit: aabbea7aeed90547699f9029ffc48cf6ed353dbe
- Required tools: git, powershell, node, npm.cmd
- **SkyMP baseline:** Clean `dev/npc-activation-g241d` checkout at `97b5b8069362fd7d63c05045b7913894eef0df30` (plus specification and approval commits for this milestone).
- **Verified Toolchain (Host):** Node `v24.11.1`, Electron `44.7.1`, React `19.3.0`, TypeScript `7.0.2`, Vite `8.3.4`, Playwright `1.64.0`, Git, Windows PowerShell 5.1.
- **Urgent Metadata Maintenance Dependency (Read-Only Verified `2026-12-07T01:31+07:00`):**
  - `pack-v1.0.10` (`frostveil-distribution` GitHub release): expires `2026-12-12T20:23:15.425Z` (`145.9h` / `6.08d` remaining).
  - `assets/runtime-1170.json` & R2 `runtime/steam-1170.json`: expires `2026-12-13T09:07:13.029Z` (`158.6h` / `6.61d` remaining).
  - Renewal requires owner authorization + publisher Ed25519 private key + R2/GitHub write permissions; tracked as external maintenance without blocking local C01–C06 engineering.
- **Governance Precondition Before Execution:** Explicit owner approval of `launcher-v2-v3-completion-integration` Revision 1 AND authorization to mark `launcher-v3-cinematic-ui-motion` as `DEFERRED` (preserving its `AUTO_VERIFIED / OWNER_PENDING` evidence and consolidating its Gate G checks into `C07`) before pinning `ACTIVE_MILESTONE.md` to `APPROVED`.
