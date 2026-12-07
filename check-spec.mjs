import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function getSpec() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/?apikey=${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`);
  const data = await res.json();
  const nhan_vien_def = data.definitions.nhan_vien;
  if (nhan_vien_def) {
    console.log(Object.keys(nhan_vien_def.properties));
  } else {
    console.log("no nhan_vien table in spec");
  }
}
getSpec();