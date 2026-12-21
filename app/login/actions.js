"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { safeNextPath } from "@/lib/site-url";
import { errorParam } from "@/lib/errorParam";

export async function login(formData) {
  const email = formData.get("email")?.toString().trim();
  const password = formData.get("password")?.toString();
  const next = formData.get("next")?.toString();
  // Only allow redirecting back to a relative path on this site, never an
  // absolute URL, to avoid an open-redirect via a crafted "next" value.
  const redirectTo = safeNextPath(next);

  if (!email || !password) {
    redirect(`/login?${errorParam("Email and password are required.")}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(`/login?${errorParam(error.message)}`);
  }

  revalidatePath("/", "layout");
  redirect(redirectTo);
}
