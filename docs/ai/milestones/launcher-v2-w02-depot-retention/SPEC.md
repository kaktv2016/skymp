# Launcher V2 W02 — Retain raw depots before pilot cleanup approval

Milestone: launcher-v2-w02-depot-retention
Revision: 1

## Goals

Remove the early raw-copy cleanup blocker for the future cold Launcher pilot. Verify that the pilot candidate retains acquired files through runtime preparation until a separate cleanup policy can be approved and implemented. Use synthetic fixtures for this first W02/W08 implementation slice.

## Requirements

- W02-R1. At the pinned baseline, `RuntimePreparation.prepare` calls `clearAcquiredCopies` immediately after `tx.apply` and before final version/cohort checks. Change the pilot candidate's normal preparation path so Apply, readiness verification and retry do not call this early cleanup. Keep the existing guarded cleanup primitive for separate W06 work and leave its existing fixture coverage intact.
- W02-R2. Preserve existing signed input checks, exact depot and manifest selection, managed-root checks, runtime Apply and recovery, Restore Preflight and integrity checks. Verified reusable bytes remain eligible for reuse. A warm or fully staged preparation requires no new acquisition or QR. Refuse a modified or unverified source as before.
- W02-R3. Prove synthetic raw copies from depots `489831`, `489832` and `489833` survive successful preparation and a verification failure after Apply. The fixture must exercise the changed service path and check file identities. Keep existing space checks and allocate zero bytes of assumed reclamation. The fixture evidence does not prove quota, live cleanup or real-game readiness.

## Scope

Launcher `src/main/runtime/service.ts` and `tests/runtime-preparation.test.ts` in an isolated worktree at the approved source pin. Read the Play entry point, transaction and provider for contract context. Keep the change local to preparation behavior for the candidate. Update workflow state and receipts as needed.

## Exclusions

Live game, Steam authentication, deleting live files, migration, deployment, publishing, enabling automatic cleanup, new provider or session reuse, new cache limits and silent updater installation. The W01 Change Requests remain separate.

## Constraints

Use signed synthetic fixtures or the existing trusted fixture path without weakening production checks. No network to Steam or live paths in validation. Preserve existing Launcher WIP, Steam and Restore data. No new renderer/IPC permission or operator bypass. Treat a cold run against player data as a separate authorization with signed-candidate, native and server proof.

## Dependencies

- Launcher commit: 028022ddf89da498cacd8f53d8df4d8da43a2a9e
- Required tools: git, pwsh, node, npm.cmd

Use W01's [approved planning revision](../launcher-v2-w01-pilot-decisions/SPEC.md), [decision record](../../DECISIONS.md#launcher-v2-w01-revision-1) and prior Restore fixture receipts. Use a clean checkout at the exact pin for approval, and a separate worktree/branch for implementation. Prepare locked test dependencies and the existing inert ESP/SWF sibling fixture inputs. The owner must explicitly approve this revision before activation.
