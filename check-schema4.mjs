import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function check() {
  const columns = ['id', 'ma_nv', 'ten_nv', 'phong_ban', 'trang_thai_lam_viec'];
  for (const col of columns) {
    const { error } = await supabase.from('nhan_vien').insert([{ [col]: null }]);
    if (error && error.code === 'PGRST204') {
      console.log(`Column does NOT exist: ${col}`);
    } else {
      console.log(`Column exists (or other error): ${col} -> ${error ? error.message : 'success'}`);
    }
  }
}
check();