-- =====================================================================
-- TECHNEST Virtual Store: full schema. Run ONCE in Supabase SQL Editor.
-- Safe to re-run (idempotent).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Tables ----------
create table if not exists public.owner_emails (
  email text primary key
);

create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  category    text not null check (category in ('laptop','desktop','phone','accessory')),
  brand       text not null default '',
  name        text not null,
  price       numeric(12,2) not null check (price >= 0),
  colorway    text not null default '',
  specs       jsonb not null default '{}'::jsonb,
  variants    jsonb not null default '[]'::jsonb,
  images      text[] not null default '{}',
  model_url   text,
  stock       integer not null default 0 check (stock >= 0),
  featured    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists products_category_idx on public.products (category);
create index if not exists products_featured_idx on public.products (featured) where featured;

create table if not exists public.services (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text not null default '',
  price_from  numeric(12,2) not null default 0 check (price_from >= 0),
  duration    text not null default '',
  sort_order  integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists services_sort_idx on public.services (sort_order);

create table if not exists public.store_settings (
  id                   integer primary key default 1 check (id = 1),
  store_name           text not null default 'TECHNEST',
  address              text not null default '',
  hours                text not null default '',
  phone                text not null default '',
  whatsapp             text not null default '',
  maps_url             text not null default '',
  announcement         text not null default '',
  hero_title           text not null default '',
  hero_subtitle        text not null default '',
  featured_product_ids uuid[] not null default '{}',
  zone_labels          jsonb not null default
    '{"laptops":"LAPTOPS & DESKTOPS","mobiles":"MOBILES","accessories":"ACCESSORIES","services":"REPAIR & SERVICES"}'::jsonb,
  zones_visible        jsonb not null default
    '{"laptops":true,"mobiles":true,"accessories":true,"services":true}'::jsonb
);

-- Default settings row
insert into public.store_settings
  (id, store_name, address, hours, phone, whatsapp, maps_url, announcement, hero_title, hero_subtitle)
values
  (1, 'TECHNEST',
   '12 Main Road, Avinashi, Tamil Nadu',
   'Mon-Sat 10:00 AM - 8:00 PM',
   '+91 98765 43210',
   '919876543210',
   'https://maps.google.com',
   'Free diagnosis on all repairs this month',
   'Computers, Phones & Repairs',
   'Walk through our store, pick your device, finish on WhatsApp.')
on conflict (id) do nothing;

-- ---------- Owner check helper ----------
-- SECURITY DEFINER avoids RLS recursion when policies reference owner_emails.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.owner_emails
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to anon, authenticated;

-- ---------- Row Level Security ----------
alter table public.products       enable row level security;
alter table public.services       enable row level security;
alter table public.store_settings enable row level security;
alter table public.owner_emails   enable row level security;

-- products
drop policy if exists "products public read"  on public.products;
drop policy if exists "products owner insert" on public.products;
drop policy if exists "products owner update" on public.products;
drop policy if exists "products owner delete" on public.products;
create policy "products public read"  on public.products for select using (true);
create policy "products owner insert" on public.products for insert to authenticated with check (public.is_owner());
create policy "products owner update" on public.products for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "products owner delete" on public.products for delete to authenticated using (public.is_owner());

-- services
drop policy if exists "services public read"  on public.services;
drop policy if exists "services owner insert" on public.services;
drop policy if exists "services owner update" on public.services;
drop policy if exists "services owner delete" on public.services;
create policy "services public read"  on public.services for select using (true);
create policy "services owner insert" on public.services for insert to authenticated with check (public.is_owner());
create policy "services owner update" on public.services for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "services owner delete" on public.services for delete to authenticated using (public.is_owner());

-- store_settings (single row, no insert/delete from clients)
drop policy if exists "settings public read"  on public.store_settings;
drop policy if exists "settings owner update" on public.store_settings;
create policy "settings public read"  on public.store_settings for select using (true);
create policy "settings owner update" on public.store_settings for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- owner_emails: owner can read (used to verify isOwner); writes only via service role (seed script)
drop policy if exists "owner_emails owner read" on public.owner_emails;
create policy "owner_emails owner read" on public.owner_emails for select to authenticated using (public.is_owner());

-- ---------- Storage: product-images bucket ----------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "product-images public read"  on storage.objects;
drop policy if exists "product-images owner insert" on storage.objects;
drop policy if exists "product-images owner update" on storage.objects;
drop policy if exists "product-images owner delete" on storage.objects;
create policy "product-images public read"  on storage.objects for select
  using (bucket_id = 'product-images');
create policy "product-images owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_owner());
create policy "product-images owner update" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_owner())
  with check (bucket_id = 'product-images' and public.is_owner());
create policy "product-images owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_owner());

-- ---------- Realtime ----------
do $$
declare t text;
begin
  foreach t in array array['products','services','store_settings'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
-- Send full rows on UPDATE/DELETE so realtime payloads carry old ids
alter table public.products       replica identity full;
alter table public.services       replica identity full;
alter table public.store_settings replica identity full;
