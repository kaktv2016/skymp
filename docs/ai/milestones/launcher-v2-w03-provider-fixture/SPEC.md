# Launcher V2 W03 — isolated provider qualification

Milestone: launcher-v2-w03-provider-fixture
Revision: 1

## Goals

Prove the selected P0 player's Detect, Prepare and Verify provider behavior using an isolated fixture. Advance the W03 dependency for W07 while the private signed candidate and normal-player server pairing are pending.

## Requirements

1. Exercise canonical selected-root and Steam App ID/language/version validation from disposable library and ACF fixtures. Reject wrong or ambiguous targets before preparing files.
2. Exercise two compatible warm Prepare cycles and fully verified staged reuse through the real preparation service. Count helper invocations, new QR challenges, payload requests, target writes and backup generations. Expect zero acquisition activity and zero unnecessary writes.
3. For cold preparation, inject an inert helper and three synthetic pinned depot/manifest inputs. Record one aligned invocation, one synthetic QR challenge and exact verified bytes before Ready. Exercise partial reuse, disconnect/cancellation and bounded retry. Preserve originals, Restore inputs and retained raw bytes.
4. Distinguish the authenticated bundled fallback on HTTP 404 from other HTTP errors, invalid/expired metadata and conflicting policy. Use synthetic trust and redacted counters. Exercise the UI/IPC status and cancellation contract through a test-only adapter where the fixture can prove isolation. Record any boundary the harness cannot cover.

## Scope

Launcher tests and test-only harness files in a clean isolated worktree. SkyMP records scoped acceptance and private receipts. Use existing runtime preparation, depot and transaction logic from the pin. Exercise only short disposable roots, fixed fixtures and loopback if needed.

## Exclusions

Production Launcher source, Steam account or game activity, live cache/config, real QR or credentials, real downloads, signer/update channel changes, server launch, deployment, push, production publication and owner gameplay.

## Constraints

Reuse the existing signed metadata and target guards. The test-only path must be absent from production packaging and must refuse real roots. Do not weaken full gates, ownership, retention, Restore or trust. The result is isolated evidence. The exact signed candidate still needs its own cold/warm and owner validation.

## Dependencies

- Launcher commit: 9470780384bad7de2957b0c5acc634d194b100c9
- Required tools: git, pwsh, node, npm.cmd
- Accepted W00/W01 profile decisions, Restore Preflight and Depot Retention baseline receipts, and owner approval of this revision.
