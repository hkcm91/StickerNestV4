/**
 * StickerNest v4 - Marketplace Footer
 *
 * Minimal footer with links, legal, and social.
 */

import React from 'react';
import { Link } from 'react-router-dom';

const styles: Record<string, React.CSSProperties> = {
  footer: {
    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(10, 10, 15, 0.95)',
    padding: '48px 16px 24px',
  },
  container: {
    maxWidth: 1200,
    margin: '0 auto',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: 32,
    marginBottom: 48,
  },
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  columnTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 600,
    marginBottom: 4,
  },
  link: {
    color: '#64748b',
    textDecoration: 'none',
    fontSize: 14,
    transition: 'color 0.2s',
  },
  bottom: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingTop: 24,
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: '#fff',
    textDecoration: 'none',
    fontWeight: 600,
  },
  logoIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 12,
  },
  copyright: {
    color: '#475569',
    fontSize: 13,
  },
  social: {
    display: 'flex',
    gap: 16,
  },
  socialLink: {
    color: '#64748b',
    textDecoration: 'none',
    fontSize: 14,
    transition: 'color 0.2s',
  },
};

export const MarketplaceFooter: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer style={styles.footer}>
      <div style={styles.container}>
        {/* Links Grid */}
        <div style={styles.grid}>
          {/* Product */}
          <div style={styles.column}>
            <span style={styles.columnTitle}>Product</span>
            <Link to="/store/browse" style={styles.link}>
              Browse Widgets
            </Link>
            <Link to="/store/category/productivity" style={styles.link}>
              Productivity
            </Link>
            <Link to="/store/category/data-viz" style={styles.link}>
              Data Visualization
            </Link>
            <Link to="/store/category/interactive" style={styles.link}>
              Interactive
            </Link>
          </div>

          {/* Resources */}
          <div style={styles.column}>
            <span style={styles.columnTitle}>Resources</span>
            <a
              href="https://docs.stickernest.com"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.link}
            >
              Documentation
            </a>
            <a
              href="https://docs.stickernest.com/notion-guide"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.link}
            >
              Notion Guide
            </a>
            <a
              href="https://docs.stickernest.com/embed"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.link}
            >
              Embed API
            </a>
          </div>

          {/* Company */}
          <div style={styles.column}>
            <span style={styles.columnTitle}>Company</span>
            <a
              href="https://stickernest.com/about"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.link}
            >
              About
            </a>
            <a
              href="https://stickernest.com/blog"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.link}
            >
              Blog
            </a>
            <a
              href="mailto:support@stickernest.com"
              style={styles.link}
            >
              Contact
            </a>
          </div>

          {/* Legal */}
          <div style={styles.column}>
            <span style={styles.columnTitle}>Legal</span>
            <Link to="/privacy" style={styles.link}>
              Privacy Policy
            </Link>
            <Link to="/terms" style={styles.link}>
              Terms of Service
            </Link>
          </div>
        </div>

        {/* Bottom Bar */}
        <div style={styles.bottom}>
          <Link to="/store" style={styles.logo}>
            <div style={styles.logoIcon}>🎨</div>
            <span>StickerNest</span>
          </Link>

          <span style={styles.copyright}>
            © {currentYear} StickerNest. All rights reserved.
          </span>

          <div style={styles.social}>
            <a
              href="https://twitter.com/stickernest"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.socialLink}
            >
              Twitter
            </a>
            <a
              href="https://github.com/stickernest"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.socialLink}
            >
              GitHub
            </a>
            <a
              href="https://discord.gg/stickernest"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.socialLink}
            >
              Discord
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default MarketplaceFooter;
