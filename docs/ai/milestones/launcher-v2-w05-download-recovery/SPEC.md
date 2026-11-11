# Launcher V2 W05 — signed package download recovery

Milestone: launcher-v2-w05-download-recovery
Revision: 1

## Goals

Make the signed package download path recover from a safely restartable interrupted Range request and report an actionable integrity refusal for unowned cache corruption. Carry exact package verification and measured fixture resource bounds forward to the selected P0 profile.

## Requirements

1. When a resumed request with a valid authenticated incomplete prefix returns HTTP 416, permit one full request for the same signed asset if the unsatisfied Content-Range reports the exact signed length. Count the full request against the existing attempt limit. Keep the existing partial and its checkpoint until the full response headers pass the existing full-response checks. Verify the entire replacement stream against the signed size and SHA-256 before promotion.
2. Reject missing or inconsistent 416 length, a 416 on a full request and a repeated restart. Preserve the accepted checkpoint on a refused response, failed header validation or cancellation before the durable zero-prefix checkpoint, including cancellation immediately after accepted full-response headers. Preserve the existing authenticated prefix checks, full 200 fallback, 206, complete-partial promotion, bounded transient retry, and safe recovery after interruption.
3. Treat a corrupt hash-named final cache entry as a protected conflict. Preserve its bytes and file identity, refuse transport or promotion for that signed payload and prevent installation writes for the failed repair attempt, and report a recovery action tied to a verified independent cache or an approved ownership assessment. The existing partial metadata binds its own file identity, while replacement of a final object requires independent authenticated creator and recovery evidence. Keep journal, backup, unknown, redirected and hard-linked entries protected.
4. Hash resumed prefixes using bounded reads and retain the signed length cap. Keep a single writer for the canonical grant payload root and signed SHA-256 within the supported Launcher process. Exercise contention through separate downloader instances and distinct signed references that name the same final payload. Preserve installer transaction ordering and avoid taking a lease that the calling installer already holds. Recheck the final destination at promotion and preserve any observed conflicting identity. Record the remaining out-of-process publication race boundary.
5. Exercise the normal pack repair path with inert assets and the verified W04 trust contract. Show what downloads, cache promotion and destination verification write. Record fixture response counts, peak partial/promotion copies, memory bounds and volume measurement limits, and the exact remaining candidate measurements.

## Scope

Launcher source changes are limited to src/main/distribution/download.ts and src/main/files.ts only if the existing reader needs an additive bounded-prefix option. Tests and test-only tooling may change in the isolated worktree. SkyMP records acceptance and resource evidence. Use loopback or injected inert responses and disposable generated cache and game-shaped directories.

## Exclusions

Live game, Steam or Launcher cache access, depot and graphics downloads, deletion or replacement of existing corrupt cache objects, cache quota or TTL changes, ownership migration, trust root or update channel changes, release downloads, signing, push, production deployment and publication.

## Constraints

Reuse the signed PackageReference, grant and MetadataStore checks. Retain original asset identity and size/digest through every attempt. Refuse redirected paths, aliases, tampered metadata and unauthenticated resume claims. Preserve the existing guarded recovery of an empty partial created before its first checkpoint. A matching filename grants no write authority. Carry all retained bytes into measurement totals and give them zero cleanup credit.

## Dependencies

- Launcher commit: 8bdc3cddd638f127fc01c811898c81ca8e3bf598
- Required tools: git, pwsh, node, npm.cmd
- Accepted W02 fixture policy, W04 cache admission and trust evidence, W05 loopback readiness, and explicit owner approval of this revision.
