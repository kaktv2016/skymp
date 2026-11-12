# Launcher V2 W07 shared-plugin compatibility

**AUTO_VERIFIED for isolated fixtures** on Launcher `cba14ee36686bcacc960b3a3671d9e04cd7a32d7` with W05 parent `abe4ff076bffa3751567d9e2cc8a1f8bbcb00a60`. Owner approval `11ec9ea57ce0e9999872ad9605a93727abf9ea03` pins revision 1 to `abeeba09753c7827211c2ce609b49c5a2d5aa600`. [Approved scope](../../ai/milestones/launcher-v2-w07-pack-compatibility/SPEC.md) · [Acceptance](../../ai/milestones/launcher-v2-w07-pack-compatibility/ACCEPTANCE.md)

## Pack admission and local order

- W05 admitted authentic metadata with a mismatched shared digest and completed Play preparation when the signed full slot was 1 and the fixture's projected slot was 2. W07 uses `src/main/modpack/compatibility.ts` and the admission paths in `src/main/management/downloads.ts` to compare authenticated pack and server identities before ledger or cache admission. The refusal exercises zero payload requests and zero pack writes. A valid signed bundle can proceed after rejection.
- The pack planner uses exact staged headers for planned replacements and verifies the observed local bytes and file identity for existing plugins. It keeps the signed indices, compares ordered TES4 masters, and fences the observed files and profile before target writes. Extra full masters that shift an index are refused. Light or trailing full extras that preserve the signed slots can remain.
- The private optional CCC probe acquired four signed payloads, detected the shift from replacing an active light plugin with a full plugin, and preserved the original bytes and file ID with zero pack target, profile or backup writes. A second probe staged a plugin with the same master names in reverse order and refused it after three payload requests with the same zero-write boundary. Both probes ran on the exact integrated product source.
- Final verification rereads installed bytes, headers and profile order and requires zero remaining profile edits. The tests cover a warm no-op, exact backup preimages, manual install rejection on final drift and zero spawn calls when Play preparation fails. A valid control reached an inert spawn. The existing regression exercised the legacy file-only packaged plugin and W04/W05 acquisition and recovery behavior. Test sources include `tests/w07-pack-compatibility.test.ts`, `tests/w07-pack-projection.test.ts` and `tests/production-downloads.test.ts`.

## Gates and preservation

Gate A verified the clean W05 baseline, locked offline dependencies and inert inputs. Gate B passed 151/151 and typecheck. Gate C passed 585/585 with typecheck, build and a disposable NSIS upgrade. Independent Gate D bound the source and log digests and checked admission, bundle identity, projected order, final refusal and preservation. The package allowlist was `dist/**`, `assets/**` and `package.json`. The built main bundle matched the two reviewed production public trust pins and excluded the checked W07 fixture markers. The original Launcher WIP, eight prior worktrees and two inert inputs matched intake.

Context Manager checkpoint `handoff-bc5e53340be74ef2494502730281818a96fa5f36` indexes the exact integration, Gates A–D, supplemental probes, build audit and preservation receipts. The approved rollback is a scoped code revert with recovery evidence retained.

## Whole-Play and candidate evidence

The Play handler in `src/main/index.ts` calls runtime preparation and modpack journaling, legacy graphics and pinned client repair before the W07 pack phase. A refusal before pack writes covers pack targets, profile and pack backups. If drift first appears after a pack write, readiness fails and recovery preimages are retained. W08 must reconcile every Play writer, including preferences and the exact final `plugins.txt` and `loadorder.txt` byte sequences, with the authenticated recovery plan.

Candidate qualification requires the approved signed installer and updater, fresh matching runtime and pack, exact selected profile hashes, native full-index enumeration with per-slot filename, size and CRC32, and the matching normal-player 7777 server. Play, join and reconnect remain owner checks on that candidate. [P0 pilot readiness](../P0_PILOT_READINESS.md)
