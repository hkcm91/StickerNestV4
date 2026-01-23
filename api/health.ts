/**
 * StickerNest API Health Check
 * Returns API status for monitoring
 */

export default async function handler(req: any, res: any) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    res.status(200).json({
        success: true,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '4.0.0',
        services: {
            ai: process.env.ANTHROPIC_API_KEY ? 'configured' : 'not configured',
            replicate: process.env.REPLICATE_API_TOKEN ? 'configured' : 'not configured',
            supabase: process.env.VITE_SUPABASE_URL ? 'configured' : 'not configured'
        }
    });
}
