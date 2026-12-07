import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function getOptions() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/nhan_vien?apikey=${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`, {
    method: 'OPTIONS'
  });
  console.log('status:', res.status);
  console.log('headers:', res.headers);
  const text = await res.text();
  console.log('body:', text);
}
getOptions();