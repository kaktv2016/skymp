import { randomUUID, createHash } from 'node:crypto';
import { EconomyJournal } from '../economy/journal';
import { AppearanceData, sanitizeAppearanceData } from './appearance-validation';
import { EquipmentEntry, validateEquipmentProfile } from './item-catalog';

export interface AppearancePreset {
  id: string;
  name: string;
  author: string;
  createdAt: number;
  appearance: AppearanceData;
}

export interface OutfitPreset {
  id: string;
  name: string;
  author: string;
  createdAt: number;
  items: EquipmentEntry[];
}

interface AppearancePresetMeta {
  id: string;
  name: string;
  author: string;
  createdAt: number;
  isFemale: boolean;
  raceId: number;
  weight: number;
}

interface OutfitPresetMeta {
  id: string;
  name: string;
  author: string;
  createdAt: number;
  itemCount: number;
}

interface PresetIndex {
  schema: 1;
  appearancePresets: AppearancePresetMeta[];
  outfitPresets: OutfitPresetMeta[];
}

const INDEX_KEY = createHash('sha256').update('frostveil:npc-presets:index:v1').digest('hex');
const dataKey = (kind: 'app' | 'outfit', id: string) =>
  createHash('sha256').update(`frostveil:npc-preset:${kind}:${id}`).digest('hex');
const MAX_PRESETS_PER_KIND = 128;

function validName(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || [...value].length > 48 || /[\x00-\x1f\x7f-\x9f]/.test(value)) {
    throw new Error('Preset name must be 1-48 safe characters');
  }
  return value.trim();
}

function validAuthor(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 128) {
    throw new Error('Invalid preset author');
  }
  return value.trim();
}

function validateIndex(raw: unknown): PresetIndex {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid NPC preset index');
  const obj = raw as Record<string, unknown>;
  if (Object.keys(obj).sort().join(',') !== 'appearancePresets,outfitPresets,schema' || obj.schema !== 1) {
    throw new Error('Invalid NPC preset index schema');
  }
  if (!Array.isArray(obj.appearancePresets) || obj.appearancePresets.length > MAX_PRESETS_PER_KIND) {
    throw new Error('Invalid appearance preset index');
  }
  if (!Array.isArray(obj.outfitPresets) || obj.outfitPresets.length > MAX_PRESETS_PER_KIND) {
    throw new Error('Invalid outfit preset index');
  }
  const appIds = new Set<string>();
  const appearancePresets: AppearancePresetMeta[] = obj.appearancePresets.map(entry => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('Invalid appearance preset meta');
    const e = entry as Record<string, unknown>;
    if (typeof e.id !== 'string' || !/^[a-f0-9-]{8,64}$/.test(e.id) || appIds.has(e.id)) throw new Error('Invalid preset ID');
    appIds.add(e.id);
    if (typeof e.createdAt !== 'number' || !Number.isFinite(e.createdAt)) throw new Error('Invalid preset timestamp');
    if (typeof e.isFemale !== 'boolean' || typeof e.raceId !== 'number' || typeof e.weight !== 'number') {
      throw new Error('Invalid appearance preset summary');
    }
    return {
      id: e.id,
      name: validName(e.name),
      author: validAuthor(e.author),
      createdAt: e.createdAt,
      isFemale: e.isFemale,
      raceId: e.raceId >>> 0,
      weight: e.weight,
    };
  });
  const outfitIds = new Set<string>();
  const outfitPresets: OutfitPresetMeta[] = obj.outfitPresets.map(entry => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('Invalid outfit preset meta');
    const e = entry as Record<string, unknown>;
    if (typeof e.id !== 'string' || !/^[a-f0-9-]{8,64}$/.test(e.id) || outfitIds.has(e.id)) throw new Error('Invalid preset ID');
    outfitIds.add(e.id);
    if (typeof e.createdAt !== 'number' || !Number.isFinite(e.createdAt)) throw new Error('Invalid preset timestamp');
    if (typeof e.itemCount !== 'number' || !Number.isInteger(e.itemCount) || e.itemCount < 0 || e.itemCount > 16) {
      throw new Error('Invalid outfit preset summary');
    }
    return {
      id: e.id,
      name: validName(e.name),
      author: validAuthor(e.author),
      createdAt: e.createdAt,
      itemCount: e.itemCount,
    };
  });
  return { schema: 1, appearancePresets, outfitPresets };
}

/**
 * Durable server-authoritative store for reusable Appearance and Outfit presets.
 * Uses per-preset journal keys for payloads so 128 appearance + 128 outfit presets
 * never approach per-record byte limits.
 */
export class NpcPresetStore {
  private readonly journal: EconomyJournal;
  private index: PresetIndex = { schema: 1, appearancePresets: [], outfitPresets: [] };

  constructor(directory: string, private readonly now = Date.now) {
    this.journal = new EconomyJournal(directory, undefined, undefined, 256 * 1024);
    try {
      const saved = this.journal.read(INDEX_KEY);
      if (saved !== null) this.index = validateIndex(saved);
    } catch (error) {
      this.journal.close();
      throw error;
    }
  }

  private saveIndex(next: PresetIndex): void {
    const checked = validateIndex(next);
    this.journal.append(INDEX_KEY, checked);
    this.index = checked;
  }

  listSummary() {
    return {
      appearancePresets: this.index.appearancePresets.map(p => ({ ...p })),
      outfitPresets: this.index.outfitPresets.map(p => ({ ...p })),
    };
  }

  getAppearancePreset(id: string): AppearancePreset | undefined {
    const meta = this.index.appearancePresets.find(p => p.id === id);
    if (!meta) return undefined;
    const raw = this.journal.peek(dataKey('app', id));
    if (!raw) return undefined;
    return {
      id: meta.id,
      name: meta.name,
      author: meta.author,
      createdAt: meta.createdAt,
      appearance: sanitizeAppearanceData(raw),
    };
  }

  getOutfitPreset(id: string): OutfitPreset | undefined {
    const meta = this.index.outfitPresets.find(p => p.id === id);
    if (!meta) return undefined;
    const raw = this.journal.peek(dataKey('outfit', id));
    if (!raw) return undefined;
    const checked = validateEquipmentProfile({ version: 1, revision: 1, items: raw });
    return {
      id: meta.id,
      name: meta.name,
      author: meta.author,
      createdAt: meta.createdAt,
      items: checked!.items,
    };
  }

  saveAppearancePreset(name: string, appearance: unknown, author: string): AppearancePreset {
    if (this.index.appearancePresets.length >= MAX_PRESETS_PER_KIND) {
      throw new Error(`Appearance preset limit reached (${MAX_PRESETS_PER_KIND})`);
    }
    const safeName = validName(name);
    const safeAuthor = validAuthor(author);
    const sanitized = sanitizeAppearanceData(appearance, safeName);
    const id = randomUUID();
    const createdAt = this.now();
    // Write payload durably before updating index pointer.
    this.journal.append(dataKey('app', id), sanitized);
    this.saveIndex({
      ...this.index,
      appearancePresets: [
        ...this.index.appearancePresets,
        { id, name: safeName, author: safeAuthor, createdAt, isFemale: sanitized.isFemale, raceId: sanitized.raceId, weight: sanitized.weight },
      ],
    });
    return { id, name: safeName, author: safeAuthor, createdAt, appearance: structuredClone(sanitized) };
  }

  deleteAppearancePreset(id: string): boolean {
    const next = this.index.appearancePresets.filter(p => p.id !== id);
    if (next.length === this.index.appearancePresets.length) return false;
    this.saveIndex({ ...this.index, appearancePresets: next });
    return true;
  }

  saveOutfitPreset(name: string, items: unknown, author: string): OutfitPreset {
    if (this.index.outfitPresets.length >= MAX_PRESETS_PER_KIND) {
      throw new Error(`Outfit preset limit reached (${MAX_PRESETS_PER_KIND})`);
    }
    const safeName = validName(name);
    const safeAuthor = validAuthor(author);
    const checked = validateEquipmentProfile({ version: 1, revision: 1, items });
    const id = randomUUID();
    const createdAt = this.now();
    this.journal.append(dataKey('outfit', id), checked!.items);
    this.saveIndex({
      ...this.index,
      outfitPresets: [
        ...this.index.outfitPresets,
        { id, name: safeName, author: safeAuthor, createdAt, itemCount: checked!.items.length },
      ],
    });
    return { id, name: safeName, author: safeAuthor, createdAt, items: structuredClone(checked!.items) };
  }

  deleteOutfitPreset(id: string): boolean {
    const next = this.index.outfitPresets.filter(p => p.id !== id);
    if (next.length === this.index.outfitPresets.length) return false;
    this.saveIndex({ ...this.index, outfitPresets: next });
    return true;
  }

  close(): void {
    this.journal.close();
  }
}
