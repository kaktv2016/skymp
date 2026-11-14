# Launcher V2 P0 Pilot readiness

**BLOCKED for owner handoff.** The approved target is one Windows x64 normal-player profile on the explicitly selected Steam English Skyrim Special Edition installation, App ID `489830`, runtime `1.6.1170.0` and SKSE `2.2.6`. No exact signed candidate and matching native/client/server artifact set has been supplied. The proposed endpoint is the owner-designated normal-player server. [W01 profile and constraints](../ai/milestones/launcher-v2-w01-pilot-decisions/SPEC.md#requirements)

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
| Launcher release owner | Clean Launcher source commit and version incorporating the P0 baseline through W02 runtime accounting, or reviewed equivalent. Windows x64 NSIS artifact length and SHA-256, Authenticode publisher and timestamp evidence, signed updater envelope, trusted signer and release ID bound to the same installer bytes. Prior signed installer and rollback identity. |
| Launcher release owner | Fresh signed runtime cohort, selected profile and player pack envelopes. Verify key scope, signatures, expiry and rollback ledger. Bind helper archive/executable hashes, all three depot/manifest IDs, signed payload sizes and hashes, approved source/rights, and plugin/master load order. |
| Native reviewer and SkyMP maintainer | Producing client, native and server commits; SHA-256 for the SKSE loader/runtime/scripts, Skyrim Platform and address libraries, SkyMP JS, native and browser payloads, server executable/addon and authorized configuration. Record ABI/protocol pairing, profile ID and an approved endpoint identity via the private handoff. |
| Launcher engineer and QA | Isolated worktree and artifact receipts. Verify candidate identity and the installed fixture profile before running the focused, full and independent review gates, plus applicable native and signed installer checks. Record per-volume peak/final space, reusable staging, preimages and protected retention. |
| Owner | Confirm the isolated target and proposed test window after the exact identities and gates are ready. P01–P06 results are recorded separately. |

The historical Launcher `0.1.30` source and W00 runtime/SKSE/SkyMP hashes help reconcile the candidate. The dated pack `1.0.9` reference expires 12 November 2026 at 14:55:41 Bangkok and the dated runtime envelope expires 13 November 2026 at 01:24:55 Bangkok. Request fresh signed metadata through the existing publisher workflow. [Historical pins](w00/COMPATIBILITY_BASELINE.md#committed-bootstrap-identities) · [Expiry evidence](w00/DEPENDENCY_AUDIT.md)

## Private updater qualification

The W02 comparison build `eb67090` expects the public `kaktv2016/frostveil-launcher` GitHub Releases source. Its packaged bootstrap requires `app-update.yml` to declare that public repository, and its alternate loopback transport is part of the disposable-test mode. The production release workflow ends in publication. A private artifact drop can serve intake but the sealed candidate still needs an approved updater route with verified runtime compatibility. Scope any necessary source or packaging change for owner approval before building the signed candidate.

The Release Owner can identify the approved Authenticode signer and public publisher, the approved private updater route and immutable metadata authority, and the authorized operator or artifact source for the fresh signed runtime, pack and normal-player pairing. Technical preparation binds the actual installer and rollback lengths and digests, updater envelope, runtime and pack identities, volume policy and test window to a single candidate index. Existing `0.1.30` local packaging and public release receipts remain historical references. Determine the exact pilot version from the sealed candidate.

### Offline byte intake

From the SkyMP root, run the byte verifier on the approved private directory that contains `candidate-index.json`. Supply the SHA-256 confirmed separately by the Release Owner when available.

```powershell
pwsh -NoProfile -File scripts/ai/verify-w14-intake-bytes.ps1 -IntakeRoot <approved-absolute-path> -ExpectedIndexSha256 <confirmed-sha256>
```

Use classification `SEALED_CANDIDATE` and the candidate identity fields from the intake template. For this check, use local relative references with forward slashes for the installer, rollback installer and three envelopes. Immutable remote references can be staged to an approved private intake directory by the authorized operator. The verifier reports matching lengths and hashes against the supplied index. W14 still requires independent signer, envelope, origin, scope and installed-byte verification. A `BYTES_MATCH` result establishes only byte agreement within that local intake.

To check both Windows installers, supply `-ExpectedInstallerPublisher` and `-ExpectedRollbackPublisher` together with the independently confirmed index hash. Use the exact Windows certificate subjects approved for each artifact. The helper checks Windows trust, an embedded Authenticode signature, the corresponding publisher subject and a timestamp certificate. Keep the full timestamp and provenance evidence for W14 A1. A matching result does not verify the Ed25519 envelopes, updater route, installed bytes or owner readiness.

## Resume order

1. The Release Owner provides the approved signer and updater route identifiers and the source for fresh signed content and matching normal-player artifacts. Record the relevant public key identifiers and expected release metadata format.
2. Launcher engineering verifies route compatibility, intake and exact source. The Release Owner authorizes isolated cold calibration or measured provisional bounds for the compiled policy. Prepare or receive the signed candidate and rollback pair from the authorized signing workflow.
3. Run W14 A1–A5 against that candidate. Capture the installed bytes, volumes, recovery and the authorized native operator's receipt. Issue the versioned owner test card after the machine gates and target confirmation.

Use a supported external Windows environment or obtain the [isolated operator receipt](W14_OPERATOR_RECEIPT.md) bound to the same candidate. Keep machine and native results separate from owner P01–P06.

## Owner test card draft

Activate this card only after binding the exact candidate package, passing applicable gates and receiving isolated target approval. Record build and artifact hashes, profile/server identifiers in the private receipt, timestamp, and expected versus observed results for each scenario. A changed identity, signature, runtime, recovery dependency or endpoint stops the run.

1. **Detect and protect.** Verify the selected Steam App ID, English runtime, profile, managed-store grant, volume IDs and recovery inventory. Verify wrong targets are refused. Record starting allocation per authorized volume.
2. **Cold Prepare and Verify.** Begin with the approved isolated cold fixture/target. Request only missing bytes from the three pinned depots. In a healthy attempt, expect one helper session and at most one distinct QR challenge. Record counts without capturing QR payloads. Confirm Ready, exact critical hashes, authenticated pack and load order. Verify raw retention. Exercise cancellation or expiry/disconnect separately and record the bounded retry.
3. **Warm Prepare and Verify.** Run two warm cycles. Expect zero helper sessions, new QR challenges and payload downloads, and no unnecessary writes or backup generations. Exercise fully verified staged reuse separately. Record integrity and volume deltas.
4. **Play, join and reconnect.** Start through the pinned SKSE stack, join the exact approved server and reconnect. Record native/client behavior and state preservation.
5. **Restore and rollback.** On the approved isolated target, verify recovery space, exact preimages and preservation of user files. Exercise conflict refusal and authorized interrupted Restore/resume. Keep the authenticated journal and preimages on failure. An installer rollback requires the prior signed installer and compatible profile/config evidence and follows the scoped release runbook. Record peak and final bytes per volume.

[Approved P01–P06 and stop conditions](../ai/milestones/launcher-v2-w01-pilot-decisions/ACCEPTANCE.md#owner-checks)
