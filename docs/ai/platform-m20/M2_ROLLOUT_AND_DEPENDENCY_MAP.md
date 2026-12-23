# M2.0 — M2-Alpha vs M2-Full Rollout Plan & M2.1–M2.8 Dependency Map

- **Milestone:** `account-platform-arch-m20` (Revision 1, pinned at `8bfc47fc`)
- **Date:** 2026-12-24 (Asia/Bangkok)
- **Status:** `SPEC_COMPLETE`

---

## 1. Strategic Split: `M2-Alpha` vs `M2-Full` (`AR-16`)

To unlock **Closed Alpha (The Rift, 5–15 whitelisted players)** as safely and quickly as possible without delaying gameplay milestones (`M3`–`M6`) behind full web-portal polish, `M2` is explicitly partitioned into two acceptance tiers:

| Dimension | **`M2-Alpha` — Minimum Secure Closed Alpha Platform** (Closed Alpha Blocker) | **`M2-Full` — Complete Self-Service Platform** (Post-Alpha / Pre-Open-Beta) |
|---|---|---|
| **Milestones** | `M2.1`, `M2.2` (Core MFA/Sessions + optional Discord), `M2.3`, `M2.4`, `M2.5`, `M2.8-Alpha` + thin auth/whitelist/staff admin pages (or CLI/minimal web shell) | `M2.6` (Full Player Web Portal), `M2.7` (Full Staff Web Dashboard, Support Tickets, Ban Appeals, Alert Inbox), `M2.8-Full` |
| **Account & Login** | Self-owned `Account UUID` + `Character UUID`, Email/Password (Argon2id), Email verification, Password reset, OAuth 2.1/PKCE for Launcher, Staff MFA (TOTP + recovery codes), optional Discord link | Self-service Passkey/WebAuthn UI, full Device/Session history UI, Steam link UI, GDPR/account privacy & deletion self-service portal *(Google OAuth2 deferred to `M9` Public Release)* |
| **Game Admission** | JIT PoP-bound single-use ticket (`180s`), sync `@noble/*` app-layer AEAD handshake on UDP `7777`, RAM-only dual-slot resume token, zero `offlineMode` on non-loopback, legacy `profileId: 1` manifest migration | Multi-character slot UI & character switcher in Launcher/Portal |
| **Moderation & Ops** | 5-role RBAC (`owner/admin/moderator/helper/player`), Whitelist `APPROVED` gate, `/mod` commands, outbound `5s` live kick/ban/mute/role sync, append-only `audit_events` hash chain | Full Staff Dashboard search, online player monitor, support ticket assignment, ban appeal review workflow, audit explorer |

---

## 2. Executable Dependency Map & Entry/Exit Criteria (`M2.1`–`M2.8`)

```mermaid
flowchart TD
    M20["M2.0 Architecture & Protocol Spec\n(Docs Only — THIS MILESTONE)"] --> M21["M2.1 Account Core\n(frostveil-platform + PG 17/18 + Prisma 7)"]
    M21 --> M22["M2.2 External IDs, MFA & Security\n(OAuth 2.1 PKCE, TOTP/Passkey, Discord/Steam)"]
    M21 --> M23["M2.3 Launcher Auth & JIT Tickets\n(v0.3.0 over frozen v0.2.0 CAS)"]
    M22 --> M23
    M21 --> M24["M2.4 SkyMP Admission & Legacy Migration\n(login.ts, authService.ts, zero C++ edits)"]
    M23 --> M24
    M22 --> M25["M2.5 RBAC, Whitelist, Moderation & 5s Control Plane"]
    M24 --> M25
    M25 --> M28A["M2.8-Alpha Security Qualification\n(TM-01..TM-12 + Gate D)"]
    M28A --> ALPHA["Unlocks Gameplay M3-M6 & Closed Alpha Auth Gate"]
    M25 --> M26["M2.6 Player Web Portal (Next.js 16)"]
    M26 --> M27["M2.7 Staff Web Dashboard & Support (Next.js 16)"]
    M27 --> M28F["M2.8-Full Security Qualification\n(Portal CSRF/BOLA + Gate D)"]
```

| Milestone | Entry Prerequisites | Primary Write Surface | Mandatory Exit Evidence |
|---|---|---|---|
| **`M2.0`** *(Active)* | `M0` & `M1-A` `OWNER_ACCEPTED` | `skymp/docs/ai/platform-m20/` only | Gate B/C docs-only checks + Gate D `PASS` + Owner Acceptance (`M20-OC-01`–`M20-OC-06`) |
| **`M2.1` Account Core** | `M2.0` `OWNER_ACCEPTED` + separate `M2.1` Spec Approval + local PostgreSQL `17`/`18` | New `frostveil-platform/` (`accounts`, `characters`, `sessions`, `audit`, Prisma 7 schema + companion DDL + role lockdown) | Register/verify/login/reset/refresh-reuse-revocation integration tests; Argon2id `100–300 ms` Windows benchmark; `frostveil_app` `UPDATE`/`DELETE` refusal test on `audit_events`; `skymp_profile_id_seq >= 10000` test |
| **`M2.2` External IDs, MFA & Security** | `M2.1` `OWNER_ACCEPTED` | `frostveil-platform/` (`auth`, `external-identities`, `otpauth`, `@simplewebauthn/server` v14, OAuth 2.1/PKCE) | RFC 8252 `127.0.0.1` `S256` PKCE tests; TOTP replay-window & recovery-code tests; Discord/Steam duplicate-link `409`, `15m` re-auth, zero-email-merge tests; rate-limit tests |
| **`M2.3` Launcher Auth & JIT Tickets** | `M2.1`, `M2.2`, frozen `v0.2.0` (`66c17321`) preserved | `skyrim-rp-launcher/` (`v0.3.0` candidate: browser PKCE flow, `electron.safeStorage`, JIT PoP ticket in `launch.ts`, NTFS-ACL handoff + cleanup, extended `redactSensitiveText`) | Full Launcher Gate C (`0` fail) + Playwright auth flow + zero CAS re-download regression + zero secret leakage in `diagnostics.json` + Gate D `PASS` |
| **`M2.4` SkyMP Admission & Legacy Migration** | `M2.0`, `M2.1`, `M2.3` | `skymp/skymp5-server/ts/`, signed `skymp/skymp5-client/src/`, `skymp/rp-gamemode/` bridge, migration CLI (`scam_native.node` untouched) | Zero C++ diff; packet-capture AEAD/PoP test; cold TTL, idempotent redeem, dual-slot resume, slot-reuse, simultaneous-login, outage fail-closed, and boot-time `offlineMode` guard tests; legacy `profileId: 1` `--dry-run` & apply proof with zero `rp-world`/`rp-economy` byte drift |
| **`M2.5` RBAC, Whitelist, Moderation & Control Plane** | `M2.1`, `M2.2`, `M2.4` | `frostveil-platform/` + `skymp/rp-gamemode/` | 5-role authz matrix, self-escalation refusal, Staff MFA step-up tests, outbound `5s` live kick/ban/mute/role-demotion Studio termination tests, persistent mute across reconnect, append-only audit hash-chain verifier |
| **`M2.6` Player Web Portal** | `M2.1`, `M2.2`, `M2.5` | `frostveil-platform/web/` (Next.js `16` + React `19` + Tailwind `4`) | `__Host-fv_sess` cookie & CSRF tests, BOLA ownership tests, Playwright flows for Overview/Security/Sessions/Whitelist/Support/Appeals |
| **`M2.7` Staff Web Dashboard & Support** | `M2.5`, `M2.6` | `frostveil-platform/web/` (Next.js `16`) | Independent backend RBAC + Staff MFA step-up verification, internal-note stripping, audit viewer, zero `/rpc` proxy exposure |
| **`M2.8` Platform Security Qualification** | `M2.1`–`M2.5` (`Alpha`) or `M2.1`–`M2.7` (`Full`) | Cross-component security test harness + Gate D | 100% pass across `TM-01`–`TM-12`, packaged `v0.3.0` Launcher regression, coordinated PostgreSQL + SkyMP backup/restore drill (`CA-INF-06`), Gate D `PASS`, Owner sign-off |

---

## 3. Local Development & Testing Harness Policy (Zero Paid Cloud Provisioning)

1. **Isolated Local PostgreSQL `17`/`18`:** During `M2.1`–`M2.8`, all development and automated integration testing runs exclusively against a local PostgreSQL instance on `127.0.0.1:5432` (either local Windows PostgreSQL service or local Docker Desktop container) with dedicated disposable test databases (`frostveil_platform_dev`, `frostveil_platform_test`).
2. **Loopback HTTPS/HTTP Fixtures:** Fastify API binds strictly to `127.0.0.1:4100` in local dev/test. External Discord/Steam callbacks are mocked deterministically in automated suites and tested against sandbox apps only when Owner explicitly provides dev OAuth client IDs/secrets in local gitignored `.env`.
3. **Zero Unauthorized Purchases or Public Exposure:** Cloud hosting, managed PostgreSQL, DNS/TLS domains, email SMTP relays, and public exposure remain strictly blocked until separate Owner authorization during Closed Alpha hosting prep or `M9` Public Release.
4. **Parallelism With `M1-B`:** If a second real Skyrim SE client remains unavailable, `M2.1`–`M2.5` and `M3`–`M6` proceed independently with automated verification while keeping `M1-B` honestly marked `DEFERRED / OWNER_PENDING` (never claiming `MULTIPLAYER_VERIFIED` until real 2-client runs complete).

---

## 4. Handoff Prerequisites to Start `M2.1` (`account-platform-core-m21`)

Once Owner accepts `M2.0` (`OWNER_ACCEPTED`):
1. Confirm local PostgreSQL `17` or `18` availability on the Windows dev machine (native service or Docker Desktop).
2. Draft and validate `skymp/docs/ai/milestones/account-platform-core-m21/{SPEC,EXECUTION_PLAN,ACCEPTANCE}.md` (Revision 1) anchored directly to this `M2.0` package (`schema.draft.prisma`, `PRISMA_SCHEMA_SPEC.md`, `OPENAPI_V1_SPEC.yaml`).
3. Obtain explicit Owner approval for `M2.1` Revision 1 and pin `ACTIVE_MILESTONE.md` before creating the `frostveil-platform/` directory.
