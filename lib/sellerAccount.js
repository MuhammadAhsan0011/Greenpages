// A seller account = a seller_profiles row with a name and a photo. It is
// required before the first product can be listed, business listing or not.

export async function getOwnSellerProfile(supabase, userId) {
  // "*" so this works before and after the is_blocked column is added.
  const { data, error } = await supabase.from("seller_profiles").select("*").eq("user_id", userId).maybeSingle();
  return { profile: data ?? null, error };
}

export function isSellerReady(profile) {
  return Boolean(profile && profile.display_name && profile.photo_url && !profile.is_blocked);
}
