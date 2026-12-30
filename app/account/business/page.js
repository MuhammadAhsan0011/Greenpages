import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { upsertBusiness } from "../actions";
import { isIndexableBusiness } from "@/lib/seo/listingIndexing";
import { getAllParents, resolveCategoryNodes } from "../../data/businessCategories";
import RichTextEditor from "../../components/RichTextEditorClientOnly";
import TagInput from "../../components/TagInput";
import CharCountTextarea from "../../components/CharCountTextarea";
import ImageUploadField from "../../components/ImageUploadField";
import CoverImageUploadField from "../../components/CoverImageUploadField";
import PhotoDropzone from "../../components/PhotoDropzone";
import SubmitButton from "../../components/SubmitButton";
import BusinessHoursFields from "../../components/BusinessHoursFields";
import WhatsAppUrlField from "../../components/WhatsAppUrlField";
import CategorySubcategoryFields from "../../components/CategorySubcategoryFields";
import WizardPayment from "../../components/WizardPayment";
import {
  PLAN_PRICING,
  PLAN_LABELS,
  getPlanCapabilities,
  getPhotoLimit,
  getEntitledPlan,
  PHOTO_LIMITS,
  isPaidPlan as computeIsPaidPlan,
} from "../../data/plans";
import { readErrorParam } from "@/lib/errorParam";

export const metadata = {
  title: "Add Your Business Listing",
  robots: { index: false, follow: false },
};

const FEATURES = [
  { value: "24/7 Service", icon: "🕐" },
  { value: "Online Booking", icon: "📅" },
  { value: "Free Wi-Fi", icon: "📶" },
  { value: "Delivery", icon: "🚚" },
  { value: "Takeaway", icon: "🥡" },
  { value: "Parking Available", icon: "🅿️" },
  { value: "Wheelchair Accessible", icon: "♿" },
  { value: "Other", icon: "⋯" },
];

const BASE_STEPS = [
  { id: "info", icon: "🏢", label: "Business Info" },
  { id: "contact", icon: "📞", label: "Contact Info" },
  { id: "location", icon: "📍", label: "Location" },
  { id: "media", icon: "🖼️", label: "Details & Media" },
  { id: "review", icon: "✅", label: "Review & Submit" },
];

// A brand-new listing starts with a "Choose Your Plan" step: pick Free and
// go straight into the form, or pick Verified/Premium and the upgrade
// request is sent together with the listing itself instead of requiring a
// separate trip to /pricing afterward (upsertBusiness sets requested_plan
// on creation — see app/account/actions.js). Editing an existing business
// never shows this step; plan changes there go through /pricing as before.
const PLAN_STEP = { id: "plan", icon: "💳", label: "Choose Plan" };

function LockedNotice({ feature }) {
  return (
    <div className="locked-field" title="Upgrade your package to unlock this feature">
      <span className="locked-field-icon" aria-hidden="true">
        🔒
      </span>
      <span>
        {feature} is a Verified/Premium feature.{" "}
        <Link href="/pricing">Upgrade your package</Link> to unlock it.
      </span>
    </div>
  );
}

// A brand-new listing picks its plan on step 1 of this same form, so the server
// can't know yet which version to show: it renders both and CSS (.plan-gate-*
// in globals.css) shows the one matching the selected plan radio. An existing
// listing already knows, so it renders just the right one.
function PlanGate({ isNew, entitled, unlocked, locked }) {
  if (!isNew) return entitled ? unlocked : locked;
  return (
    <>
      <div className="plan-gate-unlocked">{unlocked}</div>
      <div className="plan-gate-locked">{locked}</div>
    </>
  );
}

// Server Component — the form posts directly to a Server Action
// (upsertBusiness), so no client-side JavaScript is needed to submit it.
// The 5-step wizard is a pure-CSS radio-button widget (see .wizard-step-*
// in globals.css); every field across every step still submits together
// in one request regardless of which step is showing.
// "Back" is always a plain <label> (no save needed going backwards). For a
// brand-new listing, "Save & Continue" is also just a <label> — the whole
// thing only actually saves once, at the final Review & Submit step. For an
// existing business (business is truthy), "Save & Continue" is a real
// formAction-bound submit button instead, so edits persist immediately
// after each step instead of requiring a click-through to the end.
export default async function BusinessProfilePage({ searchParams }) {
  const params = await searchParams;
  const error = readErrorParam(params);
  const requestedStep = params?.step;
  // Arriving from a package on /pricing: that package starts out chosen.
  const preselectedPlan = params?.plan === "verified" || params?.plan === "featured" ? params.plan : "free";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  // Only a brand-new listing gets the plan-choice step — an existing
  // business already has a plan, and changing it goes through /pricing.
  const STEPS = business ? BASE_STEPS : [PLAN_STEP, ...BASE_STEPS];
  const defaultStepId = business ? "info" : "plan";
  const initialStepId = STEPS.some((step) => step.id === requestedStep)
    ? requestedStep
    : defaultStepId;

  const currentPlan = business?.plan ?? "free";
  // The plan whose fields the owner may fill in: their real plan, or the one
  // they've asked for. Data entered for a requested plan is saved but stays
  // hidden on the public listing until an admin activates that plan.
  const entitledPlan = getEntitledPlan(currentPlan, business?.requested_plan);
  const isPaidPlan = computeIsPaidPlan(entitledPlan);
  const capabilities = getPlanCapabilities(entitledPlan);
  const photoLimit = getPhotoLimit(entitledPlan);
  const isAwaitingUpgrade = Boolean(business) && entitledPlan !== currentPlan;
  const isNew = !business;
  const selectedFeatures = (business?.features ?? "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);
  const existingPhotos = (business?.photos ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  // Resolve the stored category/subcategory NAMES back to slugs for the
  // dropdown's default selection. Parent is resolved from `category`
  // directly (always the source of truth for the parent level) rather than
  // from `subcategory`, so a subcategory value that doesn't match any real
  // child under that parent — old free-text data — only leaves the
  // subcategory unselected instead of also blanking the parent.
  const categoryParent = business?.category ? resolveCategoryNodes(business.category).parent : null;
  const categoryChild =
    categoryParent && business?.subcategory
      ? (categoryParent.children.find((c) => c.name === business.subcategory) ?? null)
      : null;

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <p className="breadcrumbs">
              <Link href="/">Home</Link> / Add Listing
            </p>
            <h1>
              {business ? "Edit Your " : "Add Your "}
              <span className="text-accent">Business Listing</span>
            </h1>
            <p className="hero-description">
              List your business on Green Pages PK and connect with
              thousands of potential customers across Pakistan.
            </p>
          </div>
          <div className="hero-image hero-image-small">
            <Image
              src="/images/add-listing-photo.png"
              alt="Illustration of a small storefront with a location pin above it"
              width={424}
              height={205}
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="business-profile-heading">
        <div className="container">
          <h2 id="business-profile-heading" className="visually-hidden">
            {business ? "Edit Your Business Profile" : "Create Your Business Profile"}
          </h2>

          {error && <p className="form-error">{error}</p>}

          {isAwaitingUpgrade && (
            <p className="locked-field">
              Your {PLAN_LABELS[entitledPlan]} upgrade is awaiting activation. You can fill in
              its extra features now — they&apos;re saved, but your public listing stays on
              the {PLAN_LABELS[currentPlan]} plan and only shows them once we activate your upgrade.
            </p>
          )}

          {currentPlan === "free" && !(business && isIndexableBusiness(business)) && (
            <p className="locked-field">
              Free listing: your listing page is set to <strong>noindex</strong> (it won&apos;t appear on
              Google or in our sitemap) and your website link is <strong>nofollow</strong>. Get{" "}
              <Link href="/pricing">Verified</Link> to make your listing indexable and your website link
              dofollow.
            </p>
          )}

          <form action={upsertBusiness.bind(null, null)} className="wizard-form">
            {STEPS.map((step) => (
              <input
                key={step.id}
                type="radio"
                name="wizardStep"
                id={`step-${step.id}`}
                className="wizard-step-radio"
                defaultChecked={step.id === initialStepId}
              />
            ))}

            <div className="wizard-stepper" role="tablist">
              {STEPS.map((step) => (
                <label className="wizard-step" htmlFor={`step-${step.id}`} key={step.id}>
                  <span className="wizard-step-circle" aria-hidden="true">
                    {step.icon}
                  </span>
                  <span className="wizard-step-label">{step.label}</span>
                </label>
              ))}
            </div>

            <div className="wizard-layout">
              <div className="wizard-main">
                {/* ---------- Step 0: Choose Plan (new listings only) ---------- */}
                {!business && (
                  <div className="wizard-step-panel" id="panel-plan">
                    <h3>Choose Your Plan</h3>
                    <p className="wizard-panel-subtitle">
                      List for free right now, or pick Verified/Premium and send
                      your upgrade request together with your listing — no
                      separate trip to Pricing needed. Either way you can change
                      your mind later from your dashboard.
                    </p>

                    <div className="plan-choice-grid">
                      <label className="plan-choice-card">
                        <input type="radio" name="requestedPlan" value="free" defaultChecked={preselectedPlan === "free"} />
                        <span className="plan-choice-name">{PLAN_PRICING.free.name}</span>
                        <span className="plan-choice-price">
                          {PLAN_PRICING.free.price}
                          <span className="plan-choice-period">{PLAN_PRICING.free.period}</span>
                        </span>
                        <span className="plan-choice-desc">
                          List now, upgrade any time later from your dashboard.
                        </span>
                      </label>

                      <label className="plan-choice-card">
                        <input type="radio" name="requestedPlan" value="verified" defaultChecked={preselectedPlan === "verified"} />
                        <span className="plan-choice-name">{PLAN_PRICING.verified.name}</span>
                        <span className="plan-choice-price">
                          <s className="plan-choice-original-price">{PLAN_PRICING.verified.originalPrice}</s>
                          {PLAN_PRICING.verified.price}
                          <span className="plan-choice-period">{PLAN_PRICING.verified.period}</span>
                        </span>
                        <span className="plan-offer-tag">{PLAN_PRICING.verified.offer}</span>
                        <span className="plan-choice-desc">
                          Sends your upgrade request now — pay after, once we
                          confirm.
                        </span>
                      </label>

                      <label className="plan-choice-card">
                        <input type="radio" name="requestedPlan" value="featured" defaultChecked={preselectedPlan === "featured"} />
                        <span className="plan-choice-name">{PLAN_PRICING.featured.name}</span>
                        <span className="plan-choice-price">
                          {PLAN_PRICING.featured.price}
                          <span className="plan-choice-period">{PLAN_PRICING.featured.period}</span>
                        </span>
                        <span className="plan-choice-desc">
                          Sends your upgrade request now — pay after, once we
                          confirm.
                        </span>
                      </label>
                    </div>

                    <p className="plan-choice-nudge">
                      Not sure yet? Basic gets you listed today — want a
                      Verified badge and priority placement instead?{" "}
                      <Link href="/pricing">Explore Verified →</Link>
                    </p>

                    <p className="editor-hint">
                      Picking Verified or Premium doesn&apos;t charge you
                      anything here — it just lets our team know to reach out
                      about payment. You can fill in that plan&apos;s extra
                      features (cover image, social links, About, more photos)
                      right away: they&apos;re saved, but your listing goes
                      live on the Basic plan and only shows them once we
                      activate your upgrade. See{" "}
                      <Link href="/pricing">Pricing</Link> for full plan
                      details.
                    </p>

                    <div className="wizard-nav-buttons">
                      <span />
                      <label htmlFor="step-info" className="btn btn-primary">
                        Continue →
                      </label>
                    </div>
                  </div>
                )}

                {/* ---------- Step 1: Business Info ---------- */}
                <div className="wizard-step-panel" id="panel-info">
                  <h3>Business Information</h3>
                  <p className="wizard-panel-subtitle">Tell us about your business</p>

                  <div className="form-field">
                    <label htmlFor="name">Business Name *</label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      placeholder="Enter your business name"
                      defaultValue={business?.name ?? ""}
                      required
                    />
                  </div>

                  <CategorySubcategoryFields
                    parents={getAllParents()}
                    defaultParentSlug={categoryParent?.slug ?? ""}
                    defaultChildSlug={categoryChild?.slug ?? ""}
                  />

                  <div className="form-field">
                    <label htmlFor="description">Business Description *</label>
                    <CharCountTextarea
                      id="description"
                      name="description"
                      rows={4}
                      maxLength={1000}
                      placeholder="Describe your business, services, and what makes you unique."
                      defaultValue={business?.description ?? ""}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="tags">Business Tags</label>
                    <TagInput name="tags" defaultValue={business?.tags ?? ""} />
                  </div>

                  <div className="form-field">
                    <span className="form-field-label-standalone">Business Features</span>
                    <p className="editor-hint">Select all that apply</p>
                    <div className="feature-pill-grid">
                      {FEATURES.map((feature) => (
                        <label className="feature-pill" key={feature.value}>
                          <input
                            type="checkbox"
                            name="features"
                            value={feature.value}
                            defaultChecked={selectedFeatures.includes(feature.value)}
                          />
                          <span aria-hidden="true">{feature.icon}</span>
                          {feature.value}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label>Business Logo</label>
                      <div className="image-upload-box">
                        {business?.logo_url ? (
                          <div className="logo-preview-row">
                            <Image
                              src={business.logo_url}
                              alt={`${business.name} logo`}
                              width={56}
                              height={56}
                              className="logo-preview"
                            />
                            <label className="remove-logo-checkbox">
                              <input type="checkbox" name="removeLogo" value="yes" />
                              Remove
                            </label>
                          </div>
                        ) : (
                          <span className="image-upload-icon" aria-hidden="true">
                            🖼️
                          </span>
                        )}
                        <ImageUploadField
                          name="logo"
                          label="Upload Logo"
                          hint="PNG, JPG, WebP, or GIF up to 5MB — square, at least 200×200px works best."
                        />
                      </div>
                    </div>
                    <div className="form-field">
                      <label>Cover Image</label>
                      <PlanGate
                        isNew={isNew}
                        entitled={capabilities.coverImage}
                        locked={<LockedNotice feature="Cover image upload" />}
                        unlocked={
                        <div className="image-upload-box">
                          {business?.cover_image_url ? (
                            <div className="logo-preview-row">
                              <Image
                                src={business.cover_image_url}
                                alt={`${business.name} cover`}
                                width={56}
                                height={56}
                                className="logo-preview"
                              />
                              <label className="remove-logo-checkbox">
                                <input type="checkbox" name="removeCoverImage" value="yes" />
                                Remove
                              </label>
                            </div>
                          ) : (
                            <span className="image-upload-icon" aria-hidden="true">
                              🖼️
                            </span>
                          )}
                          <CoverImageUploadField name="coverImage" label="Upload Cover Image" />
                        </div>
                        }
                      />
                    </div>
                  </div>

                  <div className="form-field">
                    <label>Business Photos</label>
                    {isNew ? (
                      // One dropzone per plan (max differs); CSS shows the one
                      // for the plan picked on step 1. The hidden ones stay empty.
                      ["free", "verified", "featured"].map((planId) => (
                        <div className={"plan-show-" + planId} key={planId}>
                          <PhotoDropzone
                            name="photos"
                            existingFieldName="existingPhotos"
                            existingPhotos={[]}
                            max={PHOTO_LIMITS[planId]}
                          />
                          <p className="editor-hint">
                            The {PLAN_LABELS[planId]} plan allows up to {PHOTO_LIMITS[planId]} photo
                            {PHOTO_LIMITS[planId] === 1 ? "" : "s"}.
                            {planId !== "free" && " Photos beyond the first appear publicly once your upgrade is activated."}
                          </p>
                        </div>
                      ))
                    ) : (
                      <>
                        <PhotoDropzone
                          name="photos"
                          existingFieldName="existingPhotos"
                          existingPhotos={existingPhotos}
                          max={photoLimit}
                        />
                        <p className="editor-hint">
                          Your {PLAN_LABELS[entitledPlan]} plan allows up to {photoLimit} photo
                          {photoLimit === 1 ? "" : "s"}.{" "}
                          {entitledPlan !== "featured" && (
                            <>
                              <Link href="/pricing">Upgrade</Link> for more.
                            </>
                          )}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="wizard-nav-buttons">
                    {business ? (
                      <span />
                    ) : (
                      <label htmlFor="step-plan" className="btn btn-secondary">
                        ← Back
                      </label>
                    )}
                    {business ? (
                      <SubmitButton
                        formAction={upsertBusiness.bind(null, "contact")}
                        className="btn btn-primary"
                        pendingLabel="Saving…"
                      >
                        Save &amp; Continue →
                      </SubmitButton>
                    ) : (
                      <label htmlFor="step-contact" className="btn btn-primary">
                        Save &amp; Continue →
                      </label>
                    )}
                  </div>
                </div>

                {/* ---------- Step 2: Contact Info ---------- */}
                <div className="wizard-step-panel" id="panel-contact">
                  <h3>Contact Information</h3>
                  <p className="wizard-panel-subtitle">How can customers reach you?</p>

                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="position">Your Position (optional)</label>
                      <input
                        id="position"
                        name="position"
                        type="text"
                        placeholder="e.g. Owner, Manager"
                        defaultValue={business?.position ?? ""}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="phone">Phone (optional)</label>
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        defaultValue={business?.phone ?? ""}
                        placeholder="+92 3XX XXXXXXX"
                      />
                    </div>
                  </div>

                  <div className="form-field">
                    <label htmlFor="website">Website (optional)</label>
                    <input id="website" name="website" type="url" defaultValue={business?.website ?? ""} />
                  </div>

                  <div className="form-field">
                    <span className="form-field-label-standalone">Business Hours (optional)</span>
                    <BusinessHoursFields savedHours={business?.business_hours} />
                  </div>

                  <div className="account-card">
                    <h2>Social Links</h2>
                    <PlanGate
                      isNew={isNew}
                      entitled={isPaidPlan}
                      locked={<LockedNotice feature="Social links" />}
                      unlocked={
                      <>
                        <div className="form-field">
                          <label htmlFor="facebookUrl">Facebook (optional)</label>
                          <input
                            id="facebookUrl"
                            name="facebookUrl"
                            type="url"
                            placeholder="https://facebook.com/your_page"
                            defaultValue={business?.facebook_url ?? ""}
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="instagramUrl">Instagram (optional)</label>
                          <input
                            id="instagramUrl"
                            name="instagramUrl"
                            type="url"
                            placeholder="https://instagram.com/your_name"
                            defaultValue={business?.instagram_url ?? ""}
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="linkedinUrl">LinkedIn (optional)</label>
                          <input
                            id="linkedinUrl"
                            name="linkedinUrl"
                            type="url"
                            placeholder="https://linkedin.com/company/your_name"
                            defaultValue={business?.linkedin_url ?? ""}
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="whatsappUrl">WhatsApp (optional)</label>
                          <WhatsAppUrlField defaultValue={business?.whatsapp_url} />
                        </div>
                      </>
                      }
                    />
                  </div>

                  <div className="wizard-nav-buttons">
                    <label htmlFor="step-info" className="btn btn-secondary">
                      ← Back
                    </label>
                    {business ? (
                      <SubmitButton
                        formAction={upsertBusiness.bind(null, "location")}
                        className="btn btn-primary"
                        pendingLabel="Saving…"
                      >
                        Save &amp; Continue →
                      </SubmitButton>
                    ) : (
                      <label htmlFor="step-location" className="btn btn-primary">
                        Save &amp; Continue →
                      </label>
                    )}
                  </div>
                </div>

                {/* ---------- Step 3: Location ---------- */}
                <div className="wizard-step-panel" id="panel-location">
                  <h3>Location</h3>
                  <p className="wizard-panel-subtitle">Where can customers find you?</p>

                  <div className="form-field">
                    <label htmlFor="addressLine1">Address Line 1 (optional)</label>
                    <input
                      id="addressLine1"
                      name="addressLine1"
                      type="text"
                      defaultValue={business?.address_line1 ?? ""}
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="addressLine2">Address Line 2 (optional)</label>
                    <input
                      id="addressLine2"
                      name="addressLine2"
                      type="text"
                      defaultValue={business?.address_line2 ?? ""}
                    />
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="city">City (optional)</label>
                      <input id="city" name="city" type="text" defaultValue={business?.city ?? ""} />
                    </div>
                    <div className="form-field">
                      <label htmlFor="state">State (optional)</label>
                      <input id="state" name="state" type="text" defaultValue={business?.state ?? ""} />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="country">Country (optional)</label>
                      <input id="country" name="country" type="text" defaultValue={business?.country ?? ""} />
                    </div>
                    <div className="form-field">
                      <label htmlFor="postalCode">Postal Code (optional)</label>
                      <input
                        id="postalCode"
                        name="postalCode"
                        type="text"
                        defaultValue={business?.postal_code ?? ""}
                      />
                    </div>
                  </div>

                  <div className="wizard-nav-buttons">
                    <label htmlFor="step-contact" className="btn btn-secondary">
                      ← Back
                    </label>
                    {business ? (
                      <SubmitButton
                        formAction={upsertBusiness.bind(null, "media")}
                        className="btn btn-primary"
                        pendingLabel="Saving…"
                      >
                        Save &amp; Continue →
                      </SubmitButton>
                    ) : (
                      <label htmlFor="step-media" className="btn btn-primary">
                        Save &amp; Continue →
                      </label>
                    )}
                  </div>
                </div>

                {/* ---------- Step 4: Details & Media ---------- */}
                <div className="wizard-step-panel" id="panel-media">
                  <h3>Details &amp; Media</h3>
                  <p className="wizard-panel-subtitle">Write about you and your company</p>

                  <div className="form-field">
                    <PlanGate
                      isNew={isNew}
                      entitled={isPaidPlan}
                      locked={<LockedNotice feature="The rich About editor" />}
                      unlocked={<RichTextEditor name="about" defaultValue={business?.about_html ?? ""} />}
                    />
                  </div>

                  <div className="wizard-nav-buttons">
                    <label htmlFor="step-location" className="btn btn-secondary">
                      ← Back
                    </label>
                    {business ? (
                      <SubmitButton
                        formAction={upsertBusiness.bind(null, "review")}
                        className="btn btn-primary"
                        pendingLabel="Saving…"
                      >
                        Save &amp; Continue →
                      </SubmitButton>
                    ) : (
                      <label htmlFor="step-review" className="btn btn-primary">
                        Save &amp; Continue →
                      </label>
                    )}
                  </div>
                </div>

                {/* ---------- Step 5: Review & Submit ---------- */}
                <div className="wizard-step-panel" id="panel-review">
                  <h3>Review &amp; Submit</h3>
                  <p className="wizard-panel-subtitle">
                    Use the steps above to double-check everything, then submit your listing.
                  </p>

                  {/* Paid package chosen on step 1: pay first, then submit. Hidden by
                      CSS for Basic (see .plan-gate-* in globals.css). */}
                  <PlanGate
                    isNew={isNew}
                    entitled={false}
                    locked={null}
                    unlocked={
                      <WizardPayment />
                    }
                  />
                  <div className="locked-field">
                    <span className="locked-field-icon" aria-hidden="true">
                      ✅
                    </span>
                    <span>
                      <PlanGate
                        isNew={isNew}
                        entitled={false}
                        locked={
                          <>
                            Once submitted, your listing goes live immediately on the
                            public directory — you can always come back and edit it later.
                          </>
                        }
                        unlocked={
                          <>
                            Once submitted, our team will check your payment and your
                            Verified/Premium request. Your listing goes live
                            as soon as we confirm it — or on the Basic plan if payment
                            isn&apos;t made, in which case the extra data you added for the
                            upgrade is removed (you can add it again if you upgrade later).
                          </>
                        }
                      />
                    </span>
                  </div>

                  <div className="wizard-nav-buttons">
                    <label htmlFor="step-media" className="btn btn-secondary">
                      ← Back
                    </label>
                    <SubmitButton className="btn btn-primary" pendingLabel="Saving…">
                      {business ? "Save Changes" : "Create Business Profile"}
                    </SubmitButton>
                  </div>
                </div>
              </div>

              <aside className="wizard-sidebar">
                <div className="wizard-sidebar-card">
                  <h3>
                    <span aria-hidden="true">💡</span> Tips for a Great Listing
                  </h3>
                  <ul className="wizard-tip-list">
                    <li>
                      <strong>Use your real business name.</strong> This builds trust and
                      credibility.
                    </li>
                    <li>
                      <strong>Choose the right category.</strong> Helps customers find you
                      faster.
                    </li>
                    <li>
                      <strong>Write a clear description.</strong> Explain what you do and
                      what makes you different.
                    </li>
                    <li>
                      <strong>Add high-quality images.</strong> Good visuals attract more
                      customers.
                    </li>
                    <li>
                      <strong>Keep your information accurate.</strong> Ensure customers can
                      reach you easily.
                    </li>
                  </ul>
                </div>

                <div className="wizard-sidebar-card">
                  <h3>
                    <span aria-hidden="true">⭐</span> Why List with Green Pages PK?
                  </h3>
                  <ul className="wizard-benefit-list">
                    <li>
                      <strong>Increase Visibility</strong>
                      <span>Get discovered by thousands of customers</span>
                    </li>
                    <li>
                      <strong>Build Credibility</strong>
                      <span>Verified listings build trust and confidence</span>
                    </li>
                    <li>
                      <strong>Generate Leads</strong>
                      <span>Receive more calls, inquiries, and business</span>
                    </li>
                    <li>
                      <strong>Grow Your Business</strong>
                      <span>Expand your reach and grow your brand across Pakistan</span>
                    </li>
                  </ul>
                </div>

                <div className="wizard-sidebar-card wizard-help-card">
                  <h3>
                    <span aria-hidden="true">🤝</span> Need Help?
                  </h3>
                  <p>Our support team is here to help you list your business.</p>
                  <Link href="/contact" className="btn btn-secondary btn-sm">
                    Contact Support →
                  </Link>
                </div>
              </aside>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
