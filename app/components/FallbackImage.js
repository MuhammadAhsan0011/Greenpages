"use client";

// next/image through the optimiser (a small resized copy, cached on our server,
// so the original isn't downloaded from Supabase for every visitor). The
// optimiser occasionally times out fetching a file; the original is shown then.
import Image from "next/image";
import { useState } from "react";

export default function FallbackImage({ alt, ...props }) {
  const [original, setOriginal] = useState(false);
  return <Image {...props} alt={alt} unoptimized={original} onError={() => setOriginal(true)} />;
}
