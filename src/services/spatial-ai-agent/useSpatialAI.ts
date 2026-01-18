/**
 * Spatial AI Agent React Hooks
 * ============================
 * Hooks for AI-assisted VR interactions
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getSpatialAIAgent,
  type SpatialContext,
  type VoiceCommand,
  type AIResponse,
  type AIAction,
  type AIEvent,
  type SpatialEntity,
  type Vector3,
} from './SpatialAIAgent';

/**
 * Main hook for spatial AI assistant
 */
export function useSpatialAI() {
  const [isListening, setIsListening] = useState(false);
  const [lastCommand, setLastCommand] = useState<VoiceCommand | null>(null);
  const [lastResponse, setLastResponse] = useState<AIResponse | null>(null);
  const [context, setContext] = useState<SpatialContext | null>(null);

  const agent = useMemo(() => getSpatialAIAgent(), []);

  useEffect(() => {
    const handleVoiceStarted = () => setIsListening(true);
    const handleVoiceEnded = () => setIsListening(false);

    const handleCommand = (event: AIEvent) => {
      if (event.command) setLastCommand(event.command);
    };

    const handleResponse = (event: AIEvent) => {
      if (event.response) setLastResponse(event.response);
    };

    const handleContext = (event: AIEvent) => {
      if (event.context) setContext(event.context);
    };

    agent.on('voiceStarted', handleVoiceStarted);
    agent.on('voiceEnded', handleVoiceEnded);
    agent.on('commandRecognized', handleCommand);
    agent.on('responseGenerated', handleResponse);
    agent.on('contextUpdated', handleContext);

    // Get initial context
    setContext(agent.getContext());

    return () => {
      agent.off('voiceStarted', handleVoiceStarted);
      agent.off('voiceEnded', handleVoiceEnded);
      agent.off('commandRecognized', handleCommand);
      agent.off('responseGenerated', handleResponse);
      agent.off('contextUpdated', handleContext);
    };
  }, [agent]);

  const startListening = useCallback(() => {
    agent.startListening();
  }, [agent]);

  const stopListening = useCallback(() => {
    agent.stopListening();
  }, [agent]);

  const speak = useCallback((text: string) => {
    agent.speak(text);
  }, [agent]);

  const processCommand = useCallback(async (transcript: string) => {
    const command: VoiceCommand = {
      transcript,
      confidence: 1.0,
      intent: 'unknown',
      entities: [],
      timestamp: Date.now(),
    };
    return agent.processCommand(command);
  }, [agent]);

  const processGesture = useCallback(async (gestureName: string) => {
    return agent.handleGesture(gestureName);
  }, [agent]);

  return {
    // State
    isListening,
    lastCommand,
    lastResponse,
    context,

    // Actions
    startListening,
    stopListening,
    speak,
    processCommand,
    processGesture,
  };
}

/**
 * Hook for voice control
 */
export function useVoiceControl() {
  const { isListening, lastCommand, startListening, stopListening, speak } = useSpatialAI();
  const [commandHistory, setCommandHistory] = useState<VoiceCommand[]>([]);

  useEffect(() => {
    if (lastCommand) {
      setCommandHistory(prev => [...prev.slice(-19), lastCommand]);
    }
  }, [lastCommand]);

  const toggle = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const clearHistory = useCallback(() => {
    setCommandHistory([]);
  }, []);

  return {
    isListening,
    lastCommand,
    commandHistory,
    toggle,
    startListening,
    stopListening,
    speak,
    clearHistory,
  };
}

/**
 * Hook for AI context management
 */
export function useAIContext() {
  const agent = useMemo(() => getSpatialAIAgent(), []);

  const updateUserPosition = useCallback((position: Vector3, forward: Vector3) => {
    agent.setUserPosition(position, forward);
  }, [agent]);

  const setFocusedEntity = useCallback((entity: SpatialEntity | null) => {
    agent.setFocusedEntity(entity);
  }, [agent]);

  const setNearbyEntities = useCallback((entities: SpatialEntity[]) => {
    agent.setNearbyEntities(entities);
  }, [agent]);

  const updateContext = useCallback((partial: Partial<SpatialContext>) => {
    agent.updateContext(partial);
  }, [agent]);

  const getContext = useCallback(() => {
    return agent.getContext();
  }, [agent]);

  return {
    updateUserPosition,
    setFocusedEntity,
    setNearbyEntities,
    updateContext,
    getContext,
  };
}

/**
 * Hook for AI action handling
 */
export function useAIActions(onAction?: (action: AIAction) => void) {
  const [pendingActions, setPendingActions] = useState<AIAction[]>([]);
  const [executedActions, setExecutedActions] = useState<AIAction[]>([]);
  const { lastResponse } = useSpatialAI();

  useEffect(() => {
    if (lastResponse?.actions.length) {
      setPendingActions(lastResponse.actions);
    }
  }, [lastResponse]);

  const executeAction = useCallback((action: AIAction) => {
    if (onAction) {
      onAction(action);
    }
    setExecutedActions(prev => [...prev, action]);
    setPendingActions(prev => prev.filter(a => a.id !== action.id));
  }, [onAction]);

  const executeAll = useCallback(() => {
    pendingActions.forEach(action => {
      if (onAction) {
        onAction(action);
      }
      setExecutedActions(prev => [...prev, action]);
    });
    setPendingActions([]);
  }, [pendingActions, onAction]);

  const clearPending = useCallback(() => {
    setPendingActions([]);
  }, []);

  return {
    pendingActions,
    executedActions,
    executeAction,
    executeAll,
    clearPending,
  };
}

/**
 * Hook for gesture-based AI interaction
 */
export function useGestureAI() {
  const [lastGestureIntent, setLastGestureIntent] = useState<{
    gesture: string;
    intent: string;
    timestamp: number;
  } | null>(null);

  const agent = useMemo(() => getSpatialAIAgent(), []);

  const recognizeGesture = useCallback(async (gestureName: string) => {
    const intent = agent.processGesture(gestureName);
    if (intent) {
      setLastGestureIntent({
        gesture: intent.gesture,
        intent: intent.intent,
        timestamp: Date.now(),
      });
    }
    return agent.handleGesture(gestureName);
  }, [agent]);

  return {
    lastGestureIntent,
    recognizeGesture,
  };
}

/**
 * Hook for AI confirmation flows
 */
export function useAIConfirmation() {
  const [hasPending, setHasPending] = useState(false);
  const agent = useMemo(() => getSpatialAIAgent(), []);

  const requestConfirmation = useCallback((actions: AIAction[]) => {
    agent.requestConfirmation(actions);
    setHasPending(true);
  }, [agent]);

  const confirm = useCallback(() => {
    const actions = agent.confirm();
    setHasPending(false);
    return actions;
  }, [agent]);

  const cancel = useCallback(() => {
    agent.cancel();
    setHasPending(false);
  }, [agent]);

  return {
    hasPending,
    requestConfirmation,
    confirm,
    cancel,
  };
}
