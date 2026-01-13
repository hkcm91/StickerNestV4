/**
 * StickerNest v3 - Mobile Tool Button
 *
 * Touch-optimized button for mobile toolbar with long-press support.
 */

import React, { useCallback, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronDown } from 'lucide-react';
import { TOUCH_CONFIG, TOUCH_TARGETS } from '../constants';
import styles from './ToolButton.module.css';

export interface ToolButtonProps {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  disabled?: boolean;
  badge?: number;
  hasSubmenu?: boolean;
  danger?: boolean;
  onTap: () => void;
  onLongPress?: () => void;
}

export const ToolButton: React.FC<ToolButtonProps> = ({
  icon: Icon,
  label,
  active = false,
  disabled = false,
  badge,
  hasSubmenu = false,
  danger = false,
  onTap,
  onLongPress,
}) => {
  const [isPressed, setIsPressed] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (disabled) return;

    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    };
    setIsPressed(true);

    // Start long press timer if handler provided
    if (onLongPress) {
      longPressTimerRef.current = setTimeout(() => {
        onLongPress();
        touchStartRef.current = null; // Prevent tap after long press
        setIsPressed(false);
        // Trigger haptic feedback if available
        if ('vibrate' in navigator) {
          navigator.vibrate(10);
        }
      }, TOUCH_CONFIG.LONG_PRESS_DURATION);
    }
  }, [disabled, onLongPress]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current) return;

    const touch = e.touches[0];
    const deltaX = Math.abs(touch.clientX - touchStartRef.current.x);
    const deltaY = Math.abs(touch.clientY - touchStartRef.current.y);

    // Cancel long press if moved too much
    if (deltaX > TOUCH_CONFIG.TAP_MAX_MOVEMENT || deltaY > TOUCH_CONFIG.TAP_MAX_MOVEMENT) {
      clearLongPressTimer();
      touchStartRef.current = null;
      setIsPressed(false);
    }
  }, [clearLongPressTimer]);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    clearLongPressTimer();
    setIsPressed(false);

    if (!touchStartRef.current || disabled) {
      touchStartRef.current = null;
      return;
    }

    const duration = Date.now() - touchStartRef.current.time;

    // If it was a short tap (not a long press), trigger onTap
    if (duration < TOUCH_CONFIG.LONG_PRESS_DURATION) {
      onTap();
      // Trigger haptic feedback if available
      if ('vibrate' in navigator) {
        navigator.vibrate(5);
      }
    }

    touchStartRef.current = null;
  }, [clearLongPressTimer, disabled, onTap]);

  const handleTouchCancel = useCallback(() => {
    clearLongPressTimer();
    touchStartRef.current = null;
    setIsPressed(false);
  }, [clearLongPressTimer]);

  return (
    <button
      className={`${styles.button} ${active ? styles.active : ''} ${disabled ? styles.disabled : ''} ${isPressed ? styles.pressed : ''} ${danger ? styles.danger : ''}`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      onClick={(e) => {
        // Handle mouse clicks for testing on desktop
        if (!('ontouchstart' in window)) {
          if (!disabled) onTap();
        }
        e.preventDefault();
      }}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      style={{
        minWidth: TOUCH_TARGETS.MIN_SIZE,
        minHeight: TOUCH_TARGETS.MIN_SIZE,
      }}
    >
      <Icon size={TOUCH_TARGETS.ICON_SIZE} strokeWidth={1.5} />
      {hasSubmenu && (
        <ChevronDown size={10} className={styles.submenuIndicator} />
      )}
      {badge !== undefined && badge > 0 && (
        <span className={styles.badge}>{badge > 9 ? '9+' : badge}</span>
      )}
      <span className={styles.label}>{label}</span>
    </button>
  );
};

export default ToolButton;
