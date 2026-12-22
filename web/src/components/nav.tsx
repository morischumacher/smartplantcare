"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/app/locale-action";
import { useLocale, useMessages } from "@/lib/i18n/client";
import type { Messages } from "@/lib/i18n/messages";
import { signOut } from "@/app/actions";
import { NAV_BACK } from "@/components/page-transition";
import { ChevronIcon } from "@/components/icons";
import { Mark } from "@/components/mark";
import { RefreshButton } from "@/components/live-refresh";

// Rahmen nach Skill momacher-design §6b: am Telefon Kopf (Zeichen, Name, Aktionen) + Reiter darunter;
// ab 1024 px dieselben Teile als Seitenleiste links (momacher.css, .m-app > .m-side).

const links = (m: Messages) => [
  { href: "/", label: m.nav.plants },
  { href: "/species", label: m.nav.species },
  { href: "/settings", label: m.nav.settings },
];

// Wohin der Zurück-Link einer Unterseite führt (am Telefon anstelle von Zeichen und Name, F11).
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
      className="pc-head-action m-label"
    >
      {other}
      <span className="sr-only"> – {other === "en" ? "English" : "Deutsch"}</span>
    </button>
  );
}

const isActive = (path: string, href: string) => (href === "/" ? path === "/" || path.startsWith("/plants") || path.startsWith("/rooms") : path.startsWith(href));

function Brand({ back }: { back: { href: string; label: string } | null }) {
  return (
    <>
      {back && (
        <Link href={back.href} transitionTypes={NAV_BACK} className="pc-back">
          <ChevronIcon className="size-5 rotate-180" aria-hidden="true" /> {back.label}
        </Link>
      )}
      <Link href="/" className={`pc-brand ${back ? "pc-brand--wide" : ""}`}>
        <Mark size="s" />
        <span className="m-head__name">Plant Care</span>
      </Link>
    </>
  );
}

/** Solange die pfadabhängige Navigation nachlädt. */
export function NavFallback() {
  return (
    <div className="m-head">
      <Brand back={null} />
    </div>
  );
}

export function Nav() {
  const path = usePathname();
  const m = useMessages();
  const signedOut = path === "/login";
  const back = backLink(path, m);
  return (
    <>
      <div className="m-head">
        <Brand back={back} />
        <div className="m-head__meta pc-head-actions">
          {!signedOut && <RefreshButton />}
          <LanguageSwitch />
        </div>
      </div>
      {!signedOut && (
        <>
          <nav className="m-nav" aria-label={m.nav.main}>
            {links(m).map(({ href, label }) => (
              <Link key={href} href={href} aria-current={isActive(path, href) ? "page" : undefined}>
                {label}
              </Link>
            ))}
          </nav>
          <nav className="m-side__more" aria-label={m.nav.account}>
            <form action={signOut}>
              <button className="pc-side-link">{m.nav.signOut}</button>
            </form>
          </nav>
        </>
      )}
    </>
  );
}
