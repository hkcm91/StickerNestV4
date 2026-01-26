/**
 * StickerNest v4 - Notion Instructions
 *
 * Step-by-step guide for embedding in Notion.
 */

import React from 'react';

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  step: {
    display: 'flex',
    gap: 12,
    alignItems: 'flex-start',
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: '50%',
    background: 'rgba(139, 92, 246, 0.15)',
    color: '#8b5cf6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 13,
    fontWeight: 600,
    flexShrink: 0,
  },
  stepContent: {
    flex: 1,
    paddingTop: 4,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    marginBottom: 4,
  },
  stepDescription: {
    fontSize: 13,
    color: '#64748b',
    margin: 0,
    lineHeight: 1.5,
  },
  highlight: {
    color: '#94a3b8',
    fontWeight: 500,
  },
  code: {
    display: 'inline',
    padding: '2px 6px',
    background: 'rgba(139, 92, 246, 0.15)',
    borderRadius: 4,
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#8b5cf6',
  },
  tip: {
    marginTop: 16,
    padding: 12,
    background: 'rgba(59, 130, 246, 0.1)',
    border: '1px solid rgba(59, 130, 246, 0.2)',
    borderRadius: 10,
    display: 'flex',
    gap: 10,
    alignItems: 'flex-start',
  },
  tipIcon: {
    fontSize: 16,
    flexShrink: 0,
  },
  tipText: {
    fontSize: 13,
    color: '#94a3b8',
    margin: 0,
    lineHeight: 1.5,
  },
  tipLink: {
    color: '#3b82f6',
    textDecoration: 'none',
    fontWeight: 500,
  },
};

export const NotionInstructions: React.FC = () => {
  return (
    <div style={styles.container}>
      {/* Step 1 */}
      <div style={styles.step}>
        <div style={styles.stepNumber}>1</div>
        <div style={styles.stepContent}>
          <h4 style={styles.stepTitle}>Copy the embed URL</h4>
          <p style={styles.stepDescription}>
            Click the <span style={styles.highlight}>"URL Only"</span> tab above
            and copy the URL.
          </p>
        </div>
      </div>

      {/* Step 2 */}
      <div style={styles.step}>
        <div style={styles.stepNumber}>2</div>
        <div style={styles.stepContent}>
          <h4 style={styles.stepTitle}>Open Notion</h4>
          <p style={styles.stepDescription}>
            Go to the page where you want to add the widget.
            Type <span style={styles.code}>/embed</span> and press Enter.
          </p>
        </div>
      </div>

      {/* Step 3 */}
      <div style={styles.step}>
        <div style={styles.stepNumber}>3</div>
        <div style={styles.stepContent}>
          <h4 style={styles.stepTitle}>Paste and embed</h4>
          <p style={styles.stepDescription}>
            Paste the URL in the embed link field,
            then click <span style={styles.highlight}>"Embed link"</span>.
          </p>
        </div>
      </div>

      {/* Step 4 */}
      <div style={styles.step}>
        <div style={styles.stepNumber}>4</div>
        <div style={styles.stepContent}>
          <h4 style={styles.stepTitle}>Resize if needed</h4>
          <p style={styles.stepDescription}>
            Drag the corners of the embed to adjust its size.
            Full-width works best for most widgets.
          </p>
        </div>
      </div>

      {/* Pro Tip */}
      <div style={styles.tip}>
        <span style={styles.tipIcon}>💡</span>
        <p style={styles.tipText}>
          <strong>Pro tip:</strong> For a cleaner look, you can use
          Notion's column layout to place widgets side by side.{' '}
          <a
            href="https://docs.stickernest.com/notion-guide"
            target="_blank"
            rel="noopener noreferrer"
            style={styles.tipLink}
          >
            See full guide →
          </a>
        </p>
      </div>
    </div>
  );
};

export default NotionInstructions;
