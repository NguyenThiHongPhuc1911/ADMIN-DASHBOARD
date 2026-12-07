create table if not exists public.vai_tro (
  id uuid primary key default gen_random_uuid(),
  ma_vai_tro text not null unique,
  ten_vai_tro text not null,
  mo_ta text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.phan_quyen (
  role_id uuid not null references public.vai_tro(id) on delete cascade,
  permission_key text not null,
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (role_id, permission_key)
);

insert into public.vai_tro (ma_vai_tro, ten_vai_tro, mo_ta, is_system)
values
  ('quan_ly', 'Quản lý', 'Toàn quyền truy cập hệ thống và cấu hình.', true),
  ('truong_ca', 'Trưởng ca', 'Quản lý nhân sự trong ca, duyệt đơn hàng và xử lý khiếu nại.', false),
  ('kho', 'Kho', 'Truy cập phân hệ nhập/xuất kho và kiểm kê.', false),
  ('thu_ngan', 'Thu ngân', 'Thanh toán, tạo hóa đơn và kiểm tra trạng thái đơn hàng.', false),
  ('nvbh', 'Nhân viên Bán hàng', 'Tạo đơn hàng mới, chat với khách hàng đa kênh.', false)
on conflict (ma_vai_tro) do update set
  ten_vai_tro = excluded.ten_vai_tro,
  mo_ta = excluded.mo_ta,
  is_system = excluded.is_system,
  updated_at = now();

insert into public.phan_quyen (role_id, permission_key, enabled)
select vai_tro.id, permission.permission_key, permission.enabled
from public.vai_tro
cross join (
  values
    ('orders.view', true),
    ('orders.create', true),
    ('orders.update_status', true),
    ('orders.delete', true),
    ('inventory.view', true),
    ('inventory.transfer', true),
    ('inventory.edit_product', true),
    ('inventory.edit_cost', true),
    ('messages.reply', true),
    ('messages.tag', true),
    ('schedule.view', true),
    ('schedule.assign', true),
    ('payroll.view', true),
    ('customers.view', true),
    ('customers.edit', true),
    ('customers.export', true),
    ('reports.dashboard', true),
    ('reports.profit', true),
    ('warranty.view', true),
    ('warranty.create', true),
    ('warranty.update_status', true)
) as permission(permission_key, enabled)
where vai_tro.ma_vai_tro = 'quan_ly'
on conflict (role_id, permission_key) do update set
  enabled = excluded.enabled,
  updated_at = now();

insert into public.phan_quyen (role_id, permission_key, enabled)
select vai_tro.id, permission.permission_key, permission.enabled
from public.vai_tro
cross join (
  values
    ('orders.view', true),
    ('orders.create', true),
    ('orders.update_status', true),
    ('orders.delete', false),
    ('inventory.view', true),
    ('inventory.transfer', true),
    ('inventory.edit_product', true),
    ('inventory.edit_cost', false),
    ('messages.reply', true),
    ('messages.tag', true),
    ('schedule.view', true),
    ('schedule.assign', true),
    ('payroll.view', false),
    ('customers.view', true),
    ('customers.edit', true),
    ('customers.export', false),
    ('reports.dashboard', true),
    ('reports.profit', false),
    ('warranty.view', true),
    ('warranty.create', true),
    ('warranty.update_status', true)
) as permission(permission_key, enabled)
where vai_tro.ma_vai_tro in ('truong_ca', 'kho', 'thu_ngan', 'nvbh')
on conflict (role_id, permission_key) do nothing;

create index if not exists vai_tro_ma_vai_tro_idx
  on public.vai_tro(ma_vai_tro);

create index if not exists phan_quyen_permission_key_idx
  on public.phan_quyen(permission_key);

alter table public.vai_tro enable row level security;
alter table public.phan_quyen enable row level security;

drop policy if exists "vai_tro_authenticated_select" on public.vai_tro;
drop policy if exists "vai_tro_authenticated_insert" on public.vai_tro;
drop policy if exists "vai_tro_authenticated_update" on public.vai_tro;
drop policy if exists "phan_quyen_authenticated_select" on public.phan_quyen;
drop policy if exists "phan_quyen_authenticated_insert" on public.phan_quyen;
drop policy if exists "phan_quyen_authenticated_update" on public.phan_quyen;
drop policy if exists "phan_quyen_authenticated_delete" on public.phan_quyen;

create policy "vai_tro_authenticated_select"
  on public.vai_tro for select
  to authenticated
  using (true);

create policy "vai_tro_authenticated_insert"
  on public.vai_tro for insert
  to authenticated
  with check (true);

create policy "vai_tro_authenticated_update"
  on public.vai_tro for update
  to authenticated
  using (true)
  with check (true);

create policy "phan_quyen_authenticated_select"
  on public.phan_quyen for select
  to authenticated
  using (true);

create policy "phan_quyen_authenticated_insert"
  on public.phan_quyen for insert
  to authenticated
  with check (true);

create policy "phan_quyen_authenticated_update"
  on public.phan_quyen for update
  to authenticated
  using (true)
  with check (true);

create policy "phan_quyen_authenticated_delete"
  on public.phan_quyen for delete
  to authenticated
  using (true);
