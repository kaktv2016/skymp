# M2.0 — PostgreSQL 17/18 & Prisma 7 Data Model Specification

- **Milestone:** `account-platform-arch-m20` (Revision 1, pinned at `8bfc47fc`)
- **Companion Schema File:** [`schema.draft.prisma`](./schema.draft.prisma)
- **Target Engine:** PostgreSQL `17` / `18` + Prisma ORM `7.x` (`@prisma/adapter-pg` + `pg`)
- **Status:** `SPEC_COMPLETE` (Zero live database provisioned during `M2.0`)

---

## 1. Core Database Conventions & Security Invariants

1. **UTC Timestamps Everywhere:** All timestamp columns use `TIMESTAMPTZ` (UTC). Application code compares timestamps exclusively via database `NOW()` or monotonic UTC clocks.
2. **Case-Insensitive Unique Identifiers:** `accounts.email`, `accounts.username`, and `email_verifications.email` use PostgreSQL `CITEXT` (enabled via `CREATE EXTENSION IF NOT EXISTS citext;`) combined with canonical lowercase/trimmed Zod input normalization.
3. **Zero Plaintext Secrets in Database:**
   - Passwords: `@node-rs/argon2` PHC string (`$argon2id$v=19$...`).
   - Session access tokens (`fv_at_`), refresh tokens (`fv_rt_`), email verification tokens, password reset tokens, OAuth auth codes, game tickets (`fv_tkt_`), and resume tokens (`fv_rsm_`): stored strictly as 64-char hex keyed `HMAC-SHA256` (or `SHA-256`) digests (`CHAR(64)`).
   - Recovery codes: stored as Argon2id or keyed HMAC-SHA256 digests (`code_hash`).
   - TOTP secrets: encrypted at rest with `AES-256-GCM` envelope encryption (`totp_secret_enc BYTEA` storing `iv || auth_tag || ciphertext`, versioned by `totp_key_id TEXT`).
   - **Opaque Access Token & Refresh-Rotation Row Semantics (`auth_sessions`):**
     - `auth_sessions` stores `access_token_hash` (`UNIQUE`, `15m` `access_expires_at`) alongside `refresh_token_hash` (`UNIQUE`, `30d` sliding / `90d` max `expires_at`) so opaque Bearer tokens validate in O(1) without JWT revocation gaps.
     - Refresh rotation MUST **insert a new `auth_sessions` row** inside the same `token_family_id` and mark the prior row `rotated_at = NOW()` (NEVER overwriting `refresh_token_hash` in place!), retaining rotated hashes so presenting any already-rotated hash triggers immediate family-wide revocation (`UPDATE auth_sessions SET revoked_at = NOW(), revoke_reason = 'REFRESH_REUSE_DETECTED' WHERE token_family_id = $1`).
     - `GET /v1/sessions` returns active leaves (`rotated_at IS NULL AND revoked_at IS NULL AND expires_at > NOW()`); `DELETE /v1/sessions/:id` revokes the entire `token_family_id`.
4. **Reserved Legacy `skymp_profile_id` Namespace (`1..9999` vs `>= 10000`):**
   - Legacy `rp-world` profiles (verified local `0.json` has `profileId: 1`) occupy `1..9999`.
   - New registrations draw from `skymp_profile_id_seq` starting at **`10000`** (`MAXVALUE 2147483647 NO CYCLE`), guaranteeing mathematically zero collision with existing `rp-world` and `rp-economy` data.
5. **Game Session Lifecycle (`ACTIVE <-> DISCONNECTED`) & Dual-Slot Resume State (`game_sessions`):**
   - Transient `CLIENT_DISCONNECT` transitions `game_sessions` to `status = 'DISCONNECTED', ended_at = NOW(), end_reason = 'CLIENT_DISCONNECT'`. Resumption is permitted on `ACTIVE` OR (`DISCONNECTED` + `CLIENT_DISCONNECT` + `ended_at > NOW() - INTERVAL '120 seconds'` + total age `<= 12h`), restoring `status = 'ACTIVE'` atomically under `SELECT ... FOR UPDATE` on `(accounts, game_sessions)`.
   - Stores `current_resume_hash` (generation `n+1`) alongside `previous_resume_hash` (generation `n`) and `previous_grace_until` (`<= 20s`) while `resume_acked_gen < resume_gen`. Presenting `previous_resume_hash` AFTER `resume_acked_gen >= resume_gen` or AFTER `previous_grace_until` immediately revokes the entire `game_session` and logs a `HIGH` security audit event.
   - `15s` idempotent ticket redeem retries (`redeem_attempt_id`, `redeem_cache_expires_at`) never store plaintext `resumeToken` in DB or RAM; instead they re-mint a fresh `resumeToken` at `resume_gen = 1` (updating `current_resume_hash` in place) only while `resume_acked_gen = 0`.
6. **Additive Provider Expansion:** `ExternalIdentityProvider` defines `DISCORD` and `STEAM` for `M2-Alpha`. Future `M9` Public Release support for `GOOGLE` requires only an additive PostgreSQL enum extension (`ALTER TYPE external_identity_provider ADD VALUE 'GOOGLE';`) with zero table migration.

---

## 2. Companion SQL DDL (Constraints, Sequences & Partial Indexes Beyond Prisma Declarative Syntax)

Because Prisma's declarative `schema.prisma` does not express PostgreSQL partial unique indexes, `CHECK` constraints, custom sequence start values, or PostgreSQL role grants natively, the initial `M2.1` Prisma migration MUST include the following explicit SQL DDL:

```sql
-- 1. Required extensions
CREATE EXTENSION IF NOT EXISTS citext;

-- 2. Reserved legacy namespace (1..9999) vs fresh player profile sequence (>= 10000)
CREATE SEQUENCE IF NOT EXISTS skymp_profile_id_seq
  AS INTEGER
  INCREMENT BY 1
  MINVALUE 10000
  MAXVALUE 2147483647
  START WITH 10000
  NO CYCLE;

-- 3. Check constraints enforcing integer bounds and S256-only PKCE
ALTER TABLE characters
  ADD CONSTRAINT chk_characters_skymp_profile_id_positive
  CHECK (skymp_profile_id >= 1 AND skymp_profile_id <= 2147483647);

ALTER TABLE characters
  ADD CONSTRAINT chk_characters_legacy_namespace
  CHECK (
    (migrated_from_legacy = true AND skymp_profile_id BETWEEN 1 AND 9999)
    OR (migrated_from_legacy = false AND skymp_profile_id >= 10000)
  );

ALTER TABLE oauth_auth_codes
  ADD CONSTRAINT chk_oauth_pkce_s256_only
  CHECK (code_challenge_method = 'S256');

-- 4. Partial unique indexes (enforcing invariants only on active/non-revoked rows)
CREATE UNIQUE INDEX uq_external_identities_active_provider_user
  ON external_identities (provider, provider_user_id)
  WHERE unlinked_at IS NULL;

CREATE UNIQUE INDEX uq_characters_active_account_slot
  ON characters (account_id, slot_index)
  WHERE status = 'ACTIVE';

CREATE UNIQUE INDEX uq_account_roles_active_grant
  ON account_roles (account_id, role_key)
  WHERE revoked_at IS NULL;

-- Prevent duplicate simultaneous live gameplay sessions per character AND per account (Alpha 1-session policy)
CREATE UNIQUE INDEX uq_game_sessions_active_character
  ON game_sessions (character_id)
  WHERE status = 'ACTIVE';

CREATE UNIQUE INDEX uq_game_sessions_active_account
  ON game_sessions (account_id)
  WHERE status = 'ACTIVE';

-- Hot-path index for 5s game-server control-plane outbox polling
CREATE INDEX idx_server_control_commands_pending
  ON server_control_commands (server_id, id)
  WHERE acked_at IS NULL;

CREATE INDEX idx_mfa_credentials_active_account
  ON mfa_credentials (account_id)
  WHERE revoked_at IS NULL;
```

---

## 3. Least-Privilege PostgreSQL Roles & Tamper-Evident `audit_events` DDL

Three strictly separated database roles prevent application compromise from altering schema or rewriting audit history:

| PostgreSQL Role | Used By | Privileges | Explicit Denials |
|---|---|---|---|
| `frostveil_migrator` | Offline Prisma migrations (`prisma migrate deploy`) only | Schema owner (`CREATE`, `ALTER`, `DROP`, `INSERT`, `SELECT`, `UPDATE`, `DELETE`) | Never used by running Fastify API or Next.js runtime |
| `frostveil_app` | Running Fastify API runtime (`M2.1`+) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` on operational tables; **`SELECT` ONLY on static `roles` table**; `USAGE, SELECT` on `skymp_profile_id_seq`, `audit_events_id_seq`, `server_control_commands_id_seq`; **`INSERT, SELECT` ONLY on `audit_events`** | **ZERO `UPDATE`, `DELETE`, or `TRUNCATE` on `audit_events`; ZERO write privilege on `roles`; ZERO DDL privileges** |
| `frostveil_readonly` | Backups (`pg_dump`), integrity verifier, reporting | `SELECT` on all tables | ZERO write privileges |

```sql
-- Dedicated role privilege lockdown (executed during M2.1 database bootstrap)
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO frostveil_app, frostveil_readonly;

-- Operational DML for frostveil_app across mutable tables ONLY (excludes roles & audit_events)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  accounts, email_verifications, password_resets, external_identities,
  mfa_credentials, recovery_codes, oauth_auth_codes, auth_sessions,
  characters, game_tickets, game_sessions, account_roles,
  whitelist_applications, moderation_actions, server_control_commands,
  support_tickets, support_messages, ban_appeals
TO frostveil_app;

-- Static RBAC role definitions are read-only for app runtime (prevents MFA/rank tampering)
GRANT SELECT ON roles TO frostveil_app;

-- Strictly append-only on audit_events
REVOKE UPDATE, DELETE, TRUNCATE ON audit_events FROM frostveil_app;
GRANT INSERT, SELECT ON audit_events TO frostveil_app;

GRANT USAGE, SELECT ON SEQUENCE skymp_profile_id_seq TO frostveil_app;
GRANT USAGE, SELECT ON SEQUENCE audit_events_id_seq TO frostveil_app;
GRANT USAGE, SELECT ON SEQUENCE server_control_commands_id_seq TO frostveil_app;

-- Read-only role for pg_dump and hash-chain verification
GRANT SELECT ON ALL TABLES IN SCHEMA public TO frostveil_readonly;
```

### Tamper-Evidence Honesty Boundary & Last-Owner Invariant
- Because `frostveil_app` has NO `UPDATE` privilege on `audit_events`, the audit writer acquires a serialized advisory lock (`pg_advisory_xact_lock`), pre-fetches `id = nextval('audit_events_id_seq')`, pins `occurred_at = NOW()`, reads the latest `entry_hash` (`prev_hash`), computes `entry_hash = SHA256(id || '|' || occurred_at_iso || '|' || coalesce(actor_account_id,'SYSTEM') || '|' || actor_role || '|' || event_type || '|' || severity || '|' || target_type || '|' || target_id || '|' || coalesce(ip_prefix,'') || '|' || canonical_json(metadata_json) || '|' || prev_hash)`, and executes a single `INSERT` with explicit `id` and `occurred_at`.
- Combined with `frostveil_app` lacking `UPDATE`/`DELETE`, any ordinary application-layer compromise cannot rewrite history silently.
- **Last-Owner Protection:** The RBAC service MUST reject revoking the last active `owner` grant (`COUNT(*) WHERE role_key = 'owner' AND revoked_at IS NULL <= 1`) inside a locked transaction so platform ownership can never be orphaned.
- **Honest Security Statement:** A PostgreSQL superuser or host OS root operator with direct disk access can still rewrite both rows and hash chains locally. Therefore, `audit_events` is classified as **tamper-evident** (NOT cryptographically immutable against DB superuser); external periodic chain-head anchoring (e.g., off-host log shipping or signed daily digest backup) is planned as a `M9` Public Release hardening step.

---

## 4. Seed Reference Data (`roles`)

Initial deterministic seed inserted by `M2.1` migration:

| `key` | `rank` | `requires_mfa` | Description |
|---|---|---|---|
| `owner` | `100` | `true` | Full platform ownership, RBAC, legacy migration, key rotation approval |
| `admin` | `80` | `true` | Whitelist, ban/unban, mute/kick/warn/freeze, grant `moderator`/`helper`, Studio & Blueprint admin |
| `moderator` | `60` | `true` | Whitelist review, temp-ban (`<= 7d`), kick/mute/warn/freeze, support & appeal review |
| `helper` | `40` | `true` | Support tickets, `/mod warn|goto|heal|players`, `/a` staff chat; zero ban/RBAC/economy mutation |
| `player` | `10` | `false` | Default role; own account/MFA/sessions/characters/whitelist/support access |
