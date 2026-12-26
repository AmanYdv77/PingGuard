import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Clock } from 'lucide-react';
import type { MonitorStatus } from '../../types/monitor';

interface StatusBadgeProps {
  status: MonitorStatus;
  size?: 'sm' | 'md';
  showIcon?: boolean;
  pulse?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
  pulse = true,
}) => {
  const getStatusConfig = (s: MonitorStatus) => {
    switch (s) {
      case 'up':
        return {
          label: 'OPERATIONAL',
          className: 'badge badge-up',
          dotClass: `status-dot dot-up ${pulse ? 'pulse' : ''}`,
          Icon: CheckCircle2,
        };
      case 'degraded':
        return {
          label: 'DEGRADED',
          className: 'badge badge-degraded',
          dotClass: `status-dot dot-degraded ${pulse ? 'pulse' : ''}`,
          Icon: AlertTriangle,
        };
      case 'down':
        return {
          label: 'DOWN',
          className: 'badge badge-down',
          dotClass: `status-dot dot-down ${pulse ? 'pulse' : ''}`,
          Icon: XCircle,
        };
      case 'pending':
      default:
        return {
          label: 'PENDING',
          className: 'badge badge-pending',
          dotClass: 'status-dot dot-pending',
          Icon: Clock,
        };
    }
  };

  const config = getStatusConfig(status);
  const IconComponent = config.Icon;

  return (
    <span
      className={config.className}
      style={{
        fontSize: size === 'sm' ? '10.5px' : '11.5px',
        padding: size === 'sm' ? '2px 7px' : '4px 9px',
      }}
      title={`Monitor status: ${config.label}`}
    >
      <span className={config.dotClass} />
      {showIcon && <IconComponent size={size === 'sm' ? 11 : 13} />}
      <span>{config.label}</span>
    </span>
  );
};
