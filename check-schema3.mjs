import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function check() {
  const { error } = await supabase.from('nhan_vien').insert([{
    col_does_not_exist: 'test'
  }]);
  console.log('Error:', error);
}
check();