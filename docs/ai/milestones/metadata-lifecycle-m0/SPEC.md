# M0 — Metadata Lifecycle & Automation

Milestone: metadata-lifecycle-m0
Revision: 1

## Goals

Eliminate recurring manual metadata expiry outages for Frostveil Launcher while preserving strict Ed25519 signing, integrity verification, anti-rollback, revocation, fail-closed enforcement, and 100% backward compatibility with installed supported Launcher `v0.2.0` (`66c17321`).

## Requirements

1. **Complete Metadata Validator & Publisher Audit:**
   - Audit every signed metadata artifact, validator, ledger, signing key role, and TTL constraint across `skyrim-rp-launcher`:
     - Runtime Policy (`assets/runtime-1170.json` & R2 `runtime/steam-1170.json`, hard 7-day cap at `src/main/runtime/policy.ts:29`).
     - Server Pack / ServerProfile (`pack-v1.0.x` on `kaktv2016/frostveil-distribution`, hard 7-day cap at `src/main/modpack/schema.ts:56`, `VersionLedger` same-version mutation lock at `src/main/distribution/policy.ts:38`).
     - Live Per-File CAS Manifest (`cas/latest.json` & `cas/manifests/*.manifest.json`, no hard upper TTL cap in `src/main/cas/manifest.ts:198`, monotonic `sequence` ledger).
     - Pre-download Manifest (`cas/latest-predownload.json`, same CAS validator).
     - Launcher Update Metadata (`frostveil-launcher-update.json`, no hard upper TTL cap in `src/main/update-integrity.ts:131`).
     - Production Ed25519 publisher keys (`frostveil-modpack-publisher-20261016` and `frostveil-launcher-update-20261016`, both expiring `2027-10-16T00:00:00.000Z`).
2. **Urgent Near-Term Expiry Protection (Before 2026-12-14T12:44:55Z):**
   - Check live metadata health via `npm run check:metadata` at intake.
   - If `runtime-1170.json` or `pack-v1.0.11` approaches expiration before the new lifecycle rollout is complete, prepare and verify an owner-authorized compatible 7-day renewal runbook/command without breaking installed `v0.2.0`.
3. **Backward-Compatible Validity Extension & Freshness/Revocation Design:**
   - Evaluate target lifetimes (`Runtime Policy: 365d`, `Server Pack: 90d`, `CAS Manifest: 90d`, `Pre-download: 30d`, `Launcher Update: 90d`) against installed `v0.2.0` hard 7-day caps.
   - Never publish >7-day runtime or server-profile payloads to endpoints read by installed `v0.2.0` clients.
   - Design a two-phase compatible architecture:
     - Phase A (Immediate, zero client breakage): Keep `v0.2.0`-compatible endpoints within accepted validator bounds via automated renewal + CAS 90d / Pre-download 30d / Launcher Update 90d targets where already compatible.
     - Phase B (Future Launcher `v0.2.x` opt-in): Document and implement fixture-tested validator separation of long-lived content manifests from short-lived freshness/revocation metadata (e.g., signed revocation/freshness list or versioned v2 runtime policy endpoint) without weakening fail-closed verification.
4. **Automated Least-Privilege Renewal Tooling & Safeguards:**
   - Extend `scripts/renew-metadata.mjs` (and add CI/scheduled workflow template + lock/guard module) so automated renewal:
     - Inspects expiry across local runtime, R2 runtime, GitHub distribution pack, and R2 CAS manifest.
     - Renews ONLY currently authorized, non-revoked, non-compromised releases (explicit revocation/denylist check before signing).
     - Preserves all content/file hashes identically when content has not changed and performs **zero re-upload of unchanged CAS blobs**.
     - Preserves monotonic `sequence` and semver bump rules (`VersionLedger` / `CasManifestLedger`) with zero same-version metadata mutation conflicts.
     - Prevents concurrent renewal races via explicit lock/lease semantics.
     - Verifies every published artifact via live readback and cryptographic validation (`authenticateRuntimeCohort`, `authenticateRelease`, `verifyCasManifestEnvelope`).
     - Reports structured renewal status/failures clearly with non-zero exit codes on any verification failure.
     - Keeps all private keys strictly outside Launcher binaries, Git repositories, and logs (supports protected CI secrets or explicit offline signing key path).
     - Preserves recoverability and offline fallback behavior.

## Scope

- Read-only audit of all Launcher metadata validators, publishers, ledgers, and renewal scripts (`skyrim-rp-launcher/`).
- Automated renewal CLI hardening, lock/revocation/readback checks, CAS manifest expiry renewal without blob re-upload, dry-run & synthetic-key automated tests, and scheduled CI workflow/ops runbook templates.
- Backward-compatibility design and fixture tests for separating long-lived content manifests from short-lived freshness/revocation envelopes.

## Exclusions

- No Launcher UI redesign or new player-facing features (Launcher `v0.2.0` remains feature-frozen).
- No CAS re-migration or re-uploading of existing R2 blobs (`7,391` files / `6,636` blobs preserved).
- No weakening or bypassing of Ed25519 signature, expiry, anti-rollback, or revocation checks.
- No publishing >7-day runtime or server-profile payloads that installed `v0.2.0` (`66c17321`) rejects.
- No SkyMP game server changes, no new SkyMP server, no public Launcher release, and no unauthorized access to production signing keys.

## Constraints

- Preserve accepted Launcher `v0.2.0` live CAS baseline (`66c17321` + `6e52485`) and R2 bucket state.
- All automated tests MUST run offline using disposable test Ed25519 keys and inert local/loopback fixtures; never touch production R2 or GitHub releases during automated test runs.
- Live R2/GitHub renewals require explicit owner authorization and owner-controlled signing key access.
- Keep private keys out of source control, ASAR packages, and logs.

## Dependencies

- Launcher commit: 6e52485ce54ca531e87935612188173290617acd
- Required tools: git, node, npm, powershell

Requires clean sibling `skyrim-rp-launcher` checkout at `6e52485` and existing `npm test` / `release-preflight.mjs` tooling. Live R2/GitHub renewal steps additionally require owner-controlled Ed25519 key and R2/GitHub credentials outside Git.
