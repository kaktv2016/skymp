# Launcher V2 storage planning

The first profile follows W02's current Windows census and authenticated reservation rules. Start a read-only storage preview with the bounded selected target and Launcher-owned state from the existing grant and registry. Use W09 to resolve the selected target and authenticated offline Restore status. Keep the W00 inventory as historical evidence. A changed target, inventory generation, unresolved reservation or current recovery state requires fresh evidence.

## W11 dry-run contract

Preview a source/destination map in a private immutable migration plan. For each candidate, record root and volume identities, relative path, physical file identity, logical and allocated bytes, ownership, dependency and whether it would be copied or retained. Cover active, critical state, recovery, resumable, disposable, legacy unknown and user-owned data. Protect active data, user data, unknown provenance, required preimages and recovery state. Refuse redirected, inaccessible or changed paths. Reconcile hardlinks by volume and file ID. Report retained and proposed copy bytes per volume, with enough free space for the copy, verification and Restore before any cutover.

Test the plan on disposable roots with hardlinks, changed destination files, protected data, split volumes and interrupted journals. Plan creation has no side effects on selected roots or authoritative settings. Real migration is opt-in and deferrable under the roadmap. Journal each authorized change and retain the source until the staged target is verified, the owner confirms the approved profile and server, and rollback is proven.

## P1 Storage Dashboard contract

Use a read-only Main-process snapshot, produced on demand for the existing selected target and verified roots. The renderer receives the active installation path, generation, per-volume logical and allocated totals, buckets for state, cache, staging and recovery, and a cleanup preview. Do not accept arbitrary renderer paths. Display an incomplete or stale observation explicitly and refresh when the selection changes.

Only a W06-eligible, currently verified record can contribute to reclaimable bytes. Apply W02 physical identity deduplication and conservatively exclude unknown, shared, incomplete and recovery-dependent files. The UI can show zero confirmed reclaimable bytes alongside unknown occupancy and the reason for refusal. Snapshot totals remain independent of any future mutation command.

Required fixture coverage includes selection changes during enumeration, same-volume aliasing, incomplete censuses, active writers, protected preimages and keyboard-friendly rendering of known and unknown values. Use the [W02 contract](w02/CACHE_POLICY_FIXTURE.md), [W09 recovery controls](w09/RECOVERY_CONTROLS.md), and the [W00 historical audit](w00/README.md) as baseline evidence.
