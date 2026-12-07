// Server-only: the lists the /businesses and /jobs pages work from, shared in
// memory for a few minutes (see sharedCache.js). Searching, filtering and
// sorting then happen in the page, on this list, instead of in the database.
import { createPublicClient } from "@/utils/supabase/public";
import { JOB_CARD_COLUMNS } from "@/lib/jobCategories";
import { sharedCache } from "./sharedCache";

// Long on purpose: every refresh downloads the whole list. Changes to listings,
// jobs and reviews clear it at once (clearSharedCaches), so waiting is only for
// edits made some other way.
const FRESH_MS = 30 * 60 * 1000;

const BUSINESS_COLUMNS =
  "id, slug, name, category, subcategory, city, description, logo_url, cover_image_url, plan, needs_review, created_at";

async function rows(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

// Every business (including ones held for review - callers drop those).
export const getDirectoryBusinesses = sharedCache(
  "directory-businesses",
  FRESH_MS,
  () => rows(createPublicClient().from("businesses").select(BUSINESS_COLUMNS)),
  []
);

// One row per approved business review, for the rating averages.
export const getApprovedRatings = sharedCache(
  "approved-ratings",
  FRESH_MS,
  () =>
    rows(
      createPublicClient().from("reviews").select("business_id, rating").eq("approved", true).not("business_id", "is", null)
    ),
  []
);

export const getPublishedJobRows = sharedCache(
  "published-jobs",
  FRESH_MS,
  () => rows(createPublicClient().from("jobs").select(JOB_CARD_COLUMNS).eq("status", "published")),
  []
);
