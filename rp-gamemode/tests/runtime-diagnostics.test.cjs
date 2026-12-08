const test = require('node:test');
const assert = require('node:assert/strict');
const { RuntimeDiagnostics } = require('../.test-build/core/runtime-diagnostics.js');

test('M1A-A3: RuntimeDiagnostics bounds ring buffer, computes p50/p95/max tick lag, tracks errors, and emits privacy-safe logs', () => {
  let now = 1_700_000_000_000;
  const logged = [];
  const diag = new RuntimeDiagnostics({
    sampleIntervalMs: 1000,
    logIntervalMs: 5000,
    maxSamples: 10,
    now: () => now,
    memoryUsage: () => ({ rss: 128 * 1024 * 1024, heapUsed: 48 * 1024 * 1024, heapTotal: 64 * 1024 * 1024 }),
    collect: () => ({ onlinePlayers: 3, dialogueSessions: 2, studioSessions: 1, registeredNpcs: 14 }),
    log: (line) => logged.push(line),
  });

  // Prime first tick, then feed 15 ticks (> maxSamples=10) with known lag values
  diag.sample();
  const lags = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 100];
  for (const lag of lags) {
    now += 1000 + lag;
    diag.sample();
  }
  diag.recordError();
  diag.recordError();

  const snap = diag.snapshot();
  assert.equal(snap.tickSamples, 10, 'Ring buffer must cap at maxSamples');
  assert.equal(snap.onlinePlayers, 3);
  assert.equal(snap.dialogueSessions, 2);
  assert.equal(snap.studioSessions, 1);
  assert.equal(snap.registeredNpcs, 14);
  assert.equal(snap.errorCount, 2);
  // Last 10 lags are [10, 12, 14, 16, 18, 20, 22, 24, 26, 100]
  assert.equal(snap.tickLagMs.p50, 18);
  assert.equal(snap.tickLagMs.p95, 100);
  assert.equal(snap.tickLagMs.max, 100);
  assert.equal(snap.memoryMiB.rss, 128);
  assert.equal(snap.memoryMiB.heapUsed, 48);
  assert.equal(snap.memoryMiB.heapTotal, 64);

  assert.ok(logged.length >= 2, 'Periodic diagnostics line should emit at logIntervalMs');
  for (const line of logged) {
    assert.match(line, /^\[rp-diag\] uptime=\d+s online=3 dialogue=2 studio=1 npcs=14/);
    assert.doesNotMatch(line, /127\.0\.0\.1|token|password|guid/i);
  }

  diag.clear();
  assert.equal(diag.snapshot().tickSamples, 0);
});

test('M1A-A3: RuntimeDiagnostics guards NaN bounds, non-finite clocks, backward clock skew, and collector throws', () => {
  let now = 1_700_000_000_000;
  let throwCollect = false;
  const logged = [];
  const diag = new RuntimeDiagnostics({
    sampleIntervalMs: 10, // clamped up to 100ms
    logIntervalMs: 1000,
    maxSamples: Number.NaN, // must fall back to bounded default (120), NOT unbounded NaN
    now: () => now,
    memoryUsage: () => ({ rss: 64 * 1024 * 1024, heapUsed: 16 * 1024 * 1024, heapTotal: 32 * 1024 * 1024 }),
    collect: () => {
      if (throwCollect) throw new Error('collector failed');
      return { onlinePlayers: 1, dialogueSessions: 0, studioSessions: 0, registeredNpcs: 3 };
    },
    log: (line) => logged.push(line),
  });

  assert.equal(diag.intervalMs, 100, 'sampleIntervalMs must clamp to >= 100ms');

  // Feed 150 ticks -> must remain capped at 120 samples even though maxSamples was NaN
  diag.sample();
  for (let i = 0; i < 150; i++) {
    now += 105;
    diag.sample();
  }
  assert.equal(diag.snapshot().tickSamples, 120);

  // Backward clock jump (NTP skew): must NOT stall periodic logs or record bogus 0ms lag
  const logsBeforeSkew = logged.length;
  now -= 10_000;
  diag.sample(); // resets lastLogAt & skips negative elapsed
  assert.equal(diag.snapshot().tickLagMs.p50, 5, 'Backward jump must not insert a bogus 0ms lag sample');
  now += 1_000;
  diag.sample();
  assert.equal(logged.length, logsBeforeSkew + 1, 'Periodic logging must resume immediately after backward clock jump');

  // Non-finite clock: sample() records error without throwing, snapshot() falls back safely
  const prevNow = now;
  now = Number.NaN;
  diag.sample();
  const snapBadClock = diag.snapshot();
  assert.match(snapBadClock.capturedAtIso, /^\d{4}-\d{2}-\d{2}T/);
  assert.ok(Number.isFinite(snapBadClock.uptimeSec));
  assert.equal(snapBadClock.errorCount, 1);

  // Collector throwing: snapshot() degrades safely and increments errorCount
  now = prevNow + 100;
  throwCollect = true;
  const snapBadCollect = diag.snapshot();
  assert.equal(snapBadCollect.onlinePlayers, 0);
  assert.equal(snapBadCollect.errorCount, 2);
});
