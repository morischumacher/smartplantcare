import Link from "next/link";
import { ChevronIcon } from "@/components/icons";
import { getMessages } from "@/lib/i18n/server";
import { NAV_BACK, NAV_FORWARD } from "@/components/page-transition";

// Building blocks of the settings pages: an iOS-style menu of rows, and the heading of a sub-page.

export function SettingsRow({ href, title, detail, warn, icon }: { href: string; title: string; detail: string; warn?: boolean; icon: React.ReactNode }) {
  return (
    <Link href={href} transitionTypes={NAV_FORWARD} className="row flex min-h-14 items-center gap-4 py-3 active:bg-band">
      <span className="shrink-0 text-ink">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className={`block truncate text-sm ${warn ? "font-semibold text-ink" : "text-ink-2"}`}>{detail}</span>
      </span>
      <ChevronIcon className="size-4 shrink-0 text-ink-2" />
    </Link>
  );
}

export async function SettingsHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const m = await getMessages();
  return (
    <div className="space-y-2">
      <p className="hidden text-sm text-ink-2 sm:block">
        <Link href="/settings" transitionTypes={NAV_BACK} className="hover:underline">{m.nav.settings}</Link>
      </p>
      <h1>{title}</h1>
      {children && <p className="m-sub">{children}</p>}
    </div>
  );
}
