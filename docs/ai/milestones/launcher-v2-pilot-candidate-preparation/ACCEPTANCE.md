# Launcher V2 P0 Pilot candidate preparation acceptance

Milestone: launcher-v2-pilot-candidate-preparation
Revision: 1

## Machine criteria

| ID | Required evidence |
|---|---|
| PP-A1 | Clean exact Launcher candidate commit and version, reviewed public signer pin, permitted private build channel, expected baseline ancestry or approved equivalence, and scoped Gate A–D receipts. |
| PP-A2 | Valid Authenticode and timestamp evidence, exact NSIS size/SHA-256/SHA-512, matching Ed25519 updater envelope and authoritative channel metadata, and previous signed rollback installer identity. Any unresolved private-channel binding is an explicit blocker. |
| PP-A3 | Fresh runtime and pack signatures, valid test-window expiry, helper and depot pins, content digests and allowed sources, order, SKSE/bootstrap and matched client/native/server ABI/protocol identity for one normal-player profile. |
| PP-A4 | Private candidate index and authorized input paths, preserved WIP and worktree evidence, independent review, checkpoint and handoff to Candidate Intake. No published artifacts or executed game/owner tests are part of this acceptance. |

## Owner checks

Approve the revision and designate the Launcher release owner, authorized signing operators, pack publisher and SkyMP/native owner. Confirm the isolated private output destination, candidate version, public signer and compliant private channel, and intended test window. Specify approved asset references without sending key material.

## Definition of Done

PP-A1 through PP-A4 have exact evidence. Candidate Intake receives the same sealed bundle with authorized paths. Any unresolved signer, private channel, expiry or compatibility requirement remains blocked.

## Rollback

Discard or supersede a rejected private artifact set under the owner's storage policy and retain its receipts. A correction uses a new sealed identity with reviewed source. Preserve the accepted prior installer, user WIP and recovery data.
