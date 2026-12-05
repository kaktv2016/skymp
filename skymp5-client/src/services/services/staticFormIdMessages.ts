import { MsgType } from '../../messages';

type WireObject = Record<string, unknown>;
type MapId = (id: number) => number;
type MapValue = (value: unknown, mapId: MapId) => unknown;

function object(value: unknown): value is WireObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function formId(value: unknown, mapId: MapId): unknown {
  return typeof value === 'number' ? mapId(value) : value;
}

function formIds(value: unknown, mapId: MapId): unknown {
  return Array.isArray(value) ? value.map(id => formId(id, mapId)) : value;
}

function fields(value: unknown, names: readonly string[], mapId: MapId): unknown {
  if (!object(value)) return value;
  const result = { ...value };
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(value, name)) {
      result[name] = formId(value[name], mapId);
    }
  }
  return result;
}

function nested(value: unknown, name: string, map: MapValue, mapId: MapId): unknown {
  if (!object(value) || !Object.prototype.hasOwnProperty.call(value, name)) return value;
  return { ...value, [name]: map(value[name], mapId) };
}

function inventory(value: unknown, mapId: MapId): unknown {
  if (!object(value) || !Array.isArray(value.entries)) return value;
  return {
    ...value,
    entries: value.entries.map(entry => fields(entry, ['baseId', 'enchantmentId', 'poisonId'], mapId)),
  };
}

function appearance(value: unknown, mapId: MapId): unknown {
  const result = fields(value, ['raceId', 'headTextureSetId'], mapId);
  return nested(result, 'headpartIds', formIds, mapId);
}

function equipment(value: unknown, mapId: MapId): unknown {
  const result = fields(value, ['leftSpell', 'rightSpell', 'voiceSpell', 'instantSpell'], mapId);
  return nested(result, 'inv', inventory, mapId);
}

function movement(value: unknown, mapId: MapId): unknown {
  return fields(value, ['worldOrCell'], mapId);
}

function textures(value: unknown, mapId: MapId): unknown {
  return Array.isArray(value)
    ? value.map(entry => fields(entry, ['textureSetId'], mapId))
    : value;
}

// These properties are consumed as typed built-in FormModel values. Custom
// gamemode properties have their own schemas and remain opaque here.
const properties: Readonly<Record<string, MapValue>> = {
  baseId: formId,
  refrId: formId,
  worldOrCell: formId,
  appearance,
  equipment,
  inventory,
  movement,
  learnedSpells: formIds,
  templateChain: formIds,
  setNodeTextureSet: textures,
};

function propertyMapper(name: unknown): MapValue | undefined {
  return typeof name === 'string' && Object.prototype.hasOwnProperty.call(properties, name)
    ? properties[name]
    : undefined;
}

function actorProperties(value: unknown, mapId: MapId): unknown {
  if (!object(value)) return value;
  const result = { ...value };
  for (const name of Object.keys(value)) {
    const map = propertyMapper(name);
    if (map) result[name] = map(value[name], mapId);
  }
  return result;
}

function customPropertyDumps(value: unknown, mapId: MapId): unknown {
  if (!Array.isArray(value)) return value;
  return value.map(entry => {
    if (!object(entry)) return entry;
    const map = propertyMapper(entry.propName);
    if (!map || typeof entry.propValueJsonDump !== 'string') return entry;
    return {
      ...entry,
      propValueJsonDump: JSON.stringify(map(JSON.parse(entry.propValueJsonDump), mapId)),
    };
  });
}

function propertyMessage(value: WireObject, mapId: MapId): WireObject {
  const result = fields(value, ['refrId'], mapId) as WireObject;
  const map = propertyMapper(value.propName);
  if (!map) return result;
  if (Object.prototype.hasOwnProperty.call(value, 'data')) result.data = map(value.data, mapId);
  if (typeof value.dataDump === 'string') {
    result.dataDump = JSON.stringify(map(JSON.parse(value.dataDump), mapId));
  }
  return result;
}

function snippetArguments(value: unknown, mapId: MapId): unknown {
  if (!Array.isArray(value)) return value;
  return value.map(argument => object(argument) && typeof argument.type === 'string'
    ? fields(argument, ['formId'], mapId)
    : argument);
}

function command(value: unknown, mapId: MapId): unknown {
  if (!object(value) || !Array.isArray(value.args)) return value;
  // Match ConsoleCommandsService.createSchemas. Only numeric form arguments
  // have an established wire representation. Other arguments stay verbatim.
  const positions: Readonly<Record<string, readonly number[]>> = {
    additem: [0, 1], equipitem: [0, 1], placeatme: [0, 1], disable: [0], mp: [0],
  };
  if (typeof value.commandName !== 'string' || !Object.prototype.hasOwnProperty.call(positions, value.commandName)) return value;
  const indices = positions[value.commandName];
  return { ...value, args: value.args.map((argument, index) => indices.includes(index) ? formId(argument, mapId) : argument) };
}

/**
 * Translate the explicitly typed FormID fields in one JSON protocol message.
 * The caller supplies the verified directional map and owns sentinel/dynamic
 * ID handling. The input and all rewritten nested objects stay unmodified.
 * Opaque extension payloads and untyped snippet return values retain their
 * bytes. Their producers must convert IDs through the gamemode API contract.
 */
export function remapStaticFormIds<T>(message: T, mapId: MapId): T {
  if (!object(message)) return message;
  let result: unknown = message;
  switch (message.t) {
    case MsgType.CreateActor:
      result = fields(message, ['baseId', 'refrId'], mapId);
      result = nested(result, 'transform', movement, mapId);
      result = nested(result, 'appearance', appearance, mapId);
      result = nested(result, 'equipment', equipment, mapId);
      result = nested(result, 'props', actorProperties, mapId);
      result = nested(result, 'customPropsJsonDumps', customPropertyDumps, mapId);
      break;
    case MsgType.UpdateMovement:
      result = nested(message, 'data', movement, mapId);
      break;
    case MsgType.UpdateAppearance:
      result = nested(message, 'data', appearance, mapId);
      break;
    case MsgType.UpdateEquipment:
      result = nested(message, 'data', equipment, mapId);
      break;
    case MsgType.Activate:
      result = nested(message, 'data', (data, map) => fields(data, ['caster', 'target'], map), mapId);
      break;
    case MsgType.UpdateProperty:
      result = propertyMessage(message, mapId);
      break;
    case MsgType.PutItem:
    case MsgType.TakeItem:
      result = fields(message, ['baseId', 'target', 'enchantmentId', 'poisonId'], mapId);
      break;
    case MsgType.OnEquip:
    case MsgType.DropItem:
      result = fields(message, ['baseId'], mapId);
      break;
    case MsgType.ConsoleCommand:
      result = nested(message, 'data', command, mapId);
      break;
    case MsgType.CraftItem:
      result = nested(message, 'data', (data, map) => {
        const mapped = fields(data, ['workbench', 'resultObjectId'], map);
        return nested(mapped, 'craftInputObjects', inventory, map);
      }, mapId);
      break;
    case MsgType.Host:
      result = fields(message, ['remoteId'], mapId);
      break;
    case MsgType.OnHit:
      result = nested(message, 'data', (data, map) => fields(data, ['aggressor', 'projectile', 'source', 'target'], map), mapId);
      break;
    case MsgType.DeathStateContainer:
      result = nested(message, 'tTeleport', remapStaticFormIds, mapId);
      result = nested(result, 'tIsDead', remapStaticFormIds, mapId);
      break;
    case MsgType.Teleport:
    case MsgType.Teleport2:
      result = movement(message, mapId);
      break;
    case MsgType.OpenContainer:
    case MsgType.HostStart:
    case MsgType.HostStop:
      result = fields(message, ['target'], mapId);
      break;
    case MsgType.PlayerBowShot:
      result = fields(message, ['weaponId', 'ammoId'], mapId);
      break;
    case MsgType.SpellCast:
      result = nested(message, 'data', (data, map) => fields(data, ['caster', 'target', 'spell'], map), mapId);
      break;
    case MsgType.UpdateAnimVariables:
      result = nested(message, 'data', (data, map) => fields(data, ['actorRemoteId'], map), mapId);
      break;
    case MsgType.SetInventory:
      result = nested(message, 'inventory', inventory, mapId);
      break;
    case MsgType.SpSnippet:
      result = fields(message, ['selfId'], mapId);
      result = nested(result, 'arguments', snippetArguments, mapId);
      break;
  }
  return result as T;
}
