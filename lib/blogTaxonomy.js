// Blog categories = the built-in two-level list in app/data/blog.js PLUS the
// ones the admin adds from /admin/blog-categories (blog_categories table,
// docs/seo/blog-categories-migration.sql). Built-in categories are never
// changed by this, so their URLs stay exactly as they are. Pure functions
// only - the database read lives in app/data/blogTaxonomy.js.

// Same slug rule as the built-in children ("Loans & Credit" ->
// "loans-and-credit").
export function blogCategorySlug(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function toNode(row) {
  return {
    name: row.name,
    slug: row.slug,
    sortOrder: row.sort_order ?? 0,
    description: "",
    metaTitle: "",
    metaDescription: "",
  };
}

const bySortOrder = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name);

// Appends the admin's rows to the built-in tree without mutating it. A row
// with no parent_slug is a new top-level category; one with a parent_slug is
// a sub-category of a built-in or admin-made parent. Inactive rows are left
// out (a deactivated parent takes its sub-categories with it). A row that
// collides with an existing name or slug is skipped, so a bad row can never
// hide a real category.
export function mergeBlogTaxonomy(baseTree, rows) {
  const tree = baseTree.map((parent) => ({ ...parent, children: [...parent.children] }));
  const names = new Set(tree.flatMap((p) => [p.name, ...p.children.map((c) => c.name)]).map((n) => n.toLowerCase()));
  const active = (rows ?? []).filter((row) => row.is_active).sort(bySortOrder);

  for (const row of active.filter((r) => !r.parent_slug)) {
    if (names.has(row.name.toLowerCase()) || tree.some((p) => p.slug === row.slug)) continue;
    tree.push({ ...toNode(row), children: [] });
    names.add(row.name.toLowerCase());
  }

  for (const row of active.filter((r) => r.parent_slug)) {
    const parent = tree.find((p) => p.slug === row.parent_slug);
    if (!parent) continue;
    if (names.has(row.name.toLowerCase()) || parent.children.some((c) => c.slug === row.slug)) continue;
    parent.children.push(toNode(row));
    names.add(row.name.toLowerCase());
  }

  return tree;
}
