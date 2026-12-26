import React from 'react';
import { Clock, ArrowUpRight, Edit2, Trash2 } from 'lucide-react';
import type { MonitorRead } from '../../types/monitor';
import { StatusBadge } from '../ui/StatusBadge';

interface MonitorRowProps {
  monitor: MonitorRead;
  onSelect: (monitor: MonitorRead) => void;
  onEdit: (monitor: MonitorRead) => void;
  onDelete: (id: number) => void;
}

export const MonitorRow: React.FC<MonitorRowProps> = ({
  monitor,
  onSelect,
  onEdit,
  onDelete,
}) => {
  const formatTimeAgo = (dateStr: string | null) => {
    if (!dateStr) return 'Pending';
    const sec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (sec < 60) return `${Math.max(sec, 1)}s ago`;
    if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
    return `${Math.floor(sec / 3600)}h ago`;
  };

  return (
    <tr
      style={{ cursor: 'pointer' }}
      onClick={() => onSelect(monitor)}
      className="card-interactive"
    >
      {/* Name and URL */}
      <td>
        <div style={{ fontWeight: 600, color: '#F1F5F9' }}>{monitor.name}</div>
        <div
          style={{
            fontSize: 12,
            color: '#94A3B8',
            fontFamily: 'var(--font-mono)',
            maxWidth: 320,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {monitor.url}
        </div>
      </td>

      {/* Status */}
      <td>
        <StatusBadge status={monitor.status} size="sm" />
      </td>

      {/* Interval */}
      <td className="mono" style={{ fontSize: 12, color: '#94A3B8' }}>
        {monitor.check_interval_seconds}s
      </td>

      {/* Last Checked */}
      <td style={{ fontSize: 12, color: '#94A3B8' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <Clock size={11} color="#64748B" />
          <span>{formatTimeAgo(monitor.last_checked_at)}</span>
        </div>
      </td>

      {/* Actions */}
      <td onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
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
      </td>
    </tr>
  );
};
