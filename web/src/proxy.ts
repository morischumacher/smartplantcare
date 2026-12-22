import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { buildCsp, newNonce } from "@/lib/csp";
import { COOKIE_OPTIONS } from "@/lib/supabase/cookie-options";

// Refreshes the Supabase session cookie on every request, sends signed-out visitors to /login,
// and sets a per-request nonce CSP (Next adds the nonce to its own scripts when it finds it in the request).
// Kanonische Adresse (P16): Produktion unter *.vercel.app leitet mit 308 auf plantcare.momacher.com – mit Pfad und
// Query. Passkeys gelten nur dort (RP-ID). Vorschau-Deployments bleiben unter ihrer eigenen Adresse.
export const CANONICAL_HOST = "plantcare.momacher.com";

export function canonicalRedirect(host: string | null, vercelEnv: string | undefined, url: URL): URL | null {
  if (vercelEnv !== "production" || !host || !host.endsWith(".vercel.app")) return null;
  return new URL(`https://${CANONICAL_HOST}${url.pathname}${url.search}`);
}

export async function proxy(request: NextRequest) {
  const target = canonicalRedirect(request.headers.get("host"), process.env.VERCEL_ENV, request.nextUrl);
  if (target) return NextResponse.redirect(target, 308);
  const nonce = newNonce();
  const csp = buildCsp(nonce, process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NODE_ENV === "development");

  // Copies the request headers at call time, so cookies refreshed below reach the page as well.
  const next = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    const res = NextResponse.next({ request: { headers } });
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };
  const withCsp = (res: NextResponse) => {
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };

  let response = next();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: COOKIE_OPTIONS,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = next();
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const isLogin = request.nextUrl.pathname.startsWith("/login");
  // Weiterleitungen behalten die eben erneuerten Sitzungs-Cookies (sonst ginge das neue Refresh-Token verloren)
  const redirect = (path: string) => {
    const res = NextResponse.redirect(new URL(path, request.url));
    for (const c of response.cookies.getAll()) res.cookies.set(c);
    return withCsp(res);
  };
  if (!data?.claims && !isLogin) return redirect("/login");
  if (data?.claims && isLogin) return redirect("/");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|webp|wasm|woff2)$).*)"],
};
