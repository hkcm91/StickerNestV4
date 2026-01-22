# StickerNest V4 - Launch To-Do List

**Goal:** Clean up, organize, make scalable, deploy to Vercel + Supabase
**Timeline:** 4 weeks to production-ready
**Philosophy:** Fix what's broken, skip cosmetic changes

---

## Phase 1: Critical Bug Fixes (Week 1)

### 1.1 Widget System Race Conditions
- [ ] **Fix origin validation in WidgetSandboxHost.ts**
  - File: `src/runtime/WidgetSandboxHost.ts:226-243`
  - Issue: Accepts messages from 'null' origin without source check
  - Fix: Check `event.source === this.iframe.contentWindow` FIRST

- [ ] **Fix unmount race condition**
  - File: `src/runtime/WidgetSandboxHost.ts:142-190`
  - Issue: Widget destroyed but still receiving messages
  - Fix: Remove message handler before setting `isDestroyed`

- [ ] **Fix state sync race condition**
  - File: `src/runtime/WidgetSandboxHost.ts:466-481`
  - Issue: State lost if widget modifies before INIT
  - Fix: Queue state patches until INIT complete

- [ ] **Add message queue for ordering**
  - File: `src/runtime/WidgetSandboxHost.ts`
  - Issue: Events lost during iframe operations
  - Fix: Implement message queue with ordering guarantees

### 1.2 Permission Enforcement
- [ ] **Add permission checks to social API handlers**
  - File: `src/runtime/SandboxApiHandlers.ts:24-191`
  - Issue: Any widget can call follow/unfollow
  - Fix: Check `context.permissions` before social actions

- [ ] **Add user consent dialog for sensitive actions**
  - New file: `src/components/WidgetConsentDialog.tsx`
  - Required for: social actions, data access, external API calls

### 1.3 Type Mismatches (Breaks at Runtime)
- [ ] **Fix middleware type errors**
  - File: `server/payments/middleware.ts:197, 201, 209`
  - Issue: References `limits.storageGB`, `limits.bandwidthGB` (don't exist)
  - Fix: Use `limits.maxStorageBytes` and add `maxBandwidthBytes` to TierLimits

- [ ] **Fix manifest.permissions type**
  - File: `src/runtime/WidgetSandboxHost.ts:1004`
  - Issue: Accesses `manifest.permissions` but not in type
  - Fix: Add `permissions?: string[]` to WidgetManifest type

---

## Phase 2: Security & Validation (Week 1-2)

### 2.1 Create Sanitization Utility
- [ ] **Create src/utils/sanitization.ts**
  ```typescript
  export function escapeHtml(text: string): string
  export function sanitizeHtml(html: string): string
  export function sanitizeSvg(svg: string): string
  export function sanitizeUrl(url: string): string
  ```

- [ ] **Fix top 3 XSS vulnerabilities**
  - [ ] `src/widgets/builtin/halo/HaloDocumentWidget.ts` (14 innerHTML)
  - [ ] `src/widgets/builtin/commerce/StorefrontLayoutWidget.ts` (9 innerHTML)
  - [ ] `src/widgets/builtin/NotesWidget.ts` (10 innerHTML)

### 2.2 AI Widget Security
- [ ] **Create post-generation security scanner**
  - New file: `src/ai/WidgetSecurityScanner.ts`
  - Scan for: eval, innerHTML, javascript:, inline handlers
  - Block widgets with critical issues

- [ ] **Add manifest validation**
  - File: `src/runtime/WidgetValidation.ts`
  - Add: Range checks for size, type validation for capabilities
  - Enforce: Semver version format

### 2.3 Pre-commit Hooks
- [ ] **Install husky + lint-staged**
  ```bash
  npm install -D husky lint-staged
  npx husky init
  ```

- [ ] **Configure pre-commit checks**
  - TypeScript: `tsc --noEmit`
  - ESLint: `eslint --fix`
  - Security: Block innerHTML additions without review

---

## Phase 3: Infrastructure Setup (Week 2)

### 3.1 Database Optimization
- [ ] **Increase connection pool**
  - File: `server/config/db.ts`
  - Change: `max: 10` → `max: 50`

- [ ] **Add critical indexes**
  ```sql
  CREATE INDEX idx_canvas_entity_canvas_updated ON "CanvasEntity" ("canvasId", "updatedAt" DESC);
  CREATE INDEX idx_widget_instance_canvas_active ON "WidgetInstance" ("canvasId") WHERE "deletedAt" IS NULL;
  CREATE INDEX idx_session_active ON "Session" ("userId", "expiresAt") WHERE "expiresAt" > NOW();
  ```

- [ ] **Add AI usage tracking table**
  ```prisma
  model AIUsageLog {
    id            String   @id @default(uuid())
    userId        String
    provider      String
    model         String
    operation     String
    inputTokens   Int
    outputTokens  Int
    costUsd       Float
    creditsCharged Int
    latencyMs     Int
    success       Boolean
    createdAt     DateTime @default(now())

    @@index([userId, createdAt])
    @@index([createdAt])
  }
  ```

### 3.2 Redis for Production
- [ ] **Enable distributed rate limiting**
  - File: `server/middleware/rateLimit.middleware.ts`
  - Change: Memory store → Redis store
  - Add: `rate-limiter-flexible` package

- [ ] **Configure cache TTLs**
  - User data: 5 minutes
  - Canvas list: 2 minutes
  - Widget definitions: 1 hour
  - Static assets: 24 hours

### 3.3 Job Queue Upgrade
- [ ] **Install BullMQ**
  ```bash
  npm install bullmq
  ```

- [ ] **Create queue configuration**
  - Image generation: concurrency 5, timeout 2min
  - Video generation: concurrency 2, timeout 10min
  - Export: concurrency 3, timeout 5min

- [ ] **Add retry with exponential backoff**
  - Attempts: 3
  - Backoff: 5s, 15s, 45s

---

## Phase 4: Deploy to Vercel + Supabase (Week 2-3)

### 4.1 Supabase Setup
- [ ] **Create Supabase project**
  - Region: Choose closest to target users
  - Plan: Pro ($25/month) for production

- [ ] **Run Prisma migrations**
  ```bash
  npx prisma migrate deploy
  ```

- [ ] **Enable Row Level Security**
  - Canvas: Users see own + public + collaborated
  - Assets: Users see own only
  - Widgets: Users see own + marketplace public

- [ ] **Configure connection pooling**
  - Enable PgBouncer in Supabase dashboard
  - Use pooler connection string in production

- [ ] **Set up storage buckets**
  - `user-assets` - User uploads
  - `widget-bundles` - Widget packages
  - `canvas-exports` - Export files (with expiry)

### 4.2 Vercel Frontend Setup
- [ ] **Create vercel.json**
  ```json
  {
    "buildCommand": "npm run build",
    "outputDirectory": "dist",
    "framework": "vite",
    "regions": ["iad1"],
    "env": {
      "VITE_SUPABASE_URL": "@supabase-url",
      "VITE_SUPABASE_ANON_KEY": "@supabase-anon-key",
      "VITE_API_URL": "@api-url"
    }
  }
  ```

- [ ] **Configure environment variables**
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_API_URL` (backend URL)
  - `VITE_WS_URL` (WebSocket URL)

- [ ] **Set up preview deployments**
  - Auto-deploy on PR
  - Preview URL per branch

### 4.3 Backend Deployment
- [ ] **Choose backend host** (Options):
  - Railway ($5/month + usage) - Easy
  - Render ($7/month) - Good free tier
  - Fly.io ($0 + usage) - Best for WebSocket

- [ ] **Create Dockerfile**
  ```dockerfile
  FROM node:20-alpine
  WORKDIR /app
  COPY package*.json ./
  RUN npm ci --only=production
  COPY . .
  RUN npm run build
  EXPOSE 3010
  CMD ["npm", "start"]
  ```

- [ ] **Configure environment variables**
  - `DATABASE_URL` (Supabase pooler URL)
  - `REDIS_URL` (Upstash or Redis Cloud)
  - `JWT_ACCESS_SECRET`
  - `JWT_REFRESH_SECRET`
  - `STORAGE_*` (R2 or S3 credentials)
  - `SCALING_MODE=distributed`

### 4.4 CDN Setup
- [ ] **Configure Cloudflare R2**
  - Create bucket for assets
  - Enable public access with custom domain
  - Set cache rules: images 30d, widgets 7d

- [ ] **Add CDN URL to config**
  - File: `server/config/storage.ts`
  - Add: `cdnUrl: process.env.CDN_URL`

### 4.5 WebSocket Configuration
- [ ] **Enable sticky sessions**
  - Required for WebSocket with multiple instances
  - Configure in load balancer (Fly.io/Railway)

- [ ] **Test real-time features**
  - Cursor presence
  - Canvas sync
  - Collaboration

---

## Phase 5: Monitoring & Cost Tracking (Week 3)

### 5.1 Error Tracking
- [ ] **Set up Sentry**
  ```bash
  npm install @sentry/react @sentry/node
  ```

- [ ] **Configure error boundaries**
  - Wrap App in Sentry ErrorBoundary
  - Add to critical components (Canvas, Widgets)

### 5.2 Metrics & Monitoring
- [ ] **Add Prometheus metrics endpoint**
  - File: `server/lib/metrics.ts`
  - Metrics: HTTP requests, WebSocket connections, job queue, DB queries

- [ ] **Create health check improvements**
  - File: `server/routes/health.ts`
  - Check: Database, Redis, Storage, WebSocket server

### 5.3 Cost Tracking Dashboard
- [ ] **Create AI cost tracking**
  - Track cost per API call
  - Alert on spending spikes
  - Daily cost snapshots

- [ ] **Create admin dashboard endpoint**
  - `/api/admin/costs` - Current costs
  - `/api/admin/usage` - Usage by tier
  - `/api/admin/alerts` - Cost alerts

### 5.4 Usage Alerts
- [ ] **Implement user quota warnings**
  - 80% of limit: Warning email/notification
  - 90% of limit: Urgent notification
  - 100% of limit: Block + upgrade prompt

---

## Phase 6: Polish & Launch Prep (Week 4)

### 6.1 Developer Experience
- [ ] **Add path aliases**
  - `@/*` → `src/*`
  - `@components/*` → `src/components/*`
  - `@state/*` → `src/state/*`

- [ ] **Create dev:check script**
  ```json
  "dev:check": "npm run lint && npm run typecheck && npm run test:unit"
  ```

- [ ] **Add ErrorBoundary component**
  - Catch React errors
  - Show friendly error UI
  - Report to Sentry

### 6.2 Performance
- [ ] **Enable lazy loading for routes**
  - Split: LandingPage, MarketplacePage, AdminPage
  - Add: Loading skeletons

- [ ] **Add image optimization**
  - Generate thumbnails on upload
  - Serve WebP when supported
  - Implement srcset for responsive images

### 6.3 Documentation
- [ ] **Update README with deployment steps**
- [ ] **Document environment variables**
- [ ] **Create API documentation** (Swagger already exists)

### 6.4 Testing
- [ ] **Run full E2E test suite**
- [ ] **Test on mobile devices**
- [ ] **Load test with 100 concurrent users**

---

## What We're NOT Doing (Intentionally Skipped)

| Task | Reason |
|------|--------|
| Consolidate stores | Not broken, cosmetic change |
| Reorganize folder structure | Would break imports, no benefit |
| Rewrite working code | Introduces bugs |
| Add comments everywhere | Gets outdated, noise |
| Full TypeScript strict mode | Do incrementally later |
| Refactor large files | Works fine, do later if needed |

---

## Environment Variables Checklist

### Frontend (.env.local)
```env
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_API_URL=https://api.stickernest.com
VITE_WS_URL=wss://api.stickernest.com/ws
VITE_APP_URL=https://stickernest.com
```

### Backend (.env)
```env
# Database
DATABASE_URL=postgresql://user:pass@db.xxx.supabase.co:5432/postgres?pgbouncer=true

# Auth
JWT_ACCESS_SECRET=your-secret-here
JWT_REFRESH_SECRET=your-refresh-secret-here

# Redis
REDIS_URL=redis://default:xxx@xxx.upstash.io:6379

# Storage (R2)
STORAGE_ENDPOINT=https://xxx.r2.cloudflarestorage.com
STORAGE_ACCESS_KEY_ID=xxx
STORAGE_SECRET_ACCESS_KEY=xxx
STORAGE_BUCKET=stickernest-assets
CDN_URL=https://cdn.stickernest.com

# AI (if built-in)
OPENAI_API_KEY=sk-xxx
ANTHROPIC_API_KEY=sk-ant-xxx

# Stripe
STRIPE_SECRET_KEY=sk_live_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx

# Scaling
SCALING_MODE=distributed
NODE_ENV=production
PORT=3010
```

---

## Cost Estimates (Monthly)

| Service | Plan | Cost |
|---------|------|------|
| Supabase | Pro | $25 |
| Vercel | Pro | $20 |
| Railway/Render | Starter | $7-20 |
| Upstash Redis | Pay-as-go | $0-10 |
| Cloudflare R2 | Free tier | $0-5 |
| Sentry | Free tier | $0 |
| **Total** | | **$52-80/month** |

Plus AI costs (variable based on usage).

---

## Launch Checklist

### Before Going Live
- [ ] All critical bugs fixed
- [ ] Security scan passed
- [ ] Error tracking configured
- [ ] Database backed up
- [ ] Monitoring dashboards set up
- [ ] Cost alerts configured
- [ ] Rate limiting enabled
- [ ] CORS configured correctly
- [ ] SSL certificates valid
- [ ] DNS propagated

### Day of Launch
- [ ] Enable production environment
- [ ] Monitor error rates
- [ ] Watch cost dashboard
- [ ] Be ready to scale if needed
- [ ] Have rollback plan ready

---

## Quick Reference: File Locations

```
Critical Bug Fixes:
├── src/runtime/WidgetSandboxHost.ts    # Race conditions, message handling
├── src/runtime/SandboxApiHandlers.ts   # Permission enforcement
├── server/payments/middleware.ts       # Type fixes

Security:
├── src/utils/sanitization.ts           # Create this
├── src/ai/WidgetSecurityScanner.ts     # Create this
├── src/widgets/builtin/*/              # XSS fixes

Infrastructure:
├── server/config/db.ts                 # Connection pool
├── server/lib/queue/                   # BullMQ migration
├── server/middleware/rateLimit.ts      # Redis rate limiting

Deployment:
├── vercel.json                         # Create this
├── Dockerfile                          # Create this
├── .env.example                        # Update this
```

---

*Last updated: 2026-01-21*
*Estimated time to production: 4 weeks*
