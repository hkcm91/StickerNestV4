/**
 * StickerNest - Dev Dashboard Page
 * Developer tools for tracking feature status, background jobs, and system health
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useDevDashboardStore,
  type Feature,
  type FeatureStatus,
  type BackgroundJob,
  selectFeaturesByCategory,
  selectActiveJobs,
  selectFeatureStats,
} from '../state/useDevDashboardStore';
import {
  getAllRoutes,
  getRoutesGroupedByCategory,
  getRouteStats,
  categoryMeta,
  type RouteCategory,
  type RouteDefinition,
} from '../router/routeRegistry';

// ==================
// Styles
// ==================

const styles = {
  container: {
    minHeight: '100vh',
    background: 'var(--sn-bg-primary, #0f0f19)',
    color: 'var(--sn-text-primary, #e2e8f0)',
    padding: '24px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
    flexWrap: 'wrap' as const,
    gap: '16px',
  },
  title: {
    fontSize: '28px',
    fontWeight: 700,
    margin: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  badge: {
    fontSize: '12px',
    padding: '4px 8px',
    borderRadius: '4px',
    background: 'var(--sn-accent-primary, #8b5cf6)',
    color: 'white',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
    gap: '24px',
  },
  card: {
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    borderRadius: '12px',
    padding: '20px',
    border: '1px solid var(--sn-border-primary, #2d2d44)',
  },
  cardTitle: {
    fontSize: '18px',
    fontWeight: 600,
    marginBottom: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse' as const,
    fontSize: '14px',
  },
  th: {
    textAlign: 'left' as const,
    padding: '8px 12px',
    borderBottom: '1px solid var(--sn-border-primary, #2d2d44)',
    color: 'var(--sn-text-secondary, #94a3b8)',
    fontWeight: 500,
  },
  td: {
    padding: '8px 12px',
    borderBottom: '1px solid var(--sn-border-primary, #2d2d44)',
  },
  statusBadge: (status: FeatureStatus) => ({
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '4px',
    fontSize: '12px',
    fontWeight: 500,
    background: {
      working: '#22c55e20',
      partial: '#eab30820',
      broken: '#ef444420',
      'not-started': '#64748b20',
      testing: '#3b82f620',
    }[status],
    color: {
      working: '#22c55e',
      partial: '#eab308',
      broken: '#ef4444',
      'not-started': '#64748b',
      testing: '#3b82f6',
    }[status],
  }),
  healthIndicator: (status: string) => ({
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    display: 'inline-block',
    marginRight: '8px',
    background: {
      healthy: '#22c55e',
      degraded: '#eab308',
      unhealthy: '#ef4444',
      unknown: '#64748b',
    }[status] || '#64748b',
  }),
  progressBar: {
    background: 'var(--sn-bg-tertiary, #2d2d44)',
    borderRadius: '4px',
    height: '8px',
    overflow: 'hidden' as const,
  },
  progressFill: (progress: number, status: BackgroundJob['status']) => ({
    height: '100%',
    width: `${progress}%`,
    background: status === 'failed' ? '#ef4444' : status === 'completed' ? '#22c55e' : '#8b5cf6',
    transition: 'width 0.3s ease',
  }),
  categoryFilter: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap' as const,
    marginBottom: '16px',
  },
  filterButton: (active: boolean) => ({
    padding: '6px 12px',
    borderRadius: '6px',
    border: 'none',
    background: active ? 'var(--sn-accent-primary, #8b5cf6)' : 'var(--sn-bg-tertiary, #2d2d44)',
    color: active ? 'white' : 'var(--sn-text-secondary, #94a3b8)',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 500,
    transition: 'all 0.2s',
  }),
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '16px',
    marginBottom: '24px',
  },
  statCard: {
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    borderRadius: '8px',
    padding: '16px',
    textAlign: 'center' as const,
  },
  statValue: {
    fontSize: '32px',
    fontWeight: 700,
    marginBottom: '4px',
  },
  statLabel: {
    fontSize: '13px',
    color: 'var(--sn-text-secondary, #94a3b8)',
  },
  jobItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px',
    background: 'var(--sn-bg-tertiary, #2d2d44)',
    borderRadius: '8px',
    marginBottom: '8px',
  },
  jobInfo: {
    flex: 1,
  },
  jobName: {
    fontWeight: 500,
    marginBottom: '4px',
  },
  jobMeta: {
    fontSize: '12px',
    color: 'var(--sn-text-secondary, #94a3b8)',
  },
  button: {
    padding: '8px 16px',
    borderRadius: '6px',
    border: 'none',
    background: 'var(--sn-accent-primary, #8b5cf6)',
    color: 'white',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 500,
  },
  secondaryButton: {
    padding: '8px 16px',
    borderRadius: '6px',
    border: '1px solid var(--sn-border-primary, #2d2d44)',
    background: 'transparent',
    color: 'var(--sn-text-primary, #e2e8f0)',
    cursor: 'pointer',
    fontSize: '14px',
  },
  backButton: {
    padding: '8px 16px',
    borderRadius: '6px',
    border: '1px solid var(--sn-border-primary, #2d2d44)',
    background: 'transparent',
    color: 'var(--sn-text-secondary, #94a3b8)',
    cursor: 'pointer',
    fontSize: '14px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  aiUsageCard: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '12px',
  },
  aiMetric: {
    background: 'var(--sn-bg-tertiary, #2d2d44)',
    borderRadius: '8px',
    padding: '12px',
  },
  editableCell: {
    cursor: 'pointer',
    padding: '2px 4px',
    borderRadius: '4px',
    transition: 'background 0.2s',
  },
  select: {
    background: 'var(--sn-bg-tertiary, #2d2d44)',
    border: '1px solid var(--sn-border-primary, #2d2d44)',
    borderRadius: '4px',
    padding: '4px 8px',
    color: 'var(--sn-text-primary, #e2e8f0)',
    fontSize: '12px',
    cursor: 'pointer',
  },
  notesInput: {
    width: '100%',
    background: 'var(--sn-bg-tertiary, #2d2d44)',
    border: '1px solid var(--sn-border-primary, #2d2d44)',
    borderRadius: '4px',
    padding: '4px 8px',
    color: 'var(--sn-text-primary, #e2e8f0)',
    fontSize: '12px',
  },
  // Pages Directory styles
  pagesSection: {
    marginTop: '24px',
  },
  pagesCategoryGroup: {
    marginBottom: '16px',
  },
  pagesCategoryHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '8px',
    cursor: 'pointer',
    userSelect: 'none' as const,
  },
  pagesCategoryBadge: (color: string) => ({
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 600,
    background: `${color}20`,
    color: color,
    textTransform: 'uppercase' as const,
  }),
  pagesList: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '8px',
  },
  pageItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 12px',
    background: 'var(--sn-bg-tertiary, #2d2d44)',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    textDecoration: 'none',
    color: 'inherit',
    border: '1px solid transparent',
  },
  pageItemHover: {
    background: 'var(--sn-bg-tertiary, #3d3d54)',
    borderColor: 'var(--sn-accent-primary, #8b5cf6)',
  },
  pageIcon: {
    fontSize: '18px',
    width: '28px',
    height: '28px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    borderRadius: '6px',
  },
  pageInfo: {
    flex: 1,
    minWidth: 0,
  },
  pageName: {
    fontWeight: 500,
    fontSize: '13px',
    marginBottom: '2px',
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  pagePath: {
    fontSize: '11px',
    color: 'var(--sn-text-tertiary, #64748b)',
    fontFamily: 'monospace',
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  pageAuthBadge: {
    fontSize: '10px',
    padding: '2px 6px',
    borderRadius: '4px',
    background: '#f59e0b20',
    color: '#f59e0b',
    fontWeight: 500,
  },
  pagesSearch: {
    width: '100%',
    padding: '10px 14px',
    background: 'var(--sn-bg-tertiary, #2d2d44)',
    border: '1px solid var(--sn-border-primary, #2d2d44)',
    borderRadius: '8px',
    color: 'var(--sn-text-primary, #e2e8f0)',
    fontSize: '14px',
    marginBottom: '16px',
  },
  pagesStatsRow: {
    display: 'flex',
    gap: '16px',
    marginBottom: '16px',
    flexWrap: 'wrap' as const,
  },
  pagesStatItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '13px',
    color: 'var(--sn-text-secondary, #94a3b8)',
  },
};

// ==================
// Components
// ==================

const StatusSelect: React.FC<{
  value: FeatureStatus;
  onChange: (status: FeatureStatus) => void;
}> = ({ value, onChange }) => (
  <select
    style={styles.select}
    value={value}
    onChange={(e) => onChange(e.target.value as FeatureStatus)}
  >
    <option value="working">Working</option>
    <option value="partial">Partial</option>
    <option value="broken">Broken</option>
    <option value="not-started">Not Started</option>
    <option value="testing">Testing</option>
  </select>
);

const FeatureRow: React.FC<{
  feature: Feature;
  onUpdate: (updates: Partial<Feature>) => void;
}> = ({ feature, onUpdate }) => {
  const [editingNotes, setEditingNotes] = useState(false);
  const [notes, setNotes] = useState(feature.notes);

  return (
    <tr>
      <td style={styles.td}>
        <div style={{ fontWeight: 500 }}>{feature.name}</div>
        {editingNotes ? (
          <input
            style={styles.notesInput}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => {
              onUpdate({ notes });
              setEditingNotes(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onUpdate({ notes });
                setEditingNotes(false);
              }
            }}
            autoFocus
            placeholder="Add notes..."
          />
        ) : (
          <div
            style={{ fontSize: '12px', color: 'var(--sn-text-secondary)', cursor: 'pointer', minHeight: '18px' }}
            onClick={() => setEditingNotes(true)}
          >
            {feature.notes || 'Click to add notes...'}
          </div>
        )}
      </td>
      <td style={styles.td}>
        <StatusSelect
          value={feature.backendStatus}
          onChange={(status) => onUpdate({ backendStatus: status })}
        />
      </td>
      <td style={styles.td}>
        <StatusSelect
          value={feature.frontendStatus}
          onChange={(status) => onUpdate({ frontendStatus: status })}
        />
      </td>
      <td style={styles.td}>
        <span style={styles.statusBadge(feature.priority === 'critical' ? 'broken' : feature.priority === 'high' ? 'partial' : 'working')}>
          {feature.priority}
        </span>
      </td>
    </tr>
  );
};

const JobItem: React.FC<{
  job: BackgroundJob;
  onCancel: () => void;
}> = ({ job, onCancel }) => {
  const duration = job.startedAt
    ? Math.round((Date.now() - new Date(job.startedAt).getTime()) / 1000)
    : 0;

  return (
    <div style={styles.jobItem}>
      <div style={{ width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {job.status === 'running' ? (
          <div style={{
            width: '24px',
            height: '24px',
            border: '3px solid rgba(139, 92, 246, 0.2)',
            borderTopColor: '#8b5cf6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }} />
        ) : job.status === 'completed' ? (
          <span style={{ color: '#22c55e', fontSize: '24px' }}>✓</span>
        ) : job.status === 'failed' ? (
          <span style={{ color: '#ef4444', fontSize: '24px' }}>✕</span>
        ) : (
          <span style={{ color: '#64748b', fontSize: '20px' }}>◯</span>
        )}
      </div>
      <div style={styles.jobInfo}>
        <div style={styles.jobName}>{job.name}</div>
        <div style={styles.jobMeta}>
          {job.type} • {duration}s • {job.status}
          {job.error && <span style={{ color: '#ef4444' }}> - {job.error}</span>}
        </div>
        <div style={{ ...styles.progressBar, marginTop: '8px' }}>
          <div style={styles.progressFill(job.progress, job.status)} />
        </div>
      </div>
      {(job.status === 'running' || job.status === 'queued') && (
        <button
          style={styles.secondaryButton}
          onClick={onCancel}
        >
          Cancel
        </button>
      )}
    </div>
  );
};

// ==================
// Pages Directory Component
// ==================

const PagesDirectory: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Set<RouteCategory>>(new Set());
  const [hoveredPage, setHoveredPage] = useState<string | null>(null);

  const routesByCategory = getRoutesGroupedByCategory();
  const stats = getRouteStats();

  const toggleCategory = (category: RouteCategory) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  const filteredRoutes = searchQuery
    ? getAllRoutes().filter(route =>
        route.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        route.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
        route.description.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : null;

  const handleNavigate = (route: RouteDefinition) => {
    if (route.isRedirect && route.redirectTo) {
      navigate(route.redirectTo);
    } else if (route.path.includes(':')) {
      // For routes with params, show an alert or navigate to a demo
      const demoPath = route.path
        .replace(':canvasId', 'demo-canvas')
        .replace(':slug', 'demo')
        .replace(':username', 'demo-user')
        .replace(':id', '1')
        .replace(':token', 'demo-token')
        .replace(':workflowId', 'demo-workflow')
        .replace(':widgetDefId', 'counter')
        .replace(':widgetId', 'demo-widget');
      navigate(demoPath);
    } else {
      navigate(route.path);
    }
  };

  const renderRouteItem = (route: RouteDefinition) => (
    <div
      key={route.path}
      style={{
        ...styles.pageItem,
        ...(hoveredPage === route.path ? styles.pageItemHover : {}),
      }}
      onClick={() => handleNavigate(route)}
      onMouseEnter={() => setHoveredPage(route.path)}
      onMouseLeave={() => setHoveredPage(null)}
    >
      <div style={styles.pageIcon}>{route.icon || '📄'}</div>
      <div style={styles.pageInfo}>
        <div style={styles.pageName}>{route.name}</div>
        <div style={styles.pagePath}>{route.path}</div>
      </div>
      {route.requiresAuth && (
        <span style={styles.pageAuthBadge}>Auth</span>
      )}
    </div>
  );

  return (
    <div style={styles.pagesSection}>
      {/* Search */}
      <input
        type="text"
        placeholder="Search pages by name, path, or description..."
        style={styles.pagesSearch}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      {/* Stats */}
      <div style={styles.pagesStatsRow}>
        <div style={styles.pagesStatItem}>
          <strong>{stats.total}</strong> total pages
        </div>
        <div style={styles.pagesStatItem}>
          <span style={{ color: '#22c55e' }}>{stats.public}</span> public
        </div>
        <div style={styles.pagesStatItem}>
          <span style={{ color: '#f59e0b' }}>{stats.requiresAuth}</span> require auth
        </div>
      </div>

      {/* Search Results */}
      {filteredRoutes ? (
        <div>
          <div style={{ marginBottom: '12px', color: 'var(--sn-text-secondary)', fontSize: '13px' }}>
            Found {filteredRoutes.length} matching pages
          </div>
          <div style={styles.pagesList}>
            {filteredRoutes.map(renderRouteItem)}
          </div>
        </div>
      ) : (
        /* Grouped by Category */
        Object.entries(routesByCategory).map(([category, routes]) => {
          if (routes.length === 0) return null;
          const meta = categoryMeta[category as RouteCategory];
          const isCollapsed = collapsedCategories.has(category as RouteCategory);

          return (
            <div key={category} style={styles.pagesCategoryGroup}>
              <div
                style={styles.pagesCategoryHeader}
                onClick={() => toggleCategory(category as RouteCategory)}
              >
                <span style={{ color: 'var(--sn-text-secondary)' }}>
                  {isCollapsed ? '▶' : '▼'}
                </span>
                <span style={styles.pagesCategoryBadge(meta.color)}>
                  {meta.label}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--sn-text-tertiary)' }}>
                  ({routes.length} pages)
                </span>
              </div>
              {!isCollapsed && (
                <div style={styles.pagesList}>
                  {routes.map(renderRouteItem)}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};

// ==================
// Main Component
// ==================

export const DevDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    features,
    jobs,
    health,
    aiUsage,
    selectedCategory,
    autoRefresh,
    setSelectedCategory,
    updateFeatureStatus,
    fetchHealth,
    updateJob,
    clearCompletedJobs,
    addJob,
  } = useDevDashboardStore();

  const filteredFeatures = selectFeaturesByCategory({ features } as any, selectedCategory);
  const activeJobs = selectActiveJobs({ jobs } as any);
  const stats = selectFeatureStats({ features } as any);

  // Auto-refresh health
  useEffect(() => {
    fetchHealth();
    if (autoRefresh) {
      const interval = setInterval(fetchHealth, 30000);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, fetchHealth]);

  // Demo job simulation
  const simulateDemoJob = useCallback(() => {
    const jobId = addJob({
      type: 'image-gen',
      name: 'Demo Image Generation',
      progress: 0,
      status: 'queued',
    });

    setTimeout(() => updateJob(jobId, { status: 'running', progress: 10 }), 500);
    setTimeout(() => updateJob(jobId, { progress: 30 }), 1500);
    setTimeout(() => updateJob(jobId, { progress: 60 }), 2500);
    setTimeout(() => updateJob(jobId, { progress: 90 }), 3500);
    setTimeout(() => updateJob(jobId, { progress: 100, status: 'completed' }), 4500);
  }, [addJob, updateJob]);

  const categories: Array<Feature['category'] | 'all'> = ['all', 'canvas', 'social', 'widgets', 'ai', 'auth', 'storage', 'realtime', 'commerce'];

  return (
    <div style={styles.container}>
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>
          <button style={styles.backButton} onClick={() => navigate('/app')}>
            ← Back
          </button>
          Dev Dashboard
          <span style={styles.badge}>DEV ONLY</span>
        </h1>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button style={styles.secondaryButton} onClick={fetchHealth}>
            Refresh Health
          </button>
          <button style={styles.button} onClick={simulateDemoJob}>
            Simulate Job
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={{ ...styles.statValue, color: '#22c55e' }}>{stats.working}</div>
          <div style={styles.statLabel}>Fully Working</div>
        </div>
        <div style={styles.statCard}>
          <div style={{ ...styles.statValue, color: '#eab308' }}>{stats.partial}</div>
          <div style={styles.statLabel}>Partial</div>
        </div>
        <div style={styles.statCard}>
          <div style={{ ...styles.statValue, color: '#ef4444' }}>{stats.broken}</div>
          <div style={styles.statLabel}>Broken</div>
        </div>
        <div style={styles.statCard}>
          <div style={{ ...styles.statValue, color: '#8b5cf6' }}>{stats.progress}%</div>
          <div style={styles.statLabel}>Overall Progress</div>
        </div>
      </div>

      <div style={styles.grid}>
        {/* Feature Status */}
        <div style={{ ...styles.card, gridColumn: 'span 2' }}>
          <div style={styles.cardTitle}>
            <span>Feature Status Checklist</span>
            <span style={{ fontSize: '14px', color: 'var(--sn-text-secondary)' }}>
              {filteredFeatures.length} features
            </span>
          </div>

          <div style={styles.categoryFilter}>
            {categories.map((cat) => (
              <button
                key={cat}
                style={styles.filterButton(selectedCategory === cat)}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </button>
            ))}
          </div>

          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Feature</th>
                <th style={{ ...styles.th, width: '120px' }}>Backend</th>
                <th style={{ ...styles.th, width: '120px' }}>Frontend</th>
                <th style={{ ...styles.th, width: '80px' }}>Priority</th>
              </tr>
            </thead>
            <tbody>
              {filteredFeatures.map((feature) => (
                <FeatureRow
                  key={feature.id}
                  feature={feature}
                  onUpdate={(updates) => updateFeatureStatus(feature.id, updates)}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* System Health */}
        <div style={styles.card}>
          <div style={styles.cardTitle}>System Health</div>

          <div style={{ display: 'grid', gap: '12px' }}>
            {Object.entries(health).filter(([key]) => !['lastChecked', 'memoryUsage', 'uptime'].includes(key)).map(([key, status]) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <span style={styles.healthIndicator(status as string)} />
                  <span style={{ textTransform: 'capitalize' }}>{key}</span>
                </div>
                <span style={{ color: 'var(--sn-text-secondary)', fontSize: '13px' }}>{status}</span>
              </div>
            ))}
          </div>

          {health.memoryUsage && (
            <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--sn-border-primary)' }}>
              <div style={{ fontSize: '13px', color: 'var(--sn-text-secondary)', marginBottom: '8px' }}>Memory Usage</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span>Heap: {health.memoryUsage.heapUsed}MB / {health.memoryUsage.heapTotal}MB</span>
                <span>RSS: {health.memoryUsage.rss}MB</span>
              </div>
            </div>
          )}

          {health.uptime !== undefined && (
            <div style={{ marginTop: '12px', fontSize: '13px', color: 'var(--sn-text-secondary)' }}>
              Uptime: {Math.floor(health.uptime / 3600)}h {Math.floor((health.uptime % 3600) / 60)}m
            </div>
          )}

          {health.lastChecked && (
            <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--sn-text-tertiary)' }}>
              Last checked: {new Date(health.lastChecked).toLocaleTimeString()}
            </div>
          )}
        </div>

        {/* Background Jobs */}
        <div style={styles.card}>
          <div style={styles.cardTitle}>
            <span>Background Jobs</span>
            {activeJobs.length > 0 && (
              <span style={{ fontSize: '14px', color: '#8b5cf6' }}>
                {activeJobs.length} active
              </span>
            )}
          </div>

          {jobs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px', color: 'var(--sn-text-secondary)' }}>
              No jobs running. Click "Simulate Job" to test.
            </div>
          ) : (
            <>
              {jobs.slice(0, 5).map((job) => (
                <JobItem
                  key={job.id}
                  job={job}
                  onCancel={() => updateJob(job.id, { status: 'cancelled' })}
                />
              ))}
              {jobs.filter(j => j.status === 'completed' || j.status === 'failed').length > 0 && (
                <button
                  style={{ ...styles.secondaryButton, width: '100%', marginTop: '8px' }}
                  onClick={clearCompletedJobs}
                >
                  Clear Completed
                </button>
              )}
            </>
          )}
        </div>

        {/* AI Usage */}
        <div style={styles.card}>
          <div style={styles.cardTitle}>AI Usage Today</div>

          <div style={styles.aiUsageCard}>
            <div style={styles.aiMetric}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#8b5cf6' }}>
                {aiUsage.requestsToday}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--sn-text-secondary)' }}>Requests</div>
            </div>
            <div style={styles.aiMetric}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#22c55e' }}>
                ${aiUsage.totalCostToday.toFixed(4)}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--sn-text-secondary)' }}>Cost</div>
            </div>
            <div style={styles.aiMetric}>
              <div style={{ fontSize: '24px', fontWeight: 700 }}>
                {(aiUsage.totalTokensToday / 1000).toFixed(1)}k
              </div>
              <div style={{ fontSize: '12px', color: 'var(--sn-text-secondary)' }}>Tokens</div>
            </div>
            <div style={styles.aiMetric}>
              <div style={{ fontSize: '24px', fontWeight: 700 }}>
                {aiUsage.avgLatencyMs}ms
              </div>
              <div style={{ fontSize: '12px', color: 'var(--sn-text-secondary)' }}>Avg Latency</div>
            </div>
          </div>

          {Object.keys(aiUsage.byProvider).length > 0 && (
            <div style={{ marginTop: '16px' }}>
              <div style={{ fontSize: '13px', color: 'var(--sn-text-secondary)', marginBottom: '8px' }}>By Provider</div>
              {Object.entries(aiUsage.byProvider).map(([provider, data]) => (
                <div key={provider} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                  <span>{provider}</span>
                  <span>{data.requests} reqs • ${data.cost.toFixed(4)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pages Directory */}
      <div style={{ ...styles.card, marginTop: '24px' }}>
        <div style={styles.cardTitle}>
          <span>Pages Directory</span>
          <span style={{ fontSize: '14px', color: 'var(--sn-text-secondary)' }}>
            All app routes in one place
          </span>
        </div>
        <PagesDirectory />
      </div>
    </div>
  );
};

export default DevDashboardPage;
