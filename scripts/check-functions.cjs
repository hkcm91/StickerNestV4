const { Client } = require('pg');
require('dotenv').config();

async function main() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();

  // Check for are_friends function
  const { rows: funcs } = await client.query(`
    SELECT routine_name, routine_type
    FROM information_schema.routines
    WHERE routine_schema = 'public'
    AND routine_name IN ('are_friends', 'is_blocked', 'can_send_dm_to_user')
  `);
  console.log('Critical functions:', funcs.length ? funcs.map(f => f.routine_name).join(', ') : 'NONE FOUND!');

  // Check RLS on follows table
  const { rows: policies } = await client.query(`
    SELECT tablename, policyname, cmd, qual
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'follows'
  `);
  console.log('\nFollows RLS policies:', policies.length);
  policies.forEach(p => console.log(`  - ${p.policyname} (${p.cmd})`));

  // Check RLS on canvases table
  const { rows: canvasPolicies } = await client.query(`
    SELECT tablename, policyname, cmd
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'canvases'
  `);
  console.log('\nCanvases RLS policies:', canvasPolicies.length);
  canvasPolicies.forEach(p => console.log(`  - ${p.policyname} (${p.cmd})`));

  // Check if RLS is enabled
  const { rows: rlsStatus } = await client.query(`
    SELECT relname, relrowsecurity
    FROM pg_class
    WHERE relname IN ('follows', 'canvases', 'profiles')
  `);
  console.log('\nRLS enabled:');
  rlsStatus.forEach(r => console.log(`  - ${r.relname}: ${r.relrowsecurity}`));

  await client.end();
}
main().catch(console.error);
