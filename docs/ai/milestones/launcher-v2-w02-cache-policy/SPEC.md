# Launcher V2 W02 — Cache budget and ownership policy

Milestone: launcher-v2-w02-cache-policy
Revision: 1

## Goals

Define and verify an offline decision contract for admission of new raw depot acquisitions, retention review and proof of operation ownership. Use W00 inventory and W02 Depot Retention receipts as evidence. Prepare the inputs for later W06 cleanup work and a bounded cold pilot.

## Requirements

### R1 — Budget by verified volume

Account for the Launcher-managed raw acquisition roots on each verified volume. Reconcile all in-scope cohort directories, including partial downloads, completed retained raw files, legacy cache and unknown occupants. Deduplicate accounting by volume and file ID. Treat aliases, unscanned roots and unstable measurements as explicit UNKNOWN. Record logical and allocated bytes separately. Use allocated observations and a conservative reservation for new signed bytes and temporary overhead. Outstanding reservations count only unmaterialized bytes. Reconcile already allocated partial bytes into usage before comparing to the cap. Unknown or unavailable required inputs block admission for new writes.

For the offline decision, admit growth only if both conditions hold:

- Existing allocated raw usage + in-flight raw reservations + requested incremental raw reservation is at or below the policy cap for that volume.
- Available bytes cover the new reservation and all other outstanding reservations and required recovery/staging headroom on that same volume. Keep the current Apply and Restore checks independent. Charge a reservation once per affected volume and credit zero unapproved reclaimed bytes.

Match sizes, allocation rounding and overhead to the selected acquisition path. Use injected values in fixtures. Required cold pilot inputs are a complete managed-root census for the volume, measured peak per volume with the exact helper and candidate, proposed cap and reserve, and owner approval of the resulting values. Report a structured refusal and bytes needed when the cap or free-space requirement fails. Zero-new-raw operations such as warm or verified staged reuse and Restore stay outside this admission decision.

### R2 — Lifecycle without removal

Define states for reserved, acquiring, verified retained, failed/interrupted, review due, and protected/unknown. Record creation, last verified reuse, expiry basis and effective policy revision in a durable record design. Budget partial and failed acquisitions until reconciled. Use expiry only to flag review. Recent reuse can advance an authorized review date without changing ownership. Referenced preimages, journals/history, reusable staging and ambiguous files stay protected regardless of age or quota pressure. Set live TTL and quota only after candidate measurements. Deny new growth when capacity is exhausted and keep existing recovery usable.

### R3 — Operation ownership evidence

Define a versioned record using the existing authenticated metadata pattern for a later implementation. Bind operation ID, managed grant/root identity and volume, signed cohort digest, depot ID and manifest, explicit requested relative paths, per-path before/after identity, hash/size, status and timestamps. A future writer must record exclusive ownership of a fresh operation directory or prove the path was absent before creation under the acquisition lock. A signed matching file found in a shared cache or imported from the legacy layout remains reusable after verification and remains ownership UNKNOWN unless an earlier authenticated record establishes its creator. Interrupted, tampered, replayed, aliased, moved or externally modified data cannot acquire proof from a new hash scan. Track whether a retained journal references the file and retain ambiguity.

At Launcher `9470780`, raw files live under a shared digest of the cohort rather than a new operation root. The provider can reuse and move verified legacy bytes into the shared layout. The existing free-space check in `RuntimePreparation.prepare` checks one attempt. It does not measure cumulative retained usage or prove a per-volume lifetime cap. Existing writer leases protect transactions. A later implementation must serialize reservation and acquisition at the accounting scope without nesting the transaction lease, and prove reconciliation after crashes. This milestone tests decisions with synthetic snapshots. Live runtime enforcement and durable write integration are later work.

### R4 — Cleanup safety boundary

Return a review disposition for depots `489831`, `489832` and `489833`. No decision here grants deletion. W06 must separately prove operation-owned raw paths, current destination and reusable staging integrity, protected Restore dependencies, no pending recovery or writers, and preserve W01's LOCAL_READY, OWNER_E2E_PASS and policy approval gates. W00's surveyed scope credits zero confirmed reclaimable bytes. Never infer deletion eligibility from age, a matching hash or the directory name.

## Scope

Launcher fixture-only policy evaluation and tests under `tests/`, plus SkyMP receipts and policy documentation. Read the pinned runtime service, depot provider, transaction and metadata code to ground inputs. Evaluate a concrete data contract and synthetic threshold cases without altering Launcher production source or installer entry points.

## Exclusions

Live cache scan or quota configuration, acquisition or Steam auth, writes to production source or live cache, automatic cleanup, actual deletion, migration, game launch, production deployment or publishing. No changes to W01 Change Requests, existing journals or storage roots.

## Constraints

Use disposable fixtures and synthetic trusted policy, identity, time and volume inputs. Keep original Launcher WIP, W00/Restore/W02 evidence worktrees, game data and journals outside write scope. Use scoped accounting and avoid scanning other installations or unapproved paths. Keep credentials, raw private paths and protected file data out of tracked receipts.

## Dependencies

- Launcher commit: 9470780384bad7de2957b0c5acc634d194b100c9
- Required tools: git, pwsh, node, npm.cmd

Reuse [W00 storage evidence](../../../launcher-v2/w00/CURRENT_STATE_AUDIT.md#storage-and-restore), the [accepted W01 boundaries](../../DECISIONS.md#launcher-v2-w01-revision-1) and [W02 Depot Retention evidence](../../PROJECT_STATE.md#launcher-v2-w02-depot-retention-revision-1). Use a clean Launcher checkout at the pin for approval and a separate fixture worktree for execution. Use the existing Launcher lockfile and approved inert ESP/SWF fixture inputs if the test suite needs them. Owner approval is required to activate this draft.
