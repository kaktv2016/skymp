# M0 — Metadata Lifecycle & Automation Execution Plan

Milestone: metadata-lifecycle-m0
Revision: 1

## Strategy

Execute a strict audit-first, backward-compatible engineering sequence in `skyrim-rp-launcher`: first produce the exact validator/TTL compatibility matrix, then harden `scripts/renew-metadata.mjs` and CAS renewal support with concurrency locking, revocation checks, readback verification, and synthetic-key fixture tests, and deliver a protected scheduled-renewal ops runbook without breaking installed `v0.2.0` clients or touching live R2 blobs.

## Tasks

1. `m0-baseline-and-validator-audit` — Run Gate A preflight and live read-only `npm run check:metadata`; document exact TTL caps, ledgers, key expiries, and `v0.2.0` compatibility constraints across all 5 metadata types (`docs/ops/METADATA_LIFECYCLE_POLICY.md`).
2. `m0-renewal-engine-hardening` — Upgrade `scripts/renew-metadata.mjs` (and modular helpers under `scripts/`) with: CAS manifest expiry inspection & metadata-only renewal (zero blob re-upload, sequence bump), explicit revocation/authorization denylist guard, exclusive lockfile preventing concurrent renewal races, canonical hash preservation checks, strict post-publish readback verification, and structured JSON exit reporting.
3. `m0-backward-compat-freshness-design` — Implement fixture-tested design for separating long-lived content manifests from short-lived freshness/revocation checks (and optional versioned policy path) while keeping `v0.2.0` production validators fail-closed and intact until owner authorizes a future `v0.2.x` rollout.
4. `m0-ci-ops-workflow-template` — Add least-privilege scheduled automation template (GitHub Actions / local Windows Task Scheduler ops guide) using protected secrets, failure alerts, and zero secrets in logs or repo.
5. `m0-automated-verification-and-review` — Add focused unit/integration tests with disposable Ed25519 keys covering expiry detection, revocation refusal, concurrent lock rejection, same-version mutation refusal, unchanged CAS blob preservation, readback mismatch failure, and `v0.2.0` compatibility; run Launcher Gate B, Gate C full regression, `release-preflight.mjs`, and Gate D independent security review.
6. `m0-checkpoint-and-handoff` — Verify clean Git state, confirm zero unauthorized live mutations, record exact renewal commands for the upcoming `2026-12-14` window, and save Context Manager checkpoint.

## Skills

Follow `skymp/docs/ai/DEVELOPMENT_SOP.md`, `skymp/docs/ai/CONTEXT_MANAGER.md`, and Launcher distribution trust policies (`src/main/runtime/policy.ts`, `src/main/distribution/policy.ts`, `src/main/cas/manifest.ts`, `src/main/update-integrity.ts`).

## Subagent assignments

Main owns intake, policy audit, implementation, testing, Context Manager checkpoints, and handoff. Invoke an independent read-only `research` reviewer subagent for Gate D security & backward-compatibility review of the final diff and test receipts (if unavailable, record explicit fallback per SOP).

## Quality gates

- Gate A: `preflight.ps1 -LauncherRoot ../skyrim-rp-launcher` + live read-only `npm run check:metadata`.
- Gate B: Focused new metadata lifecycle & renewal fixture test suite (`0` failures).
- Gate C: Full Launcher `typecheck`, `build`, and `npm test` regression (`>= 649/649` pass, `0` failed, `0` skipped).
- Gate D: Independent read-only security review verifying fail-closed signatures/expiry/anti-rollback/revocation, zero private key exposure, and `v0.2.0` compatibility.
- Gate F (Scoped): Verify `release-preflight.mjs` remains fail-closed on public release and zero test keys enter packaged output.
