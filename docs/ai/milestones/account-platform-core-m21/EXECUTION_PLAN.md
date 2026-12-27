# M2.1 — Frostveil Account Core Execution Plan

Milestone: account-platform-core-m21
Revision: 1

## Strategy

Execute `M2.1` strictly after Owner approves Revision 1, pins `skymp/docs/ai/ACTIVE_MILESTONE.md`, and confirms Docker Desktop is running for the isolated local PostgreSQL `17` container (`127.0.0.1:5432`). Build `frostveil-platform/` cleanly from the accepted `M2.0` contracts (`skymp/docs/ai/platform-m20/`) while preserving 100% read-only isolation of `skymp/` runtime code, `build/dist/server/` data, and `skyrim-rp-launcher/`.

## Tasks

1. `m21-t1-preflight-and-workspace-bootstrap`
   - **Inputs:** Approved `account-platform-core-m21` Revision 1 pin, `skymp/docs/ai/platform-m20/*`.
   - **Write scope:** `frostveil-platform/` (`package.json`, `tsconfig.json`, `.gitignore`, `.env.example`, `docker-compose.local.yml`, `src/config/`).
   - **Actions:** Verify Gate A (`docker info`, `node -v === v24.11.1`, clean `skymp` & `skyrim-rp-launcher`), scaffold `frostveil-platform/` with Fastify `5`, Zod, Prisma `7` + `@prisma/adapter-pg` + `pg`, `@node-rs/argon2`, `uuid` (UUIDv7), and Vitest, and start loopback `postgres:17-alpine` (`127.0.0.1:5432`).
   - **Expected evidence:** `docker compose ps` healthy, `npm run typecheck` clean, `@node-rs/argon2` prebuilt binary loads on Windows Node `24.11.1`.

2. `m21-t2-prisma-schema-ddl-and-role-lockdown`
   - **Inputs:** `skymp/docs/ai/platform-m20/{schema.draft.prisma,PRISMA_SCHEMA_SPEC.md}`.
   - **Write scope:** `frostveil-platform/prisma/`, `frostveil-platform/src/db/`.
   - **Actions:** Copy & finalize `schema.prisma`, generate initial migration including explicit companion SQL DDL (`CITEXT`, `skymp_profile_id_seq` starting at `10000`, `CHECK` constraints, all partial unique indexes, static `roles` seed, and role privilege lockdown for `frostveil_migrator`, `frostveil_app`, `frostveil_readonly`), apply against local `frostveil_platform_dev` & `frostveil_platform_test`, and implement `PrismaClient` factory using `@prisma/adapter-pg` connecting strictly as `frostveil_app`.
   - **Expected evidence:** Migration succeeds cleanly; negative SQL privilege test proves `frostveil_app` is refused `UPDATE`/`DELETE`/`TRUNCATE` on `audit_events` and refused writes on `roles`.

3. `m21-t3-crypto-audit-and-error-foundation`
   - **Inputs:** `M21-R1`, `M21-R3`, `M21-R6`.
   - **Write scope:** `frostveil-platform/src/crypto/`, `frostveil-platform/src/http/`, `frostveil-platform/src/modules/audit/`.
   - **Actions:** Implement Argon2id hasher + host calibration benchmark (`100–300 ms`), keyed HMAC-SHA256 token digest helper (`fv_at_`, `fv_rt_`, verification/reset tokens), `RFC 9457` Problem Details error mapper (with strict secret redaction), `audit` append-only writer (`pg_advisory_xact_lock`, pre-fetched `nextval('audit_events_id_seq')`, pinned `occurred_at`, `actor_role`, `ip_prefix`), and `verifyAuditChain()`.
   - **Expected evidence:** Unit & DB tests pass for Argon2id benchmark, token hashing, `RFC 9457` format, and hash-chain verification + tamper detection.

4. `m21-t4-accounts-and-sessions-modules`
   - **Inputs:** `M21-R3`, `M21-R4`, `OPENAPI_V1_SPEC.yaml`.
   - **Write scope:** `frostveil-platform/src/modules/{accounts,sessions}/`, `frostveil-platform/src/http/routes/`.
   - **Actions:** Implement `/v1/health/{live,ready}`, `/v1/auth/{register,verify-email,login,logout,refresh,password-reset/request,password-reset/confirm,reauth}`, `/v1/sessions`, `/v1/sessions/:sessionId`, `/v1/sessions/revoke-others`, pluggable dev `EmailTransport`, rate limits, lockout tracking, `X-CSRF-Token` + `Origin` check on `CookieAuth` mutations, and insert-new-row refresh rotation with `token_family_id` reuse revocation.
   - **Expected evidence:** Integration tests against real local PostgreSQL `17` verify every route, generic auth error responses, lockout/rate-limit headers, refresh reuse family revocation, password-reset session revocation (retaining MFA rows), and zero secret leaks in logs/responses.

5. `m21-t5-characters-module-and-namespace-isolation`
   - **Inputs:** `M21-R5`, `OPENAPI_V1_SPEC.yaml`.
   - **Write scope:** `frostveil-platform/src/modules/characters/`, `frostveil-platform/src/http/routes/characters.ts`.
   - **Actions:** Implement `GET /v1/characters` and `POST /v1/characters` drawing `skympProfileId` exclusively from `skymp_profile_id_seq` (`>= 10000`), enforcing ownership, rejecting unknown fields (`skympProfileId` injection), and enforcing Alpha `1`-active-slot default cap.
   - **Expected evidence:** Integration tests prove `skympProfileId >= 10000`, `migratedFromLegacy === false`, slot cap `409`, and strict BOLA ownership isolation between two accounts.

6. `m21-t6-full-regression-gate-d-and-closeout`
   - **Inputs:** Complete `frostveil-platform/` codebase and test suite.
   - **Write scope:** `frostveil-platform/` (fixes only), `skymp/docs/ai/{PROJECT_STATE,ACCEPTANCE_MATRIX,ACTIVE_MILESTONE,ROADMAP}.md`.
   - **Actions:** Run full `typecheck`, `build`, and real-PostgreSQL test suite (`0` fail, `0` skip); verify zero diffs in `skymp` runtime/data and `skyrim-rp-launcher`; invoke independent Gate D Security & Code Review (`research` subagent); remediate all CRITICAL/HIGH/MEDIUM findings and re-verify; update governance records (`OWNER_PENDING`) and present to Owner.
   - **Expected evidence:** Full test receipts, Argon2id benchmark log, Gate D `PASS` report, clean `skymp` & `skyrim-rp-launcher` preservation proof.

## Skills

Follow `skymp/docs/ai/DEVELOPMENT_SOP.md`, `skymp/docs/ai/MILESTONE_HANDOFF.md`, `skymp/docs/ai/CONTEXT_MANAGER.md`, and `AGENTS.md` security & delivery rules.

## Subagent assignments

- **Main:** Owns `frostveil-platform/` implementation, PostgreSQL schema/migration/role lockdown, automated unit & integration tests, remediation, and governance closeout.
- **Independent Reviewer (`research` subagent — read-only):** Performs Gate D Security & Code Review in `m21-t6`, auditing Argon2id timing/enumeration safety, opaque token/refresh-reuse revocation, CSRF/Origin checks, `frostveil_app` DB privilege lockdown, `audit_events` hash-chain concurrency, BOLA isolation on sessions/characters, and secret-leakage hygiene.

## Quality gates

- **Gate A (Preflight):** Docker Desktop PostgreSQL `17` reachable on `127.0.0.1:5432`, Node `24.11.1`, clean `skymp` & `skyrim-rp-launcher` (`src/main/` untouched vs `66c17321`).
- **Gate B (Focused Security & DB Invariant Tests):** Real PostgreSQL `17` tests proving `frostveil_app` `UPDATE`/`DELETE` refusal on `audit_events` and write refusal on `roles`, `skymp_profile_id_seq >= 10000` + `1..9999` `CHECK` constraint, refresh-token family revocation on reuse, password-reset session wipe (preserving MFA), generic auth errors, and audit hash-chain verification.
- **Gate C (Full Suite & Preservation):** `frostveil-platform` `typecheck`, `build`, and full test suite pass 100% (`0` fail, `0` skip); `git diff` confirms zero runtime/data edits in `skymp` and `skyrim-rp-launcher`.
- **Gate D (Independent Security Review):** Independent read-only review returns `PASS` (`0` unresolved CRITICAL/HIGH/MEDIUM).
- **Gate F (Deployment):** Local `127.0.0.1` dev/test verification only; **NO production deployment and NO public exposure**.
- **Gate G (Owner Acceptance):** Owner reviews receipts and confirms `M2.1 = OWNER_ACCEPTED` before `M2.2` proposal drafting.
