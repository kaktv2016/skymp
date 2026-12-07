import { execFile, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { ModCatalogSeed } from './item-catalog';
import { normalizeFormDesc, thumbKeyForDesc } from './item-catalog';
import type { StudioThumbProvider } from './studio-runtime';

const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const SAFE_TEMPLATE_RE = /^[a-z0-9-]{2,48}$/;
const SAFE_KEY_RE = /^[a-z0-9_]{3,96}$/;
const SAFE_HASH_RE = /^[a-f0-9]{8,64}$/;
const MAX_QUEUE = 32;
const FAILURE_COOLDOWN_MS = 60_000;
const NEGATIVE_CACHE_MS = 30_000;
const READY_DEBOUNCE_MS = 600;
const WORKER_TIMEOUT_MS = 18_000;

interface ThumbManifest {
  version: number;
  builtAt: number;
  items: Record<string, string>;
  templates: Record<string, string>;
  modItems: ModCatalogSeed[];
}

type RenderJob =
  | { kind: 'portrait'; key: string; npcId: string; appearance: unknown; appearanceHash: string }
  | { kind: 'item'; key: string; desc: string };

export interface ThumbServiceOptions {
  /** Root directory containing studio-thumbs/ (usually server data/studio-thumbs). */
  thumbsDir: string;
  /** Server working directory containing server-settings.json (optional; enables live on-demand renders). */
  serverDir?: string;
  /** Directory containing render-npc-portrait.py & build-studio-thumbs.py (optional). */
  scriptsDir?: string;
  /** Python executable path/name (default: 'python'). */
  pythonBin?: string;
  /** Called whenever a new async portrait or modded item thumbnail finishes writing to disk. */
  onThumbReady?: () => void;
  /** Optional logger. */
  log?: (message: string) => void;
  /** Disable spawning external Python workers (used in deterministic unit tests). */
  disableWorkers?: boolean;
}

/**
 * Manages pre-rendered 3D item/template thumbnails (Vanilla + Mods) and bounded
 * non-blocking on-demand 3D rendering for Custom RaceMenu NPC portraits & newly seen mod items.
 */
export class StudioThumbService implements StudioThumbProvider {
  private readonly thumbsDir: string;
  private readonly itemsDir: string;
  private readonly templatesDir: string;
  private readonly npcsDir: string;
  private readonly workDir: string;
  private readonly serverDir: string | null;
  private readonly scriptsDir: string | null;
  private readonly pythonBin: string;
  private readonly onThumbReady: (() => void) | undefined;
  private readonly log: (m: string) => void;
  private readonly disableWorkers: boolean;

  private manifestBuiltAt = 0;
  private readonly itemKeys = new Set<string>();
  private readonly templateIds = new Set<string>();
  private readonly npcPortraitHashes = new Map<string, string>();
  private readonly missingUntil = new Map<string, number>();
  private modItems: ModCatalogSeed[] = [];

  private readonly queue: RenderJob[] = [];
  private readonly queuedKeys = new Set<string>();
  private readonly failedUntil = new Map<string, number>();
  private activeChild: ChildProcess | null = null;
  private readyTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(opts: ThumbServiceOptions) {
    this.thumbsDir = path.resolve(opts.thumbsDir);
    this.itemsDir = path.join(this.thumbsDir, 'items');
    this.templatesDir = path.join(this.thumbsDir, 'templates');
    this.npcsDir = path.join(this.thumbsDir, 'npcs');
    this.serverDir = opts.serverDir ? path.resolve(opts.serverDir) : null;
    // Keep temporary worker spec files OUTSIDE public webroot data/!
    this.workDir = this.serverDir ? path.join(this.serverDir, '.studio-thumb-work') : path.join(path.dirname(this.thumbsDir), '.studio-thumb-work');
    this.scriptsDir = opts.scriptsDir ? path.resolve(opts.scriptsDir) : null;
    this.pythonBin = opts.pythonBin ?? 'python';
    this.onThumbReady = opts.onThumbReady;
    this.log = opts.log ?? (() => {});
    this.disableWorkers = opts.disableWorkers === true;
    this.sweepTempFiles();
    this.reloadManifest();
  }

  private sweepTempFiles(): void {
    for (const dir of [this.itemsDir, this.templatesDir, this.npcsDir, this.workDir]) {
      if (!fs.existsSync(dir)) continue;
      try {
        for (const f of fs.readdirSync(dir)) {
          if (f.includes('.tmp.') || f.startsWith('.spec-')) {
            try { fs.unlinkSync(path.join(dir, f)); } catch {}
          }
        }
      } catch {}
    }
  }

  private scheduleThumbReadyNotify(): void {
    if (this.stopped || !this.onThumbReady || this.readyTimer) return;
    this.readyTimer = setTimeout(() => {
      this.readyTimer = null;
      if (!this.stopped) this.onThumbReady?.();
    }, READY_DEBOUNCE_MS);
    if (typeof this.readyTimer.unref === 'function') this.readyTimer.unref();
  }

  reloadManifest(): void {
    this.itemKeys.clear();
    this.templateIds.clear();
    this.missingUntil.clear();
    this.modItems = [];
    const manifestPath = path.join(this.thumbsDir, 'manifest.json');
    if (fs.existsSync(manifestPath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Partial<ThumbManifest>;
        this.manifestBuiltAt = typeof raw.builtAt === 'number' && Number.isFinite(raw.builtAt) ? Math.floor(raw.builtAt) : 1;
        if (raw.items && typeof raw.items === 'object') {
          for (const key of Object.keys(raw.items)) {
            if (SAFE_KEY_RE.test(key) && fs.existsSync(path.join(this.itemsDir, `${key}.png`))) {
              this.itemKeys.add(key);
            }
          }
        }
        if (raw.templates && typeof raw.templates === 'object') {
          for (const tid of Object.keys(raw.templates)) {
            if (SAFE_TEMPLATE_RE.test(tid) && fs.existsSync(path.join(this.templatesDir, `${tid}.png`))) {
              this.templateIds.add(tid);
            }
          }
        }
        if (Array.isArray(raw.modItems)) {
          this.modItems = raw.modItems.filter(
            (m): m is ModCatalogSeed => !!m && typeof m === 'object' && typeof m.desc === 'string',
          );
        }
      } catch (err) {
        this.log('[rp-studio-thumbs] manifest read failed: ' + String(err));
      }
    }
    // Also detect any pre-existing custom NPC portraits on disk across server restarts.
    if (fs.existsSync(this.npcsDir)) {
      try {
        for (const file of fs.readdirSync(this.npcsDir)) {
          if (!file.endsWith('.png')) continue;
          const id = file.slice(0, -4);
          if (UUID_RE.test(id)) {
            const hashFile = path.join(this.npcsDir, `${id}.hash`);
            const rawHash = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, 'utf8').trim() : '';
            const safeHash = SAFE_HASH_RE.test(rawHash) ? rawHash : 'disk0000';
            this.npcPortraitHashes.set(id, safeHash);
          }
        }
      } catch {}
    }
  }

  getModCatalogSeeds(): readonly ModCatalogSeed[] {
    return this.modItems;
  }

  get stats(): { items: number; templates: number; portraits: number; modSeeds: number } {
    return {
      items: this.itemKeys.size,
      templates: this.templateIds.size,
      portraits: this.npcPortraitHashes.size,
      modSeeds: this.modItems.length,
    };
  }

  itemThumbUrl(desc: string): string | null {
    try {
      const key = thumbKeyForDesc(desc);
      if (!SAFE_KEY_RE.test(key)) return null;
      if (!this.itemKeys.has(key)) {
        const negKey = 'i:' + key;
        const now = Date.now();
        if ((this.missingUntil.get(negKey) ?? 0) > now) return null;
        if (fs.existsSync(path.join(this.itemsDir, `${key}.png`))) {
          this.itemKeys.add(key);
          this.missingUntil.delete(negKey);
        } else {
          this.missingUntil.set(negKey, now + NEGATIVE_CACHE_MS);
          return null;
        }
      }
      return `/studio-thumbs/items/${key}.png?v=${this.manifestBuiltAt || 1}`;
    } catch {
      return null;
    }
  }

  templateThumbUrl(templateId: string): string | null {
    if (!SAFE_TEMPLATE_RE.test(templateId)) return null;
    if (!this.templateIds.has(templateId)) {
      const negKey = 't:' + templateId;
      const now = Date.now();
      if ((this.missingUntil.get(negKey) ?? 0) > now) return null;
      if (fs.existsSync(path.join(this.templatesDir, `${templateId}.png`))) {
        this.templateIds.add(templateId);
        this.missingUntil.delete(negKey);
      } else {
        this.missingUntil.set(negKey, now + NEGATIVE_CACHE_MS);
        return null;
      }
    }
    return `/studio-thumbs/templates/${templateId}.png?v=${this.manifestBuiltAt || 1}`;
  }

  npcPortraitUrl(npcId: string, templateId: string, _appearanceHash?: string | null): string | null {
    if (templateId === 'studio-custom' && UUID_RE.test(npcId)) {
      const existing = this.npcPortraitHashes.get(npcId);
      if (existing) {
        // Always key cache-buster to the hash of the PNG actually on disk (never a pending unrendered hash!).
        const ver = SAFE_HASH_RE.test(existing) ? existing.slice(0, 8) : 'disk0000';
        return `/studio-thumbs/npcs/${npcId}.png?v=${ver}`;
      }
      return this.templateThumbUrl('studio-custom');
    }
    return this.templateThumbUrl(templateId);
  }

  ensureNpcPortrait(npcId: string, appearance: unknown, appearanceHash: string): void {
    if (this.stopped || this.disableWorkers || !this.serverDir || !this.scriptsDir) return;
    if (!UUID_RE.test(npcId) || !SAFE_HASH_RE.test(appearanceHash) || !appearance || typeof appearance !== 'object') return;
    const currentHash = this.npcPortraitHashes.get(npcId);
    if (currentHash === appearanceHash && fs.existsSync(path.join(this.npcsDir, `${npcId}.png`))) return;
    const jobKey = `portrait:${npcId}:${appearanceHash.slice(0, 12)}`;
    this.enqueue({ kind: 'portrait', key: jobKey, npcId, appearance: structuredClone(appearance), appearanceHash });
  }

  ensureItemThumb(desc: string): void {
    if (this.stopped || this.disableWorkers || !this.serverDir || !this.scriptsDir) return;
    let normalized: string;
    let key: string;
    try {
      normalized = normalizeFormDesc(desc);
      key = thumbKeyForDesc(normalized);
    } catch {
      return;
    }
    if (!SAFE_KEY_RE.test(key) || this.itemKeys.has(key)) return;
    if (fs.existsSync(path.join(this.itemsDir, `${key}.png`))) {
      this.itemKeys.add(key);
      return;
    }
    this.enqueue({ kind: 'item', key: `item:${key}`, desc: normalized });
  }

  private enqueue(job: RenderJob): void {
    const now = Date.now();
    const cooldown = this.failedUntil.get(job.key);
    if (cooldown && now < cooldown) return;
    if (this.queuedKeys.has(job.key) || this.queue.length >= MAX_QUEUE) return;
    this.queuedKeys.add(job.key);
    this.queue.push(job);
    this.pump();
  }

  private pump(): void {
    if (this.stopped || this.activeChild || this.queue.length === 0) return;
    const job = this.queue.shift()!;
    this.runJob(job);
  }

  private runJob(job: RenderJob): void {
    if (!this.serverDir || !this.scriptsDir) {
      this.queuedKeys.delete(job.key);
      this.pump();
      return;
    }

    if (job.kind === 'portrait') {
      const script = path.join(this.scriptsDir, 'render-npc-portrait.py');
      if (!fs.existsSync(script)) {
        this.queuedKeys.delete(job.key);
        this.pump();
        return;
      }
      const outPath = path.resolve(this.npcsDir, `${job.npcId}.png`);
      if (!outPath.startsWith(path.resolve(this.npcsDir) + path.sep)) {
        this.queuedKeys.delete(job.key);
        this.pump();
        return;
      }
      const specPath = path.join(this.workDir, `.spec-${job.npcId}-${Date.now()}.json`);
      try {
        fs.mkdirSync(this.npcsDir, { recursive: true });
        fs.mkdirSync(this.workDir, { recursive: true });
        fs.writeFileSync(
          specPath,
          JSON.stringify({
            serverDir: this.serverDir,
            outputPath: outPath,
            appearance: job.appearance,
            size: 160,
          }),
          'utf8',
        );
      } catch {
        this.queuedKeys.delete(job.key);
        this.pump();
        return;
      }

      const child = execFile(
        this.pythonBin,
        [script, specPath],
        { timeout: WORKER_TIMEOUT_MS, windowsHide: true, maxBuffer: 256 * 1024 },
        err => {
          this.activeChild = null;
          this.queuedKeys.delete(job.key);
          try { fs.unlinkSync(specPath); } catch {}
          if (!err && fs.existsSync(outPath)) {
            this.npcPortraitHashes.set(job.npcId, job.appearanceHash);
            try { fs.writeFileSync(path.join(this.npcsDir, `${job.npcId}.hash`), job.appearanceHash, 'utf8'); } catch {}
            this.failedUntil.delete(job.key);
            this.scheduleThumbReadyNotify();
          } else {
            this.failedUntil.set(job.key, Date.now() + FAILURE_COOLDOWN_MS);
          }
          this.pump();
        },
      );
      this.activeChild = child;
      return;
    }

    // On-demand single modded item render
    const script = path.join(this.scriptsDir, 'build-studio-thumbs.py');
    if (!fs.existsSync(script)) {
      this.queuedKeys.delete(job.key);
      this.pump();
      return;
    }
    const itemKey = thumbKeyForDesc(job.desc);
    const outPath = path.resolve(this.itemsDir, `${itemKey}.png`);
    if (!outPath.startsWith(path.resolve(this.itemsDir) + path.sep)) {
      this.queuedKeys.delete(job.key);
      this.pump();
      return;
    }
    try { fs.mkdirSync(this.itemsDir, { recursive: true }); } catch {}
    const child = execFile(
      this.pythonBin,
      [script, '--server-dir', this.serverDir, '--single-item', job.desc, '--out', outPath],
      { timeout: WORKER_TIMEOUT_MS, windowsHide: true, maxBuffer: 256 * 1024 },
      err => {
        this.activeChild = null;
        this.queuedKeys.delete(job.key);
        if (!err && fs.existsSync(outPath)) {
          this.itemKeys.add(itemKey);
          this.missingUntil.delete('i:' + itemKey);
          this.failedUntil.delete(job.key);
          this.scheduleThumbReadyNotify();
        } else {
          this.failedUntil.set(job.key, Date.now() + FAILURE_COOLDOWN_MS);
        }
        this.pump();
      },
    );
    this.activeChild = child;
  }

  stop(): void {
    this.stopped = true;
    this.queue.length = 0;
    this.queuedKeys.clear();
    if (this.readyTimer) {
      clearTimeout(this.readyTimer);
      this.readyTimer = null;
    }
    if (this.activeChild) {
      try { this.activeChild.kill(); } catch {}
      this.activeChild = null;
    }
  }
}
