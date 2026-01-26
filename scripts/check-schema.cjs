const { Client } = require('pg');
require('dotenv').config();

async function main() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();

  // Check if user_profiles exists
  const { rows: tables } = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name IN ('profiles', 'user_profiles')
  `);
  console.log('Tables found:', tables.map(t => t.table_name));

  // Check profiles columns
  const { rows: profileCols } = await client.query(`
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_name = 'profiles' ORDER BY ordinal_position
  `);
  console.log('\nprofiles columns:', profileCols.map(c => `${c.column_name}:${c.data_type}`).join(', '));

  // Check if user_profiles exists
  if (tables.some(t => t.table_name === 'user_profiles')) {
    const { rows: upCols } = await client.query(`
      SELECT column_name, data_type FROM information_schema.columns
      WHERE table_name = 'user_profiles' ORDER BY ordinal_position
    `);
    console.log('\nuser_profiles columns:', upCols.map(c => `${c.column_name}:${c.data_type}`).join(', '));
  } else {
    console.log('\nuser_profiles table does not exist');
  }

  await client.end();
}
main().catch(console.error);
