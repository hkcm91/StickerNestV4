/**
 * StickerNest v2 - AI Image Generation API Proxy
 * Server-side endpoint for calling image generation APIs (OpenAI DALL-E, Replicate Flux/SDXL)
 * Bypasses CORS restrictions for browser-based widgets
 */

import Replicate from 'replicate';

interface ImageGenerationRequest {
  provider: 'openai' | 'replicate';
  model: string;
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  steps?: number;
  guidance?: number;
  seed?: number;
  quality?: 'standard' | 'hd';
  // Optional: user-provided API key (encrypted/passed from client)
  apiKey?: string;
}

export default async function handler(req: any, res: any) {
  // Set CORS headers for widget iframe access
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body: ImageGenerationRequest = req.body;
    const { provider, model, prompt, negativePrompt, width, height, steps, guidance, seed, quality, apiKey } = body;

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    if (provider === 'openai') {
      return await handleOpenAI(res, { model, prompt, width, height, quality, apiKey });
    } else if (provider === 'replicate') {
      return await handleReplicate(res, { model, prompt, negativePrompt, width, height, steps, guidance, seed, apiKey });
    } else {
      return res.status(400).json({ error: 'Invalid provider. Use "openai" or "replicate"' });
    }
  } catch (error) {
    console.error('Image generation error:', error);
    return res.status(500).json({
      error: 'Image generation failed',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}

async function handleOpenAI(
  res: any,
  params: { model?: string; prompt: string; width?: number; height?: number; quality?: string; apiKey?: string }
) {
  const apiKey = params.apiKey || process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'OpenAI API key not configured. Add your key in widget settings.' });
  }

  const model = params.model || 'dall-e-3';

  // Determine size based on dimensions
  let size = '1024x1024';
  if (model === 'dall-e-3') {
    if (params.width && params.height) {
      if (params.width === params.height) size = '1024x1024';
      else if (params.width > params.height) size = '1792x1024';
      else size = '1024x1792';
    }
  } else {
    // DALL-E 2 sizes
    if (params.width && params.width <= 256) size = '256x256';
    else if (params.width && params.width <= 512) size = '512x512';
    else size = '1024x1024';
  }

  const requestBody: any = {
    model,
    prompt: params.prompt,
    n: 1,
    size,
  };

  if (model === 'dall-e-3') {
    requestBody.quality = params.quality || 'standard';
  }

  const response = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: { message: response.statusText } }));
    return res.status(response.status).json({
      error: errorData.error?.message || 'OpenAI API error',
      code: errorData.error?.code,
    });
  }

  const data = await response.json();
  return res.status(200).json({
    success: true,
    imageUrl: data.data[0].url,
    revisedPrompt: data.data[0].revised_prompt,
    provider: 'openai',
    model,
  });
}

async function handleReplicate(
  res: any,
  params: {
    model?: string;
    prompt: string;
    negativePrompt?: string;
    width?: number;
    height?: number;
    steps?: number;
    guidance?: number;
    seed?: number;
    apiKey?: string;
  }
) {
  const apiKey = params.apiKey || process.env.REPLICATE_API_TOKEN || process.env.VITE_REPLICATE_API_TOKEN;

  if (!apiKey) {
    return res.status(500).json({ error: 'Replicate API token not configured. Add your key in widget settings.' });
  }

  const replicate = new Replicate({ auth: apiKey });

  // Default to Flux Schnell for fast generation
  const model = params.model || 'black-forest-labs/flux-schnell';

  const input: any = {
    prompt: params.prompt,
    width: params.width || 1024,
    height: params.height || 1024,
  };

  // Add optional parameters based on model
  if (params.negativePrompt) {
    input.negative_prompt = params.negativePrompt;
  }
  if (params.steps) {
    input.num_inference_steps = params.steps;
  }
  if (params.guidance) {
    input.guidance_scale = params.guidance;
  }
  if (params.seed) {
    input.seed = params.seed;
  }

  try {
    // For models with version hash, use run directly
    // For models without, we need to handle differently
    let output: any;

    if (model.includes(':')) {
      // Versioned model
      output = await replicate.run(model as `${string}/${string}:${string}`, { input });
    } else {
      // Non-versioned model - use predictions API
      const prediction = await replicate.predictions.create({
        model: model as `${string}/${string}`,
        input,
      });

      // Poll for completion
      let result = prediction;
      let attempts = 0;
      const maxAttempts = 120;

      while (result.status !== 'succeeded' && result.status !== 'failed' && attempts < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        result = await replicate.predictions.get(prediction.id);
        attempts++;
      }

      if (result.status === 'failed') {
        return res.status(500).json({ error: result.error || 'Generation failed' });
      }

      output = result.output;
    }

    const imageUrl = Array.isArray(output) ? output[0] : output;

    return res.status(200).json({
      success: true,
      imageUrl,
      seed: params.seed,
      provider: 'replicate',
      model,
    });
  } catch (error: any) {
    console.error('Replicate error:', error);
    return res.status(500).json({
      error: error.message || 'Replicate API error',
    });
  }
}
