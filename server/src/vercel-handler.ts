import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { PrismaClient } from '@prisma/client';

// Create Express app
const app = express();

// Security middleware
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// CORS - allow the frontend
const allowedOrigins = [
    'http://localhost:5173',
    'https://stickernest-frontend.vercel.app',
    process.env.CORS_ORIGIN
].filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.some(allowed => origin?.includes(allowed as string))) {
            callback(null, true);
        } else {
            callback(null, true); // Allow all for now
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Parse JSON
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Initialize Prisma lazily
let prisma: PrismaClient | null = null;
const getPrisma = () => {
    if (!prisma && process.env.DATABASE_URL) {
        prisma = new PrismaClient();
    }
    return prisma;
};

// Health check
app.get('/health', async (_req, res) => {
    const p = getPrisma();
    let dbStatus = 'not configured';

    if (p) {
        try {
            await p.$queryRaw`SELECT 1`;
            dbStatus = 'connected';
        } catch (error) {
            dbStatus = 'error: ' + (error instanceof Error ? error.message : String(error));
        }
    }

    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '2.0.0',
        services: {
            database: dbStatus,
            storage: process.env.STORAGE_ENDPOINT ? 'configured' : 'not configured',
            ai: process.env.ANTHROPIC_API_KEY ? 'configured' : 'not configured'
        }
    });
});

// API health check (Kubernetes style)
app.get('/api/health', async (_req, res) => {
    const p = getPrisma();
    const dbHealthy = p ? await p.$queryRaw`SELECT 1`.then(() => true).catch(() => false) : false;

    res.status(dbHealthy || !process.env.DATABASE_URL ? 200 : 503).json({
        success: true,
        status: dbHealthy ? 'healthy' : 'degraded',
        timestamp: new Date().toISOString(),
        version: '2.0.0'
    });
});

// API info
app.get('/api', (_req, res) => {
    res.json({
        success: true,
        message: 'StickerNest v2 API',
        version: '2.0.0',
        documentation: '/api/docs',
        note: 'Full API requires environment variables to be configured'
    });
});

// Auth routes - stub for now
app.post('/api/auth/register', async (req, res) => {
    const p = getPrisma();
    if (!p) {
        return res.status(503).json({ success: false, message: 'Database not configured' });
    }
    // Stub - would need full auth implementation
    res.status(501).json({ success: false, message: 'Auth not implemented in minimal mode' });
});

app.post('/api/auth/login', async (req, res) => {
    const p = getPrisma();
    if (!p) {
        return res.status(503).json({ success: false, message: 'Database not configured' });
    }
    res.status(501).json({ success: false, message: 'Auth not implemented in minimal mode' });
});

// Catch all
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found. The full API requires environment variables to be configured.',
        documentation: '/api'
    });
});

export default function handler(req: any, res: any) {
    return app(req, res);
}
