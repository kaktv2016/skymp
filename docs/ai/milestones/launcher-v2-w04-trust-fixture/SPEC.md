# Launcher V2 W04 — signed content and update trust

Milestone: launcher-v2-w04-trust-fixture
Revision: 1

## Goals

Qualify the existing trust paths for the selected P0 profile before W05 and W07 consume their output. Produce a replayable qualification receipt for one synthetic candidate and a precise list of evidence required from the real candidate. Close the observed cache admission gap in the normal Play pack path.

## Requirements

1. Map the runtime cohort, signed pack and offline server profile, and signed Launcher updater to the active verifier, bundled public trust root, time and version checks, and artifact or profile binding. Record which checks run in the actual Play, distribution, and updater paths. Runtime and pack share the content publisher and use distinct schema checks. Classify legacy graphics manifest and archive provenance separately from the hash-pinned graphics repair plan. Check that the release build retains distinct reviewed content and updater fingerprints.
2. Run real verifiers against one coherent synthetic set with inert bytes. Bind envelope hashes, pack and server identities, effective client and native requirements, helper and depot pins, updater release identity and installer byte identity in a test-only evidence record. Verify freshness through an explicit UTC test window. The end must be strictly before the earliest applicable content or updater key expiry, runtime expiry, server snapshot expiry and updater manifest expiry. Treat production authentication and the synthetic evidence record as separate contracts.
3. Use targeted negatives for content-versus-updater key substitution or wrong publisher, revocation, expiry, future metadata, invalid bytes, same-version mutation, replay and compatibility conflicts. Include independently valid records that disagree on profile or artifact identity. Assert stable-channel and minimum Launcher constraints through the existing verifiers. For refusals, check that existing accepted ledger state and fixture payloads survive where applicable.
4. In ProductionDownloads, admit a pack to the reusable cache only after signature and identity verification, minimum Launcher version, and the applicable version-ledger check succeed. Reuse requires current key and signed profile freshness within the existing cache lifetime. Use the accepted bundle for the same installation attempt. Prove the default-provider path refuses a rejected or expired bundle at Play and preserves fixture files and accepted ledger state.
5. Record source-supported gaps in rotation, renewal, rollback, legacy updater compatibility and candidate provenance. The baseline production updater bootstrap recognizes the pinned public GitHub source. A private channel requires its own approved binding. Record the exact upstream evidence needed to advance W05 and W07 and distinguish it from W12, candidate sealing and owner Play.

## Scope

Launcher source writes are limited to src/main/management/downloads.ts for cache admission and reuse, plus tests and the existing test runner in an isolated development worktree. SkyMP tracks requirements, the evidence map, and acceptance. Test with disposable roots, in-process synthetic key pairs, fixed or bounded clocks and inert payloads. Reuse existing verifiers and test fixtures.

## Exclusions

Launcher behavior outside the bounded cache admission change, new trust formats or trust roots, key rotation or signing operations, public or private channel changes, Steam or game activity, live storage, real installer execution or release downloads, publication, deployment and push.

## Constraints

Use no production private keys, credentials, or real game bytes. A test-only composition check may compare authenticated identities and record missing common bindings. It grants no install or release authority. Keep the existing short cache lifetime, stable update rules, provenance gates, payload install rules and prior WIP intact. Build any provider or clock substitution in a test-only entry point and prove it cannot reach a real release source. Give every unproven production boundary an explicit status.

## Dependencies

- Launcher commit: df5c1038702e81be97849673ad69ffd2dddcca3a
- Required tools: git, pwsh, node, npm.cmd
- W01 accepted pilot decisions and W03 fixture source. W03-A1 remains partial. An approved Authenticode signer, private updater and matching normal-player server are dependencies of the real candidate rather than this fixture.
