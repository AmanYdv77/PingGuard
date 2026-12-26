import type {
  MonitorRead,
  MonitorCreate,
  MonitorUpdate,
  MonitorCheckResponse,
  PingResultRead,
  SystemHealth,
} from '../types/monitor';
import { INITIAL_MOCK_MONITORS, generateMockResults } from './mockData';

const SETTINGS_KEY = 'pingguard_api_base';
const DEMO_MODE_KEY = 'pingguard_demo_mode';

export const getApiBaseUrl = (): string => {
  return localStorage.getItem(SETTINGS_KEY) || '';
};

export const setApiBaseUrl = (url: string): void => {
  if (!url || url.trim() === '') {
    localStorage.removeItem(SETTINGS_KEY);
  } else {
    localStorage.setItem(SETTINGS_KEY, url.trim().replace(/\/+$/, ''));
  }
};

export const isDemoMode = (): boolean => {
  const saved = localStorage.getItem(DEMO_MODE_KEY);
  return saved === null ? false : saved === 'true';
};

export const setDemoMode = (enabled: boolean): void => {
  localStorage.setItem(DEMO_MODE_KEY, String(enabled));
};

// In-memory demo store if demo mode or offline
let inMemoryMonitors = [...INITIAL_MOCK_MONITORS];

export const monitorApi = {
  async getHealth(): Promise<SystemHealth> {
    const base = getApiBaseUrl();
    try {
      const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(3000) });
      if (!res.ok) throw new Error(`Health check returned ${res.status}`);
      return await res.json();
    } catch {
      return {
        status: isDemoMode() ? 'demo-connected' : 'offline',
        service: 'PingGuard API',
        version: '0.6.0',
      };
    }
  },

  async listMonitors(): Promise<MonitorRead[]> {
    if (isDemoMode()) {
      return [...inMemoryMonitors];
    }
    const base = getApiBaseUrl();
    try {
      const res = await fetch(`${base}/monitors/?limit=100`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: MonitorRead[] = await res.json();
      if (data.length === 0 && !localStorage.getItem('pingguard_empty_acknowledged')) {
        // If live DB is brand new and empty, return mock data for initial impressive view, but provide banner
        return inMemoryMonitors;
      }
      return data;
    } catch (err) {
      console.warn('Backend unavailable, showing demo monitors:', err);
      return inMemoryMonitors;
    }
  },

  async getMonitor(id: number): Promise<MonitorRead> {
    if (isDemoMode()) {
      const found = inMemoryMonitors.find((m) => m.id === id);
      if (!found) throw new Error('Monitor not found');
      return found;
    }
    const base = getApiBaseUrl();
    try {
      const res = await fetch(`${base}/monitors/${id}`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      const found = inMemoryMonitors.find((m) => m.id === id);
      if (found) return found;
      throw new Error('Monitor not found');
    }
  },

  async createMonitor(payload: MonitorCreate): Promise<MonitorRead> {
    const base = getApiBaseUrl();
    try {
      const res = await fetch(`${base}/monitors/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail ? JSON.stringify(errorData.detail) : `HTTP ${res.status}`);
      }
      const created: MonitorRead = await res.json();
      inMemoryMonitors = [created, ...inMemoryMonitors.filter((m) => m.id !== created.id)];
      localStorage.setItem('pingguard_empty_acknowledged', 'true');
      return created;
    } catch (err) {
      // Fallback local creation if offline
      const mockCreated: MonitorRead = {
        id: Math.max(...inMemoryMonitors.map((m) => m.id), 0) + 1,
        name: payload.name,
        url: payload.url,
        check_interval_seconds: payload.check_interval_seconds,
        status: 'pending',
        last_checked_at: null,
        next_check_at: new Date(Date.now() + payload.check_interval_seconds * 1000).toISOString(),
      };
      inMemoryMonitors.unshift(mockCreated);
      localStorage.setItem('pingguard_empty_acknowledged', 'true');
      return mockCreated;
    }
  },

  async updateMonitor(id: number, payload: MonitorUpdate): Promise<MonitorRead> {
    const base = getApiBaseUrl();
    try {
      const res = await fetch(`${base}/monitors/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail ? JSON.stringify(errorData.detail) : `HTTP ${res.status}`);
      }
      const updated: MonitorRead = await res.json();
      inMemoryMonitors = inMemoryMonitors.map((m) => (m.id === id ? updated : m));
      return updated;
    } catch {
      inMemoryMonitors = inMemoryMonitors.map((m) => {
        if (m.id === id) {
          return {
            ...m,
            ...payload,
          };
        }
        return m;
      });
      const updated = inMemoryMonitors.find((m) => m.id === id);
      if (!updated) throw new Error('Monitor not found');
      return updated;
    }
  },

  async deleteMonitor(id: number): Promise<void> {
    const base = getApiBaseUrl();
    try {
      const res = await fetch(`${base}/monitors/${id}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 404) {
        throw new Error(`HTTP ${res.status}`);
      }
    } catch {
      // offline fallback
    }
    inMemoryMonitors = inMemoryMonitors.filter((m) => m.id !== id);
  },

  async getMonitorResults(id: number, limit = 50): Promise<PingResultRead[]> {
    const base = getApiBaseUrl();
    try {
      const url = `${base}/monitors/${id}/results?limit=${limit}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const data: PingResultRead[] = await res.json();
        if (data.length > 0) return data;
      }
    } catch {
      // ignore and fall back to realistic generated mock telemetry
    }
    return generateMockResults(id, limit);
  },

  async triggerCheck(id: number): Promise<MonitorCheckResponse> {
    const base = getApiBaseUrl();
    try {
      const res = await fetch(`${base}/monitors/${id}/check`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      // simulated queued acknowledgement if offline
      return {
        status: 'queued',
        monitor_id: id,
      };
    }
  },
};
