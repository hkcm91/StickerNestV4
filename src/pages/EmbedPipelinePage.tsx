/**
 * StickerNest v4 - Embed Pipeline Page
 * Minimal view for embedding pipeline products in iframes
 *
 * Query params:
 * - token: Embed token for private pipelines
 * - theme: 'dark' | 'light' | 'system' (default: from product settings)
 * - branding: 'show' | 'hide' (default: from product settings)
 * - session: Session ID to restore
 *
 * Route: /embed/pipeline/:slug
 */

import React, { useEffect, useMemo, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { EmbeddablePipeline } from '../components/PipelineEmbed';
import type { PipelineProduct } from '../types/pipelineProduct';

const EmbedPipelinePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();

  // Parse query params
  const token = searchParams.get('token') || undefined;
  const theme = (searchParams.get('theme') as 'dark' | 'light' | 'system') || undefined;
  const showBranding = searchParams.get('branding') !== 'hide';
  const sessionId = searchParams.get('session') || undefined;

  // Notify parent window when ready (for iframe communication)
  const handleReady = useCallback((product: PipelineProduct) => {
    window.parent.postMessage({
      type: 'stickernest:pipeline:ready',
      payload: {
        productId: product.id,
        slug: product.slug,
        name: product.name,
      },
    }, '*');
  }, []);

  // Notify parent window of state changes
  const handleStateChange = useCallback((widgetStates: Record<string, Record<string, unknown>>) => {
    window.parent.postMessage({
      type: 'stickernest:pipeline:state-change',
      payload: { widgetStates },
    }, '*');
  }, []);

  // Notify parent window of interactions
  const handleInteraction = useCallback((widgetId: string, action: string) => {
    window.parent.postMessage({
      type: 'stickernest:pipeline:interaction',
      payload: { widgetId, action },
    }, '*');
  }, []);

  // Notify parent window when purchase is required
  const handlePurchaseRequired = useCallback((product: PipelineProduct) => {
    window.parent.postMessage({
      type: 'stickernest:pipeline:purchase-required',
      payload: {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        price: product.oneTimePrice,
        isFree: product.isFree,
      },
    }, '*');
  }, []);

  // Handle errors
  const handleError = useCallback((error: string) => {
    window.parent.postMessage({
      type: 'stickernest:pipeline:error',
      payload: { error },
    }, '*');
  }, []);

  // Listen for messages from parent window
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'stickernest:pipeline:command') {
        // Handle commands from parent window
        // e.g., save state, navigate, etc.
        console.log('[EmbedPipeline] Received command:', event.data.payload);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Container styles for full viewport
  const containerStyles: React.CSSProperties = useMemo(() => ({
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'auto',
    margin: 0,
    padding: 0,
  }), []);

  // Error state for missing slug
  if (!slug) {
    return (
      <div style={{
        ...containerStyles,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#1a1a1a',
        color: '#fff',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            fontSize: 48,
            marginBottom: 16,
            opacity: 0.5,
          }}>
            [ ]
          </div>
          <div style={{ fontSize: 18, marginBottom: 8 }}>
            Pipeline not found
          </div>
          <div style={{ fontSize: 14, opacity: 0.7 }}>
            Invalid embed URL
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyles}>
      <EmbeddablePipeline
        pipelineSlug={slug}
        token={token}
        theme={theme}
        showBranding={showBranding}
        sessionId={sessionId}
        onReady={handleReady}
        onStateChange={handleStateChange}
        onInteraction={handleInteraction}
        onPurchaseRequired={handlePurchaseRequired}
        onError={handleError}
        style={{
          width: '100%',
          height: '100%',
          minHeight: '100vh',
        }}
      />
    </div>
  );
};

export default EmbedPipelinePage;
