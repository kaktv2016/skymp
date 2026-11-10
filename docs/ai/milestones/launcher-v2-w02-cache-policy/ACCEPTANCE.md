# Launcher V2 W02 — Cache policy acceptance

Milestone: launcher-v2-w02-cache-policy
Revision: 1

## Machine criteria

| ID | Required evidence |
|---|---|
| CP-A1 | Fixture cases reconcile same-volume and split-volume inputs separately, count each volume/file ID once, include retained and partial raw usage, and check both cap and free-space thresholds including pending reservations and recovery headroom. Exact boundary passes; one byte over, invalid or incomplete required input refuses new growth. No reclaimed bytes are credited. |
| CP-A2 | Lifecycle fixtures cover acquiring, partial/failed, verified retained, review due and protected/unknown states. Fixed-clock expiry produces review only. A full cache or missing input cannot authorize deleting or invalidating existing recovery data or block Restore through this admission policy. |
| CP-A3 | Per-operation fixtures for depots 489831, 489832 and 489833 distinguish documented fresh creation from shared/legacy reuse. Unauthenticated, interrupted, replayed, aliased or changed records cannot prove ownership. Hash equality alone does not change UNKNOWN ownership. No fixture disposition authorizes deletion. |
| CP-A4 | Gates A–D, before/after WIP and evidence worktree fingerprints and exact fixture receipts are recorded. A candidate qualification checklist names the required per-volume peak, accounting and helper overhead measurement, quota/TTL decision, serialization and crash recovery proof. Fixture evidence carries no claim of deployed quota enforcement. |

## Owner checks

Approve the offline fixture scope and review the resulting policy contract. Set live cap, recovery reserve and retention values only after reviewing measured candidate data on authorized volumes. Treat any future cleanup request as a separate decision under the W01 gates.

## Definition of Done

CP-A1 through CP-A4 have scoped evidence and a validated checkpoint. Record measured inputs, policy values and live integration evidence still open for the pilot. W06 cleanup authorization and the native, signed-release and real-player gates remain separate.

## Rollback

Revert the scoped test or documentation commit and retain the decision receipts. Production Launcher, cache and recovery data are outside the rollback boundary. A failed fixture stops within its disposable scope.
