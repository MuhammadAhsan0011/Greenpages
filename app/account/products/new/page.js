import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getOwnSellerProfile, isSellerReady } from "@/lib/sellerAccount";
import ProductPostForm from "../../../components/ProductPostForm";
import SellerAvatar from "../../../components/SellerAvatar";
import SellerProfileForm from "../../../components/SellerProfileForm";

export const metadata = {
  title: "List a Product",
  robots: { index: false, follow: false },
};

// Server Component — the account layout already guarantees a signed-in
// user. Listing needs a seller account (name + photo) first, with or without
// a business listing; the product form only appears once there is one.
export default async function NewProductPage({ searchParams }) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // The account layout redirects signed-out visitors, but it renders in
  // parallel with this page, so guard here too instead of throwing.
  if (!user) redirect("/login?next=/account/products/new");

  const [{ data: business }, { data: account }, { profile, error }] = await Promise.all([
    supabase.from("businesses").select("name").eq("owner_id", user.id).maybeSingle(),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    getOwnSellerProfile(supabase, user.id),
  ]);
  const ready = isSellerReady(profile);

  return (
    <>
      <Link href="/account/products" className="back-to-dashboard-link">
        ← Back to My Products
      </Link>
      <h2>List Your Product on Green Pages PK</h2>

      {params?.sellerError && <p className="form-error">{params.sellerError}</p>}

      {profile?.is_blocked ? (
        <p className="form-error">Your seller account has been blocked. Please contact Green Pages.</p>
      ) : error ? (
        <p className="form-error">Seller accounts aren&apos;t available right now. Please try again later.</p>
      ) : !ready ? (
        <div className="account-card seller-profile-card">
          <h3>Step 1 of 2: Create your seller account</h3>
          <p className="account-meta">
            Buyers see this name and photo on your products. You only do this once; then you can list your product.
          </p>
          <SellerProfileForm
            profile={profile}
            defaultName={account?.full_name ?? ""}
            next="/account/products/new"
            submitLabel="Create Account & Continue"
          />
        </div>
      ) : (
        <>
          <p className="hero-description">
            Showcase your product to thousands of potential customers. It goes live in the Products feed as soon as you submit it.
          </p>
          <p className="seller-selling-as">
            <SellerAvatar name={profile.display_name} photoUrl={profile.photo_url} size={40} />
            <span>
              Selling as <strong>{profile.display_name}</strong>
            </span>
            <Link href="/account/products">Change</Link>
          </p>
          <ProductPostForm business={business} />
        </>
      )}
    </>
  );
}
