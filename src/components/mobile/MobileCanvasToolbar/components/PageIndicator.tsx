/**
 * StickerNest v3 - Page Indicator
 *
 * Dot indicator showing current page in the swipeable toolbar.
 */

import React from 'react';
import styles from './PageIndicator.module.css';

export interface PageIndicatorProps {
  pageCount: number;
  currentPage: number;
  onPageSelect?: (page: number) => void;
}

export const PageIndicator: React.FC<PageIndicatorProps> = ({
  pageCount,
  currentPage,
  onPageSelect,
}) => {
  return (
    <div className={styles.container}>
      {Array.from({ length: pageCount }, (_, index) => (
        <button
          key={index}
          className={`${styles.dot} ${index === currentPage ? styles.active : ''}`}
          onClick={() => onPageSelect?.(index)}
          aria-label={`Go to page ${index + 1}`}
          aria-current={index === currentPage ? 'page' : undefined}
        />
      ))}
    </div>
  );
};

export default PageIndicator;
