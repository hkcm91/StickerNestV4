const { Client } = require('pg');
require('dotenv').config();

async function main() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();

  // Check function privileges
  const { rows: funcPrivs } = await client.query(`
    SELECT routine_name, grantee, privilege_type
    FROM information_schema.routine_privileges
    WHERE routine_schema = 'public'
    AND routine_name IN ('are_friends', 'is_blocked', 'can_send_dm_to_user')
  `);
  console.log('Function privileges:');
  funcPrivs.forEach(p => console.log(`  - ${p.routine_name}: ${p.grantee} (${p.privilege_type})`));

  // Check table privileges for follows
  const { rows: tablePrivs } = await client.query(`
    SELECT table_name, grantee, privilege_type
    FROM information_schema.table_privileges
    WHERE table_schema = 'public'
    AND table_name IN ('follows', 'canvases', 'profiles')
    AND grantee IN ('anon', 'authenticated')
    ORDER BY table_name, grantee
  `);
  console.log('\nTable privileges (anon/authenticated):');
  let currentTable = '';
  tablePrivs.forEach(p => {
    if (p.table_name !== currentTable) {
      currentTable = p.table_name;
      console.log(`\n  ${p.table_name}:`);
    }
    console.log(`    - ${p.grantee}: ${p.privilege_type}`);
  });

  await client.end();
}
main().catch(console.error);
