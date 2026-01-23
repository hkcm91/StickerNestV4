// src/vercel-handler.ts
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { PrismaClient } from "@prisma/client";
var app = express();
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
var allowedOrigins = [
  "http://localhost:5173",
  "https://stickernest-frontend.vercel.app",
  process.env.CORS_ORIGIN
].filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.some((allowed) => origin?.includes(allowed))) {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"]
}));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
var prisma = null;
var getPrisma = () => {
  if (!prisma && process.env.DATABASE_URL) {
    prisma = new PrismaClient();
  }
  return prisma;
};
app.get("/health", async (_req, res) => {
  const p = getPrisma();
  let dbStatus = "not configured";
  if (p) {
    try {
      await p.$queryRaw`SELECT 1`;
      dbStatus = "connected";
    } catch (error) {
      dbStatus = "error: " + (error instanceof Error ? error.message : String(error));
    }
  }
  res.json({
    status: "healthy",
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    version: "2.0.0",
    services: {
      database: dbStatus,
      storage: process.env.STORAGE_ENDPOINT ? "configured" : "not configured",
      ai: process.env.ANTHROPIC_API_KEY ? "configured" : "not configured"
    }
  });
});
app.get("/api/health", async (_req, res) => {
  const p = getPrisma();
  const dbHealthy = p ? await p.$queryRaw`SELECT 1`.then(() => true).catch(() => false) : false;
  res.status(dbHealthy || !process.env.DATABASE_URL ? 200 : 503).json({
    success: true,
    status: dbHealthy ? "healthy" : "degraded",
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    version: "2.0.0"
  });
});
app.get("/api", (_req, res) => {
  res.json({
    success: true,
    message: "StickerNest v2 API",
    version: "2.0.0",
    documentation: "/api/docs",
    note: "Full API requires environment variables to be configured"
  });
});
app.post("/api/auth/register", async (req, res) => {
  const p = getPrisma();
  if (!p) {
    return res.status(503).json({ success: false, message: "Database not configured" });
  }
  res.status(501).json({ success: false, message: "Auth not implemented in minimal mode" });
});
app.post("/api/auth/login", async (req, res) => {
  const p = getPrisma();
  if (!p) {
    return res.status(503).json({ success: false, message: "Database not configured" });
  }
  res.status(501).json({ success: false, message: "Auth not implemented in minimal mode" });
});
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found. The full API requires environment variables to be configured.",
    documentation: "/api"
  });
});
function handler(req, res) {
  return app(req, res);
}
export {
  handler as default
};
