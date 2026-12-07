import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  console.log("Testing Supabase connection with URL:", supabaseUrl);
  const { data, error } = await supabase.auth.signUp({
    email: 'test' + Date.now() + '@example.com',
    password: 'Password123!',
    options: {
      data: {
        ma_nv: 'TEST01',
        ten_nv: 'Test User',
        phong_ban: 'quan_ly',
      }
    }
  });

  if (error) {
    console.error("Sign up error:", error);
  } else {
    console.log("Sign up success:", data);
  }
}

test();
