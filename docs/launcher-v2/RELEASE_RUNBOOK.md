# Launcher V2 release and recovery runbook

## P0 pilot intake

Start with [Pilot readiness](P0_PILOT_READINESS.md) and [W14 acceptance](../ai/milestones/launcher-v2-w14-pilot-qualification/ACCEPTANCE.md). The Release Owner designates immutable references or an approved private directory, with the relevant public trust identities. Engineering reconciles both exact Windows x64 NSIS installers against their production Ed25519 envelopes, authoritative private route, signed runtime and pack, measured storage policy, and matching normal-player native/client/server set. Apply the [Pilot installer trust decision](../ai/DECISIONS.md#launcher-v2-w14-pilot-installer-trust) and record actual Windows status. Keep the test window inside the validity window for every required signature and manifest.

Assign the Release Owner the signer, approver and publisher decisions. Assign Launcher engineering the source-to-package receipt and idle user data preservation checks. Assign the native operator the actual ABI, ordered plugins and normal-player pairing receipt. Ask the owner to exercise P01–P06 only after Gates A–F establish the exact candidate and isolated target.

## Prepare and promote a Stable release

1. Record the Launcher and content release identities separately. Bind version, source commit, byte lengths, SHA-256, approved publisher, timestamp, Ed25519 key identifier and signature expiry, immutable asset identifiers, compatible profile, and previous recovery references. Keep the evidence private. Use the existing signing operators and verified pipelines.
2. Stage the exact signed artifacts through the authorized service. Check authenticated bytes as a consumer before opening the next cohort. Use the source receipt, build and artifact identities, tested cohort, operator approval, and prior channel state in the promotion receipt. Any changed byte requires fresh qualification.
3. Observe update, install and restart outcome, recovery refusals, Play/join failures, free-space failures and abnormal error rates for the approved cohort and observation window. Missing or degraded evidence holds promotion. Release Owner records the actual cohort, stop thresholds, observation window, responsible operators and promotion decision.
4. Promote the same immutable content references in the approved dev → beta → stable order. Launcher promotion is a separate decision and requires verified signed upgrade from the shipped installation. Record owner authorization and the final channel and discovery receipts before declaring release readiness.

## Stop and recover

- **Bad update or loss of trust.** Stop promotion. If the approved release platform supports a freeze, the authorized operator records freeze and readback evidence. Keep the signed artifacts, manifests and regression receipts. For clients affected by a version-ledger downgrade refusal, use a newly issued, higher-version signed recovery release that restores the known-good behavior. Do not reset the ledger or loosen trust checks.
- **Metadata renewal or lost key.** Record the earliest verified expiry and a renewal owner. Prepare reviewed replacement envelopes ahead of expiry through the existing trust infrastructure. Verify new updater and content receipts against accepted public pins. If key revocation or rotation is needed, record the approved key transition and test old-client recovery before promoting.
- **CDN or repository outage.** Stop promotion, verify availability and exact identity of approved immutable references, and retain the authenticated local recovery paths. Resume after a new consumer readback and the affected gates pass.
- **Native or player compatibility failure.** Stop the cohort at its current exposure. Preserve player data, journals, preimages, and owner observations. Revalidate the matching rollback artifact, profile and configuration before authorized recovery. Record final installed identities and exact Restore results after the action.

## W15 rehearsal criteria

Run a rehearsal after W10 and W14 with the approved staging route and exact signed cohort. Observe a held promotion, emergency stop and signed recovery, plus renewal before expiry. Confirm successful readback and a functioning owner recovery action on the isolated target. The repository currently documents the required sequence. Cohort policy, operator access and a real rehearsal remain release dependencies.
