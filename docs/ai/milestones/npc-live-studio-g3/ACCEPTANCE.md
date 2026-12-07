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
- [x] Full `rp-gamemode` regression suite (`476/476` pass, `0` fail) and `blueprint-editor` suite (`91/91` pass, `0` fail) plus Independent Gate D Review (**PASS**).
- [x] Local test server deployment succeeds with pre-deploy backup, verified launcher baseline unchanged, and clean startup logs (`[rp-npc] ready definitions=1`, `[rp-npc-studio] ready templates=8 catalogItems=114`, `[rp-blueprint] loopback editor listening at http://127.0.0.1:3210`, HTTP 200).

## Owner In-Game Verification (Manual in Skyrim SE)
- **OC-NPC-01:** Admin opens Studio with `F8` / `/npc studio` (translucent right drawer, left 3D view open, cursor works); non-admin cannot open.
- **OC-NPC-02:** Admin creates Custom NPC and clones RaceMenu appearance + saves/applies Appearance Preset live in 3D.
- **OC-NPC-03:** Admin edits NPC outfit via Copy Admin Outfit, Searchable Catalog / Admin Bag, and Outfit Presets with instant 3D update.
- **OC-NPC-04:** Admin uses Face Me, ±30°/±90°, Move Here, and Pose/Animation allowlist with stationary stability.
- **OC-NPC-05:** Server restart preserves all Studio NPCs, appearance, outfit, animation, and Dialogue Blueprint bindings; Legacy Clerk works and resets cleanly; Web Blueprint Studio (`127.0.0.1:3210`) lists all Studio NPCs.
