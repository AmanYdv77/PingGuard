import React, { useState } from 'react';
import { X, Globe, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { MonitorCreate } from '../../types/monitor';

interface AddMonitorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: MonitorCreate) => Promise<void>;
}

const isValidHttpUrl = (raw: string): boolean => {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const AddMonitorModal: React.FC<AddMonitorModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('https://');
  const [checkInterval, setCheckInterval] = useState<number>(60);
  const [error, setError] = useState<string | null>(null);
  const [urlValidMessage, setUrlValidMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleValidateUrl = () => {
    setError(null);
    setUrlValidMessage(null);
    const trimmed = url.trim();
    if (!isValidHttpUrl(trimmed)) {
      setError('Enter a valid http:// or https:// URL.');
      return;
    }
    setUrlValidMessage('URL format looks valid.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUrlValidMessage(null);

    if (!name.trim()) {
      setError('Monitor name is required.');
      return;
    }
    if (!isValidHttpUrl(url.trim())) {
      setError('Target URL must be a valid http:// or https:// URL.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: MonitorCreate = {
        name: name.trim(),
        url: url.trim(),
        check_interval_seconds: checkInterval,
      };
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create monitor. Check your network or URL syntax.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-add-title"
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                background: 'rgba(56, 189, 248, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#38BDF8',
              }}
            >
              <Globe size={18} />
            </div>
            <div>
              <h3 id="modal-add-title" style={{ fontSize: 16 }}>
                Create New Monitor
              </h3>
              <p style={{ fontSize: 12, color: '#94A3B8' }}>
                Register an HTTP or HTTPS endpoint for scheduled health checks
              </p>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  color: '#EF4444',
                  borderRadius: 6,
                  padding: '10px 14px',
                  fontSize: 12.5,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 16,
                }}
              >
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            {/* Monitor Name */}
            <div className="form-group">
              <label className="form-label" htmlFor="monitor-name">
                Monitor Name
              </label>
              <input
                id="monitor-name"
                type="text"
                className="form-input"
                placeholder="e.g. Production API Gateway"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>

            {/* Target URL */}
            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <label className="form-label" htmlFor="monitor-url" style={{ marginBottom: 0 }}>
                  Target Endpoint URL
                </label>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleValidateUrl}
                  disabled={!url || url.length < 8}
                  style={{ padding: '3px 10px', fontSize: 11.5 }}
                >
                  Check Format
                </button>
              </div>

              <input
                id="monitor-url"
                type="url"
                className="form-input mono"
                placeholder="https://example.com/health"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setUrlValidMessage(null);
                }}
                required
              />
              <span className="form-help">
                Use a public http:// or https:// URL. The target URL cannot be changed after creation.
              </span>

              {urlValidMessage && (
                <div
                  style={{
                    marginTop: 10,
                    padding: '8px 12px',
                    borderRadius: 6,
                    background: 'rgba(34, 197, 94, 0.12)',
                    border: '1px solid rgba(34, 197, 94, 0.35)',
                    color: '#22C55E',
                    fontSize: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <CheckCircle2 size={14} />
                  <span>{urlValidMessage}</span>
                </div>
              )}
            </div>

            {/* Check Interval */}
            <div className="form-group">
              <label className="form-label" htmlFor="check-interval">
                Health Probe Interval
              </label>
              <select
                id="check-interval"
                className="form-select"
                value={checkInterval}
                onChange={(e) => setCheckInterval(Number(e.target.value))}
              >
                <option value={15}>Every 15 seconds (High frequency)</option>
                <option value={30}>Every 30 seconds</option>
                <option value={60}>Every 1 minute (Standard)</option>
                <option value={120}>Every 2 minutes</option>
                <option value={300}>Every 5 minutes</option>
                <option value={600}>Every 10 minutes</option>
              </select>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Registering...' : 'Register Monitor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
