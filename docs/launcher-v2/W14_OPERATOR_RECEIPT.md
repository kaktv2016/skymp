# W14 isolated Windows operator receipt

Use this form after the Release Owner has identified the authorized operator, exact signed candidate and isolated target. It supports the evidence review in [W14 A1–A5](../ai/milestones/launcher-v2-w14-pilot-qualification/ACCEPTANCE.md). Record observations and evidence references privately. An unperformed row stays `NOT_RUN`.

## Before execution

- Record candidate ID and version, independent index SHA-256, producing Launcher commit, exact signed candidate and rollback artifact hashes and lengths, signer and timestamp verification receipt, test window and operator authorization reference. Bind the profile, signed runtime/pack and immutable updater metadata to that same index.
- Identify the isolated Windows x64 guest or dedicated test machine, its disposable snapshot or reset point, authorized game/Launcher roots and volume IDs, and the approved network routes. Confirm no mounted real game, cache, saves, or player profile. Record the isolation and reset evidence before installing.
- Use the candidate's production-identical verification path with the approved private updater. Retain the signed and installed bytes through testing. The existing loopback and source-built fixtures supply separate regression evidence.

## Machine and native evidence

| Criterion | Run and record |
|---|---|
| A1 · Signed installer and updater | Read back Authenticode and timestamp receipts for both installers. Bind the Ed25519 envelope, immutable metadata route and received bytes to the same candidate. Start with the exact prior build, record installed binary and ASAR identity before upgrade, after signed upgrade/restart, and after separately verified rollback. Verify preserved ownership and settings against the isolated preimages. |
| A2 · Native and content pairing | Attach the exact signed runtime, pack, helper and three depot manifest identities with validity through the test. Attach the authorized native operator receipt for producing commits, SKSE/client/native/server identities, ABI/protocol, normal-player endpoint reference, ordered full plugin indices, per-slot identity and CRC32. |
| A3 · Candidate behavior | Record canonical selection, wrong-version pre-write rejection and ambiguous-target refusal. Use the authorized cold fixture for one helper session and at most one distinct synthetic challenge. Record bounded retry after interruption, recovery of only missing bytes, two zero-download warm runs, and staged reuse. Exercise cancellation, stalled/unavailable metadata, conflict refusal and offline Restore after restart. Record expected and observed status and whether every protected file was preserved. |
| A4 · Volume and recovery measurements | Keep shared- and split-volume receipts. Record per-volume peak and final allocated and logical bytes and free space before/after. Reconcile physical file IDs, partial and retained bytes, helper scratch, reservations, staging, preimages and Restore headroom. Attach measured policy approval, packaged required-policy verification, reservation serialization and restart reconciliation. |
| A5 · Closeout | Index Gates A–F and independent review with exact artifact and installed hashes. Record failures and reruns as separate evidence. Keep W14 incomplete where an observation or authorization is absent. Issue [the owner card](P0_PILOT_READINESS.md#owner-test-card-draft) only after all applicable machine evidence matches the candidate. |

For each row record time, operator, result, evidence reference and SHA-256, and the applicable candidate and target identifiers. Stop on changed identity, unsafe scope, missing trust, or unrecoverable failure. Preserve the paired prior installer, authenticated journal and preimages. Keep the machine/native receipt distinct from actual owner P01–P06 observations.
