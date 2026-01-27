/**
 * StickerNest v2 - Pipeline Publisher Page
 * Multi-step wizard form for creators to publish pipeline products
 */

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AppNavbar } from '../components/AppNavbar';
import { request } from '../services/api/client';

// =============================================================================
// Types
// =============================================================================

type PublishStep = 'basic' | 'definition' | 'configuration' | 'pricing' | 'review';

interface PipelineFormData {
  // Basic Info
  name: string;
  slug: string;
  tagline: string;
  description: string;
  category: string;
  // Definition
  definition: string;
  // Configuration
  allowAnonymousUse: boolean;
  persistAnonymousState: boolean;
  tags: string;
  // Pricing
  isFree: boolean;
  price: string;
  requiresPurchase: boolean;
}

interface ValidationError {
  field: string;
  message: string;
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

const STEPS: { id: PublishStep; label: string; number: number }[] = [
  { id: 'basic', label: 'Basic Info', number: 1 },
  { id: 'definition', label: 'Definition', number: 2 },
  { id: 'configuration', label: 'Configuration', number: 3 },
  { id: 'pricing', label: 'Pricing', number: 4 },
  { id: 'review', label: 'Review', number: 5 },
];

const SLUG_REGEX = /^[a-z0-9-]+$/;
const PLATFORM_FEE_PERCENT = 15;

// =============================================================================
// Component
// =============================================================================

const PipelinePublisherPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  // Form state
  const [currentStep, setCurrentStep] = useState<PublishStep>('basic');
  const [formData, setFormData] = useState<PipelineFormData>({
    name: '',
    slug: '',
    tagline: '',
    description: '',
    category: 'productivity',
    definition: '',
    allowAnonymousUse: true,
    persistAnonymousState: true,
    tags: '',
    isFree: true,
    price: '',
    requiresPurchase: false,
  });

  // Publishing state
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishSuccess, setPublishSuccess] = useState(false);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/login?returnTo=/publish/pipeline', { replace: true });
    }
  }, [isAuthenticated, authLoading, navigate]);

  // =============================================================================
  // Validation
  // =============================================================================

  const validateBasicInfo = useCallback((): ValidationError[] => {
    const errors: ValidationError[] = [];

    if (!formData.name.trim()) {
      errors.push({ field: 'name', message: 'Name is required' });
    }

    if (!formData.slug.trim()) {
      errors.push({ field: 'slug', message: 'Slug is required' });
    } else if (!SLUG_REGEX.test(formData.slug)) {
      errors.push({ field: 'slug', message: 'Slug must contain only lowercase letters, numbers, and hyphens' });
    } else if (formData.slug.length < 3 || formData.slug.length > 100) {
      errors.push({ field: 'slug', message: 'Slug must be between 3 and 100 characters' });
    }

    return errors;
  }, [formData.name, formData.slug]);

  const validateDefinition = useCallback((): ValidationError[] => {
    const errors: ValidationError[] = [];

    if (!formData.definition.trim()) {
      errors.push({ field: 'definition', message: 'Pipeline definition is required' });
    } else {
      try {
        JSON.parse(formData.definition);
      } catch {
        errors.push({ field: 'definition', message: 'Invalid JSON format' });
      }
    }

    return errors;
  }, [formData.definition]);

  const validatePricing = useCallback((): ValidationError[] => {
    const errors: ValidationError[] = [];

    if (!formData.isFree) {
      const priceValue = parseFloat(formData.price);
      if (isNaN(priceValue) || priceValue <= 0) {
        errors.push({ field: 'price', message: 'Please enter a valid price greater than 0' });
      }
    }

    return errors;
  }, [formData.isFree, formData.price]);

  const validationByStep = useMemo(() => ({
    basic: validateBasicInfo(),
    definition: validateDefinition(),
    configuration: [], // No required fields
    pricing: validatePricing(),
    review: [],
  }), [validateBasicInfo, validateDefinition, validatePricing]);

  const allValidationErrors = useMemo(() => {
    return [
      ...validationByStep.basic,
      ...validationByStep.definition,
      ...validationByStep.pricing,
    ];
  }, [validationByStep]);

  const isCurrentStepValid = useMemo(() => {
    return validationByStep[currentStep].length === 0;
  }, [validationByStep, currentStep]);

  const isFormValid = useMemo(() => {
    return allValidationErrors.length === 0;
  }, [allValidationErrors]);

  // JSON validation status
  const jsonValidationStatus = useMemo(() => {
    if (!formData.definition.trim()) {
      return { valid: false, message: 'Enter your pipeline definition' };
    }
    try {
      const parsed = JSON.parse(formData.definition);
      const keys = Object.keys(parsed);
      return { valid: true, message: `Valid JSON with ${keys.length} top-level keys` };
    } catch (e) {
      return { valid: false, message: `Invalid JSON: ${(e as Error).message}` };
    }
  }, [formData.definition]);

  // Creator earnings calculation
  const creatorEarnings = useMemo(() => {
    if (formData.isFree) return null;
    const priceValue = parseFloat(formData.price) || 0;
    const earnings = priceValue * (1 - PLATFORM_FEE_PERCENT / 100);
    return earnings.toFixed(2);
  }, [formData.isFree, formData.price]);

  // =============================================================================
  // Handlers
  // =============================================================================

  const updateField = <K extends keyof PipelineFormData>(
    field: K,
    value: PipelineFormData[K]
  ) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const goToStep = (step: PublishStep) => {
    setCurrentStep(step);
  };

  const goNext = () => {
    const currentIndex = STEPS.findIndex(s => s.id === currentStep);
    if (currentIndex < STEPS.length - 1) {
      setCurrentStep(STEPS[currentIndex + 1].id);
    }
  };

  const goPrev = () => {
    const currentIndex = STEPS.findIndex(s => s.id === currentStep);
    if (currentIndex > 0) {
      setCurrentStep(STEPS[currentIndex - 1].id);
    }
  };

  const handlePublish = async () => {
    if (!isFormValid) return;

    setIsPublishing(true);
    setPublishError(null);

    try {
      // Parse tags
      const tagsArray = formData.tags
        .split(',')
        .map(t => t.trim())
        .filter(t => t.length > 0);

      // Convert price to cents
      const oneTimePrice = formData.isFree ? null : Math.round(parseFloat(formData.price) * 100);

      // Parse definition
      const definition = JSON.parse(formData.definition);

      const payload = {
        name: formData.name.trim(),
        slug: formData.slug.trim(),
        tagline: formData.tagline.trim() || null,
        description: formData.description.trim() || null,
        definition,
        category: formData.category,
        tags: tagsArray,
        isFree: formData.isFree,
        oneTimePrice,
        allowAnonymousUse: formData.allowAnonymousUse,
        persistAnonymousState: formData.persistAnonymousState,
        requiresPurchase: formData.requiresPurchase,
      };

      const response = await request<{ pipeline: { slug: string } }>('/pipelines', {
        method: 'POST',
        requiresAuth: true,
        body: payload,
      });

      if (response.success && response.data) {
        setPublishSuccess(true);
        setPublishedSlug(response.data.pipeline.slug);
      } else {
        setPublishError(response.error?.message || 'Failed to publish pipeline');
      }
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : 'An unexpected error occurred');
    } finally {
      setIsPublishing(false);
    }
  };

  // =============================================================================
  // Render Helpers
  // =============================================================================

  const renderStepIndicator = () => (
    <div style={styles.stepNav}>
      {STEPS.map((step, index) => {
        const isActive = currentStep === step.id;
        const isPast = STEPS.findIndex(s => s.id === currentStep) > index;
        const stepErrors = validationByStep[step.id];
        const hasErrors = stepErrors.length > 0;

        return (
          <React.Fragment key={step.id}>
            <button
              onClick={() => goToStep(step.id)}
              style={{
                ...styles.stepBtn,
                ...(isActive ? styles.stepBtnActive : {}),
                ...(isPast && !hasErrors ? styles.stepBtnComplete : {}),
                ...(hasErrors && !isActive ? styles.stepBtnError : {}),
              }}
            >
              <span style={styles.stepNumber}>{step.number}</span>
              <span style={styles.stepLabel}>{step.label}</span>
            </button>
            {index < STEPS.length - 1 && (
              <span style={styles.stepArrow}>&#8594;</span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );

  const renderBasicInfoStep = () => (
    <div style={styles.stepContent}>
      <h3 style={styles.stepTitle}>Basic Information</h3>
      <p style={styles.stepDescription}>
        Provide the essential details about your pipeline product.
      </p>

      <div style={styles.formGroup}>
        <label style={styles.label}>
          Name <span style={styles.required}>*</span>
        </label>
        <input
          type="text"
          value={formData.name}
          onChange={e => updateField('name', e.target.value)}
          placeholder="My Amazing Pipeline"
          style={styles.input}
        />
        {validationByStep.basic.find(e => e.field === 'name') && (
          <span style={styles.errorText}>
            {validationByStep.basic.find(e => e.field === 'name')?.message}
          </span>
        )}
      </div>

      <div style={styles.formGroup}>
        <label style={styles.label}>
          Slug <span style={styles.required}>*</span>
        </label>
        <input
          type="text"
          value={formData.slug}
          onChange={e => updateField('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
          placeholder="my-amazing-pipeline"
          style={styles.input}
        />
        <span style={styles.helpText}>
          URL-friendly identifier (lowercase letters, numbers, hyphens only)
        </span>
        {validationByStep.basic.find(e => e.field === 'slug') && (
          <span style={styles.errorText}>
            {validationByStep.basic.find(e => e.field === 'slug')?.message}
          </span>
        )}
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
        <span style={styles.helpText}>
          Brief one-liner for your pipeline (optional)
        </span>
      </div>

      <div style={styles.formGroup}>
        <label style={styles.label}>Description</label>
        <textarea
          value={formData.description}
          onChange={e => updateField('description', e.target.value)}
          placeholder="Describe what your pipeline does, its features, and how to use it..."
          style={styles.textarea}
          rows={5}
        />
        <span style={styles.helpText}>
          Markdown supported. Explain what makes your pipeline useful.
        </span>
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
    </div>
  );

  const renderDefinitionStep = () => (
    <div style={styles.stepContent}>
      <h3 style={styles.stepTitle}>Pipeline Definition</h3>
      <p style={styles.stepDescription}>
        Enter your pipeline definition as JSON. This defines the structure and behavior of your pipeline.
      </p>

      <div style={styles.formGroup}>
        <label style={styles.label}>
          Definition JSON <span style={styles.required}>*</span>
        </label>
        <textarea
          value={formData.definition}
          onChange={e => updateField('definition', e.target.value)}
          placeholder={`{
  "nodes": [],
  "connections": [],
  "settings": {}
}`}
          style={{
            ...styles.textarea,
            ...styles.codeTextarea,
          }}
          rows={15}
        />
        <div
          style={{
            ...styles.validationStatus,
            ...(jsonValidationStatus.valid ? styles.validationValid : styles.validationInvalid),
          }}
        >
          <span style={styles.validationIcon}>
            {jsonValidationStatus.valid ? '\u2713' : '\u2717'}
          </span>
          <span>{jsonValidationStatus.message}</span>
        </div>
      </div>

      <div style={styles.infoBox}>
        <strong>Note:</strong> A visual editor will be available in a future update.
        For now, paste or type your pipeline definition JSON directly.
      </div>
    </div>
  );

  const renderConfigurationStep = () => (
    <div style={styles.stepContent}>
      <h3 style={styles.stepTitle}>Configuration</h3>
      <p style={styles.stepDescription}>
        Configure access and usage settings for your pipeline.
      </p>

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

      <div style={styles.formGroup}>
        <label style={styles.label}>Tags</label>
        <input
          type="text"
          value={formData.tags}
          onChange={e => updateField('tags', e.target.value)}
          placeholder="automation, workflow, api"
          style={styles.input}
        />
        <span style={styles.helpText}>
          Comma-separated list of tags to help users discover your pipeline
        </span>
      </div>
    </div>
  );

  const renderPricingStep = () => (
    <div style={styles.stepContent}>
      <h3 style={styles.stepTitle}>Pricing</h3>
      <p style={styles.stepDescription}>
        Set the pricing model for your pipeline product.
      </p>

      <div style={styles.pricingToggle}>
        <button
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
            {validationByStep.pricing.find(e => e.field === 'price') && (
              <span style={styles.errorText}>
                {validationByStep.pricing.find(e => e.field === 'price')?.message}
              </span>
            )}
          </div>

          {creatorEarnings && (
            <div style={styles.earningsDisplay}>
              <span style={styles.earningsLabel}>Creator earnings:</span>
              <span style={styles.earningsValue}>${creatorEarnings}</span>
              <span style={styles.earningsFee}>(after {PLATFORM_FEE_PERCENT}% platform fee)</span>
            </div>
          )}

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
    </div>
  );

  const renderReviewStep = () => (
    <div style={styles.stepContent}>
      <h3 style={styles.stepTitle}>Review &amp; Publish</h3>
      <p style={styles.stepDescription}>
        Review your pipeline details before publishing.
      </p>

      {/* Summary Card */}
      <div style={styles.summaryCard}>
        <div style={styles.summaryHeader}>
          <h4 style={styles.summaryTitle}>{formData.name || 'Untitled Pipeline'}</h4>
          {formData.tagline && (
            <p style={styles.summaryTagline}>{formData.tagline}</p>
          )}
        </div>

        <div style={styles.summaryGrid}>
          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>Slug</span>
            <span style={styles.summaryValue}>{formData.slug || '-'}</span>
          </div>
          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>Category</span>
            <span style={styles.summaryValue}>
              {CATEGORIES.find(c => c.value === formData.category)?.label}
            </span>
          </div>
          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>Pricing</span>
            <span style={styles.summaryValue}>
              {formData.isFree ? 'Free' : `$${formData.price}`}
            </span>
          </div>
          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>Tags</span>
            <span style={styles.summaryValue}>
              {formData.tags || 'None'}
            </span>
          </div>
        </div>

        <div style={styles.summarySection}>
          <span style={styles.summaryLabel}>Settings</span>
          <ul style={styles.settingsList}>
            <li>
              {formData.allowAnonymousUse ? '\u2713' : '\u2717'} Allow anonymous use
            </li>
            <li>
              {formData.persistAnonymousState ? '\u2713' : '\u2717'} Persist anonymous state
            </li>
            {!formData.isFree && (
              <li>
                {formData.requiresPurchase ? '\u2713' : '\u2717'} Require purchase
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* Validation Checklist */}
      <div style={styles.checklist}>
        <h4 style={styles.checklistTitle}>Validation Checklist</h4>
        {[
          { label: 'Name provided', valid: !!formData.name.trim() },
          { label: 'Valid slug format', valid: SLUG_REGEX.test(formData.slug) && formData.slug.length >= 3 },
          { label: 'Pipeline definition is valid JSON', valid: jsonValidationStatus.valid },
          { label: 'Pricing configured', valid: formData.isFree || parseFloat(formData.price) > 0 },
        ].map((item, index) => (
          <div
            key={index}
            style={{
              ...styles.checklistItem,
              ...(item.valid ? styles.checklistItemPassed : styles.checklistItemFailed),
            }}
          >
            <span style={styles.checkIcon}>
              {item.valid ? '\u2713' : '\u2717'}
            </span>
            <span>{item.label}</span>
          </div>
        ))}
      </div>

      {/* Publish Button */}
      {publishSuccess ? (
        <div style={styles.successMessage}>
          <span style={styles.successIcon}>&#127881;</span>
          <h4>Pipeline Published Successfully!</h4>
          <p>Your pipeline is now live and available to users.</p>
          <div style={styles.successActions}>
            <button
              onClick={() => navigate(`/embed/pipeline/${publishedSlug}`)}
              style={styles.primaryButton}
            >
              View Pipeline
            </button>
            <button
              onClick={() => {
                setFormData({
                  name: '',
                  slug: '',
                  tagline: '',
                  description: '',
                  category: 'productivity',
                  definition: '',
                  allowAnonymousUse: true,
                  persistAnonymousState: true,
                  tags: '',
                  isFree: true,
                  price: '',
                  requiresPurchase: false,
                });
                setCurrentStep('basic');
                setPublishSuccess(false);
                setPublishedSlug(null);
              }}
              style={styles.secondaryButton}
            >
              Create Another
            </button>
          </div>
        </div>
      ) : (
        <>
          {publishError && (
            <div style={styles.errorMessage}>
              <span style={styles.errorIcon}>\u2717</span>
              <span>{publishError}</span>
            </div>
          )}

          <button
            onClick={handlePublish}
            disabled={!isFormValid || isPublishing}
            style={{
              ...styles.publishButton,
              ...(!isFormValid ? styles.publishButtonDisabled : {}),
            }}
          >
            {isPublishing ? (
              <>
                <span style={styles.spinner}></span>
                Publishing...
              </>
            ) : (
              <>
                <span>&#128640;</span>
                Publish Pipeline
              </>
            )}
          </button>

          {!isFormValid && (
            <p style={styles.publishWarning}>
              Please resolve all validation errors before publishing.
            </p>
          )}
        </>
      )}
    </div>
  );

  // =============================================================================
  // Main Render
  // =============================================================================

  if (authLoading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingSpinner} />
        <p style={styles.loadingText}>Loading...</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <AppNavbar pageTitle="Publish Pipeline" showCreateButton={false} />

      <div style={styles.content}>
        <div style={styles.wizard}>
          {/* Step Navigation */}
          {renderStepIndicator()}

          {/* Step Content */}
          <div style={styles.panel}>
            {currentStep === 'basic' && renderBasicInfoStep()}
            {currentStep === 'definition' && renderDefinitionStep()}
            {currentStep === 'configuration' && renderConfigurationStep()}
            {currentStep === 'pricing' && renderPricingStep()}
            {currentStep === 'review' && renderReviewStep()}
          </div>

          {/* Navigation Buttons */}
          {currentStep !== 'review' && (
            <div style={styles.navButtons}>
              <button
                onClick={goPrev}
                disabled={currentStep === 'basic'}
                style={{
                  ...styles.navButton,
                  ...(currentStep === 'basic' ? styles.navButtonDisabled : {}),
                }}
              >
                &#8592; Previous
              </button>
              <button
                onClick={goNext}
                style={styles.navButtonPrimary}
              >
                Next &#8594;
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Keyframes for spinner animation */}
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
  container: {
    minHeight: '100vh',
    background: 'var(--sn-bg-primary, #0f0f19)',
    color: 'var(--sn-text-primary, #fff)',
  },
  content: {
    maxWidth: 900,
    margin: '0 auto',
    padding: '24px 16px 48px',
  },
  wizard: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    gap: 16,
  },
  loadingSpinner: {
    width: 40,
    height: 40,
    border: '3px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: 'var(--sn-accent-primary, #8b5cf6)',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  loadingText: {
    color: 'var(--sn-text-secondary, #94a3b8)',
    fontSize: 14,
  },

  // Step Navigation
  stepNav: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '16px 20px',
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    borderRadius: 12,
    overflowX: 'auto',
  },
  stepBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 16px',
    background: 'transparent',
    border: 'none',
    borderRadius: 8,
    color: 'var(--sn-text-secondary, #94a3b8)',
    cursor: 'pointer',
    fontSize: 14,
    transition: 'all 0.2s',
    whiteSpace: 'nowrap',
  },
  stepBtnActive: {
    background: 'var(--sn-accent-primary, #8b5cf6)',
    color: '#fff',
  },
  stepBtnComplete: {
    color: '#2ecc71',
  },
  stepBtnError: {
    color: '#e74c3c',
  },
  stepNumber: {
    width: 24,
    height: 24,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '50%',
    background: 'rgba(255, 255, 255, 0.1)',
    fontSize: 12,
    fontWeight: 600,
  },
  stepLabel: {
    fontSize: 14,
  },
  stepArrow: {
    color: 'var(--sn-text-muted, #64748b)',
    fontSize: 14,
  },

  // Panel
  panel: {
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    borderRadius: 12,
    padding: 32,
  },
  stepContent: {
    maxWidth: 640,
    margin: '0 auto',
  },
  stepTitle: {
    margin: '0 0 8px',
    fontSize: 24,
    fontWeight: 600,
  },
  stepDescription: {
    margin: '0 0 32px',
    color: 'var(--sn-text-secondary, #94a3b8)',
    fontSize: 15,
  },

  // Form Elements
  formGroup: {
    marginBottom: 24,
  },
  label: {
    display: 'block',
    marginBottom: 8,
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--sn-text-primary, #fff)',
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
    color: 'var(--sn-text-primary, #fff)',
    fontSize: 15,
    outline: 'none',
    transition: 'border-color 0.2s',
    boxSizing: 'border-box',
  },
  textarea: {
    width: '100%',
    padding: '12px 16px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '1px solid var(--sn-border, #333)',
    borderRadius: 8,
    color: 'var(--sn-text-primary, #fff)',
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
    color: 'var(--sn-text-primary, #fff)',
    fontSize: 15,
    outline: 'none',
    cursor: 'pointer',
    boxSizing: 'border-box',
  },
  helpText: {
    display: 'block',
    marginTop: 6,
    fontSize: 13,
    color: 'var(--sn-text-muted, #64748b)',
  },
  errorText: {
    display: 'block',
    marginTop: 6,
    fontSize: 13,
    color: '#e74c3c',
  },

  // Toggle / Checkbox
  toggleGroup: {
    marginBottom: 20,
    padding: '16px',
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
    accentColor: 'var(--sn-accent-primary, #8b5cf6)',
    cursor: 'pointer',
  },
  toggleText: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  toggleDescription: {
    fontSize: 13,
    color: 'var(--sn-text-muted, #64748b)',
    fontWeight: 400,
  },

  // JSON Validation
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

  // Info Box
  infoBox: {
    marginTop: 24,
    padding: 16,
    background: 'rgba(139, 92, 246, 0.1)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 8,
    fontSize: 14,
    color: 'var(--sn-text-secondary, #94a3b8)',
  },

  // Pricing
  pricingToggle: {
    display: 'flex',
    gap: 16,
    marginBottom: 28,
  },
  pricingOption: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: '24px 16px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '2px solid transparent',
    borderRadius: 12,
    color: 'var(--sn-text-secondary, #94a3b8)',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  pricingOptionActive: {
    background: 'rgba(139, 92, 246, 0.1)',
    borderColor: 'var(--sn-accent-primary, #8b5cf6)',
    color: 'var(--sn-text-primary, #fff)',
  },
  pricingIcon: {
    fontSize: 32,
  },
  pricingLabel: {
    fontSize: 16,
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
    color: 'var(--sn-text-muted, #64748b)',
    fontSize: 16,
    fontWeight: 500,
  },
  priceInput: {
    flex: 1,
    padding: '12px 16px',
    background: 'transparent',
    border: 'none',
    color: 'var(--sn-text-primary, #fff)',
    fontSize: 16,
    outline: 'none',
  },
  earningsDisplay: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 24,
    padding: '14px 16px',
    background: 'rgba(46, 204, 113, 0.1)',
    borderRadius: 8,
  },
  earningsLabel: {
    fontSize: 14,
    color: 'var(--sn-text-secondary, #94a3b8)',
  },
  earningsValue: {
    fontSize: 20,
    fontWeight: 600,
    color: '#2ecc71',
  },
  earningsFee: {
    fontSize: 13,
    color: 'var(--sn-text-muted, #64748b)',
  },

  // Summary (Review Step)
  summaryCard: {
    padding: 24,
    background: 'var(--sn-bg-tertiary, #252540)',
    borderRadius: 12,
    marginBottom: 24,
  },
  summaryHeader: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottom: '1px solid var(--sn-border, #333)',
  },
  summaryTitle: {
    margin: 0,
    fontSize: 22,
    fontWeight: 600,
  },
  summaryTagline: {
    margin: '8px 0 0',
    color: 'var(--sn-text-secondary, #94a3b8)',
    fontSize: 15,
  },
  summaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 16,
    marginBottom: 20,
  },
  summaryItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: 'var(--sn-text-muted, #64748b)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  summaryValue: {
    fontSize: 15,
    color: 'var(--sn-text-primary, #fff)',
  },
  summarySection: {
    paddingTop: 16,
    borderTop: '1px solid var(--sn-border, #333)',
  },
  settingsList: {
    margin: '8px 0 0',
    paddingLeft: 20,
    fontSize: 14,
    color: 'var(--sn-text-secondary, #94a3b8)',
  },

  // Checklist
  checklist: {
    marginBottom: 24,
    padding: 20,
    background: 'var(--sn-bg-tertiary, #252540)',
    borderRadius: 12,
  },
  checklistTitle: {
    margin: '0 0 16px',
    fontSize: 16,
    fontWeight: 600,
  },
  checklistItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '10px 14px',
    marginBottom: 8,
    borderRadius: 8,
    fontSize: 14,
  },
  checklistItemPassed: {
    background: 'rgba(46, 204, 113, 0.1)',
    color: '#2ecc71',
  },
  checklistItemFailed: {
    background: 'rgba(231, 76, 60, 0.1)',
    color: '#e74c3c',
  },
  checkIcon: {
    fontSize: 16,
    fontWeight: 600,
  },

  // Publish Button
  publishButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
    padding: '16px 24px',
    background: 'var(--sn-accent-primary, #8b5cf6)',
    border: 'none',
    borderRadius: 10,
    color: '#fff',
    fontSize: 17,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  publishButtonDisabled: {
    background: 'var(--sn-bg-tertiary, #252540)',
    color: 'var(--sn-text-muted, #64748b)',
    cursor: 'not-allowed',
  },
  publishWarning: {
    marginTop: 12,
    textAlign: 'center',
    color: '#e74c3c',
    fontSize: 14,
  },
  spinner: {
    width: 18,
    height: 18,
    border: '2px solid rgba(255, 255, 255, 0.3)',
    borderTopColor: '#fff',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },

  // Success / Error Messages
  successMessage: {
    textAlign: 'center',
    padding: 32,
    background: 'rgba(46, 204, 113, 0.1)',
    borderRadius: 12,
  },
  successIcon: {
    fontSize: 48,
    display: 'block',
    marginBottom: 16,
  },
  successActions: {
    display: 'flex',
    gap: 12,
    justifyContent: 'center',
    marginTop: 24,
  },
  primaryButton: {
    padding: '12px 24px',
    background: 'var(--sn-accent-primary, #8b5cf6)',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 15,
    fontWeight: 500,
    cursor: 'pointer',
  },
  secondaryButton: {
    padding: '12px 24px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: 'none',
    borderRadius: 8,
    color: 'var(--sn-text-primary, #fff)',
    fontSize: 15,
    fontWeight: 500,
    cursor: 'pointer',
  },
  errorMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    marginBottom: 16,
    background: 'rgba(231, 76, 60, 0.1)',
    border: '1px solid rgba(231, 76, 60, 0.3)',
    borderRadius: 8,
    color: '#e74c3c',
    fontSize: 14,
  },
  errorIcon: {
    fontSize: 18,
    fontWeight: 600,
  },

  // Navigation Buttons
  navButtons: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 16,
    marginTop: 8,
  },
  navButton: {
    padding: '12px 24px',
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    border: '1px solid var(--sn-border, #333)',
    borderRadius: 8,
    color: 'var(--sn-text-primary, #fff)',
    fontSize: 15,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  navButtonDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  navButtonPrimary: {
    padding: '12px 24px',
    background: 'var(--sn-accent-primary, #8b5cf6)',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 15,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
};

export default PipelinePublisherPage;
