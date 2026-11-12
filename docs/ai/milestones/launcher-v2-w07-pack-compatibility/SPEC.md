# Launcher V2 W07 — shared plugin compatibility in Play

Milestone: launcher-v2-w07-pack-compatibility
Revision: 1

## Goals

Enforce the signed server plugin contract in the normal Play pack path for the single P0 profile. Verify that the exact signed bytes and the configuration-derived local full-plugin indices agree before pack writes and again before pack readiness. Preserve W04 trust admission and W05 recovery.

## Requirements

1. Compare the authenticated manifest and server snapshot before the normal pack path can admit a release to the W04 ledger or in-memory cache, acquire payloads, or mark the pack installed. Compare the exact set of required server plugins by case-insensitive filename, original zero-based full index, ordered masters, SHA-256 and the size bound to the signed file. Refuse conflicting required roles, missing or additional entries, unverified server headers and shared light/ESL entries. Keep signature and release authentication reusable for callers that inspect a signed but incompatible envelope.
2. For Play and Download Server Files, derive the full order with the existing read-only activation planner, using the original signed indices. Preserve official and Creation Club implicit activation and unrelated plugins. Extra full plugins that occupy a signed server slot block pack repair. Extra light plugins that occupy no full slot and unrelated full plugins after all signed slots can remain when the plan is otherwise verified. Never shift a signed index to make a local profile appear compatible. Apply this check when every shared plugin is implicit as well as when activation writes are needed.
3. Plan pack activation before the first pack write to Data, the profile or auto-repair backups. Use verified local bytes for unchanged or external requirements and exact W05-acquired bytes for planned replacements. Bind each signed shared plugin's actual TES4 master order and full/light status to the same signed bytes. Cover a missing or outdated required plugin, an active optional packaged plugin whose replacement affects order, and the legacy required packaged plugin listed only as a file. Refuse an unsupported or ambiguous projection. Keep external-only assets out of acquisition and preserve unknown profile entries.
4. Carry the same authenticated bundle, payload grant and activation inputs through acquisition, preflight and final verification. Recheck the relevant bytes or identities and profile/CCC observations before the first pack target write. Preserve existing process, cancellation, path, link and preimage checks. Before reporting pack Ready or allowing the launch callback to proceed, reread installed shared bytes, TES4 headers and the current configuration-derived full order against the original signed requirements. An activation plan that still requires configuration writes is insufficient evidence of the installed state. Report actionable refusal for inconsistent release metadata, unknown profile evidence or local index conflict. A drift first observed after writes must prevent Ready and preserve recovery evidence. The public Download Server Files operation must reject a final incompatible or unverified result so the existing caller cannot log installation success.
5. Prove both W05 baseline gaps on signed inert fixtures. The existing normal pack consumer accepted a mismatched shared digest and accepted a projected local full index of 2 against signed index 1. Verify cold staged repair, warm no-op, refusal on each signed compatibility mismatch and launch prevention through the real GameLauncher callback with an inert spawn spy. Record payload counts and game/profile/backup write counts at the relevant boundaries.

## Scope

Launcher product changes are limited to src/main/management/downloads.ts, src/main/modpack/compatibility.ts, and src/main/management/activation.ts only if the planner needs a scoped additive way to use verified pending headers. Tests and test-only tooling may change in the isolated Launcher worktree. SkyMP records acceptance and the source-to-candidate evidence map. Use loopback or injected inert responses and generated cache, game-shaped and profile directories.

## Exclusions

Actual Skyrim, Steam, Launcher cache, live server or gameplay access, native code or plugin data changes, production signing, trust-root or channel changes, production pack publication, cleanup, deployment and push. Changes to runtime, graphics or whole-Play transaction ordering are W08 scope. Actual launch and server join require the signed candidate and owner approval.

## Constraints

The production Play handler runs runtime, graphics and client preparation before the pack phase. Zero target writes on a W07 rejection applies to the pack phase, including its profile and backups. Record that boundary and the handoff for W08. Candidate qualification must reconcile runtime-signed profile preimages/final hashes with the W07 activation bytes, actual native full-index enumeration and per-slot filename, size and CRC32 from the approved server export. No synthetic result overrides the selected candidate's signed profile or establishes a runtime remap. Compare source, file ID, size and digest without following redirected or hard-linked paths. Keep W04 expiry, minimum-version, replay, cache-admission and W05 protected-conflict guarantees.

## Dependencies

- Launcher commit: abe4ff076bffa3751567d9e2cc8a1f8bbcb00a60
- Required tools: git, pwsh, node, npm.cmd
- W03 fixture and its recorded A1 boundary, W04 trust and cache admission, W05 bounded acquisition, the W07 signed-digest and measured full-slot baseline probes and explicit owner approval of this revision.
