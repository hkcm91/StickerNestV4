/**
 * AI Provider Adapter
 *
 * Bridges the simple AIProvider interface used by learning services
 * to the full-featured providers in src/ai/providers/
 *
 * This adapter allows the learning system (SelfRefineService, etc.) to use
 * the existing AI provider infrastructure without modification.
 */

import { createProvider, isAIAvailable } from '../../ai/providers';
import type { AIProvider as FullAIProvider, ProviderConfig, GenerationOptions } from '../../ai/providers';
import type { AIProvider as LearningAIProvider } from './SelfRefineService';

// ============================================
// Types
// ============================================

/**
 * Provider type supported by the adapter
 */
export type ProviderType = ProviderConfig['provider'];

/**
 * Configuration for the learning AI provider adapter
 */
export interface AdapterConfig {
  /** Provider type (anthropic, openai, google, replicate) */
  provider?: ProviderType;
  /** Model identifier */
  model?: string;
  /** Maximum tokens to generate */
  maxTokens?: number;
  /** Temperature for sampling */
  temperature?: number;
  /** Optional API token */
  apiToken?: string;
  /** System prompt for context */
  systemPrompt?: string;
}

/**
 * Default models for each provider
 */
const DEFAULT_MODELS: Record<ProviderType, string> = {
  anthropic: 'claude-sonnet-4-20250514',
  openai: 'gpt-4o',
  google: 'gemini-1.5-pro',
  replicate: 'meta/meta-llama-3.1-70b-instruct',
  local: 'llama3',
};

// ============================================
// Adapter Implementation
// ============================================

/**
 * Wraps a full AIProvider to conform to the simpler LearningAIProvider interface
 */
class LearningProviderAdapter implements LearningAIProvider {
  private provider: FullAIProvider;
  private defaultOptions: GenerationOptions;

  constructor(provider: FullAIProvider, options: GenerationOptions = {}) {
    this.provider = provider;
    this.defaultOptions = {
      maxTokens: options.maxTokens ?? 4000,
      temperature: options.temperature ?? 0.7,
      systemPrompt: options.systemPrompt,
    };
  }

  /**
   * Generate a completion for a prompt
   * Maps to the full provider's generate method
   */
  async complete(prompt: string): Promise<string> {
    try {
      const result = await this.provider.generate(prompt, this.defaultOptions);
      return result.content;
    } catch (error) {
      console.error('[AIProviderAdapter] Generation failed:', error);
      throw error;
    }
  }

  /**
   * Generate an embedding for text
   * Falls back to API endpoint since most providers don't expose embeddings directly
   */
  async embed(text: string): Promise<number[] | null> {
    try {
      // Try the embeddings API endpoint
      const response = await fetch('/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        return null;
      }

      const { embedding } = await response.json();
      return embedding;
    } catch {
      // Embedding not available, return null to skip embedding-based operations
      return null;
    }
  }
}

// ============================================
// Factory Functions
// ============================================

/**
 * Create a LearningAIProvider that wraps the full AI provider system
 *
 * @param config - Adapter configuration
 * @returns A LearningAIProvider instance backed by the full provider
 *
 * @example
 * ```typescript
 * // Use default (Anthropic Claude)
 * const provider = createLearningAIProvider();
 *
 * // Use specific provider and model
 * const provider = createLearningAIProvider({
 *   provider: 'openai',
 *   model: 'gpt-4o',
 *   temperature: 0.5,
 * });
 * ```
 */
export function createLearningAIProvider(
  config: AdapterConfig = {}
): LearningAIProvider {
  const providerType = config.provider ?? 'anthropic';
  const model = config.model ?? DEFAULT_MODELS[providerType];

  // Create the full provider
  const providerConfig: ProviderConfig = {
    provider: providerType,
    model,
    apiToken: config.apiToken,
  };

  const fullProvider = createProvider(providerConfig);

  // Wrap in adapter
  return new LearningProviderAdapter(fullProvider, {
    maxTokens: config.maxTokens,
    temperature: config.temperature,
    systemPrompt: config.systemPrompt,
  });
}

/**
 * Get the default learning provider (Anthropic Claude)
 *
 * This is the recommended default for learning services as Claude
 * is well-suited for evaluation and critique tasks.
 *
 * @returns A LearningAIProvider instance using Anthropic Claude
 */
export function getDefaultLearningProvider(): LearningAIProvider {
  return createLearningAIProvider({ provider: 'anthropic' });
}

/**
 * Check if any AI provider is available for learning services
 *
 * @returns Promise resolving to availability status
 */
export async function isLearningAIAvailable(): Promise<boolean> {
  return isAIAvailable();
}

/**
 * Create a mock provider for testing/development without API access
 *
 * @returns A mock LearningAIProvider that returns placeholder responses
 */
export function createMockLearningProvider(): LearningAIProvider {
  return {
    async complete(prompt: string): Promise<string> {
      console.warn('[AIProviderAdapter] Using mock AI provider - no real AI calls');
      // Return a mock evaluation response that the SelfRefineService can parse
      if (prompt.includes('Evaluate')) {
        return JSON.stringify({
          score: 0.7,
          strengths: ['Mock evaluation - structure is acceptable'],
          weaknesses: ['Mock evaluation - could be improved'],
          suggestions: ['Mock suggestion - consider adding more detail'],
        });
      }
      if (prompt.includes('Critically analyze')) {
        return '- Mock critique: Consider improving clarity\n- Mock critique: Add more examples';
      }
      return `Mock response for: ${prompt.substring(0, 50)}...`;
    },
    async embed(): Promise<number[] | null> {
      return null;
    },
  };
}

/**
 * Create a learning provider with automatic fallback to mock
 *
 * Attempts to create a real provider, falls back to mock if unavailable.
 *
 * @param config - Adapter configuration
 * @returns A LearningAIProvider (real or mock depending on availability)
 */
export async function createLearningAIProviderWithFallback(
  config: AdapterConfig = {}
): Promise<LearningAIProvider> {
  const available = await isLearningAIAvailable();

  if (available) {
    return createLearningAIProvider(config);
  }

  console.warn('[AIProviderAdapter] AI not available, using mock provider');
  return createMockLearningProvider();
}
