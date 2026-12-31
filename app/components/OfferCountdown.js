"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { OFFER_ENDS_AT } from "../data/plans";

function parts(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

// Live countdown to the end of the limited-time offer. Renders nothing until
// mounted (the time left depends on the visitor's clock), and nothing once the
// offer date has passed.
export default function OfferCountdown() {
  const [left, setLeft] = useState(null);
  const router = useRouter();

  useEffect(() => {
    const end = new Date(OFFER_ENDS_AT).getTime();
    let ended = false;
    const tick = () => {
      const remaining = end - Date.now();
      setLeft(remaining);
      // The moment the offer ends, reload the server-rendered prices so a
      // visitor who is sitting on the page sees the regular prices at once.
      if (remaining <= 0 && !ended) {
        ended = true;
        router.refresh();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [router]);

  if (left === null || left <= 0) return null;
  const { days, hours, minutes, seconds } = parts(left);
  const pad = (n) => String(n).padStart(2, "0");

  return (
    <p className="offer-countdown" role="timer" aria-label="Time left on this offer">
      <span className="offer-countdown-label">Offer ends 31 Dec</span>
      <span className="offer-countdown-time">
        <b>{days}</b>d <b>{pad(hours)}</b>h <b>{pad(minutes)}</b>m <b>{pad(seconds)}</b>s
      </span>
    </p>
  );
}
