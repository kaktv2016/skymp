# Launcher V2 W04 — trust qualification acceptance

Milestone: launcher-v2-w04-trust-fixture
Revision: 1

## Machine criteria

| ID | Required evidence |
|---|---|
| W04-A1 | Source-bound trust map and pinned build audit show the production content and updater key fingerprints, relevant consumers, approved input roles, clocks and independent rollback ledgers. The actual Play map identifies legacy graphics provenance separately. |
| W04-A2 | An internally coherent synthetic candidate passes the real verifiers. A test-only receipt records envelope digests, expected and observed identities, the installer binding and earliest expiry. Signed inputs that disagree on a required compatibility or byte identity are refused by the applicable verifier or test-only qualification check, with the enforcement point named. A UTC test window ending at or after the first applicable expiry is rejected. |
| W04-A3 | Revoked, unknown or wrong-purpose trust and tampered, expired, future, stale or conflicting inputs refuse safely where required. Replay and same-version mutation tests compare accepted ledger and payload state before and after refusal. Minimum Launcher version, stable channel and relevant release or pack identity are covered. Unsupported checks are explicitly classified. |
| W04-A4 | In the default-provider cache path, a rejected minimum Launcher version or ledger input is unavailable to Play. A previously accepted bundle that crosses signed key or profile expiry is refreshed or refused safely. A fresh accepted cache hit reuses the same bundle without redundant transport. Installation consumes the bundle accepted for that attempt. Verify refusal with inert target and ledger fingerprints and record baseline failure and repaired pass. |
| W04-A5 | Focused and full receipts, exact code review, packaging exclusion of fixture code, WIP preservation and a validated Context Manager checkpoint. The evidence map lists candidate provenance, renewal or recovery gaps, W05 and W07 inputs, and the separate W12 and real owner requirements. |

## Owner checks

Approve the isolated trust checks and bounded cache admission repair. Later qualify the exact signed installer, private updater, fresh signed content and matching normal-player profile within the approved test window. Authenticode and real legacy upgrade evidence have separate gates.

## Definition of Done

The fixture acceptance records what each real verifier enforced, what the test-only composition checked, and any explicit blocked boundary. Preserve the signed P0 handoff requirements. Stable upgrade, native ABI, live Steam, Play, join/reconnect and production decisions require their own evidence.

## Rollback

Revert the scoped downloads.ts, test and documentation commits. Retain the receipts and original WIP. All generated inputs live in the disposable fixture scope.
