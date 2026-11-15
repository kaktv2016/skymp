# Launcher V2 W14 P0 Pilot qualification

Milestone: launcher-v2-w14-pilot-qualification
Revision: 3

## Goals

Qualify one sealed Windows x64 Launcher candidate for Steam Skyrim Special Edition App `489830`, English runtime `1.6.1170.0`, SKSE `2.2.6` and the approved normal-player profile. Deliver the exact build and instructions for the owner to test on the designated isolated target.

## Requirements

1. Bind one candidate ID to the clean producing Launcher commit and version, both Windows x64 NSIS installers, and each release's Ed25519 envelope and immutable metadata from the approved private route. Verify with the production keys pinned in the Launcher. Match release/tag/version, exact asset and envelope IDs, names, lengths, SHA-256 and SHA-512 as applicable, and verify key and manifest validity throughout the test window. The [Release Owner decision](../../DECISIONS.md#launcher-v2-w14-pilot-installer-trust) permits either installer to report Windows `NotSigned` for W14 Pilot when these Ed25519 bindings and the approved recovery policy are verified. Any installer declared or detected as signed must have a valid embedded Authenticode signature, approved publisher and timestamp. Channels with mandatory Authenticode retain that requirement. Apply [Candidate Intake](../launcher-v2-pilot-candidate-intake/ACCEPTANCE.md) and [Candidate Preparation](../launcher-v2-pilot-candidate-preparation/ACCEPTANCE.md) with this scoped W14 exception to their installer Authenticode criteria.
2. Verify that the runtime and pack envelopes cover the whole test window. Bind the exact profile and load order, helper and three depot manifests, graphics provenance, payload identities and permissions, and the producing SKSE, SkyMP client, native and server identities and ABI/protocol for the owner-designated normal-player 7777 endpoint.
3. Run candidate-bound isolated checks for the [W02 volume and reservation criteria](../../../launcher-v2/w02/CACHE_POLICY_FIXTURE.md#candidate-qualification-checklist), W03 discovery and cold/warm preparation, W04 trust, W05 signed download recovery, W07 plugin compatibility, W08 whole-Play recovery and W09 controls. Verify W03-A1 wrong-version timing and ambiguous selection refusal on the unchanged candidate. Use the verified W02 runtime accounting baseline for candidate preparation and repeat its admission and restart checks against the exact measured policy.
4. Confirm the installed candidate matches the seal before capturing the disposable packaged journey. Verify supplied same-candidate native receipts from the Release Owner's authorized native operator, including actual ordered plugin evidence. The native gate remains blocked until those receipts are available. Bind the owner card to the exact installer, profile, endpoint and recovery identity. Keep actual Steam and player observations in P01–P06 pending until the owner runs the authorized scenarios.
5. Build the prior W14 Pilot package and its candidate with the approved restricted Windows folder as the pinned update source. Verify access controls before consuming metadata or assets. Use the existing Launcher Ed25519 key set and the signed `w14-pilot` channel and release ID. Exercise the installed predecessor and capture the verified download, explicit NSIS handoff, restarted version and installed identities. A previously published Stable package uses GitHub and starts this transition with a verified manual installation of the prior W14 Pilot package.

## Scope

SkyMP workflow records, Launcher integration for the approved restricted local folder, offline intake verification tooling, disposable fixtures, isolated qualification and owner handoff. The Release Owner also approved read-only inspection of the 7777 build directory. Read-only Launcher comparison uses the W02 accounting development baseline below. A newer candidate source needs exact ancestry or reviewed equivalence to accepted P0 behavior.

## Exclusions

New signing keys or remote updater provisioning, actual game or cache access by Codex, Steam authentication or Depot acquisition against the owner's installation, live server changes, deployment, publication, Stable promotion, migration and cleanup. Use existing trusted signing infrastructure and verified release workflows for candidate inputs. Owner gameplay and use of live or protected data require separate authorization. Fixture evidence cannot satisfy an actual Steam, native or player observation.

## Constraints

Preserve Launcher WIP, player data, raw depot bytes, authenticated journals and preimages. Keep credentials, keys, QR contents and private endpoint details out of Git and reports. Use the same candidate identity from intake through qualification. Reverify signatures, expiry and target identity after any artifact replacement or test-window change.

Keep sealed installer and installed application bytes intact. The prior release is exercised through an approved isolated reset or reviewed manual reinstall after re-verification. Keep the updater's downgrade refusal and ledger. Run exact packaged tests only through supported external isolation or verify a supplied authorized operator receipt. Record a blocked gate when neither is available. Record source-built tests with substituted providers or disposable test-only keys by fixture hash and source commit. These receipts establish source regression coverage.

## Dependencies

- Launcher commit: eb670909c260c43a6ee4096e7b049fefb1950c41
- Required tools: git, pwsh, node, npm.cmd
- Candidate Preparation and Intake evidence, pinned production Ed25519 keys, verified signing workflow, approved private updater route, a sealed same-profile artifact set, approved isolated fixture paths and a test window. Independently pin the Windows publisher when Authenticode applies. The Launcher commit above identifies the W02 development comparison source. An isolated cold calibration needs its own authorization or owner-approved provisional bounds before building or qualifying the policy-required candidate.
