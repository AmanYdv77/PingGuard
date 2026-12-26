import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import type { PingResultRead } from '../../types/monitor';

interface ResponseTimeChartProps {
  results: PingResultRead[];
  height?: number;
}

export const ResponseTimeChart: React.FC<ResponseTimeChartProps> = ({
  results,
  height = 240,
}) => {
  // Sort chronological for left-to-right chart
  const sorted = [...results].sort(
    (a, b) => new Date(a.checked_at).getTime() - new Date(b.checked_at).getTime()
  );

  const chartData = sorted.map((r) => {
    const d = new Date(r.checked_at);
    return {
      timestamp: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      rawTime: d.toISOString(),
      latency: r.latency_ms !== null ? Math.round(r.latency_ms) : null,
      statusCode: r.status_code,
      error: r.error,
    };
  });

  // Compute metrics
  const validLatencies = sorted
    .map((r) => r.latency_ms)
    .filter((v): v is number => v !== null && v > 0);

  const avgLatency = validLatencies.length
    ? Math.round(validLatencies.reduce((a, b) => a + b, 0) / validLatencies.length)
    : 0;

  const maxLatency = validLatencies.length ? Math.max(...validLatencies) : 0;
  const minLatency = validLatencies.length ? Math.min(...validLatencies) : 0;

  return (
    <div className="chart-card">
      <div className="chart-header">
        <div>
          <h4 style={{ fontSize: 14, fontWeight: 600, color: '#F1F5F9' }}>
            Response Time &amp; Latency History
          </h4>
          <p style={{ fontSize: 12, color: '#94A3B8' }}>
            Probe round-trip duration measured via httpx network engine
          </p>
        </div>

        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: 11, color: '#64748B', textTransform: 'uppercase' }}>Avg</span>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#38BDF8', fontFamily: 'var(--font-mono)' }}>
              {avgLatency > 0 ? `${avgLatency} ms` : '—'}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: 11, color: '#64748B', textTransform: 'uppercase' }}>Min</span>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#22C55E', fontFamily: 'var(--font-mono)' }}>
              {minLatency > 0 ? `${minLatency} ms` : '—'}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: 11, color: '#64748B', textTransform: 'uppercase' }}>Max</span>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#F59E0B', fontFamily: 'var(--font-mono)' }}>
              {maxLatency > 0 ? `${maxLatency} ms` : '—'}
            </div>
          </div>
        </div>
      </div>

      <div style={{ width: '100%', height }}>
        {chartData.length === 0 ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#64748B',
              fontSize: 13,
            }}
          >
            Awaiting probe execution telemetry from Celery worker...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="timestamp"
                stroke="#252D38"
                tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'var(--font-mono)' }}
                tickLine={false}
              />
              <YAxis
                stroke="#252D38"
                tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'var(--font-mono)' }}
                tickLine={false}
                unit="ms"
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div
                        style={{
                          background: '#151B23',
                          border: '1px solid #252D38',
                          borderRadius: 6,
                          padding: '8px 12px',
                          boxShadow: '0 8px 16px rgba(0,0,0,0.5)',
                        }}
                      >
                        <div style={{ fontSize: 11, color: '#94A3B8', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>
                          {data.timestamp}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 14, fontWeight: 700, color: '#38BDF8', fontFamily: 'var(--font-mono)' }}>
                            {data.latency !== null ? `${data.latency} ms` : 'Failed'}
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              padding: '1px 5px',
                              borderRadius: 4,
                              background: data.statusCode === 200 ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                              color: data.statusCode === 200 ? '#22C55E' : '#EF4444',
                              fontFamily: 'var(--font-mono)',
                            }}
                          >
                            HTTP {data.statusCode || 'ERR'}
                          </span>
                        </div>
                        {data.error && (
                          <div style={{ fontSize: 11, color: '#EF4444', marginTop: 4 }}>
                            Error: {data.error}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="latency"
                stroke="#38BDF8"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#latencyGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};
