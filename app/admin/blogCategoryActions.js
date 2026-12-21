"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminPage } from "./ads/guard";
import { blogCategorySlug } from "@/lib/blogTaxonomy";
import { BLOG_CATEGORIES } from "../data/blog";
import { clearPublishedArticles } from "../data/publishedArticles";
import { errorParam } from "@/lib/errorParam";

const PAGE = "/admin/blog-categories";

function fail(message) {
  redirect(`${PAGE}?${errorParam(message)}`);
}

function revalidateBlogCategoryPaths() {
  revalidatePath(PAGE);
  clearPublishedArticles();
  revalidatePath("/blog", "layout");
  revalidatePath("/account/articles/new");
  revalidatePath("/sitemap.xml");
}

// Every name already in use, built-in or added - active or not, because a
// deactivated category can be switched back on.
function nameTaken(name, rows, exceptId) {
  const needle = name.toLowerCase();
  return (
    BLOG_CATEGORIES.some(
      (p) => p.name.toLowerCase() === needle || p.children.some((c) => c.name.toLowerCase() === needle)
    ) || rows.some((r) => r.id !== exceptId && r.name.toLowerCase() === needle)
  );
}

async function loadRows(supabase) {
  const { data, error } = await supabase.from("blog_categories").select("*");
  if (error) fail("Run docs/seo/blog-categories-migration.sql in the Supabase SQL Editor first.");
  return data ?? [];
}

export async function createBlogCategory(formData) {
  const { supabase } = await requireAdminPage();

  const name = formData.get("name")?.toString().trim() ?? "";
  const parentSlug = formData.get("parentSlug")?.toString().trim() || null;
  const sortOrder = parseInt(formData.get("sortOrder")?.toString() ?? "100", 10) || 0;

  if (!name || name.length > 60) fail("Category name is required (60 characters at most).");
  const base = blogCategorySlug(name);
  if (!base) fail("The name needs at least one English letter or number (it becomes the page address).");

  const rows = await loadRows(supabase);
  if (nameTaken(name, rows)) fail(`A category called "${name}" already exists.`);

  const builtInParent = BLOG_CATEGORIES.find((p) => p.slug === parentSlug);
  if (parentSlug && !builtInParent && !rows.some((r) => !r.parent_slug && r.slug === parentSlug)) {
    fail("Choose a valid parent category.");
  }

  const siblings = parentSlug
    ? [...(builtInParent?.children ?? []), ...rows.filter((r) => r.parent_slug === parentSlug)]
    : [...BLOG_CATEGORIES, ...rows.filter((r) => !r.parent_slug)];
  let slug = base;
  for (let attempt = 2; siblings.some((s) => s.slug === slug); attempt += 1) slug = `${base}-${attempt}`;

  const { error } = await supabase
    .from("blog_categories")
    .insert({ name, slug, parent_slug: parentSlug, sort_order: sortOrder });
  if (error) fail(error.message);

  revalidateBlogCategoryPaths();
  redirect(`${PAGE}?saved=1`);
}

// Renaming keeps the page address; articles filed under the old name move to
// the new one so none of them is left without a category.
export async function updateBlogCategory(formData) {
  const { supabase } = await requireAdminPage();

  const categoryId = formData.get("categoryId")?.toString();
  const name = formData.get("name")?.toString().trim() ?? "";
  const sortOrder = parseInt(formData.get("sortOrder")?.toString() ?? "100", 10) || 0;
  if (!categoryId || !name || name.length > 60) fail("Category name is required (60 characters at most).");

  const rows = await loadRows(supabase);
  const existing = rows.find((r) => r.id === categoryId);
  if (!existing) fail("That category no longer exists.");
  if (nameTaken(name, rows, categoryId)) fail(`A category called "${name}" already exists.`);

  const { error } = await supabase
    .from("blog_categories")
    .update({ name, sort_order: sortOrder })
    .eq("id", categoryId);
  if (error) fail(error.message);

  if (existing.name !== name) {
    const { error: moveError } = await supabase.from("articles").update({ category: name }).eq("category", existing.name);
    if (moveError) fail(`Renamed, but its articles could not be moved: ${moveError.message}`);
  }

  revalidateBlogCategoryPaths();
  redirect(`${PAGE}?saved=1`);
}

// Categories are deactivated, never deleted: a category address Google may
// have discovered must keep resolving (it redirects while inactive) - see
// CLAUDE.md.
export async function toggleBlogCategoryActive(categoryId, isActive) {
  const { supabase } = await requireAdminPage();

  const { error } = await supabase.from("blog_categories").update({ is_active: isActive }).eq("id", categoryId);
  if (error) fail(error.message);

  revalidateBlogCategoryPaths();
}
