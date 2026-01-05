-- StickerNest Demo Shop Seed - CORRECTED FOR SUPABASE
-- Paste this into Supabase SQL Editor to create the demo shop

-- 1. Create test creator user (using correct column names)
INSERT INTO users (id, username, email, password, created_at, updated_at)
VALUES (
  'demo-creator-001',
  'testshop',
  'testshop@stickernest.test',
  '$2b$10$dummyhashfortestingonly1234567890abcdef',
  NOW(),
  NOW()
)
ON CONFLICT (email) DO UPDATE SET username = 'testshop';

-- Get the creator ID and create demo data
DO $$
DECLARE
  creator_id TEXT;
  demo_canvas_id TEXT;
BEGIN
  SELECT id INTO creator_id FROM users WHERE email = 'testshop@stickernest.test';

  -- 2. Create demo canvas (using correct column names: user_id, name, visibility)
  INSERT INTO canvases (id, user_id, name, slug, description, visibility, created_at, updated_at)
  VALUES (
    'demo-canvas-001',
    creator_id,
    'Demo Digital Store',
    'demo-shop',
    'Interactive demo of the StickerNest commerce system - browse products, sign up, and checkout!',
    'public',
    NOW(),
    NOW()
  )
  ON CONFLICT (slug) DO UPDATE SET name = 'Demo Digital Store';

  SELECT id INTO demo_canvas_id FROM canvases WHERE slug = 'demo-shop';

  -- 3. Create demo products (using correct column names)
  INSERT INTO canvas_products (id, canvas_id, creator_id, name, description, price_cents, download_url, image_url, product_type, track_inventory, active, download_limit, sort_order, created_at, updated_at)
  VALUES
    ('demo-product-1', demo_canvas_id, creator_id, 'Starter Sticker Pack', 'Get started with 10 hand-crafted stickers. Perfect for beginners!', 299, '/api/test-assets/sample-sticker-pack.txt', 'https://picsum.photos/seed/demo-starter/400/300', 'digital_download', false, true, 5, 0, NOW(), NOW()),
    ('demo-product-2', demo_canvas_id, creator_id, 'Pro Designer Bundle', 'Everything you need: 50 stickers, 5 templates, and exclusive widgets. Best value!', 1999, '/api/test-assets/widget-bundle.txt', 'https://picsum.photos/seed/demo-pro/400/300', 'digital_download', true, true, 5, 1, NOW(), NOW())
  ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, price_cents = EXCLUDED.price_cents;

  -- 4. Create demo widgets on canvas (using correct column names: position_x, position_y)
  INSERT INTO widget_instances (id, canvas_id, widget_def_id, position_x, position_y, width, height, z_index, state, created_at, updated_at)
  VALUES
    ('demo-product-gallery', demo_canvas_id, 'stickernest.product-gallery', 20, 20, 600, 500, 1,
     format('{"creatorId": "%s", "canvasSlug": "demo-shop", "showPrices": true, "showInventory": true, "layout": "grid", "columns": 2}', creator_id)::jsonb, NOW(), NOW()),
    ('demo-checkout-flow', demo_canvas_id, 'stickernest.checkout-flow', 640, 20, 380, 500, 1,
     format('{"creatorId": "%s", "testMode": true, "showTestCard": true}', creator_id)::jsonb, NOW(), NOW()),
    ('demo-customer-login', demo_canvas_id, 'stickernest.customer-login', 20, 540, 400, 350, 1,
     format('{"creatorId": "%s", "showRegister": true, "title": "Sign In or Create Account"}', creator_id)::jsonb, NOW(), NOW()),
    ('demo-customer-dashboard', demo_canvas_id, 'stickernest.customer-dashboard', 440, 540, 580, 350, 1,
     format('{"creatorId": "%s", "showDownloads": true, "showOrders": true}', creator_id)::jsonb, NOW(), NOW())
  ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state;

  -- 5. Create test customer (using correct column names)
  INSERT INTO canvas_customers (id, creator_id, email, password_hash, name, email_verified, auth_provider, created_at, updated_at)
  VALUES (
    'demo-customer-001',
    creator_id,
    'testcustomer@stickernest.test',
    '$2b$10$dummyhashfortestingonly1234567890abcdef',
    'Test Customer',
    true,
    'email_password',
    NOW(),
    NOW()
  )
  ON CONFLICT (creator_id, email) DO NOTHING;

END $$;

-- Done!
SELECT 'Demo shop created! Visit /c/demo-shop to test.' as result;
