/**
 * StickerNest - Widget Lab V2 Page
 *
 * Page wrapper that provides the RuntimeContext for WidgetLabV2.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RuntimeContext } from '../runtime/RuntimeContext';
import { WidgetLabV2 } from '../widget-lab/WidgetLabV2';
import { useAuth } from '../contexts/AuthContext';

export const WidgetLabV2Page: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?.id || 'lab-user';

  // Create runtime for the lab canvas
  const [runtime] = useState(() => new RuntimeContext(userId, 'widget-lab-v2'));

  const handleSwitchToCanvas = () => {
    navigate('/app');
  };

  return (
    <WidgetLabV2
      runtime={runtime}
      onSwitchToCanvas={handleSwitchToCanvas}
    />
  );
};

export default WidgetLabV2Page;
