/**
 * StickerNest - Widget Lab V2 Page
 *
 * Page wrapper that provides the RuntimeContext for WidgetLabV2.
 */

import React, { useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RuntimeContext } from '../runtime/RuntimeContext';
import { WidgetLabV2 } from '../widget-lab/WidgetLabV2';
import { useAuth } from '../contexts/AuthContext';
import { useCanvasManager } from '../services/canvasManager';

export const WidgetLabV2Page: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const userId = user?.id || 'lab-user';
  const { currentCanvasId } = useCanvasManager(userId);

  // Use the same active canvas as the main app (or explicit query override)
  const canvasFromQuery = searchParams.get('canvasId');
  const canvasFromStorage =
    typeof window !== 'undefined'
      ? localStorage.getItem('stickernest-active-canvas')
      : null;
  const activeCanvasId = canvasFromQuery || currentCanvasId || canvasFromStorage || 'canvas-1';

  const runtime = useMemo(() => new RuntimeContext(userId, activeCanvasId), [userId, activeCanvasId]);

  useEffect(() => {
    return () => {
      runtime.destroy();
    };
  }, [runtime]);

  const handleSwitchToCanvas = () => {
    navigate(`/canvas/${activeCanvasId}`);
  };

  return (
    <WidgetLabV2
      runtime={runtime}
      onSwitchToCanvas={handleSwitchToCanvas}
      initialCanvasId={activeCanvasId}
    />
  );
};

export default WidgetLabV2Page;
