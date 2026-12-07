/**
 * Strict schema validation & sanitization for SkyMP Appearance payloads
 * matching C++ `Appearance::Serialize` in `skymp5-server/cpp/server_guest_lib/Appearance.h`.
 */

export interface AppearanceTint {
  texturePath: string;
  argb: number;
  type: number;
}

export interface AppearanceData {
  isFemale: boolean;
  raceId: number;
  weight: number;
  skinColor: number;
  hairColor: number;
  headpartIds: number[];
  headTextureSetId: number;
  options: number[];
  presets: number[];
  tints: AppearanceTint[];
  name: string;
}

export interface AppearanceProfile {
  version: 1;
  source: 'admin-clone' | 'preset';
  presetId?: string;
  appearance: AppearanceData;
}

const MAX_APPEARANCE_BYTES = 32 * 1024;
const MAX_HEADPARTS = 64;
const MAX_OPTIONS = 64;
const MAX_PRESETS = 32;
const MAX_TINTS = 128;
const MAX_FLOAT32 = 3.5e38; // Skyrim SE uses FLT_MAX (~3.4028e38) in unused FaceMorph slots (e.g., options[18])

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isUint32(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

function isInt32(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff;
}

function isSafeString(value: unknown, maxLen: number): value is string {
  return typeof value === 'string' && value.length <= maxLen && !/[\x00-\x1f\x7f-\x9f]/.test(value);
}

export function sanitizeAppearanceData(raw: unknown, overrideName?: string): AppearanceData {
  if (!isRecord(raw)) throw new Error('Invalid appearance payload');
  if (typeof raw.isFemale !== 'boolean') throw new Error('Invalid appearance isFemale');
  if (!isUint32(raw.raceId) || raw.raceId === 0) throw new Error('Invalid appearance raceId');
  if (typeof raw.weight !== 'number' || !Number.isFinite(raw.weight) || raw.weight < 0 || raw.weight > 100) {
    throw new Error('Invalid appearance weight');
  }
  if (!isInt32(raw.skinColor)) throw new Error('Invalid appearance skinColor');
  if (!isInt32(raw.hairColor)) throw new Error('Invalid appearance hairColor');
  if (!isUint32(raw.headTextureSetId)) throw new Error('Invalid appearance headTextureSetId');

  if (!Array.isArray(raw.headpartIds) || raw.headpartIds.length > MAX_HEADPARTS || !raw.headpartIds.every(isUint32)) {
    throw new Error('Invalid appearance headpartIds');
  }
  if (!Array.isArray(raw.options) || raw.options.length > MAX_OPTIONS || !raw.options.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= MAX_FLOAT32)) {
    throw new Error('Invalid appearance options');
  }
  if (!Array.isArray(raw.presets) || raw.presets.length > MAX_PRESETS || !raw.presets.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= MAX_FLOAT32)) {
    throw new Error('Invalid appearance presets');
  }
  if (!Array.isArray(raw.tints) || raw.tints.length > MAX_TINTS) {
    throw new Error('Invalid appearance tints');
  }
  const tints: AppearanceTint[] = [];
  for (const item of raw.tints) {
    if (!isRecord(item)) throw new Error('Invalid appearance tint entry');
    if (!isSafeString(item.texturePath, 260) || item.texturePath.includes('..')) {
      throw new Error('Invalid appearance tint texturePath');
    }
    if (!isInt32(item.argb)) throw new Error('Invalid appearance tint argb');
    if (!isInt32(item.type)) throw new Error('Invalid appearance tint type');
    tints.push({
      texturePath: item.texturePath,
      argb: item.argb | 0,
      type: item.type | 0,
    });
  }

  const rawName = overrideName ?? (typeof raw.name === 'string' ? raw.name : '');
  if (!isSafeString(rawName, 64)) throw new Error('Invalid appearance name');

  const sanitized: AppearanceData = {
    isFemale: raw.isFemale,
    raceId: raw.raceId >>> 0,
    weight: Math.round(raw.weight * 100) / 100,
    skinColor: raw.skinColor | 0,
    hairColor: raw.hairColor | 0,
    headpartIds: raw.headpartIds.map(v => v >>> 0),
    headTextureSetId: raw.headTextureSetId >>> 0,
    options: raw.options.map(v => Number(v)),
    presets: raw.presets.map(v => Number(v)),
    tints,
    name: rawName,
  };
  if (Buffer.byteLength(JSON.stringify(sanitized), 'utf8') > MAX_APPEARANCE_BYTES) {
    throw new Error('Appearance payload exceeds maximum size');
  }
  return sanitized;
}

export function validateAppearanceProfile(value: unknown): AppearanceProfile | null {
  if (value === null) return null;
  if (!isRecord(value)) throw new Error('Invalid NPC appearance profile');
  const keys = Object.keys(value).filter(k => k !== 'presetId').sort().join(',');
  if (keys !== 'appearance,source,version') throw new Error('Invalid NPC appearance profile fields');
  if (value.version !== 1) throw new Error('Unsupported NPC appearance profile version');
  if (value.source !== 'admin-clone' && value.source !== 'preset') throw new Error('Invalid NPC appearance source');
  if (value.presetId !== undefined && (typeof value.presetId !== 'string' || !/^[a-f0-9-]{8,64}$/.test(value.presetId))) {
    throw new Error('Invalid NPC appearance presetId');
  }
  const appearance = sanitizeAppearanceData(value.appearance);
  return {
    version: 1,
    source: value.source,
    ...(value.presetId !== undefined ? { presetId: value.presetId } : {}),
    appearance,
  };
}
