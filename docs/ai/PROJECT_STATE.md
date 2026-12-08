# Frostveil project state

Use the [active milestone pointer](ACTIVE_MILESTONE.md) for approval and routing. Keep execution progress, evidence and project-wide context here.

The [documentation handoff smoke](MILESTONE_HANDOFF.md#observed-documentation-example) verified fresh receipt and checkpoint resume. The example is closed and remains available in Git history.

Baseline checked on 2026-11-09 (Asia/Bangkok). Check HEAD, remote, worktrees and runtime again at intake. These values are an audit record.

| Repository | Audited baseline |
|---|---|
| SkyMP | `583e35c9cea3c94415a088282e5b1bde02c9072c` on `dev/npc-activation-g241d`, clean at intake and matched the Frostveil fork. |
| Launcher | `29641f2` on `dev/steam-runtime-normalization`. Staged package and distribution-network edits, plus an unstaged normalization report. Keep these owner edits out of other milestones. |

- G1 gameplay/economy/persistence, G2 NPC Registry/Dialogue, Blueprint Studio, NPC Asset Pipeline, Runtime Identity v2, NPC Anchor, Passive Combat Protection and existing UUIDs are preservation constraints. See [architecture](ARCHITECTURE.md).
- Existing-NPC single-client G2.4.6 is ACCEPTED within the scope of the [dated owner record](../../FROSTVEIL_G2_4_6_RUNTIME_ONBOARDING_REPORT.md). New-base rendering, distinct streaming and a separate server-restart case have separate evidence requirements.
- Uneven-terrain stationary behavior is DEFERRED at owner request. The [last retest](../../FROSTVEIL_G2_4_4_1_TERRAIN_ANCHOR_REPORT.md) still saw the symptom. The historical native `0xC0000005` remains BLOCKED on a verified cause. Real multiplayer is DEFERRED.
- The registered CK MCP reported Skyrim `1.6.1170.0`, Creation Kit `1.7.99.0`, and installed/approved master SHA-256 `2bbc77fdec35a70ef96b710f8c525e50a1db9e63e11a391a0eb9ee8f56d36107`. Receipt `ed6271ca-4d1a-48f1-b2ab-b04faba34133`. This checks the installed master for headless authoring. Runtime compatibility remains `NOT_CERTIFIED`; native FaceGen export requires manual CK.
- Bootstrap evidence and delivery are in the [setup report](FROSTVEIL_AI_WORKFLOW_SETUP_REPORT.md). No gameplay milestone is active under this bootstrap.
- The [orchestration verification](FROSTVEIL_MULTI_AGENT_VERIFICATION_REPORT.md) records current SkyMP trust, project model defaults, and the difference between local concurrency and the active chat's runtime limit.

## Blueprint Editor regression pilot

The [bootstrap run](FROSTVEIL_AI_WORKFLOW_SETUP_REPORT.md) built successfully and passed 89 of 90 Blueprint tests. The handle refresh case exceeded its 5-second timeout both in the suite and when isolated. At pilot intake, the clean `3ab4048c` baseline passed 90 of 90 and the isolated case took 4.11 seconds.

A controlled jsdom probe appended the same 120 characters by typing and by pasting. Typing took 2,766 ms across 120 input events. Pasting took 57 ms in one event. Both grew the first choice row from 44 to 198 px, kept two choices, and refreshed the menu handles. The [regression case](../../blueprint-editor/src/main.test.tsx) now pastes once and checks the final text, row growth, choice count, and refresh. The 5-second timeout still applies. With the geometry-triggered refresh disabled in a disposable fixture, the case failed at the refresh assertion.

The pilot uses automated editor evidence. The Context Manager checkpoint `blueprint-editor-regression-pilot` indexes local timing, negative-control, review, and gate receipts. Use the same checkout to validate or recover the checkpoint.

## Launcher V2 W00 revision 1

The [W00 audit](../launcher-v2/w00/README.md) records the pinned Launcher baseline, release and WIP evidence, and the existing Steam preparation and Restore paths. The proposed first profile is Windows x64 with Steam Skyrim English `1.6.1170.0` and the normal-player flow. The complete signed client/native and compatible server pin, released-GUI cold batch, and owner Play/join/reconnect/Restore checks remain future pilot evidence.

W00 revision 1 is **ACCEPTED** for the read-only baseline audit by the owner on 2026-11-10 (Asia/Bangkok). The selected Play installation matches the Steam manifest. The owner-approved storage inventory reconciles 34,527 unique file IDs on two volumes and zero confirmed reclaimable bytes. The private discovery, inventory digest, audit and review receipts, and original Launcher preservation fingerprints are indexed by Context Manager checkpoint `handoff-1862f2ad67923410e1ba9b7cd773d068334d357c`. The [acceptance matrix](ACCEPTANCE_MATRIX.md) keeps the verified audit separate from future profile, Restore and release evidence.

## Launcher V2 Restore Preflight revision 1

**AUTO_VERIFIED** on 2026-11-10 (Asia/Bangkok) for synthetic fixtures. Launcher `028022ddf89da498cacd8f53d8df4d8da43a2a9e` on `codex/launcher-v2-pilot-restore-preflight` adds a shared Restore and resume space check before target or authenticated journal writes. It checks the largest pending temporary copy at each required destination and retains the existing recovery lease, journal format and per-write integrity checks. Rollback is a scoped code revert. [Approved specification](milestones/launcher-v2-pilot-restore-preflight/SPEC.md)

The focused run recorded six intended baseline failures and 33/33 passing after the fix. Gate B typecheck and build passed. The initial full regression hit two missing sibling fixture inputs. The existing ESP and SWF were copied into the isolated fixture layout and checked against their build digests. The two affected tests then passed, and full Gate C passed 530/530. Gate D independently verified the exact reviewed and tested source. Context Manager checkpoint `handoff-8d4d546cf25ba9d314f072b1ff30a96dbff1b435` indexes both full regression receipts, focused results and original Launcher preservation fingerprints.

The owner accepted the 530/530 automated verification for revision 1 on 2026-11-10 (Asia/Bangkok), closing the fixture milestone. The Launcher implementation branch and workflow records are local. Native compatibility, live Restore and production acceptance require separate evidence and authorization. [Acceptance matrix](ACCEPTANCE_MATRIX.md)

## Launcher V2 W01 revision 1

**ACCEPTED for planning** on 2026-11-10 (Asia/Bangkok). Approved specification `2a26585b308764388d3a7b5f3d3766726d086bde`; committed approval `a0b92b9b08b48996cd5399da57551df19b3a0ce6`. Owner decisions and Change Requests W01-CR-01 through W01-CR-03 are in the [decision record](DECISIONS.md#launcher-v2-w01-revision-1). The scoped Restore Preflight automated acceptance supplies fixture evidence. The exact signed candidate, fresh content, native/client/server pairing and cold GUI/owner results remain open under their assigned evidence owners. The Context Manager closeout is indexed by `handoff-91241a0a5d84311b56370d7d4114b4e0e82aa5df`.

## Launcher V2 W02 depot retention revision 1

**AUTO_VERIFIED** on 2026-11-10 (Asia/Bangkok) for synthetic fixtures. Launcher `9470780384bad7de2957b0c5acc634d194b100c9` on `codex/launcher-v2-w02-depot-retention` retains raw files across Apply and final verification in `RuntimePreparation.prepare`. The guarded cleanup primitive and Restore Preflight retain their existing regression coverage. [Approved scope](milestones/launcher-v2-w02-depot-retention/SPEC.md)

Focused RED lost all three raw depot identities in both scenarios. GREEN passed 36/36 and verified Ready, post-Apply version failure, exact service Restore, warm and staged reuse with zero acquisition or QR, and corrupt-byte refusal. Gates A and B passed, full Gate C passed 533/533, and Gate D verified the exact two-file diff and receipt hashes. Context Manager checkpoint `handoff-ba3e89c7b9e5c2f8bb8aab9fd9d6969ac9d54547` indexes the evidence and matching Launcher WIP and prior worktree fingerprints. The implementation and workflow commits are local.

The owner accepted W02 revision 1 for automated verification on 2026-11-10 (Asia/Bangkok). [Acceptance matrix](ACCEPTANCE_MATRIX.md)

## Launcher V2 W02 cache policy revision 1

**AUTO_VERIFIED** on 2026-11-10 (Asia/Bangkok) for offline fixtures. Launcher `863854e6391f0c84fdd31397eeada4f1d2a4ebe2` on `codex/launcher-v2-w02-cache-policy` adds only the policy fixture. It covers per-volume growth admission, partial allocation and reservation reconciliation, review-only retention, and authenticated operation ownership for depots 489831, 489832 and 489833. Quota refusal grants zero reclaim and leaves Restore outside the admission decision. [Policy and candidate measurements](../launcher-v2/w02/CACHE_POLICY_FIXTURE.md) · [Approved acceptance](milestones/launcher-v2-w02-cache-policy/ACCEPTANCE.md)

Repair RED reproduced six targeted failures. Integrated Gate B passed typecheck, diff checks and 42/42 focused tests. Gate C passed 575/575, and independent Gate D bound the repaired fixture hash to the committed blob. Original Launcher WIP and the three prior evidence worktrees matched intake. Context Manager checkpoint `handoff-d2bbe334480f47e02fe4de475d6a2fc2a9fd56b5` indexes the receipts. The fixed-clock fixture leaves a first reuse in the same tick as verification unrecorded, with no effect on expiry or protection. Live per-volume accounting, measurements and cap/TTL decisions remain open for candidate qualification.

The owner authorized advancing to P0 Candidate Intake. The W02 routing record is closed as `ACCEPTED` for the completed offline fixture scope. Its automated evidence and candidate qualification limits are recorded above.

## Launcher V2 P0 Candidate Intake revision 1

The owner approved the [read-only intake](milestones/launcher-v2-pilot-candidate-intake/SPEC.md) at `ec3b13af1a1a0e5193fcc268f8b64707bd9fc026`, recorded in `8162a7fd7685368923dde3e5c088fb80fb87f1aa`. Gate A passed on the clean Launcher comparison baseline `9470780384bad7de2957b0c5acc634d194b100c9`. The comparison includes Restore Preflight and Depot Retention, and the original Launcher WIP fingerprint matches the W02 record.

**DEFERRED** while the owner-authorized [Candidate Preparation](milestones/launcher-v2-pilot-candidate-preparation/SPEC.md) supplies the sealed bundle. PI-A1 and PI-A4 have partial baseline evidence. Signed installer and rollback identities, fresh runtime/pack, native/client/server pairing and candidate review await the artifact set. Checkpoint `handoff-492a39a7757f3aac0479a623015b581660641fd6` indexes the partial receipt. [Required inputs and owner test card](../launcher-v2/P0_PILOT_READINESS.md)

## Launcher V2 P0 Candidate Preparation revision 1

The owner approved [private preparation](milestones/launcher-v2-pilot-candidate-preparation/SPEC.md) at `58b773f0b8c25f4de5cec33e16f53015cf988cb1`, recorded in `8c86677db5ceef54fd282ae902b6e0b51ec4eb73`. Clean baseline preflight and offline locked dependencies passed in the isolated Launcher worktree. Original WIP and four evidence worktrees match the prior records.

The owner took the Release Owner role and authorized isolated builds, automated tests, packaging, compatibility checks and evidence. The approved evidence directory has restricted access. Clean Launcher comparison source `9470780384bad7de2957b0c5acc634d194b100c9` passed typecheck, build and a standard full 533/533 after one unreproduced managed recovery-worker failure. A focused rerun and an instrumented full diagnostic also passed. The original failure cause remains unresolved. The worktrees and WIP fingerprints matched intake.

Independent review verified local Windows x64 NSIS `0.1.30`, installer SHA-256 `b75bc917178d08e1815caf5f20c926664c20d20965a41f5444d37c8c497d3c80`, embedded application identities, local metadata digest and packaged Ed25519 public pins. Authenticode returned `NotSigned`. This package is comparison evidence for private technical preparation.

**DEFERRED** in the active milestone pointer while the owner-approved [W03 provider fixture](milestones/launcher-v2-w03-provider-fixture/SPEC.md) proceeds. The signed pilot bundle remains **BLOCKED**. The comparison source has an empty Authenticode publisher list, and local checks found no configured authorized signer. Operational Ed25519 provisioning is unconfirmed. The approved private updater channel and fresh candidate-bound runtime/pack/client/native/server pairing are outstanding. The signed runtime declarations embedded in the local package give historical reference hashes. The previously verified server evidence is from a development profile. Checkpoint `handoff-0bc409ce01c7c76148d07c88fc980babcfbcdffe` indexes the receipts and exact blockers.

## Launcher V2 W03 provider fixture revision 1

**AUTO_VERIFIED for the isolated test suite** at Launcher `df5c1038702e81be97849673ad69ffd2dddcca3a`. Owner approval `637ff72c3880284db92f0cf785798e5191b760e9` pins [revision 1](milestones/launcher-v2-w03-provider-fixture/SPEC.md). The branch changes the test runner and five fixture files. Gate A passed. Focused Gate B passed five provider cases and the Electron renderer/preload case. Gate C passed typecheck, build and 538/538 Launcher tests. Independent Gate D verified exact source and log hashes, the missing-import-substitution negative control, and all five production build files against the reference ASAR. Original Launcher WIP and five prior evidence worktrees matched intake.

**W03-A1 is PARTIAL.** The service rejects invalid App ID, language, unlisted root and malformed installation path before target writes. Two valid libraries can each be selected by an explicit canonical root. A version mismatch on already matching bytes stops before target and journal changes. The cold path with changed files checks the executable version after Apply and retains an authenticated Restore path. Before-Apply version refusal for that case and broad ambiguous-path refusal remain unproven under this revision.

Cold used one inert helper for three depots and one synthetic challenge, then verified eight files before Ready. Two warm cycles had zero new payload requests, helper invocations, challenges, target writes or backup generations. Signed staging reused existing data and made only the necessary target writes. Disconnect and cancellation each retained a verified partial file and recovered with one bounded retry. HTTP 404 used authenticated bundled metadata, while other HTTP failures and invalid metadata were refused. The actual renderer and preload used test-only IPC responses for status, challenge removal, cancellation, retry and Restore-button gating. Production main IPC and the live Steam flow need separate candidate evidence.

The first renderer run fetched the pinned Electron tooling dependency into disposable scratch. The corrected run used the local executable and its checked archive SHA-256. The private QA summary was reconstructed from the successful Gate C receipt after a PowerShell serialization error. Context Manager checkpoint `handoff-d7a6b8a558281667eab2c43c19f1d43431cc4d75` indexes those records, the gates and preservation receipts. [Acceptance matrix](ACCEPTANCE_MATRIX.md)

The owner authorized routing to W04 revision 1. The W03 fixture keeps its automated evidence. W03-A1 remains partial and its first-run discovery and staged version probe are indexed in the P0 Context Manager.

## Launcher V2 W04 trust qualification revision 1

W04 routing is **DEFERRED** for the owner-approved [W05 recovery milestone](milestones/launcher-v2-w05-download-recovery/SPEC.md). W04 automated acceptance and candidate boundaries are retained below.

**AUTO_VERIFIED** on isolated Launcher commit `8bdc3cddd638f127fc01c811898c81ca8e3bf598`. Owner approval `c9fa3711ffac3f30d92b7e40aad56381898c182f` pins [revision 1](milestones/launcher-v2-w04-trust-fixture/SPEC.md). Pack cache admission now follows signature, release identity, minimum version and durable ledger checks. Cache hits revalidate the signed release. Acquisition, activation and verification use the same admitted bundle for each attempt. A cancellation after durable admission supersedes the previous cache without publishing the cancelled entry. [Trust and evidence map](../launcher-v2/w04/TRUST_QUALIFICATION.md)

Gate A passed with locked offline dependencies. The trust baseline passed 63/63. The exact integrated change passed focused Gate B 16/16, Gate C 554/554 and independent Gate D. The production build audit verified two distinct reviewed public key fingerprints and package file exclusion of the W04 test code. Original Launcher WIP, six prior worktrees and two inert inputs matched intake. Context Manager checkpoint `handoff-f869c7a4b9d47042e17e0fa4fdf5f82d27b114b1` indexes the receipts and failed baseline cases. The first Gate C invocation used the wrong wrapper path and exited before testing. The corrected wrapper ran the full suite once.

The fixture covers expiry during acquisition before installation starts. Whole-Play transactional recovery remains W08 evidence. The shared-plugin comparison in the synthetic candidate used the offline evaluator. W07 still needs evidence of the same comparison in candidate Play. Authenticode, the approved private updater route, fresh signed candidate content and the matching normal-player 7777 profile remain required for the signed handoff.

## Launcher V2 W05 signed package download recovery revision 1

W05 routing is **DEFERRED** for the owner-approved [W07 pack compatibility milestone](milestones/launcher-v2-w07-pack-compatibility/SPEC.md). W05 automated acceptance and candidate boundaries are recorded below.

**AUTO_VERIFIED for isolated fixtures** on Launcher `abe4ff076bffa3751567d9e2cc8a1f8bbcb00a60`. Owner approval `4935c565b04cf66583387a132c09788229ac1280` pins [revision 1](milestones/launcher-v2-w05-download-recovery/SPEC.md). A valid matching HTTP 416 can trigger one full restart within the existing attempt cap. Prefix authentication uses bounded reads, reset preserves an authenticated recovery state, and known corrupt cache conflicts are preserved with a recovery action.

Gate A passed on the clean W04 parent. The exact integrated diff passed focused Gate B 71/71, full Gate C 578/578 including disposable NSIS update, and independent Gate D. Normal Play repair preserved corrupt cache and protected sentinels, wrote zero game or profile files on refusal, and repaired a missing fixture from verified cache. The original Launcher WIP, seven prior worktrees, two inert inputs and production public trust pins matched intake. Context Manager checkpoint `handoff-a92250f47cf406d6e117045372395057b631e3a0` indexes the receipts. [Download, repair and resource evidence](../launcher-v2/w05/DOWNLOAD_RECOVERY.md)

W07 can use this verified acquisition path. Candidate volume and working-set measurements, signed artifacts, private updater approval, normal-player runtime pairing and owner checks remain pending. [Acceptance matrix](ACCEPTANCE_MATRIX.md)

## Launcher V2 W07 shared-plugin compatibility revision 1

W07 routing is **DEFERRED** for the owner-approved [W08 whole-Play recovery milestone](milestones/launcher-v2-w08-whole-play-recovery/SPEC.md). W07 automated acceptance remains recorded below.

**AUTO_VERIFIED for isolated fixtures** on Launcher `cba14ee36686bcacc960b3a3671d9e04cd7a32d7`. Owner approval `11ec9ea57ce0e9999872ad9605a93727abf9ea03` pins [revision 1](milestones/launcher-v2-w07-pack-compatibility/SPEC.md) to `abeeba09753c7827211c2ce609b49c5a2d5aa600`. The Play pack phase and Download Server Files use one authenticated bundle and verify the signed shared-plugin contract, exact local or staged TES4 headers, and installed profile before Ready. The original signed full indices govern admission and repair.

Gate A passed on W05. The exact integrated commit passed Gate B 151/151, Gate C 585/585 including the disposable NSIS update, independent Gate D, and two supplemental fixture checks. The original Launcher WIP, eight prior worktrees, two inert inputs and both production public trust pins matched intake. Context Manager checkpoint `handoff-bc5e53340be74ef2494502730281818a96fa5f36` indexes the raw receipts. [Pack compatibility and evidence](../launcher-v2/w07/PACK_COMPATIBILITY.md)

W08 addresses recovery across the earlier runtime, graphics and client writers and the pack phase. Signed candidate qualification still requires the exact runtime and pack, profile byte hashes, native full-index enumeration with per-slot file identity and CRC32, and the matching normal-player 7777 server. [Acceptance matrix](ACCEPTANCE_MATRIX.md)

## Launcher V2 W08 whole-Play recovery revision 1

W08 routing is **DEFERRED** for the owner-approved [W09 recovery controls milestone](milestones/launcher-v2-w09-recovery-controls/SPEC.md). W08 automated acceptance remains recorded below.

**AUTO_VERIFIED for isolated fixtures** on Launcher `aa80cba236b4be98c138ac9e006c531b92e19907`. Owner approval `f287a58d9e19ce79f379fbe57c2529032d4fa443` pins [revision 1](milestones/launcher-v2-w08-whole-play-recovery/SPEC.md) to `b296d57f93bd5e87d1885ac8d31f0053bfffc2c6`. Normal Play now stages the authorized writers under one authenticated journal, preserves preferences and exact signed profile bytes, and publishes Ready after final verification. Restore authenticates the entire recovery scope and works offline after restart.

Gate A passed on W07. Gate B passed 260/260, Gate C passed 621/621 including disposable NSIS, and independent Gate D passed. The first Gate C run isolated an NSIS handoff failure that passed on the same commit with a shorter disposable TEMP path. Original WIP, nine prior worktrees, two inert inputs and the public production trust pins matched intake. Context Manager checkpoint `handoff-e4353bca139c088d0f5a21a7a4061d93655f7b4c` indexes both Gate C runs, review and supplemental probes. [Whole-Play recovery evidence](../launcher-v2/w08/WHOLE_PLAY_RECOVERY.md)

## Launcher V2 W09 recovery controls revision 1

**AUTO_VERIFIED for isolated fixtures** on Launcher `3d1bf013981ec728810f6263207874f3da37fda4`. Owner approval `ae64a28a4dcef9ee8fb6317bca6112475dd4a0be` pins [revision 1](milestones/launcher-v2-w09-recovery-controls/SPEC.md) to `9bee20425f9ca3c16cb39043a802b2e1d838080e`. Restore follows the authenticated selected installation after restart and while Verify is stalled or unavailable. W08 recovery checks still govern Restore. [Recovery controls and evidence](../launcher-v2/w09/RECOVERY_CONTROLS.md)

Gate A passed on the W08 parent. Gate B passed three registry tests and 16 Electron scenarios. Gate C passed 624/624 including disposable NSIS. Independent Gate D verified the exact source and receipt hashes. Original WIP, ten prior worktrees, two inert inputs and the reviewed production public trust pins matched intake. Context Manager checkpoint `handoff-37e81ecce6b5f9612d1f0ae90eb445d6ed9fc47c` indexes the gate receipts and the original NSIS failure.

W14 and the owner handoff remain blocked on the approved signer and private updater route, fresh signed runtime and pack inputs, and the matching normal-player 7777 artifacts. Candidate-scale recovery and the owner Play, join and reconnect checks remain open. [P0 pilot readiness](../launcher-v2/P0_PILOT_READINESS.md)

## Launcher V2 W03-A1 admission revision 1

**AUTO_VERIFIED for isolated desktop fixtures** on Launcher `5b1af120ee49c358f4db1308b2d17c79d26e1ac3`. Discovery requires an explicit choice when multiple canonical idle English installations are listed. Prepare and Play verify the signed executable hash and version through one open PE file before writes. Authenticated Restore remains accessible for the exact original installation after catalog removal. [Admission evidence](../launcher-v2/w03/ADMISSION.md)

Gate A passed on the W09 parent. Gate B passed 109/109 and 23 Electron scenarios. The final clean Gate C passed 643/643 including disposable NSIS, and independent Gate D passed. Preserved original WIP, eleven worktrees, two inert inputs and both public production trust pins. Context Manager checkpoint `handoff-9e36bd06038ea20ef073af9ddac8584431a96639` indexes the gate receipts.

W03-A1 still needs exact signed-candidate Steam and cold-runtime proof under W14. Candidate-scale W02 accounting and policy, signed artifacts and native/owner evidence remain open. [P0 pilot readiness](../launcher-v2/P0_PILOT_READINESS.md)

## Launcher V2 W02 runtime cache accounting revision 1

**AUTO_VERIFIED for isolated fixtures on Launcher `eb670909c260c43a6ee4096e7b049fefb1950c41`.** Owner approval `7e260fc43f4e3aa5336c81c63350199dae94ecae` pins the [scope](milestones/launcher-v2-w02-accounting/SPEC.md) to SkyMP `5d0a6abf9ecbfa38ab4f14193ed847fb1a92e307`. The isolated worktree integrates raw-cache admission for standalone Prepare, absent-profile bootstrap, and Whole Play. Verified legacy reuse avoids starting the helper. Whole Play now rechecks capacity under the transaction lease after staging and before Apply. A second fixture target restored offline during acquisition. A synthetic helper continued writing after Launcher exit while a prior authenticated reservation prevented another acquisition on the same boot.

Exact Gates A, B, C, and independent D passed for code and disposable fixtures. Gate C passed 678 tests including Windows NSIS. The candidate-only scenario ran separately through an ASAR fixture. Six ASAR policy variants refused new acquisition and preserved verified reuse and offline Restore. The first Gate C run on an earlier isolated commit lacked two sibling inert fixtures. The isolated run passed after both fixture hashes were matched and the files were supplied.

The pre-W02 W03 closeout receipt matches the original Launcher HEAD, branch, Git index SHA-256, status and SHA-256 for all five dirty files. Eleven earlier worktree snapshots and the W03 baseline also match. The Context Manager checkpoint `handoff-9be48b25c499edae16977ebc414044b30fc68dfd` indexes the receipts and updated calibration worksheet. Exact candidate storage peaks, approved measured policy, signed release inputs, native pairing and owner testing remain W14 dependencies. [P0 Pilot readiness](../launcher-v2/P0_PILOT_READINESS.md)

## Launcher V2 roadmap work after W02

The owner authorized execution within Draft 1.1 without a new confirmation per development step. Intake matched the referenced source document to the W00 SHA-256 and validated P0 checkpoint revision 69. W14 retains its exact comparison and qualification rules. The Release Owner confirmed the absence of a signed candidate and approved private route. Current private intake contains a draft index and historical evidence. No approved Authenticode signer, fresh signed cohort or normal-player 7777 pairing was established.

Launcher development branch `codex/launcher-v2-w12-update-handoff` carries these bounded changes over W02:

| Workstream | Offline result | Remaining acceptance |
|---|---|---|
| W06 | `efa96c5` adds test-only eligibility evaluation and cases for ownership, selected roots, committed destination, Restore, writer and policy gates. | Real W02/W08 authority binding, cleanup policy, owner acceptance and isolated cleanup proof. |
| W10 | `4e97fa3` verifies release metadata's pinned filename, length and SHA-512 against local bytes. Seven focused cases and one generated unsigned Windows x64 NSIS fixture passed. | Signed staged artifact, immutable promotion and rollback receipts. |
| W12 | `a157132` and `c63ffc3` recheck the game after full handoff verification, check the handoff identity after the probe and retain retry on refusal. The operating system does not make the probe and launch atomic. | W10 signed staging, actual shipped-install upgrade and signed recovery. |
| W13 | `83e2fb7` adds an offline synthetic runner. The healthy in-memory fixture used 14,680,064 bytes for full bundle, 12,582,912 for file-level and 2,883,584 for chunk reuse. Missing and corrupt bases used full-file fallback. | Representative authorized assets and observed disk/network behavior before any production delta decision. |
| W11 and P1 Storage Dashboard | [Storage planning](../launcher-v2/STORAGE_PLANNING.md) documents required snapshots, migration dry-run, ownership and allocation checks. | Dry-run and dashboard implementation. A real migration is deferred if no migration is needed. |
| W15 | [Release and recovery runbook](../launcher-v2/RELEASE_RUNBOOK.md) covers renewal, staged promotion, freeze and recovery. | Signed W10/W14 staging, approved cohort/thresholds and witnessed rehearsal. |

Gate C at clean Launcher `c63ffc35dc4e7e14518c1fdb9cdb5f24b64a9ba7` passed 691 tests including the disposable Windows NSIS upgrade, with one separately passed required-policy fixture. The first run used a temporary directory name refused by the fixture; the exact clean run used an isolated `Temp` directory. Independent review verified the four offline work packages and re-reviewed the W12 repair. The workflow contract also passed.

The original Launcher HEAD, branch, index and all five WIP file hashes match the earlier preservation receipt. The Context Manager workstream `launcher-v2-roadmap-offline-execution` indexes the private evidence. [Pilot resume and owner card](../launcher-v2/P0_PILOT_READINESS.md#resume-order)

### W14 byte intake preflight

The [byte intake verifier](../../scripts/ai/verify-w14-intake-bytes.ps1) reads the candidate index and five bounded local artifacts. It checks an externally supplied index SHA-256 when available, verifies installer lengths and hashes and checks the envelope hashes before trust qualification. The approved intake directory returned `BLOCKED` with no sealed index. Qualification remains `NOT_RUN`. [Operator usage](../launcher-v2/P0_PILOT_READINESS.md#offline-byte-intake)

The same helper can check the current and prior installer for embedded Authenticode, approved publisher and timestamp certificate when the Release Owner supplies both publisher subjects and an independently confirmed index hash. Positive and negative controls use a public signed tool binary and inert test files. Candidate trust and publisher approval remain pending.

### W14 isolated execution intake

The current Windows 11 Home host does not support Windows Sandbox. The read-only intake found no applicable local Windows isolation tool and no approved external target or operator receipt in the candidate intake. The [isolated operator receipt form](../launcher-v2/W14_OPERATOR_RECEIPT.md) covers the unchanged signed candidate's machine and native evidence. W14 A1–A5 still require a sealed candidate and authorized target or a matching operator receipt. [Windows Sandbox support](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/#windows-edition-and-licensing-requirements)

### W14 Pilot installer trust revision 2

The Release Owner approved the Pilot-only use of production Ed25519 trust for both installers, including Windows `NotSigned` when independently verified. The [decision](DECISIONS.md#launcher-v2-w14-pilot-installer-trust) supersedes the earlier Pilot Authenticode dependency above. [W14 revision 2](milestones/launcher-v2-w14-pilot-qualification/SPEC.md) and the [operator handoff](../launcher-v2/W14_OPERATOR_RECEIPT.md) require a valid embedded Authenticode signature for a signed claim, a private route and verified rollback. The Launcher bootstrap audit confirmed that the public release and disposable loopback paths cannot provide the required private route. Qualification remains blocked on approved compatible private readback, sealed candidate and prior bytes, fresh signed content and matched 7777 artifacts, authorized exact packaged testing, and approved candidate storage policy. [Current readiness](../launcher-v2/P0_PILOT_READINESS.md)

Launcher `1107d87` and SkyMP `0b3dc82b` passed 7 Ed25519 fixture cases, 22 Windows-policy checks, clean Launcher Gate C and independent tooling review. Gate C recorded 698 pass and one conditional skip. The earlier overlapping test run timed out in the disposable NSIS case. A single-run repeat passed the update and restart with the same source and timeout. Both receipts and the revision 2 private intake template are retained through Context Manager. [Acceptance matrix](ACCEPTANCE_MATRIX.md)

### W14 restricted-folder package and updater tooling

The Release Owner approved the protected local Windows folder. In the updater fixture at Launcher `64070ed`, an installed Pilot `0.1.5` read the protected folder, verified a disposable Ed25519 signature and upgraded to `0.1.6` with the expected installed ASAR and preserved settings. The previous public Stable version goes through verified manual installation of the Pilot predecessor before the folder upgrade.

Launcher `625208f` adds the Windows x64 NSIS packager and offline Ed25519 pair preparation commands. A separate smoke built Pilot fixtures `0.0.1` and `0.0.2`, recorded both actual `NotSigned` statuses and exact byte hashes, and verified the compiled synthetic folder and candidate policy. Test-key folder metadata and installer intake passed focused tests. The full Launcher Gate C and independent tooling review passed. [Packaging procedure and status](../launcher-v2/P0_PILOT_READINESS.md#private-updater-qualification)

Owner handoff remains blocked. Later evidence below supersedes the preparation-input status; actual isolated qualification remains open.

### W14 signed content and native preparation on 18 November

Launcher `a62338a` passed 31 focused checks, Gate C with 724 passed cases and one conditional skip, and public CI. The existing trusted publisher signed fresh runtime and pack 1.0.10 from rehashed retained inputs. The protected content consumer authenticated 39 shared declarations and eight payloads. Actual predecessor NSIS 0.1.31 was built with this content pin, independently recorded as `NotSigned`, and passed Gate F artifact/regression integrity. The higher installer and sealed pair remain engineering outputs.

Clean isolated SkyMP `09a7cdbe` produced an addon with SHA-256 `d8478d308baf0b5f73188120582b3a55a25f6efebf3af2579aa6e755b8a7fd85`, server TypeScript and symbols. Node load and six-master order probes passed without save storage or game/7777 access. The initially empty-data test failures were resolved by the hash-verified private master fixture; CTest passed 1/1, including 255 Catch cases and 476,207 assertions. Independent review reproduced the constructor probe. This component remains undeployed and separate from the historical server producer reference in the signed content preparation.

The real external prerequisite is an identified isolated Windows target or matching authorized operator evidence. Target volume/roots must be measured before approving and embedding cap, reserve, TTL and reuse policy; its actual storage/file and game/config identities are required for binding. Actual normal-player client/server pairing and installed upgrade/recovery remain unverified. Do not fabricate policy scope IDs or treat absent engineering outputs as externally supplied blockers. See the [dated native and preparation scope](../launcher-v2/P0_PILOT_READINESS.md#source-pinned-native-preparation-on-18-november).

The continuation reproduced the signed client JS byte for byte from `09a7cdbe`, matched all 33 explicit client/server message IDs and built the MpClient, Platform implementation, loader and CEF components. Headless transport probes with both the new MpClient DLL and exact retained signed-runtime DLL passed connection, reconnect and synthetic mismatch denial on isolated ephemeral loopback endpoints. Platform-enabled CTest passed 1/1, with 256 Catch cases and 476,914 assertions including native FileInfo CRC checks. The protected nine-artifact native proposal references the same-source server outputs, records the ignored empty-path configure side effect and remains separate from the unchanged signed content. Engine loading, actual normal-player 7777 and whole-candidate qualification remain untested. [Detailed scope](../launcher-v2/P0_PILOT_READINESS.md#client-reproduction-and-complete-native-proposal-on-18-november)


## Launcher V2 AAA Player Experience revision 1

**ACCEPTED** on 2026-12-06 (Asia/Bangkok) by Owner after Round 1 & build `52b973d` (`SHA-256 29c8ed79...`) verification under the Gemini Unified Execution override. Owner approval `fb214e0e8e2a6884cdfc060043add80155118f50` pins [revision 1](milestones/launcher-v2-aaa-player-experience/SPEC.md) to SkyMP `2b5081f0baba9e7dd28cbee81a078b0e537fbc70` (after explicitly deferring `launcher-v2-w02-accounting` in `203299a6`).

- **Clean Commits:** Launcher `52b973de0b2469ee794624e26c034c6e8e44df07` (OC-03 repair `8e5a28fc` + passive background update error banner suppression & Thai updater localization over `dbd31707` on `dev/steam-runtime-normalization`, `v0.2.0` dev candidate); SkyMP `5cc34656db405e2e7828e8c13fc0fe9239c4804d` (`dev/npc-activation-g241d`, reverse-proxy templates + governance docs only).
- **Automated Verification (`A01`–`A10`):**
  - Gate A (`preflight.ps1`) passed (`exit 0`).
  - Gate C (`typecheck`, `build`, `npm test` covering all 49 test files including 6 restored `.cjs`/`.mjs` files, 8 new V2 suites, and standalone `real-nsis-update.test.ts`): **`628 / 628` passed, `0` failed, `0` skipped** on `dbd3170` (`command-3.log` exit `0`; note Windows PowerShell 5.1 `common.ps1` regex did not parse Node 24's UTF-8 `ℹ` bullet without `-Encoding UTF8`, while the actual log records `pass 1` NSIS + `pass 627` unit/integration). Focused polish commit `52b973de` passed `typecheck`, `build`, `47/47` focused tests (`w01-contracts`, `updater`, `launcher-update-security`, `game-lifecycle`), `test-runtime-ui.mjs`, and `npm run smoke` while preserving 100% of `ERR_UPDATER_DOWNGRADE` anti-rollback enforcement.
  - Real Electron Playwright suites passed: `scripts/test-runtime-ui.mjs` (SVG `<SteamQrSvg>` under CSP, retail Restore absent) and `npm run smoke` (Thai default + English toggle, preload allowlist without `restoreRuntime`/`previewDistribution`, contextual error without raw IPC prefix, `RUNNING_MANAGED` -> primary CTA transforms to red `ปิดเกม` / `CLOSE GAME` with confirm modal -> `IDLE` auto-restore).
  - Gate D Independent Security & Code Re-Review passed (`PASS_WITH_MINOR_NOTES`) after all 12 initial findings (1 CRITICAL, 2 HIGH, 3 MEDIUM, 6 LOW) were fixed and verified on `dbd3170`; both remaining minor polish notes (`SKSE/Crashlogs` dir + `mergeDashboard` for `checkServerStatus`/`cancelRuntime`) were applied in `8e5a28f`.
  - Gate E Measured Receipts: Electron `44.7.1` (Node `24.21.0`) native `node:zlib` Zstandard verified (`electronZstdOk: true`); read-only Windows process monitor (`OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` + `QueryFullProcessImageNameW`) reduced warm poll latency from **433 ms** (`v0.1.35` cold PowerShell) to **18.06 ms–24.75 ms avg / 9.36 ms min** (`SkyrimSE`); CAS v1->v2 delta reduced transfer from `311,466 B` (5 requests) to `24,642 B` (2 requests, **-92.1%**) and HMAC Tier-2 warm scan ran **3.95× faster** (`127.48 ms` cold -> `32.28 ms` warm on 32 files / 16 MiB).
  - Packaged Local Dev Candidate (Latest Repaired): `release/SkyrimRPLauncher-0.2.0-x64-local.exe` (`117,138,864` bytes, SHA-256 `29c8ed7907ca8a7d345b0cd70c57a5b11456032eb334e617e892bbde107d1f1d`, `--publish never`, `perMachine: false`, superseding `5ec67141...` and `f8ca367c...`). `release-preflight.mjs --artifact` passed (`publicReleaseStatus: "BLOCKED / PENDING_OWNER"`).
- **Owner Acceptance (2026-12-06 Asia/Bangkok):** Owner confirmed **`ACCEPTED`** across `OC-01`–`OC-06` on clean Launcher `52b973de0b2469ee794624e26c034c6e8e44df07` (`SkyrimRPLauncher-0.2.0-x64-local.exe`, SHA-256 `29c8ed7907ca8a7d345b0cd70c57a5b11456032eb334e617e892bbde107d1f1d`).
- **Constraints & Separate Gates:** **NO NEW SERVER** verified (zero live server changes or new instances). `PUBLIC_RELEASE_READY` remains explicitly **`BLOCKED / PENDING_OWNER`** (awaiting Windows Trusted Signing/EV cert, production R2 signed manifests/CAS, live HTTPS reverse proxy for `/api/status`, optional Discord App ID, and fresh-machine SmartScreen check).

## Launcher V3 Cinematic UI/UX & Motion Redesign revision 1

**AUTO_VERIFIED / OWNER_PENDING** on 2026-12-07 (Asia/Bangkok). Owner approval `26e68e334ba7dae27a5b4775feff79c5a1266fc2` pins [revision 1](milestones/launcher-v3-cinematic-ui-motion/SPEC.md) to SkyMP `fa243ba5a11f7ff97639a0340ab22ab73b656448` after closing `launcher-v2-aaa-player-experience` as `ACCEPTED` (`9b969c24`).

- **Clean Commits:** Launcher `aabbea7aeed90547699f9029ffc48cf6ed353dbe` (`dev/steam-runtime-normalization`, `v0.2.0` local candidate over `52b973de`).
- **Design & Motion Delivery (`R1`–`R5`):**
  - Replaced warm-gold rectangular SaaS chrome with **Glacial Iron & Borealis** design system aligned with official `frostveil-logo.png` & `frostveil-crest.png`, bundled offline SIL OFL 1.1 webfonts (`Cinzel` + `Noto Sans Thai`, 18 `.woff2` files, zero external CDN URLs), tree-shaken `lucide-react` (ISC), `motion` (MIT, primary animation engine, zero GSAP/Aceternity code), single OGL WebGL2 Borealis Aurora shader (`Unlicense`, DPR `<= 0.65`, `30 fps` cap, hardened `webglcontextlost`/`restored` + CSS fallback), dual-layer low-altitude Nordic fog, optional `<= 1.05s` skippable `StartupIntro`, Motion `layoutId` animated nav indicator, `AnimatePresence` page transitions, bottom-center `Explore More` scroll cue, unobtrusive accessible `ScrollArea`, 5-step real-data `InstallationStepper`, editorial `UpdatesView`, health-strip + collapsed-by-default expandable `DiagnosticsView` accordions, and categorized `SettingsView` with `lowPerformanceMode` & `startupAnimation`.
  - Added read-only `launcher:window-visibility` pause IPC + `MotionRuntimeContext` guaranteeing **`0` Aurora WebGL rAF ticks** when minimized/hidden or while launching/running Skyrim, and complete WebGL `<canvas>` unmount + blur removal in Low-Performance Mode.
- **Automated Verification (`M01`–`M10`):**
  - Gate A (`preflight.ps1`): **PASS** (`exit 0`).
  - Gate C (`typecheck`, `build`, full 50-file `npm test` including standalone `real-nsis-update.test.ts`): **`633 / 633` passed** (`1/1` real NSIS + `632/632` unit/integration, `0` failed, `0` skipped).
  - Real Electron Playwright suites: `scripts/test-runtime-ui.mjs` **PASS**, `npm run smoke` **PASS**, `scripts/test-cinematic-ui.mjs` **PASS** (`0` page errors, `0` strict CSP violations, `0` paused Aurora ticks on `RUNNING_MANAGED`, Low-Performance `<canvas>` unmounted, 7 visually inspected screenshots).
  - Gate D Independent Security, License & Design-Discipline Re-Review (`6ad2649f`): **`PASS`** (fixed WebGL context-restore listener race + enabled `emptyOutDir: true` reducing `dist/renderer` from `13.89 MB` to `4.58 MB` + shipped `THIRD_PARTY_LICENSES.md` + moved Vite-bundled renderer deps to `devDependencies`).
  - Gate F Packaged Local NSIS Build: `release/SkyrimRPLauncher-0.2.0-x64-local.exe` (`117,312,707` bytes, SHA-256 `68dc1ba5bdaf5e5b3bca5922b478ae9d7702550cb7e1360118928d3532bd7ff2`, `perMachine: false`, `release-preflight.mjs --artifact` PASS).
- **Constraints & Separate Gates:** **NO NEW SERVER** verified. Strict CSP (`style-src 'self'; font-src 'self'`), Ed25519 anti-rollback, retail dev-panel exclusion, red `ปิดเกม` (`WM_CLOSE`) UX, and retail Restore-to-Steam removal remain 100% intact. **`PUBLIC_RELEASE_READY` remains `BLOCKED / PENDING_OWNER` separately.** Owner Gate G (`OC-01`–`OC-06`) is **`OWNER_PENDING`**.

## Launcher V2/V3 Completion & Live Integration revision 1

**ACCEPTED — FEATURE-FROZEN STABLE DEVELOPMENT BASELINE (`v0.2.0` @ `fe383bff`)** on 2026-12-07 (Asia/Bangkok). Owner approval `6497e1e75dddda0912c007b3c5bee3986ee40a59` pins [revision 1](milestones/launcher-v2-v3-completion-integration/SPEC.md) to SkyMP `35d4fa820aa8baf5f79fc982a08387c603380951` (after explicitly deferring `launcher-v3-cinematic-ui-motion` in `09d73070`).

- **Final Verified State:**
  - `LOCAL_DEVELOPMENT_COMPLETE: true`
  - `OWNER_ACCEPTANCE: ACCEPTED`
  - `STAGING_INTEGRATION: VERIFIED`
  - `PRODUCTION_INFRASTRUCTURE: PENDING`
  - `PUBLIC_RELEASE_READY: false`
- **Feature Freeze Policy:** Frostveil Launcher feature development is **FROZEN** at `v0.2.0` (`fe383bffcee657bbd0f8cd7345eecb121c130709`, local NSIS `SkyrimRPLauncher-0.2.0-x64-local.exe`, `117,330,471` B, SHA-256 `34E0E482C21E6A069CAEB6413D33782C1CD5F782DC79242BF516A070C2E69B55`). Future Launcher changes are limited to approved bug fixes, security improvements, maintenance (including urgent metadata renewal), and separately authorized production activation. No further Launcher redesign or feature milestones.
- **Final Owner Acceptance Evidence (2026-12-07 Asia/Bangkok):**
  - Build `ba59750f` (`SHA-256 0854E543...`) historical manual test: `18/21` PASS, `3/21` FAIL (`G-02` startup gray window, `G-02` Aurora/Fog perceptibility, `G-04` Return to Game focus bug).
  - Scope adjustment: **`Return to Game` = `REMOVED_BY_OWNER`** (cleanly removed across UI, Tray, IPC, Preload, shared contracts/i18n, and Win32 focus helper; process detection, duplicate-launch block, red confirmed `WM_CLOSE`, and auto-restore preserved).
  - Build `fe383bff` (`SHA-256 34E0E482...`) final owner retest: **`12 / 12` PASS** (`RT-01` Startup Animation PASS, `RT-02` Startup Preferences PASS, `RT-03` Aurora & Fog PASS, `RT-04` Performance PASS, `RT-05` Game Lifecycle PASS; `0` failures, `0` pending manual retest checks).
- **Closeout Report & Separate Production Backlog:** [FROSTVEIL_LAUNCHER_V2_V3_CLOSEOUT_REPORT.md](../../../FROSTVEIL_LAUNCHER_V2_V3_CLOSEOUT_REPORT.md). Urgent metadata renewal: `pack-v1.0.10` expires `2026-12-12T20:23:15.425Z` (`131.8h` left), `runtime-1170.json` expires `2026-12-13T09:07:13.029Z` (`144.5h` left). Separate production readiness backlog preserved: Production CAS on Cloudflare R2, Signed Graphics Manifest, Signed Pre-download Feed, Windows Trusted Code Signing, HTTPS Server Status API, Discord Application ID, Live News Feed, Public Release approval. **NO NEW SKYMP SERVER** verified.

- **Clean Commits:** Launcher `ba59750f521c82cb4602275cbcc20b7b0f9511f3` (implementation `3aff19cc` + Gate D 7-finding security/concurrency repair `ba59750f` on `dev/steam-runtime-normalization`, `v0.2.0` local candidate over `aabbea7a`). Zero SkyMP server code or config changes.
- **Delivered Scope (`C01`–`C07`):**
  - **C01:** 100% TH/EN localization parity (`342/342` keys across `StoragePanel`, `DownloadPanel`, `UpdatesView`, `InstallationView`, `DiagnosticsView`, `SettingsPanel`, `DiscordRpcClient`, native dialogs, Tray, and notifications); stable `data-testid` selectors; redacted Support Bundle preview modal (`preview-support-bundle` IPC) + V3 motion settings (`reducedMotion`, `lowPerformanceMode`, `startupAnimation`) in diagnostics export; strict keyboard `FocusTrap` across Close Game, Offline Play, Support Preview, and Steam QR modals; download & runtime completion notifications honoring user prefs and silent-in-game; updater 30s throttle security-error preservation (`publisherTrust = 'rejected'`) + fail-closed dev-ahead build distinction (`!app.isPackaged || FROSTVEIL_LOCAL_DEV_BUILD === '1'`).
  - **C02:** Shared `PauseResumeGate` and `ByteRateLimiter` wired into `GraphicsPackService`, `ProductionDownloads` (`PackageDownloader`), and `ResumableDownloadManager` for real live Pause/Resume (`HTTP 206 Range/If-Range`), bandwidth cap (`downloadLimitKBps`), honest `pausable`/`cancellable` capability advertisement, and commit-phase cancel refusal (`committing = true`).
  - **C03 & C04:** Fail-closed `src/main/cas/distribution-config.ts` (`PRODUCTION_CAS_CONFIG` rejects test keys & loopback HTTP; staging config refused in packaged retail mode) and `CasRuntimeCoordinator` with dedicated `preDownloadManager` wired into real Electron Main `play()`, `prepare-runtime`, `verify-runtime`, `apply-predownload`, startup interrupted-transaction recovery (`recoverInterruptedTransactions` with persisted `removals`, `noLinks`, and `contained()` backup/staging guards), Storage Dashboard CAS accounting (`cas-cache`, `cas-predownload`, `cas-protected`), safe GC (`gcCasCache`), gameplay auto-pause, active-pack isolation, and revalidated safe cutover.
  - **C05:** External infrastructure readiness package (`docs/ops/frostveil-news.schema.json`, `docs/ops/frostveil-news.sample.json`, `docs/ops/EXTERNAL_INFRASTRUCTURE_READINESS.md`) + fail-closed `scripts/release-preflight.mjs --require-public-ready` (`exit 1` while external prerequisites remain) + urgent metadata renewal workflow (`pack-v1.0.10` expires `2026-12-12T20:23:15.425Z`; `runtime-1170.json` expires `2026-12-13T09:07:13.029Z`).
- **Official Gate Receipts & Real Electron Benchmarks (`C06`–`C07`):**
  - Gate A (`preflight.ps1 -RequireClean`): **PASS** (`exit 0`, receipt `frostveil-A-301f0390-6d96-4700-b328-b3e497e79147`).
  - Gate C (`test-regression.ps1 -Suite Launcher` on clean `ba59750f`): **PASS** (`exit 0`, receipt `frostveil-C-0592e9ad-624b-4efb-be71-e1857ac587e4`, `typecheck` + `build` + `npm test` **646/646** = `1/1` real NSIS upgrade + `645/645` unit/integration, `0` fail, `0` skip).
  - Real Electron Playwright Suites (4/4 **PASS** on `ba59750f`): `smoke.mjs`, `test-runtime-ui.mjs`, `test-cinematic-ui.mjs` (`0` CSP violations, `0` paused Aurora ticks, 7 screenshots), and `test-c06-e2e-staging.mjs` (Clean CAS Install: `4` files / `327,750 B` / `266.46 ms`; Existing Migration Reuse: `3` reused + `1` applied / `36 B` downloaded / **99.99% savings** / `140.49 ms`; Warm Play Verify: `4` HMAC stat-cache hits / `0 B` / `37.36 ms`; Real Electron Main IPC Pre-Download -> Cutover with active file byte-identical during staging and `cas-protected: 6,182 B`).
  - Gate D Independent Read-Only Security Re-Review (`816c2047` on `ba59750f`): **`PASS`** (all 7 initial findings — 2 HIGH, 3 MEDIUM, 2 LOW — verified resolved with zero regressions).
  - Gate F (`verify-delivery.ps1` + `release-preflight.mjs` + ASAR retail audit): **PASS** (`exit 0`, receipt `frostveil-F-bfb4e5d7-b4cd-435e-b71e-a48b8bc1229d`; local NSIS `release/SkyrimRPLauncher-0.2.0-x64-local.exe`, `117,328,789` bytes, SHA-256 `0854E5435360DE00F68F2291E3D6319B769C2DEED0C8F9971CF9D0B2DDC22E1F`, `--publish never`, `perMachine: false`; `app.asar` `18,081,267` B, `0` test/fixture files, `36` bundled local fonts, `0` dev IPC in renderer, `4` Ed25519 public key blocks intact; `--require-public-ready` fail-closed `exit 1`).
- **Constraints & Separate Gates:** **NO NEW SKYMP SERVER** verified. Consolidated report at [FROSTVEIL_LAUNCHER_V2_V3_FINAL_INTEGRATION_REPORT.md](../../../FROSTVEIL_LAUNCHER_V2_V3_FINAL_INTEGRATION_REPORT.md). Owner Gate G (`G-01`–`G-13`) is **`OWNER_PENDING`**; **`PUBLIC_RELEASE_READY` remains `PRODUCTION_INFRA_PENDING` / `BLOCKED / PENDING_OWNER`** until external infrastructure prerequisites are completed by the owner.
- **Final Owner Acceptance Repair (`R01`, `R02`, `R03` on 2026-12-07 Asia/Bangkok):**
  - Historical manual test on `ba59750f` (`SHA-256 0854E543...`): **18/21 PASS**, **3/21 FAIL** (`G-02` empty gray startup window, `G-02` Aurora & Fog not visually noticeable, `G-04` Return to Game focus bug).
  - Clean repaired Launcher commit: **`fe383bffcee657bbd0f8cd7345eecb121c130709`** (`ada09936` R01/R02/R03 implementation + `fe383bff` Gate D centralized `startupRecoveryPromise` & `revealFailsafe` cleanup).
  - **R01:** Fixed `show: true` + early `maximize()` before first paint; added strict-CSP pre-React `#fv-boot-splash` (`boot-splash.css` + local `frostveil-crest.png`, zero inline scripts/styles, zero fabricated percentages, animated/static/skip modes via `protocol.handle('app')`, single seamless handoff via `StartupIntro.tsx`, 2.5s/4.0s fail-safes). Measured packaged `.exe` cold-start: `tFirstWindowMs` `1600 ms` (empty gray) -> `504 ms` (hidden until branded `ready-to-show`), `first-contentful-paint` `2140 ms` -> `1464 ms`, `tDashboardReadyMs` `4017 ms` -> `2560 ms`.
  - **R02:** Fixed `.fv-bg-vignette` (`z:3`) crushing Aurora (`z:1`) and Fog (`z:2`) to `<1%` visibility; reordered layers (`0` wallpaper -> `1` vignette -> `2` upgraded OGL WebGL2 Borealis ribbon shader -> `3` tri-strata drifting Nordic mist -> `4` edge-only readability scrim); visually verified on all 6 supported wallpapers with `0` paused Aurora rAF ticks and `paused` fog animation while Skyrim runs.
  - **R03 (`REMOVED_BY_OWNER`):** Cleanly removed Return to Game across renderer (`PlayDock.tsx`, `main.tsx`), System Tray (`tray.ts`), Main IPC (`index.ts`), Preload (`preload/index.ts`), shared contracts/errors/i18n (`339/339` TH/EN parity), and Win32 `SetForegroundWindow`/`ShowWindow` focus helper (`game-lifecycle.ts`), preserving process detection, duplicate-launch block, red confirmed `WM_CLOSE`, and auto-restore.
  - **Verification Receipts on `fe383bff`:** Official Gate C **`exit 0`** (`frostveil-C-03b700ce-d0b9-4202-9913-fcc435882abf`, **649/649** = `1/1` real NSIS + `648/648` unit/integration, `0` fail, `0` skip); 4/4 Playwright suites + `test-repair-qa.mjs --packaged` **PASS**; Gate D Independent Re-Review **`PASS`** (`816c2047`); Official Gate F **`exit 0`** (`frostveil-F-8faa61a4-55a3-49c8-98ad-51e85a7da19e`); updated local NSIS `release/SkyrimRPLauncher-0.2.0-x64-local.exe` (`117,330,471` B, SHA-256 `34E0E482C21E6A069CAEB6413D33782C1CD5F782DC79242BF516A070C2E69B55`, ASAR `0` test files / `0` returnToGame / `4` Ed25519 pins). Repair report: [FROSTVEIL_FINAL_OWNER_ACCEPTANCE_REPAIR_REPORT.md](../../../FROSTVEIL_FINAL_OWNER_ACCEPTANCE_REPAIR_REPORT.md). Status remains **`OWNER_PENDING`** awaiting owner retest.

## Launcher Live Per-File CAS Migration & R2 Storage Optimization revision 1

**ACCEPTED — LIVE CLOUDFLARE R2 PER-FILE CAS ACTIVE (`v0.2.0` @ `66c17321`)** on 2026-12-07 (Asia/Bangkok). Owner authorization pins [revision 1](milestones/launcher-cas-r2-live-migration/SPEC.md) at SkyMP `71f1040843fa509d14ff6f184f0981f06e7a66bb` (active pointer `f59b74b7`), preserving the accepted `launcher-v2-v3-completion-integration` v0.2.0 feature-frozen baseline (`fe383bff`).

- **Clean Commits & Build Identity:**
  - Launcher: **`66c17321f1623ac8734b50fb3eb046ce77744644`** on `dev/steam-runtime-normalization` (`3c92445e` live R2 CAS activation + `66c17321` deterministic `real-nsis-update.test.ts` async status polling fix).
  - Packaged Local Windows x64 NSIS (`--publish never`, `perMachine: false`): `skyrim-rp-launcher/release/SkyrimRPLauncher-0.2.0-x64-local.exe` (`117,330,977` B, SHA-256 `6022ADF749DCAFD1290C8238EDE344FD1A665A035C65BB0E1E094F219BEC10BF`).
- **Live Cloudflare R2 Publication & Storage Optimization (`frostveil-mods`):**
  - Pre-migration inventory (`cas-01-pre-migration-inventory.json`): `52` objects, **`9,668,769,250` B (`9,220.86 MiB` / `9.005 GiB`)**.
  - Published live Per-File CAS release `frostveil-modpack-1.0.22` (`version: 1.0.22`, `channel: stable`, `sequence: 1`, `expiresAt: 2027-01-06T09:00:57.358Z`, signed by Ed25519 key `frostveil-modpack-publisher-20261016`, `manifestSha256: db7a20d580737f0a1543cbc9442719172b1aa7a13976536e67032a3a0b0537d7`): **`7,391` files** (`14,315,118,591` B uncompressed) -> **`6,636` unique blobs** (`755` duplicates eliminated saving `2,530.86 MiB` before compression; `6,630` zstd + `6` identity fallback preserving `CAS_MAX_EXPANSION_RATIO = 100`) totaling **`7,574,032,656` B (`7,223.16 MiB` / `7.054 GiB`)** + manifest (`3,944,786` B) + pointer (`333` B).
  - Peak R2 during migration (including isolated `cas-test/`): `6,719` objects, **`17,282,443,004` B (`16,481.82 MiB` / `16.095 GiB`)**.
  - Manifest-aware R2 GC (`cas-06-deletion-receipt.json`): deleted **`79` verified obsolete/superseded objects** (`9,701,517,339` B / **`9,252.09 MiB`**, `0` errors).
  - Post-GC verified R2 state (`cas-06-post-gc-inventory.json` + `cas-06-post-gc-verify.json`): **`6,640` objects**, **`7,580,925,665` B (`7,229.73 MiB` / `7.060 GiB`)** — net **`-1,991.12 MiB` (`-21.6%`)** vs pre-migration while serving full 7,391-file Per-File CAS (`6,636` CAS blobs + manifest + pointer + `runtime/steam-1170.json` + retained active client JS pin).
- **Live Cloudflare R2 End-to-End Verification (`cas-04-05-live-verification.json`, `T1`–`T10` = `10/10 PASS`):**
  - `T1` Live read-only existing Skyrim reuse (`D:\Steam\steamapps\common\Skyrim Special Edition`): **`7,391/7,391` reused, `0 B` downloaded** (`45.47 s` cold full-hash across `13.33 GiB`).
  - `T2`–`T10` Live `cas-test/` (real Frostveil files): Clean install (`17` files / `16` deduped req / `34.00 MiB` in `4.34 s`; warm verify `473 ms`, `0 B`); existing migration reuse (`15` reused, `2` fetched = `829 B`, player saves/INIs preserved); 1-file delta (`83 B`, `1` req); multi-file delta + managed removal (`141 B`, `3` applied, `1` removed); corrupt-file single-blob repair (`34,450 B`, `1` req); live Pause/Resume + bandwidth cap (`29.68 MB` `.zst` BSA paused at `1.44 MiB`, resumed across `2` req, `3.36 MiB/s` under `4.00 MiB/s` cap); mid-commit disk fault rollback; signed Pre-Download + Cutover (`0 B` extra download, `0` blob req in `841 ms`); fail-closed tampered signature & anti-rollback (`seq 2` after `seq 4`) rejection.
- **Gates, Security & Constraints:**
  - Official Gate C (`frostveil-C-4a258478-9b46-4733-968b-04a9b891d92c`): **`exit 0`**, **649/649** (`1/1` real NSIS + `648/648` unit/integration).
  - Electron Playwright suites (`4/4`): `smoke`, `test-runtime-ui`, `test-cinematic-ui`, `test-c06-e2e-staging` all **PASS**.
  - Gate D Independent Security Review (`e1034b68`): **`PASS_WITH_NOTES`** (`0` CRITICAL, `0` HIGH, `1` MEDIUM, `3` LOW) — all 4 findings resolved before final Gate C/F (including setting `allowLegacyFallback: false` in `PRODUCTION_CAS_CONFIG`, `noLinks` in `applyCasPostInstallConfig`, ancestor symlink + `--pointer-name` guards in `cas-publish.mjs`, and `FROSTVEIL_SKYRIM_DIR` env override).
  - Official Gate F (`frostveil-F-7d09f0c5-e5d4-4593-b291-c257d9754890`): **`exit 0`** + ASAR retail audit (`hasLiveR2CasUrl: true`, `hasPinnedPubKeyId: true`, `0` private key / R2 credential / `restore-runtime` / `return-to-game`) + `release-preflight --require-public-ready` (`exit 1`, `prodCasEnabled: true`, `publicReleaseReady: false`).
  - **NO NEW SKYMP SERVER** verified; zero gameplay/world/player data modifications; **`PUBLIC_RELEASE_READY: false`**. Urgent metadata renewal reminder retained: `pack-v1.0.10` expires `2026-12-12T20:23:15.425Z`, `runtime-1170.json` expires `2026-12-13T09:07:13.029Z`. Final Thai report: [FROSTVEIL_CAS_R2_MIGRATION_FINAL_REPORT.md](../../../FROSTVEIL_CAS_R2_MIGRATION_FINAL_REPORT.md).
- **Owner Acceptance (2026-12-07 Asia/Bangkok):** Owner confirmed **`ACCEPTED`** across `OC-CAS-01`–`OC-CAS-03` on installed `SkyrimRPLauncher-0.2.0-x64-local.exe` (`66c17321`, SHA-256 `6022ADF7...BEC10BF`, `D:\Skyrim RP Launcher`). Live machine evidence (`D:\Skyrim RP Launcher Data`): `diagnostics.json` recorded `2026-12-07T12:29:28.924Z CAS play v1.0.22: 0 applied, 7391 reused, 0 B (0 req)` and `12:29:40.398Z SKSE process started`; `cas-manifest-ledger.json` (`sequence: 1`, `manifestSha256: db7a20d5...0537d7`), `cas-active-release.json` (`7,391` files), `cas-stat-cache.json` (`1,752,966` B) + `cas-stat-cache.key`, and `rollback-manifests/` verified on disk; clean game launch confirmed with zero errors. Milestone closed **`ACCEPTED`**.

## Frostveil In-Game Live NPC Studio revision 1

**ACCEPTED (`npc-live-studio-g3`, G3.0 + G3.1)** on 2026-12-08 (Asia/Bangkok) on SkyMP branch `dev/npc-activation-g241d` (approved pointer `28a9bfd4c987644719be8a91ec8d7fe1b731b0d4`). Scope stayed strictly within `skymp/rp-gamemode`, `skymp/blueprint-editor`, and `skymp/docs/ai` (zero Launcher or C++ client changes; `assertLauncherBaseline()` preserved).

- **Delivered Scope (G3.0 + G3.1):**
  - Full server-authoritative Live NPC Studio (`studio-runtime.ts`, `npc-studio.ts`, `studio-thumbs.ts`) with `/npc studio` translucent drawer, 256-NPC cap & 256 Blueprint assignment cap, crash-atomic content-addressed appearance blobs, legacy `rp-npcs` backward compatibility, and live Blueprint Studio (`127.0.0.1:3210`) sync.
  - G3.1 Smart Gallery UX/UI (`dd41e410`), `Skyrim.esm` `BOD2`-verified 229-item catalog & `229/229` 3D thumbnails (`60da5052`), zero starter Viking armor on `0x7`, live Admin worn-equipment cloning via `sp.getExtraContainerChanges(0x14)`, 28 verified Skyrim animations (`Skyrim.esm` `IDLE` `ENAM` / Havok `.hkx`) with Triple-Reset unfreeze (`OffsetStop` + `IdleStop` + `IdleForceDefaultState`) (`a2ab1362`), unified `/npc delete` & GUI restore, and scroll preservation.
  - Temporary hotkey diagnostic telemetry (`diagKey`, `diagErr`, `diagF8`, `clientReady`) removed and `F9` Quickload conflict removed (`48ef2d01`) prior to final closeout.
- **Automated & Local Deployment Verification:**
  - `rp-gamemode` full regression (`npm test && npm run build`): **`483/483` executed passed, `0` failed, `1` conditional skip** (env-gated native multi-process metadata test); clean CommonJS bundle built.
  - `blueprint-editor` Vitest suite: **`91/91` passed, `0` failed**.
  - Independent Gate D Security & Reliability Reviews: G3.0 (`4f407f19`) **PASS**, G3.1 (`2c49e893`) **PASS**.
  - Final local test server deploy (`node scripts/deploy.cjs --label npc-studio-g31-final`): bundle SHA-256 **`aa07b11f9328f1ec7b1392fc5750771629d7e9b6a766ee3e96f0210f2344c7b7`**, pre-deploy backup recorded (`build/rp-audit/phase21/20261013-131609/deployments/npc-studio-g31-final/deployment.json`), `worldChangedByDeployment: false`.
  - Boot & HTTP smoke verified: `[rp-npc] ready definitions=3`, `[rp-npc-studio] ready templates=11 catalogItems=229 thumbs(items=229,tpl=11,portraits=1)`, `[rp-blueprint] loopback editor listening at http://127.0.0.1:3210`, `Server resources folder is listening on 3000`, HTTP `200` on `/studio-thumbs/manifest.json` (`15,597` B) and `http://127.0.0.1:3210/` (`376` B), clean shutdown (`PORTS_OPEN=0`).
- **Owner In-Game Acceptance (2026-12-08 Asia/Bangkok):**
  - Owner confirmed **`ACCEPTED`** in Skyrim SE across `OC-NPC-01`–`OC-NPC-05`: `BOD2`-verified equipment categories & 3D thumbnails PASS, updated 28 animations & unfreeze PASS, live Admin outfit clone (zero starter Viking armor) PASS, full outfit & NPC persistence across game disconnect/reconnect and server restart PASS, `/npc studio` open flow & unified delete/restore PASS.
  - **Known Issue / Deferred by Owner:** `F8` client hotkey does not open Studio in-game (`KNOWN_ISSUE / DEFERRED`); `/npc studio` is the verified open flow. [Acceptance](milestones/npc-live-studio-g3/ACCEPTANCE.md)

## M0 — Metadata Lifecycle & Automation revision 1

**AUTO_VERIFIED / OWNER_PENDING** on 2026-12-08 (Asia/Bangkok) on clean Launcher commit **`aaa597244115a7968e6b534363caa8380631727d`** (`dev/steam-runtime-normalization`, over `6e52485` and accepted CAS baseline `66c17321`). Approved SkyMP specification pin: `35d85ecdc47b13ac5b769eac28066cd156135614` (`aa53ea33`). Routing advanced sequentially to `multiplayer-prep-m1a` per Owner Option A (`/goal อนุมัติตัวเลือก A — เริ่ม M0 แล้วต่อ M1-A`) while live Dec 14 owner renewal remains `OWNER_PENDING`.

- **Delivered Scope (`M0-A1`–`M0-A3`):**
  - Complete source-verified validator/TTL audit ([METADATA_LIFECYCLE_POLICY.md](../../../skyrim-rp-launcher/docs/ops/METADATA_LIFECYCLE_POLICY.md)) documenting hard `<= 7d` caps in installed `v0.2.0` (`src/main/runtime/policy.ts:29`, `src/main/modpack/schema.ts:56`) vs. uncapped CAS/Launcher Update validators (`cas/manifest.ts:198`, `update-integrity.ts:131`), key expiries (`2027-10-16`), and the Two-Phase Backward-Compatible Rollout.
  - Hardened renewal engine (`scripts/lib/metadata-lifecycle.mjs`, `scripts/renew-metadata.mjs`, `docs/ops/metadata-revocations.json`): 4-surface `--check` (including live R2 `r2CasManifest`), `--remote-only` CI mode with per-surface `needsRenewal`, `--renew-cas` (90d stable / 30d predownload, monotonic `sequence` + patch bump, **zero unchanged CAS blob re-uploads**), source Ed25519 signature verification before runtime re-signing, revocation/denylist refusal, atomic rename stale-lock recovery with `ownerToken` ownership check, strict CAS pointer/origin SSRF & traversal guards, `https://uploads.github.com` upload origin assertion, R2 upload+readback before atomic local write, and zero secrets in binaries/repo/logs.
  - Phase B Freshness & Revocation contract (`scripts/lib/freshness-envelope.mjs`): branded `WeakSet` verification, `<= 14d` freshness TTL, monotonic sequence, canonical semver, `activeReleases` pinning, and immediate revocation override for long-lived content manifests.
  - Scheduled ops docs & workflow template ([METADATA_RENEWAL_AUTOMATION.md](../../../skyrim-rp-launcher/docs/ops/METADATA_RENEWAL_AUTOMATION.md), [metadata-renewal.workflow.yml](../../../skyrim-rp-launcher/docs/ops/metadata-renewal.workflow.yml)).
- **Automated & Independent Review Receipts:**
  - `src/main/` retail runtime untouched (`git diff --stat -- src/main` empty); `v0.2.0` live CAS baseline preserved 100%.
  - Focused M0 test suite (`tests/metadata-lifecycle.test.mjs`): **`6/6` passed** against real compiled TypeScript validators.
  - Live read-only 4-surface `npm run check:metadata`: **`OK`** (`runtime-1170.json` local+R2 `2026-12-14T12:44:55Z`, `pack-v1.0.11` `2026-12-14T12:47:02Z`, `r2CasManifest` `frostveil-modpack-1.0.22` seq `1` / `7,391` files / `2027-01-06T09:00:57Z`).
  - Full Launcher Gate C (`typecheck`, `build`, `npm test` including `real-nsis-update.test.ts`): **`655/655` passed** (`1/1` NSIS + `654/654` unit/integration, `0` failed, `0` skipped); `release-preflight.mjs` PASS (`publicReleaseReady: false` preserved fail-closed).
  - Independent Gate D Security & Backward-Compatibility Re-Review (`0a3b8b35`): **`PASS_WITH_NOTES`** after resolving all 2 HIGH, 3 MEDIUM, and 2 LOW initial findings; both remaining minor LOW notes (pinned `@aws-sdk/client-s3@3.750.0` in workflow template + explicit CAS key expiry assertion in `inspectAll`) also applied before commit `aaa59724`.
- **Remaining Owner Action:** Review policy/automation docs and execute authorized renewal before `2026-12-14T12:44:55Z` (`19:44` Asia/Bangkok). [Acceptance](milestones/metadata-lifecycle-m0/ACCEPTANCE.md)
