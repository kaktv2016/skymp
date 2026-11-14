# Frostveil milestone roadmap

Use this roadmap to select candidate work. The [active milestone pointer](ACTIVE_MILESTONE.md) identifies the approved revision for execution.

Keep the existing [project roadmap](../../ROADMAP.md) and dated reports as history. Use this index for owner-selected next work.

| Item | Status | Intake or resumption condition |
|---|---|---|
| Workflow bootstrap | AUTO_VERIFIED for gate tooling and skill invocation; named-role dispatch remains unverified | Use this hub for a fresh owner milestone. See the [setup report](FROSTVEIL_AI_WORKFLOW_SETUP_REPORT.md). |
| Blueprint Editor regression pilot | AUTO_VERIFIED | Evidence and checkpoint ID are in the [pilot state](PROJECT_STATE.md#blueprint-editor-regression-pilot). |
| G2.4.6.1 and any later gameplay phase | NOT_STARTED by this workflow | Owner defines a milestone and its scope. |
| New owner-authored NPC runtime/rendering | BLOCKED | Complete FaceGen and reviewed asset package, then validate in the authorized environment. |
| Uneven-terrain stationary behavior | DEFERRED | Owner resumes investigation; collect fresh pose and reason/outcome evidence. |
| Historical native 0xC0000005 | BLOCKED | Reproduction with pinned binaries and a symbolized stack or an equivalent actionable native trace. |
| Real multiplayer | DEFERRED | Owner schedules a real multi-client acceptance milestone with isolated state. |
| Launcher V2 Restore Preflight | ACCEPTED for automated verification | 530/530 on synthetic fixtures. Live Restore, native and release evidence have separate gates. [State](PROJECT_STATE.md#launcher-v2-restore-preflight-revision-1) |
| Launcher V2 W01 pilot decisions | ACCEPTED for planning | Use the [decision record](DECISIONS.md#launcher-v2-w01-revision-1) for open evidence and Change Requests. |
| Launcher V2 W02 depot retention | ACCEPTED for automated verification | 533/533 on synthetic fixtures. [State](PROJECT_STATE.md#launcher-v2-w02-depot-retention-revision-1) |
| Launcher V2 W02 cache policy | AUTO_VERIFIED for offline fixtures | 42/42 focused, 575/575 full, with independent review and preservation. [State](PROJECT_STATE.md#launcher-v2-w02-cache-policy-revision-1) |
| Launcher V2 W02 runtime cache accounting | AUTO_VERIFIED on isolated Launcher `eb67090`. | Gates A–D passed and original WIP matched the pre-W02 fingerprints. W14 needs the sealed candidate and approved measured policy. [Approved scope](milestones/launcher-v2-w02-accounting/SPEC.md) |
| Launcher V2 W03 provider fixture | AUTO_VERIFIED for isolated fixtures. W03-A1 PARTIAL. | Gates A–D passed with 538/538 full regression. Resolve cold version ordering and qualify production IPC and Steam with the signed candidate. [State](PROJECT_STATE.md#launcher-v2-w03-provider-fixture-revision-1) |
| Launcher V2 W04 trust qualification | AUTO_VERIFIED on isolated Launcher `8bdc3cd`. | Gates A–D passed, with 554/554 full regression. Use verified trust contracts for W05. Candidate signer, approved private updater and matching normal-player artifacts remain required. [State](PROJECT_STATE.md#launcher-v2-w04-trust-qualification-revision-1) |
| Launcher V2 W05 signed package download recovery | AUTO_VERIFIED on isolated Launcher `abe4ff0`. | Gate B 71/71, Gate C 578/578 and independent Gate D passed. Carry bounded signed recovery and protected-cache behavior into W07. Candidate volume and signed release evidence remain open. [State](PROJECT_STATE.md#launcher-v2-w05-signed-package-download-recovery-revision-1) |
| Launcher V2 W07 shared-plugin compatibility | AUTO_VERIFIED on isolated Launcher `cba14ee`. | Gate B 151/151, Gate C 585/585 and independent Gate D passed. W08 addresses recovery across all Play writers. Candidate runtime profile hashes and native 7777 checks remain open. [State](PROJECT_STATE.md#launcher-v2-w07-shared-plugin-compatibility-revision-1) |
| Launcher V2 W08 whole-Play recovery | AUTO_VERIFIED on isolated Launcher `aa80cba`. | Gate B 260/260, Gate C 621/621 and independent Gate D passed. W09 addresses selected-target recovery controls. Candidate-scale recovery, signing and native evidence remain open. [State](PROJECT_STATE.md#launcher-v2-w08-whole-play-recovery-revision-1) |
| Launcher V2 W09 recovery controls | AUTO_VERIFIED on isolated Launcher `3d1bf01`. | Gate B passed three registry tests and 16 Electron scenarios. Gate C 624/624 and independent Gate D passed. [State](PROJECT_STATE.md#launcher-v2-w09-recovery-controls-revision-1) |
| Launcher V2 W03-A1 admission correction | AUTO_VERIFIED on isolated Launcher `5b1af12`. | 109 focused tests, 23 Electron scenarios, 643/643 full regression and independent review passed. Candidate-bound Steam and cold-runtime evidence remain W14. [State](PROJECT_STATE.md#launcher-v2-w03-a1-admission-revision-1) |
| Launcher V2 W14 P0 Pilot qualification | Revision 1 drafted. Candidate qualification and owner handoff are BLOCKED. | Needs authorized Authenticode and private updater evidence, fresh signed runtime and pack, and matching SKSE/SkyMP/native/normal-player 7777 artifacts. [W14 draft](milestones/launcher-v2-w14-pilot-qualification/SPEC.md) · [P0 pilot readiness](../launcher-v2/P0_PILOT_READINESS.md) |
| Launcher V2 W06, W10 and W12 | PARTIAL. Isolated eligibility, release verifier and updater handoff work passed fixture checks. | Proceed from the signed staging and owner qualification gates for live behavior. [Evidence](PROJECT_STATE.md#launcher-v2-roadmap-work-after-w02) |
| Launcher V2 W11 and W15 | PARTIAL. Dry-run and rollout contracts recorded. | W11 stays optional when no migration is needed. W15 rehearses on the signed W10/W14 staging route. [Storage planning](../launcher-v2/STORAGE_PLANNING.md) · [Release runbook](../launcher-v2/RELEASE_RUNBOOK.md) |
| Launcher V2 P1 Storage Dashboard and W13 | PARTIAL. Read-only snapshot contract and synthetic delta benchmark available. | Implement the read-only view. Benchmark representative authorized assets before selecting delta. [Evidence](PROJECT_STATE.md#launcher-v2-roadmap-work-after-w02) |
