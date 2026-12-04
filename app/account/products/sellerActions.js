"use server";

import sharp from "sharp";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { uploadPublicImage, deletePublicImage } from "@/utils/storage";
import { normalizeSpaces } from "@/lib/text";
import { sellerPath } from "@/lib/sellerProducts";
import { getOwnSellerProfile } from "@/lib/sellerAccount";

const PAGE = "/account/products";
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// Only these pages may be returned to - never an address taken from the form.
const RETURN_PAGES = [PAGE, `${PAGE}/new`];

// Saves the public name and photo shown on the seller's product pages.
export async function saveSellerProfile(formData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${PAGE}`);

  const wanted = formData.get("next")?.toString();
  const back = RETURN_PAGES.includes(wanted) ? wanted : PAGE;
  const fail = (message) => redirect(`${back}?sellerError=${encodeURIComponent(message)}`);

  const name = normalizeSpaces(formData.get("displayName")?.toString() ?? "").trim();
  if (name.length < 2 || name.length > 60) fail("Your name must be 2 to 60 characters.");

  const { profile: existing, error: readError } = await getOwnSellerProfile(supabase, user.id);
  if (readError) fail("Seller profiles aren't set up yet. Please try again later.");
  if (existing?.is_blocked) fail("Your seller account has been blocked. Please contact Green Pages.");

  let photoUrl = existing?.photo_url ?? null;
  const file = formData.get("photo");
  const hasFile = file instanceof File && file.size > 0;

  if (hasFile) {
    if (!PHOTO_TYPES.includes(file.type)) fail("Your photo must be a JPG, PNG or WebP image.");
    if (file.size > MAX_PHOTO_BYTES) fail("Your photo can be up to 5MB.");

    let square;
    try {
      // A small square is all a profile picture needs; phone photos are turned
      // the right way up first.
      square = await sharp(Buffer.from(await file.arrayBuffer()))
        .rotate()
        .resize(320, 320, { fit: "cover", position: "attention" })
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      fail("That photo couldn't be read. Try another one.");
    }

    const upload = await uploadPublicImage(
      supabase,
      new File([square], "seller.webp", { type: "image/webp" }),
      "seller-photos",
      user.id
    );
    if (upload.error) fail(upload.error.message);
    photoUrl = upload.url;
  }
  if (!photoUrl) fail("Please add your photo.");

  const { error } = await supabase
    .from("seller_profiles")
    .upsert({ user_id: user.id, display_name: name, photo_url: photoUrl, updated_at: new Date().toISOString() });
  if (error) {
    if (hasFile) await deletePublicImage(supabase, photoUrl);
    fail(error.message);
  }

  // Only now that the row no longer points at it is the old file dropped.
  if (existing?.photo_url && existing.photo_url !== photoUrl) await deletePublicImage(supabase, existing.photo_url);

  revalidatePath(PAGE);
  revalidatePath(sellerPath(user.id));
  revalidatePath("/products/[slug]", "page");
  redirect(back === PAGE ? `${PAGE}?seller=saved` : back);
}
