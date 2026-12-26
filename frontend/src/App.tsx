import { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { Dashboard } from './pages/Dashboard';
import { Monitors } from './pages/Monitors';
import { MonitorDetails } from './pages/MonitorDetails';
import { Incidents } from './pages/Incidents';
import { StatusPage } from './pages/StatusPage';
import { Settings } from './pages/Settings';
import { AddMonitorModal } from './components/monitors/AddMonitorModal';
import { EditMonitorModal } from './components/monitors/EditMonitorModal';
import { monitorApi } from './services/api';
import type { MonitorRead, MonitorCreate, MonitorUpdate, Incident, SystemHealth } from './types/monitor';
import { MOCK_INCIDENTS } from './services/mockData';
import './App.css';

export function App() {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [selectedMonitor, setSelectedMonitor] = useState<MonitorRead | null>(null);
  const [monitors, setMonitors] = useState<MonitorRead[]>([]);
  const [incidents] = useState<Incident[]>(MOCK_INCIDENTS);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingMonitor, setEditingMonitor] = useState<MonitorRead | null>(null);

  const loadData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [monitorsData, healthData] = await Promise.allSettled([
        monitorApi.listMonitors(),
        monitorApi.getHealth(),
      ]);

      if (monitorsData.status === 'fulfilled') {
        setMonitors(monitorsData.value);
        // If selected monitor exists, update its reference
        if (selectedMonitor) {
          const updated = monitorsData.value.find((m) => m.id === selectedMonitor.id);
          if (updated) setSelectedMonitor(updated);
        }
      }

      if (healthData.status === 'fulfilled') {
        setSystemHealth(healthData.value);
      }
    } catch (err) {
      console.error('Error refreshing PingGuard state:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedMonitor]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 20000); // 20s auto-refresh
    return () => clearInterval(interval);
  }, [loadData]);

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
    await monitorApi.createMonitor(payload);
    await loadData();
  };

  // Handle monitor update
  const handleUpdateMonitor = async (id: number, payload: MonitorUpdate) => {
    const updated = await monitorApi.updateMonitor(id, payload);
    setMonitors((prev) => prev.map((m) => (m.id === id ? updated : m)));
    if (selectedMonitor?.id === id) {
      setSelectedMonitor(updated);
    }
  };

  // Handle monitor deletion
  const handleDeleteMonitor = async (id: number) => {
    await monitorApi.deleteMonitor(id);
    setMonitors((prev) => prev.filter((m) => m.id !== id));
    if (selectedMonitor?.id === id) {
      setSelectedMonitor(null);
      setCurrentTab('monitors');
    }
  };

  // Get TopBar titles based on tab
  const getHeaderInfo = () => {
    switch (currentTab) {
      case 'dashboard':
        return {
          title: 'System Dashboard',
          subtitle: 'Global infrastructure health & Celery Beat scheduling overview',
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
          subtitle: 'Backend connectivity, demonstration mode, and architectural specifications',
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
        <TopBar
          title={headerInfo.title}
          subtitle={headerInfo.subtitle}
          onAddClick={() => setIsAddModalOpen(true)}
          onRefresh={loadData}
          isRefreshing={isRefreshing}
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
          />
        )}

        {currentTab === 'incidents' && (
          <Incidents
            incidents={incidents}
            monitors={monitors}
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
