# Launcher V2 P0 Pilot — candidate intake

Milestone: launcher-v2-pilot-candidate-intake
Revision: 1

## Goals

Determine whether one supplied candidate can enter isolated qualification for Windows x64, Steam English Skyrim `1.6.1170.0`, SKSE `2.2.6` and the approved normal-player profile. Keep the next qualification tasks tied to one immutable candidate.

## Requirements

1. Bind the exact source and version, signed NSIS bytes, trusted publisher, timestamp, updater envelope and prior rollback identity. Confirm the candidate includes the accepted Restore Preflight and Depot Retention behavior and identify source differences from the W02 fixture baseline.
2. Bind fresh authenticated runtime, helper, depots, pack, payloads, load order and complete SKSE/client/native/server identities to the same candidate, including ABI/protocol, profile and privately approved endpoint reference. Validate authenticity, expiry through the proposed window and the provenance of prior trusted identities.
3. Record checked evidence and missing inputs, and hand off a dependency-ordered isolated qualification scope for W02/W03/W04/W05/W07/W08/W09/W14. Use the [candidate intake package](../../../launcher-v2/P0_PILOT_READINESS.md#candidate-intake-package). Keep P01–P06 owner outcomes pending.

## Scope

Read-only inspection of tracked source, existing receipts and the exact private candidate artifact files and paths supplied for this task. Produce a redacted readiness assessment and private hash-bound intake receipt. Partial receipts may document what is missing.

## Exclusions

No candidate installation or creation, credentials or key collection, live-game or Steam access, network downloads, live cache access, code changes, deployment, push or publication. No live cap or TTL decision. Candidate qualification and owner tests need separate authorization.

## Constraints

Use the W01 approved profile and existing trust checks. An unsigned, expired or mixed-build input cannot pass. Separate offline authentication and provenance checks from executable/runtime, signed installer regression and owner evidence.

## Dependencies

- Launcher commit: 9470780384bad7de2957b0c5acc634d194b100c9
- Required tools: git, pwsh, node
- W01 approval and W02 Cache Policy closeout. The Launcher dependency is the clean comparison baseline for the accepted production source, while the supplied candidate source identity is verified separately.
- Owner-approved exact input paths and signed identities for one candidate.
