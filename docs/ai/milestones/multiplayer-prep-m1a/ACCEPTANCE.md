# M1-A — Multiplayer Preparation & Diagnostics Acceptance

Milestone: multiplayer-prep-m1a
Revision: 1

## Machine criteria

- `M1A-A1 (Multi-Actor Isolation)` — `rp-gamemode/tests/multiplayer-isolation.test.cjs` passes 100%, proving with 2+ simultaneous online actors:
  - Distinct session/profile identity with zero crossover.
  - Proximity chat & cell-boundary filtering delivers messages only to eligible recipients.
  - Courier active jobs, beacons, quest details, and `EconomyService` journals remain strictly isolated per player.
  - Concurrent NPC Dialogue sessions on the same NPC maintain independent state/tokens without collision.
  - NPC Studio live updates publish to neighbor properties while non-admin players are rejected fail-closed.
  - Disconnecting and reconnecting Player A clears only Player A's transient sessions while Player B remains uninterrupted.
- `M1A-A2 (Graceful Shutdown & Reload)` — Automated shutdown/restart fixture tests verify `runtime.stop()` releases all journal writer leases cleanly and reloads exact persisted economy, NPC, preset, and blueprint records with zero corruption.
- `M1A-A3 (Crash-Dump & Diagnostics)` — `start-server.test.cjs` and `runtime-diagnostics.test.cjs` verify:
  - Opt-in `FROSTVEIL_NATIVE_DUMPS=1` sets `FROSTVEIL_ISOLATED_NATIVE_DUMPS` inside `build/rp-audit/server/native-dumps` and logs verified `scam_native.node` / `scam_native.pdb` identity hashes.
  - Default startup preserves all existing loopback, `offlineMode`, bundle SHA-256, and editor-assets SHA-256 guards.
  - Bounded runtime diagnostics report tick lag (p50/p95/max), memory, online count, and session counts with zero unbounded growth and zero secret/IP leakage.
- `M1A-A4 (Full Regression, Review & Local Deploy)` — `rp-gamemode` full suite (`0` fail) + clean build, `blueprint-editor` (`91/91` pass), Gate D independent review PASS, and verified local deployment (`multiplayer-prep-m1a`) with backup, `worldChangedByDeployment: false`, clean boot/HTTP smoke, and clean shutdown (`PORTS_OPEN=0`).

## Owner checks

- Owner reviews `skymp/docs/rp-development/FROSTVEIL_M1B_MULTIPLAYER_TEST_PACK.md` and confirms `server.cmd --check` reports the deployed `M1-A` bundle and native binary/PDB hashes.
- **Real 2-client gameplay checks are explicitly out of scope for `M1-A` and belong to `M1-B` (`OWNER_PENDING / DEFERRED` until 2nd Skyrim client is scheduled).**

## Definition of Done

All machine criteria (`M1A-A1`–`M1A-A4`) pass with retained receipts, Gate D passes, local test server deployment and shutdown smoke pass cleanly without altering world/player/economy/NPC data, `M1-B` remains honestly marked pending real 2-client evidence, `0xC0000005` remains honestly marked `BLOCKED`, Context Manager checkpoint is saved, and Owner confirms `M1-A` acceptance.

## Rollback

Stop the local test server (confirm `PORTS_OPEN=0` and no active Skyrim client), run `node rp-gamemode/scripts/rollback.cjs` against the pre-deploy backup recorded in `deployment.json` to restore the exact prior `npc-studio-g31-final` bundle (`aa07b11f9328f1ec7b1392fc5750771629d7e9b6a766ee3e96f0210f2344c7b7.cjs`) and `server-settings.json`, then verify clean boot. Rollback touches code/config only and NEVER modifies `rp-world`, `rp-economy`, `rp-npcs`, `rp-npc-presets`, or `rp-blueprints`.
