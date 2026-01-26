const { Client } = require('pg');
require('dotenv').config();

async function main() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();

  // Check for new tables
  const { rows: tables } = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name IN (
      'user_mutes', 'follow_requests', 'mentions',
      'reactions', 'badge_definitions', 'user_badges', 'reports',
      'profile_views', 'friend_lists', 'friend_list_members'
    )
    ORDER BY table_name
  `);
  console.log('New Social Tables:', tables.map(t => t.table_name).join(', '));

  // Check profiles columns
  const { rows: profileCols } = await client.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'profiles'
    AND column_name IN (
      'banner_url', 'website', 'location', 'twitter_handle', 'github_handle',
      'discord_handle', 'privacy_mode', 'show_online_status', 'allow_dms',
      'canvas_count', 'is_verified', 'is_creator', 'role', 'email'
    )
    ORDER BY column_name
  `);
  console.log('\nNew Profile Columns:', profileCols.map(c => c.column_name).join(', '));

  // Check functions
  const { rows: funcs } = await client.query(`
    SELECT routine_name FROM information_schema.routines
    WHERE routine_schema = 'public'
    AND routine_name IN (
      'is_muted', 'request_follow', 'toggle_reaction', 'get_user_badges',
      'record_profile_view', 'is_close_friend', 'add_close_friend'
    )
  `);
  console.log('\nNew Functions:', funcs.map(f => f.routine_name).join(', '));

  // Check badge definitions
  const { rows: badges } = await client.query(`SELECT slug, name, tier FROM public.badge_definitions ORDER BY slug`);
  console.log('\nBadge Definitions:', badges.length, 'badges');
  badges.forEach(b => console.log(`  - ${b.slug} (${b.tier}): ${b.name}`));

  await client.end();
}
main().catch(console.error);
