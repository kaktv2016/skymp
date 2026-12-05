const slotWidth = 0x1000000;
const actorReferenceTag = 0x100000000;
const lightSlot = 0xfe;
const dynamicSlot = 0xff;

export interface StaticFormIdMapping {
  toClient(id: number): number;
  toServer(id: number): number;
}

function indexPlugins(plugins: readonly string[], side: 'client' | 'server'): Map<string, number> {
  if (!plugins.length || plugins.length > lightSlot) throw Error(`Invalid ${side} full-plugin count`);
  const result = new Map<string, number>();
  plugins.forEach((name, index) => {
    if (!/^[^\\/:\u0000-\u001f]+\.(esm|esp)$/i.test(name)) throw Error(`Invalid ${side} plugin name`);
    const key = name.toLowerCase();
    if (result.has(key)) throw Error(`Duplicate ${side} plugin: ${name}`);
    result.set(key, index);
  });
  return result;
}

function translate(id: number, indices: ReadonlyMap<number, number>, side: 'client' | 'server'): number {
  if (!Number.isSafeInteger(id) || id < 0 || id >= 2 * actorReferenceTag || id === actorReferenceTag) {
    throw Error('Invalid FormID');
  }
  if (id === 0) return 0;
  // The wire protocol tags actor references with a separate bit above the uint32 FormID.
  const tag = id >= actorReferenceTag ? actorReferenceTag : 0;
  const formId = id - tag;
  const slot = Math.floor(formId / slotWidth);
  if (slot === dynamicSlot) return id;
  if (slot === lightSlot) throw Error('Light plugin FormIDs are not in the verified full-plugin table');
  const translated = indices.get(slot);
  if (translated === undefined) throw Error(`No shared plugin for ${side} slot ${slot}`);
  return tag + translated * slotWidth + formId % slotWidth;
}

/** Both lists contain engine full-plugin slots. Authenticate the server profile before supplying it. */
export function createStaticFormIdMapping(serverPlugins: readonly string[], clientPlugins: readonly string[]): StaticFormIdMapping {
  const server = indexPlugins(serverPlugins, 'server');
  const client = indexPlugins(clientPlugins, 'client');
  const clientSlots = new Map<number, number>();
  const serverSlots = new Map<number, number>();
  server.forEach((serverSlot, name) => {
    const clientSlot = client.get(name);
    if (clientSlot === undefined) throw Error(`Required server plugin is missing on the client: ${name}`);
    clientSlots.set(serverSlot, clientSlot);
    serverSlots.set(clientSlot, serverSlot);
  });
  return { toClient: id => translate(id, clientSlots, 'server'), toServer: id => translate(id, serverSlots, 'client') };
}
