# Launcher V2 W02 — Depot retention acceptance

Milestone: launcher-v2-w02-depot-retention
Revision: 1

## Machine criteria

| ID | Required evidence |
|---|---|
| W02-A1 | A fixture enters the changed `RuntimePreparation.prepare` path with signed/trusted inert acquisition data for the three depot IDs and detects early deletion on the baseline. On the candidate, a successful Apply reaches Ready and every acquired raw copy retains its identity. |
| W02-A2 | A controlled failure after Apply preserves the three depot inputs, authenticated journal and preimages required for recovery. A later synthetic Restore reaches exact originals through the existing path. Corrupt acquisition is refused. |
| W02-A3 | Warm and fully staged cases make zero new helper/QR calls. Source tests still cover the guarded cleanup primitive. The existing space, signature and Restore Preflight regression checks pass. |
| W02-A4 | Gates A–D have receipts and review. Original Launcher WIP, baseline worktrees and protected live data were outside write scope. The only implementation changes are in the approved Launcher files. |

## Owner checks

Review and approve the fixture-only draft and resulting evidence. Before a separate cold player run, verify retention on its exact signed candidate, fresh content, native/client/server pairing and authorized environment. Approving this revision authorizes the stated fixture scope.

## Definition of Done

Record W02-A1 through W02-A4, the scoped source commit and validated checkpoint. Report the future cache quota and lifetime policy, operation-ownership ledger, cleanup enablement, Steam session provider, exact signed candidate and real-player gates as separate work.

## Rollback

Revert the scoped code commit on the authorized implementation branch. Preserve source evidence, the journal format and all acquired, staging and backup bytes. A failed fixture stops at the synthetic environment and retains its receipt.
