import { test } from "node:test";
import assert from "node:assert/strict";
import { describeSeller, countSellers } from "./sellerProducts.js";

test("the newest product names the seller; 'since' is the oldest date", () => {
  const seller = describeSeller([
    { company_name: " New Name ", city: null, published_at: "2026-05-01" },
    { company_name: "Old Name", city: "Lahore", published_at: "2026-01-01" },
  ]);
  assert.deepEqual(seller, { name: "New Name", city: "Lahore", since: "2026-01-01" });
});

test("only live products count towards a seller", () => {
  const rows = [
    { seller_id: "a", status: "published", published_at: "2026-01-01" },
    { seller_id: "a", status: "published", published_at: "2026-03-01" },
    { seller_id: "a", status: "sold", published_at: "2026-04-01" },
    { seller_id: "b", status: "hidden", published_at: "2026-01-01" },
  ];
  assert.deepEqual(countSellers(rows), [{ sellerId: "a", count: 2, latest: "2026-03-01" }]);
});
