import { test } from "node:test";
import assert from "node:assert/strict";
import { isIndexableBusiness, isIndexableArticle } from "./listingIndexing.js";

test("only paid, reviewed business listings are indexable", () => {
  assert.equal(isIndexableBusiness({ plan: "free", needs_review: false }), false);
  assert.equal(isIndexableBusiness({ plan: null, needs_review: false }), false);
  assert.equal(isIndexableBusiness({ plan: "verified", needs_review: false }), true);
  assert.equal(isIndexableBusiness({ plan: "featured", needs_review: false }), true);
  assert.equal(isIndexableBusiness({ plan: "verified", needs_review: true }), false);
});

test("listings and articles created before the cutoff stay indexable", () => {
  assert.equal(isIndexableBusiness({ plan: "free", needs_review: false, created_at: "2026-06-01T00:00:00Z" }), true);
  assert.equal(isIndexableBusiness({ plan: "free", needs_review: true, created_at: "2026-06-01T00:00:00Z" }), false);
  assert.equal(isIndexableBusiness({ plan: "free", needs_review: false, created_at: "2027-01-05T00:00:00Z" }), false);
  assert.equal(isIndexableArticle({ submission_plan: "free", created_at: "2026-06-01T00:00:00Z" }), true);
  assert.equal(isIndexableArticle({ submission_plan: "free", created_at: "2027-01-05T00:00:00Z" }), false);
});

test("only Featured / Sponsored user articles are indexable", () => {
  assert.equal(isIndexableArticle({ submission_plan: "free" }), false);
  assert.equal(isIndexableArticle({}), false);
  assert.equal(isIndexableArticle({ submission_plan: "featured" }), true);
  assert.equal(isIndexableArticle({ submissionPlan: "sponsored" }), true);
});
