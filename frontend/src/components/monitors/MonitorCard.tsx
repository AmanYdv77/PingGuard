import React from 'react';
import { Clock, ArrowUpRight, Edit2, Trash2 } from 'lucide-react';
import type { MonitorRead } from '../../types/monitor';
import { StatusBadge } from '../ui/StatusBadge';

interface MonitorCardProps {
  monitor: MonitorRead;
  onSelect: (monitor: MonitorRead) => void;
  onEdit: (monitor: MonitorRead) => void;
  onDelete: (id: number) => void;
}

export const MonitorCard: React.FC<MonitorCardProps> = ({
  monitor,
  onSelect,
  onEdit,
  onDelete,
}) => {
  const formatTimeAgo = (dateStr: string | null) => {
    if (!dateStr) return 'Pending initial probe';
    const sec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (sec < 60) return `${Math.max(sec, 1)}s ago`;
    if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
    return `${Math.floor(sec / 3600)}h ago`;
  };

  return (
    <div
      className="card card-interactive"
      onClick={() => onSelect(monitor)}
      style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      {/* Top Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
            <h4
              style={{
                fontSize: 15,
                fontWeight: 600,
                color: '#F1F5F9',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
              title={monitor.name}
            >
              {monitor.name}
            </h4>
          </div>
          <div
            style={{
              fontSize: 12,
              color: '#94A3B8',
              fontFamily: 'var(--font-mono)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
            title={monitor.url}
          >
            {monitor.url}
          </div>
        </div>

        <StatusBadge status={monitor.status} size="sm" />
      </div>

      {/* Middle Badges and Info */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
        <span
          className="badge"
          style={{
            background: 'var(--bg-secondary)',
            color: '#94A3B8',
            borderColor: 'var(--border-default)',
            fontSize: 10.5,
            padding: '2px 7px',
          }}
        >
          {monitor.check_interval_seconds}s interval
        </span>
      </div>

      {/* Footer Info & Actions */}
      <div
        style={{
          marginTop: 'auto',
          paddingTop: 12,
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: '#64748B' }}>
          <Clock size={12} />
          <span>{formatTimeAgo(monitor.last_checked_at)}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} onClick={(e) => e.stopPropagation()}>
          <button
            className="btn-icon"
            onClick={() => onEdit(monitor)}
            title="Edit configuration"
            aria-label="Edit monitor"
          >
            <Edit2 size={13} />
          </button>
          <button
            className="btn-icon"
            onClick={() => {
              if (window.confirm(`Are you sure you want to delete monitor "${monitor.name}"?`)) {
                onDelete(monitor.id);
              }
            }}
            title="Delete monitor"
            aria-label="Delete monitor"
            style={{ color: '#EF4444' }}
          >
            <Trash2 size={13} />
          </button>
          <button
            className="btn-icon"
            onClick={() => onSelect(monitor)}
            title="View telemetry details"
            aria-label="View telemetry details"
            style={{ color: '#38BDF8' }}
          >
            <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
