/**
 * useAIEngagement
 *
 * Manages AI Engagement System state for proactive AI suggestions,
 * experiment handling, wizard completion, and test widget creation.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import type {
  WidgetLabSession,
  PlannedNode,
  LogEntry,
} from '../../types/widgetLabExtended';
import {
  generateTimelineEventId,
  createPlannedNode,
} from '../../types/widgetLabExtended';
import type { Pipeline } from '../../types/domain';
import type { PipelineSuggestion } from '../../ai/PipelineExplainerService';
import { getWidgetPipelineAI } from '../../ai/WidgetPipelineAI';
import { useToast } from '../../shared-ui';
import type { TryThisExperiment, WizardResult } from '../components/ai-engagement';

export interface UseAIEngagementOptions {
  session: WidgetLabSession;
  setSession: (
    updater: WidgetLabSession | ((prev: WidgetLabSession) => WidgetLabSession),
    description?: string
  ) => void;
  activePipeline: Pipeline | null;
  pipelineActivity: Map<string, number>;
  addLog: (entry: LogEntry) => void;
}

export interface UseAIEngagementReturn {
  // Activity tracking
  isUserActive: boolean;
  hasSuccessfulPipeline: boolean;
  recentError: string | undefined;
  setRecentError: React.Dispatch<React.SetStateAction<string | undefined>>;
  markUserActive: () => void;

  // Experiment handlers
  handleRunExperiment: (experiment: TryThisExperiment) => Promise<void>;
  handleBuildFromWizard: (result: WizardResult) => Promise<void>;
  handleAddTestWidget: (type: string) => void;

  // Blueprint handlers
  handleApplyBlueprint: (suggestion: PipelineSuggestion) => Promise<void>;
  handleSuggestWidget: (
    prompt: string,
    ports?: { inputs?: any[]; outputs?: any[] }
  ) => void;
}

export function useAIEngagement(options: UseAIEngagementOptions): UseAIEngagementReturn {
  const { session, setSession, activePipeline, pipelineActivity, addLog } = options;
  const toast = useToast();

  // AI Engagement System state
  const [isUserActive, setIsUserActive] = useState(false);
  const [hasSuccessfulPipeline, setHasSuccessfulPipeline] = useState(false);
  const [recentError, setRecentError] = useState<string | undefined>(undefined);
  const userActivityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Track user activity for proactive AI suggestions
  const markUserActive = useCallback(() => {
    setIsUserActive(true);
    if (userActivityTimeoutRef.current) {
      clearTimeout(userActivityTimeoutRef.current);
    }
    userActivityTimeoutRef.current = setTimeout(() => {
      setIsUserActive(false);
    }, 3000); // Consider inactive after 3 seconds of no activity
  }, []);

  // Track when pipelines run successfully
  useEffect(() => {
    if (pipelineActivity.size > 0 && !hasSuccessfulPipeline) {
      setHasSuccessfulPipeline(true);
    }
  }, [pipelineActivity, hasSuccessfulPipeline]);

  // Clear recent error after a delay
  useEffect(() => {
    if (recentError) {
      const timer = setTimeout(() => setRecentError(undefined), 10000);
      return () => clearTimeout(timer);
    }
  }, [recentError]);

  // Handle "Try This" experiment selection
  const handleRunExperiment = useCallback(
    async (experiment: TryThisExperiment) => {
      markUserActive();

      // Map experiment IDs to widget generation prompts
      const experimentPrompts: Record<string, string> = {
        'click-counter':
          'A button that shows a counter. Each click increases the count by 1.',
        'color-display':
          'A color picker that outputs the selected color to a display widget showing the hex code.',
        'simple-timer':
          'A countdown timer widget that counts down from 10 seconds with a visual display.',
        'hello-world': 'A button that when clicked shows "Hello World!" in a text display.',
        'button-timer-combo':
          'A start/stop button connected to a countdown timer. Button toggles the timer on/off.',
        'color-mixer':
          'Three RGB sliders (Red, Green, Blue) that combine to show a mixed color preview.',
        'progress-bar':
          'A progress bar that animates from 0 to 100% over 5 seconds when triggered.',
        'toggle-theme': 'A toggle switch that outputs "light" or "dark" mode state.',
        'multi-step-form':
          'A 3-step form wizard with Next and Back buttons, showing current step.',
        'data-dashboard': 'A mini dashboard with 3 stat cards showing mock numbers.',
        'notification-system': 'A button that triggers a toast notification message.',
      };

      const prompt = experimentPrompts[experiment.id] || experiment.description;

      // Create a planned node for this experiment
      const node = createPlannedNode(null);
      node.name = experiment.title;
      node.description = prompt;
      node.status = 'described';

      setSession(
        (prev) => {
          const nodes = new Map(prev.plannedNodes.nodes);
          nodes.set(node.id, node);
          return {
            ...prev,
            plannedNodes: {
              ...prev.plannedNodes,
              nodes,
              selectedPlannedId: node.id,
            },
          };
        },
        `Try experiment: ${experiment.title}`
      );

      toast.success(
        `Added "${experiment.title}" to your plan! Click Generate to build it.`
      );
    },
    [markUserActive, setSession, toast]
  );

  // Handle Pipeline Wizard completion
  const handleBuildFromWizard = useCallback(
    async (result: WizardResult) => {
      markUserActive();

      // Create planned nodes for each widget in the wizard result
      const widgetPrompts = result.preview.widgets;

      if (widgetPrompts.length === 0) {
        toast.error('No widgets to create from wizard');
        return;
      }

      // Create a parent planned node for the pipeline
      const parentNode = createPlannedNode(null);
      parentNode.name = 'Wizard Pipeline';
      parentNode.description = result.pipelineDescription;
      parentNode.status = 'described';

      setSession(
        (prev) => {
          const nodes = new Map(prev.plannedNodes.nodes);
          nodes.set(parentNode.id, parentNode);

          // Add child nodes for each widget
          widgetPrompts.forEach((widgetPrompt, index) => {
            const childNode = createPlannedNode(parentNode.id);
            childNode.name = widgetPrompt;
            childNode.description = `Part ${index + 1} of wizard pipeline: ${widgetPrompt}`;
            childNode.status = 'described';
            nodes.set(childNode.id, childNode);
          });

          return {
            ...prev,
            plannedNodes: {
              ...prev.plannedNodes,
              nodes,
              selectedPlannedId: parentNode.id,
            },
          };
        },
        'Build from wizard'
      );

      toast.success(
        `Created wizard pipeline with ${widgetPrompts.length} widgets! Click "Generate All" to build.`
      );
    },
    [markUserActive, setSession, toast]
  );

  // Handle adding a test widget from AI companion
  const handleAddTestWidget = useCallback(
    (type: string) => {
      markUserActive();

      const testWidgets: Record<string, { name: string; prompt: string }> = {
        button: {
          name: 'Test Button',
          prompt: 'A simple clickable button that outputs "clicked" when pressed.',
        },
        timer: {
          name: 'Test Timer',
          prompt: 'A countdown timer from 10 seconds with start/pause controls.',
        },
        display: {
          name: 'Test Display',
          prompt: 'A text display widget that shows any text sent to it.',
        },
        counter: {
          name: 'Test Counter',
          prompt: 'A counter that increments when it receives an input signal.',
        },
      };

      const widget = testWidgets[type] || testWidgets.button;

      const node = createPlannedNode(null);
      node.name = widget.name;
      node.description = widget.prompt;
      node.status = 'described';

      setSession(
        (prev) => {
          const nodes = new Map(prev.plannedNodes.nodes);
          nodes.set(node.id, node);
          return {
            ...prev,
            plannedNodes: {
              ...prev.plannedNodes,
              nodes,
              selectedPlannedId: node.id,
            },
          };
        },
        `Add test widget: ${widget.name}`
      );

      toast.success(`Added "${widget.name}" to plan!`);
    },
    [markUserActive, setSession, toast]
  );

  // Handle applying a blueprint suggestion from the AI Assistant
  const handleApplyBlueprint = useCallback(
    async (suggestion: PipelineSuggestion) => {
      if (!suggestion.blueprint) {
        toast.error('No blueprint available for this suggestion');
        return;
      }

      const blueprint = suggestion.blueprint;

      switch (suggestion.type) {
        case 'add-widget': {
          if (!blueprint.widgetPrompt) {
            toast.error('No widget prompt in blueprint');
            return;
          }

          const existingPlanned = Array.from(session.plannedNodes.nodes.values()).filter(
            (p) => p.parentId === null
          );
          const order = existingPlanned.length;

          const newNode = createPlannedNode(null, suggestion.title, order);
          newNode.description = blueprint.widgetPrompt;
          newNode.status = 'described';

          // Store suggested ports in the node for later use
          if (blueprint.suggestedPorts) {
            (newNode as any).suggestedPorts = blueprint.suggestedPorts;
          }

          setSession(
            (prev) => {
              const nodes = new Map(prev.plannedNodes.nodes);
              nodes.set(newNode.id, newNode);
              return {
                ...prev,
                plannedNodes: {
                  ...prev.plannedNodes,
                  nodes,
                  selectedPlannedId: newNode.id,
                },
                selectedNodeIds: new Set(),
              };
            },
            `Add planned widget: ${suggestion.title}`
          );

          toast.success(`Created planned widget: ${suggestion.title}`, { duration: 3000 });

          addLog({
            id: generateTimelineEventId(),
            timestamp: Date.now(),
            severity: 'info',
            category: 'system',
            message: `AI suggestion applied: Created planned widget "${suggestion.title}"`,
            details: { blueprint },
          });
          break;
        }

        case 'add-connection': {
          if (!activePipeline) {
            toast.error('No active pipeline to add connection to');
            return;
          }

          if (!blueprint.connections || blueprint.connections.length === 0) {
            toast.error('No connection details in blueprint');
            return;
          }

          for (const connDef of blueprint.connections) {
            const fromNode = activePipeline.nodes.find((n) => n.id === connDef.fromNodeId);
            if (!fromNode) {
              toast.error(`Source node not found: ${connDef.fromNodeId}`);
              continue;
            }

            toast.info(
              `Connection suggestion noted: ${connDef.fromPort} → ${connDef.toPort}`
            );
          }
          break;
        }

        case 'modify-widget': {
          if (!blueprint.codeChanges) {
            toast.error('No modification instructions in blueprint');
            return;
          }

          const selectedWidgetId = Array.from(session.selectedNodeIds)[0];
          if (!selectedWidgetId) {
            toast.error('No widget selected to modify');
            return;
          }

          toast.info('Starting widget modification...', { duration: 2000 });

          try {
            const ai = getWidgetPipelineAI();
            const result = await ai.modifyWidget({
              widgetId: selectedWidgetId,
              instructions: blueprint.codeChanges,
              modificationType: 'add-feature',
            });

            if (result.success && result.widget) {
              toast.success(`Widget modified: ${result.widget.manifest.name}`, {
                duration: 3000,
              });

              addLog({
                id: generateTimelineEventId(),
                timestamp: Date.now(),
                severity: 'info',
                category: 'system',
                message: `AI modification applied to widget`,
                details: { draftId: result.widget.id, explanation: result.explanation },
              });
            } else {
              toast.error(result.errors?.join(', ') || 'Modification failed');
            }
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Modification failed');
          }
          break;
        }

        case 'restructure': {
          toast.info('Restructure suggestions require manual implementation');
          break;
        }

        default:
          toast.error(`Unknown suggestion type: ${suggestion.type}`);
      }
    },
    [activePipeline, session.plannedNodes.nodes, session.selectedNodeIds, setSession, toast, addLog]
  );

  // Handle AI suggestion to add a new widget
  const handleSuggestWidget = useCallback(
    (prompt: string, ports?: { inputs?: any[]; outputs?: any[] }) => {
      const existingPlanned = Array.from(session.plannedNodes.nodes.values()).filter(
        (p) => p.parentId === null
      );
      const order = existingPlanned.length;

      // Create a name from the prompt (first few words)
      const name = prompt.split(' ').slice(0, 4).join(' ').substring(0, 30);

      const newNode = createPlannedNode(null, name || 'AI Suggested Widget', order);
      newNode.description = prompt;
      newNode.status = 'described';

      // Store suggested ports for generation
      if (ports) {
        (newNode as any).suggestedPorts = ports;
      }

      setSession(
        (prev) => {
          const nodes = new Map(prev.plannedNodes.nodes);
          nodes.set(newNode.id, newNode);
          return {
            ...prev,
            plannedNodes: {
              ...prev.plannedNodes,
              nodes,
              selectedPlannedId: newNode.id,
            },
            selectedNodeIds: new Set(),
          };
        },
        `AI suggested widget: ${name}`
      );

      toast.success(`Created planned widget from AI suggestion`, { duration: 3000 });
    },
    [session.plannedNodes.nodes, setSession, toast]
  );

  return {
    // Activity tracking
    isUserActive,
    hasSuccessfulPipeline,
    recentError,
    setRecentError,
    markUserActive,

    // Experiment handlers
    handleRunExperiment,
    handleBuildFromWizard,
    handleAddTestWidget,

    // Blueprint handlers
    handleApplyBlueprint,
    handleSuggestWidget,
  };
}
