import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createPublicClient } from "@/utils/supabase/public";
import { createClient } from "@/utils/supabase/server";
import { isPublishedJob, isAcceptingApplications } from "@/lib/seo/jobListings";
import { buildJobPostingSchema } from "@/lib/seo/jobSchema";
import { SITE_URL } from "@/lib/site";
import { fetchActiveJobCategories, buildJobCategoryTree, JOB_CARD_COLUMNS } from "@/lib/jobCategories";
import { employmentTypeLabel, workModeLabel, experienceLevelLabel, formatSalary } from "../../data/jobOptions";
import { formatRelativeTime } from "@/lib/relativeTime";
import Breadcrumbs from "../../components/Breadcrumbs";
import NoPhotoPlaceholder from "../../components/NoPhotoPlaceholder";
import VerifiedBadge from "../../components/VerifiedBadge";
import FeaturedBadge from "../../components/FeaturedBadge";
import SanitizedArticleBody from "../../components/SanitizedArticleBody";
import SaveJobButton from "../../components/SaveJobButton";
import ShareButton from "../../components/ShareButton";
import JobCard from "../../components/JobCard";

export const revalidate = 600;

async function getJob(slug) {
  const supabase = createPublicClient();
  const { data } = await supabase.from("jobs").select("*").eq("slug", slug).maybeSingle();
  return data;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const job = await getJob(slug);

  if (!job || !isPublishedJob(job)) {
    return { title: "Job Not Found" };
  }

  const description = job.description.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);

  return {
    title: `${job.title} at ${job.company_name}`,
    description,
    alternates: { canonical: `/jobs/${job.slug}` },
  };
}

// Splits a textarea's newline-separated lines into a clean bullet list —
// same convention as how responsibilities/requirements were collected on
// the post-job form (one item per line), not a comma-separated field.
function toLines(text) {
  return (text ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

// The WhatsApp link is stored as a URL; the pointer under the button shows the
// number inside it (wa.me/923001234567 or ?phone=923001234567).
function whatsappNumberFrom(url) {
  if (!url) return null;
  let digits = "";
  try {
    const parsed = new URL(url);
    digits = (parsed.searchParams.get("phone") || parsed.pathname.split("/").filter(Boolean)[0] || "").replace(/D/g, "");
  } catch {
    return null;
  }
  if (digits.length < 10 || digits.length > 15) return null;
  return digits.startsWith("92") ? `+${digits.slice(0, 2)} ${digits.slice(2)}` : `+${digits}`;
}

export default async function JobDetailPage({ params, searchParams }) {
  const { slug } = await params;
  const search = await searchParams;
  const applied = search?.applied === "1";
  const posted = search?.posted === "1";

  const job = await getJob(slug);
  if (!job || !isPublishedJob(job)) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Best-effort — a public visitor has no write access under RLS, so this
  // goes through a security-definer function scoped to just this one
  // increment (see docs/seo/jobs-view-count-migration.sql). Never blocks
  // rendering if it fails.
  await supabase.rpc("increment_job_view", { job_id: job.id });

  const publicClient = createPublicClient();
  const [flatCategories, { data: business }, { data: savedRow }, { data: existingApplication }, { data: relatedRows }] =
    await Promise.all([
      fetchActiveJobCategories(publicClient),
      job.business_id
        ? supabase.from("businesses").select("slug, name, logo_url, category, city").eq("id", job.business_id).maybeSingle()
        : Promise.resolve({ data: null }),
      user
        ? supabase.from("saved_jobs").select("id").eq("user_id", user.id).eq("job_id", job.id).maybeSingle()
        : Promise.resolve({ data: null }),
      user
        ? supabase.from("job_applications").select("id, status").eq("applicant_id", user.id).eq("job_id", job.id).maybeSingle()
        : Promise.resolve({ data: null }),
      publicClient.from("jobs").select(JOB_CARD_COLUMNS).eq("category_id", job.category_id).neq("id", job.id).limit(8),
    ]);

  const categoryTree = buildJobCategoryTree(flatCategories);
  let categoryParent = null;
  let categoryChild = null;
  for (const parent of categoryTree) {
    if (parent.id === job.category_id) {
      categoryParent = parent;
      break;
    }
    const child = parent.children.find((c) => c.id === job.category_id);
    if (child) {
      categoryParent = parent;
      categoryChild = child;
      break;
    }
  }

  const relatedJobs = (relatedRows ?? []).filter(isPublishedJob).slice(0, 3);

  const jobSchema = buildJobPostingSchema(job, SITE_URL);
  const breadcrumbItems = [
    { name: "Home", path: "/" },
    { name: "Jobs", path: "/jobs" },
    ...(categoryParent ? [{ name: categoryParent.name, path: `/jobs/category/${categoryParent.slug}` }] : []),
    { name: job.title },
  ];

  const accepting = isAcceptingApplications(job);
  const whatsappNumber = whatsappNumberFrom(job.apply_whatsapp);
  // With Apply Now first, the bubble hangs under the WhatsApp button, beside Save/Share.
  const sideBubble = Boolean(accepting && !existingApplication && job.apply_whatsapp && job.apply_on_greenpages);
  const salary = formatSalary(job);
  const responsibilities = toLines(job.responsibilities);
  const requirements = toLines(job.requirements);
  const skills = (job.skills ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jobSchema) }}
      />

      <section className="listing-header">
        <div className="container">
          <Breadcrumbs items={breadcrumbItems} />

          <div className="listing-header-grid">
            <div className="listing-header-info">
              <div className="listing-header-top">
                <div className="business-hero-logo job-hero-logo">
                  {job.company_logo_url ? (
                    <Image src={job.company_logo_url} alt={`${job.company_name} logo`} width={72} height={72} />
                  ) : (
                    <NoPhotoPlaceholder />
                  )}
                </div>
                <div>
                  <h1>{job.title}</h1>
                  <p className="job-card-company">
                    {business ? <Link href={`/businesses/${business.slug}`}>{job.company_name}</Link> : job.company_name}
                  </p>
                </div>
              </div>

              <div className="listing-badges">
                {categoryChild ? (
                  <Link href={`/jobs/category/${categoryParent.slug}/${categoryChild.slug}`} className="category-badge">
                    {categoryChild.name}
                  </Link>
                ) : categoryParent ? (
                  <Link href={`/jobs/category/${categoryParent.slug}`} className="category-badge">
                    {categoryParent.name}
                  </Link>
                ) : null}
                {job.is_verified && <VerifiedBadge />}
                {job.is_featured && <FeaturedBadge />}
                <span
                  className={`application-status-badge ${accepting ? "application-status-positive" : "application-status-negative"}`}
                >
                  {accepting ? "Active" : "Expired"}
                </span>
              </div>

              <div className="job-card-meta">
                {job.city && <span>📍 {job.city}, Pakistan</span>}
                <span>{employmentTypeLabel(job.employment_type)}</span>
                <span>{workModeLabel(job.work_mode)}</span>
                <span>{experienceLevelLabel(job.experience_level)}</span>
                <span>{job.view_count ?? 0} Views</span>
              </div>

              {salary && <p className="job-card-salary">{salary}</p>}

              <p className="job-card-posted">
                Posted {formatRelativeTime(job.published_at)}
                {job.application_deadline && <> · Apply by {new Date(job.application_deadline).toLocaleDateString("en-GB")}</>}
              </p>

              {applied && <p className="form-success">Your application was submitted successfully.</p>}
              {posted && <p className="form-success">Your job is now live on Green Pages.</p>}

              {!accepting && !existingApplication && (
                <p className="form-error">
                  This job is no longer accepting applications — the application deadline has passed.
                </p>
              )}

              <div className={`job-actions${sideBubble ? " job-actions-has-bubble" : ""}`}>
                <div className="job-actions-main">
                  {existingApplication ? (
                    <span className="application-status-badge application-status-positive">
                      Applied — {existingApplication.status}
                    </span>
                  ) : (
                    accepting && (
                      <>
                        {job.apply_on_greenpages && (
                          <Link href={`/jobs/${job.slug}/apply`} className="btn btn-primary btn-job-main">
                            Apply Now
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                          </Link>
                        )}
                        {job.apply_whatsapp && (
                          <div className="contact-with-pointer">
                            <a href={job.apply_whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-job-main">
                              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.2-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.2.2-.3.2-.5.1-.3-.1-1.2-.4-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.1-.1.2-.3.2-.4.1-.2 0-.3 0-.5-.1-.1-.6-1.5-.9-2-.2-.6-.5-.5-.6-.5h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.1 0 1.2.9 2.4 1 2.6.1.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.6-.6 1.8-1.3.2-.6.2-1.1.2-1.2-.1-.2-.3-.2-.5-.3Z"/><path fill="currentColor" d="M12 2.5A9.5 9.5 0 0 0 3.4 16.4L2.5 21.5l5.2-1.4A9.5 9.5 0 1 0 12 2.5Zm0 17.3a7.8 7.8 0 0 1-4-1.1l-.3-.2-3.1.8.8-3-.2-.3A7.8 7.8 0 1 1 12 19.8Z"/></svg>
                              Apply via WhatsApp
                            </a>
                            <div className="contact-bubble">
                              <svg className="contact-bubble-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                                <path d="M16 2v3M7.5 5.5l2.1 2.1M24.5 5.5l-2.1 2.1M4 13h3M25 13h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                                <path
                                  d="M14 27l-4.6-5.4c-.8-.9-.7-2.3.2-3 .8-.6 1.9-.5 2.6.2l1.8 1.9V12.5a2 2 0 0 1 4 0v5.2l3.2.6c1.5.3 2.5 1.7 2.3 3.2L22.6 27H14Z"
                                  fill="#ffffff"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                  strokeLinejoin="round"
                                />
                              </svg>
                              <span className="contact-bubble-text">Contact on this number</span>
                              {whatsappNumber && <strong className="contact-bubble-number">{whatsappNumber}</strong>}
                            </div>
                          </div>
                        )}
                        {job.apply_email && (
                          <a href={`mailto:${job.apply_email}`} className="btn btn-secondary btn-job-main">
                            Apply via Email
                          </a>
                        )}
                        {job.apply_website_url && (
                          <a href={job.apply_website_url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-job-main">
                            Apply on Company Website
                          </a>
                        )}
                      </>
                    )
                  )}
                </div>
                <div className="job-actions-more">
                  <SaveJobButton jobId={job.id} initialSaved={Boolean(savedRow)} signedIn={Boolean(user)} />
                  <ShareButton title={`${job.title} at ${job.company_name}`} />
                </div>
              </div>
            </div>

            <div className="listing-header-illustration">
              <Image
                src="/images/job-detail-illustration.png"
                alt=""
                fill
                sizes="(max-width: 900px) 0px, 40vw"
                priority
              />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="job-description-heading">
        <div className="container">
          <div className="listing-layout">
            <div className="listing-main">
              <div className="account-card">
                <h2 id="job-description-heading">Job Description</h2>
                <SanitizedArticleBody html={job.description} />
              </div>

              {responsibilities.length > 0 && (
                <div className="account-card">
                  <h2>Responsibilities</h2>
                  <ul className="wizard-tip-list">
                    {responsibilities.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {requirements.length > 0 && (
                <div className="account-card">
                  <h2>Requirements</h2>
                  <ul className="wizard-tip-list">
                    {requirements.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {skills.length > 0 && (
                <div className="account-card">
                  <h2>Skills</h2>
                  <p>{skills.join(", ")}</p>
                </div>
              )}

              {job.education && (
                <div className="account-card">
                  <h2>Education</h2>
                  <p>{job.education}</p>
                </div>
              )}
            </div>

            <aside className="wizard-sidebar">
              {business && (
                <div className="wizard-sidebar-card">
                  <h3>About the Company</h3>
                  <div className="job-sidebar-logo">
                    {business.logo_url ? (
                      <Image src={business.logo_url} alt={`${business.name} logo`} width={56} height={56} />
                    ) : (
                      <NoPhotoPlaceholder />
                    )}
                  </div>
                  <p>{business.name}</p>
                  {business.category && <p className="job-card-skills">{business.category}</p>}
                  <Link href={`/businesses/${business.slug}`} className="service-link">
                    View Company Profile →
                  </Link>
                </div>
              )}

              <div className="wizard-sidebar-card">
                <h3>Job Overview</h3>
                <ul className="wizard-tip-list">
                  <li>Employment Type: {employmentTypeLabel(job.employment_type)}</li>
                  <li>Work Mode: {workModeLabel(job.work_mode)}</li>
                  <li>Experience: {experienceLevelLabel(job.experience_level)}</li>
                  {job.city && <li>Location: {job.city}, Pakistan</li>}
                  {salary && <li>Salary: {salary}</li>}
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {relatedJobs.length > 0 && (
        <section className="section-alt" aria-labelledby="related-jobs-heading">
          <div className="container">
            <div className="section-header">
              <span className="section-eyebrow">Similar Jobs</span>
              <h2 id="related-jobs-heading">You May Also Like</h2>
            </div>
            <div className="job-list">
              {relatedJobs.map((relatedJob) => (
                <JobCard job={relatedJob} key={relatedJob.id} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
