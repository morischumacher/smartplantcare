import type { Metadata } from "next";
import { Suspense } from "react";
import { RestorePlant } from "@/components/settings-forms";
import { SettingsHeader } from "@/components/settings-ui";
import { Empty } from "@/components/ui";
import { Loader } from "@/components/loader";
import { getArchivedPlants } from "@/lib/data";
import { date } from "@/lib/format";
import { PageTransition } from "@/components/page-transition";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/locale";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).pages.archive };
}

export default async function ArchivePage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl space-y-5">
        <SettingsHeader title={m.pages.archive}>{m.pages.archiveIntro}</SettingsHeader>
        <Suspense fallback={<Loader className="h-40" />}>
          <Archive />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function Archive() {
  const [archived, M, locale] = await Promise.all([getArchivedPlants(), getMessages(), getLocale()]);
  if (archived.length === 0) return <Empty>{M.pages.archiveEmpty}</Empty>;
  return (
    <ul className="card divide-y divide-stone-100 text-sm dark:divide-stone-800">
      {archived.map((p) => (
        <li key={p.id} className="flex items-center gap-3 p-4">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{p.name}</span>
            <span className="block text-xs text-stone-500">{fmt(M.pages.archivedOn, { date: date(p.archived_at!, locale) })}</span>
          </span>
          <RestorePlant id={p.id} />
        </li>
      ))}
    </ul>
  );
}
