# Launcher V2 P0 Pilot readiness

**BLOCKED for owner handoff; engineering preparation has progressed.** The approved profile is Windows x64 normal-player on the explicitly selected Steam English Skyrim Special Edition installation, App ID `489830`, runtime `1.6.1170.0` and SKSE `2.2.6`. Protected folder delivery is approved. Fresh runtime/pack content and predecessor installer `0.1.31` have been produced locally. The exact isolated Windows target, target-bound measured storage policy, same-candidate normal-player 7777 pairing and installed upgrade/recovery qualification remain pending. The higher installer and sealed pair are engineering outputs to finish after those bindings are established. [W01 profile and constraints](../ai/milestones/launcher-v2-w01-pilot-decisions/SPEC.md#requirements)

## Dependency order

| Scope | Evidence available | Next evidence |
|---|---|---|
| W00 and W01 | Accepted inventory and pilot planning. Existing source and artifact identities are dated references. | Keep the approved profile and the three unresolved change requests separate. [Decisions](../ai/DECISIONS.md#launcher-v2-w01-revision-1) |
| W02 storage | Restore Preflight and Depot Retention exercise actual Launcher paths in isolated fixtures. Cache Policy exercises synthetic per-volume admission, review-only lifecycle and ownership. | Use an authorized isolated candidate to measure allocation units, helper scratch, pending reservations and recovery/staging overhead per volume. Approve cap, reserve and TTL from those measurements. W02 runtime accounting is AUTO_VERIFIED for fixtures on Launcher `eb67090`, including serialization and restart reconciliation. Bind the approved measured policy to the exact signed candidate. [Measurement checklist](w02/CACHE_POLICY_FIXTURE.md#candidate-qualification-checklist) |
| W03 provider and W04 trust | Existing fixtures cover Steam discovery, compatible warm paths, signed cohort and pack trust, expiry and replay. These paths can be assessed in parallel after the candidate inputs are identified. | Use the pinned DepotDownloader path, signed manifests, released GUI and exact candidate. Exercise cold batching, QR, signed fallback and retry. Confirm signed metadata remains valid throughout the test window. |
| W05 download and W07 pack | Existing loopback fixtures cover download integrity, resume and corruption. Existing pack fixtures cover signed distribution. W05 depends on W02/W04. W07 depends on W03/W04/W05. | Bind the exact immutable payloads, authorized source references and ordered plugins/masters to the fresh signed pack and candidate profile. Record failed download and repair behavior. |
| W08 installer, W09 minimum UX, W14 acceptance | W08 and W09 passed automated fixture gates. W09 covers the selected-target UI journey through Electron, including stalled and failing metadata, conflict refusal and offline Restore after restart. [W09 evidence](w09/RECOVERY_CONTROLS.md) | Repeat cold recovery and the packaged UI journey with the exact signed candidate. W14 consolidates qualification and the owner test card. |

P0 Stable has separate approval and evidence for W06 live cleanup, W10 staged release and promotion, W11 opt-in migration, W12 self-update hardening and W15 rollout. P1 includes the full storage dashboard and W13 delta benchmark.

The [release and recovery runbook](RELEASE_RUNBOOK.md) records the evidence and stop conditions for staging, renewal and rollout. [Storage planning](STORAGE_PLANNING.md) records the dry-run and read-only dashboard boundaries. Use the W14 comparison baseline for intake. If a later Launcher source is selected for the candidate, show its ancestry and reverify the changed behavior on the exact build.

## Candidate intake package

Supply an exact approved private artifact directory or immutable artifact references, with a manifest that binds the following components to one candidate ID. Use receipts and public trust identifiers. Keep account material, private keys, QR contents, credentials and private endpoint details out of the manifest and Git.

| Accountable role | Required input and verification |
|---|---|
| Launcher release owner | Clean Launcher source commit and version incorporating the P0 baseline through W02 runtime accounting, or reviewed equivalent. Bind both Windows x64 NSIS installers to their own production Ed25519 envelopes, immutable release and asset identities, key and envelope expiry, exact lengths, SHA-256 and SHA-512. Attach approved rollback and profile evidence. Record actual Windows status for both installers. The scoped Pilot decision permits `NotSigned` with the verified Ed25519 bindings. A declared or detected signature needs a valid embedded Authenticode publisher and timestamp. [Owner decision](../ai/DECISIONS.md#launcher-v2-w14-pilot-installer-trust) |
| Launcher release owner | Fresh signed runtime cohort, selected profile and player pack envelopes. Verify key scope, signatures, expiry and rollback ledger. Bind helper archive/executable hashes, all three depot/manifest IDs, signed payload sizes and hashes, approved source/rights, and plugin/master load order. |
| Native reviewer and SkyMP maintainer | Producing client, native and server commits; SHA-256 for the SKSE loader/runtime/scripts, Skyrim Platform and address libraries, SkyMP JS, native and browser payloads, server executable/addon and authorized configuration. Record ABI/protocol pairing, profile ID and an approved endpoint identity via the private handoff. |
| Launcher engineer and QA | Isolated worktree and artifact receipts. Verify candidate identity and the installed fixture profile before running the focused, full and independent review gates, plus applicable native and signed installer checks. Record per-volume peak/final space, reusable staging, preimages and protected retention. |
| Owner | Confirm the isolated target and proposed test window after the exact identities and gates are ready. P01–P06 results are recorded separately. |

The historical Launcher `0.1.30` source and W00 runtime/SKSE/SkyMP hashes help reconcile the candidate. The dated pack `1.0.9` reference expires 12 November 2026 at 14:55:41 Bangkok and the dated runtime envelope expires 13 November 2026 at 01:24:55 Bangkok. Request fresh signed metadata through the existing publisher workflow. [Historical pins](w00/COMPATIBILITY_BASELINE.md#committed-bootstrap-identities) · [Expiry evidence](w00/DEPENDENCY_AUDIT.md)

## Private updater qualification

The published Stable Launcher discovers updates via public GitHub Releases. Its first transition to the approved folder requires a verified manual installation of the prior W14 Pilot package. The installed prior Pilot package then reads the folder to update to a higher Pilot version. [Release Owner decision](../ai/DECISIONS.md#launcher-v2-w14-pilot-folder-updater)

From a clean Launcher checkout on Windows, build both x64 NSIS packages using distinct versions and the same canonical folder pin. Provide an existing protected private output parent and the approved candidate cache policy. The command creates a new output subdirectory for each release.

```powershell
node scripts/package-w14-pilot.mjs --release=prior '--version=<prior-version>' '--update-folder=<isolated-feed>' '--output-parent=<protected-output-parent>' '--content-pin=<absolute-content-pin-json>'
node scripts/package-w14-pilot.mjs --release=candidate '--version=<higher-version>' '--update-folder=<isolated-feed>' '--output-parent=<protected-output-parent>' '--content-pin=<absolute-content-pin-json>' '--cache-policy-revision=<revision>' '--cache-policy-file=<absolute-policy-path>'
```

The package command uses `--publish never`, the Pilot application ID `dev.skyrimrp.launcher.w14-pilot` and local state under `SkyrimRPLauncher-W14Pilot`. It checks the ASAR version and compiled main bundle, verifies the policy bytes and publisher pins, and records Windows Authenticode status, installer length, SHA-256 and SHA-512. This offline command requires `NotSigned`. The signed-installer intake path separately requires the approved embedded Authenticode publisher and timestamp. Package receipts record `qualification: NOT_RUN`.

To prepare the signed folder packet, place the two exact installers and `folder-release-plan.json` in an approved private input root. The reviewed plan has `schemaVersion: 1`, `channel: w14-pilot`, the existing pinned `keyId`, UTC `publishedAt` and `expiresAt`, and `prior` and `candidate` objects. Each object identifies `version`, `releaseId`, `installerAssetId`, `envelopeAssetId`, installer-relative `ref`, `bytes`, `sha256` and base64 `sha512`. Confirm the plan SHA-256 independently. Use a protected output parent separate from the input root and the approved existing signer.

```powershell
node_modules/.bin/esbuild.cmd scripts/w14-folder-release-cli.ts --bundle --platform=node --format=cjs --outfile=.local/w14-folder-release.cjs
node .local/w14-folder-release.cjs '<approved-input-root>' '<protected-packet-parent>' '<confirmed-plan-sha256>'
```

The command verifies both installer byte identities before accessing the existing key, authenticates the completed envelopes against the pinned production publisher and stages one offline folder packet. The operator verifies and applies that packet at the compiled path on the authorized isolated target, then records route readback and the installed upgrade and recovery results. The packet preparation receipt records `NOT_RUN` for target readback and qualification.

On the authorized isolated Windows target, use a protected ACL at the feed root. The consumer must be able to read the feed and its ACLs. Its account, SYSTEM and local Administrators are the allowed principals. Stage the verified packet through an authorized operator using one of those permitted principals. The consumer needs only read access for folder lookup. The Launcher checks the selected local volume, root, asset directory and files for unsafe paths, untrusted ownership or unexpected ACL grants before reading. It verifies the existing pinned Ed25519 keys and uses a separate replay ledger with signed channel `w14-pilot`.

Place each release's exact installer and `frostveil-launcher-update.json` envelope under `assets/<numeric-asset-ID>`. Record both IDs and lengths, SHA-256 digests, tag and UTC publication time in the release metadata. Bind the release ID, publication time, tag/version and installer ID, name, length and hashes in the signed Pilot manifest. Choose distinct release and asset IDs and retain the previous version's bytes. Validate and retain a release metadata readback for each version. Update `latest.json` to the verified candidate readback after all signed inputs are complete. Values from public releases or simulated preparation evidence require their own verification. Preserve the exact prior Pilot installer for the approved recovery procedure.

The disposable Windows NSIS fixture exercised installed Pilot `0.1.5` reading the protected folder and updating to `0.1.6`, including a verified installed ASAR after restart. It used a disposable Ed25519 test profile. The production build probe compiled a synthetic folder pin, audited the existing publisher pins and checked that the test trust switch was absent. Preserve those receipts separately from the production-signed candidate and isolated target receipts.

The approved 7777 build directory contains a Windows x64 addon that declares Node-API 8. Static inspection found all 58 referenced Node-API symbols in the audit host's Node `24.11.1` executable. The adjacent `scam_native.pdb` reports a PDB age mismatch, so retain it as a separate artifact and require a matched symbol file or a sealed native build receipt to establish producing identity. Both the base and merged configuration files specify port `7777`. The server JavaScript hash matches the historical session wrapper. Its source map embeds 11 first-party TypeScript files that match `b88d476c` and the audited SkyMP tree `8f36f31` after line-ending normalization. The older comparison `bd02e5ae` differs in `systems/spawn.ts`. The matches provide source evidence for those files. Exact build provenance, the load and protocol pairing, and the normal-player session still require evaluation on the authorized target.

The historical Steam staging receipts reconcile with the archived runtime envelope. The existing public Ed25519 pin verifies the signature, and the current Launcher rejects the envelope at the actual clock because it expired on 13 November 2026 at 01:24 Bangkok. The signed acquisition hash matches the original receipt. All 44 official file declarations (16,095,728,705 logical bytes) match across three Steam depot manifests. The bootstrap receipt matches 7,390 managed file declarations and the declared order of 25 plugins. Their historical declared logical size is 14,314,138,885 bytes. The two inventory totals describe file declarations. Per-volume free space and recovery reservations still require candidate measurements. The helper archive and executable declarations match the Launcher pins. Five historical runtime native declarations were compared with the previous pack audit. The hash and size differ for `skymp5-client.js` and `SkyrimPlatformImpl.dll`. Reuse those metadata identities to verify any offered staged bytes. Obtain fresh signed runtime and pack that select the same client/native bytes and bind to the approved server profile before qualification.

On 17 November 2026 the readback matched the live runtime envelope and the immutable public pack release `434937076` to the archived receipts. The existing offline Ed25519 producer inputs are present. Eight redistribution-allowed pack files totaling 267,664 bytes were copied to the protected private intake and independently matched to the signed manifest and exact release asset IDs, sizes and SHA-256. These files are staged as historical inputs available for reuse after the signed profile selects them. The current runtime and pack are expired, and the existing 7777 build has no same-profile native operator receipt. Sealing the installer pair also needs a designated isolated Windows target and canonical folder pins, plus the approved candidate storage policy.

The 17 November public helper readback matched the DepotDownloader 3.4.0 ZIP and its executable to the exact Launcher SHA-256 pins. The pinned graphics source repair recipe 1.0.20 matched all 649 historical managed declarations. Its archive and configuration entries use public sources, projected installed archives or inline bytes. The public legacy graphics manifest 1.0.6 refused the same historical cohort before projection. Managed plugin names and order matched for all 25 entries. The legacy and signed loadorder.txt placed ccBGSSSE025-AdvDSGS.esm and ccQDRSSE001-SurvivalMode.esl in opposite slots. Verify the exact configuration bytes against the fresh signed profile before packaging. Installed archive acquisition and actual Play remain pending.

The retained producer inputs from the isolated bootstrap and Steam staging were read through their exact named manifest entries. SHA-256 matched all 7,390 managed files, all 44 official staging files, three depot manifests and the retained helper. All six plugins named by the current base and merged 7777 build settings matched the old signed pack by length, SHA-256 and CRC32. This binds disk bytes and configured order. The producing binary and protocol still require a same-candidate operator receipt.

An unsigned in-memory comparison reconciled the two external client/native declarations with the retained bytes and the official Creation positions with the current legacy graphics projection. The content cross-check reached 39 matching overlap declarations. The graphics check reached its guarded first file projection. The verified inputs support local production of unqualified preparation artifacts. Exact native qualification remains pending. The public Windows CI has no route to the protected local input folder. Its update and storage fixtures document engineering checks. Run the actual pair, rollback and candidate-specific capacity checks on the authorized isolated Windows target. The retained-source allocation measurement on two volumes is a partial storage observation.

On 18 November the existing runtime producer rehashed all 7,390 retained managed inputs and signed a fresh runtime envelope with the existing publisher. Offline pack preparation produced version 1.0.10 from the eight verified owned payloads and 31 verified external declarations. Two external declarations were reconciled to the retained runtime bytes. The protected local content consumer authenticated both envelopes, checked 39 shared required files and read all eight payloads with their expected lengths and hashes. Both envelopes expire on 25 November 2026 at 10:11:26.200 UTC. The local content IDs identify preparation files. Installed testing, native pairing and publication are unverified.

Launcher a62338a aligns the graphics Creation order with the exact signed runtime configuration. The regression first reproduced the mismatch, then passed the valid order and rejected reversed slots before projected-file access. The 31 focused checks and Gate C with 724 passed cases plus one conditional case are recorded. A readback against the actual signed content reached the first guarded graphics projection. Candidate-specific installation, space policy and recovery gates remain pending.

### Source-pinned native preparation on 18 November

A separate clean SkyMP worktree at `09a7cdbe195b6eab7fa9183bf40ee3bb8c84b1e8` built the server addon, TypeScript server and C++ tests using Visual Studio 2022 and the existing configured dependency cache. Client installation, game-data download, client, Skyrim Platform, scripts and gamemode builds were disabled. The addon is 5,573,120 bytes, SHA-256 `d8478d308baf0b5f73188120582b3a55a25f6efebf3af2579aa6e755b8a7fd85`. Build outputs and symbols are retained privately as proposed development components; nothing was deployed.

The addon loaded in Node `24.11.1` (host ABI 137, Node-API 10). A private fixture contains only six explicitly authorized master/plugin copies, rehashed against the retained source identities, totaling 363,203,636 bytes. The constructor returned the exact six full plugin slots. An OS readback filtered to the probe PID confirmed `127.0.0.1:54563` after requesting port zero. No save storage, actor, tick, game launch or live 7777 access occurred. Independent review reproduced the constructor check and verified the receipt scope.

The initial empty-data CTest run recorded 138 passed and 34 failed cases because some untagged tests require master records. After configuring the verified private fixture, CTest passed 1/1 and Catch passed all 255 cases with 476,207 assertions. Both logs are retained. This is source/build/ABI and isolated master-order evidence. The client/server protocol and owner Play remain untested. The new addon has a different producer commit from the historical server reference retained in pack preparation 1.0.10; those identities remain separate until a matching profile is selected and verified.

Predecessor Pilot `0.1.31` was built from clean Launcher `a62338a` with the actual protected content pin. Its SHA-256 is `082e814a52d1bba70b54aa22ca7249442c0b1ccc34d0dfc3019a66b8e6663243`; Windows status is `NotSigned`. Gate F checked its bytes against the exact successful Gate C receipt. The two installer envelopes and installed pair qualification remain pending.

The 21 November archive check extracted `app.asar` directly from the NSIS installer. It matched the build output byte for byte. The embedded Main bundle contains the branch that selects the protected folder transport for `w14-pilot`. A read-only check using those extracted pins authenticated the runtime and pack and verified all eight staged payloads. The updater folder was empty and returned `ERR_UPDATER_FOLDER_UNAVAILABLE`. The installer and packaged Main entry point were inspected as files. Installed upgrade and rollback still require a sealed pair and the designated Windows target. Compare the compiled absolute updater and content paths with that target before sealing the pair. Rebuild the predecessor if a path or content digest changes.

The required cache policy hashes the actual storage path, volume and file identity plus game/config paths and the signed cohort. Unknown target identities cannot be replaced with invented IDs. Caps, recovery reserve, review TTL and reuse rules still need target measurements and owner approval. No unapproved policy has been embedded. The existing host still has no confirmed isolated Windows guest. Private files are not uploaded to public CI.

### Client reproduction and complete native proposal on 18 November

The same clean `09a7cdbe` source reproduced the signed runtime's client JS byte for byte: 1,451,296 bytes, SHA-256 `67cec3774049606e635af3f4b6c84abe87a24ddc53d7392db9badb60a9fb69e6`. Frozen-lock dependency installation preserved the lockfile. The offline attempt found a missing cached dependency; the ordinary frozen-lock installation then succeeded. All 33 explicit client message IDs agree with the server source. This supplies a producing-source reproduction for the existing JS bytes.

Explicit CMake targets produced `MpClientPlugin.dll`, `SkyrimPlatformImpl.dll`, `SkyrimPlatform.dll` and the CEF helper, plus symbols. The Platform and loader resource versions are `2.9.0.0`; the embedded Node dependency hash matches the retained runtime. No Skyrim DLL was loaded into a game. The configure step wrote an ignored dev-service config inside the isolated worktree with an empty game path. The logical pack, RestartGame and client-install targets were not run.

Two fresh private headless probes used the new server addon with, respectively, the new source-built MpClient DLL and an exact verified copy of the signed runtime's retained MpClient DLL. Each accepted the first connection and reconnect, then denied a synthetic password mismatch. PID-filtered OS readbacks confirmed loopback-only ephemeral ports. The probes ticked only their isolated empty world, attached no save storage, created no actors and accessed no game, HTTP service or live 7777 server. These results prove the exercised transport contracts. Normal-player handshake, Skyrim engine load and whole-candidate qualification remain `NOT_RUN`.

With `platform_lib` enabled, CTest passed 1/1 and all 256 Catch cases passed with 476,914 assertions, including the native FileInfo/master CRC comparison. The earlier 255-case result is retained. A protected private `NATIVE_STACK_PROPOSAL` stages nine client/native/symbol artifacts and references the separately retained server outputs from the same source. The four newly compiled PE files have different hashes from the signed runtime, so they remain proposed components. No signed runtime, pack, content pin or updater feed was replaced. A selected matching profile, actual engine verification and the Release Owner's Production Runtime approval remain separate requirements.

### Content source used by Prepare and Play

The Release Owner approved a protected W14 Pilot content folder on 16 November 2026. From Launcher `1cd2ea1`, the packaged Pilot reads the pinned signed runtime policy and pack from that location. Runtime preparation, the Play pack admission and management staging use the same protected content source. A missing pin, missing file, unsafe ACL, changed hash, expired envelope or incompatible signed pair refuses admission. The Pilot verifies the existing production publisher pins, the immutable pack asset identities, shared file hashes and plugin order, and the existing release ledger. The regular Launcher uses the configured public runtime and pack sources.

For each package, supply an independently reviewed pin JSON with exactly `folder`, `runtimeSha256`, `packReleaseSha256` and `packEnvelopeSha256`. The folder must be a canonical absolute local Windows path. Use a protected ACL with the selected reader, SYSTEM and Administrators as permitted principals. On the isolated target, stage the exact content from the reviewed W14 intake as follows.

| Folder member | Verified identity |
|---|---|
| `runtime.json` | Complete signed runtime envelope matching `runtimeSha256` |
| `pack-release.json` | Immutable pack release metadata matching `packReleaseSha256` |
| `assets/<envelope-ID>` | Signed pack envelope matching `packEnvelopeSha256` and the manifest asset entry |
| `assets/<payload-ID>` | Only redistribution-allowed package assets named by the signed manifest. The existing downloader verifies each length and SHA-256. |

Pin the file identities using the same reviewed candidate index and signing evidence. The packager reads the pin before build and verifies the exact embedded pin in the packaged Main bundle. A separately bundled prior version can use separately reviewed content where the pack's minimum Launcher version requires it.

The content folder carries the runtime policy and allowed pack payloads. Official Steam files, the pinned helper and external-only SKSE, client/native and graphics dependencies still use their authorized sources and existing hash checks where acquisition is necessary. Exercise cold and warm behavior, protected paths and exact source-selection failure on the authorized target. The Windows source fixtures validate local reads, authorization, ranges, digest refusal and no public runtime/pack fallback. The real installed Play and 7777 session remain candidate gates.

### Offline byte intake

From the SkyMP root, run the Windows policy and byte verifier on the approved private directory containing `candidate-index.json`. Supply the SHA-256 confirmed separately by the Release Owner. Set each installer's `authenticode` field to the expected `NotSigned` or `Signed` status. For each `Signed` installer, supply its independent approved subject through `-ExpectedInstallerPublisher` or `-ExpectedRollbackPublisher`.

```powershell
pwsh -NoProfile -File scripts/ai/verify-w14-intake-bytes.ps1 -W14Pilot -IntakeRoot <approved-absolute-path> -ExpectedIndexSha256 <confirmed-sha256>
```

Use classification `SEALED_CANDIDATE` and the candidate identity fields from the intake template. The authorized operator stages immutable inputs under the approved private directory. Use forward-slash relative paths, and preserve the signed installer asset names as the local basenames. For `artifacts.updater` and `artifacts.rollbackUpdater`, provide `signedEnvelopeRef`, `envelopeSha256`, `releaseMetadataRef`, `releaseMetadataSha256`, `releaseId`, `envelopeAssetId` and `installerAssetId`. Stage the actual route release metadata readback with uploaded asset names, lengths, IDs and SHA-256 digests. Set `rollback.version` to the prior release and `rollback.mode` to `isolated-reset-or-reviewed-manual-reinstall`. Attach the approved procedure and paired profile in the private operator receipt.

From the reviewed Launcher source, build and run the read-only Ed25519 verifier with the same confirmed SHA-256. Use an ISO 8601 UTC test-window end, such as `2026-11-16T00:00:00Z`.

```powershell
node_modules/.bin/esbuild.cmd scripts/w14-pilot-intake-cli.ts --bundle --platform=node --format=cjs --packages=external --outfile=.local/verify-w14-pilot-intake.cjs
node .local/verify-w14-pilot-intake.cjs <approved-absolute-path> <confirmed-sha256> <test-window-end-utc>
```

Require `BYTES_AND_WINDOWS_POLICY_MATCH` and `LOCAL_ED25519_INSTALLER_BINDINGS_MATCH` with the same independently confirmed index hash, and reconcile the length and SHA-256 reported for each installer by both tools. The Windows probe checks signature status, embedded signer and the timestamp certificate. Attach the full timestamp evidence when applicable. Local checks leave qualification at `NOT_RUN`. Retain separate route, content, installed-byte and rollback evidence. For channels with mandatory Authenticode, omit `-W14Pilot` and supply both approved publisher pins with the confirmed index SHA-256.

### Offline signed content intake

Stage the exact signed runtime and pack envelopes and the pack's authoritative release metadata readback in the same approved intake directory. Use the same independent candidate index hash and test-window end. In `artifacts.runtime` and `artifacts.pack`, fill `signedEnvelopeRef`, `sha256`, `publicKeyId` and the signed `expiresAtUtc`. Add `releaseMetadataRef`, `releaseMetadataSha256`, `releaseId` and `envelopeAssetId` to `artifacts.pack`. Record the expected producing server commit in `artifacts.compatibility.serverGit`. Use the W14 normal-player profile fields from the index template.

```powershell
node .local/verify-w14-pilot-intake.cjs <approved-absolute-path> <confirmed-sha256> <test-window-end-utc> --content
```

The tool uses production publisher pins and Launcher validators. It checks publisher and envelope validity through the window, the Steam profile and helper, immutable release metadata and declared package digests, managed native inventory and required shared files, and declared shared plugin order including implicit masters. Attach its `LOCAL_ED25519_CONTENT_BINDINGS_MATCH` receipt to the same intake index. W14 additionally requires actual content bytes and provenance, isolated acquisition and installed file evidence, and the native operator's client/server pairing and plugin measurements.

## Resume order

1. Identify the isolated target and its restricted feed path, plus the authorized sources for fresh signed content and matching normal-player artifacts. Record ACL and ownership evidence, public key identifiers and the expected immutable release metadata.
2. Launcher engineering verifies route compatibility, exact source and intake. Use authorized isolated cold calibration or owner-approved provisional bounds for the compiled policy. Prepare or receive the sealed candidate and rollback pair through the verified signing workflow.
3. Run W14 A1–A5 against that candidate. Capture the installed bytes, volumes, recovery and the authorized native operator's receipt. Issue the versioned owner test card after the machine gates and target confirmation.

Use a supported external Windows environment or obtain the [isolated operator receipt](W14_OPERATOR_RECEIPT.md) bound to the same candidate. Keep machine and native results separate from owner P01–P06.

## Owner test card draft

Activate this card after binding the exact candidate package, passing applicable gates and receiving isolated target approval. Record build and artifact hashes, profile/server identifiers, actual Windows signature statuses, timestamp, and expected versus observed results. Windows may warn about an installer without Authenticode. Use the approved procedure with the target's security controls in force. A changed identity, signature, runtime, recovery dependency or endpoint stops the run.

1. **Detect and protect.** Verify the selected Steam App ID, English runtime, profile, managed-store grant, volume IDs and recovery inventory. Verify wrong targets are refused. Record starting allocation per authorized volume.
2. **Cold Prepare and Verify.** Begin with the approved isolated cold fixture/target. Request only missing bytes from the three pinned depots. In a healthy attempt, expect one helper session and at most one distinct QR challenge. Record counts without capturing QR payloads. Confirm Ready, exact critical hashes, authenticated pack and load order. Verify raw retention. Exercise cancellation or expiry/disconnect separately and record the bounded retry.
3. **Warm Prepare and Verify.** Run two warm cycles. Expect zero helper sessions, new QR challenges and payload downloads, and no unnecessary writes or backup generations. Exercise fully verified staged reuse separately. Record integrity and volume deltas.
4. **Play, join and reconnect.** Start through the pinned SKSE stack, join the exact approved server and reconnect. Record native/client behavior and state preservation.
5. **Restore and rollback.** On the approved isolated target, verify recovery space, exact preimages and preservation of user files. Exercise conflict refusal and authorized interrupted Restore/resume. Keep the authenticated journal and preimages on failure. Reverify the prior installer's Ed25519 binding and compatible profile/config before the approved isolated reset or reviewed manual reinstall. Preserve the update ledger and downgrade refusal. Record peak and final bytes per volume.

[Approved P01–P06 and stop conditions](../ai/milestones/launcher-v2-w01-pilot-decisions/ACCEPTANCE.md#owner-checks)
