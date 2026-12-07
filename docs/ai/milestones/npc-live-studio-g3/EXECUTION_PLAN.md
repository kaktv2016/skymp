# Execution Plan: `npc-live-studio-g3`

1. **Governance:** Author `SPEC.md`, `EXECUTION_PLAN.md`, `ACCEPTANCE.md`, and set `ACTIVE_MILESTONE.md` to `npc-live-studio-g3` (`IN_PROGRESS`).
2. **Server Catalogs & Stores (`rp-gamemode/src/modules/npc/`):**
   - `vanilla-templates.ts` — ESM-validated curated vanilla NPC base templates + `studio-custom` (`0x7`).
   - `animation-catalog.ts` — Server-allowlisted safe Idle/Pose library.
   - `item-catalog.ts` — Curated ESM-verified `ARMO`/`WEAP` catalog + `inspectActorGear` (copy outfit / admin bag picker with mod support).
   - `appearance-validation.ts` — Strict `AppearanceProfile` validator & sanitizer.
   - `preset-store.ts` — Checksummed `EconomyJournal` store (`rp-npc-presets`) for Appearance & Outfit presets.
3. **Core NPC & Blueprint Extensions:**
   - Extend `npc-service.ts`: backward-compatible schema, 256 cap, `frostveilNpcEquipment` neighbor updater, `frostveilNpcPose` animation support, `studio-custom` (`0x7`) lifecycle, Studio CRUD/appearance/equipment/animation/transform/legacy-reset methods, enriched `listRegistered()`.
   - Extend `blueprint-store.ts`, `blueprint-service.ts`, `dialogue-runtime.ts`: 256 assignments cap, `unassign()`, `assignmentOf()`, safe no-fallback for non-clerk NPCs.
4. **Studio Runtime & Integration:**
   - Implement `studio-runtime.ts` (`frostveilNpcStudio` / `_frostveilNpcStudio` IPC with strict admin auth, rate limits, strict op schemas, catalog search, preset management, dialogue binding).
   - Wire into `runtime.ts` and `index.ts` (`/npc studio`, shared `BlueprintStore`, `rp-npc-presets`).
5. **In-Game CEF UI & Client Coordination:**
   - Implement `npc-studio-browser.ts` (Glacial Iron right-side drawer, 5 tabs, 3D preview controls, safe `textContent` DOM).
   - Implement `npc-studio.ts` (`F8` hotkey, crosshair auto-select, cursor/focus lease) and add `__fvNpcStudioOpen` guards in `dialogue.ts` & `chat-bridge.ts`.
6. **Web Blueprint Studio Sync:**
   - Update `blueprint-editor/src/main.tsx` (show Studio NPC type badges, Add Unassign action, refresh cleanly).
7. **Verification & Local Deployment:**
   - Add comprehensive `npc-studio.test.cjs`, `npc-studio-client.test.cjs`, and extend `blueprint-editor/src/main.test.tsx`.
   - Run full `rp-gamemode` tests, `blueprint-editor` tests/build, and Official Gate C (`Gamemode` & `Blueprint`).
   - Backup and deploy to verified local test server (`build/dist/server`) via `deploy.cjs --label npc-live-studio-g3` and verify clean startup logs.
