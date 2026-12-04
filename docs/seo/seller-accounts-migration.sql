-- Seller accounts: nobody can list a product without a seller profile, and the
-- admin can block a seller (/admin/sellers). Enforced here too, so it can't be
-- skipped by calling the database directly. Needs seller-profiles-migration.sql
-- first. Run once in the Supabase SQL Editor. Safe to re-run.

begin;

alter table public.seller_profiles add column if not exists is_blocked boolean not null default false;

-- A seller may create and edit their own profile while not blocked, but never
-- delete it (that would be a way around a block). Only the admin deletes.
drop policy if exists "Sellers manage their own seller profile" on public.seller_profiles;
drop policy if exists "Sellers create their own seller profile" on public.seller_profiles;
create policy "Sellers create their own seller profile"
  on public.seller_profiles for insert
  with check (auth.uid() = user_id and is_blocked = false);
drop policy if exists "Sellers update their own seller profile" on public.seller_profiles;
create policy "Sellers update their own seller profile"
  on public.seller_profiles for update
  using (auth.uid() = user_id and is_blocked = false)
  with check (auth.uid() = user_id and is_blocked = false);

-- Listing a product needs a seller profile that isn't blocked.
drop policy if exists "Sellers can create products" on public.products;
create policy "Sellers can create products"
  on public.products for insert
  with check (
    auth.uid() = seller_id
    and status = 'published'
    and exists (select 1 from public.seller_profiles s where s.user_id = auth.uid() and not s.is_blocked)
  );

-- A blocked seller can't edit products (or bring hidden ones back).
drop policy if exists "Sellers can update their own products" on public.products;
create policy "Sellers can update their own products"
  on public.products for update
  using (
    auth.uid() = seller_id
    and not exists (select 1 from public.seller_profiles s where s.user_id = auth.uid() and s.is_blocked)
  )
  with check (
    auth.uid() = seller_id
    and not exists (select 1 from public.seller_profiles s where s.user_id = auth.uid() and s.is_blocked)
  );

commit;

select count(*) as seller_profiles, count(*) filter (where is_blocked) as blocked from public.seller_profiles;
