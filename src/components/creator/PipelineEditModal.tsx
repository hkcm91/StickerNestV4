/**
 * StickerNest v4 - Pipeline Edit Modal
 *
 * Modal for creators to edit their published pipeline products.
 * Allows editing: name, tagline, description, category, tags, pricing, and definition.
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { request } from '../../services/api/client';

// =============================================================================
// Types
// =============================================================================

interface PipelineData {
  id: string;
  slug: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
  definition?: Record<string, unknown> | null;
  category?: string;
  tags?: string[];
  isFree: boolean;
  oneTimePrice?: number | null;
  allowAnonymousUse?: boolean;
  persistAnonymousState?: boolean;
  requiresPurchase?: boolean;
  isPublished?: boolean;
}

interface PipelineEditModalProps {
  pipeline: PipelineData;
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

interface FormData {
  name: string;
  tagline: string;
  description: string;
  category: string;
  tags: string;
  isFree: boolean;
  price: string;
  allowAnonymousUse: boolean;
  persistAnonymousState: boolean;
  requiresPurchase: boolean;
  definition: string;
  isPublished: boolean;
}

// =============================================================================
// Constants
// =============================================================================

const CATEGORIES = [
  { value: 'productivity', label: 'Productivity' },
  { value: 'data-viz', label: 'Data Visualization' },
  { value: 'interactive', label: 'Interactive' },
  { value: 'social', label: 'Social' },
  { value: 'other', label: 'Other' },
];

// =============================================================================
// Component
// =============================================================================

export const PipelineEditModal: React.FC<PipelineEditModalProps> = ({
  pipeline,
  isOpen,
  onClose,
  onSave,
}) => {
  // Form state
  const [formData, setFormData] = useState<FormData>({
    name: '',
    tagline: '',
    description: '',
    category: 'productivity',
    tags: '',
    isFree: true,
    price: '',
    allowAnonymousUse: true,
    persistAnonymousState: true,
    requiresPurchase: false,
    definition: '',
    isPublished: true,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'basic' | 'config' | 'pricing' | 'definition'>('basic');

  // Initialize form with pipeline data
  useEffect(() => {
    if (pipeline && isOpen) {
      setFormData({
        name: pipeline.name || '',
        tagline: pipeline.tagline || '',
        description: pipeline.description || '',
        category: pipeline.category || 'productivity',
        tags: (pipeline.tags || []).join(', '),
        isFree: pipeline.isFree ?? true,
        price: pipeline.oneTimePrice ? (pipeline.oneTimePrice / 100).toFixed(2) : '',
        allowAnonymousUse: pipeline.allowAnonymousUse ?? true,
        persistAnonymousState: pipeline.persistAnonymousState ?? true,
        requiresPurchase: pipeline.requiresPurchase ?? false,
        definition: pipeline.definition ? JSON.stringify(pipeline.definition, null, 2) : '',
        isPublished: pipeline.isPublished ?? true,
      });
      setError(null);
      setActiveTab('basic');
    }
  }, [pipeline, isOpen]);

  // Update field helper
  const updateField = <K extends keyof FormData>(field: K, value: FormData[K]) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // JSON validation
  const jsonValidation = useMemo(() => {
    if (!formData.definition.trim()) {
      return { valid: true, message: 'Empty (will keep existing)' };
    }
    try {
      JSON.parse(formData.definition);
      return { valid: true, message: 'Valid JSON' };
    } catch (e) {
      return { valid: false, message: `Invalid JSON: ${(e as Error).message}` };
    }
  }, [formData.definition]);

  // Price validation
  const priceValidation = useMemo(() => {
    if (formData.isFree) return { valid: true, message: null };
    const priceValue = parseFloat(formData.price);
    if (isNaN(priceValue) || priceValue <= 0) {
      return { valid: false, message: 'Please enter a valid price greater than 0' };
    }
    return { valid: true, message: null };
  }, [formData.isFree, formData.price]);

  // Form validation
  const isFormValid = useMemo(() => {
    if (!formData.name.trim()) return false;
    if (!priceValidation.valid) return false;
    if (formData.definition.trim() && !jsonValidation.valid) return false;
    return true;
  }, [formData.name, priceValidation.valid, jsonValidation.valid, formData.definition]);

  // Handle save
  const handleSave = useCallback(async () => {
    if (!isFormValid) return;

    setIsSaving(true);
    setError(null);

    try {
      // Build update payload
      const updates: Record<string, unknown> = {
        name: formData.name.trim(),
        tagline: formData.tagline.trim() || null,
        description: formData.description.trim() || null,
        category: formData.category,
        tags: formData.tags.split(',').map(t => t.trim()).filter(t => t.length > 0),
        isFree: formData.isFree,
        allowAnonymousUse: formData.allowAnonymousUse,
        persistAnonymousState: formData.persistAnonymousState,
        requiresPurchase: formData.requiresPurchase,
        isPublished: formData.isPublished,
      };

      // Add price if not free
      if (!formData.isFree) {
        updates.oneTimePrice = Math.round(parseFloat(formData.price) * 100);
      } else {
        updates.oneTimePrice = null;
      }

      // Add definition if changed
      if (formData.definition.trim()) {
        updates.definition = JSON.parse(formData.definition);
      }

      const response = await request<{ success: boolean; error?: { message?: string } | string }>(`/pipelines/${pipeline.id}`, {
        method: 'PATCH',
        requiresAuth: true,
        body: updates,
      });

      if (response.success) {
        onSave();
        onClose();
      } else {
        // Handle both error patterns: { error: { message } } and { error: string }
        const errorMsg = typeof (response as any).error === 'string'
          ? (response as any).error
          : (response as any).error?.message || 'Failed to update pipeline';
        setError(errorMsg);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setIsSaving(false);
    }
  }, [formData, isFormValid, pipeline.id, onSave, onClose]);

  // Close on escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  return (
    <div style={styles.overlay} onClick={() => !isSaving && onClose()}>
      <div style={styles.modal} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div style={styles.header}>
          <h2 style={styles.title}>Edit Pipeline</h2>
          <button
            onClick={onClose}
            disabled={isSaving}
            style={styles.closeButton}
            aria-label="Close"
          >
            x
          </button>
        </div>

        {/* Tabs */}
        <div style={styles.tabs}>
          {(['basic', 'config', 'pricing', 'definition'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                ...styles.tab,
                ...(activeTab === tab ? styles.tabActive : {}),
              }}
            >
              {tab === 'basic' && 'Basic Info'}
              {tab === 'config' && 'Configuration'}
              {tab === 'pricing' && 'Pricing'}
              {tab === 'definition' && 'Definition'}
            </button>
          ))}
        </div>

        {/* Error Message */}
        {error && (
          <div style={styles.errorMessage}>
            <span style={styles.errorIcon}>!</span>
            <span>{error}</span>
          </div>
        )}

        {/* Form Content */}
        <div style={styles.content}>
          {/* Basic Info Tab */}
          {activeTab === 'basic' && (
            <>
              <div style={styles.formGroup}>
                <label style={styles.label}>
                  Name <span style={styles.required}>*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => updateField('name', e.target.value)}
                  placeholder="Pipeline name"
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Tagline</label>
                <input
                  type="text"
                  value={formData.tagline}
                  onChange={e => updateField('tagline', e.target.value)}
                  placeholder="A short catchy description"
                  style={styles.input}
                  maxLength={100}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Description</label>
                <textarea
                  value={formData.description}
                  onChange={e => updateField('description', e.target.value)}
                  placeholder="Describe your pipeline..."
                  style={styles.textarea}
                  rows={4}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Category</label>
                <select
                  value={formData.category}
                  onChange={e => updateField('category', e.target.value)}
                  style={styles.select}
                >
                  {CATEGORIES.map(cat => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Tags</label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={e => updateField('tags', e.target.value)}
                  placeholder="automation, workflow, api"
                  style={styles.input}
                />
                <span style={styles.helpText}>Comma-separated list of tags</span>
              </div>
            </>
          )}

          {/* Configuration Tab */}
          {activeTab === 'config' && (
            <>
              <div style={styles.toggleGroup}>
                <label style={styles.toggleLabel}>
                  <input
                    type="checkbox"
                    checked={formData.isPublished}
                    onChange={e => updateField('isPublished', e.target.checked)}
                    style={styles.checkbox}
                  />
                  <span style={styles.toggleText}>
                    <strong>Published</strong>
                    <span style={styles.toggleDescription}>
                      Pipeline is visible and accessible to users
                    </span>
                  </span>
                </label>
              </div>

              <div style={styles.toggleGroup}>
                <label style={styles.toggleLabel}>
                  <input
                    type="checkbox"
                    checked={formData.allowAnonymousUse}
                    onChange={e => updateField('allowAnonymousUse', e.target.checked)}
                    style={styles.checkbox}
                  />
                  <span style={styles.toggleText}>
                    <strong>Allow Anonymous Use</strong>
                    <span style={styles.toggleDescription}>
                      Users can try the pipeline without signing in
                    </span>
                  </span>
                </label>
              </div>

              <div style={styles.toggleGroup}>
                <label style={styles.toggleLabel}>
                  <input
                    type="checkbox"
                    checked={formData.persistAnonymousState}
                    onChange={e => updateField('persistAnonymousState', e.target.checked)}
                    style={styles.checkbox}
                  />
                  <span style={styles.toggleText}>
                    <strong>Persist Anonymous State</strong>
                    <span style={styles.toggleDescription}>
                      Save state for anonymous users across sessions
                    </span>
                  </span>
                </label>
              </div>
            </>
          )}

          {/* Pricing Tab */}
          {activeTab === 'pricing' && (
            <>
              <div style={styles.pricingToggle}>
                <button
                  type="button"
                  onClick={() => updateField('isFree', true)}
                  style={{
                    ...styles.pricingOption,
                    ...(formData.isFree ? styles.pricingOptionActive : {}),
                  }}
                >
                  <span style={styles.pricingIcon}>&#127873;</span>
                  <span style={styles.pricingLabel}>Free</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateField('isFree', false)}
                  style={{
                    ...styles.pricingOption,
                    ...(!formData.isFree ? styles.pricingOptionActive : {}),
                  }}
                >
                  <span style={styles.pricingIcon}>&#128176;</span>
                  <span style={styles.pricingLabel}>Paid</span>
                </button>
              </div>

              {!formData.isFree && (
                <>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      Price (USD) <span style={styles.required}>*</span>
                    </label>
                    <div style={styles.priceInputWrapper}>
                      <span style={styles.currencySymbol}>$</span>
                      <input
                        type="number"
                        value={formData.price}
                        onChange={e => updateField('price', e.target.value)}
                        placeholder="9.99"
                        min="0.50"
                        step="0.01"
                        style={styles.priceInput}
                      />
                    </div>
                    {!priceValidation.valid && (
                      <span style={styles.errorText}>{priceValidation.message}</span>
                    )}
                  </div>

                  <div style={styles.toggleGroup}>
                    <label style={styles.toggleLabel}>
                      <input
                        type="checkbox"
                        checked={formData.requiresPurchase}
                        onChange={e => updateField('requiresPurchase', e.target.checked)}
                        style={styles.checkbox}
                      />
                      <span style={styles.toggleText}>
                        <strong>Require Purchase</strong>
                        <span style={styles.toggleDescription}>
                          Users must purchase before using the pipeline
                        </span>
                      </span>
                    </label>
                  </div>
                </>
              )}
            </>
          )}

          {/* Definition Tab */}
          {activeTab === 'definition' && (
            <>
              <div style={styles.formGroup}>
                <label style={styles.label}>Pipeline Definition (JSON)</label>
                <textarea
                  value={formData.definition}
                  onChange={e => updateField('definition', e.target.value)}
                  placeholder="Leave empty to keep existing definition..."
                  style={{ ...styles.textarea, ...styles.codeTextarea }}
                  rows={12}
                />
                <div
                  style={{
                    ...styles.validationStatus,
                    ...(jsonValidation.valid ? styles.validationValid : styles.validationInvalid),
                  }}
                >
                  <span style={styles.validationIcon}>
                    {jsonValidation.valid ? '\u2713' : '\u2717'}
                  </span>
                  <span>{jsonValidation.message}</span>
                </div>
              </div>

              <div style={styles.infoBox}>
                <strong>Note:</strong> Updating the definition will create a new version of your pipeline.
                Leave empty to keep the current definition.
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          <button
            onClick={onClose}
            disabled={isSaving}
            style={styles.cancelButton}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!isFormValid || isSaving}
            style={{
              ...styles.saveButton,
              ...(!isFormValid ? styles.saveButtonDisabled : {}),
            }}
          >
            {isSaving ? (
              <>
                <span style={styles.spinner}></span>
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </button>
        </div>
      </div>

      {/* Keyframes for spinner */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// Styles
// =============================================================================

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: 20,
  },
  modal: {
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    borderRadius: 16,
    width: '100%',
    maxWidth: 640,
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    border: '1px solid rgba(139, 92, 246, 0.2)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '20px 24px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  title: {
    margin: 0,
    fontSize: 20,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'rgba(255, 255, 255, 0.05)',
    border: 'none',
    color: '#94a3b8',
    fontSize: 18,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.2s',
  },
  tabs: {
    display: 'flex',
    gap: 4,
    padding: '0 24px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  tab: {
    padding: '14px 18px',
    background: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  tabActive: {
    color: '#a78bfa',
    borderBottomColor: '#8b5cf6',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 24,
  },
  footer: {
    display: 'flex',
    gap: 12,
    justifyContent: 'flex-end',
    padding: '16px 24px',
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
    background: 'rgba(15, 15, 25, 0.4)',
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    display: 'block',
    marginBottom: 8,
    fontSize: 14,
    fontWeight: 500,
    color: '#f1f5f9',
  },
  required: {
    color: '#e74c3c',
  },
  input: {
    width: '100%',
    padding: '12px 16px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '1px solid var(--sn-border, #333)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 15,
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  },
  textarea: {
    width: '100%',
    padding: '12px 16px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '1px solid var(--sn-border, #333)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 15,
    outline: 'none',
    resize: 'vertical',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  },
  codeTextarea: {
    fontFamily: 'Monaco, Consolas, "Courier New", monospace',
    fontSize: 13,
    lineHeight: 1.5,
  },
  select: {
    width: '100%',
    padding: '12px 16px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '1px solid var(--sn-border, #333)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 15,
    outline: 'none',
    cursor: 'pointer',
    boxSizing: 'border-box',
  },
  helpText: {
    display: 'block',
    marginTop: 6,
    fontSize: 13,
    color: '#64748b',
  },
  errorText: {
    display: 'block',
    marginTop: 6,
    fontSize: 13,
    color: '#e74c3c',
  },
  errorMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '12px 24px',
    margin: '0 24px',
    marginTop: 16,
    background: 'rgba(231, 76, 60, 0.1)',
    border: '1px solid rgba(231, 76, 60, 0.3)',
    borderRadius: 8,
    color: '#e74c3c',
    fontSize: 14,
  },
  errorIcon: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    background: 'rgba(231, 76, 60, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 12,
    fontWeight: 700,
  },
  toggleGroup: {
    marginBottom: 16,
    padding: 16,
    background: 'var(--sn-bg-tertiary, #252540)',
    borderRadius: 8,
  },
  toggleLabel: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    cursor: 'pointer',
  },
  checkbox: {
    width: 20,
    height: 20,
    marginTop: 2,
    accentColor: '#8b5cf6',
    cursor: 'pointer',
  },
  toggleText: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  toggleDescription: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: 400,
  },
  pricingToggle: {
    display: 'flex',
    gap: 16,
    marginBottom: 24,
  },
  pricingOption: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: '20px 16px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '2px solid transparent',
    borderRadius: 12,
    color: '#94a3b8',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  pricingOptionActive: {
    background: 'rgba(139, 92, 246, 0.1)',
    borderColor: '#8b5cf6',
    color: '#f1f5f9',
  },
  pricingIcon: {
    fontSize: 28,
  },
  pricingLabel: {
    fontSize: 15,
    fontWeight: 600,
  },
  priceInputWrapper: {
    display: 'flex',
    alignItems: 'center',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '1px solid var(--sn-border, #333)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  currencySymbol: {
    padding: '12px 14px',
    background: 'rgba(255, 255, 255, 0.05)',
    color: '#64748b',
    fontSize: 16,
    fontWeight: 500,
  },
  priceInput: {
    flex: 1,
    padding: '12px 16px',
    background: 'transparent',
    border: 'none',
    color: '#f1f5f9',
    fontSize: 16,
    outline: 'none',
  },
  validationStatus: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    padding: '10px 14px',
    borderRadius: 8,
    fontSize: 13,
  },
  validationValid: {
    background: 'rgba(46, 204, 113, 0.1)',
    color: '#2ecc71',
  },
  validationInvalid: {
    background: 'rgba(231, 76, 60, 0.1)',
    color: '#e74c3c',
  },
  validationIcon: {
    fontSize: 16,
    fontWeight: 600,
  },
  infoBox: {
    marginTop: 20,
    padding: 16,
    background: 'rgba(139, 92, 246, 0.1)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 8,
    fontSize: 14,
    color: '#94a3b8',
  },
  cancelButton: {
    padding: '12px 24px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '1px solid var(--sn-border, #333)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 15,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  saveButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 24px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  saveButtonDisabled: {
    background: 'var(--sn-bg-tertiary, #252540)',
    color: '#64748b',
    cursor: 'not-allowed',
  },
  spinner: {
    width: 16,
    height: 16,
    border: '2px solid rgba(255, 255, 255, 0.3)',
    borderTopColor: '#fff',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
};

export default PipelineEditModal;
