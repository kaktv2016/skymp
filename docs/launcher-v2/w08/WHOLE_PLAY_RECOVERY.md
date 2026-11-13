# Launcher V2 W08 whole-Play recovery

**AUTO_VERIFIED for isolated fixtures** on Launcher `aa80cba236b4be98c138ac9e006c531b92e19907` with W07 parent `cba14ee36686bcacc960b3a3671d9e04cd7a32d7`. Owner approval `f287a58d9e19ce79f379fbe57c2529032d4fa443` pins revision 1 to `b296d57f93bd5e87d1885ac8d31f0053bfffc2c6`. [Approved specification](../../ai/milestones/launcher-v2-w08-whole-play-recovery/SPEC.md) · [Acceptance](../../ai/milestones/launcher-v2-w08-whole-play-recovery/ACCEPTANCE.md)

## Normal Play and recovery

| Writer | Authority and outputs | Recovery disposition |
|---|---|---|
| Runtime and profile | The signed Steam runtime policy supplies exact core files, Creation isolation and the final `plugins.txt` and `loadorder.txt` images. | Runtime stages and verifies every changed image. It retains exact originals, including paid Creation files temporarily removed from the profile. |
| Legacy graphics | The manifest proposes member names and graphics activation. The signed runtime inventory authorizes exact target bytes. The activation output must equal the signed profile bytes. | Extract named verified members to Launcher staging, then pass them to the same journal. Normal Play preserves the player's `SkyrimPrefs.ini` bytes or absence. |
| Original-source graphics | The existing pinned recipe authenticates the source and exact output identity. | Stage verified outputs and leave standalone legacy recovery records in place. Normal Play refuses a pending legacy graphics operation. |
| Pinned client | The reviewed source pin identifies the exact accepted prior and replacement SkyMP client bytes. | Stage the exact replacement for the same journal. Unknown originals are refused. |
| Signed pack | W04/W05 admission and verified acquisition plus the W07 shared-plugin profile. | Keep one admitted release through final installed verification. Pack planning can stage payloads and refuses profile edits that disagree with the exact signed images. |

The transaction verifies preimages, capacity and selected game/profile ownership before writes. It verifies final images and performs the pinned local scan before publishing Ready. The cold-to-warm fixture verifies one runtime acquisition, original preferences, unchanged warm target hashes and file IDs, an inert spawn, and original runtime/profile bytes after restart Restore. Tests interrupt each writer, refuse final drift with zero spawn, reject unavailable or corrupt recovery evidence before mutation, and preserve external files. The shared-profile tests cover a second installation after restart and concurrent in-process standalone operations.

Restore validates the complete journal, original images and available space before changing targets. It remains usable with expired or revoked forward authority and after the app restarts. The offline handler refresh reads local state. The tests also cover a valid legacy schema-1 journal, a partial authenticated sibling, an unowned file in a directory created by Play, and an interrupted terminal journal write. The restart controls in the renderer are W09 scope.

## Gates and preservation

Gate A bound the approved scope, clean W07 parent and locked offline dependencies. Three W07 baseline probes reproduced preferences mutation outside the runtime journal and exact profile-after-image conflicts. Gate B passed 260/260 and typecheck. Gate C passed 621/621 including the disposable NSIS upgrade. The first Gate C run passed 620/621 and failed only at the NSIS handoff. The unchanged source and checks passed with a shorter disposable TEMP path. The modeled handoff executable path fell from 291 to 228 characters. The original failure and retry receipts are retained.

Independent Gate D passed after checking exact source and receipt identities, writer and recovery fences, both Gate C runs and preservation. The production build retained the reviewed public trust pins, with the package allowlist limited to `dist/**`, `assets/**` and `package.json`. The original Launcher WIP, nine prior worktrees and two inert inputs matched intake. Context Manager checkpoint `handoff-e4353bca139c088d0f5a21a7a4061d93655f7b4c` indexes the exact gates, test logs and independent review.

## Candidate boundary

The interruption model covers injected faults around writes, a staged sibling and recovered partial copies. A process exit before a newly created empty reservation or directory has a durable identity can require ownership review. The Launcher preserves unproven paths. Cold candidate scale still needs measured time, allocation and retained bytes per volume. The fixture covers a small signed ZIP and journal. It does not establish throughput for the thousands of entries in the historical runtime inventory.

A candidate needs matching fresh runtime/profile, signed pack and graphics provenance, authorized Authenticode and private updater evidence, and SKSE/client/native plus normal-player server 7777 pairing. W09 addresses the Restore control after restart. [P0 pilot readiness](../P0_PILOT_READINESS.md)
