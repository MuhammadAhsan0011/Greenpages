// A product seller's public page (/products/seller/<id>). It is built only
// from what the seller published with their products - never from account
// details such as the email address.

export const PRODUCT_CARD_COLUMNS =
  "id, slug, title, price, price_currency, condition, availability, city, image_urls, status, published_at";

export function sellerPath(sellerId) {
  return `/products/seller/${sellerId}`;
}

// The seller's public name, city and "selling since", taken from their
// products (newest first): a seller may spell these differently over time, so
// the latest wins.
export function describeSeller(products) {
  const latest = products[0];
  return {
    name: latest?.company_name?.trim() || "Private seller",
    city: products.find((product) => product.city)?.city ?? null,
    since: products.reduce(
      (oldest, product) => (!oldest || product.published_at < oldest ? product.published_at : oldest),
      null
    ),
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
