# M2.0 — Independent Frostveil Account Platform Architecture & Protocol Specification

Milestone: account-platform-arch-m20
Revision: 1

## Goals

Produce the complete, source-verified Architecture, Protocol, Data Model, OpenAPI, Security, Key Management, Legacy Migration, Disaster Recovery, and Phased Rollout Specification for the **Independent Frostveil Account Platform** under Binding Owner Decision `D2`, eliminating permanent dependency on `gateway.skymp.net` while preserving the single existing SkyMP game server (`skymp/build/dist/server`, UDP `7777`), the feature-frozen `v0.2.0` Launcher CAS baseline (`66c17321`), and 100% of existing world, character, economy, NPC Studio G3.1, and Blueprint Studio data.

`M2.0` is strictly a **read-only protocol audit and specification milestone**. Zero Account Backend, Database, API Server, Web Portal, Launcher, or SkyMP runtime code changes are performed during `M2.0`. Implementation begins only after Owner approves `M2.0` closeout and separately approves `M2.1`.

## Requirements

### 1. System Architecture & Module Boundaries (AR-01)

Adopt a **Modular Monolith First** architecture in a logically separate repository/package (`frostveil-platform/`, introduced only in `M2.1`) that owns all account, character identity, authentication, authorization, game admission, moderation, and web portal concerns without replacing or duplicating the existing SkyMP game server.

```mermaid
flowchart LR
    subgraph PlayerHost["Player Machine (Windows x64)"]
        L["Frostveil Launcher (v0.3.0 in M2.3, preserves v0.2.0 CAS)"]
        B["System Browser (RFC 8252 PKCE + Web Portals)"]
        C["Skyrim SE 1.6.1170 + SKSE 2.2.6 + Signed skymp5-client.js"]
    end

    subgraph Platform["Frostveil Account Platform (Modular Monolith — M2.1+)"]
        API["Fastify 5 API (Node 24 / TS)\naccounts | auth | external-identities | sessions | tickets\ncharacters | rbac | moderation | audit | support | server-control"]
        WEB["Next.js 16 Web Portals (M2.6/M2.7)\nPlayer Portal + Staff Dashboard"]
        DB[("PostgreSQL 17/18 + Prisma 7 (@prisma/adapter-pg)")]
    end

    subgraph GameServer["Single Existing SkyMP Server (NO NEW GAME SERVER)"]
        S["skymp5-server TS + Untouched scam_native.node (UDP 7777)"]
        GM["rp-gamemode (Identity, Economy, Courier, NPC Studio G3.1)"]
        BP["Blueprint Studio (127.0.0.1:3210 Loopback Only)"]
        DATA[("rp-world + rp-economy + rp-npcs + rp-blueprints")]
    end

    L <-->|"RFC 8252 Loopback PKCE"| B
    B <-->|"HTTPS Cookie Sessions"| WEB
    WEB <-->|"Authenticated Internal API"| API
    L <-->|"HTTPS Bearer + Rotating Refresh + JIT Ticket"| API
    API <--> DB
    L -->|"Restricted Local Handoff File (Wiped on Read)"| C
    C <-->|"UDP 7777 + App-Layer X25519/ChaCha20-Poly1305/Ed25519 PoP Auth"| S
    S -->|"HTTPS Server-Auth Redeem / Resume / 5s Heartbeat Poll"| API
    S <--> GM
    GM <--> DATA
    BP <--> GM
```

#### Strict Internal Module Boundaries (`frostveil-platform/src/modules/`)

| Module | Owned Tables / State | Public/Internal Boundary | Forbidden Direct Access |
|---|---|---|---|
| `accounts` | `accounts`, `email_verifications`, `password_resets` | Account lifecycle, email verification, password reset | Never exposes `password_hash` outside `auth` |
| `auth` | `mfa_credentials`, `recovery_codes`, `oauth_auth_codes` | Argon2id login, OAuth 2.1/PKCE, TOTP/WebAuthn MFA, step-up checks | Never auto-merges accounts by email |
| `external-identities` | `external_identities` | Discord OAuth2 & Steam OpenID optional link/unlink | Never treats Steam ID as Skyrim ownership proof |
| `sessions` | `auth_sessions` | Access/refresh issuance, rotation, family reuse revocation | Never accepts unhashed refresh tokens in DB |
| `characters` | `characters`, `skymp_profile_id_seq` | Character CRUD, 1:1 `skympProfileId` mapping, legacy manifest import | Never auto-claims legacy `1..9999` profile IDs |
| `tickets` | `game_tickets`, `game_sessions` | JIT PoP-bound ticket issue, atomic redeem, dual-slot resume | Never issues tickets for unverified/banned/unwhitelisted accounts |
| `rbac` | `roles`, `account_roles` | 5-role hierarchy (`owner|admin|moderator|helper|player`), permission checks | Never trusts client/UI role claims |
| `whitelist` | `whitelist_applications` | Closed Alpha application & staff review queue | Never bypasses `APPROVED` gate for non-staff |
| `moderation` | `moderation_actions` | Ban, suspend, kick, mute, warn, freeze, audited adjustments | Never mutates without `audit_events` write |
| `server-control` | `server_control_commands` | Outbound game-server heartbeat, kick/ban/role/mute command delivery | Never opens inbound public RPC on SkyMP server |
| `audit` | `audit_events` | Append-only DB role (`INSERT`/`SELECT`), SHA-256 hash chain | Zero `UPDATE`/`DELETE` privilege for app DB role |
| `support` | `support_tickets`, `support_messages`, `ban_appeals` | Player support & appeals with strict object ownership checks | Never leaks another account's ticket or staff-only notes |

#### Verified Technology Stack & Dependency Decisions (Evaluated Dec 2026)

| Layer | Selected Technology & Target Pin | Official Basis & Engineering Rationale |
|---|---|---|
| **Runtime & Language** | Node.js `24.11.1` (workspace pinned) + TypeScript `5.x` strict | Matches existing `skymp` & `skyrim-rp-launcher` Node `24.11.1` toolchain; zero runtime split. |
| **HTTP API** | Fastify `5.x` (`5.12.x`) + Zod validation + `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/cookie`, `@fastify/swagger` | Fastify v5 actively supports Node 20–24, low overhead, schema-first OpenAPI 3.1 generation, mature security plugins. |
| **Database & ORM** | PostgreSQL `17` (EOL Nov 2029) or `18` (EOL Nov 2030) + Prisma ORM `7.x` (`7.10.x`) + `@prisma/adapter-pg` + `pg` | Prisma 7 stable uses the Rust-free TS/Wasm core with explicit `pg` driver adapter (avoiding Prisma 8 RC instability); PostgreSQL 17/18 give long support windows, native `CITEXT`, partial unique indexes, and advisory/row locks. |
| **Password Hashing** | `@node-rs/argon2` (NAPI-RS Rust prebuilt) | Ships prebuilt `win32-x64-msvc` binaries (zero `node-gyp` C++ failure risk on Windows Node 24), ~476 KB footprint, PHC string format (`$argon2id$v=19$...`). |
| **MFA (TOTP & Passkeys)** | `otpauth` (RFC 6238 TOTP) + `@simplewebauthn/server` `14.x` (WebAuthn/FIDO2) | Replaces largely unmaintained `otplib` with actively maintained zero-dependency `otpauth`; SimpleWebAuthn v14 supports Node 22+/24 natively. |
| **SkyMP Client/Server Auth Crypto** | `@noble/curves` `2.x` + `@noble/ciphers` `2.x` + `@noble/hashes` (client) & `node:crypto` / `@noble/*` (server) | Audited, zero-dependency, **100% synchronous** pure-JS X25519, Ed25519, HKDF-SHA256, and ChaCha20-Poly1305 — required because Skyrim Platform Main Menu does NOT run `uv_run`/Promises (`networkingService.ts:272-274`). |
| **Web Portals (`M2.6`/`M2.7`)** | Next.js `16.x` (`16.5.x` Active LTS, App Router) + React `19` + Tailwind CSS `4.x` | Next.js 15 reached Maintenance LTS EOL; Next.js 16 + React 19 + Tailwind v4 aligns directly with Launcher's `react@19.3.0` and `tailwindcss@4.3.3` stack and Dark Nordic / Glacial Iron tokens. |

---

### 2. Identity Architecture: Account UUID, Character UUID & SkyMP Profile ID (AR-02)

Six strictly separated identifiers prevent engine-level integer coupling from leaking into permanent platform identity:

1. **`accountId` (`UUIDv7`):** Permanent Frostveil Account primary key. Never reused; soft-delete/anonymization preserves audit referential integrity.
2. **`characterId` (`UUIDv7`):** Permanent RP Character primary key owned by exactly one `accountId`. Supports future multi-character slots (`slot_index`, Alpha default max `1` slot per player, configurable per role/tier).
3. **`skympProfileId` (`INTEGER`, `1..2147483647`):** Engine-level positive 32-bit integer mapped **1:1 UNIQUE** to `characters.skymp_profile_id` for native SkyMP `getActorsByProfileId(profileId)` (`spawn.ts:21`, `rp-gamemode/src/engine/ids.ts:20`) and `EconomyService` hash key (`sha256(profileId + '\n' + cellKey(formDesc))`, `economy-service.ts:21`).
   - **Namespace Isolation Invariant:** Legacy range **`1..9999`** is **STRICTLY RESERVED** for admin-manifest legacy migration. PostgreSQL sequence `skymp_profile_id_seq` starts at **`10000`** (`MINVALUE 10000 MAXVALUE 2147483647 NO CYCLE`), guaranteeing zero collision between newly registered characters and existing `rp-world`/`rp-economy` records.
4. **`nativeActorId` (`0xffxxxxxx` / `formDesc`):** Native SkyMP actor reference stored in `rp-world/changeForms` and bound to `skympProfileId`. Platform stores optional informational `last_known_form_desc` for migration reconciliation, never using it as an auth credential.
5. **`externalProviderId` (`DISCORD:<snowflake>` / `STEAM:<steamid64>`):** Optional linked third-party identity with `UNIQUE(provider, provider_user_id)`.
6. **`sessionId` (`UUIDv7`):** Distinct revocable IDs for `auth_sessions` (Web/Launcher) and `game_sessions` (live SkyMP UDP gameplay sessions).

---

### 3. PostgreSQL & Prisma Data Model (AR-03)

All timestamps use `TIMESTAMPTZ` (UTC). Case-insensitive unique identifiers (`email`, `username`) use PostgreSQL `CITEXT` (or normalized lowercase `TEXT` + unique index on `LOWER(...)` with canonical Zod validation — prefer `CITEXT` extension or explicit `email_normalized`/`username_normalized` columns for maximum portability). Raw secrets/tokens are NEVER stored in plaintext; all bearer/ticket/refresh/reset/recovery tokens are stored as `SHA-256` (or `HMAC-SHA256` with server pepper) digests, and TOTP secrets are encrypted at rest with `AES-256-GCM` envelope encryption (`key_id`, `iv`, `ciphertext`, `auth_tag`).

| Table | Key Columns | Constraints & Indexes | Security / Integrity Invariant |
|---|---|---|---|
| `accounts` | `id UUID PK`, `email CITEXT`, `email_verified_at`, `username CITEXT`, `password_hash TEXT`, `status ENUM(ACTIVE,WHITELIST_PENDING,SUSPENDED,BANNED,DELETED)`, `mfa_enforced BOOL`, `failed_login_count INT`, `locked_until TIMESTAMPTZ`, `created_at`, `updated_at` | `UNIQUE(email)`, `UNIQUE(username)` | Argon2id PHC hash only; generic auth failures; `DELETED` anonymizes PII while keeping FK integrity for `audit_events`. |
| `email_verifications` | `id UUID PK`, `account_id FK`, `email CITEXT`, `token_hash CHAR(64) UNIQUE`, `expires_at`, `consumed_at` | `INDEX(account_id, expires_at)` | Single-use 24h TTL; atomic consume marks `accounts.email_verified_at`. |
| `password_resets` | `id UUID PK`, `account_id FK`, `token_hash CHAR(64) UNIQUE`, `requested_ip_prefix`, `expires_at (30m)`, `consumed_at` | `INDEX(account_id, expires_at)` | Single-use 30m TTL; consumption atomically revokes ALL `auth_sessions` and `game_sessions` for `account_id`; never disables Staff MFA. |
| `external_identities` | `id UUID PK`, `account_id FK`, `provider ENUM(DISCORD,STEAM)`, `provider_user_id TEXT`, `display_label TEXT`, `linked_at`, `unlinked_at` | `UNIQUE(provider, provider_user_id) WHERE unlinked_at IS NULL` | Zero silent merge by email; linking/unlinking requires active session + recent re-auth (`<= 15m`); unlinking last login method blocked if no verified password exists. |
| `mfa_credentials` | `id UUID PK`, `account_id FK`, `type ENUM(TOTP,WEBAUTHN)`, `label TEXT`, `totp_secret_enc BYTEA`, `totp_key_id TEXT`, `webauthn_cred_id TEXT UNIQUE`, `webauthn_public_key BYTEA`, `webauthn_counter BIGINT`, `transports TEXT[]`, `verified_at`, `revoked_at` | `INDEX(account_id) WHERE revoked_at IS NULL` | Mandatory for `owner`, `admin`, `moderator` (and `helper` before staff actions); TOTP replay window tracks `last_used_time_step` to block code reuse within 30s. |
| `recovery_codes` | `id UUID PK`, `account_id FK`, `code_hash TEXT`, `batch_id UUID`, `used_at`, `created_at` | `INDEX(account_id, used_at)` | 10 single-use high-entropy codes per batch; regenerating invalidates prior batch; hashed via HMAC-SHA256/Argon2id. |
| `oauth_auth_codes` | `code_hash CHAR(64) PK`, `account_id FK`, `client_id TEXT`, `redirect_uri TEXT`, `code_challenge TEXT`, `code_challenge_method TEXT CHECK (='S256')`, `scope TEXT`, `mfa_verified_at`, `expires_at (60s)`, `consumed_at` | `INDEX(expires_at)` | RFC 8252 + OAuth 2.1 strict `S256` PKCE only; atomic single-use consume; replay of consumed code revokes issued `token_family_id`. |
| `auth_sessions` | `id UUID PK`, `account_id FK`, `client_type ENUM(WEB,LAUNCHER)`, `token_family_id UUID`, `refresh_token_hash CHAR(64) UNIQUE`, `device_label TEXT`, `ip_prefix TEXT`, `user_agent_short TEXT`, `mfa_verified_at TIMESTAMPTZ`, `last_reauth_at TIMESTAMPTZ`, `expires_at`, `rotated_at`, `revoked_at`, `revoke_reason TEXT` | `INDEX(account_id, revoked_at)`, `INDEX(token_family_id)` | Rotating refresh tokens; reuse of already-rotated hash revokes entire `token_family_id` + emits `HIGH` audit event. |
| `characters` | `id UUID PK`, `account_id FK`, `skymp_profile_id INT UNIQUE`, `slot_index SMALLINT`, `rp_name TEXT`, `status ENUM(ACTIVE,ARCHIVED,LOCKED)`, `migrated_from_legacy BOOL DEFAULT false`, `legacy_form_desc TEXT`, `created_at`, `updated_at` | `UNIQUE(account_id, slot_index) WHERE status='ACTIVE'`, `CHECK(skymp_profile_id >= 1)` | 1:1 `skymp_profile_id` ownership; fresh characters draw from `skymp_profile_id_seq` (`>= 10000`). |
| `game_tickets` | `id UUID PK`, `ticket_token_hash CHAR(64) UNIQUE`, `account_id FK`, `character_id FK`, `skymp_profile_id INT`, `server_id TEXT`, `pop_public_key BYTEA`, `issued_by_auth_session_id FK`, `issued_at`, `expires_at (<= 300s, default 180s)`, `consumed_at`, `consumed_by_server_ip TEXT`, `redeem_attempt_id UUID`, `redeem_cache_expires_at TIMESTAMPTZ`, `revoked_at` | `INDEX(account_id, expires_at)`, `INDEX(server_id, consumed_at)` | Stores ONLY `ticket_token_hash` + `pop_public_key` (never `popPriv`); atomic `UPDATE ... WHERE consumed_at IS NULL AND revoked_at IS NULL AND expires_at > NOW()`. |
| `game_sessions` | `id UUID PK`, `ticket_id FK UNIQUE`, `account_id FK`, `character_id FK`, `skymp_profile_id INT`, `server_id TEXT`, `pop_public_key BYTEA`, `client_guid TEXT`, `client_ip_prefix TEXT`, `status ENUM(ACTIVE,DISCONNECTED,SUPERSEDED,REVOKED,EXPIRED)`, `resume_gen INT DEFAULT 1`, `current_resume_hash CHAR(64) UNIQUE`, `previous_resume_hash CHAR(64)`, `previous_grace_until TIMESTAMPTZ`, `resume_acked_gen INT DEFAULT 0`, `started_at`, `last_seen_at`, `ended_at`, `end_reason TEXT` | `UNIQUE(character_id) WHERE status='ACTIVE'`, `UNIQUE(account_id) WHERE status='ACTIVE'` (Alpha 1-session policy), `INDEX(server_id, status)` | Prevents duplicate live sessions at DB level; dual-slot `previous_resume_hash` (`<= 20s` unacked grace) solves lost rotation response while catching replay/theft. |
| `roles` & `account_roles` | `roles(key PK, rank SMALLINT, requires_mfa BOOL)` · `account_roles(id UUID PK, account_id FK, role_key FK, granted_by FK, granted_at, revoked_by FK, revoked_at, reason TEXT)` | `UNIQUE(account_id, role_key) WHERE revoked_at IS NULL` | 5 roles: `owner(100)`, `admin(80)`, `moderator(60)`, `helper(40)`, `player(10)`; blocks self-escalation & equal-rank modification. |
| `whitelist_applications` | `id UUID PK`, `account_id FK`, `status ENUM(PENDING,APPROVED,REJECTED,WITHDRAWN)`, `answers_json JSONB`, `reviewed_by FK`, `reviewed_at`, `decision_note TEXT`, `created_at` | `INDEX(status, created_at)`, `INDEX(account_id)` | Ticket issuance requires `EXISTS(APPROVED)` (or active staff role) when Closed Alpha whitelist gate is enabled. |
| `moderation_actions` | `id UUID PK`, `target_account_id FK`, `target_character_id FK NULL`, `actor_account_id FK`, `action_type ENUM(BAN,SUSPEND,KICK,MUTE,WARN,FREEZE,UNBAN,UNMUTE,UNFREEZE,CURRENCY_ADJ,ITEM_ADJ)`, `reason TEXT`, `evidence_ref TEXT`, `expires_at TIMESTAMPTZ`, `active BOOL`, `revoked_by FK`, `revoked_at`, `created_at` | `INDEX(target_account_id, active, action_type)` | Enforced at ticket issuance, ticket redeem, session resume, and live 5s server control-plane sync. |
| `server_control_commands` | `id BIGSERIAL PK`, `server_id TEXT`, `command_type ENUM(KICK_SESSION,BAN_ACCOUNT,REVOKE_SESSION,SYNC_ROLES,SYNC_MUTES,FREEZE_CHARACTER)`, `target_account_id UUID`, `target_session_id UUID NULL`, `payload_json JSONB`, `created_at`, `delivered_at`, `acked_at` | `INDEX(server_id, acked_at, id)` | Reliable outbound-poll outbox delivering live bans/kicks/role changes to SkyMP server in `<= 5s` with zero inbound public server port. |
| `audit_events` | `id BIGSERIAL PK`, `occurred_at TIMESTAMPTZ`, `actor_account_id UUID NULL`, `actor_role TEXT`, `event_type TEXT`, `severity ENUM(INFO,WARN,HIGH,CRITICAL)`, `target_type TEXT`, `target_id TEXT`, `ip_prefix TEXT`, `metadata_json JSONB`, `prev_hash CHAR(64)`, `entry_hash CHAR(64)` | `INDEX(occurred_at)`, `INDEX(actor_account_id)`, `INDEX(event_type)` | Dedicated PostgreSQL role `frostveil_app` has `INSERT, SELECT` ONLY on `audit_events` (zero `UPDATE`/`DELETE`); SHA-256 hash chain makes tampering detectable (explicitly documented as tamper-evident, NOT magically immune to DB superuser). |
| `support_tickets`, `support_messages`, `ban_appeals` | Ticket/appeal metadata, `account_id FK`, `status`, `assigned_staff_id`, `is_internal_note BOOL` | `INDEX(account_id, status)`, `INDEX(assigned_staff_id)` | Strict BOLA/IDOR enforcement: players access ONLY `account_id === session.accountId` and NEVER see `is_internal_note = true`. |

---

### 4. OpenAPI 3.1 Contract Surface (AR-04)

All endpoints live under `/v1/`, enforce strict Zod JSON schemas, reject unknown fields on security-sensitive inputs, return `RFC 9457` Problem Details (`application/problem+json` with `{ type, title, status, code, requestId }`, zero stack traces or raw tokens), and enforce per-IP + per-account rate limits.

| Group | Method & Path | Auth Class | Key Invariants & Rate Limits |
|---|---|---|---|
| **Health** | `GET /v1/health/live`, `GET /v1/health/ready` | Public / Internal | `ready` checks PostgreSQL connectivity; zero version/secret leakage. |
| **Auth & Account** | `POST /v1/auth/register`, `POST /v1/auth/verify-email`, `POST /v1/auth/login`, `POST /v1/auth/logout`, `POST /v1/auth/refresh`, `POST /v1/auth/password-reset/request`, `POST /v1/auth/password-reset/confirm`, `POST /v1/auth/reauth` | Public / User Session | Generic login/reset errors (`401 INVALID_CREDENTIALS`); Argon2id; refresh rotation + family reuse revocation; `5 req/min` per IP+identifier on login/reset. |
| **OAuth 2.1 / PKCE (Launcher)** | `GET /v1/oauth/authorize`, `POST /v1/oauth/token`, `POST /v1/oauth/revoke` | Browser Session / Public PKCE Client | RFC 8252 loopback `http://127.0.0.1:<port>/callback` only; `code_challenge_method=S256` mandatory; returns `iss`; `60s` single-use code. |
| **MFA & Recovery** | `POST /v1/mfa/totp/enroll`, `POST /v1/mfa/totp/verify`, `POST /v1/mfa/webauthn/register/{options,verify}`, `POST /v1/mfa/challenge/verify`, `POST /v1/mfa/recovery-codes/regenerate`, `DELETE /v1/mfa/credentials/:id` | User Session (+ Re-Auth `<= 15m`) | Blocks deleting last MFA method while holding staff role (`owner|admin|moderator`). |
| **External Identities** | `GET /v1/external-identities`, `POST /v1/external-identities/:provider/start`, `GET /v1/external-identities/:provider/callback`, `DELETE /v1/external-identities/:provider` | User Session (+ Re-Auth `<= 15m`) | `provider ∈ {discord, steam}`; `state` + PKCE/OpenID verification; rejects already-linked provider IDs (`409`); zero email auto-merge. |
| **Sessions & Characters** | `GET /v1/sessions`, `DELETE /v1/sessions/:id`, `POST /v1/sessions/revoke-others`, `GET /v1/characters`, `POST /v1/characters` | User Session | Ownership enforced (`accountId`); Alpha slot cap enforced; fresh `skympProfileId >= 10000`. |
| **Game Tickets (Launcher)** | `POST /v1/game-tickets` | Launcher Bearer Token | Input `{ characterId, serverId, popPublicKey }`. Verifies account `ACTIVE`, email verified, not banned/suspended, whitelist `APPROVED` (or staff), character owned by account. Returns `201 { ticketId, ticketToken, expiresAt, serverId }` (`180s` TTL). |
| **Server Admission (Game Server Only)** | `POST /v1/tickets/redeem`, `POST /v1/game-sessions/resume`, `POST /v1/game-sessions/:id/ack`, `POST /v1/game-sessions/:id/end`, `POST /v1/servers/:serverId/heartbeat` | **Server Auth** (`Authorization: Bearer <server-secret>` + `X-Frostveil-Server-Id` + HMAC-SHA256 request signature + timestamp `±30s`) | **Zero secrets in URL paths.** `redeem` requires `Idempotency-Key: <redeemAttemptId>`, verifies Ed25519 PoP signature over transcript, atomically consumes ticket, supersedes prior active session, returns `{ sessionId, accountId, characterId, skympProfileId, roles, activeMutes, resumeToken, resumeGen, supersededSessionId }`. |
| **Whitelist, RBAC & Moderation** | `POST /v1/whitelist/applications`, `GET /v1/whitelist/applications/me`, `GET /v1/staff/whitelist`, `POST /v1/staff/whitelist/:id/decision`, `POST /v1/staff/roles/grant`, `POST /v1/staff/roles/revoke`, `POST /v1/staff/moderation/actions`, `GET /v1/staff/audit-events`, `POST /v1/staff/migration/dry-run`, `POST /v1/staff/migration/apply` | User / Staff RBAC + **Staff MFA Enforced** | Role grants, unbans, and legacy migrations require `<= 15m` step-up MFA + append-only `audit_events` + `server_control_commands` enqueue. |
| **Support & Appeals (`M2.6`/`M2.7`)** | `POST /v1/support/tickets`, `GET /v1/support/tickets`, `POST /v1/support/tickets/:id/messages`, `POST /v1/appeals`, `GET /v1/staff/support/tickets`, `POST /v1/staff/appeals/:id/decision` | User / Staff RBAC | Strict BOLA checks; internal staff notes stripped from player responses. |

---

### 5. Authentication & OAuth 2.1 / PKCE (AR-05)

1. **Launcher Sign-In (RFC 8252 + OAuth 2.1):**
   - Launcher binds a temporary HTTP server exclusively to IPv4 loopback literal `127.0.0.1` on OS-assigned ephemeral port `0` (NEVER `localhost`, NEVER `0.0.0.0`), with a single random callback path `/oauth/callback` and hard `180s` idle shutdown timer.
   - Launcher generates `code_verifier` (64 random bytes base64url), `code_challenge = BASE64URL(SHA256(code_verifier))`, and `state` (32 random bytes), opens the OS default browser to `https://<platform>/v1/oauth/authorize?response_type=code&client_id=frostveil-launcher&redirect_uri=http://127.0.0.1:<port>/oauth/callback&code_challenge=...&code_challenge_method=S256&state=...`.
   - User authenticates on Frostveil Portal (email/password + MFA if enrolled/required). Platform redirects to the loopback callback with `?code=...&state=...&iss=<issuer>`.
   - Launcher validates exact `state` and `iss`, immediately closes the loopback HTTP server, exchanges `(code, code_verifier, redirect_uri)` via `POST /v1/oauth/token`, and encrypts `{ accessToken, refreshToken, sessionId, expiresAt }` using OS-backed `electron.safeStorage.encryptString(...)` stored in Launcher private app data.
2. **External Identity Linking (Discord & Steam):**
   - Strictly optional secondary identities; Frostveil Account (`accountId`) remains the sole primary authority.
   - Linking requires active authenticated Frostveil session + recent re-authentication (`<= 15m`).
   - **No Silent Email Merge:** If a Discord OAuth email matches an existing Frostveil account, NEVER auto-link or auto-login; require explicit sign-in to the existing Frostveil account followed by verified linking.
   - **Steam OpenID Boundary:** Steam linking proves only control of a SteamID64; it is NEVER treated as proof of Skyrim SE ownership (runtime ownership stays governed by Launcher's Steam runtime verification).

---

### 6. Password Security, MFA & Account Recovery (AR-06)

- **Password Policy & Hashing:** Minimum 12 characters, max 128 characters (blocking DoS on huge inputs), checked against breached-password denylist (optional local top-100k list in Alpha), hashed via `@node-rs/argon2` (`Argon2id`, `v=19`, minimum OWASP floor `m=19456 KiB, t=2, p=1`; target `m=47104 KiB (46 MiB), t=1, p=1` or `m=19456 KiB, t=2, p=1` benchmarked to `100–300 ms` on host, `p=1` to prevent concurrency memory exhaustion). Transparent rehash on login when parameters upgrade.
- **Staff MFA Enforcement:** Mandatory TOTP (`otpauth` RFC 6238, SHA-1, 6 digits, 30s period, `±1` step drift with replay tracking) or Passkey (`@simplewebauthn/server` v14) for `owner`, `admin`, and `moderator` (and `helper` prior to staff tool access). Privileged operations (`role grant/revoke`, `permanent unban`, `legacy profile migration`, `external identity link/unlink`, `recovery code rotation`) require fresh MFA step-up (`mfa_verified_at >= NOW() - 15 min`).
- **Account Recovery & Break-Glass:**
  - Player password reset issues a `30m` single-use hashed token via email, atomically revokes all `auth_sessions` and `game_sessions`, and logs `PASSWORD_RESET_COMPLETED`. Password reset NEVER clears MFA.
  - Each MFA-enabled user receives 10 single-use recovery codes (stored hashed).
  - Owner/Admin MFA lockout break-glass requires direct local server/DB operator access via an audited offline CLI script (never exposed as an unauthenticated web route), logs a `CRITICAL` `audit_events` entry, and forces immediate re-enrollment.

---

### 7. Session Management & Refresh Token Rotation (AR-07)

- **Web Portals:** `HttpOnly; Secure; SameSite=Lax; Path=/` session cookies (`__Host-fv_sess` in HTTPS production, `fv_sess` on localhost dev) + strict `Origin`/`Referer` verification and anti-CSRF token on state-changing requests.
- **Launcher:** Short-lived bearer access token (`15m`) + rotating opaque refresh token (`30d` sliding / `90d` absolute max) stored strictly via `electron.safeStorage` in Main Process memory/encrypted file — NEVER exposed to Renderer `localStorage`, preload globals, or diagnostics bundles.
- **Reuse Detection:** Every `POST /v1/auth/refresh` atomically rotates `refresh_token_hash` within `token_family_id`. Presenting a previously rotated hash triggers **immediate family-wide revocation** (`UPDATE auth_sessions SET revoked_at = NOW(), revoke_reason = 'REFRESH_REUSE_DETECTED' WHERE token_family_id = $1`), emits a `HIGH` security audit alert, and forces fresh sign-in.

---

### 8. Two-Token Game Admission, Application-Layer Auth Crypto & Reconnect Protocol (AR-08)

Source audit of `skymp5-server/cpp/mp_common/Networking.cpp:56-169` and `MpClientPlugin.cpp:12-114` proves **SkyMP's SLikeNet/RakNet UDP `7777` transport has ZERO encryption (`LIBCAT_SECURITY` / `InitializeSecurity` / DTLS are absent)**. Furthermore, `networkingService.ts:272-274` and `mainServerFormIdProfile.ts:48-50` prove **Skyrim Platform's Main Menu does NOT pump `uv_run`/Promises**, requiring **100% synchronous JS** during pre-spawn authentication.

```mermaid
sequenceDiagram
    participant L as Frostveil Launcher (M2.3)
    participant P as Frostveil Platform API (HTTPS)
    participant C as Signed skymp5-client.js (Sync Crypto)
    participant S as skymp5-server (TS, Zero C++ Change)

    Note over L: 1. CAS & Runtime Verified Ready
    L->>L: Generate ephemeral Ed25519 (popPriv, popPub)
    L->>P: POST /v1/game-tickets { characterId, serverId, popPub }
    P-->>L: 201 { ticketId, ticketToken, expiresAt (+180s) }
    L->>C: Write restricted NTFS-ACL handoff file -> spawn skse64_loader.exe
    C->>C: Read handoff -> IMMEDIATELY WIPE FILE -> hold in RAM only
    C->>S: UDP 7777 RakNet connect -> connectionAccepted
    S->>S: Generate serverNonce(32B) + srvEphX25519; sign w/ Server Ed25519 Key
    S-->>C: CustomPacket frostveilAuthChallenge { serverId, keyId, serverNonce, srvEphPub, issuedAt, sig }
    C->>C: Verify Server Ed25519 sig against pinned pubkey (sync @noble/curves)
    C->>C: Generate cliEphX25519 -> ECDH + HKDF-SHA256 -> (k_c2s, k_s2c)
    C->>C: Sign transcript w/ popPriv; AEAD-encrypt payload w/ ChaCha20-Poly1305(k_c2s)
    C->>S: CustomPacket frostveilAuthSubmit { mode:"ticket", cliEphPub, nonce, ciphertext }
    S->>S: Decrypt (k_c2s), verify single-use serverNonce & connectionSeq
    S->>P: POST /v1/tickets/redeem (Server-Auth, Idempotency-Key: redeemAttemptId, PoP proof)
    Note over P: Atomic consume + PoP verify + ban/whitelist check + supersede old session
    P-->>S: 200 { sessionId, accountId, characterId, skympProfileId, roles, activeMutes, resumeToken, resumeGen:1 }
    S->>S: Assert isConnected + guid + ip + connectionSeq; kick superseded userId if any
    S-->>C: CustomPacket frostveilSessionEstablished (AEAD k_s2c) { sessionId, resumeGen:1, resumeToken }
    C->>C: Store resumeToken + popPriv in RAM only (NEVER disk)
    C->>S: CustomPacket frostveilSessionAck { sessionId, resumeGen:1 }
    S-->>C: Spawn actor (CreateActor)

    Note over C,S: Transient UDP Drop while Skyrim stays open
    C->>S: Auto-reconnect -> fresh frostveilAuthChallenge
    C->>S: frostveilAuthSubmit { mode:"resume", cliEphPub, encrypted(sessionId, resumeToken, popSig) }
    S->>P: POST /v1/game-sessions/resume (Server-Auth)
    P-->>S: 200 { resumeGen:n+1, rotatedResumeToken, roles, activeMutes }
    S-->>C: frostveilSessionEstablished (AEAD k_s2c) { resumeGen:n+1, rotatedResumeToken }
    C->>S: frostveilSessionAck { sessionId, resumeGen:n+1 }
```

#### Protocol Guarantees & Edge-Case Resolutions

1. **Confidentiality, Server Auth & Replay Defense on Plaintext UDP:** Neither `ticketToken`, `resumeToken`, nor `rotatedResumeToken` ever crosses UDP `7777` in plaintext. Server Ed25519 signature verification (against Launcher-pinned server public key) blocks rogue-server MitM ticket harvesting; ephemeral X25519 provides forward secrecy; single-use `serverNonce` (10s TTL) + Ed25519 `popSig` over `(protocolVersion || serverId || mode || tokenId || serverNonce || cliEphPub || srvEphPub)` blocks replay.
2. **Cold Skyrim Startup TTL (`180s` default, `120–300s` cap):** Because the ticket is single-use, server-bound, AND asymmetrically PoP-bound (`popPriv` never leaves player host and is wiped on read or within `300s`/game exit), a `180s` cold-launch window prevents false expirations on HDD/shader warm-up without exposing a reusable bearer secret. If exceeded, server returns explicit non-reconnecting `loginFailedTicketExpired`.
3. **Lost Response After Atomic Ticket Redemption:** `skymp5-server` sends `Idempotency-Key: <redeemAttemptId>` bound to `(serverId, userId, clientGuid, serverNonce)`. Platform caches the sealed initial redeem result for `<= 15s` strictly for an identical `(serverId, redeemAttemptId, clientGuid)` retry; any differing attempt returns `409 TICKET_ALREADY_CONSUMED`. Over UDP, `frostveilSessionEstablished` is sent `RELIABLE_ORDERED` and retried every `1.5s` (max `3` times on the same live UDP socket) until `frostveilSessionAck` arrives; if the socket dies before ACK, client fails closed to `loginFailedSessionLost` and prompts relaunch.
4. **Lost Response After Resume Token Rotation:** `game_sessions` retains `previous_resume_hash` alongside `current_resume_hash` (`gen = n+1`) for a bounded `20s` grace window (`previous_grace_until`) ONLY while `resume_acked_gen < n+1`. Presenting `T_n` within that window under the same `(server_id, pop_public_key)` on an active unrevoked session succeeds once and rotates to `T_{n+2}` (invalidating both `T_n` and `T_{n+1}`). Presenting `T_n` AFTER `T_{n+1}` is used/ACKed or after grace expiry triggers **Resume Token Reuse Detection**, revoking the entire `game_session` and emitting a `HIGH` audit alert.
5. **Hard Denial Stops Auto-Reconnect:** On `loginFailedTicketInvalid`, `loginFailedTicketExpired`, `loginFailedNotWhitelisted`, `loginFailedBanned`, `loginFailedSessionRevoked`, `frostveilSessionSuperseded`, `loginFailedAuthRequired`, or `loginFailedPlatformUnavailable`, `authService.ts` sets `reconnectSuppressed = true`, zeroes in-memory `{ popPriv, ticketToken, resumeToken }`, calls `NetworkingService.close()`, and renders a localized TH/EN notice (never looping `reconnect()`).
6. **Honest Scope Boundary:** This protocol secures 100% of authentication, tickets, and resume tokens at the application layer with **zero C++ engine changes**. Post-auth gameplay UDP packets (movement, chat, inventory) remain unencrypted SLikeNet UDP until an explicit post-Alpha native transport milestone (`M8`/`M9`).

---

### 9. Secure Launcher-to-SkyMP Client Handoff (AR-09)

- **Exact Hook Point (`skyrim-rp-launcher/src/main/launch.ts:8-11`):** Strictly inside `M2.3`, after `revalidate()` confirms CAS + runtime `ready === true` and `isGameRunningOrUnsafe() === false`, right before `startSkse(executable, cwd)`:
  1. Generate ephemeral Ed25519 `(popPriv, popPub)` in Electron Main Process.
  2. Call `POST /v1/game-tickets` using `electron.safeStorage`-decrypted access token.
  3. Atomically write JSON handoff file (`0600` / Windows current-user-only NTFS ACL, symlink-refused via `lstat`, single-purpose path `%LOCALAPPDATA%\FrostveilLauncher\handoff\launch-ticket.json` or game-adjacent restricted path verified in `M2.3`) containing `{ schemaVersion: 1, ticketId, ticketToken, popPrivHex, serverId, serverAuthPubKeyHex, serverKeyId, expiresAt }`.
  4. **NEVER** pass tickets, tokens, or `popPriv` via Windows CLI arguments, environment variables inherited by child tools, `skymp5-client-settings.txt` (printed to console at `skympClient.ts:19`), or `diagnostics.json` (extend `redactSensitiveText` at `index.ts:217` for `fv_tkt_`, `fv_rsm_`, `fv_rt_`, `fv_at_`, `popPriv`).
  5. Spawn `skse64_loader.exe`.
- **Client Consume & Guaranteed Wipe:** `authService.ts` reads the handoff file once on `onAuthNeeded()`, **immediately overwrites with zeros and unlinks the file** before opening UDP, and stores `{ ticketId, ticketToken, popPriv }` in volatile `sp.storage` RAM only. Launcher also runs a fallback cleanup timer (`expiresAt + 15s` or on `SkyrimSE.exe` exit / Launcher quit) to wipe any unconsumed handoff file.

---

### 10. SkyMP Server Admission Gate, Slot-Reuse & Live Control Plane (AR-10)

Exact TypeScript-only changes scoped to `M2.4`/`M2.5` (ZERO `scam_native.node` edits):

1. **Secret Isolation (`settings.ts:312` Defect Fix):** `settings.ts:312` writes `server-settings-merged.json` to disk. Therefore, `FROSTVEIL_PLATFORM_API_SECRET` and `FROSTVEIL_SERVER_ED25519_PRIVATE_KEY` MUST be loaded exclusively from environment variables or a restricted external secret file outside `server-settings.json` (never merged or dumped).
2. **Raw Token & Key Log Leak Remediation:** Remove/redact `login.ts:53` (URL-path token/masterKey), `login.ts:77` (logs `masterKey`), `login.ts:104` (broadcasts raw session to `MasterApiBalanceSystem`), `login.ts:231` (`JSON.stringify(gameData)`), `login.ts:239` (raw `gameData`), and `authService.ts:433` (raw auth file dump). Disable `MasterClient`, `MasterApiBalanceSystem`, and `gateway.skymp.net` HTTP calls (`server-info-ignore: true`) when `frostveilAuth.enabled === true`.
3. **4-Invariant Slot-Reuse Protection:** Assign a monotonic 64-bit `connectionSeq` per `connect(userId)` event. Capture `(userId, guid, ip, connectionSeq)` before any async HTTPS call to Platform API. Before `setUserActor` / `spawnAllowed`, synchronously assert:
   - `ctx.svr.isConnected(userId) === true`
   - `ctx.svr.getUserGuid(userId) === capturedGuid`
   - `ctx.svr.getUserIp(userId) === capturedIp`
   - `currentConnectionSeq.get(userId) === capturedSeq`
   On mismatch, abort spawn and asynchronously call `POST /v1/game-sessions/:id/end` (`SLOT_REUSED_ABORT`).
4. **Simultaneous Login & Duplicate Character Prevention (`PartOne.cpp:204` / `ActorsMap.h:15` Audit):** Native `SetUserActor` overwrites the user-actor mapping without disconnecting the prior `userId`. `login.ts` + `spawn.ts` MUST enforce a per-`skympProfileId` single-flight async mutex: if `oldUserId = ctx.svr.getUserByActor(actorId)` is connected, send non-reconnecting `frostveilSessionSuperseded`, call `ctx.svr.setUserActor(oldUserId, 0)` FIRST (preventing `Spawn.disconnect(oldUserId)` from calling `setEnabled(actorId, false)` on the new owner's actor!), then call `ctx.svr.kick(oldUserId)` (`ScampServer.cpp:787`). Guard `Spawn.disconnect(userId)` to disable `actorId` ONLY when `ctx.svr.getUserByActor(actorId) === userId`.
5. **Live Control Plane (`<= 5s` Revocation/Ban/Kick/Role Sync):** `skymp5-server` runs an authenticated outbound heartbeat (`POST /v1/servers/:serverId/heartbeat` every `5s`) requiring zero inbound public port on the game server. Pending `server_control_commands` execute immediately:
   - `KICK_SESSION` / `BAN_ACCOUNT` / `REVOKE_SESSION`: send non-reconnecting rejection packet -> clear `rp-gamemode` dialogue/studio/admin leases -> `setUserActor(userId, 0)` -> `ctx.svr.kick(userId)` -> `ack` command.
   - `SYNC_ROLES` / `SYNC_MUTES` / `FREEZE_CHARACTER`: update server-private actor state `private.frostveil.v1.auth` live; if a staff role is revoked, immediately terminate active NPC Studio / Blueprint Studio / Admin sessions.
6. **Outage Fail-Closed & Event-Loop Protection:** All SkyMP->Platform HTTPS calls use `3000ms` timeout, max `1` idempotent retry on `redeem`, and a circuit breaker (`5` consecutive failures -> `10s` open) so `server.tick()` (`index.ts:226`) never starves. New joins fail closed (`loginFailedPlatformUnavailable`); already-connected players remain online cleanly while privileged staff mutations fail closed.
7. **Boot-Time `offlineMode` Fail-Closed Isolation:** Refuse server startup (`process.exit(1)`) if `offlineMode === true` AND (`listenHost !== '127.0.0.1'` OR `uiListenHost !== '127.0.0.1'` OR `FROSTVEIL_ENV ∈ {alpha, staging, production}` OR `frostveilAuth.enabled === true`). When `offlineMode === false`, completely disable `LocalAdminAuthority` (`local-authority.ts`) and reject `profileId`-only packets immediately with `loginFailedAuthRequired` + `ctx.svr.kick(userId)`.

---

### 11. RBAC, Whitelist & Moderation Architecture (AR-11)

| Role (`rank`) | MFA Required | Core Permissions | Game & Studio Authority |
|---|---|---|---|
| `owner` (`100`) | Mandatory (+ 15m step-up) | Full platform, RBAC grant/revoke any role, legacy migration, key rotation approval, break-glass | All `/mod` + NPC Studio + Blueprint Studio + Economy/Item audited adjustments |
| `admin` (`80`) | Mandatory (+ 15m step-up) | Whitelist decisions, ban/unban, mute/kick/warn/freeze, grant/revoke `moderator`/`helper`, view audit logs | `/mod` suite + NPC Studio + Blueprint Studio + `/a` staff chat |
| `moderator` (`60`) | Mandatory (+ 15m step-up for perm actions) | Whitelist review, temp-ban (`<= 7d`), kick/mute/warn/freeze, player lookup, handle support/appeals | `/mod kick|ban|mute|warn|freeze|goto|bring|heal|revive|announce|players`, `/a` |
| `helper` (`40`) | Mandatory for staff portal/tools | Answer support tickets, `/mod warn|goto|heal|players`, `/a`, read-only player status | No ban, no RBAC, no economy mutation, no Blueprint/NPC destructive actions |
| `player` (`10`) | Optional (encouraged) | Manage own account, MFA, sessions, linked IDs, whitelist app, own support/appeals | Standard RP gameplay (`M3`–`M6`); zero staff/studio access |

- Every API route and every `rp-gamemode` command enforces RBAC server-side from `private.frostveil.v1.auth` (synced at login and live via `SYNC_ROLES`), completely independent of UI visibility.
- `LocalAdminAuthority` (`local-authority.ts`) remains strictly isolated to `offlineMode: true` loopback dev runs.

---

### 12. Legacy Character & Economy Migration Strategy (AR-12)

Read-only inventory of `skymp/build/dist/server/` verified on `2026-12-10`:
- `rp-world/changeForms`: **`54` files** — containing **`1` player profile record** (`0.json`, `profileId: 1`, `hasIdentity: true`, `hasCourier: true`; remaining 53 are world/NPC/object ChangeForms).
- `rp-economy`: **`11` files** — keyed by `sha256(profileId + '\n' + cellKey(formDesc))` (`economy-service.ts:21`).
- `rp-npcs`: **`65` files** · `rp-npc-presets`: **`25` files** · `rp-blueprints`: **`45` files**.

#### Zero-Loss Migration Protocol (`M2.4`)
1. **Zero Auto-Claim:** Fresh registrations allocate `skympProfileId >= 10000` (`skymp_profile_id_seq`). Legacy IDs `1..9999` can NEVER be claimed automatically by user registration or matching display names.
2. **Admin-Authored Manifest (`legacy-migration-manifest.json`):** Contains `{ schemaVersion: 1, serverId, entries: [{ legacyProfileId, expectedChangeFormFile, expectedFormDesc, expectedEconomyJournalHash, targetAccountId, targetRpName, reason }], approvedByOwnerAccountId, manifestSha256 }`.
3. **Mandatory Pre-Migration Backup:** Snapshot `rp-world`, `rp-economy`, `rp-npcs`, `rp-npc-presets`, `rp-blueprints`, and PostgreSQL (`pg_dump --format=custom`) with SHA-256 verification receipt BEFORE apply.
4. **Mandatory `--dry-run` Validation:** Verifies every `legacyProfileId` exists in `rp-world/changeForms`, matches `expectedFormDesc` & `expectedEconomyJournalHash`, has no duplicate mapping in manifest or DB, and `targetAccountId` exists and is `ACTIVE`.
5. **Idempotent DB Apply:** Single PostgreSQL transaction inserts `characters(account_id, skymp_profile_id = legacyProfileId, migrated_from_legacy = true)` and appends `LEGACY_PROFILE_MIGRATED` to `audit_events`. **Zero bytes modified in `rp-world` or `rp-economy`** — preserving 100% of balances, Courier progression, permits, `private.rp.v1.identity`, and `rpMapDiscoveryStateV1`.
6. **Non-Destructive Rollback:** Revert PostgreSQL migration records / restore DB snapshot; `rp-world` and `rp-economy` remain untouched.

---

### 13. Threat Model & Security Verification Matrix (AR-13)

| Threat ID | Threat Scenario | Concrete Mitigation Boundary | Verification Target (`M2.8`) |
|---|---|---|---|
| `TM-01` | Plaintext UDP ticket/resume sniffing or MitM replay | App-layer Ed25519 Server Identity + Ephemeral X25519 + ChaCha20-Poly1305 + Ed25519 PoP over `CustomPacket` | Packet-capture test verifies zero plaintext tokens; forged server sig & replayed ciphertext rejected |
| `TM-02` | Raw token/secret leak in server/client/launcher logs or `server-settings-merged.json` | Remove log dumps (`login.ts:53,77,231,239`, `authService.ts:433`); env/secret-file only; `redactSensitiveText` regexes | Automated log/file grep test across login success, failure, and diagnostics export = `0` matches |
| `TM-03` | `offlineMode` / `profileId` spoofing on non-loopback server | Boot-time fail-closed guard (`process.exit(1)`); `profileId`-only packet rejected + kicked; `LocalAdminAuthority` disabled | Automated startup negative test + unauthenticated `profileId` injection test |
| `TM-04` | Single-use ticket replay / cross-server use / post-ban entry | Atomic conditional `UPDATE` on `game_tickets`; `server_id` + `pop_public_key` + active ban/whitelist re-check at redeem | Concurrent 20-request redeem race test = exactly `1` `200`, `19` `409`; wrong `server_id` rejected |
| `TM-05` | Refresh token theft or resume token theft | Rotating refresh tokens with `token_family_id` reuse revocation; dual-slot `20s` unacked resume grace + post-ACK reuse revocation | Reuse of rotated refresh/resume token revokes entire family/session + logs `HIGH` audit event |
| `TM-06` | Simultaneous login / duplicate character / `SetUserActor` disconnect race | DB partial unique `ACTIVE` index + per-profile server single-flight lock + `setUserActor(old, 0)` before `kick(old)` | Simultaneous 2-socket login test confirms old socket kicked, actor stays enabled for new socket |
| `TM-07` | UDP slot reuse (`userId`) race during async HTTP redeem | 4-invariant check (`isConnected`, `guid`, `ip`, monotonic `connectionSeq`) before spawn | Fault-injected disconnect + fast slot reuse during slow HTTP redeem aborts spawn cleanly |
| `TM-08` | Account linking hijack / silent email merge / Steam ownership spoof | Zero silent email merge; `UNIQUE(provider, provider_user_id)`; 15m re-auth required; Steam never bypasses runtime check | Cross-account link collision (`409`), unverified email-match isolation, stale re-auth rejection (`403`) |
| `TM-09` | Staff privilege escalation / IDOR / BOLA / MFA bypass | Backend RBAC independent of UI; rank hierarchy check; mandatory staff MFA + 15m step-up; ownership scoping on tickets/characters | Full role×endpoint authz matrix test + cross-user IDOR tests (`403`/`404`) |
| `TM-10` | Platform API or DB outage causing bypass or tick freeze | Fail-closed admission (`503`), `3000ms` timeout, circuit breaker, zero `offlineMode` fallback; online players stay unaffected | Outage chaos test verifies new login denied, `server.tick()` latency unaffected, zero fallback |
| `TM-11` | Legacy `profileId: 1` hijack by newly registered user | Reserved `1..9999` range vs sequence `>= 10000`; admin-authored manifest only | Registration sequence test verifies `skympProfileId >= 10000`; spoofed claim rejected |
| `TM-12` | Public exposure of SkyMP `/rpc`, `/metrics`, or Blueprint Studio `:3210` | Loopback-only `uiListenHost: 127.0.0.1` & `:3210`; Staff Dashboard never proxies raw `/rpc` | Boot-time bind check + network boundary test |

---

### 14. Key Management & Secret Rotation (AR-14)

| Secret / Key Material | Algorithm & Length | Storage Boundary | Rotation Policy (Zero Downtime) |
|---|---|---|---|
| **Server Identity Keypair** (`server_auth_ed25519`) | Ed25519 | Private key in env/restricted server secret file (NEVER `server-settings.json` or Git); public key (`keyId`) pinned in Launcher signed distribution metadata | Dual-public-key overlap (`active` + `next` `keyId` published before private key switchover); `180–365d` cadence or immediate on compromise |
| **Server-to-Platform API Secret** | 256-bit random HMAC/Bearer (`keyId`) | Platform secret store / env + Game Server restricted secret file | Dual-active `keyId` window (`7d` overlap); revoke old `keyId` after server reload |
| **MFA TOTP Encryption Key (KEK)** | AES-256-GCM (`totp_key_id`) | Platform env / future KMS (never in DB) | Key version tagged per `mfa_credentials.totp_key_id`; background re-encrypt script on rotation |
| **Session / Cookie / Token Pepper** | 256-bit CSPRNG | Platform env / secret store | Versioned HMAC verification keys; immediate rotation revokes compromised tokens |
| **PostgreSQL Credentials** | Distinct roles: `frostveil_migrator` (DDL), `frostveil_app` (DML, **append-only** `INSERT`/`SELECT` on `audit_events`), `frostveil_readonly` (backup/reporting) | Separate env vars / secret files; never superuser for app runtime | Standard credential rotation with brief connection pool reload |

---

### 15. Backup, Restore & Rollback Strategy (AR-15)

- **Coordinated Backup Unit:** `pg_dump --format=custom --no-owner` (PostgreSQL Account DB) + consistent snapshots of `rp-world/`, `rp-economy/`, `rp-npcs/`, `rp-npc-presets/`, `rp-blueprints/` + SHA-256 manifest.
- **Restore Drill Requirement (`CA-INF-06`):** Before Closed Alpha opens, execute a full isolated restore drill proving PostgreSQL + `rp-world` + `rp-economy` restore with exact `skympProfileId` parity and zero balance/character loss.
- **Schema Migration Safety:** All Prisma migrations follow **expand-and-contract** (additive first, destructive column/table drops only in a later verified release). Application rollback reverts binaries/configs cleanly without wiping PostgreSQL tables or `rp-world`/`rp-*` data.

---

### 16. Phased Delivery: M2-Alpha vs M2-Full (AR-16)

| Capability | **M2-Alpha Minimum Secure Platform** (Closed Alpha Blocker) | **M2-Full Platform** (Post-Alpha / Full Self-Service) |
|---|---|---|
| **Included Milestones** | `M2.1`, `M2.2` (Core MFA/Sessions + optional Discord), `M2.3`, `M2.4`, `M2.5`, `M2.8-Alpha` + minimal Alpha onboarding/staff admin endpoints (or thin Next.js auth/whitelist/ban pages) | `M2.6` (Full Player Web Portal), `M2.7` (Full Staff Web Dashboard, Support Tickets, Ban Appeals, Analytics), `M2.8-Full` |
| **Identity & Security** | Account/Character UUIDs, Argon2id, Email Verify, OAuth 2.1/PKCE, Staff MFA, Two-Token PoP/AEAD Admission, Live Kick/Ban/Role Sync, Legacy Migration, Append-Only Audit | Full self-service WebAuthn/Passkey management UI, device history viewer, Steam link UI, GDPR/privacy export & anonymization portal |
| **Moderation & Ops** | Whitelist gate, `/mod` in-game suite, audited API/minimal staff UI for approve/ban/mute/role grant | Full Staff Dashboard (search, online monitor, ticket/appeal queues, audit log explorer, security alert inbox) |

---

### 17. Implementation Dependency Map for M2.1–M2.8 (AR-17)

| Milestone | Depends On | Primary Write Surface | Exit Gate |
|---|---|---|---|
| **`M2.0` (This Spec)** | `M1-A` (`OWNER_ACCEPTED`), read-only audit | `skymp/docs/ai/` design & spec docs only | Gate D PASS + Owner Acceptance of M2.0 package |
| **`M2.1` Account Core** | `M2.0` (`ACCEPTED`), local PostgreSQL 17/18 | New `frostveil-platform/` (`accounts`, `characters`, `sessions`, `audit`, Prisma schema) | Unit/integration tests + Argon2id benchmark + append-only DB role test |
| **`M2.2` External IDs, MFA & Security** | `M2.1` | `frostveil-platform/` (`auth`, `external-identities`, OAuth 2.1/PKCE, `otpauth`, SimpleWebAuthn) | PKCE/MFA/reuse-detection/no-email-merge automated tests |
| **`M2.3` Launcher Auth & JIT Tickets** | `M2.1`, `M2.2`, frozen `v0.2.0` (`66c17321`) preserved | `skyrim-rp-launcher/` (`v0.3.0` candidate: RFC 8252 PKCE, `safeStorage`, JIT PoP ticket, handoff file) | Launcher Gate C + Playwright auth smoke + zero CAS regression + zero log leaks |
| **`M2.4` SkyMP Admission & Legacy Migration** | `M2.0`, `M2.1`, `M2.3` | `skymp/skymp5-server/ts/` + `skymp/skymp5-client/src/` (signed JS) + `rp-gamemode/` bridge + migration CLI | Zero C++ diff; packet-capture crypto test; slot-reuse/duplicate-session/outage tests; legacy `profileId: 1` dry-run |
| **`M2.5` RBAC, Whitelist, Moderation & Control Plane** | `M2.1`, `M2.2`, `M2.4` | `frostveil-platform/` + `skymp/rp-gamemode/` | 5-role authz matrix, live 5s kick/ban/role-demotion Studio close, persistent mute, audit hash-chain verification |
| **`M2.6` Player Web Portal** | `M2.1`, `M2.2`, `M2.5` | `frostveil-platform/web/` (Next.js 16) | CSRF/cookie/BOLA/IDOR tests + Playwright portal flows |
| **`M2.7` Staff Web Dashboard & Support** | `M2.5`, `M2.6` | `frostveil-platform/web/` (Next.js 16) | Staff MFA step-up enforcement, zero `/rpc` proxy exposure, audit viewer tests |
| **`M2.8` Platform Security Qualification** | `M2.1`–`M2.5` (`Alpha`) / `M2.6`–`M2.7` (`Full`) | Cross-component security test suite + Gate D | Full `TM-01`–`TM-12` verification + packaged Launcher regression + Owner sign-off |

---

### 18. Mandatory Deep-Audit Evidence Summary (DA-01–DA-15)

| Audit ID | Deep-Audit Question | Verified Source Evidence | Binding Architectural Resolution |
|---|---|---|---|
| `DA-01` | Raw token exposure in client/server logs | `login.ts:53,77,104,231,239`; `authService.ts:433`; `skympClient.ts:19`; `settings.ts:312` | `POST` JSON body (zero URL tokens); strip all credential logging; env/secret-file outside `server-settings.json`; extend `redactSensitiveText` (`index.ts:217`). |
| `DA-02` | Token interception & replay on UDP/RakNet | `Networking.cpp:56-169`, `MpClientPlugin.cpp:12-114` (zero `InitializeSecurity`/`LIBCAT_SECURITY`) | Proven plaintext UDP -> never send raw tickets/resume tokens over UDP; single-use `serverNonce` + Ed25519 PoP stops replay. |
| `DA-03` | App-layer encryption / PoP without transport confidentiality | `Networking.cpp:56-169`; Main Menu sync-only JS at `networkingService.ts:272-274` & `mainServerFormIdProfile.ts:48-50` | Mandatory app-layer Server Ed25519 + Ephemeral X25519 + HKDF-SHA256 + ChaCha20-Poly1305 + Client Ed25519 PoP via synchronous `@noble/*`. |
| `DA-04` | Single-use admission ticket vs automatic reconnect | `networkingService.ts:122-132`, `authService.ts:607-648` (unconditional reconnect resends stored session) | Two-Token Protocol: single-use admission ticket -> volatile RAM-only `resumeToken` + `reconnectSuppressed` on hard auth denial. |
| `DA-05` | Cold Skyrim startup > ticket TTL | HDD/shader cold boot 60–180s; Launcher `GameLauncher.play()` (`launch.ts:8-11`) | `180s` default TTL (`120–300s` cap) safe via asymmetric PoP + immediate wipe on read; clean `loginFailedTicketExpired` TH/EN relaunch prompt. |
| `DA-06` | Lost response after atomic ticket redemption | `login.ts:51-71` (non-idempotent retries) + UDP delivery boundary | `Idempotency-Key: <redeemAttemptId>` (`15s` exact-match cache for same server+guid) + `RELIABLE_ORDERED` `frostveilSessionEstablished` + `frostveilSessionAck`. |
| `DA-07` | Lost response after resume token rotation | Transient double-drop during RakNet reconnect | Dual-slot `previous_resume_hash` (`20s` grace ONLY while `resume_acked_gen < current`); reuse after ACK/grace revokes whole `game_session`. |
| `DA-08` | Simultaneous login & duplicate character sessions | `PartOne.cpp:175-221` & `ActorsMap.h:13-15` (overwrites binding without kicking old `userId`) | DB partial unique `ACTIVE` index + per-profile server lock + `setUserActor(old, 0)` before `ctx.svr.kick(old)` (`ScampServer.cpp:787`) + guarded `Spawn.disconnect`. |
| `DA-09` | Live session revocation, ban, kick, role change | `ScampServer.cpp:787` (`Kick`), `discordBanSystem.ts:67` (only called `setEnabled(false)`) | Outbound 5s server control-plane heartbeat/outbox (`server_control_commands`) executes kick/ban/mute/role sync & kills active Studio/Blueprint sessions live. |
| `DA-10` | Platform API & Database outage | `login.ts:40-48` (`retries: 10`, no timeout); `index.ts:226` (shared `server.tick()` event loop) | `3000ms` timeout, max `1` idempotent retry, circuit breaker; new joins & staff mutations fail closed (`503`); existing players stay online; zero `offlineMode` fallback. |
| `DA-11` | Slot reuse race conditions | `Networking.cpp:378-393` (`IdManager` frees/reuses slots); `NetworkingCombined.h:133-154`; `login.ts:106-115,199-204` | 4-invariant check (`isConnected`, `guid`, `ip`, monotonic `connectionSeq`) synchronously before `setUserActor`/`spawnAllowed` + orphan session release. |
| `DA-12` | MFA for Staff | `local-authority.ts` (offline localhost only); zero remote staff MFA today | Mandatory TOTP (`otpauth`) / Passkey (`@simplewebauthn/server`) for `owner|admin|moderator` (and `helper` for staff actions) + `15m` step-up + break-glass CLI runbook. |
| `DA-13` | Recovery & legacy profile ownership | `rp-world/changeForms` `54` files (`0.json` `profileId: 1`), `rp-economy` `11` files (`economy-service.ts:21`) | Reserved legacy range `1..9999` vs fresh `>= 10000`; admin-authored manifest + backup + `--dry-run` + rollback; reset invalidates all sessions & keeps staff MFA intact. |
| `DA-14` | `offlineMode` isolation | `login.ts:100-101,233-240`; `start-server.cjs:36`; `local-authority.ts:5-8` | Boot-time `process.exit(1)` if `offlineMode=true` on non-loopback or Alpha/Prod; `LocalAdminAuthority` disabled when `offlineMode=false`; `profileId`-only kicked. |
| `DA-15` | Zero Native C++ Engine Modification Proof | `ScampServer.cpp:81-145` (all required APIs exposed); `authService.ts:2` (`fs` available); `Networking.cpp` unchanged | **CONFIRMED:** 100% of M2 executes in Node/TS (`skymp5-server`, `rp-gamemode`, `frostveil-platform`, Launcher) + signed `skymp5-client.js`; `scam_native.node` (`e7a9da57...`) stays untouched. |

## Scope

Once Owner approves `M2.0` (`account-platform-arch-m20` Revision 1), execution produces the formal, review-verified `M2.0` Specification Package under `skymp/docs/ai/platform-m20/` (documentation and contract files only):
1. `ARCHITECTURE_AND_STACK_ADR.md` — Finalized module boundaries, diagrams, and verified dependency decision record.
2. `PRISMA_SCHEMA_SPEC.md` + `schema.draft.prisma` — Complete PostgreSQL 17/18 + Prisma 7 data model, SQL constraints/partial indexes, and DB role privilege DDL.
3. `OPENAPI_V1_SPEC.yaml` — Valid OpenAPI 3.1 contract covering every platform & server-control endpoint, auth scheme, rate limit, and `RFC 9457` error schema.
4. `GAME_ADMISSION_PROTOCOL_SPEC.md` — Complete Two-Token + App-Layer Crypto (Ed25519/X25519/ChaCha20-Poly1305) + Reconnect + Control-Plane Protocol and exact file-by-file integration contracts for `skymp5-server`, `skymp5-client`, `rp-gamemode`, and `skyrim-rp-launcher`.
5. `THREAT_MODEL_AND_KEY_MGMT.md` — Full threat model (`TM-01`–`TM-12`), 15-point deep-audit traceability, key rotation schedules, and `M2.8` Security Test Plan.
6. `LEGACY_MIGRATION_AND_DR_PLAN.md` — Manifest JSON schema, dry-run/apply/rollback runbook for existing `rp-world`/`rp-economy` data, and coordinated PostgreSQL + SkyMP backup/restore drill.
7. `M2_ROLLOUT_AND_DEPENDENCY_MAP.md` — `M2-Alpha` vs `M2-Full` rollout split and executable dependency map for `M2.1`–`M2.8`.

## Exclusions

- **NO `M2.1` Implementation:** Zero creation of `frostveil-platform/` runtime source, Fastify server, PostgreSQL database, Prisma client, or Next.js web portal during `M2.0`.
- **NO Runtime Code Edits:** Zero edits to `skymp/skymp5-server/`, `skymp/skymp5-client/`, `skymp/rp-gamemode/`, `skymp/blueprint-editor/`, or `skyrim-rp-launcher/src/main/`.
- **NO Native C++ Rebuild:** Zero edits or rebuilds of `scam_native.node` (`e7a9da57...`) or `mpClientPlugin`.
- **NO New SkyMP Game Server:** Never provision or design a replacement game server.
- **NO Production Infrastructure Provisioning:** Zero paid cloud hosting, domain purchase, R2/GitHub production metadata modification, or secret creation.
- **NO M0 Modification or Conflation:** M0 operational observations are reported separately and never altered by `M2.0`.
- **NO Inflated Verification Claims:** `M1-B` remains `DEFERRED`, historical native crash `0xC0000005` remains `BLOCKED`, `PUBLIC_RELEASE_READY` remains `false`, `CLOSED_ALPHA_READY` remains `false`, and zero `MULTIPLAYER_VERIFIED` claims are made.

## Constraints

- **NO NEW SKYMP GAME SERVER** — reuse the single authorized SkyMP server (`skymp/build/dist/server`, UDP `7777`).
- **NO REBUILD OF ACCEPTED SYSTEMS** — preserve Launcher V2/V3 & Per-File CAS (`66c17321`), NPC Studio G3.1, Blueprint Studio, Courier progression, `EconomyJournal` and existing balances, and all existing NPC UUIDs (`Clerk`, `Warrior`, `HomHom`) & player data.
- **Privacy & Anti-Invasiveness:** No invasive hardware fingerprinting (HWID/SMBIOS/disk serial harvesting).
- **Network Hygiene:** No public exposure of SkyMP `/rpc`, `/metrics`, or Blueprint Studio (`127.0.0.1:3210`).
- **Secret Hygiene:** Zero private keys, tokens, passwords, or production secrets in logs, documentation, `server-settings.json`, or chat.
- **Honest Evidence Taxonomy:** Clearly distinguish specification/design (`PROPOSED`/`SPEC_VERIFIED`), automated (`AUTO_VERIFIED`), single-client (`SINGLE_CLIENT_VERIFIED`), and real 2-client (`MULTIPLAYER_VERIFIED`) evidence.

## Dependencies

- Launcher commit: none
- Required tools: git, node, npm, powershell

Verified read-only baseline at M2.0 Proposal Revision 1 intake (`2026-12-10`, Asia/Bangkok):
- **SkyMP (`skymp/`):** Clean `dev/npc-activation-g241d` at `f309d000c6f04c3b69804dd2863f137bbdac82e6` (synced with `frostveil/dev/npc-activation-g241d`); deployed `M1-A` bundle SHA-256 `fc965c72873134809a8eb8b4bca6842ec36faafb715e82dfbdcaab01626e5cf1` (`start-server.cjs --check` `verifiedFiles: true`); matched `scam_native.node` (`e7a9da57...`) & `scam_native.pdb` (`bdcb00f1...`); server stopped (`0` open ports).
- **Launcher (`skyrim-rp-launcher/`):** Clean `dev/steam-runtime-normalization` & `main` at `11e1d4f886f9a6e4af8d17fed085137992f04171` (M0 workflow fix over `a51aa303`); `git diff --stat 66c17321 -- src/main` empty (`v0.2.0` CAS runtime 100% untouched). `Launcher commit: none` is declared so independent M0 workflow ops on `skyrim-rp-launcher` do not invalidate `M2.0` documentation handoff pins.
- **M0 Operational Note (Tracked Separately):** `Frostveil Metadata Renewal` scheduled health checks succeeded (`2026-12-09T03:47Z`, `21:09Z`) with renew steps skipped (`> 96h` remaining; first scheduled live renewal window opens after `2026-12-11T16:20Z`). Independent Watchdog scheduled runs on `a51aa303` failed on `npm ci` lockfile drift, fixed in `11e1d4f8` (`workflow_dispatch` PASS `2026-12-10T07:46Z`; next scheduled watchdog run pending).

## Risk Register

| Risk ID | Risk Description | Severity | Mitigation in M2.0 Spec | Owning Milestone |
|---|---|---|---|---|
| `R-01` | Plaintext UDP gameplay traffic mistaken for encrypted transport | High | Encrypt & authenticate 100% of auth/ticket/resume packets at app layer; explicitly document post-auth gameplay plaintext boundary until native DTLS milestone | `M2.0`, `M2.4`, `M8`/`M9` |
| `R-02` | Async WebCrypto Promises hanging in Skyrim Platform Main Menu | Critical | Mandate synchronous pure-JS `@noble/curves`, `@noble/ciphers`, `@noble/hashes` in `skymp5-client.js` | `M2.0`, `M2.4` |
| `R-03` | Cold Skyrim SE startup exceeding short ticket TTL on slow drives | Medium | Default `180s` PoP-bound single-use TTL (`120–300s` cap) + immediate file wipe + clean localized expiry prompt | `M2.3`, `M2.4` |
| `R-04` | Lost redeem/resume responses locking out legitimate players | High | `15s` idempotent `redeemAttemptId` cache + `20s` unacked `previous_resume_hash` dual-slot grace with reuse revocation | `M2.1`, `M2.4` |
| `R-05` | `server-settings-merged.json` leaking platform API secret or Ed25519 key | Critical | Mandate env-var / external restricted secret file loading outside `server-settings.json` | `M2.4`, `M2.8` |
| `R-06` | Native `ActorsMap.Set` duplicate-session / disconnect disable race | High | DB partial unique `ACTIVE` index + per-profile server lock + `setUserActor(old, 0)` before `kick(old)` + guarded `Spawn.disconnect` | `M2.4`, `M2.8` |
| `R-07` | Platform/DB outage blocking `server.tick()` or triggering offline fallback | High | `3000ms` bounded timeouts, circuit breaker, fail-closed `503` on new joins, boot-time `offlineMode` guard | `M2.4`, `M2.8` |
| `R-08` | Legacy `profileId: 1` claimed or overwritten by new user | Critical | Reserve `1..9999` for manifest migration; `skymp_profile_id_seq` starts at `10000`; mandatory backup + `--dry-run` | `M2.1`, `M2.4` |
| `R-09` | Owner/Staff MFA lockout blocking server administration | Medium | 10 single-use recovery codes + offline audited host/DB break-glass CLI runbook | `M2.2`, `M2.5` |
| `R-10` | Windows Node 24 native addon build failures (`node-gyp`) | Medium | Select `@node-rs/argon2` (NAPI-RS MSVC prebuilts) and Rust-free Prisma 7 (`@prisma/adapter-pg` + `pg`) | `M2.1` |

## References

- **Fastify v5 Official Docs & LTS Policy:** https://fastify.dev/ · https://fastify.dev/docs/latest/Reference/LTS/ (v5.12.x, Node 20–24 support verified Dec 2026)
- **Prisma ORM v7 & PostgreSQL Driver Adapters:** https://www.prisma.io/docs (`prisma@7.10.x` stable Rust-free TS/Wasm core + `@prisma/adapter-pg` + `pg`)
- **PostgreSQL Versioning & Support Policy:** https://www.postgresql.org/support/versioning/ (PG 17 EOL Nov 2029, PG 18 EOL Nov 2030)
- **Next.js 16 & Tailwind CSS v4:** https://nextjs.org/docs · https://tailwindcss.com/docs (`Next.js 16.5.x` Active LTS + React 19 + Tailwind CSS v4)
- **OWASP Password Storage Cheat Sheet:** https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html (Argon2id `m >= 19 MiB, t >= 2, p = 1` baseline; `100–300 ms` target; PHC format)
- **RFC 8252 (OAuth 2.0 for Native Apps) & OAuth 2.1 Draft:** https://www.rfc-editor.org/rfc/rfc8252 (Loopback IP literal `127.0.0.1`, ephemeral port, mandatory `S256` PKCE, `iss` validation)
- **RFC 6238 (TOTP) & WebAuthn / FIDO2:** `otpauth` (RFC 6238) · `@simplewebauthn/server` v14 (Node 22+/24)
- **Cryptography Libraries:** `@node-rs/argon2` (NAPI-RS prebuilts) · `@noble/curves` v2 & `@noble/ciphers` v2 & `@noble/hashes` (audited pure-JS sync crypto)
- **Frostveil Source Audit Anchors:** `skymp/skymp5-server/cpp/mp_common/Networking.cpp`, `NetworkingCombined.h`, `MpClientPlugin.cpp`, `ScampServer.cpp`, `PartOne.cpp`, `ActorsMap.h`, `skymp5-server/ts/{index,settings}.ts`, `skymp5-server/ts/systems/{login,spawn,masterClient,discordBanSystem,masterApiBalanceSystem}.ts`, `skymp5-client/src/services/services/{authService,networkingService,settingsService,skympClient,mainServerFormIdProfile}.ts`, `rp-gamemode/src/{engine/adapter,modules/economy/economy-service,modules/admin/local-authority}.ts`, `skyrim-rp-launcher/src/main/{launch,index}.ts`.
