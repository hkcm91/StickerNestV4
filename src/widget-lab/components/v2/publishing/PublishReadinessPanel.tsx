/**
 * StickerNest Widget Lab - Publish Readiness Panel
 *
 * Comprehensive pre-publish checklist showing:
 * - All compliance checks
 * - Test results summary
 * - Package validation
 * - Marketplace requirements
 */

import React, { useState, useCallback, useMemo } from 'react';
import { SNIcon } from '../../../../shared-ui/SNIcon';
import { theme } from '../../../theme';
import type { WidgetInstance } from '../../../../types/domain';
import type { WidgetManifest } from '../../../../types/manifest';
import type {
  WidgetTestReport,
  PublishReadinessReport,
} from '../../../types/testing.types';
import {
  getTestReportService,
  getProtocolComplianceService,
  getPackagingService,
} from '../../../services';
import type { PackageValidation, PackageAsset } from '../../../services/PackagingService';

// =============================================================================
// TYPES
// =============================================================================

export interface PublishReadinessPanelProps {
  widget: WidgetInstance | null;
  manifest: WidgetManifest | null;
  onClose?: () => void;
  onPublish?: () => void;
}

interface ChecklistItem {
  id: string;
  category: 'required' | 'recommended' | 'optional';
  label: string;
  description: string;
  status: 'pass' | 'fail' | 'warning' | 'pending';
  message?: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const PublishReadinessPanel: React.FC<PublishReadinessPanelProps> = ({
  widget,
  manifest,
  onClose,
  onPublish,
}) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [testReport, setTestReport] = useState<WidgetTestReport | null>(null);
  const [readinessReport, setReadinessReport] = useState<PublishReadinessReport | null>(null);
  const [packageValidation, setPackageValidation] = useState<PackageValidation | null>(null);
  const [assets, setAssets] = useState<PackageAsset[]>([]);

  // Calculate overall readiness
  const isReady = useMemo(() => {
    const requiredItems = checklist.filter(c => c.category === 'required');
    return requiredItems.length > 0 && requiredItems.every(c => c.status === 'pass');
  }, [checklist]);

  // Run full readiness analysis
  const runAnalysis = useCallback(async () => {
    if (!widget) return;

    setIsAnalyzing(true);
    const items: ChecklistItem[] = [];

    try {
      // 1. Manifest checks
      items.push({
        id: 'manifest-exists',
        category: 'required',
        label: 'Widget Manifest',
        description: 'Widget has a valid manifest',
        status: manifest ? 'pass' : 'fail',
        message: manifest ? 'Manifest found' : 'No manifest found',
      });

      if (manifest) {
        items.push({
          id: 'manifest-id',
          category: 'required',
          label: 'Widget ID',
          description: 'Unique identifier is set',
          status: manifest.id ? 'pass' : 'fail',
          message: manifest.id || 'Missing widget ID',
        });

        items.push({
          id: 'manifest-name',
          category: 'required',
          label: 'Widget Name',
          description: 'Display name is set',
          status: manifest.name ? 'pass' : 'fail',
          message: manifest.name || 'Missing widget name',
        });

        items.push({
          id: 'manifest-version',
          category: 'required',
          label: 'Version Number',
          description: 'Semantic version is set',
          status: manifest.version ? 'pass' : 'fail',
          message: manifest.version || 'Missing version',
        });

        items.push({
          id: 'manifest-description',
          category: 'recommended',
          label: 'Description',
          description: 'Widget description for marketplace',
          status: manifest.description ? 'pass' : 'warning',
          message: manifest.description || 'Add a description to improve discoverability',
        });

        items.push({
          id: 'manifest-author',
          category: 'recommended',
          label: 'Author Information',
          description: 'Author name or organization',
          status: manifest.author ? 'pass' : 'warning',
          message: manifest.author || 'Consider adding author info',
        });
      }

      // 2. Protocol compliance
      const code = widget.metadata?.generatedContent?.html || '';
      const complianceResult = await getProtocolComplianceService().runAllChecks(widget, manifest, code);

      items.push({
        id: 'protocol-compliance',
        category: 'required',
        label: 'Protocol Compliance',
        description: 'Widget follows StickerNest protocols',
        status: complianceResult.overallStatus === 'compliant' ? 'pass' :
          complianceResult.overallStatus === 'warnings-only' ? 'warning' : 'fail',
        message: `${complianceResult.checksPassed}/${complianceResult.checksPassed + complianceResult.checksFailed} checks passed`,
      });

      // 3. Run test report
      const report = await getTestReportService().generateReport(widget, manifest);
      setTestReport(report);

      items.push({
        id: 'lifecycle-tests',
        category: 'required',
        label: 'Lifecycle Tests',
        description: 'Widget lifecycle hooks work correctly',
        status: report.lifecycle?.status === 'pass' ? 'pass' :
          report.lifecycle?.status === 'fail' ? 'fail' : 'warning',
        message: report.lifecycle ?
          `${report.lifecycle.hooks.filter(h => h.status === 'pass').length}/${report.lifecycle.hooks.length} hooks passed` :
          'Not tested',
      });

      items.push({
        id: 'data-binding-tests',
        category: 'recommended',
        label: 'Data Binding Tests',
        description: 'Widget handles various data scenarios',
        status: report.dataBinding && report.dataBinding.length > 0 ?
          (report.dataBinding.every(d => d.status === 'pass') ? 'pass' :
            report.dataBinding.some(d => d.status === 'fail') ? 'fail' : 'warning') :
          'warning',
        message: report.dataBinding ?
          `${report.dataBinding.filter(d => d.status === 'pass').length}/${report.dataBinding.length} scenarios passed` :
          'Not tested',
      });

      // 4. Generate readiness report
      const readiness = getTestReportService().generatePublishReadinessReport(widget, manifest, report);
      setReadinessReport(readiness);

      // 5. Package validation
      const packagingService = getPackagingService();
      const analyzedAssets = packagingService.analyzeAssets(widget, manifest);
      setAssets(analyzedAssets);

      const validation = packagingService.validatePackage(widget, manifest, analyzedAssets);
      setPackageValidation(validation);

      items.push({
        id: 'package-valid',
        category: 'required',
        label: 'Package Validation',
        description: 'Widget can be packaged for distribution',
        status: validation.valid ? 'pass' : 'fail',
        message: validation.valid ?
          'Package is valid' :
          `${validation.errors.length} error(s) found`,
      });

      // 6. Code present
      items.push({
        id: 'has-code',
        category: 'required',
        label: 'Widget Code',
        description: 'Widget has renderable content',
        status: code ? 'pass' : 'fail',
        message: code ? 'Code found' : 'No widget code',
      });

      // 7. Size check
      const totalSize = analyzedAssets.filter(a => a.included).reduce((sum, a) => sum + a.size, 0);
      items.push({
        id: 'size-check',
        category: 'recommended',
        label: 'Bundle Size',
        description: 'Widget bundle is reasonably sized',
        status: totalSize < 1024 * 1024 ? 'pass' :
          totalSize < 5 * 1024 * 1024 ? 'warning' : 'fail',
        message: formatSize(totalSize),
      });

      // 8. Optional: screenshots
      items.push({
        id: 'screenshots',
        category: 'optional',
        label: 'Screenshots',
        description: 'Preview images for marketplace',
        status: 'warning',
        message: 'Consider adding screenshots',
      });

      // 9. Optional: documentation
      items.push({
        id: 'documentation',
        category: 'optional',
        label: 'Documentation',
        description: 'Usage instructions and examples',
        status: 'warning',
        message: 'Consider adding documentation',
      });

      setChecklist(items);
    } finally {
      setIsAnalyzing(false);
    }
  }, [widget, manifest]);

  // Group checklist by category
  const groupedChecklist = useMemo(() => {
    const groups: Record<string, ChecklistItem[]> = {
      required: [],
      recommended: [],
      optional: [],
    };

    for (const item of checklist) {
      groups[item.category].push(item);
    }

    return groups;
  }, [checklist]);

  // Calculate stats
  const stats = useMemo(() => {
    const total = checklist.length;
    const passed = checklist.filter(c => c.status === 'pass').length;
    const failed = checklist.filter(c => c.status === 'fail').length;
    const warnings = checklist.filter(c => c.status === 'warning').length;
    return { total, passed, failed, warnings };
  }, [checklist]);

  if (!widget) {
    return (
      <div style={styles.emptyState}>
        <SNIcon name="package" size="lg" style={{ opacity: 0.5 }} />
        <p>Select a widget to check publish readiness</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerTitle}>
          <SNIcon name="package" size="sm" />
          <span>Publish Readiness</span>
        </div>
        {onClose && (
          <button onClick={onClose} style={styles.closeButton}>
            <SNIcon name="x" size="sm" />
          </button>
        )}
      </div>

      {/* Content */}
      <div style={styles.content}>
        {/* Run Analysis Button */}
        {checklist.length === 0 && (
          <div style={styles.startSection}>
            <p style={styles.startText}>
              Run a comprehensive check to see if your widget is ready for publishing to Widgitte.
            </p>
            <button
              onClick={runAnalysis}
              disabled={isAnalyzing}
              style={styles.analyzeButton}
            >
              {isAnalyzing ? (
                <>
                  <SNIcon name="loader" size="sm" />
                  Analyzing...
                </>
              ) : (
                <>
                  <SNIcon name="play" size="sm" />
                  Run Readiness Check
                </>
              )}
            </button>
          </div>
        )}

        {/* Results */}
        {checklist.length > 0 && (
          <>
            {/* Overall Status */}
            <div style={styles.statusBox(isReady)}>
              <div style={styles.statusHeader}>
                <SNIcon name={isReady ? 'checkCircle' : 'xCircle'} size="md" />
                <span style={styles.statusTitle}>
                  {isReady ? 'Ready to Publish' : 'Not Ready to Publish'}
                </span>
              </div>
              {!isReady && (
                <p style={styles.statusMessage}>
                  Fix the required issues below before publishing.
                </p>
              )}
            </div>

            {/* Stats Row */}
            <div style={styles.statsRow}>
              <div style={styles.stat}>
                <span style={{ ...styles.statValue, color: theme.success }}>{stats.passed}</span>
                <span style={styles.statLabel}>Passed</span>
              </div>
              <div style={styles.stat}>
                <span style={{ ...styles.statValue, color: theme.error }}>{stats.failed}</span>
                <span style={styles.statLabel}>Failed</span>
              </div>
              <div style={styles.stat}>
                <span style={{ ...styles.statValue, color: theme.warning }}>{stats.warnings}</span>
                <span style={styles.statLabel}>Warnings</span>
              </div>
            </div>

            {/* Required Checks */}
            {groupedChecklist.required.length > 0 && (
              <div style={styles.section}>
                <h3 style={styles.sectionTitle}>
                  <SNIcon name="alertCircle" size="xs" />
                  Required
                </h3>
                <div style={styles.checklistContainer}>
                  {groupedChecklist.required.map(item => (
                    <ChecklistItemRow key={item.id} item={item} />
                  ))}
                </div>
              </div>
            )}

            {/* Recommended Checks */}
            {groupedChecklist.recommended.length > 0 && (
              <div style={styles.section}>
                <h3 style={styles.sectionTitle}>
                  <SNIcon name="star" size="xs" />
                  Recommended
                </h3>
                <div style={styles.checklistContainer}>
                  {groupedChecklist.recommended.map(item => (
                    <ChecklistItemRow key={item.id} item={item} />
                  ))}
                </div>
              </div>
            )}

            {/* Optional Checks */}
            {groupedChecklist.optional.length > 0 && (
              <div style={styles.section}>
                <h3 style={styles.sectionTitle}>
                  <SNIcon name="plus" size="xs" />
                  Optional
                </h3>
                <div style={styles.checklistContainer}>
                  {groupedChecklist.optional.map(item => (
                    <ChecklistItemRow key={item.id} item={item} />
                  ))}
                </div>
              </div>
            )}

            {/* Package Info */}
            {assets.length > 0 && (
              <div style={styles.section}>
                <h3 style={styles.sectionTitle}>
                  <SNIcon name="package" size="xs" />
                  Package Contents
                </h3>
                <div style={styles.assetList}>
                  {assets.filter(a => a.included).map((asset, i) => (
                    <div key={i} style={styles.assetItem}>
                      <SNIcon name={getAssetIcon(asset.type)} size="xs" />
                      <span style={styles.assetName}>{asset.name}</span>
                      <span style={styles.assetSize}>{formatSize(asset.size)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div style={styles.actions}>
              <button
                onClick={runAnalysis}
                style={styles.secondaryButton}
              >
                <SNIcon name="refreshCw" size="xs" />
                Re-run Check
              </button>
              {onPublish && (
                <button
                  onClick={onPublish}
                  disabled={!isReady}
                  style={{
                    ...styles.publishButton,
                    opacity: isReady ? 1 : 0.5,
                    cursor: isReady ? 'pointer' : 'not-allowed',
                  }}
                >
                  <SNIcon name="upload" size="xs" />
                  Publish to Widgitte
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface ChecklistItemRowProps {
  item: ChecklistItem;
}

const ChecklistItemRow: React.FC<ChecklistItemRowProps> = ({ item }) => (
  <div style={styles.checklistItem}>
    <div style={styles.checklistIcon(item.status)}>
      <SNIcon
        name={
          item.status === 'pass' ? 'check' :
            item.status === 'fail' ? 'x' :
              item.status === 'warning' ? 'alertTriangle' : 'circle'
        }
        size="xs"
      />
    </div>
    <div style={styles.checklistContent}>
      <span style={styles.checklistLabel}>{item.label}</span>
      <span style={styles.checklistDescription}>{item.description}</span>
      {item.message && (
        <span style={styles.checklistMessage(item.status)}>{item.message}</span>
      )}
    </div>
  </div>
);

// =============================================================================
// HELPERS
// =============================================================================

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getAssetIcon(type: string): string {
  switch (type) {
    case 'code': return 'fileCode';
    case 'style': return 'palette';
    case 'image': return 'image';
    case 'font': return 'type';
    case 'data': return 'database';
    default: return 'file';
  }
}

// =============================================================================
// STYLES
// =============================================================================

const styles: Record<string, React.CSSProperties | ((...args: any[]) => React.CSSProperties)> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: theme.bg.primary,
    color: theme.text.primary,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    borderBottom: `1px solid ${theme.border}`,
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    fontWeight: 600,
  },
  closeButton: {
    padding: 4,
    background: 'transparent',
    border: 'none',
    borderRadius: 4,
    color: theme.text.tertiary,
    cursor: 'pointer',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 16,
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: 12,
    color: theme.text.tertiary,
  },
  startSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
    padding: 32,
    textAlign: 'center',
  },
  startText: {
    margin: 0,
    fontSize: 13,
    color: theme.text.secondary,
    maxWidth: 300,
  },
  analyzeButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 24px',
    background: theme.accentPurple,
    border: 'none',
    borderRadius: 8,
    color: 'white',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  statusBox: (ready: boolean) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    padding: 16,
    background: ready ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
    border: `1px solid ${ready ? theme.success : theme.error}30`,
    borderRadius: 8,
    marginBottom: 16,
  }),
  statusHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: 600,
  },
  statusMessage: {
    margin: 0,
    fontSize: 13,
    color: theme.text.secondary,
    marginLeft: 30,
  },
  statsRow: {
    display: 'flex',
    gap: 24,
    padding: '12px 0',
    marginBottom: 16,
  },
  stat: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 600,
  },
  statLabel: {
    fontSize: 11,
    color: theme.text.tertiary,
    textTransform: 'uppercase',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    margin: '0 0 12px',
    fontSize: 12,
    fontWeight: 600,
    color: theme.text.secondary,
    textTransform: 'uppercase',
  },
  checklistContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  checklistItem: {
    display: 'flex',
    gap: 12,
    padding: '10px 12px',
    background: theme.bg.secondary,
    borderRadius: 6,
  },
  checklistIcon: (status: string) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    borderRadius: '50%',
    background: status === 'pass' ? 'rgba(34, 197, 94, 0.2)' :
      status === 'fail' ? 'rgba(239, 68, 68, 0.2)' :
        status === 'warning' ? 'rgba(245, 158, 11, 0.2)' :
          'rgba(107, 114, 128, 0.2)',
    color: status === 'pass' ? theme.success :
      status === 'fail' ? theme.error :
        status === 'warning' ? theme.warning :
          theme.text.tertiary,
    flexShrink: 0,
  }),
  checklistContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    flex: 1,
  },
  checklistLabel: {
    fontSize: 13,
    fontWeight: 500,
  },
  checklistDescription: {
    fontSize: 11,
    color: theme.text.tertiary,
  },
  checklistMessage: (status: string) => ({
    fontSize: 11,
    color: status === 'pass' ? theme.success :
      status === 'fail' ? theme.error :
        status === 'warning' ? theme.warning :
          theme.text.secondary,
    marginTop: 2,
  }),
  assetList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  assetItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 10px',
    background: theme.bg.secondary,
    borderRadius: 4,
    fontSize: 12,
  },
  assetName: {
    flex: 1,
    fontFamily: 'monospace',
  },
  assetSize: {
    color: theme.text.tertiary,
  },
  actions: {
    display: 'flex',
    gap: 12,
    marginTop: 24,
    paddingTop: 16,
    borderTop: `1px solid ${theme.border}`,
  },
  secondaryButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 16px',
    background: theme.bg.secondary,
    border: `1px solid ${theme.border}`,
    borderRadius: 6,
    color: theme.text.primary,
    fontSize: 13,
    cursor: 'pointer',
  },
  publishButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 20px',
    background: theme.success,
    border: 'none',
    borderRadius: 6,
    color: 'white',
    fontSize: 13,
    fontWeight: 500,
  },
};

export default PublishReadinessPanel;
