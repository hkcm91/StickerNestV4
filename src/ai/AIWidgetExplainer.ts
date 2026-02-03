/**
 * StickerNest - AI Widget Explainer Service
 * Analyzes widget code and generates human-readable explanations
 *
 * Features:
 * - Analyzes manifest + HTML to understand widget behavior
 * - Generates concise, user-friendly descriptions
 * - Caches explanations to avoid redundant API calls
 * - Uses existing AI provider infrastructure
 */

import type { WidgetManifest } from '../types/manifest';
import { getProviderForTask, type AIProvider, type GenerationResult } from './providers';

/** Widget explanation result */
export interface WidgetExplanation {
  /** Short summary (1-2 sentences) */
  summary: string;
  /** What the widget does */
  functionality: string;
  /** Key features as bullet points */
  features: string[];
  /** How inputs/outputs work */
  dataFlow?: string;
  /** When to use this widget */
  useCase?: string;
  /** Generation timestamp */
  generatedAt: number;
}

/** Cached explanations store */
const explanationCache = new Map<string, WidgetExplanation>();

/**
 * AI Widget Explainer Service
 */
export class AIWidgetExplainer {
  private provider: AIProvider;

  constructor() {
    this.provider = getProviderForTask('chat');
  }

  /**
   * Generate an explanation for a widget
   * @param manifest - Widget manifest
   * @param html - Widget HTML code
   * @param forceRefresh - Skip cache and regenerate
   */
  async explain(
    manifest: WidgetManifest,
    html: string,
    forceRefresh = false
  ): Promise<WidgetExplanation> {
    const cacheKey = this.getCacheKey(manifest.id, manifest.version);

    // Return cached if available
    if (!forceRefresh && explanationCache.has(cacheKey)) {
      return explanationCache.get(cacheKey)!;
    }

    // Build the analysis prompt
    const prompt = this.buildPrompt(manifest, html);

    try {
      const response = await this.provider.generate(prompt, {
        systemPrompt: this.getSystemPrompt(),
        maxTokens: 500,
        temperature: 0.3, // Lower temperature for consistent explanations
      });

      const explanation = this.parseResponse(response.content);
      explanation.generatedAt = Date.now();

      // Cache the result
      explanationCache.set(cacheKey, explanation);

      return explanation;
    } catch (error) {
      console.error('[AIWidgetExplainer] Failed to generate explanation:', error);

      // Return a fallback explanation
      return this.createFallbackExplanation(manifest);
    }
  }

  /**
   * Get cached explanation if available
   */
  getCached(manifestId: string, version: string): WidgetExplanation | null {
    const cacheKey = this.getCacheKey(manifestId, version);
    return explanationCache.get(cacheKey) || null;
  }

  /**
   * Clear cache for a specific widget
   */
  clearCache(manifestId: string, version: string): void {
    const cacheKey = this.getCacheKey(manifestId, version);
    explanationCache.delete(cacheKey);
  }

  /**
   * Clear all cached explanations
   */
  clearAllCache(): void {
    explanationCache.clear();
  }

  // ============================================
  // Private Methods
  // ============================================

  private getCacheKey(manifestId: string, version: string): string {
    return `${manifestId}@${version}`;
  }

  private getSystemPrompt(): string {
    return `You are a widget analyst for StickerNest, a creative canvas application.
Your job is to analyze widget code and generate clear, human-readable explanations.

Rules:
- Be concise and friendly
- Focus on what the widget DOES, not how it's coded
- Use simple language that non-developers can understand
- Highlight practical use cases
- Keep the summary to 1-2 sentences max

Output Format (JSON):
{
  "summary": "Brief 1-2 sentence description",
  "functionality": "What this widget does in detail",
  "features": ["feature 1", "feature 2", "feature 3"],
  "dataFlow": "How inputs become outputs (if applicable)",
  "useCase": "When/why someone would use this"
}`;
  }

  private buildPrompt(manifest: WidgetManifest, html: string): string {
    const inputNames = Object.keys(manifest.inputs || {});
    const outputNames = Object.keys(manifest.outputs || {});

    // Truncate HTML if too long
    const truncatedHtml = html.length > 2000
      ? html.substring(0, 2000) + '\n... [truncated]'
      : html;

    return `Analyze this StickerNest widget and explain what it does:

## Widget Manifest
- Name: ${manifest.name}
- ID: ${manifest.id}
- Version: ${manifest.version}
- Kind: ${manifest.kind}
- Category: ${manifest.category || 'unknown'}
- Description (if any): ${manifest.description || 'Not provided'}
- Tags: ${(manifest.tags || []).join(', ') || 'None'}

## Inputs
${inputNames.length > 0
  ? inputNames.map(name => {
      const input = manifest.inputs![name];
      return `- ${name}: ${input.type}${input.required ? ' (required)' : ''}`;
    }).join('\n')
  : 'No inputs'}

## Outputs
${outputNames.length > 0
  ? outputNames.map(name => {
      const output = manifest.outputs![name];
      return `- ${name}: ${output.type}`;
    }).join('\n')
  : 'No outputs'}

## HTML Code
\`\`\`html
${truncatedHtml}
\`\`\`

Generate a JSON explanation following the format in your instructions.`;
  }

  private parseResponse(response: string): WidgetExplanation {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          summary: parsed.summary || 'No summary available',
          functionality: parsed.functionality || parsed.summary || 'Unknown functionality',
          features: Array.isArray(parsed.features) ? parsed.features : [],
          dataFlow: parsed.dataFlow,
          useCase: parsed.useCase,
          generatedAt: Date.now(),
        };
      }
    } catch (e) {
      console.warn('[AIWidgetExplainer] Failed to parse JSON response, using fallback');
    }

    // Fallback: use the raw response as the summary
    return {
      summary: response.substring(0, 200).trim(),
      functionality: response,
      features: [],
      generatedAt: Date.now(),
    };
  }

  private createFallbackExplanation(manifest: WidgetManifest): WidgetExplanation {
    const inputCount = Object.keys(manifest.inputs || {}).length;
    const outputCount = Object.keys(manifest.outputs || {}).length;

    let summary = manifest.description || `A ${manifest.category || manifest.kind} widget`;

    if (inputCount > 0 || outputCount > 0) {
      summary += ` with ${inputCount} input${inputCount !== 1 ? 's' : ''} and ${outputCount} output${outputCount !== 1 ? 's' : ''}`;
    }

    return {
      summary,
      functionality: manifest.description || 'No description available. Click "Explain" to generate one.',
      features: manifest.tags || [],
      generatedAt: Date.now(),
    };
  }
}

// ============================================
// Singleton Export
// ============================================

let explainerInstance: AIWidgetExplainer | null = null;

export function getWidgetExplainer(): AIWidgetExplainer {
  if (!explainerInstance) {
    explainerInstance = new AIWidgetExplainer();
  }
  return explainerInstance;
}

/**
 * Quick helper to explain a widget
 */
export async function explainWidget(
  manifest: WidgetManifest,
  html: string,
  forceRefresh = false
): Promise<WidgetExplanation> {
  return getWidgetExplainer().explain(manifest, html, forceRefresh);
}
