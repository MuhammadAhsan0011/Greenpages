import Link from "next/link";
import { requireAdminPage } from "../ads/guard";
import ConfirmButton from "../ads/ConfirmButton";
import SubmitButton from "../../components/SubmitButton";
import SellerAvatar from "../../components/SellerAvatar";
import { PRODUCT_STATUS_LABELS, formatProductPrice } from "../../data/productOptions";
import { sellerDisplayName, sellerPath } from "@/lib/sellerProducts";
import {
  setSellerBlocked,
  deleteSellerProfile,
  deleteSellerAndProducts,
  setProductVisibility,
  adminDeleteProduct,
} from "./actions";
import { readErrorParam } from "@/lib/errorParam";

export const metadata = {
  title: "Admin — Sellers",
  robots: { index: false, follow: false },
};

// Everyone who has a seller account or a product, with what the admin can do
// about them.
export default async function AdminSellersPage({ searchParams }) {
  const params = await searchParams;
  const { supabase } = await requireAdminPage();

  const [{ data: profileRows, error: profileError }, { data: productRows }, { data: accounts }, { data: emails }] =
    await Promise.all([
      supabase.from("seller_profiles").select("*"),
      supabase
        .from("products")
        .select("id, seller_id, slug, title, company_name, price, price_currency, status, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name"),
      supabase.from("user_emails").select("id, email"),
    ]);

  const profiles = new Map((profileRows ?? []).map((row) => [row.user_id, row]));
  const names = new Map((accounts ?? []).map((row) => [row.id, row.full_name]));
  const emailById = new Map((emails ?? []).map((row) => [row.id, row.email]));
  const products = productRows ?? [];
  const sellerIds = [...new Set([...products.map((p) => p.seller_id), ...profiles.keys()])];

  return (
    <section aria-labelledby="admin-sellers-heading">
      <div className="container">
        <p>
          <Link href="/admin">← Back to admin</Link>
        </p>
        <h1 id="admin-sellers-heading">Sellers</h1>
        <p className="hero-description">
          {sellerIds.length} sellers, {products.length} products.
        </p>
        {readErrorParam(params) && <p className="form-error">{readErrorParam(params)}</p>}
        {profileError && (
          <p className="form-error">Run docs/seo/seller-profiles-migration.sql in the Supabase SQL Editor first.</p>
        )}

        {sellerIds.length === 0 && <p>No sellers yet.</p>}

        {sellerIds.map((sellerId) => {
          const profile = profiles.get(sellerId);
          const own = products.filter((p) => p.seller_id === sellerId);
          const name = sellerDisplayName(own, null, profile?.display_name ?? names.get(sellerId));
          const status = profile?.is_blocked ? "Blocked" : profile?.photo_url ? "Active" : "No seller account yet";

          return (
            <div className="account-card" key={sellerId}>
              <div className="seller-admin-head">
                <SellerAvatar name={name} photoUrl={profile?.photo_url} size={52} />
                <div>
                  <h2>{name}</h2>
                  <p className="account-meta">
                    <span>{emailById.get(sellerId) ?? "—"}</span>
                    <span>{own.length} products</span>
                    <span>{status}</span>
                    <Link href={sellerPath(sellerId)}>Public page →</Link>
                  </p>
                </div>
              </div>

              <div className="admin-table-actions">
                <form action={setSellerBlocked.bind(null, sellerId, !profile?.is_blocked)}>
                  {profile?.is_blocked ? (
                    <SubmitButton className="btn btn-primary admin-btn-sm" pendingLabel="Saving…">
                      Unblock
                    </SubmitButton>
                  ) : (
                    <ConfirmButton
                      className="btn btn-secondary admin-btn-sm"
                      pendingLabel="Blocking…"
                      message={`Block ${name}? All their products will be hidden.`}
                    >
                      Block Seller
                    </ConfirmButton>
                  )}
                </form>
                {profile && (
                  <form action={deleteSellerProfile.bind(null, sellerId)}>
                    <ConfirmButton
                      className="btn btn-secondary admin-btn-sm"
                      pendingLabel="Deleting…"
                      message={`Delete the name and photo of ${name}? Their products stay.`}
                    >
                      Delete Profile
                    </ConfirmButton>
                  </form>
                )}
                <form action={deleteSellerAndProducts.bind(null, sellerId)}>
                  <ConfirmButton
                    className="btn btn-danger admin-btn-sm"
                    pendingLabel="Deleting…"
                    message={`Permanently delete ${name}'s seller account AND all ${own.length} products? This cannot be undone.`}
                  >
                    Delete Seller &amp; Products
                  </ConfirmButton>
                </form>
              </div>

              {own.length > 0 && (
                <details className="seller-admin-products">
                  <summary>Products ({own.length})</summary>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th scope="col">Product</th>
                          <th scope="col">Company / Brand</th>
                          <th scope="col">Price</th>
                          <th scope="col">Status</th>
                          <th scope="col">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {own.map((product) => (
                          <tr key={product.id}>
                            <td>
                              <Link href={`/products/${product.slug}`}>{product.title}</Link>
                            </td>
                            <td>{product.company_name}</td>
                            <td>{formatProductPrice(product)}</td>
                            <td>{PRODUCT_STATUS_LABELS[product.status] ?? product.status}</td>
                            <td className="admin-table-actions">
                              <form action={setProductVisibility.bind(null, product.id, product.status === "hidden")}>
                                <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Saving…">
                                  {product.status === "hidden" ? "Show" : "Hide"}
                                </SubmitButton>
                              </form>
                              <form action={adminDeleteProduct.bind(null, product.id)}>
                                <ConfirmButton
                                  className="btn btn-danger admin-btn-sm"
                                  pendingLabel="Deleting…"
                                  message={`Permanently delete "${product.title}"?`}
                                >
                                  Delete
                                </ConfirmButton>
                              </form>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
