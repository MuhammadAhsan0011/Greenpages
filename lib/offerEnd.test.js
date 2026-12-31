import test from "node:test";
import assert from "node:assert/strict";
import {
  OFFER_ENDS_AT,
  isOfferActive,
  PLAN_PRICING,
  PUBLISHER_PLAN_PRICING,
} from "../app/data/plans.js";

const end = new Date(OFFER_ENDS_AT).getTime();

test("offer is active before the end and over after it", () => {
  assert.equal(isOfferActive(end - 1000), true);
  assert.equal(isOfferActive(end + 1000), false);
});

test("prices read at call time switch to the regular price when the offer ends", () => {
  const RealNow = Date.now;
  try {
    Date.now = () => end - 1000;
    assert.equal(PLAN_PRICING.verified.price, "Rs. 200");
    assert.equal(PLAN_PRICING.verified.originalPrice, "Rs. 2,000");
    assert.equal(PUBLISHER_PLAN_PRICING.featured.price, "Rs. 1,500");
    Date.now = () => end + 1000;
    assert.equal(PLAN_PRICING.verified.price, "Rs. 2,000");
    assert.equal(PLAN_PRICING.verified.originalPrice, undefined);
    assert.equal(PLAN_PRICING.verified.offer, undefined);
    assert.equal(PUBLISHER_PLAN_PRICING.featured.price, "Rs. 3,000");
    assert.equal(PUBLISHER_PLAN_PRICING.featured.monthlyPrice, "Rs. 250");
    assert.equal(PUBLISHER_PLAN_PRICING.featured.offer, undefined);
    // Sponsored has no end date: unchanged.
    assert.equal(PUBLISHER_PLAN_PRICING.sponsored.price, "Rs. 4,800");
  } finally {
    Date.now = RealNow;
  }
});
