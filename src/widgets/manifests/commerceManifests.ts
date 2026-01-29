/**
 * StickerNest v4 - Commerce Widget Manifests
 *
 * Manifests for e-commerce, shop, product, and transaction widgets.
 *
 * @module commerceManifests
 */

import type { WidgetManifestV4, SlotDefinition } from '../../types/hierarchy';

// =============================================================================
// HELPER
// =============================================================================

const slot = (
  id: string,
  name: string,
  direction: 'input' | 'output',
  type: string,
  options: Partial<SlotDefinition> = {}
): SlotDefinition => ({
  id,
  name,
  direction,
  type,
  cardinality: options.cardinality ?? 'optional',
  ...options,
});

// =============================================================================
// PRODUCT CARD WIDGET
// =============================================================================

export const productCardManifest: WidgetManifestV4 = {
  id: 'sn:product-card',
  name: 'Product Card',
  version: '4.0.0',
  description: 'Display a product with image, price, and add to cart.',

  category: 'product-card',
  additionalCategories: ['shop-item'],
  tags: ['product', 'shop', 'ecommerce', 'card', 'item'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('product', 'Product Data', 'input', 'object', {
      description: 'Product object with name, price, image, etc.',
      required: true,
      group: 'Data',
    }),
    slot('currency', 'Currency', 'input', 'string', {
      description: 'Currency code (USD, EUR, etc.)',
      group: 'Display',
      defaultValue: 'USD',
    }),
    slot('showRating', 'Show Rating', 'input', 'boolean', {
      description: 'Display product rating',
      group: 'Display',
      defaultValue: true,
    }),
    slot('cart', 'Cart', 'input', 'widget_ref', {
      description: 'Shopping cart to add to',
      suggestedCategories: ['shopping-cart'],
      group: 'Actions',
    }),
    slot('layout', 'Layout', 'input', 'string', {
      description: 'vertical, horizontal, or compact',
      group: 'Display',
      defaultValue: 'vertical',
    }),

    // OUTPUTS
    slot('productId', 'Product ID', 'output', 'string', {
      description: 'The product ID',
      group: 'Data',
    }),
    slot('price', 'Price', 'output', 'number', {
      description: 'Product price',
      group: 'Data',
    }),
    slot('events', 'Product Events', 'output', 'event', {
      description: 'Events: clicked, addedToCart, viewDetails',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ProductCardWidget.tsx',
  defaultSize: { width: 250, height: 350 },
  defaultState: { currency: 'USD', layout: 'vertical' },
};

// =============================================================================
// SHOPPING CART WIDGET
// =============================================================================

export const shoppingCartManifest: WidgetManifestV4 = {
  id: 'sn:shopping-cart',
  name: 'Shopping Cart',
  version: '4.0.0',
  description: 'Shopping cart with item management and totals.',

  category: 'shopping-cart',
  additionalCategories: ['checkout'],
  tags: ['cart', 'shop', 'checkout', 'items', 'total'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('items', 'Cart Items', 'input', 'object[]', {
      description: 'Items in the cart',
      group: 'Data',
    }),
    slot('currency', 'Currency', 'input', 'string', {
      description: 'Currency code',
      group: 'Display',
      defaultValue: 'USD',
    }),
    slot('taxRate', 'Tax Rate', 'input', 'percentage', {
      description: 'Tax rate to apply',
      group: 'Calculation',
      defaultValue: 0,
    }),
    slot('shippingCost', 'Shipping Cost', 'input', 'number', {
      description: 'Shipping cost',
      group: 'Calculation',
      defaultValue: 0,
    }),
    slot('addItem', 'Add Item', 'input', 'event', {
      description: 'Add item to cart',
      group: 'Actions',
    }),
    slot('removeItem', 'Remove Item', 'input', 'event', {
      description: 'Remove item from cart',
      group: 'Actions',
    }),
    slot('clear', 'Clear Cart', 'input', 'trigger', {
      description: 'Clear all items',
      group: 'Actions',
    }),

    // OUTPUTS
    slot('allItems', 'All Items', 'output', 'object[]', {
      description: 'All items in cart',
      group: 'Data',
    }),
    slot('itemCount', 'Item Count', 'output', 'integer', {
      description: 'Total number of items',
      group: 'Stats',
    }),
    slot('subtotal', 'Subtotal', 'output', 'number', {
      description: 'Subtotal before tax/shipping',
      group: 'Totals',
    }),
    slot('tax', 'Tax', 'output', 'number', {
      description: 'Tax amount',
      group: 'Totals',
    }),
    slot('total', 'Total', 'output', 'number', {
      description: 'Total including tax and shipping',
      group: 'Totals',
    }),
    slot('events', 'Cart Events', 'output', 'event', {
      description: 'Events: itemAdded, itemRemoved, quantityChanged, cleared',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ShoppingCartWidget.tsx',
  defaultSize: { width: 350, height: 400 },
  defaultState: { items: [], currency: 'USD' },
};

// =============================================================================
// CHECKOUT FORM WIDGET
// =============================================================================

export const checkoutFormManifest: WidgetManifestV4 = {
  id: 'sn:checkout-form',
  name: 'Checkout Form',
  version: '4.0.0',
  description: 'Checkout form with shipping, billing, and payment.',

  category: 'checkout',
  additionalCategories: ['form', 'payment'],
  tags: ['checkout', 'payment', 'billing', 'shipping', 'form'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('cart', 'Cart', 'input', 'widget_ref', {
      description: 'Shopping cart with items',
      suggestedCategories: ['shopping-cart'],
      required: true,
      group: 'Data',
    }),
    slot('customer', 'Customer', 'input', 'object', {
      description: 'Pre-fill customer info',
      group: 'Data',
    }),
    slot('paymentMethods', 'Payment Methods', 'input', 'string[]', {
      description: 'Available payment methods',
      group: 'Config',
      defaultValue: ['card', 'paypal'],
    }),
    slot('shippingOptions', 'Shipping Options', 'input', 'object[]', {
      description: 'Available shipping options',
      group: 'Config',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Save order to database',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),

    // OUTPUTS
    slot('orderData', 'Order Data', 'output', 'object', {
      description: 'Complete order information',
      group: 'Data',
    }),
    slot('shippingAddress', 'Shipping Address', 'output', 'object', {
      description: 'Shipping address',
      group: 'Data',
    }),
    slot('billingAddress', 'Billing Address', 'output', 'object', {
      description: 'Billing address',
      group: 'Data',
    }),
    slot('isValid', 'Is Valid', 'output', 'boolean', {
      description: 'Whether form is valid',
      group: 'State',
    }),
    slot('events', 'Checkout Events', 'output', 'event', {
      description: 'Events: stepChanged, validated, submitted, paymentSuccess, paymentFailed',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/CheckoutFormWidget.tsx',
  defaultSize: { width: 500, height: 600 },
  defaultState: { step: 'shipping' },
};

// =============================================================================
// PRODUCT GRID WIDGET
// =============================================================================

export const productGridManifest: WidgetManifestV4 = {
  id: 'sn:product-grid',
  name: 'Product Grid',
  version: '4.0.0',
  description: 'Grid display of products with filtering and sorting.',

  category: 'product-grid',
  additionalCategories: ['gallery'],
  tags: ['products', 'grid', 'gallery', 'shop', 'catalog'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
    container: true,
  },

  slots: [
    // INPUTS
    slot('products', 'Products', 'input', 'object[]', {
      description: 'Array of product data',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Load products from database',
      suggestedCategories: ['database-bridge'],
      group: 'Data',
    }),
    slot('columns', 'Columns', 'input', 'integer', {
      description: 'Number of columns',
      group: 'Layout',
      defaultValue: 3,
    }),
    slot('filterBy', 'Filter By', 'input', 'string', {
      description: 'Filter by category or tag',
      group: 'Filter',
    }),
    slot('sortBy', 'Sort By', 'input', 'string', {
      description: 'price, name, rating, newest',
      group: 'Sort',
      defaultValue: 'newest',
    }),
    slot('cart', 'Cart', 'input', 'widget_ref', {
      description: 'Shopping cart for add-to-cart actions',
      suggestedCategories: ['shopping-cart'],
      group: 'Actions',
    }),

    // OUTPUTS
    slot('filteredProducts', 'Filtered Products', 'output', 'object[]', {
      description: 'Products after filtering/sorting',
      group: 'Data',
    }),
    slot('selectedProduct', 'Selected Product', 'output', 'object', {
      description: 'Currently selected product',
      group: 'Selection',
    }),
    slot('productCount', 'Product Count', 'output', 'integer', {
      description: 'Number of products displayed',
      group: 'Stats',
    }),
    slot('events', 'Grid Events', 'output', 'event', {
      description: 'Events: productClicked, filterChanged, sortChanged',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ProductGridWidget.tsx',
  defaultSize: { width: 800, height: 600 },
  defaultState: { columns: 3, sortBy: 'newest' },
};

// =============================================================================
// PRICE TAG WIDGET
// =============================================================================

export const priceTagManifest: WidgetManifestV4 = {
  id: 'sn:price-tag',
  name: 'Price Tag',
  version: '4.0.0',
  description: 'Display price with formatting, discounts, and currency.',

  category: 'price-display',
  tags: ['price', 'currency', 'discount', 'sale', 'cost'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('price', 'Price', 'input', 'number', {
      description: 'The price value',
      required: true,
      group: 'Price',
    }),
    slot('originalPrice', 'Original Price', 'input', 'number', {
      description: 'Original price for sale items',
      group: 'Price',
    }),
    slot('currency', 'Currency', 'input', 'string', {
      description: 'Currency code',
      group: 'Format',
      defaultValue: 'USD',
    }),
    slot('showDiscount', 'Show Discount', 'input', 'boolean', {
      description: 'Show discount percentage',
      group: 'Display',
      defaultValue: true,
    }),
    slot('size', 'Size', 'input', 'string', {
      description: 'small, medium, or large',
      group: 'Display',
      defaultValue: 'medium',
    }),

    // OUTPUTS
    slot('formattedPrice', 'Formatted Price', 'output', 'string', {
      description: 'Price with currency symbol',
      group: 'Output',
    }),
    slot('discountPercent', 'Discount %', 'output', 'percentage', {
      description: 'Discount percentage',
      group: 'Output',
    }),
    slot('savings', 'Savings', 'output', 'number', {
      description: 'Amount saved',
      group: 'Output',
    }),
  ],

  entry: 'widgets/builtin/PriceTagWidget.tsx',
  defaultSize: { width: 150, height: 60 },
  defaultState: { currency: 'USD', size: 'medium' },
};

// =============================================================================
// INVENTORY MANAGER WIDGET
// =============================================================================

export const inventoryManagerManifest: WidgetManifestV4 = {
  id: 'sn:inventory-manager',
  name: 'Inventory Manager',
  version: '4.0.0',
  description: 'Track and manage product inventory levels.',

  category: 'inventory-tracker',
  additionalCategories: ['stock'],
  tags: ['inventory', 'stock', 'quantity', 'manage', 'warehouse'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('products', 'Products', 'input', 'object[]', {
      description: 'Products with stock levels',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Sync inventory with database',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),
    slot('lowStockThreshold', 'Low Stock Threshold', 'input', 'integer', {
      description: 'Alert when stock below this',
      group: 'Config',
      defaultValue: 10,
    }),
    slot('updateStock', 'Update Stock', 'input', 'event', {
      description: 'Update product stock',
      group: 'Actions',
    }),

    // OUTPUTS
    slot('allStock', 'All Stock', 'output', 'object[]', {
      description: 'All products with stock',
      group: 'Data',
    }),
    slot('lowStock', 'Low Stock Items', 'output', 'object[]', {
      description: 'Items below threshold',
      group: 'Alerts',
    }),
    slot('outOfStock', 'Out of Stock', 'output', 'object[]', {
      description: 'Items with zero stock',
      group: 'Alerts',
    }),
    slot('totalValue', 'Total Value', 'output', 'number', {
      description: 'Total inventory value',
      group: 'Stats',
    }),
    slot('events', 'Inventory Events', 'output', 'event', {
      description: 'Events: stockUpdated, lowStockAlert, outOfStockAlert',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/InventoryManagerWidget.tsx',
  defaultSize: { width: 600, height: 400 },
  defaultState: { lowStockThreshold: 10 },
};

// =============================================================================
// ORDER HISTORY WIDGET
// =============================================================================

export const orderHistoryManifest: WidgetManifestV4 = {
  id: 'sn:order-history',
  name: 'Order History',
  version: '4.0.0',
  description: 'Display and manage past orders.',

  category: 'order-history',
  additionalCategories: ['customer'],
  tags: ['orders', 'history', 'purchases', 'tracking'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('orders', 'Orders', 'input', 'object[]', {
      description: 'Order data',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Load orders from database',
      suggestedCategories: ['database-bridge'],
      group: 'Data',
    }),
    slot('customerId', 'Customer ID', 'input', 'string', {
      description: 'Filter by customer',
      group: 'Filter',
    }),
    slot('dateRange', 'Date Range', 'input', 'object', {
      description: 'Filter by date range',
      group: 'Filter',
    }),
    slot('statusFilter', 'Status Filter', 'input', 'string', {
      description: 'pending, shipped, delivered, cancelled',
      group: 'Filter',
    }),

    // OUTPUTS
    slot('filteredOrders', 'Filtered Orders', 'output', 'object[]', {
      description: 'Orders after filtering',
      group: 'Data',
    }),
    slot('selectedOrder', 'Selected Order', 'output', 'object', {
      description: 'Currently selected order',
      group: 'Selection',
    }),
    slot('orderStats', 'Order Stats', 'output', 'object', {
      description: 'Order statistics',
      group: 'Stats',
    }),
    slot('events', 'Order Events', 'output', 'event', {
      description: 'Events: orderSelected, statusUpdated, refundRequested',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/OrderHistoryWidget.tsx',
  defaultSize: { width: 700, height: 500 },
  defaultState: {},
};

// =============================================================================
// COUPON CODE WIDGET
// =============================================================================

export const couponCodeManifest: WidgetManifestV4 = {
  id: 'sn:coupon-code',
  name: 'Coupon Code',
  version: '4.0.0',
  description: 'Apply and validate coupon codes for discounts.',

  category: 'coupon',
  additionalCategories: ['discount'],
  tags: ['coupon', 'promo', 'discount', 'code', 'voucher'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('validCoupons', 'Valid Coupons', 'input', 'object[]', {
      description: 'List of valid coupon codes',
      group: 'Config',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Validate against database',
      suggestedCategories: ['database-bridge'],
      group: 'Validation',
    }),
    slot('orderTotal', 'Order Total', 'input', 'number', {
      description: 'Current order total',
      group: 'Calculation',
    }),
    slot('appliedCode', 'Applied Code', 'input', 'string', {
      description: 'Pre-apply a code',
      group: 'Data',
    }),

    // OUTPUTS
    slot('discount', 'Discount', 'output', 'number', {
      description: 'Discount amount',
      group: 'Output',
    }),
    slot('discountType', 'Discount Type', 'output', 'string', {
      description: 'percentage or fixed',
      group: 'Output',
    }),
    slot('isValid', 'Is Valid', 'output', 'boolean', {
      description: 'Whether applied code is valid',
      group: 'State',
    }),
    slot('errorMessage', 'Error Message', 'output', 'string', {
      description: 'Validation error message',
      group: 'State',
    }),
    slot('events', 'Coupon Events', 'output', 'event', {
      description: 'Events: applied, removed, invalid',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/CouponCodeWidget.tsx',
  defaultSize: { width: 300, height: 100 },
  defaultState: {},
};

// =============================================================================
// EXPORT ALL
// =============================================================================

export const commerceManifests: WidgetManifestV4[] = [
  productCardManifest,
  shoppingCartManifest,
  checkoutFormManifest,
  productGridManifest,
  priceTagManifest,
  inventoryManagerManifest,
  orderHistoryManifest,
  couponCodeManifest,
];
