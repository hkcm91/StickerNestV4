import React, { useCallback, useMemo, useState } from 'react';
import type { CanvasButtonEntity } from '../../../types/canvasEntity';

interface ButtonEntityRendererProps {
  entity: CanvasButtonEntity;
  isEditing?: boolean;
}

export function ButtonEntityRenderer({
  entity,
  isEditing = false,
}: ButtonEntityRendererProps) {
  const href = entity.href?.trim() || '';
  const hasLink = Boolean(href);
  const isDisabled = Boolean(entity.disabled);
  const openInNewTab = entity.openInNewTab ?? true;
  const canInteract = !isEditing && !isDisabled;
  const allowLink = canInteract && hasLink;
  const relValue = entity.rel?.trim() || (openInNewTab ? 'noopener noreferrer' : undefined);

  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);

  const handleClick = useCallback((event: React.MouseEvent) => {
    if (!allowLink) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    event.stopPropagation();
  }, [allowLink]);

  const handleMouseEnter = useCallback(() => {
    if (canInteract) {
      setIsHovered(true);
    }
  }, [canInteract]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    setIsPressed(false);
  }, []);

  const handleMouseDown = useCallback(() => {
    if (canInteract) {
      setIsPressed(true);
    }
  }, [canInteract]);

  const handleMouseUp = useCallback(() => {
    setIsPressed(false);
  }, []);

  const justifyContent = useMemo(() => {
    const alignment = entity.textAlign || 'center';
    switch (alignment) {
      case 'left':
        return 'flex-start';
      case 'right':
        return 'flex-end';
      default:
        return 'center';
    }
  }, [entity.textAlign]);

  const buttonStyle = useMemo((): React.CSSProperties => {
    const baseBackgroundColor = entity.backgroundColor || '#8b5cf6';
    const baseTextColor = entity.textColor || '#ffffff';
    const baseBorderColor = entity.borderColor || baseBackgroundColor;
    const hoverBackgroundColor = entity.hoverBackgroundColor || baseBackgroundColor;
    const hoverTextColor = entity.hoverTextColor || baseTextColor;
    const hoverBorderColor = entity.hoverBorderColor || baseBorderColor;
    const activeBackgroundColor = entity.activeBackgroundColor || hoverBackgroundColor;
    const activeTextColor = entity.activeTextColor || hoverTextColor;
    const activeBorderColor = entity.activeBorderColor || hoverBorderColor;
    const useActive = canInteract && isPressed;
    const useHover = canInteract && isHovered && !useActive;
    const backgroundColor = useActive
      ? activeBackgroundColor
      : useHover
        ? hoverBackgroundColor
        : baseBackgroundColor;
    const textColor = useActive
      ? activeTextColor
      : useHover
        ? hoverTextColor
        : baseTextColor;
    const borderColor = useActive
      ? activeBorderColor
      : useHover
        ? hoverBorderColor
        : baseBorderColor;
    const borderWidth = Number.isFinite(entity.borderWidth) ? entity.borderWidth : 0;
    const borderRadius = Number.isFinite(entity.borderRadius) ? entity.borderRadius : 10;
    const fontFamily = entity.fontFamily || 'Inter, system-ui, sans-serif';
    const fontSize = Number.isFinite(entity.fontSize) ? entity.fontSize : 16;
    const fontWeight = entity.fontWeight || 600;
    const letterSpacing = Number.isFinite(entity.letterSpacing) ? entity.letterSpacing : 0;
    const paddingX = Number.isFinite(entity.paddingX) ? entity.paddingX : 16;
    const paddingY = Number.isFinite(entity.paddingY) ? entity.paddingY : 10;

    const imageFit = entity.imageFit === 'none' ? 'auto' : (entity.imageFit || 'cover');
    const backgroundStyles: React.CSSProperties = entity.imageSrc
      ? {
          backgroundImage: `url(${entity.imageSrc})`,
          backgroundSize: imageFit,
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }
      : {};

    return {
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent,
      padding: `${paddingY}px ${paddingX}px`,
      backgroundColor,
      border: `${borderWidth}px solid ${borderColor}`,
      borderRadius,
      color: textColor,
      fontFamily,
      fontSize,
      fontWeight,
      letterSpacing,
      textAlign: entity.textAlign || 'center',
      textTransform: entity.textTransform || 'none',
      textDecoration: entity.textDecoration || 'none',
      lineHeight: 1.1,
      wordBreak: 'break-word',
      cursor: isDisabled ? 'not-allowed' : allowLink ? 'pointer' : 'default',
      userSelect: 'none',
      boxSizing: 'border-box',
      opacity: isDisabled ? 0.6 : 1,
      boxShadow: entity.shadow
        ? `${entity.shadow.offsetX}px ${entity.shadow.offsetY}px ${entity.shadow.blur}px ${entity.shadow.color}`
        : undefined,
      ...backgroundStyles,
    };
  }, [
    entity.backgroundColor,
    entity.activeBackgroundColor,
    entity.activeBorderColor,
    entity.activeTextColor,
    entity.borderColor,
    entity.borderRadius,
    entity.borderWidth,
    entity.fontFamily,
    entity.fontSize,
    entity.fontWeight,
    entity.letterSpacing,
    entity.imageFit,
    entity.imageSrc,
    entity.paddingX,
    entity.paddingY,
    entity.textAlign,
    entity.textDecoration,
    entity.textColor,
    entity.textTransform,
    entity.hoverBackgroundColor,
    entity.hoverBorderColor,
    entity.hoverTextColor,
    entity.shadow,
    allowLink,
    canInteract,
    isHovered,
    isPressed,
    isEditing,
    isDisabled,
    justifyContent,
  ]);

  const Element: React.ElementType = allowLink ? 'a' : 'button';

  return (
    <Element
      {...(allowLink
        ? {
            href,
            target: openInNewTab ? '_blank' : undefined,
            rel: relValue,
          }
        : { type: 'button' })}
      style={buttonStyle}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      aria-label={entity.ariaLabel || entity.label}
      aria-disabled={isDisabled || undefined}
      tabIndex={isEditing || isDisabled ? -1 : 0}
      title={hasLink ? href : entity.label}
      disabled={isDisabled}
    >
      {entity.label || 'Button'}
    </Element>
  );
}

export default ButtonEntityRenderer;
