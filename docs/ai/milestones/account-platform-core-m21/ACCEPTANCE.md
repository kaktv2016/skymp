# M2.1 — Frostveil Account Core Acceptance

Milestone: account-platform-core-m21
Revision: 1

## Machine criteria

- `M21-A1 (Clean Workspace & Local PostgreSQL 17 Isolation)`
  - `frostveil-platform/` builds (`npm run typecheck && npm run build`) cleanly on Node `24.11.1` with zero TypeScript errors.
  - `docker-compose.local.yml` binds PostgreSQL `17` strictly to `127.0.0.1:5432`; Fastify binds strictly to `127.0.0.1` in dev/test; `GET /v1/health/live` and `GET /v1/health/ready` return `200` with zero secret/version disclosure.
  - Zero edits to `skymp/skymp5-server/`, `skymp/skymp5-client/`, `skymp/rp-gamemode/`, `skymp/blueprint-editor/`, `skymp/build/dist/server/` (`rp-world`, `rp-economy`, `rp-npcs`, `rp-npc-presets`, `rp-blueprints`, `scam_native.node`), or `skyrim-rp-launcher/` (`src/main/` empty diff vs `66c17321`).

- `M21-A2 (Schema, Companion DDL & Least-Privilege DB Role Lockdown)`
  - All `20` Prisma models, `CITEXT` unique constraints, `skymp_profile_id_seq` (`START WITH 10000`), `CHECK` constraints (`1..9999` legacy vs `>= 10000` fresh), partial unique indexes, and static `roles` seed apply cleanly via Prisma migration on a fresh PostgreSQL `17` database.
  - Automated negative DB privilege tests running as `frostveil_app` prove:
    - `UPDATE audit_events ...` fails with PostgreSQL `permission denied`.
    - `DELETE FROM audit_events ...` fails with PostgreSQL `permission denied`.
    - `UPDATE roles ...` / `INSERT INTO roles ...` fails with PostgreSQL `permission denied`.

- `M21-A3 (First-Party Account Lifecycle, Argon2id & Generic Errors)`
  - Automated integration tests verify `register` -> `verify-email` -> `login` -> `reauth` -> `password-reset/request` -> `password-reset/confirm` -> soft-delete/anonymize (`DELETED` retains `audit_events` FK integrity).
  - `@node-rs/argon2` benchmark confirms `Argon2id` (`p=1`, `m >= 19456 KiB`) executes within `100–300 ms` on host and stores PHC hashes only.
  - Wrong password, unknown email, and unverified/locked responses return generic `RFC 9457` `ProblemDetails` (`401 INVALID_CREDENTIALS` / `202` on reset request) preventing account enumeration.
  - Password reset atomically revokes ALL active `auth_sessions` and `game_sessions` while preserving existing `mfa_credentials` rows.

- `M21-A4 (Opaque Access Tokens, Refresh Rotation & Family Reuse Revocation)`
  - Automated tests verify opaque Bearer access tokens (`fv_at_...`, `15m` TTL, stored hashed in `auth_sessions.access_token_hash`) authenticate protected endpoints and immediately fail after logout/revocation.
  - Refresh rotation inserts a new `auth_sessions` row and marks the prior row `rotated_at != NULL`; replaying the rotated refresh token immediately revokes the ENTIRE `token_family_id` (`REFRESH_REUSE_DETECTED`) and appends a `HIGH` `audit_events` entry.
  - `GET /v1/sessions`, `DELETE /v1/sessions/:sessionId`, and `POST /v1/sessions/revoke-others` enforce strict ownership (`404`/`403` cross-account) and `X-CSRF-Token` + `Origin` checks on `CookieAuth` mutations.

- `M21-A5 (Character Registry & Reserved Legacy Profile Namespace)`
  - `POST /v1/characters` allocates `skympProfileId >= 10000` (`migratedFromLegacy: false`), rejects client-supplied `skympProfileId` (`400`), enforces Alpha `1`-active-slot default cap (`409`), and enforces strict cross-account ownership on `GET /v1/characters`.
  - Direct DB test confirms inserting `migrated_from_legacy = false` with `skymp_profile_id = 1` is rejected by PostgreSQL `CHECK` constraint `chk_characters_legacy_namespace`.

- `M21-A6 (Tamper-Evident Audit Chain, Secret Hygiene & Gate D PASS)`
  - Concurrent audit writes under `pg_advisory_xact_lock` pass `verifyAuditChain()` with zero broken links, and mutating a row as `frostveil_migrator` in a test DB is deterministically detected by `verifyAuditChain()`.
  - Automated log/response sweep proves zero plaintext passwords, tokens (`fv_at_`, `fv_rt_`), peppers, or DB credentials appear in responses or logs.
  - Full test suite passes (`0` fail, `0` skip) and independent Gate D Security & Code Review returns **`PASS`** (`0` unresolved CRITICAL/HIGH/MEDIUM).

## Owner checks

- `M21-OC-01 (Proposal & Local Docker Approval)` — Owner approves `account-platform-core-m21` Revision 1 and confirms Docker Desktop is running on the Windows machine for local `postgres:17-alpine` (`127.0.0.1:5432`).
- `M21-OC-02 (Closeout Review)` — Owner reviews `M2.1` test receipts, Argon2id benchmark, DB privilege lockdown proof, and Gate D `PASS` report to accept `M2.1` (`OWNER_ACCEPTED`), unlocking `M2.2` (External Identities, OAuth 2.1 PKCE & MFA).

*(In-game Skyrim gameplay tests and Launcher UI tests are explicitly out of scope for `M2.1` and belong to `M2.3`/`M2.4`.)*

## Definition of Done

1. Owner approves `account-platform-core-m21` Revision 1 and `ACTIVE_MILESTONE.md` is pinned.
2. All machine criteria (`M21-A1`–`M21-A6`) pass on real local PostgreSQL `17` with retained receipts.
3. Independent Gate D security & code review returns `PASS` (`0` CRITICAL/HIGH/MEDIUM).
4. `skymp` runtime/data and `skyrim-rp-launcher` remain 100% untouched; `M1-B` stays `DEFERRED`, `0xC0000005` stays `BLOCKED`, `PUBLIC_RELEASE_READY: false`, `CLOSED_ALPHA_READY: false`.
5. Owner confirms `M2.1 = OWNER_ACCEPTED`.

## Rollback

Stop the local `frostveil-platform` dev process and optional `docker compose -f frostveil-platform/docker-compose.local.yml down -v`, remove or revert `frostveil-platform/`, and restore `skymp/docs/ai/ACTIVE_MILESTONE.md` to `account-platform-arch-m20` rev 1 `ACCEPTED`. Rollback touches zero SkyMP binaries, zero `rp-world`/`rp-economy`/`rp-npcs`/`rp-blueprints` files, and zero Launcher code/builds.
