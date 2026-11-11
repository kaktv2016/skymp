# Launcher V2 W05 — download recovery execution

Milestone: launcher-v2-w05-download-recovery
Revision: 1

## Strategy

Extend PackageDownloader at the existing authenticated checkpoint boundary. Preserve protected cache conflicts and reuse the same signed package and caller path.

## Tasks

1. Load the approved pin, isolate the Launcher worktree, run Gate A, verify locked offline dependencies, fingerprint owner WIP and prior worktrees, and reproduce the focused download baseline.
2. Add failing loopback cases for the bounded 416 restart and same-payload contention. Exercise cancellation after response headers, interruption between checkpoint and truncation, corrupt legacy cache and unsafe references. Use distinct signed references to the same final SHA-256 in the contention fixture. Use stable signed package bytes and request counters.
3. Implement the bounded restart, streamed prefix verification and conflict reporting. Verify available attempt budget and independent read/write ordering. Preserve existing callers and signed size and digest checks.
4. Run a pack repair fixture through the real consumer. Record transfer requests, exact installed bytes, skipped files, protected cache identities, and representative fixture memory and temporary disk use.
5. Run focused and full regression, independent review, preservation and Context Manager closeout. Record candidate volume peaks and integrated W07/W08 inputs as open evidence.

## Skills

Use Frostveil Feature and Frostveil Context Manager. Exercise downloader state and filesystem recovery in disposable roots.

## Subagent assignments

Main owns the pin, evidence, integration and handoff. A bounded engineer owns the downloader and test scope. Independent QA and review check recovery, safety, evidence and coverage.

## Quality gates

- A verifies source, offline dependencies, inert fixtures and preservation.
- B runs the 416 and corruption probes, pack repair and contention fixtures, typecheck and diff checks.
- C runs full Launcher regression on the integrated commit and verifies source scope.
- D independently checks signed identity, retries, restart transitions, aliases, contention, bounded reads, resource evidence and protected recovery.
- Candidate-native, real signed artifacts and owner tests retain their own gates.
