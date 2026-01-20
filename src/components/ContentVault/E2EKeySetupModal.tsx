/**
 * E2E Key Setup Modal
 *
 * Guides users through setting up end-to-end encryption for their content vault.
 * Includes passphrase creation and recovery phrase backup.
 */

import React, { useState, useCallback } from 'react';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { SNInput } from '../../shared-ui/SNInput';
import { useAuthContext } from '../../contexts/AuthContext';
import { getUserKeyManager } from '../../services/UserKeyManager';

// ============================================
// Types
// ============================================

export interface E2EKeySetupModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal is closed */
  onClose: () => void;
  /** Callback when setup is complete */
  onComplete?: () => void;
}

type SetupStep = 'intro' | 'passphrase' | 'recovery' | 'confirm' | 'complete';

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.85)',
    backdropFilter: 'blur(12px)',
    zIndex: 10000,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modal: {
    width: '100%',
    maxWidth: 480,
    background: 'rgba(20, 20, 30, 0.95)',
    backdropFilter: 'blur(20px)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 24,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    padding: '24px 24px 0',
  },
  headerIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 56,
    borderRadius: 16,
    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.3), rgba(236, 72, 153, 0.3))',
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: 700,
    color: 'var(--sn-text-primary)',
    margin: 0,
  },
  subtitle: {
    fontSize: 14,
    color: 'var(--sn-text-secondary)',
    margin: '4px 0 0',
  },
  content: {
    padding: 24,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    marginBottom: 8,
  },
  sectionText: {
    fontSize: 14,
    color: 'var(--sn-text-secondary)',
    lineHeight: 1.6,
    marginBottom: 16,
  },
  warningBox: {
    display: 'flex',
    gap: 12,
    padding: 16,
    background: 'rgba(245, 158, 11, 0.15)',
    border: '1px solid rgba(245, 158, 11, 0.3)',
    borderRadius: 12,
    marginBottom: 20,
  },
  warningIcon: {
    color: '#f59e0b',
    flexShrink: 0,
  },
  warningText: {
    fontSize: 13,
    color: 'var(--sn-text-primary)',
    lineHeight: 1.5,
  },
  recoveryBox: {
    padding: 20,
    background: 'rgba(139, 92, 246, 0.1)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 12,
    marginBottom: 16,
  },
  recoveryWords: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 8,
    fontFamily: 'monospace',
    fontSize: 14,
  },
  recoveryWord: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
  },
  recoveryWordNum: {
    fontSize: 11,
    color: 'var(--sn-text-muted)',
    minWidth: 16,
  },
  recoveryWordText: {
    color: 'var(--sn-text-primary)',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    display: 'block',
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--sn-text-secondary)',
    marginBottom: 8,
  },
  strengthMeter: {
    display: 'flex',
    gap: 4,
    marginTop: 8,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    background: 'rgba(255, 255, 255, 0.1)',
    transition: 'background 0.2s',
  },
  checkbox: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
    cursor: 'pointer',
  },
  checkboxInput: {
    width: 20,
    height: 20,
    marginTop: 2,
  },
  checkboxLabel: {
    fontSize: 14,
    color: 'var(--sn-text-primary)',
    lineHeight: 1.5,
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 24px 24px',
    gap: 12,
  },
  steps: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  step: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: 'rgba(255, 255, 255, 0.2)',
    transition: 'all 0.2s',
  },
  stepActive: {
    background: 'var(--sn-accent-primary)',
    width: 24,
    borderRadius: 4,
  },
  stepCompleted: {
    background: 'var(--sn-success)',
  },
  successBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    padding: 20,
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.2), rgba(34, 197, 94, 0.4))',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    color: '#22c55e',
  },
  successTitle: {
    fontSize: 18,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    marginBottom: 8,
  },
  successText: {
    fontSize: 14,
    color: 'var(--sn-text-secondary)',
    lineHeight: 1.5,
  },
};

// ============================================
// Component
// ============================================

export const E2EKeySetupModal: React.FC<E2EKeySetupModalProps> = ({
  isOpen,
  onClose,
  onComplete,
}) => {
  const { user } = useAuthContext();

  // State
  const [step, setStep] = useState<SetupStep>('intro');
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [hint, setHint] = useState('');
  const [recoveryPhrase, setRecoveryPhrase] = useState<string[]>([]);
  const [hasCopiedRecovery, setHasCopiedRecovery] = useState(false);
  const [hasConfirmedRecovery, setHasConfirmedRecovery] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset state when modal closes
  React.useEffect(() => {
    if (!isOpen) {
      setStep('intro');
      setPassphrase('');
      setConfirmPassphrase('');
      setHint('');
      setRecoveryPhrase([]);
      setHasCopiedRecovery(false);
      setHasConfirmedRecovery(false);
      setError(null);
    }
  }, [isOpen]);

  // Calculate password strength
  const getPasswordStrength = (pwd: string): number => {
    let strength = 0;
    if (pwd.length >= 8) strength++;
    if (pwd.length >= 12) strength++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) strength++;
    if (/\d/.test(pwd)) strength++;
    if (/[^a-zA-Z0-9]/.test(pwd)) strength++;
    return Math.min(strength, 4);
  };

  const strength = getPasswordStrength(passphrase);
  const strengthColors = ['#ef4444', '#f59e0b', '#eab308', '#22c55e'];

  // Handle setup
  const handleSetup = useCallback(async () => {
    if (!user?.id) return;

    setIsLoading(true);
    setError(null);

    try {
      const keyManager = getUserKeyManager(user.id);
      const result = await keyManager.setupE2EKeys(passphrase, hint || undefined);

      // Parse recovery mnemonic into words
      setRecoveryPhrase(result.recoveryMnemonic.split(' '));
      setStep('recovery');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set up encryption');
    } finally {
      setIsLoading(false);
    }
  }, [user?.id, passphrase, hint]);

  // Handle copy recovery phrase
  const handleCopyRecovery = useCallback(() => {
    navigator.clipboard.writeText(recoveryPhrase.join(' '));
    setHasCopiedRecovery(true);
  }, [recoveryPhrase]);

  // Handle complete
  const handleComplete = useCallback(() => {
    onComplete?.();
    onClose();
  }, [onComplete, onClose]);

  // Handle overlay click
  const handleOverlayClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget && step === 'intro') {
      onClose();
    }
  }, [onClose, step]);

  if (!isOpen) return null;

  // Render current step content
  const renderStepContent = () => {
    switch (step) {
      case 'intro':
        return (
          <>
            <div style={styles.section}>
              <p style={styles.sectionText}>
                End-to-end encryption ensures that only you can access your private content.
                Not even StickerNest can read your encrypted data.
              </p>
            </div>

            <div style={styles.warningBox}>
              <SNIcon name="alert-triangle" size="md" style={styles.warningIcon} />
              <div style={styles.warningText}>
                <strong>Important:</strong> You'll create a passphrase and receive a recovery phrase.
                If you lose both, your encrypted data cannot be recovered.
              </div>
            </div>

            <div style={styles.section}>
              <div style={styles.sectionTitle}>What you'll need:</div>
              <ul style={{ ...styles.sectionText, paddingLeft: 20 }}>
                <li>A strong passphrase you'll remember</li>
                <li>A safe place to store your recovery phrase</li>
                <li>About 2 minutes to complete setup</li>
              </ul>
            </div>
          </>
        );

      case 'passphrase':
        return (
          <>
            <div style={styles.inputGroup}>
              <label style={styles.inputLabel}>Create your passphrase</label>
              <SNInput
                type="password"
                placeholder="Enter a strong passphrase..."
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                autoFocus
              />
              <div style={styles.strengthMeter}>
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    style={{
                      ...styles.strengthBar,
                      background: i < strength ? strengthColors[strength - 1] : undefined,
                    }}
                  />
                ))}
              </div>
              <span style={{ fontSize: 12, color: 'var(--sn-text-muted)', marginTop: 4, display: 'block' }}>
                {strength === 0 && 'Enter a passphrase'}
                {strength === 1 && 'Weak - add more characters'}
                {strength === 2 && 'Fair - add numbers or symbols'}
                {strength === 3 && 'Good - consider making it longer'}
                {strength === 4 && 'Strong passphrase'}
              </span>
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.inputLabel}>Confirm passphrase</label>
              <SNInput
                type="password"
                placeholder="Confirm your passphrase..."
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                error={confirmPassphrase && passphrase !== confirmPassphrase ? "Passphrases don't match" : undefined}
              />
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.inputLabel}>Passphrase hint (optional)</label>
              <SNInput
                placeholder="A hint to help you remember..."
                value={hint}
                onChange={(e) => setHint(e.target.value)}
              />
              <span style={{ fontSize: 12, color: 'var(--sn-text-muted)', marginTop: 4, display: 'block' }}>
                This hint will be visible - don't include your actual passphrase
              </span>
            </div>

            {error && (
              <div style={{ ...styles.warningBox, background: 'rgba(239, 68, 68, 0.15)', borderColor: 'rgba(239, 68, 68, 0.3)' }}>
                <SNIcon name="alert-circle" size="sm" style={{ color: '#ef4444' }} />
                <span style={{ fontSize: 13, color: 'var(--sn-text-primary)' }}>{error}</span>
              </div>
            )}
          </>
        );

      case 'recovery':
        return (
          <>
            <div style={styles.warningBox}>
              <SNIcon name="alert-triangle" size="md" style={styles.warningIcon} />
              <div style={styles.warningText}>
                <strong>Write this down!</strong> This is your recovery phrase.
                Store it safely - you'll need it if you forget your passphrase.
              </div>
            </div>

            <div style={styles.recoveryBox}>
              <div style={styles.recoveryWords}>
                {recoveryPhrase.map((word, index) => (
                  <div key={index} style={styles.recoveryWord}>
                    <span style={styles.recoveryWordNum}>{index + 1}.</span>
                    <span style={styles.recoveryWordText}>{word}</span>
                  </div>
                ))}
              </div>
            </div>

            <SNButton
              variant="secondary"
              size="md"
              leftIcon={hasCopiedRecovery ? 'check' : 'copy'}
              onClick={handleCopyRecovery}
              style={{ width: '100%', marginBottom: 16 }}
            >
              {hasCopiedRecovery ? 'Copied!' : 'Copy to Clipboard'}
            </SNButton>

            <label style={styles.checkbox}>
              <input
                type="checkbox"
                checked={hasConfirmedRecovery}
                onChange={(e) => setHasConfirmedRecovery(e.target.checked)}
                style={styles.checkboxInput}
              />
              <span style={styles.checkboxLabel}>
                I have safely stored my recovery phrase and understand that
                losing it may result in permanent loss of access to my encrypted data.
              </span>
            </label>
          </>
        );

      case 'complete':
        return (
          <div style={styles.successBox}>
            <div style={styles.successIcon}>
              <SNIcon name="shield-check" size="xl" />
            </div>
            <div style={styles.successTitle}>Encryption Enabled!</div>
            <p style={styles.successText}>
              Your Content Vault is now protected with end-to-end encryption.
              Any content you mark as E2E encrypted will be secured with your passphrase.
            </p>
          </div>
        );

      default:
        return null;
    }
  };

  // Get step progress
  const stepOrder: SetupStep[] = ['intro', 'passphrase', 'recovery', 'complete'];
  const currentStepIndex = stepOrder.indexOf(step);

  return (
    <div style={styles.overlay} onClick={handleOverlayClick}>
      <div style={styles.modal}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerIcon}>
            <SNIcon name="lock" size="lg" />
          </div>
          <div style={styles.headerContent}>
            <h2 style={styles.title}>
              {step === 'complete' ? 'Setup Complete' : 'Set Up E2E Encryption'}
            </h2>
            <p style={styles.subtitle}>
              {step === 'intro' && 'Protect your private content'}
              {step === 'passphrase' && 'Create your encryption passphrase'}
              {step === 'recovery' && 'Save your recovery phrase'}
              {step === 'complete' && 'Your vault is now secure'}
            </p>
          </div>
          {step === 'intro' && (
            <SNIconButton icon="x" size="sm" variant="ghost" onClick={onClose} />
          )}
        </div>

        {/* Content */}
        <div style={styles.content}>
          {renderStepContent()}
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          {/* Progress dots */}
          <div style={styles.steps}>
            {stepOrder.map((s, i) => (
              <div
                key={s}
                style={{
                  ...styles.step,
                  ...(i === currentStepIndex ? styles.stepActive : {}),
                  ...(i < currentStepIndex ? styles.stepCompleted : {}),
                }}
              />
            ))}
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 8 }}>
            {step === 'intro' && (
              <SNButton variant="primary" onClick={() => setStep('passphrase')}>
                Get Started
              </SNButton>
            )}

            {step === 'passphrase' && (
              <>
                <SNButton variant="ghost" onClick={() => setStep('intro')}>
                  Back
                </SNButton>
                <SNButton
                  variant="primary"
                  onClick={handleSetup}
                  loading={isLoading}
                  disabled={
                    passphrase.length < 8 ||
                    passphrase !== confirmPassphrase ||
                    strength < 2
                  }
                >
                  Continue
                </SNButton>
              </>
            )}

            {step === 'recovery' && (
              <SNButton
                variant="primary"
                onClick={() => setStep('complete')}
                disabled={!hasConfirmedRecovery}
              >
                I've Saved It
              </SNButton>
            )}

            {step === 'complete' && (
              <SNButton variant="primary" onClick={handleComplete}>
                Done
              </SNButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default E2EKeySetupModal;
