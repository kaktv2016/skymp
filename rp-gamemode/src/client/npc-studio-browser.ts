/**
 * Frostveil In-Game Live NPC Studio — CEF Browser UI (G3.1 Smart Gallery Overhaul).
 *
 * Security & CEF OSR invariants:
 * - Zero innerHTML: all DOM built with createElement/createElementNS + textContent.
 * - Zero native <select>: CEF off-screen rendering hides OS popup dropdowns.
 * - Strict <img> URL allowlist: only validated /studio-thumbs/(items|templates|npcs)/*.png paths.
 * - Full scroll-position persistence across every snapshot re-render (zero scroll jump).
 * - Self-contained function serialized via .toString() for sp.browser.executeJavaScript().
 */
export function npcStudioBrowser(payload: any) {
  const ROOT_ID = 'fv-npc-studio';
  const STYLE_ID = 'fv-npc-studio-style';
  const STATE_KEY = '__fvNpcStudioUiState';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const THUMB_PATH_RE = /^\/studio-thumbs\/(items|templates|npcs)\/[a-z0-9_-]+\.png(\?v=[a-z0-9]+)?$/i;
  const ORIGIN_RE = /^https?:\/\/[a-z0-9._-]+(?::\d{1,5})?$/i;

  const w = window as any;
  const d = document;

  function send(msg: Record<string, unknown>) {
    const st = w[STATE_KEY];
    if (!st || !st.token) return;
    msg.token = st.token;
    if (w.skyrimPlatform && typeof w.skyrimPlatform.sendMessage === 'function') {
      w.skyrimPlatform.sendMessage('fv-npc-studio', JSON.stringify(msg));
    }
  }

  function destroy() {
    const st = w[STATE_KEY];
    if (st && st.onKey) d.removeEventListener('keydown', st.onKey, true);
    if (st && st.onMove) d.removeEventListener('mousemove', st.onMove, true);
    if (st && st.searchTimer) clearTimeout(st.searchTimer);
    if (st && st.cur) st.cur.remove();
    const root = d.getElementById(ROOT_ID);
    if (root) root.remove();
    delete w.__fvStudioSetCursor;
    delete w[STATE_KEY];
  }

  if (!payload || payload.closed) {
    destroy();
    return;
  }

  if (!d.getElementById(STYLE_ID)) {
    const style = d.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      '#' + ROOT_ID + '{position:fixed;top:14px;right:14px;bottom:14px;width:530px;max-width:calc(100vw - 28px);display:flex;flex-direction:column;background:rgba(19,22,27,.965);border:1px solid rgba(206,178,116,.34);border-radius:10px;box-shadow:0 22px 60px rgba(0,0,0,.78),inset 0 1px 0 rgba(255,255,255,.05);color:#e7ecf2;font-family:"Segoe UI",Tahoma,sans-serif;font-size:12px;z-index:2147483000;overflow:hidden;user-select:none;transition:width .15s ease}' +
      '#' + ROOT_ID + '.compact{width:410px}' +
      '#' + ROOT_ID + '.wide{width:610px}' +
      '#' + ROOT_ID + ' *{box-sizing:border-box}' +
      '.fvg-accent{height:3px;background:linear-gradient(90deg,#84cc16 0%,#d6b66f 52%,#5ea1d8 100%);flex-shrink:0}' +
      '.fvg-head{display:flex;align-items:center;gap:10px;padding:9px 12px;background:linear-gradient(180deg,rgba(32,37,46,.98),rgba(22,26,32,.98));border-bottom:1px solid rgba(255,255,255,.08);flex-shrink:0}' +
      '.fvg-head-av{width:34px;height:34px;border-radius:7px;background:#101318;border:1px solid rgba(214,182,111,.42);overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#d6b66f}' +
      '.fvg-head-av img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.fvg-head-meta{flex:1;min-width:0}' +
      '.fvg-head-title{font-size:13px;font-weight:700;color:#f3f6fa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.fvg-head-sub{font-size:10.5px;color:#8e9bad;display:flex;align-items:center;gap:6px;margin-top:1px}' +
      '.fvg-iconbtn{height:28px;padding:0 9px;border-radius:6px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#c7d2e0;cursor:pointer;font-size:11.5px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:4px}' +
      '.fvg-iconbtn:hover{background:rgba(214,182,111,.15);border-color:rgba(214,182,111,.5);color:#fff}' +
      '.fvg-iconbtn.close:hover{background:rgba(220,68,68,.24);border-color:rgba(220,68,68,.6);color:#ffd6d6}' +
      '.fvg-toast{padding:6px 12px;font-size:11.5px;font-weight:600;flex-shrink:0;border-bottom:1px solid rgba(255,255,255,.07)}' +
      '.fvg-toast.ok{background:rgba(36,92,56,.92);color:#d7fae3}' +
      '.fvg-toast.err{background:rgba(128,36,36,.94);color:#ffe0e0}' +
      '.fvg-shell{flex:1;min-height:0;display:flex;overflow:hidden}' +
      '.fvg-rail{width:58px;background:#101318;border-right:1px solid rgba(255,255,255,.08);display:flex;flex-direction:column;padding:6px 4px;gap:3px;overflow-y:auto;flex-shrink:0}' +
      '.fvg-rail::-webkit-scrollbar{width:3px}.fvg-rail::-webkit-scrollbar-thumb{background:rgba(255,255,255,.12);border-radius:3px}' +
      '.fvg-rail-btn{width:100%;padding:6px 2px;border-radius:7px;border:1px solid transparent;background:transparent;color:#8c99ab;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:9.5px;font-weight:600;line-height:1.1;position:relative}' +
      '.fvg-rail-btn:hover{background:rgba(255,255,255,.06);color:#e2e8f0}' +
      '.fvg-rail-btn.active{background:linear-gradient(135deg,rgba(132,204,22,.22),rgba(214,182,111,.20));border-color:rgba(163,230,53,.55);color:#f4fbe4}' +
      '.fvg-rail-btn svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
      '.fvg-rail-sep{height:1px;background:rgba(255,255,255,.07);margin:3px 6px}' +
      '.fvg-main{flex:1;min-width:0;display:flex;flex-direction:column;overflow:hidden;background:#171b21}' +
      '.fvg-toolbar{padding:8px 10px;background:#1c2028;border-bottom:1px solid rgba(255,255,255,.07);display:flex;flex-direction:column;gap:6px;flex-shrink:0}' +
      '.fvg-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}' +
      '.fvg-scroll{flex:1;min-height:0;overflow-y:auto;padding:10px}' +
      '.fvg-scroll::-webkit-scrollbar{width:7px}.fvg-scroll::-webkit-scrollbar-track{background:#12151a}.fvg-scroll::-webkit-scrollbar-thumb{background:rgba(214,182,111,.34);border-radius:4px}' +
      '.fvg-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}' +
      '#' + ROOT_ID + '.compact .fvg-grid{grid-template-columns:repeat(2,minmax(0,1fr))}' +
      '#' + ROOT_ID + '.wide .fvg-grid{grid-template-columns:repeat(4,minmax(0,1fr))}' +
      '.fvg-tile{background:#1e232c;border:1.5px solid rgba(255,255,255,.09);border-radius:8px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;position:relative;transition:border-color .12s,transform .1s,box-shadow .12s}' +
      '.fvg-tile:hover{border-color:rgba(214,182,111,.62);box-shadow:0 4px 14px rgba(0,0,0,.35)}' +
      '.fvg-tile.selected{border-color:#d6b66f;box-shadow:0 0 0 1px rgba(214,182,111,.55),0 6px 18px rgba(0,0,0,.45)}' +
      '.fvg-tile.equipped{border-color:#84cc16;box-shadow:0 0 0 1px rgba(132,204,22,.4)}' +
      '.fvg-tile.deleted{opacity:.72;border-color:rgba(239,68,68,.4)}' +
      '.fvg-thumb{width:100%;aspect-ratio:1/1;background:radial-gradient(circle at 50% 42%,#2a313c 0%,#12161c 100%);position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center}' +
      '.fvg-thumb img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.fvg-fallback{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#7f8ea3;font-size:10px;font-weight:700;padding:8px;text-align:center}' +
      '.fvg-fallback svg{width:34px;height:34px;stroke:#94a3b8;fill:none;stroke-width:1.5;opacity:.75}' +
      '.fvg-tile-cap{padding:5px 6px 6px;background:#161a20;border-top:1px solid rgba(255,255,255,.05)}' +
      '.fvg-tile-name{font-size:11px;font-weight:600;color:#ebf0f7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}' +
      '.fvg-tile-sub{font-size:9.5px;color:#8796aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;margin-top:1px}' +
      '.fvg-check{position:absolute;top:5px;right:5px;width:18px;height:18px;border-radius:50%;background:#65a30d;color:#fff;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.55)}' +
      '.fvg-dot{position:absolute;top:6px;left:6px;width:9px;height:9px;border-radius:50%;border:1.5px solid rgba(0,0,0,.6)}' +
      '.fvg-dot.on{background:#4ade80}.fvg-dot.off{background:#94a3b8}.fvg-dot.del{background:#f87171}' +
      '.fvg-tag{position:absolute;top:5px;left:5px;font-size:9px;font-weight:800;padding:1px 5px;border-radius:4px;background:rgba(15,18,24,.84);color:#c4b5fd;border:1px solid rgba(167,139,250,.45);letter-spacing:.3px}' +
      '.fvg-tag.legacy{color:#fcd34d;border-color:rgba(251,191,36,.45)}' +
      '.fvg-tag.custom{color:#7dd3fc;border-color:rgba(56,189,248,.45)}' +
      '.fvg-add-tile{background:rgba(132,204,22,.05);border:2px dashed rgba(163,230,53,.42);border-radius:8px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:132px;color:#bef264;transition:background .12s,border-color .12s}' +
      '.fvg-add-tile:hover{background:rgba(132,204,22,.14);border-color:#a3e635;color:#ecfccb}' +
      '.fvg-add-plus{width:42px;height:42px;border-radius:50%;background:rgba(132,204,22,.16);border:1.5px solid rgba(163,230,53,.55);display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:300;line-height:1}' +
      '.fvg-footer{padding:9px 10px;background:#13161c;border-top:1px solid rgba(214,182,111,.24);display:flex;flex-direction:column;gap:6px;flex-shrink:0}' +
      '.fvg-btn{padding:5px 9px;border-radius:6px;border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.055);color:#e4ebf4;cursor:pointer;font-size:11px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap}' +
      '.fvg-btn:hover{background:rgba(214,182,111,.17);border-color:rgba(214,182,111,.55);color:#fff}' +
      '.fvg-btn.primary{background:linear-gradient(135deg,#65a30d,#4d7c0f);border-color:rgba(163,230,53,.6);color:#f7fee7}' +
      '.fvg-btn.primary:hover{background:linear-gradient(135deg,#84cc16,#65a30d)}' +
      '.fvg-btn.gold{background:linear-gradient(135deg,rgba(214,182,111,.28),rgba(176,142,74,.22));border-color:rgba(214,182,111,.65);color:#fdf3dc}' +
      '.fvg-btn.danger{background:rgba(153,27,27,.45);border-color:rgba(248,113,113,.5);color:#fecaca}' +
      '.fvg-btn.danger:hover{background:rgba(185,28,28,.65)}' +
      '.fvg-btn.active{background:rgba(132,204,22,.22);border-color:#a3e635;color:#ecfccb}' +
      '.fvg-btn:disabled{opacity:.42;cursor:default}' +
      '.fvg-input{flex:1;min-width:90px;padding:5px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.15);background:#0f1217;color:#f1f5f9;font-size:11.5px;outline:none}' +
      '.fvg-input:focus{border-color:#a3e635}' +
      '.fvg-pills{display:flex;gap:4px;flex-wrap:wrap}' +
      '.fvg-pill{padding:4px 9px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#9fb0c4;cursor:pointer;font-size:10.5px;font-weight:600}' +
      '.fvg-pill:hover{color:#fff;border-color:rgba(255,255,255,.28)}' +
      '.fvg-pill.active{background:rgba(132,204,22,.22);border-color:#84cc16;color:#ecfccb}' +
      '.fvg-worn-strip{display:flex;gap:5px;flex-wrap:wrap;padding:5px 7px;background:#12151b;border:1px solid rgba(255,255,255,.07);border-radius:6px;max-height:58px;overflow-y:auto}' +
      '.fvg-worn-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:999px;background:rgba(132,204,22,.14);border:1px solid rgba(132,204,22,.4);color:#dcfce7;font-size:10.5px;cursor:pointer}' +
      '.fvg-worn-chip:hover{background:rgba(220,38,38,.25);border-color:rgba(248,113,113,.6);color:#fee2e2}' +
      '.fvg-card{background:#1d222b;border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:10px;margin-bottom:8px}' +
      '.fvg-card-title{font-size:11px;font-weight:700;color:#d6b66f;margin-bottom:7px;letter-spacing:.3px}' +
      '.fvg-anim-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}' +
      '.fvg-anim-card{background:#1d222b;border:1.5px solid rgba(255,255,255,.09);border-radius:8px;padding:8px;cursor:pointer;display:flex;flex-direction:column;gap:5px}' +
      '.fvg-anim-card:hover{border-color:rgba(214,182,111,.6)}' +
      '.fvg-anim-card.active{border-color:#84cc16;background:rgba(132,204,22,.11)}' +
      '.fvg-badge{font-size:9.5px;font-weight:700;padding:1px 6px;border-radius:999px;display:inline-block}' +
      '.fvg-badge.loop{background:rgba(56,189,248,.16);color:#7dd3fc;border:1px solid rgba(56,189,248,.35)}' +
      '.fvg-badge.once{background:rgba(251,191,36,.15);color:#fcd34d;border:1px solid rgba(251,191,36,.35)}' +
      '.fvg-list-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;background:#1d222b;border:1px solid rgba(255,255,255,.08);border-radius:7px;margin-bottom:6px}' +
      '.fvg-list-row.active{border-color:#84cc16;background:rgba(132,204,22,.1)}' +
      '.fvg-muted{color:#8b9bb0;font-size:11px}' +
      '.fvg-del-banner{padding:8px 10px;border-radius:7px;background:rgba(127,29,29,.45);border:1px solid rgba(248,113,113,.48);color:#fee2e2;display:flex;align-items:center;justify-content:space-between;gap:8px}' +
      '.fvg-chk{display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:11.5px;color:#dbe4ef}';
    (d.head || d.body).appendChild(style);
  }

  let st = w[STATE_KEY];
  if (!st) {
    st = {
      token: '',
      section: 'npcs', // npcs | face | head | body | hands | feet | accessory | weapons | bag | outfits | anim | dialogue
      weaponHand: 'weapon-right',
      npcFilter: 'active', // active | trash
      npcSearch: '',
      animCat: 'all',
      drawerSize: 'normal', // compact | normal | wide
      createOpen: false,
      createTemplate: 'studio-custom',
      createName: '',
      createCopyEquip: true,
      renameDraft: '',
      renameNpcId: '',
      renameServerName: '',
      presetNameDraft: '',
      outfitPresetNameDraft: '',
      catalogQueryDraft: '',
      scrolls: {} as Record<string, number>,
      lastToastSeq: -1,
      toast: null as { kind: string; text: string } | null,
      searchTimer: null as any,
      payload: null as any,
      cur: null as HTMLElement | null,
      onKey: null as any,
      onMove: null as any,
    };
    st.onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' || ev.key === 'F8' || ev.key === 'F4' || ev.key === 'F3') {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
        send({ op: 'close' });
      }
    };
    d.addEventListener('keydown', st.onKey, true);
    w[STATE_KEY] = st;
  }

  w.__fvStudioSetCursor = (show: boolean) => {
    if (!show) {
      if (st.cur) { st.cur.remove(); st.cur = null; }
      if (st.onMove) { d.removeEventListener('mousemove', st.onMove, true); st.onMove = null; }
      return;
    }
    if (!st.cur) {
      const c = d.createElement('div');
      c.style.cssText = 'position:fixed;left:0;top:0;width:16px;height:16px;pointer-events:none;z-index:2147483647;transform:translate(-2px,-2px)';
      const dot = d.createElement('div');
      dot.style.cssText = 'width:11px;height:11px;border-radius:50%;background:#d6b66f;border:2px solid #0b0e14;box-shadow:0 0 8px rgba(214,182,111,.9)';
      c.appendChild(dot);
      d.body.appendChild(c);
      st.cur = c;
      st.onMove = (e: MouseEvent) => { if (st.cur) { st.cur.style.left = e.clientX + 'px'; st.cur.style.top = e.clientY + 'px'; } };
      d.addEventListener('mousemove', st.onMove, true);
    }
  };

  st.token = String(payload.token || '');
  st.payload = payload;
  if (payload.toast && payload.toast.seq !== st.lastToastSeq) {
    st.lastToastSeq = payload.toast.seq;
    st.toast = payload.toast;
  }

  function resolveThumbUrl(rel: unknown): string | null {
    if (typeof rel !== 'string' || !THUMB_PATH_RE.test(rel)) return null;
    try {
      const loc = w.location;
      if (loc && (loc.protocol === 'http:' || loc.protocol === 'https:') && ORIGIN_RE.test(loc.origin || '')) {
        return loc.origin + rel;
      }
    } catch {}
    const orig = st.payload && typeof st.payload.thumbOrigin === 'string' ? st.payload.thumbOrigin : '';
    if (ORIGIN_RE.test(orig)) return orig + rel;
    return rel;
  }

  function el(tag: string, cls?: string, text?: string): HTMLElement {
    const n = d.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function svgIcon(paths: string[]): Element {
    if (typeof d.createElementNS !== 'function') {
      const fallback = d.createElement('span');
      fallback.textContent = '•';
      return fallback;
    }
    const s = d.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    for (let i = 0; i < paths.length; i++) {
      const p = d.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', paths[i]!);
      s.appendChild(p);
    }
    return s;
  }

  const ICONS: Record<string, string[]> = {
    npcs: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 7a4 4 0 1 0 0 .01', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
    face: ['M12 2a7 7 0 0 0-7 7c0 4 3 8 7 11 4-3 7-7 7-11a7 7 0 0 0-7-7z', 'M9 10h.01', 'M15 10h.01', 'M9.5 14a3.5 3.5 0 0 0 5 0'],
    head: ['M4 15a8 8 0 0 1 16 0v3H4v-3z', 'M12 3v4', 'M7 15h10'],
    body: ['M6 4l3-2h6l3 2 3 4-3 2-1-2v12H7V8L6 10 3 8l3-4z'],
    hands: ['M7 11V6a1 1 0 0 1 2 0v4', 'M9 10V5a1 1 0 0 1 2 0v5', 'M11 10V6a1 1 0 0 1 2 0v4', 'M13 10V7a1 1 0 0 1 2 0v6l1-1a1.5 1.5 0 0 1 2 2l-4 5H8l-2-5v-3a1 1 0 0 1 1-1z'],
    feet: ['M7 4h5v8l6 3v4H6v-5l1-10z'],
    accessory: ['M12 3l4 4-4 4-4-4 4-4z', 'M12 11a5 5 0 1 0 0 10 5 5 0 0 0 0-10z'],
    weapons: ['M14.5 17.5L3 6V3h3l11.5 11.5', 'M13 19l6-6', 'M16 16l4 4', 'M19 21l2-2'],
    bag: ['M5 9h14l-1 11H6L5 9z', 'M9 9V6a3 3 0 0 1 6 0v3'],
    outfits: ['M12 3l8 4-8 4-8-4 8-4z', 'M4 12l8 4 8-4', 'M4 17l8 4 8-4'],
    anim: ['M12 4a2 2 0 1 0 0 .01', 'M9 9h6l2 4', 'M12 9v6l-3 5', 'M12 15l3 5'],
    dialogue: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
  };

  function makeFallbackBox(iconKey: string, label: string): HTMLElement {
    const fb = el('div', 'fvg-fallback');
    fb.appendChild(svgIcon(ICONS[iconKey] ?? ICONS.body!));
    fb.appendChild(el('span', '', label));
    return fb;
  }

  function makeThumbBox(thumbRel: unknown, iconKey: string, fallbackLabel: string): HTMLElement {
    const box = el('div', 'fvg-thumb');
    const url = resolveThumbUrl(thumbRel);
    if (url) {
      const img = d.createElement('img') as HTMLImageElement;
      img.src = url;
      img.alt = fallbackLabel;
      img.onerror = () => {
        img.remove();
        box.appendChild(makeFallbackBox(iconKey, fallbackLabel));
      };
      box.appendChild(img);
    } else {
      box.appendChild(makeFallbackBox(iconKey, fallbackLabel));
    }
    return box;
  }

  function slotLabel(slot: string): string {
    const map: Record<string, string> = {
      head: 'หมวก', body: 'ชุด/เกราะ', hands: 'มือ', feet: 'เท้า',
      accessory: 'ประดับ', 'weapon-right': 'มือขวา', 'weapon-left': 'มือซ้าย/โล่',
    };
    return map[slot] || slot;
  }

  function slotIconKey(slot: string): string {
    if (slot === 'weapon-right' || slot === 'weapon-left') return 'weapons';
    return ICONS[slot] ? slot : 'body';
  }

  function switchSection(sec: string) {
    if (st.searchTimer) { clearTimeout(st.searchTimer); st.searchTimer = null; }
    st.section = sec;
    st.createOpen = false;
    const equipSlots: Record<string, string> = {
      head: 'head', body: 'body', hands: 'hands', feet: 'feet', accessory: 'accessory',
    };
    if (equipSlots[sec]) {
      st.catalogQueryDraft = '';
      send({ op: 'searchCatalog', query: '', slot: equipSlots[sec], offset: 0 });
    } else if (sec === 'weapons') {
      st.catalogQueryDraft = '';
      send({ op: 'searchCatalog', query: '', slot: st.weaponHand, offset: 0 });
    }
    render();
  }

  function captureScrolls(container: HTMLElement | null) {
    if (!container) return;
    if (typeof container.querySelectorAll === 'function') {
      const nodes = container.querySelectorAll('[data-scroll-key]');
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i] as HTMLElement;
        const k = n.getAttribute('data-scroll-key');
        if (k) st.scrolls[k] = n.scrollTop;
      }
    } else {
      const stack: any[] = [container];
      while (stack.length) {
        const cur = stack.shift();
        const k = cur && cur.attributes && typeof cur.attributes.get === 'function' ? cur.attributes.get('data-scroll-key') : null;
        if (k) st.scrolls[k] = cur.scrollTop || 0;
        if (cur && Array.isArray(cur.children)) stack.push(...cur.children);
      }
    }
  }

  function restoreScrolls(container: HTMLElement) {
    const apply = () => {
      if (typeof container.querySelectorAll === 'function') {
        const nodes = container.querySelectorAll('[data-scroll-key]');
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i] as HTMLElement;
          const k = n.getAttribute('data-scroll-key');
          if (k && typeof st.scrolls[k] === 'number') n.scrollTop = st.scrolls[k]!;
        }
      } else {
        const stack: any[] = [container];
        while (stack.length) {
          const cur = stack.shift();
          const k = cur && cur.attributes && typeof cur.attributes.get === 'function' ? cur.attributes.get('data-scroll-key') : null;
          if (k && typeof st.scrolls[k] === 'number') cur.scrollTop = st.scrolls[k]!;
          if (cur && Array.isArray(cur.children)) stack.push(...cur.children);
        }
      }
    };
    apply();
    if (typeof w.requestAnimationFrame === 'function') {
      w.requestAnimationFrame(apply);
    }
  }

  function bindScrollKey(node: HTMLElement, key: string) {
    node.setAttribute('data-scroll-key', key);
    if (typeof node.addEventListener === 'function') {
      node.addEventListener('scroll', () => { st.scrolls[key] = node.scrollTop; });
    }
  }

  function render() {
    const p = st.payload;
    if (!p) return;

    const existingRoot = d.getElementById(ROOT_ID);
    captureScrolls(existingRoot);
    let activeFocusKey = '';
    let activeSelStart: number | null = null;
    let activeSelEnd: number | null = null;
    try {
      const ae = (d as any).activeElement;
      if (ae && typeof ae.getAttribute === 'function') {
        activeFocusKey = ae.getAttribute('data-focus-key') || '';
        if (typeof ae.selectionStart === 'number') activeSelStart = ae.selectionStart;
        if (typeof ae.selectionEnd === 'number') activeSelEnd = ae.selectionEnd;
      }
    } catch {}

    const npcs: any[] = Array.isArray(p.npcs) ? p.npcs : [];
    const selected = npcs.find(n => n.id === p.selectedId) || null;
    if (selected && (st.renameNpcId !== selected.id || st.renameServerName !== (selected.name || ''))) {
      st.renameNpcId = selected.id;
      st.renameServerName = selected.name || '';
      st.renameDraft = selected.name || '';
    }

    const activeNpcs = npcs.filter(n => !n.deleted);
    const trashNpcs = npcs.filter(n => n.deleted);

    const root = el('div', st.drawerSize === 'compact' ? 'compact' : (st.drawerSize === 'wide' ? 'wide' : ''));
    root.id = ROOT_ID;
    root.appendChild(el('div', 'fvg-accent'));

    // --- HEADER BAR ---
    const head = el('div', 'fvg-head');
    const av = el('div', 'fvg-head-av');
    const headUrl = selected ? resolveThumbUrl(selected.portraitUrl) : null;
    if (headUrl) {
      const himg = d.createElement('img') as HTMLImageElement;
      himg.src = headUrl;
      himg.alt = selected.name || 'NPC';
      himg.onerror = () => { himg.remove(); av.textContent = 'NPC'; };
      av.appendChild(himg);
    } else {
      av.textContent = selected ? (selected.name || 'N').slice(0, 2).toUpperCase() : 'FV';
    }
    head.appendChild(av);

    const hmeta = el('div', 'fvg-head-meta');
    hmeta.appendChild(el('div', 'fvg-head-title', selected ? selected.name : 'Frostveil Live NPC Studio'));
    const subStatus = selected
      ? (selected.deleted ? 'อยู่ในถังขยะ (กู้คืนได้)' : (selected.enabled ? 'แสดงผลในโลก 3D' : 'ปิดแสดงผลชั่วคราว'))
      : 'ยังไม่ได้เลือก NPC';
    hmeta.appendChild(el('div', 'fvg-head-sub', `NPC ${activeNpcs.length}/${p.maxNpcs || 256} • ${subStatus}`));
    head.appendChild(hmeta);

    const sizeBtn = el('button', 'fvg-iconbtn', st.drawerSize === 'compact' ? 'ขยาย' : (st.drawerSize === 'normal' ? 'กว้าง' : 'ย่อ'));
    sizeBtn.onclick = () => {
      st.drawerSize = st.drawerSize === 'normal' ? 'wide' : (st.drawerSize === 'wide' ? 'compact' : 'normal');
      render();
    };
    head.appendChild(sizeBtn);

    const closeBtn = el('button', 'fvg-iconbtn close', '✕');
    closeBtn.onclick = () => send({ op: 'close' });
    head.appendChild(closeBtn);
    root.appendChild(head);

    if (st.toast && st.toast.text) {
      root.appendChild(el('div', 'fvg-toast ' + (st.toast.kind === 'err' ? 'err' : 'ok'), st.toast.text));
    }
    // Always surface a 1-click Restore banner when a deleted NPC is selected even while viewing other tabs!
    if (selected && selected.deleted && st.section !== 'npcs') {
      const topDel = el('div', 'fvg-del-banner');
      topDel.style.cssText = 'border-radius:0;border-left:none;border-right:none;border-top:none';
      topDel.appendChild(el('span', '', `"${selected.name}" ถูกลบอยู่ (อ่านอย่างเดียว)`));
      const rBtn = el('button', 'fvg-btn primary', 'กู้คืน NPC ตัวนี้');
      rBtn.setAttribute('data-action', 'restore-npc');
      rBtn.onclick = () => send({ op: 'restoreNpc', npcId: selected.id });
      topDel.appendChild(rBtn);
      root.appendChild(topDel);
    }

    // --- SHELL: LEFT ICON RAIL + MAIN GALLERY ---
    const shell = el('div', 'fvg-shell');

    const rail = el('div', 'fvg-rail');
    bindScrollKey(rail, 'rail');
    const railItems: Array<{ id: string; label: string; sepAfter?: boolean }> = [
      { id: 'npcs', label: 'NPCs' },
      { id: 'face', label: 'หน้าตา', sepAfter: true },
      { id: 'head', label: 'หมวก' },
      { id: 'body', label: 'ชุด' },
      { id: 'hands', label: 'มือ' },
      { id: 'feet', label: 'เท้า' },
      { id: 'accessory', label: 'ประดับ' },
      { id: 'weapons', label: 'อาวุธ' },
      { id: 'bag', label: 'กระเป๋า' },
      { id: 'outfits', label: 'ชุดเซ็ต', sepAfter: true },
      { id: 'anim', label: 'ท่าทาง' },
      { id: 'dialogue', label: 'สนทนา' },
    ];
    for (let i = 0; i < railItems.length; i++) {
      const item = railItems[i]!;
      const btn = el('button', 'fvg-rail-btn' + (st.section === item.id ? ' active' : ''));
      btn.setAttribute('data-rail-id', item.id);
      btn.appendChild(svgIcon(ICONS[item.id] ?? ICONS.body!));
      btn.appendChild(el('span', '', item.label));
      btn.onclick = () => switchSection(item.id);
      rail.appendChild(btn);
      if (item.sepAfter) rail.appendChild(el('div', 'fvg-rail-sep'));
    }
    shell.appendChild(rail);

    const main = el('div', 'fvg-main');

    // Helper: Build equipped lookup map for green check badges
    const wornList: any[] = selected?.equipment?.items || [];
    const wornMap = new Map<string, any>();
    for (let i = 0; i < wornList.length; i++) {
      const it = wornList[i];
      if (it && it.desc) wornMap.set(String(it.desc).toLowerCase() + ':' + (it.wornLeft ? 'L' : 'R'), it);
    }

    // ==================== SECTION 1: NPCS SMART GALLERY ====================
    if (st.section === 'npcs') {
      if (st.createOpen) {
        const tb = el('div', 'fvg-toolbar');
        const r1 = el('div', 'fvg-row');
        const backBtn = el('button', 'fvg-btn', '← กลับไปหน้ารวม NPC');
        backBtn.onclick = () => { st.createOpen = false; render(); };
        r1.appendChild(backBtn);
        r1.appendChild(el('span', 'fvg-muted', 'เลือกแม่แบบเพื่อสร้าง NPC ตรงหน้าคุณ'));
        tb.appendChild(r1);

        const r2 = el('div', 'fvg-row');
        const nameIn = el('input', 'fvg-input') as HTMLInputElement;
        nameIn.setAttribute('data-focus-key', 'create-name');
        nameIn.placeholder = 'ตั้งชื่อ NPC (เว้นว่างใช้ชื่อแม่แบบ)';
        nameIn.value = st.createName;
        nameIn.oninput = () => { st.createName = nameIn.value; };
        r2.appendChild(nameIn);
        const createBtn = el('button', 'fvg-btn primary', '+ สร้าง NPC เลย');
        createBtn.onclick = () => {
          send({
            op: 'createNpc',
            template: st.createTemplate,
            name: st.createName.trim(),
            copyEquipment: st.createCopyEquip,
          });
          st.createName = '';
          st.createOpen = false;
        };
        r2.appendChild(createBtn);
        tb.appendChild(r2);

        const r3 = el('div', 'fvg-row');
        const chkWrap = el('label', 'fvg-chk');
        const chk = d.createElement('input') as HTMLInputElement;
        chk.type = 'checkbox';
        chk.checked = st.createCopyEquip;
        chk.onchange = () => { st.createCopyEquip = chk.checked; };
        chkWrap.appendChild(chk);
        const wornCount = typeof p.liveWornCount === 'number' ? p.liveWornCount : 0;
        chkWrap.appendChild(el('span', '', `สวมชุดที่ฉันใส่อยู่ตอนนี้ (${wornCount} ชิ้น)`));
        r3.appendChild(chkWrap);
        tb.appendChild(r3);
        main.appendChild(tb);

        const sc = el('div', 'fvg-scroll');
        bindScrollKey(sc, 'create-tpl');
        const grid = el('div', 'fvg-grid');
        const tpls: any[] = Array.isArray(p.templates) ? p.templates : [];
        for (let i = 0; i < tpls.length; i++) {
          const t = tpls[i];
          const chosen = st.createTemplate === t.id;
          const tile = el('div', 'fvg-tile' + (chosen ? ' selected' : ''));
          tile.setAttribute('data-template-id', t.id);
          const thumb = makeThumbBox(t.thumbUrl, 'face', t.displayName);
          if (t.supportsAppearance) thumb.appendChild(el('span', 'fvg-tag custom', 'RaceMenu'));
          if (chosen) thumb.appendChild(el('span', 'fvg-check', '✓'));
          tile.appendChild(thumb);
          const cap = el('div', 'fvg-tile-cap');
          cap.appendChild(el('div', 'fvg-tile-name', t.displayName));
          cap.appendChild(el('div', 'fvg-tile-sub', t.supportsAppearance ? 'โคลนหน้าจากตัวฉัน' : t.category));
          tile.appendChild(cap);
          tile.onclick = () => { st.createTemplate = t.id; render(); };
          grid.appendChild(tile);
        }
        sc.appendChild(grid);
        main.appendChild(sc);
      } else {
        // Active / Trash filter + search bar
        const tb = el('div', 'fvg-toolbar');
        const r1 = el('div', 'fvg-row');
        const pills = el('div', 'fvg-pills');
        const pActive = el('button', 'fvg-pill' + (st.npcFilter === 'active' ? ' active' : ''), `ใช้งานอยู่ (${activeNpcs.length})`);
        pActive.onclick = () => { st.npcFilter = 'active'; render(); };
        const pTrash = el('button', 'fvg-pill' + (st.npcFilter === 'trash' ? ' active' : ''), `ถังขยะ (${trashNpcs.length})`);
        pTrash.onclick = () => { st.npcFilter = 'trash'; render(); };
        pills.appendChild(pActive);
        pills.appendChild(pTrash);
        r1.appendChild(pills);

        const sIn = el('input', 'fvg-input') as HTMLInputElement;
        sIn.setAttribute('data-focus-key', 'npc-search');
        sIn.placeholder = 'ค้นหาชื่อ NPC...';
        sIn.value = st.npcSearch;
        sIn.oninput = () => { st.npcSearch = sIn.value; render(); };
        r1.appendChild(sIn);
        tb.appendChild(r1);
        main.appendChild(tb);

        const sc = el('div', 'fvg-scroll');
        bindScrollKey(sc, 'npcs-' + st.npcFilter);
        const grid = el('div', 'fvg-grid');
        grid.setAttribute('data-gallery', 'npcs');

        const q = st.npcSearch.trim().toLowerCase();
        const visibleNpcs = (st.npcFilter === 'trash' ? trashNpcs : activeNpcs).filter(n =>
          !q || String(n.name || '').toLowerCase().includes(q) || String(n.template || '').toLowerCase().includes(q),
        );

        for (let i = 0; i < visibleNpcs.length; i++) {
          const n = visibleNpcs[i];
          const isSel = selected && selected.id === n.id;
          const tile = el('div', 'fvg-tile' + (isSel ? ' selected' : '') + (n.deleted ? ' deleted' : ''));
          tile.setAttribute('data-npc-id', n.id);
          const thumb = makeThumbBox(n.portraitUrl, 'face', n.name);
          thumb.appendChild(el('span', 'fvg-dot ' + (n.deleted ? 'del' : (n.enabled ? 'on' : 'off'))));
          if (n.isLegacy) thumb.appendChild(el('span', 'fvg-tag legacy', 'Clerk หลัก'));
          else if (n.supportsAppearance) thumb.appendChild(el('span', 'fvg-tag custom', 'Custom'));
          if (isSel) thumb.appendChild(el('span', 'fvg-check', '✓'));
          tile.appendChild(thumb);

          const cap = el('div', 'fvg-tile-cap');
          cap.appendChild(el('div', 'fvg-tile-name', n.name));
          const eqCount = n.equipment && Array.isArray(n.equipment.items) ? n.equipment.items.length : 0;
          cap.appendChild(el('div', 'fvg-tile-sub', n.deleted ? 'ถูกลบ (คลิกกู้คืน)' : (eqCount > 0 ? `ชุด ${eqCount} ชิ้น` : n.template)));
          tile.appendChild(cap);
          tile.onclick = () => send({ op: 'select', npcId: n.id });
          grid.appendChild(tile);
        }

        // Square "+" Add NPC tile directly to the right of the latest NPC!
        if (st.npcFilter === 'active') {
          const addTile = el('button', 'fvg-add-tile');
          addTile.setAttribute('data-action', 'open-create-npc');
          addTile.appendChild(el('div', 'fvg-add-plus', '+'));
          addTile.appendChild(el('div', '', 'สร้าง NPC ใหม่'));
          addTile.onclick = () => { st.createOpen = true; render(); };
          grid.appendChild(addTile);
        }

        sc.appendChild(grid);
        if (st.npcFilter === 'trash' && visibleNpcs.length === 0) {
          sc.appendChild(el('div', 'fvg-muted', 'ไม่มี NPC ในถังขยะ — NPC ที่ถูกลบด้วย /npc delete หรือปุ่มลบจะมาอยู่ที่นี่เพื่อกู้คืนได้'));
        }
        main.appendChild(sc);

        // Compact Selected NPC Footer (ALWAYS checks deleted FIRST before isLegacy!)
        if (selected) {
          const ft = el('div', 'fvg-footer');
          if (selected.deleted) {
            const ban = el('div', 'fvg-del-banner');
            ban.appendChild(el('span', '', `"${selected.name}" ถูกลบอยู่ — กู้คืนได้โดยชื่อและชุดเดิมไม่หาย`));
            const restBtn = el('button', 'fvg-btn primary', 'กู้คืน NPC ตัวนี้');
            restBtn.setAttribute('data-action', 'restore-npc');
            restBtn.onclick = () => {
              st.npcFilter = 'active';
              send({ op: 'restoreNpc', npcId: selected.id });
            };
            ban.appendChild(restBtn);
            ft.appendChild(ban);
          } else {
            const rnRow = el('div', 'fvg-row');
            const rnIn = el('input', 'fvg-input') as HTMLInputElement;
            rnIn.setAttribute('data-focus-key', 'npc-rename');
            rnIn.value = st.renameDraft;
            rnIn.placeholder = 'ชื่อ NPC';
            rnIn.oninput = () => { st.renameDraft = rnIn.value; };
            rnRow.appendChild(rnIn);
            const rnSave = el('button', 'fvg-btn gold', 'เปลี่ยนชื่อ');
            rnSave.onclick = () => send({ op: 'rename', npcId: selected.id, name: st.renameDraft });
            rnRow.appendChild(rnSave);
            ft.appendChild(rnRow);

            const posRow = el('div', 'fvg-row');
            const bFace = el('button', 'fvg-btn gold', 'หันมาหาฉัน');
            bFace.onclick = () => send({ op: 'faceMe', npcId: selected.id });
            posRow.appendChild(bFace);
            for (const deg of [-90, -30, 30, 90]) {
              const rb = el('button', 'fvg-btn', (deg > 0 ? '+' : '') + deg + '°');
              rb.onclick = () => send({ op: 'rotateDelta', npcId: selected.id, degrees: deg });
              posRow.appendChild(rb);
            }
            const bMove = el('button', 'fvg-btn', 'ย้ายมาตรงนี้');
            bMove.onclick = () => send({ op: 'moveHere', npcId: selected.id });
            posRow.appendChild(bMove);
            ft.appendChild(posRow);

            const lifeRow = el('div', 'fvg-row');
            const bVis = el('button', 'fvg-btn', selected.enabled ? 'ซ่อนชั่วคราว' : 'เปิดแสดงผล');
            bVis.onclick = () => send({ op: 'setEnabled', npcId: selected.id, enabled: !selected.enabled });
            lifeRow.appendChild(bVis);
            const isPassive = selected.policy?.combat !== 'COMBAT_ENABLED';
            const bCmb = el('button', 'fvg-btn', isPassive ? 'Passive (อมตะ)' : 'Combat (สู้ได้)');
            bCmb.onclick = () => send({ op: 'setCombat', npcId: selected.id, combat: isPassive ? 'COMBAT_ENABLED' : 'PASSIVE_PROTECTED' });
            lifeRow.appendChild(bCmb);
            if (selected.isLegacy) {
              const bReset = el('button', 'fvg-btn', 'รีเซ็ต Clerk เดิม');
              bReset.onclick = () => send({ op: 'resetLegacy', npcId: selected.id });
              lifeRow.appendChild(bReset);
            } else {
              const bDel = el('button', 'fvg-btn danger', 'ลบ NPC');
              bDel.setAttribute('data-action', 'delete-npc');
              bDel.onclick = () => send({ op: 'deleteNpc', npcId: selected.id });
              lifeRow.appendChild(bDel);
            }
            ft.appendChild(lifeRow);
          }
          main.appendChild(ft);
        }
      }
    }

    // ==================== SECTION 2: FACE / RACEMENU / APPEARANCE PRESETS ====================
    else if (st.section === 'face') {
      const sc = el('div', 'fvg-scroll');
      bindScrollKey(sc, 'face');
      if (!selected) {
        sc.appendChild(el('div', 'fvg-muted', 'กรุณาเลือก NPC จากแท็บ NPCs ก่อน'));
      } else {
        const card = el('div', 'fvg-card');
        card.appendChild(el('div', 'fvg-card-title', 'รูปลักษณ์ & RaceMenu'));
        const top = el('div', 'fvg-row');
        const bigAv = el('div', 'fvg-head-av');
        bigAv.style.cssText = 'width:76px;height:76px;border-radius:10px';
        const burl = resolveThumbUrl(selected.portraitUrl);
        if (burl) {
          const bi = d.createElement('img') as HTMLImageElement;
          bi.src = burl;
          bi.alt = selected.name;
          bi.onerror = () => { bi.remove(); bigAv.textContent = '3D'; };
          bigAv.appendChild(bi);
        } else {
          bigAv.textContent = '3D';
        }
        top.appendChild(bigAv);

        const info = el('div', '');
        info.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:5px';
        if (selected.supportsAppearance) {
          const sum = selected.appearanceSummary;
          info.appendChild(el('div', '', sum ? `${sum.isFemale ? 'หญิง' : 'ชาย'} • น้ำหนัก ${Math.round(sum.weight || 50)} • แหล่ง: ${sum.source}` : 'Custom Character (0x7)'));
          const bRace = el('button', 'fvg-btn gold', 'เปิด RaceMenu แต่งตัวละครฉัน');
          bRace.onclick = () => send({ op: 'openRaceMenu' });
          info.appendChild(bRace);
          const bClone = el('button', 'fvg-btn primary', 'โคลนหน้าตา/ทรงผมจากตัวฉันใส่ NPC');
          bClone.onclick = () => send({ op: 'cloneMyAppearance', npcId: selected.id });
          info.appendChild(bClone);
        } else {
          info.appendChild(el('div', 'fvg-muted', 'NPC นี้ใช้ Vanilla Template (ใบหน้าคงที่ตามแม่แบบ) — สร้าง NPC แบบ Custom Character (RaceMenu) หากต้องการปรับใบหน้าและทรงผมอิสระ'));
        }
        top.appendChild(info);
        card.appendChild(top);
        sc.appendChild(card);

        if (selected.supportsAppearance) {
          const pCard = el('div', 'fvg-card');
          pCard.appendChild(el('div', 'fvg-card-title', 'Appearance Presets (บันทึก/สลับใบหน้าได้ทันที)'));
          const saveRow = el('div', 'fvg-row');
          const pIn = el('input', 'fvg-input') as HTMLInputElement;
          pIn.setAttribute('data-focus-key', 'preset-name');
          pIn.placeholder = 'ตั้งชื่อ Preset หน้าตา...';
          pIn.value = st.presetNameDraft;
          pIn.oninput = () => { st.presetNameDraft = pIn.value; };
          saveRow.appendChild(pIn);
          const bSave = el('button', 'fvg-btn primary', 'บันทึกหน้า NPC');
          bSave.onclick = () => {
            if (!st.presetNameDraft.trim()) return;
            send({ op: 'saveAppearancePreset', name: st.presetNameDraft.trim(), fromNpcId: selected.id });
            st.presetNameDraft = '';
          };
          saveRow.appendChild(bSave);
          pCard.appendChild(saveRow);

          const aps: any[] = p.presets?.appearancePresets || [];
          const listWrap = el('div', '');
          listWrap.style.cssText = 'margin-top:8px';
          if (!aps.length) {
            listWrap.appendChild(el('div', 'fvg-muted', 'ยังไม่มี Appearance Preset ที่บันทึกไว้'));
          } else {
            for (let i = 0; i < aps.length; i++) {
              const ap = aps[i];
              const row = el('div', 'fvg-list-row');
              const meta = el('div', '');
              meta.appendChild(el('div', '', ap.name));
              meta.appendChild(el('div', 'fvg-muted', `${ap.isFemale ? 'หญิง' : 'ชาย'} • น้ำหนัก ${Math.round(ap.weight || 50)}`));
              row.appendChild(meta);
              const acts = el('div', 'fvg-row');
              const bUse = el('button', 'fvg-btn primary', 'ใช้งาน');
              bUse.onclick = () => send({ op: 'applyAppearancePreset', npcId: selected.id, presetId: ap.id });
              const bDel = el('button', 'fvg-btn danger', 'ลบ');
              bDel.onclick = () => send({ op: 'deleteAppearancePreset', presetId: ap.id });
              acts.appendChild(bUse);
              acts.appendChild(bDel);
              row.appendChild(acts);
              listWrap.appendChild(row);
            }
          }
          pCard.appendChild(listWrap);
          sc.appendChild(pCard);
        }
      }
      main.appendChild(sc);
    }

    // ==================== SECTION 3: 3D MODEL EQUIPMENT & WEAPONS GALLERIES ====================
    else if (['head', 'body', 'hands', 'feet', 'accessory', 'weapons', 'bag'].includes(st.section)) {
      const isBag = st.section === 'bag';
      const activeSlot = st.section === 'weapons' ? st.weaponHand : (isBag ? '' : st.section);

      const tb = el('div', 'fvg-toolbar');
      if (selected) {
        const actRow = el('div', 'fvg-row');
        const bCopy = el('button', 'fvg-btn primary', `คัดลอกชุดจากตัวฉัน (${typeof p.liveWornCount === 'number' ? p.liveWornCount : 0})`);
        bCopy.onclick = () => send({ op: 'copyMyEquipment', npcId: selected.id });
        actRow.appendChild(bCopy);

        const bStrip = el('button', 'fvg-btn', 'ถอดทั้งหมด');
        bStrip.onclick = () => send({ op: 'stripEquipment', npcId: selected.id });
        actRow.appendChild(bStrip);

        if (!selected.supportsAppearance) {
          const bClr = el('button', 'fvg-btn', 'คืนชุดแม่แบบ');
          bClr.onclick = () => send({ op: 'clearEquipment', npcId: selected.id });
          actRow.appendChild(bClr);
        }
        if (isBag) {
          const bRef = el('button', 'fvg-btn gold', 'รีเฟรชกระเป๋า');
          bRef.onclick = () => send({ op: 'refreshAdminBag' });
          actRow.appendChild(bRef);
        }
        tb.appendChild(actRow);

        // Worn strip (removable chips)
        if (wornList.length > 0) {
          const strip = el('div', 'fvg-worn-strip');
          for (let i = 0; i < wornList.length; i++) {
            const it = wornList[i];
            const chip = el('button', 'fvg-worn-chip', `${slotLabel(it.slot)}: ${it.name} ×`);
            chip.onclick = () => send({ op: 'unequipItem', npcId: selected.id, desc: it.desc, wornLeft: !!it.wornLeft });
            strip.appendChild(chip);
          }
          tb.appendChild(strip);
        }
      }

      if (!isBag) {
        const filterRow = el('div', 'fvg-row');
        if (st.section === 'weapons') {
          const hPills = el('div', 'fvg-pills');
          const bR = el('button', 'fvg-pill' + (st.weaponHand === 'weapon-right' ? ' active' : ''), 'มือขวา');
          bR.onclick = () => {
            if (st.searchTimer) { clearTimeout(st.searchTimer); st.searchTimer = null; }
            st.weaponHand = 'weapon-right';
            send({ op: 'searchCatalog', query: st.catalogQueryDraft, slot: 'weapon-right', offset: 0 });
          };
          const bL = el('button', 'fvg-pill' + (st.weaponHand === 'weapon-left' ? ' active' : ''), 'มือซ้าย/โล่');
          bL.onclick = () => {
            if (st.searchTimer) { clearTimeout(st.searchTimer); st.searchTimer = null; }
            st.weaponHand = 'weapon-left';
            send({ op: 'searchCatalog', query: st.catalogQueryDraft, slot: 'weapon-left', offset: 0 });
          };
          hPills.appendChild(bR);
          hPills.appendChild(bL);
          filterRow.appendChild(hPills);
        }

        const originCur = p.catalog?.origin || 'all';
        const modCnt = p.catalog?.modCount || 0;
        if (modCnt > 0) {
          const oPills = el('div', 'fvg-pills');
          for (const [oid, olabel] of [['all', 'ทั้งหมด'], ['vanilla', 'Vanilla'], ['mod', `Mod (${modCnt})`]] as const) {
            const ob = el('button', 'fvg-pill' + (originCur === oid ? ' active' : ''), olabel);
            ob.onclick = () => {
              if (st.searchTimer) { clearTimeout(st.searchTimer); st.searchTimer = null; }
              send({ op: 'searchCatalog', query: st.catalogQueryDraft, slot: activeSlot, origin: oid, offset: 0 });
            };
            oPills.appendChild(ob);
          }
          filterRow.appendChild(oPills);
        }

        const qIn = el('input', 'fvg-input') as HTMLInputElement;
        qIn.setAttribute('data-focus-key', 'catalog-search');
        qIn.placeholder = `ค้นหา${slotLabel(activeSlot)}...`;
        qIn.value = st.catalogQueryDraft;
        qIn.oninput = () => {
          st.catalogQueryDraft = qIn.value;
          if (st.searchTimer) clearTimeout(st.searchTimer);
          st.searchTimer = setTimeout(() => {
            send({ op: 'searchCatalog', query: st.catalogQueryDraft, slot: activeSlot, offset: 0 });
          }, 180);
        };
        filterRow.appendChild(qIn);
        tb.appendChild(filterRow);
      }
      main.appendChild(tb);

      const sc = el('div', 'fvg-scroll');
      bindScrollKey(sc, 'items-' + st.section + '-' + (activeSlot || 'bag'));

      if (!selected) {
        sc.appendChild(el('div', 'fvg-muted', 'กรุณาเลือก NPC จากแท็บ NPCs ก่อนสวมใส่ชุดหรืออาวุธ'));
      } else {
        const items: any[] = isBag ? (p.adminBag || []) : (p.catalog?.items || []);
        if (!items.length) {
          sc.appendChild(el('div', 'fvg-muted', isBag ? 'ไม่พบชุดหรืออาวุธในกระเป๋าของคุณ (กดรีเฟรชหลังเก็บของ)' : 'ไม่พบไอเท็มที่ตรงกับคำค้นหา'));
        } else {
          const grid = el('div', 'fvg-grid');
          grid.setAttribute('data-gallery', 'items');
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const isLeft = activeSlot === 'weapon-left' || it.slot === 'weapon-left';
            const wornKey = String(it.desc).toLowerCase() + ':' + (it.recordType === 'WEAP' && isLeft ? 'L' : 'R');
            const isEquipped = wornMap.has(wornKey);

            const tile = el('div', 'fvg-tile' + (isEquipped ? ' equipped' : ''));
            tile.setAttribute('data-item-desc', it.desc);
            const thumb = makeThumbBox(it.thumbUrl, slotIconKey(it.slot), slotLabel(it.slot));
            if (it.isMod) thumb.appendChild(el('span', 'fvg-tag', 'MOD'));
            if (isEquipped) thumb.appendChild(el('span', 'fvg-check', '✓'));
            tile.appendChild(thumb);

            const cap = el('div', 'fvg-tile-cap');
            cap.appendChild(el('div', 'fvg-tile-name', it.name));
            cap.appendChild(el('div', 'fvg-tile-sub', it.category || slotLabel(it.slot)));
            tile.appendChild(cap);

            tile.onclick = () => {
              if (isEquipped) {
                send({ op: 'unequipItem', npcId: selected.id, desc: it.desc, wornLeft: it.recordType === 'WEAP' && isLeft });
              } else {
                send({
                  op: 'equipItem',
                  npcId: selected.id,
                  desc: it.desc,
                  name: it.name,
                  slot: activeSlot || it.slot,
                  wornLeft: it.recordType === 'WEAP' && isLeft,
                });
              }
            };
            grid.appendChild(tile);
          }
          sc.appendChild(grid);

          // Pagination bar when catalog has more than 1 page
          if (!isBag && (p.catalog?.total || 0) > 48) {
            const pgRow = el('div', 'fvg-row');
            pgRow.style.cssText = 'justify-content:center;margin-top:10px';
            const off = p.catalog.offset || 0;
            const prev = el('button', 'fvg-btn', '◀ ก่อนหน้า');
            (prev as HTMLButtonElement).disabled = off <= 0;
            prev.onclick = () => send({ op: 'searchCatalog', query: st.catalogQueryDraft, slot: activeSlot, offset: Math.max(0, off - 48) });
            const next = el('button', 'fvg-btn', 'ถัดไป ▶');
            (next as HTMLButtonElement).disabled = off + 48 >= p.catalog.total;
            next.onclick = () => send({ op: 'searchCatalog', query: st.catalogQueryDraft, slot: activeSlot, offset: off + 48 });
            pgRow.appendChild(prev);
            pgRow.appendChild(el('span', 'fvg-muted', `${off + 1}-${Math.min(off + 48, p.catalog.total)} / ${p.catalog.total}`));
            pgRow.appendChild(next);
            sc.appendChild(pgRow);
          }
        }
      }
      main.appendChild(sc);
    }

    // ==================== SECTION 4: OUTFIT PRESETS ====================
    else if (st.section === 'outfits') {
      const sc = el('div', 'fvg-scroll');
      bindScrollKey(sc, 'outfits');
      const card = el('div', 'fvg-card');
      card.appendChild(el('div', 'fvg-card-title', 'บันทึกชุดปัจจุบันของ NPC เป็น Outfit Preset'));
      const row = el('div', 'fvg-row');
      const oIn = el('input', 'fvg-input') as HTMLInputElement;
      oIn.setAttribute('data-focus-key', 'outfit-preset-name');
      oIn.placeholder = 'ตั้งชื่อชุดเซ็ต เช่น ชุดพ่อค้าเมืองไวท์รัน...';
      oIn.value = st.outfitPresetNameDraft;
      oIn.oninput = () => { st.outfitPresetNameDraft = oIn.value; };
      row.appendChild(oIn);
      const bSave = el('button', 'fvg-btn primary', 'บันทึกชุดเซ็ต');
      (bSave as HTMLButtonElement).disabled = !selected || !wornList.length;
      bSave.onclick = () => {
        if (!selected || !st.outfitPresetNameDraft.trim()) return;
        send({ op: 'saveOutfitPreset', npcId: selected.id, name: st.outfitPresetNameDraft.trim() });
        st.outfitPresetNameDraft = '';
      };
      row.appendChild(bSave);
      card.appendChild(row);
      sc.appendChild(card);

      const ops: any[] = p.presets?.outfitPresets || [];
      if (!ops.length) {
        sc.appendChild(el('div', 'fvg-muted', 'ยังไม่มี Outfit Preset ที่บันทึกไว้'));
      } else {
        for (let i = 0; i < ops.length; i++) {
          const opItem = ops[i];
          const r = el('div', 'fvg-list-row');
          const left = el('div', '');
          left.appendChild(el('div', '', opItem.name));
          left.appendChild(el('div', 'fvg-muted', `${opItem.itemCount || 0} ชิ้นส่วน`));
          r.appendChild(left);
          const acts = el('div', 'fvg-row');
          const bApply = el('button', 'fvg-btn primary', 'สวมใส่');
          (bApply as HTMLButtonElement).disabled = !selected;
          bApply.onclick = () => selected && send({ op: 'applyOutfitPreset', npcId: selected.id, presetId: opItem.id });
          const bDel = el('button', 'fvg-btn danger', 'ลบ');
          bDel.onclick = () => send({ op: 'deleteOutfitPreset', presetId: opItem.id });
          acts.appendChild(bApply);
          acts.appendChild(bDel);
          r.appendChild(acts);
          sc.appendChild(r);
        }
      }
      main.appendChild(sc);
    }

    // ==================== SECTION 5: ANIMATIONS (ZERO SCROLL JUMP!) ====================
    else if (st.section === 'anim') {
      const tb = el('div', 'fvg-toolbar');
      const cats: Array<[string, string]> = [
        ['all', 'ทั้งหมด'], ['idle', 'ท่ายืน/นั่ง'], ['work', 'งาน'], ['music', 'ดนตรี'], ['social', 'ทักทาย'], ['guard', 'ยาม'],
      ];
      const catRow = el('div', 'fvg-row');
      const pills = el('div', 'fvg-pills');
      for (const [cid, clabel] of cats) {
        const pb = el('button', 'fvg-pill' + (st.animCat === cid ? ' active' : ''), clabel);
        pb.onclick = () => { st.animCat = cid; render(); };
        pills.appendChild(pb);
      }
      catRow.appendChild(pills);
      if (selected) {
        const bReset = el('button', 'fvg-btn gold', 'คืนท่ายืนปกติ');
        bReset.onclick = () => send({ op: 'applyAnimation', npcId: selected.id, animationId: 'default' });
        catRow.appendChild(bReset);
      }
      tb.appendChild(catRow);
      main.appendChild(tb);

      const sc = el('div', 'fvg-scroll');
      bindScrollKey(sc, 'anim-gallery');
      if (!selected) {
        sc.appendChild(el('div', 'fvg-muted', 'กรุณาเลือก NPC จากแท็บ NPCs ก่อนเลือกท่าทาง'));
      } else {
        const anims: any[] = (p.animations || []).filter((a: any) => a.id !== 'default' && (st.animCat === 'all' || a.category === st.animCat));
        const curAnimId = selected.animation?.id || 'default';
        const grid = el('div', 'fvg-anim-grid');
        for (let i = 0; i < anims.length; i++) {
          const a = anims[i];
          const active = curAnimId === a.id;
          const card = el('div', 'fvg-anim-card' + (active ? ' active' : ''));
          card.setAttribute('data-anim-id', a.id);

          const top = el('div', 'fvg-row');
          top.style.cssText = 'justify-content:space-between';
          top.appendChild(el('span', 'fvg-badge ' + (a.loop ? 'loop' : 'once'), a.loop ? 'วนลูป' : 'ท่าเดี่ยว'));
          if (active) top.appendChild(el('span', 'fvg-badge loop', 'กำลังใช้'));
          card.appendChild(top);

          card.appendChild(el('div', '', a.labelTh || a.label));
          card.appendChild(el('div', 'fvg-muted', a.label));

          const bRow = el('div', 'fvg-row');
          const bPrev = el('button', 'fvg-btn', 'พรีวิว');
          bPrev.onclick = (ev: Event) => {
            ev.stopPropagation();
            send({ op: 'previewAnimation', npcId: selected.id, animationId: a.id });
          };
          const bSave = el('button', 'fvg-btn primary', 'ตั้งถาวร');
          bSave.onclick = (ev: Event) => {
            ev.stopPropagation();
            send({ op: 'applyAnimation', npcId: selected.id, animationId: a.id });
          };
          bRow.appendChild(bPrev);
          bRow.appendChild(bSave);
          card.appendChild(bRow);

          card.onclick = () => send({ op: 'previewAnimation', npcId: selected.id, animationId: a.id });
          grid.appendChild(card);
        }
        sc.appendChild(grid);
      }
      main.appendChild(sc);
    }

    // ==================== SECTION 6: DIALOGUE BLUEPRINTS ====================
    else if (st.section === 'dialogue') {
      const sc = el('div', 'fvg-scroll');
      bindScrollKey(sc, 'dialogue');
      if (!selected) {
        sc.appendChild(el('div', 'fvg-muted', 'กรุณาเลือก NPC จากแท็บ NPCs ก่อนผูกบทสนทนา'));
      } else {
        const info = el('div', 'fvg-card');
        info.appendChild(el('div', 'fvg-card-title', 'บทสนทนาที่ผูกอยู่ (Blueprint Integration)'));
        const curG = selected.dialogueGraphId || 'ยังไม่ได้ผูกบทสนทนา';
        info.appendChild(el('div', '', 'ปัจจุบัน: ' + curG));
        if (selected.dialogueGraphId) {
          const bUn = el('button', 'fvg-btn danger', selected.isLegacy ? 'คืนค่า Courier Clerk เดิม' : 'ถอดบทสนทนาออก');
          bUn.style.cssText = 'margin-top:8px';
          bUn.onclick = () => send({ op: 'unbindDialogue', npcId: selected.id });
          info.appendChild(bUn);
        }
        sc.appendChild(info);

        const dlgs: any[] = p.dialogues || [];
        if (!dlgs.length) {
          sc.appendChild(el('div', 'fvg-muted', 'ยังไม่มี Blueprint ที่เผยแพร่แล้ว — ใช้คำสั่ง /editor เพื่อสร้างใน Web Blueprint Studio'));
        } else {
          for (let i = 0; i < dlgs.length; i++) {
            const g = dlgs[i];
            const bound = selected.dialogueGraphId === g.id;
            const r = el('div', 'fvg-list-row' + (bound ? ' active' : ''));
            r.appendChild(el('div', '', `${g.id} (v${g.version})`));
            const bBind = el('button', bound ? 'fvg-btn' : 'fvg-btn primary', bound ? 'ผูกอยู่แล้ว' : 'ผูกบทสนทนา');
            (bBind as HTMLButtonElement).disabled = bound;
            bBind.onclick = () => send({ op: 'bindDialogue', npcId: selected.id, graphId: g.id });
            r.appendChild(bBind);
            sc.appendChild(r);
          }
        }
      }
      main.appendChild(sc);
    }

    shell.appendChild(main);
    root.appendChild(shell);

    if (existingRoot) existingRoot.remove();
    d.body.appendChild(root);
    restoreScrolls(root);
    if (activeFocusKey && /^[a-z0-9-]+$/i.test(activeFocusKey) && typeof root.querySelector === 'function') {
      try {
        const refocused = root.querySelector('[data-focus-key="' + activeFocusKey + '"]') as HTMLInputElement | null;
        if (refocused && typeof refocused.focus === 'function') {
          refocused.focus();
          if (activeSelStart !== null && typeof refocused.setSelectionRange === 'function') {
            refocused.setSelectionRange(activeSelStart, activeSelEnd ?? activeSelStart);
          }
        }
      } catch {}
    }
  }

  render();
}
