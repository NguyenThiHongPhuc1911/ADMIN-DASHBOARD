alter table public.bao_hanh
  add column if not exists ngay_hen_tra date,
  add column if not exists ten_khach_hang text,
  add column if not exists so_dien_thoai text,
  add column if not exists ten_san_pham text,
  add column if not exists ghi_chu text,
  add column if not exists created_by uuid references public.nhan_vien(id) on delete set null,
  add column if not exists created_by_name text;

create table if not exists public.thong_bao_quan_ly (
  id uuid primary key default gen_random_uuid(),
  module text not null,
  title text not null,
  message text not null,
  status text not null default 'unread' check (status in ('unread', 'read')),
  reference_id uuid,
  created_by uuid references public.nhan_vien(id) on delete set null,
  created_by_name text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists thong_bao_quan_ly_module_status_idx
  on public.thong_bao_quan_ly(module, status, created_at desc);

create index if not exists bao_hanh_trang_thai_idx
  on public.bao_hanh(trang_thai_bh, created_at desc);
