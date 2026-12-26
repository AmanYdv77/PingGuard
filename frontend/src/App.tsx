import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, FlaskConical } from 'lucide-react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { Dashboard } from './pages/Dashboard';
import { Monitors } from './pages/Monitors';
import { MonitorDetails } from './pages/MonitorDetails';
import { Incidents } from './pages/Incidents';
import { StatusPage } from './pages/StatusPage';
import { Settings } from './pages/Settings';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { AddMonitorModal } from './components/monitors/AddMonitorModal';
import { EditMonitorModal } from './components/monitors/EditMonitorModal';
import {
  monitorApi,
  ApiError,
  AuthExpiredError,
  isDemoMode,
  setDemoMode,
} from './services/api';
import { auth } from './services/auth';
import { deriveIncidents } from './services/incidents';
import type {
  MonitorRead,
  MonitorCreate,
  MonitorUpdate,
  Incident,
  PingResultRead,
  SystemHealth,
} from './types/monitor';
import { MOCK_INCIDENTS } from './services/mockData';
import './App.css';

export function App() {
  const [authenticated, setAuthenticated] = useState<boolean>(() => auth.isAuthenticated());
  const [demoActive, setDemoActive] = useState<boolean>(() => isDemoMode());
  const [authView, setAuthView] = useState<'login' | 'register'>('login');

  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [selectedMonitor, setSelectedMonitor] = useState<MonitorRead | null>(null);
  const [monitors, setMonitors] = useState<MonitorRead[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [incidentsTruncated, setIncidentsTruncated] = useState<boolean>(false);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingMonitor, setEditingMonitor] = useState<MonitorRead | null>(null);

  const handleAuthExpired = useCallback(() => {
    auth.logout();
    setAuthenticated(false);
    setMonitors([]);
    setIncidents([]);
    setIncidentsTruncated(false);
    setSelectedMonitor(null);
    setApiError(null);
    setAuthView('login');
  }, []);

  const handleLogout = useCallback(() => {
    if (demoActive) {
      setDemoMode(false);
      setDemoActive(false);
    }
    auth.logout();
    setAuthenticated(false);
    setMonitors([]);
    setIncidents([]);
    setIncidentsTruncated(false);
    setSelectedMonitor(null);
    setSystemHealth(null);
    setApiError(null);
    setCurrentTab('dashboard');
    setAuthView('login');
  }, [demoActive]);

  const handleEnterDemoMode = () => {
    setDemoMode(true);
    setDemoActive(true);
    setApiError(null);
    setCurrentTab('dashboard');
  };

  const handleAuthSuccess = () => {
    setDemoMode(false);
    setDemoActive(false);
    setAuthenticated(true);
    setApiError(null);
    setCurrentTab('dashboard');
  };

  const loadData = useCallback(async () => {
    const currentDemo = isDemoMode();
    setDemoActive(currentDemo);
    if (!currentDemo && !auth.isAuthenticated()) {
      setAuthenticated(false);
      setMonitors([]);
      setSelectedMonitor(null);
      return;
    }

    setIsRefreshing(true);
    try {
      const [monitorsData, healthData] = await Promise.allSettled([
        monitorApi.listMonitors(),
        monitorApi.getHealth(),
      ]);

      let nextError: string | null = null;

      if (monitorsData.status === 'fulfilled') {
        const loadedMonitors = monitorsData.value;
        setMonitors(loadedMonitors);
        if (selectedMonitor) {
          const updated = loadedMonitors.find((m) => m.id === selectedMonitor.id);
          if (updated) setSelectedMonitor(updated);
        }

        if (currentDemo) {
          setIncidents(MOCK_INCIDENTS);
          setIncidentsTruncated(false);
        } else {
          // Only fetch recent results for monitors that have been checked at least once.
          const checkedMonitors = loadedMonitors.filter((m) => m.status !== 'pending');
          const resultsEntries = await Promise.allSettled(
            checkedMonitors.map(async (m) => ({
              id: m.id,
              results: await monitorApi.getMonitorResults(m.id, 50),
            })),
          );

          const resultsByMonitor: Record<number, PingResultRead[]> = {};
          for (const entry of resultsEntries) {
            if (entry.status === 'fulfilled') {
              resultsByMonitor[entry.value.id] = entry.value.results;
            } else if (entry.reason instanceof AuthExpiredError) {
              handleAuthExpired();
              return;
            }
          }

          const derived = deriveIncidents(loadedMonitors, resultsByMonitor);
          setIncidents(derived.incidents);
          setIncidentsTruncated(derived.truncated);
        }
      } else if (monitorsData.reason instanceof AuthExpiredError) {
        handleAuthExpired();
        return;
      } else if (monitorsData.reason instanceof ApiError) {
        nextError = monitorsData.reason.message;
      } else {
        nextError = 'Failed to load monitors from the server.';
      }

      if (healthData.status === 'fulfilled') {
        setSystemHealth(healthData.value);
      } else if (!nextError && healthData.reason instanceof ApiError) {
        nextError = healthData.reason.message;
      }

      setApiError(nextError);
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedMonitor, handleAuthExpired]);

  useEffect(() => {
    if (!authenticated && !demoActive) return;
    loadData();
    const interval = setInterval(loadData, 20000); // 20s auto-refresh
    return () => clearInterval(interval);
  }, [authenticated, demoActive, loadData]);

  // Handle monitor selection
  const handleSelectMonitor = (monitor: MonitorRead) => {
    setSelectedMonitor(monitor);
    setCurrentTab('monitor_details');
  };

  // Handle back from details
  const handleBackToMonitors = () => {
    setSelectedMonitor(null);
    setCurrentTab('monitors');
  };

  // Handle monitor creation
  const handleCreateMonitor = async (payload: MonitorCreate) => {
    try {
      await monitorApi.createMonitor(payload);
      await loadData();
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        handleAuthExpired();
        return;
      }
      throw err;
    }
  };

  // Handle monitor update
  const handleUpdateMonitor = async (id: number, payload: MonitorUpdate) => {
    try {
      const updated = await monitorApi.updateMonitor(id, payload);
      setMonitors((prev) => prev.map((m) => (m.id === id ? updated : m)));
      if (selectedMonitor?.id === id) {
        setSelectedMonitor(updated);
      }
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        handleAuthExpired();
        return;
      }
      throw err;
    }
  };

  // Handle monitor deletion
  const handleDeleteMonitor = async (id: number) => {
    try {
      await monitorApi.deleteMonitor(id);
      setMonitors((prev) => prev.filter((m) => m.id !== id));
      if (selectedMonitor?.id === id) {
        setSelectedMonitor(null);
        setCurrentTab('monitors');
      }
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        handleAuthExpired();
        return;
      }
      if (err instanceof ApiError) {
        setApiError(err.message);
      }
    }
  };

  if (!authenticated && !demoActive) {
    return authView === 'login' ? (
      <Login
        onSuccess={handleAuthSuccess}
        onSwitchToRegister={() => setAuthView('register')}
        onEnterDemoMode={handleEnterDemoMode}
      />
    ) : (
      <Register
        onSuccess={handleAuthSuccess}
        onSwitchToLogin={() => setAuthView('login')}
      />
    );
  }

  // Get TopBar titles based on tab
  const getHeaderInfo = () => {
    switch (currentTab) {
      case 'dashboard':
        return {
          title: 'System Dashboard',
          subtitle: 'Global infrastructure health & scheduling overview',
        };
      case 'monitors':
        return {
          title: 'Monitored Endpoints',
          subtitle: 'Active probes, latency telemetry, and check intervals',
        };
      case 'monitor_details':
        return {
          title: selectedMonitor ? selectedMonitor.name : 'Monitor Details',
          subtitle: selectedMonitor ? selectedMonitor.url : 'Detailed probe audit',
        };
      case 'incidents':
        return {
          title: 'Incidents & Outages',
          subtitle: 'Historical downtime audit log and error classifications',
        };
      case 'status':
        return {
          title: 'Public Status Page',
          subtitle: 'System-wide availability and 60-day historical performance',
        };
      case 'settings':
        return {
          title: 'Platform Settings',
          subtitle: 'Backend connectivity and demo mode settings',
        };
      default:
        return {
          title: 'PingGuard Platform',
          subtitle: 'Distributed Uptime Monitoring',
        };
    }
  };

  const headerInfo = getHeaderInfo();
  const activeIncidentCount = incidents.filter((i) => i.status === 'active').length;

  return (
    <div className="app-container">
      {/* Sidebar navigation */}
      <Sidebar
        currentTab={currentTab === 'monitor_details' ? 'monitors' : currentTab}
        onTabChange={(tab) => {
          setSelectedMonitor(null);
          setCurrentTab(tab);
        }}
        monitorCount={monitors.length}
        incidentCount={activeIncidentCount}
        systemHealth={systemHealth}
      />

      {/* Main Content Area */}
      <div className="main-content">
        {/* Permanent high-contrast Demo Mode banner */}
        {demoActive && (
          <div
            role="status"
            style={{
              background: '#78350F',
              borderBottom: '1px solid #F59E0B',
              color: '#FEF3C7',
              padding: '8px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <FlaskConical size={16} color="#FCD34D" />
              <span>Demo Mode — showing sample data, not your account.</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
              style={{ padding: '3px 10px', fontSize: 12 }}
            >
              Exit Demo Mode
            </button>
          </div>
        )}

        {/* Visible API Error Banner */}
        {!demoActive && apiError && (
          <div
            role="alert"
            style={{
              background: 'rgba(239, 68, 68, 0.15)',
              borderBottom: '1px solid rgba(239, 68, 68, 0.4)',
              color: '#FCA5A5',
              padding: '8px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              fontSize: 12.5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={15} color="#EF4444" />
              <span>{apiError}</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={loadData}
              style={{ padding: '3px 10px', fontSize: 12 }}
            >
              Retry
            </button>
          </div>
        )}

        <TopBar
          title={headerInfo.title}
          subtitle={headerInfo.subtitle}
          onAddClick={() => setIsAddModalOpen(true)}
          onRefresh={loadData}
          isRefreshing={isRefreshing}
          userEmail={auth.getCurrentUserEmail()}
          demoMode={demoActive}
          onLogout={handleLogout}
        />

        {currentTab === 'dashboard' && (
          <Dashboard
            monitors={monitors}
            incidents={incidents}
            onSelectMonitor={handleSelectMonitor}
            onNavigate={(tab) => setCurrentTab(tab)}
            onAddMonitor={() => setIsAddModalOpen(true)}
          />
        )}

        {currentTab === 'monitors' && (
          <Monitors
            monitors={monitors}
            onSelectMonitor={handleSelectMonitor}
            onEditMonitor={(m) => setEditingMonitor(m)}
            onDeleteMonitor={handleDeleteMonitor}
            onAddMonitor={() => setIsAddModalOpen(true)}
          />
        )}

        {currentTab === 'monitor_details' && selectedMonitor && (
          <MonitorDetails
            monitor={selectedMonitor}
            onBack={handleBackToMonitors}
            onMonitorUpdated={(updated) => {
              setSelectedMonitor(updated);
              setMonitors((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
            }}
            onDeleteMonitor={handleDeleteMonitor}
            onAuthExpired={handleAuthExpired}
          />
        )}

        {currentTab === 'incidents' && (
          <Incidents
            incidents={incidents}
            monitors={monitors}
            truncated={incidentsTruncated}
            onSelectMonitor={handleSelectMonitor}
          />
        )}

        {currentTab === 'status' && (
          <StatusPage
            monitors={monitors}
            incidents={incidents}
          />
        )}

        {currentTab === 'settings' && (
          <Settings
            systemHealth={systemHealth}
            onRefreshHealth={loadData}
          />
        )}
      </div>

      {/* Add Monitor Modal */}
      <AddMonitorModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleCreateMonitor}
      />

      {/* Edit Monitor Modal */}
      <EditMonitorModal
        isOpen={editingMonitor !== null}
        monitor={editingMonitor}
        onClose={() => setEditingMonitor(null)}
        onSubmit={async (id, payload) => {
          await handleUpdateMonitor(id, payload);
          setEditingMonitor(null);
        }}
      />
    </div>
  );
}

export default App;
