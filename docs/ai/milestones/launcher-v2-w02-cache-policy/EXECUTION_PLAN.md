# Launcher V2 W02 — Cache policy execution plan

Milestone: launcher-v2-w02-cache-policy
Revision: 1

## Strategy

After approval, load the pinned documents and initialize or resume Context Manager. Keep the first proof offline and fixture-only. Test the policy decisions independently of the provider and disk. Hand off any production integration as its own scope after the accounting and ownership evidence contract is reviewed.

## Tasks

1. Run Gate A at the clean source pin. Preserve the W02 execution checkout and original Launcher WIP. Trace `src/main/runtime/service.ts`, `depot.ts`, `transaction.ts` and `src/main/installer/metadata.ts` to identify acquisition inputs, existing free-space checks, cache paths, recovery and authenticated write boundaries.
2. Build a fixture table for a single shared volume and split volumes, repeated identities, in-flight reservations, partial and unowned cache, unavailable allocation/free space, and exact/over cap. Exercise the budget inequalities from SPEC.md. Show that a denied new acquisition contributes no projected reclaim and leaves original fixture data unchanged.
3. Define fixture records for the three signed depot identities, authenticated new operation ownership evidence, verified shared/legacy reuse, crashes and tampering. Exercise lifecycle review with a fixed clock, including expired, protected and unknown cases. Record schema and decision outputs. Keep production metadata and deletion code out of the patch.
4. Capture focused and full results, independent Gate D and WIP fingerprints. Record the exact measurement and authorization inputs required to move from the fixture policy to real admission, retention and W06 cleanup.

## Skills

Use `frostveil-feature` and `frostveil-context-manager`. Reuse existing fixture and hashing helpers. Keep focused policy tests deterministic and record synthetic assumptions separately from observed capacity.

## Subagent assignments

Main owns the pin, integration and handoff. If delegated, Engineer owns only the fixture file under Launcher `tests/`. QA and Reviewer read the policy and fixture evidence for accounting, ownership, recovery and no-delete boundaries. Use generic role instructions if needed. Children have no deploy, publish, approve or push authority.

## Quality gates

- A. Handoff load, clean source pin and fixture inputs. Record Launcher WIP and evidence worktree fingerprints.
- B. Run the focused fixture, Launcher `npm.cmd run typecheck` and `git diff --check`.
- C. Run Launcher `npm.cmd test` using the existing inert fixture inputs at their verified hashes. Record results and confirm there is no production source diff.
- D. Independent review of quota and free-space arithmetic, deduplication, incomplete inputs, replay/tamper/interruption, lifecycle boundaries and evidence classification.
- E/F/G. Native, delivery and owner gates apply to a later separately authorized exact candidate.
