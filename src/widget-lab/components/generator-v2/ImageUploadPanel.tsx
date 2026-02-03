/**
 * StickerNest v2 - Image Upload Panel
 * Component for uploading reference images for style or troubleshooting
 */

import React, { useCallback, useRef, useState } from 'react';
import { fileToBase64, validateImageFile, formatFileSize } from './imageUtils';
import type { ImageReferenceState } from './useWidgetGeneration';

// ============================================
// Props
// ============================================

interface ImageUploadPanelProps {
  imageReference: ImageReferenceState | null;
  onImageSet: (image: ImageReferenceState) => void;
  onImageClear: () => void;
  disabled?: boolean;
}

// ============================================
// Component
// ============================================

export const ImageUploadPanel: React.FC<ImageUploadPanelProps> = ({
  imageReference,
  onImageSet,
  onImageClear,
  disabled = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle file selection
  const handleFile = useCallback(async (file: File) => {
    setError(null);

    // Validate file
    const validation = validateImageFile(file);
    if (!validation.valid) {
      setError(validation.error || 'Invalid file');
      return;
    }

    setIsProcessing(true);
    try {
      const result = await fileToBase64(file);
      onImageSet({
        base64Data: result.base64Data,
        mediaType: result.mediaType,
        fileName: file.name,
        fileSize: file.size,
        purpose: 'style', // Default to style
      });
      setIsExpanded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image');
    } finally {
      setIsProcessing(false);
    }
  }, [onImageSet]);

  // Handle file input change
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
    // Reset input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [handleFile]);

  // Handle drag events
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragOver(true);
    }
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (disabled) return;

    const file = e.dataTransfer.files[0];
    if (file) {
      handleFile(file);
    }
  }, [disabled, handleFile]);

  // Handle purpose change
  const handlePurposeChange = useCallback((purpose: 'style' | 'troubleshoot') => {
    if (imageReference) {
      onImageSet({ ...imageReference, purpose });
    }
  }, [imageReference, onImageSet]);

  // Handle clear
  const handleClear = useCallback(() => {
    onImageClear();
    setError(null);
  }, [onImageClear]);

  // Toggle expand
  const handleToggle = useCallback(() => {
    setIsExpanded(!isExpanded);
  }, [isExpanded]);

  // Trigger file input
  const handleClickUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div style={{ marginBottom: '20px' }}>
      {/* Collapsible Header */}
      <button
        onClick={handleToggle}
        disabled={disabled}
        style={{
          width: '100%',
          padding: '12px 16px',
          background: isExpanded ? 'rgba(139, 92, 246, 0.08)' : 'rgba(255, 255, 255, 0.02)',
          border: `1px solid ${isExpanded ? 'rgba(139, 92, 246, 0.3)' : 'rgba(255, 255, 255, 0.08)'}`,
          borderRadius: isExpanded ? '10px 10px 0 0' : '10px',
          cursor: disabled ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          color: isExpanded ? '#a78bfa' : '#94a3b8',
          fontSize: '13px',
          fontWeight: 500,
          transition: 'all 0.15s',
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          style={{
            transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
            transition: 'transform 0.15s',
          }}
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
        <span>Add Reference Image</span>
        <span style={{ color: '#64748b', fontWeight: 400 }}>(optional)</span>
        {imageReference && (
          <span
            style={{
              marginLeft: 'auto',
              background: imageReference.purpose === 'style' ? 'rgba(139, 92, 246, 0.2)' : 'rgba(245, 158, 11, 0.2)',
              color: imageReference.purpose === 'style' ? '#a78bfa' : '#fbbf24',
              padding: '3px 8px',
              borderRadius: '4px',
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            {imageReference.purpose === 'style' ? 'Style' : 'Troubleshoot'}
          </span>
        )}
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div
          style={{
            padding: '16px',
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid rgba(139, 92, 246, 0.3)',
            borderTop: 'none',
            borderRadius: '0 0 10px 10px',
          }}
        >
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            onChange={handleInputChange}
            style={{ display: 'none' }}
          />

          {/* Error message */}
          {error && (
            <div
              style={{
                padding: '10px 14px',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '8px',
                color: '#f87171',
                fontSize: '12px',
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
              </svg>
              {error}
            </div>
          )}

          {!imageReference ? (
            /* Upload Zone */
            <div
              onClick={handleClickUpload}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              style={{
                padding: '30px 20px',
                border: `2px dashed ${isDragOver ? 'rgba(139, 92, 246, 0.6)' : 'rgba(255, 255, 255, 0.1)'}`,
                borderRadius: '10px',
                background: isDragOver ? 'rgba(139, 92, 246, 0.08)' : 'transparent',
                cursor: disabled || isProcessing ? 'not-allowed' : 'pointer',
                textAlign: 'center',
                transition: 'all 0.15s',
                opacity: disabled || isProcessing ? 0.5 : 1,
              }}
            >
              {isProcessing ? (
                <>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      border: '3px solid rgba(139, 92, 246, 0.2)',
                      borderTopColor: '#a78bfa',
                      borderRadius: '50%',
                      margin: '0 auto 12px',
                      animation: 'spin 1s linear infinite',
                    }}
                  />
                  <div style={{ color: '#94a3b8', fontSize: '13px' }}>Processing image...</div>
                </>
              ) : (
                <>
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={isDragOver ? '#a78bfa' : '#64748b'}
                    strokeWidth="1.5"
                    style={{ margin: '0 auto 12px', display: 'block' }}
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  <div style={{ color: '#94a3b8', fontSize: '13px', marginBottom: '6px' }}>
                    Drop image here or click to upload
                  </div>
                  <div style={{ color: '#64748b', fontSize: '11px' }}>
                    JPEG, PNG, GIF, WebP - Max 5MB
                  </div>
                </>
              )}
            </div>
          ) : (
            /* Image Preview */
            <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
              {/* Thumbnail */}
              <div
                style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  flexShrink: 0,
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                }}
              >
                <img
                  src={`data:${imageReference.mediaType};base64,${imageReference.base64Data}`}
                  alt="Reference"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              </div>

              {/* Details */}
              <div style={{ flex: 1, minWidth: 0 }}>
                {/* File info */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '12px',
                  }}
                >
                  <div>
                    <div
                      style={{
                        color: '#e2e8f0',
                        fontSize: '13px',
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '200px',
                      }}
                    >
                      {imageReference.fileName}
                    </div>
                    <div style={{ color: '#64748b', fontSize: '11px', marginTop: '2px' }}>
                      {formatFileSize(imageReference.fileSize)}
                    </div>
                  </div>
                  <button
                    onClick={handleClear}
                    disabled={disabled}
                    style={{
                      padding: '6px',
                      background: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.2)',
                      borderRadius: '6px',
                      cursor: disabled ? 'not-allowed' : 'pointer',
                      color: '#f87171',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.15s',
                    }}
                    title="Remove image"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>

                {/* Purpose Toggle */}
                <div>
                  <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '8px', fontWeight: 500 }}>
                    Purpose:
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => handlePurposeChange('style')}
                      disabled={disabled}
                      style={{
                        flex: 1,
                        padding: '8px 12px',
                        background: imageReference.purpose === 'style'
                          ? 'rgba(139, 92, 246, 0.15)'
                          : 'rgba(255, 255, 255, 0.03)',
                        border: `1px solid ${imageReference.purpose === 'style'
                          ? 'rgba(139, 92, 246, 0.4)'
                          : 'rgba(255, 255, 255, 0.08)'}`,
                        borderRadius: '6px',
                        cursor: disabled ? 'not-allowed' : 'pointer',
                        color: imageReference.purpose === 'style' ? '#a78bfa' : '#94a3b8',
                        fontSize: '12px',
                        fontWeight: imageReference.purpose === 'style' ? 600 : 400,
                        transition: 'all 0.15s',
                      }}
                    >
                      Style Reference
                    </button>
                    <button
                      onClick={() => handlePurposeChange('troubleshoot')}
                      disabled={disabled}
                      style={{
                        flex: 1,
                        padding: '8px 12px',
                        background: imageReference.purpose === 'troubleshoot'
                          ? 'rgba(245, 158, 11, 0.15)'
                          : 'rgba(255, 255, 255, 0.03)',
                        border: `1px solid ${imageReference.purpose === 'troubleshoot'
                          ? 'rgba(245, 158, 11, 0.4)'
                          : 'rgba(255, 255, 255, 0.08)'}`,
                        borderRadius: '6px',
                        cursor: disabled ? 'not-allowed' : 'pointer',
                        color: imageReference.purpose === 'troubleshoot' ? '#fbbf24' : '#94a3b8',
                        fontSize: '12px',
                        fontWeight: imageReference.purpose === 'troubleshoot' ? 600 : 400,
                        transition: 'all 0.15s',
                      }}
                    >
                      Troubleshooting
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Help text */}
          <div
            style={{
              marginTop: '12px',
              padding: '10px 12px',
              background: 'rgba(139, 92, 246, 0.05)',
              borderRadius: '6px',
              fontSize: '11px',
              color: '#94a3b8',
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: '#a78bfa' }}>Style Reference:</strong> Upload a design to match its colors, layout, and aesthetic.
            <br />
            <strong style={{ color: '#fbbf24' }}>Troubleshooting:</strong> Upload a screenshot showing the issue you want to fix.
          </div>
        </div>
      )}

      {/* CSS for spinner animation */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
