export type AnimationCategory = 'idle' | 'work' | 'social' | 'music' | 'guard';

export interface AnimationPreset {
  id: string;
  label: string;
  labelTh: string;
  category: AnimationCategory;
  event: string;
  loop: boolean;
}

export interface AnimationProfile {
  version: 1;
  id: string;
  event: string;
  nonce: number;
}

export const RESET_ANIMATION_EVENT = 'IdleForceDefaultState';

/**
 * Strictly allowlisted Skyrim SE animation events verified directly against
 * real Skyrim.esm IDLE ENAM records and Skyrim - Animations.bsa Havok behavior graphs.
 * Clients may only select by preset ID; arbitrary event strings are refused.
 */
export const ANIMATION_CATALOG: readonly AnimationPreset[] = [
  { id: 'default', label: 'Standing Default', labelTh: 'ยืนปกติ (รีเซ็ตท่า)', category: 'idle', event: RESET_ANIMATION_EVENT, loop: false },
  { id: 'arms-crossed', label: 'Arms Crossed', labelTh: 'ยืนกอดอก', category: 'idle', event: 'OffsetArmsCrossedStart', loop: true },
  { id: 'hands-behind-back', label: 'Hands Behind Back', labelTh: 'ยืนไพล่หลัง', category: 'idle', event: 'IdleHandsBehindBack', loop: true },
  { id: 'warm-hands', label: 'Warm Hands', labelTh: 'ผิงไฟอุ่นมือ (ยืน)', category: 'idle', event: 'IdleWarmHandsStanding', loop: true },
  { id: 'warm-hands-crouched', label: 'Warm Hands Crouched', labelTh: 'นั่งผิงไฟอุ่นมือ', category: 'idle', event: 'IdleWarmHandsCrouched', loop: true },
  { id: 'warm-arms', label: 'Warm Arms (Cold)', labelTh: 'กอดแขนกันหนาว', category: 'idle', event: 'IdleWarmArms', loop: true },
  { id: 'sit-cross-legged', label: 'Sit Cross-Legged', labelTh: 'นั่งขัดสมาธิกับพื้น', category: 'idle', event: 'IdleSitCrossLeggedEnter', loop: true },
  { id: 'pray', label: 'Praying', labelTh: 'ยืนสวดภาวนา', category: 'idle', event: 'IdlePray', loop: true },
  { id: 'pray-crouched', label: 'Kneel & Pray', labelTh: 'คุกเข่าสวดภาวนา', category: 'idle', event: 'IdlePrayCrouchedEnter', loop: true },
  { id: 'kneel-blessing', label: 'Kneel for Blessing', labelTh: 'คุกเข่าขอพร', category: 'idle', event: 'IdleBlessingKneelEnter', loop: true },
  { id: 'meditate', label: 'Meditate', labelTh: 'นั่งสมาธิ', category: 'idle', event: 'IdleGreybeardMeditateEnter', loop: true },
  { id: 'study-read', label: 'Study / Inspect', labelTh: 'ตรวจสอบเอกสาร', category: 'work', event: 'IdleStudy', loop: true },
  { id: 'write-ledger', label: 'Read Note / Ledger', labelTh: 'อ่านบันทึก/บัญชี', category: 'work', event: 'IdleNoteRead', loop: true },
  { id: 'read-book', label: 'Read Book', labelTh: 'ยืนอ่านหนังสือ', category: 'work', event: 'IdleBook_Read', loop: true },
  { id: 'sweep', label: 'Sweep Floor', labelTh: 'กวาดพื้น', category: 'work', event: 'idleLooseSweepingStart', loop: true },
  { id: 'wipe-brow', label: 'Wipe Brow', labelTh: 'ปาดเหงื่อ', category: 'work', event: 'IdleWipeBrow', loop: false },
  { id: 'drink-tankard', label: 'Drink Tankard', labelTh: 'ดื่มจากเหยือก', category: 'social', event: 'idleDrinkingStandingStart', loop: true },
  { id: 'eat-bread', label: 'Eat Ration', labelTh: 'กินอาหาร', category: 'social', event: 'idleEatingStandingStart', loop: true },
  { id: 'wave', label: 'Friendly Wave', labelTh: 'โบกมือทักทาย', category: 'social', event: 'IdleWave', loop: false },
  { id: 'applause', label: 'Applause', labelTh: 'ปรบมือ', category: 'social', event: 'IdleApplaud3', loop: false },
  { id: 'cheer', label: 'Cheer', labelTh: 'โห่ร้องเชียร์', category: 'social', event: 'IdleCivilWarCheer', loop: false },
  { id: 'laugh', label: 'Laugh', labelTh: 'หัวเราะ', category: 'social', event: 'IdleLaugh', loop: false },
  { id: 'play-lute', label: 'Play Lute', labelTh: 'ดีดพิณ (Lute)', category: 'music', event: 'IdleLuteStart', loop: true },
  { id: 'play-flute', label: 'Play Flute', labelTh: 'เป่าขลุ่ย (Flute)', category: 'music', event: 'IdleFluteStart', loop: true },
  { id: 'play-drum', label: 'Play Drum', labelTh: 'ตีกลอง (Drum)', category: 'music', event: 'IdleDrumStart', loop: true },
  { id: 'guard-salute', label: 'Guard Salute', labelTh: 'ทำความเคารพยาม', category: 'guard', event: 'IdleSalute', loop: false },
  { id: 'guard-attention', label: 'Hold Watch', labelTh: 'ยืนคุมเชิง/เฝ้ายาม', category: 'guard', event: 'IdleExamine', loop: true },
  { id: 'clean-sword', label: 'Clean Sword', labelTh: 'เช็ดดาบ', category: 'guard', event: 'IdleCleanSword', loop: true },
];

const BY_ID = new Map<string, AnimationPreset>(ANIMATION_CATALOG.map(entry => [entry.id, entry]));

export function findAnimation(id: unknown): AnimationPreset | undefined {
  if (typeof id !== 'string') return undefined;
  return BY_ID.get(id);
}

export function validateAnimationProfile(value: unknown): AnimationProfile | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid NPC animation profile');
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort().join(',');
  if (keys !== 'event,id,nonce,version') throw new Error('Invalid NPC animation profile fields');
  if (obj.version !== 1) throw new Error('Unsupported NPC animation profile version');
  if (typeof obj.id !== 'string') throw new Error('Invalid NPC animation ID');
  const preset = BY_ID.get(obj.id);
  if (!preset || obj.event !== preset.event) throw new Error('Animation profile is not allowlisted');
  if (typeof obj.nonce !== 'number' || !Number.isSafeInteger(obj.nonce) || obj.nonce < 0) {
    throw new Error('Invalid NPC animation nonce');
  }
  return { version: 1, id: preset.id, event: preset.event, nonce: obj.nonce };
}
