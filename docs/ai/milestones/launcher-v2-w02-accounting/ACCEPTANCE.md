# Launcher V2 W02 runtime cache accounting acceptance

Milestone: launcher-v2-w02-accounting
Revision: 1

## Machine criteria

| ID | Required evidence |
|---|---|
| W02-RA1 | Standalone Prepare, Whole Play and absent-profile bootstrap all reach the raw acquisition gate before helper-related writes for growth. No accounting/acquisition lease overlaps the transaction lease. A change to roots, policy or journal while Whole Play waits for new bytes prevents stale Apply. Warm and verified staged/raw/legacy reuse and Restore need zero new raw reservation, helper setup or authentication. Independent-target Restore and the same-target cancel or finish, then Restore sequence retain capacity and trust coverage. Same-volume contention after admission must trigger current free-space checks before staging and Apply. |
| W02-RA2 | Complete bounded census reports per-volume allocated and logical bytes, observed unknown occupants, failure state, hardlinks and partial/legacy/retained data. It rejects unsupported aliases. It includes same-volume siblings and bootstrap output created before sandbox registration. Raw allocation, helper cache and scratch, and recovery/staging obligations reconcile on shared and split layouts. |
| W02-RA3 | Exact cap and free-space thresholds pass. One-byte shortages and unverified measurements or reservation inputs refuse growth with actionable volume and byte evidence. A disposable candidate-mode package independently requires policy and refuses growth with missing, disabled, stale, invalid or wrong-scope policy and attempted downgrade. Verified reuse and Restore still work. No unapproved reclaimed-byte credit. |
| W02-RA4 | Authenticated ownership and reservation records bind the operation to signed requested paths. Multi-operation contention, interrupted acquisition, materialized bytes, replay and reconciliation maintain conservative totals and preserve all ambiguous or protected inputs. Launcher exit with an inert helper still capable of writing cannot enable a second operation to grow. Helper overrun reports actual and reserved bytes and refuses growth pending reconciliation. TTL marks review only. |
| W02-RA5 | Exact Gates A–D, package trust and fixture exclusion, original WIP preservation and a validated checkpoint. W14 receives the per-volume measurement plan, separately authorized calibration or provisional bounds, required policy approvals and admission limits. |

## Owner checks

Approve this isolated integration scope. Before assigning candidate policy, approve the exact measured cap, recovery reserve, verified reuse and TTL values and the authorized test scope in W14.

## Definition of Done

W02-RA1–RA5 pass on the exact isolated commit. The signed candidate still needs its own measured and approved policy and qualification gates.

## Rollback

Revert scoped code and workflow commits. Preserve the existing offline Restore format and retain accounting receipts, authenticated recovery journals, protected preimages, raw acquisition and staging files. Establish helper quiescence and review any unresolved reservation by identity before resuming acquisition after rollback.
