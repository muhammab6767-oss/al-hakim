-- =====================================================================
--  AL HAKIM — настройка базы Supabase
--  Как запустить: Supabase → SQL Editor → New query → вставить весь
--  этот файл → Run. Запускать можно повторно, ничего не сломается.
-- =====================================================================


-- ---------- 1. Кто админ (директор) ---------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;
-- политик нет: через сайт эту таблицу не прочитать и не изменить

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to anon, authenticated;


-- ---------- 2. Товары ------------------------------------------------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  art         text not null unique,                       -- артикул
  cat         text not null default 'men' check (cat in ('men','women')),
  name_ru     text not null,
  name_uz     text not null default '',
  price       numeric(10,2) not null check (price >= 0),  -- $ за 1 шт
  pack        integer not null check (pack > 0),          -- штук в мешке
  sizes       text not null default '',                   -- например 48,50,52,54,56
  stock       integer not null default 0 check (stock >= 0), -- мешков на складе
  photo_url   text,
  icon        text not null default 'tshirt',
  sort        integer not null default 0,
  active      boolean not null default true,              -- показывать на сайте
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end
$$;

drop trigger if exists products_touch on public.products;
create trigger products_touch
  before update on public.products
  for each row execute function public.touch_updated_at();

alter table public.products enable row level security;

drop policy if exists "products: read"         on public.products;
drop policy if exists "products: admin insert" on public.products;
drop policy if exists "products: admin update" on public.products;
drop policy if exists "products: admin delete" on public.products;

create policy "products: read" on public.products
  for select using (active or public.is_admin());
create policy "products: admin insert" on public.products
  for insert with check (public.is_admin());
create policy "products: admin update" on public.products
  for update using (public.is_admin()) with check (public.is_admin());
create policy "products: admin delete" on public.products
  for delete using (public.is_admin());


-- ---------- 3. Заявки (CRM) -----------------------------------------
create table if not exists public.orders (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 100),
  phone       text not null check (char_length(phone) between 5 and 30),
  city        text not null default '' check (char_length(city) <= 100),
  items       jsonb not null check (jsonb_typeof(items) = 'array'
                                    and jsonb_array_length(items) between 1 and 100),
  total_bags  integer not null default 0,
  total_sum   numeric(12,2) not null default 0,
  lang        text not null default 'ru',
  status      text not null default 'new'
              check (status in ('new','work','sent','done','cancel')),
  note        text not null default ''
);

alter table public.orders enable row level security;

drop policy if exists "orders: anyone can send" on public.orders;
drop policy if exists "orders: admin read"      on public.orders;
drop policy if exists "orders: admin update"    on public.orders;
drop policy if exists "orders: admin delete"    on public.orders;

-- клиент может только ОТПРАВИТЬ заявку, но не видит чужие
create policy "orders: anyone can send" on public.orders
  for insert to anon, authenticated
  with check (status = 'new' and note = '');
create policy "orders: admin read" on public.orders
  for select using (public.is_admin());
create policy "orders: admin update" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());
create policy "orders: admin delete" on public.orders
  for delete using (public.is_admin());

-- доступ к таблицам через API (что именно можно — решают правила выше)
grant usage on schema public to anon, authenticated;
grant select on public.products to anon;
grant select, insert, update, delete on public.products to authenticated;
grant insert on public.orders to anon;
grant select, insert, update, delete on public.orders to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;


-- ---------- 4. Фото товаров -----------------------------------------
insert into storage.buckets (id, name, public)
values ('product-photos', 'product-photos', true)
on conflict (id) do nothing;

drop policy if exists "photos: admin upload" on storage.objects;
drop policy if exists "photos: admin update" on storage.objects;
drop policy if exists "photos: admin delete" on storage.objects;

create policy "photos: admin upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-photos' and public.is_admin());
create policy "photos: admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-photos' and public.is_admin());
create policy "photos: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-photos' and public.is_admin());


-- ---------- 5. Стартовые товары (можно потом изменить в админке) ----
insert into public.products (art, cat, icon, name_ru, name_uz, sizes, price, pack, stock, sort) values
  ('AH-100','men',  'briefs', 'Трусы мужские',                            'Erkaklar trusiklari',                       '48,50,52,54,56', 0.95, 150, 30, 1),
  ('AH-101','men',  'joggers','Штаны камуфляж с манжетом',                'Kamuflyaj shim, manjetli',                  '48,50,52,54,56', 6.50,  40, 10, 2),
  ('AH-102','men',  'pants',  'Штаны камуфляж без манжета',               'Kamuflyaj shim, manjetsiz',                 '48,50,52,54,56', 6.00,  40, 10, 3),
  ('AH-103','men',  'pants',  'Штаны мужские однотонные серые', 'Erkaklar bir rangli shimi, kulrang', '48,50,52,54,56', 5.50,  40, 10, 4),
  ('AH-104','men',  'pants',  'Штаны мужские однотонные чёрные', 'Erkaklar bir rangli shimi, qora', '48,50,52,54,56', 5.50,  40, 10, 4),
  ('AH-201','women','tshirt', 'Футболка женская с двумя карманами',       'Ayollar futbolkasi, ikki cho''ntakli',      '48,50,52,54,56', 3.00, 100, 10, 5),
  ('AH-202','women','dress',  'Сорочка женская',                          'Ayollar tungi ko''ylagi',                   '48,50,52,54,56', 3.50,  60, 10, 6),
  ('AH-203','women','robe',   'Халат женский',                            'Ayollar xalati',                            '48,50,52,54,56', 6.00,  30, 10, 7),
  ('AH-204','women','pants',  'Бриджи женские',                           'Ayollar bridjisi',                          '48,50,52,54,56', 4.00,  50, 10, 8),
  ('AH-205','women','pants',  'Штаны женские',                            'Ayollar shimi',                             '48,50,52,54,56', 5.00,  40, 10, 9)
on conflict (art) do nothing;


-- =====================================================================
--  ПОСЛЕДНИЙ ШАГ — сделать директора админом.
--  1) Supabase → Authentication → Users → Add user → Create new user:
--     почта и пароль директора, галочка «Auto Confirm User».
--  2) Впишите эту почту ниже вместо director@example.com и запустите
--     только эту строку (выделите её → Run).
-- =====================================================================
-- insert into public.admins (user_id)
--   select id from auth.users where email = 'director@example.com'
-- on conflict do nothing;
