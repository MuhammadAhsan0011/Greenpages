// Server-only: the list of approved articles that /blog, its category pages, the
// article sidebar, the homepage and the sitemap are built from - WITHOUT the
// article text. Fetching every article's full text for each of those (about
// 1MB a time) is what used up the database's monthly egress.
//
// One copy is shared in memory by all of them. The reading time needs a word
// count: docs/seo/articles-word-count-migration.sql adds it as a column; until
// that is run the text is fetched here, counted, thrown away, and the result is
// kept much longer.
import { createPublicClient } from "@/utils/supabase/public";

const COLUMNS = "slug, title, category, published_at, created_at, excerpt, cover_image_url, tags, featured_on_homepage, submission_plan";
const MISSING_COLUMN = "42703";
const FRESH_MS = 30 * 60 * 1000;
const WITHOUT_COUNT_MS = 60 * 60 * 1000;
const RETRY_MS = 30 * 1000;

function cacheStore() {
  if (!globalThis.__publishedArticles) globalThis.__publishedArticles = { expires: 0, rows: null, pending: null };
  return globalThis.__publishedArticles;
}

// Called when an article is published, edited or removed.
export function clearPublishedArticles() {
  cacheStore().expires = 0;
}

function countWords(html) {
  return (html ?? "").replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean).length;
}

async function load() {
  const db = createPublicClient();
  const query = (columns) => db.from("articles").select(columns).eq("approved", true);

  let { data, error } = await query(`${COLUMNS}, word_count`);
  let keep = FRESH_MS;
  if (error?.code === MISSING_COLUMN) {
    ({ data, error } = await query(`${COLUMNS}, content`));
    keep = WITHOUT_COUNT_MS;
  }
  if (error) throw new Error(`published articles query failed: ${error.message}`);

  const rows = (data ?? []).map(({ content, ...row }) => ({ ...row, word_count: row.word_count ?? countWords(content) }));
  return { rows, keep };
}

// Rows already published (a scheduled one appears when its time comes). If the
// database can't be read, the last good copy is used; with none, `strict`
// throws (the sitemap must never be built from nothing) and otherwise the list
// is empty.
export async function getPublishedArticles({ strict = false } = {}) {
  const store = cacheStore();
  if (Date.now() >= store.expires) {
    store.pending ??= load()
      .then(({ rows, keep }) => {
        store.rows = rows;
        store.expires = Date.now() + keep;
        store.error = null;
      })
      .catch((error) => {
        store.error = error;
        if (store.rows) store.expires = Date.now() + RETRY_MS;
      })
      .finally(() => {
        store.pending = null;
      });
    await store.pending;
  }

  if (!store.rows) {
    if (strict) throw store.error ?? new Error("published articles unavailable");
    return [];
  }
  const now = Date.now();
  return store.rows.filter((row) => row.published_at && new Date(row.published_at).getTime() <= now);
}
