import Script from "next/script";
import "./globals.css";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ReturnVisitorReviewPopup from "./components/ReturnVisitorReviewPopup";
import AdsterraBanner from "./components/AdsterraBanner";
import AdsterraAlternate from "./components/AdsterraAlternate";
import { ADSTERRA_ENABLED } from "@/lib/adsterra";
import ServerAdSlot from "./components/ServerAdSlot";
import { getAdSlotConfig } from "@/lib/adsServer";
import { SITE_URL } from "@/lib/site";

const GA_MEASUREMENT_ID = "G-E22PSF8FHE";
const ADSENSE_CLIENT = "ca-pub-3259059838058421";

const siteUrl = SITE_URL;
const siteName = "Green Pages";
const siteDescription =
  "Green Pages is a full-service digital marketing agency helping businesses grow through SEO, web development, and content marketing.";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${siteName} | Digital Marketing Agency`,
    template: "%s | Green Pages",
  },
  description: siteDescription,
  keywords: [
    "digital marketing agency",
    "SEO services",
    "web development agency",
    "content marketing",
    "Green Pages",
  ],
  authors: [{ name: "Green Pages" }],
  creator: "Green Pages",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: siteName,
    title: `${siteName} | Digital Marketing Agency`,
    description: siteDescription,
    images: [
      {
        url: "/images/og-image.svg",
        width: 1200,
        height: 630,
        alt: "Green Pages - Digital Marketing Agency",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteName} | Digital Marketing Agency`,
    description: siteDescription,
    images: ["/images/og-image.svg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  verification: {
    google: [
      "6VCBUlR_v8_pEeVxFlFwLly51ldq7-LHKxwOve1bSZQ",
      "eLyflD3ZyFvDB0jjD2YYNOGdOpSqQizd-XkmcSqBJvQ",
    ],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

// JSON-LD structured data describing Green Pages as an organization. Placed
// in the root layout so it's present (and consistent) on every page.
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Green Pages",
  url: siteUrl,
  logo: `${siteUrl}/images/og-image.svg`,
  description: siteDescription,
  email: "greenpages.pk.com@gmail.com",
  telephone: "+92 303 2672509",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Karachi",
    addressCountry: "PK",
  },
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer service",
    email: "greenpages.pk.com@gmail.com",
    telephone: "+92 303 2672509",
  },
  sameAs: [
    "https://www.facebook.com/greenpages.pk",
    "https://www.instagram.com/greenpages.pk",
    "https://www.linkedin.com/company/green-pages-pk/",
  ],
};

// Pages that don't set their own interval are refreshed this often, so the ads
// written into their HTML (see ServerAdSlot) don't go stale.
export const revalidate = 300;

export default async function RootLayout({ children }) {
  const belowNavAds = await getAdSlotConfig("below-nav");

  return (
    // suppressHydrationWarning: browser extensions (e.g. QuillBot, Grammarly)
    // inject attributes onto <html> before React hydrates, causing a false
    // mismatch warning that has nothing to do with app code.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Impact (impact.com) site ownership verification - Impact reads the
            non-standard "value" attribute, so this isn't done via metadata. */}
        <meta name="impact-site-verification" value="44df73c2-5abe-4ed2-a19c-8f35e1ba3863" />
        <meta name="impact-site-verification" value="ebc0401f-309c-43da-bd81-b04703f80bf5" />
        {/* Names the AdSense account in the HTML itself; the ad script is
            added after the page has loaded (see "adsense" below). */}
        <meta name="google-adsense-account" content={ADSENSE_CLIENT} />
        {/* Adsterra Social Bar — sitewide overlay unit, no content placement
            needed (unlike the Native Banner/iframe banner units below it in
            the Adsterra dashboard, which render into a specific container
            element wherever that's placed in the page). */}
        {ADSTERRA_ENABLED && (
          <script
            async
            data-cfasync="false"
            src="https://bicea.org/14/995236a502054aa1860745841e5c2365"
          />
        )}
      </head>
      <body>
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        {/* Google AdSense, added once the page has loaded. Injected by hand
            because AdSense rejects the extra attribute next/script adds. */}
        <Script id="adsense" strategy="lazyOnload">
          {`
            var s = document.createElement('script');
            s.async = true;
            s.crossOrigin = 'anonymous';
            s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}';
            document.head.appendChild(s);
          `}
        </Script>
        {/* Google Analytics — loaded once the page itself has finished, so its
            script doesn't compete with the content. */}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="lazyOnload"
        />
        <Script id="google-analytics" strategy="lazyOnload">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
          `}
        </Script>
        <ServerAdSlot slot="header" contained priority />
        <Navbar />
        {ADSTERRA_ENABLED ? (
          <AdsterraAlternate slot="below-nav" className="ad-top-banner" initial={belowNavAds}>
            <AdsterraBanner
              adKey="0a101d92828b53ade8b6cf3deab8495c"
              width={728}
              height={90}
              className="ad-banner-desktop"
            />
            <AdsterraBanner
              adKey="084bca52f51a263bcc66a574fc4cb7ac"
              width={320}
              height={50}
              className="ad-banner-mobile"
            />
          </AdsterraAlternate>
        ) : (
          <ServerAdSlot slot="below-nav" contained />
        )}
        <main>{children}</main>
        {!ADSTERRA_ENABLED && <ServerAdSlot slot="above-footer" contained />}
        <Footer />
        <ReturnVisitorReviewPopup />
      </body>
    </html>
  );
}
