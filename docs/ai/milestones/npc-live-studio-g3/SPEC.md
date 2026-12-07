# Milestone Spec: Frostveil In-Game Live NPC Studio (`npc-live-studio-g3`)

## 1. Objective
Deliver a server-authoritative **In-Game Live NPC Studio** inside SkyMP's built-in CEF browser (`sp.browser`) with real-time 3D world preview, synchronized into Web Blueprint Studio (`127.0.0.1:3210`), with **zero C++ engine changes** and **100% backward compatibility** with existing `rp-npcs`, `rp-blueprints`, `rp-world`, `rp-economy`, and `rp-admin` persisted data.

## 2. Locked Requirements
1. **In-Game Live Studio UI (`F8` / `/npc studio`):**
   - Right-side translucent Glacial Iron drawer (`~420px`), keeping left ~65% open to see the actual 3D NPC live in front of the Admin.
   - Quick 3D controls: Face Me, Rotate ±30° / ±90°, Move Here (no risky camera locks).
   - Server-authoritative `admin-service` check on every open/mutation; non-admins are silently rejected and never receive admin data.
   - Coordinates cleanly with Chat (`F7`), Dialogue (`E`), and Frostveil Gold Cursor lease (`__fvNpcStudioOpen`, `__fvDialogueOpen`, `__fvCursorLease`).
   - Safe DOM construction (`document.createElement` + `textContent` only; zero `innerHTML`, zero arbitrary script execution).
2. **Appearance System (Dual Mode):**
   - **Custom Appearance NPC (`studio-custom`, `baseId = 0x7` via `mp.createActor(0, ..., -1)`):** Supports 1-click RaceMenu appearance cloning from Admin (`mp.get(adminId, 'appearance')` -> `mp.set(npcId, 'appearance', ...)`), live preset switching, and server-validated Appearance Presets persisted in `rp-npc-presets`.
   - **Curated Vanilla Templates (`clerk`, `studio-villager-m/f`, `studio-guard`, `studio-merchant`, `studio-blacksmith`, `studio-innkeeper`, `studio-mage`, `studio-bard`):** Validated against loaded `Skyrim.esm` `NPC_` records via `lookupEspmRecordById`.
3. **Outfit & Equipment System (All 3 Methods):**
   - 1-click Copy Admin's currently equipped outfit (`mp.get(adminId, 'equipment')`).
   - Searchable ESM-verified Item Catalog (~150+ Skyrim/DLC `ARMO`/`WEAP` records grouped by slot) + Admin Inventory Picker (supports any installed mod armor/clothing/weapon validated via `lookupEspmRecordById`).
   - Reusable Outfit Presets persisted in `rp-npc-presets`.
   - Replicated to all players via `frostveilNpcEquipment` neighbor property (visual NPC equipment only — zero loot/dupe surface).
4. **Animation & Pose System:**
   - Curated server-allowlisted safe Idle/Pose library (`default`, `arms-crossed`, `study-read`, `write-ledger`, `warm-hands`, `drink-tankard`, `eat-bread`, `play-lute`, `play-flute`, `play-drum`, `lean-wall`, `pray`, `sweep`, `guard-salute`, `applause`, `laugh`, `wave`).
   - Live preview & persistent default idle via `frostveilNpcPose.anim` while preserving stationary anchor guarantees.
5. **Dialogue Binding, Legacy Clerk Protection & Cap:**
   - Raise safe NPC registry and Blueprint assignment cap from `64` to **`256`**.
   - Bind/unbind published Dialogue Blueprints directly from In-Game Studio's Dialogue tab AND Web Blueprint Studio (`127.0.0.1:3210`) against shared `BlueprintStore`.
   - New Studio NPCs without an assigned Blueprint do NOT fall back to the Courier Guild Clerk graph; Legacy Clerk preserves UUID, base identity (`39f83:Skyrim.esm`), Courier dialogue fallback, delete protection, and 1-click **Reset to Default**.

## 3. Non-Goals
- No Launcher (`skyrim-rp-launcher`) or client DLL/C++ changes.
- No arbitrary animation event strings or client-supplied script execution.
- No automatic migration/rewriting of existing `rp-npcs` journal bytes on read.
