"use client";

// This MUST be a Client Component — toggling save state on click and
// showing immediate feedback needs an onClick handler + local state. Calls
// the saveJob/unsaveJob Server Actions directly (same "call a Server
// Action straight from client code" pattern already used by
// RichTextEditor.js's uploadInlineImage), rather than wrapping every click
// in its own <form>.

import { useState, useTransition } from "react";
import { saveJob, unsaveJob } from "../jobs/actions";

export default function SaveJobButton({ jobId, initialSaved, signedIn }) {
  const [saved, setSaved] = useState(initialSaved);
  const [isPending, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <a href="/login" className="btn btn-secondary">
        <svg viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>
        Save Job
      </a>
    );
  }

  function handleClick() {
    const next = !saved;
    setSaved(next);
    startTransition(async () => {
      if (next) {
        await saveJob(jobId);
      } else {
        await unsaveJob(jobId);
      }
    });
  }

  return (
    <button type="button" className="btn btn-secondary" onClick={handleClick} disabled={isPending}>
      <svg viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>
      {saved ? "Saved" : "Save Job"}
    </button>
  );
}
