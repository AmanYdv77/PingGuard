import React from 'react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  accent?: 'up' | 'degraded' | 'down' | 'sky';
  icon?: React.ReactNode;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  accent,
  icon,
}) => {
  const accentClass = accent ? `accent-${accent}` : '';

  return (
    <div className={`metric-card ${accentClass}`}>
      <div className="metric-title">
        <span>{title}</span>
        {icon && <span style={{ opacity: 0.7 }}>{icon}</span>}
      </div>
      <div className="metric-value">{value}</div>
      {subtitle && <div className="metric-subtitle">{subtitle}</div>}
    </div>
  );
};
