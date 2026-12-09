-- =====================================================================
-- TECHNEST step 7C/7D: small, idempotent additions. Run ONCE after schema.sql.
-- (RLS for products, services, store_settings and the product-images bucket already
--  allows owner-only writes in schema.sql; nothing there needs to change.)
-- =====================================================================

-- 1) Image bucket: images only, max 5 MB per file
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/avif']
where id = 'product-images';

-- 2) When a product is deleted, drop it from store_settings.featured_product_ids
create or replace function public.forget_deleted_product()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.store_settings
  set featured_product_ids = array_remove(featured_product_ids, old.id)
  where id = 1 and old.id = any (featured_product_ids);
  return old;
end;
$$;
revoke all on function public.forget_deleted_product() from public;

drop trigger if exists products_forget_deleted on public.products;
create trigger products_forget_deleted
  after delete on public.products
  for each row execute function public.forget_deleted_product();
