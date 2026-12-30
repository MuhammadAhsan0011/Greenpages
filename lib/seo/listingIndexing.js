// Which user-submitted pages Google may index. Defined once: the page
// metadata and the sitemap both call these, so they can never disagree.
//   - Business listing: only Verified / Premium (paid) listings, and never one
//     held for admin review. Free listings are noindex and not in the sitemap.
//   - User-submitted article: only Featured / Sponsored articles. A free
//     article is noindex and not in the sitemap. (Built-in posts are not
//     user-submitted and are always indexable.)
// Grandfathering: anything created BEFORE INDEXING_CUTOFF keeps being indexable
// whatever its plan, because those pages may already be in Google. The free
// noindex rule applies only to listings/articles created after the cutoff.
// Both stay "follow" so crawlers still pass through to the rest of the site.
import { isPaidPlan } from "../../app/data/plans.js";

export const INDEXING_CUTOFF = "2026-12-30T00:00:00Z";

function isGrandfathered(createdAt) {
  return Boolean(createdAt) && new Date(createdAt) < new Date(INDEXING_CUTOFF);
}

export function isIndexableBusiness(business) {
  if (business.needs_review) return false;
  return isPaidPlan(business.plan) || isGrandfathered(business.created_at);
}

export function isIndexableArticle(article) {
  const plan = article.submission_plan ?? article.submissionPlan ?? "free";
  if (plan === "featured" || plan === "sponsored") return true;
  return isGrandfathered(article.created_at ?? article.createdAt);
}
