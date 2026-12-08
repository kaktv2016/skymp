# M1-A — Multiplayer Preparation & Diagnostics Execution Plan

Milestone: multiplayer-prep-m1a
Revision: 1

## Strategy

Build and verify multi-actor isolation, graceful shutdown persistence, opt-in native crash-dump/PDB identification, and structured tick/memory/session health diagnostics inside `skymp/rp-gamemode` with zero C++ rebuilds and zero Launcher edits. Validate through focused tests, full `rp-gamemode` + `blueprint-editor` regressions, independent Gate D review, and a backed-up local deployment smoke check on the existing Frostveil test server.

## Tasks

1. `m1a-baseline-audit` — Run Gate A preflight, confirm clean `skymp` repo and stopped local test server (`PORTS_OPEN=0`), and inspect `start-server.cjs`, `runtime.ts`, and `deploy.cjs`.
2. `m1a-multi-actor-isolation-suite` — Implement `rp-gamemode/tests/multiplayer-isolation.test.cjs` covering 2+ concurrent players across Identity, Chat proximity/cell isolation, Courier quest/beacon/economy isolation, concurrent Dialogue sessions, NPC Studio live neighbor replication + non-admin denial, and live reconnect cleanup without disrupting Player B.
3. `m1a-shutdown-flush-verification` — Implement automated shutdown/reload persistence-flush verification across all `rp-gamemode` journals (`rp-economy`, `rp-npcs`, `rp-npcs-dialogues`, `rp-blueprints`, `rp-npc-presets`) on isolated temporary fixtures, confirming zero leaked writer leases and byte-valid reload.
4. `m1a-crash-dump-and-diagnostics` — Add opt-in `FROSTVEIL_NATIVE_DUMPS=1` wiring (`FROSTVEIL_ISOLATED_NATIVE_DUMPS`) + `scam_native.node`/`scam_native.pdb` SHA-256 startup identification in `scripts/start-server.cjs` (preserving `--check` and all existing security invariants) and add bounded runtime health diagnostics (tick lag p50/p95/max, heap/RSS, online count, active sessions, journal error count) in `rp-gamemode/src/core/runtime-diagnostics.ts` wired cleanly into `runtime.ts`.
5. `m1a-m1b-test-pack` — Write `skymp/docs/rp-development/FROSTVEIL_M1B_MULTIPLAYER_TEST_PACK.md` (TH/EN owner 2-client certification runbook, private-LAN guardrails, log capture commands, and 30-minute soak rubric).
6. `m1a-gates-review-deploy-checkpoint` — Run focused Gate B, full Gate C (`rp-gamemode` `npm test && npm run build`, `blueprint-editor` `npm test`), independent Gate D security/reliability review, fix any findings, deploy to existing local test server via `node scripts/deploy.cjs --label multiplayer-prep-m1a` with boot/HTTP smoke & clean shutdown, update governance records (keeping `M1-B` `OWNER_PENDING / DEFERRED` and `0xC0000005` `BLOCKED`), and save Context Manager checkpoint.

## Skills

Follow `skymp/docs/ai/DEVELOPMENT_SOP.md`, `skymp/docs/ai/CONTEXT_MANAGER.md`, and `AGENTS.md` server-authority, deployment backup/rollback, and honest-evidence rules.

## Subagent assignments

Main owns implementation, automated tests, local deployment verification, Git commits, and Context Manager checkpoints. Invoke an independent read-only `research` reviewer subagent for Gate D review of concurrency, security boundaries, crash-dump safety, and backward compatibility (record fallback transparently if unavailable).

## Quality gates

- Gate A: `preflight.ps1` clean checkout & target path verification.
- Gate B: Focused `multiplayer-isolation.test.cjs`, `start-server.test.cjs`, and new `runtime-diagnostics.test.cjs` (`0` failures).
- Gate C: Full `rp-gamemode` `npm test && npm run build` (`> 483` executed pass, `0` failed) and `blueprint-editor` `npm test` (`91/91` pass).
- Gate D: Independent read-only review checking zero regressions to G1/G2/G3.1, bounded diagnostic memory, no secret/PII leakage, and strict distinction between automated multi-actor tests and real multiplayer certification.
- Gate F (Local Dev Deploy): `node scripts/deploy.cjs --label multiplayer-prep-m1a` with pre-deploy backup, `worldChangedByDeployment: false`, `assertLauncherBaseline()` pass, clean startup & HTTP `200` on `:3000/studio-thumbs/manifest.json` + `:3210/`, and clean shutdown (`PORTS_OPEN=0`).
