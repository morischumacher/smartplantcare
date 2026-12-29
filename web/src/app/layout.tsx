import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { Outbox } from "@/components/outbox";
import { LiveRefresh } from "@/components/live-refresh";
import { I18nProvider } from "@/lib/i18n/client";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { Nav, NavFallback } from "@/components/nav";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const m = await getMessages();
  return {
    title: { default: m.app.name, template: `%s · ${m.app.name}` },
    description: `${m.app.name}: ${m.app.description}`,
    appleWebApp: { capable: true, title: m.app.name, statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbf9" }, // look-ok: Farbe der Browserleiste = --m-paper (Meta-Tag kennt keine Variablen)
    { media: "(prefers-color-scheme: dark)", color: "#121212" }, // look-ok: Farbe der Browserleiste = --m-paper dunkel
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Liest die Anfrage: macht jede Seite dynamisch, damit Next den CSP-Nonce aus dem Proxy an seine Skripte hängt.
  await headers();
  const locale = await getLocale();
  return (
    <html lang={locale} data-mos-app="plantcare">
      <body className="m-page m-app" data-m-tone="luftig">
        <I18nProvider locale={locale}>
          <header className="m-side pc-side" style={{ viewTransitionName: "site-header" }}>
            <Suspense fallback={<NavFallback />}>
              <Nav />
            </Suspense>
          </header>
          <main className="m-main pc-main">
            {children}
            {/* below the page: it must not push the list down while someone is tapping */}
            <Suspense>
              <Outbox />
            </Suspense>
            <footer className="pc-foot">
              <span className="m-wordmark">momacher<span className="m-dot" aria-hidden="true" /></span>
            </footer>
          </main>
          <Suspense>
            <LiveRefresh />
          </Suspense>
        </I18nProvider>
      </body>
    </html>
  );
}
