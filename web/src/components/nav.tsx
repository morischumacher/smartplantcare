"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setLocale } from "@/app/locale-action";
import { useLocale, useMessages } from "@/lib/i18n/client";
import type { Messages } from "@/lib/i18n/messages";
import { signOut } from "@/app/actions";
import { NAV_BACK } from "@/components/page-transition";
import { ChevronIcon, DropIcon, MoreIcon, PlanIcon } from "@/components/icons";
import { Mark } from "@/components/mark";
import { RefreshButton } from "@/components/live-refresh";

// Rahmen: am Telefon Kopf oben und die drei Bereiche unten in Daumennähe (.pc-tabs, Versuch nur in Plant Care,
// Moritz 2026-12-29); ab 1024 px dieselben Teile als Seitenleiste links (momacher.css, .m-app > .m-side).

const links = (m: Messages) => [
  { href: "/", label: m.nav.today, Icon: DropIcon },
  { href: "/rooms", label: m.nav.home, Icon: PlanIcon },
  { href: "/settings", label: m.nav.more, Icon: MoreIcon },
];

/** The area a page belongs to. */
const areaOf = (path: string) => (path === "/" ? "/" : /^\/(plants|rooms)/.test(path) ? "/rooms" : "/settings");

type Back = { href: string; label: string };

// Wohin der Zurück-Link einer Unterseite führt (am Telefon anstelle von Zeichen und Name, F11): zu Pflanzen und
// Räumen kommt man von Heute oder von Zuhause, zurück geht es dorthin, wo man herkam.
function backLink(path: string, from: string, m: Messages): Back | null {
  const parts = path.split("/").filter(Boolean);
  if (parts.length < 2 && parts[0] !== "species") return null;
  if (parts[0] === "plants" && parts.length === 3) return { href: `/plants/${parts[1]}`, label: m.nav.plant };
  if (parts[0] === "plants" || parts[0] === "rooms") return from === "/" ? { href: "/", label: m.nav.today } : { href: "/rooms", label: m.nav.home };
  if (parts[0] === "species" && parts.length === 2) return { href: "/species", label: m.nav.species };
  return { href: "/settings", label: m.nav.more };
}

/** Sprachwahl DE/EN: Wahl im Cookie, gleiche Seite neu geladen (F34). */
export function LanguageSwitch({ full = false }: { full?: boolean }) {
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
      className={full ? "btn-ghost" : "pc-head-action m-label"}
    >
      {full ? (other === "en" ? "English" : "Deutsch") : other}
      {!full && <span className="sr-only"> – {other === "en" ? "English" : "Deutsch"}</span>}
    </button>
  );
}

function Brand({ back }: { back: Back | null }) {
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
  const [from, setFrom] = useState("/");
  if ((path === "/" || path === "/rooms") && from !== path) setFrom(path);
  const back = backLink(path, from, m);
  const area = areaOf(path);
  return (
    <>
      <div className="m-head">
        <Brand back={back} />
        <div className="m-head__meta pc-head-actions">
          {!signedOut && <RefreshButton />}
          {signedOut && <LanguageSwitch />}
        </div>
      </div>
      {!signedOut && (
        <>
          <nav className="m-nav pc-tabs" aria-label={m.nav.main}>
            {links(m).map(({ href, label, Icon }) => (
              <Link key={href} href={href} aria-current={area === href ? "page" : undefined}>
                <Icon className="size-6 shrink-0" />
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
