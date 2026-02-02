/**
 * StickerNest Widget Lab - Pipeline Library Panel
 *
 * Browse and load existing pipelines into the Widget Lab.
 */

import React, { useMemo, useState } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { Pipeline } from '../../../types/domain';
import type { PipelinePreset } from '../../../presets/PipelinePresets';

export interface PipelineLibraryPanelProps {
  pipelines: Pipeline[];
  loadedPipelineIds: Set<string>;
  activePipelineId?: string | null;
  onAddPipeline: (pipeline: Pipeline) => void;
  onRemovePipeline: (pipelineId: string) => void;
  onSetActivePipeline: (pipelineId: string) => void;
  pipelinePresets?: PipelinePreset[];
  onAddPreset?: (preset: PipelinePreset) => void;
  onRefresh?: () => void;
  onClose: () => void;
  loadError?: string | null;
}

const formatDate = (iso?: string) => {
  if (!iso) return 'Unknown';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const PipelineLibraryPanel: React.FC<PipelineLibraryPanelProps> = ({
  pipelines,
  loadedPipelineIds,
  activePipelineId,
  onAddPipeline,
  onRemovePipeline,
  onSetActivePipeline,
  pipelinePresets = [],
  onAddPreset,
  onRefresh,
  onClose,
  loadError,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCanvas, setSelectedCanvas] = useState<string | null>(null);

  const availableCanvases = useMemo(() => {
    const ids = new Set(pipelines.map(p => p.canvasId));
    return Array.from(ids).sort();
  }, [pipelines]);

  const filteredPipelines = useMemo(() => {
    let result = pipelines;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(p =>
        p.name.toLowerCase().includes(query) ||
        p.description?.toLowerCase().includes(query) ||
        p.id.toLowerCase().includes(query)
      );
    }

    if (selectedCanvas) {
      result = result.filter(p => p.canvasId === selectedCanvas);
    }

    return result;
  }, [pipelines, searchQuery, selectedCanvas]);

  const filteredPresets = useMemo(() => {
    if (!pipelinePresets.length) return [];
    const query = searchQuery.trim().toLowerCase();
    if (!query) return pipelinePresets;
    return pipelinePresets.filter(preset =>
      preset.name.toLowerCase().includes(query)
      || preset.description.toLowerCase().includes(query)
      || preset.category.toLowerCase().includes(query)
    );
  }, [pipelinePresets, searchQuery]);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: theme.bg.primary,
          borderRadius: 12,
          width: 760,
          maxWidth: '92vw',
          maxHeight: '82vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: `1px solid ${theme.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SNIcon name="link" size="md" color={theme.accent} />
            <span style={{ fontSize: 16, fontWeight: 600, color: theme.text.primary }}>
              Pipeline Library
            </span>
            <span style={{
              fontSize: 11,
              padding: '2px 8px',
              background: theme.bg.tertiary,
              borderRadius: 10,
              color: theme.text.secondary,
            }}>
              {pipelines.length}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {onRefresh && (
              <button
                onClick={onRefresh}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  background: 'transparent',
                  border: `1px solid ${theme.border}`,
                  borderRadius: 6,
                  color: theme.text.secondary,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
                title="Refresh pipeline list"
              >
                <SNIcon name="refresh" size="sm" />
                Refresh
              </button>
            )}
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: theme.text.secondary,
                cursor: 'pointer',
              }}
            >
              <SNIcon name="close" size="sm" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div
          style={{
            display: 'flex',
            gap: 12,
            padding: '12px 20px',
            borderBottom: `1px solid ${theme.border}`,
          }}
        >
          <div style={{ flex: 1, position: 'relative' }}>
            <SNIcon
              name="search"
              size="sm"
              style={{
                position: 'absolute',
                top: '50%',
                left: 10,
                transform: 'translateY(-50%)',
                color: theme.text.tertiary,
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pipelines..."
              style={{
                width: '100%',
                padding: '8px 12px 8px 32px',
                background: theme.bg.secondary,
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.primary,
                fontSize: 12,
              }}
            />
          </div>
          <select
            value={selectedCanvas || ''}
            onChange={(e) => setSelectedCanvas(e.target.value || null)}
            style={{
              padding: '8px 12px',
              background: theme.bg.secondary,
              border: `1px solid ${theme.border}`,
              borderRadius: 6,
              color: theme.text.secondary,
              fontSize: 12,
              minWidth: 180,
            }}
          >
            <option value="">All canvases</option>
            {availableCanvases.map(canvasId => (
              <option key={canvasId} value={canvasId}>
                Canvas: {canvasId}
              </option>
            ))}
          </select>
        </div>

        {loadError && (
          <div style={{
            padding: '10px 20px',
            background: 'rgba(239, 68, 68, 0.1)',
            color: theme.error,
            fontSize: 12,
            borderBottom: `1px solid ${theme.border}`,
          }}>
            {loadError}
          </div>
        )}

        {/* Pipeline List */}
        <div style={{ padding: 12, overflowY: 'auto' }}>
          {filteredPresets.length > 0 && (
            <div style={{ marginBottom: 18 }}>
              <div style={{
                fontSize: 12,
                fontWeight: 600,
                color: theme.text.secondary,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                marginBottom: 10,
              }}>
                Library Presets
              </div>
              <div style={{ display: 'grid', gap: 10 }}>
                {filteredPresets.map(preset => (
                  <div
                    key={preset.id}
                    style={{
                      border: `1px solid ${theme.border}`,
                      borderRadius: 10,
                      padding: 14,
                      background: theme.bg.secondary,
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', gap: 12, flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          background: preset.accentColor,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff',
                          flexShrink: 0,
                        }}
                      >
                        {preset.icon}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: theme.text.primary,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}>
                          {preset.name}
                        </div>
                        <div style={{
                          marginTop: 4,
                          fontSize: 12,
                          color: theme.text.tertiary,
                          lineHeight: 1.4,
                        }}>
                          {preset.description}
                        </div>
                        <div style={{
                          marginTop: 8,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          fontSize: 11,
                          color: theme.text.tertiary,
                          flexWrap: 'wrap',
                        }}>
                          <span>{preset.category}</span>
                          <span>{preset.widgetIds.length} widgets</span>
                        </div>
                      </div>
                    </div>
                    {onAddPreset && (
                      <button
                        onClick={() => onAddPreset(preset)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 10px',
                          background: 'rgba(16, 185, 129, 0.15)',
                          border: `1px solid #10B981`,
                          borderRadius: 6,
                          color: '#10B981',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          alignSelf: 'center',
                        }}
                      >
                        <SNIcon name="add" size="sm" />
                        Add to Lab
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {filteredPipelines.length === 0 && filteredPresets.length === 0 ? (
            <div style={{
              padding: '24px 12px',
              textAlign: 'center',
              color: theme.text.tertiary,
              fontSize: 13,
            }}>
              No pipelines found.
            </div>
          ) : (
            filteredPipelines.map(pipeline => {
              const isLoaded = loadedPipelineIds.has(pipeline.id);
              const isActive = activePipelineId === pipeline.id;

              return (
                <div
                  key={pipeline.id}
                  style={{
                    border: `1px solid ${isActive ? theme.accent : theme.border}`,
                    borderRadius: 10,
                    padding: 14,
                    marginBottom: 10,
                    background: isActive ? 'rgba(59, 130, 246, 0.08)' : theme.bg.secondary,
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: theme.text.primary,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}>
                        {pipeline.name}
                      </span>
                      {isActive && (
                        <span style={{
                          fontSize: 10,
                          padding: '2px 6px',
                          background: 'rgba(34, 197, 94, 0.15)',
                          color: '#22C55E',
                          borderRadius: 999,
                          fontWeight: 600,
                        }}>
                          Active
                        </span>
                      )}
                      {isLoaded && !isActive && (
                        <span style={{
                          fontSize: 10,
                          padding: '2px 6px',
                          background: theme.bg.tertiary,
                          color: theme.text.secondary,
                          borderRadius: 999,
                        }}>
                          Loaded
                        </span>
                      )}
                    </div>
                    <div style={{
                      marginTop: 6,
                      color: theme.text.tertiary,
                      fontSize: 12,
                      lineHeight: 1.4,
                    }}>
                      {pipeline.description || 'No description provided.'}
                    </div>
                    <div style={{
                      marginTop: 8,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      fontSize: 11,
                      color: theme.text.tertiary,
                      flexWrap: 'wrap',
                    }}>
                      <span>Nodes: {pipeline.nodes?.length || 0}</span>
                      <span>Connections: {pipeline.connections?.length || 0}</span>
                      <span>Canvas: {pipeline.canvasId}</span>
                      <span>Updated: {formatDate(pipeline.updatedAt || pipeline.createdAt)}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {!isLoaded ? (
                      <button
                        onClick={() => onAddPipeline(pipeline)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 10px',
                          background: 'rgba(16, 185, 129, 0.15)',
                          border: `1px solid #10B981`,
                          borderRadius: 6,
                          color: '#10B981',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <SNIcon name="add" size="sm" />
                        Add to Lab
                      </button>
                    ) : (
                      <>
                        {!isActive && (
                          <button
                            onClick={() => onSetActivePipeline(pipeline.id)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '6px 10px',
                              background: 'rgba(59, 130, 246, 0.15)',
                              border: `1px solid #3B82F6`,
                              borderRadius: 6,
                              color: '#3B82F6',
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <SNIcon name="check" size="sm" />
                            Set Active
                          </button>
                        )}
                        <button
                          onClick={() => onRemovePipeline(pipeline.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 10px',
                            background: 'rgba(239, 68, 68, 0.12)',
                            border: `1px solid ${theme.error}`,
                            borderRadius: 6,
                            color: theme.error,
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <SNIcon name="remove" size="sm" />
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default PipelineLibraryPanel;
