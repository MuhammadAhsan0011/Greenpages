import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createPublicClient } from "@/utils/supabase/public";
import { SITE_URL } from "@/lib/site";
import { isUuid } from "@/lib/ads";
import { getArchiveRobots } from "@/lib/seo/indexing";
import { buildCollectionPageSchema } from "@/lib/seo/schema";
import { describeSeller, fetchSeller, sellerContact, sellerPath } from "@/lib/sellerProducts";
import Breadcrumbs from "../../../components/Breadcrumbs";
import ProductCard from "../../../components/ProductCard";
import SellerAvatar from "../../../components/SellerAvatar";

export const revalidate = 60;

// Everything this seller has made public: live products, plus sold ones so the
// page still means something once the last item has gone.
const getSeller = cache(async (sellerId) =>
  isUuid(sellerId) ? fetchSeller(createPublicClient(), sellerId) : { products: [], business: null, profile: null }
);

export async function generateMetadata({ params }) {
  const { sellerId } = await params;
  const { products, business, profile } = await getSeller(sellerId);
  if (products.length === 0) return { title: "Seller Not Found" };

  const { name, city } = describeSeller(products, business?.name, profile);
  const live = products.filter((product) => product.status === "published").length;
  const title = `${name} — Products for Sale`;
  const description = `See all products listed by ${name}${city ? ` in ${city}` : ""} on Green Pages.`;

  return {
    title,
    description,
    alternates: { canonical: sellerPath(sellerId) },
    robots: getArchiveRobots(live),
    openGraph: { title, description, url: `${SITE_URL}${sellerPath(sellerId)}` },
  };
}

export default async function SellerPage({ params }) {
  const { sellerId } = await params;
  const { products, business, profile } = await getSeller(sellerId);
  if (products.length === 0) notFound();

  const { name, photoUrl, companies, city, since } = describeSeller(products, business?.name, profile);
  const contact = sellerContact(products);
  const live = products.filter((product) => product.status === "published");
  const sold = products.filter((product) => product.status === "sold");
  const sinceText = since ? new Date(since).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : null;

  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            buildCollectionPageSchema({ name: `${name} — Products`, path: sellerPath(sellerId) }, SITE_URL)
          ),
        }}
      />

      <section className="product-page">
        <div className="container">
          <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Products", path: "/products" }, { name }]} />

          <div className="product-card-panel seller-header">
            <SellerAvatar name={name} photoUrl={photoUrl} size={84} />
            <div>
              <h1>{name}</h1>
              <p className="seller-header-meta">
                {city && <span>📍 {city}</span>}
                <span>
                  {live.length} {live.length === 1 ? "product" : "products"} for sale
                </span>
                {sinceText && <span>Selling since {sinceText}</span>}
              </p>
              <p className="seller-header-meta">
                <span>
                  Companies / brands: <strong>{companies.join(", ")}</strong>
                </span>
                {business && <Link href={`/businesses/${business.slug}`}>View business listing →</Link>}
              </p>
            </div>
            {(contact.whatsapp || contact.phone) && (
              <div className="product-contact-actions seller-contact">
                {contact.whatsapp && (
                  <a href={contact.whatsapp} className="btn btn-primary" target="_blank" rel="noopener noreferrer nofollow ugc">
                    💬 WhatsApp
                  </a>
                )}
                {contact.phone && (
                  <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className={`btn ${contact.whatsapp ? "btn-secondary" : "btn-primary"}`}>
                    📞 Call {contact.phone}
                  </a>
                )}
              </div>
            )}
          </div>

          <h2 className="seller-heading">Products for sale</h2>
          {live.length > 0 ? (
            <div className="product-grid">
              {live.map((product) => (
                <ProductCard product={product} key={product.id} />
              ))}
            </div>
          ) : (
            <p>This seller has nothing for sale right now.</p>
          )}

          {sold.length > 0 && (
            <>
              <h2 className="seller-heading">Sold</h2>
              <div className="product-grid">
                {sold.map((product) => (
                  <ProductCard product={product} key={product.id} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
