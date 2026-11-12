# Launcher V2 W07 — shared plugin compatibility acceptance

Milestone: launcher-v2-w07-pack-compatibility
Revision: 1

## Machine criteria

| ID | Required evidence |
|---|---|
| W07-A1 | The unchanged W05 source reproduces the signed digest mismatch and local full-slot offset. Corrected normal pack preparation rejects mismatched signed set/name, index, ordered masters, hash or size, optional shared declarations, and unsupported shared header/light metadata. Include a case with only implicit shared plugins. Record zero pack payload requests for the entire signed-metadata refusal, zero pack target writes, no incompatible ledger/cache admission and a valid recovery control. |
| W07-A2 | Before pack writes, the planner uses exact verified local or staged plugin bytes and unmodified signed full indices. Reject extra full masters that shift a signed slot, invalid TES4 master order, ambiguous or managed profile and pre-write profile drift. Verify light extras and trailing full extras that preserve signed slots. Exercise absent and outdated plugins, active optional replacement, and the legacy file-only packaged plugin. A local refusal may retain verified staged cache, with counts recorded separately. |
| W07-A3 | Each normal Play or Download Server Files operation uses one admitted bundle from preflight through final verification. A valid repair preserves unrelated and external-only files, applies only the needed signed files/profile edits and verifies exact installed bytes, actual ordered masters and shared full slots read from the current profile before Ready. If final verification reuses the planner, it must require zero remaining configuration writes. A warm run skips unchanged content. A rejected or drifted pack yields zero GameLauncher spawn calls, and a positive control reaches an inert spawn. Download Server Files rejects a final incompatible or unverified result. Exercise W04 and W05 cancellation, protected cache and no-release-switch behavior with the existing regression coverage. |
| W07-A4 | Bind exact Gates A–D, logs, build packaging checks, clean integrated source, original Launcher WIP and prior worktree preservation, and the validated Context Manager checkpoint. Identify earlier whole-Play writes for W08, the candidate runtime/profile config hash boundary, and the fresh exact server and native inputs required for live acceptance. |

## Owner checks

Approve this isolated Launcher scope. At candidate qualification, verify the same signed pack and server export against actual native full-index enumeration and per-slot filename, size and CRC32, exact runtime profile bytes and normal-player server 7777. Capture the resulting Play, join and reconnect only on the authorized candidate. Record that the owner test card and signed artifact gates remain separate.

## Definition of Done

The isolated product path rejects a wrong signed or local shared plugin contract, stages and verifies valid repairs, and stops Ready and spawn on refusal. The integration evidence states which writes occur in the pack phase and which earlier writes require W08. The actual signed candidate, native enumeration and live player checks require their own evidence.

## Rollback

Revert the scoped Launcher product, tests and workflow commits. Retain signed evidence, backups and recovery records. Fixture files remain under generated disposable roots.
