export type MonitorStatus = 'up' | 'degraded' | 'down' | 'pending';

export interface MonitorRead {
  id: number;
  name: string;
  url: string;
  check_interval_seconds: number;
  status: MonitorStatus;
  last_checked_at: string | null;
  next_check_at: string | null;
}

export interface MonitorCreate {
  name: string;
  url: string;
  check_interval_seconds: number;
}

export interface MonitorUpdate {
  name?: string;
  check_interval_seconds?: number;
}

export interface PingResultRead {
  id: number;
  monitor_id: number;
  status_code: number | null;
  latency_ms: number | null;
  error: string | null;
  checked_at: string;
}

export interface MonitorCheckResponse {
  status: string;
  monitor_id: number;
}

export interface Incident {
  id: string;
  monitor_id: number;
  monitor_name: string;
  url: string;
  status: 'active' | 'resolved';
  severity: 'critical' | 'warning';
  started_at: string;
  resolved_at?: string | null;
  error_type: string;
  status_code?: number | null;
  message: string;
}

export interface SystemHealth {
  status: string;
  service: string;
  version: string;
}

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface RegisterResponse extends TokenResponse {
  id: number;
  email: string;
}
