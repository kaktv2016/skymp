const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');
const ts = require('typescript');

function loadSource(name, imports = {}, globals = {}) {
  const filename = require.resolve(`../src/services/services/${name}.ts`);
  const source = fs.readFileSync(filename, 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {}, require: id => imports[id] ?? require(id), ...globals };
  vm.runInNewContext(code, context, { filename });
  return context.exports;
}
const core = loadSource('staticFormIdMapping');
const { createStaticFormIdMapping } = core;

const masters = ['Skyrim.esm', 'Update.esm', 'Dawnguard.esm', 'HearthFires.esm', 'Dragonborn.esm'];
const server = [...masters, 'FrostveilCourierNavigation.esp'];
const client = [
  ...masters, 'ccBGSSSE001-Fish.esm', 'ccBGSSSE025-AdvDSGS.esm',
  'unofficial skyrim special edition patch.esp', 'Natural Waterfalls.esp',
  'frostveilcouriernavigation.esp',
];

test('preserves the record portion and translates Courier in both directions', () => {
  const mapping = createStaticFormIdMapping(server, client);
  assert.equal(mapping.toClient(0x05000901), 0x09000901);
  assert.equal(mapping.toServer(0x09000901), 0x05000901);
  assert.equal(mapping.toClient(0x105000901), 0x109000901);
  assert.equal(mapping.toServer(0x109000901), 0x105000901);
  assert.equal(mapping.toServer(0x0000003c), 0x0000003c);
  assert.equal(mapping.toClient(0), 0);
});

test('preserves existing dynamic references without interpreting them as plugin slots', () => {
  const mapping = createStaticFormIdMapping(server, client);
  for (const id of [0xff000042, 0x1ff000042]) {
    assert.equal(mapping.toClient(id), id);
    assert.equal(mapping.toServer(id), id);
  }
});

test('refuses unmatched slots, light IDs and malformed IDs', () => {
  const mapping = createStaticFormIdMapping(server, client);
  assert.throws(() => mapping.toServer(0x05000901), /No shared plugin for client slot 5/);
  assert.throws(() => mapping.toClient(0x06000901), /No shared plugin for server slot 6/);
  assert.throws(() => mapping.toServer(0xfe003901), /Light plugin/);
  for (const id of [-1, NaN, 2.3, 0x200000000, 0x100000000]) {
    assert.throws(() => mapping.toClient(id), /Invalid FormID/);
  }
});

test('rejects duplicate identities, paths, and an absent server plugin', () => {
  assert.throws(() => createStaticFormIdMapping(server, [...client, 'SKYRIM.ESM']), /Duplicate client plugin/);
  assert.throws(() => createStaticFormIdMapping(server, client.slice(0, -1)), /Required server plugin/);
  assert.throws(() => createStaticFormIdMapping([...server, 'Data/Untrusted.esp'], client), /Invalid server plugin/);
});

test('a candidate builds its mapping from loaded slots only after shared file bytes match the pins', async () => {
  const profile = loadSource('mainServerFormIdProfile', { './staticFormIdMapping': core }, { __FROSTVEIL_MAIN_PLAY_7777__: true });
  assert.equal(profile.isMainPlayClientBuild(), true);
  const observed = [];
  const readVerified = async pin => { observed.push(pin.name); return { size: pin.size, sha256: pin.sha256 }; };
  const mapping = await profile.verifyMainServerFormIds(client, readVerified);
  assert.deepEqual(observed, server);
  assert.equal(mapping.toClient(0x05000901), 0x09000901);
  await assert.rejects(profile.verifyMainServerFormIds(client, async pin => ({ size: pin.size, sha256: '0'.repeat(64) })), /fingerprint mismatch/);
  await assert.rejects(profile.verifyMainServerFormIds(client.slice(0, -1), async () => { throw Error('did not validate slots first'); }), /Required server plugin/);
  const ordinary = loadSource('mainServerFormIdProfile', { './staticFormIdMapping': core });
  assert.equal(ordinary.isMainPlayClientBuild(), false);
  const syncObserved = [];
  const syncMapping = profile.verifyMainServerFormIdsSync(client, pin => { syncObserved.push(pin.name); return { size: pin.size, sha256: pin.sha256 }; });
  assert.deepEqual(syncObserved, server);
  assert.equal(syncMapping.toClient(0x05000901), 0x09000901);
  assert.throws(() => profile.verifyMainServerFormIdsSync(client, pin => ({ size: pin.size, sha256: '0'.repeat(64) })), /fingerprint mismatch/);
});

function loadNetworking(isMainPlay, verifyMainServerFormIdsSync) {
  return loadSource('networkingService', {
    '../../logging': { logTrace() {}, logError() {} }, '../../lib/errors': { NeverError: Error },
    '../../messages': { MsgType: {} }, './clientListener': { ClientListener: function ClientListener() {} }, './remoteServer': {},
    './spawnResume': { canSendDuringSpawnResume: () => true, isSpawnResumeHeld: () => false },
    './mainServerFormIdProfile': { isMainPlayClientBuild: () => isMainPlay, mainPlayEndpoint: { host: '127.0.0.1', port: 7777 }, verifyMainServerFormIdsSync },
    './staticFormIdMessages': { remapStaticFormIds: (message, map) => ({ ...message, baseId: map(message.baseId) }) },
  }).NetworkingService;
}

test('a hot-reloaded candidate reconnects synchronously on Main Menu tick without Promises or update', () => {
  let connected = true;
  let insideTick = false;
  const scheduled = {};
  const sent = [];
  const created = [];
  const controller = { on() {}, once(event, callback) { scheduled[event] = callback; }, emitter: { on() {} } };
  const sp = {
    storage: {},
    Game: { getModCount() { assert.ok(insideTick); return client.length; }, getModName(i) { assert.ok(insideTick); return client[i]; } },
    mpClientPlugin: {
      isConnected: () => connected, destroyClient: () => { connected = false; },
      createClient: (...args) => created.push(args), send: text => sent.push(JSON.parse(text)),
    },
  };
  const ordinary = new (loadNetworking(false))(sp, controller);
  assert.equal(ordinary.isConnected(), true);
  const Networking = loadNetworking(true, names => createStaticFormIdMapping(server, names));
  const networking = new Networking(sp, controller);
  assert.equal(networking.isConnected(), false);
  assert.equal(connected, false);
  networking.connect('127.0.0.1', 7777);
  networking.onSendMessage({ message: { t: 11, baseId: 0x09000901 }, reliability: 'reliable' });
  assert.deepEqual(created, []);
  assert.deepEqual(sent, []);
  assert.equal(typeof scheduled.tick, 'function');
  assert.equal(scheduled.update, undefined);
  insideTick = true;
  const verifyTick = scheduled.tick;
  delete scheduled.tick;
  verifyTick();
  insideTick = false;
  networking.onSendMessage({ message: { t: 11, baseId: 0x09000901 }, reliability: 'reliable' });
  assert.deepEqual(created, [['127.0.0.1', 7777]]);
  assert.deepEqual(sent, [{ t: 11, baseId: 0x05000901 }]);
});
