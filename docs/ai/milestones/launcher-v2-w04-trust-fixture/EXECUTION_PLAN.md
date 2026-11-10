# Launcher V2 W04 — trust qualification execution

Milestone: launcher-v2-w04-trust-fixture
Revision: 1

## Strategy

Reuse the existing Ed25519 and ledger fixtures. Add missing cross-input and lifecycle scenarios around the real verifiers. Characterize and repair pack cache admission through the normal consumer. Keep independent product and candidate evidence in separate fields.

## Tasks

1. Load the approved pin, create a dedicated Launcher worktree, run Gate A, verify offline build inputs and fingerprint the owner WIP and previous worktrees. Reproduce the trust baseline and audit public trust pins in the production build.
2. Trace the actual verifier callers and make an evidence map for each trust purpose, key scope, clock, ledger and artifact binding. Distinguish runtime, production pack and updater ledger persistence. Record the separate legacy graphics provenance boundary without querying external endpoints.
3. Add a test-only synthetic qualification fixture. Run coherent and conflicting records through the existing verifiers, record the earliest usable deadline and assert refusal at expiry, replay and tamper boundaries. Keep production packaging outside the harness.
4. Reproduce the cache admission failure in an isolated build that exercises the default-provider branch with inert metadata and a controlled clock. Correct only the cache admission and consumption boundary, then verify minimum-version refusal, replay or mutation, freshness at the reuse boundary, cache hit and same-attempt bundle binding.
5. Run focused and full regression and independent review. Bind receipts to exact Git content, verify preservation and checkpoint the result with candidate and downstream prerequisites.

## Skills

Use Frostveil Feature and Frostveil Context Manager. Keep candidate qualification under the separate approved preparation and intake records.

## Subagent assignments

Main owns worktree, pin, evidence map, integration and handoff. One engineer owns only the approved downloads.ts repair and its test coverage. Independent QA and review check isolation, evidence freshness, trust boundaries and receipts.

## Quality gates

- A verifies the source pin, offline test environment, input trust and preservation.
- B runs focused W04 scenarios, typecheck, public pin audit and diff checks.
- C runs the full Launcher regression on the exact candidate fixture source and verifies the one-file production write scope and test-only harness.
- D independently checks provenance, actual verifier coverage, key separation, clocks, replay, compatibility, cache admission order and concurrency, and the artifact exclusion boundary.
- Native, signed artifact, owner and production gates remain separate.
