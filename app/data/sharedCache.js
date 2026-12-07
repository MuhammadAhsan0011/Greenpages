// Server-only: keeps the result of a database read in memory for a few minutes,
// shared by every visitor. The directory and jobs list pages are rendered on
// every request; without this each visit (and each search-engine crawl) pulled
// the whole list from Supabase again, which is what ate the monthly egress.
//
//   const getThing = sharedCache("thing", 3 * 60 * 1000, async () => rows, []);
//
// Reads happening at the same moment share one query. If a refresh fails, the
// last good copy is kept and the read retried shortly; with no copy yet,
// `fallback` is used and not kept long.
const stores = (globalThis.__sharedCache ??= new Map());

const RETRY_STALE_MS = 30 * 1000;
const RETRY_FALLBACK_MS = 10 * 1000;

export function sharedCache(key, ttlMs, load, fallback) {
  return async function read() {
    let entry = stores.get(key);
    if (!entry) {
      entry = { expires: 0, value: fallback, hasValue: false, pending: null };
      stores.set(key, entry);
    }
    if (Date.now() >= entry.expires) {
      entry.pending ??= load()
        .then((value) => {
          entry.value = value;
          entry.hasValue = true;
          entry.expires = Date.now() + ttlMs;
        })
        .catch(() => {
          entry.expires = Date.now() + (entry.hasValue ? RETRY_STALE_MS : RETRY_FALLBACK_MS);
        })
        .finally(() => {
          entry.pending = null;
        });
      await entry.pending;
    }
    return entry.value;
  };
}

// Called when listings, jobs or reviews change, so the next visit sees it.
export function clearSharedCaches() {
  for (const entry of stores.values()) entry.expires = 0;
}
