/**
 * Bounded, privacy-safe server runtime diagnostics for M1-A.
 * - Zero extra Node built-in imports (respects scripts/build.cjs import allowlist).
 * - Fixed ring-buffer capacity (never grows unbounded over long soaks).
 * - Zero PII, zero IPs, zero credentials or session tokens.
 */
export interface DiagnosticsCounters {
  onlinePlayers: number;
  dialogueSessions: number;
  studioSessions: number;
  registeredNpcs: number;
}

export interface DiagnosticsSnapshot {
  capturedAtIso: string;
  uptimeSec: number;
  onlinePlayers: number;
  dialogueSessions: number;
  studioSessions: number;
  registeredNpcs: number;
  tickSamples: number;
  tickLagMs: {
    p50: number;
    p95: number;
    max: number;
  };
  memoryMiB: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
  };
  errorCount: number;
}

export interface RuntimeDiagnosticsOptions {
  sampleIntervalMs?: number | undefined;
  logIntervalMs?: number | undefined;
  maxSamples?: number | undefined;
  now?: (() => number) | undefined;
  memoryUsage?: (() => { rss: number; heapUsed: number; heapTotal: number }) | undefined;
  collect: () => DiagnosticsCounters;
  log?: ((line: string) => void) | undefined;
}

const DEFAULT_SAMPLE_INTERVAL_MS = 1000;
const DEFAULT_LOG_INTERVAL_MS = 60_000;
const DEFAULT_MAX_SAMPLES = 120;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return round1(sorted[idx]!);
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : fallback;
  return Math.max(min, Math.min(max, n));
}

function safeNow(fn: () => number): number {
  try {
    const v = fn();
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v;
  } catch {
    // fall through to Date.now()
  }
  return Date.now();
}

export class RuntimeDiagnostics {
  readonly intervalMs: number;
  private readonly logIntervalMs: number;
  private readonly maxSamples: number;
  private readonly now: () => number;
  private readonly memoryUsage: () => { rss: number; heapUsed: number; heapTotal: number };
  private readonly collect: () => DiagnosticsCounters;
  private readonly log: ((line: string) => void) | undefined;
  private readonly startedAt: number;
  private readonly samples: number[] = [];
  private lastTickAt: number | null = null;
  private lastLogAt: number;
  private errorCount = 0;

  constructor(options: RuntimeDiagnosticsOptions) {
    this.intervalMs = clampInt(options.sampleIntervalMs, DEFAULT_SAMPLE_INTERVAL_MS, 100, 60_000);
    this.logIntervalMs = clampInt(options.logIntervalMs, DEFAULT_LOG_INTERVAL_MS, 0, 3_600_000);
    this.maxSamples = clampInt(options.maxSamples, DEFAULT_MAX_SAMPLES, 10, 600);
    this.now = options.now ?? Date.now;
    this.memoryUsage = options.memoryUsage ?? (() => process.memoryUsage());
    this.collect = options.collect;
    this.log = options.log;
    this.startedAt = safeNow(this.now);
    this.lastLogAt = this.startedAt;
  }

  recordError(): void {
    if (this.errorCount < Number.MAX_SAFE_INTEGER) {
      this.errorCount++;
    }
  }

  sample(): void {
    let at: number;
    try {
      at = this.now();
    } catch {
      this.recordError();
      return;
    }
    if (typeof at !== 'number' || !Number.isFinite(at) || at < 0) {
      this.recordError();
      return;
    }
    if (this.lastTickAt !== null) {
      const elapsed = at - this.lastTickAt;
      // Skip backward clock jumps (NTP skew) instead of recording bogus 0ms lag samples
      if (elapsed >= 0) {
        const lag = Math.max(0, elapsed - this.intervalMs);
        this.samples.push(lag);
        if (this.samples.length > this.maxSamples) {
          this.samples.shift();
        }
      }
    }
    this.lastTickAt = at;

    if (at < this.lastLogAt) {
      // Reset log watermark on backward clock skew so periodic [rp-diag] never stalls
      this.lastLogAt = at;
    } else if (this.log && this.logIntervalMs > 0 && at - this.lastLogAt >= this.logIntervalMs) {
      this.lastLogAt = at;
      this.log(this.formatLine(this.snapshot()));
    }
  }

  snapshot(): DiagnosticsSnapshot {
    const at = safeNow(this.now);
    let counters: DiagnosticsCounters;
    try {
      counters = this.collect();
    } catch {
      this.recordError();
      counters = { onlinePlayers: 0, dialogueSessions: 0, studioSessions: 0, registeredNpcs: 0 };
    }
    const sorted = [...this.samples].sort((a, b) => a - b);
    const mem = this.memoryUsage();
    const toMiB = (bytes: number) => round1(Math.max(0, bytes) / (1024 * 1024));
    return {
      capturedAtIso: new Date(at).toISOString(),
      uptimeSec: Math.max(0, Math.floor((at - this.startedAt) / 1000)),
      onlinePlayers: counters.onlinePlayers,
      dialogueSessions: counters.dialogueSessions,
      studioSessions: counters.studioSessions,
      registeredNpcs: counters.registeredNpcs,
      tickSamples: sorted.length,
      tickLagMs: {
        p50: percentile(sorted, 50),
        p95: percentile(sorted, 95),
        max: sorted.length ? round1(sorted[sorted.length - 1]!) : 0,
      },
      memoryMiB: {
        rss: toMiB(mem.rss),
        heapUsed: toMiB(mem.heapUsed),
        heapTotal: toMiB(mem.heapTotal),
      },
      errorCount: this.errorCount,
    };
  }

  formatLine(snap: DiagnosticsSnapshot): string {
    return (
      `[rp-diag] uptime=${snap.uptimeSec}s online=${snap.onlinePlayers} ` +
      `dialogue=${snap.dialogueSessions} studio=${snap.studioSessions} npcs=${snap.registeredNpcs} ` +
      `tickLagMs(n=${snap.tickSamples},p50=${snap.tickLagMs.p50},p95=${snap.tickLagMs.p95},max=${snap.tickLagMs.max}) ` +
      `memMiB(rss=${snap.memoryMiB.rss},heap=${snap.memoryMiB.heapUsed}/${snap.memoryMiB.heapTotal}) ` +
      `errors=${snap.errorCount}`
    );
  }

  clear(): void {
    this.samples.length = 0;
    this.lastTickAt = null;
  }
}
