import Image from "next/image";
import Link from "next/link";
import PlanBadge from "./PlanBadge";

// Server Component — a photo-forward card used only by the homepage's
// "Featured Businesses" section (see FEATURED_CATEGORY_SLUGS / the
// directory's BusinessCard.js is the shared card used everywhere else and
// is intentionally left alone until the Directory pages get their own
// redesign pass).
export default function FeaturedBusinessCard({ business, rating }) {
  const avgRating = rating ? rating.total / rating.count : null;
  const photo = business.cover_image_url || business.logo_url;

  return (
    <article className="featured-business-card">
      <div className="featured-business-photo">
        {photo ? (
          <>
            <Image
              src={photo}
              alt=""
              aria-hidden="true"
              fill
              // Only a blurred backdrop, so a tiny copy is enough.
              sizes="64px"
              className="listing-gallery-bg"
              style={{ objectFit: "cover" }}
            />
            <Image
              src={photo}
              alt={`${business.name} cover photo`}
              fill
              sizes="(max-width: 700px) 100vw, 320px"
              style={{ objectFit: "contain" }}
            />
          </>
        ) : (
          <div className="featured-business-photo-placeholder" aria-hidden="true">
            🏢
          </div>
        )}
        <PlanBadge plan={business.plan} className="featured-business-badge" />
      </div>
      <div className="featured-business-body">
        <h3>
          <Link href={`/businesses/${business.slug}`}>{business.name}</Link>
        </h3>
        <p className="featured-business-meta">
          <span>{business.category}</span>
          {business.city && <span>· {business.city}</span>}
        </p>
        {avgRating !== null && (
          <p className="featured-business-rating">
            <span aria-hidden="true">★</span> {avgRating.toFixed(1)} ({rating.count})
          </p>
        )}
        <Link href={`/businesses/${business.slug}`} className="service-link">
          View Profile<span className="visually-hidden"> of {business.name}</span> →
        </Link>
      </div>
    </article>
  );
}
