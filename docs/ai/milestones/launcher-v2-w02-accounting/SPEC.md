# Launcher V2 W02 runtime cache accounting

Milestone: launcher-v2-w02-accounting
Revision: 1

## Goals

Integrate the accepted W02 per-volume cache admission and recovery contract on the W03 Launcher baseline. Prove safe enforcement for one P0 profile on disposable storage and produce the information the Release Owner needs to approve candidate policy values.

## Requirements

1. Cover the production Standalone Prepare, Whole Play and absent-profile bootstrap paths. Every path that can grow the managed raw depot cache must pass one accounting admission before its first helper-related write. Verify usable raw, legacy or staged images locally so warm and verified reuse requires no helper setup, authentication or new raw reservation. Preserve the validated legacy promotion behavior and the independent staging, Apply and Restore checks. Include helper ZIP, extraction, executable and scratch space in the affected volume's free-space obligation and attribute only managed raw cache allocation to the raw cap. Keep the existing single Steam session and signed-input checks.
2. Use the complete bounded Launcher-owned raw cache census on each volume of an approved fixture. Derive its root set from the managed layout independently of registered sandbox grants, including same-volume siblings and interrupted bootstrap without sandbox metadata. Bind directories and files to canonical volume and file identities. Record logical and allocated bytes separately and count a physical file once. Reject redirected or unstable observations without crediting reclaimable bytes. Count measured unknown occupants as occupied. Inaccessible or unmeasured required roots make new growth UNKNOWN. Include partial, failed, legacy and retained files.
3. Serialize census, reservation and raw acquisition across cooperating Launcher operations for the same accounting scope. Whole Play currently calls its acquire callback while holding the transaction lease. Move acquisition outside that lease and revalidate selection, signed inputs, observed target bytes and journal state after reacquiring it. Accounting must leave independent target leases available and preserve the existing same-target cancel or finish, then Restore sequence. Persist authenticated operation, target/root, cohort, requested file, reserved-byte and identity evidence before starting the helper. Count only outstanding unmaterialized bytes when independent evidence proves partial bytes belong to that reservation. After interruption, reconcile once per operation, preserve unknown ownership and avoid admitting growth against an unresolved census or reservation. Launcher exit alone cannot establish that a helper has stopped writing. Contain the helper or refuse growth until helper quiescence can be established independently.
4. Apply both W02 limits. Allocated raw usage plus outstanding and incremental reservations must fit the scoped cap. Available bytes must cover reservations and recovery/staging headroom on every affected volume at admission. Recheck capacity before staging writes and under the existing transaction lease before Apply, so competing writes after admission cannot authorize stale capacity. Include a same-volume independent Apply or Restore contention case. Use approved measurements or injected fixture values for allocation quantum, helper overhead, and headroom. Report explicit per-volume shortfalls. An unset candidate policy cannot be represented as verified enforcement.
5. Demonstrate review-only TTL and verified reuse with authenticated operation provenance. Keep journals, preimages, staging, raw and ambiguous files retained. Measure helper overruns against the reservation, preserve the observed bytes and refuse further growth until reconciled. The cap controls admission by cooperating Launcher operations. Deliver per-volume measurement instrumentation and a W14 handoff that requires a separately authorized isolated cold calibration or approved provisional bounds before testing the policy-required candidate. A missing policy never enables calibration in candidate mode.

## Scope

Launcher runtime acquisition, cache accounting and authenticated accounting records, plus focused tests and SkyMP evidence. Run Windows filesystem measurements only on disposable or explicitly authorized inert fixture roots. Reuse the accepted [W02 decision contract](../../../launcher-v2/w02/CACHE_POLICY_FIXTURE.md).

## Exclusions

Actual game or cache scans, Steam authentication or Depot downloads, live quota/TTL changes, cleanup, migration, signing, deployment, production publication, Stable promotion and owner gameplay.

## Constraints

Use one isolated worktree. Fixture policy uses injected values. The P0 candidate build must declare in trusted packaged main-process code that accounting policy is required independently of the policy payload. Bind admission to the approved policy version, candidate profile and root/volume scope. Missing, disabled, stale, wrong-scope or invalid policy must refuse new raw growth in that build and leave verified reuse and Restore usable. Environment, renderer IPC and mutable local settings cannot downgrade that requirement. The ordinary build carries no candidate policy defaults. Preserve existing transaction recovery and exact W03 admission. Verify that packaged artifacts exclude fixture controls.

## Dependencies

- Launcher commit: 5b1af120ee49c358f4db1308b2d17c79d26e1ac3
- Required tools: git, pwsh, node, npm.cmd
- Accepted W02 Cache Policy and Depot Retention evidence, W03/W08/W09 preservation, authorized disposable storage, and approval of this revision. Real candidate values and owner checks remain W14 dependencies.
