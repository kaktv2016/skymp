# Frostveil Launcher — Cinematic UI/UX & Motion Design System

Milestone: `launcher-v3-cinematic-ui-motion` (Companion Design & Research Reference for Revision 1)

## 1. Visual Identity & Anti-Slop Direction ("Glacial Iron & Borealis")

The current v0.2.0 renderer (`src/renderer/style.css`) pairs warm gold buttons (`#f0d797` / `#cfa75b`) and repetitive dark-glass rectangles with the cold-forged icy iron Frostveil crest (`frostveil-crest.png`, `frostveil-logo.png`). This redesign unifies the entire launcher around the official Frostveil identity:

- **Aesthetic Pillars:** Dark Nordic Fantasy · Forged Cold Steel · Borealis Atmosphere · Editorial Restraint.
- **Anti-Slop Rules (Strict Design Guardrails):**
  - Zero warm-gold SaaS buttons or repetitive 3-up identical rectangular boxes on Dashboard.
  - Zero neon purple/cyan cyberpunk gradients, zero floating snow/particle blizzards, zero gimmicky 3D perspective card tilts, zero multi-layer glowing borders on passive surfaces.
  - Maximum **1** WebGL canvas in the entire app (`AuroraCanvas`, Dashboard background only, half-res DPR `<= 1.0`, capped at `30 fps`).
  - Maximum **1** active border/sheen accent at any moment (Primary Play CTA when ready, or the active node in the Installation Stepper).

### 1.1 Color Tokens

| Token | Value | Purpose |
|---|---|---|
| `--fv-obsidian` | `#06090f` | Deepest canvas base & frameless viewport backing |
| `--fv-iron-900` | `#0b1019` | Primary forged-metal dark surface |
| `--fv-iron-800` | `#121a27` | Elevated control surfaces, launch dock, top bar |
| `--fv-steel-700` | `#1d2a3d` | Interactive hover states, secondary metallic bevel |
| `--fv-hairline` | `rgba(148, 198, 232, 0.14)` | Crisp architectural divider lines |
| `--fv-bevel-top` | `rgba(198, 232, 255, 0.24)` | 1px cold specular top edge on metallic chrome |
| `--fv-ice-500` | `#3b87bd` | Primary glacial-steel CTA body & progress fill |
| `--fv-ice-300` | `#7ec8f2` | Active tab indicator, focus rings, key telemetry accents |
| `--fv-ice-100` | `#c8ebff` | Highlight glint on hover / specular micro-edge |
| `--fv-text-primary` | `#edf2f7` | High-contrast primary copy (`>= 12:1` on obsidian) |
| `--fv-text-secondary` | `#a4b3c6` | Secondary metadata & editorial lead text (`>= 6.5:1`) |
| `--fv-text-muted` | `#76879c` | Subtle captions & footnotes (`>= 4.6:1`) |
| `--fv-ok` | `#76d1a0` | Online realm / verified integrity indicator |
| `--fv-warn` | `#e4b468` | Caution / metadata expiring soon / offline banner (torch amber, used sparingly) |
| `--fv-danger` | `#c94650` / `#7d1e27` | Blood-iron crimson for `ปิดเกม` (`CLOSE GAME`) CTA & critical security alerts |

### 1.2 Typography (`font-src 'self'` Offline-Bundled)

Because `src/main/index.ts:368` enforces strict `font-src 'self'`, **zero external Google Fonts CDN calls** are permitted. All webfont files are bundled locally under `src/renderer/assets/fonts/` with SIL OFL 1.1 license notices:

- **Display / Eyebrows / Section Headings (Latin):** `Cinzel` (SIL OFL 1.1, weights `500`, `600`, `700`, letter-spacing `0.12em`–`0.22em`).
- **UI Body & Thai Typography:** `Noto Sans Thai` (SIL OFL 1.1, weights `400`, `500`, `600`, `700`) with fallback `"Segoe UI", Tahoma, sans-serif`. Line-height `1.6` for Thai diacritics/tone marks so vowels never clip.
- **Telemetry / Hashes / Speeds:** `font-variant-numeric: tabular-nums` + `"Cascadia Mono", Consolas, monospace` for jitter-free `MB/s`, `ETA`, `%`, and `SHA-256` updates.

---

## 2. Evaluated Component & Animation Ecosystem (All 7 Sources)

| Source | Audited License | Runtime Dependencies | Electron 44 + Strict CSP (`style-src 'self'`) | Decision & Concrete Usage |
|---|---|---|---|---|
| **Motion** (`motion.dev`, npm `motion`) | **MIT** | Peer: React 19 (`motion/react`, `LazyMotion` `domMax` ~15–18 KB) | **PASS**: Drives transforms/opacity via WAAPI & CSSOM (`el.style.*`), zero `<style>` tag injection; built-in `<MotionConfig reducedMotion>` | **ADOPT (Primary Engine):** Page transitions (`AnimatePresence`), shared-element nav indicator (`layoutId`), installation stepper transitions, expandable diagnostics accordions, button press springs, optional startup intro. |
| **React Bits** (`reactbits.dev`) | **MIT + Commons Clause** (free for Frostveil end-user app; prohibits reselling component packs) | Copy-paste source; **Aurora** requires `ogl` (~8 KB core, Unlicense, zero deps); **SpotlightCard** & **Stepper** use React + Tailwind/CSS | **PASS with Electron hardening**: `ogl` WebGL2 requires `webglcontextlost`/`webglcontextrestored` handling + CSS fallback + pause hooks | **ADOPT PATTERNS (Custom Frostveil source):** (1) `AuroraCanvas` WebGL2 borealis shader (Nordic cyan/fjord palette, DPR `<= 1.0`, `30 fps` cap, fallback); (2) Cursor-tracked metallic frost sheen (CSS custom props via `el.style.setProperty`); (3) 5-step `InstallationStepper` bound to live runtime state. |
| **Tympanus / Codrops** (`tympanus.net/codrops/hub/`) | **MIT** (code/shaders only; never bundle demo stock photos/fonts) | Pure GLSL / CSS / SVG | **PASS**: Zero external runtime deps | **ADOPT TECHNIQUES:** Dual-layer low-altitude Nordic mist/fog strata over Skyrim wallpapers; asymmetric editorial magazine hierarchy and pacing for Updates/Patch Notes; subtle scroll-reveal choreography. |
| **Magic UI** (`magicui.design`) | **MIT** | Copy-paste + Tailwind v4 + Motion | **PASS**: Pure CSS keyframes + Motion CSSOM | **ADOPT (Restrained):** (1) Single-pass metallic edge shimmer / restrained border beam strictly limited to the ready Primary Play CTA and active Stepper step; (2) Soft blur-dissolve (`<= 4px` blur cap) for hero/editorial entrance. |
| **21st.dev** (`21st.dev/community/components`) | **MIT** (default registry) | Copy-paste React + Tailwind + Motion | **PASS** (audit per snippet for zero CDN imports) | **ADOPT PATTERNS:** Shared-layout animated tab bar (`layoutId`), bottom-center **Explore More** scroll affordance with staggered animated chevrons + intersection auto-fade, unobtrusive auto-hiding `ScrollArea`. |
| **Aceternity UI** (`ui.aceternity.com`) | **Proprietary Custom License** (free for end products, NOT MIT; restricts template redistribution) | Tailwind v4 + Motion | **AVOID DIRECT COPY** due to non-MIT custom license and SaaS-heavy glow aesthetic | **REFERENCE ONLY (ZERO CODE COPIED):** Benchmarked for dark contrast ratios only; explicitly rejected neon glow blobs and 3D tilt cards. |
| **GSAP** (`gsap.com`) | **GSAP Standard "No Charge" License** (free for commercial Electron apps, NOT MIT — Webflow non-compete clause) | `gsap` (~23 KB minzipped) | Technically compatible, but redundant with `motion` + `ogl` | **REJECTED / NOT ADDED:** Motion covers 100% of UI/layout/stepper/startup choreography and `ogl` covers the single WebGL aurora shader cleanly under MIT/Unlicense. No dual animation engine overhead. |
| **Icons** (`lucide-react`) | **ISC** (MIT-equivalent) | Tree-shaken ESM icon imports (`strokeWidth={1.65}`) | **PASS** (inline SVG paths rendered by React) | **ADOPT:** Crisp consistent Nordic iconography replacing raw Unicode glyphs (`❖`, `─`, `□`, `✕`, `↗`) in TopBar, Dock, Stepper, Diagnostics, and Settings. |

---

## 3. Visual Hierarchy & Per-View Compositions

1. **Top Navigation Bar (`TopBar.tsx`):**
   - Left: Forged crest badge (`frostveil-crest.png`) + `FROSTVEIL` Cinzel wordmark.
   - Center: 5-tab navigation rail with Motion `layoutId="frostveil-nav-indicator"` (crisp icy-blue bottom hairline + subtle brushed-steel active tint). Actionable update badge dot shown ONLY for `available`/`downloading`/`downloaded`.
   - Right: Live Realm status pill (pulse dot + player count/state + click refresh), Wallpaper cycle icon, frameless window controls (Minimize, Maximize/Restore, Close).
2. **Dashboard (`DashboardView.tsx` — Cinematic Stage + Below-the-Fold Scroll):**
   - **Fixed Background Layer:** Skyrim wallpaper + `AuroraCanvas` (OGL WebGL2, 30fps cap, DPR `<= 1.0`, CSS fallback) + `AtmosphericFog` (2 subtle drifting mist layers) + directional vignette.
   - **Above the Fold (`100%` visible stage above Dock):**
     - Left: Official `frostveil-logo.png` (clean hero presentation, zero clutter) + atmospheric tagline + contextual banners ONLY when actionable (Update / Pre-Download / `<48h` Policy Expiry / First-Time Onboarding / Actionable Error).
     - Right: Frameless **Realm & Readiness Telemetry Rail** (translucent hairline-divided vertical summary: Realm Status & API RTT, Runtime `1.6.1170` & SKSE `2.2.6` verified indicator, World Pack verified status — replacing 3 identical boxes).
     - Bottom-Center: **`ExploreCue`** (`สำรวจเพิ่มเติม` / `Explore More` + animated double chevron; smooth-scrolls to below-the-fold overview; fades out cleanly once scrolled or when content fits).
   - **Below the Fold:** Asymmetric 62/38 editorial split — Left: Latest Frostveil Chronicle / Patch Highlight (with subtle cursor-tracked metallic frost sheen) linking to Updates; Right: Compact Installation & Community quick-links (Discord, Rules, Beginner Guide).
   - **Docked Launch Bar (`PlayDock.tsx`):** Anchored forged-steel footer (remains pinned during Dashboard scroll). Left: live status + glacial progress rail + `tabular-nums` bytes/speed/ETA + Pause/Resume/Cancel. Right: Signature Forged-Ice **Play CTA** (with restrained metallic sheen; transforms to **Blood-Iron Crimson `ปิดเกม` / `CLOSE GAME`** during `RUNNING_MANAGED` with confirmed `WM_CLOSE` modal + `กลับเข้าเกม` secondary button).
3. **Installation (`InstallationView.tsx`):**
   - Top Hero: **5-Step Immersive Installation Stepper** bound to real `scan`, `runtimePreparation`, `productionDownloads`, and `graphicsPack` state (Locate Folder -> Runtime `1.6.1170` -> Creations & SKSE `2.2.6` -> World & Server Pack -> Ready to Play), with animated progress spine, real byte/file counters, and primary actions (Inspect / Full Verify / Prepare / Cancel).
   - Bottom Asymmetric Split: Left = Folder path + visual segmented **Storage Allocation Bar** + safe cleanup + calm understated **Steam Verify Guidance** callout; Right = **Baseline Backup** + collapsible **Component Verification List** (collapsed by default to remove clutter).
4. **Updates (`UpdatesView.tsx` — Editorial News & Patch Notes):**
   - Top slim **Launcher Update Ribbon** (version, Ed25519 trust badge, localized status, Check/Download/Install/Defer actions, Pre-download status).
   - Editorial Featured Article hero (latest release/announcement from validated `communityFeed` + release notes, zero raw HTML, `65ch` measure) over a 65/35 split: Left = chronological Patch Notes & Known Issues cards; Right = compact **Managed Packs & Anti-Cheat** sidebar (Server Pack, Mandatory Graphics Pack, SkyUI check — all existing actions and progress bars preserved).
   - Developer Sandbox Panels remain strictly gated to `devMode === true` inside collapsible bottom drawers.
5. **Diagnostics (`DiagnosticsView.tsx` — Glance Health + Expandable Advanced Panels):**
   - Top 4-cell **Health Overview Strip** + **Support Actions Bar** (Copy Summary, Export Redacted Support Bundle, Open Game Folder, Open Logs Folder).
   - 3 collapsible **Motion Accordions** (collapsed by default): (1) Runtime, SKSE & Policy Expiry Details, (2) Component File Evidence, (3) Chronological Event Log.
6. **Settings (`SettingsView.tsx` — Spatial Categorized Matrix):**
   - Left sticky category index (`ทั่วไปและภาษา`, `เกมและ Tray`, `ภาพเคลื่อนไหวและประสิทธิภาพ`, `ดาวน์โหลดและพื้นหลัง`, `การแจ้งเตือนและชุมชน`) + right hairline-separated settings groups with tactile glacial-blue switches, adding **`lowPerformanceMode`** and **`startupAnimation`** alongside existing `reducedMotion` and `resourceSaver`.

---

## 4. Motion Guidelines & Performance Budgets

### 4.1 Timing & Easing Tokens
- **Easing:** Primary Nordic ease `[0.22, 1, 0.36, 1]` (crisp deceleration, zero bouncy cartoon overshoot).
- **Button micro-interactions:** Hover glow/sheen `160ms`; press `scale(0.985)` spring (`stiffness: 520, damping: 32`).
- **Tab indicator (`layoutId`):** Spring `stiffness: 420, damping: 34, mass: 0.8`.
- **Page transitions (`AnimatePresence`):** `200ms` cross-fade + `8px` subtle Y translate (`0ms` / `80ms` opacity-only in Reduced Motion).
- **Accordions / Modals:** `220ms` height/opacity ease; backdrop fade `160ms`.
- **Optional Startup Animation:** `<= 1,100 ms` total cold-launch veil (crest scale `0.94 -> 1.0`, frost glint sweep, smooth dissolve); skippable instantly via click/Escape/any key; auto-skipped in Reduced Motion, Low-Performance, `--minimized`, or `--smoke`/fixture modes.

### 4.2 Hard Pause & Performance Targets
- **Pause Triggers (Zero-Cost Idle/In-Game Guarantee):** Main process pushes `windowPaused` state on `minimize` / `hide` / tray hide, combined with `document.visibilityState === 'hidden'` and `gameLifecycle.phase` in `{'LAUNCHING', 'RUNNING_MANAGED', 'RUNNING_EXTERNAL'}`. When paused:
  - `AuroraCanvas` calls `cancelAnimationFrame` immediately (`0 FPS`).
  - CSS fog/ambient animations enter `animation-play-state: paused`.
  - Motion switches to `<MotionConfig reducedMotion="always">`.
- **Measured Performance Targets (verified in Gate E):**
  - Renderer idle GPU/CPU overhead on Dashboard with Aurora active: smooth frame pacing at `30 fps` shader cap (DPR `<= 1.0`), zero memory leak over 60s soak.
  - Minimized / Launching / Running Skyrim state: **`0` active `requestAnimationFrame` shader ticks** and renderer CPU/GPU returning to baseline idle.
  - Low-Performance mode: zero WebGL context creation (`canvas` unmounted), zero `backdrop-filter: blur()` on large layers, zero startup animation.
  - CSP compliance: **0** CSP console violations (`default-src 'self'`, `style-src 'self'`, `font-src 'self'`).
