import type { Incident, MonitorRead, PingResultRead } from '../types/monitor';

export const MAX_INCIDENTS = 50;

export interface DerivedIncidentsResult {
  incidents: Incident[];
  truncated: boolean;
}

export const isResultHealthy = (result: PingResultRead): boolean => {
  return (
    result.status_code !== null &&
    result.status_code >= 200 &&
    result.status_code < 400 &&
    !result.error
  );
};

const pickMostCommonError = (run: PingResultRead[]): string => {
  const counts = new Map<string, number>();
  for (const r of run) {
    const key = r.error || (r.status_code !== null ? `http_${r.status_code}` : 'connection_error');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best = 'probe_failure';
  let bestCount = 0;
  for (const [key, count] of counts) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return best;
};

const buildIncident = (
  monitor: MonitorRead,
  run: PingResultRead[],
  resolvedAt: string | null,
): Incident => {
  const hasCritical = run.some(
    (r) => r.status_code === null || r.status_code >= 500,
  );
  const severity: 'critical' | 'warning' = hasCritical ? 'critical' : 'warning';
  const errorType = pickMostCommonError(run);
  const latestStatusCode =
    [...run].reverse().find((r) => r.status_code !== null)?.status_code ?? null;
  const startedAt = run[0].checked_at;
  const checksLabel = run.length === 1 ? '1 failed check' : `${run.length} consecutive failed checks`;
  const detailLabel = latestStatusCode !== null ? `HTTP ${latestStatusCode} (${errorType})` : errorType;
  const message =
    resolvedAt !== null
      ? `Recovered after ${checksLabel}: ${detailLabel}.`
      : `Ongoing after ${checksLabel}: ${detailLabel}.`;

  return {
    id: `${monitor.id}-${startedAt}`,
    monitor_id: monitor.id,
    monitor_name: monitor.name,
    url: monitor.url,
    status: resolvedAt !== null ? 'resolved' : 'active',
    severity,
    started_at: startedAt,
    resolved_at: resolvedAt,
    error_type: errorType,
    status_code: latestStatusCode,
    message,
  };
};

/**
 * Derive per-account incidents purely from monitor definitions and recent probe results.
 * Consecutive non-up checks are grouped into a single incident that closes on the next healthy check.
 */
export const deriveIncidents = (
  monitors: MonitorRead[],
  resultsByMonitor: Record<number, PingResultRead[]>,
): DerivedIncidentsResult => {
  const allIncidents: Incident[] = [];

  for (const monitor of monitors) {
    const rawResults = resultsByMonitor[monitor.id];
    if (!rawResults || rawResults.length === 0) continue;

    // Sort chronologically so consecutive runs and recovery timestamps are exact.
    const sorted = [...rawResults].sort(
      (a, b) => new Date(a.checked_at).getTime() - new Date(b.checked_at).getTime(),
    );

    let currentRun: PingResultRead[] = [];

    for (const result of sorted) {
      if (isResultHealthy(result)) {
        if (currentRun.length > 0) {
          allIncidents.push(buildIncident(monitor, currentRun, result.checked_at));
          currentRun = [];
        }
      } else {
        currentRun.push(result);
      }
    }

    if (currentRun.length > 0) {
      allIncidents.push(buildIncident(monitor, currentRun, null));
    }
  }

  // Sort newest first; keep active incidents ahead on timestamp ties.
  allIncidents.sort((a, b) => {
    const diff = new Date(b.started_at).getTime() - new Date(a.started_at).getTime();
    if (diff !== 0) return diff;
    if (a.status === b.status) return 0;
    return a.status === 'active' ? -1 : 1;
  });

  const truncated = allIncidents.length > MAX_INCIDENTS;
  return {
    incidents: truncated ? allIncidents.slice(0, MAX_INCIDENTS) : allIncidents,
    truncated,
  };
};
