import { test } from "node:test";
import assert from "node:assert/strict";
import { blogCategorySlug, mergeBlogTaxonomy } from "./blogTaxonomy.js";

const base = [{ name: "Business", slug: "business", children: [{ name: "Sales", slug: "sales" }] }];
const row = (name, parent_slug = null, extra = {}) => ({ name, slug: blogCategorySlug(name), parent_slug, is_active: true, sort_order: 100, ...extra });

test("slugs follow the built-in rule", () => {
  assert.equal(blogCategorySlug("  Loans & Credit "), "loans-and-credit");
});

test("added parents and children are appended without changing the built-in tree", () => {
  const tree = mergeBlogTaxonomy(base, [row("Farming"), row("Dairy", "farming"), row("Exports", "business")]);
  assert.deepEqual(tree.map((p) => p.slug), ["business", "farming"]);
  assert.deepEqual(tree[0].children.map((c) => c.slug), ["sales", "exports"]);
  assert.deepEqual(tree[1].children.map((c) => c.slug), ["dairy"]);
  assert.equal(base[0].children.length, 1);
});

test("inactive rows, and children of an inactive or unknown parent, are left out", () => {
  const tree = mergeBlogTaxonomy(base, [row("Farming", null, { is_active: false }), row("Dairy", "farming"), row("Old", "business", { is_active: false })]);
  assert.deepEqual(tree.map((p) => p.slug), ["business"]);
  assert.deepEqual(tree[0].children.map((c) => c.slug), ["sales"]);
});

test("a row can't shadow an existing category", () => {
  const tree = mergeBlogTaxonomy(base, [row("business"), row("Sales", "business")]);
  assert.equal(tree.length, 1);
  assert.equal(tree[0].children.length, 1);
});
