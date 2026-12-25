import { type NextRequest, NextResponse } from "next/server";
import { callbackCode, MOS_FAILED, mosLoginEnabled, ownOrigin } from "@/lib/mos-login";
import { createClient } from "@/lib/supabase/server";
import { CANONICAL_HOST } from "@/proxy";

/** Rückkehr von der zentralen Anmeldung: Code gegen eine Sitzung tauschen. Ziel ist immer die eigene Startseite. */
export async function GET(request: NextRequest) {
  const home = ownOrigin(request.nextUrl, request.headers.get("host"), process.env.VERCEL_ENV, CANONICAL_HOST);
  const code = mosLoginEnabled() ? callbackCode(request.nextUrl) : null;
  if (code) {
    const { error } = await (await createClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/", home), 303);
  }
  return NextResponse.redirect(new URL(MOS_FAILED, home), 303);
}
