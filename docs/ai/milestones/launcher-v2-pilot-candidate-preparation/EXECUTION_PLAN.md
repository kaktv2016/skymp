# Launcher V2 P0 Pilot candidate preparation plan

Milestone: launcher-v2-pilot-candidate-preparation
Revision: 1

## Strategy

Build and sign privately once the named owners have supplied the prerequisites. Require the updater and candidate receipts to identify the same sealed installer. Record the prior signed rollback installer as a separate identity. Hand the result back to the approved read-only intake.

## Tasks

1. Main records the owner-approved private scope, clean comparison pin, WIP fingerprint, private output path, version and proposed test window. Release owner supplies the public Authenticode identity and trust evidence. Native and pack maintainers supply source and artifact identity lists.
2. Release owner and reviewer select a private channel compatible with the pinned checks and confirm the authorized signing path and matching version tag or approved build identity. If a public signer pin or version update is required, make the scoped change after review in the isolated checkout, then run the existing Launcher gates on the exact commit. Stop on missing trust or channel evidence.
3. Release owner packages with publication disabled, signs and timestamps the final NSIS, verifies installer size and digests and produces the signed updater envelope, binding metadata and rollback receipts. Retain `latest.yml` and blockmap when needed by the updater contract. Mark template or fixture metadata as such.
4. Publisher prepares the fresh runtime/pack set. Native reviewer and SkyMP maintainer reconcile producing client/native/server commits, SKSE/ABI, artifact digests, profile and authorized endpoint reference. Main assembles the candidate index and verifies full coverage and expiry.
5. Independent reviewer checks exact-byte binding, compatibility evidence and preservation. Save the preparation closeout and give the approved bundle path and receipts to Candidate Intake. Preserve candidate qualification and owner tests as later gates.

## Skills

Use `frostveil-context-manager`, `frostveil-release` and `frostveil-native`. Apply the existing Launcher build, signing and verification instructions within the separately authorized private scope.

## Subagent assignments

Main owns scope, pin and candidate index. Launcher engineer owns only approved version and signer source changes. Release and native maintainers own their artifact sets and identities. Gate D reviewer remains independent of signing and preparation.

## Quality gates

- A verifies pinned clean comparison source, WIP preservation, signer/channel authorization and required inputs.
- B/C run applicable Launcher typecheck, build and regression on the exact producing source. Validate private artifact integrity and metadata cross-references after signing.
- D independently reviews source, signer and channel binding, exact installer bytes, runtime/pack expiry, native pair and rollback provenance.
- Candidate qualification, executable runtime, isolated deployment and owner checks have their own scopes and evidence.
