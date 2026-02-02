import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createClient } from '@supabase/supabase-js'
import basicSsl from '@vitejs/plugin-basic-ssl'
import path from 'path'
import type { Plugin } from 'vite'

// Simple API middleware plugin for development
function apiMiddleware(): Plugin {
    let replicateKey: string | undefined;
    let openaiKey: string | undefined;
    let anthropicKey: string | undefined;
    let googleKey: string | undefined;

    // Notion & Supabase vars
    let notionClientId: string | undefined;
    let notionClientSecret: string | undefined;
    let supabaseUrl: string | undefined;
    let supabaseServiceKey: string | undefined;

    return {
        name: 'api-middleware',
        config(_, { mode }) {
            // Load env vars during config phase
            const env = loadEnv(mode, process.cwd(), '');
            replicateKey = env.VITE_REPLICATE_API_TOKEN;
            openaiKey = env.VITE_OPENAI_API_KEY;
            anthropicKey = env.VITE_ANTHROPIC_API_KEY;
            anthropicKey = env.VITE_ANTHROPIC_API_KEY;
            googleKey = env.VITE_GOOGLE_API_KEY;

            // Notion & Supabase config
            notionClientId = env.VITE_NOTION_CLIENT_ID;
            notionClientSecret = env.NOTION_CLIENT_SECRET;
            supabaseUrl = env.VITE_SUPABASE_URL;
            // Use service role key for admin access (token retrieval/storage)
            // Fallback to anon key but warn, though anon won't work for admin tasks usually
            supabaseServiceKey = env.SUPABASE_SERVICE_ROLE_KEY || env.VITE_SUPABASE_ANON_KEY;
        },
        configureServer(server) {
            // Security headers
            server.middlewares.use((req, res, next) => {
                res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
                next();
            });

            // ============================================
            // OpenAI API Proxy
            // ============================================
            server.middlewares.use('/api/openai', (req: any, res: any, next: any) => {
                if (req.method === 'GET' && req.url?.includes('/status')) {
                    res.statusCode = openaiKey ? 200 : 404;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ configured: !!openaiKey }));
                    return;
                }

                if (req.method !== 'POST') {
                    return next();
                }

                let body = '';
                req.on('data', (chunk: any) => { body += chunk; });
                req.on('end', async () => {
                    try {
                        const requestBody = JSON.parse(body);
                        const apiKey = openaiKey || requestBody.apiKey;

                        if (!apiKey) {
                            res.statusCode = 401;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'OpenAI API key not configured. Add VITE_OPENAI_API_KEY to .env or pass apiKey in request.' }));
                            return;
                        }
                        console.log('[OpenAI Proxy] Model:', requestBody.model);

                        const response = await fetch('https://api.openai.com/v1/chat/completions', {
                            method: 'POST',
                            headers: {
                                'Authorization': `Bearer ${apiKey}`,
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify(requestBody)
                        });

                        const result = await response.json();

                        if (!response.ok) {
                            console.error('[OpenAI Proxy] Error:', result);
                            res.statusCode = response.status;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify(result));
                            return;
                        }

                        console.log('[OpenAI Proxy] Success, tokens:', result.usage?.total_tokens);
                        res.statusCode = 200;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify(result));
                    } catch (error: any) {
                        console.error('[OpenAI Proxy] Error:', error.message);
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ error: error.message }));
                    }
                });
            });

            // ============================================
            // Anthropic API Proxy
            // ============================================
            server.middlewares.use('/api/anthropic', (req: any, res: any, next: any) => {
                if (req.method === 'GET' && req.url?.includes('/status')) {
                    res.statusCode = anthropicKey ? 200 : 404;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ configured: !!anthropicKey }));
                    return;
                }

                if (req.method !== 'POST') {
                    return next();
                }

                let body = '';
                req.on('data', (chunk: any) => { body += chunk; });
                req.on('end', async () => {
                    try {
                        const requestBody = JSON.parse(body);
                        const apiKey = anthropicKey || requestBody.apiKey;

                        if (!apiKey) {
                            res.statusCode = 401;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'Anthropic API key not configured. Add VITE_ANTHROPIC_API_KEY to .env or pass apiKey in request.' }));
                            return;
                        }
                        console.log('[Anthropic Proxy] Model:', requestBody.model);

                        const response = await fetch('https://api.anthropic.com/v1/messages', {
                            method: 'POST',
                            headers: {
                                'x-api-key': apiKey!,
                                'Content-Type': 'application/json',
                                'anthropic-version': '2023-06-01',
                            },
                            body: JSON.stringify(requestBody)
                        });

                        const result = await response.json();

                        if (!response.ok) {
                            console.error('[Anthropic Proxy] Error:', result);
                            res.statusCode = response.status;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify(result));
                            return;
                        }

                        console.log('[Anthropic Proxy] Success, tokens:', result.usage?.output_tokens);
                        res.statusCode = 200;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify(result));
                    } catch (error: any) {
                        console.error('[Anthropic Proxy] Error:', error.message);
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ error: error.message }));
                    }
                });
            });

            // ============================================
            // Google Gemini API Proxy
            // ============================================
            server.middlewares.use('/api/google', (req: any, res: any, next: any) => {
                if (req.method === 'GET' && req.url?.includes('/status')) {
                    res.statusCode = googleKey ? 200 : 404;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ configured: !!googleKey }));
                    return;
                }

                if (req.method !== 'POST') {
                    return next();
                }

                let body = '';
                req.on('data', (chunk: any) => { body += chunk; });
                req.on('end', async () => {
                    try {
                        const requestBody = JSON.parse(body);
                        const model = requestBody.model || 'gemini-1.5-flash';
                        const apiKey = googleKey || requestBody.apiKey;

                        if (!apiKey) {
                            res.statusCode = 401;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'Google API key not configured. Add VITE_GOOGLE_API_KEY to .env or pass apiKey in request.' }));
                            return;
                        }
                        console.log('[Google Proxy] Model:', model);

                        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

                        const response = await fetch(apiUrl, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({
                                contents: requestBody.contents,
                                generationConfig: requestBody.generationConfig,
                            })
                        });

                        const result = await response.json();

                        if (!response.ok) {
                            console.error('[Google Proxy] Error:', result);
                            res.statusCode = response.status;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify(result));
                            return;
                        }

                        console.log('[Google Proxy] Success');
                        res.statusCode = 200;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify(result));
                    } catch (error: any) {
                        console.error('[Google Proxy] Error:', error.message);
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ error: error.message }));
                    }
                });
            });

            // ============================================
            // Replicate API Proxy
            // ============================================
            server.middlewares.use('/api/replicate', (req: any, res: any, next: any) => {
                if (req.method !== 'POST') {
                    return next();
                }

                let body = '';
                req.on('data', (chunk: any) => { body += chunk; });
                req.on('end', async () => {
                    try {
                        const { prompt, model, max_tokens, temperature, system_prompt, apiKey: requestKey } = JSON.parse(body);
                        const apiKey = replicateKey || requestKey;

                        console.log('[API Proxy] Request received, API key present:', !!apiKey);

                        if (!apiKey) {
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'Replicate API token not configured in .env or request body' }));
                            return;
                        }

                        // Use Replicate's model-based API endpoint
                        const modelToUse = model || 'meta/meta-llama-3-70b-instruct';

                        // Handle version if present (owner/model:version)
                        const [modelPath] = modelToUse.split(':');
                        const parts = modelPath.split('/');

                        let owner, name;
                        if (parts.length >= 2) {
                            owner = parts[0];
                            name = parts.slice(1).join('/');
                        } else {
                            console.warn('[API Proxy] Model string missing owner:', modelToUse);
                            owner = 'meta';
                            name = modelToUse;
                        }

                        const apiUrl = `https://api.replicate.com/v1/models/${owner}/${name}/predictions`;
                        console.log('[API Proxy] Model:', modelToUse);
                        console.log('[API Proxy] URL:', apiUrl);

                        const fullPrompt = system_prompt ? `${system_prompt}\n\n${prompt}` : prompt;

                        // Build input based on model type
                        const input: Record<string, any> = {
                            prompt: fullPrompt,
                            temperature: temperature || 0.6,
                            top_p: 0.9,
                        };

                        // Add token limits - use max_new_tokens which is most common for recent models
                        const tokenLimit = max_tokens || 2048;
                        input.max_new_tokens = tokenLimit;

                        // Some models need system_prompt separately
                        if (system_prompt) {
                            input.system_prompt = system_prompt;
                        }

                        console.log('[API Proxy] Sending request...');

                        // First request - start prediction
                        const response = await fetch(apiUrl, {
                            method: 'POST',
                            headers: {
                                'Authorization': `Token ${apiKey}`,
                                'Content-Type': 'application/json',
                                'Prefer': 'wait=60'
                            },
                            body: JSON.stringify({ input })
                        });

                        let result = await response.json();
                        console.log('[API Proxy] Response status:', response.status);

                        if (!response.ok) {
                            console.error('[API Proxy] API Error:', JSON.stringify(result, null, 2));

                            let errorMsg = `Model "${modelToUse}" failed. `;
                            if (result.detail) {
                                errorMsg += result.detail;
                            } else if (result.error) {
                                errorMsg += result.error;
                            } else {
                                errorMsg += 'Try a different model like llama-3.1-70b or mixtral-8x7b.';
                            }

                            res.statusCode = response.status;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({
                                error: errorMsg,
                                model: modelToUse,
                                details: result
                            }));
                            return;
                        }

                        console.log('[API Proxy] Prediction status:', result.status);

                        // Poll for completion if not done
                        let pollCount = 0;
                        const maxPolls = 90; // Max 3 minutes of polling (2s intervals)

                        while (result.status === 'starting' || result.status === 'processing') {
                            if (pollCount >= maxPolls) {
                                throw new Error('Generation timed out - try a faster model like llama-3.1-8b');
                            }

                            await new Promise(resolve => setTimeout(resolve, 2000));
                            pollCount++;

                            if (pollCount % 5 === 0) {
                                console.log('[API Proxy] Still waiting...', pollCount * 2, 'seconds');
                            }

                            const pollResponse = await fetch(result.urls.get, {
                                headers: { 'Authorization': `Token ${apiKey}` }
                            });
                            result = await pollResponse.json();
                        }

                        if (result.status === 'failed') {
                            console.error('[API Proxy] Generation failed:', result.error);
                            throw new Error(result.error || 'Generation failed - try a different model');
                        }

                        if (result.status === 'canceled') {
                            throw new Error('Generation was canceled');
                        }

                        // Extract output
                        let output = '';
                        if (result.output) {
                            if (Array.isArray(result.output)) {
                                output = result.output.join('');
                            } else if (typeof result.output === 'string') {
                                output = result.output;
                            } else if (typeof result.output === 'object') {
                                output = result.output.text || result.output.content || JSON.stringify(result.output);
                            }
                        }

                        console.log('[API Proxy] ✓ Success! Output length:', output.length, 'chars');
                        res.statusCode = 200;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ output, raw: result }));
                    } catch (error: any) {
                        console.error('[API Proxy] Error:', error.message);
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ error: error.message }));
                    }
                });
            });

            // ============================================
            // AI Image Generation Proxy (for AI Image Studio Widget)
            // ============================================
            server.middlewares.use('/api/image-generation', (req: any, res: any, next: any) => {
                // Handle preflight
                if (req.method === 'OPTIONS') {
                    res.setHeader('Access-Control-Allow-Origin', '*');
                    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
                    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
                    res.statusCode = 200;
                    res.end();
                    return;
                }

                if (req.method !== 'POST') return next();

                res.setHeader('Access-Control-Allow-Origin', '*');

                let body = '';
                req.on('data', (chunk: any) => { body += chunk; });
                req.on('end', async () => {
                    try {
                        const { provider, model, prompt, width, height, steps, guidance, seed, quality, apiKey } = JSON.parse(body);

                        console.log('[Image Generation] Request:', { provider, model, hasApiKey: !!apiKey, hasEnvKey: provider === 'openai' ? !!openaiKey : !!replicateKey });

                        if (!provider) {
                            res.statusCode = 400;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'Provider is required' }));
                            return;
                        }

                        if (!prompt) {
                            res.statusCode = 400;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'Prompt is required' }));
                            return;
                        }

                        if (provider === 'openai') {
                            const key = apiKey || openaiKey;
                            if (!key) {
                                console.log('[Image Generation] No OpenAI key: userKey=' + !!apiKey + ', envKey=' + !!openaiKey);
                                res.statusCode = 401;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({ error: 'No OpenAI API key. Enter your key in Settings (gear icon) or add VITE_OPENAI_API_KEY to .env' }));
                                return;
                            }

                            const modelToUse = model || 'dall-e-3';
                            let size = '1024x1024';
                            if (modelToUse === 'dall-e-3') {
                                if (width && height) {
                                    if (width === height) size = '1024x1024';
                                    else if (width > height) size = '1792x1024';
                                    else size = '1024x1792';
                                }
                            }

                            const requestBody: Record<string, any> = {
                                model: modelToUse,
                                prompt,
                                n: 1,
                                size,
                            };
                            if (modelToUse === 'dall-e-3') {
                                requestBody.quality = quality || 'standard';
                            }

                            const response = await fetch('https://api.openai.com/v1/images/generations', {
                                method: 'POST',
                                headers: {
                                    'Authorization': `Bearer ${key}`,
                                    'Content-Type': 'application/json',
                                },
                                body: JSON.stringify(requestBody),
                            });

                            if (!response.ok) {
                                const errData: any = await response.json().catch(() => ({}));
                                res.statusCode = response.status;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({ error: errData.error?.message || 'OpenAI API error' }));
                                return;
                            }

                            const data: any = await response.json();
                            res.statusCode = 200;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({
                                success: true,
                                imageUrl: data.data[0].url,
                                revisedPrompt: data.data[0].revised_prompt,
                                provider: 'openai',
                                model: modelToUse,
                            }));
                        } else if (provider === 'replicate') {
                            const key = apiKey || replicateKey;
                            if (!key) {
                                console.log('[Image Generation] No Replicate key: userKey=' + !!apiKey + ', envKey=' + !!replicateKey);
                                res.statusCode = 401;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({ error: 'No Replicate API token. Enter your key in Settings (gear icon) or add VITE_REPLICATE_API_TOKEN to .env' }));
                                return;
                            }

                            const modelToUse = model || 'black-forest-labs/flux-schnell';
                            const input: Record<string, any> = {
                                prompt,
                                width: width || 1024,
                                height: height || 1024,
                            };
                            if (steps) input.num_inference_steps = steps;
                            if (guidance) input.guidance_scale = guidance;
                            if (seed) input.seed = seed;

                            // Create prediction
                            console.log('[Image Generation] Creating Replicate prediction for model:', modelToUse);
                            const predResponse = await fetch('https://api.replicate.com/v1/predictions', {
                                method: 'POST',
                                headers: {
                                    'Authorization': `Token ${key}`,
                                    'Content-Type': 'application/json',
                                },
                                body: JSON.stringify({ model: modelToUse, input }),
                            });

                            if (!predResponse.ok) {
                                const errData: any = await predResponse.json().catch(() => ({}));
                                console.log('[Image Generation] Replicate error:', predResponse.status, errData);
                                res.statusCode = predResponse.status;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({ error: errData.detail || errData.error || 'Replicate API error' }));
                                return;
                            }

                            let prediction: any = await predResponse.json();
                            console.log('[Image Generation] Prediction created:', prediction.id, prediction.status);

                            // Poll for completion
                            let attempts = 0;
                            while (prediction.status !== 'succeeded' && prediction.status !== 'failed' && attempts < 120) {
                                await new Promise(r => setTimeout(r, 1000));
                                const pollResp = await fetch(`https://api.replicate.com/v1/predictions/${prediction.id}`, {
                                    headers: { 'Authorization': `Token ${key}` },
                                });
                                prediction = await pollResp.json();
                                attempts++;
                                if (attempts % 5 === 0) console.log('[Image Generation] Polling attempt', attempts, '- status:', prediction.status);
                            }

                            if (prediction.status === 'failed') {
                                res.statusCode = 500;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({ error: prediction.error || 'Generation failed' }));
                                return;
                            }

                            const imageUrl = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
                            res.statusCode = 200;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({
                                success: true,
                                imageUrl,
                                seed,
                                provider: 'replicate',
                                model: modelToUse,
                            }));
                        } else {
                            res.statusCode = 400;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'Invalid provider' }));
                        }
                    } catch (error: any) {
                        console.error('[Image Generation] Error:', error.message);
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ error: error.message }));
                    }
                });
            });

            // ============================================
            // API Key Validation Proxy (for AI Image Studio Widget)
            // ============================================
            server.middlewares.use('/api/validate-api-key', (req: any, res: any, next: any) => {
                // Handle preflight
                if (req.method === 'OPTIONS') {
                    res.setHeader('Access-Control-Allow-Origin', '*');
                    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
                    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
                    res.statusCode = 200;
                    res.end();
                    return;
                }

                if (req.method !== 'POST') return next();

                res.setHeader('Access-Control-Allow-Origin', '*');

                let body = '';
                req.on('data', (chunk: any) => { body += chunk; });
                req.on('end', async () => {
                    try {
                        const { provider, apiKey } = JSON.parse(body);

                        if (!provider || !apiKey) {
                            res.statusCode = 400;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'Provider and apiKey are required' }));
                            return;
                        }

                        let isValid = false;
                        let message = '';

                        if (provider === 'openai') {
                            const response = await fetch('https://api.openai.com/v1/models', {
                                headers: { 'Authorization': `Bearer ${apiKey}` },
                            });
                            isValid = response.ok;
                            if (!isValid) {
                                const data: any = await response.json().catch(() => ({}));
                                message = data.error?.message || 'Invalid API key';
                            }
                        } else if (provider === 'replicate') {
                            console.log('[API Validation] Validating Replicate key starting with:', apiKey.substring(0, 5) + '...');
                            const response = await fetch('https://api.replicate.com/v1/account', {
                                headers: { 'Authorization': `Token ${apiKey}` },
                            });
                            console.log('[API Validation] Replicate response:', response.status);
                            isValid = response.ok;
                            if (!isValid) {
                                const errBody = await response.text().catch(() => '');
                                console.log('[API Validation] Replicate error body:', errBody);
                                message = 'Invalid API token (status: ' + response.status + ')';
                            }
                        } else if (provider === 'anthropic') {
                            const response = await fetch('https://api.anthropic.com/v1/models', {
                                headers: {
                                    'x-api-key': apiKey,
                                    'anthropic-version': '2023-06-01',
                                },
                            });
                            isValid = response.ok;
                            if (!isValid) {
                                const data: any = await response.json().catch(() => ({}));
                                message = data.error?.message || 'Invalid API key';
                            }
                        } else {
                            res.statusCode = 400;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'Invalid provider' }));
                            return;
                        }

                        res.statusCode = 200;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({
                            valid: isValid,
                            provider,
                            message: isValid ? 'API key is valid' : message,
                        }));
                    } catch (error: any) {
                        console.error('[API Key Validation] Error:', error.message);
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ error: error.message }));
                    }
                });
            });

            // ============================================
            // Notion API Proxy & Auth Handler
            // ============================================

            // Helper to get user ID from request (supports dev mode via X-Dev-User-Id header)
            const getNotionUserId = async (req: any, supabaseAdmin: any): Promise<string | null> => {
                // Check for dev mode header first
                const devUserId = req.headers['x-dev-user-id'];
                if (devUserId && typeof devUserId === 'string') {
                    console.log('[Notion Proxy] Using dev mode user:', devUserId);
                    return devUserId;
                }

                // Try to get user from auth header
                const authHeader = req.headers.authorization;
                if (authHeader && authHeader.startsWith('Bearer ')) {
                    const accessToken = authHeader.replace('Bearer ', '');
                    try {
                        const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(accessToken);
                        if (!authError && user) {
                            return user.id;
                        }
                    } catch (e) {
                        console.warn('[Notion Proxy] Auth token validation failed:', e);
                    }
                }

                return null;
            };

            // GET /api/notion/status - Check Notion connection status
            server.middlewares.use('/api/notion/status', async (req: any, res: any, next: any) => {
                if (req.method !== 'GET') return next();

                if (!supabaseUrl || !supabaseServiceKey) {
                    res.statusCode = 500;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ success: false, error: 'Supabase configuration missing' }));
                    return;
                }

                try {
                    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
                        auth: { persistSession: false }
                    });

                    const userId = await getNotionUserId(req, supabaseAdmin);
                    if (!userId) {
                        res.statusCode = 200;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ success: true, connected: false }));
                        return;
                    }

                    // Get integration
                    const { data, error: dbError } = await supabaseAdmin
                        .from('user_integrations')
                        .select('id, user_id, provider, access_token, metadata, status, token_expires_at, created_at')
                        .eq('user_id', userId)
                        .eq('provider', 'notion')
                        .single();

                    if (dbError || !data) {
                        res.statusCode = 200;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ success: true, connected: false }));
                        return;
                    }

                    // Check if token is expired
                    const isExpired = data.token_expires_at
                        ? new Date(data.token_expires_at) < new Date()
                        : false;

                    res.statusCode = 200;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({
                        success: true,
                        connected: true,
                        expired: isExpired,
                        status: data.status,
                        workspaceName: data.metadata?.workspaceName || null,
                        workspaceIcon: data.metadata?.workspaceIcon || null,
                        connectedAt: data.created_at
                    }));

                } catch (error: any) {
                    console.error('[Notion Status] Error:', error);
                    res.statusCode = 500;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ success: false, error: 'Internal server error' }));
                }
            });

            // GET /api/notion/token - Retrieve Notion access token
            server.middlewares.use('/api/notion/token', async (req: any, res: any, next: any) => {
                if (req.method !== 'GET') return next();

                if (!supabaseUrl || !supabaseServiceKey) {
                    res.statusCode = 500;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ error: 'Supabase configuration missing' }));
                    return;
                }

                try {
                    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
                        auth: { persistSession: false }
                    });

                    const userId = await getNotionUserId(req, supabaseAdmin);
                    if (!userId) {
                        res.statusCode = 401;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ error: 'Authentication required' }));
                        return;
                    }

                    // Get integration
                    const { data, error: dbError } = await supabaseAdmin
                        .from('user_integrations')
                        .select('id, user_id, provider, access_token, metadata, status')
                        .eq('user_id', userId)
                        .eq('provider', 'notion')
                        .single();

                    if (dbError) {
                        if (dbError.code === 'PGRST116') {
                            res.statusCode = 404;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ error: 'Notion integration not found', code: 'NOT_CONNECTED' }));
                            return;
                        }
                        throw dbError;
                    }

                    if (data.status !== 'active') {
                        res.statusCode = 403;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ error: 'Integration inactive', code: 'INTEGRATION_INACTIVE' }));
                        return;
                    }

                    // Return token
                    res.statusCode = 200;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({
                        access_token: data.access_token,
                        workspace_id: data.metadata?.workspaceId || '',
                        workspace_name: data.metadata?.workspaceName || 'Unknown'
                    }));

                } catch (error: any) {
                    console.error('[Notion Proxy] Error:', error);
                    res.statusCode = 500;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ error: 'Internal server error' }));
                }
            });

            server.middlewares.use('/api/auth/notion/callback', async (req: any, res: any, next: any) => {
                if (req.method !== 'GET') return next();

                // Use inherited variables from config()


                // Helper to redirect with error
                const protocol = req.headers['x-forwarded-proto'] || 'http';
                const host = req.headers.host || 'localhost:3000';
                const baseUrl = `${protocol}://${host}`;

                const redirectError = (error: string, desc: string) => {
                    const url = new URL('/settings/integrations', baseUrl);
                    url.searchParams.set('notion_error', error);
                    url.searchParams.set('notion_error_description', desc);
                    res.statusCode = 302;
                    res.setHeader('Location', url.toString());
                    res.end();
                };

                if (!notionClientId || !notionClientSecret || !supabaseUrl || !supabaseServiceKey) {
                    console.error('[Notion Callback] Missing credentials');
                    return redirectError('server_configuration', 'Missing credentials');
                }

                // Parse query
                // Note: req.url is just the path+query, e.g. /api/auth/notion/callback?code=...
                // We construct a full URL to parse it easily
                const fullUrl = new URL(req.url, baseUrl);
                const code = fullUrl.searchParams.get('code');
                const state = fullUrl.searchParams.get('state');
                const error = fullUrl.searchParams.get('error');

                if (error) {
                    return redirectError(error, fullUrl.searchParams.get('error_description') || '');
                }

                if (!code || !state) {
                    return redirectError('missing_params', 'Code or state missing');
                }

                // Extract user ID from state (state format: "random:userId")
                let userId: string | undefined;
                if (state.includes(':')) {
                    const parts = state.split(':');
                    if (parts.length >= 2) userId = parts[1];
                }

                if (!userId) {
                    // Try to get from cookie if state doesn't have it (fallback)
                    // Simple cookie parsing
                    const cookieHeader = req.headers.cookie || '';
                    const cookies: Record<string, string> = {};
                    cookieHeader.split(';').forEach((c: string) => {
                        const [k, v] = c.trim().split('=');
                        if (k && v) cookies[k] = v;
                    });
                    // Try standard supabase cookie names
                    const accessToken = cookies['sb-access-token'] ||
                        cookies[`sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`];

                    if (accessToken) {
                        try {
                            const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, { auth: { persistSession: false } });
                            const { data: { user } } = await supabaseAdmin.auth.getUser(accessToken);
                            if (user) userId = user.id;
                        } catch (e) { console.warn('Cookie auth failed', e); }
                    }
                }

                if (!userId) {
                    return redirectError('authentication', 'User not authenticated');
                }

                try {
                    // Exchange code
                    const redirectUri = `${baseUrl}/api/auth/notion/callback`;
                    const tokenResp = await fetch('https://api.notion.com/v1/oauth/token', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Basic ${Buffer.from(`${notionClientId}:${notionClientSecret}`).toString('base64')}`
                        },
                        body: JSON.stringify({
                            grant_type: 'authorization_code',
                            code,
                            redirect_uri: redirectUri
                        })
                    });

                    const tokenData = await tokenResp.json();

                    if (!tokenResp.ok) {
                        console.error('[Notion Callback] Token exchange error:', tokenData);
                        return redirectError(tokenData.error || 'token_exchange', tokenData.error_description || 'Failed to exchange token');
                    }

                    // Save to Supabase
                    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, { auth: { persistSession: false } });

                    const metadata = {
                        workspaceId: tokenData.workspace_id,
                        workspaceName: tokenData.workspace_name || 'Unnamed Workspace',
                        workspaceIcon: tokenData.workspace_icon,
                        botId: tokenData.bot_id,
                        ownerType: tokenData?.owner?.type,
                        ownerName: tokenData?.owner?.user?.name,
                        connectedAt: new Date().toISOString()
                    };

                    const { error: dbError } = await supabaseAdmin.from('user_integrations').upsert({
                        user_id: userId,
                        provider: 'notion',
                        access_token: tokenData.access_token,
                        metadata,
                        status: 'active',
                        last_sync_at: new Date().toISOString(),
                        error_message: null
                    }, { onConflict: 'user_id,provider' });

                    if (dbError) {
                        console.error('[Notion Callback] DB Error:', dbError);
                        return redirectError('database', 'Failed to save integration');
                    }

                    // Success redirect
                    const successUrl = new URL('/settings/integrations', baseUrl);
                    successUrl.searchParams.set('notion_connected', 'true');
                    successUrl.searchParams.set('workspace_name', metadata.workspaceName);

                    res.statusCode = 302;
                    res.setHeader('Location', successUrl.toString());
                    res.end();

                } catch (e: any) {
                    console.error('[Notion Callback] Unexpected error:', e);
                    return redirectError('unexpected', e.message);
                }
            });


        }
    };
}

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => ({
    plugins: [
        react(),
        // Only use apiMiddleware in dev mode (not during build)
        ...(command === 'serve' ? [apiMiddleware()] : []),
        // HTTPS for WebXR development with Meta Quest Link (only when XR_DEV=true)
        ...(command === 'serve' && process.env.XR_DEV === 'true' ? [basicSsl()] : []),
    ],
    // Strip console.log/debug in production to prevent data exposure
    esbuild: {
        drop: mode === 'production' ? ['console', 'debugger'] : [],
    },
    server: {
        port: 3000,
        host: true,
        open: true,
        proxy: {
            // Proxy API requests to the backend server
            // Excludes routes handled by apiMiddleware (openai, anthropic, google, replicate)
            '/api/auth': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/canvas': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/marketplace': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/ai': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/upload': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/events': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/jobs': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/payments': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/embed': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/user': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/health': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/docs': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/social': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            '/api/search': {
                target: 'http://localhost:3001',
                changeOrigin: true,
            },
            // WebSocket proxy
            '/ws': {
                target: 'ws://localhost:3001',
                ws: true,
            },
        },
    },
    build: {
        sourcemap: true,
        rollupOptions: {
            output: {
                manualChunks(id: string) {
                    // Split node_modules into logical chunks while keeping React together
                    // to avoid useLayoutEffect undefined errors
                    if (id.includes('node_modules')) {
                        // React core must stay together to prevent ordering issues
                        if (id.includes('/react/') || id.includes('/react-dom/') ||
                            id.includes('/scheduler/') || id.includes('react-reconciler')) {
                            return 'vendor-react';
                        }

                        // Three.js ecosystem (large 3D library)
                        if (id.includes('/three/') || id.includes('/@react-three/') ||
                            id.includes('/troika') || id.includes('/meshline') ||
                            id.includes('/camera-controls') || id.includes('/maath')) {
                            return 'vendor-three';
                        }

                        // Supabase and related auth/database
                        if (id.includes('/@supabase/') || id.includes('/supabase')) {
                            return 'vendor-supabase';
                        }

                        // Animation and motion libraries
                        if (id.includes('/framer-motion/') || id.includes('/@motionone/') ||
                            id.includes('/popmotion/') || id.includes('/gsap/')) {
                            return 'vendor-motion';
                        }

                        // Date utilities
                        if (id.includes('/date-fns/') || id.includes('/dayjs/')) {
                            return 'vendor-dates';
                        }

                        // Markdown and rich text
                        if (id.includes('/marked/') || id.includes('/prismjs/') ||
                            id.includes('/highlight.js/') || id.includes('/@codemirror/')) {
                            return 'vendor-editor';
                        }

                        // UI component libraries
                        if (id.includes('/radix-ui/') || id.includes('/@radix/') ||
                            id.includes('/headlessui/')) {
                            return 'vendor-ui';
                        }

                        // Zustand and state management
                        if (id.includes('/zustand/') || id.includes('/immer/')) {
                            return 'vendor-state';
                        }

                        // Everything else stays in vendor
                        return 'vendor';
                    }

                    // Split builtin widgets by category
                    if (id.includes('/widgets/builtin/')) {
                        if (id.includes('/commerce/')) return 'widgets-commerce';
                        if (id.includes('/social/')) return 'widgets-social';
                        if (id.includes('/automation/')) return 'widgets-automation';
                        if (id.includes('/signin/')) return 'widgets-signin';
                        if (id.includes('/grocery/')) return 'widgets-grocery';
                        if (id.includes('/halo/')) return 'widgets-halo';
                        if (id.includes('/wizards/')) return 'widgets-wizards';
                        // Split large core widgets individually
                        if (id.includes('JitsiMeetWidget')) return 'widgets-jitsi';
                        if (id.includes('ShelfWidget')) return 'widgets-shelf';
                        if (id.includes('SignalTesterWidget')) return 'widgets-signal';
                        if (id.includes('BubbleHunterWidget')) return 'widgets-bubbles';
                        if (id.includes('BubblesWidget')) return 'widgets-bubbles';
                        if (id.includes('RetroTVWidget')) return 'widgets-media';
                        if (id.includes('WebcamWidget')) return 'widgets-media';
                        if (id.includes('TextToolWidgetV2')) return 'widgets-design-v2';
                        if (id.includes('ShapeToolWidgetV2')) return 'widgets-design-v2';
                        if (id.includes('ImageToolWidgetV2')) return 'widgets-design-v2';
                        if (id.includes('TikTokPlaylistWidget')) return 'widgets-tiktok';
                        if (id.includes('AIBrainWidget')) return 'widgets-ai';
                        if (id.includes('ContainerWidget')) return 'widgets-container';
                        if (id.includes('CollaboratorListWidget')) return 'widgets-collab';
                        if (id.includes('ViewSwitcherWidget')) return 'widgets-collab';
                        if (id.includes('OBSControlWidget')) return 'widgets-stream';
                        if (id.includes('StreamAlertWidget')) return 'widgets-stream';
                        if (id.includes('ViewerCountWidget')) return 'widgets-stream';
                        // Remaining core widgets
                        return 'widgets-core';
                    }

                    // Split other widget directories
                    if (id.includes('/widgets/FormFlow')) return 'widgets-formflow';
                    if (id.includes('/widgets/BusinessCardLayout')) return 'widgets-businesscard';
                    if (id.includes('/widgets/ImageGenPipeline')) return 'widgets-imagegen';
                    if (id.includes('/widgets/PreviewExport')) return 'widgets-preview';
                    if (id.includes('/widgets/DashboardBuilder')) return 'widgets-dashboard';

                    // Split AI modules
                    if (id.includes('/src/ai/')) {
                        return 'ai-core';
                    }

                    // Split runtime
                    if (id.includes('/src/runtime/')) {
                        return 'runtime';
                    }

                    // Don't group pages - let Vite handle lazy-loading naturally
                },
            },
        },
        chunkSizeWarningLimit: 600,
    },
    publicDir: 'public',
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src')
        },
        dedupe: ['react', 'react-dom', 'three', '@react-three/fiber', '@react-three/drei', '@react-three/xr']
    },
    optimizeDeps: {
        include: [
            'three',
            '@react-three/fiber',
            '@react-three/drei',
            '@react-three/xr',
            'react-reconciler'
        ],
        esbuildOptions: {
            // Ensure consistent handling of these packages
            target: 'esnext'
        }
    }
}))
