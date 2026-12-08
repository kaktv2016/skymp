/**
 * M1A-A2 Graceful Shutdown, Lease Release, and Multi-Store Reload Verification.
 * Proves `runtime.stop()` cleanly closes all durable journals (`rp-economy`, `rp-npcs`,
 * `rp-npcs-dialogues`, `rp-blueprints`, `rp-npc-presets`) + Blueprint Studio HTTP server,
 * releases all writer leases, and reloads 100% exact state across restart.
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

const APPEARANCE_A = {
  isFemale: true,
  raceId: 0x13746,
  weight: 42,
  skinColor: 123456,
  hairColor: 654321,
  headpartIds: [0x51404],
  headTextureSetId: 0x3b521,
  options: [0.25, -0.15],
  presets: [1, 2, 0],
  tints: [{ texturePath: 'Actors\\Character\\Character Assets\\TintMasks\\SkinTone.dds', argb: -1, type: 0 }],
  name: 'RiftenOwner',
};

function makePersistentNative(savedWorld, allocFormId) {
  const bodyMask = new Uint8Array(4);
  new DataView(bodyMask.buffer).setUint32(0, 0x04, true);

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
    ['cee76:skyrim.esm', 0xcee76],
  ]);
  const idToDesc = new Map([...descToId.entries()].map(([d, id]) => [id, d.replace('skyrim.esm', 'Skyrim.esm')]));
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
    [0xcee76, { type: 'ARMO', editorId: 'ClothesFine02', fields: [{ type: 'BOD2', data: bodyMask }] }],
  ]);

  const mp = {
    on() {},
    get(id, prop) {
      if (id === 0 && prop === 'onlinePlayers') return [0xff000001, 0xff000002];
      if (id === 0 && prop === 'combatVetoVersion') return 1;
      if (savedWorld.has(id)) return savedWorld.get(id).get(prop) ?? null;
      return null;
    },
    set(id, prop, value) {
      if (savedWorld.has(id)) {
        savedWorld.get(id).set(prop, structuredClone(value));
        return;
      }
      throw new Error(`Unknown formId ${id}`);
    },
    getActorName(id) {
      return id === 0xff000001 ? 'AdminOne' : 'PlayerTwo';
    },
    getDescFromId(id) {
      if (savedWorld.has(id)) return id.toString(16);
      return idToDesc.get(id) ?? id.toString(16) + ':Skyrim.esm';
    },
    getIdFromDesc(desc) {
      return descToId.get(String(desc).toLowerCase()) ?? 0;
    },
    getUserByActor(id) {
      return id === 0xff000001 ? 1 : 2;
    },
    getUserActor(uid) {
      return uid === 1 ? 0xff000001 : 0xff000002;
    },
    isConnected() {
      return true;
    },
    getUserGuid(uid) {
      return `guid-${uid}`;
    },
    place(base) {
      const id = allocFormId();
      savedWorld.set(id, new Map([['baseDesc', this.getDescFromId(base)], ['isDisabled', false]]));
      return id;
    },
    createActor(formId, pos, angleZ, cellOrWorld) {
      const id = allocFormId();
      savedWorld.set(
        id,
        new Map([
          ['baseDesc', '7:Skyrim.esm'],
          ['isDisabled', false],
          ['locationalData', { cellOrWorldDesc: this.getDescFromId(cellOrWorld), pos: [...pos], rot: [0, 0, angleZ] }],
        ]),
      );
      return id;
    },
    setEnabled(id, enabled) {
      const entry = savedWorld.get(id);
      if (entry) entry.set('isDisabled', !enabled);
    },
    lookupEspmRecordById(id) {
      return { record: records.get(id) };
    },
    makeProperty() {},
    makeEventSource() {},
  };
  return { mp };
}

test('M1A-A2: Graceful shutdown closes all 5 journals & HTTP editor, releases writer leases, and reloads exact persisted state', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fv-m1a-shutdown-'));
  const activeRuntimes = [];
  t.after(async () => {
    for (const rt of activeRuntimes) {
      try { await rt.stop(); } catch {}
    }
    fs.rmSync(root, { recursive: true, force: true });
  });

  const assetsRoot = path.join(root, 'editor-assets');
  fs.mkdirSync(path.join(assetsRoot, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(assetsRoot, 'index.html'), '<!doctype html><div id="root"></div>');
  fs.writeFileSync(path.join(assetsRoot, 'assets', 'app.js'), '// ok');
  fs.writeFileSync(path.join(assetsRoot, 'assets', 'app.css'), 'body{}');

  const savedWorld = new Map([
    [
      0xff000001,
      new Map([
        ['profileId', 201],
        ['locationalData', { cellOrWorldDesc: PICKUP_CELL, pos: [...PICKUP_POS], rot: [0, 0, 0] }],
        ['appearance', structuredClone(APPEARANCE_A)],
      ]),
    ],
    [
      0xff000002,
      new Map([
        ['profileId', 202],
        ['locationalData', { cellOrWorldDesc: PICKUP_CELL, pos: [...PICKUP_POS], rot: [0, 0, 0] }],
      ]),
    ],
  ]);

  let clock = 1_700_000_000_000;
  const dirs = {
    economy: path.join(root, 'rp-economy'),
    npcs: path.join(root, 'rp-npcs'),
    presets: path.join(root, 'rp-npc-presets'),
    blueprints: path.join(root, 'rp-blueprints'),
  };

  let nextNpcForm = 0xff000500;
  const errors = [];
  const logs = [];
  function bootRuntime(editorPort = 0) {
    const { mp } = makePersistentNative(savedWorld, () => nextNpcForm++);
    const runtime = createRuntime(mp, {
      scheduler: { every: () => () => {} },
      logger: { info: (m) => logs.push(m), error: (m) => errors.push(m) },
      chat: { now: () => clock },
      profile: { now: () => clock },
      economy: { storageRoot: dirs.economy, now: () => clock },
      npc: { storageRoot: dirs.npcs, presetStorageRoot: dirs.presets, blueprintStorageRoot: dirs.blueprints },
      blueprintEditor: { storageRoot: dirs.blueprints, assetsRoot, port: editorPort },
      admin: { authorize: (s) => (s.actorId === 0xff000001 ? 'owner:admin#boot' : null), now: () => clock },
      diagnostics: { sampleIntervalMs: 1000, logIntervalMs: 0, now: () => clock },
    });
    activeRuntimes.push(runtime);
    return { mp, runtime };
  }

  // Boot 1: perform real mutations across Economy, Identity, NPC Studio, Presets, and Blueprints
  const boot1 = bootRuntime();
  await boot1.runtime.start();

  let seq = 0;
  const chat1 = async (actor, text) => {
    clock += 1000;
    boot1.mp[CHAT_EVENT](actor, { v: 1, id: `s1-${++seq}`, text });
    await new Promise((r) => setImmediate(r));
  };

  await chat1(0xff000001, '/setrpname Marshal Soren');
  await chat1(0xff000002, '/setrpname Scout Lyra');
  await chat1(0xff000001, '/job accept courier-route-1');
  savedWorld.get(0xff000001).set('locationalData', { cellOrWorldDesc: PICKUP_CELL, pos: [...DELIVERY_R1_POS], rot: [0, 0, 0] });
  clock += 10_000;
  await chat1(0xff000001, '/job deliver');
  await chat1(0xff000002, '/job accept courier-route-1');

  await chat1(0xff000001, '/npc studio');
  const st1 = savedWorld.get(0xff000001).get(STUDIO_PROPERTY);
  assert.ok(st1 && st1.closed === false && st1.token);
  boot1.mp[STUDIO_EVENT](0xff000001, { op: 'createNpc', token: st1.token, template: 'studio-custom', name: 'Persistent Apothecary' });
  const st2 = savedWorld.get(0xff000001).get(STUDIO_PROPERTY);
  const created = st2.npcs.find((n) => n.name === 'Persistent Apothecary');
  assert.ok(created);
  boot1.mp[STUDIO_EVENT](0xff000001, { op: 'equipItem', token: st2.token, npcId: created.id, desc: 'cee76:Skyrim.esm' });
  boot1.mp[STUDIO_EVENT](0xff000001, { op: 'applyAnimation', token: st2.token, npcId: created.id, animationId: 'arms-crossed' });
  boot1.mp[STUDIO_EVENT](0xff000001, { op: 'saveOutfitPreset', token: st2.token, npcId: created.id, name: 'Apothecary Robes' });

  // Authenticate against Boot 1 Blueprint Studio HTTP server and persist a Blueprint assignment
  await chat1(0xff000001, '/editor');
  const editorMsg = (savedWorld.get(0xff000001).get(CHAT_INBOX)?.messages ?? []).at(-1)?.text ?? '';
  const urlMatch = /Blueprint Studio: (http:\/\/127\.0\.0\.1:(\d+))/.exec(editorMsg);
  const grantMatch = /One-time login grant \(valid 60 seconds\): (\S+)/.exec(editorMsg);
  assert.ok(urlMatch && grantMatch, `Expected /editor URL and grant, got: ${editorMsg}`);
  const editorUrl = urlMatch[1];
  const editorPort = Number(urlMatch[2]);

  const shellRes1 = await fetch(editorUrl + '/');
  assert.equal(shellRes1.status, 200);
  const loginRes1 = await fetch(editorUrl + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: editorUrl },
    body: JSON.stringify({ grant: grantMatch[1] }),
  });
  assert.equal(loginRes1.status, 200);
  const cookie1 = loginRes1.headers.get('set-cookie').split(';')[0];
  const { csrf: csrf1 } = await loginRes1.json();
  const catRes1 = await fetch(editorUrl + '/api/catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: editorUrl, Cookie: cookie1, 'x-fv-csrf': csrf1 },
    body: JSON.stringify({}),
  });
  assert.equal(catRes1.status, 200);
  const catalog1 = await catRes1.json();
  const seedGraphId = catalog1.graphs[0].id;
  const assignRes1 = await fetch(editorUrl + '/api/assign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: editorUrl, Cookie: cookie1, 'x-fv-csrf': csrf1 },
    body: JSON.stringify({ npc: created.id, id: seedGraphId, revision: catalog1.revision }),
  });
  assert.equal(assignRes1.status, 200);

  // Confirm all 5 journal writer leases are ACTIVE before graceful shutdown
  const allJournalDirs = [dirs.economy, dirs.npcs, dirs.npcs + '-dialogues', dirs.presets, dirs.blueprints];
  for (const dir of allJournalDirs) {
    assert.equal(fs.existsSync(path.join(dir, 'writer.lock')), true, `writer.lock must be active before stop in ${dir}`);
  }

  // Graceful shutdown MUST release every journal writer lease AND close the HTTP socket cleanly
  await boot1.runtime.stop();

  for (const dir of allJournalDirs) {
    assert.equal(fs.existsSync(path.join(dir, 'writer.lock')), false, `writer.lock must be released in ${dir}`);
  }
  await assert.rejects(fetch(editorUrl + '/'), 'Boot 1 Blueprint HTTP listener must reject connections after stop()');

  // Boot 2: fresh runtime re-binds the EXACT SAME HTTP port, acquires all leases & restores 100% persisted state
  const boot2 = bootRuntime(editorPort);
  await boot2.runtime.start();
  const shellRes2 = await fetch(editorUrl + '/');
  assert.equal(shellRes2.status, 200, 'Boot 2 must cleanly re-bind the released Blueprint HTTP port');

  assert.equal(boot2.runtime.identity.lookup(0xff000001).metadata.displayName, 'Marshal Soren');
  assert.equal(boot2.runtime.identity.lookup(0xff000002).metadata.displayName, 'Scout Lyra');
  assert.equal(boot2.runtime.economy.inspect(0xff000001).balance, 25);
  assert.equal(boot2.runtime.economy.inspect(0xff000002).courier.lifecycle, 'active');

  clock += 1000;
  boot2.mp[CHAT_EVENT](0xff000001, { v: 1, id: 's2-open', text: '/npc studio' });
  await new Promise((r) => setImmediate(r));
  const reloadedStudio = savedWorld.get(0xff000001).get(STUDIO_PROPERTY);
  assert.deepEqual(errors, [], `unexpected runtime errors: ${errors.join(' | ')}`);
  assert.ok(reloadedStudio && reloadedStudio.closed === false, `expected studio open, got: ${JSON.stringify(reloadedStudio)} logs=${JSON.stringify(logs.slice(-10))}`);
  const reloadedNpc = reloadedStudio.npcs.find((n) => n.id === created.id);
  assert.ok(reloadedNpc, 'Custom NPC UUID must survive restart');
  assert.equal(reloadedNpc.name, 'Persistent Apothecary');
  assert.equal(reloadedNpc.animation?.id, 'arms-crossed');
  assert.equal(reloadedNpc.equipment.items.length, 1);
  assert.equal(reloadedNpc.equipment.items[0].desc, 'cee76:Skyrim.esm');
  assert.ok(reloadedStudio.presets.outfitPresets.some((p) => p.name === 'Apothecary Robes'));
  // Verify persisted Blueprint assignment survived restart via Boot 2 Blueprint HTTP API
  clock += 1000;
  boot2.mp[CHAT_EVENT](0xff000001, { v: 1, id: 's2-editor', text: '/editor' });
  await new Promise((r) => setImmediate(r));
  const editorMsg2 = (savedWorld.get(0xff000001).get(CHAT_INBOX)?.messages ?? []).at(-1)?.text ?? '';
  const grant2 = /One-time login grant \(valid 60 seconds\): (\S+)/.exec(editorMsg2)?.[1];
  assert.ok(grant2);
  const loginRes2 = await fetch(editorUrl + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: editorUrl },
    body: JSON.stringify({ grant: grant2 }),
  });
  assert.equal(loginRes2.status, 200);
  const cookie2 = loginRes2.headers.get('set-cookie').split(';')[0];
  const { csrf: csrf2 } = await loginRes2.json();
  const catRes2 = await fetch(editorUrl + '/api/catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: editorUrl, Cookie: cookie2, 'x-fv-csrf': csrf2 },
    body: JSON.stringify({}),
  });
  assert.equal(catRes2.status, 200);
  const catalog2 = await catRes2.json();
  const bpNpc = catalog2.npcs.find((n) => n.id === created.id);
  assert.equal(bpNpc?.dialogueGraphId, seedGraphId, 'Persisted Blueprint assignment must survive restart');
});
