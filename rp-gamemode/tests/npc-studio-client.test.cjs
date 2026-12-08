const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const { npcStudioSources } = require('../.test-build/client/npc-studio.js');
const { npcStudioBrowser } = require('../.test-build/client/npc-studio-browser.js');

function createMockDom() {
  const listeners = new Map();
  function makeNode(tag) {
    const node = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      _text: '',
      style: { cssText: '' },
      children: [],
      attributes: new Map(),
      disabled: false,
      value: '',
      checked: false,
      scrollTop: 0,
      classList: {
        toggle(cls, on) {
          const parts = new Set(node.className.split(/\s+/).filter(Boolean));
          if (on) parts.add(cls); else parts.delete(cls);
          node.className = [...parts].join(' ');
        },
      },
      get textContent() { return this._text; },
      set textContent(v) { this._text = String(v); },
      getAttribute(k) { return this.attributes.get(k) ?? null; },
      setAttribute(k, v) { this.attributes.set(k, String(v)); },
      addEventListener(type, fn) {
        if (!this._ev) this._ev = new Map();
        if (!this._ev.has(type)) this._ev.set(type, []);
        this._ev.get(type).push(fn);
      },
      appendChild(child) {
        child.parentNode = node;
        this.children.push(child);
        return child;
      },
      remove() {
        if (!this.parentNode) return;
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
        this.parentNode = null;
      },
      querySelector(sel) {
        if (sel.startsWith('.')) {
          const cls = sel.slice(1);
          const stack = [...this.children];
          while (stack.length) {
            const cur = stack.shift();
            if (cur.className.split(/\s+/).includes(cls)) return cur;
            stack.push(...cur.children);
          }
        }
        return null;
      },
    };
    return node;
  }

  const body = makeNode('body');
  const head = makeNode('head');
  const document = {
    body,
    head,
    createElement: tag => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
    getElementById(id) {
      const stack = [...body.children];
      while (stack.length) {
        const cur = stack.shift();
        if (cur.id === id) return cur;
        stack.push(...cur.children);
      }
      return null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatch(type, event) {
      for (const fn of [...(listeners.get(type) || [])]) fn(event);
    },
  };
  return { document, body };
}

test('npcStudioSources installs F8 hotkey, crosshair auto-select, cursor lease, focus coordination and clean close', () => {
  const sources = npcStudioSources();
  const handlers = {};
  const onceHandlers = [];
  const sentEvents = [];
  const executedJs = [];
  let browserVisible = false;
  let browserFocused = false;
  let cursorVisible = false;
  let goldCursor = false;

  const sp = {
    storage: {},
    browser: {
      isVisible: () => browserVisible,
      setVisible: v => { browserVisible = v; },
      isFocused: () => browserFocused,
      setFocused: v => { browserFocused = v; },
      isCursorVisible: () => cursorVisible,
      setCursorVisible: v => { cursorVisible = v; },
      isFrostveilCursorEnabled: () => goldCursor,
      setFrostveilCursorEnabled: v => { goldCursor = v; },
      executeJavaScript: code => executedJs.push(code),
    },
    Ui: { isMenuOpen: () => false, isTextInputEnabled: () => false },
    mpClientPlugin: { isConnected: () => true },
    Game: { getCurrentCrosshairRef: () => ({ isDeleted: () => false, getFormID: () => 0xff000555 }) },
    on(event, fn) {
      handlers[event] = fn;
      return { event, fn };
    },
    once(_event, fn) {
      onceHandlers.push(fn);
    },
    unsubscribe() {},
  };
  const ctx = {
    sp,
    _expired: false,
    sendEvent: payload => sentEvents.push(payload),
    getMyFormIdInServerFormat: () => 0xff000001,
    getFormIdInServerFormat: id => id,
  };

  vm.runInNewContext(sources.event, { ctx, Date });
  assert.ok(sp.storage.__fvNpcStudio);

  // Blocked when Dialogue is open (never sends open; emits bounded diagF8 diagnostic)
  sp.storage.__fvDialogueOpen = true;
  handlers.buttonEvent({ isDown: true, isRepeating: false, device: 0, code: 66 });
  handlers.update();
  assert.equal(sentEvents.filter(e => e.op === 'open').length, 0);
  assert.ok(sentEvents.some(e => e.op === 'diagF8' && e.dlg === true));
  sentEvents.length = 0;

  // Press F8 when clear -> sends open with crosshair NPC formId
  sp.storage.__fvDialogueOpen = false;
  handlers.buttonEvent({ isDown: true, isRepeating: false, device: 0, code: 66 });
  handlers.update();
  assert.deepEqual(JSON.parse(JSON.stringify(sentEvents[0])), { op: 'open', crosshairFormId: 0xff000555 });

  // Server sends Studio snapshot via owner updater -> focuses browser, enables gold cursor, marks __fvNpcStudioOpen
  vm.runInNewContext(sources.owner, {
    ctx: { sp, value: { closed: false, token: 'tok-1', seq: 1, selectedId: null, npcs: [] } },
  });
  assert.equal(sp.storage.__fvNpcStudioOpen, true);
  assert.equal(browserVisible, true);
  assert.equal(browserFocused, true);
  handlers.update();
  assert.equal(goldCursor, true);
  assert.equal(cursorVisible, true);

  // Browser message with valid token forwards action; mismatched token ignored
  handlers.browserMessage({ arguments: ['fv-npc-studio', JSON.stringify({ op: 'faceMe', npcId: 'n1', token: 'wrong' })] });
  assert.equal(sentEvents.length, 1);
  handlers.browserMessage({ arguments: ['fv-npc-studio', JSON.stringify({ op: 'faceMe', npcId: 'n1', token: 'tok-1' })] });
  assert.equal(sentEvents[1].op, 'faceMe');

  // Close restores cursor & focus cleanly
  handlers.browserMessage({ arguments: ['fv-npc-studio', JSON.stringify({ op: 'close', token: 'tok-1' })] });
  assert.equal(sp.storage.__fvNpcStudioOpen, false);
  while (onceHandlers.length) onceHandlers.shift()();
  assert.equal(browserFocused, false);
  assert.equal(goldCursor, false);

  // Stale cached owner property with dismissed token MUST NOT re-open Studio
  vm.runInNewContext(sources.owner, {
    ctx: { sp, value: { closed: false, token: 'tok-1', seq: 1, selectedId: null, npcs: [] } },
  });
  assert.equal(sp.storage.__fvNpcStudioOpen, false);
  assert.equal(browserFocused, false);

  // Opening via /npc studio while Chat is open transfers focus immediately without needing ESC
  browserFocused = true;
  browserVisible = true;
  sp.storage.__fvChatOpen = true;
  let chatTransferred = false;
  sp.storage.__fvTransferChatFocus = () => {
    chatTransferred = true;
    sp.storage.__fvChatOpen = false;
    return { visible: false, focused: false };
  };
  vm.runInNewContext(sources.owner, {
    ctx: { sp, value: { closed: false, token: 'tok-2', seq: 2, selectedId: null, npcs: [] } },
  });
  assert.equal(chatTransferred, true);
  assert.equal(sp.storage.__fvNpcStudioOpen, true);
  assert.equal(browserFocused, true);
});

test('npcStudioBrowser renders XSS-safe DOM with textContent only and handles ESC/F8 close', () => {
  const { document } = createMockDom();
  const sent = [];
  const win = {
    skyrimPlatform: {
      sendMessage: (channel, body) => sent.push({ channel, body: JSON.parse(body) }),
    },
  };
  const payload = {
    closed: false,
    token: 'tok-xss',
    seq: 1,
    maxNpcs: 256,
    selectedId: 'npc-1',
    npcs: [
      {
        id: 'npc-1',
        name: '<script>alert(1)</script><img src=x onerror=evil()>',
        template: 'studio-custom',
        enabled: true,
        deleted: false,
        isLegacy: false,
        supportsAppearance: true,
        hasAppearance: true,
        appearanceSummary: { source: 'admin-clone', isFemale: true, raceId: 0x13746, weight: 50 },
        equipment: { version: 1, revision: 1, items: [{ desc: '13952:Skyrim.esm', name: '<b>Steel</b>', slot: 'body' }] },
        animation: null,
        policy: { version: 1, movement: 'STATIONARY', combat: 'PASSIVE_PROTECTED' },
        location: { cell: '3c:Skyrim.esm', pos: [0, 0, 0], rot: [0, 0, 90] },
        dialogueGraphId: null,
      },
    ],
    templates: [{ id: 'studio-custom', displayName: 'Custom', category: 'custom', supportsAppearance: true }],
    animations: [{ id: 'arms-crossed', label: 'Arms Crossed', labelTh: 'ยืนกอดอก', category: 'idle', event: 'OffsetArmsCrossedStart', loop: true }],
    presets: { appearancePresets: [], outfitPresets: [] },
    dialogues: [{ id: 'courier-clerk', version: 1 }],
    catalog: { query: '', slot: '', total: 0, items: [] },
    adminBag: [],
    toast: { kind: 'ok', text: 'ready', seq: 1 },
  };

  // Run serialized function inside isolated VM with mock DOM
  const runBrowser = vm.runInNewContext('(' + npcStudioBrowser.toString() + ')', { window: win, document });
  runBrowser(payload);

  const root = document.getElementById('fv-npc-studio');
  assert.ok(root);

  // Traverse entire DOM tree: zero SCRIPT, zero native SELECT, and every IMG strictly validated to /studio-thumbs/*.png
  const allNodes = [];
  const stack = [root];
  while (stack.length) {
    const n = stack.shift();
    allNodes.push(n);
    stack.push(...n.children);
  }
  assert.equal(allNodes.some(n => n.tagName === 'SCRIPT' || n.tagName === 'SELECT'), false);
  const imgs = allNodes.filter(n => n.tagName === 'IMG');
  assert.ok(imgs.every(i => typeof i.src === 'string' && /\/studio-thumbs\/(items|templates|npcs)\/[a-z0-9_-]+\.png/i.test(i.src)));
  assert.ok(allNodes.some(n => n.textContent.includes('<script>alert(1)</script>')));

  // Square "+" Add NPC tile appears immediately after the last active NPC tile inside the NPC gallery
  const npcGallery = allNodes.find(n => n.getAttribute('data-gallery') === 'npcs');
  assert.ok(npcGallery);
  assert.equal(npcGallery.children.at(-1).getAttribute('data-action'), 'open-create-npc');

  // Deleted legacy NPC ALWAYS renders Restore button (never hidden behind isLegacy)
  const deletedLegacyPayload = {
    ...payload,
    seq: 2,
    npcs: [{ ...payload.npcs[0], isLegacy: true, deleted: true, enabled: false, portraitUrl: '/studio-thumbs/templates/clerk.png?v=1' }],
  };
  runBrowser(deletedLegacyPayload);
  const nodesAfterDel = [];
  const sDel = [document.getElementById('fv-npc-studio')];
  while (sDel.length) { const c = sDel.shift(); nodesAfterDel.push(c); sDel.push(...c.children); }
  assert.ok(nodesAfterDel.some(n => n.getAttribute('data-action') === 'restore-npc'), 'Deleted NPC must always show Restore button');
  assert.ok(nodesAfterDel.some(n => n.tagName === 'IMG' && n.src.includes('/studio-thumbs/templates/clerk.png')), 'Valid portrait URL must render IMG');

  // Attacker-forged portraitUrl (javascript: / external URL) is strictly rejected (zero IMG rendered)
  runBrowser({ ...payload, seq: 3, npcs: [{ ...payload.npcs[0], portraitUrl: 'javascript:alert(1)' }] });
  const nodesAfterBadUrl = [];
  const sBad = [document.getElementById('fv-npc-studio')];
  while (sBad.length) { const c = sBad.shift(); nodesAfterBadUrl.push(c); sBad.push(...c.children); }
  assert.equal(nodesAfterBadUrl.some(n => n.tagName === 'IMG'), false, 'Forged non-studio-thumbs image URL must be blocked');

  // Scroll preservation across snapshot updates (e.g. scrolling Animations list & clicking an animation does NOT jump back to top!)
  const animBtn = nodesAfterBadUrl.find(n => n.getAttribute('data-rail-id') === 'anim');
  assert.ok(animBtn);
  animBtn.onclick();
  const animRoot1 = document.getElementById('fv-npc-studio');
  const findByScrollKey = (r, key) => {
    const q = [r];
    while (q.length) { const c = q.shift(); if (c.getAttribute('data-scroll-key') === key) return c; q.push(...c.children); }
    return null;
  };
  const animScroll1 = findByScrollKey(animRoot1, 'anim-gallery');
  assert.ok(animScroll1);
  animScroll1.scrollTop = 420;
  // Server pushes new snapshot after clicking an animation -> scrollTop MUST remain 420!
  runBrowser({ ...payload, seq: 4 });
  const animScroll2 = findByScrollKey(document.getElementById('fv-npc-studio'), 'anim-gallery');
  assert.equal(animScroll2.scrollTop, 420, 'Scroll position must be preserved across snapshot re-renders');

  // Pressing Escape sends close message
  let prevented = false;
  document.dispatch('keydown', {
    key: 'Escape',
    keyCode: 27,
    isComposing: false,
    preventDefault() { prevented = true; },
    stopPropagation() {},
  });
  assert.equal(prevented, true);
  assert.deepEqual(sent.at(-1), { channel: 'fv-npc-studio', body: { op: 'close', token: 'tok-xss' } });

  // Closed payload removes drawer completely
  runBrowser({ closed: true });
  assert.equal(document.getElementById('fv-npc-studio'), null);
});

test('npcStudioSources reads live worn equipment (including ESL 0xFE mods & naked []) and injects thumbOrigin', () => {
  const sources = npcStudioSources();
  const handlers = {};
  const sentEvents = [];
  const executedJs = [];
  const wornByMask = new Map([
    [0x04, { getFormID: () => 0x00013952, getName: () => 'Steel Armor' }],
    [0x01, { getFormID: () => 0xfe002010, getName: () => 'Light Mod Crown' }],
  ]);
  const player = {
    getWornForm: mask => wornByMask.get(mask) || null,
    getEquippedShield: () => null,
    getEquippedWeapon: left => (left ? null : { getFormID: () => 0x00013989, getName: () => 'Steel Sword' }),
  };
  const sp = {
    storage: {},
    settings: { 'skymp5-client': { 'server-ip': '127.0.0.1', 'server-port': 7777 } },
    browser: {
      isVisible: () => false, setVisible() {},
      isFocused: () => false, setFocused() {},
      executeJavaScript: code => executedJs.push(code),
    },
    Ui: { isMenuOpen: () => false, isTextInputEnabled: () => false },
    mpClientPlugin: { isConnected: () => true },
    Armor: { from: f => f },
    Game: {
      getCurrentCrosshairRef: () => null,
      getPlayer: () => player,
      getModName: idx => (idx === 0 ? 'Skyrim.esm' : ''),
      getLightModName: idx => (idx === 2 ? 'HairArmor.esl' : ''),
    },
    on(event, fn) { handlers[event] = fn; return { event, fn }; },
    once() {},
    unsubscribe() {},
  };
  const ctx = {
    sp,
    _expired: false,
    sendEvent: payload => sentEvents.push(payload),
    getMyFormIdInServerFormat: () => 0xff000001,
    getFormIdInServerFormat: id => id,
  };
  vm.runInNewContext(sources.event, { ctx, Date });

  // Open via F8 -> sends clientReady once + minimal open packet (no heavy liveWorn on hotkey tick)
  handlers.buttonEvent({ isDown: true, isRepeating: false, device: 0, code: 66 });
  handlers.update();
  assert.deepEqual(JSON.parse(JSON.stringify(sentEvents.find(e => e.op === 'open'))), { op: 'open' });

  // Receive snapshot -> injects thumbOrigin http://127.0.0.1:3000
  vm.runInNewContext(sources.owner, { ctx: { sp, value: { closed: false, token: 't-live', seq: 1, npcs: [] } } });
  assert.ok(executedJs.at(-1).includes('"thumbOrigin":"http://127.0.0.1:3000"'));

  // Clicking copyMyEquipment attaches liveWorn with standard + ESL FormDescs
  handlers.browserMessage({ arguments: ['fv-npc-studio', JSON.stringify({ op: 'copyMyEquipment', npcId: 'n1', token: 't-live' })] });
  assert.deepEqual(JSON.parse(JSON.stringify(sentEvents.at(-1).liveWorn.map(x => x.desc))), ['10:HairArmor.esl', '13952:Skyrim.esm', '13989:Skyrim.esm']);

  // Strip admin naked -> copyMyEquipment sends explicit empty liveWorn: [] (never falls back to Viking armor!)
  wornByMask.clear();
  player.getEquippedWeapon = () => null;
  handlers.browserMessage({ arguments: ['fv-npc-studio', JSON.stringify({ op: 'copyMyEquipment', npcId: 'n1', token: 't-live' })] });
  assert.deepEqual(JSON.parse(JSON.stringify(sentEvents.at(-1).liveWorn)), []);
});

test('npcStudioSources opens via Input.isKeyPressed(66), resists non-F8 buttonEvent overwrite, and uses fast getExtraContainerChanges(0x14)', () => {
  const sources = npcStudioSources();
  const handlers = {};
  const sentEvents = [];
  let f8Pressed = false;
  let nowMs = 10_000;
  let containerChanges = [
    { baseId: 0x00013952, extendDataList: [[{ type: 'Worn' }]] },
    { baseId: 0x00013989, extendDataList: [[{ type: 'WornLeft' }]] },
    { baseId: 0x0001397e, extendDataList: [[{ type: 'Count' }]] }, // not worn -> skipped
    { baseId: 0x0001397f, extendDataList: [[{ type: 'Worn' }]] }, // mocked as Ammo -> skipped
  ];

  const sp = {
    storage: {},
    browser: {
      isVisible: () => false, setVisible() {},
      isFocused: () => false, setFocused() {},
      executeJavaScript() {},
    },
    Ui: { isMenuOpen: () => false, isTextInputEnabled: () => false },
    Input: { isKeyPressed: code => code === 66 && f8Pressed },
    mpClientPlugin: { isConnected: () => true },
    Ammo: { from: f => (f && f._isAmmo ? f : null) },
    getExtraContainerChanges: formId => (formId === 0x14 ? containerChanges : null),
    Game: {
      // Simulate crosshair ref whose server-format conversion throws -> must NOT block F8 open!
      getCurrentCrosshairRef: () => ({ isDeleted: () => false, getFormID: () => 0x00012345 }),
      getFormEx: id => ({
        _isAmmo: id === 0x0001397f,
        getName: () => (id === 0x00013952 ? 'Steel Armor' : id === 0x00013989 ? 'Steel Sword' : 'Arrow'),
      }),
      getModName: idx => (idx === 0 ? 'Skyrim.esm' : ''),
      getLightModName: () => '',
    },
    on(event, fn) { handlers[event] = fn; return { event, fn }; },
    once() {},
    unsubscribe() {},
  };
  const ctx = {
    sp,
    _expired: false,
    sendEvent: payload => sentEvents.push(payload),
    getMyFormIdInServerFormat: () => 0xff000001,
    getFormIdInServerFormat: () => { throw new Error('unmapped static object'); },
  };
  const MockDate = { now: () => nowMs };
  vm.runInNewContext(sources.event, { ctx, Date: MockDate });

  // 1) F8 pressed via Input.isKeyPressed(66) ONLY (no buttonEvent at all!) -> opens Studio cleanly with minimal packet
  f8Pressed = true;
  handlers.update();
  assert.equal(sentEvents.filter(e => e.op === 'open').length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(sentEvents.find(e => e.op === 'open'))), { op: 'open' });

  // 2) Holding F8 across subsequent ticks must NOT re-trigger even after 400ms cooldown
  nowMs += 1000;
  handlers.update();
  assert.equal(sentEvents.filter(e => e.op === 'open').length, 1);

  // Release F8
  f8Pressed = false;
  handlers.update();

  // 3) Pressing F8 via buttonEvent followed immediately by another key (W=17) in the same frame must NOT lose F8!
  nowMs += 1000;
  handlers.buttonEvent({ isDown: true, isRepeating: false, device: 0, code: 66 });
  handlers.buttonEvent({ isDown: true, isRepeating: false, device: 0, code: 17 });
  handlers.update();
  assert.equal(sentEvents.filter(e => e.op === 'open').length, 2);

  // 3b) Pressing F4 fallback via chat-bridge handleKeys -> studio.pollKey() opens Studio even without update() tick!
  nowMs += 1000;
  sp.Input.isKeyPressed = code => code === 62;
  sp.storage.__fvNpcStudio.pollKey();
  assert.equal(sentEvents.filter(e => e.op === 'open').length, 3);
  sp.Input.isKeyPressed = code => code === 66 && f8Pressed;

  // 4) Once Studio is open, copyMyEquipment reads live worn via fast getExtraContainerChanges(0x14), skipping non-worn & Ammo
  vm.runInNewContext(sources.owner, { ctx: { sp, value: { closed: false, token: 't-fast', seq: 1, npcs: [] } } });
  handlers.browserMessage({ arguments: ['fv-npc-studio', JSON.stringify({ op: 'copyMyEquipment', npcId: 'n1', token: 't-fast' })] });
  assert.deepEqual(JSON.parse(JSON.stringify(sentEvents.at(-1).liveWorn)), [
    { desc: '13952:Skyrim.esm', name: 'Steel Armor' },
    { desc: '13989:Skyrim.esm', name: 'Steel Sword', wornLeft: true },
  ]);

  // 5) Naked player returns explicit liveWorn: [] via getExtraContainerChanges(0x14)
  containerChanges = [];
  handlers.browserMessage({ arguments: ['fv-npc-studio', JSON.stringify({ op: 'copyMyEquipment', npcId: 'n1', token: 't-fast' })] });
  assert.deepEqual(JSON.parse(JSON.stringify(sentEvents.at(-1).liveWorn)), []);
});

test('npcStudioSources gates clientReady on valid server actorId, supports getNthKeyPressed scan, and emits bounded diagKey', () => {
  const sources = npcStudioSources();
  const handlers = {};
  const sentEvents = [];
  let actorId = 0; // Simulates pre-login window where isConnected()===true before "1 logged as 1"
  let pressedKeys = [];
  let nowMs = 20_000;

  const sp = {
    storage: {},
    browser: {
      isVisible: () => false, setVisible() {},
      isFocused: () => false, setFocused() {},
      executeJavaScript() {},
    },
    Ui: { isMenuOpen: () => false, isTextInputEnabled: () => false },
    Input: {
      isKeyPressed: () => false,
      getNumKeysPressed: () => pressedKeys.length,
      getNthKeyPressed: idx => pressedKeys[idx] ?? 0,
    },
    mpClientPlugin: { isConnected: () => true },
    Game: { getCurrentCrosshairRef: () => null },
    on(event, fn) { handlers[event] = fn; return { event, fn }; },
    once() {},
    unsubscribe() {},
  };
  const ctx = {
    sp,
    _expired: false,
    sendEvent: payload => sentEvents.push(payload),
    getMyFormIdInServerFormat: () => actorId,
    getFormIdInServerFormat: id => id,
  };
  const MockDate = { now: () => nowMs };
  vm.runInNewContext(sources.event, { ctx, Date: MockDate });

  // While actorId === 0, clientReady must NOT fire prematurely
  handlers.update();
  assert.equal(sentEvents.filter(e => e.op === 'clientReady').length, 0);

  // Once actorId becomes valid (> 0), clientReady waits 1500ms settle window so server login finishes first
  actorId = 0xff000001;
  handlers.update();
  assert.equal(sentEvents.filter(e => e.op === 'clientReady').length, 0);
  nowMs += 1600;
  handlers.update();
  const ready = sentEvents.find(e => e.op === 'clientReady');
  assert.ok(ready);
  assert.equal(ready.ver, 'g31g');
  assert.equal(ready.hasInput, true);
  assert.equal(ready.hasGetNth, true);

  // Even when isKeyPressed() returns false, getNthKeyPressed() returning 66 (F8) or 67 (F9) opens Studio
  pressedKeys = [66];
  handlers.update();
  assert.equal(sentEvents.filter(e => e.op === 'open').length, 1);

  nowMs += 600;
  pressedKeys = [67]; // F9 verified live hotkey
  handlers.update();
  assert.equal(sentEvents.filter(e => e.op === 'open').length, 2);

  // Non-studio F-key (F10=68) emits bounded diagKey; movement key (W=17) does NOT
  pressedKeys = [17];
  handlers.update();
  assert.equal(sentEvents.filter(e => e.op === 'diagKey').length, 0);

  nowMs += 2000;
  pressedKeys = [68];
  handlers.update();
  const dk = sentEvents.find(e => e.op === 'diagKey');
  assert.ok(dk);
  assert.equal(dk.code, 68);
  assert.equal(dk.src, 'poll');
});
