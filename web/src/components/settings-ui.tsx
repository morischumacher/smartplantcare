import Link from "next/link";
import { getMessages } from "@/lib/i18n/server";
import { NAV_BACK, NAV_FORWARD } from "@/components/page-transition";

// Building blocks of the settings pages: rows with their state, and the heading of a sub-page.

/** A line of a list: what it is on the left, how things stand on the right. */
export function StateRow({ href, title, state = "", warn }: { href: string; title: string; state?: string; warn?: boolean }) {
  return (
    <li>
      <Link href={href} transitionTypes={NAV_FORWARD} className="pc-line">
        <span className="pc-line__name">{title}</span>
        <span className={`pc-line__state ${warn ? "pc-line__state--warn" : ""}`}>{state}</span>
        <span aria-hidden="true">›</span>
      </Link>
    </li>
  );
}

export async function SettingsHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const m = await getMessages();
  return (
    <div className="space-y-2">
      <p className="hidden text-sm text-ink-2 sm:block">
        <Link href="/settings" transitionTypes={NAV_BACK} className="hover:underline">{m.nav.more}</Link>
      </p>
      <h1>{title}</h1>
      {children && <p className="m-sub">{children}</p>}
    </div>
  );
}
