import 'dotenv/config';
import pg from 'pg';

const { Client } = pg;

const connectionString = process.env.DATABASE_URL;
console.log('Testing raw pg connection...');
console.log('URL:', connectionString?.substring(0, 60) + '...');

const client = new Client({
  connectionString,
});

async function test() {
  try {
    console.log('Connecting...');
    await client.connect();
    console.log('✅ Connected!');

    const result = await client.query('SELECT 1 as test');
    console.log('Query result:', result.rows[0]);

  } catch (error) {
    console.error('❌ Failed:', error.message);
    console.error('Full error:', error);
  } finally {
    await client.end();
  }
}

test();
