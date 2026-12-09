-- =====================================================================
-- TECHNEST step 15: optional product fields for the Classic Shop product page.
-- Idempotent. Run ONCE in Supabase SQL Editor (after the earlier steps). Every column is optional.
-- The shop hides a field when it is empty, so nothing breaks for existing products.
-- =====================================================================
alter table public.products add column if not exists description  text;
alter table public.products add column if not exists highlights   text[] not null default '{}';
alter table public.products add column if not exists rating       numeric(2,1);
alter table public.products add column if not exists rating_count integer;
alter table public.products add column if not exists warranty     text;
alter table public.products add column if not exists tags         text[] not null default '{}';

alter table public.products drop constraint if exists products_rating_range;
alter table public.products add constraint products_rating_range check (rating is null or (rating >= 0 and rating <= 5));
alter table public.products drop constraint if exists products_rating_count_nonneg;
alter table public.products add constraint products_rating_count_nonneg check (rating_count is null or rating_count >= 0);
