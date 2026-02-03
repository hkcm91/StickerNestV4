/**
 * CelebrationSystem - Achievements & Micro-Celebrations
 *
 * Makes successes feel rewarding with confetti, sparkles, and achievements.
 * Key to making Widget Lab feel like a toy.
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { theme } from '../../theme';
import type {
  Achievement,
  AchievementId,
  UserProgress,
  CelebrationConfig,
  CelebrationType,
} from './types';

// =============================================================================
// ACHIEVEMENT DEFINITIONS
// =============================================================================

export const ACHIEVEMENTS: Record<AchievementId, Achievement> = {
  'first-widget': {
    id: 'first-widget',
    name: 'Widget Creator',
    description: 'Created your first widget',
    icon: '🧩',
    celebrationMessage: 'You made your first widget! Welcome to the club.',
    showConfetti: true,
    soundEffect: 'success',
  },
  'first-connection': {
    id: 'first-connection',
    name: 'Connector',
    description: 'Made your first connection between widgets',
    icon: '🔗',
    celebrationMessage: 'Your widgets are talking to each other!',
    showConfetti: true,
    soundEffect: 'success',
  },
  'first-pipeline': {
    id: 'first-pipeline',
    name: 'Pipeline Pioneer',
    description: 'Ran your first pipeline successfully',
    icon: '🚀',
    celebrationMessage: 'Your first pipeline is running! Data is flowing!',
    showConfetti: true,
    soundEffect: 'celebration',
  },
  'flow-master': {
    id: 'flow-master',
    name: 'Flow Master',
    description: 'Built a pipeline with 3+ widgets',
    icon: '🌊',
    celebrationMessage: 'You\'ve mastered the flow! Complex pipelines await.',
    showConfetti: true,
    soundEffect: 'levelup',
  },
  'experimenter': {
    id: 'experimenter',
    name: 'Experimenter',
    description: 'Tried 5 different widget types',
    icon: '🔬',
    celebrationMessage: 'You love exploring! Keep experimenting.',
    showConfetti: false,
    soundEffect: 'success',
  },
  'problem-solver': {
    id: 'problem-solver',
    name: 'Problem Solver',
    description: 'Fixed an issue with AI assistance',
    icon: '🔧',
    celebrationMessage: 'Debugging pro! Nothing can stop you now.',
    showConfetti: false,
    soundEffect: 'success',
  },
  'customizer': {
    id: 'customizer',
    name: 'Customizer',
    description: 'Modified a widget\'s appearance',
    icon: '🎨',
    celebrationMessage: 'Making it your own! Style matters.',
    showConfetti: false,
    soundEffect: 'success',
  },
  'speed-demon': {
    id: 'speed-demon',
    name: 'Speed Demon',
    description: 'Created a widget in under 30 seconds',
    icon: '⚡',
    celebrationMessage: 'Lightning fast! You\'re getting the hang of this.',
    showConfetti: false,
    soundEffect: 'success',
  },
};

// =============================================================================
// CONFETTI CANVAS COMPONENT
// =============================================================================

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  size: number;
  opacity: number;
}

const CONFETTI_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A',
  '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
];

interface ConfettiCanvasProps {
  isActive: boolean;
  duration?: number;
  particleCount?: number;
  onComplete?: () => void;
}

export const ConfettiCanvas: React.FC<ConfettiCanvasProps> = ({
  isActive,
  duration = 3000,
  particleCount = 100,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<ConfettiParticle[]>([]);
  const animationRef = useRef<number | null>(null);

  const createParticles = useCallback(() => {
    const particles: ConfettiParticle[] = [];
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * window.innerWidth,
        y: -20 - Math.random() * 100,
        vx: (Math.random() - 0.5) * 8,
        vy: Math.random() * 3 + 2,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 10,
        size: Math.random() * 8 + 4,
        opacity: 1,
      });
    }
    return particles;
  }, [particleCount]);

  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let activeParticles = 0;

    particlesRef.current.forEach((particle) => {
      if (particle.opacity <= 0) return;

      activeParticles++;

      // Update position
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.vy += 0.1; // gravity
      particle.rotation += particle.rotationSpeed;

      // Fade out when below screen
      if (particle.y > canvas.height - 100) {
        particle.opacity -= 0.02;
      }

      // Draw particle
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate((particle.rotation * Math.PI) / 180);
      ctx.globalAlpha = particle.opacity;
      ctx.fillStyle = particle.color;
      ctx.fillRect(
        -particle.size / 2,
        -particle.size / 2,
        particle.size,
        particle.size * 0.6
      );
      ctx.restore();
    });

    if (activeParticles > 0) {
      animationRef.current = requestAnimationFrame(animate);
    } else {
      onComplete?.();
    }
  }, [onComplete]);

  useEffect(() => {
    if (isActive) {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
      particlesRef.current = createParticles();
      animate();

      // Auto-complete after duration
      const timeout = setTimeout(() => {
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
        onComplete?.();
      }, duration);

      return () => {
        clearTimeout(timeout);
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
      };
    }
  }, [isActive, createParticles, animate, duration, onComplete]);

  if (!isActive) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 9999,
      }}
    />
  );
};

// =============================================================================
// ACHIEVEMENT TOAST COMPONENT
// =============================================================================

interface AchievementToastProps {
  achievement: Achievement;
  onClose: () => void;
  autoCloseMs?: number;
}

export const AchievementToast: React.FC<AchievementToastProps> = ({
  achievement,
  onClose,
  autoCloseMs = 5000,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    // Animate in
    requestAnimationFrame(() => setIsVisible(true));

    // Auto close
    const timer = setTimeout(() => {
      handleClose();
    }, autoCloseMs);

    return () => clearTimeout(timer);
  }, [autoCloseMs]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(onClose, 300);
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 24,
        left: '50%',
        transform: `translateX(-50%) translateY(${
          isVisible && !isClosing ? '0' : '-20px'
        })`,
        opacity: isVisible && !isClosing ? 1 : 0,
        transition: 'all 0.3s ease',
        zIndex: 10000,
      }}
    >
      <div
        style={{
          background: theme.colors.surface.elevated,
          borderRadius: theme.borderRadius.xl,
          boxShadow: theme.shadows.xl,
          border: `2px solid ${theme.colors.accent.primary}`,
          padding: '16px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          minWidth: 300,
        }}
      >
        {/* Achievement icon with glow */}
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: `linear-gradient(135deg, ${theme.colors.accent.primary}20, ${theme.colors.accent.secondary}20)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 28,
            animation: 'achievementPulse 1s ease infinite',
          }}
        >
          {achievement.icon}
        </div>

        {/* Content */}
        <div style={{ flex: 1 }}>
          <div
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: theme.colors.accent.primary,
              textTransform: 'uppercase',
              letterSpacing: '1px',
              marginBottom: 4,
            }}
          >
            Achievement Unlocked!
          </div>
          <div
            style={{
              fontSize: 16,
              fontWeight: 600,
              color: theme.colors.text.primary,
              marginBottom: 2,
            }}
          >
            {achievement.name}
          </div>
          <div
            style={{
              fontSize: 13,
              color: theme.colors.text.secondary,
            }}
          >
            {achievement.celebrationMessage}
          </div>
        </div>

        {/* Close button */}
        <button
          onClick={handleClose}
          style={{
            background: 'none',
            border: 'none',
            color: theme.colors.text.muted,
            cursor: 'pointer',
            padding: 8,
            borderRadius: 4,
            fontSize: 18,
          }}
        >
          ×
        </button>
      </div>

      <style>{`
        @keyframes achievementPulse {
          0%, 100% {
            transform: scale(1);
            box-shadow: 0 0 0 0 ${theme.colors.accent.primary}40;
          }
          50% {
            transform: scale(1.05);
            box-shadow: 0 0 20px 10px ${theme.colors.accent.primary}20;
          }
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// MICRO CELEBRATION COMPONENT
// =============================================================================

interface MicroCelebrationProps {
  type: CelebrationType;
  message?: string;
  targetRect?: DOMRect;
  onComplete?: () => void;
}

export const MicroCelebration: React.FC<MicroCelebrationProps> = ({
  type,
  message,
  targetRect,
  onComplete,
}) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const duration = type === 'confetti' ? 3000 : 1500;
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => onComplete?.(), 200);
    }, duration);

    return () => clearTimeout(timer);
  }, [type, onComplete]);

  if (!isVisible) return null;

  const position = targetRect
    ? {
        left: targetRect.left + targetRect.width / 2,
        top: targetRect.top + targetRect.height / 2,
      }
    : { left: '50%', top: '50%' };

  const renderCelebration = () => {
    switch (type) {
      case 'sparkle':
        return (
          <div
            style={{
              position: 'fixed',
              ...position,
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
              zIndex: 9998,
            }}
          >
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  width: 8,
                  height: 8,
                  background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                  borderRadius: '50%',
                  animation: `sparkle 0.6s ease-out ${i * 0.1}s forwards`,
                  transform: `rotate(${i * 60}deg) translateY(-20px)`,
                }}
              />
            ))}
            <style>{`
              @keyframes sparkle {
                0% {
                  opacity: 1;
                  transform: rotate(var(--angle)) translateY(-20px) scale(1);
                }
                100% {
                  opacity: 0;
                  transform: rotate(var(--angle)) translateY(-60px) scale(0);
                }
              }
            `}</style>
          </div>
        );

      case 'pulse':
        return (
          <div
            style={{
              position: 'fixed',
              ...position,
              transform: 'translate(-50%, -50%)',
              width: targetRect?.width || 100,
              height: targetRect?.height || 100,
              borderRadius: theme.borderRadius.lg,
              border: `2px solid ${theme.colors.accent.primary}`,
              animation: 'celebratePulse 0.6s ease-out',
              pointerEvents: 'none',
              zIndex: 9998,
            }}
          />
        );

      case 'glow':
        return (
          <div
            style={{
              position: 'fixed',
              ...position,
              transform: 'translate(-50%, -50%)',
              width: (targetRect?.width || 100) + 20,
              height: (targetRect?.height || 100) + 20,
              borderRadius: theme.borderRadius.lg,
              background: `radial-gradient(circle, ${theme.colors.accent.primary}40 0%, transparent 70%)`,
              animation: 'celebrateGlow 1s ease-out',
              pointerEvents: 'none',
              zIndex: 9997,
            }}
          />
        );

      default:
        return null;
    }
  };

  return (
    <>
      {renderCelebration()}
      {message && (
        <div
          style={{
            position: 'fixed',
            left: position.left,
            top: typeof position.top === 'number' ? position.top - 40 : position.top,
            transform: 'translateX(-50%)',
            padding: '6px 12px',
            background: theme.colors.surface.elevated,
            borderRadius: theme.borderRadius.md,
            boxShadow: theme.shadows.md,
            fontSize: 13,
            fontWeight: 500,
            color: theme.colors.text.primary,
            animation: 'messageFloat 1.5s ease-out forwards',
            pointerEvents: 'none',
            zIndex: 9999,
          }}
        >
          {message}
        </div>
      )}
      <style>{`
        @keyframes celebratePulse {
          0% {
            transform: translate(-50%, -50%) scale(1);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) scale(1.5);
            opacity: 0;
          }
        }

        @keyframes celebrateGlow {
          0% {
            opacity: 0.8;
            transform: translate(-50%, -50%) scale(1);
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -50%) scale(1.3);
          }
        }

        @keyframes messageFloat {
          0% {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
          100% {
            opacity: 0;
            transform: translateX(-50%) translateY(-20px);
          }
        }
      `}</style>
    </>
  );
};

// =============================================================================
// CELEBRATION PROVIDER & HOOK
// =============================================================================

interface CelebrationContextValue {
  /** Trigger a celebration */
  celebrate: (config: CelebrationConfig) => void;
  /** Unlock an achievement */
  unlockAchievement: (achievementId: AchievementId) => void;
  /** Check if achievement is unlocked */
  hasAchievement: (achievementId: AchievementId) => boolean;
  /** Get user progress */
  progress: UserProgress;
  /** Update progress stats */
  incrementStat: (stat: keyof UserProgress['stats']) => void;
}

const CelebrationContext = React.createContext<CelebrationContextValue | null>(null);

const DEFAULT_PROGRESS: UserProgress = {
  achievements: [],
  stats: {
    widgetsCreated: 0,
    connectionsCreated: 0,
    pipelinesRun: 0,
    experimentsCompleted: 0,
    issuesFixed: 0,
  },
};

export const CelebrationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [progress, setProgress] = useState<UserProgress>(() => {
    // Load from localStorage if available
    try {
      const saved = localStorage.getItem('widgetlab-progress');
      return saved ? JSON.parse(saved) : DEFAULT_PROGRESS;
    } catch {
      return DEFAULT_PROGRESS;
    }
  });

  const [activeCelebration, setActiveCelebration] =
    useState<CelebrationConfig | null>(null);
  const [activeAchievement, setActiveAchievement] = useState<Achievement | null>(
    null
  );
  const [showConfetti, setShowConfetti] = useState(false);

  // Save progress to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('widgetlab-progress', JSON.stringify(progress));
    } catch {
      // Ignore storage errors
    }
  }, [progress]);

  const celebrate = useCallback((config: CelebrationConfig) => {
    if (config.type === 'confetti') {
      setShowConfetti(true);
    } else {
      setActiveCelebration(config);
    }
  }, []);

  const unlockAchievement = useCallback(
    (achievementId: AchievementId) => {
      if (progress.achievements.includes(achievementId)) return;

      const achievement = ACHIEVEMENTS[achievementId];
      if (!achievement) return;

      // Update progress
      setProgress((prev) => ({
        ...prev,
        achievements: [...prev.achievements, achievementId],
      }));

      // Show achievement toast
      setActiveAchievement(achievement);

      // Show confetti if configured
      if (achievement.showConfetti) {
        setShowConfetti(true);
      }
    },
    [progress.achievements]
  );

  const hasAchievement = useCallback(
    (achievementId: AchievementId) => {
      return progress.achievements.includes(achievementId);
    },
    [progress.achievements]
  );

  const incrementStat = useCallback(
    (stat: keyof UserProgress['stats']) => {
      setProgress((prev) => ({
        ...prev,
        stats: {
          ...prev.stats,
          [stat]: prev.stats[stat] + 1,
        },
      }));

      // Check for achievement triggers
      const newStats = {
        ...progress.stats,
        [stat]: progress.stats[stat] + 1,
      };

      if (stat === 'widgetsCreated' && newStats.widgetsCreated === 1) {
        unlockAchievement('first-widget');
      }
      if (stat === 'connectionsCreated' && newStats.connectionsCreated === 1) {
        unlockAchievement('first-connection');
      }
      if (stat === 'pipelinesRun' && newStats.pipelinesRun === 1) {
        unlockAchievement('first-pipeline');
      }
      if (stat === 'experimentsCompleted' && newStats.experimentsCompleted >= 5) {
        unlockAchievement('experimenter');
      }
      if (stat === 'issuesFixed' && newStats.issuesFixed === 1) {
        unlockAchievement('problem-solver');
      }
    },
    [progress.stats, unlockAchievement]
  );

  return (
    <CelebrationContext.Provider
      value={{
        celebrate,
        unlockAchievement,
        hasAchievement,
        progress,
        incrementStat,
      }}
    >
      {children}

      {/* Confetti overlay */}
      <ConfettiCanvas
        isActive={showConfetti}
        onComplete={() => setShowConfetti(false)}
      />

      {/* Achievement toast */}
      {activeAchievement && (
        <AchievementToast
          achievement={activeAchievement}
          onClose={() => setActiveAchievement(null)}
        />
      )}

      {/* Micro celebration */}
      {activeCelebration && activeCelebration.type !== 'confetti' && (
        <MicroCelebration
          type={activeCelebration.type}
          message={activeCelebration.message}
          targetRect={activeCelebration.targetElement?.getBoundingClientRect()}
          onComplete={() => setActiveCelebration(null)}
        />
      )}
    </CelebrationContext.Provider>
  );
};

export const useCelebration = (): CelebrationContextValue => {
  const context = React.useContext(CelebrationContext);
  if (!context) {
    throw new Error('useCelebration must be used within a CelebrationProvider');
  }
  return context;
};

// =============================================================================
// ACHIEVEMENT PANEL COMPONENT
// =============================================================================

interface AchievementPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AchievementPanel: React.FC<AchievementPanelProps> = ({
  isOpen,
  onClose,
}) => {
  const { progress } = useCelebration();

  if (!isOpen) return null;

  const allAchievements = Object.values(ACHIEVEMENTS);
  const unlockedCount = progress.achievements.length;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: theme.colors.surface.elevated,
          borderRadius: theme.borderRadius.xl,
          boxShadow: theme.shadows.xl,
          width: 400,
          maxHeight: '80vh',
          overflow: 'hidden',
          animation: 'panelSlideIn 0.3s ease',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: `1px solid ${theme.colors.border.subtle}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: 18,
                fontWeight: 600,
                color: theme.colors.text.primary,
              }}
            >
              Achievements
            </h2>
            <p
              style={{
                margin: '4px 0 0',
                fontSize: 13,
                color: theme.colors.text.secondary,
              }}
            >
              {unlockedCount} of {allAchievements.length} unlocked
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: 20,
              color: theme.colors.text.muted,
              cursor: 'pointer',
              padding: 8,
            }}
          >
            ×
          </button>
        </div>

        {/* Achievement list */}
        <div style={{ padding: 16, maxHeight: 400, overflow: 'auto' }}>
          {allAchievements.map((achievement) => {
            const isUnlocked = progress.achievements.includes(achievement.id);
            return (
              <div
                key={achievement.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 12,
                  marginBottom: 8,
                  background: isUnlocked
                    ? `${theme.colors.accent.primary}10`
                    : theme.colors.surface.base,
                  borderRadius: theme.borderRadius.md,
                  opacity: isUnlocked ? 1 : 0.5,
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: isUnlocked
                      ? `${theme.colors.accent.primary}20`
                      : theme.colors.surface.elevated,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20,
                    filter: isUnlocked ? 'none' : 'grayscale(100%)',
                  }}
                >
                  {achievement.icon}
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 500,
                      color: theme.colors.text.primary,
                    }}
                  >
                    {achievement.name}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: theme.colors.text.secondary,
                    }}
                  >
                    {achievement.description}
                  </div>
                </div>
                {isUnlocked && (
                  <span style={{ color: theme.colors.status.success }}>✓</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        @keyframes panelSlideIn {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(10px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

// Note: Components and constants are already exported at their declarations
