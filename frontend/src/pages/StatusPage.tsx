import React from 'react';
import { ShieldCheck, AlertCircle } from 'lucide-react';
import type { MonitorRead, Incident } from '../types/monitor';
import { StatusBadge } from '../components/ui/StatusBadge';
import { UptimeHeatmap } from '../components/charts/UptimeHeatmap';

interface StatusPageProps {
  monitors: MonitorRead[];
  incidents: Incident[];
}

export const StatusPage: React.FC<StatusPageProps> = ({
  monitors,
  incidents,
}) => {
  const downCount = monitors.filter((m) => m.status === 'down').length;
  const degradedCount = monitors.filter((m) => m.status === 'degraded').length;

  const isAllGood = downCount === 0 && degradedCount === 0;

  return (
    <div className="page-wrapper" style={{ maxWidth: 1080 }}>
      {/* Public Status Page Top Header */}
      <div style={{ textAlign: 'center', marginBottom: 32, paddingTop: 12 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 14px',
            borderRadius: 20,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-default)',
            fontSize: 12,
            color: '#94A3B8',
            marginBottom: 16,
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#38BDF8' }} />
          <span>PingGuard Live Telemetry &bull; Powered by Celery Beat</span>
        </div>

        <h1 style={{ fontSize: 32, fontWeight: 700, color: '#F1F5F9', marginBottom: 8 }}>
          System Status &amp; Reliability
        </h1>
        <p style={{ fontSize: 14, color: '#94A3B8', maxWidth: 640, margin: '0 auto' }}>
          Real-time availability and response metrics for PingGuard monitored endpoints.
        </p>
      </div>

      {/* Global Status Banner */}
      <div
        style={{
          background: isAllGood ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.12)',
          border: `1px solid ${isAllGood ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
          borderRadius: 'var(--radius-md)',
          padding: '20px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          marginBottom: 32,
        }}
      >
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: '50%',
            background: isAllGood ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isAllGood ? '#22C55E' : '#EF4444',
            flexShrink: 0,
          }}
        >
          {isAllGood ? <ShieldCheck size={24} /> : <AlertCircle size={24} />}
        </div>
        <div>
          <h3 style={{ fontSize: 18, color: '#F1F5F9' }}>
            {isAllGood ? 'All Systems Are Operational' : 'Experiencing Active Service Disruption'}
          </h3>
          <p style={{ fontSize: 13, color: '#94A3B8', marginTop: 2 }}>
            {isAllGood
              ? 'All monitored endpoints are reachable and responding within acceptable latency thresholds.'
              : `${downCount + degradedCount} endpoint(s) currently reporting elevated latency or probe connection errors.`}
          </p>
        </div>
      </div>

      {/* Monitored Services Breakdown */}
      <div className="card" style={{ marginBottom: 32 }}>
        <div className="card-title-row">
          <h4 style={{ fontSize: 16, color: '#F1F5F9' }}>Services &amp; Endpoints</h4>
          <span style={{ fontSize: 12, color: '#94A3B8' }}>Past 60 Days Uptime</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 16 }}>
          {monitors.map((m) => (
            <div
              key={m.id}
              style={{
                borderBottom: '1px solid var(--border-subtle)',
                paddingBottom: 20,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 10,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 600, color: '#F1F5F9', fontSize: 14 }}>
                      {m.name}
                    </span>
                  </div>
                  <span className="mono" style={{ fontSize: 11.5, color: '#64748B' }}>
                    {m.url}
                  </span>
                </div>

                <StatusBadge status={m.status} size="sm" />
              </div>

              {/* Uptime bars */}
              <UptimeHeatmap days={60} monitorStatus={m.status} />
            </div>
          ))}
        </div>
      </div>

      {/* Recent Incident Log */}
      <div className="card">
        <h4 style={{ fontSize: 16, color: '#F1F5F9', marginBottom: 16 }}>
          Past Incidents &amp; Maintenance Log
        </h4>

        {incidents.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: '#64748B' }}>
            No incidents reported within the last 90 days.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {incidents.map((inc) => (
              <div
                key={inc.id}
                style={{
                  padding: '14px 16px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-default)',
                  borderRadius: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 600, color: '#F1F5F9' }}>{inc.monitor_name}</span>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '1px 6px',
                        borderRadius: 4,
                        background: inc.status === 'resolved' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                        color: inc.status === 'resolved' ? '#22C55E' : '#EF4444',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                      }}
                    >
                      {inc.status}
                    </span>
                  </div>
                  <span style={{ fontSize: 11.5, color: '#64748B' }}>
                    {new Date(inc.started_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: '#94A3B8' }}>{inc.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
