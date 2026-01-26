/**
 * StickerNest v4 - Demo Data Provider
 *
 * Context provider for demo datasets in sandbox mode.
 * Widgets use this to access demo data instead of real database connections.
 */

import React, { createContext, useContext, useCallback } from 'react';
import type { DemoDataset } from '../../../services/api/store';

// ==================
// Types
// ==================

interface DemoDataContextValue {
  /** Whether demo mode is active */
  isDemoMode: boolean;
  /** Get demo data for a specific data source */
  getDemoData: (sourceId: string) => DemoDataset | null;
  /** Get all demo datasets */
  getAllDemoData: () => Record<string, DemoDataset>;
  /** Check if a data source has demo data available */
  hasDemoData: (sourceId: string) => boolean;
  /** Handle write attempt in demo mode (no-op with notification) */
  handleDemoWrite: (sourceId: string, operation: string) => void;
}

interface DemoDataProviderProps {
  children: React.ReactNode;
  demoData?: Record<string, DemoDataset> | null;
}

// ==================
// Context
// ==================

const DemoDataContext = createContext<DemoDataContextValue>({
  isDemoMode: false,
  getDemoData: () => null,
  getAllDemoData: () => ({}),
  hasDemoData: () => false,
  handleDemoWrite: () => {},
});

// ==================
// Hook
// ==================

export function useDemoData(): DemoDataContextValue {
  return useContext(DemoDataContext);
}

// ==================
// Provider
// ==================

export const DemoDataProvider: React.FC<DemoDataProviderProps> = ({
  children,
  demoData,
}) => {
  const isDemoMode = true; // Always true in this context

  const getDemoData = useCallback((sourceId: string): DemoDataset | null => {
    return demoData?.[sourceId] ?? null;
  }, [demoData]);

  const getAllDemoData = useCallback((): Record<string, DemoDataset> => {
    return demoData ?? {};
  }, [demoData]);

  const hasDemoData = useCallback((sourceId: string): boolean => {
    return Boolean(demoData?.[sourceId]);
  }, [demoData]);

  const handleDemoWrite = useCallback((sourceId: string, operation: string): void => {
    console.log(`[Demo Mode] Write operation blocked: ${operation} on ${sourceId}`);

    // Show toast notification
    if (typeof window !== 'undefined' && (window as any).__demoToast) {
      (window as any).__demoToast();
    }
  }, []);

  const value: DemoDataContextValue = {
    isDemoMode,
    getDemoData,
    getAllDemoData,
    hasDemoData,
    handleDemoWrite,
  };

  return (
    <DemoDataContext.Provider value={value}>
      {children}
    </DemoDataContext.Provider>
  );
};

export default DemoDataProvider;
