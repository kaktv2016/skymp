# M2.0 — Threat Model, Key Management & M2.8 Security Qualification Plan

- **Milestone:** `account-platform-arch-m20` (Revision 1, pinned at `8bfc47fc`)
- **Date:** 2026-12-24 (Asia/Bangkok)
- **Status:** `SPEC_COMPLETE`

---

## 1. STRIDE Threat Model Matrix (`TM-01`–`TM-12`)

| Threat ID | STRIDE Category | Concrete Attack Scenario | Mandatory Mitigation Boundary | `M2.8` Automated Verification Test |
|---|---|---|---|---|
| **`TM-01`** | Information Disclosure / Spoofing | Attacker sniffs plaintext UDP `7777` packets on LAN/Wi-Fi, hosts a rogue server to harvest tickets/resume tokens, or injects a forged `frostveilSessionAck` to force false resume-reuse revocation | App-layer `frostveilAuthChallenge` (Ed25519 Server Identity verified against Launcher-pinned pubkey) + Ephemeral X25519 + HKDF-SHA256 + ChaCha20-Poly1305 AEAD (`counter=1` cached bytes for `frostveilSessionEstablished`, `counter=2` encrypted `frostveilSessionAck` bound to `(userId, connectionSeq, expectedSessionId, expectedResumeGen)`) + Client Ed25519 PoP over `CustomPacket` | `M28-T01`: Packet-capture integration test proves `0` occurrences of `fv_tkt_`/`fv_rsm_`/plaintext `sessionId` in UDP frames; forged `serverSig`, forged/replayed `frostveilSessionAck`, and nonce-reuse checks pass fail-closed. |
| **`TM-02`** | Information Disclosure | Raw ticket, session, refresh token, or server API secret leaks into server logs, client logs, Launcher `diagnostics.json`, or `server-settings-merged.json` | Eliminate `login.ts:53,77,104,231,239`, `authService.ts:433`, `skympClient.ts:19` token dumps; load server secrets strictly outside `server-settings.json` (`settings.ts:312`); extend Launcher `redactSensitiveText` (`index.ts:217`) | `M28-T02`: Automated regex sweep across server stdout/stderr, client logs, `diagnostics.json`, and `server-settings-merged.json` after login success & failure = `0` secret hits. |
| **`TM-03`** | Spoofing / Elevation | Client connects to an Alpha/non-loopback server supplying an arbitrary `gameData.profileId` or server silently falls back to `offlineMode` | Boot-time `process.exit(1)` if `offlineMode === true` on non-loopback `listenHost`/`uiListenHost` or `FROSTVEIL_ENV ∈ {alpha,staging,production}` or `frostveilAuth.enabled === true`; reject `profileId`-only with `loginFailedAuthRequired` + `kick`; disable `LocalAdminAuthority` | `M28-T03`: Negative boot test confirms fail-closed exit; unauthenticated `profileId` packet receives `loginFailedAuthRequired` and disconnects without spawning. |
| **`TM-04`** | Tampering / Replay | Attacker replays a redeemed single-use ticket concurrently (race condition), presents a ticket issued for Server A to Server B, or connects after being banned | Atomic PostgreSQL conditional `UPDATE` on `game_tickets`; `server_id` + `pop_public_key` + active ban/whitelist re-check inside redeem transaction | `M28-T04`: 20-way parallel redeem race test produces exactly `1` HTTP `200` and `19` HTTP `409`; cross-server and post-ban redeems return `403`. |
| **`TM-05`** | Elevation / Repudiation | Stolen Launcher refresh token or volatile `resumeToken` is replayed after legitimate rotation | Rotating refresh tokens revoke entire `token_family_id` on reuse; `game_sessions` dual-slot `20s` grace closes on ACK and revokes whole `game_session` + emits `HIGH` audit alert on post-ACK/post-grace reuse | `M28-T05`: Refresh reuse revokes family; post-ACK reuse of `T_n` revokes live `game_session` and writes `HIGH` `audit_events` row. |
| **`TM-06`** | Denial of Service / Integrity | Simultaneous login on two clients overwrites native `ActorsMap` binding and late `Spawn.disconnect(old)` disables the active player's actor | DB partial unique `ACTIVE` session index (`character_id`, `account_id`) + per-profile server single-flight mutex + `setUserActor(old, 0)` BEFORE `ctx.svr.kick(old)` + guarded `Spawn.disconnect` | `M28-T06`: Concurrent dual-socket login test confirms old socket receives `frostveilSessionSuperseded`, disconnects cleanly, and new socket's actor remains enabled. |
| **`TM-07`** | Spoofing / Race | Client A disconnects during async `POST /v1/tickets/redeem`; Client B connects immediately and receives Client A's reused `userId` slot | 4-invariant synchronous pre-spawn check (`isConnected`, `guid`, `ip`, monotonic `connectionSeq`) + `POST /v1/game-sessions/:id/end` (`SLOT_REUSED_ABORT`) on mismatch | `M28-T07`: Fault-injected slow redeem + slot reuse aborts spawn with `0` cross-player identity leak and releases orphan DB session. |
| **`TM-08`** | Account Takeover | Attacker links victim's Discord/Steam ID, triggers silent email merge, or bypasses Skyrim runtime verification via Steam link | Zero silent email merge; `UNIQUE(provider, provider_user_id) WHERE unlinked_at IS NULL`; `15m` re-auth required for link/unlink; Steam ID never bypasses Launcher runtime verification | `M28-T08`: Duplicate provider link returns `409`; email-matching OAuth login never merges accounts; stale re-auth returns `403`. |
| **`TM-09`** | Elevation of Privilege / BOLA | Player calls staff endpoints, helper grants admin role, or user reads/replies to another player's support ticket or internal staff notes | Backend RBAC independent of UI; strict rank hierarchy (`actor.rank > target.rank`); mandatory Staff MFA + `15m` step-up; strict `accountId` ownership checks and stripping of `is_internal_note` | `M28-T09`: Full 5-role × endpoint authorization matrix + cross-account BOLA/IDOR test suite passes 100%. |
| **`TM-10`** | Denial of Service / Bypass | Platform API or PostgreSQL goes down, risking `server.tick()` starvation or silent fallback to offline login | `3,000 ms` timeout, max `1` idempotent retry, circuit breaker (`5` failures -> `10s` open); new joins fail closed (`loginFailedPlatformUnavailable`); online players stay connected; staff mutations fail closed | `M28-T10`: Outage chaos test proves new joins denied (`0` offline fallback), `server.tick()` p95 remains within budget, online players unaffected. |
| **`TM-11`** | Integrity / Hijack | Newly registered player claims existing legacy `profileId: 1` (`0.json` + `rp-economy` balance) | Hard DB check + sequence isolation (`1..9999` reserved for `migrated_from_legacy = true`; `skymp_profile_id_seq` starts at `10000`); admin-manifest migration only | `M28-T11`: Registration test confirms allocated `skympProfileId >= 10000`; unapproved legacy profile claim fails with `403`/DB constraint error. |
| **`TM-12`** | Information Disclosure / RCE Surface | Public internet reaches SkyMP `/rpc` (`ui.ts:66-79,118,153`), `/metrics`, or Blueprint Studio `127.0.0.1:3210` | **Unconditional** boot-time `uiListenHost === '127.0.0.1'` guard (regardless of `offlineMode`) and loopback-only `:3210`; Staff Dashboard uses outbound `server_control_commands` outbox and NEVER proxies raw `/rpc` | `M28-T12`: Startup negative test confirms omitted or non-loopback `uiListenHost` aborts startup (`exit 1`) even when `offlineMode === false`; route audit confirms zero `/rpc` proxy endpoints. |

---

## 2. 15-Point Deep-Audit Traceability Matrix (`DA-01`–`DA-15`)

| Audit ID | Verified Source Anchor (Path & Line) | Observed Behavior / Risk | Architectural Mitigation | `M2.8` Test ID |
|---|---|---|---|---|
| `DA-01` | `skymp5-server/ts/systems/login.ts:53,77,104,231,239`; `settings.ts:312`; `skymp5-client/src/services/services/authService.ts:433`; `skympClient.ts:19`; `skyrim-rp-launcher/src/main/index.ts:217` | Secrets/sessions put in URL path, logged to console/client log, broadcast to `MasterApiBalanceSystem`, and dumped to `server-settings-merged.json` | `POST` JSON body + HMAC header; strip all raw credential logs; load server secrets outside `server-settings.json`; extend Launcher `redactSensitiveText` | `M28-T02` |
| `DA-02` | `skymp5-server/cpp/mp_common/Networking.cpp:68-76`; `MpClientPlugin.cpp` | SLikeNet UDP `7777` lacks `InitializeSecurity`/`LIBCAT_SECURITY`/DTLS | Zero plaintext tokens over UDP; encrypt all auth/resume payloads at app layer; single-use `serverNonce` + PoP stops replay | `M28-T01` |
| `DA-03` | `skymp5-client/src/services/services/networkingService.ts:273-274` | Main Menu does not pump `uv_run`/Promises | 100% synchronous pure-JS `@noble/curves` + `@noble/ciphers` + `@noble/hashes` for Ed25519/X25519/HKDF/ChaCha20-Poly1305 | `M28-T01` |
| `DA-04` | `networkingService.ts:122-132`; `authService.ts:607-648` | Auto-reconnect resends stored `session` endlessly | Two-Token Protocol (single-use ticket -> volatile RAM-only `resumeToken`) + `reconnectSuppressed` on hard auth denial | `M28-T04`, `M28-T05` |
| `DA-05` | `skyrim-rp-launcher/src/main/launch.ts:8-11` | Cold Skyrim SE boot on HDD/shader compile can exceed 60–90s | `180s` default PoP-bound single-use TTL (`120–300s` cap) + immediate wipe on client read + localized `loginFailedTicketExpired` relaunch prompt | `M28-T04` |
| `DA-06` | `login.ts:51-71` | Non-idempotent retries after atomic ticket consume fail legitimate client | `Idempotency-Key: <redeemAttemptId>` (`15s` exact-match cache for same server+guid) + `RELIABLE_ORDERED` `frostveilSessionEstablished` + `frostveilSessionAck` | `M28-T04` |
| `DA-07` | `networkingService.ts:129-132` | Transient double-drop during resume rotation loses rotated token | Dual-slot `previous_resume_hash` (`20s` grace ONLY while `resume_acked_gen < resume_gen`); reuse post-ACK/post-grace revokes session | `M28-T05` |
| `DA-08` | `skymp5-server/cpp/server_guest_lib/PartOne.cpp:175-221`; `ActorsMap.h:15`; `spawn.ts:57-62`; `ScampServer.cpp:787` | Native `SetUserActor` overwrites mapping without kicking old `userId`, risking disconnect actor-disable race | DB partial unique `ACTIVE` index + per-profile server lock + `setUserActor(old, 0)` before `kick(old)` + guarded `Spawn.disconnect` | `M28-T06` |
| `DA-09` | `ScampServer.cpp:787`; `skymp5-server/ts/systems/discordBanSystem.ts:67` | Legacy ban system only called `setEnabled(false)` without kicking | Outbound `5s` server heartbeat/outbox (`server_control_commands`) executes kick/ban/mute/role sync & terminates Studio sessions live | `M28-T09` |
| `DA-10` | `login.ts:40-48`; `skymp5-server/ts/index.ts:226` | 10-retry HTTP calls without timeout can stall event loop / degrade joins | `3,000 ms` timeout, max `1` idempotent retry, circuit breaker; fail-closed new joins & staff mutations; online players unaffected | `M28-T10` |
| `DA-11` | `Networking.cpp:16`; `NetworkingCombined.h`; `login.ts:106-115,199-204`; `ScampServer.cpp:92-93,104` | Freed integer `userId` slots are rapidly reused across async calls | 4-invariant synchronous check (`isConnected`, `guid`, `ip`, monotonic `connectionSeq`) + orphan session end on mismatch | `M28-T07` |
| `DA-12` | `rp-gamemode/src/modules/admin/local-authority.ts:5-28` | Only localhost offline admin approvals exist today | Mandatory TOTP (`otpauth`) / Passkey (`@simplewebauthn/server` v14) for `owner|admin|moderator` (+ `helper` staff actions) + `15m` step-up + offline break-glass CLI | `M28-T09` |
| `DA-13` | `build/dist/server/rp-world/changeForms/0.json` (`profileId: 1`, `formDesc: "0"`); `rp-economy/4ea2ed14.../journal.jsonl` (`sha256("1\n0")`, `36` lines); `economy-service.ts:21` | Existing character & economy records bound to integer `profileId: 1` | Reserve `1..9999` for manifest-driven migration; sequence starts at `10000`; password reset revokes all sessions and preserves Staff MFA | `M28-T11` |
| `DA-14` | `login.ts:100-101,233-240`; `rp-gamemode/scripts/start-server.cjs`; `local-authority.ts:5-8` | `offlineMode` accepts client-claimed `profileId` | Boot-time `process.exit(1)` on non-loopback/Alpha/Prod `offlineMode`; `LocalAdminAuthority` disabled when `offlineMode=false`; `profileId`-only kicked | `M28-T03` |
| `DA-15` | `ScampServer.cpp:90-105,540-787`; `authService.ts:2`; `Networking.cpp` | Verify whether native C++ edits are needed | **PROVEN ZERO C++ EDITS:** All required hooks (`setUserActor`, `getUserGuid`, `isConnected`, `getActorsByProfileId`, `getUserByActor`, `getUserIp`, `kick`) already exist in `scam_native.node` (`e7a9da57...`) | `M28-T01`–`M28-T12` |

---

## 3. Key Management, Secret Storage & Zero-Downtime Rotation (`AR-14`)

| Key / Secret | Algorithm & Format | Storage Boundary | Rotation Procedure (Zero Downtime) |
|---|---|---|---|
| **Server Identity Keypair** (`server_auth_ed25519`) | Ed25519 (`32B` seed / `32B` pubkey, tagged by `keyId`) | Private key strictly in server env or restricted NTFS-ACL file outside `server-settings.json`; public key (`keyId`) shipped in Launcher signed distribution metadata | 1. Generate `nextKeyId` pair. 2. Publish `[activeKeyId, nextKeyId]` in signed Launcher metadata. 3. Switch SkyMP server to sign with `nextKeyId`. 4. Remove old `activeKeyId` after all clients refresh. Cadence: `180–365d` or immediate on compromise. |
| **Server-to-Platform API Secret** (`FROSTVEIL_PLATFORM_API_SECRET`) | 256-bit CSPRNG (`keyId` tagged) | Platform env/secret store + SkyMP server env/external secret file (NEVER in `server-settings.json`, Git, or logs) | Platform accepts `[activeKeyId, nextKeyId]` simultaneously during `7d` overlap -> update SkyMP server secret & restart -> revoke old `keyId`. |
| **TOTP Encryption Key (KEK)** (`FROSTVEIL_TOTP_KEK_<id>`) | AES-256-GCM (`256-bit`) | Platform env / future KMS (never stored in PostgreSQL) | Add new `totp_key_id` env var -> new enrollments encrypt with new key -> run offline re-encrypt job over `mfa_credentials` -> retire old KEK. |
| **Token & Recovery Code Pepper** (`FROSTVEIL_TOKEN_PEPPER_<id>`) | 256-bit CSPRNG | Platform env / secret store | Versioned verification supports current + prior key during refresh window; immediate purge on compromise forces clean re-login. |
| **PostgreSQL Role Credentials** | Distinct passwords per role (`frostveil_migrator`, `frostveil_app`, `frostveil_readonly`) | Separate env vars; zero superuser usage at runtime | Rotate password via `ALTER ROLE` -> reload connection pool -> verify health probe. |
| **Launcher Signing Keys (`M0` Preserved)** | Ed25519 (`frostveil-modpack-publisher-20261016`, `frostveil-launcher-update-20261016`) | Unchanged from `M0` (`SIGNING_KEY_ROTATION_PLAN.md`); Launcher Update key stays strictly offline | Governed by existing accepted `M0` rotation plan. |

---

## 4. Staff MFA Break-Glass Offline Recovery Runbook (`DA-12`)

If an `owner` or `admin` loses both authenticator device and all 10 recovery codes:
1. **Strictly Offline CLI Only:** No web or API endpoint may disable Staff MFA without valid MFA/recovery code proof.
2. Operator with direct host/PostgreSQL `frostveil_migrator` access runs `node scripts/staff-mfa-breakglass.mjs --account-id <uuid> --reason "<incident-ref>" --operator "<name>"`.
3. Inside a single PostgreSQL transaction, the script:
   - Revokes all active `mfa_credentials`, `auth_sessions`, and `game_sessions` for that account.
   - Sets `accounts.mfa_enforced = true` (forcing immediate MFA re-enrollment on next login before any staff route is accessible).
   - Appends a `CRITICAL` `STAFF_MFA_BREAKGLASS_EXECUTED` event to `audit_events`.
   - Enqueues `REVOKE_SESSION` to `server_control_commands`.

---

## 5. `M2.8` Platform Security Qualification Exit Gate

Before `M2-Alpha` (Closed Alpha) or `M2-Full` exits `M2.8`, ALL tests below must pass with retained receipts plus an independent Gate D `PASS`:
- `M28-T01` through `M28-T12` (100% pass, `0` skipped).
- Dependency & config audit (`npm audit` triage, Helmet headers, strict CORS allowlist, cookie flags, rate limits).
- Packaged Launcher regression (`M2.3` `v0.3.0` candidate passing full Gate C + CAS zero-redownload preservation).
- Coordinated Backup & Restore drill (`LEGACY_MIGRATION_AND_DR_PLAN.md`, `CA-INF-06`).
