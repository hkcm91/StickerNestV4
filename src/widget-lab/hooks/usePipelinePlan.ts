/**
 * usePipelinePlan Hook
 *
 * State management for AI-generated pipeline plans.
 * Handles widget arrangement, connections, and sequential generation tracking.
 *
 * @version 1.0.0
 */

import { useState, useCallback, useMemo } from 'react';
import type {
  PipelinePlan,
  PlannedWidget,
  PlannedConnection,
  PipelineStatus,
  GenerationStatus,
} from '../../types/widgetLab';
import { generatePlanId } from '../../types/widgetLab';

// TYPES

export interface UsePipelinePlanState {
  plan: PipelinePlan | null;
  generatingIndex: number;
  selectedWidgetId: string | null;
  error: string | null;
}

export interface UsePipelinePlanActions {
  initializePlan: (prompt: string, explanation: string, complexity: PipelinePlan['complexity']) => void;
  clearPlan: () => void;
  setStatus: (status: PipelineStatus) => void;
  addWidget: (widget: Omit<PlannedWidget, 'tempId' | 'order'>) => string;
  updateWidget: (tempId: string, updates: Partial<PlannedWidget>) => void;
  removeWidget: (tempId: string) => void;
  selectWidget: (tempId: string | null) => void;
  reorderWidgets: (orderedIds: string[]) => void;
  moveWidgetUp: (tempId: string) => void;
  moveWidgetDown: (tempId: string) => void;
  addConnection: (connection: Omit<PlannedConnection, 'description'>, description?: string) => void;
  removeConnection: (fromWidget: string, toWidget: string) => void;
  startGeneration: () => void;
  advanceGeneration: (draftId: string) => void;
  failGeneration: (error: string) => void;
  completeGeneration: () => void;
  setError: (error: string | null) => void;
}

export interface UsePipelinePlanReturn extends UsePipelinePlanState, UsePipelinePlanActions {
  orderedWidgets: PlannedWidget[];
  canMoveUp: (tempId: string) => boolean;
  canMoveDown: (tempId: string) => boolean;
  getWidgetConnections: (tempId: string) => { incoming: PlannedConnection[]; outgoing: PlannedConnection[] };
  isGenerating: boolean;
  currentGeneratingWidget: PlannedWidget | null;
  progress: { current: number; total: number; percent: number };
}

// HOOK

export function usePipelinePlan(): UsePipelinePlanReturn {
  const [plan, setPlan] = useState(null);
  const [generatingIndex, setGeneratingIndex] = useState(-1);
  const [selectedWidgetId, setSelectedWidgetId] = useState(null);
  const [error, setError] = useState(null);

  const generateTempId = useCallback(() => "widget-" + Date.now(), []);

  const initializePlan = useCallback((prompt, explanation, complexity) => {
    const now = Date.now();
    setPlan({ planId: generatePlanId(), prompt, status: "review", widgets: [], connections: [], complexity, explanation, createdAt: now, updatedAt: now });
    setGeneratingIndex(-1); setSelectedWidgetId(null); setError(null);
  }, []);

  const clearPlan = useCallback(() => { setPlan(null); setGeneratingIndex(-1); setSelectedWidgetId(null); setError(null); }, []);

  const setStatus = useCallback((status) => { setPlan(prev => prev ? { ...prev, status, updatedAt: Date.now() } : null); }, []);

  const addWidget = useCallback((widget) => {
    const tempId = generateTempId();
    setPlan(prev => prev ? { ...prev, widgets: [...prev.widgets, { ...widget, tempId, order: prev.widgets.length }], updatedAt: Date.now() } : null);
    return tempId;
  }, [generateTempId]);

  const updateWidget = useCallback((tempId, updates) => { setPlan(prev => prev ? { ...prev, widgets: prev.widgets.map(w => w.tempId === tempId ? { ...w, ...updates } : w), updatedAt: Date.now() } : null); }, []);

  const removeWidget = useCallback((tempId) => {
    setPlan(prev => {
      if (!prev) return null;
      const filtered = prev.widgets.filter(w => w.tempId !== tempId);
      const reordered = filtered.map((w, idx) => ({ ...w, order: idx }));
      const connections = prev.connections.filter(c => c.fromWidget !== tempId && c.toWidget !== tempId);
      const widgets = reordered.map(w => ({ ...w, dependencies: w.dependencies.filter(d => d !== tempId) }));
      return { ...prev, widgets, connections, updatedAt: Date.now() };
    });
    if (selectedWidgetId === tempId) setSelectedWidgetId(null);
  }, [selectedWidgetId]);

  const selectWidget = useCallback((tempId) => { setSelectedWidgetId(tempId); }, []);

  const reorderWidgets = useCallback((orderedIds) => {
    setPlan(prev => {
      if (!prev) return null;
      const widgetMap = new Map(prev.widgets.map(w => [w.tempId, w]));
      const reordered = orderedIds.map((id, idx) => { const w = widgetMap.get(id); return w ? { ...w, order: idx } : null; }).filter(w => w !== null);
      return { ...prev, widgets: reordered, updatedAt: Date.now() };
    });
  }, []);

  const moveWidgetUp = useCallback((tempId) => {
    setPlan(prev => {
      if (!prev) return null;
      const idx = prev.widgets.findIndex(w => w.tempId === tempId);
      if (idx <= 0) return prev;
      const widgets = [...prev.widgets];
      [widgets[idx - 1], widgets[idx]] = [widgets[idx], widgets[idx - 1]];
      return { ...prev, widgets: widgets.map((w, i) => ({ ...w, order: i })), updatedAt: Date.now() };
    });
  }, []);

  const moveWidgetDown = useCallback((tempId) => {
    setPlan(prev => {
      if (!prev) return null;
      const idx = prev.widgets.findIndex(w => w.tempId === tempId);
      if (idx < 0 || idx >= prev.widgets.length - 1) return prev;
      const widgets = [...prev.widgets];
      [widgets[idx], widgets[idx + 1]] = [widgets[idx + 1], widgets[idx]];
      return { ...prev, widgets: widgets.map((w, i) => ({ ...w, order: i })), updatedAt: Date.now() };
    });
  }, []);

  const addConnection = useCallback((connection, description) => {
    setPlan(prev => {
      if (!prev) return null;
      const exists = prev.connections.some(c => c.fromWidget === connection.fromWidget && c.fromPort === connection.fromPort && c.toWidget === connection.toWidget && c.toPort === connection.toPort);
      if (exists) return prev;
      return { ...prev, connections: [...prev.connections, { ...connection, description }], updatedAt: Date.now() };
    });
  }, []);

  const removeConnection = useCallback((fromWidget, toWidget) => {
    setPlan(prev => prev ? { ...prev, connections: prev.connections.filter(c => !(c.fromWidget === fromWidget && c.toWidget === toWidget)), updatedAt: Date.now() } : null);
  }, []);

  const startGeneration = useCallback(() => {
    setPlan(prev => {
      if (!prev || prev.widgets.length === 0) return prev;
      const widgets = prev.widgets.map((w, idx) => ({ ...w, status: idx === 0 ? "generating" : "idle" }));
      return { ...prev, widgets, status: "generating", updatedAt: Date.now() };
    });
    setGeneratingIndex(0);
  }, []);

  const advanceGeneration = useCallback((draftId) => {
    setPlan(prev => {
      if (!prev) return null;
      const widgets = prev.widgets.map((w, idx) => {
        if (idx === generatingIndex) return { ...w, status: "confirmed", draftId };
        if (idx === generatingIndex + 1) return { ...w, status: "generating" };
        return w;
      });
      return { ...prev, widgets, updatedAt: Date.now() };
    });
    setGeneratingIndex(prev => prev + 1);
  }, [generatingIndex]);

  const failGeneration = useCallback((errorMsg) => {
    setPlan(prev => {
      if (!prev) return null;
      const widgets = prev.widgets.map((w, idx) => idx === generatingIndex ? { ...w, status: "error" } : w);
      return { ...prev, widgets, status: "error", updatedAt: Date.now() };
    });
    setError(errorMsg);
  }, [generatingIndex]);

  const completeGeneration = useCallback(() => {
    setPlan(prev => prev ? { ...prev, status: "confirmed", updatedAt: Date.now() } : null);
    setGeneratingIndex(-1);
  }, []);

  // Computed values
  const orderedWidgets = useMemo(() => plan ? [...plan.widgets].sort((a, b) => a.order - b.order) : [], [plan]);

  const canMoveUp = useCallback((tempId) => plan ? plan.widgets.findIndex(w => w.tempId === tempId) > 0 : false, [plan]);

  const canMoveDown = useCallback((tempId) => {
    if (!plan) return false;
    const idx = plan.widgets.findIndex(w => w.tempId === tempId);
    return idx >= 0 && idx < plan.widgets.length - 1;
  }, [plan]);

  const getWidgetConnections = useCallback((tempId) => {
    if (!plan) return { incoming: [], outgoing: [] };
    return {
      incoming: plan.connections.filter(c => c.toWidget === tempId),
      outgoing: plan.connections.filter(c => c.fromWidget === tempId),
    };
  }, [plan]);

  const isGenerating = useMemo(() => plan?.status === "generating" && generatingIndex >= 0, [plan, generatingIndex]);

  const currentGeneratingWidget = useMemo(() => {
    if (!plan || generatingIndex < 0 || generatingIndex >= plan.widgets.length) return null;
    return plan.widgets[generatingIndex];
  }, [plan, generatingIndex]);

  const progress = useMemo(() => {
    if (!plan || plan.widgets.length === 0) return { current: 0, total: 0, percent: 0 };
    const confirmed = plan.widgets.filter(w => w.status === "confirmed" || w.status === "saved").length;
    return { current: confirmed, total: plan.widgets.length, percent: Math.round((confirmed / plan.widgets.length) * 100) };
  }, [plan]);

  return {
    plan, generatingIndex, selectedWidgetId, error,
    initializePlan, clearPlan, setStatus,
    addWidget, updateWidget, removeWidget, selectWidget,
    reorderWidgets, moveWidgetUp, moveWidgetDown,
    addConnection, removeConnection,
    startGeneration, advanceGeneration, failGeneration, completeGeneration, setError,
    orderedWidgets, canMoveUp, canMoveDown, getWidgetConnections,
    isGenerating, currentGeneratingWidget, progress,
  };
}

export default usePipelinePlan;
