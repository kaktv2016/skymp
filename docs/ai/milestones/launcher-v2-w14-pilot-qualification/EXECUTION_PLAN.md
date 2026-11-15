# Launcher V2 W14 P0 Pilot qualification execution

Milestone: launcher-v2-w14-pilot-qualification
Revision: 3

## Strategy

Use the candidate ID and seal as the input to every gate. Verify supplied trust and artifact provenance first. Run disposable tests only on the authorized candidate and retain separate machine, native and owner observations.

## Tasks

1. Main loads the approved handoff, checks both repositories and reconciles the private candidate index against PP-A1–A4 and PI-A1–A4 using the scoped W14 Pilot Authenticode decision. Observe the approved local folder and its ACL on the isolated target, and check the exact pinned route of both Pilot packages. Record the independently confirmed index hash, producer commits, approved paths and test window in Gate A. Record unavailable target, pairing or inputs against the affected checks.
2. Verify the candidate and prior release envelopes using production Launcher Ed25519 pins. Bind exact IDs, asset name, lengths and hashes to the approved private metadata route, and verify version, minimum Launcher version, expiry and rollback disposition. Record actual Windows status for each installer and verify embedded Authenticode, publisher and timestamp for signed installers and channels that require it. Verify fresh same-profile runtime and pack signatures, plugin order and exact helper and payload hashes. Run install, update and recovery with the unchanged sealed artifacts on the authorized isolated Windows target or verify a supplied authorized operator receipt. Confirm that the updater rejects downgrades and that the authorized prior build recovery preserves the relevant settings and verified profile. Verify installed bytes against the seal. Record absent isolation or channel as a blocker. Keep raw diagnostics private.
3. Run W02 volume measurements and W03–W09 focused checks with supported external isolation and unchanged candidate bytes, or verify a supplied authorized operator receipt. Source-built inert tests are supplemental. Bind their source and fixture hashes separately. Preserve a separate W03-A1 result for canonical selection and version timing. Capture zero-helper warm cycles, cold batching and synthetic challenge counts, verified staging/retry, Restore conflict and restart evidence. Use separately authorized isolated cold calibration or owner-approved provisional bounds before qualification. Capture peak and final logical and allocated bytes per volume, helper scratch, outstanding reservations, raw and retained files, and staging and recovery overhead. Bind approved policy to the sealed candidate and verify the build-time required policy independently of the policy bytes. If the candidate lacks accounting integration or a supported way to test these paths, record the affected gate as blocked and route a separately pinned change.
4. Reconcile supplied native operator receipts with the signed profile, including exact native build, ABI/protocol, actual per-slot full indices, identity and CRC32, and server artifact and endpoint pairing. Record missing native receipts as a Gate E blocker. The owner records actual Steam, Play, join, reconnect and Restore in Gate G.
5. Run the exact candidate regression, verify clean source and artifact receipts, and obtain independent review. Bind the owner card to the sealed version and hashes, approved isolated target, test window, stop conditions and rollback. Save and validate the Context Manager handoff with owner results pending.

## Skills

Use Frostveil Feature, Frostveil Context Manager, Frostveil Native and the applicable verification steps in Frostveil Release.

## Subagent assignments

Main owns the candidate identity, scope, integration and checkpoint. Assign trust and installer evidence, native pairing, and isolated regression work with disjoint evidence outputs as applicable. Use a fresh reviewer for Gate D.

## Quality gates

- Gate A verifies the approved handoff, source, artifact set and disposable environment.
- Gates B and C bind focused and full Launcher results to the exact source and candidate bytes.
- Gate D independently checks provenance, coverage, failure dispositions and preservation.
- Gate E records exact native and server pairing and the evidence for actual runtime checks.
- Gate F verifies sealed delivery artifacts using the matching clean Gate C receipt. Deployment is outside this milestone.
- Gate G captures owner P01–P06 results after the isolated handoff is ready.
