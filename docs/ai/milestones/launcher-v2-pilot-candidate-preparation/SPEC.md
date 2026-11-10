# Launcher V2 P0 Pilot candidate preparation

Milestone: launcher-v2-pilot-candidate-preparation
Revision: 1

## Goals

Prepare one private, immutable candidate bundle for the approved Windows x64 normal-player profile with Steam English Skyrim `1.6.1170.0` and SKSE `2.2.6`. Supply the exact artifacts and receipts required by the separately approved [Candidate Intake](../launcher-v2-pilot-candidate-intake/SPEC.md).

## Requirements

1. Name the Launcher release owner, authorized Authenticode and Ed25519 operators, runtime/pack publisher and SkyMP/native maintainer. Confirm a candidate version, an authorized signer identity and an isolated staging location before building. Verify that the Authenticode publisher is explicitly approved for the candidate source. If the pin requires a source change, review the exact public identity before applying the minimal version and signer configuration change.
2. Build a timestamped Windows x64 NSIS installer from a clean candidate commit that includes the accepted Restore Preflight and Depot Retention fixes. Seal the final installer bytes with size, SHA-256 and SHA-512. Bind the signed updater envelope and exact release metadata to those same bytes. Retain the prior signed rollback installer and its paired profile/config evidence.
3. Supply fresh signed runtime and pack envelopes with validity covering the proposed test window. Bind helper archive and executable, depot and manifest identities, exact payload bytes or immutable authorized references, source rights and plugin/master order to the selected profile. Supply the exact SKSE bootstrap and matched SkyMP client, native and server artifacts with producing commits, hashes, ABI/protocol and privately designated endpoint.
4. Provide a `candidate-index.json` identifying all components and receipts by version, digest and producing source. Keep public trust identity, artifact provenance and approved channel separate from credentials. The existing local release metadata template has simulated IDs. A private channel must provide authoritative binding that satisfies the pinned verification rules before claiming updater readiness.

## Scope

After separate owner approval, prepare files in an isolated Launcher checkout and an approved private artifact directory. Scope Launcher changes to a reviewed public signer pin and candidate version if needed. Use the existing authorized signing and publisher workflow. Assemble referenced native/server artifacts with their maintainers. Carry unresolved candidate integration requirements into qualification.

## Exclusions

No game, Steam, live cache or server access. No live cleanup, migration, deployment, push or production publication. No signing key transfer, credentials in receipts, trust bypass, publisher self-approval, game payload redistribution or new provider. No owner gameplay or public updater acceptance in this milestone.

## Constraints

Preserve Launcher WIP and the approved Intake and W02 evidence. The baseline's Authenticode publisher list is empty. A signer, public identity and private channel with compliant provenance are explicit prerequisites. Missing signer authorization, exact source or compatible inputs stops the affected step. Use a private build with publication disabled.

## Dependencies

- Launcher commit: 9470780384bad7de2957b0c5acc634d194b100c9
- Required tools: git, pwsh, node, npm.cmd
- Approved W01 profile and a separate owner-approved preparation handoff. Record the approved isolated destination, exact build and signing scope, accountable roles, candidate version and test window.
- Authorized signer access through existing release tooling, fresh publisher inputs and a matched native/client/server artifact set.
