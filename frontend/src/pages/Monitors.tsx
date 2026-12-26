import React, { useState, useMemo } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  Plus,
  Activity,
  SlidersHorizontal,
} from 'lucide-react';
import type { MonitorRead } from '../types/monitor';
import { MonitorCard } from '../components/monitors/MonitorCard';
import { MonitorRow } from '../components/monitors/MonitorRow';

interface MonitorsProps {
  monitors: MonitorRead[];
  onSelectMonitor: (monitor: MonitorRead) => void;
  onEditMonitor: (monitor: MonitorRead) => void;
  onDeleteMonitor: (id: number) => void;
  onAddMonitor: () => void;
}

export const Monitors: React.FC<MonitorsProps> = ({
  monitors,
  onSelectMonitor,
  onEditMonitor,
  onDeleteMonitor,
  onAddMonitor,
}) => {
  const [filterTab, setFilterTab] = useState<'all' | 'up' | 'degraded' | 'down'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'name' | 'status' | 'interval'>('name');

  // Filter & search logic
  const filteredMonitors = useMemo(() => {
    return monitors.filter((m) => {
      // Tab filter
      if (filterTab === 'up' && m.status !== 'up') return false;
      if (filterTab === 'degraded' && m.status !== 'degraded') return false;
      if (filterTab === 'down' && m.status !== 'down') return false;

      // Query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.name.toLowerCase().includes(q) ||
          m.url.toLowerCase().includes(q)
        );
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'status') return a.status.localeCompare(b.status);
      if (sortBy === 'interval') return a.check_interval_seconds - b.check_interval_seconds;
      return 0;
    });
  }, [monitors, filterTab, searchQuery, sortBy]);

  // Tab counts
  const counts = {
    all: monitors.length,
    up: monitors.filter((m) => m.status === 'up').length,
    degraded: monitors.filter((m) => m.status === 'degraded').length,
    down: monitors.filter((m) => m.status === 'down').length,
  };

  return (
    <div className="page-wrapper">
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: '#F1F5F9' }}>
            Monitored Endpoints
          </h2>
          <p style={{ fontSize: 13, color: '#94A3B8' }}>
            Configure targets and automated health check intervals
          </p>
        </div>

        <button className="btn btn-primary" onClick={onAddMonitor}>
          <Plus size={15} strokeWidth={2.5} />
          <span>Add Monitor</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="tabs-nav">
        <button
          className={`tab-btn ${filterTab === 'all' ? 'active' : ''}`}
          onClick={() => setFilterTab('all')}
        >
          All Monitors ({counts.all})
        </button>
        <button
          className={`tab-btn ${filterTab === 'up' ? 'active' : ''}`}
          onClick={() => setFilterTab('up')}
        >
          Operational ({counts.up})
        </button>
        <button
          className={`tab-btn ${filterTab === 'degraded' ? 'active' : ''}`}
          onClick={() => setFilterTab('degraded')}
        >
          Degraded ({counts.degraded})
        </button>
        <button
          className={`tab-btn ${filterTab === 'down' ? 'active' : ''}`}
          onClick={() => setFilterTab('down')}
        >
          Down ({counts.down})
        </button>
      </div>

      {/* Search and Layout Controls Bar */}
      <div className="filter-bar">
        {/* Search input */}
        <div className="search-box">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            className="form-input"
            placeholder="Search by name or URL..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Sort & View mode */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <SlidersHorizontal size={13} color="#94A3B8" />
            <select
              className="form-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              style={{ padding: '6px 10px', fontSize: 12.5 }}
            >
              <option value="name">Sort by Name</option>
              <option value="status">Sort by Status</option>
              <option value="interval">Sort by Interval</option>
            </select>
          </div>

          <div className="view-toggle">
            <button
              className={`view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Grid View"
              aria-label="Grid view"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              className={`view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="List View"
              aria-label="List view"
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {filteredMonitors.length === 0 ? (
        <div className="empty-state">
          <Activity size={32} />
          <h3>No matching monitors found</h3>
          <p>
            {searchQuery
              ? `No endpoints matched your search "${searchQuery}".`
              : 'There are currently no monitors registered in this view.'}
          </p>
          <button className="btn btn-primary" onClick={onAddMonitor}>
            + Add New Monitor
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="monitors-grid">
          {filteredMonitors.map((monitor) => (
            <MonitorCard
              key={monitor.id}
              monitor={monitor}
              onSelect={onSelectMonitor}
              onEdit={onEditMonitor}
              onDelete={onDeleteMonitor}
            />
          ))}
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Target Service</th>
                <th>Status</th>
                <th>Probe Interval</th>
                <th>Last Checked</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMonitors.map((monitor) => (
                <MonitorRow
                  key={monitor.id}
                  monitor={monitor}
                  onSelect={onSelectMonitor}
                  onEdit={onEditMonitor}
                  onDelete={onDeleteMonitor}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
