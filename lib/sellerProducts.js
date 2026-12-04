// A product seller's public page (/products/seller/<id>). One seller account
// can sell several companies' products (a bike dealer with Honda and Unique),
// so the seller and each product's company/brand (products.company_name) are
// shown separately. Built only from what is already public - never from
// account details such as the email address.

export const PRODUCT_CARD_COLUMNS =
  "id, slug, title, company_name, price, price_currency, condition, availability, city, image_urls, status, published_at";

export function sellerPath(sellerId) {
  return `/products/seller/${sellerId}`;
}

// The distinct companies/brands among products, in the order given (newest
// first), ignoring differences in capitals and spacing.
export function companyNames(products) {
  const seen = new Map();
  for (const product of products) {
    const name = product.company_name?.trim();
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  return [...seen.values()];
}

// What to call the seller: the name they chose for their seller profile, else
// their own business listing, else the companies they sell.
export function sellerDisplayName(products, businessName = null, profileName = null) {
  if (profileName?.trim()) return profileName.trim();
  if (businessName?.trim()) return businessName.trim();
  const names = companyNames(products);
  if (names.length === 0) return "Private seller";
  if (names.length <= 2) return names.join(" & ");
  return `${names[0]}, ${names[1]} +${names.length - 2} more`;
}

// How to reach the seller: taken from their newest live product that gives a
// number or WhatsApp link - nothing from the account itself.
export function sellerContact(products) {
  const live = products.filter((product) => product.status === "published");
  return {
    whatsapp: live.find((product) => product.contact_whatsapp)?.contact_whatsapp ?? null,
    phone: live.find((product) => product.contact_phone)?.contact_phone ?? null,
  };
}

// City and "selling since", taken from the seller's products (newest first).
export function describeSeller(products, businessName = null, profile = null) {
  return {
    name: sellerDisplayName(products, businessName, profile?.display_name),
    photoUrl: profile?.photo_url ?? null,
    companies: companyNames(products),
    city: products.find((product) => product.city)?.city ?? null,
    since: products.reduce(
      (oldest, product) => (!oldest || product.published_at < oldest ? product.published_at : oldest),
      null
    ),
  };
}

// Everything public about one seller: their live and sold products (newest
// first) and their business listing, if there is a published one. Throws when
// the products can't be read, so a failure is never cached as "no seller".
export async function fetchSeller(supabase, sellerId) {
  const [{ data: products, error }, { data: businesses }, { data: profile }] = await Promise.all([
    supabase
      .from("products")
      .select(`${PRODUCT_CARD_COLUMNS}, contact_whatsapp, contact_phone`)
      .eq("seller_id", sellerId)
      .in("status", ["published", "sold"])
      .order("published_at", { ascending: false })
      .limit(200),
    supabase.from("businesses").select("name, slug, needs_review").eq("owner_id", sellerId).limit(5),
    // Missing until docs/seo/seller-profiles-migration.sql is run - then there
    // is simply no profile.
    supabase.from("seller_profiles").select("display_name, photo_url").eq("user_id", sellerId).maybeSingle(),
  ]);
  if (error) throw new Error(`seller products query failed: ${error.message}`);
  return {
    products: products ?? [],
    business: (businesses ?? []).find((business) => !business.needs_review) ?? null,
    profile: profile ?? null,
  };
}

// Seller ids with their live product count and newest date, for the sitemap.
export function countSellers(rows) {
  const sellers = new Map();
  for (const row of rows) {
    if (row.status !== "published" || !row.seller_id) continue;
    const entry = sellers.get(row.seller_id) ?? { sellerId: row.seller_id, count: 0, latest: row.published_at };
    entry.count += 1;
    if (row.published_at > entry.latest) entry.latest = row.published_at;
    sellers.set(row.seller_id, entry);
  }
  return [...sellers.values()];
}
