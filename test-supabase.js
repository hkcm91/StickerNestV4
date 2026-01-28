import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

console.log('Testing Supabase connection...');
console.log('URL:', supabaseUrl);
console.log('Key:', supabaseKey?.substring(0, 20) + '...');

const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  try {
    // Test a simple query
    const { data, error } = await supabase.from('users').select('id').limit(1);

    if (error) {
      console.error('❌ Query error:', error.message);
    } else {
      console.log('✅ Supabase connected!');
      console.log('Sample data:', data);
    }
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
  }
}

test();
