/**
 * StickerNest v4 - Demo Mode Overlay
 *
 * Watermark and purchase CTA overlay for demo mode.
 */

import React, { useState } from 'react';

interface DemoModeOverlayProps {
  productName: string;
  price: number | string;
  onPurchase: () => void;
  onViewDetails: () => void;
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: 16,
  },
  watermark: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: '6px 12px',
    background: 'rgba(251, 191, 36, 0.15)',
    border: '1px solid rgba(251, 191, 36, 0.3)',
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 600,
    color: '#fbbf24',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  watermarkIcon: {
    fontSize: 12,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: '12px 16px',
    background: 'linear-gradient(transparent, rgba(0, 0, 0, 0.9))',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    pointerEvents: 'auto',
  },
  infoSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  notice: {
    fontSize: 12,
    color: '#fbbf24',
    margin: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  hint: {
    fontSize: 11,
    color: '#64748b',
    margin: 0,
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  primaryButton: {
    padding: '10px 20px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'transform 0.2s, background 0.2s',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  secondaryButton: {
    padding: '10px 16px',
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
  toast: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    padding: '12px 20px',
    background: 'rgba(251, 191, 36, 0.95)',
    borderRadius: 10,
    fontSize: 14,
    fontWeight: 500,
    color: '#000',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)',
    pointerEvents: 'auto',
    animation: 'fadeInOut 3s ease-in-out',
  },
};

export const DemoModeOverlay: React.FC<DemoModeOverlayProps> = ({
  productName,
  price,
  onPurchase,
  onViewDetails,
}) => {
  const [showToast, setShowToast] = useState(false);

  const formatPrice = (p: number | string) => {
    if (typeof p === 'string') return p;
    return `$${(p / 100).toFixed(2)}`;
  };

  const handleInteraction = () => {
    // Show toast when user interacts in demo mode
    // This is triggered by the parent component on write attempts
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  // Expose function for parent to trigger toast
  React.useEffect(() => {
    (window as any).__demoToast = handleInteraction;
    return () => {
      delete (window as any).__demoToast;
    };
  }, []);

  return (
    <div style={styles.overlay}>
      {/* Demo watermark */}
      <div style={styles.watermark}>
        <span style={styles.watermarkIcon}>🎮</span>
        Demo Mode
      </div>

      {/* Toast notification */}
      {showToast && (
        <div style={styles.toast}>
          <span>⚠️</span>
          Progress won't be saved in demo mode
        </div>
      )}

      {/* Bottom CTA bar */}
      <div style={styles.bottomBar}>
        <div style={styles.infoSection}>
          <p style={styles.notice}>
            <span>💡</span>
            Changes won't be saved
          </p>
          <p style={styles.hint}>
            Purchase to save your progress and get embed code
          </p>
        </div>

        <div style={styles.actions}>
          <button
            style={styles.secondaryButton}
            onClick={onViewDetails}
          >
            View Details
          </button>
          <button
            style={styles.primaryButton}
            onClick={onPurchase}
          >
            <span>🛒</span>
            {typeof price === 'string' && price === 'Free'
              ? 'Get for Free'
              : `Purchase ${formatPrice(price)}`}
          </button>
        </div>
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes fadeInOut {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0.95); }
          10% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
          80% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -50%) scale(0.95); }
        }
      `}</style>
    </div>
  );
};

export default DemoModeOverlay;
