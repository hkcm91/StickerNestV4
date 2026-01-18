/**
 * Spatial AI Agent
 * ================
 * AI-assisted VR interactions with voice, gestures, and spatial understanding
 */

// ============================================================================
// Types
// ============================================================================

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface SpatialEntity {
  id: string;
  type: 'widget' | 'decoration' | 'surface' | 'user' | 'anchor';
  name?: string;
  position: Vector3;
  rotation: Quaternion;
  scale: Vector3;
  bounds?: { min: Vector3; max: Vector3 };
  metadata?: Record<string, unknown>;
}

export interface SpatialContext {
  userPosition: Vector3;
  userForward: Vector3;
  gazeTarget: Vector3 | null;
  focusedEntity: SpatialEntity | null;
  nearbyEntities: SpatialEntity[];
  reachableEntities: SpatialEntity[];
  roomBounds?: { min: Vector3; max: Vector3 };
  surfaces: SpatialEntity[];
}

export interface VoiceCommand {
  transcript: string;
  confidence: number;
  intent: string;
  entities: Array<{
    type: string;
    value: string;
    position?: number;
  }>;
  timestamp: number;
}

export interface GestureIntent {
  gesture: string;
  intent: string;
  confidence: number;
  direction?: Vector3;
  magnitude?: number;
  targetEntity?: string;
}

export interface AIAction {
  id: string;
  type: AIActionType;
  target?: string;
  parameters: Record<string, unknown>;
  confidence: number;
  reasoning?: string;
}

export type AIActionType =
  | 'create'
  | 'delete'
  | 'move'
  | 'resize'
  | 'rotate'
  | 'duplicate'
  | 'group'
  | 'arrange'
  | 'navigate'
  | 'select'
  | 'modify'
  | 'query'
  | 'help';

export interface AIResponse {
  success: boolean;
  actions: AIAction[];
  spokenResponse?: string;
  visualFeedback?: VisualFeedback;
  followUpSuggestions?: string[];
}

export interface VisualFeedback {
  type: 'highlight' | 'indicator' | 'path' | 'preview';
  targets: string[];
  color?: string;
  duration?: number;
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  actions?: AIAction[];
}

export type AIEventType =
  | 'voiceStarted'
  | 'voiceEnded'
  | 'commandRecognized'
  | 'actionExecuted'
  | 'responseGenerated'
  | 'contextUpdated'
  | 'error';

export interface AIEvent {
  type: AIEventType;
  timestamp: number;
  command?: VoiceCommand;
  response?: AIResponse;
  context?: SpatialContext;
  error?: string;
}

// ============================================================================
// Intent Patterns
// ============================================================================

interface IntentPattern {
  patterns: RegExp[];
  intent: string;
  extractEntities: (match: RegExpMatchArray, transcript: string) => Array<{
    type: string;
    value: string;
  }>;
}

const IntentPatterns: IntentPattern[] = [
  // Creation
  {
    patterns: [
      /create\s+(?:a\s+)?(.+)/i,
      /add\s+(?:a\s+)?(.+)/i,
      /make\s+(?:a\s+)?(.+)/i,
      /spawn\s+(?:a\s+)?(.+)/i,
    ],
    intent: 'create',
    extractEntities: (match) => [{ type: 'objectType', value: match[1].trim() }],
  },

  // Deletion
  {
    patterns: [
      /delete\s+(?:the\s+)?(.+)/i,
      /remove\s+(?:the\s+)?(.+)/i,
      /get rid of\s+(?:the\s+)?(.+)/i,
    ],
    intent: 'delete',
    extractEntities: (match) => [{ type: 'target', value: match[1].trim() }],
  },

  // Movement
  {
    patterns: [
      /move\s+(?:the\s+)?(.+?)\s+(?:to\s+)?(?:the\s+)?(left|right|up|down|forward|back)/i,
      /put\s+(?:the\s+)?(.+?)\s+(?:on\s+)?(?:the\s+)?(.+)/i,
      /place\s+(?:the\s+)?(.+?)\s+(?:at|on|near)\s+(?:the\s+)?(.+)/i,
    ],
    intent: 'move',
    extractEntities: (match) => [
      { type: 'target', value: match[1].trim() },
      { type: 'destination', value: match[2].trim() },
    ],
  },

  // Resize
  {
    patterns: [
      /make\s+(?:the\s+)?(.+?)\s+(bigger|smaller|larger|tiny|huge)/i,
      /resize\s+(?:the\s+)?(.+?)\s+(?:to\s+)?(\d+)/i,
      /scale\s+(?:the\s+)?(.+?)\s+(up|down)/i,
    ],
    intent: 'resize',
    extractEntities: (match) => [
      { type: 'target', value: match[1].trim() },
      { type: 'size', value: match[2].trim() },
    ],
  },

  // Rotation
  {
    patterns: [
      /rotate\s+(?:the\s+)?(.+?)\s+(\d+)\s*degrees?/i,
      /turn\s+(?:the\s+)?(.+?)\s+(left|right|around)/i,
      /flip\s+(?:the\s+)?(.+)/i,
    ],
    intent: 'rotate',
    extractEntities: (match) => [
      { type: 'target', value: match[1].trim() },
      { type: 'amount', value: match[2]?.trim() || '180' },
    ],
  },

  // Duplication
  {
    patterns: [
      /duplicate\s+(?:the\s+)?(.+)/i,
      /copy\s+(?:the\s+)?(.+)/i,
      /clone\s+(?:the\s+)?(.+)/i,
    ],
    intent: 'duplicate',
    extractEntities: (match) => [{ type: 'target', value: match[1].trim() }],
  },

  // Arrangement
  {
    patterns: [
      /arrange\s+(?:the\s+)?(.+?)\s+in\s+a\s+(grid|circle|line|row|column)/i,
      /line up\s+(?:the\s+)?(.+)/i,
      /organize\s+(?:the\s+)?(.+)/i,
    ],
    intent: 'arrange',
    extractEntities: (match) => [
      { type: 'target', value: match[1].trim() },
      { type: 'pattern', value: match[2]?.trim() || 'grid' },
    ],
  },

  // Selection
  {
    patterns: [
      /select\s+(?:the\s+)?(.+)/i,
      /highlight\s+(?:the\s+)?(.+)/i,
      /show me\s+(?:the\s+)?(.+)/i,
    ],
    intent: 'select',
    extractEntities: (match) => [{ type: 'target', value: match[1].trim() }],
  },

  // Navigation
  {
    patterns: [
      /go to\s+(?:the\s+)?(.+)/i,
      /take me to\s+(?:the\s+)?(.+)/i,
      /teleport to\s+(?:the\s+)?(.+)/i,
    ],
    intent: 'navigate',
    extractEntities: (match) => [{ type: 'destination', value: match[1].trim() }],
  },

  // Queries
  {
    patterns: [
      /what is\s+(?:the\s+)?(.+)/i,
      /how many\s+(.+)/i,
      /where is\s+(?:the\s+)?(.+)/i,
      /find\s+(?:the\s+)?(.+)/i,
    ],
    intent: 'query',
    extractEntities: (match) => [{ type: 'subject', value: match[1].trim() }],
  },

  // Help
  {
    patterns: [
      /help/i,
      /what can you do/i,
      /how do I\s+(.+)/i,
    ],
    intent: 'help',
    extractEntities: (match) => match[1] ? [{ type: 'topic', value: match[1].trim() }] : [],
  },
];

// ============================================================================
// Gesture Interpretations
// ============================================================================

const GestureInterpretations: Record<string, (context: SpatialContext) => GestureIntent> = {
  'pinch': (context) => ({
    gesture: 'pinch',
    intent: context.focusedEntity ? 'select' : 'create',
    confidence: 0.9,
    targetEntity: context.focusedEntity?.id,
  }),

  'spread': (context) => ({
    gesture: 'spread',
    intent: 'resize',
    confidence: 0.85,
    magnitude: 1.5,
    targetEntity: context.focusedEntity?.id,
  }),

  'swipe_left': (context) => ({
    gesture: 'swipe_left',
    intent: 'navigate',
    confidence: 0.8,
    direction: { x: -1, y: 0, z: 0 },
  }),

  'swipe_right': (context) => ({
    gesture: 'swipe_right',
    intent: 'navigate',
    confidence: 0.8,
    direction: { x: 1, y: 0, z: 0 },
  }),

  'push': (context) => ({
    gesture: 'push',
    intent: context.focusedEntity ? 'move' : 'dismiss',
    confidence: 0.85,
    direction: context.userForward,
    targetEntity: context.focusedEntity?.id,
  }),

  'pull': (context) => ({
    gesture: 'pull',
    intent: 'summon',
    confidence: 0.85,
    targetEntity: context.focusedEntity?.id,
  }),

  'wave': () => ({
    gesture: 'wave',
    intent: 'help',
    confidence: 0.7,
  }),

  'thumbs_up': () => ({
    gesture: 'thumbs_up',
    intent: 'confirm',
    confidence: 0.9,
  }),

  'thumbs_down': () => ({
    gesture: 'thumbs_down',
    intent: 'cancel',
    confidence: 0.9,
  }),
};

// ============================================================================
// Spatial AI Agent Class
// ============================================================================

type EventCallback = (event: AIEvent) => void;

export class SpatialAIAgent {
  private context: SpatialContext;
  private conversationHistory: ConversationTurn[] = [];
  private eventListeners: Map<AIEventType, Set<EventCallback>> = new Map();
  private isListening: boolean = false;
  private recognition: SpeechRecognition | null = null;
  private synthesis: SpeechSynthesis | null = null;
  private pendingConfirmation: AIAction[] | null = null;

  constructor() {
    this.context = {
      userPosition: { x: 0, y: 1.6, z: 0 },
      userForward: { x: 0, y: 0, z: -1 },
      gazeTarget: null,
      focusedEntity: null,
      nearbyEntities: [],
      reachableEntities: [],
      surfaces: [],
    };

    this.initSpeechRecognition();
    this.initSpeechSynthesis();
  }

  // --------------------------------------------------------------------------
  // Initialization
  // --------------------------------------------------------------------------

  private initSpeechRecognition(): void {
    if (typeof window === 'undefined') return;

    const SpeechRecognitionAPI = (window as unknown as {
      SpeechRecognition?: typeof SpeechRecognition;
      webkitSpeechRecognition?: typeof SpeechRecognition;
    }).SpeechRecognition || (window as unknown as {
      webkitSpeechRecognition?: typeof SpeechRecognition;
    }).webkitSpeechRecognition;

    if (SpeechRecognitionAPI) {
      this.recognition = new SpeechRecognitionAPI();
      this.recognition.continuous = true;
      this.recognition.interimResults = false;
      this.recognition.lang = 'en-US';

      this.recognition.onresult = (event: SpeechRecognitionEvent) => {
        const last = event.results.length - 1;
        const transcript = event.results[last][0].transcript;
        const confidence = event.results[last][0].confidence;
        this.handleVoiceInput(transcript, confidence);
      };

      this.recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        this.emit({
          type: 'error',
          timestamp: Date.now(),
          error: `Speech recognition error: ${event.error}`,
        });
      };
    }
  }

  private initSpeechSynthesis(): void {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      this.synthesis = window.speechSynthesis;
    }
  }

  // --------------------------------------------------------------------------
  // Voice Input/Output
  // --------------------------------------------------------------------------

  startListening(): void {
    if (this.recognition && !this.isListening) {
      this.recognition.start();
      this.isListening = true;
      this.emit({ type: 'voiceStarted', timestamp: Date.now() });
    }
  }

  stopListening(): void {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
      this.isListening = false;
      this.emit({ type: 'voiceEnded', timestamp: Date.now() });
    }
  }

  speak(text: string): void {
    if (this.synthesis) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      this.synthesis.speak(utterance);
    }
  }

  private async handleVoiceInput(transcript: string, confidence: number): Promise<void> {
    const command = this.parseVoiceCommand(transcript, confidence);

    this.emit({
      type: 'commandRecognized',
      timestamp: Date.now(),
      command,
    });

    // Add to conversation
    this.conversationHistory.push({
      role: 'user',
      content: transcript,
      timestamp: Date.now(),
    });

    // Process and respond
    const response = await this.processCommand(command);

    if (response.spokenResponse) {
      this.speak(response.spokenResponse);
    }

    this.conversationHistory.push({
      role: 'assistant',
      content: response.spokenResponse || 'Done.',
      timestamp: Date.now(),
      actions: response.actions,
    });

    this.emit({
      type: 'responseGenerated',
      timestamp: Date.now(),
      response,
    });
  }

  // --------------------------------------------------------------------------
  // Command Processing
  // --------------------------------------------------------------------------

  private parseVoiceCommand(transcript: string, confidence: number): VoiceCommand {
    let intent = 'unknown';
    let entities: Array<{ type: string; value: string; position?: number }> = [];

    for (const pattern of IntentPatterns) {
      for (const regex of pattern.patterns) {
        const match = transcript.match(regex);
        if (match) {
          intent = pattern.intent;
          entities = pattern.extractEntities(match, transcript);
          break;
        }
      }
      if (intent !== 'unknown') break;
    }

    return {
      transcript,
      confidence,
      intent,
      entities,
      timestamp: Date.now(),
    };
  }

  async processCommand(command: VoiceCommand): Promise<AIResponse> {
    const actions: AIAction[] = [];
    let spokenResponse = '';

    switch (command.intent) {
      case 'create':
        const objectType = command.entities.find(e => e.type === 'objectType')?.value || 'widget';
        actions.push({
          id: `action_${Date.now()}`,
          type: 'create',
          parameters: {
            type: objectType,
            position: this.getPlacementPosition(),
          },
          confidence: command.confidence,
        });
        spokenResponse = `Creating a ${objectType} in front of you.`;
        break;

      case 'delete':
        const deleteTarget = this.resolveTarget(
          command.entities.find(e => e.type === 'target')?.value
        );
        if (deleteTarget) {
          actions.push({
            id: `action_${Date.now()}`,
            type: 'delete',
            target: deleteTarget.id,
            parameters: {},
            confidence: command.confidence,
          });
          spokenResponse = `Removing ${deleteTarget.name || 'that object'}.`;
        } else {
          spokenResponse = "I couldn't find what you want to delete. Can you point at it?";
        }
        break;

      case 'move':
        const moveTarget = this.resolveTarget(
          command.entities.find(e => e.type === 'target')?.value
        );
        const destination = command.entities.find(e => e.type === 'destination')?.value;
        if (moveTarget) {
          actions.push({
            id: `action_${Date.now()}`,
            type: 'move',
            target: moveTarget.id,
            parameters: {
              direction: this.parseDirection(destination),
              amount: 0.5,
            },
            confidence: command.confidence,
          });
          spokenResponse = `Moving ${moveTarget.name || 'it'} ${destination}.`;
        }
        break;

      case 'resize':
        const resizeTarget = this.resolveTarget(
          command.entities.find(e => e.type === 'target')?.value
        );
        const sizeValue = command.entities.find(e => e.type === 'size')?.value;
        if (resizeTarget) {
          const scale = this.parseSizeModifier(sizeValue);
          actions.push({
            id: `action_${Date.now()}`,
            type: 'resize',
            target: resizeTarget.id,
            parameters: { scale },
            confidence: command.confidence,
          });
          spokenResponse = `Making ${resizeTarget.name || 'it'} ${sizeValue}.`;
        }
        break;

      case 'duplicate':
        const dupTarget = this.resolveTarget(
          command.entities.find(e => e.type === 'target')?.value
        );
        if (dupTarget) {
          actions.push({
            id: `action_${Date.now()}`,
            type: 'duplicate',
            target: dupTarget.id,
            parameters: {
              offset: { x: 0.5, y: 0, z: 0 },
            },
            confidence: command.confidence,
          });
          spokenResponse = `Duplicating ${dupTarget.name || 'it'}.`;
        }
        break;

      case 'arrange':
        const arrangePattern = command.entities.find(e => e.type === 'pattern')?.value || 'grid';
        const targets = this.context.nearbyEntities.filter(e => e.type === 'widget');
        if (targets.length > 0) {
          actions.push({
            id: `action_${Date.now()}`,
            type: 'arrange',
            parameters: {
              pattern: arrangePattern,
              targets: targets.map(t => t.id),
            },
            confidence: command.confidence,
          });
          spokenResponse = `Arranging ${targets.length} items in a ${arrangePattern}.`;
        } else {
          spokenResponse = "I don't see any items to arrange.";
        }
        break;

      case 'select':
        const selectTarget = this.resolveTarget(
          command.entities.find(e => e.type === 'target')?.value
        );
        if (selectTarget) {
          actions.push({
            id: `action_${Date.now()}`,
            type: 'select',
            target: selectTarget.id,
            parameters: {},
            confidence: command.confidence,
          });
          spokenResponse = `Selected ${selectTarget.name || 'that'}.`;
        }
        break;

      case 'navigate':
        const navDest = command.entities.find(e => e.type === 'destination')?.value;
        const navTarget = this.resolveTarget(navDest);
        if (navTarget) {
          actions.push({
            id: `action_${Date.now()}`,
            type: 'navigate',
            target: navTarget.id,
            parameters: {},
            confidence: command.confidence,
          });
          spokenResponse = `Taking you to ${navTarget.name || navDest}.`;
        }
        break;

      case 'query':
        const subject = command.entities.find(e => e.type === 'subject')?.value;
        spokenResponse = this.handleQuery(subject);
        break;

      case 'help':
        const topic = command.entities.find(e => e.type === 'topic')?.value;
        spokenResponse = this.getHelpResponse(topic);
        break;

      default:
        spokenResponse = "I didn't understand that. Try saying 'help' to see what I can do.";
    }

    return {
      success: actions.length > 0 || command.intent === 'query' || command.intent === 'help',
      actions,
      spokenResponse,
      followUpSuggestions: this.getFollowUpSuggestions(command.intent),
    };
  }

  // --------------------------------------------------------------------------
  // Gesture Processing
  // --------------------------------------------------------------------------

  processGesture(gestureName: string): GestureIntent | null {
    const interpreter = GestureInterpretations[gestureName];
    if (interpreter) {
      return interpreter(this.context);
    }
    return null;
  }

  async handleGesture(gestureName: string): Promise<AIResponse | null> {
    const intent = this.processGesture(gestureName);
    if (!intent) return null;

    // Convert gesture intent to voice command format
    const command: VoiceCommand = {
      transcript: `${intent.gesture} gesture`,
      confidence: intent.confidence,
      intent: intent.intent,
      entities: intent.targetEntity ? [{ type: 'target', value: intent.targetEntity }] : [],
      timestamp: Date.now(),
    };

    return this.processCommand(command);
  }

  // --------------------------------------------------------------------------
  // Context Management
  // --------------------------------------------------------------------------

  updateContext(partial: Partial<SpatialContext>): void {
    this.context = { ...this.context, ...partial };
    this.emit({
      type: 'contextUpdated',
      timestamp: Date.now(),
      context: this.context,
    });
  }

  setUserPosition(position: Vector3, forward: Vector3): void {
    this.context.userPosition = position;
    this.context.userForward = forward;
  }

  setFocusedEntity(entity: SpatialEntity | null): void {
    this.context.focusedEntity = entity;
  }

  setNearbyEntities(entities: SpatialEntity[]): void {
    this.context.nearbyEntities = entities;
    this.context.reachableEntities = entities.filter(e =>
      this.distanceTo(e.position) < 2.0
    );
  }

  getContext(): SpatialContext {
    return { ...this.context };
  }

  // --------------------------------------------------------------------------
  // Helper Methods
  // --------------------------------------------------------------------------

  private resolveTarget(targetDescription?: string): SpatialEntity | null {
    if (!targetDescription) {
      return this.context.focusedEntity;
    }

    const desc = targetDescription.toLowerCase();

    // Check focused entity first
    if (this.context.focusedEntity) {
      const focused = this.context.focusedEntity;
      if (
        desc === 'this' ||
        desc === 'that' ||
        desc === 'it' ||
        focused.name?.toLowerCase().includes(desc)
      ) {
        return focused;
      }
    }

    // Search nearby entities
    const match = this.context.nearbyEntities.find(e =>
      e.name?.toLowerCase().includes(desc) ||
      e.type.toLowerCase().includes(desc)
    );

    return match || null;
  }

  private getPlacementPosition(): Vector3 {
    // Place 1 meter in front of user at eye level
    return {
      x: this.context.userPosition.x + this.context.userForward.x * 1.0,
      y: this.context.userPosition.y,
      z: this.context.userPosition.z + this.context.userForward.z * 1.0,
    };
  }

  private parseDirection(direction?: string): Vector3 {
    const dirs: Record<string, Vector3> = {
      left: { x: -1, y: 0, z: 0 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      down: { x: 0, y: -1, z: 0 },
      forward: this.context.userForward,
      back: { x: -this.context.userForward.x, y: 0, z: -this.context.userForward.z },
    };
    return dirs[direction?.toLowerCase() || ''] || { x: 0, y: 0, z: 0 };
  }

  private parseSizeModifier(modifier?: string): number {
    const mods: Record<string, number> = {
      bigger: 1.5,
      larger: 1.5,
      huge: 2.0,
      smaller: 0.67,
      tiny: 0.5,
    };
    return mods[modifier?.toLowerCase() || ''] || 1.0;
  }

  private distanceTo(point: Vector3): number {
    const dx = point.x - this.context.userPosition.x;
    const dy = point.y - this.context.userPosition.y;
    const dz = point.z - this.context.userPosition.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  private handleQuery(subject?: string): string {
    if (!subject) return "What would you like to know about?";

    const subj = subject.toLowerCase();

    if (subj.includes('widget') || subj.includes('item')) {
      const count = this.context.nearbyEntities.filter(e => e.type === 'widget').length;
      return `There are ${count} widgets nearby.`;
    }

    if (subj.includes('focused') || subj.includes('selected')) {
      if (this.context.focusedEntity) {
        return `You're focused on a ${this.context.focusedEntity.type} called ${this.context.focusedEntity.name || 'unnamed'}.`;
      }
      return "Nothing is currently focused.";
    }

    return `I'm not sure about ${subject}. Try asking about widgets or what's focused.`;
  }

  private getHelpResponse(topic?: string): string {
    if (!topic) {
      return "You can say things like: 'create a note', 'delete that', 'move it left', " +
             "'make it bigger', 'duplicate this', 'arrange widgets in a grid', " +
             "or 'how many widgets are nearby'. What would you like to do?";
    }

    const helpTopics: Record<string, string> = {
      'create': "Say 'create' followed by what you want, like 'create a note' or 'add a clock'.",
      'move': "Say 'move this left' or 'put it on the wall'. Point at things first!",
      'resize': "Say 'make it bigger' or 'scale it up' while pointing at something.",
      'delete': "Say 'delete this' or 'remove that' to get rid of things.",
    };

    const response = helpTopics[topic.toLowerCase()];
    return response || `I don't have specific help for '${topic}'. Try asking 'help' for general info.`;
  }

  private getFollowUpSuggestions(intent: string): string[] {
    const suggestions: Record<string, string[]> = {
      'create': ['Would you like to resize it?', 'Say "duplicate" to make copies.'],
      'delete': ['You can undo by saying "undo".'],
      'move': ['Try "arrange in a grid" for multiple items.'],
      'resize': ['Say "make it bigger" or "smaller" to adjust more.'],
    };
    return suggestions[intent] || [];
  }

  // --------------------------------------------------------------------------
  // Confirmation Flow
  // --------------------------------------------------------------------------

  requestConfirmation(actions: AIAction[]): void {
    this.pendingConfirmation = actions;
    this.speak(`Should I ${actions.map(a => a.type).join(' and ')}? Say yes or no.`);
  }

  confirm(): AIAction[] | null {
    const actions = this.pendingConfirmation;
    this.pendingConfirmation = null;
    return actions;
  }

  cancel(): void {
    this.pendingConfirmation = null;
    this.speak('Cancelled.');
  }

  // --------------------------------------------------------------------------
  // Events
  // --------------------------------------------------------------------------

  on(event: AIEventType, callback: EventCallback): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(callback);
  }

  off(event: AIEventType, callback: EventCallback): void {
    this.eventListeners.get(event)?.delete(callback);
  }

  private emit(event: AIEvent): void {
    this.eventListeners.get(event.type)?.forEach(cb => {
      try {
        cb(event);
      } catch (error) {
        console.error('[SpatialAIAgent] Event handler error:', error);
      }
    });
  }

  // --------------------------------------------------------------------------
  // Cleanup
  // --------------------------------------------------------------------------

  dispose(): void {
    this.stopListening();
    this.eventListeners.clear();
    this.conversationHistory = [];
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let agentInstance: SpatialAIAgent | null = null;

export function getSpatialAIAgent(): SpatialAIAgent {
  if (!agentInstance) {
    agentInstance = new SpatialAIAgent();
  }
  return agentInstance;
}

export function disposeSpatialAIAgent(): void {
  if (agentInstance) {
    agentInstance.dispose();
    agentInstance = null;
  }
}
