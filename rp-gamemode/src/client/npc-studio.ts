import { npcStudioBrowser } from './npc-studio-browser';

/**
 * SkyMP Client Bridge for Frostveil In-Game Live NPC Studio.
 * - Admin hotkey: F8 (DX scan code 66) — server validates admin permission before opening.
 * - Auto-selects NPC under crosshair on open.
 * - Coordinates focus & Frostveil Gold Cursor lease cleanly with Chat (F7) and Dialogue (E).
 */
export function installNpcStudioClient(ctx: any, source: string) {
  const sp = ctx.sp;
  const key = '__fvNpcStudio';
  const old = sp.storage[key];
  if (old && typeof old === 'object' && old.dispose) old.dispose();

  const F8_SCAN_CODE = 66; // DirectInput DIK_F8
  const blockedMenus = [
    'Loading Menu',
    'Main Menu',
    'Console',
    'Console Native UI Menu',
    'MapMenu',
    'InventoryMenu',
    'Journal Menu',
    'Dialogue Menu',
    'RaceSex Menu',
    'ContainerMenu',
    'BarterMenu',
    'TweenMenu',
    'MagicMenu',
    'MessageBoxMenu',
  ];

  let handles: any[] = [];
  let shown = false;
  let token = '';
  let dismissed = '';
  let lastSeq = -1;
  let visible = false;
  let focused = false;
  let actor = 0;
  let lastToggle = 0;
  let disposed = false;
  let pendingKey = -1;
  let cursorPainted = -1;
  const cursorLease = { hidden: false, previous: true, native: false, previousGold: false };

  function computeThumbOrigin(): string {
    try {
      const cfg = sp.settings && sp.settings['skymp5-client'] ? sp.settings['skymp5-client'] : null;
      const rawHost = cfg && typeof cfg['server-ip'] === 'string' && cfg['server-ip'].trim() ? cfg['server-ip'].trim() : '127.0.0.1';
      const host = /^[A-Za-z0-9._-]+$/.test(rawHost) ? rawHost : '127.0.0.1';
      const rawPort = cfg && typeof cfg['server-port'] === 'number' && Number.isInteger(cfg['server-port']) && cfg['server-port'] >= 1 && cfg['server-port'] <= 65534
        ? cfg['server-port']
        : 7777;
      const uiPort = rawPort === 7777 ? 3000 : rawPort + 1;
      return 'http://' + host + ':' + uiPort;
    } catch {
      return 'http://127.0.0.1:3000';
    }
  }

  function formToDesc(form: any): string | null {
    if (!form || typeof form.getFormID !== 'function') return null;
    const fid = form.getFormID() >>> 0;
    if (!fid || fid >= 0xff000000) return null;
    const modIdx = fid >>> 24;
    if (modIdx === 0xfe) {
      const lightIdx = (fid >>> 12) & 0xfff;
      const localId = fid & 0xfff;
      if (!localId) return null;
      const plugin = typeof sp.Game?.getLightModName === 'function' ? sp.Game.getLightModName(lightIdx) : '';
      if (!plugin || typeof plugin !== 'string') return null;
      return localId.toString(16) + ':' + plugin;
    }
    const localId = fid & 0xffffff;
    if (!localId) return null;
    let plugin = typeof sp.Game?.getModName === 'function' ? sp.Game.getModName(modIdx) : '';
    if (!plugin && modIdx === 0) plugin = 'Skyrim.esm';
    if (!plugin || typeof plugin !== 'string') return null;
    return localId.toString(16) + ':' + plugin;
  }

  function readLivePlayerWorn(): Array<{ desc: string; name?: string; wornLeft?: boolean }> | undefined {
    try {
      if (!sp.Game || typeof sp.Game.getPlayer !== 'function') return undefined;
      const pl = sp.Game.getPlayer();
      if (!pl || typeof pl.getWornForm !== 'function') return undefined;
      const out: Array<{ desc: string; name?: string; wornLeft?: boolean }> = [];
      const seen: Record<string, boolean> = {};
      const pushForm = (form: any, wornLeft: boolean) => {
        const desc = formToDesc(form);
        if (!desc) return;
        const key = desc.toLowerCase() + ':' + (wornLeft ? 'L' : 'R');
        if (seen[key]) return;
        seen[key] = true;
        let name = '';
        try {
          if (typeof form.getName === 'function') name = String(form.getName() || '').trim().slice(0, 64);
        } catch {}
        const item: { desc: string; name?: string; wornLeft?: boolean } = { desc };
        if (name) item.name = name;
        if (wornLeft) item.wornLeft = true;
        out.push(item);
      };
      // Scan all standard + mod Skyrim SE biped armor/clothing slots (30..61).
      for (let bit = 0; bit < 30 && out.length < 32; bit++) {
        const mask = (1 << bit) >>> 0;
        let form: any = null;
        try { form = pl.getWornForm(mask); } catch { continue; }
        if (!form) continue;
        if (sp.Armor && typeof sp.Armor.from === 'function' && !sp.Armor.from(form)) continue;
        pushForm(form, false);
      }
      if (typeof pl.getEquippedShield === 'function') {
        try {
          const shield = pl.getEquippedShield();
          if (shield) pushForm(shield, false);
        } catch {}
      }
      if (typeof pl.getEquippedWeapon === 'function') {
        try {
          const right = pl.getEquippedWeapon(false);
          if (right) pushForm(right, false);
        } catch {}
        try {
          const left = pl.getEquippedWeapon(true);
          if (left) pushForm(left, true);
        } catch {}
      }
      return out.slice(0, 32);
    } catch {
      return undefined;
    }
  }

  function blocked() {
    return blockedMenus.some(m => sp.Ui.isMenuOpen(m));
  }

  function restoreCursor() {
    if (cursorLease.hidden && sp.storage.__fvCursorLease === cursorLease) {
      try {
        if (cursorLease.native) sp.browser.setFrostveilCursorEnabled(cursorLease.previousGold);
        sp.browser.setCursorVisible(cursorLease.previous);
      } catch {}
      cursorLease.hidden = false;
      delete sp.storage.__fvCursorLease;
    }
  }

  function close(notifyServer = false) {
    lastToggle = Date.now();
    const t = token;
    if (t) dismissed = t;
    token = '';
    lastSeq = -1;
    cursorPainted = -1;
    if (shown) {
      shown = false;
      sp.storage.__fvNpcStudioOpen = false;
      sp.browser.executeJavaScript('(' + source + ')({closed:true});');
      const release = () => {
        if (!shown && (typeof sp.storage[key] !== 'object' || sp.storage[key] === manager)) {
          restoreCursor();
          sp.browser.setFocused(focused);
          sp.browser.setVisible(visible);
        }
      };
      sp.once('update', release);
    }
    if (notifyServer && t && !ctx._expired) {
      ctx.sendEvent({ op: 'close', token: t });
    }
  }

  function receive(value: any) {
    if (disposed || ctx._expired || !value || typeof value !== 'object') return;
    if (value.closed) {
      close(false);
      return;
    }
    if (value.token && value.token === dismissed) return;
    if (blocked() || !sp.mpClientPlugin.isConnected()) return;
    if (sp.storage.__fvDialogueOpen === true) return;
    if (typeof value.seq === 'number' && value.seq === lastSeq && value.token === token) return;
    if (!shown) {
      if (sp.browser.isFocused()) {
        if (sp.storage.__fvChatOpen === true && typeof sp.storage.__fvTransferChatFocus === 'function') {
          const lease = sp.storage.__fvTransferChatFocus();
          if (!lease) return;
          visible = !!lease.visible;
          focused = !!lease.focused;
        } else {
          return;
        }
      } else {
        visible = sp.browser.isVisible();
        focused = sp.browser.isFocused();
      }
      shown = true;
      sp.storage.__fvNpcStudioOpen = true;
      sp.browser.setVisible(true);
      sp.browser.setFocused(true);
    }
    actor = ctx.getMyFormIdInServerFormat();
    token = String(value.token || '');
    lastSeq = typeof value.seq === 'number' ? value.seq : lastSeq + 1;
    const enriched = Object.assign({}, value, { thumbOrigin: computeThumbOrigin() });
    const serialized = JSON.stringify(enriched).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    sp.browser.executeJavaScript('(' + source + ')(' + serialized + ');');
  }

  const manager = {
    receive,
    dispose() {
      disposed = true;
      close(false);
      handles.forEach(h => sp.unsubscribe(h));
      if (sp.storage[key] === manager) delete sp.storage[key];
    },
  };
  sp.storage[key] = manager;

  handles.push(
    sp.on('buttonEvent', (e: any) => {
      if (e.isDown && !e.isRepeating && e.device === 0) pendingKey = e.code;
    }),
  );

  handles.push(
    sp.on('browserMessage', (e: any) => {
      const a = e.arguments;
      if (!shown || !Array.isArray(a) || a[0] !== 'fv-npc-studio' || typeof a[1] !== 'string' || a[1].length > 8192) {
        return;
      }
      try {
        const p = JSON.parse(a[1]);
        if (!p || typeof p !== 'object' || p.token !== token) return;
        if (p.op === 'close') {
          close(true);
          return;
        }
        if (p.op === 'openRaceMenu') {
          close(false);
          ctx.sendEvent(p);
          return;
        }
        if (p.op === 'copyMyEquipment' || p.op === 'refreshAdminBag' || (p.op === 'createNpc' && p.copyEquipment === true)) {
          const liveWorn = readLivePlayerWorn();
          if (liveWorn !== undefined) p.liveWorn = liveWorn;
        }
        ctx.sendEvent(p);
      } catch {
        close(true);
      }
    }),
  );

  handles.push(
    sp.on('update', () => {
      if (ctx._expired) {
        manager.dispose();
        return;
      }
      if (
        shown &&
        !cursorLease.hidden &&
        typeof sp.browser.isCursorVisible === 'function' &&
        typeof sp.browser.setCursorVisible === 'function'
      ) {
        try {
          const previous = sp.browser.isCursorVisible();
          if (
            typeof sp.browser.setFrostveilCursorEnabled === 'function' &&
            typeof sp.browser.isFrostveilCursorEnabled === 'function'
          ) {
            cursorLease.previousGold = sp.browser.isFrostveilCursorEnabled();
            sp.browser.setFrostveilCursorEnabled(true);
            sp.browser.setCursorVisible(true);
            cursorLease.native = true;
            cursorLease.previous = previous;
            cursorLease.hidden = true;
            sp.storage.__fvCursorLease = cursorLease;
          } else {
            sp.browser.setCursorVisible(false);
            if (sp.browser.isCursorVisible() === false) {
              cursorLease.previous = previous;
              cursorLease.hidden = true;
              sp.storage.__fvCursorLease = cursorLease;
            }
          }
        } catch {}
      }
      if (shown && cursorLease.hidden && !cursorLease.native && cursorPainted !== lastSeq) {
        sp.browser.executeJavaScript('if(window.__fvStudioSetCursor)window.__fvStudioSetCursor(true);');
        cursorPainted = lastSeq;
      }

      const keyCode = pendingKey;
      pendingKey = -1;
      const now = Date.now();
      if (keyCode === F8_SCAN_CODE && now - lastToggle >= 400) {
        if (shown) {
          lastToggle = now;
          close(true);
        } else if (
          !sp.browser.isFocused() &&
          !sp.Ui.isTextInputEnabled() &&
          !blocked() &&
          sp.storage.__fvDialogueOpen !== true &&
          sp.mpClientPlugin.isConnected()
        ) {
          lastToggle = now;
          const ref = sp.Game.getCurrentCrosshairRef();
          const crosshairFormId = ref && !ref.isDeleted() ? ctx.getFormIdInServerFormat(ref.getFormID()) : undefined;
          const liveWorn = readLivePlayerWorn();
          const openMsg: any = { op: 'open' };
          if (crosshairFormId) openMsg.crosshairFormId = crosshairFormId;
          if (liveWorn !== undefined) openMsg.liveWorn = liveWorn;
          ctx.sendEvent(openMsg);
        }
      }

      const current = ctx.getMyFormIdInServerFormat();
      if (shown && (!sp.mpClientPlugin.isConnected() || current !== actor || blocked() || !sp.browser.isFocused())) {
        close(true);
      }
      actor = current;
    }),
  );
}

export function npcStudioSources() {
  return {
    event: '(' + installNpcStudioClient.toString() + ')(ctx,' + JSON.stringify(npcStudioBrowser.toString()) + ');',
    owner: 'var m=ctx.sp.storage.__fvNpcStudio;if(m&&typeof m==="object"&&typeof m.receive==="function")m.receive(ctx.value);',
  };
}
