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

  const F8_SCAN_CODE = 66; // DirectInput DIK_F8 (primary)
  const F4_SCAN_CODE = 62; // DirectInput DIK_F4 (secondary)
  const F3_SCAN_CODE = 61; // DirectInput DIK_F3 (unused by Skyrim/SkyMP/CommunityShaders)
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
  let lastDiagAt = 0;
  let lastKeyDiagAt = 0;
  let bootReported = false;
  let actorReadyAt = 0;
  let updateTicks = 0;
  let disposed = false;
  let pendingHotkey = false;
  let heldStudioKey = -1;
  let heldFallback = false;
  let heldDiagKey = -1;
  let cursorPainted = -1;
  const cursorLease = { hidden: false, previous: true, native: false, previousGold: false };

  function diag(msg: string) {
    try {
      if (typeof sp.printConsole === 'function') sp.printConsole('[fv-npc-studio] ' + msg);
    } catch {}
    try {
      if (typeof sp.writeLogs === 'function') sp.writeLogs('fvNpcStudio', msg);
    } catch {}
  }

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

  function formIdToDesc(rawFid: number): string | null {
    const fid = rawFid >>> 0;
    if (!fid || fid >= 0xff000000) return null;
    const modIdx = fid >>> 24;
    if (modIdx === 0xfe) {
      const lightIdx = (fid >>> 12) & 0xfff;
      const localId = fid & 0xfff;
      if (!localId) return null;
      const plugin = sp.Game && typeof sp.Game.getLightModName === 'function' ? sp.Game.getLightModName(lightIdx) : '';
      if (!plugin || typeof plugin !== 'string') return null;
      return localId.toString(16) + ':' + plugin;
    }
    const localId = fid & 0xffffff;
    if (!localId) return null;
    let plugin = sp.Game && typeof sp.Game.getModName === 'function' ? sp.Game.getModName(modIdx) : '';
    if (!plugin && modIdx === 0) plugin = 'Skyrim.esm';
    if (!plugin || typeof plugin !== 'string') return null;
    return localId.toString(16) + ':' + plugin;
  }

  function formToDesc(form: any): string | null {
    if (!form || typeof form.getFormID !== 'function') return null;
    return formIdToDesc(form.getFormID());
  }

  function readLivePlayerWorn(): Array<{ desc: string; name?: string; wornLeft?: boolean }> | undefined {
    try {
      const out: Array<{ desc: string; name?: string; wornLeft?: boolean }> = [];
      const seen: Record<string, boolean> = {};
      const pushEntry = (desc: string | null, name: string, wornLeft: boolean) => {
        if (!desc) return;
        const dedupeKey = desc.toLowerCase() + ':' + (wornLeft ? 'L' : 'R');
        if (seen[dedupeKey]) return;
        seen[dedupeKey] = true;
        const item: { desc: string; name?: string; wornLeft?: boolean } = { desc };
        if (name) item.name = name;
        if (wornLeft) item.wornLeft = true;
        out.push(item);
      };

      // Fast single native C++ call (same path SkyMP uses for live equipment sync).
      if (typeof sp.getExtraContainerChanges === 'function') {
        const changes = sp.getExtraContainerChanges(0x14);
        if (Array.isArray(changes)) {
          for (let i = 0; i < changes.length && out.length < 32; i++) {
            const entry = changes[i];
            if (!entry || typeof entry.baseId !== 'number' || !Array.isArray(entry.extendDataList)) continue;
            let wornRight = false;
            let wornLeft = false;
            for (let j = 0; j < entry.extendDataList.length; j++) {
              const extraList = entry.extendDataList[j];
              if (!Array.isArray(extraList)) continue;
              for (let k = 0; k < extraList.length; k++) {
                const ex = extraList[k];
                if (!ex || typeof ex !== 'object') continue;
                if (ex.type === 'Worn') wornRight = true;
                else if (ex.type === 'WornLeft') wornLeft = true;
              }
            }
            if (!wornRight && !wornLeft) continue;
            const desc = formIdToDesc(entry.baseId);
            if (!desc) continue;
            let name = '';
            try {
              if (sp.Game && typeof sp.Game.getFormEx === 'function') {
                const form = sp.Game.getFormEx(entry.baseId);
                if (form) {
                  if (sp.Ammo && typeof sp.Ammo.from === 'function' && sp.Ammo.from(form)) continue;
                  if (typeof form.getName === 'function') name = String(form.getName() || '').trim().slice(0, 64);
                }
              }
            } catch {}
            if (wornRight) pushEntry(desc, name, false);
            if (wornLeft) pushEntry(desc, name, true);
          }
          return out.slice(0, 32);
        }
        return [];
      }

      // Fallback for unit-test environments without native getExtraContainerChanges.
      if (!sp.Game || typeof sp.Game.getPlayer !== 'function') return undefined;
      const pl = sp.Game.getPlayer();
      if (!pl || typeof pl.getWornForm !== 'function') return undefined;
      const pushForm = (form: any, wornLeft: boolean) => {
        const desc = formToDesc(form);
        if (!desc) return;
        let name = '';
        try {
          if (typeof form.getName === 'function') name = String(form.getName() || '').trim().slice(0, 64);
        } catch {}
        pushEntry(desc, name, wornLeft);
      };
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

  function isStudioHotkeyCode(code: number): boolean {
    return code === F8_SCAN_CODE || code === F4_SCAN_CODE || code === F3_SCAN_CODE;
  }

  function isDiagKeyCode(code: number): boolean {
    return (
      code >= 59 &&
      code <= 255 &&
      code !== 59 && // F1 (nicknames)
      code !== 60 && // F2 (browser toggle)
      code !== 64 && // F6 (browser focus)
      code !== 65 && // F7 (chat)
      !isStudioHotkeyCode(code)
    );
  }

  function reportDiagKey(code: number, dev: number, src: string) {
    const now = Date.now();
    if (now - lastKeyDiagAt < 1500) return;
    try {
      if (!sp.mpClientPlugin || !sp.mpClientPlugin.isConnected()) return;
      if (ctx.getMyFormIdInServerFormat() <= 0) return;
      lastKeyDiagAt = now;
      ctx.sendEvent({ op: 'diagKey', code, dev, src });
    } catch {}
  }

  function pollKey(fromKeys = false) {
    if (disposed || ctx._expired) return;
    let pressedStudioKey = -1;
    let scannedDiagCode = -1;
    let usedGetNth = false;
    try {
      if (
        sp.Input &&
        typeof sp.Input.getNumKeysPressed === 'function' &&
        typeof sp.Input.getNthKeyPressed === 'function'
      ) {
        usedGetNth = true;
        const count = Math.min(Number(sp.Input.getNumKeysPressed()) || 0, 8);
        for (let i = 0; i < count; i++) {
          const k = Number(sp.Input.getNthKeyPressed(i));
          if (isStudioHotkeyCode(k)) {
            if (pressedStudioKey < 0) pressedStudioKey = k;
          } else if (scannedDiagCode < 0 && isDiagKeyCode(k)) {
            scannedDiagCode = k;
          }
        }
      } else if (sp.Input && typeof sp.Input.isKeyPressed === 'function') {
        if (sp.Input.isKeyPressed(F8_SCAN_CODE)) pressedStudioKey = F8_SCAN_CODE;
        else if (sp.Input.isKeyPressed(F4_SCAN_CODE)) pressedStudioKey = F4_SCAN_CODE;
        else if (sp.Input.isKeyPressed(F3_SCAN_CODE)) pressedStudioKey = F3_SCAN_CODE;
      }
    } catch {}
    if (scannedDiagCode >= 0 && scannedDiagCode !== heldDiagKey) {
      reportDiagKey(scannedDiagCode, -1, 'poll');
    }
    heldDiagKey = scannedDiagCode;

    let triggered = false;
    let triggerKey = pressedStudioKey;
    if (pendingHotkey) {
      triggered = true;
      pendingHotkey = false;
    } else if (usedGetNth) {
      if (pressedStudioKey >= 0 && pressedStudioKey !== heldStudioKey) triggered = true;
      heldStudioKey = pressedStudioKey;
    } else {
      const down = pressedStudioKey >= 0;
      if (down && !heldFallback) triggered = true;
      heldFallback = down;
    }
    if (fromKeys && !bootReported) {
      try {
        if (sp.mpClientPlugin && sp.mpClientPlugin.isConnected() && ctx.getMyFormIdInServerFormat() > 0) {
          bootReported = true;
          ctx.sendEvent({
            op: 'clientReady',
            hasInput: !!(sp.Input && typeof sp.Input.isKeyPressed === 'function'),
            hasGetNth: usedGetNth,
            updates: updateTicks,
            ver: 'g31h',
          });
        }
      } catch {}
    }

    const now = Date.now();
    if (!triggered || now - lastToggle < 400) return;
    if (shown) {
      lastToggle = now;
      close(true);
      return;
    }
    let isFocused = false;
    let chatCanTransfer = false;
    let isText = false;
    let isMenuBlocked = false;
    let isDlg = false;
    let isConn = false;
    let errMsg = '';
    try {
      isFocused = !!(sp.browser && typeof sp.browser.isFocused === 'function' && sp.browser.isFocused());
    } catch (e) {
      errMsg += 'focus:' + String(e) + ';';
    }
    try {
      chatCanTransfer = isFocused && sp.storage.__fvChatOpen === true && typeof sp.storage.__fvTransferChatFocus === 'function';
    } catch (e) {
      errMsg += 'chat:' + String(e) + ';';
    }
    try {
      isText = !!(sp.Ui && typeof sp.Ui.isTextInputEnabled === 'function' && sp.Ui.isTextInputEnabled());
    } catch (e) {
      errMsg += 'text:' + String(e) + ';';
    }
    try {
      isMenuBlocked = blocked();
    } catch (e) {
      errMsg += 'menu:' + String(e) + ';';
    }
    try {
      isDlg = sp.storage.__fvDialogueOpen === true;
    } catch (e) {
      errMsg += 'dlg:' + String(e) + ';';
    }
    try {
      isConn = !!(sp.mpClientPlugin && sp.mpClientPlugin.isConnected());
    } catch (e) {
      errMsg += 'conn:' + String(e) + ';';
    }
    if (errMsg && isConn) {
      try {
        ctx.sendEvent({ op: 'diagErr', msg: errMsg.slice(0, 180) });
      } catch {}
    }
    if ((!isFocused || chatCanTransfer) && !isText && !isMenuBlocked && !isDlg && isConn) {
      lastToggle = now;
      let crosshairFormId: number | undefined = undefined;
      try {
        const ref = sp.Game && typeof sp.Game.getCurrentCrosshairRef === 'function' ? sp.Game.getCurrentCrosshairRef() : null;
        if (ref && typeof ref.isDeleted === 'function' && !ref.isDeleted() && typeof ref.getFormID === 'function') {
          const srvId = ctx.getFormIdInServerFormat(ref.getFormID());
          if (typeof srvId === 'number' && srvId > 0) crosshairFormId = srvId;
        }
      } catch {}
      ctx.sendEvent(crosshairFormId ? { op: 'open', crosshairFormId } : { op: 'open' });
    } else {
      diag('hotkey skipped key=' + triggerKey + ' focus=' + isFocused + ' text=' + isText + ' menu=' + isMenuBlocked + ' dlg=' + isDlg + ' conn=' + isConn);
      if (isConn && now - lastDiagAt >= 2000) {
        lastDiagAt = now;
        try {
          ctx.sendEvent({ op: 'diagF8', key: triggerKey, focus: isFocused, text: isText, menu: isMenuBlocked, dlg: isDlg });
        } catch {}
      }
    }
  }

  const manager = {
    receive,
    pollKey,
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
      if (!e || e.isRepeating) return;
      const down = !!(e.isDown || (e.isPressed && !e.isHeld));
      if (!down) return;
      const dev = typeof e.device === 'number' ? e.device : 0;
      const isKbd = dev === 0 || dev === 3;
      if (isKbd && isStudioHotkeyCode(e.code)) {
        pendingHotkey = true;
        return;
      }
      if (isKbd && typeof e.code === 'number' && isDiagKeyCode(e.code)) {
        reportDiagKey(e.code, dev, 'btn');
      }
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
      updateTicks++;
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

      let currentActor = 0;
      try {
        currentActor = sp.mpClientPlugin && sp.mpClientPlugin.isConnected() ? Number(ctx.getMyFormIdInServerFormat()) || 0 : 0;
      } catch {}

      if (currentActor <= 0) {
        bootReported = false;
        actorReadyAt = 0;
      } else if (!bootReported) {
        const nowBoot = Date.now();
        if (!actorReadyAt) actorReadyAt = nowBoot;
        if (nowBoot - actorReadyAt >= 1500) {
          bootReported = true;
          try {
            ctx.sendEvent({
              op: 'clientReady',
              hasInput: !!(sp.Input && typeof sp.Input.isKeyPressed === 'function'),
              hasGetNth: !!(sp.Input && typeof sp.Input.getNumKeysPressed === 'function' && typeof sp.Input.getNthKeyPressed === 'function'),
              updates: updateTicks,
              ver: 'g31h',
            });
          } catch {}
        }
      }

      pollKey();

      try {
        if (shown && (!sp.mpClientPlugin.isConnected() || currentActor !== actor || blocked() || !sp.browser.isFocused())) {
          close(true);
        }
        actor = currentActor;
      } catch {}
    }),
  );
}

export function npcStudioSources() {
  return {
    event: '(' + installNpcStudioClient.toString() + ')(ctx,' + JSON.stringify(npcStudioBrowser.toString()) + ');',
    owner: 'var m=ctx.sp.storage.__fvNpcStudio;if(m&&typeof m==="object"&&typeof m.receive==="function")m.receive(ctx.value);',
  };
}
