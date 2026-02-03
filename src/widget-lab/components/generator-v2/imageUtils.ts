/**
 * StickerNest v2 - Image Upload Utilities
 * Utilities for handling image uploads for style referencing and troubleshooting
 */

/** Supported image media types */
export type SupportedMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

/** Maximum file size in bytes (5MB) */
export const MAX_FILE_SIZE = 5 * 1024 * 1024;

/** Supported MIME types */
export const SUPPORTED_MIME_TYPES: SupportedMediaType[] = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
];

/** Validation result */
export interface ValidationResult {
  valid: boolean;
  error?: string;
}

/** File to base64 result */
export interface FileToBase64Result {
  base64Data: string;
  mediaType: SupportedMediaType;
}

/**
 * Validate an image file for upload
 * @param file - The file to validate
 * @returns Validation result with error message if invalid
 */
export function validateImageFile(file: File): ValidationResult {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `File is too large (${sizeMB}MB). Maximum size is 5MB.`,
    };
  }

  // Check MIME type
  if (!SUPPORTED_MIME_TYPES.includes(file.type as SupportedMediaType)) {
    return {
      valid: false,
      error: `Unsupported file type: ${file.type || 'unknown'}. Supported: JPEG, PNG, GIF, WebP.`,
    };
  }

  return { valid: true };
}

/**
 * Convert a file to base64 data URL
 * @param file - The image file to convert
 * @returns Promise with base64 data and media type
 */
export function fileToBase64(file: File): Promise<FileToBase64Result> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = reader.result as string;
      // Data URL format: data:image/png;base64,ABC123...
      // We need just the base64 part after the comma
      const base64Data = result.split(',')[1];

      if (!base64Data) {
        reject(new Error('Failed to extract base64 data from file'));
        return;
      }

      resolve({
        base64Data,
        mediaType: file.type as SupportedMediaType,
      });
    };

    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Format file size for display
 * @param bytes - Size in bytes
 * @returns Formatted size string (e.g., "156 KB")
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Get file extension from media type
 * @param mediaType - The media type
 * @returns File extension without dot
 */
export function getExtensionFromMediaType(mediaType: SupportedMediaType): string {
  const map: Record<SupportedMediaType, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
  };
  return map[mediaType] || 'unknown';
}
