# Launcher V2 W01 — Pilot profile and architecture decisions

Milestone: launcher-v2-w01-pilot-decisions
Revision: 1

## Goals

Prepare one supported player profile and the architecture decisions that block its first pilot under Master Roadmap Draft 1.1 sections 18–20. Lock the proposed support boundary for owner approval. Keep the deployable artifact set and actual player acceptance open until evidence ties them to the same build.

## Requirements

### W01-R1 — Profile and artifact identity

The proposed support boundary is Windows x64, the licensed Steam Skyrim Special Edition installation the player explicitly selects, App ID `489830`, English runtime `1.6.1170.0`, and the normal player profile on the owner-designated compatible server (port `7777`). The selected Steam installation is the active target. Preserve the separate recovery store and existing Creation isolation. Other stores, locales, runtimes, the NPC development endpoint `17777`, and paid-AE gameplay certification are outside this profile.

| Component | Verified reference | Remaining release pin |
|---|---|---|
| Launcher | W00 source `29641f25666cf492614374770f5ae1808b90ca2c`; Restore Preflight source `028022ddf89da498cacd8f53d8df4d8da43a2a9e` with 530/530 recorded. Both declare package version `0.1.30`. | Release owner must identify exact candidate source commit including Restore Preflight, Windows x64 NSIS artifact SHA-256, Authenticode/timestamp evidence and signed updater manifest/release ID. Keep the dirty `0.1.31` WIP separate. |
| Skyrim | W00 verified the selected profile and executable FileVersion. The bundled envelope at the W01 Launcher pin passed the pinned production verifier offline on 2026-11-10. Envelope SHA-256 `afa1797f61b7ca76189d15e6d55be10829076e41bedd139d220f999d70f94214`; `SkyrimSE.exe` declared SHA-256 `c434208894f07f604b852f29b8edc3a58c4de63de783373733e72b2b73f33be9`. | Release owner must identify the fresh authenticated runtime envelope and check exact installed critical bytes. The bundled reference expires 2026-11-13 01:24:55 Bangkok. |
| SKSE | `2.2.6` in the historical bootstrap and installed metadata. Loader and runtime DLL hashes are pinned in the authenticated local reference. | Native reviewer must bind those bytes or approved replacements, the SKSE scripts and complete bootstrap manifest to the candidate. |
| SkyMP client | Pinned JS SHA-256 `67cec3774049606e635af3f4b6c84abe87a24ddc53d7392db9badb60a9fb69e6` matches the authenticated reference and historical installed receipt. | SkyMP maintainer must provide the producing source commit and build/seal for the chosen signed JS bundle. |
| Native | Historical Skyrim Platform wrapper/implementation report `2.9.0.0`. The authenticated Launcher reference carries exact hashes for `MpClientPlugin.dll`, the Platform wrapper/implementation and both version libraries. | Native reviewer must match all selected native and browser artifacts, address library and ABI to the candidate and server. Historical versions alone leave the pair open. |
| Server and player content | SkyMP source `c9a8e375ef8980302c9f77f3ca2de6d988574bca` and addon SHA-256 `e7a9da57df5f5ea32d94cdfd37a0dd15e1980117ca0b0ddc22f013904bef8855` are recorded for the earlier isolated G2.4.6 effort. W00 records historical signed pack `1.0.9`. | SkyMP maintainer and release owner must supply the exact compatible normal-player server commit, binary/addon and configuration fingerprints, ABI/protocol, approved endpoint identity, fresh signed pack, payload digests, ordered plugins/masters and binding to the same client. |

Reference hashes for SKSE/native are enumerated in the [W00 compatibility baseline](../../../launcher-v2/w00/COMPATIBILITY_BASELINE.md#committed-bootstrap-identities). Version and provenance context is in the [G2.4.0 compatibility report](../../../../FROSTVEIL_G2_4_0_COMPATIBILITY_REPORT.md) and [G2.4.6 deployment record](../../../../FROSTVEIL_G2_4_6_RUNTIME_ONBOARDING_REPORT.md). When a reference and candidate differ, record the reason and reverify the candidate. Any missing identity leaves the release pair OPEN.

### W01-R2 — Steam provider and fallback

Propose ADR-002 for the pilot. Use verified compatible files first and verified staged bytes or reusable acquired copies second. If signed required bytes are still missing, use pinned DepotDownloader `3.4.0`, validate the helper archive/executable, and batch only missing files with aligned depot/manifest lists in one helper invocation per attempt. The signed reference pins `489831/8442952117333549665`, `489832/8042843504692938467` and `489833/1914580699073641964`. Verify signed file sizes and SHA-256 before Apply. Use the same cohort throughout.

Warm compatible and fully staged routes must produce zero new QR challenges. For a complete cold trio, one healthy helper session is the target. Source and fixture evidence show batching. A fresh released-GUI trio and QR count remain OPEN. QR is ephemeral and shown only when requested by the helper. For cancel, timeout, denial, expiry or disconnect, clear the prompt, retain verified bytes, and allow a deliberate bounded retry for remaining files. A refreshed challenge can be necessary. If this fails, keep preparation blocked with an actionable recovery reason. Players can sign in or recover their account through Steam itself. Steam Console automation/import, session borrowing and additional providers require separate evidence and scope. Keep the authenticated bundled runtime metadata fallback on the existing HTTP 404 route, with the same signature, expiry and anti-rollback checks. Refuse unauthorized or expired inputs.

### W01-R3 — Active target, ownership and recovery

Propose ADR-001/004/005. Reuse the W00-selected Steam-in-place profile after explicit player selection. This reuses the existing grant and recovery evidence without adding a second full game installation. Isolated game copies remain appropriate for later fixtures and safety trials. Verify canonical game and profile roots, Steam library manifest and App ID, selected language, grant and filesystem identity before use. Steam and the player retain ownership of the installation, saves, settings and pre-existing data. Allow only authenticated cohort and pack-managed changes on that target, with guarded preimages and audited Creation isolation. Keep the Launcher-managed store outside game and profile roots. Record installation, configuration, managed store and volume identities privately. If roots change or alias, stop for revalidation. Keep game/SKSE/Steam-update guards and authenticated journals, recovery lease, conflict detection and protected backup retention. Separate game/config, raw acquisition, verified reusable staging, backups, journal/history, user data and UNKNOWN ownership. W00 confirmed zero reclaimable bytes in its surveyed scope. Do not credit this survey or proposed cleanup toward free-space budgets. Preserve Restore Preflight's existing per-destination scratch-copy check and its retry path. Peak storage and aggregate growth remain later measurements.

### W01-R4 — Cleanup contract for the three depots

Propose ADR-005/007. The three IDs in R2 each need a disposition, even when the current helper stores files under one shared cohort directory. Derive candidates from exact signed file-to-depot attribution and a durable per-operation acquisition record that distinguishes new raw files from pre-existing cache and legacy imports. Names, locations and matching hashes alone leave ownership insufficient. After a committed healthy destination, establish `LOCAL_READY` by rechecking target/runtime/profile identities, verified reusable staging and readability/integrity of the authenticated Restore dependencies. Live removal also needs dated `OWNER_E2E_PASS` for that profile/build and separate owner approval of the cleanup policy. An unavailable server leaves live cleanup pending.

Under a serialized cleanup guard, recheck canonical contained raw paths, identities, no symlink/reparse or hardlink alias, file hash/size, no game/SKSE/Steam update/helper writer, and absence of active or retained recovery dependencies. Skip ambiguity, wrong scope, partial/stale operations and changed bytes. Exclude Steam library files, player data, reusable staging, rollback preimages, quarantine and journals/history. Delete only individually eligible raw copies in a later authorized milestone. Require receipts per depot and operation with retained reasons, bytes removed, and measured volume change reported separately. Retry only revalidated entries after interruption. Never recursively remove a named depot directory based on its name.

Current `RuntimePreparation.prepare` can call `clearAcquiredCopies` immediately after `tx.apply`, before final verification and before any owner acceptance. Existing checks narrow path, signed request, destination, staging and raw file identity. Full operation ownership, retained journal dependency review and the proposed live gate remain OPEN. A future cold pilot candidate needs verified retention or independently authorized, Roadmap-compliant cleanup behavior before it can run on player data. W01 changes no cleanup behavior.

### W01-R5 — Trust, threats and release boundary

Propose ADR-003/010/011. Reuse the current signed trust and explicit updater flow. Check publisher key scope/revocation, expiry and rollback ledger, exact signed package and runtime identities, NSIS Authenticode/timestamp and Ed25519 updater binding before candidate acceptance. Preserve content rights, player consent and the running-game refusal. Keep the current publisher renewal workflow separate. W00 reports pack expiry 2026-11-12 14:55:41 Bangkok as dated evidence. Obtain fresh authenticated metadata and current release/NSIS receipts before a pilot run.

| Threat | Required behavior or future evidence |
|---|---|
| Wrong, expired, replayed or tampered manifest / helper / file | Signed authenticated exact profile and source, reject stale/conflicting data and preserve the previous committed target. |
| QR or account secret leak | Ephemeral challenge, bounded retry, no capture of passwords, Guard codes, tokens, cookies or persistent QR in logs. Record counts and categories only. |
| Wrong disk/root, aliases or active writers | Canonical identity, path confinement, link checks and existing guards. Preserve user-owned and UNKNOWN data. |
| Disk exhaustion, crash, concurrent mutation, or incomplete cleanup | Preserve verified preimages and lease-backed journal. Validate retry and conflict refusal. Recheck before each removal and preserve recovery dependence. |
| Signed client paired with wrong native or server build | Block owner pilot until exact build/ABI/protocol pairing and applicable trust gates have receipts. |

### W01-R6 — Real-player acceptance

Use the scenarios in [ACCEPTANCE.md](ACCEPTANCE.md) on one future authorized player profile and one artifact set. Keep automation, native checks, owner observations and release approval separate. W01 defines these checks and records any unavailable inputs.

## Scope

Read-only planning from Git-pinned Launcher source, W00, Restore Preflight and existing verified evidence. Record W01 design and remaining evidence in the existing workflow. Proposed ADRs above are submitted for owner review. ADR-006/008/009/012 remain deferred for redesign, migration, new sources or patching. Existing content rights and signed distribution still apply to the pilot.

## Exclusions

Implementation, games or Steam launch/authentication, downloads of game payloads, live Restore, live cleanup, migration, storage changes, publishing, deployment, new provider integration and release promotion. No gameplay milestone is initiated.

## Constraints

Preserve existing Launcher WIP, working game files, protected storage and managed journals. Scope evidence to pinned source and approved read-only receipts. Keep private paths, installation and account details, endpoint credentials, tokens and raw logs out of Git. Treat new artifacts or changed hashes as a decision to reconcile, and retain historical evidence. Approval of W01 scope authorizes planning only.

## Dependencies

- Launcher commit: 028022ddf89da498cacd8f53d8df4d8da43a2a9e
- Required tools: git, pwsh

Use a clean Launcher checkout at the pin. [W00 and Restore Preflight state](../../PROJECT_STATE.md) and the [acceptance matrix](../../ACCEPTANCE_MATRIX.md) are the prior evidence. The Launcher pin is the reviewed local planning input. The clean W00 worktree and original dirty Launcher checkout remain separate. Before switching the active pointer, the owner must accept or defer Restore Preflight through the existing workflow. Candidate artifacts and native/server receipts are tracked evidence blockers under R1, separate from draft approval.
