/**
 * StickerNest v4 - Marketplace Layout
 *
 * Wrapper component providing consistent header/footer
 * for all marketplace pages.
 */

import React from 'react';
import { MarketplaceHeader } from './MarketplaceHeader';
import { MarketplaceFooter } from './MarketplaceFooter';

interface MarketplaceLayoutProps {
  children: React.ReactNode;
  /** Hide header (for embed/demo pages) */
  hideHeader?: boolean;
  /** Hide footer (for embed/demo pages) */
  hideFooter?: boolean;
  /** Use minimal header (demo pages) */
  minimalHeader?: boolean;
  /** Additional class for main content */
  className?: string;
  /** Full-width content (no max-width constraint) */
  fullWidth?: boolean;
}

const styles: Record<string, React.CSSProperties> = {
  layout: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background: '#0a0a0f',
    color: '#fff',
  },
  main: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 1200,
    margin: '0 auto',
    padding: '24px 16px',
  },
  contentFullWidth: {
    flex: 1,
    width: '100%',
    padding: 0,
  },
};

export const MarketplaceLayout: React.FC<MarketplaceLayoutProps> = ({
  children,
  hideHeader = false,
  hideFooter = false,
  minimalHeader = false,
  className = '',
  fullWidth = false,
}) => {
  return (
    <div style={styles.layout}>
      {!hideHeader && <MarketplaceHeader minimal={minimalHeader} />}

      <main style={styles.main}>
        <div
          className={className}
          style={fullWidth ? styles.contentFullWidth : styles.content}
        >
          {children}
        </div>
      </main>

      {!hideFooter && <MarketplaceFooter />}
    </div>
  );
};

export default MarketplaceLayout;
