/**
 * StickerNest v2 - Comments Panel
 * Display and manage comments on canvases, activities, widgets
 *
 * This component uses the useCommentsStore for state management
 * and CommentsService for API communication.
 */

import React, { useState, useEffect, useCallback, useRef, CSSProperties } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import {
  useCommentsStore,
  useComments,
  useCommentsLoading,
  useCommentsSubmitting,
  Comment,
  CommentTargetType,
} from '../../state/useCommentsStore';

// ============================================
// Types
// ============================================

export type { Comment, CommentTargetType } from '../../state/useCommentsStore';

interface CommentsPanelProps {
  /** Whether panel is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Target type (canvas, activity, widget, etc.) */
  targetType: CommentTargetType;
  /** Target ID */
  targetId: string;
  /** Target name (for display) */
  targetName?: string;
  /** Current user ID */
  currentUserId?: string;
  /** Callback when user profile is clicked */
  onViewProfile?: (userId: string) => void;
}

// ============================================
// Component
// ============================================

export const CommentsPanel: React.FC<CommentsPanelProps> = ({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetName,
  currentUserId,
  onViewProfile,
}) => {
  // Store hooks
  const comments = useComments(targetType, targetId);
  const isLoadingComments = useCommentsLoading(targetType, targetId);
  const isSubmitting = useCommentsSubmitting();

  // Store actions
  const {
    loadComments,
    addComment,
    editComment,
    deleteComment,
    toggleLike,
  } = useCommentsStore();

  // Local state
  const [inputValue, setInputValue] = useState('');
  const [replyingTo, setReplyingTo] = useState<Comment | null>(null);
  const [editingComment, setEditingComment] = useState<Comment | null>(null);
  const [editValue, setEditValue] = useState('');
  const [expandedReplies, setExpandedReplies] = useState<Set<string>>(new Set());

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const editInputRef = useRef<HTMLTextAreaElement>(null);

  // Load comments when panel opens
  useEffect(() => {
    if (!isOpen) return;
    loadComments(targetType, targetId);
  }, [isOpen, targetType, targetId, loadComments]);

  // Handle keyboard (Escape to close)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (replyingTo) {
          setReplyingTo(null);
        } else if (editingComment) {
          setEditingComment(null);
          setEditValue('');
        } else {
          onClose();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, replyingTo, editingComment, onClose]);

  // Focus input when replying
  useEffect(() => {
    if (replyingTo) {
      inputRef.current?.focus();
    }
  }, [replyingTo]);

  // Focus edit input
  useEffect(() => {
    if (editingComment) {
      editInputRef.current?.focus();
    }
  }, [editingComment]);

  // Format relative time
  const formatRelativeTime = (dateStr: string): string => {
    const now = Date.now();
    const date = new Date(dateStr).getTime();
    const diff = now - date;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d`;
    return new Date(dateStr).toLocaleDateString();
  };

  // Submit comment
  const handleSubmit = useCallback(async () => {
    if (!inputValue.trim() || isSubmitting) return;

    try {
      await addComment(targetType, targetId, {
        content: inputValue.trim(),
        parentId: replyingTo?.id,
      });

      // Auto-expand replies if adding a reply
      if (replyingTo) {
        setExpandedReplies((prev) => new Set(prev).add(replyingTo.id));
      }

      setInputValue('');
      setReplyingTo(null);
    } catch (error) {
      console.error('Failed to submit comment:', error);
    }
  }, [inputValue, replyingTo, isSubmitting, addComment, targetType, targetId]);

  // Edit comment
  const handleEdit = useCallback(async () => {
    if (!editValue.trim() || !editingComment || isSubmitting) return;

    try {
      const success = await editComment(targetType, targetId, editingComment.id, editValue.trim());

      if (success) {
        setEditingComment(null);
        setEditValue('');
      }
    } catch (error) {
      console.error('Failed to edit comment:', error);
    }
  }, [editValue, editingComment, isSubmitting, editComment, targetType, targetId]);

  // Delete comment
  const handleDelete = useCallback(
    async (comment: Comment) => {
      if (!confirm('Are you sure you want to delete this comment?')) return;

      try {
        await deleteComment(targetType, targetId, comment.id);
      } catch (error) {
        console.error('Failed to delete comment:', error);
      }
    },
    [deleteComment, targetType, targetId]
  );

  // Toggle like
  const handleLike = useCallback(
    async (comment: Comment) => {
      try {
        await toggleLike(targetType, targetId, comment.id);
      } catch (error) {
        console.error('Failed to like comment:', error);
      }
    },
    [toggleLike, targetType, targetId]
  );

  // Toggle replies visibility
  const toggleReplies = (commentId: string) => {
    setExpandedReplies((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      return next;
    });
  };

  // Render comment
  const renderComment = (comment: Comment, isReply = false) => {
    const isOwn = comment.authorId === currentUserId || comment.authorId === 'local-user';
    const isEditing = editingComment?.id === comment.id;
    const hasReplies = comment.replies && comment.replies.length > 0;
    const showReplies = expandedReplies.has(comment.id);

    return (
      <div
        key={comment.id}
        style={{
          ...styles.commentItem,
          ...(isReply ? styles.replyItem : {}),
        }}
      >
        {/* Avatar */}
        <button
          style={styles.avatarButton}
          onClick={() => onViewProfile?.(comment.authorId)}
        >
          {comment.authorAvatarUrl ? (
            <img src={comment.authorAvatarUrl} alt="" style={styles.avatarImg} />
          ) : (
            <div style={isReply ? styles.replyAvatarPlaceholder : styles.avatarPlaceholder}>
              <span style={styles.avatarText}>
                {(comment.authorDisplayName || comment.authorUsername)[0].toUpperCase()}
              </span>
            </div>
          )}
        </button>

        {/* Content */}
        <div style={styles.commentContent}>
          {/* Header */}
          <div style={styles.commentHeader}>
            <button
              style={styles.authorName}
              onClick={() => onViewProfile?.(comment.authorId)}
            >
              {comment.authorDisplayName || comment.authorUsername}
            </button>
            <span style={styles.commentTime}>
              {formatRelativeTime(comment.createdAt)}
              {comment.updatedAt && ' (edited)'}
            </span>
          </div>

          {/* Body */}
          {isEditing ? (
            <div style={styles.editContainer}>
              <textarea
                ref={editInputRef}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                style={styles.editInput}
                rows={2}
              />
              <div style={styles.editActions}>
                <SNButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingComment(null);
                    setEditValue('');
                  }}
                >
                  Cancel
                </SNButton>
                <SNButton
                  variant="primary"
                  size="sm"
                  onClick={handleEdit}
                  disabled={!editValue.trim() || isSubmitting}
                >
                  Save
                </SNButton>
              </div>
            </div>
          ) : (
            <p style={styles.commentText}>{comment.content}</p>
          )}

          {/* Actions */}
          {!isEditing && (
            <div style={styles.commentActions}>
              <button
                style={{
                  ...styles.actionButton,
                  ...(comment.isLikedByCurrentUser ? styles.actionButtonActive : {}),
                }}
                onClick={() => handleLike(comment)}
              >
                <SNIcon
                  name={comment.isLikedByCurrentUser ? 'heartFilled' : 'heart'}
                  size={14}
                  color={comment.isLikedByCurrentUser ? '#ef4444' : '#64748b'}
                />
                {comment.likeCount > 0 && <span>{comment.likeCount}</span>}
              </button>

              {!isReply && (
                <button
                  style={styles.actionButton}
                  onClick={() => {
                    setReplyingTo(comment);
                    setInputValue('');
                  }}
                >
                  <SNIcon name="messageCircle" size={14} color="#64748b" />
                  Reply
                </button>
              )}

              {isOwn && (
                <>
                  <button
                    style={styles.actionButton}
                    onClick={() => {
                      setEditingComment(comment);
                      setEditValue(comment.content);
                    }}
                  >
                    <SNIcon name="edit2" size={14} color="#64748b" />
                  </button>
                  <button
                    style={styles.actionButton}
                    onClick={() => handleDelete(comment)}
                  >
                    <SNIcon name="trash2" size={14} color="#ef4444" />
                  </button>
                </>
              )}
            </div>
          )}

          {/* Replies */}
          {hasReplies && !isReply && (
            <>
              <button
                style={styles.showRepliesButton}
                onClick={() => toggleReplies(comment.id)}
              >
                <SNIcon
                  name={showReplies ? 'chevronUp' : 'chevronDown'}
                  size={14}
                  color="#8b5cf6"
                />
                {showReplies ? 'Hide' : 'Show'} {comment.replies!.length} repl{comment.replies!.length === 1 ? 'y' : 'ies'}
              </button>

              {showReplies && (
                <div style={styles.repliesContainer}>
                  {comment.replies!.map((reply) => renderComment(reply, true))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div style={styles.overlay} onClick={onClose} aria-hidden="true" />

      {/* Panel */}
      <div
        style={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="comments-panel-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <SNIcon name="messageSquare" size={20} color="#8b5cf6" />
            <div>
              <h2 id="comments-panel-title" style={styles.title}>
                Comments
              </h2>
              {targetName && (
                <span style={styles.targetName}>on {targetName}</span>
              )}
            </div>
          </div>
          <SNIconButton
            icon="x"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close"
          />
        </div>

        {/* Content */}
        <div style={styles.content}>
          {/* Loading State */}
          {isLoadingComments && (
            <div style={styles.loadingState}>
              <div style={styles.spinner} />
              <span>Loading comments...</span>
            </div>
          )}

          {/* Empty State */}
          {!isLoadingComments && comments.length === 0 && (
            <div style={styles.emptyState}>
              <SNIcon name="messageSquare" size={48} color="#64748b" />
              <span style={styles.emptyTitle}>No comments yet</span>
              <span style={styles.emptyDescription}>
                Be the first to share your thoughts!
              </span>
            </div>
          )}

          {/* Comments List */}
          {!isLoadingComments && comments.length > 0 && (
            <div style={styles.commentsList}>
              {comments.map((comment) => renderComment(comment))}
            </div>
          )}
        </div>

        {/* Input */}
        <div style={styles.inputContainer}>
          {replyingTo && (
            <div style={styles.replyingTo}>
              <span>
                Replying to{' '}
                <strong>{replyingTo.authorDisplayName || replyingTo.authorUsername}</strong>
              </span>
              <SNIconButton
                icon="x"
                variant="ghost"
                size="sm"
                onClick={() => setReplyingTo(null)}
                aria-label="Cancel reply"
              />
            </div>
          )}
          <div style={styles.inputRow}>
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={replyingTo ? 'Write a reply...' : 'Add a comment...'}
              style={styles.input}
              rows={1}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
            />
            <SNButton
              variant="primary"
              size="sm"
              onClick={handleSubmit}
              disabled={!inputValue.trim() || isSubmitting}
            >
              {isSubmitting ? '...' : 'Post'}
            </SNButton>
          </div>
        </div>
      </div>
    </>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.7)',
    zIndex: 9998,
  },
  panel: {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '90%',
    maxWidth: 500,
    maxHeight: '85vh',
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 16,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    display: 'flex',
    flexDirection: 'column',
    zIndex: 9999,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '20px 24px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  targetName: {
    fontSize: 12,
    color: '#64748b',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: '16px 24px',
  },
  loadingState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 48,
    color: '#64748b',
    fontSize: 14,
  },
  spinner: {
    width: 32,
    height: 32,
    border: '3px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 48,
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  emptyDescription: {
    fontSize: 13,
    color: '#64748b',
  },
  commentsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  commentItem: {
    display: 'flex',
    gap: 12,
  },
  replyItem: {
    marginLeft: 8,
  },
  avatarButton: {
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    flexShrink: 0,
  },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 40,
    height: 40,
    borderRadius: '50%',
    objectFit: 'cover',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: 600,
    color: '#fff',
  },
  commentContent: {
    flex: 1,
    minWidth: 0,
  },
  commentHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  authorName: {
    background: 'none',
    border: 'none',
    padding: 0,
    fontSize: 14,
    fontWeight: 600,
    color: '#f1f5f9',
    cursor: 'pointer',
  },
  commentTime: {
    fontSize: 12,
    color: '#64748b',
  },
  commentText: {
    fontSize: 14,
    lineHeight: 1.5,
    color: '#cbd5e1',
    margin: 0,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  },
  commentActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    background: 'none',
    border: 'none',
    padding: '4px 0',
    fontSize: 12,
    color: '#64748b',
    cursor: 'pointer',
  },
  actionButtonActive: {
    color: '#ef4444',
  },
  showRepliesButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    background: 'none',
    border: 'none',
    padding: '8px 0',
    fontSize: 12,
    fontWeight: 500,
    color: '#8b5cf6',
    cursor: 'pointer',
  },
  repliesContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    marginTop: 8,
    paddingLeft: 12,
    borderLeft: '2px solid rgba(139, 92, 246, 0.2)',
  },
  editContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  editInput: {
    width: '100%',
    padding: '10px 12px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 14,
    resize: 'none',
    fontFamily: 'inherit',
    outline: 'none',
  },
  editActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 8,
  },
  inputContainer: {
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
    padding: '16px 24px',
  },
  replyingTo: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    padding: '8px 12px',
    background: 'rgba(139, 92, 246, 0.1)',
    borderRadius: 8,
    fontSize: 12,
    color: '#8b5cf6',
  },
  inputRow: {
    display: 'flex',
    gap: 12,
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    padding: '10px 14px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 12,
    color: '#f1f5f9',
    fontSize: 14,
    resize: 'none',
    fontFamily: 'inherit',
    outline: 'none',
    maxHeight: 100,
  },
};

// Add keyframe animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
if (!document.querySelector('[data-comments-panel-styles]')) {
  styleSheet.setAttribute('data-comments-panel-styles', '');
  document.head.appendChild(styleSheet);
}

export default CommentsPanel;
