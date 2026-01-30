/**
 * StickerNest v5 - Platform Data Module
 *
 * Exports data source services and utilities for connecting
 * to external data providers.
 *
 * @module platform/data
 * @version 5.0.0
 */

export { DataSourceService, getDataSourceService, clearDataSourceServices } from './DataSourceService';

// Re-export types for convenience
export type {
  IDataSourceService,
  DataSource,
  DataProvider,
  ConnectionStatus,
  DataSchema,
  DataField,
  DataFieldType,
  DataRelation,
  DataQuery,
  DataFilter,
  FilterOperator,
  DataSort,
  DataQueryResult,
  DataCredentials,
} from '../types';
