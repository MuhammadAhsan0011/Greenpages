import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import Button from "../../components/Button";
import SubmitButton from "../../components/SubmitButton";
import NoPhotoPlaceholder from "../../components/NoPhotoPlaceholder";
import SellerAvatar from "../../components/SellerAvatar";
import { saveSellerProfile } from "./sellerActions";
import { sellerPath } from "@/lib/sellerProducts";
import { setProductSold, deleteOwnProduct } from "../../products/actions";
import { PRODUCT_STATUS_LABELS, formatProductPrice } from "../../data/productOptions";

export const metadata = {
  title: "My Products",
  robots: { index: false, follow: false },
};

// Server Component — the account layout already guarantees a signed-in user.
export default async function MyProductsPage({ searchParams }) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/account/products");

  const { data: products } = await supabase
    .from("products")
    .select("id, slug, title, price, price_currency, status, image_urls, created_at")
    .eq("seller_id", user.id)
    .order("created_at", { ascending: false });

  const [{ data: sellerProfile, error: sellerTableError }, { data: account }] = await Promise.all([
    supabase.from("seller_profiles").select("display_name, photo_url").eq("user_id", user.id).maybeSingle(),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
  ]);
  const sellerName = sellerProfile?.display_name ?? account?.full_name ?? "";

  return (
    <>
      <div className="account-card seller-profile-card">
        <h2>Seller Profile</h2>
        <p className="account-meta">
          Buyers see this name and photo on your products. Nothing here is shown until you save it.
        </p>
        {params?.seller === "saved" && <p className="form-success">Your seller profile was saved.</p>}
        {params?.sellerError && <p className="form-error">{params.sellerError}</p>}
        {sellerTableError ? (
          <p className="form-error">
            {user.email === process.env.ADMIN_EMAIL
              ? "Run docs/seo/seller-profiles-migration.sql once in the Supabase SQL Editor to enable this."
              : "Seller profiles are coming soon."}
          </p>
        ) : (
          <form action={saveSellerProfile} className="seller-profile-form">
            <SellerAvatar name={sellerName || "S"} photoUrl={sellerProfile?.photo_url} size={84} />
            <div className="seller-profile-fields">
              <div className="form-field">
                <label htmlFor="displayName">Your name *</label>
                <input id="displayName" name="displayName" type="text" minLength={2} maxLength={60} required defaultValue={sellerName} />
              </div>
              <div className="form-field">
                <label htmlFor="photo">Your photo {sellerProfile?.photo_url ? "(leave empty to keep it)" : ""}</label>
                <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
              </div>
              {sellerProfile?.photo_url && (
                <label className="seller-profile-remove">
                  <input type="checkbox" name="removePhoto" value="yes" /> Remove my photo
                </label>
              )}
              <div className="seller-profile-buttons">
                <SubmitButton className="btn btn-primary" pendingLabel="Saving…">
                  Save Profile
                </SubmitButton>
                {products?.length > 0 && <Link href={sellerPath(user.id)}>View my seller page →</Link>}
              </div>
            </div>
          </form>
        )}
      </div>

      <h2>My Products</h2>
      <p className="hero-description">Every product you&apos;ve listed, newest first.</p>

      {products && products.length > 0 ? (
        <ul className="account-article-list">
          {products.map((product) => (
            <li key={product.id} className="account-article-item account-product-item">
              <div className="account-product-thumb">
                {product.image_urls?.[0] ? (
                  <Image src={product.image_urls[0]} alt="" width={72} height={72} unoptimized />
                ) : (
                  <NoPhotoPlaceholder />
                )}
              </div>
              <div className="account-product-body">
                <Link href={`/products/${product.slug}`}>{product.title}</Link>
                <span className="account-meta">
                  <span>{formatProductPrice(product)}</span>
                  <span>
                    {new Date(product.created_at).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </span>
                  <span className="locked-inline-hint">{PRODUCT_STATUS_LABELS[product.status] ?? product.status}</span>
                </span>
                <div className="account-article-actions">
                  <Link href={`/account/products/${product.slug}/edit`} className="btn btn-secondary btn-sm">
                    Edit
                  </Link>
                  <form action={setProductSold.bind(null, product.id, product.status !== "sold")}>
                    <SubmitButton className="btn btn-secondary btn-sm" pendingLabel="Saving…">
                      {product.status === "sold" ? "Mark as Available" : "Mark as Sold"}
                    </SubmitButton>
                  </form>
                  <form action={deleteOwnProduct.bind(null, product.id)}>
                    <SubmitButton className="btn btn-danger btn-sm" pendingLabel="Deleting…">
                      Delete
                    </SubmitButton>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p>You haven&apos;t listed any products yet.</p>
      )}

      <Button href="/account/products/new" variant="primary">
        List a New Product
      </Button>
    </>
  );
}
