-- =====================================================================
--  AL HAKIM — кабинет клиента (добавка к supabase-setup.sql)
--  Запускать в Supabase → SQL Editor. Можно запускать повторно.
-- =====================================================================

-- ---------- 1. Данные клиента («Мои данные») -------------------------
create table if not exists public.customers (
  user_id     uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  email       text not null default '' check (char_length(email) <= 200),
  name        text not null default '' check (char_length(name) <= 100),
  phone       text not null default '' check (char_length(phone) <= 30),
  city        text not null default '' check (char_length(city) <= 100),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists customers_touch on public.customers;
create trigger customers_touch
  before update on public.customers
  for each row execute function public.touch_updated_at();

alter table public.customers enable row level security;

drop policy if exists "customers: own read"   on public.customers;
drop policy if exists "customers: own insert" on public.customers;
drop policy if exists "customers: own update" on public.customers;
drop policy if exists "customers: admin read" on public.customers;

create policy "customers: own read" on public.customers
  for select to authenticated using (user_id = auth.uid());
create policy "customers: own insert" on public.customers
  for insert to authenticated with check (user_id = auth.uid());
create policy "customers: own update" on public.customers
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "customers: admin read" on public.customers
  for select to authenticated using (public.is_admin());

grant select, insert, update on public.customers to authenticated;


-- ---------- 2. Заявка помнит, какой клиент её отправил ---------------
alter table public.orders
  add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete set null;
create index if not exists orders_user_id_idx on public.orders(user_id);

-- клиент может отправить заявку только от своего имени (или без входа)
drop policy if exists "orders: anyone can send" on public.orders;
create policy "orders: anyone can send" on public.orders
  for insert to anon, authenticated
  with check (status = 'new' and note = '' and (user_id is null or user_id = auth.uid()));


-- ---------- 3. «Мои заявки» -----------------------------------------
-- Отдаёт клиенту только его заявки и без заметки менеджера.
create or replace function public.my_orders()
returns table (
  id bigint, created_at timestamptz, name text, phone text, city text,
  items jsonb, total_bags integer, total_sum numeric, status text
)
language sql
stable
security definer
set search_path = public
as $$
  select o.id, o.created_at, o.name, o.phone, o.city, o.items, o.total_bags, o.total_sum, o.status
  from public.orders o
  where auth.uid() is not null and o.user_id = auth.uid()
  order by o.created_at desc
  limit 200;
$$;
revoke all on function public.my_orders() from public, anon;
grant execute on function public.my_orders() to authenticated;
