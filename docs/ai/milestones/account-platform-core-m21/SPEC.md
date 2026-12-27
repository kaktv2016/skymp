# M2.1 — Frostveil Account Core Specification

Milestone: account-platform-core-m21
Revision: 1

## Goals

Implement the foundational **Account Core** of the Independent Frostveil Account Platform inside a new, logically separate modular monolith workspace (`frostveil-platform/`, `Node.js 24.11.1` + `TypeScript 5.x` strict + `Fastify 5` + `PostgreSQL 17` + `Prisma 7` via `@prisma/adapter-pg` + `@node-rs/argon2`), strictly honoring the accepted `M2.0` (`account-platform-arch-m20` rev 1) contracts under `skymp/docs/ai/platform-m20/`.

`M2.1` delivers permanent `Account UUID` and `Character UUID` identity, `skymp_profile_id_seq` namespace isolation (`1..9999` reserved for legacy migration; fresh characters start at `10000`), first-party registration, email verification, Argon2id login/logout, password reset with full session revocation, opaque access token + rotating refresh token session management with `token_family_id` reuse detection, least-privilege PostgreSQL role lockdown (`frostveil_migrator`, `frostveil_app`, `frostveil_readonly`), and tamper-evident append-only `audit_events` SHA-256 hash chaining — all tested against an isolated local Docker PostgreSQL `17` database with **zero edits to SkyMP runtime, C++ `scam_native.node`, world/economy/NPC data, or Launcher `v0.2.0` (`66c17321`)**.

## Requirements

1. **Modular Monolith Bootstrap & Local PostgreSQL `17` Harness (`M21-R1`):**
   - Initialize `frostveil-platform/` at the workspace root (`c:\Users\basba\OneDrive\Desktop\skyrim-rp\frostveil-platform`) with strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), Fastify `5.x`, Zod (`fastify-type-provider-zod`), `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/cookie`, `@fastify/cors`, and Prisma `7.x` (`@prisma/adapter-pg` + `pg`).
   - Provide an isolated `docker-compose.local.yml` running `postgres:17-alpine` strictly on loopback `127.0.0.1:5432` (never `0.0.0.0`) with dedicated local dev/test databases (`frostveil_platform_dev`, `frostveil_platform_test`) and zero paid cloud provisioning.
   - Implement `GET /v1/health/live` and `GET /v1/health/ready` (verifying PostgreSQL connectivity with zero secret/version leakage) and `RFC 9457` `application/problem+json` error formatting with `requestId` and zero stack trace or token leakage.

2. **Full `M2.0` Prisma 7 Schema, Companion DDL & Least-Privilege Roles (`M21-R2`):**
   - Deploy the exact `20`-model schema from `skymp/docs/ai/platform-m20/schema.draft.prisma` plus the full companion SQL DDL from `PRISMA_SCHEMA_SPEC.md`:
     - `CITEXT` extension for case-insensitive `email` and `username`.
     - `skymp_profile_id_seq` starting at **`10000`** (`MAXVALUE 2147483647 NO CYCLE`) and `CHECK` constraints separating legacy `1..9999` (`migrated_from_legacy = true`) from fresh `>= 10000` (`migrated_from_legacy = false`).
     - All partial unique indexes (`uq_external_identities_active_provider_user`, `uq_characters_active_account_slot`, `uq_account_roles_active_grant`, `uq_game_sessions_active_character`, `uq_game_sessions_active_account`) and hot-path indexes.
     - Deterministic `roles` seed (`owner=100`, `admin=80`, `moderator=60`, `helper=40`, `player=10`).
     - Least-privilege PostgreSQL bootstrap roles: `frostveil_migrator` (DDL), `frostveil_app` (`SELECT`/`INSERT`/`UPDATE`/`DELETE` on operational tables, **`SELECT` ONLY on `roles`**, **`INSERT, SELECT` ONLY on `audit_events`** with `UPDATE`/`DELETE`/`TRUNCATE` explicitly revoked), and `frostveil_readonly` (`SELECT` only).

3. **First-Party Account Lifecycle & Argon2id Security (`M21-R3`):**
   - Implement `accounts` module routes per `OPENAPI_V1_SPEC.yaml`:
     - `POST /v1/auth/register`: Zod-validated (`additionalProperties: false`, password `12..128` chars), `@node-rs/argon2` (`Argon2id`, `v=19`, `p=1`, OWASP floor `m >= 19456 KiB, t >= 2` benchmarked to `100–300 ms` on host), assigns `UUIDv7` `accountId`, default `WHITELIST_PENDING` status + `player` role, issues hashed 24h single-use `email_verifications` token via pluggable `EmailTransport` (deterministic in-memory/console dev transport — zero external SMTP credentials required in `M2.1`).
     - `POST /v1/auth/verify-email`: atomic single-use token consume in POST body setting `accounts.email_verified_at`.
     - `POST /v1/auth/login`: generic failure response (`401 INVALID_CREDENTIALS`) preventing account/email enumeration, timing-safe dummy Argon2id verify for unknown accounts, per-IP + per-identifier rate limiting & lockout tracking (`failed_login_count`, `locked_until`), rejects `BANNED`/`SUSPENDED`/`DELETED` accounts, emits `LOGIN_SUCCESS` / `LOGIN_FAILED` audit events.
     - `POST /v1/auth/password-reset/request` (generic `202`, 30m single-use hashed token) and `POST /v1/auth/password-reset/confirm` (atomically updates Argon2id hash, revokes ALL `auth_sessions` and `game_sessions`, retains Staff MFA credentials untouched, logs `PASSWORD_RESET_COMPLETED`).
     - `POST /v1/auth/reauth`: refreshes `last_reauth_at` (`15m` window) after verified password check.
     - Account soft-delete/anonymization service method (`DELETED` scrubs `email`, `username`, `password_hash` while preserving UUID FK integrity in `audit_events`).

4. **Opaque Access Token & Rotating Refresh Token Sessions (`M21-R4`):**
   - Implement `sessions` module routes per `OPENAPI_V1_SPEC.yaml`:
     - Issue opaque access tokens (`fv_at_...`, `15m` TTL, stored strictly as keyed HMAC-SHA256 digest in `auth_sessions.access_token_hash`) and rotating opaque refresh tokens (`fv_rt_...`, `30d` sliding / `90d` absolute cap, stored strictly as keyed HMAC-SHA256 digest in `auth_sessions.refresh_token_hash`).
     - `POST /v1/auth/refresh`: atomically **inserts a new `auth_sessions` row** in the same `token_family_id` and marks the prior row `rotated_at = NOW()`. Presenting any previously rotated refresh hash immediately revokes the ENTIRE `token_family_id` (`REFRESH_REUSE_DETECTED`) and emits a `HIGH` `audit_events` row.
     - `POST /v1/auth/logout`, `GET /v1/sessions` (returns active non-rotated, non-revoked leaves only), `DELETE /v1/sessions/:sessionId` (ownership enforced, revokes whole `token_family_id`), and `POST /v1/sessions/revoke-others`.
     - Strict `X-CSRF-Token` + `Origin` validation when `CookieAuth` is used on state-changing routes.

5. **Character Registry & Legacy Namespace Isolation (`M21-R5`):**
   - Implement `characters` module routes: `GET /v1/characters` and `POST /v1/characters`.
   - Enforce strict ownership (`accountId`), Alpha `1`-active-slot default cap (configurable), and allocate `skympProfileId` exclusively from `skymp_profile_id_seq` (`>= 10000`, `migrated_from_legacy = false`). Reject any client attempt to supply `skympProfileId` (`additionalProperties: false`).

6. **Tamper-Evident Append-Only `audit_events` Engine (`M21-R6`):**
   - Implement `audit` module writer running under `frostveil_app`: acquires `pg_advisory_xact_lock`, pre-fetches `id = nextval('audit_events_id_seq')`, pins `occurred_at = NOW()`, reads previous `entry_hash`, computes `SHA-256` chain hash including `actor_role` and `ip_prefix`, and inserts a single row (zero `UPDATE`).
   - Implement an automated chain verifier (`verifyAuditChain()`) proving continuous hash-chain integrity across all recorded security events (`ACCOUNT_REGISTERED`, `EMAIL_VERIFIED`, `LOGIN_SUCCESS`, `LOGIN_FAILED`, `REFRESH_REUSE_DETECTED`, `PASSWORD_RESET_COMPLETED`, `SESSION_REVOKED`, `CHARACTER_CREATED`).

## Scope

- Create new `frostveil-platform/` modular monolith workspace (`package.json`, `tsconfig.json`, `prisma/`, `docker-compose.local.yml`, `src/config/`, `src/db/`, `src/modules/{accounts,sessions,characters,audit}/`, `src/http/`, `tests/`).
- Implement full automated unit + real local PostgreSQL `17` integration test suites covering `M21-R1`–`M21-R6`, plus an Argon2id Windows Node `24.11.1` calibration benchmark.
- Update governance records under `skymp/docs/ai/` upon closeout.

## Exclusions

- **NO `M2.2` External Identity / OAuth 2.1 PKCE / MFA Implementation:** Discord OAuth2, Steam OpenID, TOTP, WebAuthn, and Launcher PKCE endpoints belong strictly to `M2.2`.
- **NO `M2.3` Launcher Edits:** `skyrim-rp-launcher/` (`v0.2.0` `66c17321` & `M0` workflows `11e1d4f`) stays **100% untouched**.
- **NO `M2.4` / `M2.5` SkyMP Edits:** Zero edits to `skymp/skymp5-server/`, `skymp/skymp5-client/`, `skymp/rp-gamemode/`, `skymp/blueprint-editor/`, `scam_native.node`, or `skymp/build/dist/server/` (`rp-world`, `rp-economy`, `rp-npcs`, `rp-npc-presets`, `rp-blueprints`).
- **NO `M2.6` / `M2.7` Web Portals:** Next.js Player Portal and Staff Dashboard stay deferred to `M2.6`/`M2.7`.
- **NO Cloud Provisioning / Public Exposure:** Local `127.0.0.1` PostgreSQL and Fastify loopback binding only; zero external hosting or domain purchases.
- **NO New SkyMP Game Server.**

## Constraints

- **NO NEW SKYMP GAME SERVER** and **NO REBUILD OF ACCEPTED SYSTEMS**.
- **Zero Plaintext Secrets:** Never store plaintext passwords or tokens in PostgreSQL; never log passwords, tokens, peppers, or DB URLs in stdout/stderr/tests/docs.
- **Strict Modular Boundaries:** Keep `accounts`, `sessions`, `characters`, and `audit` decoupled behind typed interfaces so `M2.2`–`M2.5` plug in cleanly without refactors.
- **Honest Evidence Taxonomy:** `M2.1` automated proofs are `AUTO_VERIFIED` only; `M1-B` remains `DEFERRED`, `0xC0000005` remains `BLOCKED`, `PUBLIC_RELEASE_READY: false`, `CLOSED_ALPHA_READY: false`.

## Dependencies

- Launcher commit: none
- Required tools: git, node, npm, docker, powershell

Prerequisite verified on `2026-12-24`:
- `M2.0` (`account-platform-arch-m20` rev 1) closed as **`OWNER_ACCEPTED`** (`skymp/docs/ai/platform-m20/` Gate D `PASS`).
- Workspace runtime: `Node.js v24.11.1`, `npm 11.6.2`, `Docker 29.9.2` (Owner starts Docker Desktop engine before `M2.1` Gate A database startup so `postgres:17-alpine` runs cleanly on `127.0.0.1:5432`).
- Existing `skymp` (`dev/npc-activation-g241d`) and `skyrim-rp-launcher` (`src/main/` @ `66c17321`) remain clean and untouched.

## Risk Register

| Risk ID | Risk Description | Severity | Mitigation |
|---|---|---|---|
| `M21-RK1` | Docker Desktop daemon not running on Windows host | Medium | Verify `docker info` in Gate A before migration; provide clear one-step prompt if Owner needs to launch Docker Desktop. |
| `M21-RK2` | Prisma 7 driver-adapter (`@prisma/adapter-pg`) or `CITEXT` DDL friction | Medium | Pin Prisma `7.x` + `@prisma/adapter-pg` + `pg` and execute explicit SQL migration for `CITEXT`, `skymp_profile_id_seq`, partial indexes, and role grants. |
| `M21-RK3` | `@node-rs/argon2` timing or concurrency memory pressure on Windows | Medium | Benchmark exact `m`/`t`/`p=1` parameters in `M2.1` targeting `100–300 ms` with strict rate-limiting. |
| `M21-RK4` | Refresh rotation updating rows in place instead of preserving history | High | Enforce insert-new-row + `rotated_at` marking and verify `token_family_id` revocation via dedicated automated reuse test. |
| `M21-RK5` | Application runtime accidentally connecting as `frostveil_migrator` (superuser/DDL) | High | Separate `DATABASE_MIGRATION_URL` vs `DATABASE_URL` (`frostveil_app`) and run negative SQL privilege tests proving `frostveil_app` cannot `UPDATE`/`DELETE` `audit_events` or mutate `roles`. |

## References

- Accepted `M2.0` Specification Package (`skymp/docs/ai/platform-m20/`): `ARCHITECTURE_AND_STACK_ADR.md`, `PRISMA_SCHEMA_SPEC.md`, `schema.draft.prisma`, `OPENAPI_V1_SPEC.yaml`, `THREAT_MODEL_AND_KEY_MGMT.md`, `M2_ROLLOUT_AND_DEPENDENCY_MAP.md`.
- Binding Owner Decisions: `FROSTVEIL_APPROVED_OWNER_DECISIONS.md` (`D2`).
