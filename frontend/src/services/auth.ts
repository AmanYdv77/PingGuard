import type { RegisterResponse, TokenResponse } from '../types/monitor';

const TOKEN_KEY = 'pingguard_auth_token';
const EXPIRES_AT_KEY = 'pingguard_auth_expires_at';
const EMAIL_KEY = 'pingguard_auth_email';
const API_BASE_KEY = 'pingguard_api_base';

// Keep session in memory as well as sessionStorage so it clears when the tab closes.
let memoryToken: string | null = null;
let memoryExpiresAt: number | null = null;
let memoryEmail: string | null = null;

export class AuthError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}

const getApiBase = (): string => {
  return localStorage.getItem(API_BASE_KEY) || '';
};

const saveSession = (token: string, expiresInSeconds: number, email: string): void => {
  const expiresAt = Date.now() + expiresInSeconds * 1000;
  const normalizedEmail = email.trim().toLowerCase();

  memoryToken = token;
  memoryExpiresAt = expiresAt;
  memoryEmail = normalizedEmail;

  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(EXPIRES_AT_KEY, String(expiresAt));
  sessionStorage.setItem(EMAIL_KEY, normalizedEmail);
};

export const logout = (): void => {
  memoryToken = null;
  memoryExpiresAt = null;
  memoryEmail = null;

  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(EXPIRES_AT_KEY);
  sessionStorage.removeItem(EMAIL_KEY);
};

export const getToken = (): string | null => {
  const token = memoryToken ?? sessionStorage.getItem(TOKEN_KEY);
  const rawExpiresAt = memoryExpiresAt ?? Number(sessionStorage.getItem(EXPIRES_AT_KEY));

  if (!token || !rawExpiresAt || Number.isNaN(rawExpiresAt) || Date.now() >= rawExpiresAt) {
    if (token || rawExpiresAt) {
      logout();
    }
    return null;
  }

  memoryToken = token;
  memoryExpiresAt = rawExpiresAt;
  if (!memoryEmail) {
    memoryEmail = sessionStorage.getItem(EMAIL_KEY);
  }
  return token;
};

export const getCurrentUserEmail = (): string | null => {
  if (!getToken()) return null;
  return memoryEmail ?? sessionStorage.getItem(EMAIL_KEY);
};

export const isAuthenticated = (): boolean => {
  return getToken() !== null;
};

const parseErrorDetail = async (res: Response, fallback: string): Promise<string> => {
  try {
    const body = await res.json();
    if (typeof body?.detail === 'string') return body.detail;
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) {
      return String(body.detail[0].msg);
    }
  } catch {
    // Ignore non-JSON error bodies and use fallback text.
  }
  return fallback;
};

export const register = async (email: string, password: string): Promise<void> => {
  const base = getApiBase();
  let res: Response;
  try {
    res = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
    });
  } catch {
    throw new AuthError('Unable to reach the server. Please check that the API is running.');
  }

  if (!res.ok) {
    const detail = await parseErrorDetail(res, `Registration failed (HTTP ${res.status})`);
    throw new AuthError(detail, res.status);
  }

  const data: RegisterResponse = await res.json();
  saveSession(data.access_token, data.expires_in, data.email);
};

export const login = async (email: string, password: string): Promise<void> => {
  const base = getApiBase();
  let res: Response;
  try {
    res = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
    });
  } catch {
    throw new AuthError('Unable to reach the server. Please check that the API is running.');
  }

  if (!res.ok) {
    const detail = await parseErrorDetail(res, 'invalid email or password');
    throw new AuthError(detail, res.status);
  }

  const data: TokenResponse = await res.json();
  saveSession(data.access_token, data.expires_in, email);
};

export const auth = {
  register,
  login,
  logout,
  getToken,
  getCurrentUserEmail,
  isAuthenticated,
};
