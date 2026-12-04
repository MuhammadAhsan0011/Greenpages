// Permanent redirects (308, via Next's `permanent: true`) from the old flat
// category taxonomy to the new two-level one. Source of truth for why each
// mapping was chosen is docs/seo/category-migration-diff.md — do not
// add/remove an entry here without updating that file too.
const categoryRedirects = [
  // --- Directory categories (/businesses/category/...) ---
  { source: "/businesses/category/healthcare-medical", destination: "/businesses/category/health-medical" },
  { source: "/businesses/category/financial-insurance-services", destination: "/businesses/category/financial-services" },
  { source: "/businesses/category/seo", destination: "/businesses/category/technology-digital/digital-marketing-agencies" },
  { source: "/businesses/category/it-software-services", destination: "/businesses/category/technology-digital" },
  { source: "/businesses/category/freight-shipping-logistics", destination: "/businesses/category/transport-logistics" },
  { source: "/businesses/category/hospitality-tourism", destination: "/businesses/category/travel-hospitality" },
  { source: "/businesses/category/beauty-salons", destination: "/businesses/category/beauty-wellness/beauty-salons" },
  { source: "/businesses/category/web-development", destination: "/businesses/category/technology-digital/web-development" },
  { source: "/businesses/category/solar-renewable-energy", destination: "/businesses/category/real-estate-construction/solar-installation" },
  { source: "/businesses/category/textiles-garments", destination: "/businesses/category/industrial-manufacturing/textile-manufacturers" },
  { source: "/businesses/category/food-beverage", destination: "/businesses/category/food-dining" },
  { source: "/businesses/category/cosmetics-personal-care", destination: "/businesses/category/beauty-wellness" },
  { source: "/businesses/category/legal-services", destination: "/businesses/category/professional-services/lawyers-legal" },
  { source: "/businesses/category/real-estate", destination: "/businesses/category/real-estate-construction" },
  { source: "/businesses/category/content-marketing", destination: "/businesses/category/technology-digital/digital-marketing-agencies" },
  { source: "/businesses/category/manufacturing", destination: "/businesses/category/industrial-manufacturing" },
  { source: "/businesses/category/construction-real-estate", destination: "/businesses/category/real-estate-construction" },
  { source: "/businesses/category/industrial-machinery", destination: "/businesses/category/industrial-manufacturing/machinery-tools" },
  { source: "/businesses/category/packaging-printing", destination: "/businesses/category/industrial-manufacturing/plastic-packaging" },
  { source: "/businesses/category/chemicals-rubber-plastics", destination: "/businesses/category/industrial-manufacturing/chemicals-industrial" },
  { source: "/businesses/category/electrical-electronics", destination: "/businesses/category/shopping-retail/electronics-appliances" },
  { source: "/businesses/category/furniture-interior-design", destination: "/businesses/category/shopping-retail/furniture-stores" },
  { source: "/businesses/category/events-entertainment", destination: "/businesses/category/events-weddings" },
  { source: "/businesses/category/sports-fitness", destination: "/businesses/category/beauty-wellness/gyms-fitness" },
  { source: "/businesses/category/retail-e-commerce", destination: "/businesses/category/shopping-retail" },
  { source: "/businesses/category/fashion-apparel", destination: "/businesses/category/shopping-retail/clothing-boutiques" },
  { source: "/businesses/category/security-surveillance", destination: "/businesses/category/technology-digital/cctv-security" },
  // "Other" is retired outright — no equivalent exists in the new taxonomy,
  // and the 5 businesses that were in it get reassigned individually
  // (pending review, see category-migration-diff.md), not auto-mapped.
  { source: "/businesses/category/other", destination: "/businesses" },

  // --- Blog categories (/blog/category/...) ---
  { source: "/blog/category/seo", destination: "/blog/category/digital-marketing/seo" },
  { source: "/blog/category/web-development", destination: "/blog/category/digital-marketing/web-development" },
  { source: "/blog/category/content-marketing", destination: "/blog/category/digital-marketing/content-marketing" },
  { source: "/blog/category/services", destination: "/blog" },
  { source: "/blog/category/accounting", destination: "/blog/category/finance" },
  // The one post in "online" turned out to be about an Akhuwat loan
  // application - neither of the two options it was scoped to (e-commerce
  // vs. internet-and-networking) fit, so it's reassigned to finance's
  // "Loans & Credit" child instead. See docs/seo/category-migration-diff.md.
  { source: "/blog/category/online", destination: "/blog/category/finance/loans-and-credit" },
].map((entry) => ({ ...entry, permanent: true }));

// Retired static blog posts (removed from app/data/blog.js on 2026-09-26).
// Each points at the closest surviving page on the same topic so any links
// or rankings they earned carry over instead of hitting a 404.
const retiredPostRedirects = [
  { source: "/blog/seo-trends-2026", destination: "/blog/internal-linking-guide" },
  { source: "/blog/technical-seo-audit-guide", destination: "/blog/internal-linking-guide" },
  { source: "/blog/content-marketing-strategy-that-converts", destination: "/services/content-marketing" },
  { source: "/blog/website-speed-and-conversions", destination: "/blog/server-rendering-vs-client-rendering" },
].map((entry) => ({ ...entry, permanent: true }));

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [...categoryRedirects, ...retiredPostRedirects];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // HTTPS only. 30 days to start with; raise it once SSL renewals on
          // the host have proven reliable.
          { key: "Strict-Transport-Security", value: "max-age=2592000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // No other site may frame this one. (A script policy is left out on
          // purpose: it would break the ad networks.)
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
      {
        // Files in public/images are otherwise re-checked on every visit.
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }],
      },
    ];
  },
  reactStrictMode: true,
  webpack(config, { isServer }) {
    // Next always ships polyfills (Array.at, Object.hasOwn, ...) that every
    // browser since 2022 has built in. Leave them out of the browser bundle.
    if (!isServer) config.resolve.alias["../build/polyfills/polyfill-module"] = false;
    return config;
  },
  experimental: {
    serverActions: {
      // Next.js defaults Server Action request bodies to 1MB, which is too
      // small for real photo uploads (business logos, article cover/inline
      // images). Raised to match the 5MB limit already set on the
      // Supabase "uploads" storage bucket (see supabase/schema.sql).
      bodySizeLimit: "8mb",
    },
  },
  images: {
    // Enough widths that cards, ads and phones get a file close to the size
    // they show. Each width is generated once on the server and then cached;
    // uploads get unique file names, so a long cache is safe.
    deviceSizes: [384, 640, 750, 828, 1080, 1200, 1920],
    imageSizes: [64, 96, 192, 256],
    minimumCacheTTL: 2678400,
    qualities: [75],
    // This project's decorative illustrations are local SVG files, so SVG
    // support has to be explicitly enabled for next/image's optimizer.
    // The CSP below prevents any scripts embedded in an SVG from executing.
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        // User-uploaded business logos and article cover images, served
        // from this project's Supabase Storage bucket. Update the
        // hostname if you ever migrate to a different Supabase project.
        protocol: "https",
        hostname: "kjukxykigizrdcwsxjyc.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        // Cover images for the blog posts migrated out of app/data/blog.js,
        // served from this site's own /public/images/blog folder.
        protocol: "https",
        hostname: "www.greenpagespk.com",
        pathname: "/images/blog/**",
      },
    ],
  },
};

module.exports = nextConfig;
