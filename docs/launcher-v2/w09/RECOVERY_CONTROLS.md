# Launcher V2 W09 recovery controls

**AUTO_VERIFIED for isolated fixtures** on Launcher `3d1bf013981ec728810f6263207874f3da37fda4` with W08 baseline `aa80cba236b4be98c138ac9e006c531b92e19907`. Owner approval `ae64a28a4dcef9ee8fb6317bca6112475dd4a0be` pins revision 1 to `9bee20425f9ca3c16cb39043a802b2e1d838080e`. [Approved specification](../../ai/milestones/launcher-v2-w09-recovery-controls/SPEC.md) · [Acceptance](../../ai/milestones/launcher-v2-w09-recovery-controls/ACCEPTANCE.md)

## Selected installation

The W08 baseline reproduced missing Restore state after restart and after a Play failure that followed a target write. W09 refreshes the selected installation's authenticated recovery metadata at startup, on selection and after runtime operations. It clears the prior selection before publishing the next one. Recovery status reads the bounded local registry, validates the journal and root identities, and leaves the journal and target bytes intact.

Restore stays available for a recoverable selected installation when verification is stalled or unavailable. A shared profile owned by another installation directs the player to the original folder. Unsafe metadata leaves Restore disabled. Conflict refusal preserves the external file and tells the player to review it. Offline Restore continues to use W08 preflight and recovery.

## Fixture evidence

The three registry tests cover local reads, authenticated malformed records and stale selection results. Electron exercises the production main IPC handlers, the production preload and the built renderer with inert Steam discovery, runtime and pack providers, and an inert launch. It covers Discover, Verify, Prepare, cancellation, pre-Apply refusal, post-write failure, restart, selected-target Restore, conflict refusal and a successful Play with offline Restore. The fixture renderer and preload bytes match the production build. The production build audit verifies both reviewed public trust pins and the package file allowlist.

The first full regression run passed 623 of 624 tests. The disposable NSIS installer could not start because Electron could not resolve Documents, and the run overlapped a source repair. The NSIS test now pins both installed versions to a Documents directory under its own temporary root. Both receipts are retained.

The final clean run passed 624 of 624 tests, including the disposable NSIS upgrade. Independent review passed on the same commit. Original Launcher WIP, ten prior worktrees and two inert inputs matched intake. Context Manager checkpoint `handoff-37e81ecce6b5f9612d1f0ae90eb445d6ed9fc47c` indexes Gates A–D and the preservation receipts.

## Candidate boundary

W14 still needs a sealed signed Windows x64 installer and updater envelope, an approved Authenticode publisher and private updater channel, and fresh signed runtime and pack inputs with exact graphics and profile provenance. It also needs the matching SKSE, SkyMP client, native and normal-player 7777 server set. Qualify cold Steam and recovery behavior, measure per-volume peaks and retained bytes, and repeat the packaged UI journey against that exact candidate before the owner Play, join and reconnect checks. [P0 pilot readiness](../P0_PILOT_READINESS.md)
