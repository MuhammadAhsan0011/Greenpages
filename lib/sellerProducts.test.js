import { test } from "node:test";
import assert from "node:assert/strict";
import { describeSeller, countSellers, sellerDisplayName, sellerContact } from "./sellerProducts.js";

test("a seller of several companies is described with all of them", () => {
  const seller = describeSeller([
    { company_name: " Honda ", city: null, published_at: "2026-05-01" },
    { company_name: "Unique", city: "Lahore", published_at: "2026-01-01" },
    { company_name: "honda", city: "Lahore", published_at: "2026-02-01" },
  ]);
  assert.deepEqual(seller, { name: "Honda & Unique", photoUrl: null, companies: ["Honda", "Unique"], city: "Lahore", since: "2026-01-01" });
});

test("the seller's own business name wins; many companies are shortened", () => {
  const rows = ["A", "B", "C", "D"].map((company_name) => ({ company_name }));
  assert.equal(sellerDisplayName(rows, "City Bikes"), "City Bikes");
  assert.equal(sellerDisplayName(rows), "A, B +2 more");
  assert.equal(sellerDisplayName([]), "Private seller");
  assert.equal(sellerDisplayName(rows, "City Bikes", " Ali Raza "), "Ali Raza");
});

test("contact comes from the newest live products only", () => {
  const contact = sellerContact([
    { status: "sold", contact_phone: "111", contact_whatsapp: "https://wa.me/111" },
    { status: "published", contact_phone: null, contact_whatsapp: null },
    { status: "published", contact_phone: "222", contact_whatsapp: null },
  ]);
  assert.deepEqual(contact, { whatsapp: null, phone: "222" });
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
