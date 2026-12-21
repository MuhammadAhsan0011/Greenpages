import Link from "next/link";
import { requireAdminPage } from "../ads/guard";
import SubmitButton from "../../components/SubmitButton";
import { BLOG_CATEGORIES } from "../../data/blog";
import { createBlogCategory, updateBlogCategory, toggleBlogCategoryActive } from "../blogCategoryActions";
import { readErrorParam } from "@/lib/errorParam";

export const metadata = {
  title: "Admin — Article Categories",
  robots: { index: false, follow: false },
};

export default async function AdminBlogCategoriesPage({ searchParams }) {
  const params = await searchParams;
  const { supabase } = await requireAdminPage();

  const { data, error } = await supabase.from("blog_categories").select("*").order("sort_order").order("name");
  const rows = data ?? [];
  const parents = [
    ...BLOG_CATEGORIES.map((p) => ({ slug: p.slug, name: p.name })),
    ...rows.filter((r) => !r.parent_slug && r.is_active).map((r) => ({ slug: r.slug, name: `${r.name} (added)` })),
  ];
  const parentName = (slug) =>
    BLOG_CATEGORIES.find((p) => p.slug === slug)?.name ??
    rows.find((r) => !r.parent_slug && r.slug === slug)?.name ??
    slug;

  return (
    <section aria-labelledby="admin-blog-categories-heading">
      <div className="container">
        <p>
          <Link href="/admin">← Back to admin</Link>
        </p>
        <h1 id="admin-blog-categories-heading">Article Categories</h1>
        <p className="hero-description">
          {BLOG_CATEGORIES.length} built-in categories, plus {rows.length} added by you.
        </p>

        {readErrorParam(params) && <p className="form-error">{readErrorParam(params)}</p>}
        {params?.saved && <p role="status">✅ Saved.</p>}
        {error && (
          <p className="form-error">
            Run docs/seo/blog-categories-migration.sql once in the Supabase SQL Editor to enable adding categories.
          </p>
        )}

        <div className="account-card">
          <h2>Add a Category</h2>
          <form action={createBlogCategory} className="form-row">
            <div className="form-field">
              <label htmlFor="name">Name *</label>
              <input id="name" name="name" type="text" maxLength={60} required />
            </div>
            <div className="form-field">
              <label htmlFor="parentSlug">Parent (leave blank for a top-level category)</label>
              <select id="parentSlug" name="parentSlug" defaultValue="">
                <option value="">— Top-level category —</option>
                {parents.map((p) => (
                  <option value={p.slug} key={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="sortOrder">Sort Order</label>
              <input id="sortOrder" name="sortOrder" type="number" defaultValue={100} />
            </div>
            <SubmitButton className="btn btn-primary" pendingLabel="Adding…">
              Add Category
            </SubmitButton>
          </form>
        </div>

        <div className="account-card">
          <h2>Added by You ({rows.length})</h2>
          {rows.length === 0 ? (
            <p>None yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Name / Sort</th>
                    <th scope="col">Under</th>
                    <th scope="col">Address</th>
                    <th scope="col">Status</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <form action={updateBlogCategory} className="admin-inline-form">
                          <input type="hidden" name="categoryId" value={row.id} />
                          <input type="text" name="name" defaultValue={row.name} maxLength={60} required />
                          <input type="number" name="sortOrder" defaultValue={row.sort_order} className="admin-sort-input" />
                          <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Saving…">
                            Save
                          </SubmitButton>
                        </form>
                      </td>
                      <td>{row.parent_slug ? parentName(row.parent_slug) : "Top level"}</td>
                      <td>/blog/category/{row.parent_slug ? `${row.parent_slug}/${row.slug}` : row.slug}</td>
                      <td>{row.is_active ? "Active" : "Inactive"}</td>
                      <td className="admin-table-actions">
                        <form action={toggleBlogCategoryActive.bind(null, row.id, !row.is_active)}>
                          <SubmitButton
                            className={`btn ${row.is_active ? "btn-secondary" : "btn-primary"} admin-btn-sm`}
                            pendingLabel="Saving…"
                          >
                            {row.is_active ? "Deactivate" : "Activate"}
                          </SubmitButton>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="account-card">
          <h2>Built-in Categories</h2>
          {BLOG_CATEGORIES.map((parent) => (
            <details key={parent.slug}>
              <summary>
                {parent.name} ({parent.children.length})
              </summary>
              <p>{parent.children.map((child) => child.name).join(", ")}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
