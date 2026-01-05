/**
 * StickerNest v2 - Coupon Input Widget
 * Allows customers to enter and validate coupon codes
 * Outputs validated coupon data for checkout integration
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './index';

export const CouponInputWidgetManifest: WidgetManifest = {
  id: 'stickernest.coupon-input',
  name: 'Coupon Code Input',
  version: '1.0.0',
  author: 'StickerNest',
  description: 'Input field for discount codes with validation - connects to checkout via pipeline',
  kind: 'interactive',
  category: 'commerce',
  tags: ['coupon', 'discount', 'promo', 'code', 'checkout', 'pipeline'],
  icon: '🎟️',

  defaultSize: { width: 320, height: 120 },
  minSize: { width: 250, height: 100 },
  maxSize: { width: 500, height: 200 },

  inputs: [
    { id: 'setCode', name: 'Set Code', type: 'string', description: 'Pre-fill coupon code' },
    { id: 'setSubtotal', name: 'Set Subtotal', type: 'number', description: 'Cart subtotal in cents for validation' },
    { id: 'clear', name: 'Clear', type: 'trigger', description: 'Clear the coupon input' },
  ],
  outputs: [
    { id: 'onValidated', name: 'Coupon Validated', type: 'object', description: 'Emits validated coupon data' },
    { id: 'onCleared', name: 'Coupon Cleared', type: 'trigger', description: 'Emits when coupon is removed' },
    { id: 'onError', name: 'Validation Error', type: 'string', description: 'Emits error message' },
  ],

  io: {
    inputs: ['code.set', 'subtotal.set', 'trigger.clear'],
    outputs: ['coupon.validated', 'coupon.cleared', 'error.message'],
  },

  config: {
    schema: {
      type: 'object',
      properties: {
        creatorId: { type: 'string', title: 'Creator ID' },
        placeholder: { type: 'string', default: 'Enter coupon code', title: 'Placeholder Text' },
        buttonText: { type: 'string', default: 'Apply', title: 'Button Text' },
        successMessage: { type: 'string', default: 'Coupon applied!', title: 'Success Message' },
        showDiscount: { type: 'boolean', default: true, title: 'Show Discount Amount' },
        accentColor: { type: 'string', default: '#8b5cf6', title: 'Accent Color' },
        compactMode: { type: 'boolean', default: false, title: 'Compact Mode' },
      },
    },
  },

  permissions: ['network'],
  sandbox: true,
};

const CouponInputWidgetHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    :root {
      --accent: #8b5cf6;
      --accent-hover: #7c3aed;
      --bg: #ffffff;
      --text: #1f2937;
      --text-secondary: #6b7280;
      --border: #e5e7eb;
      --success: #10b981;
      --error: #ef4444;
    }

    * { margin: 0; padding: 0; box-sizing: border-box; }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      padding: 12px;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .coupon-container {
      width: 100%;
    }

    .input-row {
      display: flex;
      gap: 8px;
    }

    .coupon-input {
      flex: 1;
      padding: 10px 12px;
      font-size: 0.9rem;
      font-family: inherit;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--bg);
      color: var(--text);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      transition: border-color 0.2s;
    }

    .coupon-input:focus {
      outline: none;
      border-color: var(--accent);
    }

    .coupon-input.success {
      border-color: var(--success);
      background: rgba(16, 185, 129, 0.05);
    }

    .coupon-input.error {
      border-color: var(--error);
    }

    .coupon-input:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }

    .apply-btn {
      padding: 10px 16px;
      font-size: 0.9rem;
      font-weight: 600;
      color: white;
      background: var(--accent);
      border: none;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.2s, transform 0.1s;
      white-space: nowrap;
    }

    .apply-btn:hover:not(:disabled) {
      background: var(--accent-hover);
    }

    .apply-btn:active:not(:disabled) {
      transform: scale(0.98);
    }

    .apply-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .apply-btn.loading {
      position: relative;
      color: transparent;
    }

    .apply-btn.loading::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: 16px;
      height: 16px;
      margin: -8px 0 0 -8px;
      border: 2px solid white;
      border-top-color: transparent;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }

    .clear-btn {
      padding: 10px 12px;
      font-size: 0.9rem;
      color: var(--text-secondary);
      background: transparent;
      border: 1px solid var(--border);
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s;
    }

    .clear-btn:hover {
      background: #f3f4f6;
      color: var(--text);
    }

    .message {
      margin-top: 8px;
      font-size: 0.8rem;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .message.success {
      color: var(--success);
    }

    .message.error {
      color: var(--error);
    }

    .discount-display {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 8px;
      padding: 8px 12px;
      background: rgba(16, 185, 129, 0.1);
      border-radius: 6px;
      font-size: 0.85rem;
    }

    .discount-label {
      color: var(--success);
      font-weight: 500;
    }

    .discount-amount {
      color: var(--success);
      font-weight: 700;
    }

    .compact .input-row {
      gap: 4px;
    }

    .compact .coupon-input {
      padding: 8px 10px;
      font-size: 0.85rem;
    }

    .compact .apply-btn {
      padding: 8px 12px;
      font-size: 0.85rem;
    }

    @keyframes spin { to { transform: rotate(360deg); } }

    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #1f2937;
        --text: #f9fafb;
        --text-secondary: #9ca3af;
        --border: #374151;
      }
    }
  </style>
</head>
<body>
  <div id="container" class="coupon-container">
    <div class="input-row">
      <input
        type="text"
        id="couponInput"
        class="coupon-input"
        placeholder="Enter coupon code"
        maxlength="20"
      />
      <button id="applyBtn" class="apply-btn">Apply</button>
    </div>
    <div id="message" class="message" style="display:none"></div>
    <div id="discount" class="discount-display" style="display:none">
      <span class="discount-label">Discount:</span>
      <span id="discountAmount" class="discount-amount"></span>
    </div>
  </div>

  <script>
    (function() {
      let config = {};
      let creatorId = '';
      let subtotalCents = 0;
      let validatedCoupon = null;
      let isLoading = false;

      const container = document.getElementById('container');
      const input = document.getElementById('couponInput');
      const applyBtn = document.getElementById('applyBtn');
      const message = document.getElementById('message');
      const discount = document.getElementById('discount');
      const discountAmount = document.getElementById('discountAmount');

      function applyConfig(cfg) {
        config = cfg;
        creatorId = cfg.creatorId || '';

        if (cfg.placeholder) input.placeholder = cfg.placeholder;
        if (cfg.buttonText) applyBtn.textContent = cfg.buttonText;
        if (cfg.accentColor) {
          document.documentElement.style.setProperty('--accent', cfg.accentColor);
        }
        if (cfg.compactMode) {
          container.classList.add('compact');
        } else {
          container.classList.remove('compact');
        }
      }

      function formatPrice(cents) {
        return '$' + (cents / 100).toFixed(2);
      }

      function showMessage(text, type) {
        message.textContent = text;
        message.className = 'message ' + type;
        message.style.display = 'flex';
      }

      function hideMessage() {
        message.style.display = 'none';
      }

      function setLoading(loading) {
        isLoading = loading;
        applyBtn.disabled = loading;
        input.disabled = loading;
        if (loading) {
          applyBtn.classList.add('loading');
        } else {
          applyBtn.classList.remove('loading');
        }
      }

      function showValidatedState(coupon, discountCents) {
        validatedCoupon = { ...coupon, discountCents };
        input.classList.add('success');
        input.classList.remove('error');
        input.disabled = true;

        // Change button to clear
        applyBtn.textContent = 'Remove';
        applyBtn.classList.add('clear-btn');
        applyBtn.classList.remove('apply-btn');

        showMessage(config.successMessage || 'Coupon applied!', 'success');

        if (config.showDiscount !== false) {
          discountAmount.textContent = '-' + formatPrice(discountCents);
          discount.style.display = 'flex';
        }

        // Emit validated coupon
        window.parent.postMessage({
          type: 'widget:output',
          outputId: 'onValidated',
          data: validatedCoupon
        }, '*');
      }

      function clearCoupon() {
        validatedCoupon = null;
        input.value = '';
        input.classList.remove('success', 'error');
        input.disabled = false;
        hideMessage();
        discount.style.display = 'none';

        // Restore apply button
        applyBtn.textContent = config.buttonText || 'Apply';
        applyBtn.classList.remove('clear-btn');
        applyBtn.classList.add('apply-btn');

        // Emit cleared
        window.parent.postMessage({
          type: 'widget:output',
          outputId: 'onCleared',
          data: true
        }, '*');
      }

      async function validateCoupon() {
        const code = input.value.trim().toUpperCase();
        if (!code) {
          input.classList.add('error');
          showMessage('Please enter a coupon code', 'error');
          return;
        }

        if (!creatorId) {
          showMessage('Configuration error: Missing creator ID', 'error');
          return;
        }

        setLoading(true);
        hideMessage();
        input.classList.remove('error');

        try {
          // Use widget request bridge if available
          const apiBase = window.__STICKERNEST_API_BASE__ || '/api';
          const res = await fetch(apiBase + '/commerce/coupons/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              code,
              creatorId,
              subtotalCents: subtotalCents || 100 // Default to $1 for validation
            })
          });

          const data = await res.json();

          if (data.valid && data.coupon) {
            showValidatedState(data.coupon, data.discountCents);
          } else {
            input.classList.add('error');
            showMessage(data.error || 'Invalid coupon code', 'error');
            window.parent.postMessage({
              type: 'widget:output',
              outputId: 'onError',
              data: data.error || 'Invalid coupon code'
            }, '*');
          }
        } catch (e) {
          input.classList.add('error');
          showMessage('Failed to validate coupon', 'error');
          window.parent.postMessage({
            type: 'widget:output',
            outputId: 'onError',
            data: e.message || 'Validation failed'
          }, '*');
        } finally {
          setLoading(false);
        }
      }

      // Event handlers
      applyBtn.onclick = () => {
        if (validatedCoupon) {
          clearCoupon();
        } else {
          validateCoupon();
        }
      };

      input.onkeydown = (e) => {
        if (e.key === 'Enter' && !validatedCoupon && !isLoading) {
          validateCoupon();
        }
      };

      // Clean input on type
      input.oninput = () => {
        input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (input.classList.contains('error')) {
          input.classList.remove('error');
          hideMessage();
        }
      };

      // Message handler
      window.addEventListener('message', (event) => {
        const { type, payload } = event.data || {};

        switch (type) {
          case 'widget:init':
            creatorId = payload?.creatorId || '';
            if (payload?.config) applyConfig(payload.config);
            window.parent.postMessage({ type: 'widget:ready' }, '*');
            break;

          case 'widget:config':
            applyConfig(payload || {});
            break;

          case 'widget:input':
            if (payload?.portId === 'setCode' && payload.value) {
              input.value = payload.value.toUpperCase();
            } else if (payload?.portId === 'setSubtotal') {
              subtotalCents = Number(payload.value) || 0;
            } else if (payload?.portId === 'clear') {
              clearCoupon();
            }
            break;
        }
      });

      window.parent.postMessage({ type: 'widget:requestInit' }, '*');
    })();
  </script>
</body>
</html>
`;

export const CouponInputWidget: BuiltinWidget = {
  manifest: CouponInputWidgetManifest,
  html: CouponInputWidgetHTML,
};

export default CouponInputWidget;
