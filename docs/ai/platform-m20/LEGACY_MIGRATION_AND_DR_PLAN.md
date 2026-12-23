# M2.0 — Legacy Profile Migration & Coordinated Backup/Restore Runbook

- **Milestone:** `account-platform-arch-m20` (Revision 1, pinned at `8bfc47fc`)
- **Date:** 2026-12-24 (Asia/Bangkok)
- **Closes Planning For:** `AR-12` (Legacy Character & Economy Migration), `AR-15` (Backup, Restore & Rollback), and Closed Alpha Gate `CA-INF-06`
- **Status:** `SPEC_COMPLETE` (Zero runtime data modified during `M2.0`)

---

## 1. Verified Read-Only Local Runtime Inventory (`skymp/build/dist/server/`)

Directly inspected on `2026-12-24` (read-only; zero files created or modified):

| Directory | Total Files | Active Data Files | Lock / Recovery Metadata | Key Migration Fact |
|---|---|---|---|---|
| `rp-world/changeForms/` | `54` | `54` `.json` ChangeForms | `0` | **Exactly `1` player profile record:** `0.json` (`profileId: 1`, `formDesc: "0"`, `private.rp.v1.identity: present`, `private.rp.v1.courier: present`). Remaining `53` files are world/NPC/object ChangeForms with no player `profileId`. |
| `rp-economy/` | `12` | `1` `journal.jsonl` (`36` lines) inside `4ea2ed1420659bf15773230715e87b4408625eaf88869b7e8bb51c42889579d6/` | `1` `writer.lock` + `10` historical `recovery-*.lock` (`11` lock files) | Directory name `4ea2ed1420659bf15773230715e87b4408625eaf88869b7e8bb51c42889579d6` matches `sha256("1\n0")` byte-for-byte (`rp-gamemode/src/modules/economy/economy-service.ts:21`). |
| `rp-npcs/` | `67` | `2` `journal.jsonl` (NPC definitions + dialogues) | `1` `writer.lock` + `64` historical `recovery-*.lock` (`65` lock files) | Preserved 100% untouched (all existing NPC UUIDs including `Clerk`, `Warrior`, `HomHom`). |
| `rp-npc-presets/` | `25` | Preset journal / metadata | `1` `writer.lock` + `24` historical `recovery-*.lock` (`25` lock files) | Preserved 100% untouched. |
| `rp-blueprints/` | `49` | `4` `journal.jsonl` (Blueprint Studio graphs) | `1` `writer.lock` + `44` historical `recovery-*.lock` (`45` lock files) | Preserved 100% untouched. |

*(Inventory Reconciliation Note: Earlier summaries citing `11` / `65` / `25` / `45` counted lock/directory entries separately from nested `journal.jsonl` files; the table above records both exact total files and active data files unambiguously.)*

### Zero-Loss Migration Proof
Because `ScampServer::GetActorsByProfileId(profileId)` (`ScampServer.cpp:646`), `Spawn` (`spawn.ts:21`), `EconomyService` (`sha256(profileId + '\n' + cellKey(formDesc))`, `economy-service.ts:21`), `private.rp.v1.identity` (`adapter.ts:6`), and `rpMapDiscoveryStateV1` are ALL keyed strictly on `(skympProfileId, actorFormDesc)`:
- Inserting a `characters` row in PostgreSQL with `skymp_profile_id = 1`, `migrated_from_legacy = true`, and `legacy_form_desc = "0"` owned by the Owner's verified Frostveil `accountId` binds 100% of existing native inventory, equipment, position, appearance, RP identity, Courier XP/permits, map discovery, and Frostveil RP Currency balance **without modifying a single byte of `rp-world/` or `rp-economy/`**.

---

## 2. Strict JSON Schema for `legacy-migration-manifest.json` (`M2.4`)

Legacy `skympProfileId` range **`1..9999`** is strictly reserved; newly registered characters draw from `skymp_profile_id_seq` starting at **`10000`**. Zero automatic profile claiming is ever permitted.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "FrostveilLegacyProfileMigrationManifestV1",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "schemaVersion",
    "serverId",
    "createdAt",
    "approvedByOwnerAccountId",
    "entries",
    "manifestSha256"
  ],
  "properties": {
    "schemaVersion": { "const": 1 },
    "serverId": { "type": "string", "minLength": 3, "maxLength": 64 },
    "createdAt": { "type": "string", "format": "date-time" },
    "approvedByOwnerAccountId": { "type": "string", "format": "uuid" },
    "manifestSha256": {
      "type": "string",
      "pattern": "^[0-9a-f]{64}$",
      "description": "SHA-256 of canonical JSON of { schemaVersion, serverId, createdAt, approvedByOwnerAccountId, entries }."
    },
    "entries": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "legacyProfileId",
          "expectedChangeFormFile",
          "expectedFormDesc",
          "expectedEconomyJournalHash",
          "targetAccountId",
          "targetSlotIndex",
          "targetRpName",
          "reason"
        ],
        "properties": {
          "legacyProfileId": { "type": "integer", "minimum": 1, "maximum": 9999 },
          "expectedChangeFormFile": {
            "type": "string",
            "pattern": "^[0-9a-zA-Z_-]+(\\.[0-9a-zA-Z_-]+)*\\.json$",
            "description": "Single filename only (rejects '..' traversal segments); runtime verifier also enforces path.resolve containment inside rp-world/changeForms."
          },
          "expectedFormDesc": { "type": "string", "minLength": 1, "maxLength": 64 },
          "expectedEconomyJournalHash": { "type": ["string", "null"], "pattern": "^[0-9a-f]{64}$" },
          "targetAccountId": { "type": "string", "format": "uuid" },
          "targetSlotIndex": { "type": "integer", "minimum": 1, "maximum": 10 },
          "targetRpName": { "type": "string", "minLength": 2, "maxLength": 64 },
          "reason": { "type": "string", "minLength": 5, "maxLength": 256 }
        }
      }
    }
  }
}
```

### Example Manifest Entry for Verified Local Owner Character (`profileId: 1`)
- `legacyProfileId`: `1`
- `expectedChangeFormFile`: `"0.json"`
- `expectedFormDesc`: `"0"`
- `expectedEconomyJournalHash`: `"4ea2ed1420659bf15773230715e87b4408625eaf88869b7e8bb51c42889579d6"`
- `targetAccountId`: `<Owner's verified Frostveil Account UUID created in M2.1>`

---

## 3. Step-by-Step Migration Execution Runbook (`M2.4`)

1. **Quiesce SkyMP Server:** Confirm local SkyMP server is cleanly stopped (`PORTS_OPEN=0` on `7777`, `3000`, `3210`; zero active `writer.lock` contention).
2. **Mandatory Pre-Migration Coordinated Backup:**
   - Capture PostgreSQL dump: `pg_dump --format=custom --no-owner --file=<backupDir>/frostveil-platform.dump <dbUrl>` (using `frostveil_readonly`).
   - Copy `rp-world/`, `rp-economy/`, `rp-npcs/`, `rp-npc-presets/`, and `rp-blueprints/` verbatim into `<backupDir>/skymp-data/`.
   - Generate `<backupDir>/SHA256SUMS.json` recording file count and SHA-256 of every file in the backup unit.
3. **Mandatory Dry Run (`POST /v1/staff/migration/dry-run` or offline CLI `--dry-run`):**
   - Requires `owner` role + `15m` MFA step-up.
   - **Co-Location Boundary:** API-triggered `/v1/staff/migration/*` performs on-disk `rp-world`/`rp-economy` file verification ONLY when the Platform host has read-only access to `SKYMP_SERVER_DATA_DIR` (using `path.resolve` containment inside `rp-world/changeForms` and `rp-economy`); when Platform and SkyMP run on separate hosts, the host-local offline CLI performs file checksum verification and submits the signed `manifestSha256` + pre-verified manifest to the Platform API.
   - Verifies `manifestSha256` integrity.
   - Verifies every `legacyProfileId` is unique in manifest, within `1..9999`, and not already bound to a different `accountId` in `characters`.
   - Reads `rp-world/changeForms/<expectedChangeFormFile>` read-only and confirms exact `profileId` & `formDesc` match.
   - If `expectedEconomyJournalHash` is non-null, confirms `sha256(legacyProfileId + "\n" + expectedFormDesc) === expectedEconomyJournalHash` AND that `<server>/rp-economy/<hash>/journal.jsonl` exists and parses cleanly.
   - Confirms every `targetAccountId` exists in `accounts`, has `emailVerifiedAt !== null`, and is `ACTIVE`.
   - Exits with zero DB or disk mutations and emits a signed dry-run receipt.
4. **Idempotent Transactional Apply (`POST /v1/staff/migration/apply`):**
   - Runs in a single PostgreSQL transaction:
     - Inserts `characters(id=uuidv7, account_id, skymp_profile_id=legacyProfileId, slot_index, rp_name, status='ACTIVE', migrated_from_legacy=true, legacy_form_desc=expectedFormDesc)`.
     - Re-running the exact same manifest for already-migrated identical `(targetAccountId, legacyProfileId)` returns `IDEMPOTENT_NOOP`; conflicting ownership aborts the entire transaction (`409`).
     - Appends `LEGACY_PROFILE_MIGRATED` to `audit_events`.
   - **Touches zero bytes in `rp-world/` or `rp-economy/`.**
5. **Post-Apply Verification:**
   - Verify SHA-256 of `rp-world/changeForms/0.json` and `rp-economy/4ea2ed14.../journal.jsonl` are 100% identical to pre-migration backup.
   - Verify Launcher -> JIT ticket -> authenticated SkyMP login loads existing character `0.json` with exact saved position, inventory, equipment, RP identity, Courier state, and RP Currency balance.

---

## 4. Non-Destructive Rollback Procedure

If any issue occurs during or after migration:
1. Stop SkyMP server (`PORTS_OPEN=0`).
2. Restore PostgreSQL database from `<backupDir>/frostveil-platform.dump` via `pg_restore --clean --if-exists --no-owner` (using `frostveil_migrator`).
3. **NEVER delete or overwrite `rp-world/`, `rp-economy/`, `rp-npcs/`, `rp-npc-presets/`, or `rp-blueprints/` during a code/DB migration rollback** unless verifying an explicit data-corruption restore from `<backupDir>/skymp-data/`.
4. Verify `rp-world` and `rp-economy` SHA-256 checksums match pre-migration receipt.

---

## 5. Coordinated Backup & Restore Drill Specification (`CA-INF-06`)

Required before external Closed Alpha invites open:
1. Create a coordinated timestamped snapshot containing:
   - PostgreSQL `pg_dump --format=custom`
   - `rp-world/`, `rp-economy/`, `rp-npcs/`, `rp-npc-presets/`, `rp-blueprints/`
   - `SHA256SUMS.json` + timestamp + deployed `rp-gamemode` bundle SHA-256 + `scam_native.node` SHA-256
2. Restore the snapshot into an **isolated disposable PostgreSQL database + disposable local directory** (never overwriting the active server folder).
3. Verify:
   - Row counts and `audit_events` SHA-256 hash-chain continuity (`0` broken links).
   - Exact `skymp_profile_id` parity between restored `characters` rows and restored `rp-world/changeForms` + `rp-economy` journal hashes.
   - Restored test server boots cleanly (`server.cmd --check` `verifiedFiles: true`) and loads migrated characters with zero data loss.
4. Record dated drill receipt in `skymp/docs/ai/PROJECT_STATE.md`.
