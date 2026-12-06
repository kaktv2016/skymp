# Frostveil Launcher — Cinematic UI/UX & Motion Redesign

Milestone: launcher-v3-cinematic-ui-motion
Revision: 1

## Goals

Redesign the existing Frostveil Launcher (`v0.2.0` dev candidate, clean commit `52b973de0b2469ee794624e26c034c6e8e44df07`) from a generic gold-accented rectangular dashboard into a signature **Dark Nordic Fantasy AAA Game Launcher** driven by cold forged-steel surfaces, restrained icy-blue accents, atmospheric environmental motion, intentional per-view layouts, and cohesive Motion choreography. Preserve 100% of existing installation, runtime normalization, repair, CAS/pre-download, Ed25519 signature verification, anti-cheat, game lifecycle, System Tray, privacy redaction, and Electron sandbox/CSP security invariants. Deliver one integrated, verified Windows x64 local NSIS candidate build for single-session Owner Acceptance.

## Requirements

### R1 — Visual Identity, Design Tokens & Offline Typography
1. Replace the warm-gold palette (`#f0d797`/`#cfa75b`) and repetitive `.glass-card`/`.panel` chrome with the **Glacial Iron & Borealis** token system defined in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md): obsidian/forged-iron surfaces, crisp 1px specular frost bevels, hairline dividers, restrained glacial-cyan active highlights, torch-amber warnings only, and blood-iron crimson reserved for the `ปิดเกม` (`CLOSE GAME`) CTA and critical security alerts.
2. Integrate the official Frostveil logo (`src/renderer/assets/frostveil-logo.png`) and dragon crest (`src/renderer/assets/frostveil-crest.png`) with consistent framing, contrast, and drop-shadow calibration across all 6 wallpapers.
3. Bundle local SIL OFL 1.1 webfonts (`Cinzel` for Latin display headings + `Noto Sans Thai` for crisp Thai/English body text) under `src/renderer/assets/fonts/` with zero external network requests, strictly complying with `font-src 'self'`. Include `THIRD_PARTY_LICENSES` notices for `motion`, `ogl`, `lucide-react`, `Cinzel`, and `Noto Sans Thai`.
4. Replace raw Unicode control symbols with consistent tree-shaken `lucide-react` stroke iconography (`strokeWidth={1.65}`).

### R2 — Primary Motion Architecture, Navigation & Page Transitions
1. Adopt **Motion** (`motion` / `motion/react` with `LazyMotion` `domMax`, MIT license) as the primary UI animation engine. Do **not** add GSAP. Verify zero `style-src 'self'` CSP violations in Electron 44.
2. Implement an animated top-bar navigation indicator using Motion shared-layout transitions (`layoutId="frostveil-nav-indicator"`) gliding smoothly across the 5 tabs (`Dashboard`, `Installation`, `Updates`, `Diagnostics`, `Settings`), retaining actionable-only update badge semantics.
3. Implement smooth page transitions (`AnimatePresence`) between views (`180ms–220ms` cross-fade + subtle `8px` glide, degrading cleanly under Reduced Motion and Low-Performance modes).
4. Implement polished button micro-interactions across primary, secondary, danger (`ปิดเกม`), and ghost controls (tactile press spring, subtle metallic hover glint, single restrained edge-shimmer strictly on the ready Play CTA and active Stepper step — never stacked across passive cards).
5. Implement an optional short cold-startup animation (`StartupIntro`, `<= 1,100 ms` total duration) showcasing the official Frostveil crest with subtle frost-glint sweep and dissolve into Dashboard. It must never delay initial IPC scan, must be instantly skippable via click/Escape/any key, and must auto-skip when disabled in Settings, in Reduced Motion, in Low-Performance mode, when launched `--minimized`, or during `--smoke`/fixture runs.

### R3 — Cinematic Dashboard, Atmospheric Environment & Explore More Scroll
1. Build a layered `AmbientStage` behind Dashboard: existing high-res Skyrim wallpaper + **OGL WebGL2 Borealis Aurora** (`AuroraCanvas`, custom Nordic icy-blue/fjord GLSL shader adapted from React Bits Aurora pattern, DPR capped `<= 1.0`, frame-throttled `<= 30 fps`, explicit `webglcontextlost`/`webglcontextrestored` recovery, and automatic silent CSS gradient fallback) + **Subtle Layered Nordic Fog** (`AtmosphericFog`, two slow low-altitude translucent mist planes adapted from Codrops mist techniques) + directional vignette.
2. Redesign Dashboard into an intentional above-the-fold cinematic stage + below-the-fold editorial overview:
   - Above the fold: official Frostveil logo + tagline + actionable banners only (update/pre-download/policy-expiry/onboarding/contextual error) on the left; a frameless hairline-divided **Realm & Readiness Telemetry Rail** on the right (replacing the 3 repetitive rectangular boxes).
   - Bottom-center above Launch Dock: an **`Explore More`** scroll affordance (`สำรวจเพิ่มเติม` / `Explore More`) with staggered animated downward chevrons that smoothly scrolls to the below-the-fold Realm Chronicle & Community overview and fades cleanly once scrolled.
   - Below the fold: asymmetric 62/38 layout featuring the latest Frostveil announcement/patch highlight (with restrained cursor-tracked metallic frost sheen) and compact Installation & Community links.
   - Persistent bottom forged-steel `PlayDock` keeping all Smart Play, red `ปิดเกม` (`CLOSE GAME`) + confirmed `WM_CLOSE` modal, `กลับเข้าเกม`, measurable-only progress/speed/ETA, Pause/Resume/Cancel, and `CRASH_SUSPECTED` recovery functionality 100% intact.

### R4 — Purpose-Specific Subview Compositions & Scrollbar Polish
1. **Installation:** Replace stacked panels with an **Immersive 5-Step Installation Stepper** (`Locate Folder` -> `Runtime 1.6.1170` -> `Creations & SKSE 2.2.6` -> `World & Server Pack` -> `Ready to Play`) driven by real `scan`, `runtimePreparation`, `productionDownloads`, and `graphicsPack` state, showing real progress/bytes/changed files and preserving Inspect, Full Verify, Prepare, Cancel, Storage Dashboard visual breakdown, Baseline Backup, and official Steam Verify guidance (while keeping retail Restore-to-Steam absent and internal rollback/recovery intact). Collapse verbose per-file baseline lists behind an expandable accordion.
2. **Updates:** Redesign into an **Editorial Game-News & Patch-Note Interface** — compact top Launcher Update status ribbon (preserving Ed25519 trust status, localized messages, Check/Download/Install/Defer, and Pre-download controls), asymmetric editorial featured patch-note header, chronological structured release/announcement entries (`<= 65ch` measure, zero raw HTML), and a concise Managed Packs & Anti-Cheat sidebar (Server Pack, Mandatory Graphics Pack, SkyUI check). Keep Developer Sandbox Panels strictly gated to `devMode === true` inside collapsible drawers.
3. **Diagnostics:** Present a scannable 4-metric Health Overview strip and Support Actions bar (`คัดลอกสรุปปัญหา`, `ส่งออก Support Bundle`, `เปิดโฟลเดอร์เกม`, `เปิดโฟลเดอร์ Log`) up front; move verbose runtime/SKSE/path telemetry, component file verification tables, and raw event logs into **expandable Motion advanced accordions** (collapsed by default).
4. **Settings:** Organize into a clean categorized layout with left section navigation and hairline-separated tactile switches, adding persisted validated preferences `lowPerformanceMode` (boolean, default `false`) and `startupAnimation` (boolean, default `true`) in `Settings` schema v2 (`src/shared/lifecycle.ts`, `src/main/authorization.ts`, `src/main/settings.ts`) with full backward compatibility.
5. **Unobtrusive Accessible Scrollbars (`ScrollArea`):** Hide intrusive default Chromium scrollbars at rest while showing a sleek translucent `4px` glacial-steel thumb on hover/scroll, preserving full mouse-wheel, trackpad, keyboard (`PageUp`/`PageDown`/`Home`/`End`/arrows), and focus-into-view accessibility across all scrollable containers.

### R5 — Performance, Reduced Motion, Low-Performance Mode & Automatic Pause
1. Implement a unified `MotionRuntimeContext` combining:
   - Main-process window pause state (pushed via validated read-only IPC event on `minimize`, `hide`, `restore`, `show`, `blur` -> tray) and `document.visibilityState`.
   - `gameLifecycle.phase` (`LAUNCHING`, `RUNNING_MANAGED`, `RUNNING_EXTERNAL`).
   - `settings.reducedMotion` + OS `prefers-reduced-motion: reduce`.
   - `settings.lowPerformanceMode`.
2. **Automatic Pause Guarantee:** Whenever the Launcher is minimized/hidden to tray OR while launching/running Skyrim (`LAUNCHING`, `RUNNING_MANAGED`, `RUNNING_EXTERNAL`), immediately stop the OGL WebGL `requestAnimationFrame` loop (`0` ticks/sec), pause CSS ambient animations (`animation-play-state: paused`), and enforce `<MotionConfig reducedMotion="always">`, freeing GPU/CPU for Skyrim while keeping game-exit monitoring, locks, and download/integrity services untouched.
3. **Low-Performance Mode Guarantee:** Unmount the WebGL canvas completely (rendering a zero-cost static dark-gradient backdrop), disable large `backdrop-filter: blur()` effects, disable fog/aurora motion, and skip the startup intro animation.
4. **Thai & English Parity:** Maintain 100% key parity between `src/shared/i18n/th.ts` and `src/shared/i18n/en.ts`, keeping Thai as default (`<html lang="th">`) with zero leaked English UI strings.

## Scope

- **Launcher (`skyrim-rp-launcher`):**
  - Renderer design system, bundled local fonts (`Cinzel`, `Noto Sans Thai`), `lucide-react` icons, `motion` + `ogl` dependencies (`package.json`, `package-lock.json`), `THIRD_PARTY_LICENSES.md`.
  - New renderer visual/motion modules (`src/renderer/motion/*`, `src/renderer/components/*`, redesigned `DashboardView`, `InstallationView`, `UpdatesView`, `DiagnosticsView`, `SettingsView`, `PlayDock`, `TopBar`, `ScrollArea`, `StartupIntro`, `AuroraCanvas`, `AtmosphericFog`, `ExploreCue`, `InstallationStepper`).
  - Minimal scoped Main/Preload/Shared additions ONLY for: `lowPerformanceMode` & `startupAnimation` preference allowlist (`src/shared/lifecycle.ts`, `src/main/authorization.ts`, `src/main/settings.ts`, `src/shared/i18n/*`) and read-only `launcher:window-visibility` pause push (`src/main/index.ts`, `src/preload/index.ts`, `src/shared/contracts.ts`).
  - Updated automated UI, Playwright smoke, CSP-audit, pause-verification, and performance-telemetry tests (`tests/*`, `scripts/smoke.mjs`, `scripts/test-runtime-ui.mjs`).
  - One integrated Windows x64 local NSIS build (`SkyrimRPLauncher-0.2.0-x64-local.exe` or owner-approved version tag) verified via Gate F.
- **SkyMP (`skymp`):** Governance documents under `docs/ai/` only (`milestones/launcher-v3-cinematic-ui-motion/*`, `PROJECT_STATE.md`, `ACCEPTANCE_MATRIX.md`, `ROADMAP.md`, `ACTIVE_MILESTONE.md`). Zero changes to SkyMP server/client gameplay code.

## Exclusions

- **NO NEW SKYMP SERVER:** Zero creation, cloning, configuration, deployment, or startup of any SkyMP server, world database, profile, VPS, container, or game port.
- **Zero Functional or Security Regression:** No changes to Ed25519 signing/verification, anti-rollback ledgers, GraphicsPack/ServerPack/CAS/Pre-download integrity, Steam `1.6.1170.0` runtime normalization, internal transaction rollback/backups, anti-cheat `plugins.txt` locking, Support Bundle redaction, retail dev-panel exclusion, retail Restore-to-Steam removal, or `WM_CLOSE` (no force-kill) behavior.
- **No GSAP, Three.js, or Heavy Particle Engines:** Strictly excluded to keep bundle size lean, licensing clean (MIT/Unlicense/ISC/OFL), and GPU overhead low.
- **No Aceternity UI Source Copying:** Excluded due to proprietary non-MIT license terms.
- **No External Runtime Network Assets:** No Google Fonts CDN, no remote image/shader CDN, no telemetry.
- **No Public Release Activation:** No production signing certificates, GitHub public release publishing, R2 live writes, or SmartScreen public launch.

## Constraints

1. **Strict CSP Preservation:** Maintain `"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"` in `src/main/index.ts` — NEVER relax CSP with `'unsafe-inline'`, `'unsafe-eval'`, or external origins.
2. **Electron Sandbox & Preload Lockdown:** Preserve `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, and closed preload allowlist (`scripts/smoke.mjs` updated cleanly if a read-only `onWindowVisibility` listener is added).
3. **Accessibility & Readability First:** Maintain WCAG AA contrast (`>= 4.5:1` body, `>= 3:1` large UI), visible `:focus-visible` glacial-ice rings, ARIA tab/dialog/accordion/stepper roles, Escape modal dismissal, keyboard scrolling with hidden scrollbars, and full Thai diacritic legibility across 100%–150% Windows DPI scaling.
4. **Data & Process Safety:** Never touch the owner's live Skyrim installation, saves, backups, or SkyMP world/character/NPC/economy data. Never weaken existing tests; keep all 628+ existing automated checks green alongside new UI/motion/CSP/pause tests.
5. **Single Integrated Delivery:** Autonomous Milestone Execution completes all design, implementation, automated testing, visual/code review, and repair loops before delivering ONE integrated NSIS candidate build for Owner Acceptance.
6. **Git & Remote Safety:** SkyMP pushes ONLY to `frostveil` (`kaktv2016/skymp`); Launcher pushes ONLY to `origin` (`kaktv2016/frostveil-launcher`) and only when authorized.

## Dependencies

- Launcher commit: 52b973de0b2469ee794624e26c034c6e8e44df07
- Required tools: git, powershell, node, npm.cmd
- **SkyMP baseline:** Clean `dev/npc-activation-g241d` checkout at `a2ecaccd68b75313a72a816ea0a88b6fe2dc0294` (plus specification and approval commits for this milestone).
- **Runtime & Toolchain Baseline:** Electron `44.7.1`, React `19.3.0`, TypeScript `7.0.2`, Vite `8.3.4`, Tailwind CSS `4.3.3`, Playwright `1.64.0`, Node `v24.11.1`, Windows PowerShell 5.1.
- **New Approved NPM Dependencies (installed & lockfile-pinned in `T01`):**
  - `motion` (MIT, React 19 compatible, primary UI/layout animation engine)
  - `ogl` (Unlicense, ~8 KB core, zero sub-dependencies, single WebGL2 aurora shader)
  - `lucide-react` (ISC, tree-shaken crisp monochrome iconography)
  - Local SIL OFL 1.1 font files (`Cinzel` + `Noto Sans Thai`, bundled under `src/renderer/assets/fonts/` — or `@fontsource/cinzel` + `@fontsource/noto-sans-thai` verified offline-bundled by Vite into `dist/renderer/assets/`).
- **Governance Precondition Before Approval:** Reconcile the current `ACTIVE_MILESTONE.md` pointer (`launcher-v2-aaa-player-experience`, currently `OWNER_PENDING`) to either `ACCEPTED` (if owner confirms `OC-03` + clean startup on `52b973d`) or `DEFERRED` before pinning `launcher-v3-cinematic-ui-motion` as `APPROVED`.
