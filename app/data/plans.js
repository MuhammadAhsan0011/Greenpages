// Single source of truth for business listing plan names/prices/ranking/
// capabilities — referenced by /pricing (marketing cards + comparison
// table), the business listing wizard's "Choose Your Plan" step and its
// upload gating, every directory/homepage listing sort, /admin, and the
// public listing card/detail components. A price, label, or capability
// change never needs updating in more than one place.
// The limited-time offers (Verified, Publisher Featured) run until the end of
// 31 December 2026, Pakistan time. The countdown reads this, and so do the
// prices below: once this moment passes they switch back to the regular price
// on their own (no edit or deploy needed). Prices are getters, so they are
// worked out each time they are read, not once when the server starts.
export const OFFER_ENDS_AT = "2026-12-31T23:59:59+05:00";

export function isOfferActive(now = Date.now()) {
  return now < new Date(OFFER_ENDS_AT).getTime();
}

export const PLAN_PRICING = {
  free: { name: "Basic", price: "Rs. 0", period: "forever" },
  // originalPrice is shown struck through next to price, with offer as a
  // tag, while the limited-time discount runs.
  verified: {
    name: "Verified",
    get price() {
      return isOfferActive() ? "Rs. 200" : "Rs. 2,000";
    },
    get originalPrice() {
      return isOfferActive() ? "Rs. 2,000" : undefined;
    },
    get offer() {
      return isOfferActive() ? "90% OFF · Limited Time Offer" : undefined;
    },
    period: "one-time",
  },
  featured: { name: "Premium", price: "Rs. 4,500", period: "one-time" },
};

export const PLAN_IDS = Object.keys(PLAN_PRICING);

export const PLAN_LABELS = Object.fromEntries(
  Object.entries(PLAN_PRICING).map(([id, p]) => [id, p.name])
);

// Cascading placement rank used by every directory/category/city/homepage
// sort — Premium listings surface above Verified, which surface above
// Basic. Lower number = higher priority. An unrecognized plan value falls
// back to the same rank as Basic at each call site (`PLAN_RANK[plan] ?? 2`).
export const PLAN_RANK = { featured: 0, verified: 1, free: 2 };

export const PLAN_TAGLINE = {
  free: "Get Listed",
  verified: "Build Trust",
  featured: "Get More Visibility",
};

// Gallery photo cap per plan — enforced both here (wizard UI/hints) and
// server-side in app/account/actions.js's upsertBusiness.
export const PHOTO_LIMITS = { free: 1, verified: 3, featured: 8 };

// What each plan actually unlocks — the practical difference buyers are
// paying for, not just a price/badge. Enforced server-side in
// app/account/actions.js, not just hidden in the UI.
export const PLAN_CAPABILITIES = {
  free: {
    logo: true,
    coverImage: false,
    socialLinks: false,
    aboutEditor: false,
    verifiedBadge: false,
    featured: false,
    priority: false,
    homepageFeatured: false,
  },
  verified: {
    logo: true,
    coverImage: true,
    socialLinks: true,
    aboutEditor: true,
    verifiedBadge: true,
    featured: false,
    priority: true,
    homepageFeatured: false,
  },
  featured: {
    logo: true,
    coverImage: true,
    socialLinks: true,
    aboutEditor: true,
    verifiedBadge: false,
    featured: true,
    priority: true,
    homepageFeatured: true,
  },
};

export function isPaidPlan(plan) {
  return plan === "verified" || plan === "featured";
}

export function getPlanCapabilities(plan) {
  return PLAN_CAPABILITIES[plan] ?? PLAN_CAPABILITIES.free;
}

// The plan whose features a listing owner may FILL IN. A Basic listing that has
// asked for Verified/Premium (businesses.requested_plan) can already enter that
// plan's data — it is saved, but only shown publicly once an admin actually
// sets businesses.plan (see the public listing page, which gates on plan).
export function getEntitledPlan(plan, requestedPlan) {
  const current = PLAN_RANK[plan] === undefined ? "free" : plan;
  if (requestedPlan !== "verified" && requestedPlan !== "featured") return current;
  return PLAN_RANK[requestedPlan] < PLAN_RANK[current] ? requestedPlan : current;
}

export function getPhotoLimit(plan) {
  return PHOTO_LIMITS[plan] ?? PHOTO_LIMITS.free;
}

// Annual "Publisher Plan" — what an author/business pays once a year to
// raise how OFTEN they can submit articles (see PUBLISHER_SUBMISSION_LIMITS
// below). Replaces the old per-article Free/Featured/Sponsored payment:
// articles.submission_plan (which lib/seo/articleLinks.js still reads for
// rel="sponsored" and the link-count cap) is now derived from this at
// submit time instead of chosen and paid per article — see
// publisherPlanToSubmissionPlan() below and createArticle in
// app/account/articles/actions.js.
export const PUBLISHER_PLAN_PRICING = {
  basic: { name: "Basic", price: "Rs. 0", period: "forever" },
  // originalPrice is shown struck through next to price, with offer as a
  // tag, while the limited-time discount runs.
  featured: {
    name: "Featured",
    get price() {
      return isOfferActive() ? "Rs. 1,500" : "Rs. 3,000";
    },
    get originalPrice() {
      return isOfferActive() ? "Rs. 3,000" : undefined;
    },
    get offer() {
      return isOfferActive() ? "50% OFF · Limited Time Offer" : undefined;
    },
    period: "per year",
    // Monthly rate = the yearly rate / 12 (and the struck-through one likewise).
    get monthlyPrice() {
      return isOfferActive() ? "Rs. 125" : "Rs. 250";
    },
    get monthlyOriginalPrice() {
      return isOfferActive() ? "Rs. 250" : undefined;
    },
  },
  sponsored: {
    name: "Sponsored",
    price: "Rs. 4,800",
    originalPrice: "Rs. 6,000",
    offer: "20% OFF · Limited Time Offer",
    period: "per year",
    monthlyPrice: "Rs. 400",
    monthlyOriginalPrice: "Rs. 500",
  },
};

export const PUBLISHER_PLAN_IDS = Object.keys(PUBLISHER_PLAN_PRICING);

export const PUBLISHER_PLAN_LABELS = Object.fromEntries(
  Object.entries(PUBLISHER_PLAN_PRICING).map(([id, p]) => [id, p.name])
);

// Lower number = higher tier — same convention as PLAN_RANK above.
export const PUBLISHER_PLAN_RANK = { sponsored: 0, featured: 1, basic: 2 };

// How often each Publisher Plan tier may submit a real article (drafts are
// always unlimited and never count — see saveArticleDraft). windowDays is a
// rolling lookback from "now", not a calendar day/week, so there's no
// midnight-boundary edge case to reason about. Enforced in createArticle.
export const PUBLISHER_SUBMISSION_LIMITS = {
  basic: { maxArticles: 1, windowDays: 7, windowLabel: "7 days" },
  featured: { maxArticles: 1, windowDays: 1, windowLabel: "24 hours" },
  sponsored: { maxArticles: 3, windowDays: 1, windowLabel: "24 hours" },
};

// The admin account (ADMIN_EMAIL) may submit articles with no cadence cap at
// all, whatever its Publisher Plan. Server-side only — ADMIN_EMAIL is not
// exposed to the browser, so callers must be Server Components/Actions.
export function isUnlimitedPublisher(email) {
  return Boolean(email) && email === process.env.ADMIN_EMAIL;
}

export function getPublisherSubmissionLimit(publisherPlan) {
  return PUBLISHER_SUBMISSION_LIMITS[publisherPlan] ?? PUBLISHER_SUBMISSION_LIMITS.basic;
}

// articles.submission_plan keeps its original three values — only the
// "basic" tier is named differently here (it was always "free" on the
// article itself), so every existing rel="sponsored"/link-limit call site
// keyed off submission_plan needs zero changes.
export function publisherPlanToSubmissionPlan(publisherPlan) {
  return publisherPlan === "basic" ? "free" : publisherPlan;
}
