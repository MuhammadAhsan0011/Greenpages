// Which user-submitted pages Google may index. Defined once: the page
// metadata and the sitemap both call these, so they can never disagree.
//   - Business listing: only Verified / Premium (paid) listings, and never one
//     held for admin review. Free listings are noindex and not in the sitemap.
//   - User-submitted article: only Featured / Sponsored articles. A free
//     article is noindex and not in the sitemap. (Built-in posts are not
//     user-submitted and are always indexable.)
// Both stay "follow" so crawlers still pass through to the rest of the site.
import { isPaidPlan } from "../../app/data/plans.js";

export function isIndexableBusiness(business) {
  return !business.needs_review && isPaidPlan(business.plan);
}

export function isIndexableArticle(article) {
  const plan = article.submission_plan ?? article.submissionPlan ?? "free";
  return plan === "featured" || plan === "sponsored";
}
