import type { MonitorRead, PingResultRead, Incident } from '../types/monitor';

export const INITIAL_MOCK_MONITORS: MonitorRead[] = [
  {
    id: 1,
    name: 'Production Edge Gateway',
    url: 'https://gateway.pingguard.io/healthz',
    check_interval_seconds: 30,
    status: 'up',
    last_checked_at: new Date(Date.now() - 12000).toISOString(),
    next_check_at: new Date(Date.now() + 18000).toISOString(),
  },
  {
    id: 2,
    name: 'Customer Auth Service',
    url: 'https://auth-api-demo.onrender.com',
    check_interval_seconds: 60,
    status: 'up',
    last_checked_at: new Date(Date.now() - 25000).toISOString(),
    next_check_at: new Date(Date.now() + 35000).toISOString(),
  },
  {
    id: 3,
    name: 'Billing & Webhooks API',
    url: 'https://billing.stripe-relay.net/health',
    check_interval_seconds: 60,
    status: 'degraded',
    last_checked_at: new Date(Date.now() - 40000).toISOString(),
    next_check_at: new Date(Date.now() + 20000).toISOString(),
  },
  {
    id: 4,
    name: 'ML Inference Worker',
    url: 'https://hf.space/embed/nlp-embedder',
    check_interval_seconds: 120,
    status: 'up',
    last_checked_at: new Date(Date.now() - 80000).toISOString(),
    next_check_at: new Date(Date.now() + 40000).toISOString(),
  },
  {
    id: 5,
    name: 'Legacy Partner Portal',
    url: 'https://partners.legacy-services.org',
    check_interval_seconds: 300,
    status: 'down',
    last_checked_at: new Date(Date.now() - 110000).toISOString(),
    next_check_at: new Date(Date.now() + 190000).toISOString(),
  },
  {
    id: 6,
    name: 'Documentation & Developer Hub',
    url: 'https://docs.pingguard.io',
    check_interval_seconds: 60,
    status: 'up',
    last_checked_at: new Date(Date.now() - 15000).toISOString(),
    next_check_at: new Date(Date.now() + 45000).toISOString(),
  },
];

export const generateMockResults = (monitorId: number, count: number = 30): PingResultRead[] => {
  const results: PingResultRead[] = [];
  const now = Date.now();
  const baseLatency = monitorId === 3 ? 420 : monitorId === 5 ? 0 : 38;

  for (let i = 0; i < count; i++) {
    const timestamp = new Date(now - i * 60 * 1000).toISOString();
    const isError = monitorId === 5 || (monitorId === 3 && i % 4 === 0);
    const statusCode = isError ? (monitorId === 5 ? 502 : 429) : 200;
    const latency = isError && monitorId === 5 ? null : baseLatency + Math.floor(Math.sin(i / 2) * 12 + Math.random() * 15);

    results.push({
      id: 10000 + i,
      monitor_id: monitorId,
      status_code: statusCode,
      latency_ms: latency,
      error: isError ? (monitorId === 5 ? 'bad_gateway_502' : 'rate_limited_429') : null,
      checked_at: timestamp,
    });
  }

  return results;
};

export const MOCK_INCIDENTS: Incident[] = [
  {
    id: 'inc-001',
    monitor_id: 5,
    monitor_name: 'Legacy Partner Portal',
    url: 'https://partners.legacy-services.org',
    status: 'active',
    severity: 'critical',
    started_at: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    error_type: 'server_error_502',
    status_code: 502,
    message: 'HTTP 502 Bad Gateway returned across 3 consecutive worker retries.',
  },
  {
    id: 'inc-002',
    monitor_id: 3,
    monitor_name: 'Billing & Webhooks API',
    url: 'https://billing.stripe-relay.net/health',
    status: 'active',
    severity: 'warning',
    started_at: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    error_type: 'client_error_429',
    status_code: 429,
    message: 'Rate limit threshold exceeded during scheduled health probe.',
  },
  {
    id: 'inc-003',
    monitor_id: 2,
    monitor_name: 'Customer Auth Service',
    url: 'https://auth-api-demo.onrender.com',
    status: 'resolved',
    severity: 'warning',
    started_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    resolved_at: new Date(Date.now() - 1000 * 60 * 60 * 4.2).toISOString(),
    error_type: 'elevated_latency',
    status_code: 200,
    message: 'Response latency spiked temporarily before returning to normal levels.',
  },
  {
    id: 'inc-004',
    monitor_id: 1,
    monitor_name: 'Production Edge Gateway',
    url: 'https://gateway.pingguard.io/healthz',
    status: 'resolved',
    severity: 'critical',
    started_at: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
    resolved_at: new Date(Date.now() - 1000 * 60 * 60 * 27.8).toISOString(),
    error_type: 'connect_timeout',
    status_code: null,
    message: 'TCP Handshake timed out after 5000ms. Self-healed after route convergence.',
  },
];
