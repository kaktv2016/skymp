# Launcher V2 W03 — provider fixture execution

Milestone: launcher-v2-w03-provider-fixture
Revision: 1

## Strategy

Reuse the service fixtures for common paths and add one isolated journey with exact event and file evidence. Keep signed-candidate qualification open.

## Tasks

1. Load the approved pin. Create a dedicated worktree, run Gate A and fingerprint original WIP and the prior evidence worktrees. Bind disposable paths, mock helper, metadata and event capture.
2. Record the existing Detect/Prepare baseline, then implement only missing fixture coverage for warm, staged and cold paths. Add bounded negative controls for mismatched targets, missing or invalid metadata, disconnect and retry.
3. Exercise the renderer/IPC behavior with an adapter that uses only fixture state. Verify no fixture adapter is packaged with the production app. If the adapter cannot satisfy that boundary, report the exact remaining UI proof.
4. Run focused and full suites, bind log and source hashes and obtain independent review. Save the closeout with candidate-bound evidence still required for W07/W14.

## Skills

Use `frostveil-feature` and `frostveil-context-manager`. Keep each fixture deterministic and use the existing test runner.

## Subagent assignments

Main owns pin, isolation, gates and handoff. A fixture engineer owns only tests and test-only harness. Independent QA/review checks coverage, isolation and accepted behavior.

## Quality gates

- A verifies pinned source, existing inert dependencies, fixtures and preservation.
- B runs the focused W03 fixture, typecheck and diff check.
- C runs the full Launcher regression and verifies the approved write scope.
- D independently checks event counts, exact bytes, signed fallback, failure handling and test-only isolation.
- Native, signed artifact and owner gates remain separate.
