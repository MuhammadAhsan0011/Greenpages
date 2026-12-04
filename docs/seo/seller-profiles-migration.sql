-- A product seller's public name and photo (like an OLX seller). Separate from
-- `profiles` and `author_profiles` on purpose: only what the seller types into
-- the "Seller profile" form on /account/products lands here, and all of it is
-- public. Run once in the Supabase SQL Editor. Safe to re-run. Until it is run
-- the site works as before (sellers are named by their listing or companies).

begin;

create table if not exists public.seller_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 60),
  -- Only files from this project's own upload bucket can be shown.
  photo_url text check (
    photo_url is null
    or photo_url like 'https://kjukxykigizrdcwsxjyc.supabase.co/storage/v1/object/public/uploads/%'
  ),
  updated_at timestamptz not null default now()
);

alter table public.seller_profiles enable row level security;

drop policy if exists "Seller profiles are publicly readable" on public.seller_profiles;
create policy "Seller profiles are publicly readable"
  on public.seller_profiles for select
  using (true);

drop policy if exists "Sellers manage their own seller profile" on public.seller_profiles;
create policy "Sellers manage their own seller profile"
  on public.seller_profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Admin manages seller profiles" on public.seller_profiles;
create policy "Admin manages seller profiles"
  on public.seller_profiles for all
  using (auth.jwt() ->> 'email' = 'muhammadahsan3541@gmail.com')
  with check (auth.jwt() ->> 'email' = 'muhammadahsan3541@gmail.com');

commit;

select count(*) as seller_profiles from public.seller_profiles;
