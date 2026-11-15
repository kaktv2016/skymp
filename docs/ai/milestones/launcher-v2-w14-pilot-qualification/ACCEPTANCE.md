# Launcher V2 W14 P0 Pilot qualification acceptance

Milestone: launcher-v2-w14-pilot-qualification
Revision: 3

## Machine criteria

| ID | Required evidence |
|---|---|
| W14-A1 | One candidate ID and verified producing source. Both installer versions match independently pinned immutable release, envelope and asset references from the approved private route. Verify their Ed25519 signatures with production Launcher keys, release and version identity, minimum Launcher version, key and envelope validity through the test window, and exact lengths and SHA-256/SHA-512. Record Windows Authenticode status for each installer. W14 Pilot accepts declared and observed `NotSigned` after both Ed25519 bindings and rollback policy pass. Require valid embedded Authenticode, approved publisher and timestamp for a signed installer or whenever channel policy requires it. Verify actual private route readback, installed bytes after install/update/restart and the exact rollback result on the authorized isolated target. Rollback uses an approved isolated reset or reviewed manual reinstall and preserves the updater ledger and downgrade refusal. |
| W14-A2 | Fresh runtime, helper, three depots, signed pack, graphics, profile and ordered plugin evidence agree across the candidate. A receipt supplied by the Release Owner's authorized native operator binds actual full indices, per-slot identity and CRC32 to the producing native and server identities, ABI/protocol and approved normal-player profile. Missing actual runtime evidence blocks Gate E. |
| W14-A3 | Supported external isolation or a supplied authorized operator receipt verifies the unchanged candidate's canonical target and version admission, signed payload recovery, pack and final Play barriers, and selected-target controls across cancellation, interruption, stalled or failed metadata and offline Restore after restart. Record pre-write wrong-version and ambiguous-path refusal separately. One cold helper session uses the pinned three depots with at most one distinct synthetic challenge before verified Ready, and bounded retry fetches only missing bytes. Two warm cycles use zero helper sessions, QR challenges or downloads, with no unnecessary writes or backup generations. Verify staged reuse separately. Keep source-built inert fixture receipts separate. Gate G captures actual Steam and player observations. |
| W14-A4 | Candidate-bound volume census and measured peak and final allocated and logical bytes reconcile without double-counting aliases in shared and split volume layouts. Capacity covers acquisition, helper scratch, partial and retained bytes, in-flight reservations, staging and recovery. Owner approves cap, recovery reserve, TTL and verified reuse rules using measured evidence. The candidate demonstrates serialized reservations and restart reconciliation. Use approved isolated cold calibration or explicit provisional bounds and verify the exact packaged candidate requires the measured policy. Unknown and protected bytes remain retained. |
| W14-A5 | Applicable Gates A–F, preservation and independent review are bound to the same candidate. The validated checkpoint and versioned owner card provide the exact build, authorized isolated target, P01–P06 expectations, stop conditions and recovery steps. |

For W14-A1 capture the approved local folder, Windows ACL and ownership readback, exact signed `w14-pilot` release and asset IDs, and both packaged Pilot versions. The installed predecessor must read the restricted folder, verify the signed installer, complete the explicit install, and restart with the candidate ASAR. Record refusal for an unsafe folder, signature mismatch or downgrade. Keep the disposable test-key result separate from exact candidate qualification.

## Owner checks

Confirm the isolated target, exact server identity and test window before use. Record each installer's actual Windows signature status on the owner card. Windows may warn when an installer has no Authenticode signature. Keep the target's security controls in force. Follow the [W01 P01–P06 scenarios](../launcher-v2-w01-pilot-decisions/ACCEPTANCE.md#owner-checks). Capture timestamp and expected versus observed results for Detect, warm and cold Prepare, Play, join and reconnect, Restore and retention. Cleanup remains subject to its own authorization.

## Definition of Done

W14-A1–A5 must have evidence before the candidate is ready for owner handoff. Record Gate G on the same sealed build before claiming owner acceptance. Missing or stale identity, trust, capacity, compatibility or recovery evidence blocks the affected gate.

## Rollback

Preserve the sealed candidate, prior Ed25519-authenticated installer and paired profile receipt, authenticated journal and preimages. Reverify the prior bytes before the approved recovery action. On mismatch or failed recovery, stop qualification and retain the evidence. Any replacement candidate receives a new identity and requalification for affected gates.
