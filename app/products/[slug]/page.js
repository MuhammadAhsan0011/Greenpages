import Link from "next/link";
import { notFound } from "next/navigation";
import { createPublicClient } from "@/utils/supabase/public";
import { SITE_URL } from "@/lib/site";
import { formatRelativeTime } from "@/lib/relativeTime";
import {
  formatProductPrice,
  productCategoryLabel,
  productAvailabilityLabel,
  productConditionLabel,
} from "../../data/productOptions";
import { fetchSeller, sellerDisplayName, sellerPath } from "@/lib/sellerProducts";
import Breadcrumbs from "../../components/Breadcrumbs";
import SellerAvatar from "../../components/SellerAvatar";
import GallerySlider from "../../components/GallerySlider";
import ProductDescription from "../../components/ProductDescription";
import ProductCard from "../../components/ProductCard";
import ShareButton from "../../components/ShareButton";

export const revalidate = 60;

async function getProduct(slug) {
  const supabase = createPublicClient();
  const { data } = await supabase.from("products").select("*").eq("slug", slug).maybeSingle();
  return data;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) return { title: "Product Not Found" };

  const description = product.description.replace(/\s+/g, " ").trim().slice(0, 160);
  const isSold = product.status === "sold";

  return {
    title: `${product.title} — ${formatProductPrice(product)}`,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    // A sold product's page stays up so old links work, but shouldn't keep
    // competing in search results.
    robots: isSold ? { index: false, follow: true } : undefined,
    openGraph: {
      title: product.title,
      description,
      url: `${SITE_URL}/products/${product.slug}`,
      images: product.image_urls?.[0] ? [product.image_urls[0]] : undefined,
    },
  };
}

function buildProductSchema(product) {
  const availabilityUrl = {
    in_stock: "https://schema.org/InStock",
    out_of_stock: "https://schema.org/OutOfStock",
    pre_order: "https://schema.org/PreOrder",
  }[product.availability];

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description.slice(0, 500),
    image: product.image_urls ?? [],
    category: productCategoryLabel(product.category),
    itemCondition:
      product.condition === "used" ? "https://schema.org/UsedCondition" : "https://schema.org/NewCondition",
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/products/${product.slug}`,
      price: String(product.price),
      priceCurrency: product.price_currency || "PKR",
      availability: product.status === "sold" ? "https://schema.org/SoldOut" : availabilityUrl,
    },
  };
}

// Server Component.
export default async function ProductDetailPage({ params, searchParams }) {
  const { slug } = await params;
  const query = await searchParams;
  const product = await getProduct(slug);

  if (!product) notFound();

  const supabase = createPublicClient();
  const { data: relatedRows } = await supabase
    .from("products")
    .select("id, slug, title, company_name, price, price_currency, condition, availability, city, image_urls, status, published_at")
    .eq("status", "published")
    .eq("category", product.category)
    .neq("id", product.id)
    .order("published_at", { ascending: false })
    .limit(4);

  // Who is selling it, and their other live products (4 shown, all counted).
  const seller = await fetchSeller(supabase, product.seller_id);
  const sellerName = sellerDisplayName(seller.products, seller.business?.name, seller.profile?.display_name);
  const liveProducts = seller.products.filter((item) => item.status === "published");
  const sellerRows = liveProducts.filter((item) => item.id !== product.id).slice(0, 4);

  const isSold = product.status === "sold";
  const sellerLive = liveProducts.length;
  const images = product.image_urls ?? [];
  const tags = (product.tags ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const location = [product.address, product.city].filter(Boolean).join(", ");
  const facts = [
    ["Company / Brand", product.company_name],
    ["Category", productCategoryLabel(product.category)],
    ["Condition", productConditionLabel(product.condition)],
    ["Availability", isSold ? "Sold" : productAvailabilityLabel(product.availability)],
    ["City", product.city],
    ["Posted", formatRelativeTime(product.published_at)],
  ].filter(([, value]) => value);

  const breadcrumbItems = [
    { name: "Home", path: "/" },
    { name: "Products", path: "/products" },
    { name: productCategoryLabel(product.category), path: `/products?category=${product.category}` },
    { name: product.title },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildProductSchema(product)) }}
      />

      <section className="product-page">
        <div className="container">
          <Breadcrumbs items={breadcrumbItems} />

          {query?.posted === "1" && (
            <p className="form-success">Your product is now live on Green Pages.</p>
          )}
          {query?.updated === "1" && <p className="form-success">Your changes were saved.</p>}
          {isSold && <p className="form-error">This product has been sold.</p>}

          <div className="product-layout">
            <div className="product-layout-gallery">
              {images.length > 0 ? (
                <GallerySlider images={images} alt={product.title} thumbnails />
              ) : (
                <div className="listing-gallery-main listing-gallery-empty">No photos</div>
              )}
            </div>

            <aside className="product-layout-side">
              <div className="product-card-panel product-buy">
                <div className="product-pills">
                  <Link href={`/products?category=${product.category}`} className="product-pill">
                    {productCategoryLabel(product.category)}
                  </Link>
                  <span className="product-pill">{productConditionLabel(product.condition)}</span>
                  <span className={`product-pill ${product.availability === "out_of_stock" ? "is-out" : "is-in"}`}>
                    {productAvailabilityLabel(product.availability)}
                  </span>
                </div>
                <h1>{product.title}</h1>
                <p className="product-brand">
                  Company / Brand: <strong>{product.company_name}</strong>
                </p>
                <p className="product-detail-price">{formatProductPrice(product)}</p>

                {!isSold && (
                  <div className="product-contact-actions">
                    {product.contact_whatsapp && (
                      <a
                        href={product.contact_whatsapp}
                        className="btn btn-primary"
                        target="_blank"
                        rel="noopener noreferrer nofollow ugc"
                      >
                        💬 Chat on WhatsApp
                      </a>
                    )}
                    {product.contact_phone && (
                      <a
                        href={`tel:${product.contact_phone.replace(/[^\d+]/g, "")}`}
                        className={`btn ${product.contact_whatsapp ? "btn-secondary" : "btn-primary"}`}
                      >
                        📞 Call {product.contact_phone}
                      </a>
                    )}
                    {product.product_link && (
                      <a
                        href={product.product_link}
                        className="btn btn-secondary"
                        target="_blank"
                        rel="noopener noreferrer nofollow ugc"
                      >
                        🔗 Visit Product Page
                      </a>
                    )}
                  </div>
                )}
                <ShareButton title={product.title} className="product-share" />
              </div>

              <div className="product-card-panel">
                <div className="product-seller">
                  <SellerAvatar name={sellerName} photoUrl={seller.profile?.photo_url} size={56} />
                  <div>
                    <span className="product-seller-label">Seller</span>
                    <Link href={sellerPath(product.seller_id)} className="product-seller-name">
                      {sellerName}
                    </Link>
                  </div>
                </div>
                {location && (
                  <p className="product-location">
                    📍 {location}
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                    >
                      Open in Google Maps →
                    </a>
                  </p>
                )}
                <Link href={sellerPath(product.seller_id)} className="btn btn-secondary btn-sm product-seller-all">
                  {sellerLive > 1 ? `View all ${sellerLive} products` : "View seller profile"}
                </Link>
              </div>

              <div className="product-card-panel product-safety">
                <h2>Stay safe</h2>
                <ul>
                  <li>See the item or service before paying.</li>
                  <li>Avoid advance payments to people you have not met.</li>
                </ul>
                <Link href="/legal/safety-tips">All safety tips →</Link>
              </div>
            </aside>

            <div className="product-layout-main">
              <section className="product-card-panel" aria-labelledby="product-details-heading">
                <h2 id="product-details-heading">Details</h2>
                <dl className="product-facts">
                  {facts.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="product-card-panel" aria-labelledby="product-description-heading">
                <h2 id="product-description-heading">Description</h2>
                <ProductDescription text={product.description} />
                {tags.length > 0 && (
                  <div className="product-pills product-tags">
                    {tags.map((tag) => (
                      <Link href={`/products?q=${encodeURIComponent(tag)}`} className="product-pill" key={tag}>
                        #{tag}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </section>

      {sellerRows && sellerRows.length > 0 && (
        <section aria-labelledby="seller-products-heading">
          <div className="container">
            <div className="section-header-row">
              <div className="section-header">
                <h2 id="seller-products-heading">More from this seller</h2>
              </div>
              <Link href={sellerPath(product.seller_id)} className="service-link">
                View all {sellerLive} products →
              </Link>
            </div>
            <div className="product-grid">
              {sellerRows.map((other) => (
                <ProductCard product={other} key={other.id} />
              ))}
            </div>
          </div>
        </section>
      )}

      {relatedRows && relatedRows.length > 0 && (
        <section className="section-alt" aria-labelledby="related-products-heading">
          <div className="container">
            <div className="section-header">
              <h2 id="related-products-heading">More in {productCategoryLabel(product.category)}</h2>
            </div>
            <div className="product-grid">
              {relatedRows.map((related) => (
                <ProductCard product={related} key={related.id} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
