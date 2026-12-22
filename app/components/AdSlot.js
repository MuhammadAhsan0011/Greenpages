"use client";

// One placement for the site's OWN banners (affiliate / sponsored / house) -
// completely separate from the Adsterra units, which are left as they are.
// Drop <AdSlot slot="blog-sidebar" /> anywhere; what it can show, on which
// devices, how it rotates and whether it is a static banner or a scrolling row
// is configured in /admin/ads/slots.
//
// It renders NOTHING until it knows there is an ad that fits: no empty box,
// no reserved gap, no broken image. A hidden <span> stays behind only so the
// available width can be measured. A placement that REPLACES existing content
// passes it as `fallback`: that content is what the server renders and what
// stays whenever there is no ad, so crawlers and no-JS visitors always get it.
//
// Placements high up on a page are given the ad list as `initial` by the
// server (see ServerAdSlot): the banner - or, for the scrolling row, its exact
// height - is then already in the HTML, so the page doesn't jump when it
// appears. Everything else is client-side on purpose: ad choice, rotation,
// device and width fitting and viewability tracking depend on the visitor's
// browser (the ad list comes from /api/ads, cached ~1 minute).

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { orderAds, slotShowCount, rotationWindow, selectTickerAds, tickerLayout, deviceBucket, adDisclosureLabel } from "@/lib/ads";

const CONFIG_TTL_MS = 60 * 1000;

// A placement with more eligible ads than boxes moves on to the next ones this
// often while the page stays open.
const ROTATE_EVERY_MS = 15 * 1000;

// Row height of the scrolling-row placement, by device. A banner is scaled down
// to fit (never enlarged past its own size), so a 300x300 square fills this
// height and a 728x90 leaderboard keeps its own 90.
const TICKER_ROW_HEIGHT = { desktop: 180, tablet: 150, mobile: 120 };

// Widest a full-width placement gets (the page container).
const CONTAINER_WIDTH = 1168;

let configCache = { at: 0, promise: null };

// Resolves to null when the list couldn't be fetched, so a placement that
// already has the server's copy can keep showing it.
function loadConfig() {
  if (!configCache.promise || Date.now() - configCache.at > CONFIG_TTL_MS) {
    configCache = {
      at: Date.now(),
      promise: fetch("/api/ads")
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null),
    };
  }
  return configCache.promise;
}

function readLastShown(slot) {
  try {
    return window.localStorage.getItem(`adlast:${slot}`);
  } catch {
    return null;
  }
}

function writeLastShown(slot, id) {
  try {
    window.localStorage.setItem(`adlast:${slot}`, id);
  } catch {
    // Storage unavailable (private window etc.) - rotation just won't dedupe.
  }
}

const NOTHING_YET = { mode: "static", ads: [], width: 0, device: "desktop", max: 1, rotates: false, resolved: false };

// A server-supplied list can only be used before the browser is known if the
// placement is switched on for every device.
function usableOnServer(config) {
  return Boolean(config && config.desktop && config.tablet && config.mobile && config.ads?.length);
}

// What the server renders from the list it was given: highest priority first,
// the same order the browser then keeps for that placement, so nothing swaps
// when the page wakes up.
function viewFromServer(config) {
  if (!usableOnServer(config) || config.mode === "ticker") return NOTHING_YET;
  const ordered = orderAds({ ...config, rotation: "off" }, { device: "desktop", availableWidth: CONTAINER_WIDTH });
  return {
    mode: "static",
    ads: ordered,
    width: CONTAINER_WIDTH,
    device: "desktop",
    max: slotShowCount(config, ordered.length),
    rotates: config.rotation !== "off",
    resolved: false,
  };
}

// An impression counts once the banner has been at least half on screen for a
// full second - not merely because the page loaded - and only once per ad per
// placement per browser session.
function useViewableImpression(ref, adId, slot) {
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return undefined;

    const sentKey = `adimp:${adId}:${slot}`;
    try {
      if (window.sessionStorage.getItem(sentKey)) return undefined;
    } catch {
      // Fall through - worst case it is counted again this session.
    }

    let timer = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (timer) return;
          timer = setTimeout(() => {
            try {
              window.sessionStorage.setItem(sentKey, "1");
            } catch {
              // ignore
            }
            fetch("/api/ads/impression", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: adId, slot }),
              keepalive: true,
            }).catch(() => {});
            observer.disconnect();
          }, 1000);
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0, 0.5] }
    );
    observer.observe(element);

    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [ref, adId, slot]);
}

function clickHref(ad, slot) {
  return `/ad/click/${ad.id}?s=${encodeURIComponent(slot)}`;
}

// A banner image, resized and converted by Next's image optimiser. If the
// optimiser can't fetch it (it times out on a slow link now and then) the
// original file is shown instead; only if that fails too is the ad dropped.
function AdImage({ ad, alt, width, height, sizes, priority = false, onFail }) {
  const [original, setOriginal] = useState(false);

  return (
    <Image
      src={ad.image}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      fetchPriority={priority ? "high" : undefined}
      unoptimized={original}
      draggable={false}
      onError={() => (original ? onFail(ad.id) : setOriginal(true))}
    />
  );
}

// `box` is the space the banner sits in. Normally that is the ad's own size; a
// server-supplied placement uses one box for all its ads (see steadyBox) so
// rotating between differently shaped ones never moves the page.
function AdItem({ ad, slot, onFail, fill = false, box = null, priority = false }) {
  const ref = useRef(null);
  useViewableImpression(ref, ad.id, slot);

  const width = box?.width ?? ad.width;
  const ratio = box?.ratio ?? ad.width / ad.height;
  const odd = box && Math.abs(ad.width / ad.height - ratio) > 0.02;
  const shown = Math.min(width, CONTAINER_WIDTH - 48);

  return (
    <div className="ad-slot-item" ref={ref}>
      <a
        href={clickHref(ad, slot)}
        target={ad.newTab ? "_blank" : undefined}
        rel="sponsored nofollow noopener noreferrer"
        className={`ad-slot-link${odd ? " ad-slot-link-odd" : ""}`}
        // Space is reserved from the saved dimensions before the image loads,
        // so a banner arriving never pushes the content around. --ad-cap lets
        // a box shared with another ad network limit the height.
        style={{
          maxWidth: fill ? undefined : `min(${width}px, calc(var(--ad-cap, 9999px) * ${ratio}))`,
          aspectRatio: box ? `${ratio}` : `${ad.width} / ${ad.height}`,
        }}
      >
        <AdImage
          ad={ad}
          alt={ad.name}
          width={ad.width}
          height={ad.height}
          sizes={fill ? "(max-width: 900px) 100vw, 360px" : `(max-width: ${shown + 48}px) 100vw, ${shown}px`}
          priority={priority}
          onFail={onFail}
        />
        <span className="ad-slot-label">{adDisclosureLabel(ad.adType)}</span>
      </a>
    </div>
  );
}

// The widest and the tallest shape among the ads taking turns in one box.
function steadyBox(ads) {
  return {
    width: Math.max(...ads.map((ad) => ad.width)),
    ratio: Math.min(...ads.map((ad) => ad.width / ad.height)),
  };
}

// One banner inside the scrolling row. `duplicate` marks the repeated copies
// that only make the loop seamless, so they are hidden from screen readers and
// keyboard focus.
function TickerItem({ item, slot, duplicate, onFail }) {
  const ref = useRef(null);
  useViewableImpression(ref, item.ad.id, slot);

  return (
    <a
      ref={ref}
      href={clickHref(item.ad, slot)}
      target={item.ad.newTab ? "_blank" : undefined}
      rel="sponsored nofollow noopener noreferrer"
      className="ad-ticker-item"
      style={{ width: item.width, height: item.height }}
      tabIndex={duplicate ? -1 : undefined}
      aria-hidden={duplicate ? "true" : undefined}
      aria-label={duplicate ? undefined : `${item.ad.name} (sponsored)`}
    >
      <AdImage ad={item.ad} alt={duplicate ? "" : item.ad.name} width={item.width} height={item.height} onFail={onFail} />
    </a>
  );
}

function TickerBand({ slot, children }) {
  return (
    <div className="ad-ticker-band" data-ad-placement={slot}>
      <div className="container">
        <span className="ad-slot-label">Sponsored</span>
        {children}
      </div>
    </div>
  );
}

// An empty row of exactly the height the scrolling row is about to have, per
// device, shown until the browser has picked the ads.
function TickerReserve({ slot, config }) {
  const rows = {};
  for (const device of ["mobile", "tablet", "desktop"]) {
    const { items } = tickerLayout(selectTickerAds(config, { device }), CONTAINER_WIDTH, { maxHeight: TICKER_ROW_HEIGHT[device] });
    rows[`--ad-row-${device}`] = `${Math.max(0, ...items.map((item) => item.height))}px`;
  }

  return (
    <TickerBand slot={slot}>
      <div className="ad-ticker ad-ticker-reserve" style={rows} />
    </TickerBand>
  );
}

// A looping row of banners. CSS does the movement (.ad-ticker-track), it
// pauses while the cursor is over it or something inside has focus, and with
// "reduce motion" on it becomes a plain row the visitor scrolls themselves.
function AdTicker({ ads, slot, width, height, onFail }) {
  const layout = tickerLayout(ads, width, { maxHeight: height });
  if (layout.items.length === 0) return null;

  const half = (isDuplicate) => (
    <div className="ad-ticker-half" aria-hidden={isDuplicate ? "true" : undefined} style={{ gap: layout.gap, paddingRight: layout.gap }}>
      {Array.from({ length: layout.repeats }).flatMap((_, repeat) =>
        layout.items.map((item) => (
          <TickerItem
            key={`${item.ad.id}-${repeat}`}
            item={item}
            slot={slot}
            duplicate={isDuplicate || repeat > 0}
            onFail={onFail}
          />
        ))
      )}
    </div>
  );

  return (
    <TickerBand slot={slot}>
      <div className="ad-ticker" role="region" aria-label="Advertisements">
        <div className="ad-ticker-track" style={{ animationDuration: `${layout.duration}s` }}>
          {half(false)}
          {half(true)}
        </div>
      </div>
    </TickerBand>
  );
}

// layout="grid" lays the ads out like the site's 3-column card grids (1-3 ads,
// each filling one card-sized cell) instead of stacking them centred.
// `priority` loads the banner straight away (use it only at the top of a page).
// `onResolved(hasAds)` reports whether a banner is on offer here (used by
// AdsterraAlternate to know whether there is anything to take turns with).
export default function AdSlot({ slot, contained = false, layout = "stack", className = "", fallback = null, initial = null, priority = false, onResolved }) {
  const anchorRef = useRef(null);
  const [view, setView] = useState(() => viewFromServer(initial));
  const [failed, setFailed] = useState({});
  const [tick, setTick] = useState(0);
  const hoveredRef = useRef(false);
  const initialRef = useRef(initial);
  initialRef.current = initial;

  useEffect(() => {
    let cancelled = false;

    async function choose() {
      const config = await loadConfig();
      const anchor = anchorRef.current;
      if (cancelled || !anchor) return;

      const viewport = window.innerWidth;
      // A full-width ("contained") placement can use the page container's
      // width; anything else (a sidebar) is limited by the column it sits in.
      const availableWidth = contained
        ? Math.min(viewport - 32, CONTAINER_WIDTH)
        : anchor.parentElement?.clientWidth || viewport;

      const served = initialRef.current;
      const slotConfig = config ? config.slots?.[slot] : served;
      const device = deviceBucket(viewport);

      if (slotConfig?.mode === "ticker") {
        setView({ ...NOTHING_YET, mode: "ticker", ads: selectTickerAds(slotConfig, { device }), width: availableWidth, device, resolved: true });
        return;
      }

      // A server-rendered placement keeps the server's order (rotation still
      // moves on from there); the others start somewhere new on each visit.
      const ordered = orderAds(served && slotConfig ? { ...slotConfig, rotation: "off" } : slotConfig, {
        device,
        availableWidth,
        lastShownId: served ? null : readLastShown(slot),
      });
      if (ordered.length > 0) writeLastShown(slot, ordered[0].id);
      setTick(0);
      setView({
        mode: "static",
        ads: ordered,
        width: availableWidth,
        device,
        max: slotShowCount(slotConfig, ordered.length),
        rotates: slotConfig?.rotation !== "off",
        resolved: true,
      });
    }

    choose();

    // Phone <-> tablet <-> desktop changes (rotation, window resize) can
    // change what fits, so choose again - but not on every pixel.
    let bucket = deviceBucket(window.innerWidth);
    function onResize() {
      const next = deviceBucket(window.innerWidth);
      if (next !== bucket) {
        bucket = next;
        choose();
      }
    }
    window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
    };
  }, [slot, contained]);

  const pool = view.ads.filter((ad) => !failed[ad.id]);

  // Step to the next ads every ROTATE_EVERY_MS - but only while the tab is in
  // view and the cursor is not over the placement (so a click never lands on a
  // banner that just swapped).
  const canRotate = view.mode === "static" && view.rotates && pool.length > view.max;
  useEffect(() => {
    if (!canRotate) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !hoveredRef.current) setTick((value) => value + 1);
    }, ROTATE_EVERY_MS);
    return () => clearInterval(timer);
  }, [canRotate]);

  const hasAds = view.mode === "static" && pool.length > 0;
  const onResolvedRef = useRef(onResolved);
  onResolvedRef.current = onResolved;
  useEffect(() => {
    onResolvedRef.current?.(hasAds);
  }, [hasAds]);

  const visible = view.mode === "static" ? rotationWindow(pool, view.max, tick) : pool;
  const onFail = (id) => setFailed((previous) => ({ ...previous, [id]: true }));
  const box = initial && view.max === 1 && pool.length > 0 ? steadyBox(pool) : null;

  let content = fallback;
  if (!view.resolved && usableOnServer(initial) && initial.mode === "ticker") {
    content = <TickerReserve slot={slot} config={initial} />;
  } else if (visible.length > 0 && view.mode === "ticker") {
    content = <AdTicker ads={visible} slot={slot} width={view.width} height={TICKER_ROW_HEIGHT[view.device]} onFail={onFail} />;
  } else if (visible.length > 0) {
    const grid = layout === "grid";
    content = (
      <div className={`${contained ? "container " : ""}ad-slot-wrap${grid ? " ad-slot-wrap-grid" : ""} ${className}`.trim()}>
        <aside className={grid ? "ad-slot ad-slot-grid grid grid-3" : "ad-slot"} aria-label="Advertisement"
          data-ad-placement={slot}
          onMouseEnter={() => { hoveredRef.current = true; }}
          onMouseLeave={() => { hoveredRef.current = false; }}
        >
          {visible.map((ad, index) => (
            <AdItem key={ad.id} ad={ad} slot={slot} onFail={onFail} fill={grid} box={box} priority={priority && index === 0} />
          ))}
        </aside>
      </div>
    );
  }

  return (
    <>
      <span hidden ref={anchorRef} data-ad-slot={slot} />
      {content}
    </>
  );
}
