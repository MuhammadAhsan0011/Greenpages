"use client";

// This MUST be a Client Component — the Web Share API / clipboard access
// it uses only exist in the browser.

import { useState } from "react";

export default function ShareButton({ title, className = "btn btn-secondary btn-sm" }) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // User cancelled the share sheet — nothing to do.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access denied — silently no-op rather than error out.
    }
  }

  return (
    <button type="button" className={className} onClick={handleShare}>
      <svg viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true"><circle cx="6" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.8"/><circle cx="17.5" cy="6" r="2.4" stroke="currentColor" strokeWidth="1.8"/><circle cx="17.5" cy="18" r="2.4" stroke="currentColor" strokeWidth="1.8"/><path d="m8.1 10.9 7.3-3.7M8.1 13.1l7.3 3.7" stroke="currentColor" strokeWidth="1.8"/></svg>
      {copied ? "Link Copied!" : "Share"}
    </button>
  );
}
