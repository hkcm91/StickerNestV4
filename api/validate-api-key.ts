/**
 * StickerNest v2 - API Key Validation Endpoint
 * Server-side endpoint for validating AI provider API keys
 * Bypasses CORS restrictions for browser-based widgets
 */

interface ValidateKeyRequest {
  provider: 'openai' | 'replicate' | 'anthropic';
  apiKey: string;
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
    const body: ValidateKeyRequest = req.body;
    const { provider, apiKey } = body;

    if (!provider || !apiKey) {
      return res.status(400).json({ error: 'Provider and apiKey are required' });
    }

    let isValid = false;
    let message = '';

    switch (provider) {
      case 'openai': {
        const response = await fetch('https://api.openai.com/v1/models', {
          headers: { 'Authorization': `Bearer ${apiKey}` },
        });
        isValid = response.ok;
        if (!isValid) {
          const data = await response.json().catch(() => ({}));
          message = data.error?.message || 'Invalid API key';
        }
        break;
      }

      case 'replicate': {
        const response = await fetch('https://api.replicate.com/v1/account', {
          headers: { 'Authorization': `Bearer ${apiKey}` },
        });
        isValid = response.ok;
        if (!isValid) {
          message = response.status === 401 ? 'Invalid API token' : 'Validation failed';
        }
        break;
      }

      case 'anthropic': {
        const response = await fetch('https://api.anthropic.com/v1/models', {
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
        });
        isValid = response.ok;
        if (!isValid) {
          const data = await response.json().catch(() => ({}));
          message = data.error?.message || 'Invalid API key';
        }
        break;
      }

      default:
        return res.status(400).json({ error: 'Invalid provider' });
    }

    return res.status(200).json({
      valid: isValid,
      provider,
      message: isValid ? 'API key is valid' : message,
    });
  } catch (error) {
    console.error('API key validation error:', error);
    return res.status(500).json({
      error: 'Validation failed',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
