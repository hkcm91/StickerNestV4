# Unified Commerce Policies

> These policies apply to **both** Canvas Storefronts (creator shops) **and** the StickerNest Marketplace.

## Overview

StickerNest has two commerce surfaces that share the same underlying policies:

1. **Canvas Storefronts**: Creator-owned shops built on canvases (e.g., `/c/my-shop`)
2. **StickerNest Marketplace**: Platform-wide discovery and purchase of widgets, templates, stickers, and pipelines

Both surfaces use the same:
- Payment processing (Stripe)
- Fee structure
- Refund policies
- Content policies
- Fraud prevention
- Tax handling

---

## 1. Platform Fee Structure

### Standard Fees

| Tier | Platform Fee | Requirements |
|------|-------------|--------------|
| **Free Tier** | 15% | Default for all creators |
| **Pro Creator** | 10% | $500+ monthly sales OR Pro subscription |
| **Partner** | 5% | $5,000+ monthly sales, verified account |
| **Enterprise** | Custom | Negotiated, minimum $50k/year volume |

### Fee Application

```typescript
// Fees apply identically to both surfaces
interface FeeCalculation {
  saleAmount: number;       // Total sale in cents
  platformFee: number;      // Based on tier above
  stripeFee: number;        // 2.9% + $0.30 (passed to creator)
  creatorPayout: number;    // saleAmount - platformFee - stripeFee
}

// Example: $10 sale for Free Tier creator
// Platform fee: $1.50 (15%)
// Stripe fee: $0.59 (2.9% + $0.30)
// Creator receives: $7.91
```

### Where Fees Apply

| Surface | Fee Applied |
|---------|-------------|
| Marketplace widget purchase | Yes |
| Marketplace sticker pack | Yes |
| Marketplace template | Yes |
| Marketplace pipeline | Yes |
| Canvas storefront one-time | Yes |
| Canvas storefront subscription | Yes |
| Canvas storefront digital download | Yes |
| Free items | No (no transaction) |

---

## 2. Payment Methods

### Supported Payment Methods

| Method | Canvas Storefronts | Marketplace | Notes |
|--------|-------------------|-------------|-------|
| Credit/Debit Cards | ✅ | ✅ | Visa, Mastercard, Amex, Discover |
| Apple Pay | ✅ | ✅ | Safari, iOS |
| Google Pay | ✅ | ✅ | Chrome, Android |
| Link (Stripe) | ✅ | ✅ | One-click checkout |
| PayPal | ❌ Planned | ❌ Planned | Phase 2 |
| Crypto | ❌ Planned | ❌ Planned | Phase 3 |

### Currency Support

- **Primary**: USD
- **Planned**: EUR, GBP, CAD, AUD, JPY (Phase 2)
- **Display**: Local currency with USD conversion at checkout

---

## 3. Pricing Types

### One-Time Purchases

```typescript
interface OneTimePurchase {
  type: 'one_time';
  priceCents: number;
  compareAtPriceCents?: number;  // For "was $X" display

  // Applies to both surfaces
  marketplace: true;
  storefront: true;
}
```

### Subscriptions

```typescript
interface SubscriptionPurchase {
  type: 'subscription';
  priceCents: number;
  interval: 'month' | 'year';
  trialDays?: number;           // Free trial period

  // Subscription-specific
  cancelAtPeriodEnd: boolean;   // Grace period on cancel
  prorationBehavior: 'create_prorations' | 'none';

  // Applies to both surfaces
  marketplace: true;
  storefront: true;
}
```

### Tiered Subscriptions (SaaS Model)

```typescript
interface TieredSubscription {
  type: 'tiered_subscription';
  tiers: Array<{
    name: string;           // 'starter' | 'pro' | 'enterprise'
    priceCents: number;
    interval: 'month' | 'year';
    features: string[];
    limits: Record<string, number | string>;
  }>;

  // Upgrade/downgrade behavior
  upgradeProration: 'immediate' | 'next_billing';
  downgradeProration: 'immediate' | 'next_billing';
}
```

### Free + Premium (Freemium)

```typescript
interface FreemiumModel {
  type: 'freemium';
  freeTier: {
    features: string[];
    limits: Record<string, number>;
  };
  premiumTier: {
    priceCents: number;
    interval: 'month' | 'year';
    features: string[];
    limits: Record<string, number | 'unlimited'>;
  };
}
```

---

## 4. Refund Policy

### Standard Refund Rules

| Condition | Refund Allowed | Platform Action |
|-----------|---------------|-----------------|
| Within 7 days, unused | Full refund | Automatic |
| Within 7 days, partially used | Full refund | Creator approval |
| 8-30 days | Partial (50%) | Creator approval |
| 30+ days | No refund | N/A |
| Subscription (first 3 days) | Full refund | Automatic |
| Subscription (after 3 days) | Cancel only | No refund, access until period end |
| Fraud/chargebacks | Case-by-case | Platform investigation |

### Refund Process

```typescript
interface RefundRequest {
  orderId: string;
  requestedAt: Date;
  reason: RefundReason;
  status: 'pending' | 'approved' | 'denied' | 'auto_approved';
}

type RefundReason =
  | 'not_as_described'
  | 'technical_issue'
  | 'accidental_purchase'
  | 'changed_mind'
  | 'duplicate_purchase'
  | 'fraud';

// Auto-approval rules (same for both surfaces)
const autoApproveRefund = (request: RefundRequest, order: Order): boolean => {
  const daysSincePurchase = daysBetween(order.createdAt, request.requestedAt);
  const isUnused = order.downloadCount === 0 && !order.hasBeenAccessed;

  return daysSincePurchase <= 7 && isUnused;
};
```

### Creator Override

Creators can set stricter OR more lenient refund policies:

```typescript
interface CreatorRefundPolicy {
  // Stricter
  noRefunds: boolean;           // "All sales final"
  refundWindowDays: number;     // Default 7, can reduce

  // More lenient
  extendedRefundDays: number;   // Up to 30 days
  noQuestionsAsked: boolean;    // Always approve
}
```

---

## 5. Content Policies

### Prohibited Content

The following is prohibited on **both** Canvas Storefronts **and** the Marketplace:

1. **Illegal content**: Anything illegal in the creator's or buyer's jurisdiction
2. **Malware/exploits**: Code designed to harm users or systems
3. **Copyright infringement**: Content you don't own or have rights to sell
4. **Hate speech**: Content promoting discrimination or violence
5. **Adult content**: Explicit sexual content (NSFW marketplace planned separately)
6. **Scams**: Misleading descriptions, fake reviews, or deceptive practices
7. **Personal data**: Selling PII, doxxing, or privacy violations
8. **Regulated goods**: Weapons, drugs, gambling (where illegal)

### Content Review

| Surface | Review Type | Timeline |
|---------|------------|----------|
| Marketplace (free) | Automated + spot check | < 24 hours |
| Marketplace (paid) | Manual review | 1-3 business days |
| Storefront (first product) | Manual review | 1-3 business days |
| Storefront (subsequent) | Automated + spot check | < 24 hours |

### Enforcement Actions

1. **Warning**: First minor violation
2. **Content removal**: Repeated violations or moderate severity
3. **Payout hold**: Pending investigation
4. **Account suspension**: Severe or repeated violations
5. **Permanent ban**: Fraud, illegal activity, or severe harm

---

## 6. Fraud Prevention

### Detection Signals

```typescript
interface FraudSignals {
  // Transaction-level
  cardCountryMismatch: boolean;     // Card country vs IP country
  velocityCheck: boolean;           // Too many purchases too fast
  amountAnomaly: boolean;           // Unusual purchase amount

  // Account-level
  newAccount: boolean;              // Account < 24 hours old
  emailDisposable: boolean;         // Temp email provider
  multipleFailedPayments: boolean;  // 3+ failures

  // Behavioral
  unusualAccessPattern: boolean;    // Downloading from multiple IPs
  bulkPurchases: boolean;           // Buying all items quickly
}
```

### Automatic Blocks

- 5+ failed payment attempts in 1 hour
- Purchase from high-risk countries without verification
- Multiple chargebacks (2+ in 30 days)
- Velocity: 10+ purchases in 10 minutes

### Creator Protection

```typescript
interface CreatorProtection {
  // Chargeback protection
  chargebackInsurance: boolean;     // Platform covers first 2/year

  // Payout safety
  payoutHoldDays: number;           // 7 days default, prevents chargeback loss

  // Fraud alerts
  suspiciousBuyerAlert: boolean;    // Notify creator of flagged buyers
}
```

---

## 7. Tax Handling

### Sales Tax / VAT

| Region | Handling | Notes |
|--------|----------|-------|
| US | Stripe Tax | Automatic calculation based on buyer location |
| EU | Stripe Tax | VAT MOSS compliance |
| UK | Stripe Tax | UK VAT |
| Canada | Stripe Tax | GST/HST/PST |
| Australia | Stripe Tax | GST |
| Other | No tax | Creator responsible |

### Tax Display

```typescript
interface TaxDisplay {
  // Checkout shows:
  subtotal: number;
  taxAmount: number;
  taxRate: string;        // "8.875% NY Sales Tax"
  total: number;

  // For subscriptions:
  recurringTax: number;   // Tax on renewal
}
```

### Creator Tax Obligations

- Platform provides 1099-K (US) for creators earning $600+
- Creators responsible for income tax reporting
- Stripe Tax handles collection and remittance

---

## 8. Payout Schedule

### Standard Payout

| Condition | Payout Timing |
|-----------|--------------|
| New creator (< 30 days) | 14-day hold |
| Established creator | 7-day hold |
| High-volume creator ($5k+/mo) | 2-day hold |
| Enterprise | Next-day or same-day |

### Payout Methods

- **Bank transfer** (ACH/SEPA): 2-5 business days
- **Instant payout**: 30 minutes (1% fee)
- **Stripe balance**: Immediate (use with Stripe card)

### Minimum Payout

- **Minimum**: $10 (or equivalent)
- **Accumulation**: Balances below minimum roll over

---

## 9. Disputes & Chargebacks

### Dispute Process

```
Customer files dispute
        ↓
Platform notified (Stripe webhook)
        ↓
Evidence collection (7 days)
  - Order details
  - Delivery proof (download logs)
  - Communication history
        ↓
Evidence submission to bank
        ↓
Bank decision (45-90 days)
        ↓
Outcome: Won or Lost
```

### Chargeback Fees

| Outcome | Fee | Who Pays |
|---------|-----|----------|
| Won (in creator's favor) | $0 | N/A |
| Lost (first 2/year) | $15 | Platform (protection) |
| Lost (3+/year) | $15 | Creator |
| Excessive chargebacks (1%+ rate) | Account review | Creator |

---

## 10. API Consistency

Both surfaces use the same API patterns for commerce operations:

### Purchase Flow

```typescript
// Same endpoint pattern for both surfaces
POST /api/commerce/checkout
{
  items: Array<{
    productId: string;      // Canvas product OR marketplace item
    quantity: number;
  }>;
  couponCode?: string;
  customerId?: string;      // Optional, for logged-in customers
}

// Response
{
  checkoutSessionId: string;
  checkoutUrl: string;      // Stripe hosted checkout
}
```

### Webhook Events

```typescript
// Same events for both surfaces
type CommerceEvent =
  | 'purchase.completed'
  | 'purchase.refunded'
  | 'subscription.created'
  | 'subscription.updated'
  | 'subscription.cancelled'
  | 'payout.initiated'
  | 'payout.completed'
  | 'dispute.created'
  | 'dispute.resolved';
```

---

## 11. Reporting & Analytics

### Creator Dashboard (Unified)

Both marketplace sellers and storefront owners see the same metrics:

```typescript
interface CreatorAnalytics {
  // Revenue
  totalRevenue: number;
  revenueThisPeriod: number;
  revenueByProduct: Record<string, number>;
  revenueBySource: {
    marketplace: number;
    storefront: number;
  };

  // Customers
  totalCustomers: number;
  newCustomers: number;
  repeatCustomers: number;

  // Products
  topProducts: Array<{ id: string; revenue: number; units: number }>;
  conversionRate: number;

  // Health
  refundRate: number;
  chargebackRate: number;
  customerSatisfaction: number;
}
```

### Platform Dashboard

```typescript
interface PlatformAnalytics {
  // GMV (Gross Merchandise Value)
  totalGMV: number;
  gmvBySource: {
    marketplace: number;
    storefronts: number;
  };

  // Platform revenue
  platformFees: number;

  // Health
  averageOrderValue: number;
  platformRefundRate: number;
  activeCreators: number;
  activeCustomers: number;
}
```

---

## 12. Compliance

### Data Protection

- **GDPR**: EU data subject rights (access, deletion, portability)
- **CCPA**: California consumer rights
- **PCI DSS**: No card data stored (Stripe handles)

### Financial Compliance

- **KYC**: Required for creators (Stripe Identity)
- **AML**: Transaction monitoring
- **1099-K**: US tax reporting for creators

### Accessibility

- Checkout pages WCAG 2.1 AA compliant
- Screen reader support
- Keyboard navigation

---

## 13. Policy Versioning

### Current Version

- **Policy Version**: 1.0.0
- **Effective Date**: 2026-01-22
- **Last Updated**: 2026-01-22

### Change Process

1. Policy changes announced 30 days in advance
2. Creators notified via email and dashboard
3. Grace period for compliance (30-90 days depending on severity)
4. Old transactions honor policy at time of purchase

---

## 14. Integration with Existing Code

### Shared Policy Service

```typescript
// server/services/commerce-policy.service.ts

export class CommercePolicyService {
  // Fee calculation - same for both surfaces
  calculateFees(amount: number, creatorTier: CreatorTier): FeeBreakdown {
    const platformFeePercent = this.getPlatformFeePercent(creatorTier);
    const stripeFee = Math.round(amount * 0.029) + 30;
    const platformFee = Math.round(amount * platformFeePercent);

    return {
      subtotal: amount,
      platformFee,
      stripeFee,
      creatorPayout: amount - platformFee - stripeFee,
    };
  }

  // Refund eligibility - same for both surfaces
  isRefundEligible(order: Order, request: RefundRequest): RefundEligibility {
    const daysSincePurchase = daysBetween(order.createdAt, request.requestedAt);
    const isUnused = order.downloadCount === 0;

    if (daysSincePurchase <= 7 && isUnused) {
      return { eligible: true, autoApprove: true, amount: order.amountCents };
    }
    if (daysSincePurchase <= 30) {
      return { eligible: true, autoApprove: false, amount: Math.round(order.amountCents * 0.5) };
    }
    return { eligible: false };
  }

  // Content validation - same for both surfaces
  async validateContent(content: any, type: 'widget' | 'sticker' | 'template' | 'pipeline'): Promise<ValidationResult> {
    // Same validation rules for marketplace and storefront
    return this.contentValidator.validate(content, type);
  }
}
```

### Applying to Existing Routes

```typescript
// server/routes/marketplace.routes.ts
// server/routes/storefront.routes.ts

// Both use the same policy service
import { CommercePolicyService } from '../services/commerce-policy.service';

const policyService = new CommercePolicyService();

// Checkout endpoint uses shared fee calculation
router.post('/checkout', async (req, res) => {
  const fees = policyService.calculateFees(amount, creator.tier);
  // ... create Stripe session with platform fee
});

// Refund endpoint uses shared eligibility check
router.post('/refund', async (req, res) => {
  const eligibility = policyService.isRefundEligible(order, request);
  // ... process refund based on eligibility
});
```

---

## Summary

| Policy Area | Canvas Storefronts | StickerNest Marketplace |
|-------------|-------------------|------------------------|
| Platform fee | 15% (default) | 15% (default) |
| Payment methods | Same | Same |
| Refund window | 7 days | 7 days |
| Content policies | Same | Same |
| Fraud prevention | Same | Same |
| Tax handling | Same | Same |
| Payout schedule | Same | Same |
| Dispute process | Same | Same |

**Key principle**: A creator selling on their storefront and on the marketplace experiences the exact same policies, fees, and processes. Customers buying from either surface have the same protections and expectations.
