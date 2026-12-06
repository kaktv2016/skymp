import { createHash } from 'crypto';
import { closeSync, createReadStream, lstatSync, openSync, promises as fs, readSync } from 'fs';
import * as path from 'path';
import { createStaticFormIdMapping } from './staticFormIdMapping';

declare const __FROSTVEIL_MAIN_PLAY_7777__: boolean;
declare const __FROSTVEIL_SERVER_HOST__: string | undefined;
declare const __FROSTVEIL_SERVER_PORT__: number | undefined;

export const mainPlayEndpoint = {
  host: typeof __FROSTVEIL_SERVER_HOST__ === 'string' && __FROSTVEIL_SERVER_HOST__ ? __FROSTVEIL_SERVER_HOST__ : '127.0.0.1',
  port: typeof __FROSTVEIL_SERVER_PORT__ === 'number' && Number.isInteger(__FROSTVEIL_SERVER_PORT__) && __FROSTVEIL_SERVER_PORT__ > 0 ? __FROSTVEIL_SERVER_PORT__ : 7777,
} as const;

// Main 7777 startup uses this loadOrder, in server index order. The Launcher
// verifies the selected server and matches the same pins before Prepare.
const pinnedPlugins = [
  { name: 'Skyrim.esm', size: 249753412, sha256: '2bbc77fdec35a70ef96b710f8c525e50a1db9e63e11a391a0eb9ee8f56d36107' },
  { name: 'Update.esm', size: 18874041, sha256: 'c1795e0a1218da45dbfd523f064f1857b42805c49714c46091e75277e525aed9' },
  { name: 'Dawnguard.esm', size: 25885111, sha256: '1bda804009a21228acf6b30aa6aa7a692b247ff8a0313fe9aa69b3617ed4a6c4' },
  { name: 'HearthFires.esm', size: 3977420, sha256: 'ad4ca9f32c81e7ddd3e39ec95e03b07841f20712989e598778442ea69b6e6a97' },
  { name: 'Dragonborn.esm', size: 64663863, sha256: '5f44f343552688c04f73bf83de58b90f70c7376b133fbbcb56b6fe33acf8778b' },
  { name: 'FrostveilCourierNavigation.esp', size: 49789, sha256: '9a4a546f9fae714251dde91955b27a3b01cb79cabcbe4e1ab80fff9bcd549930' },
] as const;

type PluginPin = (typeof pinnedPlugins)[number];
type ReadPluginFingerprint = (pin: PluginPin) => Promise<{ size: number; sha256: string }>;
type ReadPluginFingerprintSync = (pin: PluginPin) => { size: number; sha256: string };

export function isMainPlayClientBuild(): boolean {
  return typeof __FROSTVEIL_MAIN_PLAY_7777__ !== 'undefined' && __FROSTVEIL_MAIN_PLAY_7777__;
}

const fingerprint: ReadPluginFingerprint = async pin => {
  const filename = path.join('Data', pin.name);
  const before = await fs.lstat(filename);
  if (!before.isFile() || before.nlink !== 1 || before.size !== pin.size) throw Error(`Unexpected main-server plugin file: ${pin.name}`);
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(filename)) hash.update(chunk);
  const after = await fs.lstat(filename);
  if (after.ino !== before.ino || after.dev !== before.dev || after.mtimeMs !== before.mtimeMs ||
      after.ctimeMs !== before.ctimeMs || after.size !== before.size || after.nlink !== 1) {
    throw Error(`Main-server plugin changed during verification: ${pin.name}`);
  }
  return { size: before.size, sha256: hash.digest('hex') };
};

// SkyrimPlatform's JsEngine::Tick (uv_run + microtask checkpoint) only runs
// during in-game 'update', not Main Menu 'tick'. Main Menu verification must
// run synchronously so Promises never stall auto-connect.
const fingerprintSync: ReadPluginFingerprintSync = pin => {
  const filename = path.join('Data', pin.name);
  const before = lstatSync(filename);
  if (!before.isFile() || before.nlink !== 1 || before.size !== pin.size) throw Error(`Unexpected main-server plugin file: ${pin.name}`);
  const hash = createHash('sha256');
  const buf = Buffer.allocUnsafe(1024 * 1024);
  const fd = openSync(filename, 'r');
  try {
    let bytesRead: number;
    while ((bytesRead = readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(buf.subarray(0, bytesRead));
    }
  } finally {
    closeSync(fd);
  }
  const after = lstatSync(filename);
  if (after.ino !== before.ino || after.dev !== before.dev || after.mtimeMs !== before.mtimeMs ||
      after.ctimeMs !== before.ctimeMs || after.size !== before.size || after.nlink !== 1) {
    throw Error(`Main-server plugin changed during verification: ${pin.name}`);
  }
  return { size: before.size, sha256: hash.digest('hex') };
};

export function verifyMainServerFormIdsSync(clientPlugins: readonly string[], read: ReadPluginFingerprintSync = fingerprintSync) {
  const mapping = createStaticFormIdMapping(pinnedPlugins.map(pin => pin.name), clientPlugins);
  for (const pin of pinnedPlugins) {
    const actual = read(pin);
    if (actual.size !== pin.size || actual.sha256 !== pin.sha256) throw Error(`Main-server plugin fingerprint mismatch: ${pin.name}`);
  }
  return mapping;
}

export async function verifyMainServerFormIds(clientPlugins: readonly string[], read: ReadPluginFingerprint = fingerprint) {
  const mapping = createStaticFormIdMapping(pinnedPlugins.map(pin => pin.name), clientPlugins);
  for (const pin of pinnedPlugins) {
    const actual = await read(pin);
    if (actual.size !== pin.size || actual.sha256 !== pin.sha256) throw Error(`Main-server plugin fingerprint mismatch: ${pin.name}`);
  }
  return mapping;
}
