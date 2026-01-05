-- StickerNest Demo Shop Seed
-- Paste this into Supabase SQL Editor to create the demo shop

-- 1. Create test creator user
INSERT INTO users (id, email, password_hash, display_name, email_verified, created_at, updated_at)
VALUES (
  'demo-creator-001',
  'testshop@stickernest.test',
  '$2b$10$dummyhashfortestingonly1234567890abcdef',
  'Test Shop Owner',
  true,
  NOW(),
  NOW()
)
ON CONFLICT (email) DO UPDATE SET display_name = 'Test Shop Owner';

-- Get the creator ID
DO $$
DECLARE
  creator_id TEXT;
  demo_canvas_id TEXT;
BEGIN
  SELECT id INTO creator_id FROM users WHERE email = 'testshop@stickernest.test';

  -- 2. Create demo canvas
  INSERT INTO canvases (id, owner_id, title, slug, description, is_public, metadata, created_at, updated_at)
  VALUES (
    'demo-canvas-001',
    creator_id,
    'Demo Digital Store',
    'demo-shop',
    'Interactive demo of the StickerNest commerce system - browse products, sign up, and checkout!',
    true,
    '{"commerce": {"enabled": true, "stripeConnected": false, "shopType": "digital", "demoMode": true}}',
    NOW(),
    NOW()
  )
  ON CONFLICT (owner_id, slug) DO UPDATE SET title = 'Demo Digital Store';

  SELECT id INTO demo_canvas_id FROM canvases WHERE slug = 'demo-shop' AND owner_id = creator_id;

  -- 3. Create demo products
  INSERT INTO canvas_products (id, canvas_id, creator_id, name, description, price_cents, download_url, image_url, product_type, track_inventory, active, download_limit, sort_order, created_at, updated_at)
  VALUES
    ('demo-product-1', demo_canvas_id, creator_id, 'Starter Sticker Pack', 'Get started with 10 hand-crafted stickers. Perfect for beginners!', 299, '/api/test-assets/sample-sticker-pack.txt', 'https://picsum.photos/seed/demo-starter/400/300', 'digital_download', false, true, 5, 0, NOW(), NOW()),
    ('demo-product-2', demo_canvas_id, creator_id, 'Pro Designer Bundle', 'Everything you need: 50 stickers, 5 templates, and exclusive widgets. Best value!', 1999, '/api/test-assets/widget-bundle.txt', 'https://picsum.photos/seed/demo-pro/400/300', 'digital_download', true, true, 5, 1, NOW(), NOW())
  ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, price_cents = EXCLUDED.price_cents;

  -- 4. Create demo widgets on canvas
  INSERT INTO widget_instances (id, canvas_id, widget_def_id, x, y, width, height, z_index, config, created_at, updated_at)
  VALUES
    ('demo-product-gallery', demo_canvas_id, 'stickernest.product-gallery', 20, 20, 600, 500, 1,
     format('{"creatorId": "%s", "canvasSlug": "demo-shop", "showPrices": true, "showInventory": true, "layout": "grid", "columns": 2}', creator_id)::jsonb, NOW(), NOW()),
    ('demo-checkout-flow', demo_canvas_id, 'stickernest.checkout-flow', 640, 20, 380, 500, 1,
     format('{"creatorId": "%s", "testMode": true, "showTestCard": true}', creator_id)::jsonb, NOW(), NOW()),
    ('demo-customer-login', demo_canvas_id, 'stickernest.customer-login', 20, 540, 400, 350, 1,
     format('{"creatorId": "%s", "showRegister": true, "title": "Sign In or Create Account"}', creator_id)::jsonb, NOW(), NOW()),
    ('demo-customer-dashboard', demo_canvas_id, 'stickernest.customer-dashboard', 440, 540, 580, 350, 1,
     format('{"creatorId": "%s", "showDownloads": true, "showOrders": true}', creator_id)::jsonb, NOW(), NOW())
  ON CONFLICT (id) DO UPDATE SET config = EXCLUDED.config;

  -- 5. Create test customer
  INSERT INTO canvas_customers (id, creator_id, email, password_hash, name, email_verified, created_at, updated_at)
  VALUES (
    'demo-customer-001',
    creator_id,
    'testcustomer@stickernest.test',
    '$2b$10$dummyhashfortestingonly1234567890abcdef',
    'Test Customer',
    true,
    NOW(),
    NOW()
  )
  ON CONFLICT (creator_id, email) DO NOTHING;

END $$;

-- Done!
SELECT 'Demo shop created! Visit /c/demo-shop to test.' as result;
