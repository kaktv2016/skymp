# Launcher V2 P0 Pilot readiness

**BLOCKED for owner handoff.** The approved target is one Windows x64 normal-player profile on the explicitly selected Steam English Skyrim Special Edition installation, App ID `489830`, runtime `1.6.1170.0` and SKSE `2.2.6`. The sealed candidate, approved compatible private updater, fresh signed content, matching normal-player 7777 pairing, isolated Windows evidence and approved storage calibration or provisional policy are pending. [W01 profile and constraints](../ai/milestones/launcher-v2-w01-pilot-decisions/SPEC.md#requirements)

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

The W02 comparison build `eb67090` and the current verified development source `c63ffc3` accept the public `kaktv2016/frostveil-launcher` GitHub Releases source for packaged production operation. The packaged bootstrap requires `app-update.yml` to name that repository and refuses `private: true`. The alternate loopback transport is limited to disposable-test mode. The existing public release workflow requires Authenticode and ends in public publication. Actions artifacts use a separate API and are absent from the Launcher's updater transport. The approved local evidence directory can serve offline intake. W14 still needs an approved private route that the packaged candidate can read with restricted authorization and authenticated metadata. [GitHub Actions artifacts API](https://docs.github.com/en/rest/actions/artifacts)

The exact prior build starts the upgrade and must be able to read the approved route. Verify its packaged discovery and access before qualifying the pair. Local signing templates with simulated release and asset IDs are preparation evidence. Record actual immutable IDs and both release readbacks from the approved route.

The Release Owner identifies the private updater route, its metadata authority and the authorized operator or artifact source for the fresh signed runtime, pack and normal-player pairing. Engineering binds both installers, both updater envelopes, content and native identities, the volume policy and test window to one candidate index. Confirm any required Authenticode publisher independently. Existing `0.1.30` local packaging and public release receipts remain historical references. Determine the Pilot version from the sealed candidate.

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

1. Identify the approved private updater and the authorized source for fresh signed content and matching normal-player artifacts. Record public key identifiers and the expected immutable release metadata.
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
