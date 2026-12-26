import type {
  MonitorRead,
  MonitorCreate,
  MonitorUpdate,
  MonitorCheckResponse,
  PingResultRead,
  SystemHealth,
} from '../types/monitor';
import { getToken, logout } from './auth';
import { INITIAL_MOCK_MONITORS, generateMockResults } from './mockData';

const SETTINGS_KEY = 'pingguard_api_base';
const DEMO_MODE_KEY = 'pingguard_demo_mode';

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export class AuthExpiredError extends Error {
  constructor(message: string = 'Your session has expired. Please log in again.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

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
  return localStorage.getItem(DEMO_MODE_KEY) === 'true';
};

export const setDemoMode = (enabled: boolean): void => {
  localStorage.setItem(DEMO_MODE_KEY, String(enabled));
};

// In-memory store used strictly when Demo Mode is explicitly enabled.
let inMemoryMonitors = [...INITIAL_MOCK_MONITORS];

const buildHeaders = (extra?: Record<string, string>): Record<string, string> => {
  const headers: Record<string, string> = { ...extra };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
};

const apiFetch = async (
  path: string,
  options: RequestInit = {},
  timeoutMs: number = 5000,
): Promise<Response> => {
  const base = getApiBaseUrl();
  const headers = buildHeaders(options.headers as Record<string, string> | undefined);

  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      ...options,
      headers,
      signal: options.signal ?? AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'Request timed out while contacting the PingGuard API.'
        : 'Unable to reach the PingGuard API. Please check your connection or backend status.';
    throw new ApiError(message);
  }

  if (res.status === 401) {
    logout();
    throw new AuthExpiredError();
  }

  if (!res.ok) {
    let detail = `Request failed (HTTP ${res.status})`;
    try {
      const errorData = await res.json();
      if (typeof errorData?.detail === 'string') {
        detail = errorData.detail;
      } else if (errorData?.detail) {
        detail = JSON.stringify(errorData.detail);
      }
    } catch {
      // Keep default HTTP status message for non-JSON error responses.
    }
    throw new ApiError(detail, res.status);
  }

  return res;
};

export const monitorApi = {
  async getHealth(): Promise<SystemHealth> {
    if (isDemoMode()) {
      return {
        status: 'demo-connected',
        service: 'PingGuard Demo',
        version: 'sample-data',
      };
    }
    const base = getApiBaseUrl();
    let res: Response;
    try {
      res = await fetch(`${base}/health`, {
        headers: buildHeaders(),
        signal: AbortSignal.timeout(3000),
      });
    } catch {
      throw new ApiError('Unable to reach the PingGuard API health endpoint.');
    }
    if (!res.ok) {
      throw new ApiError(`Health check returned HTTP ${res.status}`, res.status);
    }
    return await res.json();
  },

  async listMonitors(): Promise<MonitorRead[]> {
    if (isDemoMode()) {
      return [...inMemoryMonitors];
    }
    const res = await apiFetch('/monitors/?limit=100');
    return await res.json();
  },

  async getMonitor(id: number): Promise<MonitorRead> {
    if (isDemoMode()) {
      const found = inMemoryMonitors.find((m) => m.id === id);
      if (!found) throw new ApiError('Monitor not found', 404);
      return found;
    }
    const res = await apiFetch(`/monitors/${id}`);
    return await res.json();
  },

  async createMonitor(payload: MonitorCreate): Promise<MonitorRead> {
    if (isDemoMode()) {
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
      return mockCreated;
    }
    const res = await apiFetch('/monitors/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return await res.json();
  },

  async updateMonitor(id: number, payload: MonitorUpdate): Promise<MonitorRead> {
    if (isDemoMode()) {
      const existing = inMemoryMonitors.find((m) => m.id === id);
      if (!existing) throw new ApiError('Monitor not found', 404);
      const updated = { ...existing, ...payload };
      inMemoryMonitors = inMemoryMonitors.map((m) => (m.id === id ? updated : m));
      return updated;
    }
    const res = await apiFetch(`/monitors/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return await res.json();
  },

  async deleteMonitor(id: number): Promise<void> {
    if (isDemoMode()) {
      inMemoryMonitors = inMemoryMonitors.filter((m) => m.id !== id);
      return;
    }
    await apiFetch(`/monitors/${id}`, { method: 'DELETE' });
  },

  async getMonitorResults(id: number, limit = 50): Promise<PingResultRead[]> {
    if (isDemoMode()) {
      return generateMockResults(id, limit);
    }
    const res = await apiFetch(`/monitors/${id}/results?limit=${limit}`);
    return await res.json();
  },

  async triggerCheck(id: number): Promise<MonitorCheckResponse> {
    if (isDemoMode()) {
      return {
        status: 'queued',
        monitor_id: id,
      };
    }
    const res = await apiFetch(`/monitors/${id}/check`, {
      method: 'POST',
    });
    return await res.json();
  },
};
