/**
 * Book3D Utilities
 * Helper functions for color extraction and text rendering
 */

import * as THREE from 'three';

// ============================================================================
// Color Extraction
// ============================================================================

/**
 * Extract dominant color from an image URL
 * Uses a canvas to sample pixels and find the most common color
 */
export async function extractDominantColor(
  imageUrl: string,
  sampleSize = 10
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';

    img.onload = () => {
      try {
        // Create a canvas to sample pixels
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('#3b2f2f'); // Default brown color
          return;
        }

        // Scale down for faster processing
        canvas.width = sampleSize;
        canvas.height = sampleSize;

        // Draw and sample
        ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
        const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize);
        const pixels = imageData.data;

        // Calculate average color (ignoring very light/dark pixels)
        let r = 0, g = 0, b = 0, count = 0;

        for (let i = 0; i < pixels.length; i += 4) {
          const brightness = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;

          // Skip very light (>240) or very dark (<15) pixels
          if (brightness > 240 || brightness < 15) continue;

          r += pixels[i];
          g += pixels[i + 1];
          b += pixels[i + 2];
          count++;
        }

        if (count === 0) {
          resolve('#3b2f2f'); // Default brown
          return;
        }

        // Average and darken slightly for spine/back
        r = Math.floor((r / count) * 0.7);
        g = Math.floor((g / count) * 0.7);
        b = Math.floor((b / count) * 0.7);

        const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
        resolve(hex);
      } catch (error) {
        console.error('[Book3D] Color extraction failed:', error);
        resolve('#3b2f2f');
      }
    };

    img.onerror = () => {
      console.warn('[Book3D] Failed to load image for color extraction');
      resolve('#3b2f2f');
    };

    img.src = imageUrl;
  });
}

// ============================================================================
// Text to Texture Rendering
// ============================================================================

export interface SpineTextOptions {
  title: string;
  author?: string;
  color?: string;
  fontSize?: number;
}

export interface BackCoverOptions {
  title?: string;
  author?: string;
  summary?: string;
  rating?: number;
  genre?: string;
  isbn?: string;
  backgroundColor?: string;
  textColor?: string;
}

/**
 * Create a texture for the spine with title and author text
 */
export function createSpineTexture(options: SpineTextOptions): THREE.Texture {
  const {
    title,
    author = '',
    color = '#ffffff',
    fontSize = 48,
  } = options;

  // Create canvas (spine is tall and narrow)
  const canvas = document.createElement('canvas');
  canvas.width = 256; // Narrow
  canvas.height = 1024; // Tall
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    console.error('[Book3D] Failed to get canvas context for spine');
    return new THREE.Texture(canvas);
  }

  // Transparent background
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Setup text styling
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Rotate context to write vertically
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(-Math.PI / 2); // Rotate 90 degrees CCW

  // Draw title (larger)
  ctx.font = `bold ${fontSize}px Arial, sans-serif`;
  ctx.fillText(title, 0, -40);

  // Draw author (smaller)
  if (author) {
    ctx.font = `${fontSize * 0.6}px Arial, sans-serif`;
    ctx.fillText(author, 0, 40);
  }

  ctx.restore();

  // Create and return texture
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Create a texture for the back cover with metadata
 */
export function createBackCoverTexture(options: BackCoverOptions): THREE.Texture {
  const {
    title = '',
    author = '',
    summary = '',
    rating,
    genre = '',
    isbn = '',
    backgroundColor = '#2a1f1f',
    textColor = '#e0e0e0',
  } = options;

  // Create canvas (back cover is square-ish)
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    console.error('[Book3D] Failed to get canvas context for back cover');
    return new THREE.Texture(canvas);
  }

  // Background
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Setup text styling
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';

  let yOffset = 80;

  // Title
  if (title) {
    ctx.font = 'bold 56px Arial, sans-serif';
    ctx.fillText(title, canvas.width / 2, yOffset);
    yOffset += 80;
  }

  // Author
  if (author) {
    ctx.font = '42px Arial, sans-serif';
    ctx.fillText(`by ${author}`, canvas.width / 2, yOffset);
    yOffset += 100;
  }

  // Rating stars
  if (rating !== undefined) {
    const stars = '★'.repeat(Math.floor(rating)) + '☆'.repeat(5 - Math.floor(rating));
    ctx.font = '48px Arial, sans-serif';
    ctx.fillText(stars, canvas.width / 2, yOffset);
    yOffset += 80;
  }

  // Genre
  if (genre) {
    ctx.font = 'italic 36px Arial, sans-serif';
    ctx.fillText(genre.toUpperCase(), canvas.width / 2, yOffset);
    yOffset += 80;
  }

  // Summary (wrapped text)
  if (summary) {
    ctx.font = '32px Arial, sans-serif';
    ctx.textAlign = 'left';
    const maxWidth = canvas.width - 100;
    const lineHeight = 42;
    const words = summary.split(' ');
    let line = '';

    for (const word of words) {
      const testLine = line + word + ' ';
      const metrics = ctx.measureText(testLine);

      if (metrics.width > maxWidth && line.length > 0) {
        ctx.fillText(line, 50, yOffset);
        line = word + ' ';
        yOffset += lineHeight;

        // Limit to ~10 lines
        if (yOffset > 800) break;
      } else {
        line = testLine;
      }
    }

    if (line.length > 0 && yOffset <= 800) {
      ctx.fillText(line, 50, yOffset);
      yOffset += lineHeight;
    }

    ctx.textAlign = 'center';
    yOffset += 40;
  }

  // ISBN at bottom
  if (isbn) {
    ctx.font = '28px monospace';
    ctx.fillText(`ISBN: ${isbn}`, canvas.width / 2, canvas.height - 60);
  }

  // Create and return texture
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generate a lighter variant of a color for back cover contrast
 */
export function lightenColor(hex: string, percent: number): string {
  // Remove # if present
  hex = hex.replace('#', '');

  // Parse RGB
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  // Lighten
  const newR = Math.min(255, Math.floor(r + (255 - r) * percent));
  const newG = Math.min(255, Math.floor(g + (255 - g) * percent));
  const newB = Math.min(255, Math.floor(b + (255 - b) * percent));

  return `#${newR.toString(16).padStart(2, '0')}${newG.toString(16).padStart(2, '0')}${newB.toString(16).padStart(2, '0')}`;
}
