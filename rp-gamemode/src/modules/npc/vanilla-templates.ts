export interface StudioTemplateInfo {
  id: string;
  displayName: string;
  category: 'custom' | 'civic' | 'guard' | 'trade' | 'arcane' | 'tavern';
  description: string;
  base: string;
  baseId: number;
  supportsAppearance: boolean;
  isLegacy: boolean;
}

export interface TemplateNativeProbe {
  lookupEspmRecordById(id: number): { record?: { type: string } };
  getIdFromDesc?(desc: string): number;
}

export const STUDIO_CUSTOM_TEMPLATE = 'studio-custom';
export const STUDIO_TEMPLATE_PREFIX = 'studio-';

interface RawTemplateSpec {
  id: string;
  displayName: string;
  category: StudioTemplateInfo['category'];
  description: string;
  base: string;
  fallbackBaseId: number;
  supportsAppearance: boolean;
  isLegacy: boolean;
}

const RAW_STUDIO_TEMPLATES: readonly RawTemplateSpec[] = [
  {
    id: STUDIO_CUSTOM_TEMPLATE,
    displayName: 'Custom Character (RaceMenu)',
    category: 'custom',
    description: 'NPC รูปลักษณ์อิสระ — โคลนหน้าตาจากตัวละครแอดมิน (RaceMenu) และสลับ Preset สดได้',
    base: '7:Skyrim.esm',
    fallbackBaseId: 0x7,
    supportsAppearance: true,
    isLegacy: false,
  },
  {
    id: 'clerk',
    displayName: 'Courier Guild Clerk',
    category: 'civic',
    description: 'เสมียนกิลด์ส่งสารดั้งเดิม (Vanilla Clerk base)',
    base: '39f83:Skyrim.esm',
    fallbackBaseId: 0x39f83,
    supportsAppearance: false,
    isLegacy: true,
  },
  {
    id: 'studio-villager-m',
    displayName: 'Villager (Male)',
    category: 'civic',
    description: 'ชาวบ้านชาย (Sven — Nord, Skyrim.esm)',
    base: '1347f:Skyrim.esm',
    fallbackBaseId: 0x1347f,
    supportsAppearance: false,
    isLegacy: false,
  },
  {
    id: 'studio-villager-f',
    displayName: 'Villager (Female)',
    category: 'civic',
    description: 'ชาวบ้านหญิง (Ysolda — Nord, Skyrim.esm)',
    base: '13bab:Skyrim.esm',
    fallbackBaseId: 0x13bab,
    supportsAppearance: false,
    isLegacy: false,
  },
  {
    id: 'studio-guard',
    displayName: 'Hold Guard',
    category: 'guard',
    description: 'นายทหารยามประจำเมือง (Commander Caius — Skyrim.esm)',
    base: '38257:Skyrim.esm',
    fallbackBaseId: 0x38257,
    supportsAppearance: false,
    isLegacy: false,
  },
  {
    id: 'studio-merchant',
    displayName: 'General Merchant',
    category: 'trade',
    description: 'พ่อค้าทั่วไป (Belethor — Breton, Skyrim.esm)',
    base: '13ba1:Skyrim.esm',
    fallbackBaseId: 0x13ba1,
    supportsAppearance: false,
    isLegacy: false,
  },
  {
    id: 'studio-blacksmith',
    displayName: 'Town Blacksmith',
    category: 'trade',
    description: 'ช่างตีเหล็กประจำเมือง (Alvor — Nord, Skyrim.esm)',
    base: '13475:Skyrim.esm',
    fallbackBaseId: 0x13475,
    supportsAppearance: false,
    isLegacy: false,
  },
  {
    id: 'studio-innkeeper',
    displayName: 'Innkeeper',
    category: 'tavern',
    description: 'เจ้าของโรงเตี๊ยม (Hulda — Nord, Skyrim.esm)',
    base: '13ba3:Skyrim.esm',
    fallbackBaseId: 0x13ba3,
    supportsAppearance: false,
    isLegacy: false,
  },
  {
    id: 'studio-mage',
    displayName: 'Court Mage',
    category: 'arcane',
    description: 'จอมเวทประจำเมือง (Farengar — Nord, Skyrim.esm)',
    base: '13bbb:Skyrim.esm',
    fallbackBaseId: 0x13bbb,
    supportsAppearance: false,
    isLegacy: false,
  },
  {
    id: 'studio-bard',
    displayName: 'Tavern Bard',
    category: 'tavern',
    description: 'นักดนตรีประจำโรงเตี๊ยม (Mikael — Nord, Skyrim.esm)',
    base: '1a670:Skyrim.esm',
    fallbackBaseId: 0x1a670,
    supportsAppearance: false,
    isLegacy: false,
  },
  {
    id: 'studio-scout',
    displayName: 'Wood Elf Scout',
    category: 'guard',
    description: 'นายพราน/หน่วยสอดแนม (Faendal — Bosmer, Skyrim.esm)',
    base: '13480:Skyrim.esm',
    fallbackBaseId: 0x13480,
    supportsAppearance: false,
    isLegacy: false,
  },
];

export function isStudioTemplateId(id: string): boolean {
  return id === STUDIO_CUSTOM_TEMPLATE || RAW_STUDIO_TEMPLATES.some(t => t.id === id && t.id !== 'clerk');
}

export function studioTemplateSpec(id: string): StudioTemplateInfo | null {
  const spec = RAW_STUDIO_TEMPLATES.find(t => t.id === id);
  if (!spec) return null;
  return {
    id: spec.id,
    displayName: spec.displayName,
    category: spec.category,
    description: spec.description,
    base: spec.base,
    baseId: spec.fallbackBaseId,
    supportsAppearance: spec.supportsAppearance,
    isLegacy: spec.isLegacy,
  };
}

function resolveId(spec: RawTemplateSpec, native?: TemplateNativeProbe): number {
  if (spec.id === STUDIO_CUSTOM_TEMPLATE) return 0x7;
  if (native && typeof native.getIdFromDesc === 'function') {
    try {
      const resolved = native.getIdFromDesc(spec.base);
      if (Number.isInteger(resolved) && resolved > 0) return resolved;
    } catch {
      // Fall back to canonical Skyrim.esm FormID when plugin index is 0.
    }
  }
  return spec.fallbackBaseId;
}

export function resolveStudioTemplate(id: string, native?: TemplateNativeProbe): StudioTemplateInfo | null {
  const spec = RAW_STUDIO_TEMPLATES.find(t => t.id === id);
  if (!spec) return null;
  const baseId = resolveId(spec, native);
  if (spec.id !== STUDIO_CUSTOM_TEMPLATE && native) {
    try {
      const rec = native.lookupEspmRecordById(baseId)?.record;
      if (rec?.type !== 'NPC_') return null;
    } catch {
      return null;
    }
  }
  return {
    id: spec.id,
    displayName: spec.displayName,
    category: spec.category,
    description: spec.description,
    base: spec.base,
    baseId,
    supportsAppearance: spec.supportsAppearance,
    isLegacy: spec.isLegacy,
  };
}

export function listStudioTemplates(native?: TemplateNativeProbe): StudioTemplateInfo[] {
  const result: StudioTemplateInfo[] = [];
  for (const spec of RAW_STUDIO_TEMPLATES) {
    const resolved = resolveStudioTemplate(spec.id, native);
    if (resolved) result.push(resolved);
  }
  return result;
}
