/**
 * StickerNest - Connection Validation Hook
 *
 * Provides real-time validation for pipeline connections using the existing
 * PipelineValidator infrastructure. Returns validation state for:
 * - Existing connections (for visual error indicators)
 * - Proposed new connections (for drag preview validation)
 */

import { useMemo, useCallback } from 'react';
import type { Pipeline, PipelineConnection } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import {
  getPipelineValidator,
  type ValidationResult,
  type ValidationIssue,
  areTypesCompatible,
} from '../../runtime/PipelineValidator';

export interface ConnectionValidationState {
  /** Whether the connection is valid */
  valid: boolean;
  /** Error message if invalid */
  message?: string;
  /** Full validation issues */
  issues?: ValidationIssue[];
}

export interface UseConnectionValidationResult {
  /** Map of connection ID to validation state */
  connectionValidation: Map<string, ConnectionValidationState>;
  /** Validate a proposed new connection (for drag preview) */
  validateNewConnection: (
    fromNodeId: string,
    fromPortName: string,
    toNodeId: string,
    toPortName: string
  ) => ConnectionValidationState;
  /** Full pipeline validation result */
  pipelineValidation: ValidationResult | null;
  /** Register a widget manifest for validation */
  registerManifest: (widgetDefId: string, manifest: WidgetManifest) => void;
}

export function useConnectionValidation(
  pipeline: Pipeline | null,
  widgetDefIdMap: Map<string, string>,
  manifests?: Map<string, WidgetManifest>
): UseConnectionValidationResult {
  const validator = useMemo(() => getPipelineValidator(), []);

  // Register manifests with validator
  useMemo(() => {
    if (manifests) {
      manifests.forEach((manifest, defId) => {
        validator.registerManifest(defId, manifest);
      });
    }
  }, [manifests, validator]);

  // Register a new manifest
  const registerManifest = useCallback((widgetDefId: string, manifest: WidgetManifest) => {
    validator.registerManifest(widgetDefId, manifest);
  }, [validator]);

  // Validate the entire pipeline
  const pipelineValidation = useMemo(() => {
    if (!pipeline) return null;
    return validator.validatePipeline(pipeline, widgetDefIdMap);
  }, [pipeline, widgetDefIdMap, validator]);

  // Build validation state map for each connection
  const connectionValidation = useMemo(() => {
    const validationMap = new Map<string, ConnectionValidationState>();

    if (!pipelineValidation || !pipeline) return validationMap;

    // Check each connection for issues
    pipeline.connections.forEach(conn => {
      const issues = [
        ...pipelineValidation.issues,
        ...pipelineValidation.warnings,
      ].filter(issue => issue.connectionId === conn.id);

      if (issues.length > 0) {
        const errors = issues.filter(i => i.severity === 'error');
        const warnings = issues.filter(i => i.severity === 'warning');

        validationMap.set(conn.id, {
          valid: errors.length === 0,
          message: errors[0]?.message || warnings[0]?.message,
          issues,
        });
      } else {
        validationMap.set(conn.id, { valid: true });
      }
    });

    return validationMap;
  }, [pipeline, pipelineValidation]);

  // Validate a proposed new connection
  const validateNewConnection = useCallback((
    fromNodeId: string,
    fromPortName: string,
    toNodeId: string,
    toPortName: string
  ): ConnectionValidationState => {
    if (!pipeline) {
      return { valid: false, message: 'No active pipeline' };
    }

    // Self-connection check
    if (fromNodeId === toNodeId) {
      return { valid: false, message: 'Cannot connect a node to itself' };
    }

    // Check if connection already exists
    const exists = pipeline.connections.some(
      conn =>
        conn.from.nodeId === fromNodeId &&
        conn.from.portName === fromPortName &&
        conn.to.nodeId === toNodeId &&
        conn.to.portName === toPortName
    );

    if (exists) {
      return { valid: false, message: 'Connection already exists' };
    }

    // Use validator for comprehensive validation
    const result = validator.validateNewConnection(
      fromNodeId,
      fromPortName,
      toNodeId,
      toPortName,
      pipeline,
      widgetDefIdMap
    );

    if (!result.isValid) {
      return {
        valid: false,
        message: result.issues[0]?.message || 'Invalid connection',
        issues: result.issues,
      };
    }

    if (result.warnings.length > 0) {
      return {
        valid: true,
        message: result.warnings[0]?.message,
        issues: result.warnings,
      };
    }

    return { valid: true };
  }, [pipeline, widgetDefIdMap, validator]);

  return {
    connectionValidation,
    validateNewConnection,
    pipelineValidation,
    registerManifest,
  };
}

/**
 * Get validation color based on state
 */
export function getValidationColor(state: ConnectionValidationState | undefined): string {
  if (!state) return 'rgba(139, 92, 246, 0.4)'; // Default purple
  if (!state.valid) return '#EF4444'; // Red for errors
  if (state.message) return '#F59E0B'; // Amber for warnings
  return '#10B981'; // Green for valid
}

/**
 * Check type compatibility (re-exported from PipelineValidator)
 */
export { areTypesCompatible };

export default useConnectionValidation;
