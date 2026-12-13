"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/app/locale-action";
import { useLocale, useMessages } from "@/lib/i18n/client";
import type { Messages } from "@/lib/i18n/messages";
import { signOut } from "@/app/actions";
import { NAV_BACK } from "@/components/page-transition";
import { BookIcon, ChevronIcon, GearIcon, HomeIcon } from "@/components/icons";
import { Mark } from "@/components/mark";
import { RefreshButton } from "@/components/live-refresh";

// Top bar on every size; on phones the sections move into a tab bar at the bottom (thumb reach,
// like a native app), on larger screens they sit in the top bar.

const links = (m: Messages) => [
  { href: "/", label: m.nav.plants, Icon: HomeIcon },
  { href: "/species", label: m.nav.species, Icon: BookIcon },
  { href: "/settings", label: m.nav.settings, Icon: GearIcon },
];

// Where the back button of a sub-page leads (phones show it in place of the logo, like an iOS nav bar).
function backLink(path: string, m: Messages): { href: string; label: string } | null {
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "plants" && parts.length === 3) return { href: `/plants/${parts[1]}`, label: m.nav.plant };
  if (parts[0] === "plants" || parts[0] === "rooms") return { href: "/", label: m.nav.plants };
  if (parts[0] === "species" && parts.length === 2) return { href: "/species", label: m.nav.species };
  if (parts[0] === "settings" && parts.length === 2) return { href: "/settings", label: m.nav.settings };
  return null;
}

/** Sprachwahl DE/EN: Wahl im Cookie, gleiche Seite neu geladen (F34). */
function LanguageSwitch() {
  const locale = useLocale();
  const m = useMessages();
  const router = useRouter();
  const [pending, start] = useTransition();
  const other = locale === "de" ? "en" : "de";
  return (
    <button
      type="button"
      disabled={pending}
      lang={other}
      title={m.nav.language}
      onClick={() => start(async () => {
        await setLocale(other);
        router.refresh();
      })}
      className="tap pressable rounded-full px-3 py-1.5 font-medium text-stone-500 uppercase hover:bg-stone-200/60 dark:hover:bg-stone-800"
    >
      {other}
      <span className="sr-only"> – {other === "en" ? "English" : "Deutsch"}</span>
    </button>
  );
}

function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} transitionTypes={NAV_BACK} className="row -ml-2 flex items-center gap-0.5 rounded-full py-1.5 pr-3 pl-1 text-base text-emerald-700 active:opacity-50 sm:hidden dark:text-emerald-400">
      <ChevronIcon className="size-5 rotate-180" /> {label}
    </Link>
  );
}

const isActive = (path: string, href: string) => (href === "/" ? path === "/" || path.startsWith("/plants") || path.startsWith("/rooms") : path.startsWith(href));

function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`mr-4 flex items-center gap-2 ${className}`}>
      <Mark size={32} />
      <span className="font-display text-lg font-medium tracking-tight">Plant Care</span>
    </Link>
  );
}

/** Shown while the path-dependent nav streams in. */
export function NavFallback() {
  return (
    <nav className="mx-auto flex h-14 max-w-5xl items-center px-4">
      <Logo />
    </nav>
  );
}

export function Nav() {
  const path = usePathname();
  const m = useMessages();
  const signedOut = path === "/login";
  const back = backLink(path, m);
  return (
    <nav className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-4 text-sm">
      {back && <BackLink {...back} />}
      <Logo className={back ? "hidden sm:flex" : ""} />
      {!signedOut && (
        <>
          <div className="hidden items-center gap-1 sm:flex">
            {links(m).map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(path, href) ? "page" : undefined}
                className={`pressable rounded-full px-3 py-1.5 hover:bg-stone-200/60 dark:hover:bg-stone-800 ${isActive(path, href) ? "bg-stone-200/70 font-medium dark:bg-stone-800" : "text-stone-600 dark:text-stone-400"}`}
              >
                {label}
              </Link>
            ))}
          </div>
          <div className="ml-auto">
            <RefreshButton />
          </div>
          <form action={signOut} className="hidden sm:block">
            <button className="tap pressable rounded-full px-3 py-1.5 text-stone-500 hover:bg-stone-200/60 dark:hover:bg-stone-800">{m.nav.signOut}</button>
          </form>
        </>
      )}
      <div className={signedOut ? "ml-auto" : ""}>
        <LanguageSwitch />
      </div>
    </nav>
  );
}

/** Rendered outside the header: its backdrop filter would make `fixed` relative to the header. */
export function TabBar() {
  const path = usePathname();
  const m = useMessages();
  if (path === "/login") return null;
  return (
    <nav
      aria-label={m.nav.main}
      className="bar-material fixed inset-x-0 bottom-0 z-40 border-t border-stone-200/80 sm:hidden dark:border-stone-800"
      style={{ paddingBottom: "env(safe-area-inset-bottom)", viewTransitionName: "tab-bar" }}
    >
      <div className="grid grid-cols-3">
        {links(m).map(({ href, label, Icon }) => {
          const active = isActive(path, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`group row flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium tracking-[0.01em] active:opacity-60 ${active ? "text-emerald-700 dark:text-emerald-400" : "text-stone-500"}`}
            >
              <Icon className="size-6 transition-transform duration-200 ease-(--ease-fluid) group-active:scale-90 group-active:duration-0 motion-reduce:group-active:scale-100" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
