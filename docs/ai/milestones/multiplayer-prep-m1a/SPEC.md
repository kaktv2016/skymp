# M1-A — Multiplayer Preparation & Diagnostics

Milestone: multiplayer-prep-m1a
Revision: 1

## Goals

Harden and verify the existing Frostveil `rp-gamemode` server runtime for multi-actor concurrency, graceful persistence shutdown, structured runtime/native crash diagnostics, and repeatable 2-client certification (`M1-B`), while preserving 100% of existing world, character, economy, NPC Studio G3.1, and Blueprint Studio data.

## Requirements

1. **Automated Multi-Actor Integration & Isolation Suite:**
   - Add a dedicated multi-actor integration test suite (`rp-gamemode/tests/multiplayer-isolation.test.cjs`) exercising 2+ concurrent online player sessions simultaneously against the real `createRuntime(...)` stack:
     - Player A / Player B identity and session isolation (distinct `actorId`, `profileId`, `guid`, no profile crossover).
     - Chat proximity isolation (`selectRecipients` within `range: 2000` vs. out-of-range vs. different cell; `/me`, `/do`, `/roll`, `/try`, `/whoami`, `/profile` inbox isolation).
     - Courier quest, amber beacon navigation, and `EconomyService` journal isolation (Player A's active route/quest/wallet never leaks into Player B's inbox or ledger; concurrent journal writes on distinct players succeed cleanly).
     - Concurrent NPC Dialogue sessions (Player A and Player B talking to the same NPC simultaneously with independent tokens, nodes, and expiry without clobbering each other's state).
     - NPC Studio live mutation neighbor broadcast (`frostveilNpcName`, `frostveilNpcPose`, `frostveilNpcEquipment`, custom `0x7` appearance updates) and strict non-admin rejection while Admin edits live.
     - Reconnect cleanup and duplicate-session prevention (Player A disconnects and reconnects with a new GUID while Player B stays online: stale sessions/dialogues/admin leases cleared for A only; B remains completely uninterrupted).
2. **Graceful Shutdown & Persistence-Flush Verification:**
   - Add automated lifecycle tests verifying `runtime.stop()` cleanly closes all `EconomyJournal` leases (`rp-economy`, `rp-npcs`, `rp-npcs-dialogues`, `rp-blueprints`, `rp-npc-presets`), clears active sessions, shuts down loopback Blueprint Studio HTTP cleanly, and reloads exact persisted state across restart on isolated copied fixtures.
   - Verify and document `server-settings.json` / `rp-world` shutdown flush discipline so `M1-B` restart tests never suffer unverified force-kill data ambiguity.
3. **Opt-In Native Crash-Dump Capture & Binary/PDB Identity Diagnostics:**
   - Extend `rp-gamemode/scripts/start-server.cjs` (preserving all existing loopback/hash/bundle checks and `server.cmd --check`) to support opt-in `FROSTVEIL_NATIVE_DUMPS=1` wiring `FROSTVEIL_ISOLATED_NATIVE_DUMPS` to a private ignored audit directory (`build/rp-audit/server/native-dumps`) and recording exact `scam_native.node` + `scam_native.pdb` SHA-256 / timestamp identity at startup.
   - Do NOT claim historical native crash `0xC0000005` is resolved; retain its `BLOCKED` classification until a real symbolized recurrence dump or soak evidence exists.
4. **Structured Runtime Health & Tick/Memory/Network Diagnostics:**
   - Add a lightweight, bounded, read-only server diagnostics logger/tracker inside `rp-gamemode` (periodic summary log or private local status snapshot, zero per-frame spam, zero PII/credentials) recording online player count, active dialogue/studio sessions, event loop tick lag (p50/p95/max), Node heap/RSS memory, and journal write/error counters.
5. **Owner-Friendly Real Multiplayer Certification Pack (`M1-B` Readiness):**
   - Produce a concise, step-by-step Thai/English real 2-client test checklist (`skymp/docs/rp-development/FROSTVEIL_M1B_MULTIPLAYER_TEST_PACK.md`) covering private-LAN security rules (never exposing `offlineMode` or `/rpc` to WAN), exact log collection paths (`server-console.log`, `native-dumps`, SKSE/CrashLogger), all 11 `M1-B` scenarios, and 30-minute soak metrics.

## Scope

- `skymp/rp-gamemode/` server TypeScript diagnostics module, `scripts/start-server.cjs` opt-in crash-dump & binary/PDB identity support, and new automated multi-actor + shutdown-flush test suites.
- `skymp/docs/rp-development/FROSTVEIL_M1B_MULTIPLAYER_TEST_PACK.md` and scoped governance updates.
- Verified local deployment to the existing `skymp/build/dist/server` test server via `node scripts/deploy.cjs --label ...` with backup & boot smoke verification.

## Exclusions

- No real 2-client Skyrim SE certification claims (`M1-B` remains `OWNER_PENDING / DEFERRED` until 2 real clients run).
- No C++ native addon rebuild or ABI change (`scam_native.node` unchanged).
- No Launcher (`skyrim-rp-launcher`) changes or CAS re-migration.
- No new SkyMP game server instance, port, or world database.
- No reopening of deferred `F8` Studio hotkey or NPC uneven-terrain slope behavior.
- No online Account Platform (`M2`) implementation or gameplay feature expansion (`M3`–`M6`).

## Constraints

- **NO NEW SKYMP GAME SERVER** — reuse existing `skymp/build/dist/server` with backup before deploy and verified rollback path.
- Preserve all existing world, character, economy, NPC UUIDs, NPC Studio G3.1, and Blueprint Studio persisted files byte-intact.
- Never classify automated multi-actor tests as `MULTIPLAYER_VERIFIED`; record them strictly as `AUTO_VERIFIED`.
- Keep all diagnostics bounded in memory and free of credentials, tokens, or player IP leaks.

## Dependencies

- Launcher commit: none
- Required tools: git, node, npm, powershell

Requires clean SkyMP checkout (`dev/npc-activation-g241d`), existing `rp-gamemode` Node 24 toolchain (`npm test && npm run build`), existing `blueprint-editor` Vitest suite, and existing local test server (`skymp/build/dist/server`) stopped prior to local deployment.
