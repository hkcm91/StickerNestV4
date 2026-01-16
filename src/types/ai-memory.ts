/**
 * AI Memory Type Definitions
 *
 * Types for the AI memory system that provides persistent storage
 * for AI widget conversation history, learned facts, and preferences.
 */

// ============================================
// Memory Types
// ============================================

export type MemoryType =
  | 'conversation' // Chat history
  | 'fact' // Learned facts about user/world
  | 'preference' // User preferences the AI learned
  | 'context' // Contextual information
  | 'task' // Ongoing tasks/reminders
  | 'relationship'; // Relationships between entities

export const MEMORY_TYPES: readonly MemoryType[] = [
  'conversation',
  'fact',
  'preference',
  'context',
  'task',
  'relationship',
] as const;

// ============================================
// Memory Entry Types
// ============================================

export interface MemoryEntry {
  id: string;
  type: MemoryType;
  content: string;
  metadata: Record<string, unknown>;
  embedding?: number[];
  importance: number; // 0-1
  accessCount: number;
  lastAccessedAt: Date;
  createdAt: Date;
  expiresAt?: Date;
}

export interface ConversationMemory extends MemoryEntry {
  type: 'conversation';
  metadata: {
    role: 'user' | 'assistant';
    turnIndex: number;
    sessionId: string;
  };
}

export interface FactMemory extends MemoryEntry {
  type: 'fact';
  metadata: {
    subject: string;
    confidence: number;
    source: 'stated' | 'inferred';
  };
}

export interface PreferenceMemory extends MemoryEntry {
  type: 'preference';
  metadata: {
    category: string;
    strength: number;
  };
}

export interface ContextMemory extends MemoryEntry {
  type: 'context';
  metadata: {
    scope: 'session' | 'persistent';
    topic?: string;
  };
}

export interface TaskMemory extends MemoryEntry {
  type: 'task';
  metadata: {
    status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
    dueDate?: string;
    priority: 'low' | 'medium' | 'high';
  };
}

export interface RelationshipMemory extends MemoryEntry {
  type: 'relationship';
  metadata: {
    entityA: string;
    entityB: string;
    relationshipType: string;
  };
}

// ============================================
// Service Types
// ============================================

export interface RecallOptions {
  type?: MemoryType;
  minImportance?: number;
  limit?: number;
  offset?: number;
}

export interface SearchOptions {
  threshold?: number;
  limit?: number;
  types?: MemoryType[];
}

export interface MemoryStats {
  totalMemories: number;
  byType: Record<MemoryType, number>;
  avgImportance: number;
  oldestMemory?: Date;
  newestMemory?: Date;
}

// ============================================
// Input Types
// ============================================

export interface CreateMemoryInput {
  type: MemoryType;
  content: string;
  metadata: Record<string, unknown>;
  importance?: number;
  expiresAt?: Date;
}

export interface UpdateMemoryInput {
  content?: string;
  metadata?: Record<string, unknown>;
  importance?: number;
  expiresAt?: Date | null;
}

// ============================================
// Encryption Types
// ============================================

export interface EncryptedData {
  content: string;
  metadata: string;
}

export interface EncryptionKeyInfo {
  id: string;
  userId: string;
  createdAt: Date;
  rotatedAt?: Date;
}

// ============================================
// Database Row Types
// ============================================

export interface AIMemoryRow {
  id: string;
  user_id: string;
  widget_id: string;
  widget_instance_id: string | null;
  type: MemoryType;
  content_encrypted: string;
  metadata_encrypted: string;
  importance: number;
  access_count: number;
  last_accessed_at: string;
  expires_at: string | null;
  embedding: number[] | null;
  created_at: string;
  updated_at: string;
}

export interface EncryptionKeyRow {
  id: string;
  user_id: string;
  key_material: string;
  salt: string;
  iterations: number;
  created_at: string;
  rotated_at: string | null;
}

// ============================================
// AI Learning Types (Phase 5)
// ============================================

export type LearningType = 'self_refine' | 'user_feedback' | 'tool_practice';
export type PatternType = 'prompt_improvement' | 'strategy' | 'preference';

export interface LearnedPattern {
  id: string;
  learningType: LearningType;
  taskDomain: string;
  patternType: PatternType;
  patternContent: Record<string, unknown>;
  successCount: number;
  failureCount: number;
  confidence: number;
  createdAt: Date;
  lastUsedAt?: Date;
}

export interface FeedbackEntry {
  id?: string;
  taskDescription: string;
  aiOutput: string;
  rating: 1 | 2 | 3 | 4 | 5;
  feedbackText?: string;
  corrections?: Array<{
    original: string;
    corrected: string;
  }>;
  createdAt?: Date;
}

export interface PracticeSession {
  id: string;
  toolId: string;
  difficultyLevel: number;
  scenariosAttempted: number;
  scenariosPassed: number;
  strategiesLearned: string[];
  startedAt: Date;
  completedAt?: Date;
}

// ============================================
// Type Guards
// ============================================

export function isMemoryType(type: string): type is MemoryType {
  return MEMORY_TYPES.includes(type as MemoryType);
}

export function isConversationMemory(
  memory: MemoryEntry
): memory is ConversationMemory {
  return memory.type === 'conversation';
}

export function isFactMemory(memory: MemoryEntry): memory is FactMemory {
  return memory.type === 'fact';
}

export function isPreferenceMemory(
  memory: MemoryEntry
): memory is PreferenceMemory {
  return memory.type === 'preference';
}

// ============================================
// Utility Types
// ============================================

export type MemoryTypeMetadata = {
  [K in MemoryType]: {
    label: string;
    description: string;
    icon: string;
    defaultExpiry?: number; // Days until expiry, undefined = never
  };
};

export const MEMORY_TYPE_METADATA: MemoryTypeMetadata = {
  conversation: {
    label: 'Conversation',
    description: 'Chat history and dialogue turns',
    icon: 'message-circle',
    defaultExpiry: 7, // 7 days
  },
  fact: {
    label: 'Fact',
    description: 'Learned facts about the world or user',
    icon: 'book-open',
  },
  preference: {
    label: 'Preference',
    description: 'User preferences and settings',
    icon: 'sliders',
  },
  context: {
    label: 'Context',
    description: 'Contextual information for understanding',
    icon: 'layers',
    defaultExpiry: 30, // 30 days for session context
  },
  task: {
    label: 'Task',
    description: 'Ongoing tasks and reminders',
    icon: 'check-square',
  },
  relationship: {
    label: 'Relationship',
    description: 'Connections between entities',
    icon: 'git-branch',
  },
};
