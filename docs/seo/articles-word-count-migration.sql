-- Adds a word count the database keeps up to date by itself, so article lists
-- can show "5 min read" without downloading every article's full text (the
-- main source of Supabase egress). Run once in the Supabase SQL Editor. Safe to
-- re-run. The site works without it, just less efficiently.

alter table public.articles
  add column if not exists word_count integer generated always as (
    coalesce(
      array_length(
        regexp_split_to_array(nullif(btrim(regexp_replace(content, '<[^>]*>|\s+', ' ', 'g')), ''), ' +'),
        1
      ),
      0
    )
  ) stored;

select count(*) as articles, round(avg(word_count)) as average_words from public.articles;
