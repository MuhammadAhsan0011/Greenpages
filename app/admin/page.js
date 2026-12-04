import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import AdminPageSizeSelect from "../components/AdminPageSizeSelect";
import SubmitButton from "../components/SubmitButton";
import { PLAN_LABELS, PUBLISHER_PLAN_LABELS, PUBLISHER_PLAN_IDS } from "../data/plans";
import {
  approveUpgrade,
  dismissRequest,
  publishListing,
  setPlan,
  approvePublisherUpgrade,
  dismissPublisherRequest,
  setPublisherPlan,
  approveReview,
  dismissReview,
  deleteBusiness,
  approveArticle,
  deleteArticle,
  rejectArticle,
  requestArticleChanges,
  publishArticle,
  unpublishArticle,
  toggleFeatureArticle,
  confirmArticlePayment,
} from "./actions";

const ARTICLE_STATUS_LABELS = {
  pending_review: "Pending Review",
  changes_requested: "Changes Requested",
  rejected: "Rejected",
  published: "Published",
  unpublished: "Unpublished",
};

function articleStatusLabel(article) {
  return ARTICLE_STATUS_LABELS[article.status] ?? (article.approved ? "Published" : "Pending Review");
}

export const metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

function upgradeStatusLabel(business) {
  if (business.requested_plan) return `Upgrade to ${PLAN_LABELS[business.requested_plan]} requested`;
  if (business.plan !== "free") return PLAN_LABELS[business.plan];
  return "—";
}

function publisherPlanStatusLabel(author) {
  if (author?.requested_publisher_plan) {
    return `Upgrade to ${PUBLISHER_PLAN_LABELS[author.requested_publisher_plan]} requested`;
  }
  return PUBLISHER_PLAN_LABELS[author?.publisher_plan ?? "basic"];
}

const ADMIN_PAGE_SIZE_OPTIONS = [10, 25, 50, 75, 100];
const DEFAULT_ADMIN_PAGE_SIZE = 10;

function parseAdminPageSize(raw) {
  const n = Number(raw);
  return ADMIN_PAGE_SIZE_OPTIONS.includes(n) ? n : DEFAULT_ADMIN_PAGE_SIZE;
}

function parseAdminPage(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

function buildAdminQueryString(params, overrides) {
  const merged = { ...params, ...overrides };
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `/admin?${qs}` : "/admin";
}

// Shared pagination controls for the Users/Articles tables below. Page
// number links are plain <Link>s (no JS needed); the page-size control is
// a <select> that auto-submits a GET form scoped to just this table's
// params — carrying the other table's current page/size along as hidden
// fields so switching one grid's page size never resets the other.
function AdminPaginationBar({ paramPrefix, currentPage, pageSize, totalItems, activeParams }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const otherParams = { ...activeParams };
  delete otherParams[`${paramPrefix}Page`];
  delete otherParams[`${paramPrefix}PageSize`];

  return (
    <div className="admin-pagination-row">
      <form method="GET" action="/admin" className="admin-inline-form">
        {Object.entries(otherParams).map(([key, value]) =>
          value !== undefined && value !== null && value !== "" ? (
            <input key={key} type="hidden" name={key} value={value} />
          ) : null
        )}
        <label htmlFor={`${paramPrefix}PageSize`}>Rows per page:</label>
        <AdminPageSizeSelect
          name={`${paramPrefix}PageSize`}
          defaultValue={pageSize}
          options={ADMIN_PAGE_SIZE_OPTIONS}
        />
      </form>
      {totalPages > 1 && (
        <nav className="directory-pagination" aria-label={`${paramPrefix} pagination`}>
          <Link
            href={buildAdminQueryString(activeParams, {
              [`${paramPrefix}Page`]: Math.max(1, currentPage - 1),
            })}
            className={currentPage === 1 ? "is-disabled" : ""}
            aria-disabled={currentPage === 1}
          >
            ←
          </Link>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
            <Link
              key={pageNum}
              href={buildAdminQueryString(activeParams, { [`${paramPrefix}Page`]: pageNum })}
              className={pageNum === currentPage ? "is-active" : ""}
            >
              {pageNum}
            </Link>
          ))}
          <Link
            href={buildAdminQueryString(activeParams, {
              [`${paramPrefix}Page`]: Math.min(totalPages, currentPage + 1),
            })}
            className={currentPage === totalPages ? "is-disabled" : ""}
            aria-disabled={currentPage === totalPages}
          >
            →
          </Link>
        </nav>
      )}
    </div>
  );
}

// Server Component, gated to the single admin account (ADMIN_EMAIL). This
// is where package upgrade requests from /pricing get approved, and where
// any business's plan can be corrected manually.
export default async function AdminPage({ searchParams }) {
  const params = (await searchParams) ?? {};
  const activeParams = { ...params };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.email !== process.env.ADMIN_EMAIL) {
    redirect("/");
  }

  const { data: businesses } = await supabase
    .from("businesses")
    .select(
      "id, owner_id, name, phone, city, plan, requested_plan, created_at, needs_review, author_bio, profiles(full_name)"
    )
    .order("name", { ascending: true });

  const pending = (businesses ?? []).filter((b) => b.requested_plan);

  // Publisher Plans live per user on author_profiles (no business needed).
  const { data: authorProfiles } = await supabase
    .from("author_profiles")
    .select("user_id, phone, bio, photo_url, publisher_plan, requested_publisher_plan");
  const publisherByUser = new Map((authorProfiles ?? []).map((row) => [row.user_id, row]));
  // Who has set up the one-time author bio used for article publishing. Same
  // rule the app uses (lib/authorProfile.js): the author_profiles row, or the
  // older bio still sitting on the user’s business when they have no row.
  const authorBioUserIds = new Set();
  for (const row of authorProfiles ?? []) {
    if (row.bio?.trim()) authorBioUserIds.add(row.user_id);
  }
  for (const business of businesses ?? []) {
    if (business.author_bio?.trim()) authorBioUserIds.add(business.owner_id);
  }
  const authorPhotoCount = (authorProfiles ?? []).filter((row) => row.photo_url).length;

  const pendingPublisherRows = (authorProfiles ?? []).filter((row) => row.requested_publisher_plan);

  const { data: pendingReviews } = await supabase
    .from("reviews")
    .select("id, business_id, reviewer_name, rating, message, created_at, businesses(name, slug)")
    .eq("approved", false)
    .order("created_at", { ascending: true });

  const { data: articles } = await supabase
    .from("articles")
    .select(
      "id, slug, title, excerpt, category, target_city, created_at, approved, status, submission_plan, payment_status, link_count, author_email, featured_on_homepage, rejection_reason, admin_notes, profiles(full_name)"
    )
    // Drafts are private work-in-progress, not a submission — they never
    // reach editorial review, so they're excluded here rather than just
    // hidden from the "Pending Review" filter below.
    .neq("status", "draft")
    .order("created_at", { ascending: false });

  const pendingArticles = (articles ?? []).filter(
    (a) => (a.status ?? (a.approved ? "published" : "pending_review")) === "pending_review"
  );

  const [{ data: profiles }, { data: userEmails }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, created_at").order("created_at", { ascending: false }),
    supabase.from("user_emails").select("id, email"),
  ]);
  const emailById = new Map((userEmails ?? []).map((row) => [row.id, row.email]));
  const users = (profiles ?? []).map((profile) => ({
    ...profile,
    email: emailById.get(profile.id) ?? "—",
    hasAuthorBio: authorBioUserIds.has(profile.id),
  }));
  const userById = new Map(users.map((u) => [u.id, u]));
  const pendingPublisher = pendingPublisherRows.map((row) => ({
    ...row,
    name: userById.get(row.user_id)?.full_name ?? "—",
    email: userById.get(row.user_id)?.email ?? "—",
  }));

  const usersPageSize = parseAdminPageSize(params?.usersPageSize);
  const usersCurrentPage = Math.min(
    parseAdminPage(params?.usersPage),
    Math.max(1, Math.ceil(users.length / usersPageSize))
  );
  const usersPageStart = (usersCurrentPage - 1) * usersPageSize;
  const usersPageItems = users.slice(usersPageStart, usersPageStart + usersPageSize);

  const allArticles = articles ?? [];
  const articlesPageSize = parseAdminPageSize(params?.articlesPageSize);
  const articlesCurrentPage = Math.min(
    parseAdminPage(params?.articlesPage),
    Math.max(1, Math.ceil(allArticles.length / articlesPageSize))
  );
  const articlesPageStart = (articlesCurrentPage - 1) * articlesPageSize;
  const articlesPageItems = allArticles.slice(articlesPageStart, articlesPageStart + articlesPageSize);

  const allBusinessesList = businesses ?? [];
  const businessesPageSize = parseAdminPageSize(params?.businessesPageSize);
  const businessesCurrentPage = Math.min(
    parseAdminPage(params?.businessesPage),
    Math.max(1, Math.ceil(allBusinessesList.length / businessesPageSize))
  );
  const businessesPageStart = (businessesCurrentPage - 1) * businessesPageSize;
  const businessesPageItems = allBusinessesList.slice(businessesPageStart, businessesPageStart + businessesPageSize);

  return (
    <section aria-labelledby="admin-heading">
      <div className="container">
        <h1 id="admin-heading">Admin</h1>
        <p className="hero-description">
          Approve package upgrade requests and manage listing plans.{" "}
          <Link href="/admin/seo">View SEO indexing status →</Link>
          {" · "}
          <Link href="/admin/jobs">Manage Jobs →</Link>
          {" · "}
          <Link href="/admin/job-categories">Manage Job Categories →</Link>
          {" · "}
          <Link href="/admin/blog-categories">Manage Article Categories →</Link>
          {" · "}
          <Link href="/admin/sellers">Manage Sellers &amp; Products →</Link>
          {" · "}
          <Link href="/admin/ads">Advertisement Manager →</Link>
        </p>

        <div className="account-card">
          <h2>Pending Upgrade Requests ({pending.length})</h2>
          {pending.length === 0 ? (
            <p>No pending requests right now.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Business</th>
                    <th scope="col">Owner</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Current</th>
                    <th scope="col">Requested</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((business) => (
                    <tr key={business.id}>
                      <td>{business.name}</td>
                      <td>{business.profiles?.full_name ?? "—"}</td>
                      <td>{business.phone ?? "—"}</td>
                      <td>{PLAN_LABELS[business.plan]}</td>
                      <td>{PLAN_LABELS[business.requested_plan]}</td>
                      <td className="admin-table-actions">
                        <form
                          action={approveUpgrade.bind(
                            null,
                            business.id,
                            business.requested_plan
                          )}
                        >
                          <SubmitButton className="btn btn-primary admin-btn-sm" pendingLabel="Approving…">
                            Approve
                          </SubmitButton>
                        </form>
                        <form action={dismissRequest.bind(null, business.id)}>
                          <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Publishing…">
                            Not paid — publish as {PLAN_LABELS[business.plan]}
                          </SubmitButton>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="account-card">
          <h2>Pending Publisher Plan Requests ({pendingPublisher.length})</h2>
          {pendingPublisher.length === 0 ? (
            <p>No pending requests right now.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Author</th>
                    <th scope="col">Email</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Current</th>
                    <th scope="col">Requested</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingPublisher.map((row) => (
                    <tr key={row.user_id}>
                      <td>{row.name}</td>
                      <td>{row.email}</td>
                      <td>{row.phone ?? "—"}</td>
                      <td>{PUBLISHER_PLAN_LABELS[row.publisher_plan ?? "basic"]}</td>
                      <td>{PUBLISHER_PLAN_LABELS[row.requested_publisher_plan]}</td>
                      <td className="admin-table-actions">
                        <form
                          action={approvePublisherUpgrade.bind(
                            null,
                            row.user_id,
                            row.requested_publisher_plan
                          )}
                        >
                          <SubmitButton className="btn btn-primary admin-btn-sm" pendingLabel="Approving…">
                            Approve
                          </SubmitButton>
                        </form>
                        <form action={dismissPublisherRequest.bind(null, row.user_id)}>
                          <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Dismissing…">
                            Dismiss
                          </SubmitButton>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="account-card">
          <h2>Pending Reviews ({pendingReviews?.length ?? 0})</h2>
          {!pendingReviews || pendingReviews.length === 0 ? (
            <p>No reviews waiting for approval.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">For</th>
                    <th scope="col">Reviewer</th>
                    <th scope="col">Rating</th>
                    <th scope="col">Message</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingReviews.map((review) => (
                    <tr key={review.id}>
                      <td>{review.businesses?.name ?? "Green Pages (platform)"}</td>
                      <td>{review.reviewer_name}</td>
                      <td>{"★".repeat(review.rating)}</td>
                      <td>{review.message}</td>
                      <td className="admin-table-actions">
                        <form
                          action={approveReview.bind(null, review.id, review.businesses?.slug)}
                        >
                          <SubmitButton className="btn btn-primary admin-btn-sm" pendingLabel="Approving…">
                            Approve
                          </SubmitButton>
                        </form>
                        <form action={dismissReview.bind(null, review.id)}>
                          <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Dismissing…">
                            Dismiss
                          </SubmitButton>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="account-card">
          <h2>Pending Articles ({pendingArticles.length})</h2>
          {pendingArticles.length === 0 ? (
            <p>No articles waiting for approval.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Author</th>
                    <th scope="col">Email</th>
                    <th scope="col">Category</th>
                    <th scope="col">City</th>
                    <th scope="col">Plan</th>
                    <th scope="col">Links</th>
                    <th scope="col">Payment</th>
                    <th scope="col">Submitted</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingArticles.map((article) => (
                    <tr key={article.id}>
                      <td>
                        <Link href={`/admin/articles/${article.id}`}>{article.title}</Link>
                      </td>
                      <td>{article.profiles?.full_name ?? "—"}</td>
                      <td>{article.author_email ?? "—"}</td>
                      <td>{article.category}</td>
                      <td>{article.target_city ?? "—"}</td>
                      <td>{article.submission_plan ?? "free"}</td>
                      <td>{article.link_count ?? 0}</td>
                      <td>
                        {article.submission_plan && article.submission_plan !== "free" ? (
                          article.payment_status === "confirmed" ? (
                            "Confirmed"
                          ) : (
                            <form action={confirmArticlePayment.bind(null, article.id)}>
                              <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Confirming…">
                                Confirm Payment
                              </SubmitButton>
                            </form>
                          )
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {new Date(article.created_at).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </td>
                      <td className="admin-table-actions">
                        <Link href={`/admin/articles/${article.id}`} className="btn btn-secondary admin-btn-sm">
                          Read
                        </Link>
                        <form action={approveArticle.bind(null, article.id)}>
                          <SubmitButton className="btn btn-primary admin-btn-sm" pendingLabel="Approving…">
                            Approve
                          </SubmitButton>
                        </form>
                        <form action={requestArticleChanges} className="admin-inline-form">
                          <input type="hidden" name="articleId" value={article.id} />
                          <input type="text" name="note" placeholder="What needs changing?" />
                          <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Sending…">
                            Request Changes
                          </SubmitButton>
                        </form>
                        <form action={rejectArticle} className="admin-inline-form">
                          <input type="hidden" name="articleId" value={article.id} />
                          <input type="text" name="reason" placeholder="Reason (optional)" />
                          <SubmitButton className="btn btn-danger admin-btn-sm" pendingLabel="Rejecting…">
                            Reject
                          </SubmitButton>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="account-card">
          <h2>All Users ({users.length})</h2>
          <p className="account-meta">
            <span>
              ✍️ <strong>{authorBioUserIds.size}</strong> of {users.length} users have set up an author bio for article
              publishing
            </span>
            <span>🖼️ {authorPhotoCount} with an author photo</span>
          </p>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Joined</th>
                  <th scope="col">Author Bio</th>
                </tr>
              </thead>
              <tbody>
                {usersPageItems.map((profile) => (
                  <tr key={profile.id}>
                    <td>{profile.full_name}</td>
                    <td>{profile.email}</td>
                    <td>
                      {new Date(profile.created_at).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td>{profile.hasAuthorBio ? "✅ Yes" : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPaginationBar
            paramPrefix="users"
            currentPage={usersCurrentPage}
            pageSize={usersPageSize}
            totalItems={users.length}
            activeParams={activeParams}
          />
        </div>

        <div className="account-card">
          <h2>All Businesses ({allBusinessesList.length})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Business</th>
                  <th scope="col">Owner</th>
                  <th scope="col">City</th>
                  <th scope="col">Plan</th>
                  <th scope="col">Created</th>
                  <th scope="col">Status</th>
                  <th scope="col">Upgrade Status</th>
                  <th scope="col">Set Plan</th>
                  <th scope="col">Publisher Plan</th>
                  <th scope="col">Set Publisher Plan</th>
                  <th scope="col">Delete</th>
                </tr>
              </thead>
              <tbody>
                {businessesPageItems.map((business) => (
                  <tr key={business.id}>
                    <td>{business.name}</td>
                    <td>{business.profiles?.full_name ?? "—"}</td>
                    <td>{business.city ?? "—"}</td>
                    <td>{PLAN_LABELS[business.plan]}</td>
                    <td>
                      {new Date(business.created_at).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td>
                      <span className={business.needs_review ? "admin-status-review" : "admin-status-live"}>
                        {business.needs_review ? "Needs Review" : "Live"}
                      </span>
                      {business.needs_review && (
                        <form action={publishListing.bind(null, business.id)} className="admin-inline-form">
                          <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Publishing…">
                            Publish
                          </SubmitButton>
                        </form>
                      )}
                    </td>
                    <td>{upgradeStatusLabel(business)}</td>
                    <td>
                      <form action={setPlan} className="admin-inline-form">
                        <input type="hidden" name="businessId" value={business.id} />
                        <select name="plan" defaultValue={business.plan}>
                          {Object.entries(PLAN_LABELS).map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Saving…">
                          Save
                        </SubmitButton>
                      </form>
                    </td>
                    <td>{publisherPlanStatusLabel(publisherByUser.get(business.owner_id))}</td>
                    <td>
                      <form action={setPublisherPlan} className="admin-inline-form">
                        <input type="hidden" name="userId" value={business.owner_id} />
                        <select name="publisherPlan" defaultValue={publisherByUser.get(business.owner_id)?.publisher_plan ?? "basic"}>
                          {PUBLISHER_PLAN_IDS.map((id) => (
                            <option key={id} value={id}>
                              {PUBLISHER_PLAN_LABELS[id]}
                            </option>
                          ))}
                        </select>
                        <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Saving…">
                          Save
                        </SubmitButton>
                      </form>
                    </td>
                    <td>
                      <form action={deleteBusiness.bind(null, business.id)}>
                        <SubmitButton className="btn btn-danger admin-btn-sm" pendingLabel="Deleting…">
                          Delete
                        </SubmitButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPaginationBar
            paramPrefix="businesses"
            currentPage={businessesCurrentPage}
            pageSize={businessesPageSize}
            totalItems={allBusinessesList.length}
            activeParams={activeParams}
          />
        </div>

        <div className="account-card">
          <h2>All Articles ({articles?.length ?? 0})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Author</th>
                  <th scope="col">Category</th>
                  <th scope="col">Status</th>
                  <th scope="col">Published</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {articlesPageItems.map((article) => {
                  const isPublished = (article.status ?? (article.approved ? "published" : "pending_review")) === "published";
                  return (
                  <tr key={article.id}>
                    <td>
                      {isPublished ? (
                        <a href={`/blog/${article.slug}`} target="_blank" rel="noopener noreferrer">
                          {article.title}
                        </a>
                      ) : (
                        <Link href={`/admin/articles/${article.id}`}>{article.title}</Link>
                      )}
                    </td>
                    <td>{article.profiles?.full_name ?? "—"}</td>
                    <td>{article.category}</td>
                    <td>{articleStatusLabel(article)}</td>
                    <td>
                      {new Date(article.created_at).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="admin-table-actions">
                      {isPublished ? (
                        <form action={unpublishArticle.bind(null, article.id)}>
                          <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Unpublishing…">
                            Unpublish
                          </SubmitButton>
                        </form>
                      ) : (
                        <form action={publishArticle.bind(null, article.id)}>
                          <SubmitButton className="btn btn-primary admin-btn-sm" pendingLabel="Publishing…">
                            Publish
                          </SubmitButton>
                        </form>
                      )}
                      <form action={toggleFeatureArticle.bind(null, article.id, !article.featured_on_homepage)}>
                        <SubmitButton className="btn btn-secondary admin-btn-sm" pendingLabel="Saving…">
                          {article.featured_on_homepage ? "Unfeature" : "Feature"}
                        </SubmitButton>
                      </form>
                      <form action={deleteArticle.bind(null, article.id)}>
                        <SubmitButton className="btn btn-danger admin-btn-sm" pendingLabel="Deleting…">
                          Delete
                        </SubmitButton>
                      </form>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <AdminPaginationBar
            paramPrefix="articles"
            currentPage={articlesCurrentPage}
            pageSize={articlesPageSize}
            totalItems={allArticles.length}
            activeParams={activeParams}
          />
        </div>
      </div>
    </section>
  );
}
