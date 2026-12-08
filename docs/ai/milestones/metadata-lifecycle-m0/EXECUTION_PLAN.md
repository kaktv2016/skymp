# M0 — Metadata Lifecycle & Automation Execution Plan

Milestone: metadata-lifecycle-m0
Revision: 2

## Strategy

Harden the Revision 1 `M0` metadata lifecycle foundation in `skyrim-rp-launcher` to satisfy all 12 Owner Conditional Review items without touching `src/main/` or activating production GitHub Actions secrets prematurely: add shared R2 cross-runner distributed leases (`IfNoneMatch`/`IfMatch`), idempotent recovery workflows with exact PUT accounting and forbidden-blob guards, content-fingerprint revocation-bypass defense, 5-class health checking (`NOT_ACTIVE` vs `FAILED`), Signing Key Rotation Plan, 6-hour Protected GitHub Actions workflow template, failure-injection tests, 3-production-ledger verification, and Legacy Launcher `v0.2.0` zero-redownload compatibility proofs.

## Tasks

1. `m0-r2-core-hardening` — Upgrade `scripts/lib/metadata-lifecycle.mjs` and `docs/ops/metadata-revocations.json` with inclusive `<= 96h` / `<= 336h` boundaries, `revokedContentFingerprints` / `revokedManifestHashes` / `revokedSequences`, `acquireRemoteRenewalLease` (`IfNoneMatch: '*'` + stale `IfMatch` CAS + active-expiry/owner-token release), `reconcilePackDraftReleases`, `executeRuntimeRenewalWorkflow`, `executeCasRenewalWorkflow` (strict PUT accounting + `cas/blobs/` prohibition + inventory hash comparison), and `summarizeFiveClassHealth`.
2. `m0-r2-cli-five-class` — Upgrade `scripts/renew-metadata.mjs` to inspect all 5 metadata classes (`runtimePolicy`, `serverPack`, `casManifest`, `predownloadManifest`, `launcherUpdateMetadata`) distinguishing `NOT_ACTIVE` (exit 0) from `FAILED` (exit 1) and `EXPIRING_SOON`/`EXPIRED` (exit 2), acquire the shared R2 distributed lease on all live renewals (`--renew`, `--renew-pack`, `--renew-cas`), use authoritative strong S3 `ETag` for live CAS `IfMatch`, support dual-key overlap signing resolution, and enforce fail-closed CLI flag validation.
3. `m0-r2-ops-docs-and-rotation` — Update `docs/ops/metadata-renewal.workflow.yml` (`0 */6 * * *`, `<= 96h` Runtime/Pack, `<= 336h` CAS, template-only), create `docs/ops/SIGNING_KEY_ROTATION_PLAN.md`, and update `docs/ops/METADATA_LIFECYCLE_POLICY.md` and `docs/ops/METADATA_RENEWAL_AUTOMATION.md` with the 4-stage separated readiness model.
4. `m0-r2-tests-and-compat` — Expand `tests/metadata-lifecycle.test.mjs` (all 3 real production ledgers including `LauncherUpdateLedger`, revocation-bypass attacks, strict 7d boundaries, 5-class health states), create `tests/metadata-failure-injection.test.mjs` (cross-runner contention, stale lease takeover, partial publish failure, network outage, remote drift, pack draft reconciliation, dry-run zero mutation, 2-PUT / 0-blob proof), and create `tests/metadata-legacy-v020-compat.test.mjs` (frozen `v0.2.0` `CasClient` syncing renewed 90d CAS with `0` blob HTTP GETs and `0` bytes downloaded).
5. `m0-r2-gates-and-review` — Execute Gate B (`14/14` focused tests), live read-only 5-class `npm run check:metadata`, full Launcher Gate C (`typecheck`, `build`, `npm test` + `release-preflight.mjs` + empty `src/main/` diff), and Gate D Independent Security & Reliability Review until `PASS` (`0` open findings).
6. `m0-r2-governance-closeout` — Validate `M0` Revision 2 draft via `milestone-handoff.ps1 -Action ValidateDraft`, update `ACCEPTANCE_MATRIX.md`, `PROJECT_STATE.md`, `ROADMAP.md`, and `ACTIVE_MILESTONE.md`, commit cleanly in both repos, and present the Owner Manual Acceptance Checklist.

## Skills

Follow `skymp/docs/ai/DEVELOPMENT_SOP.md`, `skymp/docs/ai/CONTEXT_MANAGER.md`, and Launcher distribution trust policies (`src/main/runtime/policy.ts`, `src/main/distribution/policy.ts`, `src/main/cas/manifest.ts`, `src/main/cas/client.ts`, `src/main/update-integrity.ts`).

## Subagent assignments

Main owns implementation, tests, verification, and governance updates. Invoke an independent read-only `research` subagent for Gate D Security & Reliability Review of all 12 Owner Conditional Review requirements and remediate every finding to `PASS`.

## Quality gates

- Gate B: `tests/metadata-lifecycle.test.mjs`, `tests/metadata-failure-injection.test.mjs`, `tests/metadata-legacy-v020-compat.test.mjs` (`0` failures) + live read-only 5-class `npm run check:metadata` (`exit 0`).
- Gate C: Full Launcher `typecheck`, `build`, and `npm test` (`0` failed, `0` skipped) + `release-preflight.mjs` (`publicReleaseReady: false`) + empty `git diff -- src/main`.
- Gate D: Independent read-only security & reliability review verifying all 12 Owner requirements -> `PASS` (`0` HIGH/MEDIUM/LOW).
