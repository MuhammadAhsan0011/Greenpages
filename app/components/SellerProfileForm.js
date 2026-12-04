import SellerAvatar from "./SellerAvatar";
import SubmitButton from "./SubmitButton";
import { saveSellerProfile } from "../account/products/sellerActions";

// Server Component — the seller's public name and photo. Used on
// /account/products and as the first step of listing a product. `next` is the
// page to return to after saving.
export default function SellerProfileForm({ profile, defaultName = "", next = "/account/products", submitLabel = "Save Profile", children }) {
  const name = profile?.display_name ?? defaultName;
  const hasPhoto = Boolean(profile?.photo_url);

  return (
    <form action={saveSellerProfile} className="seller-profile-form">
      <input type="hidden" name="next" value={next} />
      <SellerAvatar name={name || "S"} photoUrl={profile?.photo_url} size={84} />
      <div className="seller-profile-fields">
        <div className="form-field">
          <label htmlFor="displayName">Your name *</label>
          <input id="displayName" name="displayName" type="text" minLength={2} maxLength={60} required defaultValue={name} />
        </div>
        <div className="form-field">
          <label htmlFor="photo">Your photo {hasPhoto ? "(leave empty to keep it)" : "*"}</label>
          <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required={!hasPhoto} />
        </div>
        <div className="seller-profile-buttons">
          <SubmitButton className="btn btn-primary" pendingLabel="Saving…">
            {submitLabel}
          </SubmitButton>
          {children}
        </div>
      </div>
    </form>
  );
}
