import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { MonitorRead, PingResultRead } from '../types/monitor.ts';
import { deriveIncidents, MAX_INCIDENTS } from './incidents.ts';

const makeMonitor = (id: number, name = `Monitor ${id}`): MonitorRead => ({
  id,
  name,
  url: `https://m${id}.example.com`,
  check_interval_seconds: 60,
  status: 'up',
  last_checked_at: null,
  next_check_at: null,
});

const makeResult = (
  id: number,
  monitorId: number,
  minutesAgo: number,
  statusCode: number | null,
  error: string | null = null,
): PingResultRead => ({
  id,
  monitor_id: monitorId,
  status_code: statusCode,
  latency_ms: statusCode === null ? null : 50,
  error,
  checked_at: new Date(Date.UTC(2026, 0, 1, 12, 0 - minutesAgo, 0)).toISOString(),
});

describe('deriveIncidents', () => {
  it('returns no incidents when monitor is always up', () => {
    const monitor = makeMonitor(1, 'API');
    const results = [
      makeResult(1, 1, 10, 200),
      makeResult(2, 1, 5, 200),
      makeResult(3, 1, 0, 204),
    ];

    const { incidents, truncated } = deriveIncidents([monitor], { 1: results });
    assert.equal(incidents.length, 0);
    assert.equal(truncated, false);
  });

  it('creates an active critical incident for an ongoing 5xx outage', () => {
    const monitor = makeMonitor(2, 'Payments');
    // Unsorted (newest first, matching backend response order)
    const results = [
      makeResult(3, 2, 0, 502, 'server_error_502'),
      makeResult(2, 2, 5, 502, 'server_error_502'),
      makeResult(1, 2, 10, 200),
    ];

    const { incidents } = deriveIncidents([monitor], { 2: results });
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0].status, 'active');
    assert.equal(incidents[0].severity, 'critical');
    assert.equal(incidents[0].resolved_at, null);
    assert.equal(incidents[0].error_type, 'server_error_502');
    assert.equal(incidents[0].status_code, 502);
    assert.equal(incidents[0].started_at, results[1].checked_at);
  });

  it('marks a connection error (null status_code) as critical', () => {
    const monitor = makeMonitor(3, 'Gateway');
    const results = [makeResult(1, 3, 2, null, 'connect_timeout')];

    const { incidents } = deriveIncidents([monitor], { 3: results });
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0].severity, 'critical');
    assert.equal(incidents[0].error_type, 'connect_timeout');
    assert.equal(incidents[0].status, 'active');
  });

  it('closes a resolved incident on the first subsequent healthy check', () => {
    const monitor = makeMonitor(4, 'Auth');
    const results = [
      makeResult(1, 4, 20, 200),
      makeResult(2, 4, 15, 429, 'rate_limited'),
      makeResult(3, 4, 10, 429, 'rate_limited'),
      makeResult(4, 4, 5, 200),
      makeResult(5, 4, 0, 200),
    ];

    const { incidents } = deriveIncidents([monitor], { 4: results });
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0].status, 'resolved');
    assert.equal(incidents[0].severity, 'warning');
    assert.equal(incidents[0].started_at, results[1].checked_at);
    assert.equal(incidents[0].resolved_at, results[3].checked_at);
    assert.equal(incidents[0].error_type, 'rate_limited');
  });

  it('sorts incidents newest-first and truncates beyond MAX_INCIDENTS', () => {
    const monitor = makeMonitor(5, 'Flaky');
    const results: PingResultRead[] = [];
    let id = 1;
    // Generate MAX_INCIDENTS + 5 alternating fail/up pairs
    for (let i = (MAX_INCIDENTS + 5) * 2; i > 0; i -= 2) {
      results.push(makeResult(id++, 5, i, 503, 'service_unavailable'));
      results.push(makeResult(id++, 5, i - 1, 200));
    }

    const { incidents, truncated } = deriveIncidents([monitor], { 5: results });
    assert.equal(truncated, true);
    assert.equal(incidents.length, MAX_INCIDENTS);
    assert.ok(
      new Date(incidents[0].started_at).getTime() >=
        new Date(incidents[1].started_at).getTime(),
    );
  });
});
