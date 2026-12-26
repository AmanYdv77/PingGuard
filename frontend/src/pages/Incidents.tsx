import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowUpRight,
} from 'lucide-react';
import type { Incident, MonitorRead } from '../types/monitor';

interface IncidentsProps {
  incidents: Incident[];
  monitors: MonitorRead[];
  truncated?: boolean;
  onSelectMonitor: (monitor: MonitorRead) => void;
}

export const Incidents: React.FC<IncidentsProps> = ({
  incidents,
  monitors,
  truncated = false,
  onSelectMonitor,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'resolved'>('all');

  const filteredIncidents = incidents.filter((inc) => {
    if (statusFilter === 'active' && inc.status !== 'active') return false;
    if (statusFilter === 'resolved' && inc.status !== 'resolved') return false;
    return true;
  });

  const activeCount = incidents.filter((i) => i.status === 'active').length;
  const resolvedCount = incidents.filter((i) => i.status === 'resolved').length;

  const handleMonitorClick = (monitorId: number) => {
    const found = monitors.find((m) => m.id === monitorId);
    if (found) onSelectMonitor(found);
  };

  return (
    <div className="page-wrapper">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: '#F1F5F9' }}>
            Incident History &amp; Outage Log
          </h2>
          <p style={{ fontSize: 13, color: '#94A3B8' }}>
            Audited downtime occurrences, error classifications, and resolution timelines
          </p>
        </div>

        {/* Filter Buttons */}
        <div className="tabs-nav" style={{ marginBottom: 0 }}>
          <button
            className={`tab-btn ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            All Events ({incidents.length})
          </button>
          <button
            className={`tab-btn ${statusFilter === 'active' ? 'active' : ''}`}
            onClick={() => setStatusFilter('active')}
          >
            Active Outages ({activeCount})
          </button>
          <button
            className={`tab-btn ${statusFilter === 'resolved' ? 'active' : ''}`}
            onClick={() => setStatusFilter('resolved')}
          >
            Resolved ({resolvedCount})
          </button>
        </div>
      </div>

      {truncated && (
        <div
          style={{
            marginBottom: 16,
            padding: '8px 14px',
            borderRadius: 6,
            fontSize: 12,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
            color: '#94A3B8',
          }}
        >
          Showing the {incidents.length} most recent incidents derived from the latest 50 checks per monitor.
        </div>
      )}

      {filteredIncidents.length === 0 ? (
        <div className="empty-state">
          <CheckCircle2 size={36} color="#22C55E" />
          <h3>No incidents logged</h3>
          <p>All monitored services are behaving normally within their configured latency and HTTP criteria.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filteredIncidents.map((incident) => {
            const isActive = incident.status === 'active';
            return (
              <div
                key={incident.id}
                className="card"
                style={{
                  borderColor: isActive
                    ? incident.severity === 'critical'
                      ? 'rgba(239, 68, 68, 0.4)'
                      : 'rgba(245, 158, 11, 0.4)'
                    : 'var(--border-default)',
                  background: isActive
                    ? incident.severity === 'critical'
                      ? 'rgba(239, 68, 68, 0.04)'
                      : 'rgba(245, 158, 11, 0.04)'
                    : 'var(--bg-card)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 6,
                        background: isActive
                          ? incident.severity === 'critical'
                            ? 'rgba(239, 68, 68, 0.2)'
                            : 'rgba(245, 158, 11, 0.2)'
                          : 'rgba(34, 197, 94, 0.2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: isActive
                          ? incident.severity === 'critical'
                            ? '#EF4444'
                            : '#F59E0B'
                          : '#22C55E',
                        marginTop: 2,
                      }}
                    >
                      {isActive ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                        <h4 style={{ fontSize: 15, color: '#F1F5F9' }}>
                          {incident.monitor_name}
                        </h4>
                        <span
                          style={{
                            fontSize: 10.5,
                            padding: '1px 6px',
                            borderRadius: 4,
                            background: isActive ? 'rgba(239, 68, 68, 0.2)' : 'rgba(34, 197, 94, 0.2)',
                            color: isActive ? '#EF4444' : '#22C55E',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                          }}
                        >
                          {incident.status}
                        </span>
                        <span
                          className="mono"
                          style={{
                            fontSize: 11,
                            padding: '1px 5px',
                            borderRadius: 4,
                            background: 'var(--bg-secondary)',
                            color: '#94A3B8',
                          }}
                        >
                          {incident.error_type}
                        </span>
                      </div>

                      <p style={{ fontSize: 13, color: '#94A3B8', marginBottom: 6 }}>
                        {incident.message}
                      </p>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 11.5, color: '#64748B' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={12} />
                          Started: {new Date(incident.started_at).toLocaleString()}
                        </span>
                        {incident.resolved_at && (
                          <span style={{ color: '#22C55E' }}>
                            Resolved: {new Date(incident.resolved_at).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleMonitorClick(incident.monitor_id)}
                  >
                    <span>View Monitor</span>
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
