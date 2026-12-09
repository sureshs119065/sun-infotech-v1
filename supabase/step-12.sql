-- =====================================================================
-- TECHNEST step 12: festival / general offers + per-product discounts.
-- Idempotent. Run ONCE in Supabase SQL Editor (after schema.sql, step-7d.sql, step-8c.sql).
-- =====================================================================

-- 1) Product discount (price stays the MRP; the store shows the sale price)
alter table public.products add column if not exists discount_type  text check (discount_type in ('percent','amount'));
alter table public.products add column if not exists discount_value numeric(12,2) not null default 0 check (discount_value >= 0);

-- 2) Offers shown on the home page stands (image uploaded by the owner)
create table if not exists public.offers (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null default 'general' check (kind in ('diwali','pongal','new_year','general')),
  title       text not null,
  subtitle    text not null default '',
  badge       text not null default '',
  image_url   text,
  starts_on   date,
  ends_on     date,
  active      boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists offers_sort_idx on public.offers (sort_order, created_at);

alter table public.offers enable row level security;
drop policy if exists "offers public read"  on public.offers;
drop policy if exists "offers owner insert" on public.offers;
drop policy if exists "offers owner update" on public.offers;
drop policy if exists "offers owner delete" on public.offers;
create policy "offers public read"  on public.offers for select using (true);
create policy "offers owner insert" on public.offers for insert to authenticated with check (public.is_owner());
create policy "offers owner update" on public.offers for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "offers owner delete" on public.offers for delete to authenticated using (public.is_owner());

revoke insert, update, delete, truncate on public.offers from anon;

-- 3) Realtime
do $$
begin
  begin
    alter publication supabase_realtime add table public.offers;
  exception when duplicate_object then null;
  end;
end $$;
alter table public.offers replica identity full;
