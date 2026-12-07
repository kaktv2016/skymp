import { createHash } from 'node:crypto';

export type EquipmentSlot =
  | 'head'
  | 'body'
  | 'hands'
  | 'feet'
  | 'accessory'
  | 'weapon-right'
  | 'weapon-left';

export interface CatalogItem {
  desc: string;
  baseId: number;
  name: string;
  slot: EquipmentSlot;
  recordType: 'ARMO' | 'WEAP';
  category: string;
  source: 'catalog' | 'admin-worn' | 'admin-bag';
  isMod?: boolean;
  thumbKey?: string;
}

export type CatalogOriginFilter = 'all' | 'vanilla' | 'mod';

export interface ModCatalogSeed {
  desc: string;
  name?: string;
  slot?: EquipmentSlot;
  category?: string;
}

const OFFICIAL_PLUGINS = new Set([
  'skyrim.esm',
  'update.esm',
  'dawnguard.esm',
  'hearthfires.esm',
  'dragonborn.esm',
]);

export function isModFormDesc(desc: string): boolean {
  const idx = desc.indexOf(':');
  if (idx < 0) return false;
  return !OFFICIAL_PLUGINS.has(desc.slice(idx + 1).toLowerCase());
}

/**
 * Deterministic, collision-free hex-hash thumbnail key (strictly `item_[0-9a-f]{16}`).
 * Using hex-only digits guarantees zero path traversal and avoids SkyMP ui.ts's
 * unescaped `/.es[mpl]/` and `/.bsa/` static-file 403 filters for all vanilla & mod plugins.
 */
export function thumbKeyForDesc(desc: string): string {
  const normalized = normalizeFormDesc(desc);
  return 'item_' + createHash('sha256').update(normalized.toLowerCase()).digest('hex').slice(0, 16);
}

export interface EquipmentEntry {
  desc: string;
  name: string;
  slot: EquipmentSlot;
  wornLeft?: boolean;
}

export interface EquipmentProfile {
  version: 1;
  revision: number;
  items: EquipmentEntry[];
}

export interface ItemCatalogNative {
  lookupEspmRecordById(id: number): {
    record?: {
      type: string;
      editorId?: string;
      fields?: readonly { type: string; data: Uint8Array }[];
    };
  };
  getIdFromDesc?(desc: string): number;
  getDescFromId?(id: number): string;
  getLocalizedString?(id: number): string;
  get?(id: number, key: string): unknown;
}

const VALID_SLOTS: readonly EquipmentSlot[] = [
  'head',
  'body',
  'hands',
  'feet',
  'accessory',
  'weapon-right',
  'weapon-left',
];

const FORM_DESC_RE = /^[a-f0-9]{1,6}:[A-Za-z0-9][A-Za-z0-9 _.-]*\.(esm|esp|esl)$/i;

/** Skyrim SE BOD2 / BODT biped slot bitmask constants. */
const SLOT_HEAD = 0x00000001 | 0x00000002 | 0x00001000 | 0x00000800; // Head, Hair, Circlet, LongHair
const SLOT_BODY = 0x00000004; // Body
const SLOT_HANDS = 0x00000008 | 0x00000010; // Hands, Forearms
const SLOT_FEET = 0x00000080 | 0x00000100; // Feet, Calves
const SLOT_SHIELD = 0x00000200; // Shield
const SLOT_ACCESSORY = 0x00000020 | 0x00000040 | 0x00004000; // Amulet, Ring, Ears

interface RawCatalogSeed {
  desc: string;
  name: string;
  slot: EquipmentSlot;
  recordType: 'ARMO' | 'WEAP';
  category: string;
}

/**
 * Curated iconic Skyrim SE + official DLC clothes, armors, accessories, and weapons.
 * Every entry is verified at boot against loaded ESM records via `lookupEspmRecordById`.
 */
const CURATED_SEEDS: readonly RawCatalogSeed[] = [
  // --- HEAD ---
  { desc: 'cee7c:Skyrim.esm', name: 'Fine Hat', slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '6c1d8:Skyrim.esm', name: 'Fur-Trimmed Cloak Hood', slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '209a6:Skyrim.esm', name: 'Merchant Hat', slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '86985:Skyrim.esm', name: 'Chef Hat', slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: 'e0dd0:Skyrim.esm', name: 'Wedding Wreath', slot: 'head', recordType: 'ARMO', category: 'Noble' },
  { desc: '166d5:Skyrim.esm', name: 'Gold & Ruby Circlet', slot: 'head', recordType: 'ARMO', category: 'Noble' },
  { desc: '166d3:Skyrim.esm', name: 'Silver & Sapphire Circlet', slot: 'head', recordType: 'ARMO', category: 'Noble' },
  { desc: '12e4d:Skyrim.esm', name: 'Iron Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '13954:Skyrim.esm', name: 'Steel Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '13959:Skyrim.esm', name: 'Steel Plate Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '13922:Skyrim.esm', name: 'Leather Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '21615:Skyrim.esm', name: 'Whiterun Guard Helmet', slot: 'head', recordType: 'ARMO', category: 'Guard' },
  { desc: '13962:Skyrim.esm', name: 'Ebony Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '1393a:Skyrim.esm', name: 'Glass Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '1391d:Skyrim.esm', name: 'Elven Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '136d4:Skyrim.esm', name: 'Imperial Light Helmet', slot: 'head', recordType: 'ARMO', category: 'Guard' },
  { desc: '12e8a:Skyrim.esm', name: 'Apprentice Hood', slot: 'head', recordType: 'ARMO', category: 'Mage' },
  { desc: 'd2a64:Skyrim.esm', name: 'Adept Hood', slot: 'head', recordType: 'ARMO', category: 'Mage' },
  { desc: '646a7:Skyrim.esm', name: 'Mage Hood', slot: 'head', recordType: 'ARMO', category: 'Mage' },
  { desc: '5a9df:Skyrim.esm', name: 'Execution Hood', slot: 'head', recordType: 'ARMO', category: 'Civilian' },

  // --- BODY (Civilian / Noble / Trade / Tavern) ---
  { desc: '3452e:Skyrim.esm', name: 'Farm Clothes', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '209a5:Skyrim.esm', name: 'Merchant Clothes', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '6c1d9:Skyrim.esm', name: 'Miner Clothes', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '261c0:Skyrim.esm', name: 'Blacksmith Apron', slot: 'body', recordType: 'ARMO', category: 'Trade' },
  { desc: 'd191f:Skyrim.esm', name: 'Tavern Clothes', slot: 'body', recordType: 'ARMO', category: 'Tavern' },
  { desc: '86984:Skyrim.esm', name: 'Chef Tunic', slot: 'body', recordType: 'ARMO', category: 'Tavern' },
  { desc: 'cee76:Skyrim.esm', name: 'Fine Clothes (Blue/Gold)', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'cee6e:Skyrim.esm', name: 'Fine Clothes (Red/Gold)', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'cee80:Skyrim.esm', name: 'Fine Clothes (Green)', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: '3ca00:Skyrim.esm', name: 'Noble Clothes (Jarl)', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: '8698c:Skyrim.esm', name: 'Emperor Robes', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'e84c1:Skyrim.esm', name: 'Barkeeper Clothes', slot: 'body', recordType: 'ARMO', category: 'Tavern' },
  { desc: '646a9:Skyrim.esm', name: 'Belted Tunic', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '4223b:Skyrim.esm', name: 'Roughspun Tunic', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '209a8:Skyrim.esm', name: 'Mourner Clothes', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '88956:Skyrim.esm', name: 'Radiant Raiment Fine Clothes', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'e0dcf:Skyrim.esm', name: 'Wedding Dress', slot: 'body', recordType: 'ARMO', category: 'Noble' },

  // --- BODY (Mage & Guild) ---
  { desc: '12e86:Skyrim.esm', name: 'Novice Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: 'd2a63:Skyrim.esm', name: 'Adept Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: '7c932:Skyrim.esm', name: 'Archmage Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: 'c5d11:Skyrim.esm', name: 'Necromancer Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: '65bb9:Skyrim.esm', name: 'Monk Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: '36584:Skyrim.esm', name: 'Thieves Guild Armor', slot: 'body', recordType: 'ARMO', category: 'Guild' },
  { desc: 'd3ac3:Skyrim.esm', name: 'Guild Master Armor', slot: 'body', recordType: 'ARMO', category: 'Guild' },
  { desc: 'fcc0f:Skyrim.esm', name: 'Nightingale Armor', slot: 'body', recordType: 'ARMO', category: 'Guild' },
  { desc: 'd2844:Skyrim.esm', name: 'Shrouded Armor', slot: 'body', recordType: 'ARMO', category: 'Guild' },
  { desc: 'cae15:Skyrim.esm', name: 'Wolf Armor (Companions)', slot: 'body', recordType: 'ARMO', category: 'Guild' },

  // --- BODY (Guards & Military) ---
  { desc: '214eb:Skyrim.esm', name: 'Whiterun Guard Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '214ef:Skyrim.esm', name: 'Riften Guard Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '214f1:Skyrim.esm', name: 'Solitude Guard Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '214f4:Skyrim.esm', name: 'Windhelm Guard Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '214ec:Skyrim.esm', name: 'Markarth Guard Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '214ee:Skyrim.esm', name: 'Falkreath Guard Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '136d5:Skyrim.esm', name: 'Imperial Light Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '136d6:Skyrim.esm', name: 'Imperial Heavy Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: 'a6d7b:Skyrim.esm', name: 'Stormcloak Cuirass', slot: 'body', recordType: 'ARMO', category: 'Guard' },

  // --- BODY (Standard Armors) ---
  { desc: '6f393:Skyrim.esm', name: 'Fur Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13911:Skyrim.esm', name: 'Hide Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13920:Skyrim.esm', name: 'Leather Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '12e49:Skyrim.esm', name: 'Iron Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13952:Skyrim.esm', name: 'Steel Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '1395c:Skyrim.esm', name: 'Steel Plate Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '1394d:Skyrim.esm', name: 'Dwarven Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '896a3:Skyrim.esm', name: 'Elven Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13939:Skyrim.esm', name: 'Glass Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13961:Skyrim.esm', name: 'Ebony Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '1396b:Skyrim.esm', name: 'Daedric Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },

  // --- HANDS ---
  { desc: '12e46:Skyrim.esm', name: 'Iron Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '13953:Skyrim.esm', name: 'Steel Cuffed Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '1395d:Skyrim.esm', name: 'Steel Plate Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '13921:Skyrim.esm', name: 'Leather Bracers', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '13912:Skyrim.esm', name: 'Hide Bracers', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '6f398:Skyrim.esm', name: 'Fur Bracers', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '136d3:Skyrim.esm', name: 'Imperial Light Bracers', slot: 'hands', recordType: 'ARMO', category: 'Guard' },
  { desc: '13963:Skyrim.esm', name: 'Ebony Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '1393b:Skyrim.esm', name: 'Glass Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '36583:Skyrim.esm', name: 'Thieves Guild Gloves', slot: 'hands', recordType: 'ARMO', category: 'Guild' },
  { desc: 'fcc0d:Skyrim.esm', name: 'Nightingale Gloves', slot: 'hands', recordType: 'ARMO', category: 'Guild' },
  { desc: '65bbe:Skyrim.esm', name: 'Fine Armguards', slot: 'hands', recordType: 'ARMO', category: 'Civilian' },

  // --- FEET ---
  { desc: 'cee78:Skyrim.esm', name: 'Fine Boots', slot: 'feet', recordType: 'ARMO', category: 'Noble' },
  { desc: '209a7:Skyrim.esm', name: 'Merchant Boots', slot: 'feet', recordType: 'ARMO', category: 'Civilian' },
  { desc: '3452f:Skyrim.esm', name: 'Farm Boots', slot: 'feet', recordType: 'ARMO', category: 'Civilian' },
  { desc: '6c1da:Skyrim.esm', name: 'Miner Boots', slot: 'feet', recordType: 'ARMO', category: 'Civilian' },
  { desc: 'd1921:Skyrim.esm', name: 'Tavern Boots', slot: 'feet', recordType: 'ARMO', category: 'Tavern' },
  { desc: 'e0dd2:Skyrim.esm', name: 'Wedding Sandals', slot: 'feet', recordType: 'ARMO', category: 'Noble' },
  { desc: '646a8:Skyrim.esm', name: 'Boots (Belted)', slot: 'feet', recordType: 'ARMO', category: 'Civilian' },
  { desc: '12e4b:Skyrim.esm', name: 'Iron Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '13951:Skyrim.esm', name: 'Steel Cuffed Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '1395b:Skyrim.esm', name: 'Steel Plate Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '13923:Skyrim.esm', name: 'Leather Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '6f39b:Skyrim.esm', name: 'Fur Shoes', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '136d2:Skyrim.esm', name: 'Imperial Light Boots', slot: 'feet', recordType: 'ARMO', category: 'Guard' },
  { desc: '13960:Skyrim.esm', name: 'Ebony Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '13938:Skyrim.esm', name: 'Glass Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '36582:Skyrim.esm', name: 'Thieves Guild Boots', slot: 'feet', recordType: 'ARMO', category: 'Guild' },
  { desc: 'fcc0c:Skyrim.esm', name: 'Nightingale Boots', slot: 'feet', recordType: 'ARMO', category: 'Guild' },

  // --- ACCESSORY ---
  { desc: '878bb:Skyrim.esm', name: 'Gold Necklace', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '878b9:Skyrim.esm', name: 'Silver Necklace', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '878bc:Skyrim.esm', name: 'Gold Jeweled Necklace', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '87832:Skyrim.esm', name: 'Amulet of Talos', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: 'c891b:Skyrim.esm', name: 'Amulet of Mara', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '87834:Skyrim.esm', name: 'Amulet of Dibella', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '1cf2b:Skyrim.esm', name: 'Gold Ring', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '3b97c:Skyrim.esm', name: 'Silver Ring', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '877d5:Skyrim.esm', name: 'Gold Diamond Ring', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },

  // --- WEAPON RIGHT ---
  { desc: '12eb7:Skyrim.esm', name: 'Iron Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '13989:Skyrim.esm', name: 'Steel Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '13999:Skyrim.esm', name: 'Elven Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '139a9:Skyrim.esm', name: 'Glass Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '139b1:Skyrim.esm', name: 'Ebony Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '139b9:Skyrim.esm', name: 'Daedric Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '135b8:Skyrim.esm', name: 'Imperial Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '1397e:Skyrim.esm', name: 'Iron Dagger', slot: 'weapon-right', recordType: 'WEAP', category: 'Dagger' },
  { desc: '13986:Skyrim.esm', name: 'Steel Dagger', slot: 'weapon-right', recordType: 'WEAP', category: 'Dagger' },
  { desc: '139ae:Skyrim.esm', name: 'Ebony Dagger', slot: 'weapon-right', recordType: 'WEAP', category: 'Dagger' },
  { desc: '13790:Skyrim.esm', name: 'Iron War Axe', slot: 'weapon-right', recordType: 'WEAP', category: 'Axe' },
  { desc: '13983:Skyrim.esm', name: 'Steel War Axe', slot: 'weapon-right', recordType: 'WEAP', category: 'Axe' },
  { desc: '13982:Skyrim.esm', name: 'Iron Mace', slot: 'weapon-right', recordType: 'WEAP', category: 'Mace' },
  { desc: '13988:Skyrim.esm', name: 'Steel Mace', slot: 'weapon-right', recordType: 'WEAP', category: 'Mace' },
  { desc: '1359d:Skyrim.esm', name: 'Iron Greatsword', slot: 'weapon-right', recordType: 'WEAP', category: 'Two-Handed' },
  { desc: '13987:Skyrim.esm', name: 'Steel Greatsword', slot: 'weapon-right', recordType: 'WEAP', category: 'Two-Handed' },
  { desc: '13985:Skyrim.esm', name: 'Hunting Bow', slot: 'weapon-right', recordType: 'WEAP', category: 'Bow' },
  { desc: '3b562:Skyrim.esm', name: 'Long Bow', slot: 'weapon-right', recordType: 'WEAP', category: 'Bow' },
  { desc: '1399d:Skyrim.esm', name: 'Elven Bow', slot: 'weapon-right', recordType: 'WEAP', category: 'Bow' },
  { desc: '139ad:Skyrim.esm', name: 'Ebony Bow', slot: 'weapon-right', recordType: 'WEAP', category: 'Bow' },
  { desc: '29b73:Skyrim.esm', name: 'Staff of Flames', slot: 'weapon-right', recordType: 'WEAP', category: 'Staff' },
  { desc: '29b83:Skyrim.esm', name: 'Staff of Frostbite', slot: 'weapon-right', recordType: 'WEAP', category: 'Staff' },
  { desc: '2f2f4:Skyrim.esm', name: 'Woodcutter Axe', slot: 'weapon-right', recordType: 'WEAP', category: 'Tool' },
  { desc: 'e3c16:Skyrim.esm', name: 'Pickaxe', slot: 'weapon-right', recordType: 'WEAP', category: 'Tool' },

  // --- WEAPON LEFT / SHIELDS ---
  { desc: '12eb6:Skyrim.esm', name: 'Iron Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '13955:Skyrim.esm', name: 'Steel Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '13913:Skyrim.esm', name: 'Hide Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '214ed:Skyrim.esm', name: 'Whiterun Guard Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '214f0:Skyrim.esm', name: 'Riften Guard Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '214f2:Skyrim.esm', name: 'Solitude Guard Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '135ba:Skyrim.esm', name: 'Imperial Light Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '13964:Skyrim.esm', name: 'Ebony Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '1393c:Skyrim.esm', name: 'Glass Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
];

function extractBodyMask(fields?: readonly { type: string; data: Uint8Array }[]): number {
  if (!fields) return 0;
  for (const field of fields) {
    if ((field.type === 'BOD2' || field.type === 'BODT') && field.data && field.data.byteLength >= 4) {
      const view = new DataView(field.data.buffer, field.data.byteOffset, field.data.byteLength);
      return view.getUint32(0, true);
    }
  }
  return 0;
}

function extractFullName(
  fields?: readonly { type: string; data: Uint8Array }[],
  getLocalizedString?: (id: number) => string,
): string | null {
  if (!fields) return null;
  for (const field of fields) {
    if (field.type === 'FULL' && field.data && field.data.byteLength > 0 && field.data.byteLength <= 128) {
      const bytes = field.data;
      // Localized Skyrim ESMs store a 4-byte uint32 string-table ID in FULL.
      if (bytes.byteLength === 4) {
        if (typeof getLocalizedString === 'function') {
          try {
            const view = new DataView(bytes.buffer, bytes.byteOffset, 4);
            const strId = view.getUint32(0, true);
            const localized = getLocalizedString(strId);
            if (typeof localized === 'string' && localized.trim() && !/[\x00-\x1f\x7f-\x9f]/.test(localized)) {
              return localized.trim().slice(0, 64);
            }
          } catch {}
        }
        continue;
      }
      let end = bytes.byteLength;
      while (end > 0 && bytes[end - 1] === 0) end--;
      if (end < 2) continue;
      const text = Buffer.from(bytes.buffer, bytes.byteOffset, end).toString('utf8').trim();
      if (text && !/[\x00-\x1f\x7f-\x9f]/.test(text) && text.length <= 64) return text;
    }
  }
  return null;
}

export function classifySlotFromRecord(
  recordType: 'ARMO' | 'WEAP',
  fields?: readonly { type: string; data: Uint8Array }[],
  wornLeft = false,
): EquipmentSlot {
  if (recordType === 'WEAP') return wornLeft ? 'weapon-left' : 'weapon-right';
  const mask = extractBodyMask(fields);
  if (mask & SLOT_SHIELD) return 'weapon-left';
  if (mask & SLOT_BODY) return 'body';
  if (mask & SLOT_HEAD) return 'head';
  if (mask & SLOT_HANDS) return 'hands';
  if (mask & SLOT_FEET) return 'feet';
  if (mask & SLOT_ACCESSORY) return 'accessory';
  return 'accessory';
}

export function normalizeFormDesc(desc: string): string {
  const trimmed = desc.trim();
  if (!FORM_DESC_RE.test(trimmed) || trimmed.includes('..') || trimmed.length > 128) {
    throw new Error('Invalid FormDesc: ' + trimmed);
  }
  const [hex, plugin] = trimmed.split(':');
  const parsed = parseInt(hex!, 16);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 0xffffff) {
    throw new Error('Invalid FormDesc shortFormId: ' + trimmed);
  }
  return parsed.toString(16) + ':' + plugin!;
}

export function validateEquipmentProfile(value: unknown): EquipmentProfile | null {
  if (value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid NPC equipment profile');
  const obj = value as Record<string, unknown>;
  if (Object.keys(obj).sort().join(',') !== 'items,revision,version') throw new Error('Invalid NPC equipment profile fields');
  if (obj.version !== 1) throw new Error('Unsupported NPC equipment profile version');
  if (typeof obj.revision !== 'number' || !Number.isSafeInteger(obj.revision) || obj.revision < 0) {
    throw new Error('Invalid NPC equipment revision');
  }
  if (!Array.isArray(obj.items) || obj.items.length > 16) throw new Error('Invalid NPC equipment items');
  const seen = new Set<string>();
  const items: EquipmentEntry[] = [];
  for (const raw of obj.items) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid equipment entry');
    const entry = raw as Record<string, unknown>;
    const keys = Object.keys(entry).filter(k => k !== 'wornLeft').sort().join(',');
    if (keys !== 'desc,name,slot') throw new Error('Invalid equipment entry fields');
    if (typeof entry.desc !== 'string') throw new Error('Invalid equipment desc');
    const desc = normalizeFormDesc(entry.desc);
    if (typeof entry.name !== 'string' || !entry.name.trim() || [...entry.name].length > 64 || /[\x00-\x1f\x7f-\x9f]/.test(entry.name)) {
      throw new Error('Invalid equipment name');
    }
    if (typeof entry.slot !== 'string' || !VALID_SLOTS.includes(entry.slot as EquipmentSlot)) {
      throw new Error('Invalid equipment slot');
    }
    if (entry.wornLeft !== undefined && typeof entry.wornLeft !== 'boolean') {
      throw new Error('Invalid equipment wornLeft flag');
    }
    const dedupeKey = desc.toLowerCase() + ':' + (entry.wornLeft ? 'L' : 'R');
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    items.push({
      desc,
      name: entry.name.trim(),
      slot: entry.slot as EquipmentSlot,
      ...(entry.wornLeft ? { wornLeft: true } : {}),
    });
  }
  return { version: 1, revision: obj.revision, items };
}

function isNonPlayableArmor(fields?: readonly { type: string; data: Uint8Array }[], editorId?: string): boolean {
  if (editorId && /^(skin|naked|fx|dummy)/i.test(editorId)) return true;
  if (!fields) return false;
  for (const field of fields) {
    if (field.type === 'BODT' && field.data && field.data.byteLength >= 8) {
      if ((field.data[4]! & 0x10) !== 0) return true;
    }
  }
  return false;
}

export class NpcItemCatalog {
  private readonly items: CatalogItem[] = [];
  private readonly byDesc = new Map<string, CatalogItem>();

  constructor(private readonly native: ItemCatalogNative) {
    this.buildCatalog();
  }

  private resolveRecord(desc: string): { baseId: number; recordType: 'ARMO' | 'WEAP'; fields?: readonly { type: string; data: Uint8Array }[] | undefined; editorId?: string | undefined } | null {
    const normalized = normalizeFormDesc(desc);
    const [hex] = normalized.split(':');
    let baseId = 0;
    if (typeof this.native.getIdFromDesc === 'function') {
      try {
        const resolved = this.native.getIdFromDesc(normalized);
        if (!Number.isInteger(resolved) || resolved <= 0) return null;
        baseId = resolved;
      } catch {
        return null;
      }
    } else {
      baseId = parseInt(hex!, 16);
    }
    try {
      const res = this.native.lookupEspmRecordById(baseId);
      const type = res?.record?.type;
      if (type !== 'ARMO' && type !== 'WEAP') return null;
      return { baseId, recordType: type, fields: res.record?.fields, editorId: res.record?.editorId };
    } catch {
      return null;
    }
  }

  private buildCatalog(): void {
    const seen = new Set<string>();
    for (const seed of CURATED_SEEDS) {
      let normalized: string;
      try {
        normalized = normalizeFormDesc(seed.desc);
      } catch {
        continue;
      }
      const key = normalized.toLowerCase();
      if (seen.has(key)) continue;
      const resolved = this.resolveRecord(normalized);
      if (!resolved || resolved.recordType !== seed.recordType) continue;
      seen.add(key);
      const item: CatalogItem = {
        desc: normalized,
        baseId: resolved.baseId,
        name: seed.name,
        slot: seed.slot,
        recordType: resolved.recordType,
        category: seed.category,
        source: 'catalog',
        isMod: isModFormDesc(normalized),
        thumbKey: thumbKeyForDesc(normalized),
      };
      this.items.push(item);
      this.byDesc.set(key, item);
    }
  }

  /**
   * Register modded ARMO/WEAP records discovered from loaded non-vanilla ESP/ESL plugins.
   * Every entry is authoritatively verified against loaded server ESM/ESP records before entering the catalog.
   */
  registerModItems(seeds: readonly ModCatalogSeed[]): number {
    let added = 0;
    for (const seed of seeds) {
      if (!seed || typeof seed.desc !== 'string') continue;
      let normalized: string;
      try {
        normalized = normalizeFormDesc(seed.desc);
      } catch {
        continue;
      }
      const key = normalized.toLowerCase();
      if (this.byDesc.has(key)) continue;
      const resolved = this.resolveRecord(normalized);
      if (!resolved) continue;
      const isWeap = resolved.recordType === 'WEAP';
      const slot: EquipmentSlot = isWeap
        ? (seed.slot === 'weapon-left' ? 'weapon-left' : 'weapon-right')
        : classifySlotFromRecord('ARMO', resolved.fields, false);
      const fallbackName = extractFullName(resolved.fields, this.native.getLocalizedString?.bind(this.native)) ?? resolved.editorId ?? normalized;
      const safeName = (typeof seed.name === 'string' && seed.name.trim() && !/[\x00-\x1f\x7f-\x9f]/.test(seed.name))
        ? seed.name.trim().slice(0, 64)
        : fallbackName.slice(0, 64);
      const pluginName = normalized.split(':')[1] ?? 'Mod';
      const rawCat = typeof seed.category === 'string' && !/[\x00-\x1f\x7f-\x9f]/.test(seed.category) ? seed.category.trim() : '';
      const item: CatalogItem = {
        desc: normalized,
        baseId: resolved.baseId,
        name: safeName,
        slot,
        recordType: resolved.recordType,
        category: rawCat ? rawCat.slice(0, 32) : pluginName.replace(/\.(esp|esm|esl)$/i, '').slice(0, 32),
        source: 'catalog',
        isMod: isModFormDesc(normalized),
        thumbKey: thumbKeyForDesc(normalized),
      };
      this.items.push(item);
      this.byDesc.set(key, item);
      added++;
      if (this.items.length >= 2000) break;
    }
    return added;
  }

  listAll(): readonly CatalogItem[] {
    return this.items;
  }

  get modCount(): number {
    return this.items.filter(i => i.isMod).length;
  }

  get size(): number {
    return this.items.length;
  }

  /** Verify any item FormDesc (curated OR modded) against loaded ESM/ESP records. */
  verifyItem(desc: string, preferredName?: string, preferredSlot?: EquipmentSlot, wornLeft?: boolean): EquipmentEntry {
    const normalized = normalizeFormDesc(desc);
    const known = this.byDesc.get(normalized.toLowerCase());
    if (known) {
      const isWeap = known.recordType === 'WEAP';
      const slot: EquipmentSlot = isWeap
        ? (wornLeft || preferredSlot === 'weapon-left' ? 'weapon-left' : 'weapon-right')
        : known.slot;
      const left = isWeap && slot === 'weapon-left';
      return {
        desc: known.desc,
        name: known.name,
        slot,
        ...(left ? { wornLeft: true } : {}),
      };
    }
    const resolved = this.resolveRecord(normalized);
    if (!resolved) throw new Error('Item is not a loaded ARMO/WEAP record: ' + normalized);
    if (resolved.recordType === 'ARMO' && isNonPlayableArmor(resolved.fields, resolved.editorId)) {
      throw new Error('Item is non-playable internal armor record: ' + normalized);
    }
    const isWeap = resolved.recordType === 'WEAP';
    const slot: EquipmentSlot = isWeap
      ? (wornLeft || preferredSlot === 'weapon-left' ? 'weapon-left' : 'weapon-right')
      : classifySlotFromRecord('ARMO', resolved.fields, false);
    const left = isWeap && slot === 'weapon-left';
    // Server ESM FULL name is authoritative; client preferredName is only a fallback when localized FULL cannot be decoded.
    const esmName = extractFullName(resolved.fields, this.native.getLocalizedString?.bind(this.native));
    const cleanPreferred = (preferredName && preferredName.trim() && !/[\x00-\x1f\x7f-\x9f]/.test(preferredName))
      ? preferredName.trim().slice(0, 64)
      : null;
    const safeName = (esmName ?? cleanPreferred ?? resolved.editorId ?? normalized).slice(0, 64);
    return {
      desc: normalized,
      name: safeName,
      slot,
      ...(left ? { wornLeft: true } : {}),
    };
  }

  search(
    query = '',
    slot: EquipmentSlot | '' = '',
    offset = 0,
    limit = 40,
    origin: CatalogOriginFilter = 'all',
  ): { total: number; items: CatalogItem[] } {
    const q = query.trim().toLowerCase();
    const safeLimit = Math.max(1, Math.min(120, Math.floor(limit) || 40));
    const safeOffset = Math.max(0, Math.floor(offset) || 0);
    const filtered = this.items.filter(item => {
      if (slot && item.slot !== slot) return false;
      if (origin === 'vanilla' && item.isMod) return false;
      if (origin === 'mod' && !item.isMod) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q)
      );
    });
    return {
      total: filtered.length,
      items: filtered.slice(safeOffset, safeOffset + safeLimit),
    };
  }

  /**
   * Inspect an admin actor's currently equipped gear AND wearable inventory items
   * (supports ANY installed mod armor/clothing/weapons validated via ESM/ESP).
   */
  inspectActorGear(actorFormId: number): { worn: EquipmentEntry[]; bag: CatalogItem[] } {
    const worn: EquipmentEntry[] = [];
    const bag: CatalogItem[] = [];
    const seenWorn = new Set<string>();
    const seenBag = new Set<string>();

    if (typeof this.native.get !== 'function') return { worn, bag };

    const resolveEntry = (baseId: number, wornLeft: boolean, source: 'admin-worn' | 'admin-bag'): CatalogItem | null => {
      if (!Number.isInteger(baseId) || baseId <= 0 || baseId >= 0xff000000) return null;
      let desc = '';
      if (typeof this.native.getDescFromId === 'function') {
        try {
          const rawDesc = this.native.getDescFromId(baseId);
          if (typeof rawDesc === 'string' && rawDesc) desc = normalizeFormDesc(rawDesc);
        } catch {
          return null;
        }
      }
      if (!desc) return null;
      const known = this.byDesc.get(desc.toLowerCase());
      if (known) {
        return {
          ...known,
          slot: known.recordType === 'WEAP' && wornLeft ? 'weapon-left' : known.slot,
          source,
        };
      }
      try {
        const res = this.native.lookupEspmRecordById(baseId);
        const type = res?.record?.type;
        if (type !== 'ARMO' && type !== 'WEAP') return null;
        const slot = classifySlotFromRecord(type, res.record?.fields, wornLeft);
        const name = (extractFullName(res.record?.fields, this.native.getLocalizedString?.bind(this.native)) ?? res.record?.editorId ?? desc).slice(0, 64);
        return {
          desc,
          baseId,
          name,
          slot,
          recordType: type,
          category: (desc.split(':')[1] ?? 'Mod').replace(/\.(esp|esm|esl)$/i, ''),
          source,
          isMod: isModFormDesc(desc),
          thumbKey: thumbKeyForDesc(desc),
        };
      } catch {
        return null;
      }
    };

    try {
      const eqRaw = this.native.get(actorFormId, 'equipment') as { inv?: { entries?: Array<{ baseId?: number; worn?: boolean; wornLeft?: boolean }> } } | null;
      const eqEntries = eqRaw?.inv?.entries;
      if (Array.isArray(eqEntries)) {
        for (const e of eqEntries) {
          if (!e || (!e.worn && !e.wornLeft) || typeof e.baseId !== 'number') continue;
          const item = resolveEntry(e.baseId, !!e.wornLeft, 'admin-worn');
          if (!item) continue;
          const key = item.desc.toLowerCase() + ':' + (e.wornLeft ? 'L' : 'R');
          if (seenWorn.has(key)) continue;
          seenWorn.add(key);
          worn.push({
            desc: item.desc,
            name: item.name,
            slot: item.slot,
            ...(e.wornLeft ? { wornLeft: true } : {}),
          });
          if (worn.length >= 16) break;
        }
      }
    } catch {
      // Equipment unavailable; continue cleanly.
    }

    try {
      const invRaw = this.native.get(actorFormId, 'inventory') as { entries?: Array<{ baseId?: number; worn?: boolean; wornLeft?: boolean }> } | null;
      const invEntries = invRaw?.entries;
      if (Array.isArray(invEntries)) {
        for (const e of invEntries) {
          if (!e || typeof e.baseId !== 'number') continue;
          const item = resolveEntry(e.baseId, !!e.wornLeft, 'admin-bag');
          if (!item) continue;
          const key = item.desc.toLowerCase();
          if (seenBag.has(key)) continue;
          seenBag.add(key);
          bag.push(item);
          if (bag.length >= 120) break;
        }
      }
    } catch {
      // Inventory unavailable; continue cleanly.
    }

    return { worn, bag };
  }
}
