# Launcher V2 W02 — Depot retention execution plan

Milestone: launcher-v2-w02-depot-retention
Revision: 1

## Strategy

After owner approval, load the exact handoff and open or resume the matching checkpoint. Start at the pinned Launcher source in a dedicated worktree. Write a focused regression through the normal prepare path, then remove the early cleanup invocation from that path for this candidate. Preserve the lower-level guard and all existing trust and Restore behavior.

## Tasks

1. Run Gate A and record the clean source pin, isolated checkout and preservation fingerprints. Trace `src/main/index.ts` Play through `RuntimePreparation.prepare`, including Apply, cleanup and final verification order.
2. Reuse fixture building blocks and inject inert acquisition, synthetic bytes for all three depot IDs and controlled final verification. Assert that raw identities survive both a successful call and a failure after Apply. Confirm the fixture detects the early call on baseline. Use a narrow test seam if required and keep production entrypoint validation.
3. Remove the early cleanup invocation in `RuntimePreparation.prepare` for the candidate. Preserve final version/cohort verification and the existing error paths. Check warm and staged reuse, original bytes via Restore, and a corrupt input refusal. Existing owned-copy cleanup remains separately tested at its lower-level entrypoint.
4. Run Gates B/C with the pinned inert sibling ESP/SWF fixtures. Record regression and independent Gate D review. Verify no unrelated checkout changes, then save the Context Manager boundary.

## Skills

Use `frostveil-feature`, `frostveil-context-manager` and fixture-first regression testing. Keep evidence of the initial failure and final passes.

## Subagent assignments

Main owns scope, Git, integration and evidence. If delegated, Engineer writes only the two scoped Launcher files. QA and Reviewer are read-only and verify the service entry point, signed/Restore behavior and protected data. Children do not push, deploy or authorize execution. Use the documented generic fallback when needed.

## Quality gates

- A. Run the handoff loader and `scripts/ai/preflight.ps1 -LauncherRoot <isolated Launcher checkout> -RequireClean` from SkyMP at intake.
- B. Launcher `npm.cmd run typecheck`, `npm.cmd run build`, focused fixture and `git diff --check`. Capture the expected baseline failure and passing focused run.
- C. Launcher `npm.cmd test`. Use the prior approved inert ESP/SWF fixture inputs and compare them to the recorded build hashes if the worktree layout requires a copy.
- D. Independent read of the actual diff, fixture path and regression results, including protected WIP and Restore state.
- E/F/G. Native, deploy and owner validation require the future candidate workflow and authorization.
