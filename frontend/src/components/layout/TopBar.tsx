import React, { useState, useEffect } from 'react';
import { Plus, RefreshCw, Clock } from 'lucide-react';

interface TopBarProps {
  title: string;
  subtitle?: string;
  onAddClick: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  title,
  subtitle,
  onAddClick,
  onRefresh,
  isRefreshing = false,
}) => {
  const [utcTime, setUtcTime] = useState<string>('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setUtcTime(now.toUTCString().slice(17, 25) + ' UTC');
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="topbar">
      <div>
        <h1 style={{ fontSize: 18, fontWeight: 600, color: '#F1F5F9' }}>
          {title}
        </h1>
        {subtitle && (
          <p style={{ fontSize: 12, color: '#64748B', marginTop: 1 }}>
            {subtitle}
          </p>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {/* UTC Clock */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-default)',
            padding: '6px 12px',
            borderRadius: 'var(--radius-sm)',
            fontSize: 12,
            fontFamily: 'var(--font-mono)',
            color: '#94A3B8',
          }}
        >
          <Clock size={13} color="#64748B" />
          <span>{utcTime}</span>
        </div>

        {/* Refresh Button */}
        <button
          className="btn btn-secondary btn-sm"
          onClick={onRefresh}
          title="Refresh monitors & telemetry"
          style={{ padding: '7px 12px' }}
        >
          <RefreshCw
            size={13}
            style={{
              animation: isRefreshing ? 'spin 1s linear infinite' : 'none',
            }}
          />
          <span>Refresh</span>
        </button>

        {/* Add Monitor CTA */}
        <button className="btn btn-primary" onClick={onAddClick}>
          <Plus size={15} strokeWidth={2.5} />
          <span>Add Monitor</span>
        </button>
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </header>
  );
};
