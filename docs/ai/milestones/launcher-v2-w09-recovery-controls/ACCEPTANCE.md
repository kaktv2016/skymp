# Launcher V2 W09 — recovery controls acceptance

Milestone: launcher-v2-w09-recovery-controls
Revision: 1

## Machine criteria

| ID | Required evidence |
|---|---|
| W09-A1 | Exact W08 reproduces the observed recovery control gaps. Corrected startup, select-away and select-back show only the authenticated selected target. A stale result cannot re-enable Restore on a different target. Absent, pending, active, foreign and unsafe recovery states map to the appropriate actions. A correctly authenticated journal with invalid paths or body shape cannot enable Restore. |
| W09-A2 | Through real main/preload and built renderer, the isolated player can Discover, Verify, Prepare/Repair, invoke inert Play, and Restore. Restore availability updates even with stalled or failing metadata providers at startup or after selection. A pre-Apply refusal, interruption or cancellation, post-write refusal, conflict, and successful Restore report the correct state and next action. |
| W09-A3 | Status refresh makes zero provider requests, target writes or journal mutations. Offline Restore retains W08 trust, preflight and ownership behavior. No secrets, private evidence or fixture controls enter production artifacts. |
| W09-A4 | Record exact Gates A–D, fixture and source identities, no production side effects, original WIP preservation and a validated Context Manager checkpoint. Document the candidate-bound UI, native and owner tests still needed for W14. |

## Owner checks

Approve the scoped isolated revision. After release and runtime inputs are available, confirm the same UI journey against the signed one-profile P0 candidate and complete the owner Play, join and reconnect checks.

## Definition of Done

The built fixture UI follows the actual selected target and reports usable recovery actions through the production IPC path, with exact regression and independent review evidence.

## Rollback

Revert the scoped W09 code, tests and workflow commits. Preserve W08 code and the authenticated recovery records it needs for Restore.
