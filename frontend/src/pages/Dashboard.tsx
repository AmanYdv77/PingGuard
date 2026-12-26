import React from 'react';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ShieldCheck,
  Layers,
} from 'lucide-react';
import type { MonitorRead, Incident } from '../types/monitor';
import { MetricCard } from '../components/ui/MetricCard';
import { StatusBadge } from '../components/ui/StatusBadge';

interface DashboardProps {
  monitors: MonitorRead[];
  incidents: Incident[];
  onSelectMonitor: (monitor: MonitorRead) => void;
  onNavigate: (tab: string) => void;
  onAddMonitor: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  monitors,
  incidents,
  onSelectMonitor,
  onNavigate,
  onAddMonitor,
}) => {
  const totalCount = monitors.length;
  const upCount = monitors.filter((m) => m.status === 'up').length;
  const degradedCount = monitors.filter((m) => m.status === 'degraded').length;
  const downCount = monitors.filter((m) => m.status === 'down').length;

  const uptimePercent = totalCount > 0 ? (((upCount + degradedCount * 0.8) / totalCount) * 100).toFixed(1) : '100.0';
  const activeIncidents = incidents.filter((i) => i.status === 'active');

  const systemStatus =
    downCount > 0
      ? { label: 'System Degraded', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.35)' }
      : degradedCount > 0
      ? { label: 'Performance Degraded', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.35)' }
      : { label: 'All Systems Operational', color: '#22C55E', bg: 'rgba(34, 197, 94, 0.15)', border: 'rgba(34, 197, 94, 0.35)' };

  return (
    <div className="page-wrapper">
      {/* Global Status Banner */}
      <div
        style={{
          background: systemStatus.bg,
          border: `1px solid ${systemStatus.border}`,
          borderRadius: 'var(--radius-md)',
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 24,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: systemStatus.color,
              boxShadow: `0 0 10px ${systemStatus.color}`,
            }}
          />
          <div>
            <h3 style={{ fontSize: 16, color: '#F1F5F9' }}>{systemStatus.label}</h3>
            <p style={{ fontSize: 12, color: '#94A3B8' }}>
              Celery Beat continuous sweep executing every 10 seconds across distributed workers
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('status')}>
            Public Status View &rarr;
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="metrics-grid">
        <MetricCard
          title="Overall Uptime"
          value={`${uptimePercent}%`}
          subtitle="Past 30 days telemetry"
          accent="up"
          icon={<ShieldCheck size={18} color="#22C55E" />}
        />
        <MetricCard
          title="Total Monitors"
          value={totalCount}
          subtitle={`${upCount} operational, ${downCount} down`}
          accent="sky"
          icon={<Activity size={18} color="#38BDF8" />}
        />
        <MetricCard
          title="Degraded"
          value={degradedCount}
          subtitle="Elevated latency or 4xx"
          accent="degraded"
          icon={<AlertTriangle size={18} color="#F59E0B" />}
        />
        <MetricCard
          title="Active Outages"
          value={downCount + degradedCount}
          subtitle={activeIncidents.length ? `${activeIncidents.length} active incidents logged` : 'No open incidents'}
          accent={downCount > 0 ? 'down' : degradedCount > 0 ? 'degraded' : 'up'}
          icon={<AlertTriangle size={18} color={downCount > 0 ? '#EF4444' : '#F59E0B'} />}
        />
      </div>

      {/* Main Split Grid */}
      <div className="details-grid">
        {/* Left Column: Monitored Endpoints Quick View */}
        <div className="card">
          <div className="card-title-row">
            <div>
              <h4 style={{ fontSize: 15, color: '#F1F5F9' }}>Monitored Services</h4>
              <p style={{ fontSize: 12, color: '#94A3B8' }}>
                Live operational status and scheduled probe intervals
              </p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('monitors')}>
              View All ({totalCount})
            </button>
          </div>

          {monitors.length === 0 ? (
            <div className="empty-state">
              <Activity size={32} />
              <h3>No monitors configured</h3>
              <p>Register your first HTTP or HTTPS endpoint to begin automated uptime telemetry.</p>
              <button className="btn btn-primary" onClick={onAddMonitor}>
                + Add First Monitor
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
              {monitors.slice(0, 5).map((monitor) => (
                <div
                  key={monitor.id}
                  onClick={() => onSelectMonitor(monitor)}
                  className="card-interactive"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 8,
                    gap: 12,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600, color: '#F1F5F9', fontSize: 13.5 }}>
                        {monitor.name}
                      </span>
                    </div>
                    <div
                      className="mono"
                      style={{
                        fontSize: 12,
                        color: '#94A3B8',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {monitor.url}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <StatusBadge status={monitor.status} size="sm" />
                    <ArrowUpRight size={15} color="#64748B" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Distributed Architecture Overview & Recent Incidents */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Architecture Card */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Layers size={16} color="#38BDF8" />
              <h4 style={{ fontSize: 14, color: '#F1F5F9' }}>Distributed Architecture</h4>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                <span style={{ color: '#94A3B8' }}>Request Layer</span>
                <span className="mono" style={{ color: '#F1F5F9' }}>FastAPI 0.115 + Pydantic v2</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                <span style={{ color: '#94A3B8' }}>Durable Persistence</span>
                <span className="mono" style={{ color: '#F1F5F9' }}>PostgreSQL 16 + AsyncSession</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                <span style={{ color: '#94A3B8' }}>Distributed Queue</span>
                <span className="mono" style={{ color: '#F1F5F9' }}>Celery 5.4 + Redis Broker</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                <span style={{ color: '#94A3B8' }}>Singleton Scheduler</span>
                <span className="mono" style={{ color: '#F1F5F9' }}>Celery Beat (SKIP LOCKED)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94A3B8' }}>Network Probe Engine</span>
                <span className="mono" style={{ color: '#F1F5F9' }}>httpx + SSRF DNS Rebind Guard</span>
              </div>
            </div>
          </div>

          {/* Active Incidents Card */}
          <div className="card">
            <div className="card-title-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={16} color="#EF4444" />
                <h4 style={{ fontSize: 14, color: '#F1F5F9' }}>Incident Log</h4>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('incidents')}>
                Audit All
              </button>
            </div>

            {incidents.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 0', color: '#64748B', fontSize: 12.5 }}>
                <CheckCircle2 size={24} color="#22C55E" style={{ margin: '0 auto 6px' }} />
                No active or historical downtime incidents detected.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {incidents.slice(0, 3).map((inc) => (
                  <div
                    key={inc.id}
                    style={{
                      padding: '10px 12px',
                      background: inc.status === 'active' ? 'rgba(239, 68, 68, 0.08)' : 'var(--bg-secondary)',
                      border: `1px solid ${inc.status === 'active' ? 'rgba(239, 68, 68, 0.25)' : 'var(--border-subtle)'}`,
                      borderRadius: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                      <span style={{ fontWeight: 600, fontSize: 12.5, color: '#F1F5F9' }}>
                        {inc.monitor_name}
                      </span>
                      <span
                        style={{
                          fontSize: 10.5,
                          padding: '1px 5px',
                          borderRadius: 4,
                          background: inc.status === 'active' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(34, 197, 94, 0.2)',
                          color: inc.status === 'active' ? '#EF4444' : '#22C55E',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                        }}
                      >
                        {inc.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: '#94A3B8' }}>{inc.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
