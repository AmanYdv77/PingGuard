import React, { useState } from 'react';
import {
  Server,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  getApiBaseUrl,
  setApiBaseUrl,
  isDemoMode,
  setDemoMode,
  monitorApi,
} from '../services/api';
import type { SystemHealth } from '../types/monitor';

interface SettingsProps {
  systemHealth: SystemHealth | null;
  onRefreshHealth: () => void;
}

export const Settings: React.FC<SettingsProps> = ({
  systemHealth,
  onRefreshHealth,
}) => {
  const [apiUrl, setApiUrl] = useState<string>(getApiBaseUrl());
  const [demoActive, setDemoActive] = useState<boolean>(isDemoMode());
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState<boolean>(false);

  const handleSaveApi = () => {
    setApiBaseUrl(apiUrl);
    onRefreshHealth();
    setTestResult({ ok: true, message: 'API Base URL updated successfully.' });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const health = await monitorApi.getHealth();
      if (health.status === 'healthy' || health.status === 'ok') {
        setTestResult({
          ok: true,
          message: `Connected: ${health.service} (${health.version}) operational.`,
        });
      } else {
        setTestResult({
          ok: false,
          message: `Service returned status: ${health.status}`,
        });
      }
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: err?.message || 'Failed to reach API endpoint.',
      });
    } finally {
      setTesting(false);
      onRefreshHealth();
    }
  };

  const handleDemoToggle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.checked;
    setDemoActive(val);
    setDemoMode(val);
    onRefreshHealth();
  };

  return (
    <div className="page-wrapper" style={{ maxWidth: 960 }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, color: '#F1F5F9' }}>
          Platform Settings &amp; Configuration
        </h2>
        <p style={{ fontSize: 13, color: '#94A3B8' }}>
          Manage backend endpoints, mock data demonstration, and inspect the distributed runtime architecture
        </p>
      </div>

      {/* Backend API Configuration */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Server size={18} color="#38BDF8" />
          <h4 style={{ fontSize: 15, color: '#F1F5F9' }}>API Backend Configuration</h4>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="api-base-url">
            FastAPI Base URL
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="api-base-url"
              type="text"
              className="form-input mono"
              style={{ flex: 1 }}
              placeholder="Leave empty for local proxy, or e.g. http://localhost:8000"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
            />
            <button className="btn btn-primary btn-sm" onClick={handleSaveApi}>
              Save URL
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={handleTestConnection}
              disabled={testing}
            >
              {testing ? 'Testing...' : 'Test Connection'}
            </button>
          </div>
          <span className="form-help">
            Default uses the Vite dev server proxy (routing <code>/monitors</code>, <code>/health</code> to <code>http://localhost:8000</code>).
          </span>
        </div>

        {testResult && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 6,
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: testResult.ok ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              border: `1px solid ${testResult.ok ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
              color: testResult.ok ? '#22C55E' : '#EF4444',
            }}
          >
            {testResult.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{testResult.message}</span>
          </div>
        )}

        {systemHealth && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 6,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-subtle)',
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ color: '#94A3B8' }}>Active System Service:</span>
            <span className="mono" style={{ color: '#38BDF8' }}>
              {systemHealth.service} ({systemHealth.version}) &bull; {systemHealth.status}
            </span>
          </div>
        )}
      </div>

      {/* Demo Mode Toggle */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h4 style={{ fontSize: 15, color: '#F1F5F9', marginBottom: 2 }}>
              Demonstration Mode
            </h4>
            <p style={{ fontSize: 12, color: '#94A3B8' }}>
              Enables sample monitors and telemetry data when exploring without a live backend
            </p>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', gap: 8 }}>
            <input
              type="checkbox"
              checked={demoActive}
              onChange={handleDemoToggle}
              style={{ accentColor: '#38BDF8', width: 18, height: 18 }}
            />
            <span style={{ fontSize: 13, color: '#F1F5F9', fontWeight: 600 }}>
              {demoActive ? 'Demo Active' : 'Off'}
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
