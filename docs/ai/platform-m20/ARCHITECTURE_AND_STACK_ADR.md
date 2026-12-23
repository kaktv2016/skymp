# M2.0 — Independent Frostveil Account Platform: Architecture & Stack ADR

- **Milestone:** `account-platform-arch-m20` (Revision 1, pinned at `8bfc47fc`)
- **Date:** 2026-12-24 (Asia/Bangkok)
- **Status:** `SPEC_COMPLETE` (Docs/Spec Only — zero runtime code written in `M2.0`)
- **Binding Owner Direction:** `D2` (`FROSTVEIL_APPROVED_OWNER_DECISIONS.md`) — Independent self-owned Frostveil Account Platform, modular monolith first, zero dependency on `gateway.skymp.net`, preserving the single authorized SkyMP game server (`NO NEW SKYMP GAME SERVER`) and feature-frozen Launcher `v0.2.0` (`66c17321`).

---

## 1. High-Level System Architecture (`AR-01`)

The Frostveil Account Platform (`frostveil-platform/`, created only in `M2.1`) is a logically separate control plane for account identity, authentication, authorization, game admission tickets, moderation, audit logging, and web portals. It integrates with the existing SkyMP game server over authenticated HTTPS and with the Frostveil Launcher (`v0.3.0` in `M2.3`) over RFC 8252 loopback PKCE + JIT tickets.

```mermaid
flowchart LR
    subgraph PlayerHost["Player Machine (Windows x64)"]
        L["Frostveil Launcher (v0.3.0 in M2.3, preserves v0.2.0 CAS)"]
        B["System Browser (RFC 8252 PKCE + Web Portals)"]
        C["Skyrim SE 1.6.1170 + SKSE 2.2.6 + Signed skymp5-client.js"]
    end

    subgraph Platform["Frostveil Account Platform (Modular Monolith — M2.1+)"]
        API["Fastify 5 API (Node 24.11.1 / TS)\naccounts | auth | external-identities | sessions | tickets\ncharacters | rbac | whitelist | moderation | server-control | audit | support"]
        WEB["Next.js 16 Web Portals (M2.6 / M2.7)\nPlayer Portal + Staff Dashboard"]
        DB[("PostgreSQL 17/18 + Prisma 7 (@prisma/adapter-pg)")]
    end

    subgraph GameServer["Single Existing SkyMP Server (NO NEW GAME SERVER)"]
        S["skymp5-server TS + Untouched scam_native.node (UDP 7777)"]
        GM["rp-gamemode (Identity, Economy, Courier, NPC Studio G3.1)"]
        BP["Blueprint Studio (127.0.0.1:3210 Loopback Only)"]
        DATA[("rp-world + rp-economy + rp-npcs + rp-npc-presets + rp-blueprints")]
    end

    subgraph External["External Services"]
        R2["Cloudflare R2 (Live Per-File CAS + Auto-Renewed Metadata)"]
        EXT["Optional Linked Identities (Discord OAuth2, Steam OpenID)"]
    end

    L -->|"Signed CAS Sync (v0.2.0 preserved)"| R2
    L <-->|"RFC 8252 Loopback 127.0.0.1 PKCE"| B
    B <-->|"HTTPS Cookie Sessions + CSRF"| WEB
    WEB <-->|"Authenticated Internal API"| API
    L <-->|"HTTPS Bearer + Rotating Refresh + JIT Ticket"| API
    API <--> DB
    API -.->|"Optional Link Only (Zero Auto-Merge)"| EXT
    L -->|"NTFS-ACL Restricted Local Handoff File (Wiped on Read)"| C
    C <-->|"UDP 7777 + Sync App-Layer Ed25519/X25519/ChaCha20-Poly1305 Auth"| S
    S -->|"HTTPS Server-Auth Redeem / Resume / 5s Heartbeat Poll"| API
    S <--> GM
    GM <--> DATA
    BP <--> GM
```

### Why Modular Monolith First (Zero Microservices)

1. **Transactional Consistency Across Identity, Tickets & Audit:** Atomic ticket redemption (`game_tickets`), duplicate-session superseding (`game_sessions`), ban/whitelist re-verification (`moderation_actions`, `whitelist_applications`), and tamper-evident logging (`audit_events`) execute within a single PostgreSQL ACID transaction — eliminating distributed-transaction failure modes.
2. **Operational Simplicity for Closed Alpha (5–15 Players) -> Growth:** One TypeScript repository (`frostveil-platform/`), one Fastify API deployment unit, one PostgreSQL database, and one optional Next.js frontend package (`web/`).
3. **Hard Internal Boundaries:** Each domain owns its tables exclusively through typed service interfaces so future extraction remains low-friction if concurrency ever demands it.

---

## 2. Strict Internal Module Boundaries (`frostveil-platform/src/modules/`)

| Module | Owned Tables / Artifacts | Public / Internal Contract | Forbidden Cross-Module Access |
|---|---|---|---|
| `accounts` | `accounts`, `email_verifications`, `password_resets` | Account registration, email verify, password reset, status transitions, soft-delete anonymization | Never exposes `password_hash` outside `auth`; never writes `account_roles` |
| `auth` | `mfa_credentials`, `recovery_codes`, `oauth_auth_codes` | Argon2id password verify, OAuth 2.1/PKCE authorize/token, TOTP & WebAuthn MFA, 15m step-up checks | Never auto-merges accounts by matching email; never clears staff MFA on password reset |
| `external-identities` | `external_identities` | Discord OAuth2 & Steam OpenID link/unlink with 15m re-auth check | Never treats Steam ID as Skyrim SE game ownership; never queries `password_hash` |
| `sessions` | `auth_sessions` | Access/refresh token issuance, rotation, family reuse revocation, active device listing | Never stores plaintext tokens; never skips `token_family_id` revocation on reuse |
| `characters` | `characters`, `skymp_profile_id_seq` | Character CRUD, 1:1 `skympProfileId` mapping, admin legacy manifest import | Never auto-claims legacy `1..9999` profile IDs; never writes `rp-world` directly |
| `tickets` | `game_tickets`, `game_sessions` | JIT PoP-bound ticket issuance, atomic redeem, dual-slot resume, ACK/end | Never issues tickets for unverified/banned/suspended/unwhitelisted accounts |
| `rbac` | `roles`, `account_roles` | 5-role hierarchy (`owner|admin|moderator|helper|player`), rank comparison, permission guards | Never trusts client/UI role claims; blocks self-escalation & equal-rank modification |
| `whitelist` | `whitelist_applications` | Closed Alpha application submission & staff review queue | Never bypasses `APPROVED` gate for non-staff when whitelist mode is enabled |
| `moderation` | `moderation_actions` | Ban, suspend, kick, mute, warn, freeze, audited currency/item adjustments | Every mutation MUST atomically append an `audit_events` row and enqueue `server_control_commands` |
| `server-control` | `server_control_commands` | Outbound-poll heartbeat handler (`5s`), command delivery & ACK tracking | Never opens inbound public RPC endpoints on the SkyMP game server |
| `audit` | `audit_events` | Append-only event writer with SHA-256 hash chaining (`prev_hash`, `entry_hash`) and read/verify API | App DB role (`frostveil_app`) has zero `UPDATE`/`DELETE` grants on `audit_events` |
| `support` | `support_tickets`, `support_messages`, `ban_appeals` | Player support tickets & ban appeals with BOLA ownership checks | Never leaks another user's ticket or `is_internal_note = true` messages to players |

---

## 3. Six-Identifier Separation Contract (`AR-02`)

Frostveil permanently decouples platform identity from SkyMP engine internals via six non-interchangeable identifiers:

| # | Identifier | Format & Generator | Authority | Persistence & Lifecycle Rules |
|---|---|---|---|---|
| 1 | **`accountId`** | `UUIDv7` (time-ordered) | Frostveil Platform (`accounts.id`) | Permanent primary identity. Never reused. Soft-delete (`DELETED`) scrubs PII (`email`, `username`, `password_hash`) while retaining UUID FK integrity in `audit_events`. |
| 2 | **`characterId`** | `UUIDv7` | Frostveil Platform (`characters.id`) | Permanent RP Character identity owned by exactly 1 `accountId`. Supports future multi-slot expansion (`slot_index`; Alpha default max `1` active slot per player). |
| 3 | **`skympProfileId`** | Positive 32-bit `INTEGER` (`1..2147483647`) | Platform DB (`characters.skymp_profile_id` UNIQUE) | Engine-level mapping required by `ScampServer::GetActorsByProfileId` (`ScampServer.cpp:646`), `Spawn` (`spawn.ts:21`), `rp-gamemode/src/engine/ids.ts:20`, and `EconomyService` (`sha256(profileId + '\n' + cellKey(formDesc))`, `economy-service.ts:21`). **Range `1..9999` is strictly reserved for admin-manifest legacy migration; PostgreSQL sequence `skymp_profile_id_seq` starts at `10000`.** |
| 4 | **`nativeActorId` / `formDesc`** | Hex `0xffxxxxxx` / `formDesc` string (`"0"`) | SkyMP `rp-world` ChangeForm | Native actor object inside `rp-world/changeForms`. Platform records optional `legacy_form_desc` solely for migration reconciliation — never used for authentication or authorization. |
| 5 | **`externalProviderId`** | Tuple `(provider, provider_user_id)` | Third-party IdP (`DISCORD`, `STEAM`; future `GOOGLE` in `M9`) | Optional secondary link (`UNIQUE(provider, provider_user_id) WHERE unlinked_at IS NULL`). Never acts as primary key; never triggers silent email merge. |
| 6 | **`sessionId`** | `UUIDv7` | Platform (`auth_sessions.id` / `game_sessions.id`) | Distinct revocable session IDs separating Web/Launcher auth sessions from live SkyMP UDP game sessions. |

---

## 4. Architecture Decision Records — Verified Technology Stack (`AR-01`, `AR-16`)

### ADR-M20-01: Runtime & Language — Node.js `24.11.1` + TypeScript `5.x` (Strict)
- **Decision:** Run `frostveil-platform/` on Node.js `24.11.1` (exact workspace pin matching `skymp` and `skyrim-rp-launcher` GitHub Actions workflows) with TypeScript strict mode (`strict: true`, `noUncheckedIndexedAccess: true`).
- **Rationale:** Zero toolchain fragmentation across Launcher, SkyMP gamemode, and Account Platform; full native ESM/WebCrypto/NAPI-RS support on Windows x64 and Linux containers.

### ADR-M20-02: HTTP API Framework — Fastify `5.x` (`5.12.x`) + Zod + Security Plugins
- **Decision:** Use Fastify `5.x` with `fastify-type-provider-zod`, `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/cookie`, `@fastify/cors`, and `@fastify/swagger`.
- **Official Provenance (Verified Dec 2026):** Fastify v5 actively supports Node 20–24 (`https://fastify.dev/docs/latest/Reference/LTS/`).
- **Rationale:** Strict schema validation at route boundaries, low latency overhead on hot paths (`POST /v1/tickets/redeem`, `5s` server heartbeats), native `RFC 9457` error formatting, and automatic OpenAPI 3.1 contract verification.

### ADR-M20-03: Database & ORM — PostgreSQL `17`/`18` + Prisma `7.x` (`@prisma/adapter-pg` + `pg`)
- **Decision:** Standardize on PostgreSQL `17` (EOL Nov 2029) or `18` (EOL Nov 2030) with Prisma ORM `7.x` (`7.10.x` stable) using the explicit `@prisma/adapter-pg` + `pg` driver adapter.
- **Official Provenance (Verified Dec 2026):** PostgreSQL Versioning Policy (`https://www.postgresql.org/support/versioning/`); Prisma v7 docs (`https://www.prisma.io/docs`) introducing the Rust-free TypeScript/Wasm query engine with driver adapters (avoiding unstable Prisma 8 pre-releases).
- **Rationale:** Native `CITEXT`, partial unique indexes (`WHERE status = 'ACTIVE'`), `BIGSERIAL` append-only audit tables, row-level locking (`SELECT ... FOR UPDATE`), distinct PostgreSQL RBAC roles (`frostveil_migrator`, `frostveil_app`, `frostveil_readonly`), and zero native Rust query-engine binary download fragility on Windows.
- **Local Dev Constraint:** `M2.1`–`M2.8` run strictly against a local Windows PostgreSQL `17`/`18` service or local Docker PostgreSQL container. **Zero paid cloud database provisioning without separate Owner authorization.**

### ADR-M20-04: Password Hashing — `@node-rs/argon2` (Argon2id, OWASP Baseline)
- **Decision:** Use `@node-rs/argon2` (NAPI-RS Rust prebuilt binaries) configured with `Argon2id`, `version = 19`, `parallelism = 1`, `memoryCost >= 19456` KiB (OWASP floor; benchmarked target `47104` KiB `t=1` or `19456` KiB `t=2` achieving `100–300 ms` per hash on host), PHC output format (`$argon2id$v=19$...`).
- **Official Provenance (Verified Dec 2026):** OWASP Password Storage Cheat Sheet (`https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html`).
- **Rationale:** Ships prebuilt `win32-x64-msvc` binaries eliminating `node-gyp` / Visual Studio C++ build failures on Windows Node 24; `p = 1` prevents memory exhaustion under concurrent login floods.

### ADR-M20-05: MFA (TOTP & WebAuthn) — `otpauth` + `@simplewebauthn/server` `14.x`
- **Decision:** Use `otpauth` (RFC 6238 TOTP, SHA-1, 6 digits, 30s period, `±1` step drift with per-credential `last_used_time_step` replay blocking) and `@simplewebauthn/server` `14.x` (FIDO2/Passkeys).
- **Rationale:** Replaces largely unmaintained `otplib` with actively maintained, zero-dependency `otpauth`; SimpleWebAuthn v14 supports Node 22/24 natively. Mandatory for `owner`, `admin`, and `moderator` (and `helper` prior to staff operations).

### ADR-M20-06: SkyMP App-Layer Auth Cryptography — Synchronous `@noble/curves` `2.x` + `@noble/ciphers` `2.x` + `@noble/hashes`
- **Decision:** Bundle audited, zero-dependency, **100% synchronous** pure-JS `@noble/*` v2 primitives into signed `skymp5-client.js` (and matching `node:crypto` / `@noble/*` on `skymp5-server`) for Ed25519 Server Identity verification, Ephemeral X25519 key exchange, HKDF-SHA256, ChaCha20-Poly1305 AEAD, and Client Ed25519 PoP signatures.
- **Verified Engine Constraint:** Source inspection of `skymp/skymp5-client/src/services/services/networkingService.ts:273-274` proves Skyrim Platform's Main Menu ticks do **NOT** pump `uv_run`/Promise microtasks (`// in Main Menu ticks; run synchronously because JsEngine::Tick (uv_run/microtasks) only runs in-game after LoadGame`). Async `crypto.subtle` Promises would hang forever during pre-spawn login; synchronous `@noble/*` executes deterministically in `< 5 ms` per handshake with zero C++ engine modifications.

### ADR-M20-07: Web Portals (`M2.6` / `M2.7`) — Next.js `16.x` + React `19` + Tailwind CSS `4.x`
- **Decision:** Build the Player Portal (`M2.6`) and Staff Dashboard (`M2.7`) on Next.js `16.x` (Active LTS, App Router), React `19`, and Tailwind CSS `4.x`.
- **Official Provenance (Verified Dec 2026):** `https://nextjs.org/docs` & `https://tailwindcss.com/docs`. Aligns directly with `skyrim-rp-launcher`'s verified `react@19.3.0` and `tailwindcss@4.3.3` stack and shares the Dark Nordic / Glacial Iron visual design tokens cleanly without coupling builds.

### ADR-M20-08: External Login Scope (Closed Alpha vs Public Release)
- **Decision:** Closed Alpha (`M2.1`–`M2.5`) implements **Frostveil Email/Password (`M2.1`)** as primary identity plus optional **Discord OAuth2 & Steam OpenID (`M2.2`)** linked identities. **Google OAuth2** is intentionally deferred to Public Release (`M9`, once public domain + Privacy Policy + Google OAuth verification are ready) and requires only an additive enum extension (`GOOGLE`) on `external_identities` with zero schema refactoring.
