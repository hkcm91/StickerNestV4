import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Upload, Link as LinkIcon, Image as ImageIcon, X } from 'lucide-react';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import { useToolStore } from '../../state/useToolStore';
import type { ButtonShadow, CanvasButtonEntity } from '../../types/canvasEntity';
import styles from './ButtonToolPanel.module.css';

interface ButtonToolPanelProps {
  canvasId?: string;
}

const FONT_OPTIONS = [
  'Inter',
  'Roboto',
  'Montserrat',
  'Poppins',
  'Playfair Display',
  'Source Code Pro',
];

const FONT_WEIGHT_OPTIONS = [400, 500, 600, 700];

const DEFAULT_SHADOW: ButtonShadow = {
  offsetX: 0,
  offsetY: 4,
  blur: 12,
  color: '#000000',
};

const normalizeFontFamily = (value?: string) => {
  if (!value) return 'Inter';
  return value.split(',')[0]?.trim() || 'Inter';
};

const buildFontFamilyStack = (value: string) => {
  if (value.includes(',')) return value;
  return `${value}, system-ui, sans-serif`;
};

export const ButtonToolPanel: React.FC<ButtonToolPanelProps> = () => {
  const createButton = useCanvasEntityStore((s) => s.createButton);
  const updateEntity = useCanvasEntityStore((s) => s.updateEntity);
  const selectedIds = useCanvasEntityStore((s) => s.selection.selectedIds);
  const entities = useCanvasEntityStore((s) => s.entities);

  const buttonDefaults = useToolStore((s) => s.buttonDefaults);
  const setButtonDefaults = useToolStore((s) => s.setButtonDefaults);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [label, setLabel] = useState(buttonDefaults.label || 'Button');
  const [href, setHref] = useState(buttonDefaults.href || '');
  const [openInNewTab, setOpenInNewTab] = useState(buttonDefaults.openInNewTab ?? true);
  const [rel, setRel] = useState(buttonDefaults.rel || '');
  const [ariaLabel, setAriaLabel] = useState(buttonDefaults.ariaLabel || '');
  const [disabled, setDisabled] = useState(buttonDefaults.disabled ?? false);
  const [backgroundColor, setBackgroundColor] = useState(buttonDefaults.backgroundColor || '#8b5cf6');
  const [textColor, setTextColor] = useState(buttonDefaults.textColor || '#ffffff');
  const [borderColor, setBorderColor] = useState(buttonDefaults.borderColor || '#8b5cf6');
  const [borderWidth, setBorderWidth] = useState(buttonDefaults.borderWidth || 0);
  const [borderRadius, setBorderRadius] = useState(buttonDefaults.borderRadius || 10);
  const [fontFamily, setFontFamily] = useState(normalizeFontFamily(buttonDefaults.fontFamily));
  const [fontSize, setFontSize] = useState(buttonDefaults.fontSize || 16);
  const [fontWeight, setFontWeight] = useState<number>(
    typeof buttonDefaults.fontWeight === 'number' ? buttonDefaults.fontWeight : 600
  );
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>(buttonDefaults.textAlign || 'center');
  const [letterSpacing, setLetterSpacing] = useState(buttonDefaults.letterSpacing ?? 0);
  const [textTransform, setTextTransform] = useState<'none' | 'uppercase' | 'lowercase' | 'capitalize'>(
    buttonDefaults.textTransform || 'none'
  );
  const [textDecoration, setTextDecoration] = useState<string>(buttonDefaults.textDecoration || 'none');
  const [paddingX, setPaddingX] = useState(buttonDefaults.paddingX || 16);
  const [paddingY, setPaddingY] = useState(buttonDefaults.paddingY || 10);
  const [imageSrc, setImageSrc] = useState(buttonDefaults.imageSrc || '');
  const [imageFit, setImageFit] = useState<'cover' | 'contain' | 'none'>(buttonDefaults.imageFit || 'cover');
  const [imageUrl, setImageUrl] = useState('');
  const [hoverEnabled, setHoverEnabled] = useState(
    Boolean(buttonDefaults.hoverBackgroundColor || buttonDefaults.hoverTextColor || buttonDefaults.hoverBorderColor)
  );
  const [hoverBackgroundColor, setHoverBackgroundColor] = useState(buttonDefaults.hoverBackgroundColor || '');
  const [hoverTextColor, setHoverTextColor] = useState(buttonDefaults.hoverTextColor || '');
  const [hoverBorderColor, setHoverBorderColor] = useState(buttonDefaults.hoverBorderColor || '');
  const [activeEnabled, setActiveEnabled] = useState(
    Boolean(buttonDefaults.activeBackgroundColor || buttonDefaults.activeTextColor || buttonDefaults.activeBorderColor)
  );
  const [activeBackgroundColor, setActiveBackgroundColor] = useState(buttonDefaults.activeBackgroundColor || '');
  const [activeTextColor, setActiveTextColor] = useState(buttonDefaults.activeTextColor || '');
  const [activeBorderColor, setActiveBorderColor] = useState(buttonDefaults.activeBorderColor || '');
  const [shadowEnabled, setShadowEnabled] = useState(Boolean(buttonDefaults.shadow));
  const [shadow, setShadow] = useState<ButtonShadow>(buttonDefaults.shadow || DEFAULT_SHADOW);

  const selectedButtonEntity = Array.from(selectedIds)
    .map((id) => entities.get(id))
    .find((entity): entity is CanvasButtonEntity => entity?.type === 'button');

  useEffect(() => {
    if (!selectedButtonEntity) return;

    setLabel(selectedButtonEntity.label || 'Button');
    setHref(selectedButtonEntity.href || '');
    setOpenInNewTab(selectedButtonEntity.openInNewTab ?? true);
    setRel(selectedButtonEntity.rel || '');
    setAriaLabel(selectedButtonEntity.ariaLabel || '');
    setDisabled(selectedButtonEntity.disabled ?? false);
    setBackgroundColor(selectedButtonEntity.backgroundColor || '#8b5cf6');
    setTextColor(selectedButtonEntity.textColor || '#ffffff');
    setBorderColor(selectedButtonEntity.borderColor || '#8b5cf6');
    setBorderWidth(selectedButtonEntity.borderWidth || 0);
    setBorderRadius(selectedButtonEntity.borderRadius || 10);
    setFontFamily(normalizeFontFamily(selectedButtonEntity.fontFamily));
    setFontSize(selectedButtonEntity.fontSize || 16);
    setFontWeight(typeof selectedButtonEntity.fontWeight === 'number' ? selectedButtonEntity.fontWeight : 600);
    setTextAlign(selectedButtonEntity.textAlign || 'center');
    setLetterSpacing(selectedButtonEntity.letterSpacing ?? 0);
    setTextTransform(selectedButtonEntity.textTransform || 'none');
    setTextDecoration(selectedButtonEntity.textDecoration || 'none');
    setPaddingX(selectedButtonEntity.paddingX || 16);
    setPaddingY(selectedButtonEntity.paddingY || 10);
    setImageSrc(selectedButtonEntity.imageSrc || '');
    setImageFit(selectedButtonEntity.imageFit || 'cover');
    const hasHover = Boolean(
      selectedButtonEntity.hoverBackgroundColor ||
      selectedButtonEntity.hoverTextColor ||
      selectedButtonEntity.hoverBorderColor
    );
    setHoverEnabled(hasHover);
    setHoverBackgroundColor(selectedButtonEntity.hoverBackgroundColor || '');
    setHoverTextColor(selectedButtonEntity.hoverTextColor || '');
    setHoverBorderColor(selectedButtonEntity.hoverBorderColor || '');
    const hasActive = Boolean(
      selectedButtonEntity.activeBackgroundColor ||
      selectedButtonEntity.activeTextColor ||
      selectedButtonEntity.activeBorderColor
    );
    setActiveEnabled(hasActive);
    setActiveBackgroundColor(selectedButtonEntity.activeBackgroundColor || '');
    setActiveTextColor(selectedButtonEntity.activeTextColor || '');
    setActiveBorderColor(selectedButtonEntity.activeBorderColor || '');
    if (selectedButtonEntity.shadow) {
      setShadowEnabled(true);
      setShadow(selectedButtonEntity.shadow);
    } else {
      setShadowEnabled(false);
      setShadow(DEFAULT_SHADOW);
    }
  }, [selectedButtonEntity?.id]);

  const updateSelectedEntity = useCallback(() => {
    if (!selectedButtonEntity) return;

    const resolvedHoverBackgroundColor = hoverEnabled ? (hoverBackgroundColor || backgroundColor) : undefined;
    const resolvedHoverTextColor = hoverEnabled ? (hoverTextColor || textColor) : undefined;
    const resolvedHoverBorderColor = hoverEnabled ? (hoverBorderColor || borderColor) : undefined;
    const resolvedActiveBackgroundColor = activeEnabled ? (activeBackgroundColor || backgroundColor) : undefined;
    const resolvedActiveTextColor = activeEnabled ? (activeTextColor || textColor) : undefined;
    const resolvedActiveBorderColor = activeEnabled ? (activeBorderColor || borderColor) : undefined;

    const updates: Partial<CanvasButtonEntity> = {
      label,
      href: href.trim() || undefined,
      openInNewTab,
      rel: rel.trim() || undefined,
      ariaLabel: ariaLabel.trim() || undefined,
      disabled,
      backgroundColor,
      textColor,
      borderColor,
      borderWidth,
      borderRadius,
      fontFamily: buildFontFamilyStack(fontFamily),
      fontSize,
      fontWeight,
      textAlign,
      letterSpacing,
      textTransform,
      textDecoration: textDecoration as CanvasButtonEntity['textDecoration'],
      paddingX,
      paddingY,
      imageSrc: imageSrc || undefined,
      imageFit,
      hoverBackgroundColor: resolvedHoverBackgroundColor,
      hoverTextColor: resolvedHoverTextColor,
      hoverBorderColor: resolvedHoverBorderColor,
      activeBackgroundColor: resolvedActiveBackgroundColor,
      activeTextColor: resolvedActiveTextColor,
      activeBorderColor: resolvedActiveBorderColor,
      shadow: shadowEnabled ? shadow : undefined,
    };

    updateEntity(selectedButtonEntity.id, updates);
  }, [
    selectedButtonEntity,
    label,
    href,
    openInNewTab,
    rel,
    ariaLabel,
    disabled,
    backgroundColor,
    textColor,
    borderColor,
    borderWidth,
    borderRadius,
    fontFamily,
    fontSize,
    fontWeight,
    textAlign,
    letterSpacing,
    textTransform,
    textDecoration,
    paddingX,
    paddingY,
    imageSrc,
    imageFit,
    hoverEnabled,
    hoverBackgroundColor,
    hoverTextColor,
    hoverBorderColor,
    activeEnabled,
    activeBackgroundColor,
    activeTextColor,
    activeBorderColor,
    shadowEnabled,
    shadow,
    updateEntity,
  ]);

  useEffect(() => {
    if (selectedButtonEntity) {
      updateSelectedEntity();
    }
  }, [
    label,
    href,
    openInNewTab,
    rel,
    ariaLabel,
    disabled,
    backgroundColor,
    textColor,
    borderColor,
    borderWidth,
    borderRadius,
    fontFamily,
    fontSize,
    fontWeight,
    textAlign,
    letterSpacing,
    textTransform,
    textDecoration,
    paddingX,
    paddingY,
    imageSrc,
    imageFit,
    hoverEnabled,
    hoverBackgroundColor,
    hoverTextColor,
    hoverBorderColor,
    activeEnabled,
    activeBackgroundColor,
    activeTextColor,
    activeBorderColor,
    shadowEnabled,
    shadow,
    updateSelectedEntity,
    selectedButtonEntity,
  ]);

  const handleAddButton = useCallback(() => {
    const x = 200 + Math.random() * 100;
    const y = 200 + Math.random() * 100;

    const resolvedHoverBackgroundColor = hoverEnabled ? (hoverBackgroundColor || backgroundColor) : undefined;
    const resolvedHoverTextColor = hoverEnabled ? (hoverTextColor || textColor) : undefined;
    const resolvedHoverBorderColor = hoverEnabled ? (hoverBorderColor || borderColor) : undefined;
    const resolvedActiveBackgroundColor = activeEnabled ? (activeBackgroundColor || backgroundColor) : undefined;
    const resolvedActiveTextColor = activeEnabled ? (activeTextColor || textColor) : undefined;
    const resolvedActiveBorderColor = activeEnabled ? (activeBorderColor || borderColor) : undefined;

    createButton({
      x,
      y,
      label,
      href: href.trim() || undefined,
      openInNewTab,
      rel: rel.trim() || undefined,
      ariaLabel: ariaLabel.trim() || undefined,
      disabled,
      backgroundColor,
      textColor,
      borderColor,
      borderWidth,
      borderRadius,
      fontFamily: buildFontFamilyStack(fontFamily),
      fontSize,
      fontWeight,
      textAlign,
      letterSpacing,
      textTransform,
      textDecoration: textDecoration as CanvasButtonEntity['textDecoration'],
      paddingX,
      paddingY,
      imageSrc: imageSrc || undefined,
      imageFit,
      hoverBackgroundColor: resolvedHoverBackgroundColor,
      hoverTextColor: resolvedHoverTextColor,
      hoverBorderColor: resolvedHoverBorderColor,
      activeBackgroundColor: resolvedActiveBackgroundColor,
      activeTextColor: resolvedActiveTextColor,
      activeBorderColor: resolvedActiveBorderColor,
      shadow: shadowEnabled ? shadow : undefined,
    });

    setButtonDefaults({
      label,
      href: href.trim() || undefined,
      openInNewTab,
      rel: rel.trim() || undefined,
      ariaLabel: ariaLabel.trim() || undefined,
      disabled,
      backgroundColor,
      textColor,
      borderColor,
      borderWidth,
      borderRadius,
      fontFamily: buildFontFamilyStack(fontFamily),
      fontSize,
      fontWeight,
      textAlign,
      letterSpacing,
      textTransform,
      textDecoration: textDecoration as CanvasButtonEntity['textDecoration'],
      paddingX,
      paddingY,
      imageSrc: imageSrc || undefined,
      imageFit,
      hoverBackgroundColor: resolvedHoverBackgroundColor,
      hoverTextColor: resolvedHoverTextColor,
      hoverBorderColor: resolvedHoverBorderColor,
      activeBackgroundColor: resolvedActiveBackgroundColor,
      activeTextColor: resolvedActiveTextColor,
      activeBorderColor: resolvedActiveBorderColor,
      shadow: shadowEnabled ? shadow : undefined,
    });
  }, [
    createButton,
    label,
    href,
    openInNewTab,
    rel,
    ariaLabel,
    disabled,
    backgroundColor,
    textColor,
    borderColor,
    borderWidth,
    borderRadius,
    fontFamily,
    fontSize,
    fontWeight,
    textAlign,
    letterSpacing,
    textTransform,
    textDecoration,
    paddingX,
    paddingY,
    imageSrc,
    imageFit,
    hoverEnabled,
    hoverBackgroundColor,
    hoverTextColor,
    hoverBorderColor,
    activeEnabled,
    activeBackgroundColor,
    activeTextColor,
    activeBorderColor,
    shadowEnabled,
    shadow,
    setButtonDefaults,
  ]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setImageSrc(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  }, []);

  const handleUrlLoad = useCallback(() => {
    if (!imageUrl.trim()) return;
    setImageSrc(imageUrl.trim());
  }, [imageUrl]);

  const handleOpenLink = useCallback(() => {
    const target = href.trim();
    if (!target) return;
    window.open(target, '_blank', 'noopener,noreferrer');
  }, [href]);

  const handleClearImage = useCallback(() => {
    setImageSrc('');
  }, []);

  const handleToggleHover = useCallback(() => {
    setHoverEnabled((prev) => {
      const next = !prev;
      if (next) {
        setHoverBackgroundColor((value) => value || backgroundColor);
        setHoverTextColor((value) => value || textColor);
        setHoverBorderColor((value) => value || borderColor);
      }
      return next;
    });
  }, [backgroundColor, borderColor, textColor]);

  const handleToggleActive = useCallback(() => {
    setActiveEnabled((prev) => {
      const next = !prev;
      if (next) {
        setActiveBackgroundColor((value) => value || backgroundColor);
        setActiveTextColor((value) => value || textColor);
        setActiveBorderColor((value) => value || borderColor);
      }
      return next;
    });
  }, [backgroundColor, borderColor, textColor]);

  return (
    <div className={styles.panel}>
      <button className={styles.addButton} onClick={handleAddButton}>
        <Plus size={18} />
        Add Button to Canvas
      </button>

      {selectedButtonEntity && (
        <div className={styles.selectionStatus}>
          Editing: {selectedButtonEntity.id.slice(0, 8)}...
        </div>
      )}

      <div className={styles.section}>
        <label className={styles.label}>Content</label>
        <input
          className={styles.input}
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Button text"
        />
        <div className={styles.row}>
          <input
            className={styles.input}
            type="text"
            value={href}
            onChange={(e) => setHref(e.target.value)}
            placeholder="Link URL"
          />
          <button
            className={styles.iconButton}
            type="button"
            title="Open link"
            onClick={handleOpenLink}
            disabled={!href.trim()}
          >
            <LinkIcon size={14} />
          </button>
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Aria Label</label>
            <input
              className={styles.input}
              type="text"
              value={ariaLabel}
              onChange={(e) => setAriaLabel(e.target.value)}
              placeholder="Accessible label"
            />
          </div>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Rel</label>
            <input
              className={styles.input}
              type="text"
              value={rel}
              onChange={(e) => setRel(e.target.value)}
              placeholder="noopener noreferrer"
            />
          </div>
        </div>
        <div className={styles.toggleRow}>
          <span>Open in new tab</span>
          <button
            className={`${styles.toggle} ${openInNewTab ? styles.active : ''}`}
            type="button"
            onClick={() => setOpenInNewTab((prev) => !prev)}
          />
        </div>
        <div className={styles.toggleRow}>
          <span>Disabled</span>
          <button
            className={`${styles.toggle} ${disabled ? styles.active : ''}`}
            type="button"
            onClick={() => setDisabled((prev) => !prev)}
          />
        </div>
      </div>

      <div className={styles.section}>
        <label className={styles.label}>Colors</label>
        <div className={styles.colorRow}>
          <input
            className={styles.colorPicker}
            type="color"
            value={backgroundColor}
            onChange={(e) => setBackgroundColor(e.target.value)}
          />
          <input
            className={styles.colorHex}
            value={backgroundColor}
            onChange={(e) => setBackgroundColor(e.target.value)}
          />
        </div>
        <div className={styles.colorRow}>
          <input
            className={styles.colorPicker}
            type="color"
            value={textColor}
            onChange={(e) => setTextColor(e.target.value)}
          />
          <input
            className={styles.colorHex}
            value={textColor}
            onChange={(e) => setTextColor(e.target.value)}
          />
        </div>
      </div>

      <div className={styles.section}>
        <label className={styles.label}>Border</label>
        <div className={styles.colorRow}>
          <input
            className={styles.colorPicker}
            type="color"
            value={borderColor}
            onChange={(e) => setBorderColor(e.target.value)}
          />
          <input
            className={styles.colorHex}
            value={borderColor}
            onChange={(e) => setBorderColor(e.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.miniLabel}>Border Width: {borderWidth}px</label>
          <input
            className={styles.slider}
            type="range"
            min={0}
            max={12}
            value={borderWidth}
            onChange={(e) => setBorderWidth(Number(e.target.value))}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.miniLabel}>Border Radius: {borderRadius}px</label>
          <input
            className={styles.slider}
            type="range"
            min={0}
            max={40}
            value={borderRadius}
            onChange={(e) => setBorderRadius(Number(e.target.value))}
          />
        </div>
      </div>

      <div className={styles.section}>
        <label className={styles.label}>Typography</label>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Font</label>
            <select
              className={styles.select}
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value)}
            >
              {FONT_OPTIONS.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Weight</label>
            <select
              className={styles.select}
              value={fontWeight}
              onChange={(e) => setFontWeight(Number(e.target.value))}
            >
              {FONT_WEIGHT_OPTIONS.map((weight) => (
                <option key={weight} value={weight}>
                  {weight}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Size</label>
            <input
              className={styles.input}
              type="number"
              min={10}
              max={48}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Align</label>
            <select
              className={styles.select}
              value={textAlign}
              onChange={(e) => setTextAlign(e.target.value as 'left' | 'center' | 'right')}
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </div>
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Letter Spacing (px)</label>
            <input
              className={styles.input}
              type="number"
              min={-5}
              max={20}
              step={0.5}
              value={letterSpacing}
              onChange={(e) => setLetterSpacing(Number(e.target.value))}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Transform</label>
            <select
              className={styles.select}
              value={textTransform}
              onChange={(e) => setTextTransform(e.target.value as 'none' | 'uppercase' | 'lowercase' | 'capitalize')}
            >
              <option value="none">None</option>
              <option value="uppercase">Uppercase</option>
              <option value="lowercase">Lowercase</option>
              <option value="capitalize">Capitalize</option>
            </select>
          </div>
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Decoration</label>
            <select
              className={styles.select}
              value={textDecoration}
              onChange={(e) => setTextDecoration(e.target.value)}
            >
              <option value="none">None</option>
              <option value="underline">Underline</option>
              <option value="line-through">Line Through</option>
              <option value="underline line-through">Underline + Line Through</option>
            </select>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <label className={styles.label}>Padding</label>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Horizontal: {paddingX}px</label>
            <input
              className={styles.slider}
              type="range"
              min={0}
              max={40}
              value={paddingX}
              onChange={(e) => setPaddingX(Number(e.target.value))}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.miniLabel}>Vertical: {paddingY}px</label>
            <input
              className={styles.slider}
              type="range"
              min={0}
              max={30}
              value={paddingY}
              onChange={(e) => setPaddingY(Number(e.target.value))}
            />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <label className={styles.label}>States</label>
        <div className={styles.effectBlock}>
          <div className={styles.toggleRow}>
            <span>Hover Styles</span>
            <button
              className={`${styles.toggle} ${hoverEnabled ? styles.active : ''}`}
              type="button"
              onClick={handleToggleHover}
            />
          </div>
          {hoverEnabled && (
            <div className={styles.effectControls}>
              <div className={styles.colorRow}>
                <input
                  className={styles.colorPicker}
                  type="color"
                  value={hoverBackgroundColor || backgroundColor}
                  onChange={(e) => setHoverBackgroundColor(e.target.value)}
                />
                <input
                  className={styles.colorHex}
                  value={hoverBackgroundColor || backgroundColor}
                  onChange={(e) => setHoverBackgroundColor(e.target.value)}
                />
              </div>
              <div className={styles.colorRow}>
                <input
                  className={styles.colorPicker}
                  type="color"
                  value={hoverTextColor || textColor}
                  onChange={(e) => setHoverTextColor(e.target.value)}
                />
                <input
                  className={styles.colorHex}
                  value={hoverTextColor || textColor}
                  onChange={(e) => setHoverTextColor(e.target.value)}
                />
              </div>
              <div className={styles.colorRow}>
                <input
                  className={styles.colorPicker}
                  type="color"
                  value={hoverBorderColor || borderColor}
                  onChange={(e) => setHoverBorderColor(e.target.value)}
                />
                <input
                  className={styles.colorHex}
                  value={hoverBorderColor || borderColor}
                  onChange={(e) => setHoverBorderColor(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>
        <div className={styles.effectBlock}>
          <div className={styles.toggleRow}>
            <span>Active Styles</span>
            <button
              className={`${styles.toggle} ${activeEnabled ? styles.active : ''}`}
              type="button"
              onClick={handleToggleActive}
            />
          </div>
          {activeEnabled && (
            <div className={styles.effectControls}>
              <div className={styles.colorRow}>
                <input
                  className={styles.colorPicker}
                  type="color"
                  value={activeBackgroundColor || backgroundColor}
                  onChange={(e) => setActiveBackgroundColor(e.target.value)}
                />
                <input
                  className={styles.colorHex}
                  value={activeBackgroundColor || backgroundColor}
                  onChange={(e) => setActiveBackgroundColor(e.target.value)}
                />
              </div>
              <div className={styles.colorRow}>
                <input
                  className={styles.colorPicker}
                  type="color"
                  value={activeTextColor || textColor}
                  onChange={(e) => setActiveTextColor(e.target.value)}
                />
                <input
                  className={styles.colorHex}
                  value={activeTextColor || textColor}
                  onChange={(e) => setActiveTextColor(e.target.value)}
                />
              </div>
              <div className={styles.colorRow}>
                <input
                  className={styles.colorPicker}
                  type="color"
                  value={activeBorderColor || borderColor}
                  onChange={(e) => setActiveBorderColor(e.target.value)}
                />
                <input
                  className={styles.colorHex}
                  value={activeBorderColor || borderColor}
                  onChange={(e) => setActiveBorderColor(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={styles.section}>
        <label className={styles.label}>Shadow</label>
        <div className={styles.effectBlock}>
          <div className={styles.toggleRow}>
            <span>Drop Shadow</span>
            <button
              className={`${styles.toggle} ${shadowEnabled ? styles.active : ''}`}
              type="button"
              onClick={() => setShadowEnabled((prev) => !prev)}
            />
          </div>
          {shadowEnabled && (
            <div className={styles.effectControls}>
              <div className={styles.row}>
                <div className={styles.halfField}>
                  <label className={styles.miniLabel}>X: {shadow.offsetX}px</label>
                  <input
                    className={styles.slider}
                    type="range"
                    min={-30}
                    max={30}
                    value={shadow.offsetX}
                    onChange={(e) => setShadow({ ...shadow, offsetX: Number(e.target.value) })}
                  />
                </div>
                <div className={styles.halfField}>
                  <label className={styles.miniLabel}>Y: {shadow.offsetY}px</label>
                  <input
                    className={styles.slider}
                    type="range"
                    min={-30}
                    max={30}
                    value={shadow.offsetY}
                    onChange={(e) => setShadow({ ...shadow, offsetY: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className={styles.row}>
                <div className={styles.halfField}>
                  <label className={styles.miniLabel}>Blur: {shadow.blur}px</label>
                  <input
                    className={styles.slider}
                    type="range"
                    min={0}
                    max={40}
                    value={shadow.blur}
                    onChange={(e) => setShadow({ ...shadow, blur: Number(e.target.value) })}
                  />
                </div>
                <div className={styles.halfField}>
                  <label className={styles.miniLabel}>Color</label>
                  <input
                    className={styles.miniColorPicker}
                    type="color"
                    value={shadow.color}
                    onChange={(e) => setShadow({ ...shadow, color: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={styles.section}>
        <label className={styles.label}>Button Image</label>
        <div className={styles.previewArea} onClick={() => fileInputRef.current?.click()}>
          {imageSrc ? (
            <img
              className={styles.previewImage}
              src={imageSrc}
              alt="Button"
              style={{ objectFit: imageFit === 'none' ? 'none' : imageFit }}
            />
          ) : (
            <div className={styles.uploadPrompt}>
              <ImageIcon size={24} />
              <span>Upload image</span>
            </div>
          )}
        </div>
        <div className={styles.row}>
          <button className={styles.secondaryButton} type="button" onClick={() => fileInputRef.current?.click()}>
            <Upload size={14} />
            Upload
          </button>
          <button className={styles.secondaryButton} type="button" onClick={handleClearImage} disabled={!imageSrc}>
            <X size={14} />
            Clear
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className={styles.hiddenInput}
        />
        <div className={styles.urlRow}>
          <input
            className={styles.urlInput}
            type="text"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Paste image URL"
          />
          <button className={styles.iconButton} type="button" onClick={handleUrlLoad} disabled={!imageUrl.trim()}>
            <LinkIcon size={14} />
          </button>
        </div>
        <div className={styles.field}>
          <label className={styles.miniLabel}>Image Fit</label>
          <select
            className={styles.select}
            value={imageFit}
            onChange={(e) => setImageFit(e.target.value as 'cover' | 'contain' | 'none')}
          >
            <option value="cover">Cover</option>
            <option value="contain">Contain</option>
            <option value="none">None</option>
          </select>
        </div>
      </div>
    </div>
  );
};

export default ButtonToolPanel;
