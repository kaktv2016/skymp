const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const { NpcService, MAX_NPCS } = require('../.test-build/modules/npc/npc-service.js');
const { NpcItemCatalog, thumbKeyForDesc } = require('../.test-build/modules/npc/item-catalog.js');
const { NpcPresetStore } = require('../.test-build/modules/npc/preset-store.js');
const { NpcStudioRuntime } = require('../.test-build/modules/npc/studio-runtime.js');
const { StudioThumbService } = require('../.test-build/modules/npc/thumb-service.js');
const { BlueprintStore } = require('../.test-build/modules/dialogue/blueprint-store.js');
const { BlueprintService } = require('../.test-build/modules/dialogue/blueprint-service.js');
const { DialogueRuntime, clerkGraph } = require('../.test-build/modules/dialogue/dialogue-runtime.js');

const SAMPLE_APPEARANCE = {
  isFemale: true,
  raceId: 0x13746,
  weight: 45,
  skinColor: 123456,
  hairColor: 654321,
  headpartIds: [0x51404, 0x51506],
  headTextureSetId: 0x3b521,
  options: [0.1, -0.2, 0.3, 3.4028234663852886e+38], // includes real Skyrim SE FLT_MAX sentinel in options[18]
  presets: [1, 2, 0],
  tints: [{ texturePath: 'Actors\\Character\\Character Assets\\TintMasks\\SkinTone.dds', argb: -1, type: 0 }],
  name: 'AdminAvatar',
};

function makeFixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fv-npc-studio-'));
  const npcDir = path.join(root, 'rp-npcs');
  const presetDir = path.join(root, 'rp-npc-presets');
  const bpDir = path.join(root, 'rp-blueprints');

  let adminAllowed = true;
  let adminGuid = 'guid-admin';
  let adminLoc = { cell: '3c:Skyrim.esm', pos: [100, 200, 30], rot: [0, 0, 90] };
  let nextForm = 0xff000100;
  const forms = new Map();
  const properties = {};
  const publishedStudio = [];
  const publishedDialogue = [];
  const logs = [];

  // Mock ESM records (NPC_, ARMO, WEAP, plus a modded armor from CustomMod.esp)
  const descToId = new Map([
    ['39f83:skyrim.esm', 0x39f83],
    ['1347f:skyrim.esm', 0x1347f],
    ['13bab:skyrim.esm', 0x13bab],
    ['38257:skyrim.esm', 0x38257],
    ['13ba1:skyrim.esm', 0x13ba1],
    ['13475:skyrim.esm', 0x13475],
    ['13ba3:skyrim.esm', 0x13ba3],
    ['13bbb:skyrim.esm', 0x13bbb],
    ['1a670:skyrim.esm', 0x1a670],
    ['13480:skyrim.esm', 0x13480],
    ['13952:skyrim.esm', 0x13952], // Steel Armor (ARMO)
    ['13954:skyrim.esm', 0x13954], // Steel Helmet (ARMO)
    ['13989:skyrim.esm', 0x13989], // Steel Sword (WEAP)
    ['cee76:skyrim.esm', 0xcee76], // Fine Clothes (ARMO)
    ['cee78:skyrim.esm', 0xcee78], // Fine Boots (ARMO)
    ['800:custommod.esp', 0x05000800], // Modded body armor
  ]);
  const idToDesc = new Map([...descToId.entries()].map(([d, id]) => [id, d.replace('skyrim.esm', 'Skyrim.esm').replace('custommod.esp', 'CustomMod.esp')]));
  const bodyMaskBuf = new Uint8Array(4);
  new DataView(bodyMaskBuf.buffer).setUint32(0, 0x04, true); // SLOT_BODY

  const records = new Map([
    [0x39f83, { type: 'NPC_', editorId: 'CourierClerk' }],
    [0x1347f, { type: 'NPC_', editorId: 'Sven' }],
    [0x13bab, { type: 'NPC_', editorId: 'Ysolda' }],
    [0x38257, { type: 'NPC_', editorId: 'CommanderCaius' }],
    [0x13ba1, { type: 'NPC_', editorId: 'Belethor' }],
    [0x13475, { type: 'NPC_', editorId: 'Alvor' }],
    [0x13ba3, { type: 'NPC_', editorId: 'Hulda' }],
    [0x13bbb, { type: 'NPC_', editorId: 'FarengarSecretFire' }],
    [0x1a670, { type: 'NPC_', editorId: 'Mikael' }],
    [0x13480, { type: 'NPC_', editorId: 'Faendal' }],
    [0x13952, { type: 'ARMO', editorId: 'ArmorSteelCuirassA', fields: [{ type: 'BOD2', data: bodyMaskBuf }] }],
    [0x13954, { type: 'ARMO', editorId: 'ArmorSteelHelmet' }],
    [0x13989, { type: 'WEAP', editorId: 'SteelSword' }],
    [0xcee76, { type: 'ARMO', editorId: 'ClothesFine02', fields: [{ type: 'BOD2', data: bodyMaskBuf }] }],
    [0xcee78, { type: 'ARMO', editorId: 'ClothesFineBoots02' }],
    [0x05000800, { type: 'ARMO', editorId: 'FrostveilModCoat', fields: [{ type: 'BOD2', data: bodyMaskBuf }, { type: 'FULL', data: Buffer.from('Frostveil Noble Coat\0') }] }],
  ]);

  // Admin actor 1 and non-admin actor 2
  forms.set(1, {
    baseDesc: '7:Skyrim.esm',
    appearance: structuredClone(SAMPLE_APPEARANCE),
    equipment: {
      inv: {
        entries: [
          { baseId: 0xcee76, count: 1, worn: true },
          { baseId: 0x13989, count: 1, worn: true },
        ],
      },
    },
    inventory: {
      entries: [
        { baseId: 0x05000800, count: 1 },
        { baseId: 0x13952, count: 1 },
      ],
    },
  });
  forms.set(2, { baseDesc: '7:Skyrim.esm' });

  const native = {
    lookupEspmRecordById(id) {
      return { record: records.get(id) };
    },
    getIdFromDesc(desc) {
      const hit = descToId.get(desc.toLowerCase());
      if (hit !== undefined) return hit;
      return parseInt(desc.split(':')[0], 16);
    },
    getDescFromId(id) {
      return idToDesc.get(id) || '';
    },
    makeProperty(k, v) {
      properties[k] = v;
    },
    place(baseId) {
      const id = nextForm++;
      forms.set(id, { baseDesc: idToDesc.get(baseId) || `${baseId.toString(16)}:Skyrim.esm`, enabled: true });
      return id;
    },
    createActor(_formId, pos, angleZ, _cellId, profileId) {
      assert.equal(profileId, -1, 'Studio custom NPC must not bind a player profileId');
      const id = nextForm++;
      forms.set(id, { baseDesc: '7:Skyrim.esm', locationalData: { cellOrWorldDesc: adminLoc.cell, pos, rot: [0, 0, angleZ] }, enabled: true });
      return id;
    },
    get(id, k) {
      if (!forms.has(id)) throw Error('missing form ' + id);
      return forms.get(id)[k];
    },
    set(id, k, v) {
      if (!forms.has(id)) throw Error('missing form ' + id);
      forms.get(id)[k] = structuredClone(v);
    },
    setEnabled(id, v) {
      forms.get(id).enabled = v;
    },
  };

  const adapter = {
    sessionForActor(actor) {
      return { actorId: actor, userId: actor, profileId: actor, guid: `${adminGuid}-${actor}` };
    },
    fullLocation() {
      return structuredClone(adminLoc);
    },
    readCourier() {
      return null;
    },
  };

  let npc, catalog, presets, blueprints, studio, bpService, dialogue;
  let clock = 10_000;
  const seed = clerkGraph(['whiterun-riverwood'], ['regional']);

  let raceMenuOpened = 0;
  function boot() {
    npc = new NpcService(native, adapter, npcDir, a => a === 1 && adminAllowed, m => logs.push(m));
    npc.start();
    catalog = new NpcItemCatalog(native);
    presets = new NpcPresetStore(presetDir);
    blueprints = new BlueprintStore(bpDir, ['whiterun-riverwood'], ['regional'], seed);
    studio = new NpcStudioRuntime({
      adapter,
      npc,
      catalog,
      presets,
      allowed: a => a === 1 && adminAllowed,
      principal: a => (a === 1 ? 'owner' : null),
      publish: (a, payload) => publishedStudio.push({ actor: a, payload: structuredClone(payload) }),
      openRaceMenu: () => { raceMenuOpened++; },
      log: m => logs.push(m),
      blueprints,
    });
    npc.onChange(() => studio.refreshOpenSessions());
    bpService = new BlueprintService(blueprints, ['whiterun-riverwood'], ['regional'], () => npc.listRegistered());
    dialogue = new DialogueRuntime(
      adapter,
      seed,
      id => npc.lookup(id),
      () => ({ ok: true, data: { systemMessage: 'ok' } }),
      (a, payload) => publishedDialogue.push({ actor: a, payload: structuredClone(payload) }),
      () => clock,
      id => {
        const assigned = blueprints.forNpc(id);
        if (assigned) return assigned;
        const target = npc.lookup(id);
        return target && target.template === 'clerk' ? seed : undefined;
      },
    );
  }

  function shutdown() {
    studio?.clear();
    dialogue?.clear();
    blueprints?.close();
    presets?.close();
    npc?.stop();
  }

  boot();
  t.after(() => {
    shutdown();
    fs.rmSync(root, { recursive: true, force: true });
  });

  return {
    get npc() { return npc; },
    get studio() { return studio; },
    get blueprints() { return blueprints; },
    get bpService() { return bpService; },
    get dialogue() { return dialogue; },
    get catalog() { return catalog; },
    forms,
    properties,
    publishedStudio,
    publishedDialogue,
    logs,
    npcDir,
    setAllowed: v => { adminAllowed = v; },
    setLocation: v => { adminLoc = v; },
    advanceClock: ms => { clock += ms; },
    getRaceMenuOpened: () => raceMenuOpened,
    lastSnapshot: () => publishedStudio.at(-1)?.payload,
    restart: () => { shutdown(); boot(); },
  };
}

test('admin-only security gate rejects non-admins, invalid tokens, oversized packets and unallowlisted animations', t => {
  const f = makeFixture(t);
  // Non-admin cannot open studio
  assert.equal(f.studio.receive(2, { op: 'open' }), false);
  assert.equal(f.publishedStudio.length, 0);

  // Admin opens studio
  assert.equal(f.studio.receive(1, { op: 'open' }), true);
  const snap = f.lastSnapshot();
  assert.equal(snap.closed, false);
  assert.equal(snap.maxNpcs, MAX_NPCS);
  const token = snap.token;

  // Wrong token rejected
  assert.equal(f.studio.receive(1, { op: 'createNpc', token: 'wrong-token', template: 'studio-custom' }), false);

  // Oversized packet rejected
  assert.equal(f.studio.receive(1, { op: 'rename', token, npcId: 'x', name: 'a'.repeat(30000) }), false);

  // Create NPC then reject unallowlisted animation
  assert.equal(f.studio.receive(1, { op: 'createNpc', token, template: 'studio-villager-f', name: 'Ysolda Clone' }), true);
  const created = f.lastSnapshot().npcs[0];
  assert.equal(f.studio.receive(1, { op: 'applyAnimation', token, npcId: created.id, animationId: 'ArbitraryCrashEvent' }), false);
  assert.match(f.lastSnapshot().toast.text, /allowlist/i);

  // Revoking admin permission closes studio on prune
  f.setAllowed(false);
  f.studio.prune();
  assert.equal(f.lastSnapshot().closed, true);
});

test('custom 0x7 NPC clones RaceMenu appearance, saves/applies presets, equips catalog + modded bag items, animates and persists across restart', t => {
  const f = makeFixture(t);
  assert.equal(f.studio.receive(1, { op: 'open' }), true);
  const token = f.lastSnapshot().token;

  // 1. Create custom RaceMenu NPC with admin's appearance and equipped gear
  assert.equal(f.studio.receive(1, { op: 'createNpc', token, template: 'studio-custom', name: 'Lady Astrid', copyEquipment: true }), true);
  let snap = f.lastSnapshot();
  const npcView = snap.npcs[0];
  assert.equal(npcView.supportsAppearance, true);
  assert.equal(npcView.hasAppearance, true);
  assert.equal(npcView.equipment.items.length, 2);

  // Verify native actor spawned at 0x7 with appearance & frostveilNpcEquipment set
  const nativeForm = f.forms.get(npcView.formId);
  assert.equal(nativeForm.baseDesc, '7:Skyrim.esm');
  assert.equal(nativeForm.appearance.name, 'Lady Astrid');
  assert.equal(nativeForm.appearance.isFemale, true);
  assert.equal(nativeForm.frostveilNpcEquipment.items.length, 2);

  // 2. Save Appearance Preset & Outfit Preset
  assert.equal(f.studio.receive(1, { op: 'saveAppearancePreset', token, name: 'Astrid Face', fromNpcId: npcView.id }), true);
  assert.equal(f.studio.receive(1, { op: 'saveOutfitPreset', token, name: 'Noble Set', npcId: npcView.id }), true);
  snap = f.lastSnapshot();
  assert.equal(snap.presets.appearancePresets.length, 1);
  assert.equal(snap.presets.outfitPresets.length, 1);

  // 3. Equip modded coat from admin bag (CustomMod.esp) & verify slot replacement for body
  assert.ok(snap.adminBag.some(item => item.desc === '800:CustomMod.esp'));
  assert.equal(f.studio.receive(1, { op: 'equipItem', token, npcId: npcView.id, desc: '800:CustomMod.esp' }), true);
  snap = f.lastSnapshot();
  const bodyItems = snap.npcs[0].equipment.items.filter(i => i.slot === 'body');
  assert.equal(bodyItems.length, 1);
  assert.equal(bodyItems[0].desc, '800:CustomMod.esp');
  assert.equal(bodyItems[0].name, 'Frostveil Noble Coat');

  // 4. Preview & persist allowlisted animation
  assert.equal(f.studio.receive(1, { op: 'previewAnimation', token, npcId: npcView.id, animationId: 'play-lute' }), true);
  assert.equal(f.forms.get(npcView.formId).frostveilNpcPose.anim.event, 'IdleLuteStart');
  assert.equal(f.studio.receive(1, { op: 'applyAnimation', token, npcId: npcView.id, animationId: 'arms-crossed' }), true);
  assert.equal(f.forms.get(npcView.formId).frostveilNpcPose.anim.event, 'OffsetArmsCrossedStart');

  // 5. Transform: rotateDelta +30 & faceMe
  const yawBefore = f.lastSnapshot().npcs[0].location.rot[2];
  assert.equal(f.studio.receive(1, { op: 'rotateDelta', token, npcId: npcView.id, degrees: 30 }), true);
  assert.equal(Math.round(f.lastSnapshot().npcs[0].location.rot[2]), Math.round((yawBefore + 30) % 360));
  assert.equal(f.studio.receive(1, { op: 'faceMe', token, npcId: npcView.id }), true);

  // 6. Restart server -> everything persists intact without duplicating actors
  f.restart();
  assert.equal(f.npc.isReady, true);
  const reloaded = f.npc.lookup(npcView.id);
  assert.equal(reloaded.name, 'Lady Astrid');
  assert.equal(reloaded.appearanceProfile.appearance.isFemale, true);
  assert.equal(reloaded.equipmentProfile.items.some(i => i.desc === '800:CustomMod.esp'), true);
  assert.equal(reloaded.animationProfile.id, 'arms-crossed');
  assert.equal(f.studio.receive(1, { op: 'open' }), true);
  assert.equal(f.lastSnapshot().presets.appearancePresets.length, 1);
  assert.equal(f.lastSnapshot().presets.outfitPresets.length, 1);
});

test('legacy Clerk preserves UUID, base identity and Courier dialogue; delete refused; Reset to Default works', t => {
  const f = makeFixture(t);
  assert.equal(f.npc.execute(1, ['create', 'clerk']).ok, true);
  const clerkBefore = f.npc.listRegistered()[0];
  assert.equal(clerkBefore.isLegacy, true);

  // Open studio targeting Clerk via crosshair
  const clerkDef = f.npc.lookup(clerkBefore.id);
  assert.equal(f.studio.receive(1, { op: 'open', crosshairFormId: clerkDef.formId }), true);
  const token = f.lastSnapshot().token;
  assert.equal(f.lastSnapshot().selectedId, clerkBefore.id);

  // Delete is refused for legacy clerk
  assert.equal(f.studio.receive(1, { op: 'deleteNpc', token, npcId: clerkBefore.id }), false);
  // Clone appearance is refused for vanilla/legacy clerk
  assert.equal(f.studio.receive(1, { op: 'cloneMyAppearance', token, npcId: clerkBefore.id }), false);

  // Outfit, animation, rename ARE allowed on legacy clerk
  assert.equal(f.studio.receive(1, { op: 'rename', token, npcId: clerkBefore.id, name: 'Head Clerk' }), true);
  assert.equal(f.studio.receive(1, { op: 'equipItem', token, npcId: clerkBefore.id, desc: '13952:Skyrim.esm' }), true);
  assert.equal(f.studio.receive(1, { op: 'applyAnimation', token, npcId: clerkBefore.id, animationId: 'write-ledger' }), true);

  // Legacy clerk still triggers Courier Guild dialogue
  f.setLocation(clerkDef.location);
  assert.equal(f.dialogue.receive(1, { op: 'open', npc: clerkDef.formId }), true);
  assert.equal(f.publishedDialogue.at(-1).payload.graph, 'courier-clerk');

  // Reset to Default restores Clerk name, clears outfit override and animation, preserves UUID & base
  assert.equal(f.studio.receive(1, { op: 'resetLegacy', token, npcId: clerkBefore.id }), true);
  const afterReset = f.npc.lookup(clerkBefore.id);
  assert.equal(afterReset.id, clerkBefore.id);
  assert.equal(afterReset.name, 'Courier Guild Clerk');
  assert.equal(afterReset.equipmentProfile, null);
  assert.equal(afterReset.animationProfile, null);
  assert.equal(f.forms.get(clerkDef.formId).frostveilNpcEquipment.clear, true);
});

test('new Studio NPC does not fall back to Courier Clerk dialogue; Studio & Blueprint Studio stay synced on bind/unbind', t => {
  const f = makeFixture(t);
  assert.equal(f.studio.receive(1, { op: 'open' }), true);
  const token = f.lastSnapshot().token;
  assert.equal(f.studio.receive(1, { op: 'createNpc', token, template: 'studio-merchant', name: 'Bazaar Trader' }), true);
  const trader = f.lastSnapshot().npcs[0];

  // Move admin right next to trader
  f.setLocation(trader.location);

  // Without bound blueprint, pressing E does NOT open Courier Guild Clerk menu
  assert.equal(f.dialogue.receive(1, { op: 'open', npc: trader.formId }), false);

  // Visible immediately in Web Blueprint Studio catalog with Studio metadata
  const webCatalog = f.bpService.read('catalog', {});
  const webTrader = webCatalog.npcs.find(n => n.id === trader.id);
  assert.ok(webTrader);
  assert.equal(webTrader.template, 'studio-merchant');
  assert.equal(webTrader.dialogueGraphId, null);

  // Bind published blueprint from In-Game NPC Studio -> Dialogue works immediately & Web Blueprint Studio reflects it
  assert.equal(f.studio.receive(1, { op: 'bindDialogue', token, npcId: trader.id, graphId: 'courier-clerk' }), true);
  assert.equal(f.bpService.read('catalog', {}).npcs.find(n => n.id === trader.id).dialogueGraphId, 'courier-clerk');
  f.advanceClock(1000);
  assert.equal(f.dialogue.receive(1, { op: 'open', npc: trader.formId }), true);
  assert.equal(f.publishedDialogue.at(-1).payload.title, 'Bazaar Trader');

  // Unassign via Web Blueprint Service -> Dialogue disabled again
  f.bpService.execute('unassign', { npc: trader.id, revision: f.blueprints.revision() }, 'owner');
  f.dialogue.clear();
  assert.equal(f.bpService.read('catalog', {}).npcs.find(n => n.id === trader.id).dialogueGraphId, null);
});

test('frostveilNpcEquipment and frostveilNpcPose neighbor updaters run cleanly in isolated VM with menu guard and animation reset', t => {
  const f = makeFixture(t);
  assert.equal(f.studio.receive(1, { op: 'open' }), true);
  const token = f.lastSnapshot().token;
  assert.equal(f.studio.receive(1, { op: 'createNpc', token, template: 'studio-guard', name: 'Gate Guard' }), true);
  const guard = f.lastSnapshot().npcs[0];
  assert.equal(f.studio.receive(1, { op: 'equipItem', token, npcId: guard.id, desc: '13952:Skyrim.esm' }), true);
  assert.equal(f.studio.receive(1, { op: 'applyAnimation', token, npcId: guard.id, animationId: 'guard-salute' }), true);

  // Verify neighbor equipment property runs in isolated VM
  const eqProp = f.properties.frostveilNpcEquipment;
  assert.equal(eqProp.isVisibleByOwner && eqProp.isVisibleByNeighbors, true);
  assert.equal(eqProp.updateOwner, '');

  let now = 1000;
  let inventoryMenuOpen = true;
  const setInvCalls = [];
  const animCalls = [];
  const actor = {
    isGhost: () => true, setGhost() {}, stopCombat() {}, stopCombatAlarm() {},
    enableAI() {}, setDontMove() {}, clearKeepOffsetFromActor() {},
    removeAllItems() {}, unequipAll() {},
  };
  const ref = {
    isDeleted: () => false, is3DLoaded: () => true, getFormID: () => 42,
    getWorldSpace: () => ({ getFormID: () => 60 }),
    getPositionX: () => guard.location.pos[0], getPositionY: () => guard.location.pos[1], getPositionZ: () => guard.location.pos[2],
    getAngleX: () => 0, getAngleY: () => 0, getAngleZ: () => guard.location.rot[2],
    stopTranslation() {},
  };
  const sp = {
    Actor: { from: () => actor },
    Ui: { isMenuOpen: m => m === 'InventoryMenu' && inventoryMenuOpen },
    Game: { getFormFromFile: (id) => ({ getFormID: () => id }) },
    Cell: { from: () => null },
    WorldSpace: { from: v => v },
    TESModPlatform: { moveRefrToPosition() {} },
    Debug: { sendAnimationEvent: (_ac, ev) => animCalls.push(ev) },
    setInventory: (id, inv) => setInvCalls.push({ id, inv }),
  };

  const eqUpdater = vm.runInNewContext('(function(ctx){' + eqProp.updateNeighbor + '})', { Date: { now: () => now } });
  const eqVal = f.forms.get(guard.formId).frostveilNpcEquipment;
  const state = {};
  // First call records spawnAt=1000 -> waits 600ms settle
  const eqModel = { equipment: { numChanges: 1, inv: { entries: [] } } };
  eqUpdater({ value: eqVal, refr: ref, sp, state, _model: eqModel });
  assert.equal(eqModel.equipment, undefined, 'Active Studio outfit must neutralize FormView vanilla model.equipment');
  assert.equal(setInvCalls.length, 0);
  // After settle, InventoryMenu is open -> skipped for HUD safety
  now = 2000;
  eqUpdater({ value: eqVal, refr: ref, sp, state, _model: eqModel });
  assert.equal(setInvCalls.length, 0);
  // Once menu closes -> applies exactly once
  inventoryMenuOpen = false;
  eqUpdater({ value: eqVal, refr: ref, sp, state, _model: eqModel });
  assert.equal(setInvCalls.length, 1);
  assert.equal(setInvCalls[0].inv.entries[0].baseId, 0x13952);
  assert.equal(setInvCalls[0].inv.entries[0].worn, true);
  // Second tick with same revision -> idempotent no-op
  eqUpdater({ value: eqVal, refr: ref, sp, state, _model: eqModel });
  assert.equal(setInvCalls.length, 1);

  // Verify animation updater routes through ctx._model.animation (bypasses SkyMP 0xff idle hook)
  const poseUpdater = vm.runInNewContext('(function(ctx){' + f.properties.frostveilNpcPose.updateNeighbor + '})', { Date: { now: () => now } });
  const poseVal = f.forms.get(guard.formId).frostveilNpcPose;
  const poseState = {};
  const poseModel = { movement: {} };
  poseUpdater({ value: poseVal, refr: ref, sp, state: poseState, _model: poseModel });
  assert.equal(poseModel.animation, undefined); // Defers 950ms on fresh spawn
  now = 3200;
  poseUpdater({ value: poseVal, refr: ref, sp, state: poseState, _model: poseModel });
  assert.equal(poseModel.animation.animEventName, 'IdleSalute');
  assert.ok(poseModel.animation.numChanges > 100000);
});

test('Gate D hardening: 8-hex FormDesc rejected, ARMO slot authoritative, clear restores vanilla without stripping fresh viewers, preview reverts on close', t => {
  const f = makeFixture(t);
  assert.equal(f.studio.receive(1, { op: 'open' }), true);
  const token = f.lastSnapshot().token;
  assert.equal(f.studio.receive(1, { op: 'createNpc', token, template: 'studio-guard', name: 'Wall Guard' }), true);
  const guard = f.lastSnapshot().npcs[0];

  // 8-hex FormDesc plugin-index smuggling rejected
  assert.equal(f.studio.receive(1, { op: 'equipItem', token, npcId: guard.id, desc: '02001234:Skyrim.esm' }), false);

  // Client cannot forge ARMO slot as 'accessory' to stack body armors
  assert.equal(f.studio.receive(1, { op: 'equipItem', token, npcId: guard.id, desc: '13952:Skyrim.esm', slot: 'accessory' }), true);
  assert.equal(f.studio.receive(1, { op: 'equipItem', token, npcId: guard.id, desc: '800:CustomMod.esp', slot: 'accessory' }), true);
  const eqItems = f.lastSnapshot().npcs[0].equipment.items;
  assert.equal(eqItems.length, 1);
  assert.equal(eqItems[0].slot, 'body');
  assert.equal(eqItems[0].desc, '800:CustomMod.esp');

  // Unequipping the final item clears equipmentProfile to null (monotonic revision)
  const revBeforeClear = f.lastSnapshot().npcs[0].equipment.revision;
  assert.equal(f.studio.receive(1, { op: 'unequipItem', token, npcId: guard.id, desc: '800:CustomMod.esp' }), true);
  assert.equal(f.lastSnapshot().npcs[0].equipment, null);
  const clearPayload = f.forms.get(guard.formId).frostveilNpcEquipment;
  assert.equal(clearPayload.clear, true);
  assert.equal(clearPayload.vanilla, true);
  assert.ok(clearPayload.revision > revBeforeClear);

  // Fresh streaming client seeing clear:true does NOT strip vanilla NPC naked
  let now = 5000;
  let resetCalls = 0, removeCalls = 0;
  const freshActor = { resetInventory: () => resetCalls++, removeAllItems: () => removeCalls++, unequipAll: () => {} };
  const ref = { isDeleted: () => false, is3DLoaded: () => true, getFormID: () => 99 };
  const sp = { Actor: { from: () => freshActor }, Ui: { isMenuOpen: () => false }, Game: { getFormFromFile: () => null }, setInventory() {} };
  const eqUpdater = vm.runInNewContext('(function(ctx){' + f.properties.frostveilNpcEquipment.updateNeighbor + '})', { Date: { now: () => now } });
  const freshState = {};
  eqUpdater({ value: clearPayload, refr: ref, sp, state: freshState });
  now = 6000;
  eqUpdater({ value: clearPayload, refr: ref, sp, state: freshState });
  assert.equal(removeCalls, 0);
  assert.equal(resetCalls, 0);

  // Viewer who HAD applied an override gets actor.resetInventory() cleanly
  const watchedState = { npcEquipActor: 99, npcEquipSpawnAt: 4000, npcEquipKey: '99:eq:1', npcEquipAppliedOverride: true };
  eqUpdater({ value: clearPayload, refr: ref, sp, state: watchedState });
  assert.equal(resetCalls, 1);
  assert.equal(removeCalls, 0);

  // Unpersisted animation preview reverts to persisted default on Studio close
  assert.equal(f.studio.receive(1, { op: 'previewAnimation', token, npcId: guard.id, animationId: 'play-lute' }), true);
  assert.equal(f.forms.get(guard.formId).frostveilNpcPose.anim.event, 'IdleLuteStart');
  assert.equal(f.studio.receive(1, { op: 'close', token }), true);
  assert.equal(f.forms.get(guard.formId).frostveilNpcPose.anim.event, 'IdleForceDefaultState');

  // openRaceMenu closes Studio and opens native RaceMenu
  assert.equal(f.studio.receive(1, { op: 'open' }), true);
  const token2 = f.lastSnapshot().token;
  assert.equal(f.studio.receive(1, { op: 'openRaceMenu', token: token2 }), true);
  assert.equal(f.getRaceMenuOpened(), 1);
  assert.equal(f.lastSnapshot().closed, true);
});

test('G3.1 unified /npc delete & GUI restore: secondary clerk deletable, exact NPC restored without rename, live refresh synced', t => {
  const f = makeFixture(t);
  // Create primary legacy Clerk and a second clerk named "Test"
  assert.equal(f.npc.execute(1, ['create', 'clerk']).ok, true);
  f.setLocation({ cell: '3c:Skyrim.esm', pos: [400, 200, 30], rot: [0, 0, 90] });
  assert.equal(f.npc.execute(1, ['create', 'clerk']).ok, true);
  assert.equal(f.npc.execute(1, ['rename', 'Test']).ok, true);

  assert.equal(f.studio.receive(1, { op: 'open' }), true);
  const token = f.lastSnapshot().token;
  const primary = f.lastSnapshot().npcs[0];
  const secondary = f.lastSnapshot().npcs[1];
  assert.equal(primary.isLegacy, true);
  assert.equal(secondary.isLegacy, false, 'Only first primary Clerk should be marked isLegacy');

  // Delete secondary via /npc delete chat command -> open Studio receives live refresh showing deleted=true
  assert.equal(f.npc.execute(1, ['delete']).ok, true);
  const afterChatDel = f.lastSnapshot().npcs.find(n => n.id === secondary.id);
  assert.equal(afterChatDel.deleted, true);

  // Restoring via GUI restores the EXACT same NPC with its original name "Test" (never renamed to Courier Guild Clerk!)
  assert.equal(f.studio.receive(1, { op: 'restoreNpc', token, npcId: secondary.id }), true);
  const restored = f.lastSnapshot().npcs.find(n => n.id === secondary.id);
  assert.equal(restored.deleted, false);
  assert.equal(restored.enabled, true);
  assert.equal(restored.name, 'Test');

  // GUI delete also works cleanly on secondary clerk (consistent with /npc delete)
  assert.equal(f.studio.receive(1, { op: 'deleteNpc', token, npcId: secondary.id }), true);
  assert.equal(f.lastSnapshot().npcs.find(n => n.id === secondary.id).deleted, true);
});

test('G3.1 zero starter Viking armor on 0x7, live naked Admin clone, post-spawn equip self-heal, and smooth animation tolerance', t => {
  const f = makeFixture(t);
  assert.equal(f.studio.receive(1, { op: 'open', liveWorn: [] }), true);
  const token = f.lastSnapshot().token;
  assert.equal(f.lastSnapshot().liveWornCount, 0);

  // 1. Create custom 0x7 NPC with no outfit -> native inventory immediately cleared to [] (defeats C++ EnsureBaseContainerAdded Viking gear!)
  assert.equal(f.studio.receive(1, { op: 'createNpc', token, template: 'studio-custom', name: 'NakedTest' }), true);
  const npcView = f.lastSnapshot().npcs[0];
  assert.deepEqual(f.forms.get(npcView.formId).inventory, { entries: [] });
  assert.equal(f.forms.get(npcView.formId).frostveilNpcEquipment.forceStrip, true);

  // 2. Equip armor then clone naked Admin (liveWorn: []) -> overrides stale server equipmentDump with empty [] instead of Viking gear!
  assert.equal(f.studio.receive(1, { op: 'equipItem', token, npcId: npcView.id, desc: '13952:Skyrim.esm' }), true);
  assert.equal(f.forms.get(npcView.formId).inventory.entries.length, 1);
  assert.equal(f.studio.receive(1, { op: 'copyMyEquipment', token, npcId: npcView.id, liveWorn: [] }), true);
  assert.deepEqual(f.forms.get(npcView.formId).inventory, { entries: [] });
  assert.equal(f.lastSnapshot().npcs[0].equipment.items.length, 0);

  // 3. Equip Steel Armor & restart server -> native inventory AND frostveilNpcEquipment stay synced!
  assert.equal(f.studio.receive(1, { op: 'copyMyEquipment', token, npcId: npcView.id, liveWorn: [{ desc: '13952:Skyrim.esm' }, { desc: 'bad:invalid' }] }), true);
  assert.equal(f.lastSnapshot().npcs[0].equipment.items.length, 1);
  assert.equal(f.forms.get(npcView.formId).inventory.entries[0].baseId, 0x13952);
  f.restart();
  assert.equal(f.forms.get(npcView.formId).inventory.entries[0].baseId, 0x13952);
  assert.equal(f.forms.get(npcView.formId).frostveilNpcEquipment.items[0].desc, '13952:Skyrim.esm');

  // 4. Verify updateNpcEquipment calls queueNiNodeUpdate & performs bounded post-spawn isEquipped self-heal
  let now = 1000;
  let equippedOnActor = false;
  let setInvCount = 0;
  let niNodeCount = 0;
  const actor = {
    removeAllItems() {}, unequipAll() {},
    queueNiNodeUpdate() { niNodeCount++; },
    isEquipped: () => equippedOnActor,
  };
  const ref = { isDeleted: () => false, is3DLoaded: () => true, getFormID: () => 77 };
  const sp = {
    Actor: { from: () => actor },
    Ui: { isMenuOpen: () => false },
    Game: { getFormFromFile: id => ({ getFormID: () => id }) },
    setInventory: () => { setInvCount++; },
  };
  const eqUpdater = vm.runInNewContext('(function(ctx){' + f.properties.frostveilNpcEquipment.updateNeighbor + '})', { Date: { now: () => now } });
  const eqVal = f.forms.get(npcView.formId).frostveilNpcEquipment;
  const eqState = {};
  eqUpdater({ value: eqVal, refr: ref, sp, state: eqState, _model: {} });
  now = 1700;
  eqUpdater({ value: eqVal, refr: ref, sp, state: eqState, _model: {} });
  assert.equal(setInvCount, 1);
  assert.equal(niNodeCount, 1);
  // Simulate SpawnProcess/hoster wiping outfit -> at +1800ms self-heal re-applies cleanly!
  now = 3600;
  eqUpdater({ value: eqVal, refr: ref, sp, state: eqState, _model: {} });
  assert.equal(setInvCount, 2);
  assert.equal(niNodeCount, 2);
  // Once equipped -> +4200ms check does NOT re-apply!
  equippedOnActor = true;
  now = 6500;
  eqUpdater({ value: eqVal, refr: ref, sp, state: eqState, _model: {} });
  assert.equal(setInvCount, 2);

  // 5. Smooth animation pose tolerance: active idle skips 1-deg yaw snaps, pauses model.movement, and 2-step resets when switching idles
  assert.equal(f.studio.receive(1, { op: 'open' }), true);
  const tok2 = f.lastSnapshot().token;
  assert.equal(f.studio.receive(1, { op: 'applyAnimation', token: tok2, npcId: npcView.id, animationId: 'play-lute' }), true);
  let moveCalls = 0;
  let yaw = f.lastSnapshot().npcs[0].location.rot[2];
  let pos = f.lastSnapshot().npcs[0].location.pos.slice();
  const poseActor = { isGhost: () => true, setGhost() {}, stopCombat() {}, stopCombatAlarm() {}, enableAI() {}, setDontMove() {}, clearKeepOffsetFromActor() {} };
  const poseRef = {
    isDeleted: () => false, is3DLoaded: () => true, getFormID: () => 88,
    getWorldSpace: () => ({ getFormID: () => 60 }),
    getPositionX: () => pos[0], getPositionY: () => pos[1], getPositionZ: () => pos[2],
    getAngleX: () => 0, getAngleY: () => 0, getAngleZ: () => yaw,
    stopTranslation() {},
  };
  const debugAnims = [];
  const poseSp = {
    Actor: { from: () => poseActor },
    Game: { getFormFromFile: () => ({ getFormID: () => 60 }) },
    Cell: { from: () => null }, WorldSpace: { from: v => v },
    TESModPlatform: { moveRefrToPosition: () => { moveCalls++; } },
    Debug: { sendAnimationEvent: (_actor, ev) => { debugAnims.push(ev); } },
  };
  const poseUpdater = vm.runInNewContext('(function(ctx){' + f.properties.frostveilNpcPose.updateNeighbor + '})', { Date: { now: () => now } });
  const poseState = {};
  const poseModel = { movement: { pos: pos.slice(), rot: [0, 0, yaw] } };
  let poseVal = f.forms.get(npcView.formId).frostveilNpcPose;
  now = 10000;
  poseUpdater({ value: poseVal, refr: poseRef, sp: poseSp, state: poseState, _model: poseModel });
  // Natural idle sway: +9 degrees yaw & +8 units horizontal must NOT snap moveRefrToPosition;
  // model.movement MUST stay defined (never undefined!) with observed pos/rot so FormView never crashes on respawn/cell transition!
  yaw = (yaw + 9) % 360;
  pos[0] += 8;
  now = 11200;
  poseUpdater({ value: poseVal, refr: poseRef, sp: poseSp, state: poseState, _model: poseModel });
  assert.equal(moveCalls, 0, 'Active idle natural sway must not trigger moveRefrToPosition stutter');
  assert.ok(poseModel.movement, 'model.movement must remain defined for FormView respawn/cell-transition safety');
  assert.deepEqual([...poseModel.movement.pos], pos);
  assert.equal(poseModel.movement.rot[2], yaw);
  assert.equal(poseModel.animation.animEventName, 'IdleLuteStart');

  // Gate D MEDIUM #1 & #2: liveWorn cannot spoof ESM FULL item name and cannot duplicate exclusive body slot
  assert.equal(
    f.studio.receive(1, {
      op: 'copyMyEquipment',
      token: tok2,
      npcId: npcView.id,
      liveWorn: [
        { desc: '800:CustomMod.esp', name: 'Spoofed Fake Name' },
        { desc: '13952:Skyrim.esm', name: 'Duplicate Body Armor' },
      ],
    }),
    true,
  );
  const verifiedWorn = f.lastSnapshot().npcs[0].equipment.items;
  assert.equal(verifiedWorn.length, 1, 'Exclusive body slot must deduplicate in liveWorn');
  assert.equal(verifiedWorn[0].name, 'Frostveil Noble Coat', 'Authoritative ESM FULL name must override client preferredName');

  // Switch to a DIFFERENT idle ('arms-crossed') -> triple-reset sends OffsetStop + IdleStop + IdleForceDefaultState first, then OffsetArmsCrossedStart after 260ms!
  assert.equal(f.studio.receive(1, { op: 'applyAnimation', token: tok2, npcId: npcView.id, animationId: 'arms-crossed' }), true);
  poseVal = f.forms.get(npcView.formId).frostveilNpcPose;
  debugAnims.length = 0;
  now = 11300;
  poseUpdater({ value: poseVal, refr: poseRef, sp: poseSp, state: poseState, _model: poseModel });
  assert.deepEqual(debugAnims, ['OffsetStop', 'IdleStop']);
  assert.equal(poseModel.animation.animEventName, 'IdleForceDefaultState');
  now = 11600;
  poseUpdater({ value: poseVal, refr: poseRef, sp: poseSp, state: poseState, _model: poseModel });
  assert.equal(poseModel.animation.animEventName, 'OffsetArmsCrossedStart');

  // Resetting to 'default' (Standing Default) immediately sends triple-reset (OffsetStop + IdleStop + IdleForceDefaultState) so NPC never freezes!
  assert.equal(f.studio.receive(1, { op: 'applyAnimation', token: tok2, npcId: npcView.id, animationId: 'default' }), true);
  poseVal = f.forms.get(npcView.formId).frostveilNpcPose;
  debugAnims.length = 0;
  now = 11700;
  poseUpdater({ value: poseVal, refr: poseRef, sp: poseSp, state: poseState, _model: poseModel });
  assert.deepEqual(debugAnims, ['OffsetStop', 'IdleStop']);
  assert.equal(poseModel.animation.animEventName, 'IdleForceDefaultState');
});

test('G3.1 Mod Auto-Catalog & StudioThumbService manifest loading, URL safety, and mod origin filtering', t => {
  const f = makeFixture(t);
  const tdir = fs.mkdtempSync(path.join(os.tmpdir(), 'fv-thumbs-'));
  t.after(() => fs.rmSync(tdir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(tdir, 'items'), { recursive: true });
  fs.mkdirSync(path.join(tdir, 'templates'), { recursive: true });
  const modKey = thumbKeyForDesc('800:CustomMod.esp');
  assert.match(modKey, /^item_[a-f0-9]{16}$/);
  fs.writeFileSync(path.join(tdir, 'items', `${modKey}.png`), Buffer.from([137, 80, 78, 71]));
  fs.writeFileSync(path.join(tdir, 'templates', 'studio-villager-f.png'), Buffer.from([137, 80, 78, 71]));
  fs.writeFileSync(
    path.join(tdir, 'manifest.json'),
    JSON.stringify({
      version: 1,
      builtAt: 1700000000,
      items: { [modKey]: `items/${modKey}.png` },
      templates: { 'studio-villager-f': 'templates/studio-villager-f.png' },
      modItems: [{ desc: '800:CustomMod.esp', name: 'Frostveil Noble Coat', slot: 'body', category: 'CustomMod' }],
    }),
  );

  const thumbs = new StudioThumbService({ thumbsDir: tdir, disableWorkers: true });
  assert.equal(thumbs.itemThumbUrl('800:CustomMod.esp'), `/studio-thumbs/items/${modKey}.png?v=1700000000`);
  assert.equal(thumbs.templateThumbUrl('studio-villager-f'), '/studio-thumbs/templates/studio-villager-f.png?v=1700000000');
  assert.equal(thumbs.templateThumbUrl('../escape'), null, 'Path traversal template IDs must be rejected');

  // Gate D MEDIUM #4: npcPortraitUrl uses rendered disk hash, never an unrendered pending hash
  const npcId = '11111111-2222-3333-4444-555555555555';
  fs.mkdirSync(path.join(tdir, 'npcs'), { recursive: true });
  fs.writeFileSync(path.join(tdir, 'npcs', `${npcId}.png`), Buffer.from([137, 80, 78, 71]));
  fs.writeFileSync(path.join(tdir, 'npcs', `${npcId}.hash`), 'aaaa1111bbbb2222');
  thumbs.reloadManifest();
  assert.equal(
    thumbs.npcPortraitUrl(npcId, 'studio-custom', 'ffff9999eeee8888'),
    `/studio-thumbs/npcs/${npcId}.png?v=aaaa1111`,
    'Portrait cache buster must track actual rendered disk hash, not unrendered pending hash',
  );

  const added = f.catalog.registerModItems(thumbs.getModCatalogSeeds());
  assert.equal(added, 1);
  assert.equal(f.catalog.modCount, 1);
  const modOnly = f.catalog.search('', 'body', 0, 40, 'mod');
  assert.equal(modOnly.total, 1);
  assert.equal(modOnly.items[0].desc, '800:CustomMod.esp');
  assert.equal(modOnly.items[0].isMod, true);
  const vanillaOnly = f.catalog.search('', 'body', 0, 40, 'vanilla');
  assert.equal(vanillaOnly.items.some(i => i.isMod), false);
});

test('NpcItemCatalog authoritatively derives ARMO slot from ESM BOD2 bitmask and places verified curated seeds in exact tabs', () => {
  const mkMask = mask => {
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, mask, true);
    return [{ type: 'BOD2', data: buf }];
  };
  const recs = new Map([
    [0xcee84, { type: 'ARMO', editorId: 'ClothesFineHat02', fields: mkMask(0x0002) }], // head
    [0x4223b, { type: 'ARMO', editorId: 'ClothesMerchantHat', fields: mkMask(0x0002) }], // head
    [0x1bca7, { type: 'ARMO', editorId: 'ClothesChefHat', fields: mkMask(0x0002) }], // head
    [0x4223c, { type: 'ARMO', editorId: 'ClothesMerchantClothes', fields: mkMask(0x0004) }], // body
    [0x13962, { type: 'ARMO', editorId: 'ArmorEbonyGauntlets', fields: mkMask(0x0008) }], // hands
    [0x13963, { type: 'ARMO', editorId: 'ArmorEbonyHelmet', fields: mkMask(0x1002) }], // head
    [0x1393a, { type: 'ARMO', editorId: 'ArmorGlassGauntlets', fields: mkMask(0x0008) }], // hands
    [0x1393b, { type: 'ARMO', editorId: 'ArmorGlassHelmet', fields: mkMask(0x1002) }], // head
    [0xd3ac4, { type: 'ARMO', editorId: 'ArmorThievesGuildGauntletsPlayer', fields: mkMask(0x0008) }], // hands
    [0xcee7c, { type: 'ARMO', editorId: 'ArmorCompanionsBoots', fields: mkMask(0x0080) }], // feet
    [0x214e0, { type: 'ARMO', editorId: 'ArmorGuardShieldWhiteRun', fields: mkMask(0x0200) }], // weapon-left
    // Deliberately override 13952 (seed says body) with BOD2=FEET to prove ESM BOD2 is authoritative over seed.slot!
    [0x13952, { type: 'ARMO', editorId: 'TestBootsOverride', fields: mkMask(0x0080) }],
  ]);
  const cat = new NpcItemCatalog({
    lookupEspmRecordById: id => ({ record: recs.get(id) }),
    getIdFromDesc: desc => parseInt(desc.split(':')[0], 16),
  });
  const byDesc = new Map(cat.listAll().map(i => [i.desc.toLowerCase(), i]));
  assert.equal(byDesc.get('cee84:skyrim.esm')?.slot, 'head');
  assert.equal(byDesc.get('4223b:skyrim.esm')?.slot, 'head');
  assert.equal(byDesc.get('1bca7:skyrim.esm')?.slot, 'head');
  assert.equal(byDesc.get('4223c:skyrim.esm')?.slot, 'body');
  assert.equal(byDesc.get('13962:skyrim.esm')?.slot, 'hands');
  assert.equal(byDesc.get('13963:skyrim.esm')?.slot, 'head');
  assert.equal(byDesc.get('1393a:skyrim.esm')?.slot, 'hands');
  assert.equal(byDesc.get('1393b:skyrim.esm')?.slot, 'head');
  assert.equal(byDesc.get('d3ac4:skyrim.esm')?.slot, 'hands');
  assert.equal(byDesc.get('cee7c:skyrim.esm')?.slot, 'feet');
  assert.equal(byDesc.get('214e0:skyrim.esm')?.slot, 'weapon-left');
  assert.equal(byDesc.get('13952:skyrim.esm')?.slot, 'feet', 'ESM BOD2 mask must override seed.slot');
});
