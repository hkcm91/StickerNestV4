-- Add install_count and total_earnings fields to widget_packages table
ALTER TABLE "widget_packages" ADD COLUMN IF NOT EXISTS "install_count" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "widget_packages" ADD COLUMN IF NOT EXISTS "total_earnings" INTEGER NOT NULL DEFAULT 0;

-- Add widget_id, install_count, and total_earnings fields to marketplace_items table
ALTER TABLE "marketplace_items" ADD COLUMN IF NOT EXISTS "widget_id" TEXT;
ALTER TABLE "marketplace_items" ADD COLUMN IF NOT EXISTS "install_count" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "marketplace_items" ADD COLUMN IF NOT EXISTS "total_earnings" INTEGER NOT NULL DEFAULT 0;

-- Create index for widget_id on marketplace_items for faster lookups
CREATE INDEX IF NOT EXISTS "marketplace_items_widget_id_idx" ON "marketplace_items"("widget_id");
