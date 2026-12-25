import { type NextRequest, NextResponse } from "next/server";
import { MOS_FAILED, MOS_PROVIDER, mosLoginEnabled, ownOrigin } from "@/lib/mos-login";
import { createClient } from "@/lib/supabase/server";
import { CANONICAL_HOST } from "@/proxy";

/** Schickt den Browser über Supabase zur zentralen Anmeldung. Supabase merkt sich den PKCE-Wert im Cookie. */
export async function GET(request: NextRequest) {
  const home = ownOrigin(request.nextUrl, request.headers.get("host"), process.env.VERCEL_ENV, CANONICAL_HOST);
  if (!mosLoginEnabled()) return NextResponse.redirect(new URL("/login", home), 303);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: MOS_PROVIDER,
    options: { redirectTo: new URL("/login/callback", home).href, skipBrowserRedirect: true },
  });
  return NextResponse.redirect(error || !data.url ? new URL(MOS_FAILED, home) : data.url, 303);
}
