# Launcher V2 W01 — Planning and pilot acceptance

Milestone: launcher-v2-w01-pilot-decisions
Revision: 1

## Machine criteria

| ID | W01 planning evidence |
|---|---|
| W01-A1 | The profile register contains Windows x64, Steam App `489830`, English `1.6.1170.0` and the normal profile. Every Launcher, Skyrim, SKSE, client, native, server and signed content entry has an exact source/receipt identity or explicit OPEN with owner and required proof. Source versions, historical artifacts and candidate release identities have separate labels. |
| W01-A2 | The provider table or ordered rules name the three aligned depot manifests and pinned helper. Warm, staged, cold, authentication failure and signed HTTP 404 fallback have distinct expected behavior and evidence class. Fresh cold GUI batching and QR counts remain OPEN without a matching receipt. |
| W01-A3 | ADR dispositions define active target and ownership, signed trust, recovery dependencies and two separate conditions for local readiness and live cleanup. For all three depot IDs the draft defines per-file eligibility and the fields for a later per-operation receipt. Live receipts remain future evidence. Current early cleanup behavior is mapped to a pilot blocker. Destructive actions are outside W01. |
| W01-A4 | The future scenario table has named observations, stage boundaries and pass rules. Applicable native, signed-candidate and owner gates stay separate from automation. |
| W01-A5 | Gate A, draft validation, document link/coverage checks, handoff contract and independent review receipts exist. Git checks show only the W01 planning scope changed. Restore Preflight and the original Launcher WIP fingerprints match intake. |

## Owner checks

For W01, approve revision 1 of the proposed support boundary and ADR dispositions or request changes. Confirm the accountable release/native/server maintainers and identify an authorized pilot endpoint and profile out of band. Review the OPEN identity rows and the cleanup timing blocker. Draft approval alone leaves them OPEN. Accept or defer the prior Restore Preflight milestone before activating W01.

For a separately authorized real-player run, use the exact same signed Launcher/build, content, runtime, server and profile throughout. Before the first run, verify release/native pairing and recovery inventory, approve the isolated player target and confirm the cold path will retain raw copies until the approved cleanup gate. Capture date/time, commit and build/installer hashes, redacted profile and server IDs, before/after integrity and space readings, QR/helper counts and actual results. A missing or changed pin stops the run.

| Scenario | Owner acceptance on the authorized candidate |
|---|---|
| P01 — Detect and protect | Detect the explicitly selected Steam English installation, verified runtime and correct normal profile across the approved roots. Verify that a wrong target is refused and unrelated Steam files, user data and other profiles remain intact. |
| P02 — Warm Prepare / Verify | Run two warm Prepare cycles. Record zero helper sessions, QR challenges and payload downloads, no unnecessary target writes or repeated backups, and exact critical hashes in Verify. Exercise verified staged reuse separately with zero QR. |
| P03 — Cold three-depot preparation | With all three depots needed in the approved cold scenario, a healthy attempt passes if one helper session uses the pinned trio, issues at most one distinct QR challenge and reaches verified Ready. Count challenge identities without storing QR contents. Distinguish repeated renders of the same challenge from a new authentication challenge. Reconcile any extra challenge with an observed failure and a separate retry result. Verify all candidate files and retention. Exercise cancellation and authentication expiry/disconnect in a separate authorized scenario. Verified bytes remain available and a bounded retry fetches only missing bytes. |
| P04 — Actual Play and rejoin | Launch via the pinned SKSE stack, join the exact approved server and reconnect. Observe compatible native/client behavior and no loss of player state. An unavailable endpoint leaves this pending. |
| P05 — Actual Restore | Check peak and final space per destination volume. On the approved isolated player test target, verify exact restorable preimages and user data, conflict refusal, and interrupted Restore recovery using the approved safe procedure. Report actual results separately from the existing 530/530 fixture outcome. |
| P06 — Cleanup and signed update gates | Keep live cleanup disabled or retain eligible raw bytes until LOCAL_READY, OWNER_E2E_PASS and separate policy authorization. Later, if enabled, report individual dispositions for all three depots, protected bytes, volume delta and post-cleanup Restore proof. A future public V2 promotion also requires verified signed NSIS install/update and rollback evidence under the release runbook. |

## Definition of Done

W01 draft readiness requires W01-A1 through W01-A5 and a pinned revision for owner review. W01 planning closeout records owner decisions and assigns every missing candidate input or later evidence gap. Open artifact pins block pilot readiness and real-player execution. Preserve machine, native, owner, cleanup and release results as separate decisions. A W01 acceptance record carries no permission to implement, test on live game data or publish.

## Rollback

Correct a draft in a scoped documentation commit, or prepare a new revision after approval. Retain old Git records and checkpoints. W01 has no runtime or artifact rollback. For the future pilot, keep prior signed installer and paired build/profile evidence, preserve authenticated journals and original bytes, and use guarded Restore under its own authorization. If recovery or identity checks fail, stop and keep remaining files and receipts for investigation.
