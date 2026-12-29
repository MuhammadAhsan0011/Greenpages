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

test("only Featured / Sponsored user articles are indexable", () => {
  assert.equal(isIndexableArticle({ submission_plan: "free" }), false);
  assert.equal(isIndexableArticle({}), false);
  assert.equal(isIndexableArticle({ submission_plan: "featured" }), true);
  assert.equal(isIndexableArticle({ submissionPlan: "sponsored" }), true);
});
