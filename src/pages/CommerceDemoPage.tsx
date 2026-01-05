/**
 * StickerNest Commerce Demo Page
 *
 * Interactive demo of the commerce system - no database required.
 * Tests: Product gallery, checkout flow, customer auth, and downloads.
 */

import React, { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShoppingCart, User, Package, CreditCard, Download, LogIn, LogOut } from 'lucide-react';

// ==================
// Mock Data
// ==================

const MOCK_PRODUCTS = [
  {
    id: 'product-1',
    name: 'Starter Sticker Pack',
    description: 'Get started with 10 hand-crafted stickers. Perfect for beginners!',
    priceCents: 299,
    imageUrl: 'https://picsum.photos/seed/starter-pack/400/300',
    downloadUrl: '/demo-downloads/starter-pack.zip',
  },
  {
    id: 'product-2',
    name: 'Pro Designer Bundle',
    description: 'Everything you need: 50 stickers, 5 templates, and exclusive widgets.',
    priceCents: 1999,
    imageUrl: 'https://picsum.photos/seed/pro-bundle/400/300',
    downloadUrl: '/demo-downloads/pro-bundle.zip',
  },
  {
    id: 'product-3',
    name: 'Animated Lottie Set',
    description: '25 premium animated stickers in Lottie format. Bring your canvas to life!',
    priceCents: 999,
    imageUrl: 'https://picsum.photos/seed/lottie-set/400/300',
    downloadUrl: '/demo-downloads/lottie-set.zip',
  },
];

const MOCK_CUSTOMER = {
  email: 'demo@stickernest.test',
  name: 'Demo Customer',
  purchases: ['product-1'], // Already purchased starter pack
};

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0f0f19 0%, #1a1a2e 50%, #16213e 100%)',
    color: '#e2e8f0',
    fontFamily: 'system-ui, -apple-system, sans-serif',
  },
  header: {
    padding: '16px 24px',
    borderBottom: '1px solid rgba(255,255,255,0.1)',
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  },
  backLink: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: '#94a3b8',
    textDecoration: 'none',
    fontSize: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: 600,
    margin: 0,
  },
  container: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: 24,
    display: 'grid',
    gridTemplateColumns: '1fr 380px',
    gap: 24,
  },
  section: {
    background: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 20,
    border: '1px solid rgba(255,255,255,0.1)',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 600,
    marginBottom: 16,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  productGrid: {
    display: 'grid',
    gap: 16,
  },
  productCard: {
    background: 'rgba(255,255,255,0.03)',
    borderRadius: 8,
    overflow: 'hidden',
    border: '1px solid rgba(255,255,255,0.08)',
  },
  productImage: {
    width: '100%',
    height: 140,
    objectFit: 'cover',
  },
  productInfo: {
    padding: 12,
  },
  productName: {
    fontSize: 14,
    fontWeight: 600,
    marginBottom: 4,
  },
  productDesc: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 8,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: 700,
    color: '#8b5cf6',
  },
  button: {
    background: '#8b5cf6',
    color: 'white',
    border: 'none',
    borderRadius: 6,
    padding: '8px 16px',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    width: '100%',
    justifyContent: 'center',
  },
  buttonSecondary: {
    background: 'rgba(139, 92, 246, 0.2)',
    color: '#a78bfa',
  },
  buttonSuccess: {
    background: '#10b981',
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 16,
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 6,
    color: '#e2e8f0',
    fontSize: 14,
    marginBottom: 8,
  },
  cartItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 0',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
  },
  emptyState: {
    textAlign: 'center' as const,
    color: '#64748b',
    padding: 20,
    fontSize: 14,
  },
  badge: {
    background: '#10b981',
    color: 'white',
    fontSize: 10,
    padding: '2px 6px',
    borderRadius: 4,
    marginLeft: 8,
  },
  log: {
    background: 'rgba(0,0,0,0.3)',
    borderRadius: 6,
    padding: 12,
    fontSize: 12,
    fontFamily: 'monospace',
    maxHeight: 150,
    overflow: 'auto',
  },
};

// ==================
// Component
// ==================

export const CommerceDemoPage: React.FC = () => {
  // Auth state
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [customer, setCustomer] = useState(MOCK_CUSTOMER);

  // Cart state
  const [cart, setCart] = useState<string[]>([]);

  // Checkout state
  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'payment' | 'complete'>('cart');

  // Activity log
  const [logs, setLogs] = useState<string[]>(['Commerce demo initialized']);

  const addLog = (msg: string) => {
    setLogs(prev => [...prev.slice(-9), `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  // Handlers
  const handleAddToCart = useCallback((productId: string) => {
    const product = MOCK_PRODUCTS.find(p => p.id === productId);
    if (product) {
      setCart(prev => [...prev, productId]);
      addLog(`Added "${product.name}" to cart`);
    }
  }, []);

  const handleRemoveFromCart = useCallback((productId: string) => {
    setCart(prev => prev.filter(id => id !== productId));
    addLog('Removed item from cart');
  }, []);

  const handleLogin = useCallback(() => {
    setIsLoggedIn(true);
    addLog(`Logged in as ${customer.email}`);
  }, [customer.email]);

  const handleLogout = useCallback(() => {
    setIsLoggedIn(false);
    setCheckoutStep('cart');
    addLog('Logged out');
  }, []);

  const handleCheckout = useCallback(() => {
    if (!isLoggedIn) {
      addLog('Please login to checkout');
      return;
    }
    setCheckoutStep('payment');
    addLog('Proceeding to payment...');
  }, [isLoggedIn]);

  const handlePayment = useCallback(() => {
    addLog('Processing payment (test mode)...');
    setTimeout(() => {
      // Add purchased items to customer
      setCustomer(prev => ({
        ...prev,
        purchases: [...prev.purchases, ...cart],
      }));
      setCart([]);
      setCheckoutStep('complete');
      addLog('Payment successful! Downloads available.');
    }, 1500);
  }, [cart]);

  const handleDownload = useCallback((productId: string) => {
    const product = MOCK_PRODUCTS.find(p => p.id === productId);
    if (product) {
      addLog(`Downloading "${product.name}"...`);
      // In real app, this would trigger actual download
      setTimeout(() => addLog('Download complete!'), 500);
    }
  }, []);

  // Calculate cart total
  const cartTotal = cart.reduce((sum, id) => {
    const product = MOCK_PRODUCTS.find(p => p.id === id);
    return sum + (product?.priceCents || 0);
  }, 0);

  return (
    <div style={styles.page}>
      {/* Header */}
      <header style={styles.header}>
        <Link to="/" style={styles.backLink}>
          <ArrowLeft size={16} />
          Back
        </Link>
        <h1 style={styles.title}>Commerce Demo</h1>
        <span style={{ color: '#64748b', fontSize: 13 }}>
          Test the full purchase flow - no real charges
        </span>
      </header>

      {/* Main Content */}
      <div style={styles.container}>
        {/* Products Section */}
        <div>
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>
              <Package size={18} />
              Products
            </h2>
            <div style={styles.productGrid}>
              {MOCK_PRODUCTS.map(product => {
                const isPurchased = customer.purchases.includes(product.id);
                const inCart = cart.includes(product.id);

                return (
                  <div key={product.id} style={styles.productCard}>
                    <img src={product.imageUrl} alt={product.name} style={styles.productImage} />
                    <div style={styles.productInfo}>
                      <div style={styles.productName}>
                        {product.name}
                        {isPurchased && <span style={styles.badge}>Owned</span>}
                      </div>
                      <div style={styles.productDesc}>{product.description}</div>
                      <div style={styles.productPrice}>
                        ${(product.priceCents / 100).toFixed(2)}
                      </div>
                      {isPurchased ? (
                        <button
                          style={{ ...styles.button, ...styles.buttonSuccess }}
                          onClick={() => handleDownload(product.id)}
                        >
                          <Download size={14} />
                          Download
                        </button>
                      ) : inCart ? (
                        <button
                          style={{ ...styles.button, ...styles.buttonSecondary }}
                          onClick={() => handleRemoveFromCart(product.id)}
                        >
                          Remove from Cart
                        </button>
                      ) : (
                        <button
                          style={styles.button}
                          onClick={() => handleAddToCart(product.id)}
                        >
                          <ShoppingCart size={14} />
                          Add to Cart
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Activity Log */}
          <div style={{ ...styles.section, marginTop: 16 }}>
            <h2 style={styles.sectionTitle}>Activity Log</h2>
            <div style={styles.log}>
              {logs.map((log, i) => (
                <div key={i} style={{ marginBottom: 4 }}>{log}</div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div style={styles.sidebar}>
          {/* Auth Section */}
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>
              <User size={18} />
              Account
            </h2>
            {isLoggedIn ? (
              <div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontWeight: 500 }}>{customer.name}</div>
                  <div style={{ fontSize: 13, color: '#94a3b8' }}>{customer.email}</div>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                  Purchases: {customer.purchases.length} items
                </div>
                <button
                  style={{ ...styles.button, ...styles.buttonSecondary }}
                  onClick={handleLogout}
                >
                  <LogOut size={14} />
                  Sign Out
                </button>
              </div>
            ) : (
              <div>
                <input
                  type="email"
                  placeholder="Email"
                  defaultValue="demo@stickernest.test"
                  style={styles.input}
                />
                <input
                  type="password"
                  placeholder="Password"
                  defaultValue="demo123"
                  style={styles.input}
                />
                <button style={styles.button} onClick={handleLogin}>
                  <LogIn size={14} />
                  Sign In
                </button>
              </div>
            )}
          </div>

          {/* Cart / Checkout Section */}
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>
              {checkoutStep === 'complete' ? (
                <>
                  <Download size={18} />
                  Order Complete
                </>
              ) : (
                <>
                  <ShoppingCart size={18} />
                  Cart ({cart.length})
                </>
              )}
            </h2>

            {checkoutStep === 'cart' && (
              <>
                {cart.length === 0 ? (
                  <div style={styles.emptyState}>Your cart is empty</div>
                ) : (
                  <>
                    {cart.map(id => {
                      const product = MOCK_PRODUCTS.find(p => p.id === id);
                      return product ? (
                        <div key={id} style={styles.cartItem}>
                          <span style={{ fontSize: 13 }}>{product.name}</span>
                          <span style={{ color: '#8b5cf6', fontWeight: 500 }}>
                            ${(product.priceCents / 100).toFixed(2)}
                          </span>
                        </div>
                      ) : null;
                    })}
                    <div style={{ ...styles.cartItem, borderBottom: 'none', fontWeight: 600 }}>
                      <span>Total</span>
                      <span style={{ color: '#8b5cf6' }}>
                        ${(cartTotal / 100).toFixed(2)}
                      </span>
                    </div>
                    <button style={styles.button} onClick={handleCheckout}>
                      <CreditCard size={14} />
                      Checkout
                    </button>
                  </>
                )}
              </>
            )}

            {checkoutStep === 'payment' && (
              <div>
                <div style={{ marginBottom: 12, fontSize: 13, color: '#94a3b8' }}>
                  Test card: 4242 4242 4242 4242
                </div>
                <input
                  placeholder="Card number"
                  defaultValue="4242 4242 4242 4242"
                  style={styles.input}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <input placeholder="MM/YY" defaultValue="12/28" style={{ ...styles.input, flex: 1 }} />
                  <input placeholder="CVC" defaultValue="123" style={{ ...styles.input, flex: 1 }} />
                </div>
                <button style={styles.button} onClick={handlePayment}>
                  Pay ${(cartTotal / 100).toFixed(2)}
                </button>
              </div>
            )}

            {checkoutStep === 'complete' && (
              <div>
                <div style={{ textAlign: 'center', padding: 16 }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🎉</div>
                  <div style={{ fontWeight: 500, marginBottom: 4 }}>Thank you!</div>
                  <div style={{ fontSize: 13, color: '#94a3b8' }}>
                    Your downloads are now available.
                  </div>
                </div>
                <button
                  style={{ ...styles.button, ...styles.buttonSecondary }}
                  onClick={() => setCheckoutStep('cart')}
                >
                  Continue Shopping
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CommerceDemoPage;
