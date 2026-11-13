# Launcher V2 W09 — recovery controls for the P0 journey

Milestone: launcher-v2-w09-recovery-controls
Revision: 1

## Goals

Make Discover, Verify, Prepare/Repair, Play and Restore report the current state of the selected P0 profile, with a usable Restore control after relaunch and actionable refusal messages.

## Requirements

1. Use the exact selected installation and profile to read authenticated recovery status. Clear the prior selection's status before refreshing a new selection. Refresh on startup, selection and terminal Prepare/Play/Restore outcomes. Ignore late results and events from an old selection or operation.
2. Recovery status refresh reads the bounded local registry and does not create profile directories, trigger package trust or payload requests, complete interrupted work, or modify the authenticated journal. Use the Restore journal's complete shape and path validation so an authenticated malformed record cannot enable Restore. Distinguish absent, recoverable, foreign selection and unsafe or unreadable state without exposing private data. Show the selected target's Restore availability at startup and after selection even if ordinary Discover or Verify requests stall or fail. Keep the existing Restore authorization and offline path.
3. Use the existing UI actions and their main/preload IPC where possible. A cold refusal without a journal leaves Restore unavailable. A refusal after writes leaves the current recoverable target actionable. A different installation sharing the profile gets a concise instruction to select the original target. Expose Verify and Prepare/Repair outcomes and the next user action for conflict, unavailable evidence or cancellation. Play remains gated by the exact W08 transaction and verification.
4. Use a fixture with real main handler composition, production preload and built renderer. Exercise Discover, Verify, Prepare/Repair, Play and Restore with inert Steam discovery, signed fixture adapters, and an inert spawn. Verify app restart and select-away/select-back, stalled and failing metadata providers, cancel, post-apply failure, late results, protected conflict and a successful offline Restore. Keep scripted inputs and outputs under disposable roots. The test build must refuse unexpected production network requests.

## Scope

Launcher changes are limited to `src/main/runtime/service.ts`, `src/main/index.ts`, `src/main/session-state.ts`, `src/shared/runtime-contracts.ts`, the existing preload and shared Launcher IPC declarations if needed, `src/renderer/RuntimePanel.tsx` and `src/renderer/main.tsx`. A read-only journal validation accessor may be added to `src/main/runtime/transaction.ts` without changing W08 mutation behavior. Tests and test-only tooling can exercise built main/preload/renderer in isolated worktrees. SkyMP records evidence and workflow state.

## Exclusions

Actual Skyrim, Steam login or acquisition, real Launcher cache, native changes, gameplay, live endpoints, production signing, updater redesign, cleanup, deployment, push and publication. W08 ownership, trust, restore and Play mutation rules remain in force.

## Constraints

Target the approved Windows x64 Steam Skyrim English 1.6.1170.0 P0 profile. Fixture adapters must stay out of packaged production code and must preserve sender checks and renderer isolation. Map only scoped errors to user actions. Never send credentials, journal contents, or Steam QR data to diagnostics.

## Dependencies

- Launcher commit: aa80cba236b4be98c138ac9e006c531b92e19907
- Required tools: git, pwsh, node, npm.cmd
- W03 provider fixture evidence, W08 whole-Play recovery and exact baseline observations, local Electron and fixture inputs, and approval of this revision.
