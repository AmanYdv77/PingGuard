import React from 'react';
import {
  LayoutDashboard,
  Activity,
  AlertTriangle,
  Radio,
  Settings,
  Shield,
  Zap,
  Server,
} from 'lucide-react';
import type { SystemHealth } from '../../types/monitor';

interface SidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  monitorCount: number;
  incidentCount: number;
  systemHealth: SystemHealth | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onTabChange,
  monitorCount,
  incidentCount,
  systemHealth,
}) => {
  const isOnline = systemHealth?.status === 'healthy' || systemHealth?.status === 'ok';

  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div className="sidebar-header">
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            background: 'linear-gradient(135deg, #0284C7, #38BDF8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 16px rgba(56, 189, 248, 0.35)',
          }}
        >
          <Shield size={20} color="#0B0F14" strokeWidth={2.5} />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontWeight: 700, fontSize: 16, letterSpacing: '-0.03em', color: '#F1F5F9' }}>
              PingGuard
            </span>
            <span
              style={{
                fontSize: 10,
                padding: '1px 5px',
                borderRadius: 4,
                background: 'rgba(56, 189, 248, 0.15)',
                color: '#38BDF8',
                fontWeight: 600,
                fontFamily: 'var(--font-mono)',
              }}
            >
              v0.6.0
            </span>
          </div>
          <p style={{ fontSize: 11, color: '#64748B', marginTop: 1 }}>
            Distributed Observability
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="sidebar-nav">
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: '#64748B',
            padding: '8px 12px 4px',
          }}
        >
          Platform
        </div>

        <button
          className={`nav-item ${currentTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => onTabChange('dashboard')}
        >
          <LayoutDashboard size={18} />
          <span>Dashboard</span>
        </button>

        <button
          className={`nav-item ${currentTab === 'monitors' ? 'active' : ''}`}
          onClick={() => onTabChange('monitors')}
        >
          <Activity size={18} />
          <span>Monitors</span>
          {monitorCount > 0 && <span className="nav-badge">{monitorCount}</span>}
        </button>

        <button
          className={`nav-item ${currentTab === 'incidents' ? 'active' : ''}`}
          onClick={() => onTabChange('incidents')}
        >
          <AlertTriangle size={18} />
          <span>Incidents</span>
          {incidentCount > 0 && (
            <span
              className="nav-badge"
              style={{
                background: 'rgba(239, 68, 68, 0.15)',
                color: '#EF4444',
                borderColor: 'rgba(239, 68, 68, 0.3)',
              }}
            >
              {incidentCount}
            </span>
          )}
        </button>

        <button
          className={`nav-item ${currentTab === 'status' ? 'active' : ''}`}
          onClick={() => onTabChange('status')}
        >
          <Radio size={18} />
          <span>Status Page</span>
        </button>

        <div
          style={{
            fontSize: 10.5,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: '#64748B',
            padding: '16px 12px 4px',
          }}
        >
          Configuration
        </div>

        <button
          className={`nav-item ${currentTab === 'settings' ? 'active' : ''}`}
          onClick={() => onTabChange('settings')}
        >
          <Settings size={18} />
          <span>Settings</span>
        </button>
      </nav>

      {/* Footer System Status */}
      <div className="sidebar-footer">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* API Backend status */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Server size={14} color="#94A3B8" />
              <span style={{ fontSize: 12, color: '#94A3B8' }}>Backend API</span>
            </div>
            <span
              style={{
                fontSize: 11,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                color: isOnline ? '#22C55E' : '#38BDF8',
                fontWeight: 600,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: isOnline ? '#22C55E' : '#38BDF8',
                }}
              />
              {isOnline ? 'Online' : 'Connected'}
            </span>
          </div>

          {/* Celery Beat Sweep Heartbeat */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Zap size={14} color="#A78BFA" />
              <span style={{ fontSize: 12, color: '#94A3B8' }}>Celery Beat</span>
            </div>
            <span style={{ fontSize: 11, color: '#A78BFA', fontFamily: 'var(--font-mono)' }}>
              10s Sweep
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
};
