import React, { useState, useEffect } from 'react';
import { X, Edit3, AlertCircle } from 'lucide-react';
import type { MonitorRead, MonitorUpdate } from '../../types/monitor';

interface EditMonitorModalProps {
  isOpen: boolean;
  monitor: MonitorRead | null;
  onClose: () => void;
  onSubmit: (id: number, payload: MonitorUpdate) => Promise<void>;
}

export const EditMonitorModal: React.FC<EditMonitorModalProps> = ({
  isOpen,
  monitor,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [checkInterval, setCheckInterval] = useState<number>(60);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (monitor) {
      setName(monitor.name);
      setCheckInterval(monitor.check_interval_seconds);
      setError(null);
    }
  }, [monitor]);

  if (!isOpen || !monitor) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Monitor name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: MonitorUpdate = {
        name: name.trim(),
        check_interval_seconds: checkInterval,
      };
      await onSubmit(monitor.id, payload);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update monitor.');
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
        aria-labelledby="modal-edit-title"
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
              <Edit3 size={18} />
            </div>
            <div>
              <h3 id="modal-edit-title" style={{ fontSize: 16 }}>
                Edit Monitor Configuration
              </h3>
              <p style={{ fontSize: 12, color: '#94A3B8' }}>
                ID #{monitor.id} &bull; {monitor.url}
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

            {/* Target URL Readonly notice */}
            <div className="form-group">
              <label className="form-label">Monitored URL</label>
              <input
                type="text"
                className="form-input mono"
                value={monitor.url}
                disabled
                style={{ opacity: 0.6, cursor: 'not-allowed' }}
              />
              <span className="form-help">
                URL cannot be modified to protect the integrity of historical telemetry data.
              </span>
            </div>

            {/* Monitor Name */}
            <div className="form-group">
              <label className="form-label" htmlFor="edit-name">
                Display Name
              </label>
              <input
                id="edit-name"
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            {/* Check Interval */}
            <div className="form-group">
              <label className="form-label" htmlFor="edit-interval">
                Check Interval
              </label>
              <select
                id="edit-interval"
                className="form-select"
                value={checkInterval}
                onChange={(e) => setCheckInterval(Number(e.target.value))}
              >
                <option value={15}>Every 15 seconds</option>
                <option value={30}>Every 30 seconds</option>
                <option value={60}>Every 1 minute</option>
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
              {submitting ? 'Saving Changes...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
