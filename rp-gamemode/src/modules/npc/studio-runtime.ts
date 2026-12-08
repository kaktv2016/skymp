import { randomUUID } from 'node:crypto';
import type { ActorId } from '../../engine/ids';
import type { SkyMpAdapter } from '../../engine/adapter';
import type { NpcService } from './npc-service';
import { MAX_NPCS } from './npc-service';
import { ANIMATION_CATALOG } from './animation-catalog';
import { CatalogOriginFilter, EquipmentEntry, EquipmentSlot, NpcItemCatalog, normalizeFormDesc } from './item-catalog';
import { NpcPresetStore } from './preset-store';
import type { BlueprintStore } from '../dialogue/blueprint-store';
import { STUDIO_CUSTOM_TEMPLATE } from './vanilla-templates';

export const STUDIO_PROPERTY = 'frostveilNpcStudio';
export const STUDIO_EVENT = '_frostveilNpcStudio';

export interface StudioThumbProvider {
  itemThumbUrl(desc: string): string | null;
  templateThumbUrl(templateId: string): string | null;
  npcPortraitUrl(npcId: string, templateId: string, appearanceHash?: string | null): string | null;
  ensureItemThumb?(desc: string): void;
}

interface StudioSession {
  token: string;
  identity: string;
  selectedId: string | null;
  query: string;
  slot: EquipmentSlot | '';
  origin: CatalogOriginFilter;
  offset: number;
  liveWornCount: number | null;
  seq: number;
  lastActionAt: number;
  previewedNpcs: Set<string>;
}

interface ActorRateState {
  windowStart: number;
  count: number;
  warned: boolean;
}

const VALID_SLOTS = new Set<string>(['', 'head', 'body', 'hands', 'feet', 'accessory', 'weapon-right', 'weapon-left']);
const VALID_ORIGINS = new Set<string>(['all', 'vanilla', 'mod']);
const MAX_PACKET_BYTES = 24 * 1024;
const MAX_ACTIONS_PER_MINUTE = 180;

export interface StudioRuntimeDeps {
  adapter: SkyMpAdapter;
  npc: NpcService;
  catalog: NpcItemCatalog;
  presets: NpcPresetStore;
  allowed: (actor: ActorId) => boolean;
  principal: (actor: ActorId) => string | null;
  publish: (actor: ActorId, payload: unknown) => void;
  openRaceMenu?: (actor: ActorId) => void;
  thumbs?: StudioThumbProvider;
  log: (message: string) => void;
  blueprints?: BlueprintStore;
  now?: () => number;
}

export class NpcStudioRuntime {
  private readonly sessions = new Map<ActorId, StudioSession>();
  private readonly rateLimits = new Map<ActorId, ActorRateState>();
  private readonly now: () => number;
  private toastSeq = 0;
  private suppressingActor: ActorId | null = null;

  constructor(private readonly deps: StudioRuntimeDeps) {
    this.now = deps.now ?? Date.now;
  }

  private consumeRateBudget(actor: ActorId): 'ok' | 'warn' | 'drop' {
    const now = this.now();
    let rl = this.rateLimits.get(actor);
    if (!rl || now - rl.windowStart > 60_000) {
      rl = { windowStart: now, count: 0, warned: false };
      this.rateLimits.set(actor, rl);
    }
    if (++rl.count <= MAX_ACTIONS_PER_MINUTE) return 'ok';
    if (!rl.warned) {
      rl.warned = true;
      return 'warn';
    }
    return 'drop';
  }

  private identity(actor: ActorId): string {
    const s = this.deps.adapter.sessionForActor(actor);
    return JSON.stringify([s.userId, s.profileId, s.guid]);
  }

  private authorOf(actor: ActorId): string {
    return this.deps.principal(actor) ?? `admin:${actor.toString(16)}`;
  }

  isOpen(actor: ActorId): boolean {
    return this.sessions.has(actor);
  }

  openForActor(actor: ActorId, crosshairFormId?: number, liveWornRaw?: unknown): boolean {
    try {
      if (!this.deps.allowed(actor) || !this.deps.npc.isReady) return false;
      const identity = this.identity(actor);
      const existing = this.sessions.get(actor);
      const npcs = this.deps.npc.listAllForStudio(actor);

      let selectedId: string | null = existing?.selectedId ?? null;
      if (typeof crosshairFormId === 'number' && Number.isSafeInteger(crosshairFormId)) {
        const matched = this.deps.npc.resolveCrosshairNpc(actor, crosshairFormId);
        if (matched) selectedId = matched;
      }
      if (!selectedId || !npcs.some(n => n.id === selectedId)) {
        selectedId = (npcs.find(n => n.enabled && !n.deleted) ?? npcs[0])?.id ?? null;
      }

      const verifiedWorn = this.validateLiveWorn(liveWornRaw);
      const now = this.now();
      const session: StudioSession = {
        token: randomUUID(),
        identity,
        selectedId,
        query: existing?.query ?? '',
        slot: existing?.slot ?? '',
        origin: existing?.origin ?? 'all',
        offset: existing?.offset ?? 0,
        liveWornCount: verifiedWorn !== null ? verifiedWorn.length : (existing?.liveWornCount ?? null),
        seq: (existing?.seq ?? 0) + 1,
        lastActionAt: now,
        previewedNpcs: existing?.previewedNpcs ?? new Set<string>(),
      };
      this.sessions.set(actor, session);
      this.pushSnapshot(actor, session, null);
      this.deps.log(`[rp-npc-studio] open actor=${actor.toString(16)} selected=${selectedId ?? 'none'}`);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.deps.log(`[rp-npc-studio] open error actor=${actor.toString(16)} err=${msg}`);
      return false;
    }
  }

  refreshOpenSessions(): void {
    if (!this.deps.npc.isReady) return;
    for (const [actor, session] of [...this.sessions.entries()]) {
      if (actor === this.suppressingActor) continue;
      try {
        if (!this.deps.allowed(actor) || this.identity(actor) !== session.identity) {
          this.close(actor);
          continue;
        }
        this.pushSnapshot(actor, session, null);
      } catch {
        this.close(actor);
      }
    }
  }

  /**
   * Authoritatively validate client-reported live worn FormDescs against loaded server ESM/ESP ARMO/WEAP records.
   * Enforces exclusive single-slot occupancy (consistent with equipItem) and returns [] when admin is naked.
   */
  private validateLiveWorn(raw: unknown): EquipmentEntry[] | null {
    if (raw === undefined) return null;
    if (!Array.isArray(raw)) return null;
    const result: EquipmentEntry[] = [];
    const seen = new Set<string>();
    const occupiedSlots = new Set<EquipmentSlot>();
    const limit = Math.min(raw.length, 32);
    for (let i = 0; i < limit; i++) {
      const entry = raw[i];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const obj = entry as Record<string, unknown>;
      if (typeof obj.desc !== 'string' || !obj.desc.trim()) continue;
      const wornLeft = obj.wornLeft === true;
      const preferredName = typeof obj.name === 'string' ? obj.name : undefined;
      let verified: EquipmentEntry;
      try {
        verified = this.deps.catalog.verifyItem(obj.desc, preferredName, undefined, wornLeft);
      } catch {
        // Non-ARMO/WEAP or internal non-playable worn forms are skipped cleanly.
        continue;
      }
      const key = verified.desc.toLowerCase() + ':' + (verified.wornLeft ? 'L' : 'R');
      if (seen.has(key)) continue;
      if (verified.slot !== 'accessory' && occupiedSlots.has(verified.slot)) continue;
      seen.add(key);
      if (verified.slot !== 'accessory') occupiedSlots.add(verified.slot);
      result.push(verified);
      if (result.length >= 16) break;
    }
    return result;
  }

  close(actor: ActorId): void {
    const existing = this.sessions.get(actor);
    if (existing) {
      this.sessions.delete(actor);
      for (const npcId of existing.previewedNpcs) {
        this.deps.npc.restorePersistedPose(npcId);
      }
      try {
        this.deps.publish(actor, { closed: true });
      } catch {
        // Ignore publish failure on disconnecting actor.
      }
    }
  }

  clear(): void {
    for (const actor of [...this.sessions.keys()]) {
      this.close(actor);
    }
    this.rateLimits.clear();
  }

  connectionEvent(user: unknown): void {
    if (typeof user !== 'number' || !Number.isInteger(user)) return;
    for (const [actor, session] of [...this.sessions.entries()]) {
      try {
        if (JSON.parse(session.identity)[0] === user) {
          this.close(actor);
          this.rateLimits.delete(actor);
        }
      } catch {
        this.sessions.delete(actor);
        this.rateLimits.delete(actor);
      }
    }
  }

  prune(): void {
    for (const [actor, session] of [...this.sessions.entries()]) {
      try {
        if (!this.deps.allowed(actor) || !this.deps.npc.isReady || this.identity(actor) !== session.identity) {
          this.close(actor);
        }
      } catch {
        this.close(actor);
      }
    }
  }

  private pushSnapshot(actor: ActorId, session: StudioSession, toast: { kind: 'ok' | 'err'; text: string } | null): void {
    const thumbs = this.deps.thumbs;
    const npcs = this.deps.npc.listAllForStudio(actor).map(n => ({
      ...n,
      portraitUrl: thumbs?.npcPortraitUrl(n.id, n.template, n.appearanceHash) ?? null,
      equipment: n.equipment
        ? {
            ...n.equipment,
            items: n.equipment.items.map(i => ({
              ...i,
              thumbUrl: thumbs?.itemThumbUrl(i.desc) ?? null,
            })),
          }
        : null,
      dialogueGraphId: this.deps.blueprints?.assignmentOf(n.id) ?? (n.isLegacy ? 'courier-clerk' : null),
    }));
    if (session.selectedId && !npcs.some(n => n.id === session.selectedId)) {
      session.selectedId = (npcs.find(n => n.enabled && !n.deleted) ?? npcs[0])?.id ?? null;
    }
    const dialogues = this.deps.blueprints
      ? this.deps.blueprints.list().filter(g => g.version > 0).map(g => ({ id: g.id, version: g.version }))
      : [];
    const catalog = this.deps.catalog.search(session.query, session.slot, session.offset, 48, session.origin);
    const catalogItems = catalog.items.map(item => {
      const thumbUrl = thumbs?.itemThumbUrl(item.desc) ?? null;
      if (!thumbUrl) thumbs?.ensureItemThumb?.(item.desc);
      return { ...item, thumbUrl };
    });
    const gear = this.deps.catalog.inspectActorGear(actor);
    const adminBag = gear.bag.map(item => {
      const thumbUrl = thumbs?.itemThumbUrl(item.desc) ?? null;
      if (!thumbUrl) thumbs?.ensureItemThumb?.(item.desc);
      return { ...item, thumbUrl };
    });
    const templates = this.deps.npc.listStudioTemplates().map(t => ({
      ...t,
      thumbUrl: thumbs?.templateThumbUrl(t.id) ?? null,
    }));
    session.seq++;
    this.deps.publish(actor, {
      closed: false,
      token: session.token,
      seq: session.seq,
      selectedId: session.selectedId,
      maxNpcs: MAX_NPCS,
      npcs,
      templates,
      animations: ANIMATION_CATALOG,
      presets: this.deps.presets.listSummary(),
      dialogues,
      catalog: {
        query: session.query,
        slot: session.slot,
        origin: session.origin,
        offset: session.offset,
        total: catalog.total,
        modCount: this.deps.catalog.modCount,
        items: catalogItems,
      },
      adminBag,
      liveWornCount: session.liveWornCount ?? gear.worn.length,
      toast: toast ? { ...toast, seq: ++this.toastSeq } : null,
    });
  }

  receive(actor: ActorId, packet: unknown): boolean {
    try {
      if (!packet || typeof packet !== 'object' || Array.isArray(packet)) return false;
      const serialized = JSON.stringify(packet);
      if (!serialized || Buffer.byteLength(serialized, 'utf8') > MAX_PACKET_BYTES) return false;
      const p = packet as Record<string, unknown>;
      if (typeof p.op !== 'string') return false;

      if (p.op === 'clientReady') {
        const budget = this.consumeRateBudget(actor);
        if (budget !== 'ok') return false;
        const ver = typeof p.ver === 'string' && /^[A-Za-z0-9._-]{1,16}$/.test(p.ver) ? p.ver : 'unknown';
        const updates = typeof p.updates === 'number' && Number.isFinite(p.updates) ? Math.max(0, Math.floor(p.updates)) : -1;
        this.deps.log(
          `[rp-npc-studio] clientReady actor=${actor.toString(16)} ver=${ver} hasInput=${!!p.hasInput} hasGetNth=${!!p.hasGetNth} updates=${updates}`,
        );
        return true;
      }

      if (p.op === 'diagKey') {
        const budget = this.consumeRateBudget(actor);
        if (budget !== 'ok') return false;
        const code = typeof p.code === 'number' && Number.isInteger(p.code) && p.code >= 0 && p.code <= 512 ? p.code : -1;
        const dev = typeof p.dev === 'number' && Number.isInteger(p.dev) && p.dev >= -1 && p.dev <= 16 ? p.dev : -1;
        const src = p.src === 'btn' || p.src === 'poll' ? p.src : 'other';
        this.deps.log(
          `[rp-npc-studio] diagKey actor=${actor.toString(16)} allowed=${this.deps.allowed(actor)} code=${code} dev=${dev} src=${src}`,
        );
        return true;
      }

      if (p.op === 'diagErr') {
        const budget = this.consumeRateBudget(actor);
        if (budget !== 'ok') return false;
        const msg = typeof p.msg === 'string' ? p.msg.replace(/[\r\n]/g, ' ').slice(0, 180) : 'unknown';
        this.deps.log(`[rp-npc-studio] diagErr actor=${actor.toString(16)} msg=${msg}`);
        return true;
      }

      if (p.op === 'diagF8') {
        const budget = this.consumeRateBudget(actor);
        if (budget !== 'ok') return false;
        const key = typeof p.key === 'number' && Number.isInteger(p.key) ? p.key : -1;
        this.deps.log(
          `[rp-npc-studio] diagF8 actor=${actor.toString(16)} allowed=${this.deps.allowed(actor)} key=${key} focus=${!!p.focus} text=${!!p.text} menu=${!!p.menu} dlg=${!!p.dlg}`,
        );
        return true;
      }

      if (!this.deps.allowed(actor) || !this.deps.npc.isReady) {
        if (p.op === 'open') {
          this.deps.log(`[rp-npc-studio] open rejected actor=${actor.toString(16)} allowed=${this.deps.allowed(actor)} ready=${this.deps.npc.isReady}`);
        }
        this.close(actor);
        return false;
      }

      if (p.op === 'open') {
        const budget = this.consumeRateBudget(actor);
        if (budget !== 'ok') {
          this.deps.log(`[rp-npc-studio] open rejected actor=${actor.toString(16)} reason=rate-limit`);
          return false;
        }
        const crosshair = typeof p.crosshairFormId === 'number' && Number.isSafeInteger(p.crosshairFormId)
          ? p.crosshairFormId
          : undefined;
        return this.openForActor(actor, crosshair, p.liveWorn);
      }

      const session = this.sessions.get(actor);
      if (!session) return false;
      if (this.identity(actor) !== session.identity) {
        this.close(actor);
        return false;
      }
      if (p.token !== session.token) return false;

      if (p.op === 'close') {
        this.close(actor);
        return true;
      }

      if (p.op === 'openRaceMenu') {
        const budget = this.consumeRateBudget(actor);
        if (budget !== 'ok') return false;
        this.close(actor);
        if (typeof this.deps.openRaceMenu !== 'function') {
          return false;
        }
        this.deps.openRaceMenu(actor);
        this.deps.log(`[rp-npc-studio] openRaceMenu actor=${actor.toString(16)}`);
        return true;
      }

      // Per-actor sliding window rate limit (never amplifies spam into repeated snapshots)
      const budget = this.consumeRateBudget(actor);
      if (budget === 'drop') return false;
      if (budget === 'warn') {
        this.pushSnapshot(actor, session, { kind: 'err', text: 'คำสั่งถี่เกินไป กรุณารอสักครู่' });
        return false;
      }
      session.lastActionAt = this.now();

      let toast: { kind: 'ok' | 'err'; text: string } | null = null;
      this.suppressingActor = actor;
      try {
        toast = this.handleAction(actor, session, p);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Operation failed';
        this.deps.log(`[rp-npc-studio] op=${p.op} actor=${actor.toString(16)} rejected=${msg}`);
        toast = { kind: 'err', text: msg.slice(0, 160) };
      } finally {
        this.suppressingActor = null;
      }
      this.pushSnapshot(actor, session, toast);
      return toast?.kind !== 'err';
    } catch {
      this.close(actor);
      return false;
    }
  }

  private requireId(p: Record<string, unknown>, field = 'npcId'): string {
    const val = p[field];
    if (typeof val !== 'string' || !val || val.length > 64) throw new Error('Missing or invalid ' + field);
    return val;
  }

  private handleAction(actor: ActorId, session: StudioSession, p: Record<string, unknown>): { kind: 'ok'; text: string } | null {
    const op = p.op as string;

    if (op === 'select') {
      const npcId = p.npcId === null ? null : this.requireId(p, 'npcId');
      session.selectedId = npcId;
      return null;
    }

    if (op === 'searchCatalog') {
      const query = typeof p.query === 'string' ? p.query.slice(0, 64) : '';
      const slot = typeof p.slot === 'string' && VALID_SLOTS.has(p.slot) ? (p.slot as EquipmentSlot | '') : '';
      const origin = typeof p.origin === 'string' && VALID_ORIGINS.has(p.origin) ? (p.origin as CatalogOriginFilter) : session.origin;
      const offset = typeof p.offset === 'number' && Number.isInteger(p.offset) && p.offset >= 0 ? p.offset : 0;
      session.query = query;
      session.slot = slot;
      session.origin = origin;
      session.offset = offset;
      return null;
    }

    if (op === 'refreshAdminBag') {
      const verifiedWorn = this.validateLiveWorn(p.liveWorn);
      if (verifiedWorn !== null) session.liveWornCount = verifiedWorn.length;
      return { kind: 'ok', text: 'รีเฟรชรายการไอเทมในกระเป๋าแล้ว' };
    }

    if (op === 'createNpc') {
      const template = typeof p.template === 'string' ? p.template : STUDIO_CUSTOM_TEMPLATE;
      const name = typeof p.name === 'string' && p.name.trim() ? p.name.trim() : undefined;
      const copyEquipment = p.copyEquipment === true;
      const liveWorn = this.validateLiveWorn(p.liveWorn);
      if (liveWorn !== null) session.liveWornCount = liveWorn.length;
      const gear = copyEquipment
        ? (liveWorn !== null ? liveWorn : this.deps.catalog.inspectActorGear(actor).worn)
        : undefined;
      const created = this.deps.npc.studioCreate(actor, {
        template,
        ...(name !== undefined ? { name } : {}),
        ...(gear !== undefined ? { equipment: gear } : {}),
      });
      session.selectedId = created.id;
      return { kind: 'ok', text: `สร้าง NPC "${created.name}" เรียบร้อย` };
    }

    if (op === 'rename') {
      const npcId = this.requireId(p);
      if (typeof p.name !== 'string') throw new Error('Invalid NPC name');
      const updated = this.deps.npc.studioUpdateMeta(actor, npcId, { name: p.name });
      return { kind: 'ok', text: `เปลี่ยนชื่อเป็น "${updated.name}" แล้ว` };
    }

    if (op === 'setEnabled') {
      const npcId = this.requireId(p);
      if (typeof p.enabled !== 'boolean') throw new Error('Invalid enabled flag');
      const updated = this.deps.npc.studioUpdateMeta(actor, npcId, { enabled: p.enabled });
      return { kind: 'ok', text: updated.enabled ? 'เปิดใช้งาน NPC แล้ว' : 'ปิดการแสดงผล NPC ชั่วคราวแล้ว' };
    }

    if (op === 'setCombat') {
      const npcId = this.requireId(p);
      if (p.combat !== 'PASSIVE_PROTECTED' && p.combat !== 'COMBAT_ENABLED') throw new Error('Invalid combat mode');
      this.deps.npc.studioUpdateMeta(actor, npcId, { combat: p.combat });
      return { kind: 'ok', text: p.combat === 'PASSIVE_PROTECTED' ? 'ตั้งเป็น Passive (อมตะ/ไม่สู้)' : 'เปิดโหมดต่อสู้แล้ว' };
    }

    if (op === 'deleteNpc') {
      const npcId = this.requireId(p);
      this.deps.npc.studioUpdateMeta(actor, npcId, { deleted: true });
      return { kind: 'ok', text: 'ลบ NPC (Soft-delete) แล้ว — สามารถกู้คืนได้' };
    }

    if (op === 'restoreNpc') {
      const npcId = this.requireId(p);
      const restored = this.deps.npc.studioUpdateMeta(actor, npcId, { deleted: false });
      session.selectedId = restored.id;
      return { kind: 'ok', text: `กู้คืน NPC "${restored.name}" เรียบร้อย` };
    }

    if (op === 'resetLegacy') {
      const npcId = this.requireId(p);
      this.deps.npc.studioResetLegacy(actor, npcId);
      return { kind: 'ok', text: 'รีเซ็ต Courier Guild Clerk กลับค่าเริ่มต้น (UUID & บทสนทนาเดิมปลอดภัย)' };
    }

    if (op === 'faceMe') {
      const npcId = this.requireId(p);
      this.deps.npc.studioTransform(actor, npcId, 'faceMe');
      return { kind: 'ok', text: 'หัน NPC มาทางคุณแล้ว' };
    }

    if (op === 'rotateDelta') {
      const npcId = this.requireId(p);
      if (typeof p.degrees !== 'number' || !Number.isFinite(p.degrees)) throw new Error('Invalid degrees');
      this.deps.npc.studioTransform(actor, npcId, 'rotateDelta', p.degrees);
      return { kind: 'ok', text: `หมุน NPC ${p.degrees > 0 ? '+' : ''}${p.degrees}° แล้ว` };
    }

    if (op === 'moveHere') {
      const npcId = this.requireId(p);
      this.deps.npc.studioTransform(actor, npcId, 'moveHere');
      return { kind: 'ok', text: 'ย้าย NPC มายังตำแหน่งของคุณแล้ว' };
    }

    if (op === 'cloneMyAppearance') {
      const npcId = this.requireId(p);
      this.deps.npc.studioCloneAdminAppearance(actor, npcId);
      return { kind: 'ok', text: 'โคลนหน้าตา/รูปร่างจากตัวคุณเข้าสู่ NPC แล้ว' };
    }

    if (op === 'applyAppearancePreset') {
      const npcId = this.requireId(p);
      const presetId = this.requireId(p, 'presetId');
      const preset = this.deps.presets.getAppearancePreset(presetId);
      if (!preset) throw new Error('Appearance preset not found');
      this.deps.npc.studioApplyAppearance(actor, npcId, preset.appearance, 'preset', preset.id);
      return { kind: 'ok', text: `ใช้ Appearance Preset "${preset.name}" แล้ว` };
    }

    if (op === 'saveAppearancePreset') {
      if (typeof p.name !== 'string') throw new Error('Invalid preset name');
      let sourceAppearance: unknown;
      if (typeof p.fromNpcId === 'string' && p.fromNpcId) {
        const npcDef = this.deps.npc.lookup(p.fromNpcId);
        if (!npcDef?.appearanceProfile) throw new Error('Selected NPC has no custom appearance to save');
        sourceAppearance = npcDef.appearanceProfile.appearance;
      } else {
        sourceAppearance = this.deps.npc.readAdminAppearance(actor);
      }
      const saved = this.deps.presets.saveAppearancePreset(p.name, sourceAppearance, this.authorOf(actor));
      return { kind: 'ok', text: `บันทึก Appearance Preset "${saved.name}" แล้ว` };
    }

    if (op === 'deleteAppearancePreset') {
      const presetId = this.requireId(p, 'presetId');
      if (!this.deps.presets.deleteAppearancePreset(presetId)) throw new Error('Appearance preset not found');
      return { kind: 'ok', text: 'ลบ Appearance Preset แล้ว' };
    }

    if (op === 'copyMyEquipment') {
      const npcId = this.requireId(p);
      const liveWorn = this.validateLiveWorn(p.liveWorn);
      if (liveWorn !== null) {
        session.liveWornCount = liveWorn.length;
        this.deps.npc.studioSetEquipment(actor, npcId, liveWorn);
        return {
          kind: 'ok',
          text: liveWorn.length > 0
            ? `คัดลอกชุดที่สวมใส่อยู่จริง (${liveWorn.length} ชิ้น) เรียบร้อย`
            : 'คัดลอกชุดจากตัวคุณแล้ว (ตัวละครคุณไม่ได้สวมใส่อุปกรณ์)',
        };
      }
      const gear = this.deps.catalog.inspectActorGear(actor).worn;
      if (!gear.length) throw new Error('ตัวละครของคุณไม่ได้สวมใส่ชุดหรืออาวุธใดอยู่');
      this.deps.npc.studioSetEquipment(actor, npcId, gear);
      return { kind: 'ok', text: `คัดลอกชุดจากตัวคุณ (${gear.length} ชิ้น) เรียบร้อย` };
    }

    if (op === 'stripEquipment') {
      const npcId = this.requireId(p);
      this.deps.npc.studioSetEquipment(actor, npcId, []);
      return { kind: 'ok', text: 'ถอดชุดและอาวุธทั้งหมดออกจาก NPC แล้ว' };
    }

    if (op === 'equipItem') {
      const npcId = this.requireId(p);
      if (typeof p.desc !== 'string') throw new Error('Invalid item FormDesc');
      const preferredSlot = typeof p.slot === 'string' && VALID_SLOTS.has(p.slot) && p.slot !== '' ? (p.slot as EquipmentSlot) : undefined;
      const preferredName = typeof p.name === 'string' ? p.name : undefined;
      const wornLeft = p.wornLeft === true;
      const verified = this.deps.catalog.verifyItem(p.desc, preferredName, preferredSlot, wornLeft);
      const current = this.deps.npc.lookup(npcId);
      if (!current) throw new Error('Unknown NPC');
      const existing: EquipmentEntry[] = current.equipmentProfile?.items ? structuredClone(current.equipmentProfile.items) : [];
      // Replace same slot for body/head/hands/feet/weapons; allow multiple accessories up to 16 total.
      const filtered = verified.slot === 'accessory'
        ? existing.filter(e => e.desc.toLowerCase() !== verified.desc.toLowerCase())
        : existing.filter(e => e.slot !== verified.slot);
      if (filtered.length >= 16) throw new Error('Equipment slot capacity reached (max 16 items)');
      filtered.push(verified);
      this.deps.npc.studioSetEquipment(actor, npcId, filtered);
      return { kind: 'ok', text: `สวมใส่ "${verified.name}" แล้ว` };
    }

    if (op === 'unequipItem') {
      const npcId = this.requireId(p);
      if (typeof p.desc !== 'string') throw new Error('Invalid item FormDesc');
      const normalizedDesc = normalizeFormDesc(p.desc).toLowerCase();
      const wornLeft = p.wornLeft === true;
      const current = this.deps.npc.lookup(npcId);
      if (!current) throw new Error('Unknown NPC');
      const existing: EquipmentEntry[] = current.equipmentProfile?.items ? structuredClone(current.equipmentProfile.items) : [];
      const next = existing.filter(e => !(e.desc.toLowerCase() === normalizedDesc && (!!e.wornLeft) === wornLeft));
      this.deps.npc.studioSetEquipment(actor, npcId, next.length > 0 ? next : null);
      return { kind: 'ok', text: next.length > 0 ? 'ถอดชิ้นส่วนออกแล้ว' : 'ถอดชิ้นส่วนสุดท้ายออกแล้ว (คืนค่าชุดเดิม)' };
    }

    if (op === 'clearEquipment') {
      const npcId = this.requireId(p);
      this.deps.npc.studioSetEquipment(actor, npcId, null);
      return { kind: 'ok', text: 'ล้างชุด Override กลับเป็นค่าเริ่มต้นแล้ว' };
    }

    if (op === 'applyOutfitPreset') {
      const npcId = this.requireId(p);
      const presetId = this.requireId(p, 'presetId');
      const preset = this.deps.presets.getOutfitPreset(presetId);
      if (!preset) throw new Error('Outfit preset not found');
      // Re-verify all items against currently loaded ESMs
      const verified = preset.items.map(item => this.deps.catalog.verifyItem(item.desc, item.name, item.slot, item.wornLeft));
      this.deps.npc.studioSetEquipment(actor, npcId, verified);
      return { kind: 'ok', text: `สวม Outfit Preset "${preset.name}" แล้ว` };
    }

    if (op === 'saveOutfitPreset') {
      const npcId = this.requireId(p);
      if (typeof p.name !== 'string') throw new Error('Invalid preset name');
      const current = this.deps.npc.lookup(npcId);
      if (!current) throw new Error('Unknown NPC');
      const items = current.equipmentProfile?.items ?? [];
      if (!items.length) throw new Error('NPC ยังไม่มีชุดที่ตั้งไว้สำหรับบันทึกเป็น Preset');
      const saved = this.deps.presets.saveOutfitPreset(p.name, items, this.authorOf(actor));
      return { kind: 'ok', text: `บันทึก Outfit Preset "${saved.name}" (${saved.items.length} ชิ้น) แล้ว` };
    }

    if (op === 'deleteOutfitPreset') {
      const presetId = this.requireId(p, 'presetId');
      if (!this.deps.presets.deleteOutfitPreset(presetId)) throw new Error('Outfit preset not found');
      return { kind: 'ok', text: 'ลบ Outfit Preset แล้ว' };
    }

    if (op === 'previewAnimation') {
      const npcId = this.requireId(p);
      if (typeof p.animationId !== 'string') throw new Error('Invalid animation ID');
      this.deps.npc.studioSetAnimation(actor, npcId, p.animationId, false);
      session.previewedNpcs.add(npcId);
      return { kind: 'ok', text: 'กำลังพรีวิวท่าทางบนตัว NPC 3D' };
    }

    if (op === 'applyAnimation') {
      const npcId = this.requireId(p);
      if (typeof p.animationId !== 'string') throw new Error('Invalid animation ID');
      this.deps.npc.studioSetAnimation(actor, npcId, p.animationId, true);
      session.previewedNpcs.delete(npcId);
      return { kind: 'ok', text: p.animationId === 'default' ? 'รีเซ็ตเป็นท่ายืนปกติแล้ว' : 'บันทึกท่าทางประจำตัว NPC แล้ว' };
    }

    if (op === 'bindDialogue') {
      const npcId = this.requireId(p);
      const graphId = this.requireId(p, 'graphId');
      if (!this.deps.blueprints) throw new Error('Blueprint store unavailable');
      const npcDef = this.deps.npc.lookup(npcId);
      if (!npcDef || !npcDef.enabled || npcDef.deleted) throw new Error('NPC must be enabled to bind dialogue');
      this.deps.blueprints.assign(npcId, graphId, this.deps.blueprints.revision(), this.authorOf(actor));
      return { kind: 'ok', text: `ผูกบทสนทนา "${graphId}" กับ ${npcDef.name} แล้ว` };
    }

    if (op === 'unbindDialogue') {
      const npcId = this.requireId(p);
      if (!this.deps.blueprints) throw new Error('Blueprint store unavailable');
      const npcDef = this.deps.npc.lookup(npcId);
      if (!npcDef) throw new Error('Unknown NPC');
      this.deps.blueprints.unassign(npcId, this.deps.blueprints.revision(), this.authorOf(actor));
      return { kind: 'ok', text: npcDef.template === 'clerk' ? 'คืนค่าบทสนทนา Courier Guild Clerk เดิมแล้ว' : 'ถอดบทสนทนาออกจาก NPC แล้ว' };
    }

    throw new Error('Unsupported studio operation');
  }
}
