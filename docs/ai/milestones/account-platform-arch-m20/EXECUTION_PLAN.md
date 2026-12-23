# M2.0 — Independent Frostveil Account Platform Architecture Execution Plan

Milestone: account-platform-arch-m20
Revision: 1

## Strategy

Execute `M2.0` strictly after Owner approves Revision 1 and pins `skymp/docs/ai/ACTIVE_MILESTONE.md`. Maintain a **100% read-only posture** on all runtime repositories (`skymp5-server`, `skymp5-client`, `rp-gamemode`, `blueprint-editor`, `scam_native.node`, and `skyrim-rp-launcher`) while authoring the complete, self-contained `M2.0` Specification Package under `skymp/docs/ai/platform-m20/`.

Every architectural artifact is cross-checked against actual SkyMP and Launcher source files (zero assumptions from earlier drafts), validated for structural/schema hygiene (OpenAPI 3.1 parseability, Prisma schema consistency, zero `TBD`/`TODO`, zero secret leakage, zero unintended code diffs), and independently audited via Gate D before Owner Acceptance. `M2.1` implementation begins only under a separate approved `M2.1` milestone proposal.

## Tasks

1. `m20-t1-intake-baseline-verify`
   - **Inputs:** Approved `account-platform-arch-m20` Revision 1 pin in `ACTIVE_MILESTONE.md`, `SPEC.md`, `ACCEPTANCE.md`.
   - **Write scope:** Context Manager private checkpoint only.
   - **Actions:** Run Gate A preflight (`preflight.ps1`), confirm clean SkyMP checkout (`dev/npc-activation-g241d`), confirm `skyrim-rp-launcher/src/main/` untouched vs `66c17321`, confirm local SkyMP server stopped (`0` ports) and `scam_native.node`/`scam_native.pdb` hashes match baseline, save initial Context Manager checkpoint.
   - **Expected evidence:** Gate A receipt + clean baseline snapshot + checkpoint ID.

2. `m20-t2-architecture-and-stack-adr`
   - **Inputs:** `SPEC.md` (`AR-01`, `AR-02`, `AR-16`), verified official stack documentation.
   - **Write scope:** `skymp/docs/ai/platform-m20/ARCHITECTURE_AND_STACK_ADR.md`.
   - **Actions:** Formalize Modular Monolith module boundaries, forbidden cross-module accesses, 6-identifier separation contract (`accountId`, `characterId`, `skympProfileId`, `nativeActorId`, `externalProviderId`, `sessionId`), and dated ADR justifying `Node 24.11.1`, `Fastify 5.x`, `PostgreSQL 17/18`, `Prisma 7.x` (`@prisma/adapter-pg` + `pg`), `Next.js 16.x` + `React 19` + `Tailwind v4`, `@node-rs/argon2`, `otpauth`, `@simplewebauthn/server 14.x`, and synchronous `@noble/*` v2.
   - **Expected evidence:** Completed ADR document with zero `TBD`s and explicit source links.

3. `m20-t3-prisma-schema-spec`
   - **Inputs:** `SPEC.md` (`AR-02`, `AR-03`, `AR-11`, `AR-12`).
   - **Write scope:** `skymp/docs/ai/platform-m20/PRISMA_SCHEMA_SPEC.md`, `skymp/docs/ai/platform-m20/schema.draft.prisma`.
   - **Actions:** Author complete Prisma 7 schema draft and PostgreSQL DDL companion covering all tables, enums, foreign keys, `CITEXT`/normalized unique constraints, partial unique indexes (`ACTIVE` `game_sessions` per character/account), `skymp_profile_id_seq` starting at `10000` (reserving `1..9999`), dual-slot `game_sessions` resume fields, and least-privilege PostgreSQL role grants (`frostveil_migrator`, `frostveil_app` with `INSERT`/`SELECT`-only on `audit_events`, `frostveil_readonly`).
   - **Expected evidence:** Complete `schema.draft.prisma` + `PRISMA_SCHEMA_SPEC.md` passing structural syntax/invariant checks.

4. `m20-t4-openapi-contract`
   - **Inputs:** `SPEC.md` (`AR-04`, `AR-05`, `AR-06`, `AR-07`, `AR-11`), `m20-t3-prisma-schema-spec`.
   - **Write scope:** `skymp/docs/ai/platform-m20/OPENAPI_V1_SPEC.yaml`.
   - **Actions:** Author machine-parseable OpenAPI 3.1 YAML contract for all `/v1/*` routes (Health, Auth, OAuth 2.1/PKCE, MFA/Recovery, External Identities, Sessions, Characters, Game Tickets, Server Admission/Resume/Ack/End/Heartbeat, Whitelist, RBAC, Moderation, Audit, Legacy Migration, Support/Appeals), including security schemes, `Idempotency-Key` headers, rate-limit headers, `RFC 9457` Problem Details, and zero URL-path secret parameters.
   - **Expected evidence:** Valid YAML verified by automated parser/linter check (`node` YAML parse + OpenAPI structural assertions).

5. `m20-t5-admission-crypto-and-integration-contracts`
   - **Inputs:** `SPEC.md` (`AR-08`, `AR-09`, `AR-10`, `DA-01`–`DA-15`), read-only SkyMP & Launcher source anchors.
   - **Write scope:** `skymp/docs/ai/platform-m20/GAME_ADMISSION_PROTOCOL_SPEC.md`.
   - **Actions:** Specify byte-level/JSON packet schemas, transcript domain separators, synchronous Main Menu `@noble/*` crypto flows (`frostveilAuthChallenge`, `frostveilAuthSubmit`, `frostveilSessionEstablished`, `frostveilSessionAck`, `frostveilSessionSuperseded`, `loginFailed*`), cold-boot `180s` TTL, `15s` idempotent redeem recovery, `20s` unacked dual-slot resume rotation recovery, 4-invariant slot-reuse verification, per-profile single-flight mutex & `setUserActor(old, 0)`-before-`kick(old)` ordering, 5s outbound control-plane heartbeat, `server-settings-merged.json` secret exclusion, `offlineMode` boot-time fail-closed guard, `GameLauncher.play()` handoff hook, and exact file-by-file diff contracts proving zero C++ engine edits.
   - **Expected evidence:** Complete protocol spec with state machines, sequence diagrams, and exact source line citations.

6. `m20-t6-threat-model-and-key-management`
   - **Inputs:** `SPEC.md` (`AR-13`, `AR-14`, `DA-01`–`DA-15`), `m20-t3` through `m20-t5`.
   - **Write scope:** `skymp/docs/ai/platform-m20/THREAT_MODEL_AND_KEY_MGMT.md`.
   - **Actions:** Author STRIDE threat model (`TM-01`–`TM-12`), 15-point deep-audit source-evidence-to-test traceability matrix, Key Management & Dual-Key Overlap Rotation Runbook (Server Ed25519 identity, Server-to-Platform API secret, TOTP KEK, token peppers, DB roles), Staff MFA Break-Glass CLI runbook, and executable `M2.8` Platform Security Qualification Test Plan.
   - **Expected evidence:** Complete threat model + key rotation + `M2.8` security verification matrix.

7. `m20-t7-legacy-migration-and-dr-plan`
   - **Inputs:** `SPEC.md` (`AR-12`, `AR-15`), read-only `skymp/build/dist/server/` inventory.
   - **Write scope:** `skymp/docs/ai/platform-m20/LEGACY_MIGRATION_AND_DR_PLAN.md`.
   - **Actions:** Define strict JSON schema for `legacy-migration-manifest.json`, document exact existing inventory (`54` `rp-world/changeForms` with `profileId: 1` in `0.json`, `11` `rp-economy` journals, `65` NPCs, `25` presets, `45` blueprints), write step-by-step pre-migration backup, `--dry-run`, idempotent DB apply, and non-destructive rollback runbooks, plus coordinated PostgreSQL + SkyMP backup/restore drill checklist (`CA-INF-06`).
   - **Expected evidence:** Complete migration manifest schema and backup/restore/rollback runbook.

8. `m20-t8-rollout-and-m21-m28-dependency-map`
   - **Inputs:** `SPEC.md` (`AR-16`, `AR-17`), `m20-t2` through `m20-t7`.
   - **Write scope:** `skymp/docs/ai/platform-m20/M2_ROLLOUT_AND_DEPENDENCY_MAP.md`.
   - **Actions:** Finalize `M2-Alpha` Minimum Secure Platform vs `M2-Full` Web Portals boundary, per-milestone entry/exit criteria for `M2.1`–`M2.8`, local dev/test PostgreSQL harness plan (zero paid cloud provisioning), and handoff prerequisites for `M2.1` proposal drafting.
   - **Expected evidence:** Complete rollout & `M2.1`–`M2.8` dependency specification.

9. `m20-t9-validation-gate-d-and-closeout`
   - **Inputs:** All `skymp/docs/ai/platform-m20/*` files.
   - **Write scope:** `skymp/docs/ai/platform-m20/*` (fixes only), `skymp/docs/ai/{PROJECT_STATE,ACCEPTANCE_MATRIX,ACTIVE_MILESTONE}.md`, Context Manager checkpoint.
   - **Actions:**
     - Run automated Gate B/C verification script checking: OpenAPI YAML validity, zero `TBD`/`TODO` placeholders, zero leaked secrets/tokens, zero modifications to runtime code (`skymp5-server`, `skymp5-client`, `rp-gamemode`, `scam_native.node`, `skyrim-rp-launcher`), and exact cross-reference consistency across all 7 M2.0 deliverables.
     - Run independent Gate D read-only security & architecture review (`research` subagent); resolve all CRITICAL/HIGH/MEDIUM findings and re-verify.
     - Update governance records honestly (`M1-B` `DEFERRED`, `0xC0000005` `BLOCKED`, `PUBLIC_RELEASE_READY: false`, `CLOSED_ALPHA_READY: false`), save final Context Manager checkpoint, and deliver consolidated M2.0 Closeout & Executive Summary to Owner for Acceptance.
   - **Expected evidence:** Validation command receipts, Gate D `PASS` report, clean `git diff --stat` proving docs-only scope, checkpoint ID.

## Skills

Follow `skymp/docs/ai/DEVELOPMENT_SOP.md`, `skymp/docs/ai/MILESTONE_HANDOFF.md`, `skymp/docs/ai/CONTEXT_MANAGER.md`, and workspace/repo `AGENTS.md` rules (server authority, zero unapproved implementation, secret hygiene, and honest evidence taxonomy).

## Subagent assignments

- **Main:** Owns intake verification, baseline/source audit, authoring all 7 M2.0 specification deliverables, running automated schema/YAML/diff/secret checks, resolving review findings, updating governance files, and saving Context Manager checkpoints.
- **Independent Reviewer (`research` subagent — read-only):** Invoked in `m20-t9` for Gate D independent security and architecture review of the complete `skymp/docs/ai/platform-m20/` package, specifically auditing: (1) UDP plaintext vs app-layer crypto handshake soundness and Main Menu sync-JS constraints, (2) atomic redeem/resume race conditions and lost-response recovery, (3) DB uniqueness/RBAC/audit-log invariants, (4) `server-settings-merged.json` & log-leak elimination, (5) legacy profile migration safety, and (6) zero-C++ feasibility claims.

## Quality gates

- **Gate A (Baseline & Scope Preflight):** `preflight.ps1` + clean SkyMP checkout + empty `git diff --stat 66c17321 -- src/main` on Launcher + matched `scam_native.node`/`scam_native.pdb` + `0` open server ports.
- **Gate B (Specification & Contract Validation):** Automated checks verifying:
  - `milestone-handoff.ps1 -Action ValidateDraft` / `Load` passes.
  - `OPENAPI_V1_SPEC.yaml` parses cleanly and contains zero token/secret URL path parameters.
  - `schema.draft.prisma` defines all required models, enums, unique constraints, and partial-index DDL annotations.
  - Zero `TBD` / `TODO` / `PLACEHOLDER` strings and zero secret/token material across all deliverables.
  - All 17 Architecture Scope items (`AR-01`–`AR-17`) and 15 Deep-Audit Questions (`DA-01`–`DA-15`) have verified source citations and acceptance mappings.
- **Gate C (Read-Only Runtime Preservation Check):** `git diff --name-only` proves 100% of `M2.0` changes reside strictly under `skymp/docs/ai/` (zero edits to runtime code, server settings, world/economy/NPC files, or `skyrim-rp-launcher`).
- **Gate D (Independent Security & Architecture Review):** Fresh read-only reviewer evaluates the complete `M2.0` specification package and returns `PASS` with `0` unresolved CRITICAL, HIGH, or MEDIUM findings.
- **Gate F (Deployment):** Explicitly **NOT APPLICABLE** (`M2.0` is documentation/specification only; zero local or production deployment).
- **Gate G (Owner Acceptance):** Owner reviews the completed `M2.0` Specification Package and explicitly signs off before `M2.1` Proposal Revision 1 is drafted.
