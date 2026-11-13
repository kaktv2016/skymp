# Launcher V2 W03-A1 Steam and runtime admission

Milestone: launcher-v2-w03-admission
Revision: 1

## Goals

Complete W03-A1 for the Windows x64 Steam English `1.6.1170.0` P0 profile. Require explicit selection when discovery has multiple distinct valid targets. Verify the executable version of the exact authorized image before Prepare or Play can write game or profile files.

## Requirements

1. Discover App `489830` from bounded Steam metadata. Validate original path chains and ACF provenance before counting or admitting a target. Deduplicate harmless spellings of one canonical identity and refuse junctions, symlinks and redirected paths. Automatically select only a unique valid target. For multiple candidates, keep settings unselected and show the existing folder selection action. A canonical explicit choice must still pass App ID, language, idle and path checks before mutation. Preserve a valid explicit selection when another library is present.
2. Before standalone Prepare or Whole Play can write game/profile files, create profile directories or publish a new Apply journal, read the version from the exact signed `SkyrimSE.exe` image the transaction will use. Probe the authenticated staged file when it will replace the current executable and the verified installed file when unchanged. Bind the version check to the signed size and SHA-256 and an unchanged file observation across the probe and at the journal and first-write fences. Missing, unreadable, unexpected version or changed file identity must refuse at that boundary.
3. Preserve final installed verification, signed acquisition, bounded retries, retained raw bytes and W08/W09 recovery. Keep a pending authenticated journal and offline Restore usable after refusal. Interrupted forward Apply in both journal schemas requires the original admitted policy, an authenticated matching transaction image and preflight before it can write. If proof is unavailable, preserve the journal and direct the player to Restore. An already interrupted Restore may complete under its existing recovery authorization and has its own test.

## Scope

Launcher discovery and selection, Windows file-version probing and runtime Prepare/Whole Play transaction entry points. Use existing status and settings contracts where practical. Isolated tests may extend the W03 provider and W09 Electron fixtures. SkyMP stores the scoped acceptance record and private receipts.

## Exclusions

Actual game, Steam authentication or downloads, real cache, public or private release signing, live endpoints, native and gameplay changes, deployment, cleanup, migration, publication and Stable promotion.

## Constraints

Use a clean isolated worktree. Preserve original Launcher WIP and existing profile and recovery contracts. Keep fixture controls out of production artifacts. Local or simulated PE version evidence remains separate from signed-candidate qualification.

## Dependencies

- Launcher commit: 3d1bf013981ec728810f6263207874f3da37fda4
- Required tools: git, pwsh, node, npm.cmd
- W03 provider fixture and W08/W09 recovery evidence. Owner approval of this exact source-change scope before implementation.
