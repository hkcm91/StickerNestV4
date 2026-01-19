/**
 * Demo Data Module
 *
 * Central exports for demo datasets with lazy loading.
 * These datasets are available without Supabase connection.
 */

// Types for demo data records
export interface DemoProduct {
  id: string;
  name: string;
  description: string;
  price_cents: number;
  image_url: string;
  product_type: 'sticker' | 'template' | 'bundle';
  category: string;
  tags: string[];
  in_stock: boolean;
  created_at: string;
}

export interface DemoTask {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high';
  due_date: string;
  assignee: string;
  tags: string[];
  created_at: string;
}

export interface DemoContact {
  id: string;
  name: string;
  email: string;
  company: string;
  role: string;
  phone: string;
  avatar_url: string;
  tags: string[];
  created_at: string;
}

// Dataset names
export type DemoDatasetName = 'products' | 'tasks' | 'contacts';

// Type mapping for datasets
export interface DemoDatasetTypes {
  products: DemoProduct;
  tasks: DemoTask;
  contacts: DemoContact;
}

// Cache for loaded data
const dataCache: Partial<Record<DemoDatasetName, unknown[]>> = {};

/**
 * Lazy load demo products data
 */
export async function loadProducts(): Promise<DemoProduct[]> {
  if (dataCache.products) {
    return dataCache.products as DemoProduct[];
  }
  const data = await import('./products.json');
  dataCache.products = data.default;
  return data.default as DemoProduct[];
}

/**
 * Lazy load demo tasks data
 */
export async function loadTasks(): Promise<DemoTask[]> {
  if (dataCache.tasks) {
    return dataCache.tasks as DemoTask[];
  }
  const data = await import('./tasks.json');
  dataCache.tasks = data.default;
  return data.default as DemoTask[];
}

/**
 * Lazy load demo contacts data
 */
export async function loadContacts(): Promise<DemoContact[]> {
  if (dataCache.contacts) {
    return dataCache.contacts as DemoContact[];
  }
  const data = await import('./contacts.json');
  dataCache.contacts = data.default;
  return data.default as DemoContact[];
}

/**
 * Load a dataset by name with lazy loading
 */
export async function loadDataset<T extends DemoDatasetName>(
  name: T
): Promise<DemoDatasetTypes[T][]> {
  switch (name) {
    case 'products':
      return loadProducts() as Promise<DemoDatasetTypes[T][]>;
    case 'tasks':
      return loadTasks() as Promise<DemoDatasetTypes[T][]>;
    case 'contacts':
      return loadContacts() as Promise<DemoDatasetTypes[T][]>;
    default:
      throw new Error(`Unknown demo dataset: ${name}`);
  }
}

/**
 * Get all available demo dataset names
 */
export function getAvailableDatasets(): DemoDatasetName[] {
  return ['products', 'tasks', 'contacts'];
}

/**
 * Get dataset metadata (column definitions)
 */
export function getDatasetSchema(name: DemoDatasetName): {
  columns: { key: string; label: string; type: string }[];
  primaryKey: string;
  displayName: string;
} {
  switch (name) {
    case 'products':
      return {
        displayName: 'Products',
        primaryKey: 'id',
        columns: [
          { key: 'id', label: 'ID', type: 'string' },
          { key: 'name', label: 'Name', type: 'string' },
          { key: 'description', label: 'Description', type: 'string' },
          { key: 'price_cents', label: 'Price', type: 'currency' },
          { key: 'product_type', label: 'Type', type: 'string' },
          { key: 'category', label: 'Category', type: 'string' },
          { key: 'tags', label: 'Tags', type: 'array' },
          { key: 'in_stock', label: 'In Stock', type: 'boolean' },
          { key: 'created_at', label: 'Created', type: 'date' },
        ],
      };
    case 'tasks':
      return {
        displayName: 'Tasks',
        primaryKey: 'id',
        columns: [
          { key: 'id', label: 'ID', type: 'string' },
          { key: 'title', label: 'Title', type: 'string' },
          { key: 'description', label: 'Description', type: 'string' },
          { key: 'status', label: 'Status', type: 'status' },
          { key: 'priority', label: 'Priority', type: 'priority' },
          { key: 'due_date', label: 'Due Date', type: 'date' },
          { key: 'assignee', label: 'Assignee', type: 'string' },
          { key: 'tags', label: 'Tags', type: 'array' },
          { key: 'created_at', label: 'Created', type: 'date' },
        ],
      };
    case 'contacts':
      return {
        displayName: 'Contacts',
        primaryKey: 'id',
        columns: [
          { key: 'id', label: 'ID', type: 'string' },
          { key: 'name', label: 'Name', type: 'string' },
          { key: 'email', label: 'Email', type: 'email' },
          { key: 'company', label: 'Company', type: 'string' },
          { key: 'role', label: 'Role', type: 'string' },
          { key: 'phone', label: 'Phone', type: 'phone' },
          { key: 'tags', label: 'Tags', type: 'array' },
          { key: 'created_at', label: 'Created', type: 'date' },
        ],
      };
    default:
      throw new Error(`Unknown demo dataset: ${name}`);
  }
}

/**
 * Clear the cache (useful for testing)
 */
export function clearCache(): void {
  Object.keys(dataCache).forEach((key) => {
    delete dataCache[key as DemoDatasetName];
  });
}
