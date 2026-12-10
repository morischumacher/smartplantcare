import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { LiveRefresh } from "@/components/live-refresh";
import { Nav, NavFallback, TabBar } from "@/components/nav";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: { default: "Plant Care", template: "%s · Plant Care" },
  description: "Plant Care: Feuchte, Licht und Gießempfehlungen für deine Zimmerpflanzen",
  appleWebApp: { capable: true, title: "Plant Care", statusBarStyle: "default" },
};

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
  return (
    <html lang="de" data-mos-app="plantcare" className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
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
      </body>
    </html>
  );
}
