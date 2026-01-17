/**
 * FeedbackWidget - Inline star rating widget for AI feedback
 *
 * Allows users to rate AI-generated content with 1-5 stars.
 * Supports optional text feedback submission.
 */

import React, { useState, useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { learningStyles } from '../../pages/learning/learningStyles';

interface FeedbackWidgetProps {
  /** Context for the feedback (e.g., "widget-generation", "code-completion") */
  feedbackType: string;
  /** Unique ID of the item being rated */
  itemId?: string;
  /** Current rating (1-5, or 0 for unrated) */
  initialRating?: number;
  /** Whether to show text input for comments */
  showTextInput?: boolean;
  /** Placeholder for text input */
  textPlaceholder?: string;
  /** Callback when feedback is submitted */
  onSubmit?: (rating: number, comment?: string) => void;
  /** Whether the widget is in compact mode */
  compact?: boolean;
}

export function FeedbackWidget({
  feedbackType,
  itemId,
  initialRating = 0,
  showTextInput = false,
  textPlaceholder = 'Optional feedback...',
  onSubmit,
  compact = false,
}: FeedbackWidgetProps) {
  const [rating, setRating] = useState(initialRating);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleStarClick = useCallback((starIndex: number) => {
    if (isSubmitted) return;
    setRating(starIndex);

    // If no text input, submit immediately
    if (!showTextInput && onSubmit) {
      setIsSubmitting(true);
      onSubmit(starIndex);
      setIsSubmitting(false);
      setIsSubmitted(true);
    }
  }, [showTextInput, onSubmit, isSubmitted]);

  const handleSubmit = useCallback(() => {
    if (!rating || isSubmitted) return;

    setIsSubmitting(true);
    onSubmit?.(rating, comment || undefined);
    setIsSubmitting(false);
    setIsSubmitted(true);
  }, [rating, comment, onSubmit, isSubmitted]);

  const displayRating = hoverRating || rating;

  if (isSubmitted && compact) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span
            key={star}
            style={{
              color: star <= rating ? '#fbbf24' : '#374151',
              fontSize: compact ? 14 : 18,
            }}
          >
            <SNIcon name="star" size={compact ? 'xs' : 'sm'} />
          </span>
        ))}
        <span style={{ marginLeft: 8, fontSize: 12, color: '#4ade80' }}>
          <SNIcon name="check" size="xs" /> Thanks!
        </span>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: compact ? 8 : 12,
    }}>
      {/* Star rating */}
      <div style={learningStyles.feedbackRating}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            onClick={() => handleStarClick(star)}
            onMouseEnter={() => !isSubmitted && setHoverRating(star)}
            onMouseLeave={() => setHoverRating(0)}
            disabled={isSubmitted}
            style={{
              background: 'none',
              border: 'none',
              padding: 2,
              cursor: isSubmitted ? 'default' : 'pointer',
              color: star <= displayRating ? '#fbbf24' : '#374151',
              transform: hoverRating === star ? 'scale(1.2)' : 'scale(1)',
              transition: 'all 0.15s ease',
            }}
            aria-label={`Rate ${star} stars`}
          >
            <SNIcon name="star" size={compact ? 'sm' : 'md'} />
          </button>
        ))}
        {rating > 0 && (
          <span style={{ marginLeft: 8, fontSize: 13, color: '#94a3b8' }}>
            {rating === 5 ? 'Excellent!' :
             rating === 4 ? 'Great' :
             rating === 3 ? 'Good' :
             rating === 2 ? 'Fair' :
             'Needs improvement'}
          </span>
        )}
      </div>

      {/* Text input (optional) */}
      {showTextInput && !isSubmitted && (
        <>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={textPlaceholder}
            rows={2}
            style={{
              width: '100%',
              padding: '10px 12px',
              background: 'rgba(15, 15, 25, 0.6)',
              border: '1px solid rgba(16, 185, 129, 0.2)',
              borderRadius: 8,
              color: '#f1f5f9',
              fontSize: 13,
              resize: 'vertical',
              outline: 'none',
              fontFamily: 'inherit',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <SNButton
              variant="primary"
              size="sm"
              onClick={handleSubmit}
              disabled={!rating || isSubmitting}
            >
              {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
            </SNButton>
          </div>
        </>
      )}

      {/* Submitted state with text */}
      {isSubmitted && showTextInput && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 12px',
          background: 'rgba(34, 197, 94, 0.1)',
          borderRadius: 8,
          fontSize: 13,
          color: '#4ade80',
        }}>
          <SNIcon name="check" size="sm" />
          <span>Feedback submitted. Thank you!</span>
        </div>
      )}
    </div>
  );
}

export default FeedbackWidget;
