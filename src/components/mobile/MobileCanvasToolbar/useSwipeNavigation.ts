/**
 * StickerNest v3 - Swipe Navigation Hook
 *
 * Handles horizontal swipe gestures for page navigation in mobile toolbar.
 * Designed to not conflict with canvas pan gestures.
 */

import { useState, useRef, useCallback, useMemo } from 'react';

export interface SwipeNavigationOptions {
  pageCount: number;
  initialPage?: number;
  threshold?: number;
  velocityThreshold?: number;
  snapDuration?: number;
}

export interface SwipeNavigationResult {
  currentPage: number;
  offset: number;
  isDragging: boolean;
  handlers: {
    onTouchStart: (e: React.TouchEvent) => void;
    onTouchMove: (e: React.TouchEvent) => void;
    onTouchEnd: (e: React.TouchEvent) => void;
  };
  goToPage: (page: number) => void;
  nextPage: () => void;
  prevPage: () => void;
}

export function useSwipeNavigation({
  pageCount,
  initialPage = 0,
  threshold = 50,
  velocityThreshold = 0.3,
  snapDuration = 200,
}: SwipeNavigationOptions): SwipeNavigationResult {
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [offset, setOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const containerWidthRef = useRef(0);

  const goToPage = useCallback((page: number) => {
    const clampedPage = Math.max(0, Math.min(page, pageCount - 1));
    setCurrentPage(clampedPage);
    setOffset(0);
  }, [pageCount]);

  const nextPage = useCallback(() => {
    goToPage(currentPage + 1);
  }, [currentPage, goToPage]);

  const prevPage = useCallback(() => {
    goToPage(currentPage - 1);
  }, [currentPage, goToPage]);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    };

    // Get container width from the target element
    const target = e.currentTarget as HTMLElement;
    containerWidthRef.current = target.offsetWidth;

    setIsDragging(true);
  }, []);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current) return;

    const touch = e.touches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;

    // If vertical movement is greater, let the gesture pass through
    if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 10) {
      touchStartRef.current = null;
      setIsDragging(false);
      setOffset(0);
      return;
    }

    // Prevent default to stop page scrolling during horizontal swipe
    if (Math.abs(deltaX) > 10) {
      e.preventDefault();
    }

    // Add resistance at edges
    let newOffset = deltaX;
    if (currentPage === 0 && deltaX > 0) {
      newOffset = deltaX * 0.3; // Resistance on left edge
    } else if (currentPage === pageCount - 1 && deltaX < 0) {
      newOffset = deltaX * 0.3; // Resistance on right edge
    }

    setOffset(newOffset);
  }, [currentPage, pageCount]);

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current) {
      setIsDragging(false);
      return;
    }

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaTime = Date.now() - touchStartRef.current.time;
    const velocity = Math.abs(deltaX) / deltaTime;

    // Determine if we should change page
    const shouldChangePage = Math.abs(deltaX) > threshold || velocity > velocityThreshold;

    if (shouldChangePage) {
      if (deltaX > 0 && currentPage > 0) {
        setCurrentPage(currentPage - 1);
      } else if (deltaX < 0 && currentPage < pageCount - 1) {
        setCurrentPage(currentPage + 1);
      }
    }

    // Reset state
    touchStartRef.current = null;
    setOffset(0);
    setIsDragging(false);
  }, [currentPage, pageCount, threshold, velocityThreshold]);

  const handlers = useMemo(() => ({
    onTouchStart,
    onTouchMove,
    onTouchEnd,
  }), [onTouchStart, onTouchMove, onTouchEnd]);

  return {
    currentPage,
    offset,
    isDragging,
    handlers,
    goToPage,
    nextPage,
    prevPage,
  };
}
