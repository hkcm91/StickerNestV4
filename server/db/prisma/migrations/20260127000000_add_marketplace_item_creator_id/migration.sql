-- AlterTable: Make creator_id optional on marketplace_items
ALTER TABLE "marketplace_items" ALTER COLUMN "creator_id" DROP NOT NULL;

-- DropForeignKey: Remove existing cascade constraint
ALTER TABLE "marketplace_items" DROP CONSTRAINT IF EXISTS "marketplace_items_creator_id_fkey";

-- AddForeignKey: Re-add with SET NULL on delete
ALTER TABLE "marketplace_items" ADD CONSTRAINT "marketplace_items_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
