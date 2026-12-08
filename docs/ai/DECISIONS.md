# Workflow decisions

| Date | Decision and reason |
|---|---|
| 2026-11-09 | Keep one tracked workflow hub in SkyMP. Both repositories keep their own source and delivery authority. Preserve the Launcher owner's dirty index and working tree. |
| 2026-11-09 | Put roles in `.codex/agents/` and skills in `.agents/skills/`. Use project-scoped workspace permissions and a three-child cap where the host loads the project config. This keeps the global setup and MCP registrations intact. |
| 2026-11-09 | Use explicit receipt scripts in the milestone loop. Existing hooks remain in place. Explicit gates let Main pick relevant suites and avoid triggering tests or deploys in unrelated work. |
| 2026-11-09 | Keep test and log integrity separate from release provenance and actual Skyrim acceptance. Existing seals, deployment runbooks, and trust decisions still govern delivery. |

See the [G2.4 technical decision](../../FROSTVEIL_G2_4_ARCHITECTURE_DECISION.md) and the dated release and owner reports for existing technical decisions.

## Launcher V2 W01 revision 1

Owner decision recorded on 2026-11-10 (Asia/Bangkok). The [approved specification](milestones/launcher-v2-w01-pilot-decisions/SPEC.md), [plan](milestones/launcher-v2-w01-pilot-decisions/EXECUTION_PLAN.md) and [acceptance criteria](milestones/launcher-v2-w01-pilot-decisions/ACCEPTANCE.md) are pinned at `2a26585b308764388d3a7b5f3d3766726d086bde`. This approval closes planning. The technical and owner evidence below is tracked separately.

| Decision | Accepted boundary |
|---|---|
| ADR-001/005/007 — Storage and ownership | Use the explicitly selected Steam installation and a separate Launcher-managed recovery/cache store. Avoid an unnecessary full Skyrim copy. Set per-volume limits and an explicit lifecycle for raw acquisition, reusable staging and recovery when qualifying the pilot. Preserve referenced preimages and journals under quota pressure. Account for ownership and usage by root and volume. W00 verified zero reclaimable bytes in its surveyed scope. |
| ADR-002 — Downgrade and QR | Prefer verified compatible files, staged bytes and reusable acquisitions. Use the pinned DepotDownloader path for missing signed content. Batch the three aligned manifests in one healthy helper session and keep fresh QR requests to a minimum. Never store Steam credentials. See W01-CR-01 for use of the Steam Client's existing session. |
| ADR-004/005/007 — Recovery and depot cleanup | Automatic cleanup is a future capability for the three operation-owned raw depot sets. Require committed and fully verified destination files, no pending recovery and preserved Restore dependencies. Keep the approved `LOCAL_READY`, `OWNER_E2E_PASS` and separate cleanup-policy authorization gates. The first implementation candidate retains raw files until this boundary can be exercised. |
| ADR-010 — Compatibility | Keep Windows x64, Steam English `1.6.1170.0`, SKSE `2.2.6` and the normal profile. Match signed client, native and server source/artifact identities with the correct ABI/protocol before player testing. Historical artifact identities are source evidence. |
| ADR-003/004/010/011 — Security | Signed updates, exact integrity verification, transactional installation, authenticated journals and safe Restore, and verified client/native/server compatibility are mandatory gates. Preserve the explicit signed updater install boundary and reject stale or tampered inputs. |
| Player workflow | Target Install Once → Automatic Updates → Play, with verified warm no-op and actionable consent only when needed. The approved updater keeps explicit authorization for installation. W01-CR-03 captures any change to that authorization. |
| Regression safety | Preserve the original Launcher WIP, Steam installation, working game files, and Restore data. Check initial/final Launcher Git and file fingerprints, use inert fixtures for implementation, and keep live actions separately authorized. |

### Change Requests

| ID | Requested interpretation and impact | Disposition |
|---|---|---|
| W01-CR-01 | Use the already authenticated Steam Client session for missing depot acquisition. W01 permits the pinned DepotDownloader helper and treats Steam Console/session reuse as separate scope. Require an evidenced, supported session mechanism and cold GUI proof without credentials, token extraction, or persistence. | OPEN. Keep the approved helper, zero new QR for warm/staged reuse, and a bounded retry on authentication failure. |
| W01-CR-02 | Enable live automatic deletion on successful install, verified files and no pending recovery alone. Those are required conditions. Removing `OWNER_E2E_PASS` or cleanup-policy approval would change W01-R4/P06. | OPEN for any relaxation. Preserve all existing gates and retain raw copies in the next fixture-only slice. |
| W01-CR-03 | Install Launcher updates without explicit authorization, if intended by Automatic Updates. W01-R5 retains the explicit verified install step. Automatic check or preparation can follow existing trust and consent. | OPEN for unattended installation. Require separate trust, consent, active-process and rollback acceptance before changing it. |

### Pilot evidence ownership

| Accountable role | Open evidence and gate |
|---|---|
| Launcher release owner | Exact signed candidate source and NSIS hash, publisher and updater binding, fresh authenticated runtime/pack and verified expiry, payloads and load order. Bind receipts to the selected build. |
| Native reviewer and SkyMP maintainer | Exact producing client/native commits, signed artifacts, SKSE/bootstrap and complete native/browser identities, ABI and matching server build/config/profile/endpoint. Supply the private authorized identity for the same candidate. |
| Launcher engineer and QA | Implement and verify raw retention first. Then demonstrate cold GUI batching/QR, budget and lifecycle measurements, and separate operation-owned cleanup fixtures before any request to enable it. |
| Owner | Authorize the isolated player run and record Play, join/reconnect, Restore and measured storage on the verified candidate. Cleanup policy and production release require separate decisions. |

## Launcher V2 W14 Pilot installer trust

On 2026-11-15 (Asia/Bangkok), the Release Owner authorized the W14 Pilot to use the Launcher's existing production Ed25519 infrastructure without purchasing Authenticode. Authorization was relayed from the Frostveil orchestration chat `01a13234-e9b9-7fe2-a4f4-7e63e0f70ca3` to the P0 execution chat. [W14 revision 2](milestones/launcher-v2-w14-pilot-qualification/SPEC.md) supersedes the Pilot-only installer Authenticode requirement in revision 1 (`a7736585`) and the corresponding requirements reused from Candidate Preparation and Intake. Both the candidate and prior installer need separate production Ed25519 bindings through the approved private route, immutable metadata, exact bytes, validity and the same recovery policy. Windows `NotSigned` is permitted for this Pilot. An installer declared or detected as signed must pass embedded signature, publisher and timestamp checks. The owner handoff records actual Windows status and possible warnings.

The approval is limited to W14 Pilot installer trust. The approved private updater, supported isolated Windows verification, fresh signed runtime and modpack, and matching normal-player client/native/server pairing on port 7777 remain qualification gates. Production release and channels with mandatory Authenticode retain their existing signing requirements.

## Launcher V2 W14 Pilot folder updater

On 2026-11-15 (Asia/Bangkok), the Release Owner approved a restricted Windows folder as the W14 Pilot updater and read-only inspection of the 7777 server build directory. The installed prior Pilot package and the candidate use the exact folder selected at build time. The Pilot uses the existing Launcher Ed25519 publisher pins, its own signed channel and replay ledger, and Windows ACL validation for the selected feed. The owner directed disposable updater testing to proceed while a target is arranged. [W14 revision 3](milestones/launcher-v2-w14-pilot-qualification/SPEC.md)

## Launcher V2 W14 Pilot content folder

On 16 November 2026 (Asia/Bangkok), the Release Owner approved a protected local folder for the W14 Pilot runtime and pack envelopes and redistribution-allowed payloads. Use the existing Ed25519 trust, exact compiled identities and Windows folder protections. This decision covers the private Pilot content source. Actual signed same-profile inputs, the isolated target, candidate storage policy and qualification remain separate dependencies. [Content preparation](../launcher-v2/P0_PILOT_READINESS.md#content-source-used-by-prepare-and-play)

## Launcher V2/V3 Closeout, Return to Game Removal & Feature Freeze (2026-12-07)

On 7 December 2026 (Asia/Bangkok), following manual acceptance testing of `ba59750f` (18/21 PASS, 3/21 FAIL) and final retesting of repaired candidate `fe383bff` (12/12 PASS, 0 failures), the Owner approved:

1. **`Return to Game` = `REMOVED_BY_OWNER`:** Permanently removed across UI, System Tray, Main IPC, Preload API, shared contracts/errors/i18n, and Win32 focus helper rather than introducing intrusive Windows focus-stealing workarounds. Process detection, duplicate-launch prevention, red confirmed graceful Close Game (`WM_CLOSE`), and auto-restore on game exit remain mandatory.
2. **Formal Acceptance & Feature Freeze at `v0.2.0` (`fe383bff`):** `launcher-v2-v3-completion-integration` is closed as `ACCEPTED` (`LOCAL_DEVELOPMENT_COMPLETE: true`, `OWNER_ACCEPTANCE: ACCEPTED`, `STAGING_INTEGRATION: VERIFIED`, `PRODUCTION_INFRASTRUCTURE: PENDING`, `PUBLIC_RELEASE_READY: false`). Launcher `v0.2.0` (`fe383bffcee657bbd0f8cd7345eecb121c130709`, `SkyrimRPLauncher-0.2.0-x64-local.exe`, SHA-256 `34E0E482C21E6A069CAEB6413D33782C1CD5F782DC79242BF516A070C2E69B55`) is frozen as the stable development baseline. Future Launcher changes are limited to approved bug fixes, security improvements, maintenance, and separately authorized production activation; no further Launcher redesigns or feature milestones.
3. **Separate Production Readiness Backlog:** Production CAS on Cloudflare R2, Signed Graphics Manifest, Signed Pre-download Feed, Windows Trusted Code Signing, HTTPS Server Status API, Discord Application ID, Live News Feed, urgent signed metadata renewal (`pack-v1.0.10` Dec 12 / `runtime-1170.json` Dec 13), and Public Release approval remain strictly separate and fail-closed (`release-preflight.mjs --require-public-ready` exit 1). [Closeout report](../../../FROSTVEIL_LAUNCHER_V2_V3_CLOSEOUT_REPORT.md)

## Frostveil RP Master Roadmap V2 Product Direction (D1–D7, 2026-12-08)

On 8 December 2026 (Asia/Bangkok), following completion and acceptance of `launcher-cas-r2-live-migration` (`66c17321`) and `npc-live-studio-g3` (`a25ec8c8`), and the read-only [Gameplay Foundation Audit](../../../FROSTVEIL_GAMEPLAY_FOUNDATION_AUDIT.md), the Owner locked binding product direction `D1`–`D7` for transforming Frostveil into an independent Semi-Serious Roleplay Platform while preserving all accepted baselines and `NO NEW SKYMP GAME SERVER`. Individual milestone `SPEC.md` revisions, external infrastructure, and public release remain subject to explicit scoped approval. Full record: [FROSTVEIL_APPROVED_OWNER_DECISIONS.md](../../../FROSTVEIL_APPROVED_OWNER_DECISIONS.md) · [Master Roadmap V2](../../../FROSTVEIL_GAMEPLAY_MASTER_ROADMAP_V2.md).

| ID | Binding Owner Decision | Mandatory Boundary |
|---|---|---|
| **D1** | Start **`M1-A` (Multiplayer Preparation & Diagnostics)** first with urgent **`M0` (Metadata Lifecycle & Automation)** handled in parallel or immediately beforehand; do NOT block all engineering while awaiting a second real Skyrim client; keep `M1-B`/`M1-C` pending until real 2-client testing runs. | Never classify automated multi-actor tests as `MULTIPLAYER_VERIFIED`. Never expose `offlineMode` or `/rpc` to untrusted networks. |
| **D2** | Build **self-owned independent Frostveil Account Platform (`M2.0`–`M2.8`)** owning permanent Account UUIDs, Character UUIDs, authentication, MFA, sessions, RBAC, admission tickets, moderation, Player Portal, and Staff Dashboard. Do not require `gateway.skymp.net` as permanent identity authority; Discord & Steam are optional linked identities. | Modular monolith first (TS/Node + Fastify + PostgreSQL + Prisma + Next.js/React/Tailwind). Audit protocol first (`M2.0`); no C++ rewrite without proven need & approval; no silent email merge; Steam ID ≠ automatic game ownership; no invasive hardware fingerprinting. |
| **D3** | Use server-authoritative **Frostveil RP Currency** (`rp-economy`) separate from vanilla Skyrim gold (`0xF`); preserve `EconomyJournal` and existing balances. | Prove crash-consistency and recovery across `EconomyJournal` + native inventory before releasing trading (`M4`); require real multiplayer acceptance before releasing player trading. |
| **D4** | Closed Alpha hub region is **The Rift / Riften**, reusing existing Courier routes, NAVM coordinates, and creator tools. | Populate content via NPC Studio G3.1 and Blueprint Studio without per-NPC source code forks. |
| **D5** | Death RP model: **Downed -> Player/Healer Revive or Bleedout -> Regional Shrine/Hospital Respawn** with small configurable medical fee and NLR notice. **Preserve player inventory and equipment** (no full-inventory loss). | Audit actual native lethal-hit/death/respawn ordering (`M6`) before implementing `Downed`. |
| **D6** | Extend metadata validity targets (`Runtime 365d`, `Pack 90d`, `CAS 90d`, `Pre-download 30d`, `Launcher Update 90d`) where compatible and implement **automatic renewal** while preserving signing, integrity, expiry, anti-rollback, revocation, and fail-closed checks. | Respect installed `v0.2.0` hard 7-day caps (`runtime/policy.ts:29`, `modpack/schema.ts:56`); backward-compatible rollout mandatory; never auto-extend revoked/compromised releases or re-upload unchanged CAS blobs. |
| **D7** | Controlled PvE pilot (`M6.5`) is **optional and feasibility-gated**; include only if native multiplayer NPC hosting/AI/loot proves safe and reliable; must NOT block Closed Alpha. | Do not enable uncontrolled vanilla `npcEnabled: true` spawning. |
