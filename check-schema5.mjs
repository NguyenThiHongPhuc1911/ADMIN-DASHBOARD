import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function check() {
  const { data, error } = await supabase.from('nhan_vien').select('ma_nv, ten_nv, phong_ban, trang_thai_lam_viec, email, sdt').limit(1);
  console.log(error);
}
check();
