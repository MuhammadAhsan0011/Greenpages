// Server-only: the live blog category tree (built-in + admin-added). Every
// page that lists, validates or links blog categories goes through this.
import { cache } from "react";
import { createPublicClient } from "@/utils/supabase/public";
import { createTaxonomyHelpers } from "@/lib/taxonomy";
import { mergeBlogTaxonomy } from "@/lib/blogTaxonomy";
import { BLOG_CATEGORIES } from "./blog";

// Postgres / PostgREST codes for "that table doesn't exist yet".
const MISSING_TABLE = new Set(["42P01", "PGRST205"]);

async function load({ strict }) {
  const { data, error } = await createPublicClient().from("blog_categories").select("*");
  // Before the migration is run there is simply nothing extra. Any other
  // failure throws in strict mode (sitemap), so it can't silently drop URLs.
  if (error && strict && !MISSING_TABLE.has(error.code)) {
    throw new Error(`blog_categories query failed: ${error.message}`);
  }
  const rows = data ?? [];
  const helpers = createTaxonomyHelpers(mergeBlogTaxonomy(BLOG_CATEGORIES, rows));

  // The archive path for a stored category name, or /blog when there is none
  // (e.g. a deactivated category).
  function getCategoryLinkPath(categoryName) {
    const { parent, child } = helpers.resolveCategoryNodes(categoryName);
    if (!parent) return "/blog";
    return child ? `/blog/category/${parent.slug}/${child.slug}` : `/blog/category/${parent.slug}`;
  }

  return { ...helpers, getCategoryLinkPath, rows };
}

export const getBlogTaxonomy = cache(() => load({ strict: false }));
export const getBlogTaxonomyStrict = () => load({ strict: true });
