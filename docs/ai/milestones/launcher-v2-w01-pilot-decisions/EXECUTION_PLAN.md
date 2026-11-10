# Launcher V2 W01 — Execution plan

Milestone: launcher-v2-w01-pilot-decisions
Revision: 1

## Strategy

Control prepares and validates a planning-only revision. Record the pinned read-only source, accepted prior evidence and the proposed decisions. Owner approval pins these documents. Only after the prior Restore Preflight milestone is accepted or deferred may Control activate W01. An authorized W01 execution session then reconciles evidence and records decisions. Any implementation or live acceptance uses a separately approved milestone.

## Tasks

| Task | Work and evidence | Order / criteria |
|---|---|---|
| W01-T1 | Load the approved revision, verify both repositories and clean Launcher `028022d`, validate existing Restore Preflight checkpoint in its original checkout when applicable, and retain preservation fingerprints. Reuse W00 and 530/530 receipts. | First, W01-A1 and A5 |
| W01-T2 | Reconcile the R1 artifact register with authenticated candidate receipts if supplied. Record exact IDs or OPEN, accountable owner and the evidence needed for each missing pin. Record the owner decision for ADR-001/010 and the approved server identity privately. | After T1, W01-A1 |
| W01-T3 | Review R2–R5 against pinned `runtime/service.ts`, `runtime/depot.ts`, `runtime/transaction.ts`, managed target and updater/trust code. Record ADR-002/003/004/005/007/011 dispositions. Document the cleanup timing gap and which later milestone or evidence resolves it. | After T1, W01-A2 and A3 |
| W01-T4 | Bind the R6 scenario matrix to the required candidate receipt fields and define dependencies on W02/W03/W04/W08/W09/W14. W06 governs broader automatic cleanup and requires separate approval. Verify all G3 prerequisites remain OPEN until proven. | After T2 and T3, W01-A4 |
| W01-T5 | Obtain independent Gate D review, correct actionable findings and rerun the affected checks. Record unresolved evidence and save the proper Context Manager boundary. Keep approved documents immutable and use a new revision for a material scope change. | After T4, W01-A5 |

The only write scope is W01 planning records, private workflow receipts and, after approval, standard status and decision entries. Main owns any Git operations and state changes.

## Skills

Use `frostveil-feature` and `frostveil-context-manager` for gates, checkpoint and handoff. Read `frostveil-native` for artifact and ABI evidence boundaries, and `frostveil-release` for provenance and signed update gates. Read-only planning uses the existing release evidence and requires no installation or product test rerun.

## Subagent assignments

Main drafts, compares sources, owns Git and collects Gate D. Assign the Frostveil Reviewer role a fresh read-only review of this revision, evidence classification, QR and cleanup timing, ownership and pilot prerequisites. Use the generic role-instructions fallback where the host lacks named dispatch. Reviewer returns findings with file/line evidence and has no write, push, deployment or approval authority. If a later W01 execution needs more evidence, assign Researcher only the artifact provenance read and QA only the scenario/evidence audit. Keep write scope with Main.

## Quality gates

- Gate A verifies the exact Launcher source, both checkout identities and the prior evidence. Retain the original Launcher status/index and changed-file fingerprints. Current product/runtime evidence uses named receipts.
- Gates B/C for the draft run `pwsh -NoProfile -File scripts/ai/milestone-handoff.ps1 -Action ValidateDraft -Milestone launcher-v2-w01-pilot-decisions -Revision 1`, check document links and criterion coverage, and run the handoff contract via `pwsh -NoProfile -File scripts/ai/test-milestone-handoff.ps1`. Run `git diff --check`. Product Gates B/C remain covered by the unchanged Restore Preflight evidence only for its tested commit and scope.
- Gate D checks real source behavior and risk controls against W01-R1 through R6. Record the independent review and disposition before requesting approval.
- Gates E/F/G belong to the later authorized candidate/native/owner workflow. W01 defines evidence, prerequisites and scenarios for those gates.
