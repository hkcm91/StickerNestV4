-- Performance indexes for marketplace and purchase queries

-- Composite index for marketplace discovery (trending, popular items)
CREATE INDEX IF NOT EXISTS "marketplace_items_popularity_idx"
ON "marketplace_items"("is_published", "downloads" DESC, "rating" DESC);

-- Composite index for creator's items listing
CREATE INDEX IF NOT EXISTS "marketplace_items_creator_list_idx"
ON "marketplace_items"("creator_id", "is_published", "created_at" DESC);

-- Composite index for user's purchase history
CREATE INDEX IF NOT EXISTS "marketplace_purchases_user_history_idx"
ON "marketplace_purchases"("user_id", "status", "purchased_at" DESC);

-- Composite index for embed token validation (fast token lookup with status)
CREATE INDEX IF NOT EXISTS "widget_embed_tokens_validation_idx"
ON "widget_embed_tokens"("token", "is_active", "expires_at");

-- Composite index for creator earnings queries
CREATE INDEX IF NOT EXISTS "marketplace_purchases_creator_earnings_idx"
ON "marketplace_purchases"("status", "purchased_at", "creator_earnings");

-- Index for feed queries
CREATE INDEX IF NOT EXISTS "activities_feed_idx"
ON "activities"("visibility", "created_at" DESC);

-- Index for notification queries
CREATE INDEX IF NOT EXISTS "notifications_unread_idx"
ON "notifications"("user_id", "is_read", "created_at" DESC);
