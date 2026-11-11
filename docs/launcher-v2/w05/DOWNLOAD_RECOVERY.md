# Launcher V2 W05 signed package download recovery

**AUTO_VERIFIED for isolated fixtures** on Launcher `abe4ff076bffa3751567d9e2cc8a1f8bbcb00a60` with parent `8bdc3cddd638f127fc01c811898c81ca8e3bf598`. Owner approval `4935c565b04cf66583387a132c09788229ac1280` pins W05 revision 1 to `ce192c1697749614355698d32641b4db22e0053e`. [Approved specification](../../ai/milestones/launcher-v2-w05-download-recovery/SPEC.md) · [Acceptance criteria](../../ai/milestones/launcher-v2-w05-download-recovery/ACCEPTANCE.md)

## Download and recovery

- The loopback fixture resumed with `Range: bytes=262163-` and `If-Range: "signed-fixture"`. HTTP 416 returned `Content-Range: bytes */524325`. The next attempt requested the same signed asset without Range or If-Range and verified 524,325 bytes with SHA-256 `17fc7a9268bf0346c1069a0c01adedadd5e0f2dabe2503c7d40b5b9a4c0c9d7a`. The restart consumes an attempt within the existing limit. Source and fixture are `src/main/distribution/download.ts` and `tests/w05-download-recovery.test.ts`.
- Wrong or missing length, a repeated or full-request 416, no remaining attempt, invalid full headers and cancellation before reset preserve the authenticated partial. Cancellation observed during the reset restores the prior checkpoint before truncation. A process interruption can leave either authenticated checkpoint. A completed signed partial survives a transient terminal stream error and needs zero additional requests. Existing 206, full 200 fallback, guarded legacy empty partial and cache metadata authentication pass regression.
- Prefix hashing uses a buffer of at most 65,536 bytes and the signed payload cap of 32 MiB. The test measures positioned reads on the authenticated open handle. Distinct signed references sharing one digest have one writer per canonical payload root inside Launcher, even while the installer holds its own lease. A substituted or hard-linked partial is refused, including a link created during the first response-body read.
- Promotion verifies the staged size and SHA-256 and rechecks the final path before rename. A conflicting final file observed during staging is preserved. An out-of-process writer can still race the final check and rename. The fixture covers controlled process interruption and leaves power-loss behavior for separate qualification.

## Play repair and measured resources

The fixture uses the normal `ProductionDownloads.prepareForPlay` path through signed release admission, package acquisition and destination verification. The Play fixture exercises a short corrupt object. The focused downloader fixture exercises a same-size digest mismatch. Both produce the protected-cache recovery action. The corrupt file keeps its bytes and file ID. The refusal fetches one release record and one signed envelope. Signed asset IDs 101 and 102 each receive zero payload requests, with zero cache promotion or game/profile writes. Unknown, backup and journal sentinels retain their bytes and identities. [Approved repair and resource criteria](../../ai/milestones/launcher-v2-w05-download-recovery/ACCEPTANCE.md)

An independently verified cache supports an exact two-file install, a verified unchanged-file skip, and one-file repair with one destination copy and zero additional package requests. The healthy companion retains its identity and timestamps. Across cache seeding and the successful install the fixture makes four payload requests for two signed 30-byte assets.

| Exact Gate B fixture measure | Observed |
|---|---:|
| Signed package bytes per cache | 60 |
| Retained partial bytes across two acquisition trees | 120 across four files |
| Final payload bytes across those trees | 121 across four files, including the 31-byte corrupt object |
| Unique logical bytes across both acquisition trees including metadata | 4,077, equal to logical bytes with zero hard links |
| Separate protected sentinel bytes | 171 |
| Largest sampled overlap of one cache's retained payload files and one cache-promotion or destination temporary copy | 150 |
| Retained promotion temporary bytes after successful runs | 0 |

The downloader serializes package acquisition and retains completed partials. It can hold one actively written partial or one verified promotion copy at a time per acquisition. If an external conflict appears during promotion, the partial, verified copy and conflict can all remain. These bytes receive zero cleanup credit. Logical fixture samples exclude filesystem allocation overhead and process RSS. Actual candidate volume accounting, transfer and allocation peaks, cache residency and working set still need measurement on the signed candidate.

## Quality gates and release boundary

Gate A verified the clean W04 parent, locked offline dependencies and inert fixture inputs. The unchanged W04 baseline passed 554/554. Focused controls reproduced 14 original failures, three review regressions and the cache-metadata compatibility regression. The exact W05 commit passed Gate B 71/71 and Gate C 578/578, including the disposable NSIS update suite. Independent Gate D validated the exact source, receipt hashes, recovery behavior and scope. The build audit verified both reviewed W04 public key fingerprints and exclusion of W05 test files. The original Launcher WIP, seven prior worktrees and two inert inputs matched intake.

Context Manager checkpoint `handoff-a92250f47cf406d6e117045372395057b631e3a0` indexes the private receipts, scope and exact Gate C run. The approved rollback is a scoped code revert with recovery evidence retained. The W05 fixture result supports W07 pack compatibility and W08 recovery. Candidate release still requires an authorized Authenticode signer, approved private updater metadata and one matching signed runtime, pack, SKSE/client/native and normal-player server 7777 set. [Acceptance matrix](../../ai/ACCEPTANCE_MATRIX.md) · [P0 pilot readiness](../P0_PILOT_READINESS.md)
