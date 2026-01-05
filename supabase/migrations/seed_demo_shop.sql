-- StickerNest Demo Shop Seed - COMPLETE FIX
-- Run this in Supabase SQL Editor to create the demo shop

-- =====================================================
-- STEP 1: Ensure RLS allows public canvas access
-- =====================================================

-- Drop existing policy if it exists and recreate with proper permissions
DROP POLICY IF EXISTS "Public canvases are viewable by everyone" ON canvases;
DROP POLICY IF EXISTS "anon_can_read_public_canvases" ON canvases;

-- Create a permissive policy for anonymous users to read public canvases
CREATE POLICY "anon_can_read_public_canvases"
    ON canvases FOR SELECT
    TO anon, authenticated
    USING (visibility = 'public' OR visibility = 'unlisted');

-- Also ensure widgets are readable for public canvases
DROP POLICY IF EXISTS "Widgets viewable with canvas" ON widget_instances;
DROP POLICY IF EXISTS "anon_can_read_public_widgets" ON widget_instances;

CREATE POLICY "anon_can_read_public_widgets"
    ON widget_instances FOR SELECT
    TO anon, authenticated
    USING (EXISTS (
        SELECT 1 FROM canvases
        WHERE canvases.id = widget_instances.canvas_id
        AND canvases.visibility IN ('public', 'unlisted')
    ));

-- Ensure products are readable
DROP POLICY IF EXISTS "Products on public canvases are viewable" ON canvas_products;
DROP POLICY IF EXISTS "anon_can_read_products" ON canvas_products;

CREATE POLICY "anon_can_read_products"
    ON canvas_products FOR SELECT
    TO anon, authenticated
    USING (active = true);

-- =====================================================
-- STEP 2: Create demo data with proper IDs
-- =====================================================

-- Use a DO block to handle the seeding
DO $$
DECLARE
  creator_id TEXT := 'demo-creator-001';
  demo_canvas_id TEXT := 'demo-canvas-001';
BEGIN
  -- 2a. Create test creator in users table
  INSERT INTO users (id, username, email, password, created_at, updated_at)
  VALUES (
    creator_id,
    'testshop',
    'testshop@stickernest.test',
    '$2b$10$dummyhashfortestingonly1234567890abcdef',
    NOW(),
    NOW()
  )
  ON CONFLICT (email) DO UPDATE SET username = 'testshop';

  -- 2b. Create demo canvas (public visibility)
  INSERT INTO canvases (id, user_id, name, slug, description, visibility, width, height, created_at, updated_at)
  VALUES (
    demo_canvas_id,
    creator_id,
    'Demo Digital Store',
    'demo-shop',
    'Interactive demo of the StickerNest commerce system - browse products, sign up, and checkout!',
    'public',
    1920,
    1080,
    NOW(),
    NOW()
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = 'Demo Digital Store',
    visibility = 'public',
    description = EXCLUDED.description;

  -- 2c. Create demo products
  INSERT INTO canvas_products (id, canvas_id, creator_id, name, description, price_cents, download_url, image_url, product_type, track_inventory, active, download_limit, sort_order, created_at, updated_at)
  VALUES
    ('demo-product-1', demo_canvas_id, creator_id, 'Starter Sticker Pack', 'Get started with 10 hand-crafted stickers. Perfect for beginners!', 299, '/api/test-assets/sample-sticker-pack.txt', 'https://picsum.photos/seed/demo-starter/400/300', 'digital_download', false, true, 5, 0, NOW(), NOW()),
    ('demo-product-2', demo_canvas_id, creator_id, 'Pro Designer Bundle', 'Everything you need: 50 stickers, 5 templates, and exclusive widgets. Best value!', 1999, '/api/test-assets/widget-bundle.txt', 'https://picsum.photos/seed/demo-pro/400/300', 'digital_download', true, true, 5, 1, NOW(), NOW())
  ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, price_cents = EXCLUDED.price_cents, active = true;

  -- 2d. Create demo widgets on canvas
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

  -- 2e. Create test customer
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

  RAISE NOTICE 'Demo shop seeded successfully!';
END $$;

-- =====================================================
-- STEP 3: Verify the data was created
-- =====================================================

SELECT 'Canvas created:' as status, id, name, slug, visibility FROM canvases WHERE slug = 'demo-shop';
SELECT 'Products created:' as status, count(*) as product_count FROM canvas_products WHERE canvas_id = 'demo-canvas-001';
SELECT 'Widgets created:' as status, count(*) as widget_count FROM widget_instances WHERE canvas_id = 'demo-canvas-001';

-- Final message
SELECT '✓ Demo shop ready! Visit /c/demo-shop to test.' as result;
