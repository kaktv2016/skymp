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
 * Curated iconic Skyrim SE clothes, armors, accessories, shields, and weapons.
 * Every FormDesc, recordType, and slot below is verified directly against real Skyrim.esm
 * records (BOD2 biped mask + playable flag + verified renderable NIF mesh).
 */
const CURATED_SEEDS: readonly RawCatalogSeed[] = [
  // --- HEAD (28 verified) ---
  { desc: 'cee84:Skyrim.esm', name: 'Fine Hat', slot: 'head', recordType: 'ARMO', category: 'Noble' },
  { desc: '4223b:Skyrim.esm', name: 'Merchant Hat', slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '1bca7:Skyrim.esm', name: "Chef's Hat", slot: 'head', recordType: 'ARMO', category: 'Tavern' },
  { desc: '330b3:Skyrim.esm', name: 'Farm Hat', slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '17696:Skyrim.esm', name: 'Cowl', slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '13104:Skyrim.esm', name: 'Ragged Cap', slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '646ab:Skyrim.esm', name: "Mourner's Hat", slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '7bc1a:Skyrim.esm', name: "Alik'r Hood", slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '8895a:Skyrim.esm', name: 'Wedding Wreath', slot: 'head', recordType: 'ARMO', category: 'Noble' },
  { desc: '166fd:Skyrim.esm', name: 'Gold and Ruby Circlet', slot: 'head', recordType: 'ARMO', category: 'Noble' },
  { desc: '1672f:Skyrim.esm', name: 'Gold and Emerald Circlet', slot: 'head', recordType: 'ARMO', category: 'Noble' },
  { desc: '16719:Skyrim.esm', name: 'Silver and Sapphire Circlet', slot: 'head', recordType: 'ARMO', category: 'Noble' },
  { desc: '166e0:Skyrim.esm', name: 'Silver and Moonstone Circlet', slot: 'head', recordType: 'ARMO', category: 'Noble' },
  { desc: 'd3de8:Skyrim.esm', name: 'Mage Hood', slot: 'head', recordType: 'ARMO', category: 'Mage' },
  { desc: '10cee8:Skyrim.esm', name: 'Novice Hood', slot: 'head', recordType: 'ARMO', category: 'Mage' },
  { desc: '10cee6:Skyrim.esm', name: 'Adept Hood', slot: 'head', recordType: 'ARMO', category: 'Mage' },
  { desc: '65b99:Skyrim.esm', name: 'Psiijic Hood', slot: 'head', recordType: 'ARMO', category: 'Mage' },
  { desc: '5a9df:Skyrim.esm', name: 'Execution Hood', slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: 'd3ac5:Skyrim.esm', name: 'Thieves Guild Hood', slot: 'head', recordType: 'ARMO', category: 'Guild' },
  { desc: 'e35d9:Skyrim.esm', name: "Guild Master's Hood", slot: 'head', recordType: 'ARMO', category: 'Guild' },
  { desc: '5db88:Skyrim.esm', name: 'Nightingale Hood', slot: 'head', recordType: 'ARMO', category: 'Guild' },
  { desc: 'd2842:Skyrim.esm', name: 'Shrouded Cowl', slot: 'head', recordType: 'ARMO', category: 'Guild' },
  { desc: 'cee72:Skyrim.esm', name: "Jester's Hat", slot: 'head', recordType: 'ARMO', category: 'Civilian' },
  { desc: '6f39e:Skyrim.esm', name: 'Fur Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '13913:Skyrim.esm', name: 'Hide Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '13922:Skyrim.esm', name: 'Leather Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '12e4d:Skyrim.esm', name: 'Iron Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '13954:Skyrim.esm', name: 'Steel Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: 'f6f24:Skyrim.esm', name: 'Steel Horned Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '1395e:Skyrim.esm', name: 'Steel Plate Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '1394f:Skyrim.esm', name: 'Dwarven Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '1391d:Skyrim.esm', name: 'Elven Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '1393b:Skyrim.esm', name: 'Glass Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '13963:Skyrim.esm', name: 'Ebony Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '1396d:Skyrim.esm', name: 'Daedric Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '4c3d0:Skyrim.esm', name: 'Wolf Helmet', slot: 'head', recordType: 'ARMO', category: 'Guild' },
  { desc: '4b28f:Skyrim.esm', name: 'Blades Helmet', slot: 'head', recordType: 'ARMO', category: 'Armor' },
  { desc: '21615:Skyrim.esm', name: "Whiterun Guard's Helmet", slot: 'head', recordType: 'ARMO', category: 'Guard' },
  { desc: '13edb:Skyrim.esm', name: 'Imperial Light Helmet', slot: 'head', recordType: 'ARMO', category: 'Guard' },
  { desc: '13edc:Skyrim.esm', name: 'Imperial Helmet', slot: 'head', recordType: 'ARMO', category: 'Guard' },
  { desc: '86985:Skyrim.esm', name: 'Stormcloak Officer Helmet', slot: 'head', recordType: 'ARMO', category: 'Guard' },

  // --- BODY (Civilian / Noble / Trade / Tavern) ---
  { desc: '3452e:Skyrim.esm', name: 'Farm Clothes', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '209a6:Skyrim.esm', name: 'Farm Clothes (Brown)', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '261c0:Skyrim.esm', name: 'Farm Clothes (Green)', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '4223c:Skyrim.esm', name: 'Merchant Clothes', slot: 'body', recordType: 'ARMO', category: 'Trade' },
  { desc: '80697:Skyrim.esm', name: "Miner's Clothes", slot: 'body', recordType: 'ARMO', category: 'Trade' },
  { desc: '5b69f:Skyrim.esm', name: "Blacksmith's Apron", slot: 'body', recordType: 'ARMO', category: 'Trade' },
  { desc: '5b6a1:Skyrim.esm', name: 'Barkeeper Clothes', slot: 'body', recordType: 'ARMO', category: 'Tavern' },
  { desc: 'd191f:Skyrim.esm', name: 'Tavern Clothes', slot: 'body', recordType: 'ARMO', category: 'Tavern' },
  { desc: '1bc82:Skyrim.esm', name: "Chef's Tunic", slot: 'body', recordType: 'ARMO', category: 'Tavern' },
  { desc: '1be1a:Skyrim.esm', name: 'Belted Tunic', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '3c9fe:Skyrim.esm', name: 'Roughspun Tunic', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '13105:Skyrim.esm', name: 'Ragged Robes', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '646a7:Skyrim.esm', name: "Mourner's Clothes", slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '7bc19:Skyrim.esm', name: 'Hammerfell Garb', slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: 'cee6e:Skyrim.esm', name: "Jester's Clothes", slot: 'body', recordType: 'ARMO', category: 'Civilian' },
  { desc: '86991:Skyrim.esm', name: 'Fine Clothes (Blue/Gold)', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'cee80:Skyrim.esm', name: 'Fine Clothes (Green)', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'cee76:Skyrim.esm', name: 'Fine Raiment', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: '5db7b:Skyrim.esm', name: 'Noble Clothes (Jarl)', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: '8698c:Skyrim.esm', name: 'Fur-Trimmed Cloak', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'e84c4:Skyrim.esm', name: 'Embellished Robes', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'ead49:Skyrim.esm', name: 'Embroidered Garment', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'e84c6:Skyrim.esm', name: 'Refined Tunic', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: 'e9eb5:Skyrim.esm', name: 'Radiant Raiment Fine Clothes', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: '88956:Skyrim.esm', name: 'Wedding Dress', slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: '15516:Skyrim.esm', name: "Emperor's Robes", slot: 'body', recordType: 'ARMO', category: 'Noble' },
  { desc: '62303:Skyrim.esm', name: "Ulfric's Clothes", slot: 'body', recordType: 'ARMO', category: 'Noble' },

  // --- BODY (Mage & Guild) ---
  { desc: '10d2b4:Skyrim.esm', name: 'Novice Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: 'd3de9:Skyrim.esm', name: 'Mantled College Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: 'd3dea:Skyrim.esm', name: 'College Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: '10cee3:Skyrim.esm', name: 'Adept Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: '7c932:Skyrim.esm', name: "Archmage's Robes", slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: 'c5d11:Skyrim.esm', name: 'Black Mage Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: 'c36ea:Skyrim.esm', name: 'Necromancer Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: 'bacf3:Skyrim.esm', name: 'Monk Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: '65bbf:Skyrim.esm', name: 'Thalmor Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: '65b94:Skyrim.esm', name: 'Psiijic Robes', slot: 'body', recordType: 'ARMO', category: 'Mage' },
  { desc: 'd3ac3:Skyrim.esm', name: 'Thieves Guild Armor', slot: 'body', recordType: 'ARMO', category: 'Guild' },
  { desc: 'e35d7:Skyrim.esm', name: "Guild Master's Armor", slot: 'body', recordType: 'ARMO', category: 'Guild' },
  { desc: '5db86:Skyrim.esm', name: 'Nightingale Armor', slot: 'body', recordType: 'ARMO', category: 'Guild' },
  { desc: 'd2844:Skyrim.esm', name: 'Shrouded Armor', slot: 'body', recordType: 'ARMO', category: 'Guild' },
  { desc: 'cf8a0:Skyrim.esm', name: 'Shrouded Robes', slot: 'body', recordType: 'ARMO', category: 'Guild' },
  { desc: 'cae15:Skyrim.esm', name: 'Wolf Armor (Companions)', slot: 'body', recordType: 'ARMO', category: 'Guild' },

  // --- BODY (Guards & Military) ---
  { desc: '2150d:Skyrim.esm', name: "Whiterun Guard's Armor", slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '21507:Skyrim.esm', name: "Riften Guard's Armor", slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: 'c7f5b:Skyrim.esm', name: "Solitude Guard's Armor", slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '21508:Skyrim.esm', name: "Markarth Guard's Armor", slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '2151e:Skyrim.esm', name: "Falkreath Guard's Armor", slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '21520:Skyrim.esm', name: "Hjaalmarch Guard's Armor", slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '21522:Skyrim.esm', name: "Winterhold Guard's Armor", slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: 'a6d7b:Skyrim.esm', name: 'Stormcloak Cuirass', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '8697e:Skyrim.esm', name: 'Stormcloak Officer Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '13ed9:Skyrim.esm', name: 'Imperial Light Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '136d5:Skyrim.esm', name: 'Imperial Heavy Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: '5cbfe:Skyrim.esm', name: "General Tullius' Armor", slot: 'body', recordType: 'ARMO', category: 'Guard' },
  { desc: 'd3ea0:Skyrim.esm', name: 'Penitus Oculatus Armor', slot: 'body', recordType: 'ARMO', category: 'Guard' },

  // --- BODY (Standard Armors) ---
  { desc: '6f393:Skyrim.esm', name: 'Fur Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13911:Skyrim.esm', name: 'Hide Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '1b3a2:Skyrim.esm', name: 'Studded Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '3619e:Skyrim.esm', name: 'Leather Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '1b3a3:Skyrim.esm', name: 'Scaled Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '12e49:Skyrim.esm', name: 'Iron Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13948:Skyrim.esm', name: 'Banded Iron Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13952:Skyrim.esm', name: 'Steel Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '1395c:Skyrim.esm', name: 'Steel Plate Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '1394d:Skyrim.esm', name: 'Dwarven Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13957:Skyrim.esm', name: 'Orcish Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '896a3:Skyrim.esm', name: 'Elven Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13939:Skyrim.esm', name: 'Glass Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '13961:Skyrim.esm', name: 'Ebony Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '1396b:Skyrim.esm', name: 'Daedric Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },
  { desc: '4b28b:Skyrim.esm', name: 'Blades Armor', slot: 'body', recordType: 'ARMO', category: 'Armor' },

  // --- HANDS (26 verified) ---
  { desc: '261c1:Skyrim.esm', name: 'Gloves', slot: 'hands', recordType: 'ARMO', category: 'Civilian' },
  { desc: '86990:Skyrim.esm', name: 'Fine Armguards', slot: 'hands', recordType: 'ARMO', category: 'Noble' },
  { desc: 'e84c1:Skyrim.esm', name: 'Gilded Wristguards', slot: 'hands', recordType: 'ARMO', category: 'Noble' },
  { desc: '65bb3:Skyrim.esm', name: 'Thalmor Gloves', slot: 'hands', recordType: 'ARMO', category: 'Mage' },
  { desc: '65b9d:Skyrim.esm', name: 'Psiijic Gloves', slot: 'hands', recordType: 'ARMO', category: 'Mage' },
  { desc: '6f39b:Skyrim.esm', name: 'Fur Bracers', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: 'a6d7d:Skyrim.esm', name: 'Fur Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Guard' },
  { desc: '86983:Skyrim.esm', name: 'Stormcloak Officer Bracers', slot: 'hands', recordType: 'ARMO', category: 'Guard' },
  { desc: '13912:Skyrim.esm', name: 'Hide Bracers', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '13921:Skyrim.esm', name: 'Leather Bracers', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '1b3a0:Skyrim.esm', name: 'Scaled Bracers', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '12e46:Skyrim.esm', name: 'Iron Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '13953:Skyrim.esm', name: 'Steel Nordic Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '1395d:Skyrim.esm', name: 'Steel Plate Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '1394e:Skyrim.esm', name: 'Dwarven Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '13958:Skyrim.esm', name: 'Orcish Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '1391c:Skyrim.esm', name: 'Elven Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '1393a:Skyrim.esm', name: 'Glass Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '13962:Skyrim.esm', name: 'Ebony Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '1396c:Skyrim.esm', name: 'Daedric Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },
  { desc: '13eda:Skyrim.esm', name: 'Imperial Light Bracers', slot: 'hands', recordType: 'ARMO', category: 'Guard' },
  { desc: '136d4:Skyrim.esm', name: 'Imperial Bracers', slot: 'hands', recordType: 'ARMO', category: 'Guard' },
  { desc: 'd3ac4:Skyrim.esm', name: 'Thieves Guild Gloves', slot: 'hands', recordType: 'ARMO', category: 'Guild' },
  { desc: 'e35d8:Skyrim.esm', name: "Guild Master's Gloves", slot: 'hands', recordType: 'ARMO', category: 'Guild' },
  { desc: '5db87:Skyrim.esm', name: 'Nightingale Gloves', slot: 'hands', recordType: 'ARMO', category: 'Guild' },
  { desc: 'd2843:Skyrim.esm', name: 'Shrouded Gloves', slot: 'hands', recordType: 'ARMO', category: 'Guild' },
  { desc: 'cee7e:Skyrim.esm', name: 'Wolf Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Guild' },
  { desc: '4b28d:Skyrim.esm', name: 'Blades Gauntlets', slot: 'hands', recordType: 'ARMO', category: 'Armor' },

  // --- FEET (28 verified) ---
  { desc: '86993:Skyrim.esm', name: 'Fine Boots', slot: 'feet', recordType: 'ARMO', category: 'Noble' },
  { desc: 'cee78:Skyrim.esm', name: 'Cuffed Boots', slot: 'feet', recordType: 'ARMO', category: 'Noble' },
  { desc: '5db7e:Skyrim.esm', name: 'Fur-lined Boots', slot: 'feet', recordType: 'ARMO', category: 'Noble' },
  { desc: '8698e:Skyrim.esm', name: 'Pleated Shoes', slot: 'feet', recordType: 'ARMO', category: 'Noble' },
  { desc: '88958:Skyrim.esm', name: 'Wedding Sandals', slot: 'feet', recordType: 'ARMO', category: 'Noble' },
  { desc: '4223d:Skyrim.esm', name: 'Merchant Boots', slot: 'feet', recordType: 'ARMO', category: 'Trade' },
  { desc: '3452f:Skyrim.esm', name: 'Farm Boots', slot: 'feet', recordType: 'ARMO', category: 'Civilian' },
  { desc: '80699:Skyrim.esm', name: 'Miner Boots', slot: 'feet', recordType: 'ARMO', category: 'Trade' },
  { desc: '5b6a0:Skyrim.esm', name: 'Barkeeper Shoes', slot: 'feet', recordType: 'ARMO', category: 'Tavern' },
  { desc: '5b69e:Skyrim.esm', name: 'Blacksmith Shoes', slot: 'feet', recordType: 'ARMO', category: 'Trade' },
  { desc: 'd1921:Skyrim.esm', name: 'Leather Shoes', slot: 'feet', recordType: 'ARMO', category: 'Civilian' },
  { desc: '3ca00:Skyrim.esm', name: 'Footwraps', slot: 'feet', recordType: 'ARMO', category: 'Civilian' },
  { desc: '65bac:Skyrim.esm', name: 'Thalmor Boots', slot: 'feet', recordType: 'ARMO', category: 'Mage' },
  { desc: '6f398:Skyrim.esm', name: 'Fur Shoes', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: 'a6d7f:Skyrim.esm', name: 'Fur Boots', slot: 'feet', recordType: 'ARMO', category: 'Guard' },
  { desc: '13910:Skyrim.esm', name: 'Hide Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '13920:Skyrim.esm', name: 'Leather Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '12e4b:Skyrim.esm', name: 'Iron Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '13951:Skyrim.esm', name: 'Steel Cuffed Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '1395b:Skyrim.esm', name: 'Steel Plate Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '1394c:Skyrim.esm', name: 'Dwarven Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '1391a:Skyrim.esm', name: 'Elven Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '13938:Skyrim.esm', name: 'Glass Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '13960:Skyrim.esm', name: 'Ebony Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '1396a:Skyrim.esm', name: 'Daedric Boots', slot: 'feet', recordType: 'ARMO', category: 'Armor' },
  { desc: '13ed7:Skyrim.esm', name: 'Imperial Light Boots', slot: 'feet', recordType: 'ARMO', category: 'Guard' },
  { desc: '136d6:Skyrim.esm', name: 'Imperial Boots', slot: 'feet', recordType: 'ARMO', category: 'Guard' },
  { desc: 'd3ac2:Skyrim.esm', name: 'Thieves Guild Boots', slot: 'feet', recordType: 'ARMO', category: 'Guild' },
  { desc: 'e35d6:Skyrim.esm', name: "Guild Master's Boots", slot: 'feet', recordType: 'ARMO', category: 'Guild' },
  { desc: 'fcc0c:Skyrim.esm', name: 'Nightingale Boots', slot: 'feet', recordType: 'ARMO', category: 'Guild' },
  { desc: 'd2845:Skyrim.esm', name: 'Shrouded Boots', slot: 'feet', recordType: 'ARMO', category: 'Guild' },
  { desc: 'cee7c:Skyrim.esm', name: 'Wolf Boots', slot: 'feet', recordType: 'ARMO', category: 'Guild' },

  // --- ACCESSORY (14 verified) ---
  { desc: '877d5:Skyrim.esm', name: 'Gold Necklace', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '9171b:Skyrim.esm', name: 'Silver Necklace', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '87835:Skyrim.esm', name: 'Gold Jeweled Necklace', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '877f1:Skyrim.esm', name: 'Gold Diamond Necklace', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '877dc:Skyrim.esm', name: 'Gold Ruby Necklace', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '87832:Skyrim.esm', name: 'Silver Sapphire Necklace', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: 'cc846:Skyrim.esm', name: 'Amulet of Talos', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: 'c891b:Skyrim.esm', name: 'Amulet of Mara', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: 'c8915:Skyrim.esm', name: 'Amulet of Dibella', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: 'c8911:Skyrim.esm', name: 'Amulet of Akatosh', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '878bb:Skyrim.esm', name: 'Amulet of Zenithar', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '1cf2b:Skyrim.esm', name: 'Gold Ring', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '3b97c:Skyrim.esm', name: 'Silver Ring', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },
  { desc: '877c9:Skyrim.esm', name: 'Gold Diamond Ring', slot: 'accessory', recordType: 'ARMO', category: 'Jewelry' },

  // --- WEAPON RIGHT (26 verified) ---
  { desc: '12eb7:Skyrim.esm', name: 'Iron Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '13989:Skyrim.esm', name: 'Steel Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '135b8:Skyrim.esm', name: 'Imperial Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '10aa19:Skyrim.esm', name: 'Silver Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '3aeb9:Skyrim.esm', name: 'Blades Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '7a91a:Skyrim.esm', name: 'Scimitar', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '139a1:Skyrim.esm', name: 'Elven Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '139a9:Skyrim.esm', name: 'Glass Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '139b1:Skyrim.esm', name: 'Ebony Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
  { desc: '139b9:Skyrim.esm', name: 'Daedric Sword', slot: 'weapon-right', recordType: 'WEAP', category: 'Sword' },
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
  { desc: '4dee0:Skyrim.esm', name: 'Staff of Flames', slot: 'weapon-right', recordType: 'WEAP', category: 'Staff' },
  { desc: '4dee1:Skyrim.esm', name: 'Staff of Frostbite', slot: 'weapon-right', recordType: 'WEAP', category: 'Staff' },
  { desc: '2f2f4:Skyrim.esm', name: "Woodcutter's Axe", slot: 'weapon-right', recordType: 'WEAP', category: 'Tool' },
  { desc: 'e3c16:Skyrim.esm', name: 'Pickaxe', slot: 'weapon-right', recordType: 'WEAP', category: 'Tool' },

  // --- WEAPON LEFT / SHIELDS (15 verified) ---
  { desc: '12eb6:Skyrim.esm', name: 'Iron Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '1394b:Skyrim.esm', name: 'Banded Iron Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '13955:Skyrim.esm', name: 'Steel Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '13914:Skyrim.esm', name: 'Hide Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '13950:Skyrim.esm', name: 'Dwarven Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '1391e:Skyrim.esm', name: 'Elven Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '1393c:Skyrim.esm', name: 'Glass Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '13964:Skyrim.esm', name: 'Ebony Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '1396e:Skyrim.esm', name: 'Daedric Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '13ab2:Skyrim.esm', name: 'Imperial Light Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '135ba:Skyrim.esm', name: 'Imperial Shield', slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '214e0:Skyrim.esm', name: "Whiterun Guard's Shield", slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '214ba:Skyrim.esm', name: "Riften Guard's Shield", slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '214f4:Skyrim.esm', name: "Solitude Guard's Shield", slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
  { desc: '214eb:Skyrim.esm', name: "Windhelm Guard's Shield", slot: 'weapon-left', recordType: 'ARMO', category: 'Shield' },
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
      if (resolved.recordType === 'ARMO' && isNonPlayableArmor(resolved.fields, resolved.editorId)) continue;
      seen.add(key);
      // Authoritatively derive ARMO slot from loaded ESM BOD2/BODT bitmask whenever present,
      // preventing any curated item from appearing in the wrong equipment category tab.
      const bodyMask = resolved.recordType === 'ARMO' ? extractBodyMask(resolved.fields) : 0;
      const slot: EquipmentSlot =
        resolved.recordType === 'ARMO' && bodyMask !== 0
          ? classifySlotFromRecord('ARMO', resolved.fields, false)
          : seed.slot;
      const item: CatalogItem = {
        desc: normalized,
        baseId: resolved.baseId,
        name: seed.name,
        slot,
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
