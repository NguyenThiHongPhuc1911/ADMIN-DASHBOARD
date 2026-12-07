create table if not exists public.yeu_cau_sua_khach_hang (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.khach_hang(id) on delete cascade,
  requested_by uuid references public.nhan_vien(id) on delete set null,
  requested_by_name text,
  approved_by uuid references public.nhan_vien(id) on delete set null,
  approved_by_name text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'expired', 'rejected')),
  original_data jsonb,
  requested_data jsonb not null,
  expires_at timestamptz not null,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists yeu_cau_sua_khach_hang_status_idx
  on public.yeu_cau_sua_khach_hang(status, expires_at desc);

create index if not exists yeu_cau_sua_khach_hang_customer_idx
  on public.yeu_cau_sua_khach_hang(customer_id);
