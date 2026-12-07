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
      setAttribute(k, v) { this.attributes.set(k, String(v)); },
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
  const document = {
    body,
    createElement: tag => makeNode(tag),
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

  // Blocked when Dialogue is open
  sp.storage.__fvDialogueOpen = true;
  handlers.buttonEvent({ isDown: true, isRepeating: false, device: 0, code: 66 });
  handlers.update();
  assert.equal(sentEvents.length, 0);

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
    animations: [{ id: 'arms-crossed', label: 'Arms Crossed', labelTh: 'ยืนกอดอก', category: 'idle', event: 'IdleArmsCrossedStart', loop: true }],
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

  // Traverse entire DOM tree: zero SCRIPT, IMG, or native SELECT elements (CEF OSR cannot render native select popups)
  const allNodes = [];
  const stack = [root];
  while (stack.length) {
    const n = stack.shift();
    allNodes.push(n);
    stack.push(...n.children);
  }
  assert.equal(allNodes.some(n => n.tagName === 'SCRIPT' || n.tagName === 'IMG' || n.tagName === 'SELECT'), false);
  assert.ok(allNodes.some(n => n.textContent.includes('<script>alert(1)</script>')));

  // Pressing Escape sends close message
  let prevented = false;
  document.dispatch('keydown', {
    key: 'Escape',
    keyCode: 27,
    isComposing: false,
    preventDefault() { prevented = true; },
    stopImmediatePropagation() {},
  });
  assert.equal(prevented, true);
  assert.deepEqual(sent.at(-1), { channel: 'fv-npc-studio', body: { op: 'close', token: 'tok-xss' } });

  // Closed payload removes drawer completely
  runBrowser({ closed: true });
  assert.equal(document.getElementById('fv-npc-studio'), null);
});
