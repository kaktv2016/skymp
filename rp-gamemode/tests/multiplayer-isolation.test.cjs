/**
 * M1-A Automated Multi-Actor Isolation & Concurrency Integration Suite.
 *
 * IMPORTANT: These automated integration tests verify server-side multi-session
 * isolation inside `createRuntime(...)` (`AUTO_VERIFIED`), NOT real 2-client
 * Skyrim SE visual/network certification (`M1-B`).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createRuntime } = require('../.test-build/runtime.js');
const { CHAT_EVENT, CHAT_INBOX } = require('../.test-build/modules/chat/contracts.js');
const { STUDIO_EVENT, STUDIO_PROPERTY } = require('../.test-build/modules/npc/studio-runtime.js');

const PICKUP_CELL = '3c:Skyrim.esm';
const PICKUP_POS = [122694.9453125, -66909.78125, 11639.1201171875];
const DELIVERY_R1_POS = [123342.421875, -65940.078125, 11686.185546875];
const FAR_POS = [122694.9453125 + 5000, -66909.78125, 11639.1201171875];
const INTERIOR_CELL = '16bdf:Skyrim.esm';

const SAMPLE_APPEARANCE = {
  isFemale: false,
  raceId: 0x13746,
  weight: 50,
  skinColor: 111111,
  hairColor: 222222,
  headpartIds: [0x51404],
  headTextureSetId: 0x3b521,
  options: [0.1, -0.1, 0.2],
  presets: [1, 0, 2],
  tints: [{ texturePath: 'Actors\\Character\\Character Assets\\TintMasks\\SkinTone.dds', argb: -1, type: 0 }],
  name: 'AdminOrigin',
};

function createMultiActorHarness(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fv-m1a-multi-'));

  let clock = 1_700_000_000_000;
  let nextNpcForm = 0xff000100;
  const listeners = { connect: [], disconnect: [] };
  const actors = new Map();
  const npcs = new Map();
  const properties = new Map();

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
    ['3c:skyrim.esm', 0x3c],
    ['16bdf:skyrim.esm', 0x16bdf],
    ['cee76:skyrim.esm', 0xcee76],
    ['13989:skyrim.esm', 0x13989],
  ]);
  const idToDesc = new Map([...descToId.entries()].map(([d, id]) => [id, d.replace('skyrim.esm', 'Skyrim.esm')]));
  const bodyMask = new Uint8Array(4);
  new DataView(bodyMask.buffer).setUint32(0, 0x04, true);

  const espmRecords = new Map([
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
    [0xcee76, { type: 'ARMO', editorId: 'ClothesFine02', fields: [{ type: 'BOD2', data: bodyMask }] }],
    [0x13989, { type: 'WEAP', editorId: 'SteelSword' }],
  ]);

  function addPlayer({ actorId, userId, profileId, guid, name, cell = PICKUP_CELL, pos = PICKUP_POS, admin = false }) {
    actors.set(actorId, {
      actorId,
      userId,
      profileId,
      guid,
      name,
      connected: true,
      admin,
      fields: new Map([
        ['profileId', profileId],
        ['locationalData', { cellOrWorldDesc: cell, pos: [...pos], rot: [0, 0, 0] }],
        ['appearance', structuredClone(SAMPLE_APPEARANCE)],
        ['equipment', { inv: { entries: [{ baseId: 0xcee76, count: 1, worn: true }] } }],
      ]),
    });
  }

  // Player A (Admin, at Pickup), Player B (Non-Admin, near A), Player C (Far away same cell), Player D (Different cell)
  addPlayer({ actorId: 0xff000001, userId: 1, profileId: 101, guid: 'guid-a-1', name: 'Alden', pos: PICKUP_POS, admin: true });
  addPlayer({ actorId: 0xff000002, userId: 2, profileId: 102, guid: 'guid-b-1', name: 'Brynn', pos: [PICKUP_POS[0] + 120, PICKUP_POS[1], PICKUP_POS[2]] });
  addPlayer({ actorId: 0xff000003, userId: 3, profileId: 103, guid: 'guid-c-1', name: 'Cora', pos: FAR_POS });
  addPlayer({ actorId: 0xff000004, userId: 4, profileId: 104, guid: 'guid-d-1', name: 'Doran', cell: INTERIOR_CELL, pos: [0, 0, 0] });

  const timers = [];
  const logs = [];
  const errors = [];

  const mp = {
    on(event, cb) {
      if (listeners[event]) listeners[event].push(cb);
    },
    get(id, prop) {
      if (id === 0 && prop === 'onlinePlayers') {
        return [...actors.values()].filter((a) => a.connected).map((a) => a.actorId);
      }
      if (id === 0 && prop === 'combatVetoVersion') return 1;
      const p = actors.get(id);
      if (p) return p.fields.get(prop) ?? null;
      const n = npcs.get(id);
      if (n) return n.fields.get(prop) ?? null;
      return null;
    },
    set(id, prop, value) {
      const target = actors.get(id) ?? npcs.get(id);
      if (!target) throw new Error(`Unknown formId ${id}`);
      target.fields.set(prop, structuredClone(value));
    },
    getActorName(id) {
      const p = actors.get(id);
      if (!p) throw new Error(`Unknown actor ${id}`);
      return p.name;
    },
    getDescFromId(id) {
      if (actors.has(id)) return id.toString(16);
      return idToDesc.get(id) ?? id.toString(16) + ':Skyrim.esm';
    },
    getIdFromDesc(desc) {
      return descToId.get(String(desc).toLowerCase()) ?? 0;
    },
    getUserByActor(id) {
      const p = actors.get(id);
      if (!p) throw new Error(`No user for ${id}`);
      return p.userId;
    },
    getUserActor(userId) {
      const found = [...actors.values()].find((a) => a.userId === userId && a.connected);
      return found ? found.actorId : 0;
    },
    isConnected(userId) {
      return [...actors.values()].some((a) => a.userId === userId && a.connected);
    },
    getUserGuid(userId) {
      const found = [...actors.values()].find((a) => a.userId === userId);
      if (!found) throw new Error(`No guid for ${userId}`);
      return found.guid;
    },
    place(base) {
      const id = nextNpcForm++;
      npcs.set(id, { id, base, enabled: true, fields: new Map([['baseDesc', this.getDescFromId(base)]]) });
      return id;
    },
    createActor(formId, pos, angleZ, cellOrWorld) {
      const id = nextNpcForm++;
      npcs.set(id, {
        id,
        base: formId || 0x7,
        enabled: true,
        fields: new Map([
          ['baseDesc', '7:Skyrim.esm'],
          ['locationalData', { cellOrWorldDesc: this.getDescFromId(cellOrWorld), pos: [...pos], rot: [0, 0, angleZ] }],
        ]),
      });
      return id;
    },
    setEnabled(id, enabled) {
      const n = npcs.get(id);
      if (n) n.enabled = Boolean(enabled);
    },
    lookupEspmRecordById(id) {
      return { record: espmRecords.get(id) };
    },
    makeProperty(name, opts) {
      properties.set(name, opts);
    },
    makeEventSource() {},
  };

  const scheduler = {
    every(ms, fn) {
      const entry = { ms, fn, active: true };
      timers.push(entry);
      return () => {
        entry.active = false;
      };
    },
  };

  const runtime = createRuntime(mp, {
    scheduler,
    logger: { info: (m) => logs.push(m), error: (m) => errors.push(m) },
    chat: { now: () => clock },
    profile: { now: () => clock },
    economy: { storageRoot: path.join(root, 'rp-economy'), now: () => clock },
    npc: {
      storageRoot: path.join(root, 'rp-npcs'),
      presetStorageRoot: path.join(root, 'rp-npc-presets'),
      blueprintStorageRoot: path.join(root, 'rp-blueprints'),
    },
    admin: {
      authorize: (session) => {
        const p = actors.get(session.actorId);
        return p?.admin ? `owner:${p.name}#${session.guid}` : null;
      },
      now: () => clock,
    },
    diagnostics: { sampleIntervalMs: 1000, logIntervalMs: 60_000, now: () => clock },
  });

  let reqSeq = 0;
  async function sendChat(actorId, text) {
    clock += 1000;
    mp[CHAT_EVENT](actorId, { v: 1, id: `req-${++reqSeq}`, text });
    await new Promise((r) => setImmediate(r));
  }
  function chatInbox(actorId) {
    return actors.get(actorId).fields.get(CHAT_INBOX);
  }
  function emitConnection(kind, userId) {
    for (const fn of listeners[kind]) fn(userId);
  }

  t.after(async () => {
    try {
      await runtime.stop();
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  return {
    root,
    mp,
    runtime,
    actors,
    npcs,
    properties,
    timers,
    logs,
    errors,
    sendChat,
    chatInbox,
    emitConnection,
    advanceClock(ms) {
      clock += ms;
    },
    runTimers() {
      for (const entry of timers) if (entry.active) entry.fn();
    },
  };
}

test('M1A-A1: Player A/B/C/D identity, profile, and proximity/cell chat isolation', async (t) => {
  const h = createMultiActorHarness(t);
  await h.runtime.start();

  // 1. Distinct identity initialization with zero crossover
  assert.equal(h.runtime.identity.lookup(0xff000001).metadata.displayName, 'Alden');
  assert.equal(h.runtime.identity.lookup(0xff000002).metadata.displayName, 'Brynn');
  assert.equal(h.runtime.identity.lookup(0xff000003).metadata.displayName, 'Cora');
  assert.equal(h.runtime.identity.lookup(0xff000004).metadata.displayName, 'Doran');

  // 2. Player A edits RP name & bio — must never touch Player B
  await h.sendChat(0xff000001, '/setrpname Lord Alden');
  await h.sendChat(0xff000001, '/setbio Captain of the Rift Watch');
  assert.equal(h.runtime.identity.lookup(0xff000001).metadata.displayName, 'Lord Alden');
  assert.equal(h.runtime.identity.lookup(0xff000002).metadata.displayName, 'Brynn');
  assert.equal(h.runtime.identity.lookup(0xff000002).metadata.biography, undefined);

  // 3. Proximity & cell-boundary chat isolation (Local, /me, /do, /roll, /try, /profile)
  await h.sendChat(0xff000001, 'สวัสดี Riften');
  await h.sendChat(0xff000001, '/me checks his ledger');
  await h.sendChat(0xff000001, '/do The ink on the ledger is still wet.');
  await h.sendChat(0xff000001, '/roll 20');
  await h.sendChat(0xff000001, '/try inspects the wax seal');
  await h.sendChat(0xff000001, '/profile');

  const msgsOf = (id) => (h.chatInbox(id)?.messages ?? []).map((m) => m.text);
  assert.ok(msgsOf(0xff000001).some((m) => m.includes('Lord Alden: สวัสดี Riften')));
  assert.ok(msgsOf(0xff000002).some((m) => m.includes('Lord Alden: สวัสดี Riften')));
  assert.ok(msgsOf(0xff000002).some((m) => m.includes('* Lord Alden checks his ledger')));
  assert.ok(msgsOf(0xff000002).some((m) => m.includes('The ink on the ledger is still wet.')));
  assert.ok(msgsOf(0xff000002).some((m) => m.includes('[ROLL] Lord Alden rolled D20')));
  assert.ok(msgsOf(0xff000002).some((m) => m.includes('inspects the wax seal')));
  assert.ok(msgsOf(0xff000001).some((m) => m.includes('Captain of the Rift Watch')));
  // /profile is private to Player A and MUST NOT leak to nearby Player B
  assert.equal(msgsOf(0xff000002).some((m) => m.includes('Captain of the Rift Watch')), false);

  // Out-of-range Player C and different-cell Player D MUST NOT receive Player A's local messages
  assert.equal(msgsOf(0xff000003).some((m) => m.includes('สวัสดี Riften')), false);
  assert.equal(msgsOf(0xff000004).some((m) => m.includes('สวัสดี Riften')), false);
  assert.equal(msgsOf(0xff000003).some((m) => m.includes('checks his ledger')), false);
  assert.equal(msgsOf(0xff000003).some((m) => m.includes('ink on the ledger')), false);
  assert.equal(msgsOf(0xff000004).some((m) => m.includes('[ROLL]')), false);
  assert.equal(msgsOf(0xff000004).some((m) => m.includes('inspects the wax seal')), false);
});

test('M1A-A1: Courier contracts, navigation beacons, quest details, and economy journals are strictly isolated per player', async (t) => {
  const h = createMultiActorHarness(t);
  await h.runtime.start();

  // Player A accepts courier-route-1; Player B has not accepted anything
  await h.sendChat(0xff000001, '/job accept courier-route-1');
  h.runTimers();

  assert.ok(h.chatInbox(0xff000001).navigation, 'Player A should receive Courier waypoint');
  assert.ok(h.chatInbox(0xff000001).quest, 'Player A should receive Courier quest details');
  assert.equal(h.chatInbox(0xff000002).navigation, null, 'Player B must NOT see Player A beacon');
  assert.equal(h.chatInbox(0xff000002).quest, null, 'Player B must NOT see Player A quest');

  // Both Player A and Player B accept & deliver independently
  await h.sendChat(0xff000002, '/job accept courier-route-1');
  h.actors.get(0xff000001).fields.set('locationalData', { cellOrWorldDesc: PICKUP_CELL, pos: DELIVERY_R1_POS, rot: [0, 0, 0] });
  h.advanceClock(10_000);
  await h.sendChat(0xff000001, '/job deliver');

  // Player A gets reward (25 RP) and clears active job; Player B still has active job and 0 RP
  assert.equal(h.runtime.economy.inspect(0xff000001).balance, 25);
  assert.equal(h.runtime.economy.inspect(0xff000001).courier.lifecycle, 'idle');
  assert.equal(h.runtime.economy.inspect(0xff000002).balance, 0);
  assert.equal(h.runtime.economy.inspect(0xff000002).courier.lifecycle, 'active');

  // Player B delivers at destination -> independent journal commit
  h.actors.get(0xff000002).fields.set('locationalData', { cellOrWorldDesc: PICKUP_CELL, pos: DELIVERY_R1_POS, rot: [0, 0, 0] });
  h.advanceClock(10_000);
  await h.sendChat(0xff000002, '/job deliver');
  assert.equal(h.runtime.economy.inspect(0xff000002).balance, 25);
  assert.equal(h.runtime.economy.inspect(0xff000001).balance, 25);
});

test('M1A-A1: Concurrent NPC Dialogue sessions & NPC Studio live neighbor sync + non-admin rejection', async (t) => {
  const h = createMultiActorHarness(t);
  await h.runtime.start();

  // 1. Admin creates Legacy Clerk NPC at Pickup
  await h.sendChat(0xff000001, '/npc create clerk');
  const clerkFormId = [...h.npcs.keys()][0];
  assert.ok(clerkFormId, 'Clerk NPC should be placed');

  // 2. Player A and Player B BOTH open Dialogue on the SAME NPC simultaneously
  h.mp._frostveilDialogue(0xff000001, { op: 'open', npc: clerkFormId });
  h.mp._frostveilDialogue(0xff000002, { op: 'open', npc: clerkFormId });
  const dlgA = h.actors.get(0xff000001).fields.get('frostveilDialogue');
  const dlgB = h.actors.get(0xff000002).fields.get('frostveilDialogue');
  assert.ok(dlgA?.token && dlgB?.token, 'Both players should hold open dialogue sessions');
  assert.notEqual(dlgA.token, dlgB.token, 'Capability tokens must be distinct per player');
  assert.equal(h.runtime.diagnostics().dialogueSessions, 2);

  // Player A cancels dialogue -> Player B's session MUST stay open and responsive
  h.mp._frostveilDialogue(0xff000001, { op: 'cancel', token: dlgA.token });
  assert.equal(h.actors.get(0xff000001).fields.get('frostveilDialogue').closed, true);
  assert.equal(h.runtime.diagnostics().dialogueSessions, 1);
  // Player B attempts forged cancel using A's token -> ignored; B chooses 'contracts' with B's token -> succeeds
  h.mp._frostveilDialogue(0xff000002, { op: 'cancel', token: dlgA.token });
  assert.equal(h.runtime.diagnostics().dialogueSessions, 1);
  h.mp._frostveilDialogue(0xff000002, { op: 'choose', node: dlgB.node, choice: 'contracts', token: dlgB.token });
  const dlgBNext = h.actors.get(0xff000002).fields.get('frostveilDialogue');
  assert.ok(dlgBNext.token && dlgBNext.token !== dlgB.token);

  // 3. Non-admin Player B MUST be rejected from NPC Studio & spoofed packets
  await h.sendChat(0xff000002, '/npc studio');
  assert.equal(h.actors.get(0xff000002).fields.get(STUDIO_PROPERTY) ?? null, null);
  h.mp[STUDIO_EVENT](0xff000002, { op: 'open' });
  assert.equal(h.actors.get(0xff000002).fields.get(STUDIO_PROPERTY) ?? null, null);

  // 4. Admin Player A opens NPC Studio, creates Custom 0x7 NPC, sets pose & outfit -> neighbor properties broadcast
  await h.sendChat(0xff000001, '/npc studio');
  const studioOpen = h.actors.get(0xff000001).fields.get(STUDIO_PROPERTY);
  assert.ok(studioOpen && studioOpen.closed === false && studioOpen.token);
  assert.equal(h.runtime.diagnostics().studioSessions, 1);

  h.mp[STUDIO_EVENT](0xff000001, { op: 'createNpc', token: studioOpen.token, template: 'studio-custom', name: 'Riften Merchant' });
  const afterCreate = h.actors.get(0xff000001).fields.get(STUDIO_PROPERTY);
  const customNpc = afterCreate.npcs.find((n) => n.name === 'Riften Merchant');
  assert.ok(customNpc && customNpc.formId);
  const npcState = h.npcs.get(customNpc.formId);
  assert.equal(npcState.fields.get('frostveilNpcName'), 'Riften Merchant');
  assert.equal(h.properties.get('frostveilNpcName').isVisibleByNeighbors, true);
  assert.equal(h.properties.get('frostveilNpcPose').isVisibleByNeighbors, true);
  assert.equal(h.properties.get('frostveilNpcEquipment').isVisibleByNeighbors, true);

  h.mp[STUDIO_EVENT](0xff000001, { op: 'equipItem', token: afterCreate.token, npcId: customNpc.id, desc: 'cee76:Skyrim.esm' });
  h.mp[STUDIO_EVENT](0xff000001, { op: 'applyAnimation', token: afterCreate.token, npcId: customNpc.id, animationId: 'arms-crossed' });
  assert.equal(npcState.fields.get('frostveilNpcEquipment').items.length, 1);
  assert.equal(npcState.fields.get('frostveilNpcPose').anim.id, 'arms-crossed');
});

test('M1A-A1: Player A disconnect and live reconnect clears only A transient sessions while Player B stays uninterrupted', async (t) => {
  const h = createMultiActorHarness(t);
  await h.runtime.start();

  await h.sendChat(0xff000001, '/npc create clerk');
  const clerkFormId = [...h.npcs.keys()][0];

  // Both open Dialogue; A also opens NPC Studio; B accepts Courier job
  h.mp._frostveilDialogue(0xff000001, { op: 'open', npc: clerkFormId });
  h.mp._frostveilDialogue(0xff000002, { op: 'open', npc: clerkFormId });
  await h.sendChat(0xff000001, '/npc studio');
  await h.sendChat(0xff000002, '/job accept courier-route-1');
  const epochABefore = h.chatInbox(0xff000001).epoch;
  const epochBBefore = h.chatInbox(0xff000002).epoch;
  const dlgBTokenBefore = h.actors.get(0xff000002).fields.get('frostveilDialogue').token;

  assert.equal(h.runtime.diagnostics().dialogueSessions, 2);
  assert.equal(h.runtime.diagnostics().studioSessions, 1);

  // Player A disconnects
  h.actors.get(0xff000001).connected = false;
  h.emitConnection('disconnect', 1);
  h.runTimers();

  // Player A's dialogue & studio sessions cleared; Player B's dialogue, chat epoch, and Courier job completely intact
  assert.equal(h.runtime.diagnostics().dialogueSessions, 1);
  assert.equal(h.runtime.diagnostics().studioSessions, 0);
  assert.equal(h.chatInbox(0xff000002).epoch, epochBBefore);
  assert.equal(h.actors.get(0xff000002).fields.get('frostveilDialogue').token, dlgBTokenBefore);
  assert.equal(h.runtime.economy.inspect(0xff000002).courier.lifecycle, 'active');

  // Player A reconnects with a fresh native GUID
  h.actors.get(0xff000001).guid = 'guid-a-2';
  h.actors.get(0xff000001).connected = true;
  h.emitConnection('connect', 1);
  h.runTimers();

  // Fresh chat epoch for A; zero duplicate sessions; private /whoami stays scoped to A; B still undisturbed
  const bMsgCountBefore = h.chatInbox(0xff000002).messages.length;
  await h.sendChat(0xff000001, '/whoami');
  assert.notEqual(h.chatInbox(0xff000001).epoch, epochABefore);
  assert.equal(h.chatInbox(0xff000002).epoch, epochBBefore);
  assert.equal(h.chatInbox(0xff000002).messages.length, bMsgCountBefore, 'Player A private /whoami reply must not leak into Player B inbox');
  assert.equal(h.runtime.diagnostics().onlinePlayers, 4);
  assert.equal(h.errors.length, 0);
});
