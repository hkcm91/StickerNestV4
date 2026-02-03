/**
 * StickerNest Widget Lab - Prefab Test Service
 *
 * Tests widget prefabs (saved configurations):
 * - Prefab instantiation and loading
 * - Configuration validation
 * - State restoration
 * - Cross-version compatibility
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';

// =============================================================================
// TYPES
// =============================================================================

export interface WidgetPrefab {
  id: string;
  name: string;
  description?: string;
  widgetType: string;
  version: string;
  savedState: Record<string, unknown>;
  savedInputs: Record<string, unknown>;
  metadata: {
    createdAt: string;
    updatedAt: string;
    author?: string;
    tags?: string[];
  };
}

export interface PrefabTestResult {
  prefabId: string;
  prefabName: string;
  passed: boolean;
  tests: PrefabTest[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
  };
  recommendations: string[];
}

export interface PrefabTest {
  name: string;
  category: 'instantiation' | 'state' | 'inputs' | 'compatibility' | 'validation';
  passed: boolean;
  message: string;
  details?: Record<string, unknown>;
  severity?: 'error' | 'warning' | 'info';
}

export interface PrefabCompatibilityReport {
  compatible: boolean;
  prefabVersion: string;
  currentManifestVersion: string;
  issues: CompatibilityIssue[];
  migrationSuggestions: string[];
}

export interface CompatibilityIssue {
  type: 'missing_field' | 'type_mismatch' | 'removed_input' | 'schema_change';
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class PrefabTestService {
  private savedPrefabs: Map<string, WidgetPrefab> = new Map();

  /**
   * Create a prefab from current widget state
   */
  createPrefab(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    name: string,
    description?: string
  ): WidgetPrefab {
    const prefab: WidgetPrefab = {
      id: `prefab-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name,
      description,
      widgetType: manifest?.type || widget.type || 'unknown',
      version: manifest?.version || '1.0.0',
      savedState: { ...widget.state },
      savedInputs: { ...widget.inputs },
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        author: 'Widget Lab User',
        tags: [],
      },
    };

    this.savedPrefabs.set(prefab.id, prefab);
    return prefab;
  }

  /**
   * Get all saved prefabs
   */
  getPrefabs(): WidgetPrefab[] {
    return Array.from(this.savedPrefabs.values());
  }

  /**
   * Get a specific prefab by ID
   */
  getPrefab(prefabId: string): WidgetPrefab | null {
    return this.savedPrefabs.get(prefabId) || null;
  }

  /**
   * Delete a prefab
   */
  deletePrefab(prefabId: string): boolean {
    return this.savedPrefabs.delete(prefabId);
  }

  /**
   * Run comprehensive prefab tests
   */
  async runPrefabTests(
    prefab: WidgetPrefab,
    manifest: WidgetManifest | null
  ): Promise<PrefabTestResult> {
    const tests: PrefabTest[] = [];
    const recommendations: string[] = [];

    // Test 1: Validate prefab structure
    tests.push(this.testPrefabStructure(prefab));

    // Test 2: Check state restoration
    tests.push(this.testStateRestoration(prefab, manifest));

    // Test 3: Check input validity
    tests.push(...this.testInputValidity(prefab, manifest));

    // Test 4: Check version compatibility
    const compatibilityTest = this.testVersionCompatibility(prefab, manifest);
    tests.push(compatibilityTest);

    // Test 5: Validate metadata
    tests.push(this.testMetadataValidity(prefab));

    // Test 6: Check for deprecated fields
    tests.push(this.testDeprecatedFields(prefab, manifest));

    // Generate recommendations based on test results
    const failedTests = tests.filter(t => !t.passed);
    const warningTests = tests.filter(t => t.severity === 'warning');

    if (failedTests.length > 0) {
      recommendations.push('Fix critical issues before using this prefab in production');
    }

    if (warningTests.length > 0) {
      recommendations.push('Review warnings to ensure optimal prefab configuration');
    }

    if (!compatibilityTest.passed) {
      recommendations.push('Consider migrating this prefab to the current manifest version');
    }

    const summary = {
      total: tests.length,
      passed: tests.filter(t => t.passed).length,
      failed: tests.filter(t => !t.passed && t.severity !== 'warning').length,
      warnings: tests.filter(t => t.severity === 'warning').length,
    };

    return {
      prefabId: prefab.id,
      prefabName: prefab.name,
      passed: summary.failed === 0,
      tests,
      summary,
      recommendations,
    };
  }

  /**
   * Test prefab structure validity
   */
  private testPrefabStructure(prefab: WidgetPrefab): PrefabTest {
    const requiredFields = ['id', 'name', 'widgetType', 'version', 'savedState', 'savedInputs', 'metadata'];
    const missingFields = requiredFields.filter(field => !(field in prefab));

    if (missingFields.length > 0) {
      return {
        name: 'Prefab Structure',
        category: 'validation',
        passed: false,
        message: `Missing required fields: ${missingFields.join(', ')}`,
        severity: 'error',
      };
    }

    return {
      name: 'Prefab Structure',
      category: 'validation',
      passed: true,
      message: 'All required fields present',
    };
  }

  /**
   * Test state restoration capability
   */
  private testStateRestoration(prefab: WidgetPrefab, manifest: WidgetManifest | null): PrefabTest {
    if (!manifest?.stateSchema) {
      return {
        name: 'State Restoration',
        category: 'state',
        passed: true,
        message: 'No state schema defined, state restoration is flexible',
        severity: 'info',
      };
    }

    const schemaFields = manifest.stateSchema.fields || [];
    const stateKeys = Object.keys(prefab.savedState);
    const missingRequiredFields: string[] = [];

    for (const field of schemaFields) {
      if (field.required && !stateKeys.includes(field.name)) {
        missingRequiredFields.push(field.name);
      }
    }

    if (missingRequiredFields.length > 0) {
      return {
        name: 'State Restoration',
        category: 'state',
        passed: false,
        message: `Missing required state fields: ${missingRequiredFields.join(', ')}`,
        details: { missingFields: missingRequiredFields },
        severity: 'error',
      };
    }

    return {
      name: 'State Restoration',
      category: 'state',
      passed: true,
      message: 'All required state fields are present',
    };
  }

  /**
   * Test input validity against manifest
   */
  private testInputValidity(prefab: WidgetPrefab, manifest: WidgetManifest | null): PrefabTest[] {
    const tests: PrefabTest[] = [];

    if (!manifest?.inputs) {
      tests.push({
        name: 'Input Validation',
        category: 'inputs',
        passed: true,
        message: 'No inputs defined in manifest',
        severity: 'info',
      });
      return tests;
    }

    const manifestInputs = Object.keys(manifest.inputs);
    const prefabInputs = Object.keys(prefab.savedInputs);

    // Check for unknown inputs
    const unknownInputs = prefabInputs.filter(i => !manifestInputs.includes(i));
    if (unknownInputs.length > 0) {
      tests.push({
        name: 'Unknown Inputs',
        category: 'inputs',
        passed: false,
        message: `Prefab contains inputs not defined in manifest: ${unknownInputs.join(', ')}`,
        details: { unknownInputs },
        severity: 'warning',
      });
    }

    // Check for missing required inputs
    const requiredInputs = manifestInputs.filter(i => manifest.inputs?.[i]?.required);
    const missingRequired = requiredInputs.filter(i => !(i in prefab.savedInputs));
    if (missingRequired.length > 0) {
      tests.push({
        name: 'Missing Required Inputs',
        category: 'inputs',
        passed: false,
        message: `Missing required inputs: ${missingRequired.join(', ')}`,
        details: { missingInputs: missingRequired },
        severity: 'error',
      });
    }

    // Check input type compatibility
    for (const inputName of prefabInputs) {
      const inputDef = manifest.inputs[inputName];
      if (inputDef) {
        const value = prefab.savedInputs[inputName];
        const typeCheck = this.checkTypeCompatibility(value, inputDef.type);
        if (!typeCheck.compatible) {
          tests.push({
            name: `Input Type: ${inputName}`,
            category: 'inputs',
            passed: false,
            message: typeCheck.message,
            severity: 'error',
          });
        }
      }
    }

    if (tests.length === 0) {
      tests.push({
        name: 'Input Validation',
        category: 'inputs',
        passed: true,
        message: 'All inputs are valid',
      });
    }

    return tests;
  }

  /**
   * Check type compatibility
   */
  private checkTypeCompatibility(
    value: unknown,
    expectedType: string
  ): { compatible: boolean; message: string } {
    const actualType = typeof value;

    switch (expectedType) {
      case 'string':
        return {
          compatible: actualType === 'string',
          message: actualType === 'string' ? 'Type matches' : `Expected string, got ${actualType}`,
        };
      case 'number':
        return {
          compatible: actualType === 'number',
          message: actualType === 'number' ? 'Type matches' : `Expected number, got ${actualType}`,
        };
      case 'boolean':
        return {
          compatible: actualType === 'boolean',
          message: actualType === 'boolean' ? 'Type matches' : `Expected boolean, got ${actualType}`,
        };
      case 'object':
        return {
          compatible: actualType === 'object' && value !== null,
          message: actualType === 'object' && value !== null ? 'Type matches' : `Expected object, got ${actualType}`,
        };
      case 'array':
        return {
          compatible: Array.isArray(value),
          message: Array.isArray(value) ? 'Type matches' : `Expected array, got ${actualType}`,
        };
      default:
        return { compatible: true, message: 'Type check skipped for complex type' };
    }
  }

  /**
   * Test version compatibility
   */
  private testVersionCompatibility(prefab: WidgetPrefab, manifest: WidgetManifest | null): PrefabTest {
    if (!manifest?.version) {
      return {
        name: 'Version Compatibility',
        category: 'compatibility',
        passed: true,
        message: 'No manifest version to compare',
        severity: 'info',
      };
    }

    const prefabVersion = this.parseVersion(prefab.version);
    const manifestVersion = this.parseVersion(manifest.version);

    if (!prefabVersion || !manifestVersion) {
      return {
        name: 'Version Compatibility',
        category: 'compatibility',
        passed: false,
        message: 'Unable to parse version strings',
        severity: 'warning',
      };
    }

    // Major version mismatch is a breaking change
    if (prefabVersion.major !== manifestVersion.major) {
      return {
        name: 'Version Compatibility',
        category: 'compatibility',
        passed: false,
        message: `Major version mismatch: prefab v${prefab.version} vs manifest v${manifest.version}`,
        details: { prefabVersion: prefab.version, manifestVersion: manifest.version },
        severity: 'error',
      };
    }

    // Minor version difference - prefab might be missing features
    if (prefabVersion.minor < manifestVersion.minor) {
      return {
        name: 'Version Compatibility',
        category: 'compatibility',
        passed: true,
        message: `Prefab is older (v${prefab.version}) than manifest (v${manifest.version}). New features may not be configured.`,
        severity: 'warning',
      };
    }

    return {
      name: 'Version Compatibility',
      category: 'compatibility',
      passed: true,
      message: 'Version is compatible',
    };
  }

  /**
   * Parse semantic version string
   */
  private parseVersion(version: string): { major: number; minor: number; patch: number } | null {
    const match = version.match(/^(\d+)\.(\d+)\.(\d+)/);
    if (!match) return null;
    return {
      major: parseInt(match[1], 10),
      minor: parseInt(match[2], 10),
      patch: parseInt(match[3], 10),
    };
  }

  /**
   * Test metadata validity
   */
  private testMetadataValidity(prefab: WidgetPrefab): PrefabTest {
    const metadata = prefab.metadata;

    if (!metadata.createdAt || !metadata.updatedAt) {
      return {
        name: 'Metadata Validity',
        category: 'validation',
        passed: false,
        message: 'Missing timestamp metadata',
        severity: 'warning',
      };
    }

    // Validate date formats
    const createdDate = new Date(metadata.createdAt);
    const updatedDate = new Date(metadata.updatedAt);

    if (isNaN(createdDate.getTime()) || isNaN(updatedDate.getTime())) {
      return {
        name: 'Metadata Validity',
        category: 'validation',
        passed: false,
        message: 'Invalid date format in metadata',
        severity: 'warning',
      };
    }

    if (updatedDate < createdDate) {
      return {
        name: 'Metadata Validity',
        category: 'validation',
        passed: false,
        message: 'Updated date is before created date',
        severity: 'warning',
      };
    }

    return {
      name: 'Metadata Validity',
      category: 'validation',
      passed: true,
      message: 'Metadata is valid',
    };
  }

  /**
   * Test for deprecated fields
   */
  private testDeprecatedFields(prefab: WidgetPrefab, manifest: WidgetManifest | null): PrefabTest {
    // Check if manifest defines deprecated fields
    const deprecatedInputs: string[] = [];
    const deprecatedState: string[] = [];

    if (manifest?.inputs) {
      for (const [name, input] of Object.entries(manifest.inputs)) {
        if (input.deprecated && name in prefab.savedInputs) {
          deprecatedInputs.push(name);
        }
      }
    }

    if (manifest?.stateSchema?.fields) {
      for (const field of manifest.stateSchema.fields) {
        if (field.deprecated && field.name in prefab.savedState) {
          deprecatedState.push(field.name);
        }
      }
    }

    const allDeprecated = [...deprecatedInputs, ...deprecatedState];

    if (allDeprecated.length > 0) {
      return {
        name: 'Deprecated Fields',
        category: 'compatibility',
        passed: true,
        message: `Prefab uses deprecated fields: ${allDeprecated.join(', ')}`,
        details: { deprecatedInputs, deprecatedState },
        severity: 'warning',
      };
    }

    return {
      name: 'Deprecated Fields',
      category: 'compatibility',
      passed: true,
      message: 'No deprecated fields in use',
    };
  }

  /**
   * Generate a compatibility report between prefab and manifest
   */
  generateCompatibilityReport(
    prefab: WidgetPrefab,
    manifest: WidgetManifest | null
  ): PrefabCompatibilityReport {
    const issues: CompatibilityIssue[] = [];
    const migrationSuggestions: string[] = [];

    if (!manifest) {
      return {
        compatible: false,
        prefabVersion: prefab.version,
        currentManifestVersion: 'unknown',
        issues: [{
          type: 'schema_change',
          field: 'manifest',
          message: 'No manifest available to check compatibility',
          severity: 'error',
        }],
        migrationSuggestions: ['Ensure a valid manifest is provided'],
      };
    }

    // Check for removed inputs
    if (manifest.inputs) {
      const currentInputs = Object.keys(manifest.inputs);
      for (const savedInput of Object.keys(prefab.savedInputs)) {
        if (!currentInputs.includes(savedInput)) {
          issues.push({
            type: 'removed_input',
            field: savedInput,
            message: `Input "${savedInput}" no longer exists in manifest`,
            severity: 'warning',
          });
          migrationSuggestions.push(`Remove "${savedInput}" from prefab or map to new input`);
        }
      }
    }

    // Check for state schema changes
    if (manifest.stateSchema?.fields) {
      const currentFields = manifest.stateSchema.fields.map(f => f.name);
      for (const savedField of Object.keys(prefab.savedState)) {
        if (!currentFields.includes(savedField)) {
          issues.push({
            type: 'missing_field',
            field: savedField,
            message: `State field "${savedField}" no longer exists in schema`,
            severity: 'warning',
          });
        }
      }

      // Check for new required fields
      for (const field of manifest.stateSchema.fields) {
        if (field.required && !(field.name in prefab.savedState)) {
          issues.push({
            type: 'missing_field',
            field: field.name,
            message: `New required field "${field.name}" is missing from prefab`,
            severity: 'error',
          });
          migrationSuggestions.push(`Add default value for "${field.name}" to prefab`);
        }
      }
    }

    const hasErrors = issues.some(i => i.severity === 'error');

    return {
      compatible: !hasErrors,
      prefabVersion: prefab.version,
      currentManifestVersion: manifest.version || 'unknown',
      issues,
      migrationSuggestions,
    };
  }

  /**
   * Apply a prefab to a widget instance
   */
  applyPrefab(
    widget: WidgetInstance,
    prefab: WidgetPrefab
  ): { success: boolean; widget: WidgetInstance; warnings: string[] } {
    const warnings: string[] = [];

    try {
      // Apply saved state
      const newState = { ...widget.state, ...prefab.savedState };

      // Apply saved inputs
      const newInputs = { ...widget.inputs, ...prefab.savedInputs };

      // Create updated widget
      const updatedWidget: WidgetInstance = {
        ...widget,
        state: newState,
        inputs: newInputs,
      };

      return {
        success: true,
        widget: updatedWidget,
        warnings,
      };
    } catch (error) {
      return {
        success: false,
        widget,
        warnings: [`Failed to apply prefab: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Export prefabs to JSON
   */
  exportPrefabs(): string {
    const prefabs = Array.from(this.savedPrefabs.values());
    return JSON.stringify(prefabs, null, 2);
  }

  /**
   * Import prefabs from JSON
   */
  importPrefabs(json: string): { imported: number; errors: string[] } {
    const errors: string[] = [];
    let imported = 0;

    try {
      const prefabs = JSON.parse(json);

      if (!Array.isArray(prefabs)) {
        return { imported: 0, errors: ['Invalid format: expected array of prefabs'] };
      }

      for (const prefab of prefabs) {
        if (this.isValidPrefab(prefab)) {
          this.savedPrefabs.set(prefab.id, prefab);
          imported++;
        } else {
          errors.push(`Invalid prefab: ${prefab.name || prefab.id || 'unknown'}`);
        }
      }
    } catch (error) {
      errors.push(`Parse error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return { imported, errors };
  }

  /**
   * Validate prefab structure
   */
  private isValidPrefab(prefab: unknown): prefab is WidgetPrefab {
    if (typeof prefab !== 'object' || prefab === null) return false;
    const p = prefab as Record<string, unknown>;
    return (
      typeof p.id === 'string' &&
      typeof p.name === 'string' &&
      typeof p.widgetType === 'string' &&
      typeof p.version === 'string' &&
      typeof p.savedState === 'object' &&
      typeof p.savedInputs === 'object' &&
      typeof p.metadata === 'object'
    );
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: PrefabTestService | null = null;

export function getPrefabTestService(): PrefabTestService {
  if (!instance) {
    instance = new PrefabTestService();
  }
  return instance;
}
