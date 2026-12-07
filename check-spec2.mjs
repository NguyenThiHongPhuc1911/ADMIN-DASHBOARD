import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function getSpec() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/?apikey=${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`);
  const data = await res.json();
  const defs = data.definitions || (data.components && data.components.schemas) || {};
  if (defs.nhan_vien) {
    console.log("nhan_vien:", Object.keys(defs.nhan_vien.properties));
  } else {
    console.log("no nhan_vien in schemas, available keys:", Object.keys(defs));
  }
}
getSpec();