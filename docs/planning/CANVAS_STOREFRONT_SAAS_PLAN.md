# Canvas Storefront & SaaS Platform Plan

> Enabling StickerNest creators to turn their canvases into storefronts or SaaS products using widget pipelines.

## Executive Summary

StickerNest already has a solid foundation for commerce:
- ✅ Stripe integration (subscriptions, one-time purchases, Connect payouts)
- ✅ Customer authentication (magic link, email/password)
- ✅ Widget pipeline system (ports, I/O, event bus, transforms)
- ✅ Canvas sharing (public/unlisted/private, slugs, embeds)
- ✅ Database models (products, orders, subscriptions, coupons, content gates)

**What's needed**: High-level commerce widgets, customer self-service UI, async pipeline support, and feature gating enforcement.

---

## Current State Assessment

### Authentication
| Feature | Status | Notes |
|---------|--------|-------|
| Creator OAuth (Google, GitHub, Discord) | ✅ Done | `/server/services/auth.service.ts` |
| Customer email/password | ✅ Done | `/server/controllers/commerce/customer-auth.controller.ts` |
| Customer magic link (24hr) | ✅ Done | Per-canvas customer namespace |
| Customer OAuth | ❌ Missing | Planned but not implemented |
| Session management | ✅ Done | JWT + httpOnly cookies |

### Payments & Billing
| Feature | Status | Notes |
|---------|--------|-------|
| Stripe Checkout | ✅ Done | Session-based checkout |
| One-time purchases | ✅ Done | CanvasProduct model |
| Subscription billing | ⚠️ Partial | Backend ready, no management UI |
| Stripe Connect (creator payouts) | ✅ Done | 15% platform fee default |
| Webhook handling | ✅ Done | `/server/payments/stripe.ts` |
| Coupon/discount codes | ✅ Done | CanvasCoupon model |
| Payment method management | ❌ Missing | No customer card UI |
| Billing portal | ⚠️ Partial | URL generation exists, incomplete |

### Widget Pipelines
| Feature | Status | Notes |
|---------|--------|-------|
| Port-based I/O | ✅ Done | String, number, boolean, object, array, event, trigger |
| Event bus | ✅ Done | Cross-widget communication |
| Transform nodes | ✅ Done | Map, filter, merge, split, delay |
| Error handling | ✅ Done | Retry with exponential backoff |
| Async operations | ❌ Missing | No long-running step support |
| Webhook listeners | ❌ Missing | No external event triggers |
| State persistence | ❌ Missing | No save/resume pipelines |

### Content Access
| Feature | Status | Notes |
|---------|--------|-------|
| Three-tier visibility | ✅ Done | private/unlisted/public |
| Password protection | ✅ Done | bcrypt hashed |
| Content gates | ⚠️ Partial | Schema exists, not enforced |
| Subscription-based access | ❌ Missing | No tier enforcement |

---

## Required Deliverables

### Phase 1: Core Commerce Widgets

**Goal**: Enable creators to build checkout flows using widget pipelines.

#### 1.1 CartWidget
```yaml
kind: interactive
inputs:
  - cart.add: { productId, quantity, metadata }
  - cart.remove: { productId }
  - cart.clear: trigger
  - coupon.apply: { code }
outputs:
  - cart.updated: { items, subtotal, discount, total }
  - cart.empty: trigger
  - checkout.ready: { cartId, total }
features:
  - Persistent cart (localStorage + Supabase sync)
  - Quantity adjustment
  - Coupon application
  - Price calculation
```

#### 1.2 CheckoutFlowWidget
```yaml
kind: interactive
inputs:
  - checkout.start: { cartId, total }
  - customer.set: { email, name }
outputs:
  - checkout.step: { step: 'shipping' | 'billing' | 'payment' | 'confirm' }
  - checkout.complete: { orderId, status }
  - checkout.failed: { reason, retryable }
features:
  - Multi-step form coordination
  - Address validation
  - Stripe Elements integration
  - Order confirmation
```

#### 1.3 PaymentWidget
```yaml
kind: interactive
inputs:
  - payment.init: { amount, currency, customerId }
  - payment.method: { type: 'card' | 'apple_pay' | 'google_pay' }
outputs:
  - payment.ready: { paymentMethodId }
  - payment.success: { paymentIntentId }
  - payment.failed: { error }
features:
  - Stripe Elements (card, Apple Pay, Google Pay)
  - Saved payment methods
  - 3D Secure handling
```

#### 1.4 ProductCatalogWidget
```yaml
kind: view
inputs:
  - catalog.filter: { category?, priceRange?, tags? }
  - catalog.sort: { field, direction }
  - catalog.search: { query }
outputs:
  - product.selected: { productId }
  - product.addToCart: { productId, quantity }
features:
  - Grid/list view toggle
  - Filtering and sorting
  - Pagination
  - Real-time inventory
```

### Phase 2: Customer Self-Service

**Goal**: Allow customers to manage their accounts without creator intervention.

#### 2.1 CustomerProfileWidget
```yaml
kind: interactive
inputs:
  - profile.load: trigger
outputs:
  - profile.updated: { name, email, addresses }
  - auth.signout: trigger
features:
  - View/edit profile
  - Manage addresses
  - Change password
  - Delete account
```

#### 2.2 SubscriptionManagerWidget
```yaml
kind: interactive
inputs:
  - subscription.load: { customerId }
  - subscription.action: { action: 'upgrade' | 'downgrade' | 'cancel' | 'resume' }
outputs:
  - subscription.updated: { planId, status, nextBillingDate }
  - subscription.cancelled: { effectiveDate }
features:
  - View current plan
  - Change plan tier
  - Cancel/resume subscription
  - View billing history
```

#### 2.3 OrderHistoryWidget
```yaml
kind: view
inputs:
  - orders.load: { customerId, limit?, offset? }
outputs:
  - order.selected: { orderId }
  - order.reorder: { items }
features:
  - List past orders
  - View order details
  - Download invoices
  - Track shipments
```

#### 2.4 PaymentMethodsWidget
```yaml
kind: interactive
inputs:
  - methods.load: { customerId }
outputs:
  - method.added: { paymentMethodId }
  - method.removed: { paymentMethodId }
  - method.default: { paymentMethodId }
features:
  - List saved cards
  - Add new card
  - Set default
  - Remove card
```

### Phase 3: Advanced Pipeline Features

**Goal**: Enable complex commerce flows and external integrations.

#### 3.1 Async Pipeline Nodes
```typescript
// New node types for commerce workflows
interface AsyncNode {
  type: 'async';
  operation: 'wait_for_webhook' | 'wait_for_payment' | 'delay' | 'poll';
  timeout: number;
  resumeOn: string; // Event type to resume
}

// Example: Wait for Stripe webhook
{
  type: 'async',
  operation: 'wait_for_webhook',
  resumeOn: 'stripe.payment_intent.succeeded',
  timeout: 300000 // 5 minutes
}
```

#### 3.2 Webhook Listener Nodes
```typescript
interface WebhookNode {
  type: 'webhook_trigger';
  source: 'stripe' | 'custom';
  events: string[]; // ['payment_intent.succeeded', 'subscription.created']
  filter?: Record<string, any>; // Optional filtering
}
```

#### 3.3 Pipeline State Persistence
```typescript
interface PipelineExecution {
  id: string;
  pipelineId: string;
  canvasId: string;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed';
  currentNodeId?: string;
  nodeResults: Record<string, { status: string; output: any; error?: string }>;
  context: Record<string, any>; // Shared data between nodes
  resumeToken?: string;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### 3.4 Conditional & Loop Nodes
```typescript
// Conditional branching
interface ConditionalNode {
  type: 'conditional';
  condition: string; // Expression: "context.total > 100"
  trueOutputPort: string;
  falseOutputPort: string;
}

// Loop/iteration
interface LoopNode {
  type: 'loop';
  collection: string; // Port name containing array
  itemPort: string; // Output port for each item
  completePort: string; // Output when done
}
```

### Phase 4: Content Gating & Access Control

**Goal**: Allow creators to gate content behind purchases or subscriptions.

#### 4.1 ContentGate Enforcement
```typescript
// Middleware for canvas access
async function checkContentGate(canvasId: string, customerId?: string) {
  const gates = await getContentGates(canvasId);

  for (const gate of gates) {
    if (gate.requiresAuth && !customerId) {
      throw new AuthRequired(gate);
    }
    if (gate.requiresSubscription) {
      const hasSubscription = await checkSubscription(customerId, gate.subscriptionProductId);
      if (!hasSubscription) throw new SubscriptionRequired(gate);
    }
    if (gate.requiresPurchase) {
      const hasPurchase = await checkPurchase(customerId, gate.purchaseProductId);
      if (!hasPurchase) throw new PurchaseRequired(gate);
    }
  }
}
```

#### 4.2 GatedContentWidget
```yaml
kind: container
inputs:
  - gate.check: { customerId }
outputs:
  - gate.passed: trigger
  - gate.blocked: { reason, requiredAction }
features:
  - Wrap protected content
  - Show paywall/login prompt
  - Redirect to checkout
  - Remember access state
```

#### 4.3 Access Token System
```typescript
interface AccessToken {
  id: string;
  canvasId: string;
  customerId: string;
  grantedBy: 'purchase' | 'subscription' | 'manual' | 'coupon';
  grantId: string; // orderId, subscriptionId, etc.
  scope: 'full' | 'limited';
  expiresAt?: Date;
  usageCount: number;
  maxUsage?: number;
}
```

### Phase 5: Analytics & Creator Dashboard

**Goal**: Give creators visibility into their storefront performance.

#### 5.1 SalesAnalyticsWidget
```yaml
kind: view
inputs:
  - analytics.load: { period: 'day' | 'week' | 'month' | 'year' }
outputs:
  - analytics.export: { format: 'csv' | 'json' }
features:
  - Revenue over time
  - Order count
  - Average order value
  - Top products
  - Customer acquisition
```

#### 5.2 ConversionFunnelWidget
```yaml
kind: view
inputs:
  - funnel.load: { canvasId }
outputs:
  - funnel.drilldown: { step }
features:
  - Visitor → Cart → Checkout → Purchase
  - Drop-off rates
  - A/B test comparison
```

#### 5.3 CustomerInsightsWidget
```yaml
kind: view
inputs:
  - insights.load: { canvasId }
outputs:
  - customer.view: { customerId }
features:
  - Customer lifetime value
  - Repeat purchase rate
  - Churn prediction
  - Cohort analysis
```

---

## Database Schema Additions

```prisma
// Add to schema.prisma

model PipelineExecution {
  id            String   @id @default(cuid())
  pipelineId    String
  canvasId      String
  status        PipelineStatus
  currentNodeId String?
  nodeResults   Json     @default("{}")
  context       Json     @default("{}")
  resumeToken   String?  @unique
  triggeredBy   String?  // webhook event, user action, schedule
  orderId       String?  // Link to order if commerce-related
  expiresAt     DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  canvas        Canvas   @relation(fields: [canvasId], references: [id])
  order         CanvasOrder? @relation(fields: [orderId], references: [id])
}

enum PipelineStatus {
  pending
  running
  paused
  waiting_webhook
  completed
  failed
  expired
}

model AccessToken {
  id            String   @id @default(cuid())
  canvasId      String
  customerId    String
  grantedBy     AccessGrantType
  grantId       String
  scope         AccessScope @default(full)
  expiresAt     DateTime?
  usageCount    Int      @default(0)
  maxUsage      Int?
  createdAt     DateTime @default(now())

  canvas        Canvas   @relation(fields: [canvasId], references: [id])
  customer      CanvasCustomer @relation(fields: [customerId], references: [id])

  @@index([canvasId, customerId])
}

enum AccessGrantType {
  purchase
  subscription
  manual
  coupon
  trial
}

enum AccessScope {
  full
  limited
  preview
}

model WebhookSubscription {
  id            String   @id @default(cuid())
  canvasId      String
  pipelineId    String
  nodeId        String
  source        WebhookSource
  events        String[] // ['payment_intent.succeeded']
  filter        Json?
  secret        String   // For verification
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())

  canvas        Canvas   @relation(fields: [canvasId], references: [id])
}

enum WebhookSource {
  stripe
  custom
  zapier
  make
}
```

---

## API Endpoints Required

### Customer Self-Service
```
POST   /api/commerce/customer/login          # Email/password login
POST   /api/commerce/customer/magic-link     # Request magic link
POST   /api/commerce/customer/register       # Create account
GET    /api/commerce/customer/profile        # Get profile
PATCH  /api/commerce/customer/profile        # Update profile
DELETE /api/commerce/customer/account        # Delete account

GET    /api/commerce/customer/subscriptions  # List subscriptions
POST   /api/commerce/customer/subscriptions/:id/cancel
POST   /api/commerce/customer/subscriptions/:id/resume
POST   /api/commerce/customer/subscriptions/:id/change-plan

GET    /api/commerce/customer/orders         # Order history
GET    /api/commerce/customer/orders/:id     # Order details
GET    /api/commerce/customer/orders/:id/invoice  # Download invoice

GET    /api/commerce/customer/payment-methods
POST   /api/commerce/customer/payment-methods
DELETE /api/commerce/customer/payment-methods/:id
POST   /api/commerce/customer/payment-methods/:id/default
```

### Cart & Checkout
```
POST   /api/commerce/cart                    # Create cart
GET    /api/commerce/cart/:cartId            # Get cart
POST   /api/commerce/cart/:cartId/items      # Add item
PATCH  /api/commerce/cart/:cartId/items/:itemId  # Update quantity
DELETE /api/commerce/cart/:cartId/items/:itemId  # Remove item
POST   /api/commerce/cart/:cartId/coupon     # Apply coupon
DELETE /api/commerce/cart/:cartId/coupon     # Remove coupon
POST   /api/commerce/cart/:cartId/checkout   # Start checkout
```

### Content Gating
```
GET    /api/commerce/canvas/:canvasId/gates  # List gates
POST   /api/commerce/canvas/:canvasId/gates  # Create gate
PATCH  /api/commerce/canvas/:canvasId/gates/:gateId  # Update gate
DELETE /api/commerce/canvas/:canvasId/gates/:gateId  # Delete gate
POST   /api/commerce/canvas/:canvasId/check-access   # Check customer access
```

### Pipeline Execution
```
POST   /api/pipelines/:pipelineId/execute    # Start execution
GET    /api/pipelines/executions/:executionId  # Get execution status
POST   /api/pipelines/executions/:executionId/resume  # Resume paused
POST   /api/pipelines/executions/:executionId/cancel  # Cancel execution

POST   /api/pipelines/:pipelineId/webhooks   # Register webhook listener
DELETE /api/pipelines/:pipelineId/webhooks/:webhookId
POST   /api/webhooks/stripe                  # Stripe webhook endpoint
POST   /api/webhooks/custom/:secret          # Custom webhook endpoint
```

### Analytics
```
GET    /api/commerce/canvas/:canvasId/analytics/overview
GET    /api/commerce/canvas/:canvasId/analytics/revenue
GET    /api/commerce/canvas/:canvasId/analytics/orders
GET    /api/commerce/canvas/:canvasId/analytics/customers
GET    /api/commerce/canvas/:canvasId/analytics/products
GET    /api/commerce/canvas/:canvasId/analytics/funnel
GET    /api/commerce/canvas/:canvasId/analytics/export
```

---

## Implementation Roadmap

### Sprint 1: Foundation Widgets
- [ ] CartWidget implementation
- [ ] ProductCatalogWidget implementation
- [ ] Cart persistence (localStorage + Supabase)
- [ ] Cart API endpoints

### Sprint 2: Checkout Flow
- [ ] CheckoutFlowWidget implementation
- [ ] PaymentWidget with Stripe Elements
- [ ] Multi-step form coordination
- [ ] Order creation flow

### Sprint 3: Customer Portal
- [ ] CustomerProfileWidget
- [ ] OrderHistoryWidget
- [ ] Customer API endpoints
- [ ] Email notifications (order confirmation)

### Sprint 4: Subscriptions
- [ ] SubscriptionManagerWidget
- [ ] PaymentMethodsWidget
- [ ] Subscription lifecycle management
- [ ] Dunning (failed payment recovery)

### Sprint 5: Content Gating
- [ ] GatedContentWidget
- [ ] Content gate enforcement middleware
- [ ] Access token system
- [ ] Paywall UI components

### Sprint 6: Advanced Pipelines
- [ ] Async node support
- [ ] Pipeline state persistence
- [ ] Webhook listener nodes
- [ ] Conditional/loop nodes

### Sprint 7: Analytics
- [ ] SalesAnalyticsWidget
- [ ] ConversionFunnelWidget
- [ ] CustomerInsightsWidget
- [ ] Export functionality

### Sprint 8: Polish & Scale
- [ ] Tax calculation (Stripe Tax)
- [ ] Multi-currency support
- [ ] Refund management UI
- [ ] Performance optimization

---

## Example: Building a SaaS with Widget Pipelines

### Scenario: AI Image Generator SaaS

```
Canvas Layout:
┌─────────────────────────────────────────────────────┐
│  [Header Widget]  Logo | Pricing | Login            │
├─────────────────────────────────────────────────────┤
│                                                     │
│  [GatedContentWidget]                               │
│  ┌─────────────────────────────────────────────┐   │
│  │  [AIImageGeneratorWidget]                    │   │
│  │  - Prompt input                              │   │
│  │  - Style selection                           │   │
│  │  - Generate button                           │   │
│  │  - Image output                              │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  [UsageWidget]                                      │
│  "5 of 50 images used this month"                   │
│                                                     │
├─────────────────────────────────────────────────────┤
│  [Footer Widget]  Terms | Privacy | Support         │
└─────────────────────────────────────────────────────┘

Pipeline Connections:
1. GatedContent.gate.blocked → LoginWidget.show
2. LoginWidget.auth.success → GatedContent.gate.check
3. AIGenerator.image.generated → UsageWidget.usage.increment
4. UsageWidget.limit.reached → AIGenerator.disable
5. Header.upgrade.clicked → CheckoutFlow.start
```

### Pipeline Definition
```json
{
  "nodes": [
    { "id": "gate", "widget": "GatedContentWidget", "config": { "requiresSubscription": true } },
    { "id": "generator", "widget": "AIImageGeneratorWidget" },
    { "id": "usage", "widget": "UsageWidget", "config": { "limit": 50, "period": "month" } },
    { "id": "checkout", "widget": "CheckoutFlowWidget" }
  ],
  "connections": [
    { "from": "gate:blocked", "to": "checkout:start" },
    { "from": "generator:generated", "to": "usage:increment" },
    { "from": "usage:limitReached", "to": "generator:disable" },
    { "from": "checkout:complete", "to": "gate:check" }
  ]
}
```

---

## Security Considerations

### Payment Security
- All payment data handled by Stripe (PCI DSS compliant)
- No card numbers stored in StickerNest database
- Stripe webhook signature verification required
- HTTPS enforced for all commerce endpoints

### Content Protection
- Access tokens validated on every request
- Server-side rendering for gated content (no client-side bypass)
- Rate limiting on checkout endpoints
- Fraud detection via Stripe Radar

### Customer Data
- GDPR-compliant data handling
- Right to deletion implemented
- Data export capability
- Minimal data collection

---

## Revenue Model Considerations

### Platform Fees
- Default: 15% platform fee on all transactions
- Configurable per creator account
- Stripe fees passed to creator

### Subscription Tiers for Creators
| Tier | Monthly | Transaction Fee | Features |
|------|---------|-----------------|----------|
| Free | $0 | 15% | 1 storefront, basic widgets |
| Starter | $19 | 10% | 3 storefronts, all widgets |
| Pro | $49 | 5% | Unlimited, custom domain, analytics |
| Enterprise | Custom | Custom | White-label, dedicated support |

---

## Questions to Resolve

1. **Customer namespace**: Should customers have global StickerNest accounts or per-creator accounts?
   - Current: Per-creator (CanvasCustomer tied to creator)
   - Consideration: Global accounts allow cross-creator purchases

2. **Subscription model**: Creator subscriptions vs customer subscriptions vs both?
   - Current: Both supported in schema
   - Need: Clear UI separation

3. **Digital downloads**: How to handle file delivery?
   - Options: Direct download, signed URLs, email delivery
   - DRM considerations

4. **Refunds**: Automatic or manual approval?
   - Recommendation: Creator approval with platform override

5. **Multi-currency**: Support from day 1 or later?
   - Recommendation: USD-first, add multi-currency in Phase 2

---

## Next Steps

1. Review this plan and prioritize features
2. Create detailed designs for Phase 1 widgets
3. Set up Stripe test environment
4. Implement CartWidget as proof of concept
5. Build out customer authentication flow
