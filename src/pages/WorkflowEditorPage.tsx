/**
 * StickerNest v2 - Workflow Editor Page
 *
 * Standalone page for the visual workflow/automation editor.
 * Accessible at /workflows or /canvas/:canvasId/workflows
 */

import React, { useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { WorkflowEditor } from '../components/workflow';
import { useWorkflowStore } from '../state/useWorkflowStore';

export const WorkflowEditorPage: React.FC = () => {
  const { canvasId, workflowId: urlWorkflowId } = useParams<{ canvasId?: string; workflowId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Support both URL param and query string for workflow ID
  const workflowId = urlWorkflowId || searchParams.get('workflowId');
  const loadWorkflow = useWorkflowStore((s) => s.loadWorkflow);
  const savedWorkflows = useWorkflowStore((s) => s.savedWorkflows);

  // Load workflow if ID provided
  useEffect(() => {
    if (workflowId) {
      // TODO: Load from database
      const saved = savedWorkflows.find((w) => w.id === workflowId);
      if (saved) {
        // Would load full workflow from storage
        console.log('[WorkflowEditorPage] Loading workflow:', workflowId);
      }
    }
  }, [workflowId, savedWorkflows, loadWorkflow]);

  const handleClose = () => {
    if (canvasId) {
      navigate(`/canvas/${canvasId}`);
    } else {
      navigate(-1);
    }
  };

  const handleSave = () => {
    console.log('[WorkflowEditorPage] Workflow saved');
    // TODO: Save to database
  };

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <WorkflowEditor
        workflowId={workflowId || undefined}
        canvasId={canvasId}
        onSave={handleSave}
        onClose={handleClose}
      />
    </div>
  );
};

export default WorkflowEditorPage;
