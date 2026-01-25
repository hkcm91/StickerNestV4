-- Follow Counts Migration
-- Adds follower_count and following_count to profiles table
-- Creates triggers to automatically maintain counts when follows are inserted/deleted

-- 1. Add count columns to profiles table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS follower_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS following_count INTEGER DEFAULT 0;

-- 2. Create function to update follower count on the followed user
CREATE OR REPLACE FUNCTION update_follow_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Increment follower_count for the user being followed
    UPDATE public.profiles
    SET follower_count = follower_count + 1
    WHERE id = NEW.following_id::uuid;

    -- Increment following_count for the user who followed
    UPDATE public.profiles
    SET following_count = following_count + 1
    WHERE id = NEW.follower_id::uuid;

    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    -- Decrement follower_count for the user who was unfollowed
    UPDATE public.profiles
    SET follower_count = GREATEST(0, follower_count - 1)
    WHERE id = OLD.following_id::uuid;

    -- Decrement following_count for the user who unfollowed
    UPDATE public.profiles
    SET following_count = GREATEST(0, following_count - 1)
    WHERE id = OLD.follower_id::uuid;

    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Create trigger on follows table
DROP TRIGGER IF EXISTS on_follow_change ON public.follows;
CREATE TRIGGER on_follow_change
AFTER INSERT OR DELETE ON public.follows
FOR EACH ROW
EXECUTE FUNCTION update_follow_counts();

-- 4. Backfill existing counts from current follows data
UPDATE public.profiles p
SET follower_count = (
  SELECT COUNT(*) FROM public.follows f WHERE f.following_id::uuid = p.id
);

UPDATE public.profiles p
SET following_count = (
  SELECT COUNT(*) FROM public.follows f WHERE f.follower_id::uuid = p.id
);

-- 5. Create index on the new columns for faster queries
CREATE INDEX IF NOT EXISTS idx_profiles_follower_count ON public.profiles(follower_count);
CREATE INDEX IF NOT EXISTS idx_profiles_following_count ON public.profiles(following_count);
