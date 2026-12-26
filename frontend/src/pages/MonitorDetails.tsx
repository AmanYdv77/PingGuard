import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Edit2,
  Trash2,
  RefreshCw,
  Zap,
} from 'lucide-react';
import type { MonitorRead, PingResultRead, MonitorUpdate } from '../types/monitor';
import { monitorApi, AuthExpiredError } from '../services/api';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ResponseTimeChart } from '../components/charts/ResponseTimeChart';
import { UptimeHeatmap } from '../components/charts/UptimeHeatmap';
import { EditMonitorModal } from '../components/monitors/EditMonitorModal';

interface MonitorDetailsProps {
  monitor: MonitorRead;
  onBack: () => void;
  onMonitorUpdated: (updated: MonitorRead) => void;
  onDeleteMonitor: (id: number) => void;
  onAuthExpired: () => void;
}

export const MonitorDetails: React.FC<MonitorDetailsProps> = ({
  monitor,
  onBack,
  onMonitorUpdated,
  onDeleteMonitor,
  onAuthExpired,
}) => {
  const [results, setResults] = useState<PingResultRead[]>([]);
  const [loadingResults, setLoadingResults] = useState<boolean>(true);
  const [isEditOpen, setIsEditOpen] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(false);
  const [checkQueuedMessage, setCheckQueuedMessage] = useState<string | null>(null);

  const handleTriggerCheck = async () => {
    setChecking(true);
    setCheckQueuedMessage(null);
    try {
      const res = await monitorApi.triggerCheck(monitor.id);
      if (res.status === 'queued') {
        setCheckQueuedMessage('Check queued — results will appear on the next refresh.');
      }
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onAuthExpired();
        return;
      }
      console.error('Failed to queue on-demand check:', err);
      setCheckQueuedMessage('Failed to queue check. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  const fetchResults = async () => {
    setLoadingResults(true);
    try {
      const data = await monitorApi.getMonitorResults(monitor.id, 40);
      setResults(data);
      setCheckQueuedMessage(null);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onAuthExpired();
        return;
      }
      console.error('Failed to load monitor results:', err);
    } finally {
      setLoadingResults(false);
    }
  };

  useEffect(() => {
    fetchResults();
    const interval = setInterval(fetchResults, 15000); // refresh every 15s
    return () => clearInterval(interval);
  }, [monitor.id]);

  const handleEditSubmit = async (id: number, payload: MonitorUpdate) => {
    try {
      const updated = await monitorApi.updateMonitor(id, payload);
      onMonitorUpdated(updated);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onAuthExpired();
        return;
      }
      throw err;
    }
  };

  const formatTimestamp = (isoStr: string) => {
    const d = new Date(isoStr);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
  };

  return (
    <div className="page-wrapper">
      {/* Top Back Navigation & Actions */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20,
        }}
      >
        <button
          className="btn btn-secondary btn-sm"
          onClick={onBack}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <ArrowLeft size={14} />
          <span>Back to Monitors</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleTriggerCheck}
            disabled={checking}
            title="Queue an immediate health check"
          >
            <Zap size={13} className={checking ? 'animate-spin' : ''} />
            <span>{checking ? 'Queueing...' : 'Check Now'}</span>
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={fetchResults}
            title="Refresh Telemetry"
          >
            <RefreshCw size={13} className={loadingResults ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setIsEditOpen(true)}
          >
            <Edit2 size={13} />
            <span>Edit Monitor</span>
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (window.confirm(`Delete monitor "${monitor.name}" and all historical data?`)) {
                onDeleteMonitor(monitor.id);
                onBack();
              }
            }}
          >
            <Trash2 size={13} />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Queued Check Feedback */}
      {checkQueuedMessage && (
        <div
          style={{
            marginBottom: 16,
            padding: '10px 14px',
            borderRadius: 6,
            fontSize: 12.5,
            background: 'rgba(56, 189, 248, 0.12)',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            color: '#38BDF8',
          }}
        >
          {checkQueuedMessage}
        </div>
      )}

      {/* Monitor Header Profile */}
      <div
        className="card"
        style={{
          marginBottom: 24,
          background: 'linear-gradient(180deg, var(--bg-card) 0%, var(--bg-secondary) 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <h2 style={{ fontSize: 22, color: '#F1F5F9' }}>{monitor.name}</h2>
              <StatusBadge status={monitor.status} size="md" />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#38BDF8', fontSize: 13, fontFamily: 'var(--font-mono)' }}>
              <span>{monitor.url}</span>
              <a
                href={monitor.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#38BDF8', display: 'flex', alignItems: 'center' }}
                title="Open in new tab"
              >
                <ExternalLink size={13} />
              </a>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 20 }}>
            <div className="info-pair" style={{ textAlign: 'right' }}>
              <span className="label">Check Interval</span>
              <span className="value">{monitor.check_interval_seconds}s</span>
            </div>
            <div className="info-pair" style={{ textAlign: 'right' }}>
              <span className="label">Next Sweep</span>
              <span className="value">
                {monitor.next_check_at ? 'Pending Sweep' : 'Scheduled'}
              </span>
            </div>
          </div>
        </div>

        {/* 90-Day Uptime Heatmap */}
        <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border-default)' }}>
          <h4 style={{ fontSize: 13, color: '#94A3B8', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Historical Availability &amp; Uptime (Last 60 Days)
          </h4>
          <UptimeHeatmap days={60} monitorStatus={monitor.status} />
        </div>
      </div>

      {/* Latency History Chart */}
      <ResponseTimeChart results={results} height={260} />

      {/* Recent Check Audit Log */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-title-row">
          <div>
            <h4 style={{ fontSize: 15, color: '#F1F5F9' }}>Recent Probe Telemetry</h4>
            <p style={{ fontSize: 12, color: '#94A3B8' }}>
              Chronological execution audit persisted to PostgreSQL
            </p>
          </div>
          <span className="nav-badge">{results.length} records</span>
        </div>

        <div className="table-container" style={{ marginTop: 12 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Status</th>
                <th>Latency</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {results.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '24px', color: '#64748B' }}>
                    No probe telemetry records found.
                  </td>
                </tr>
              ) : (
                results.slice(0, 10).map((res) => {
                  const isOk = res.status_code && res.status_code < 400;
                  return (
                    <tr key={res.id}>
                      <td className="mono" style={{ fontSize: 11.5, color: '#94A3B8' }}>
                        {formatTimestamp(res.checked_at)}
                      </td>
                      <td>
                        <span
                          className="mono"
                          style={{
                            fontSize: 11.5,
                            padding: '2px 6px',
                            borderRadius: 4,
                            background: isOk ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            color: isOk ? '#22C55E' : '#EF4444',
                            fontWeight: 600,
                          }}
                        >
                          {res.status_code ? `HTTP ${res.status_code}` : 'TIMEOUT'}
                        </span>
                      </td>
                      <td className="mono" style={{ fontSize: 12 }}>
                        {res.latency_ms !== null ? `${Math.round(res.latency_ms)} ms` : '—'}
                      </td>
                      <td style={{ fontSize: 11.5, color: res.error ? '#EF4444' : '#64748B' }}>
                        {res.error || 'Probe passed successfully'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      <EditMonitorModal
        isOpen={isEditOpen}
        monitor={monitor}
        onClose={() => setIsEditOpen(false)}
        onSubmit={handleEditSubmit}
      />
    </div>
  );
};
