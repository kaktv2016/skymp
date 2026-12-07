/**
 * Self-contained CEF Browser renderer for Frostveil In-Game Live NPC Studio.
 * Serialized via Function.prototype.toString() into SkyMP's built-in browser.
 * SECURITY: Never uses innerHTML or eval; all user/server text enters via textContent.
 */
export function npcStudioBrowser(payload: any) {
  const w = window as any;
  const ROOT_ID = 'fv-npc-studio';
  const prevRoot = document.getElementById(ROOT_ID);
  const prevScroll = prevRoot ? (prevRoot.querySelector('.fv-studio-body') as HTMLElement | null)?.scrollTop ?? 0 : 0;

  if (payload?.closed) {
    if (prevRoot) prevRoot.remove();
    if (w.__fvStudioKey) {
      document.removeEventListener('keydown', w.__fvStudioKey, true);
      delete w.__fvStudioKey;
    }
    if (w.__fvStudioCursorMove) {
      document.removeEventListener('mousemove', w.__fvStudioCursorMove, true);
      delete w.__fvStudioCursorMove;
    }
    delete w.__fvStudioSetCursor;
    return;
  }

  if (!w.__fvNpcStudioState) {
    w.__fvNpcStudioState = {
      tab: 'npcs',
      outfitSub: 'catalog',
      animCat: 'all',
      npcFilter: '',
      createOpen: false,
      createTemplate: 'studio-custom',
      createName: '',
      createCopyEquip: true,
      renameDraft: '',
      renameForId: '',
      appPresetName: '',
      outfitPresetName: '',
      catalogQuery: '',
      catalogSlot: '',
      customCursor: false,
      lastSeq: -1,
      pendingUntil: 0,
    };
  }
  const st = w.__fvNpcStudioState;
  const seq = typeof payload.seq === 'number' ? payload.seq : -1;
  if (seq !== st.lastSeq) {
    st.lastSeq = seq;
    st.pendingUntil = 0;
    if (payload.catalog && typeof payload.catalog.query === 'string') {
      st.catalogQuery = payload.catalog.query;
    }
    if (payload.catalog && typeof payload.catalog.slot === 'string') {
      st.catalogSlot = payload.catalog.slot;
    }
  }
  const npcs: any[] = Array.isArray(payload.npcs) ? payload.npcs : [];
  const selected = npcs.find((n: any) => n.id === payload.selectedId) || null;
  if (selected && st.renameForId !== selected.id) {
    st.renameForId = selected.id;
    st.renameDraft = selected.name || '';
  }

  function send(msg: Record<string, unknown>) {
    const now = Date.now();
    if (msg.op !== 'close' && msg.op !== 'searchCatalog' && msg.op !== 'select') {
      if (st.pendingUntil > now) return;
      st.pendingUntil = now + 3000;
    }
    const out = msg.op === 'close' ? { op: 'close', token: payload.token } : { ...msg, token: payload.token };
    w.skyrimPlatform.sendMessage('fv-npc-studio', JSON.stringify(out));
  }

  function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function btn(text: string, cls: string, onClick: () => void, disabled = false): HTMLButtonElement {
    const b = el('button', cls, text);
    b.type = 'button';
    b.disabled = disabled;
    b.onclick = onClick;
    return b;
  }

  if (prevRoot) prevRoot.remove();
  if (w.__fvStudioCursorMove) {
    document.removeEventListener('mousemove', w.__fvStudioCursorMove, true);
    delete w.__fvStudioCursorMove;
  }

  const root = el('aside', 'fv-studio');
  root.id = ROOT_ID;
  root.setAttribute('aria-label', 'Frostveil Live NPC Studio');

  const style = el('style');
  style.textContent =
    '#fv-npc-studio{position:fixed;top:16px;right:16px;bottom:16px;width:436px;max-width:46vw;display:flex;flex-direction:column;' +
    'background:linear-gradient(180deg,rgba(14,22,29,.94),rgba(10,16,22,.92));border:1px solid rgba(198,162,92,.58);' +
    'border-radius:10px;box-shadow:0 20px 48px rgba(0,0,0,.68);color:#e9eff4;z-index:12500;font:13px/1.42 "Segoe UI",Tahoma,sans-serif;pointer-events:auto;overflow:hidden}' +
    '#fv-npc-studio *{box-sizing:border-box}' +
    '#fv-npc-studio.fv-cursor,#fv-npc-studio.fv-cursor *{cursor:none!important}' +
    '#fv-npc-studio .fv-head{padding:12px 14px 10px;background:rgba(20,31,40,.92);border-bottom:1px solid rgba(133,163,184,.22);display:flex;align-items:center;justify-content:space-between;gap:8px}' +
    '#fv-npc-studio .fv-kicker{font-size:10px;letter-spacing:.12em;color:#d6b16a;text-transform:uppercase;display:block}' +
    '#fv-npc-studio .fv-title{font-size:16px;font-weight:700;color:#f6f0dc;margin:1px 0 0}' +
    '#fv-npc-studio .fv-badges{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}' +
    '#fv-npc-studio .fv-badge{font-size:10px;padding:2px 7px;border-radius:999px;background:rgba(82,115,138,.28);border:1px solid rgba(145,180,204,.35);color:#cbe2f2}' +
    '#fv-npc-studio .fv-badge-gold{background:rgba(204,160,72,.2);border-color:rgba(222,181,96,.55);color:#ffe4a3}' +
    '#fv-npc-studio .fv-badge-warn{background:rgba(196,86,74,.22);border-color:rgba(232,120,108,.55);color:#ffc5be}' +
    '#fv-npc-studio .fv-preview-bar{padding:8px 12px;background:rgba(15,24,32,.88);border-bottom:1px solid rgba(133,163,184,.18);display:flex;flex-wrap:wrap;gap:5px;align-items:center}' +
    '#fv-npc-studio .fv-tabs{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;padding:8px 10px;background:rgba(11,18,24,.92);border-bottom:1px solid rgba(133,163,184,.18)}' +
    '#fv-npc-studio .fv-tab{padding:6px 4px;border-radius:999px;border:1px solid rgba(133,163,184,.22);background:rgba(24,36,46,.7);color:#b7cbd8;font-size:12px;font-weight:600;cursor:pointer;transition:all .12s}' +
    '#fv-npc-studio .fv-tab:hover{border-color:rgba(214,177,106,.6);color:#fff2cf}' +
    '#fv-npc-studio .fv-tab.is-active{background:linear-gradient(180deg,#3d5261,#293a46);border-color:#d8b36a;color:#fff4d6;box-shadow:0 0 10px rgba(216,179,106,.22)}' +
    '#fv-npc-studio .fv-studio-body{flex:1;overflow-y:auto;padding:12px 13px 16px;display:flex;flex-direction:column;gap:10px}' +
    '#fv-npc-studio .fv-card{background:rgba(19,30,39,.78);border:1px solid rgba(133,163,184,.2);border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:8px}' +
    '#fv-npc-studio .fv-card-title{font-size:12px;font-weight:700;color:#e6cf98;letter-spacing:.04em;display:flex;justify-content:space-between;align-items:center}' +
    '#fv-npc-studio .fv-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}' +
    '#fv-npc-studio .fv-btn{padding:6px 10px;border-radius:6px;border:1px solid rgba(145,176,198,.32);background:rgba(31,46,58,.9);color:#e7f0f5;font:inherit;font-size:12px;cursor:pointer;transition:background .12s,border-color .12s}' +
    '#fv-npc-studio .fv-btn:hover:not(:disabled){background:#334c5e;border-color:#dfc07c}' +
    '#fv-npc-studio .fv-btn:disabled{opacity:.45;cursor:not-allowed}' +
    '#fv-npc-studio .fv-btn-primary{background:linear-gradient(180deg,#a88038,#7d5c24);border-color:#e4c37b;color:#fff8e6;font-weight:600}' +
    '#fv-npc-studio .fv-btn-primary:hover:not(:disabled){background:linear-gradient(180deg,#be9243,#916c2b)}' +
    '#fv-npc-studio .fv-btn-danger{background:rgba(130,42,42,.82);border-color:rgba(226,118,118,.55);color:#ffe4e1}' +
    '#fv-npc-studio .fv-btn-pill{padding:4px 9px;border-radius:999px;font-size:11px}' +
    '#fv-npc-studio .fv-btn-pill.is-active{background:#344c5c;border-color:#e0be74;color:#fff4d2}' +
    '#fv-npc-studio .fv-input,#fv-npc-studio .fv-select{flex:1;min-width:0;padding:6px 8px;border-radius:6px;border:1px solid rgba(145,176,198,.32);background:rgba(9,15,20,.92);color:#eef4f8;font:inherit;font-size:12px}' +
    '#fv-npc-studio .fv-list{display:flex;flex-direction:column;gap:5px;max-height:250px;overflow-y:auto}' +
    '#fv-npc-studio .fv-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:6px;border:1px solid rgba(133,163,184,.18);background:rgba(15,24,31,.82);text-align:left;color:#e7eff4}' +
    '#fv-npc-studio .fv-item.is-selected{border-color:#dfc07c;background:rgba(52,72,86,.86)}' +
    '#fv-npc-studio .fv-item-meta{font-size:11px;color:#9eb7c7;display:block}' +
    '#fv-npc-studio .fv-muted{font-size:11px;color:#9ab1c0;margin:0}' +
    '#fv-npc-studio .fv-toast{padding:7px 12px;font-size:12px;border-top:1px solid rgba(133,163,184,.2);background:rgba(23,44,37,.92);color:#cef5dc}' +
    '#fv-npc-studio .fv-toast.is-err{background:rgba(76,26,26,.94);color:#ffd4d0}' +
    '#fv-npc-studio .fv-check{display:flex;align-items:center;gap:6px;font-size:12px;color:#d0dfe8;cursor:pointer}';
  root.appendChild(style);

  // Fallback SVG cursor if native Frostveil cursor isn't active
  const cursor = el('div');
  cursor.style.cssText = 'display:none;position:fixed;width:28px;height:36px;z-index:13500;pointer-events:none;filter:drop-shadow(0 2px 2px #000c)';
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36">' +
    '<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#fff6d0"/><stop offset=".5" stop-color="#edc777"/><stop offset="1" stop-color="#b47b32"/></linearGradient></defs>' +
    '<path d="M1 1L24 21L14 22L10 32Z" fill="url(#g)" stroke="#21180c" stroke-width="2"/></svg>';
  cursor.style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  root.appendChild(cursor);
  let customCursor = !!st.customCursor;
  if (customCursor) root.classList.toggle('fv-cursor', true);
  w.__fvStudioSetCursor = (enabled: boolean) => {
    st.customCursor = enabled;
    customCursor = enabled;
    root.classList.toggle('fv-cursor', enabled);
    if (!enabled) cursor.style.display = 'none';
  };
  w.__fvStudioCursorMove = (e: MouseEvent) => {
    if (!customCursor) return;
    cursor.style.display = 'block';
    cursor.style.left = e.clientX - 1 + 'px';
    cursor.style.top = e.clientY - 1 + 'px';
  };
  document.addEventListener('mousemove', w.__fvStudioCursorMove, true);

  // Header
  const head = el('header', 'fv-head');
  const headLeft = el('div');
  headLeft.appendChild(el('span', 'fv-kicker', `FROSTVEIL · LIVE NPC STUDIO (${npcs.length}/${payload.maxNpcs ?? 256})`));
  headLeft.appendChild(el('div', 'fv-title', selected ? selected.name : 'ยังไม่ได้เลือก NPC'));
  if (selected) {
    const badges = el('div', 'fv-badges');
    badges.appendChild(el('span', selected.supportsAppearance ? 'fv-badge fv-badge-gold' : 'fv-badge', selected.supportsAppearance ? 'Custom 3D (RaceMenu)' : selected.isLegacy ? 'Legacy Clerk · Protected' : selected.template));
    badges.appendChild(el('span', selected.deleted ? 'fv-badge fv-badge-warn' : 'fv-badge', selected.deleted ? 'Deleted' : selected.enabled ? 'Active' : 'Disabled'));
    if (selected.dialogueGraphId) badges.appendChild(el('span', 'fv-badge', 'Dialogue: ' + selected.dialogueGraphId));
    headLeft.appendChild(badges);
  }
  head.appendChild(headLeft);
  head.appendChild(btn('ปิด (F8)', 'fv-btn', () => send({ op: 'close' })));
  root.appendChild(head);

  // Live 3D Preview Bar (always visible so admin can rotate/position NPC from any tab)
  const previewBar = el('div', 'fv-preview-bar');
  const noNpc = !selected || selected.deleted;
  previewBar.appendChild(btn('หันมาหาฉัน', 'fv-btn fv-btn-pill fv-btn-primary', () => send({ op: 'faceMe', npcId: selected.id }), noNpc));
  previewBar.appendChild(btn('-90°', 'fv-btn fv-btn-pill', () => send({ op: 'rotateDelta', npcId: selected.id, degrees: -90 }), noNpc));
  previewBar.appendChild(btn('-30°', 'fv-btn fv-btn-pill', () => send({ op: 'rotateDelta', npcId: selected.id, degrees: -30 }), noNpc));
  previewBar.appendChild(btn('+30°', 'fv-btn fv-btn-pill', () => send({ op: 'rotateDelta', npcId: selected.id, degrees: 30 }), noNpc));
  previewBar.appendChild(btn('+90°', 'fv-btn fv-btn-pill', () => send({ op: 'rotateDelta', npcId: selected.id, degrees: 90 }), noNpc));
  previewBar.appendChild(btn('ย้ายมาตรงนี้', 'fv-btn fv-btn-pill', () => send({ op: 'moveHere', npcId: selected.id }), noNpc));
  root.appendChild(previewBar);

  // 5 Segmented Tabs
  const tabsBar = el('nav', 'fv-tabs');
  const tabDefs: [string, string][] = [
    ['npcs', 'NPCs'],
    ['appearance', 'หน้าตา'],
    ['outfit', 'ชุด/อาวุธ'],
    ['anim', 'ท่าทาง'],
    ['dialogue', 'บทสนทนา'],
  ];
  for (const [id, label] of tabDefs) {
    const b = btn(label, 'fv-tab' + (st.tab === id ? ' is-active' : ''), () => {
      st.tab = id;
      npcStudioBrowser(payload);
    });
    b.setAttribute('aria-pressed', String(st.tab === id));
    tabsBar.appendChild(b);
  }
  root.appendChild(tabsBar);

  const body = el('div', 'fv-studio-body');

  // --- TAB 1: NPCs ---
  if (st.tab === 'npcs') {
    const createCard = el('section', 'fv-card');
    const cHead = el('div', 'fv-card-title');
    cHead.appendChild(el('span', '', 'สร้าง NPC ใหม่ (เกิดตรงหน้าคุณ)'));
    cHead.appendChild(btn(st.createOpen ? 'ซ่อน' : '+ สร้างใหม่', 'fv-btn fv-btn-pill fv-btn-primary', () => {
      st.createOpen = !st.createOpen;
      npcStudioBrowser(payload);
    }));
    createCard.appendChild(cHead);
    if (st.createOpen) {
      createCard.appendChild(el('p', 'fv-muted', 'เลือกแม่แบบ NPC (คลิกเลือกโดยตรง):'));
      const tplList = el('div', 'fv-list');
      const tplItems: any[] = Array.isArray(payload.templates) ? payload.templates : [];
      if (tplItems.length && !tplItems.some((t: any) => t.id === st.createTemplate)) {
        st.createTemplate = tplItems[0].id;
      }
      for (const t of tplItems) {
        const picked = st.createTemplate === t.id;
        const row = el('div', 'fv-item' + (picked ? ' is-selected' : ''));
        const left = el('div');
        left.appendChild(el('strong', '', t.displayName));
        left.appendChild(el('span', 'fv-item-meta', t.supportsAppearance ? 'Custom 3D · โคลนหน้าตา RaceMenu ได้' : `Vanilla · ${t.category}`));
        row.appendChild(left);
        row.appendChild(btn(picked ? 'เลือกอยู่' : 'เลือก', 'fv-btn fv-btn-pill' + (picked ? ' fv-btn-primary' : ''), () => {
          st.createTemplate = t.id;
          npcStudioBrowser(payload);
        }));
        tplList.appendChild(row);
      }
      createCard.appendChild(tplList);

      const nameIn = el('input', 'fv-input');
      nameIn.placeholder = 'ชื่อ NPC (เว้นว่างใช้ชื่อแม่แบบ)';
      nameIn.maxLength = 64;
      nameIn.value = st.createName;
      nameIn.oninput = () => { st.createName = nameIn.value; };
      createCard.appendChild(nameIn);

      const copyLabel = el('label', 'fv-check');
      const copyBox = el('input');
      copyBox.type = 'checkbox';
      copyBox.checked = st.createCopyEquip;
      copyBox.onchange = () => { st.createCopyEquip = copyBox.checked; };
      copyLabel.appendChild(copyBox);
      copyLabel.appendChild(el('span', '', 'สวมชุดเดียวกับที่ตัวละครฉันใส่อยู่ทันที'));
      createCard.appendChild(copyLabel);

      const actRow = el('div', 'fv-row');
      actRow.appendChild(btn('ยืนยันสร้าง NPC ตรงหน้านี้', 'fv-btn fv-btn-primary', () => {
        st.createOpen = false;
        send({ op: 'createNpc', template: st.createTemplate, name: st.createName.trim(), copyEquipment: st.createCopyEquip });
        st.createName = '';
      }));
      actRow.appendChild(btn('เปิด RaceMenu แต่งหน้าก่อน', 'fv-btn', () => send({ op: 'openRaceMenu' })));
      createCard.appendChild(actRow);
    }
    body.appendChild(createCard);

    if (selected) {
      const metaCard = el('section', 'fv-card');
      metaCard.appendChild(el('div', 'fv-card-title', 'ตั้งค่า NPC ที่เลือก'));
      const renameRow = el('div', 'fv-row');
      const renameIn = el('input', 'fv-input');
      renameIn.maxLength = 64;
      renameIn.value = st.renameDraft;
      renameIn.oninput = () => { st.renameDraft = renameIn.value; };
      renameRow.appendChild(renameIn);
      renameRow.appendChild(btn('บันทึกชื่อ', 'fv-btn fv-btn-primary', () => send({ op: 'rename', npcId: selected.id, name: st.renameDraft })));
      metaCard.appendChild(renameRow);

      const ctrlRow = el('div', 'fv-row');
      if (!selected.deleted) {
        ctrlRow.appendChild(btn(selected.enabled ? 'ปิดชั่วคราว (Disable)' : 'เปิดใช้งาน (Enable)', 'fv-btn', () => send({ op: 'setEnabled', npcId: selected.id, enabled: !selected.enabled })));
        const nextCombat = selected.policy?.combat === 'COMBAT_ENABLED' ? 'PASSIVE_PROTECTED' : 'COMBAT_ENABLED';
        ctrlRow.appendChild(btn(selected.policy?.combat === 'COMBAT_ENABLED' ? 'โหมด: ต่อสู้ได้' : 'โหมด: Passive อมตะ', 'fv-btn', () => send({ op: 'setCombat', npcId: selected.id, combat: nextCombat })));
      }
      if (selected.isLegacy) {
        ctrlRow.appendChild(btn('Reset to Default', 'fv-btn fv-btn-danger', () => send({ op: 'resetLegacy', npcId: selected.id })));
      } else if (selected.deleted) {
        ctrlRow.appendChild(btn('กู้คืน (Restore)', 'fv-btn fv-btn-primary', () => send({ op: 'restoreNpc', npcId: selected.id })));
      } else {
        ctrlRow.appendChild(btn('ลบ NPC', 'fv-btn fv-btn-danger', () => send({ op: 'deleteNpc', npcId: selected.id })));
      }
      metaCard.appendChild(ctrlRow);
      metaCard.appendChild(el('p', 'fv-muted', `UUID: ${selected.id} · Yaw ${Math.round(selected.location?.rot?.[2] ?? 0)}° · ${selected.location?.cell ?? ''}`));
      body.appendChild(metaCard);
    }

    const listCard = el('section', 'fv-card');
    listCard.appendChild(el('div', 'fv-card-title', `รายชื่อ NPC ทั้งหมด (${npcs.length})`));
    const searchIn = el('input', 'fv-input');
    searchIn.placeholder = 'ค้นหาชื่อหรือประเภท NPC...';
    searchIn.value = st.npcFilter;
    listCard.appendChild(searchIn);

    const listBox = el('div', 'fv-list');
    const emptyMsg = el('p', 'fv-muted', 'ยังไม่มี NPC ที่ตรงกับคำค้นหา');
    const npcRows: { row: HTMLElement; hay: string }[] = [];
    for (const n of npcs) {
      const row = el('div', 'fv-item' + (selected?.id === n.id ? ' is-selected' : ''));
      const left = el('div');
      left.appendChild(el('strong', '', n.name));
      left.appendChild(el('span', 'fv-item-meta', `${n.template} · ${n.deleted ? 'Deleted' : n.enabled ? 'Active' : 'Disabled'}${n.equipment?.items?.length ? ` · ชุด ${n.equipment.items.length} ชิ้น` : ''}`));
      row.appendChild(left);
      row.appendChild(btn(selected?.id === n.id ? 'กำลังเลือก' : 'เลือก', 'fv-btn fv-btn-pill', () => send({ op: 'select', npcId: n.id }), selected?.id === n.id));
      listBox.appendChild(row);
      npcRows.push({ row, hay: (n.name + ' ' + n.template).toLowerCase() });
    }
    listBox.appendChild(emptyMsg);
    function applyNpcFilter() {
      const q = st.npcFilter.trim().toLowerCase();
      let visibleCount = 0;
      for (const entry of npcRows) {
        const match = !q || entry.hay.includes(q);
        entry.row.style.display = match ? '' : 'none';
        if (match) visibleCount++;
      }
      emptyMsg.style.display = visibleCount === 0 ? '' : 'none';
    }
    searchIn.oninput = () => { st.npcFilter = searchIn.value; applyNpcFilter(); };
    applyNpcFilter();
    listCard.appendChild(listBox);
    body.appendChild(listCard);
  }

  // --- TAB 2: APPEARANCE ---
  if (st.tab === 'appearance') {
    const appCard = el('section', 'fv-card');
    appCard.appendChild(el('div', 'fv-card-title', 'รูปลักษณ์และหน้าตา (RaceMenu Clone)'));
    if (!selected) {
      appCard.appendChild(el('p', 'fv-muted', 'กรุณาเลือก NPC จากแท็บ NPCs ก่อน หรือกดเปิด RaceMenu เพื่อแต่งหน้าตัวละครแอดมินก่อนโคลน'));
      appCard.appendChild(btn('เปิด RaceMenu แต่งหน้าตัวฉัน', 'fv-btn fv-btn-primary', () => send({ op: 'openRaceMenu' })));
    } else if (!selected.supportsAppearance) {
      appCard.appendChild(el('p', 'fv-muted', `NPC "${selected.name}" ใช้แม่แบบ Vanilla (${selected.template}) ซึ่งคงหน้าตาจาก Skyrim.esm (แต่เปลี่ยนชุดและท่าทางได้เต็มที่)`));
      const cloneName = (String(selected.name || 'NPC').slice(0, 54).trim() || 'NPC') + ' (Custom)';
      const row = el('div', 'fv-row');
      row.appendChild(btn('สร้าง NPC ใหม่แบบ Custom (โคลนหน้าตาฉัน)', 'fv-btn fv-btn-primary', () => send({ op: 'createNpc', template: 'studio-custom', name: cloneName, copyEquipment: true })));
      row.appendChild(btn('เปิด RaceMenu แต่งหน้าตัวฉัน', 'fv-btn', () => send({ op: 'openRaceMenu' })));
      appCard.appendChild(row);
    } else {
      appCard.appendChild(el('p', 'fv-muted', 'ขั้นตอน: กด "เปิด RaceMenu" แต่งหน้า/ทรงผม -> ปิด RaceMenu -> กด F8 แล้วกดปุ่ม Clone ด้านล่างเพื่ออัปเดตตัว NPC 3D สดทันที'));
      const row = el('div', 'fv-row');
      row.appendChild(btn('เปิด RaceMenu แต่งหน้าตัวฉัน', 'fv-btn', () => send({ op: 'openRaceMenu' })));
      row.appendChild(btn('Clone หน้าตา/ทรงผม จากตัวฉันตอนนี้', 'fv-btn fv-btn-primary', () => send({ op: 'cloneMyAppearance', npcId: selected.id }), noNpc));
      appCard.appendChild(row);
      if (selected.appearanceSummary) {
        const s = selected.appearanceSummary;
        appCard.appendChild(el('p', 'fv-muted', `ปัจจุบัน: ${s.isFemale ? 'หญิง' : 'ชาย'} · Weight ${s.weight} · Race 0x${Number(s.raceId).toString(16)} (${s.source})`));
      }
    }
    body.appendChild(appCard);

    const presetCard = el('section', 'fv-card');
    const appPresets: any[] = payload.presets?.appearancePresets ?? [];
    presetCard.appendChild(el('div', 'fv-card-title', `Appearance Presets (${appPresets.length})`));
    const saveRow = el('div', 'fv-row');
    const pIn = el('input', 'fv-input');
    pIn.placeholder = 'ตั้งชื่อ Appearance Preset...';
    pIn.maxLength = 48;
    pIn.value = st.appPresetName;
    pIn.oninput = () => { st.appPresetName = pIn.value; };
    saveRow.appendChild(pIn);
    saveRow.appendChild(btn('บันทึกจากตัวฉัน', 'fv-btn fv-btn-primary', () => {
      if (!st.appPresetName.trim()) return;
      send({ op: 'saveAppearancePreset', name: st.appPresetName.trim() });
      st.appPresetName = '';
    }));
    if (selected?.supportsAppearance && selected?.hasAppearance) {
      saveRow.appendChild(btn('บันทึกจาก NPC นี้', 'fv-btn', () => {
        if (!st.appPresetName.trim()) return;
        send({ op: 'saveAppearancePreset', name: st.appPresetName.trim(), fromNpcId: selected.id });
        st.appPresetName = '';
      }));
    }
    presetCard.appendChild(saveRow);

    const pList = el('div', 'fv-list');
    for (const pr of appPresets) {
      const row = el('div', 'fv-item');
      const left = el('div');
      left.appendChild(el('strong', '', pr.name));
      left.appendChild(el('span', 'fv-item-meta', `${pr.isFemale ? 'Female' : 'Male'} · Weight ${pr.weight} · โดย ${pr.author}`));
      row.appendChild(left);
      const act = el('div', 'fv-row');
      act.appendChild(btn('ใช้กับ NPC', 'fv-btn fv-btn-pill fv-btn-primary', () => send({ op: 'applyAppearancePreset', npcId: selected.id, presetId: pr.id }), noNpc || !selected?.supportsAppearance));
      act.appendChild(btn('ลบ', 'fv-btn fv-btn-pill fv-btn-danger', () => send({ op: 'deleteAppearancePreset', presetId: pr.id })));
      row.appendChild(act);
      pList.appendChild(row);
    }
    if (!appPresets.length) pList.appendChild(el('p', 'fv-muted', 'ยังไม่มี Appearance Preset — บันทึกหน้าตาเพื่อใช้ซ้ำกับ NPC ตัวอื่นได้'));
    presetCard.appendChild(pList);
    body.appendChild(presetCard);
  }

  // --- TAB 3: OUTFIT & EQUIPMENT ---
  if (st.tab === 'outfit') {
    const wornCard = el('section', 'fv-card');
    const wornItems: any[] = selected?.equipment?.items ?? [];
    const wHead = el('div', 'fv-card-title');
    wHead.appendChild(el('span', '', `ชุด & อาวุธที่สวมอยู่ (${wornItems.length} ชิ้น)`));
    wornCard.appendChild(wHead);

    const quickRow = el('div', 'fv-row');
    quickRow.appendChild(btn('คัดลอกชุดที่ฉันสวมอยู่ (1-Click)', 'fv-btn fv-btn-primary', () => send({ op: 'copyMyEquipment', npcId: selected.id }), noNpc));
    quickRow.appendChild(btn('ล้างชุด Override', 'fv-btn fv-btn-danger', () => send({ op: 'clearEquipment', npcId: selected.id }), noNpc || !selected.equipment));
    wornCard.appendChild(quickRow);

    const wornList = el('div', 'fv-list');
    for (const it of wornItems) {
      const row = el('div', 'fv-item');
      const left = el('div');
      left.appendChild(el('strong', '', it.name));
      left.appendChild(el('span', 'fv-item-meta', `${it.slot} · ${it.desc}${it.wornLeft ? ' (มือซ้าย)' : ''}`));
      row.appendChild(left);
      row.appendChild(btn('ถอด', 'fv-btn fv-btn-pill fv-btn-danger', () => send({ op: 'unequipItem', npcId: selected.id, desc: it.desc, wornLeft: !!it.wornLeft }), noNpc));
      wornList.appendChild(row);
    }
    if (!wornItems.length) wornList.appendChild(el('p', 'fv-muted', 'ยังไม่ได้ตั้งชุด Override (ใช้ชุดดั้งเดิมของแม่แบบ)'));
    wornCard.appendChild(wornList);
    body.appendChild(wornCard);

    // Sub-tabs: Catalog / My Bag (Mod Items) / Presets
    const pickCard = el('section', 'fv-card');
    const subRow = el('div', 'fv-row');
    for (const [subId, subLabel] of [['catalog', 'Catalog ไอเทม'], ['bag', 'กระเป๋าฉัน (รวมม็อด)'], ['presets', 'Outfit Presets']] as const) {
      subRow.appendChild(btn(subLabel, 'fv-btn fv-btn-pill' + (st.outfitSub === subId ? ' is-active' : ''), () => {
        st.outfitSub = subId;
        npcStudioBrowser(payload);
      }));
    }
    pickCard.appendChild(subRow);

    if (st.outfitSub === 'catalog') {
      const searchRow = el('div', 'fv-row');
      const qIn = el('input', 'fv-input');
      qIn.placeholder = 'ค้นหาชุด/เกราะ/อาวุธ...';
      qIn.value = st.catalogQuery;
      qIn.oninput = () => { st.catalogQuery = qIn.value; };
      qIn.onkeydown = (e: KeyboardEvent) => {
        if (e.key === 'Enter') send({ op: 'searchCatalog', query: st.catalogQuery, slot: st.catalogSlot, offset: 0 });
      };
      searchRow.appendChild(qIn);
      searchRow.appendChild(btn('ค้นหา', 'fv-btn fv-btn-primary', () => send({ op: 'searchCatalog', query: st.catalogQuery, slot: st.catalogSlot, offset: 0 })));
      pickCard.appendChild(searchRow);

      const slotRow = el('div', 'fv-row');
      for (const [sId, sLabel] of [['', 'ทั้งหมด'], ['head', 'หัว'], ['body', 'ลำตัว'], ['hands', 'มือ'], ['feet', 'เท้า'], ['accessory', 'ประดับ'], ['weapon-right', 'อาวุธขวา'], ['weapon-left', 'ซ้าย/โล่']] as const) {
        const active = (payload.catalog?.slot ?? '') === sId;
        slotRow.appendChild(btn(sLabel, 'fv-btn fv-btn-pill' + (active ? ' is-active' : ''), () => {
          st.catalogSlot = sId;
          send({ op: 'searchCatalog', query: st.catalogQuery, slot: sId, offset: 0 });
        }));
      }
      pickCard.appendChild(slotRow);

      const catList = el('div', 'fv-list');
      for (const it of (payload.catalog?.items ?? [])) {
        const row = el('div', 'fv-item');
        const left = el('div');
        left.appendChild(el('strong', '', it.name));
        left.appendChild(el('span', 'fv-item-meta', `${it.slot} · ${it.category} · ${it.desc}`));
        row.appendChild(left);
        row.appendChild(btn('สวม', 'fv-btn fv-btn-pill fv-btn-primary', () => send({ op: 'equipItem', npcId: selected.id, desc: it.desc, name: it.name, slot: it.slot, wornLeft: it.slot === 'weapon-left' && it.recordType === 'WEAP' }), noNpc));
        catList.appendChild(row);
      }
      if (!catList.children.length) catList.appendChild(el('p', 'fv-muted', 'ไม่พบไอเทมในหมวดนี้'));
      pickCard.appendChild(catList);
    } else if (st.outfitSub === 'bag') {
      pickCard.appendChild(btn('รีเฟรชรายการในกระเป๋าฉัน', 'fv-btn fv-btn-pill', () => send({ op: 'refreshAdminBag' })));
      const bagList = el('div', 'fv-list');
      for (const it of (payload.adminBag ?? [])) {
        const row = el('div', 'fv-item');
        const left = el('div');
        left.appendChild(el('strong', '', it.name));
        left.appendChild(el('span', 'fv-item-meta', `${it.slot} · ${it.desc}`));
        row.appendChild(left);
        row.appendChild(btn('สวมให้ NPC', 'fv-btn fv-btn-pill fv-btn-primary', () => send({ op: 'equipItem', npcId: selected.id, desc: it.desc, name: it.name, slot: it.slot, wornLeft: it.slot === 'weapon-left' && it.recordType === 'WEAP' }), noNpc));
        bagList.appendChild(row);
      }
      if (!bagList.children.length) bagList.appendChild(el('p', 'fv-muted', 'ไม่พบเกราะ/เสื้อผ้า/อาวุธในกระเป๋าตัวละครแอดมิน'));
      pickCard.appendChild(bagList);
    } else {
      const outfitPresets: any[] = payload.presets?.outfitPresets ?? [];
      const saveRow = el('div', 'fv-row');
      const oIn = el('input', 'fv-input');
      oIn.placeholder = 'ตั้งชื่อ Outfit Preset จากชุด NPC นี้...';
      oIn.maxLength = 48;
      oIn.value = st.outfitPresetName;
      oIn.oninput = () => { st.outfitPresetName = oIn.value; };
      saveRow.appendChild(oIn);
      saveRow.appendChild(btn('บันทึกชุดนี้', 'fv-btn fv-btn-primary', () => {
        if (!selected || !st.outfitPresetName.trim()) return;
        send({ op: 'saveOutfitPreset', npcId: selected.id, name: st.outfitPresetName.trim() });
        st.outfitPresetName = '';
      }, !selected || !wornItems.length));
      pickCard.appendChild(saveRow);

      const oList = el('div', 'fv-list');
      for (const pr of outfitPresets) {
        const row = el('div', 'fv-item');
        const left = el('div');
        left.appendChild(el('strong', '', pr.name));
        left.appendChild(el('span', 'fv-item-meta', `${pr.itemCount} ชิ้น · โดย ${pr.author}`));
        row.appendChild(left);
        const act = el('div', 'fv-row');
        act.appendChild(btn('สวมชุด', 'fv-btn fv-btn-pill fv-btn-primary', () => send({ op: 'applyOutfitPreset', npcId: selected.id, presetId: pr.id }), noNpc));
        act.appendChild(btn('ลบ', 'fv-btn fv-btn-pill fv-btn-danger', () => send({ op: 'deleteOutfitPreset', presetId: pr.id })));
        row.appendChild(act);
        oList.appendChild(row);
      }
      if (!outfitPresets.length) oList.appendChild(el('p', 'fv-muted', 'ยังไม่มี Outfit Preset'));
      pickCard.appendChild(oList);
    }
    body.appendChild(pickCard);
  }

  // --- TAB 4: ANIMATION / POSE ---
  if (st.tab === 'anim') {
    const animCard = el('section', 'fv-card');
    animCard.appendChild(el('div', 'fv-card-title', `ท่าทาง / Animation (ปัจจุบัน: ${selected?.animation?.id ?? 'default'})`));
    const catRow = el('div', 'fv-row');
    for (const [cId, cLabel] of [['all', 'ทั้งหมด'], ['idle', 'ยืน/ทั่วไป'], ['work', 'ทำงาน'], ['social', 'สังคม'], ['music', 'ดนตรี'], ['guard', 'ยาม']] as const) {
      catRow.appendChild(btn(cLabel, 'fv-btn fv-btn-pill' + (st.animCat === cId ? ' is-active' : ''), () => {
        st.animCat = cId;
        npcStudioBrowser(payload);
      }));
    }
    animCard.appendChild(catRow);

    const aList = el('div', 'fv-list');
    for (const a of (payload.animations ?? [])) {
      if (st.animCat !== 'all' && a.category !== st.animCat) continue;
      const isSaved = (selected?.animation?.id ?? 'default') === a.id;
      const row = el('div', 'fv-item' + (isSaved ? ' is-selected' : ''));
      const left = el('div');
      left.appendChild(el('strong', '', a.labelTh));
      left.appendChild(el('span', 'fv-item-meta', `${a.label} · ${a.loop ? 'Loop' : 'One-shot'}`));
      row.appendChild(left);
      const act = el('div', 'fv-row');
      act.appendChild(btn('พรีวิว', 'fv-btn fv-btn-pill', () => send({ op: 'previewAnimation', npcId: selected.id, animationId: a.id }), noNpc));
      act.appendChild(btn(isSaved ? 'ใช้อยู่' : 'ตั้งถาวร', 'fv-btn fv-btn-pill fv-btn-primary', () => send({ op: 'applyAnimation', npcId: selected.id, animationId: a.id }), noNpc));
      row.appendChild(act);
      aList.appendChild(row);
    }
    animCard.appendChild(aList);
    body.appendChild(animCard);
  }

  // --- TAB 5: DIALOGUE BINDING ---
  if (st.tab === 'dialogue') {
    const dlgCard = el('section', 'fv-card');
    dlgCard.appendChild(el('div', 'fv-card-title', 'ผูกบทสนทนา (Synced กับ Web Blueprint Studio)'));
    if (!selected) {
      dlgCard.appendChild(el('p', 'fv-muted', 'กรุณาเลือก NPC ก่อน'));
    } else {
      dlgCard.appendChild(el('p', 'fv-muted', `บทสนทนาปัจจุบัน: ${selected.dialogueGraphId ?? 'ยังไม่ได้ผูก (กด E จะไม่เปิดเมนู)'}`));
      const dList = el('div', 'fv-list');
      const graphs: any[] = payload.dialogues ?? [];
      for (const g of graphs) {
        const bound = selected.dialogueGraphId === g.id;
        const row = el('div', 'fv-item' + (bound ? ' is-selected' : ''));
        const left = el('div');
        left.appendChild(el('strong', '', g.id));
        left.appendChild(el('span', 'fv-item-meta', `Published v${g.version}`));
        row.appendChild(left);
        row.appendChild(btn(bound ? 'ผูกอยู่แล้ว' : 'ผูกกับ NPC นี้', 'fv-btn fv-btn-pill fv-btn-primary', () => send({ op: 'bindDialogue', npcId: selected.id, graphId: g.id }), bound || selected.deleted || !selected.enabled));
        dList.appendChild(row);
      }
      if (!graphs.length) dList.appendChild(el('p', 'fv-muted', 'ยังไม่มี Published Blueprint — ใช้คำสั่ง /editor เพื่อสร้างและ Publish บทสนทนาบนเว็บก่อน'));
      dlgCard.appendChild(dList);
      if (selected.dialogueGraphId) {
        dlgCard.appendChild(btn(selected.isLegacy ? 'คืนค่า Courier Guild Clerk เดิม' : 'ถอดบทสนทนาออก', 'fv-btn fv-btn-danger', () => send({ op: 'unbindDialogue', npcId: selected.id })));
      }
      dlgCard.appendChild(el('p', 'fv-muted', 'หมายเหตุ: NPC ทุกตัวที่สร้างจากที่นี่จะปรากฏใน Web Blueprint Studio (127.0.0.1:3210) อัตโนมัติ'));
    }
    body.appendChild(dlgCard);
  }

  root.appendChild(body);
  if (payload.toast?.text) {
    root.appendChild(el('div', 'fv-toast' + (payload.toast.kind === 'err' ? ' is-err' : ''), payload.toast.text));
  }

  document.body.appendChild(root);
  body.scrollTop = prevScroll;

  if (w.__fvStudioKey) document.removeEventListener('keydown', w.__fvStudioKey, true);
  w.__fvStudioKey = (e: KeyboardEvent) => {
    if (!document.getElementById(ROOT_ID) || e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape' || e.key === 'F8' || e.keyCode === 27 || e.keyCode === 119) {
      e.preventDefault();
      e.stopImmediatePropagation();
      send({ op: 'close' });
    }
  };
  document.addEventListener('keydown', w.__fvStudioKey, true);
}
