# M2.0 — Two-Token Game Admission, App-Layer Crypto & Integration Protocol Specification

- **Milestone:** `account-platform-arch-m20` (Revision 1, pinned at `8bfc47fc`)
- **Scope:** Authoritative protocol & file-by-file TypeScript/JS integration specification for `M2.3` (`skyrim-rp-launcher`), `M2.4` (`skymp5-server`, `skymp5-client`, `rp-gamemode`), and `M2.5` (RBAC/Control Plane).
- **Native Engine Proof (`DA-15`):** **ZERO C++ engine modifications required.** `scam_native.node` (`e7a9da57df5f5ea32d94cdfd37a0dd15e1980117ca0b0ddc22f013904bef8855`) and `mpClientPlugin` stay 100% untouched.

---

## 1. Verified Transport & Engine Constraints (Direct Source Evidence)

1. **SLikeNet/RakNet UDP `7777` Has Zero Transport Encryption (`DA-02`):**
   - `skymp/skymp5-server/cpp/mp_common/Networking.cpp:68-76` invokes `peer->Startup(...)` and `peer->Connect(...)` with no `InitializeSecurity`, no `LIBCAT_SECURITY`, and no DTLS wrapper.
   - `skymp/skymp5-server/cpp/mp_common/MpClientPlugin.cpp` exposes `send(json, reliable)` over the same plaintext RakNet link.
   - **Consequence:** Sending raw admission tickets, resume tokens, or unauthenticated ACKs in `CustomPacket` exposes credentials and enables forged-ACK revocation attacks on LAN/Wi-Fi/ISP paths. Therefore, Frostveil mandates **Application-Layer Authentication Encryption + Ephemeral Ed25519 Proof-of-Possession (PoP)** across the entire handshake (`frostveilAuthChallenge`, `frostveilAuthSubmit`, `frostveilSessionEstablished`, AND `frostveilSessionAck`).
   - **Honest Boundary:** This protects 100% of authentication handshakes, admission tickets, resume tokens, and session ACKs without modifying C++. Post-authentication gameplay UDP packets (movement, chat, inventory) remain plaintext SLikeNet until a future native transport milestone (`M8`/`M9`).
2. **Skyrim Platform Main Menu Requires 100% Synchronous JS (`DA-03`):**
   - `skymp/skymp5-client/src/services/services/networkingService.ts:273-274` explicitly documents: `// in Main Menu ticks; run synchronously because JsEngine::Tick (uv_run/microtasks) only runs in-game after LoadGame.`
   - **Consequence:** Pre-spawn authentication in `authService.ts` MUST use **100% synchronous pure-JS cryptography** (`@noble/curves` v2, `@noble/ciphers` v2, `@noble/hashes`) — NEVER async `crypto.subtle` Promises. Client X25519 ephemeral private keys MUST draw entropy explicitly from `crypto.randomBytes(32)` (Node `crypto` module already imported at `authService.ts:1`) rather than assuming `globalThis.crypto.getRandomValues` inside Skyrim Platform's embedded runtime, and `@noble/curves` v2 exact ESM/CJS subpath imports (e.g. `@noble/curves/ed25519.js`) are verified during `M2.4` bundling.
3. **Required Native Server APIs Already Exist (`DA-08`, `DA-09`, `DA-11`, `DA-15`):**
   - Verified in `skymp/skymp5-server/cpp/addon/ScampServer.cpp`:
     - `setUserActor` (`:90`, `:540`)
     - `getUserGuid` (`:92`, `:563`)
     - `isConnected` (`:93`, `:574`)
     - `getActorsByProfileId` (`:99-100`, `:646`)
     - `getUserByActor` (`:103` — returns `Networking::InvalidUserId = 65535` per `PartOne.cpp:248`, NEVER `0`, because `userId = 0` is a valid connected slot!)
     - `getUserIp` (`:104`)
     - `kick` (`:105`, `:787`)

---

## 2. Cryptographic Primitives & Transcript Domain Separation

| Purpose | Primitive | Implementation |
|---|---|---|
| Server Identity Authentication | Ed25519 (`server_auth_ed25519`, pinned pubkey in Launcher signed distribution metadata) | Client: `@noble/curves` Ed25519 (sync) · Server: `node:crypto` / `@noble/curves` |
| Client Proof-of-Possession (PoP) | Ephemeral Ed25519 `(popPriv, popPub)` generated per launch by Launcher | Launcher: `node:crypto` · Client: `@noble/curves` Ed25519 (sync) · Platform: `node:crypto` |
| Forward-Secret Handshake Key Agreement | Ephemeral X25519 `(cliEphPriv, cliEphPub)` × `(srvEphPriv, srvEphPub)` | Client: `@noble/curves` X25519 with `crypto.randomBytes(32)` (sync) · Server: `node:crypto` |
| Key Derivation | `HKDF-SHA256` with domain-separated salt & info | Client: `@noble/hashes/hkdf` (sync) · Server: `node:crypto` `hkdfSync` |
| Authenticated Encryption | `ChaCha20-Poly1305` (RFC 8439, 96-bit nonce, 128-bit tag) | Client: `@noble/ciphers/chacha` (sync) · Server: `node:crypto` |

### Identifier Formatting & Exact Transcript / Key Derivation Formulas

- **Strict Identifier Character Class:** Both `serverId` and `keyId` MUST match `^[a-zA-Z0-9._-]{3,64}$` (rejecting NUL `0x00` and control bytes so `0x00`-delimited transcripts are strictly injective).
- **Challenge Signing Input (`serverSig`):**
  `DOMAIN_CHALLENGE || uint8(protocolVersion=1) || utf8(serverId) || 0x00 || utf8(keyId) || 0x00 || serverNonce(32B) || srvEphPub(32B) || uint64be(issuedAtMs)`
  where `DOMAIN_CHALLENGE = "FROSTVEIL-AUTH-CHALLENGE-V1\0"`.
- **Shared Secret & Directional AEAD Keys:**
  - `shared = X25519(cliEphPriv, srvEphPub)` (MUST reject all-zero low-order output!)
  - `transcriptHash = SHA256("FROSTVEIL-AUTH-KDF-V1\0" || uint8(protocolVersion=1) || utf8(mode) || 0x00 || utf8(serverId) || 0x00 || utf8(keyId) || 0x00 || serverNonce || srvEphPub || cliEphPub)`
  - `k_c2s = HKDF-SHA256(ikm=shared, salt=transcriptHash, info="frostveil-c2s-v1", len=32)`
  - `k_s2c = HKDF-SHA256(ikm=shared, salt=transcriptHash, info="frostveil-s2c-v1", len=32)`
- **Client PoP Signature Input (`popSig`):**
  `DOMAIN_POP || uint8(protocolVersion=1) || utf8(serverId) || 0x00 || utf8(mode) || 0x00 || utf8(tokenIdOrSessionId) || 0x00 || serverNonce(32B) || cliEphPub(32B) || srvEphPub(32B)`
  where `DOMAIN_POP = "FROSTVEIL-AUTH-POP-V1\0"` and `mode ∈ {"ticket", "resume"}`.
- **Strict AEAD Nonce & AAD Discipline (Zero Nonce Reuse):**
  - `AAD = transcriptHash` (32 bytes) on every encrypted handshake packet.
  - Nonce = `0x00000000 || uint64be(counter)` with strictly unique counters per directional key:
    - `k_c2s`, `counter = 1`: `frostveilAuthSubmit` (Client -> Server)
    - `k_s2c`, `counter = 1`: `frostveilSessionEstablished` (Server -> Client; **encrypted ONCE and cached verbatim for retries — NEVER re-encrypted with modified plaintext!**)
    - `k_c2s`, `counter = 2`: `frostveilSessionAck` (Client -> Server; **authenticated and encrypted — NEVER sent in plaintext!**)

---

## 3. CustomPacket Wire Schemas (All Over `MsgType.CustomPacket`, `reliable`)

### 3.1 Server -> Client: `frostveilAuthChallenge`
Sent immediately upon `server.on("connect", userId)` when `frostveilAuth.enabled === true`:
```json
{
  "customPacketType": "frostveilAuthChallenge",
  "protocolVersion": 1,
  "serverId": "frostveil-rift-alpha-1",
  "keyId": "srv-auth-2026-12",
  "serverNonce": "<64-hex-32B>",
  "srvEphPub": "<64-hex-32B>",
  "issuedAtMs": 1798080000000,
  "serverSig": "<128-hex-64B>"
}
```
- Server stores `{ serverNonce, srvEphPriv, srvEphPub, issuedAtMs, connectionSeq, consumed: false }` in a per-`userId` map with a hard **`10,000 ms` TTL** and deletes on first submission or disconnect.
- Client verifies `issuedAtMs` is non-zero, `serverId` matches handoff `serverId`, `keyId` matches pinned key(s), and `Ed25519.verify(serverSig, challengeInput, pinnedServerPubKey) === true`. Failure aborts connection immediately (`reconnectSuppressed = true`).

### 3.2 Client -> Server: `frostveilAuthSubmit`
Encrypted under `ChaCha20-Poly1305(k_c2s, nonce=counter 1, aad=transcriptHash)`:
```json
{
  "customPacketType": "frostveilAuthSubmit",
  "protocolVersion": 1,
  "mode": "ticket",
  "cliEphPub": "<64-hex-32B>",
  "nonce": "000000000000000000000001",
  "ciphertext": "<base64-chacha20poly1305-ciphertext-and-tag>"
}
```
- Decrypted plaintext JSON for `mode: "ticket"`:
  `{ "ticketId": "<uuid>", "ticketToken": "fv_tkt_...", "popSig": "<128-hex>" }`
- Decrypted plaintext JSON for `mode: "resume"`:
  `{ "sessionId": "<uuid>", "resumeToken": "fv_rsm_...", "popSig": "<128-hex>" }`

### 3.3 Server -> Client: `frostveilSessionEstablished`
Encrypted **exactly once** per handshake under `ChaCha20-Poly1305(k_s2c, nonce=counter 1, aad=transcriptHash)`:
```json
{
  "customPacketType": "frostveilSessionEstablished",
  "protocolVersion": 1,
  "nonce": "000000000000000000000001",
  "ciphertext": "<base64-encrypted-json>"
}
```
- Decrypted plaintext JSON:
  `{ "sessionId": "<uuid>", "resumeGen": 1, "resumeToken": "fv_rsm_...", "serverTimeMs": 1798080001000 }`
- **Mandatory Nonce-Safety Retry Rule:** `skymp5-server` MUST serialize and encrypt `frostveilSessionEstablished` **exactly once** per handshake, cache the exact `{ nonce, ciphertext }` wire object in memory bound to `(userId, connectionSeq, expectedSessionId, expectedResumeGen)`, and retransmit those **identical cached bytes** every `1,500 ms` (max `3` retries) until authenticated `frostveilSessionAck` arrives or the socket closes. Server MUST NEVER rebuild `serverTimeMs` or re-encrypt distinct plaintext under `counter = 1`.

### 3.4 Client -> Server: `frostveilSessionAck` (Encrypted & Authenticated)
Encrypted under `ChaCha20-Poly1305(k_c2s, nonce=counter 2, aad=transcriptHash)`:
```json
{
  "customPacketType": "frostveilSessionAck",
  "protocolVersion": 1,
  "nonce": "000000000000000000000002",
  "ciphertext": "<base64-chacha20poly1305-ciphertext-and-tag>"
}
```
- Decrypted plaintext JSON: `{ "sessionId": "<uuid>", "resumeGen": 1 }`.
- **Mandatory Server Socket-Binding Verification:** `skymp5-server` MUST verify:
  1. Handshake state for `(userId, connectionSeq)` has a pending unacked `{ k_c2s, transcriptHash, expectedSessionId, expectedResumeGen }`.
  2. `nonce === "000000000000000000000002"` and ChaCha20-Poly1305 decryption/tag verification succeeds under `(k_c2s, transcriptHash)`.
  3. Decrypted `sessionId === expectedSessionId` AND `resumeGen === expectedResumeGen`.
- Only after all 3 checks succeed does server clear the pending retry cache, zero handshake keys `(k_c2s, k_s2c)`, and invoke `POST /v1/game-sessions/:sessionId/ack` (`{ resumeGen }`). Forged, plaintext, or cross-socket ACKs are silently dropped and logged as security anomalies.

### 3.5 Server -> Client Hard Denial Packets (Stop Auto-Reconnect)
All packets below set `reconnectSuppressed = true` (honored unconditionally by `NetworkingService`), zero in-memory `{ ticketToken, resumeToken, popPriv }`, call `NetworkingService.close()`, and display localized TH/EN messages:
- `loginFailedAuthRequired` — Sent when `offlineMode === false` and client sends legacy `profileId`-only `loginWithSkympIo`.
- `loginFailedTicketInvalid` — Forged, unknown, consumed, or wrong-server ticket.
- `loginFailedTicketExpired` — Cold launch exceeded `180s` TTL (`120–300s` configurable cap); prompts clean relaunch from Launcher.
- `loginFailedNotWhitelisted` — Account lacks `APPROVED` whitelist application (and holds no staff role).
- `loginFailedBanned` — Account banned or suspended (optional generic reason/expiry).
- `loginFailedSessionRevoked` — Resume token expired, revoked, kicked, idle timeout exceeded, or reuse-detected.
- `frostveilSessionSuperseded` — Same account/character logged in from a newer authorized session.
- `loginFailedPlatformUnavailable` — Platform API/DB outage (fail-closed; zero `offlineMode` fallback).

---

## 4. State Machines & Failure-Recovery Invariants (`DA-04`–`DA-11`)

### 4.1 Cold Startup TTL (`DA-05`)
- Default admission ticket TTL: **`180 seconds`** (hard platform cap `120–300 seconds`).
- Safe despite 180s duration because tickets are strictly single-use, server-ID bound, asymmetrically bound to `popPub`, AEAD-encrypted under `k_c2s` on UDP, and zero-overwritten + unlinked by `authService.ts` immediately upon read.

### 4.2 Lost Response After Atomic Ticket Redemption (`DA-06`)
1. `skymp5-server` generates `redeemAttemptId = randomUUID()` bound to `(userId, clientGuid, connectionSeq, serverNonce)` and passes it in header `Idempotency-Key`.
2. Inside a single PostgreSQL transaction, Platform API:
   - First locks the account row: `SELECT id, status FROM accounts WHERE id = $accountId FOR UPDATE` (serializing concurrent two-ticket redeems for the same account so `uq_game_sessions_active_account` never suffers unhandled `23505` race failures).
   - Executes atomic ticket consumption including BOTH `id` and `ticket_token_hash`:
     `UPDATE game_tickets SET consumed_at = NOW(), consumed_by_server_ip = $serverIp, redeem_attempt_id = $attemptId, redeem_cache_expires_at = NOW() + INTERVAL '15 seconds' WHERE id = $ticketId AND ticket_token_hash = $hash AND server_id = $serverId AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at > NOW()`.
   - Verifies Ed25519 PoP signature against `game_tickets.pop_public_key`, re-checks account `ACTIVE` + email verified + unbanned + whitelist `APPROVED`, marks any prior `ACTIVE` `game_sessions` for `account_id`/`character_id` as `SUPERSEDED` (returning `supersededSessionId`), inserts the new `ACTIVE` `game_sessions` row (`resume_gen = 1`, `resume_acked_gen = 0`), and returns freshly minted `resumeToken`.
3. **Stateless DB-Backed `15s` Retry Recovery (Zero Plaintext Caching):** If `skymp5-server` times out waiting for the HTTP `200` response, it issues at most **`1` retry** with the exact same `Idempotency-Key` within `15s`. Platform NEVER caches plaintext `resumeToken` in PostgreSQL or RAM. Instead, when a retry finds `game_tickets` already consumed with matching `(id = $ticketId, ticket_token_hash = $hash, server_id = $serverId, redeem_attempt_id = $attemptId)` AND `NOW() <= redeem_cache_expires_at` AND linked `game_sessions.client_guid = $clientGuid` AND `game_sessions.status = 'ACTIVE'` AND `game_sessions.resume_acked_gen = 0`, Platform locks `game_sessions FOR UPDATE`, **re-mints a fresh `resumeToken` at `resume_gen = 1`** (overwriting `current_resume_hash` in place), and returns HTTP `200`. Any mismatch, post-ACK call, or post-`15s` call returns `409 TICKET_ALREADY_CONSUMED`.
4. Over UDP, `frostveilSessionEstablished` retries identical cached bytes every `1.5s` (max `3` times) until encrypted `frostveilSessionAck` arrives.

### 4.3 `ACTIVE <-> DISCONNECTED` Session Lifecycle & Lost Resume Rotation Recovery (`DA-07`)
1. **Transient Disconnect Recording:** On `server.on("disconnect", userId)` (when the disconnect was NOT caused by a kick, ban, or supersede), `skymp5-server` calls `POST /v1/game-sessions/:sessionId/end` with `{ reason: "CLIENT_DISCONNECT" }`. Platform updates `game_sessions` to `status = 'DISCONNECTED', ended_at = NOW(), end_reason = 'CLIENT_DISCONNECT'` (freeing the `ACTIVE` partial unique index cleanly while preserving `pop_public_key` and `current_resume_hash` for transient reconnect).
2. **Exact Resume Eligibility (`POST /v1/game-sessions/resume`):** Platform locks `accounts` and `game_sessions` (`SELECT ... FOR UPDATE`) and permits resumption **ONLY** when ALL invariants hold:
   - `game_sessions.server_id === $serverId` AND Ed25519 PoP verifies against `game_sessions.pop_public_key`.
   - `status === 'ACTIVE'` OR (`status === 'DISCONNECTED' AND end_reason === 'CLIENT_DISCONNECT' AND ended_at > NOW() - INTERVAL '120 seconds'`).
   - Total session lifetime `started_at > NOW() - INTERVAL '12 hours'` (hard absolute gameplay session cap before requiring fresh Launcher ticket).
   - Zero newer `ACTIVE` `game_sessions` exist for `account_id` or `character_id`.
   - Account remains `ACTIVE`, unbanned/unsuspended, and whitelisted (or staff).
   - On success, Platform atomically restores `status = 'ACTIVE', ended_at = NULL, end_reason = NULL, last_seen_at = NOW(), client_guid = $clientGuid, client_ip_prefix = $clientIpPrefix`.
3. **Dual-Slot Lost-Response Recovery & Reuse Detection:**
   - If presented hash matches `current_resume_hash` (`gen = n`): rotate to `gen = n+1`, move `current_resume_hash -> previous_resume_hash`, set `previous_grace_until = NOW() + INTERVAL '20 seconds'`, return `rotatedResumeToken` (`T_{n+1}`).
   - If presented hash matches `previous_resume_hash` AND `resume_acked_gen < resume_gen` AND `NOW() <= previous_grace_until`: treat as lost-response retry -> rotate to `gen = n+2`, clear `previous_resume_hash = NULL, previous_grace_until = NULL`, return `T_{n+2}`.
   - If presented hash matches `previous_resume_hash` AFTER `resume_acked_gen >= resume_gen` OR AFTER `previous_grace_until`: **RESUME REUSE DETECTED** -> set `status = 'REVOKED', ended_at = NOW(), end_reason = 'RESUME_REUSE_DETECTED'`, clear hashes, emit `HIGH` `audit_events` row, return `403 SESSION_REVOKED`.
4. **Heartbeat Stale-Session Sweeper:** During `POST /v1/servers/:serverId/heartbeat`, Platform updates `last_seen_at = NOW()` for all `onlineSessionIds` and marks any `ACTIVE` row for `serverId` absent from `onlineSessionIds` for `> 120 seconds` as `status = 'EXPIRED', ended_at = NOW(), end_reason = 'HEARTBEAT_TIMEOUT'`.

### 4.4 Four-Invariant UDP Slot-Reuse Protection (`DA-11`)
Because `Networking.cpp:378-393` (`IdManager`) rapidly reuses freed integer `userId` slots:
- `skymp5-server` increments a global monotonic 64-bit `connectionSeq` on every `server.on("connect", userId)` and stores `activeConnSeq.set(userId, seq)`.
- Before any async HTTPS call (`redeem` or `resume`), server captures `{ userId, capturedGuid: svr.getUserGuid(userId), capturedIp: svr.getUserIp(userId), capturedSeq }`.
- Immediately after `await` resolves — synchronously before touching `setEnabled`/`setUserActor` or emitting `spawnAllowed` — server asserts all 4 invariants:
  1. `ctx.svr.isConnected(userId) === true`
  2. `ctx.svr.getUserGuid(userId) === capturedGuid`
  3. `ctx.svr.getUserIp(userId) === capturedIp`
  4. `activeConnSeq.get(userId) === capturedSeq`
- If ANY invariant fails, abort spawn and asynchronously call `POST /v1/game-sessions/:sessionId/end` with `{ reason: "SLOT_REUSED_ABORT" }`.

### 4.5 Simultaneous Login, Superseding & `SetUserActor` Ordering (`DA-08`)
Native `PartOne.cpp:175-221` & `ActorsMap.h:15` overwrite `userId -> actor` without kicking the older `userId`, `PartOne.cpp:180` throws if `SetUserActor` is called on a disabled actor, and `PartOne.cpp:248` returns `Networking::InvalidUserId = 65535` (NOT `0`) when no user owns an actor.
- **Exact Server Ordering Under Per-`skympProfileId` (and Per-`accountId`) Single-Flight Mutex:**
  1. `skymp5-server` maintains a live `activeSessionsById: Map<sessionId, { userId, connectionSeq, actorId, accountId, skympProfileId }>`.
  2. Acquire in-memory async lock for `accountId` / `skympProfileId`.
  3. Collect all conflicting live `oldUserId` sockets to evict:
     - Any socket tracked in `activeSessionsById.get(supersededSessionId)` (catches prior sessions on a different character or still mid-spawn).
     - If `actorId = ctx.svr.getActorsByProfileId(skympProfileId)[0]` exists, check `ownerUserId = ctx.svr.getUserByActor(actorId)`: if `ownerUserId !== 65535 && ctx.svr.isConnected(ownerUserId) && ownerUserId !== userId`, include `ownerUserId`.
  4. For each `oldUserId`:
     - Send non-reconnecting `frostveilSessionSuperseded` to `oldUserId`.
     - Clear `rp-gamemode` transient sessions (dialogue/studio/admin) for `oldUserId`.
     - Detach mapping **FIRST**: `ctx.svr.setUserActor(oldUserId, 0)`.
     - Kick socket: `ctx.svr.kick(oldUserId)` (`ScampServer.cpp:787`).
  5. Record new session in `activeSessionsById`, send cached `frostveilSessionEstablished`, and emit `spawnAllowed` **inside the lock** so `Spawn` calls `ctx.svr.setEnabled(actorId, true)` **BEFORE** `ctx.svr.setUserActor(userId, actorId)` (`spawn.ts:25-26`), satisfying `PartOne.cpp:180`.
  6. Guard `Spawn.disconnect(disconnectedUserId)` (`spawn.ts:57-62`) to call `ctx.svr.setEnabled(actorId, false)` **ONLY IF** `ctx.svr.getUserByActor(actorId) === disconnectedUserId`.

### 4.6 Live Control Plane, Unconditional `/rpc` Isolation & Outage Behavior (`DA-09`, `DA-10`, `TM-12`)
- **Outbound 5s Heartbeat (`POST /v1/servers/:serverId/heartbeat`):** Zero inbound public port on SkyMP server. Executes pending `KICK_SESSION`, `BAN_ACCOUNT`, `REVOKE_SESSION`, `SYNC_ROLES`, `SYNC_MUTES`, `FREEZE_CHARACTER` within `<= 5s`. On role demotion (`SYNC_ROLES`), `rp-gamemode` immediately closes active NPC Studio / Blueprint Studio sessions for that actor.
- **Unconditional `/rpc` Loopback Guard (`ui.ts:66-79,118,153`):** Because `ui.ts` serves unauthenticated `POST /rpc/:rpcClassName` and defaults omitted `uiListenHost` to `0.0.0.0:3000`, `skymp5-server` MUST unconditionally default `uiListenHost` to `'127.0.0.1'` and abort startup (`process.exit(1)`) whenever `uiListenHost !== '127.0.0.1'` — **regardless of whether `offlineMode` is `true` or `false`**.
- **Outage Fail-Closed & Event-Loop Safety:** All SkyMP->Platform HTTPS requests use `3,000 ms` `AbortSignal.timeout`, max `1` idempotent retry on `redeem`, and a circuit breaker (`5` consecutive 5xx/network errors -> `10s` open) so `server.tick()` (`index.ts:226`) never stalls. During outage: new joins fail closed (`loginFailedPlatformUnavailable`), already-connected players remain online cleanly, and privileged staff mutations fail closed.

---

## 5. Exact File-by-File Integration Diff Contracts (Zero C++ Changes)

| Repository & File | Existing Defect / Hook Anchor | Planned Scoped Change (`M2.3` / `M2.4` / `M2.5`) |
|---|---|---|
| `skyrim-rp-launcher/src/main/launch.ts` (`:8-11`) & `index.ts` (`:217`, `:231-246`) | `GameLauncher.play(revalidate)` spawns SKSE directly; `redactSensitiveText` does not strip Frostveil tokens | **`M2.3` (`v0.3.0`):** After `revalidate()` passes and before `startSkse`, issue JIT PoP ticket via `safeStorage` token, write NTFS-ACL handoff JSON, schedule cleanup timer, extend `redactSensitiveText` for `fv_tkt_/fv_rsm_/fv_rt_/fv_at_/popPriv`. Preserves 100% of `v0.2.0` CAS flow. |
| `skymp/skymp5-server/ts/settings.ts` (`:312`) | Dumps merged settings to `server-settings-merged.json` | **`M2.4`:** Keep `FROSTVEIL_PLATFORM_API_SECRET` and `FROSTVEIL_SERVER_ED25519_PRIVATE_KEY` strictly in env/external secret file — NEVER in `server-settings.json` or `server-settings-merged.json`. |
| `skymp/skymp5-server/ts/ui.ts` (`:66-79,118,153`) | Unauthenticated `POST /rpc/:rpcClassName`; omitted `uiListenHost` binds `0.0.0.0:3000` | **`M2.4`:** Default `uiListenHost` to `'127.0.0.1'` and enforce **unconditional** fail-closed `process.exit(1)` whenever `uiListenHost !== '127.0.0.1'` (both `offlineMode: true` and `offlineMode: false`). |
| `skymp/skymp5-server/ts/index.ts` (`:185-217`) | Wires `MasterClient` & `MasterApiBalanceSystem` unconditionally; no boot-time `offlineMode` guard | **`M2.4`:** Add boot-time `process.exit(1)` if `offlineMode === true` on non-loopback `listenHost` or `FROSTVEIL_ENV ∈ {alpha,staging,production}` or `frostveilAuth.enabled === true`. Disable `MasterClient` & `MasterApiBalanceSystem` when `frostveilAuth.enabled === true`. |
| `skymp/skymp5-server/ts/systems/login.ts` (`:51-77`, `:104`, `:231`, `:239`) | URL-path secrets/sessions, raw `gameData` console leak, legacy `gateway.skymp.net` GET | **`M2.4`:** Implement encrypted `frostveilAuthChallenge` / `frostveilAuthSubmit` / cached `frostveilSessionEstablished` / encrypted `frostveilSessionAck`, HMAC-authenticated `POST /v1/tickets/redeem` + `/v1/game-sessions/resume` + `/ack` + `/end`, 4-invariant slot-reuse check, per-account/profile mutex with `supersededSessionId` + `InvalidUserId=65535` check, redact all credential fields from logs, reject `profileId`-only with `loginFailedAuthRequired` + `kick`. |
| `skymp/skymp5-server/ts/systems/spawn.ts` (`:17-62`) | Unconditional `setEnabled(actorId, false)` on disconnect; stores only `private.discordRoles` | **`M2.4`:** Ensure `setEnabled(actorId, true)` precedes `setUserActor(userId, actorId)` (`PartOne.cpp:180`); guard `disconnect` with `getUserByActor(actorId) === userId`; store `{ accountId, characterId, skympProfileId, sessionId, roles, activeMutes }` in server-private `private.frostveil.v1.auth`. |
| `skymp/skymp5-server/ts/systems/discordBanSystem.ts` (`:67`) | Only called `setEnabled(formId, false)` without kicking | **`M2.5`:** Replace with outbound 5s `FrostveilControlPlaneSystem` executing `setUserActor(u, 0)` + `kick(u)` + live `SYNC_ROLES`/`SYNC_MUTES`. |
| `skymp/skymp5-client/src/services/services/networkingService.ts` (`:95-135,260-285`) | Calls `this.reconnect()` unconditionally on `disconnect`/`connectionDenied`/`connectionFailed`; `mainConnectionRequested` guard only applies to `isMainPlayClientBuild()` | **`M2.4`:** Add `setReconnectSuppressed(boolean)` honored unconditionally in `reconnect()` and `createClientSafe()` across ALL client builds so hard auth denial stops reconnect loops cleanly. |
| `skymp/skymp5-client/src/services/services/authService.ts` (`:131-233`, `:411-445`, `:607-677`) | Opens legacy `skymp.net` overlay, logs raw disk token (`:433`), lacks `loginFailedSessionNotFound` & hard-denial stop | **`M2.4`:** Read & zero-wipe Launcher handoff file on `onAuthNeeded()`, perform sync `@noble/*` challenge/PoP/AEAD handshake (`crypto.randomBytes(32)` entropy) + encrypted `frostveilSessionAck`, hold `resumeToken` + `popPriv` in RAM only, call `networkingService.setReconnectSuppressed(true)` + `close()` on hard denial with localized TH/EN UI, remove raw token `logTrace`. |
| `skymp/skymp5-client/src/services/services/settingsService.ts` (`:69-105`) | Hardcoded `127.0.0.1:7777` check or fallback to `gateway.skymp.net` | **`M2.4`:** Honor signed Frostveil server endpoint config with `server-info-ignore: true` so client never contacts `gateway.skymp.net`. |
| `skymp/rp-gamemode/src/modules/admin/local-authority.ts` (`:5-28`) | Local offline OS-operator approval only | **`M2.4`/`M2.5`:** Keep strictly isolated to `offlineMode: true` loopback dev; disable completely when `offlineMode === false` and read authoritative roles from `private.frostveil.v1.auth`. |
| `skymp/build/dist/server/scam_native.node` | Matched native binary (`e7a9da57...`) | **UNTOUCHED (`0` C++ changes).** |
