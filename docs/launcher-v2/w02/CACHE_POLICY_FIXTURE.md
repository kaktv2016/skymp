# Launcher V2 W02 cache policy fixture contract

Revision 1 defines an offline admission and review contract. The inputs represent synthetic volumes, file identities, allocations, clocks and operation records. Live cap, headroom and TTL values await candidate measurements and owner approval. [Approved specification](../../ai/milestones/launcher-v2-w02-cache-policy/SPEC.md)

At Launcher pin `9470780`, `src/main/runtime/service.ts:63` checks available space for a preparation attempt and selects a shared cohort-digest raw cache. `src/main/runtime/depot.ts:109` verifies existing bytes and can move verified legacy files into that cache. `src/main/runtime/transaction.ts:96` retains the guarded cleanup primitive, and the Restore capacity check remains under its transaction lease. `src/main/installer/metadata.ts:12` authenticates record bodies. These are inputs to the fixture design. A candidate must separately prove cumulative accounting and operation ownership across the shared cache.

## Admission by verified volume

For each affected volume, count allocated raw files under the complete managed-root census. Include partial, failed, retained, legacy and unowned files with known allocation. Keep logical bytes as a separate observation. Deduplicate repeated observations by volume and file ID. Incomplete roots, alias paths, unstable observations and unavailable required measurements make that volume UNKNOWN for new acquisition.

```text
allocated raw usage + outstanding raw reservations + incremental raw reservation <= cap
incremental raw reservation + outstanding reservations + recovery/staging headroom <= free bytes
```

Count each reservation once on each affected volume. A partial download contributes its observed allocated bytes to usage and its unmaterialized remainder to outstanding reservations. Credit materialized bytes against a reservation only when the census independently binds the same volume, file ID and generation to that reservation. An unmapped outstanding reservation leaves admission UNKNOWN. Round signed payload sizes and include temporary overhead according to the selected acquisition path. Derive the required headroom volumes from the trusted path plan and check that measured obligations cover that set exactly. Keep recovery and staging obligations on the volume where they materialize. Allow equality. A failed bound reports its volume and byte shortfall. Credit zero reclaimed bytes. The decision covers new acquisition. Warm or verified staged reuse and Restore use their existing checks.

The shared-volume fixture models 35 logical and 48 allocated bytes. Two signed sizes of 5 and 7 bytes round to 8 each at a 4-byte allocation unit. A 3-byte temporary allowance yields a 19-byte reservation. An existing reservation has 8 bytes already allocated in the census and 11 outstanding. The exact cap is `48 + 11 + 19 = 78`, and the exact free-space requirement is `11 + 19 + 9 + 6 = 45`. Moving the 9-byte recovery and 6-byte staging obligations to a separate volume changes the free-space bounds to 30 and 15 bytes respectively. The fixtures also exercise one-byte shortfalls. All values are synthetic.

## Retention and ownership

- Track `reserved`, `acquiring`, `verified retained`, `failed/interrupted`, `review due` and `protected/unknown`. Record creation, last verified reuse, the authorized expiry basis and the effective policy revision. A later verified reuse updates the observed timestamp. Only authorized reuse advances the review anchor. Expiry queues review and retains the same ownership evidence. The fixed-clock model leaves the reuse timestamp unset when the first reuse and verification share a tick. Candidate event ordering must preserve both observations when that distinction is needed. Partial and failed files continue to count until reconciled.
- The versioned operation record binds operation ID, managed grant/root and volume identity, signed cohort digest, depot and manifest, explicit requested relative paths, before and after file identity, digest, size, status and timestamps. Evidence of a fresh exclusive operation directory or of an absent path under the acquisition lock supports an ownership claim. The authenticated envelope follows the existing metadata pattern in the fixture. Durable writing and replay reconciliation belong to candidate integration.
- A matching hash can support verified reuse of shared or imported legacy bytes. Ownership stays UNKNOWN without authenticated creator evidence. Interrupted, replayed, tampered, aliased, moved or changed files retain that protection. Journal and history references, preimages, and reusable staging stay protected regardless of age or quota pressure.
- Review dispositions for depots `489831`, `489832` and `489833` carry no deletion authority. W06 requires its own verified operation ownership, destination and staging integrity, protected Restore dependencies, absence of pending recovery and writers, `LOCAL_READY`, `OWNER_E2E_PASS`, and approved cleanup policy. [W01 decisions](../../ai/DECISIONS.md#launcher-v2-w01-revision-1)

## Candidate qualification checklist

1. Bind the exact signed candidate, verified helper and depot manifest set, plus the approved acquisition, staging, journal and recovery roots. Census every managed raw root on each authorized volume. Record volume identity, logical and allocated bytes, aliases, unknowns, and partial and legacy bytes. [W00 storage baseline](../w00/CURRENT_STATE_AUDIT.md#storage-and-restore)
2. Measure peak allocated growth per volume for a cold three-depot acquisition, concurrent reservations, partial reuse and interruption. Record the helper's allocation unit, download and scratch overhead, staged targets, and recovery/preimage headroom. Include shared and split volume layouts and show how measured peaks bound each reservation.
3. Obtain owner approval of per-volume cap, recovery reserve, TTL and verified reuse rules based on those measurements. Document what exhaustion does to new acquisition, warm/staged preparation and Restore.
4. Prove serialized census, reservation and acquisition at the accounting scope. Keep the existing transaction lease independent. Demonstrate idempotent recovery and reservation reconciliation after interruption, including already allocated bytes, unknown owners and earlier authenticated records.
5. Bind operation ownership evidence to the exact candidate and run its independently authorized signed, native and owner gates. Evaluate any W06 cleanup separately against the W01 gates and explicit owner approval.
