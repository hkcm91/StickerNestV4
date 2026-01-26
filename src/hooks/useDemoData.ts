/**
 * StickerNest v4 - useDemoData Hook
 *
 * Hook for widgets to access demo data when in demo mode.
 * Provides read-only access to demo datasets.
 */

import { useContext, createContext, useMemo, useCallback } from 'react';
import type { DemoDataset } from '../services/api/store';

// ==================
// Types
// ==================

interface DemoDataContextValue {
  isDemoMode: boolean;
  getDemoData: (sourceId: string) => DemoDataset | null;
  getAllDemoData: () => Record<string, DemoDataset>;
  hasDemoData: (sourceId: string) => boolean;
  handleDemoWrite: (sourceId: string, operation: string) => void;
}

// ==================
// Context
// ==================

export const DemoDataContext = createContext<DemoDataContextValue>({
  isDemoMode: false,
  getDemoData: () => null,
  getAllDemoData: () => ({}),
  hasDemoData: () => false,
  handleDemoWrite: () => {},
});

// ==================
// Hook
// ==================

/**
 * Hook for widgets to access demo data
 *
 * @example
 * ```tsx
 * const { isDemoMode, getDemoData, handleDemoWrite } = useDemoData();
 *
 * // Check if in demo mode
 * if (isDemoMode) {
 *   // Get demo data for this widget's data source
 *   const data = getDemoData('products');
 *   if (data) {
 *     setItems(data.rows);
 *   }
 * }
 *
 * // Handle write attempts
 * const handleSave = () => {
 *   if (isDemoMode) {
 *     handleDemoWrite('products', 'save');
 *     return; // Don't actually save
 *   }
 *   // Actual save logic
 * };
 * ```
 */
export function useDemoData(): DemoDataContextValue {
  return useContext(DemoDataContext);
}

/**
 * Hook for getting typed demo data for a specific schema
 *
 * @example
 * ```tsx
 * const products = useDemoDataset<Product>('products');
 * // products.rows is typed as Product[]
 * ```
 */
export function useDemoDataset<T = Record<string, unknown>>(
  sourceId: string
): {
  isDemoMode: boolean;
  data: T[] | null;
  schema: Record<string, string> | null;
  isAvailable: boolean;
  handleWrite: (operation: string) => void;
} {
  const { isDemoMode, getDemoData, hasDemoData, handleDemoWrite } = useDemoData();

  const dataset = useMemo(() => getDemoData(sourceId), [getDemoData, sourceId]);

  const handleWrite = useCallback(
    (operation: string) => handleDemoWrite(sourceId, operation),
    [handleDemoWrite, sourceId]
  );

  return {
    isDemoMode,
    data: dataset?.rows as T[] | null,
    schema: dataset?.schema ?? null,
    isAvailable: hasDemoData(sourceId),
    handleWrite,
  };
}

/**
 * Helper to create demo data for a widget
 */
export function createDemoDataset<T extends Record<string, unknown>>(
  type: DemoDataset['type'],
  schema: Record<keyof T, 'string' | 'number' | 'date' | 'boolean'>,
  rows: T[]
): DemoDataset {
  return {
    type,
    schema: schema as Record<string, 'string' | 'number' | 'date' | 'boolean'>,
    rows,
  };
}

// ==================
// Sample Demo Data Generators
// ==================

/**
 * Generate sample task demo data
 */
export function generateTaskDemoData(count: number = 10): DemoDataset {
  const statuses = ['todo', 'in_progress', 'done'];
  const priorities = ['low', 'medium', 'high'];
  const tasks = [
    'Review project proposal',
    'Update documentation',
    'Fix login bug',
    'Design new feature',
    'Write unit tests',
    'Deploy to staging',
    'Client meeting',
    'Code review',
    'Database migration',
    'Performance optimization',
  ];

  const rows = Array.from({ length: count }, (_, i) => ({
    id: `task-${i + 1}`,
    title: tasks[i % tasks.length],
    status: statuses[Math.floor(Math.random() * statuses.length)],
    priority: priorities[Math.floor(Math.random() * priorities.length)],
    dueDate: new Date(Date.now() + Math.random() * 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0],
    completed: Math.random() > 0.6,
  }));

  return {
    type: 'tasks',
    schema: {
      id: 'string',
      title: 'string',
      status: 'string',
      priority: 'string',
      dueDate: 'date',
      completed: 'boolean',
    },
    rows,
  };
}

/**
 * Generate sample product demo data
 */
export function generateProductDemoData(count: number = 10): DemoDataset {
  const categories = ['Electronics', 'Clothing', 'Books', 'Home', 'Sports'];
  const products = [
    { name: 'Wireless Headphones', base: 79.99 },
    { name: 'Smart Watch', base: 199.99 },
    { name: 'Running Shoes', base: 89.99 },
    { name: 'Desk Lamp', base: 39.99 },
    { name: 'Notebook Set', base: 12.99 },
    { name: 'Yoga Mat', base: 29.99 },
    { name: 'Coffee Maker', base: 49.99 },
    { name: 'Backpack', base: 59.99 },
    { name: 'Plant Pot', base: 24.99 },
    { name: 'Water Bottle', base: 19.99 },
  ];

  const rows = Array.from({ length: count }, (_, i) => {
    const product = products[i % products.length];
    return {
      id: `prod-${i + 1}`,
      name: product.name,
      price: product.base + Math.random() * 20,
      category: categories[Math.floor(Math.random() * categories.length)],
      inStock: Math.random() > 0.2,
      quantity: Math.floor(Math.random() * 100),
    };
  });

  return {
    type: 'products',
    schema: {
      id: 'string',
      name: 'string',
      price: 'number',
      category: 'string',
      inStock: 'boolean',
      quantity: 'number',
    },
    rows,
  };
}

/**
 * Generate sample contact demo data
 */
export function generateContactDemoData(count: number = 10): DemoDataset {
  const firstNames = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry'];
  const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller'];
  const companies = ['Acme Inc', 'Tech Corp', 'Global Ltd', 'Startup IO', 'Design Co'];

  const rows = Array.from({ length: count }, (_, i) => {
    const first = firstNames[Math.floor(Math.random() * firstNames.length)];
    const last = lastNames[Math.floor(Math.random() * lastNames.length)];
    return {
      id: `contact-${i + 1}`,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}@example.com`,
      company: companies[Math.floor(Math.random() * companies.length)],
      phone: `+1 ${Math.floor(Math.random() * 900 + 100)}-${Math.floor(Math.random() * 900 + 100)}-${Math.floor(Math.random() * 9000 + 1000)}`,
      isVIP: Math.random() > 0.8,
    };
  });

  return {
    type: 'contacts',
    schema: {
      id: 'string',
      name: 'string',
      email: 'string',
      company: 'string',
      phone: 'string',
      isVIP: 'boolean',
    },
    rows,
  };
}

export default useDemoData;
