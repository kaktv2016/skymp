# Acceptance Criteria: `npc-live-studio-g3`

## Automated Verification (Required Before Deployment)
- [x] `rp-gamemode` builds cleanly (`npm run build`) with zero TypeScript errors and zero unapproved runtime imports.
- [x] `blueprint-editor` builds and passes all Vitest tests (`npm run build && npm test`), including Studio NPC badges and dialogue assign/unassign (`91/91`).
- [x] New `npc-studio.test.cjs` & `npc-studio-client.test.cjs` pass 100%, covering:
  - Legacy `rp-npcs` journal backward compatibility (zero byte mutation on read, UUID preserved).
  - 256-NPC cap & 256 Blueprint assignment cap (with crash-atomic content-addressed appearance blobs).
  - Strict admin-only gating, payload size limits, allowlisted animation enforcement, strict appearance validation, XSS-safe DOM rendering.
  - `studio-custom` (`0x7`) RaceMenu appearance cloning + presets + restart persistence.
  - Equipment copy from admin, catalog & admin bag (mod items), outfit presets, `frostveilNpcEquipment` neighbor sync, and restart persistence.
  - Animation preview & persistent pose via `frostveilNpcPose` + `IdleForceDefaultState` reset.
  - Legacy Clerk delete protection, base/UUID immutability, dialogue preservation, and `Reset to Default`.
  - Non-clerk NPCs without bound Blueprint do not trigger Courier Guild dialogue; binding via Studio or Web Blueprint Studio activates immediately.
- [x] Full `rp-gamemode` regression suite (**483/483 executed passed, 0 failed, 1 conditional skip**) + clean `npm run build`, `blueprint-editor` suite (`91/91` pass, `0` fail), plus Independent Gate D Reviews for G3.0 (`4f407f19`) and G3.1 (`2c49e893`) (**PASS**).
- [x] G3.1 enhancements verified: `Skyrim.esm` `BOD2`-verified 229-item catalog & `229/229` 3D thumbnails (`StudioThumbService`), zero starter Viking armor on `0x7`, live Admin worn-equipment cloning via `sp.getExtraContainerChanges(0x14)`, 28 verified Skyrim animations with Triple-Reset unfreeze (`OffsetStop` + `IdleStop` + `IdleForceDefaultState`), unified `/npc delete` & GUI restore, and temporary hotkey diagnostic telemetry removed.
- [x] Final clean local test server deployment (`npc-studio-g31-final`, bundle SHA-256 `aa07b11f9328f1ec7b1392fc5750771629d7e9b6a766ee3e96f0210f2344c7b7`, `worldChangedByDeployment: false`) succeeds with pre-deploy backup, verified launcher baseline unchanged, clean startup logs (`[rp-npc] ready definitions=3`, `[rp-npc-studio] ready templates=11 catalogItems=229 thumbs(items=229,tpl=11,portraits=1)`, `[rp-blueprint] loopback editor listening at http://127.0.0.1:3210`, `Server resources folder is listening on 3000`), HTTP `200` on `/studio-thumbs/manifest.json` (`15,597` B) & `http://127.0.0.1:3210/` (`376` B), and clean shutdown (`PORTS_OPEN=0`).

## Owner In-Game Verification (Manual in Skyrim SE — ACCEPTED 2026-12-08)
- [x] **OC-NPC-01 (PASS via `/npc studio`; `F8` hotkey `KNOWN_ISSUE / DEFERRED`):** Admin opens Studio reliably with `/npc studio` (translucent right drawer, left 3D view open, cursor works); non-admin cannot open. **Known Issue / Deferred by Owner:** `F8` client hotkey does not open Studio in-game (parked by owner decision to close milestone cleanly; `F9` Quickload conflict removed).
- [x] **OC-NPC-02 (PASS):** Admin creates Custom NPC (`0x7`, zero starter Viking armor) and clones RaceMenu appearance + saves/applies Appearance Preset live in 3D.
- [x] **OC-NPC-03 (PASS):** Admin edits NPC outfit via Copy Admin Outfit (live worn clone), `BOD2`-verified Equipment Categories with 3D Thumbnails, Searchable Catalog / Admin Bag, and Outfit Presets with instant 3D update.
- [x] **OC-NPC-04 (PASS):** Admin uses Face Me, ±30°/±90°, Move Here, and 28 verified Skyrim Animations with Triple-Reset unfreeze and stationary stability.
- [x] **OC-NPC-05 (PASS):** Game reconnect and full server restart preserve all Studio NPCs, appearance, outfit, animation, and Dialogue Blueprint bindings; unified `/npc delete` & GUI restore and Legacy Clerk reset work cleanly; Web Blueprint Studio (`127.0.0.1:3210`) stays synced.
