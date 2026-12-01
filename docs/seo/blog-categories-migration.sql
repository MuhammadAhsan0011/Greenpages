-- Blog (article) categories the admin can add from /admin/blog-categories.
-- The 20 built-in categories stay in code (app/data/blog.js); this table only
-- holds the extra ones. Run once in the Supabase SQL Editor. Safe to re-run.
-- Until it is run the site works as before, with the built-in list only.

begin;

create table if not exists public.blog_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  -- null = a new top-level category; otherwise the parent's slug (built-in or
  -- one from this table).
  parent_slug text,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

-- Articles store the category NAME, so names must be unique.
create unique index if not exists blog_categories_name_key on public.blog_categories (lower(name));
create unique index if not exists blog_categories_slug_key on public.blog_categories (coalesce(parent_slug, ''), slug);

alter table public.blog_categories enable row level security;

drop policy if exists "Blog categories are publicly readable" on public.blog_categories;
create policy "Blog categories are publicly readable"
  on public.blog_categories for select
  using (true);

drop policy if exists "Admin manages blog categories" on public.blog_categories;
create policy "Admin manages blog categories"
  on public.blog_categories for all
  using (auth.jwt() ->> 'email' = 'muhammadahsan3541@gmail.com')
  with check (auth.jwt() ->> 'email' = 'muhammadahsan3541@gmail.com');

commit;

select count(*) as extra_blog_categories from public.blog_categories;
