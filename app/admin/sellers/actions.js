"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminPage } from "../ads/guard";
import { deletePublicImage } from "@/utils/storage";
import { isUuid } from "@/lib/ads";
import { sellerPath } from "@/lib/sellerProducts";
import { getOwnSellerProfile } from "@/lib/sellerAccount";
import { errorParam } from "@/lib/errorParam";

const PAGE = "/admin/sellers";

function fail(message) {
  redirect(`${PAGE}?${errorParam(message)}`);
}

function done(sellerId) {
  revalidatePath(PAGE);
  revalidatePath("/products");
  revalidatePath("/products/[slug]", "page");
  if (sellerId) revalidatePath(sellerPath(sellerId));
}

// Removes products and their photos. The row goes first: a photo that can't be
// deleted is only a stray file, a product without photos would be broken.
async function removeProducts(supabase, products) {
  if (products.length === 0) return;
  const { error } = await supabase
    .from("products")
    .delete()
    .in("id", products.map((product) => product.id));
  if (error) fail(error.message);
  for (const product of products) {
    for (const url of product.image_urls ?? []) await deletePublicImage(supabase, url);
  }
}

// Blocking hides all of the seller's products and (in the database) stops them
// listing or editing. Unblocking doesn't republish: use "Show" per product.
export async function setSellerBlocked(sellerId, blocked) {
  const { supabase } = await requireAdminPage();
  if (!isUuid(sellerId)) fail("Unknown seller.");

  const { profile, error: readError } = await getOwnSellerProfile(supabase, sellerId);
  if (readError) fail("Run docs/seo/seller-profiles-migration.sql in Supabase first.");

  const change = { is_blocked: blocked, updated_at: new Date().toISOString() };
  const { error } = profile
    ? await supabase.from("seller_profiles").update(change).eq("user_id", sellerId)
    : await supabase.from("seller_profiles").insert({ user_id: sellerId, display_name: "Blocked seller", ...change });
  if (error) fail(`Couldn't save. Has docs/seo/seller-accounts-migration.sql been run? (${error.message})`);

  if (blocked) {
    const { error: hideError } = await supabase
      .from("products")
      .update({ status: "hidden", updated_at: new Date().toISOString() })
      .eq("seller_id", sellerId);
    if (hideError) fail(hideError.message);
  }

  done(sellerId);
}

// Removes the name and photo only; the seller creates them again before they
// can list another product.
export async function deleteSellerProfile(sellerId) {
  const { supabase } = await requireAdminPage();
  if (!isUuid(sellerId)) fail("Unknown seller.");

  const { profile } = await getOwnSellerProfile(supabase, sellerId);
  const { error } = await supabase.from("seller_profiles").delete().eq("user_id", sellerId);
  if (error) fail(error.message);
  if (profile?.photo_url) await deletePublicImage(supabase, profile.photo_url);

  done(sellerId);
}

// The seller account and every product of theirs. Their website login stays.
export async function deleteSellerAndProducts(sellerId) {
  const { supabase } = await requireAdminPage();
  if (!isUuid(sellerId)) fail("Unknown seller.");

  const { data: products, error } = await supabase.from("products").select("id, image_urls").eq("seller_id", sellerId);
  if (error) fail(error.message);
  await removeProducts(supabase, products ?? []);
  await deleteSellerProfile(sellerId);
  done(sellerId);
}

export async function setProductVisibility(productId, visible) {
  const { supabase } = await requireAdminPage();
  if (!isUuid(productId)) fail("Unknown product.");

  const { data, error } = await supabase
    .from("products")
    .update({ status: visible ? "published" : "hidden", updated_at: new Date().toISOString() })
    .eq("id", productId)
    .select("seller_id")
    .maybeSingle();
  if (error) fail(error.message);

  done(data?.seller_id);
}

export async function adminDeleteProduct(productId) {
  const { supabase } = await requireAdminPage();
  if (!isUuid(productId)) fail("Unknown product.");

  const { data: product } = await supabase.from("products").select("id, seller_id, image_urls").eq("id", productId).maybeSingle();
  if (!product) fail("That product no longer exists.");
  await removeProducts(supabase, [product]);

  done(product.seller_id);
}
