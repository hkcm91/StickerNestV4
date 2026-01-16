/**
 * StickerNest - Embeddings API Endpoint
 *
 * Generates vector embeddings for semantic search in AI Memory.
 * Uses OpenAI's text-embedding-3-small model (1536 dimensions).
 *
 * Supports both single text and batch embedding generation.
 */

import OpenAI from 'openai';

// Embedding dimension for text-embedding-3-small (matches pgvector column)
const EMBEDDING_DIMENSION = 1536;

// Maximum texts per batch (OpenAI limit is 2048, we use a safe limit)
const MAX_BATCH_SIZE = 100;

// Maximum tokens per text (for text-embedding-3-small)
const MAX_TOKENS_PER_TEXT = 8191;

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: 'OpenAI API key not configured',
      hint: 'Set OPENAI_API_KEY environment variable',
    });
  }

  try {
    const { text, texts } = req.body;

    // Validate input
    if (!text && !texts) {
      return res.status(400).json({
        error: 'Missing required parameter',
        hint: 'Provide either "text" (string) or "texts" (string array)',
      });
    }

    if (texts && !Array.isArray(texts)) {
      return res.status(400).json({
        error: 'Invalid parameter type',
        hint: '"texts" must be an array of strings',
      });
    }

    // Support both single text and batch
    const isBatch = Boolean(texts);
    const input: string[] = texts || [text];

    // Validate batch size
    if (input.length > MAX_BATCH_SIZE) {
      return res.status(400).json({
        error: `Batch size exceeds limit (${MAX_BATCH_SIZE})`,
        hint: `Split your request into smaller batches of at most ${MAX_BATCH_SIZE} texts`,
      });
    }

    // Filter out empty strings and validate content
    const validInput = input.filter((t) => typeof t === 'string' && t.trim().length > 0);

    if (validInput.length === 0) {
      return res.status(400).json({
        error: 'No valid text content provided',
        hint: 'Text must be a non-empty string',
      });
    }

    // Initialize OpenAI client
    const openai = new OpenAI({
      apiKey,
    });

    // Generate embeddings
    const response = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: validInput,
      dimensions: EMBEDDING_DIMENSION,
    });

    // Return appropriate format based on request type
    if (isBatch) {
      return res.status(200).json({
        embeddings: response.data.map((d) => d.embedding),
        model: response.model,
        usage: response.usage,
      });
    }

    // Single text response
    return res.status(200).json({
      embedding: response.data[0].embedding,
      model: response.model,
      usage: response.usage,
    });
  } catch (error) {
    console.error('Embedding generation failed:', error);

    // Handle specific OpenAI errors
    if (error instanceof OpenAI.APIError) {
      return res.status(error.status || 500).json({
        error: 'OpenAI API error',
        message: error.message,
        code: error.code,
      });
    }

    // Handle rate limiting
    if (error instanceof OpenAI.RateLimitError) {
      return res.status(429).json({
        error: 'Rate limit exceeded',
        message: 'Too many requests. Please try again later.',
      });
    }

    return res.status(500).json({
      error: 'Embedding generation failed',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
