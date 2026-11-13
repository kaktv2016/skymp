# Launcher V2 W14 P0 Pilot qualification

Milestone: launcher-v2-w14-pilot-qualification
Revision: 1

## Goals

Qualify one sealed Windows x64 Launcher candidate for Steam Skyrim Special Edition App `489830`, English runtime `1.6.1170.0`, SKSE `2.2.6` and the approved normal-player profile. Deliver the exact build and instructions for the owner to test on the designated isolated target.

## Requirements

1. Bind one candidate ID to the clean producing Launcher commit and version, the signed Windows x64 NSIS installer and rollback installer, the Authenticode publisher and timestamp, and an Ed25519 updater envelope with authoritative metadata from the approved private route. Match exact lengths, SHA-256 and SHA-512 across the applicable records. Reuse the approved [Candidate Intake](../launcher-v2-pilot-candidate-intake/ACCEPTANCE.md) and [Candidate Preparation](../launcher-v2-pilot-candidate-preparation/ACCEPTANCE.md) criteria.
2. Verify that the runtime and pack envelopes cover the whole test window. Bind the exact profile and load order, helper and three depot manifests, graphics provenance, payload identities and permissions, and the producing SKSE, SkyMP client, native and server identities and ABI/protocol for the owner-designated normal-player 7777 endpoint.
3. Run candidate-bound isolated checks for the [W02 volume and reservation criteria](../../../launcher-v2/w02/CACHE_POLICY_FIXTURE.md#candidate-qualification-checklist), W03 discovery and cold/warm preparation, W04 trust, W05 signed download recovery, W07 plugin compatibility, W08 whole-Play recovery and W09 controls. W09 comparison source automatically takes the first discovery result and probes a changed cold executable's version during final verification. Retain independent evidence for W03-A1 wrong-version timing and ambiguous selection refusal. Route a separately scoped correction for a failed criterion or missing W02 accounting integration.
4. Confirm the installed candidate matches the seal before capturing the disposable packaged journey. Verify supplied same-candidate native receipts from the Release Owner's authorized native operator, including actual ordered plugin evidence. The native gate remains blocked until those receipts are available. Bind the owner card to the exact installer, profile, endpoint and recovery identity. Keep actual Steam and player observations in P01–P06 pending until the owner runs the authorized scenarios.

## Scope

SkyMP workflow records, a private candidate intake receipt, isolated qualification fixtures and the owner handoff. Use only the artifact paths and isolated targets approved for the candidate. Read-only comparison may use the W09 development baseline below. A newer candidate source needs exact ancestry or reviewed equivalence to accepted P0 behavior.

## Exclusions

Launcher code changes, signing or provisioning signers and private routes, actual game or cache access by Codex, Steam authentication or Depot acquisition against the owner's installation, live server changes, deployment, publication, Stable promotion, migration and cleanup. Codex verifies supplied signatures and runs disposable inert tests. Owner gameplay and use of live or protected data require separate authorization. Fixture evidence cannot satisfy an actual Steam, native or player observation.

## Constraints

Preserve Launcher WIP, player data, raw depot bytes, authenticated journals and preimages. Keep credentials, keys, QR contents and private endpoint details out of Git and reports. Use the same candidate identity from intake through qualification. Reverify signatures, expiry and target identity after any artifact replacement or test-window change.

Keep signed installer and installed application bytes intact. Run exact packaged tests only through a supported external isolation mechanism or verify a supplied authorized operator receipt. Record a blocked gate when neither is available. Record source-built tests with substituted providers and any existing disposable test-only keys by fixture hash and candidate source commit. They provide source regression evidence. They cannot establish behavior of the signed package.

## Dependencies

- Launcher commit: 3d1bf013981ec728810f6263207874f3da37fda4
- Required tools: git, pwsh, node, npm.cmd
- Candidate Preparation and Intake evidence, owner-approved signer and private updater route, a sealed same-profile artifact set, approved isolated fixture paths and a test window. The Launcher commit above identifies the W09 comparison source.
