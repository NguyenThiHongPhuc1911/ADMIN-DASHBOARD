import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function check() {
  const { error } = await supabase.from('nhan_vien').insert([
    {
      id: "123e4567-e89b-12d3-a456-426614174000",
      ma_nv: "NV999",
      ten_nv: "Test",
      phong_ban: "invalid_phong_ban",
      trang_thai_lam_viec: "invalid_trang_thai"
    }
  ]);
  console.log('Error:', error);
}
check();