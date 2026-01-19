/**
 * Demo Data Service
 *
 * In-memory service for demo data that mirrors the DataAPI interface.
 * Works without Supabase connection - perfect for local development and demos.
 */

import {
  loadDataset,
  getAvailableDatasets,
  type DemoDatasetName,
} from '../data/demo';
import type {
  QueryOptions,
  QueryResult,
  Subscription,
  DataChangeEvent,
  WhereClause,
  OrderByClause,
} from '../types/data-api';

/**
 * DemoDataService - Read-only data service for demo datasets
 */
export class DemoDataService {
  private subscriptionCounter = 0;

  /**
   * Query demo data with filtering, sorting, and pagination
   */
  async query<T = Record<string, unknown>>(
    dataset: DemoDatasetName,
    options: QueryOptions = {}
  ): Promise<QueryResult<T>> {
    // Load the dataset
    let data = (await loadDataset(dataset)) as unknown as T[];

    // Apply filters
    if (options.where && options.where.length > 0) {
      data = this.applyFilters(data, options.where);
    }

    // Apply sorting
    if (options.orderBy && options.orderBy.length > 0) {
      data = this.applySorting(data, options.orderBy);
    }

    // Get total count before pagination
    const totalCount = data.length;

    // Apply pagination
    const offset = options.offset ?? 0;
    const limit = options.limit ?? 50;
    data = data.slice(offset, offset + limit);

    return {
      data,
      count: totalCount,
      hasMore: offset + data.length < totalCount,
    };
  }

  /**
   * Get a single record by ID
   */
  async get<T = Record<string, unknown>>(
    dataset: DemoDatasetName,
    id: string
  ): Promise<T | null> {
    const data = (await loadDataset(dataset)) as unknown as (T & { id: string })[];
    return data.find((item) => item.id === id) ?? null;
  }

  /**
   * Subscribe to demo data (returns immediately since data is static)
   */
  subscribe<T = Record<string, unknown>>(
    dataset: DemoDatasetName,
    callback: (data: T[], event: DataChangeEvent) => void,
    options: QueryOptions = {}
  ): Subscription {
    const subscriptionId = `demo_sub_${++this.subscriptionCounter}_${Date.now()}`;

    // Immediately fetch and return data
    this.query<T>(dataset, options).then((result) => {
      callback(result.data, {
        type: 'insert',
        timestamp: Date.now(),
      });
    });

    // Return a no-op unsubscribe since data is static
    return {
      id: subscriptionId,
      unsubscribe: () => {
        // No-op for static demo data
      },
    };
  }

  /**
   * Create operation - throws error (read-only)
   */
  async create<T>(_dataset: DemoDatasetName, _data: Partial<T>): Promise<T> {
    throw new Error('Demo data is read-only. Create operations are not supported.');
  }

  /**
   * Update operation - throws error (read-only)
   */
  async update<T>(
    _dataset: DemoDatasetName,
    _id: string,
    _data: Partial<T>
  ): Promise<T> {
    throw new Error('Demo data is read-only. Update operations are not supported.');
  }

  /**
   * Delete operation - throws error (read-only)
   */
  async delete(_dataset: DemoDatasetName, _id: string): Promise<void> {
    throw new Error('Demo data is read-only. Delete operations are not supported.');
  }

  /**
   * Check if a dataset exists
   */
  isValidDataset(name: string): name is DemoDatasetName {
    return getAvailableDatasets().includes(name as DemoDatasetName);
  }

  /**
   * Get list of available demo datasets
   */
  getDatasets(): DemoDatasetName[] {
    return getAvailableDatasets();
  }

  // ============================================
  // Private Helper Methods
  // ============================================

  /**
   * Apply where filters to data
   */
  private applyFilters<T>(data: T[], filters: WhereClause[]): T[] {
    return data.filter((item) => {
      return filters.every((filter) => {
        const value = (item as Record<string, unknown>)[filter.field];
        return this.evaluateCondition(value, filter.operator, filter.value);
      });
    });
  }

  /**
   * Evaluate a single filter condition
   */
  private evaluateCondition(
    value: unknown,
    operator: WhereClause['operator'],
    filterValue: unknown
  ): boolean {
    switch (operator) {
      case 'eq':
        return value === filterValue;
      case 'neq':
        return value !== filterValue;
      case 'gt':
        return typeof value === 'number' && typeof filterValue === 'number'
          ? value > filterValue
          : String(value) > String(filterValue);
      case 'gte':
        return typeof value === 'number' && typeof filterValue === 'number'
          ? value >= filterValue
          : String(value) >= String(filterValue);
      case 'lt':
        return typeof value === 'number' && typeof filterValue === 'number'
          ? value < filterValue
          : String(value) < String(filterValue);
      case 'lte':
        return typeof value === 'number' && typeof filterValue === 'number'
          ? value <= filterValue
          : String(value) <= String(filterValue);
      case 'in':
        return Array.isArray(filterValue)
          ? filterValue.includes(value)
          : false;
      case 'contains':
        if (Array.isArray(value)) {
          return value.some((v) =>
            String(v).toLowerCase().includes(String(filterValue).toLowerCase())
          );
        }
        return String(value).toLowerCase().includes(String(filterValue).toLowerCase());
      case 'ilike':
        return String(value).toLowerCase().includes(String(filterValue).toLowerCase());
      default:
        return true;
    }
  }

  /**
   * Apply sorting to data
   */
  private applySorting<T>(data: T[], orderBy: OrderByClause[]): T[] {
    return [...data].sort((a, b) => {
      for (const order of orderBy) {
        const aVal = (a as Record<string, unknown>)[order.field];
        const bVal = (b as Record<string, unknown>)[order.field];

        let comparison = 0;

        if (aVal === null || aVal === undefined) {
          comparison = 1;
        } else if (bVal === null || bVal === undefined) {
          comparison = -1;
        } else if (typeof aVal === 'number' && typeof bVal === 'number') {
          comparison = aVal - bVal;
        } else if (typeof aVal === 'boolean' && typeof bVal === 'boolean') {
          comparison = aVal === bVal ? 0 : aVal ? -1 : 1;
        } else {
          comparison = String(aVal).localeCompare(String(bVal));
        }

        if (comparison !== 0) {
          return order.direction === 'desc' ? -comparison : comparison;
        }
      }
      return 0;
    });
  }
}

// ============================================
// Singleton Instance
// ============================================

let serviceInstance: DemoDataService | null = null;

/**
 * Get the DemoDataService singleton
 */
export function getDemoDataService(): DemoDataService {
  if (!serviceInstance) {
    serviceInstance = new DemoDataService();
  }
  return serviceInstance;
}
