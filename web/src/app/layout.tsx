import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { LiveRefresh } from "@/components/live-refresh";
import { I18nProvider } from "@/lib/i18n/client";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { Nav, NavFallback, TabBar } from "@/components/nav";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["opsz"] });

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
    { media: "(prefers-color-scheme: light)", color: "#f7f6f1" },
    { media: "(prefers-color-scheme: dark)", color: "#141411" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Liest die Anfrage: macht jede Seite dynamisch, damit Next den CSP-Nonce aus dem Proxy an seine Skripte hängt.
  await headers();
  const locale = await getLocale();
  return (
    <html lang={locale} data-mos-app="plantcare" className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <I18nProvider locale={locale}>
        <header
          className="bar-material scroll-edge sticky top-0 z-30 border-b border-stone-200/70 dark:border-stone-800/70"
          style={{ paddingTop: "env(safe-area-inset-top)", viewTransitionName: "site-header" }}
        >
          <Suspense fallback={<NavFallback />}>
            <Nav />
          </Suspense>
        </header>
        <main className="pb-tabbar mx-auto w-full max-w-5xl flex-1 px-4 pt-6" style={{ paddingLeft: "max(1rem, env(safe-area-inset-left))", paddingRight: "max(1rem, env(safe-area-inset-right))" }}>{children}</main>
        <Suspense>
          <TabBar />
        </Suspense>
        <Suspense>
          <LiveRefresh />
        </Suspense>
        </I18nProvider>
      </body>
    </html>
  );
}
