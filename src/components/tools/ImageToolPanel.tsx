/**
 * StickerNest - Image Tool Panel
 *
 * Native React image tool panel with upload, filters, and transforms.
 * Creates image entities on canvas and edits selected images.
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Plus,
  Upload,
  Link,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
} from 'lucide-react';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import type { CanvasImageEntity, CanvasImageFilters } from '../../types/canvasEntity';
import type { EventBus } from '../../runtime/EventBus';
import styles from './ImageToolPanel.module.css';

// Filter presets
const FILTER_PRESETS = [
  { name: 'None', filters: { brightness: 100, contrast: 100, saturation: 100, blur: 0, grayscale: 0 } },
  { name: 'Vintage', filters: { brightness: 110, contrast: 90, saturation: 70, blur: 0, grayscale: 0, sepia: 40 } },
  { name: 'B&W', filters: { brightness: 100, contrast: 110, saturation: 0, blur: 0, grayscale: 100 } },
  { name: 'High Contrast', filters: { brightness: 100, contrast: 140, saturation: 110, blur: 0, grayscale: 0 } },
  { name: 'Warm', filters: { brightness: 105, contrast: 100, saturation: 120, blur: 0, grayscale: 0, hue: 15 } },
  { name: 'Cool', filters: { brightness: 100, contrast: 100, saturation: 90, blur: 0, grayscale: 0, hue: -15 } },
  { name: 'Dramatic', filters: { brightness: 95, contrast: 130, saturation: 80, blur: 0, grayscale: 0 } },
  { name: 'Fade', filters: { brightness: 115, contrast: 85, saturation: 90, blur: 0, grayscale: 0 } },
];

// Mask shapes
const MASK_SHAPES = [
  { name: 'None', value: 'rect' },
  { name: 'Rounded', value: 'rounded' },
  { name: 'Circle', value: 'circle' },
  { name: 'Triangle', value: 'triangle' },
  { name: 'Diamond', value: 'diamond' },
  { name: 'Hexagon', value: 'hexagon' },
  { name: 'Star', value: 'star' },
  { name: 'Heart', value: 'heart' },
];

interface ImageToolPanelProps {
  canvasId?: string;
  eventBus?: EventBus | null;
}

export const ImageToolPanel: React.FC<ImageToolPanelProps> = ({ canvasId, eventBus }) => {
  // Entity store - for editing selected images and creating new ones
  const createImage = useCanvasEntityStore((s) => s.createImage);
  const updateEntity = useCanvasEntityStore((s) => s.updateEntity);
  const selectedIds = useCanvasEntityStore((s) => s.selection.selectedIds);
  const entities = useCanvasEntityStore((s) => s.entities);

  // File input ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Local state
  const [imageUrl, setImageUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Filters
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [blur, setBlur] = useState(0);
  const [grayscale, setGrayscale] = useState(0);
  const [hue, setHue] = useState(0);
  const [sepia, setSepia] = useState(0);

  // Transform
  const [rotation, setRotation] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);

  // Style
  const [borderRadius, setBorderRadius] = useState(0);
  const [opacity, setOpacity] = useState(100);
  const [mask, setMask] = useState('rect');

  // Collapsible sections
  const [showFilters, setShowFilters] = useState(false);
  const [showTransform, setShowTransform] = useState(false);

  // Get selected image entity
  const selectedImageEntity = Array.from(selectedIds)
    .map((id) => entities.get(id))
    .find((e): e is CanvasImageEntity => e?.type === 'image');

  // Sync form with selected entity
  useEffect(() => {
    if (selectedImageEntity) {
      setPreviewUrl(selectedImageEntity.src || '');
      setBrightness(selectedImageEntity.filters?.brightness ?? 100);
      setContrast(selectedImageEntity.filters?.contrast ?? 100);
      setSaturation(selectedImageEntity.filters?.saturation ?? 100);
      setBlur(selectedImageEntity.filters?.blur ?? 0);
      setGrayscale(selectedImageEntity.filters?.grayscale ?? 0);
      setHue(selectedImageEntity.filters?.hue ?? 0);
      setSepia(selectedImageEntity.filters?.sepia ?? 0);
      setRotation(selectedImageEntity.imageRotation ?? 0);
      setFlipX(selectedImageEntity.flipX ?? false);
      setFlipY(selectedImageEntity.flipY ?? false);
      setBorderRadius(selectedImageEntity.borderRadius ?? 0);
      setOpacity(selectedImageEntity.filters?.opacity ?? 100);
      setMask(selectedImageEntity.mask ?? 'rect');
    }
  }, [selectedImageEntity?.id]);

  // Update selected entity when form changes
  const updateSelectedEntity = useCallback(() => {
    if (!selectedImageEntity) return;

    const filters: CanvasImageFilters = {
      brightness,
      contrast,
      saturation,
      blur,
      grayscale,
      hue,
      sepia,
      opacity,
    };

    const updates: Partial<CanvasImageEntity> = {
      filters,
      imageRotation: rotation,
      flipX,
      flipY,
      borderRadius,
      mask: mask as CanvasImageEntity['mask'],
    };

    updateEntity(selectedImageEntity.id, updates);
  }, [
    selectedImageEntity,
    brightness,
    contrast,
    saturation,
    blur,
    grayscale,
    hue,
    sepia,
    opacity,
    rotation,
    flipX,
    flipY,
    borderRadius,
    mask,
    updateEntity,
  ]);

  // Auto-update selected entity on changes
  useEffect(() => {
    if (selectedImageEntity) {
      updateSelectedEntity();
    }
  }, [
    brightness,
    contrast,
    saturation,
    blur,
    grayscale,
    hue,
    sepia,
    opacity,
    rotation,
    flipX,
    flipY,
    borderRadius,
    mask,
  ]);

  // Handle file selection
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    console.log('[ImageToolPanel] handleFileSelect called, files:', e.target.files?.length);
    const file = e.target.files?.[0];
    if (!file) {
      console.log('[ImageToolPanel] No file selected');
      return;
    }

    console.log('[ImageToolPanel] File selected:', file.name, file.type, file.size);
    setIsLoading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      console.log('[ImageToolPanel] ✅ File loaded as dataUrl, length:', dataUrl?.length);
      if (dataUrl) {
        setPreviewUrl(dataUrl);
        console.log('[ImageToolPanel] ✅ Preview URL set, button should now be enabled');
      } else {
        console.error('[ImageToolPanel] ❌ dataUrl is empty/null');
      }
      setIsLoading(false);
    };
    reader.onerror = (error) => {
      console.error('[ImageToolPanel] ❌ FileReader error:', error);
      setIsLoading(false);
    };
    reader.readAsDataURL(file);
  }, []);

  // Handle URL input
  const handleUrlLoad = useCallback(() => {
    if (!imageUrl) return;
    setIsLoading(true);
    setPreviewUrl(imageUrl);
    setIsLoading(false);
  }, [imageUrl]);

  // Add image to canvas - ALWAYS uses direct store call for reliability
  const handleAddImage = useCallback(() => {
    console.log('[ImageToolPanel] 🖼️ handleAddImage called');
    console.log('[ImageToolPanel] previewUrl:', previewUrl ? `present (length: ${previewUrl.length})` : '❌ MISSING');
    console.log('[ImageToolPanel] createImage function:', typeof createImage);

    if (!previewUrl) {
      console.error('[ImageToolPanel] ❌ No previewUrl - button should have been disabled!');
      return;
    }

    const x = 200 + Math.random() * 100;
    const y = 200 + Math.random() * 100;

    // Create a temporary image to get dimensions
    const img = new window.Image();

    img.onload = () => {
      console.log('[ImageToolPanel] ✅ Image dimensions loaded:', {
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      });
      console.log('[ImageToolPanel] About to call createImage...');

      let width = img.naturalWidth;
      let height = img.naturalHeight;

      // Scale down if too large
      const maxSize = 400;
      if (width > maxSize || height > maxSize) {
        const ratio = Math.min(maxSize / width, maxSize / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      // Always use direct store call for reliable image creation
      // The eventBus path had timing issues with subscriptions
      console.log('[ImageToolPanel] Creating image entity via store:', { x, y, width, height });
      const entity = createImage(previewUrl, {
        x,
        y,
        width,
        height,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        filters: {
          brightness,
          contrast,
          saturation,
          blur,
          grayscale,
          hue,
          sepia,
          opacity,
        },
        imageRotation: rotation,
        flipX,
        flipY,
        borderRadius,
        mask: mask as CanvasImageEntity['mask'],
      });
      console.log('[ImageToolPanel] ✅ Image entity created:', entity?.id);
      console.log('[ImageToolPanel] Entity details:', entity);
    };

    img.onerror = (error) => {
      console.error('[ImageToolPanel] ❌ Failed to load image for dimension check:', error);
      console.log('[ImageToolPanel] Attempting to create image with default dimensions...');

      // Create image with default dimensions if we can't load it
      const defaultWidth = 300;
      const defaultHeight = 200;

      const entity = createImage(previewUrl, {
        x,
        y,
        width: defaultWidth,
        height: defaultHeight,
        naturalWidth: defaultWidth,
        naturalHeight: defaultHeight,
        filters: {
          brightness,
          contrast,
          saturation,
          blur,
          grayscale,
          hue,
          sepia,
          opacity,
        },
        imageRotation: rotation,
        flipX,
        flipY,
        borderRadius,
        mask: mask as CanvasImageEntity['mask'],
      });
      console.log('[ImageToolPanel] Image entity created with default dimensions:', entity?.id);
    };

    // For data URLs, the image should load synchronously or very fast
    // For external URLs, this may fail due to CORS
    img.src = previewUrl;
  }, [
    previewUrl,
    brightness,
    contrast,
    saturation,
    blur,
    grayscale,
    hue,
    sepia,
    opacity,
    rotation,
    flipX,
    flipY,
    borderRadius,
    mask,
    eventBus,
    createImage,
  ]);

  // Apply filter preset
  const applyPreset = useCallback((preset: typeof FILTER_PRESETS[0]) => {
    setBrightness(preset.filters.brightness);
    setContrast(preset.filters.contrast);
    setSaturation(preset.filters.saturation);
    setBlur(preset.filters.blur);
    setGrayscale(preset.filters.grayscale);
    setHue((preset.filters as any).hue ?? 0);
    setSepia((preset.filters as any).sepia ?? 0);
  }, []);

  // Reset filters
  const resetFilters = useCallback(() => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setBlur(0);
    setGrayscale(0);
    setHue(0);
    setSepia(0);
    setOpacity(100);
  }, []);

  return (
    <div className={styles.panel}>
      {/* Add Button */}
      <button
        className={styles.addButton}
        onClick={handleAddImage}
        disabled={!previewUrl}
      >
        <Plus size={18} />
        Add Image to Canvas
      </button>

      {/* Selection Status */}
      {selectedImageEntity && (
        <div className={styles.selectionStatus}>
          Editing: {selectedImageEntity.id.slice(0, 8)}...
        </div>
      )}

      {/* Upload Section */}
      <div className={styles.section}>
        <label className={styles.label}>Upload Image</label>

        {/* Preview */}
        <div
          className={styles.previewArea}
          onClick={() => fileInputRef.current?.click()}
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Preview"
              className={styles.previewImage}
              style={{
                filter: `
                  brightness(${brightness}%)
                  contrast(${contrast}%)
                  saturate(${saturation}%)
                  blur(${blur}px)
                  grayscale(${grayscale}%)
                  hue-rotate(${hue}deg)
                  sepia(${sepia}%)
                `,
                transform: `rotate(${rotation}deg) scaleX(${flipX ? -1 : 1}) scaleY(${flipY ? -1 : 1})`,
                borderRadius: `${borderRadius}px`,
                opacity: opacity / 100,
              }}
            />
          ) : (
            <div className={styles.uploadPrompt}>
              <Upload size={32} />
              <span>Click to browse or drop image</span>
            </div>
          )}
          {isLoading && <div className={styles.loadingOverlay}>Loading...</div>}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className={styles.hiddenInput}
        />

        {/* URL Input */}
        <div className={styles.urlRow}>
          <input
            type="text"
            className={styles.urlInput}
            placeholder="Or paste image URL..."
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleUrlLoad()}
          />
          <button className={styles.urlBtn} onClick={handleUrlLoad} disabled={!imageUrl}>
            <Link size={16} />
          </button>
        </div>
      </div>

      {/* Transform Section */}
      <div className={styles.section}>
        <button
          className={styles.sectionToggle}
          onClick={() => setShowTransform(!showTransform)}
        >
          <span>Transform</span>
          {showTransform ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showTransform && (
          <div className={styles.transformContent}>
            {/* Rotation */}
            <div className={styles.field}>
              <label className={styles.miniLabel}>
                Rotation: {rotation}°
              </label>
              <div className={styles.rotationRow}>
                <button
                  className={styles.rotateBtn}
                  onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                >
                  <RotateCcw size={16} />
                </button>
                <input
                  type="range"
                  className={styles.slider}
                  min={0}
                  max={360}
                  value={rotation}
                  onChange={(e) => setRotation(Number(e.target.value))}
                />
                <button
                  className={styles.rotateBtn}
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                >
                  <RotateCw size={16} />
                </button>
              </div>
            </div>

            {/* Flip */}
            <div className={styles.row}>
              <button
                className={`${styles.flipBtn} ${flipX ? styles.active : ''}`}
                onClick={() => setFlipX(!flipX)}
              >
                <FlipHorizontal size={16} />
                <span>Flip H</span>
              </button>
              <button
                className={`${styles.flipBtn} ${flipY ? styles.active : ''}`}
                onClick={() => setFlipY(!flipY)}
              >
                <FlipVertical size={16} />
                <span>Flip V</span>
              </button>
            </div>

            {/* Border Radius */}
            <div className={styles.field}>
              <label className={styles.miniLabel}>
                Border Radius: {borderRadius}px
              </label>
              <input
                type="range"
                className={styles.slider}
                min={0}
                max={100}
                value={borderRadius}
                onChange={(e) => setBorderRadius(Number(e.target.value))}
              />
            </div>

            {/* Opacity */}
            <div className={styles.field}>
              <label className={styles.miniLabel}>
                Opacity: {opacity}%
              </label>
              <input
                type="range"
                className={styles.slider}
                min={0}
                max={100}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
              />
            </div>
          </div>
        )}
      </div>

      {/* Filters Section */}
      <div className={styles.section}>
        <button
          className={styles.sectionToggle}
          onClick={() => setShowFilters(!showFilters)}
        >
          <span>Filters & Adjustments</span>
          {showFilters ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showFilters && (
          <div className={styles.filtersContent}>
            {/* Filter Presets */}
            <div className={styles.presetGrid}>
              {FILTER_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  className={styles.presetBtn}
                  onClick={() => applyPreset(preset)}
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <button className={styles.resetBtn} onClick={resetFilters}>
              Reset Filters
            </button>

            {/* Individual Filters */}
            <div className={styles.filterControls}>
              <div className={styles.field}>
                <label className={styles.miniLabel}>Brightness: {brightness}%</label>
                <input
                  type="range"
                  className={styles.slider}
                  min={0}
                  max={200}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.miniLabel}>Contrast: {contrast}%</label>
                <input
                  type="range"
                  className={styles.slider}
                  min={0}
                  max={200}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.miniLabel}>Saturation: {saturation}%</label>
                <input
                  type="range"
                  className={styles.slider}
                  min={0}
                  max={200}
                  value={saturation}
                  onChange={(e) => setSaturation(Number(e.target.value))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.miniLabel}>Hue: {hue}°</label>
                <input
                  type="range"
                  className={styles.slider}
                  min={-180}
                  max={180}
                  value={hue}
                  onChange={(e) => setHue(Number(e.target.value))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.miniLabel}>Blur: {blur}px</label>
                <input
                  type="range"
                  className={styles.slider}
                  min={0}
                  max={20}
                  value={blur}
                  onChange={(e) => setBlur(Number(e.target.value))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.miniLabel}>Grayscale: {grayscale}%</label>
                <input
                  type="range"
                  className={styles.slider}
                  min={0}
                  max={100}
                  value={grayscale}
                  onChange={(e) => setGrayscale(Number(e.target.value))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.miniLabel}>Sepia: {sepia}%</label>
                <input
                  type="range"
                  className={styles.slider}
                  min={0}
                  max={100}
                  value={sepia}
                  onChange={(e) => setSepia(Number(e.target.value))}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mask Section */}
      <div className={styles.section}>
        <label className={styles.label}>Mask Shape</label>
        <div className={styles.maskGrid}>
          {MASK_SHAPES.map((shape) => (
            <button
              key={shape.value}
              className={`${styles.maskBtn} ${mask === shape.value ? styles.active : ''}`}
              onClick={() => setMask(shape.value)}
            >
              {shape.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ImageToolPanel;
