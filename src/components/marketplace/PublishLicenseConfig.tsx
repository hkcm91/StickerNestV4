/**
 * StickerNest v2 - Publish License Configuration
 *
 * Component for configuring license settings when publishing marketplace items.
 * Integrates with WLM v1.0 license manifest system.
 *
 * Features:
 * - License visibility and AI access controls
 * - Derivative work permissions
 * - Royalty configuration with preview
 * - Dependency picker with compliance warnings
 *
 * @version 1.0.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';

// =============================================================================
// Types
// =============================================================================

export interface LicenseConfigData {
  visibility: 'public' | 'obfuscated' | 'private';
  aiAccess: 'none' | 'read' | 'edit' | 'full';
  pipelineUsage: 'none' | 'read_only' | 'derivative_allowed' | 'commercial_derivatives';
  derivative: {
    allowFork: boolean;
    requireCredit: boolean;
    requireRoyalty: boolean;
    royaltyRate: number;
    commercialDerivatives: boolean;
  };
  resale: {
    allowResale: boolean;
    allowMarketplace: boolean;
    allowBundling: boolean;
  };
  training: {
    optOut: boolean;
    attribution: string;
  };
}

export interface AssetDependency {
  parentItemId: string;
  parentName: string;
  creatorName: string;
  derivationType: 'original' | 'modified' | 'incorporated' | 'reference';
  royaltyRate?: number;
  requiresCredit?: boolean;
  description?: string;
}

export interface ComplianceIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  affectedParent?: string;
  resolution?: string;
}

export interface RoyaltyPreview {
  proposedPriceCents: number;
  platformFeeCents: number;
  totalRoyaltyCents: number;
  netCreatorCents: number;
  effectiveRoyaltyRate: number;
  breakdown: Array<{
    parentName: string;
    royaltyRate: number;
    royaltyCents: number;
  }>;
  capsApplied: boolean;
  warnings: string[];
}

export interface PublishLicenseConfigProps {
  /** Initial license configuration */
  initialConfig?: Partial<LicenseConfigData>;
  /** Initial dependencies */
  initialDependencies?: AssetDependency[];
  /** Proposed sale price in cents */
  proposedPriceCents?: number;
  /** Callback when config changes */
  onConfigChange?: (config: LicenseConfigData) => void;
  /** Callback when dependencies change */
  onDependenciesChange?: (deps: AssetDependency[]) => void;
  /** Available parent items to choose from */
  availableParents?: Array<{
    id: string;
    name: string;
    creatorName: string;
    royaltyRate?: number;
    requiresCredit?: boolean;
  }>;
  /** Disable editing (view only) */
  disabled?: boolean;
}

// =============================================================================
// Default Configuration
// =============================================================================

const DEFAULT_CONFIG: LicenseConfigData = {
  visibility: 'public',
  aiAccess: 'none',
  pipelineUsage: 'read_only',
  derivative: {
    allowFork: true,
    requireCredit: true,
    requireRoyalty: false,
    royaltyRate: 0,
    commercialDerivatives: true,
  },
  resale: {
    allowResale: true,
    allowMarketplace: true,
    allowBundling: true,
  },
  training: {
    optOut: true,
    attribution: 'Created by {creator}',
  },
};

// =============================================================================
// Sub-components
// =============================================================================

const SectionHeader: React.FC<{ title: string; description?: string }> = ({
  title,
  description,
}) => (
  <div className="section-header">
    <h3 className="section-title">{title}</h3>
    {description && <p className="section-description">{description}</p>}
  </div>
);

const Toggle: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}> = ({ checked, onChange, disabled }) => (
  <button
    type="button"
    className={`toggle ${checked ? 'toggle-on' : 'toggle-off'} ${disabled ? 'disabled' : ''}`}
    onClick={() => !disabled && onChange(!checked)}
    disabled={disabled}
    aria-pressed={checked}
  >
    <span className="toggle-thumb" />
  </button>
);

const FormRow: React.FC<{
  label: string;
  description?: string;
  children: React.ReactNode;
}> = ({ label, description, children }) => (
  <div className="form-row">
    <div className="form-row-label">
      <span className="label-text">{label}</span>
      {description && <span className="label-description">{description}</span>}
    </div>
    <div className="form-row-control">{children}</div>
  </div>
);

const ComplianceIssueItem: React.FC<{ issue: ComplianceIssue }> = ({ issue }) => {
  const iconMap = { error: '!', warning: '!', info: 'i' };
  return (
    <div className={`compliance-issue compliance-${issue.severity}`}>
      <span className="issue-icon">{iconMap[issue.severity]}</span>
      <div className="issue-content">
        <span className="issue-message">{issue.message}</span>
        {issue.resolution && (
          <span className="issue-resolution">{issue.resolution}</span>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// Main Component
// =============================================================================

export const PublishLicenseConfig: React.FC<PublishLicenseConfigProps> = ({
  initialConfig,
  initialDependencies = [],
  proposedPriceCents = 0,
  onConfigChange,
  onDependenciesChange,
  availableParents = [],
  disabled = false,
}) => {
  // State
  const [config, setConfig] = useState<LicenseConfigData>(() => ({
    ...DEFAULT_CONFIG,
    ...initialConfig,
    derivative: { ...DEFAULT_CONFIG.derivative, ...initialConfig?.derivative },
    resale: { ...DEFAULT_CONFIG.resale, ...initialConfig?.resale },
    training: { ...DEFAULT_CONFIG.training, ...initialConfig?.training },
  }));
  const [dependencies, setDependencies] = useState<AssetDependency[]>(initialDependencies);
  const [showDependencyPicker, setShowDependencyPicker] = useState(false);
  const [complianceIssues, setComplianceIssues] = useState<ComplianceIssue[]>([]);

  // Update config handler
  const updateConfig = useCallback(
    <K extends keyof LicenseConfigData>(
      key: K,
      value: LicenseConfigData[K]
    ) => {
      setConfig((prev) => {
        const newConfig = { ...prev, [key]: value };
        onConfigChange?.(newConfig);
        return newConfig;
      });
    },
    [onConfigChange]
  );

  // Update nested config handler
  const updateNestedConfig = useCallback(
    <K extends 'derivative' | 'resale' | 'training'>(
      parent: K,
      key: keyof LicenseConfigData[K],
      value: any
    ) => {
      setConfig((prev) => {
        const newConfig = {
          ...prev,
          [parent]: { ...prev[parent], [key]: value },
        };
        onConfigChange?.(newConfig);
        return newConfig;
      });
    },
    [onConfigChange]
  );

  // Add dependency
  const addDependency = useCallback(
    (parentId: string) => {
      const parent = availableParents.find((p) => p.id === parentId);
      if (!parent) return;

      const newDep: AssetDependency = {
        parentItemId: parent.id,
        parentName: parent.name,
        creatorName: parent.creatorName,
        derivationType: 'incorporated',
        royaltyRate: parent.royaltyRate,
        requiresCredit: parent.requiresCredit,
      };

      const newDeps = [...dependencies, newDep];
      setDependencies(newDeps);
      onDependenciesChange?.(newDeps);
      setShowDependencyPicker(false);
    },
    [availableParents, dependencies, onDependenciesChange]
  );

  // Remove dependency
  const removeDependency = useCallback(
    (parentId: string) => {
      const newDeps = dependencies.filter((d) => d.parentItemId !== parentId);
      setDependencies(newDeps);
      onDependenciesChange?.(newDeps);
    },
    [dependencies, onDependenciesChange]
  );

  // Calculate royalty preview
  const royaltyPreview = useMemo<RoyaltyPreview>(() => {
    const platformFeePercent = 0.15;
    const platformFeeCents = Math.floor(proposedPriceCents * platformFeePercent);

    let totalRoyaltyCents = 0;
    const breakdown: RoyaltyPreview['breakdown'] = [];

    for (const dep of dependencies) {
      if (dep.royaltyRate && dep.royaltyRate > 0) {
        const royaltyCents = Math.floor(proposedPriceCents * dep.royaltyRate);
        totalRoyaltyCents += royaltyCents;
        breakdown.push({
          parentName: dep.parentName,
          royaltyRate: dep.royaltyRate,
          royaltyCents,
        });
      }
    }

    // Apply 50% cap
    const maxRoyaltyCents = Math.floor(proposedPriceCents * 0.5);
    let capsApplied = false;
    if (totalRoyaltyCents > maxRoyaltyCents) {
      capsApplied = true;
      const scaleFactor = maxRoyaltyCents / totalRoyaltyCents;
      for (const item of breakdown) {
        item.royaltyCents = Math.floor(item.royaltyCents * scaleFactor);
      }
      totalRoyaltyCents = breakdown.reduce((sum, b) => sum + b.royaltyCents, 0);
    }

    const netCreatorCents = proposedPriceCents - totalRoyaltyCents - platformFeeCents;
    const effectiveRoyaltyRate =
      proposedPriceCents > 0 ? totalRoyaltyCents / proposedPriceCents : 0;

    const warnings: string[] = [];
    if (capsApplied) {
      warnings.push('Royalty cap of 50% applied. Individual royalties scaled proportionally.');
    }
    if (netCreatorCents < proposedPriceCents * 0.35) {
      warnings.push('You will receive less than 35% of the sale price after fees and royalties.');
    }

    return {
      proposedPriceCents,
      platformFeeCents,
      totalRoyaltyCents,
      netCreatorCents,
      effectiveRoyaltyRate,
      breakdown,
      capsApplied,
      warnings,
    };
  }, [proposedPriceCents, dependencies]);

  // Check compliance
  useEffect(() => {
    const issues: ComplianceIssue[] = [];

    // Check for conflicts with dependencies
    for (const dep of dependencies) {
      if (dep.requiresCredit && !config.derivative.requireCredit) {
        issues.push({
          severity: 'info',
          code: 'CREDIT_REQUIRED',
          message: `"${dep.parentName}" requires attribution`,
          affectedParent: dep.parentItemId,
        });
      }
    }

    // Check for inconsistent settings
    if (config.derivative.requireRoyalty && config.derivative.royaltyRate === 0) {
      issues.push({
        severity: 'warning',
        code: 'ZERO_ROYALTY',
        message: 'Royalty is required but rate is 0%',
        resolution: 'Set a royalty rate or disable royalty requirement',
      });
    }

    if (!config.derivative.allowFork && config.derivative.commercialDerivatives) {
      issues.push({
        severity: 'info',
        code: 'UNUSED_SETTING',
        message: 'Commercial derivatives setting has no effect when forking is disabled',
      });
    }

    setComplianceIssues(issues);
  }, [config, dependencies]);

  // Render
  return (
    <div className="publish-license-config">
      <style>{`
        .publish-license-config {
          color: #e2e8f0;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .config-section {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 16px;
        }

        .section-header {
          margin-bottom: 16px;
        }

        .section-title {
          font-size: 16px;
          font-weight: 600;
          color: #fff;
          margin: 0 0 4px 0;
        }

        .section-description {
          font-size: 13px;
          color: rgba(255, 255, 255, 0.5);
          margin: 0;
        }

        .form-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 0;
          border-bottom: 1px solid rgba(255, 255, 255, 0.05);
        }

        .form-row:last-child {
          border-bottom: none;
        }

        .form-row-label {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .label-text {
          font-size: 14px;
          color: #fff;
        }

        .label-description {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.4);
        }

        .form-row-control {
          flex-shrink: 0;
        }

        .toggle {
          width: 44px;
          height: 24px;
          border-radius: 12px;
          border: none;
          cursor: pointer;
          position: relative;
          transition: background 0.2s;
          padding: 0;
        }

        .toggle-on {
          background: #4fd1c5;
        }

        .toggle-off {
          background: rgba(255, 255, 255, 0.15);
        }

        .toggle.disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .toggle-thumb {
          position: absolute;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: white;
          top: 2px;
          left: 2px;
          transition: transform 0.2s;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
        }

        .toggle-on .toggle-thumb {
          transform: translateX(20px);
        }

        .select-field {
          padding: 8px 12px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 8px;
          color: #fff;
          font-size: 13px;
          cursor: pointer;
          outline: none;
          min-width: 160px;
        }

        .select-field:focus {
          border-color: #4fd1c5;
        }

        .select-field option {
          background: #1e1e2e;
        }

        .slider-container {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .slider {
          width: 120px;
          height: 6px;
          appearance: none;
          background: rgba(255, 255, 255, 0.1);
          border-radius: 3px;
          outline: none;
        }

        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #4fd1c5;
          cursor: pointer;
        }

        .slider-value {
          font-size: 14px;
          font-weight: 600;
          color: #4fd1c5;
          min-width: 48px;
          text-align: right;
        }

        .dependencies-list {
          margin-top: 12px;
        }

        .dependency-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px;
          background: rgba(255, 255, 255, 0.03);
          border-radius: 8px;
          margin-bottom: 8px;
        }

        .dependency-info {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .dependency-name {
          font-size: 14px;
          font-weight: 500;
        }

        .dependency-meta {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.5);
        }

        .remove-btn {
          width: 28px;
          height: 28px;
          border: none;
          background: rgba(239, 68, 68, 0.2);
          color: #ef4444;
          border-radius: 6px;
          cursor: pointer;
          font-size: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .remove-btn:hover {
          background: rgba(239, 68, 68, 0.3);
        }

        .add-dependency-btn {
          width: 100%;
          padding: 12px;
          border: 2px dashed rgba(255, 255, 255, 0.1);
          background: transparent;
          color: rgba(255, 255, 255, 0.5);
          border-radius: 8px;
          cursor: pointer;
          font-size: 14px;
          transition: all 0.2s;
        }

        .add-dependency-btn:hover {
          border-color: #4fd1c5;
          color: #4fd1c5;
        }

        .royalty-preview {
          background: rgba(79, 209, 197, 0.1);
          border: 1px solid rgba(79, 209, 197, 0.2);
          border-radius: 12px;
          padding: 16px;
          margin-top: 16px;
        }

        .preview-header {
          font-size: 14px;
          font-weight: 600;
          color: #4fd1c5;
          margin-bottom: 12px;
        }

        .preview-row {
          display: flex;
          justify-content: space-between;
          padding: 6px 0;
          font-size: 13px;
        }

        .preview-label {
          color: rgba(255, 255, 255, 0.6);
        }

        .preview-value {
          font-weight: 500;
        }

        .preview-divider {
          height: 1px;
          background: rgba(255, 255, 255, 0.1);
          margin: 8px 0;
        }

        .preview-net {
          font-size: 16px;
          font-weight: 600;
          color: #4fd1c5;
        }

        .compliance-issues {
          margin-top: 16px;
        }

        .compliance-issue {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 8px;
          margin-bottom: 8px;
        }

        .compliance-error {
          background: rgba(239, 68, 68, 0.1);
          border: 1px solid rgba(239, 68, 68, 0.2);
        }

        .compliance-warning {
          background: rgba(251, 191, 36, 0.1);
          border: 1px solid rgba(251, 191, 36, 0.2);
        }

        .compliance-info {
          background: rgba(59, 130, 246, 0.1);
          border: 1px solid rgba(59, 130, 246, 0.2);
        }

        .issue-icon {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: 700;
          flex-shrink: 0;
        }

        .compliance-error .issue-icon {
          background: rgba(239, 68, 68, 0.2);
          color: #ef4444;
        }

        .compliance-warning .issue-icon {
          background: rgba(251, 191, 36, 0.2);
          color: #fbbf24;
        }

        .compliance-info .issue-icon {
          background: rgba(59, 130, 246, 0.2);
          color: #3b82f6;
        }

        .issue-content {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .issue-message {
          font-size: 13px;
        }

        .issue-resolution {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.5);
        }

        .dependency-picker-modal {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.7);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }

        .picker-content {
          background: #1e1e2e;
          border-radius: 12px;
          padding: 24px;
          width: 400px;
          max-height: 500px;
          overflow-y: auto;
        }

        .picker-title {
          font-size: 18px;
          font-weight: 600;
          margin-bottom: 16px;
        }

        .picker-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px;
          background: rgba(255, 255, 255, 0.03);
          border-radius: 8px;
          margin-bottom: 8px;
          cursor: pointer;
          transition: background 0.2s;
        }

        .picker-item:hover {
          background: rgba(255, 255, 255, 0.08);
        }

        .picker-item-info {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .picker-item-name {
          font-size: 14px;
        }

        .picker-item-meta {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.5);
        }

        .picker-close {
          width: 100%;
          padding: 12px;
          background: rgba(255, 255, 255, 0.1);
          border: none;
          border-radius: 8px;
          color: #fff;
          cursor: pointer;
          margin-top: 12px;
        }
      `}</style>

      {/* Visibility & Access */}
      <div className="config-section">
        <SectionHeader
          title="Visibility & Access"
          description="Control who can see and use your asset"
        />

        <FormRow label="Visibility" description="Who can discover this asset">
          <select
            className="select-field"
            value={config.visibility}
            onChange={(e) => updateConfig('visibility', e.target.value as any)}
            disabled={disabled}
          >
            <option value="public">Public - Fully discoverable</option>
            <option value="obfuscated">Obfuscated - Available but code protected</option>
            <option value="private">Private - Only visible to owner</option>
          </select>
        </FormRow>

        <FormRow label="AI Access" description="How AI systems can interact with this asset">
          <select
            className="select-field"
            value={config.aiAccess}
            onChange={(e) => updateConfig('aiAccess', e.target.value as any)}
            disabled={disabled}
          >
            <option value="none">None - AI cannot access</option>
            <option value="read">Read - AI can analyze only</option>
            <option value="edit">Edit - AI can suggest modifications</option>
            <option value="full">Full - AI can integrate and remix</option>
          </select>
        </FormRow>

        <FormRow label="Opt out of AI training">
          <Toggle
            checked={config.training.optOut}
            onChange={(v) => updateNestedConfig('training', 'optOut', v)}
            disabled={disabled}
          />
        </FormRow>
      </div>

      {/* Derivative Works */}
      <div className="config-section">
        <SectionHeader
          title="Derivative Works"
          description="Control how others can build on your work"
        />

        <FormRow label="Allow forking" description="Others can create derivative versions">
          <Toggle
            checked={config.derivative.allowFork}
            onChange={(v) => updateNestedConfig('derivative', 'allowFork', v)}
            disabled={disabled}
          />
        </FormRow>

        <FormRow label="Require credit" description="Derivatives must attribute you">
          <Toggle
            checked={config.derivative.requireCredit}
            onChange={(v) => updateNestedConfig('derivative', 'requireCredit', v)}
            disabled={disabled}
          />
        </FormRow>

        <FormRow label="Allow commercial derivatives">
          <Toggle
            checked={config.derivative.commercialDerivatives}
            onChange={(v) => updateNestedConfig('derivative', 'commercialDerivatives', v)}
            disabled={disabled || !config.derivative.allowFork}
          />
        </FormRow>

        <FormRow label="Require royalty on derivatives">
          <Toggle
            checked={config.derivative.requireRoyalty}
            onChange={(v) => updateNestedConfig('derivative', 'requireRoyalty', v)}
            disabled={disabled || !config.derivative.allowFork}
          />
        </FormRow>

        {config.derivative.requireRoyalty && (
          <FormRow label="Royalty rate">
            <div className="slider-container">
              <input
                type="range"
                className="slider"
                min="0"
                max="50"
                value={config.derivative.royaltyRate * 100}
                onChange={(e) =>
                  updateNestedConfig('derivative', 'royaltyRate', Number(e.target.value) / 100)
                }
                disabled={disabled}
              />
              <span className="slider-value">
                {(config.derivative.royaltyRate * 100).toFixed(0)}%
              </span>
            </div>
          </FormRow>
        )}
      </div>

      {/* Resale & Distribution */}
      <div className="config-section">
        <SectionHeader
          title="Resale & Distribution"
          description="Control how your asset can be sold and distributed"
        />

        <FormRow label="Allow resale" description="Buyers can resell this asset">
          <Toggle
            checked={config.resale.allowResale}
            onChange={(v) => updateNestedConfig('resale', 'allowResale', v)}
            disabled={disabled}
          />
        </FormRow>

        <FormRow label="Allow marketplace listing">
          <Toggle
            checked={config.resale.allowMarketplace}
            onChange={(v) => updateNestedConfig('resale', 'allowMarketplace', v)}
            disabled={disabled}
          />
        </FormRow>

        <FormRow label="Allow bundling" description="Can be included in bundles/packs">
          <Toggle
            checked={config.resale.allowBundling}
            onChange={(v) => updateNestedConfig('resale', 'allowBundling', v)}
            disabled={disabled}
          />
        </FormRow>
      </div>

      {/* Dependencies */}
      <div className="config-section">
        <SectionHeader
          title="Dependencies"
          description="Assets this work is based on or incorporates"
        />

        <div className="dependencies-list">
          {dependencies.map((dep) => (
            <div key={dep.parentItemId} className="dependency-item">
              <div className="dependency-info">
                <span className="dependency-name">{dep.parentName}</span>
                <span className="dependency-meta">
                  by {dep.creatorName}
                  {dep.royaltyRate ? ` - ${(dep.royaltyRate * 100).toFixed(0)}% royalty` : ''}
                </span>
              </div>
              {!disabled && (
                <button
                  className="remove-btn"
                  onClick={() => removeDependency(dep.parentItemId)}
                  title="Remove dependency"
                >
                  x
                </button>
              )}
            </div>
          ))}

          {!disabled && availableParents.length > 0 && (
            <button
              className="add-dependency-btn"
              onClick={() => setShowDependencyPicker(true)}
            >
              + Add Dependency
            </button>
          )}
        </div>

        {/* Royalty Preview */}
        {proposedPriceCents > 0 && dependencies.length > 0 && (
          <div className="royalty-preview">
            <div className="preview-header">Earnings Preview</div>

            <div className="preview-row">
              <span className="preview-label">Sale Price</span>
              <span className="preview-value">
                ${(royaltyPreview.proposedPriceCents / 100).toFixed(2)}
              </span>
            </div>

            <div className="preview-row">
              <span className="preview-label">Platform Fee (15%)</span>
              <span className="preview-value">
                -${(royaltyPreview.platformFeeCents / 100).toFixed(2)}
              </span>
            </div>

            {royaltyPreview.breakdown.map((item, i) => (
              <div key={i} className="preview-row">
                <span className="preview-label">
                  Royalty to {item.parentName} ({(item.royaltyRate * 100).toFixed(0)}%)
                </span>
                <span className="preview-value">
                  -${(item.royaltyCents / 100).toFixed(2)}
                </span>
              </div>
            ))}

            <div className="preview-divider" />

            <div className="preview-row">
              <span className="preview-label">You Receive</span>
              <span className="preview-value preview-net">
                ${(royaltyPreview.netCreatorCents / 100).toFixed(2)}
              </span>
            </div>

            {royaltyPreview.warnings.map((warning, i) => (
              <div key={i} className="preview-row">
                <span style={{ color: '#fbbf24', fontSize: '12px' }}>{warning}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Compliance Issues */}
      {complianceIssues.length > 0 && (
        <div className="compliance-issues">
          {complianceIssues.map((issue, i) => (
            <ComplianceIssueItem key={i} issue={issue} />
          ))}
        </div>
      )}

      {/* Dependency Picker Modal */}
      {showDependencyPicker && (
        <div className="dependency-picker-modal" onClick={() => setShowDependencyPicker(false)}>
          <div className="picker-content" onClick={(e) => e.stopPropagation()}>
            <div className="picker-title">Select Parent Asset</div>
            {availableParents
              .filter((p) => !dependencies.some((d) => d.parentItemId === p.id))
              .map((parent) => (
                <div
                  key={parent.id}
                  className="picker-item"
                  onClick={() => addDependency(parent.id)}
                >
                  <div className="picker-item-info">
                    <span className="picker-item-name">{parent.name}</span>
                    <span className="picker-item-meta">
                      by {parent.creatorName}
                      {parent.royaltyRate
                        ? ` - ${(parent.royaltyRate * 100).toFixed(0)}% royalty`
                        : ''}
                    </span>
                  </div>
                </div>
              ))}
            <button className="picker-close" onClick={() => setShowDependencyPicker(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PublishLicenseConfig;
