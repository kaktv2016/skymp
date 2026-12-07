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
    const serialized = JSON.stringify(value).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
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
          ctx.sendEvent(crosshairFormId ? { op: 'open', crosshairFormId } : { op: 'open' });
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
