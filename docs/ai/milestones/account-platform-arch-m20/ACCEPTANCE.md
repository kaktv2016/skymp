# M2.0 — Independent Frostveil Account Platform Architecture Acceptance

Milestone: account-platform-arch-m20
Revision: 1

## Machine criteria

- `M20-A1 (Handoff Contract & Strict Docs-Only Preservation)`
  - `skymp/scripts/ai/milestone-handoff.ps1` passes `ValidateDraft` / `Load` for `account-platform-arch-m20` Revision 1 with each handoff document `<= 64 KiB`.
  - `git diff --name-only` confirms **100% of `M2.0` changes are restricted to `skymp/docs/ai/`** — zero edits to `skymp/skymp5-server/`, `skymp/skymp5-client/`, `skymp/rp-gamemode/`, `skymp/blueprint-editor/`, `skymp/build/dist/server/` (including `scam_native.node`, `rp-world`, `rp-economy`, `rp-npcs`, `rp-npc-presets`, `rp-blueprints`), or `skyrim-rp-launcher/`.
  - No `frostveil-platform/` backend code, database, web portal, or cloud infrastructure is created during `M2.0`.

- `M20-A2 (Complete 17-Domain Architecture Package)`
  - All 7 specification deliverables (8 files) under `skymp/docs/ai/platform-m20/` exist (`ARCHITECTURE_AND_STACK_ADR.md`, `PRISMA_SCHEMA_SPEC.md`, `schema.draft.prisma`, `OPENAPI_V1_SPEC.yaml`, `GAME_ADMISSION_PROTOCOL_SPEC.md`, `THREAT_MODEL_AND_KEY_MGMT.md`, `LEGACY_MIGRATION_AND_DR_PLAN.md`, `M2_ROLLOUT_AND_DEPENDENCY_MAP.md`), covering `AR-01` through `AR-17` with zero `TBD`, `TODO`, or `PLACEHOLDER` markers.

- `M20-A3 (15-Point Deep-Audit Source Evidence Traceability)`
  - Every mandatory deep-audit item (`DA-01`–`DA-15`) cites exact verified repository file paths and line numbers (not assumptions from prior drafts), documents the proven behavior/risk, specifies the exact architectural mitigation, and maps to an automated verification test case in `M2.8`.

- `M20-A4 (PostgreSQL & Prisma 7 Data Model Invariants)`
  - `schema.draft.prisma` and `PRISMA_SCHEMA_SPEC.md` define all required models (`accounts`, `email_verifications`, `password_resets`, `external_identities`, `mfa_credentials`, `recovery_codes`, `oauth_auth_codes`, `auth_sessions`, `characters`, `game_tickets`, `game_sessions`, `roles`, `account_roles`, `whitelist_applications`, `moderation_actions`, `server_control_commands`, `audit_events`, `support_tickets`, `support_messages`, `ban_appeals`), including:
    - Reserved legacy `skymp_profile_id` range `1..9999` vs fresh sequence `>= 10000`.
    - Partial unique `ACTIVE` session indexes on `game_sessions` (`character_id` and Alpha `account_id`).
    - Dual-slot `current_resume_hash` / `previous_resume_hash` + `previous_grace_until` + `resume_acked_gen`.
    - Explicit PostgreSQL role DDL restricting `frostveil_app` to `INSERT, SELECT` on `audit_events` (zero `UPDATE`/`DELETE`) alongside SHA-256 hash chaining (`prev_hash`, `entry_hash`), honestly documented as tamper-evident rather than superuser-immune.

- `M20-A5 (Valid OpenAPI 3.1 Contract & Zero URL-Path Secrets)`
  - `OPENAPI_V1_SPEC.yaml` parses cleanly as valid YAML with an OpenAPI `3.1.x` root object, defines security schemes (`BearerAuth`, `CookieAuth`, `ServerHmacAuth`), specifies `Idempotency-Key` on `POST /v1/tickets/redeem`, uses `RFC 9457` Problem Details error schemas, and passes an automated assertion confirming **zero raw tickets, sessions, API keys, or secrets appear in URL path templates or query parameters** (except standard OAuth `code`/`state` redirect callback parameters).

- `M20-A6 (Two-Token + App-Layer Crypto & Reconnect Soundness)`
  - `GAME_ADMISSION_PROTOCOL_SPEC.md` specifies:
    - Ephemeral Launcher Ed25519 PoP keypair (`popPub` stored server-side; `popPriv` never persisted in DB and wiped on client read).
    - Server-authenticated `frostveilAuthChallenge` (Ed25519-signed `serverNonce` + ephemeral `X25519` pubkey verified against Launcher-pinned key) + `HKDF-SHA256` + `ChaCha20-Poly1305` encrypted auth/resume exchange using **100% synchronous pure-JS `@noble/*`** compatible with Skyrim Platform Main Menu ticks (`networkingService.ts:272-274`).
    - `180s` cold-launch ticket TTL (`120–300s` cap), `15s` idempotent `redeemAttemptId` lost-response recovery, `20s` unacked dual-slot resume rotation recovery with reuse-detection revocation, and non-reconnecting hard-denial handling (`reconnectSuppressed = true`).
    - Explicit honest boundary noting post-auth gameplay UDP traffic remains plaintext SLikeNet until a future native transport milestone (`M8`/`M9`).

- `M20-A7 (SkyMP Server, Client & Launcher Integration Contracts)`
  - File-by-file contracts explicitly remediate all verified source leaks (`login.ts:53,77,104,231,239`, `authService.ts:433`, `settings.ts:312` `server-settings-merged.json` exclusion), enforce 4-invariant slot-reuse checks (`isConnected`, `guid`, `ip`, `connectionSeq`), enforce per-profile single-flight lock + `setUserActor(oldUserId, 0)` before `ctx.svr.kick(oldUserId)` + guarded `Spawn.disconnect`, specify the outbound 5s control-plane heartbeat/outbox (`<= 5s` live kick/ban/role/mute sync + Studio termination on demotion), enforce `3000ms` timeout + circuit breaker + fail-closed `offlineMode` boot guard, and prove **`scam_native.node` (`e7a9da57...`) stays 100% untouched**.

- `M20-A8 (Legacy Migration & Coordinated Backup/Restore Runbook)`
  - `LEGACY_MIGRATION_AND_DR_PLAN.md` reconciles exact local inventory (`54` ChangeForms with `0.json` `profileId: 1`, `11` `rp-economy` journals, `65` NPCs, `25` presets, `45` blueprints), defines `legacy-migration-manifest.json` schema, prohibits auto-claiming legacy profiles, mandates pre-migration backup + `--dry-run` + idempotent DB apply + zero-mutation rollback on `rp-world`/`rp-economy`, and defines the coordinated PostgreSQL + SkyMP restore drill (`CA-INF-06`).

- `M20-A9 (Verified Dependency & Security Best-Practice Provenance)`
  - `ARCHITECTURE_AND_STACK_ADR.md` records dated official documentation references and selection rationales for `Fastify 5.x`, `PostgreSQL 17/18`, `Prisma 7.x` (`@prisma/adapter-pg` + `pg`), `Next.js 16.x` + `React 19` + `Tailwind v4`, `@node-rs/argon2` (OWASP Argon2id parameters), `otpauth` (replacing unmaintained `otplib`), `@simplewebauthn/server 14.x`, RFC 8252 / OAuth 2.1 loopback PKCE, and `@noble/*` v2.

- `M20-A10 (Secret Hygiene & Independent Gate D Review)`
  - Automated scan confirms zero private keys, live tokens, passwords, or secrets in any M2.0 file.
  - Independent read-only Gate D reviewer audits the complete `M2.0` package and issues `PASS` (`0` unresolved CRITICAL, HIGH, or MEDIUM findings).

## Owner checks

- `M20-OC-01 (Proposal Approval Gate)` — Owner reviews and approves `account-platform-arch-m20` Revision 1 (`SPEC.md`, `EXECUTION_PLAN.md`, `ACCEPTANCE.md`) before `M2.0` specification authoring begins.
- `M20-OC-02 (App-Layer Auth Crypto & Plaintext Gameplay Boundary)` — Owner confirms acceptance of the application-layer auth encryption + Ed25519 PoP design (`ZERO C++ engine edits`) and the honest boundary that post-auth gameplay UDP remains plaintext until post-Alpha (`M8`/`M9`).
- `M20-OC-03 (Cold-Launch TTL & Reconnect Policy)` — Owner confirms `180s` default ticket TTL (`120–300s` cap), volatile RAM-only `resumeToken`, `15s` idempotent redeem cache, `20s` unacked resume grace window, and atomic supersede-previous-session policy on simultaneous login.
- `M20-OC-04 (Stack & Dependency Decisions)` — Owner confirms the verified stack (`Node 24.11.1`, `Fastify 5`, `PostgreSQL 17/18`, `Prisma 7 + @prisma/adapter-pg`, `@node-rs/argon2`, `otpauth`, `@simplewebauthn/server 14`, `@noble/* 2`, `Next.js 16 + React 19 + Tailwind v4`) with local-only PostgreSQL dev/test harness (zero paid cloud provisioning).
- `M20-OC-05 (Legacy Profile Namespace & Migration Governance)` — Owner confirms reserving `skympProfileId` `1..9999` for explicit admin-manifest legacy migration (`skymp_profile_id_seq` starting at `10000`) with zero automatic claiming.
- `M20-OC-06 (M2-Alpha vs M2-Full Split & M2.1 Gate)` — Owner confirms the `M2-Alpha` (`M2.1`–`M2.5` + `M2.8-Alpha`) vs `M2-Full` (`M2.6`–`M2.7` + `M2.8-Full`) rollout split and confirms `M2.1` starts only under a separate approved `M2.1` milestone proposal.

*(In-game Skyrim gameplay checks and live deployment checks are explicitly out of scope for `M2.0` because `M2.0` produces specification artifacts only.)*

## Definition of Done

1. Owner approves `account-platform-arch-m20` Revision 1 and `ACTIVE_MILESTONE.md` is pinned per `MILESTONE_HANDOFF.md`.
2. All machine criteria (`M20-A1`–`M20-A10`) pass with retained verification receipts and `0` runtime/data/Launcher mutations.
3. Independent Gate D security and architecture review returns `PASS` with `0` unresolved CRITICAL/HIGH/MEDIUM findings.
4. Governance records (`PROJECT_STATE.md`, `ACCEPTANCE_MATRIX.md`, `ACTIVE_MILESTONE.md`) are updated honestly — preserving `M1-B` as `DEFERRED`, historical native `0xC0000005` as `BLOCKED`, `PUBLIC_RELEASE_READY: false`, `CLOSED_ALPHA_READY: false`, and M0 operational status tracked separately.
5. Context Manager checkpoint is saved and Owner confirms `M2.0` Acceptance (`OWNER_ACCEPTED`), unlocking `M2.1` Proposal drafting.

## Rollback

`M2.0` modifies **documentation and specification files under `skymp/docs/ai/` only**. Rollback consists exclusively of reverting the scoped `M2.0` documentation commits (`git revert <m20-commits>`) and restoring `skymp/docs/ai/ACTIVE_MILESTONE.md` to the prior closed pointer (`metadata-lifecycle-m0` rev 2 `ACCEPTED`). Rollback touches zero runtime binaries, zero `server-settings.json` files, zero Launcher code/builds, zero production metadata, and zero `rp-world`, `rp-economy`, `rp-npcs`, `rp-npc-presets`, or `rp-blueprints` data.
