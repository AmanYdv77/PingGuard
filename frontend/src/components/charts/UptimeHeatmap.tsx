import React, { useState } from 'react';

interface DaySlice {
  dayIndex: number;
  dateStr: string;
  uptimePercent: number;
  status: 'up' | 'degraded' | 'down' | 'nodata';
  incidentCount: number;
}

interface UptimeHeatmapProps {
  days?: number;
  monitorStatus?: string;
}

export const UptimeHeatmap: React.FC<UptimeHeatmapProps> = ({
  days = 60,
  monitorStatus = 'up',
}) => {
  const [hoveredSlice, setHoveredSlice] = useState<DaySlice | null>(null);

  // Generate deterministic realistic historical slices
  const slices: DaySlice[] = React.useMemo(() => {
    const arr: DaySlice[] = [];
    const now = Date.now();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now - i * 24 * 60 * 60 * 1000);
      let status: 'up' | 'degraded' | 'down' | 'nodata' = 'up';
      let uptime = 100;
      let incidents = 0;

      if (monitorStatus === 'down' && i <= 2) {
        status = 'down';
        uptime = 82.4;
        incidents = 3;
      } else if (monitorStatus === 'degraded' && i <= 1) {
        status = 'degraded';
        uptime = 98.1;
        incidents = 1;
      } else if (i === 14 && monitorStatus !== 'pending') {
        status = 'degraded';
        uptime = 99.2;
        incidents = 1;
      } else if (i === 38 && monitorStatus !== 'pending') {
        status = 'down';
        uptime = 96.5;
        incidents = 2;
      }

      arr.push({
        dayIndex: i,
        dateStr: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
        uptimePercent: uptime,
        status,
        incidentCount: incidents,
      });
    }
    return arr;
  }, [days, monitorStatus]);

  // Overall computed uptime percentage
  const totalUptime = (
    slices.reduce((acc, curr) => acc + curr.uptimePercent, 0) / slices.length
  ).toFixed(2);

  return (
    <div style={{ width: '100%' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
          fontSize: 12,
        }}
      >
        <span style={{ color: '#94A3B8' }}>{days} days ago</span>
        <span style={{ color: '#F1F5F9', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
          {totalUptime}% uptime
        </span>
        <span style={{ color: '#94A3B8' }}>Today</span>
      </div>

      <div
        className="uptime-heatmap"
        onMouseLeave={() => setHoveredSlice(null)}
      >
        {slices.map((slice, idx) => (
          <div
            key={idx}
            className={`uptime-bar bar-${slice.status}`}
            onMouseEnter={() => setHoveredSlice(slice)}
          />
        ))}
      </div>

      {/* Hover Card Display */}
      <div
        style={{
          minHeight: 22,
          marginTop: 6,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 11.5,
          color: '#94A3B8',
          fontFamily: 'var(--font-mono)',
        }}
      >
        {hoveredSlice ? (
          <span>
            <strong style={{ color: '#F1F5F9' }}>{hoveredSlice.dateStr}</strong> &bull;{' '}
            <span
              style={{
                color:
                  hoveredSlice.status === 'up'
                    ? '#22C55E'
                    : hoveredSlice.status === 'degraded'
                    ? '#F59E0B'
                    : '#EF4444',
              }}
            >
              {hoveredSlice.uptimePercent}% uptime
            </span>
            {hoveredSlice.incidentCount > 0 && (
              <span style={{ color: '#EF4444' }}>
                {' '}({hoveredSlice.incidentCount} incident{hoveredSlice.incidentCount > 1 ? 's' : ''})
              </span>
            )}
          </span>
        ) : (
          <span style={{ color: '#64748B' }}>Hover over any bar to view daily performance telemetry</span>
        )}
      </div>
    </div>
  );
};
