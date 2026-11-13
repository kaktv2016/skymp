# Launcher V2 W09 — recovery controls execution

Milestone: launcher-v2-w09-recovery-controls
Revision: 1

## Strategy

Read selected recovery state through existing local trust and publish it with the currently selected target. Keep the W08 writer and recovery entry points authoritative. Test the real UI-to-main path with inert dependencies.

## Tasks

1. Load the approval and exact W08 source in an isolated worktree. Run Gate A and capture the baseline restart, post-Apply and target-switch observations.
2. Prove RED through the runtime service and rendered control. Bind selected target identity and authenticated journal state, then refresh after selection and terminal operations. Make a late old-target result unable to replace current state.
3. Map observed recovery states and errors to usable UI actions. Maintain main process sender authorization, existing cache and ownership guards, and offline Restore behavior.
4. Exercise real main handlers, preload and renderer with inert inputs. Check startup and selection with a stalled or failed metadata provider, active and interrupted journals, malformed authenticated or mismatched records, cancel and late events, pre/post-Apply refusal, exact Restore and inert Play. Verify the production build excludes fixtures.
5. Run exact focused and full regressions plus independent review, update acceptance and Context Manager, and bind remaining candidate requirements for W14.

## Skills

Use Frostveil Feature and Frostveil Context Manager. Reuse existing runtime and packaged Electron fixtures.

## Subagent assignments

Main owns evidence and integration. A bounded engineer owns runtime/main state and renderer changes, QA owns disjoint test files, and a fresh reviewer independently checks the integrated diff and gate receipts.

## Quality gates

- Gate A verifies the exact source, isolated roots, pinned dependencies and baseline evidence.
- Gate B covers RED/GREEN service and UI controls, IPC, and refusal and recovery scenarios.
- Gate C runs full Launcher regression and validates the production package boundary.
- Gate D independently checks target/race handling, restore availability and refusal, trust separation and evidence.
