# Launcher V2 W08 — whole-Play recovery

Milestone: launcher-v2-w08-whole-play-recovery
Revision: 1

## Goals

Make one supported Windows x64 Steam Skyrim SE English 1.6.1170.0 fixture profile recoverable across all Launcher writes required by normal Play. Keep W07's shared plugin contract and the existing authenticated runtime and distribution policies.

## Requirements

1. Inventory the normal Play call chain and record every game or player-profile writer in runtime preparation, legacy graphics enforcement, original-source graphics repair, pinned client repair and W07 pack repair. Use one pinned installation, profile, signed runtime policy and admitted pack for the attempt. Classify Launcher-owned staging, cache and recovery records separately from writes to the installation and player profile.
2. Before the first game or profile write, establish the bounded recovery plan for the attempt. Bind each affected canonical target, exact before and authorized after images or absence, any authenticated intermediate images, and ordered dependencies. Preflight required destination and recovery space with existing guards. Refuse unknown or conflicting writes and unverifiable legacy inputs before game or profile mutation. Reuse the existing authenticated journal and image store where compatible. Guard target identities, ownership, source bytes, concurrent writers and running game state at writes. Keep the original recoverable preimages through warm repair and retry. Plan any required directory creation before it happens. Restore may remove an empty directory proved to have been created by this attempt, with unknown entries or changed identity preserved.
3. Use the signed runtime's exact final `plugins.txt` and `loadorder.txt` byte sequences for the supported profile. Reconcile the runtime, graphics and pack plans before writes. Reject a different final byte sequence even when its plugin order is semantically equivalent. Preserve W07's exact installed-header and full-slot verification before Ready. Preserve the player's `SkyrimPrefs.ini` bytes or absence during normal Play. A required preference mutation needs separate owner scope with its own recovery policy.
4. Mark Play Ready only after the complete writer plan and exact final images verify. Bind the final scan and applicable mandatory pack checks to the same attempt. If an enabled check cannot use its pinned evidence, refuse before game or profile writes. On interruption or cancellation, retain enough authenticated evidence to resume safely or Restore the exact preimages, including removal of files added by the attempt. Initial and resumed Restore must validate conflicts across all affected files and authenticate each required preimage before any target or journal mutation. Restore must never complete an interrupted forward Apply as a precursor. Preserve external edits, the journal and preimages on refusal. Support valid legacy recovery records without accepting foreign or ambiguous state. The public Restore action and its post-restore status refresh must work after Launcher restart without fetching pack or graphics metadata, refreshing package trust or reacquiring payloads.
5. Exercise the unchanged W07 source and the orchestration actually used by the corrected normal Play and Restore handlers in isolated fixtures. Inject fixture roots and adapters while keeping all enabled writer stages in the tested path. Capture preferences preservation, byte-identical profile reconciliation, one bundle across the attempt, each writer's preflight and interruption behavior, final refusal with zero spawn, successful inert launch, warm no-op and restart recovery. Forward resume rechecks the pinned authority and refuses stale or revoked authorization. Journal-authenticated offline Restore remains available under those conditions. Keep the existing protections for unknown files, aliases, signed content, W02 storage preflight, W05 verified cache and W07 compatibility.

## Scope

Launcher changes are limited to Play and Restore wiring, including final checks and the post-restore status refresh under the existing IPC contract, in `src/main/index.ts`, `src/main/runtime/service.ts`, `src/main/runtime/transaction.ts`, `src/main/management/graphics-pack.ts`, `src/main/graphics-source-repair.ts`, `src/main/client-repair.ts`, `src/main/management/downloads.ts` and a narrowly scoped shared whole-Play plan module under `src/main/runtime/` if needed. Adjust test fixtures and test-only tooling in an isolated Launcher worktree. SkyMP holds the evidence, acceptance and workflow status. Reuse the existing profile policy, package trust and backup formats wherever possible.

## Exclusions

Actual Skyrim, Steam, real cache, gameplay, live servers, publication, deployment, push, production signing, trust-root or channel changes, storage cleanup, provider acquisition changes and W09 renderer or IPC feature work. Unverified input cohorts and any new preferences write policy need a separate approval.

## Constraints

Use generated installation, profile, Documents and cache directories with loopback or injected inert transport and a spawn spy. Keep direct graphics and Download Server Files behavior within its existing scope. Whole-Play decisions cover normal Play and its recovery. Concurrent or restarted standalone operations touching the same destinations must respect an active or interrupted transaction and fail before writing if they lack its authorization. Standalone operations without conflicting recovery state retain their existing behavior. Preserve shared plugin indices, the W07 release selection and distinct signed/runtime authorities. Do not derive ownership or final images from a post-write directory scan. Record recoverability after a partial write and bound claims to the tested interruption model.

## Dependencies

- Launcher commit: cba14ee36686bcacc960b3a3671d9e04cd7a32d7
- Required tools: git, pwsh, node, npm.cmd
- W02 Restore Preflight and recovery retention, W04 trust admission, W05 bounded signed acquisition, W07 exact pack order and its Gate C receipt, isolated writer overlap evidence, and approval of this revision.
