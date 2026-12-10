import type { Metadata } from "next";
import { Suspense } from "react";
import { DeleteVacation, SitterList, VacationForm } from "@/components/settings-forms";
import { SettingsHeader } from "@/components/settings-ui";
import { Loader } from "@/components/loader";
import { getSummary, getVacations } from "@/lib/data";
import { date } from "@/lib/format";
import { sitterText } from "@/lib/sitter";
import { PageTransition } from "@/components/page-transition";
import { getLocale, getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).pages.vacation };
}

export default async function VacationPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl space-y-5">
        <SettingsHeader title={m.pages.vacation}>
          {m.pages.vacationIntro}
        </SettingsHeader>
        <Suspense fallback={<Loader className="h-64" />}>
          <Vacation />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function Vacation() {
  const [vacations, summary, locale] = await Promise.all([getVacations(), getSummary(), getLocale()]);
  const next = vacations[0];
  return (
    <>
      <section className="card space-y-4 p-4">
        {vacations.length > 0 && (
          <ul className="divide-y divide-stone-100 text-sm dark:divide-stone-800">
            {vacations.map((v) => (
              <li key={v.id} className="flex items-center gap-3 py-2">
                <span className="font-medium">{date(v.starts_on, locale)} – {date(v.ends_on, locale)}</span>
                {v.notes && <span className="truncate text-stone-500">{v.notes}</span>}
                <span className="ml-auto"><DeleteVacation id={v.id} /></span>
              </li>
            ))}
          </ul>
        )}
        <VacationForm />
      </section>
      {summary.rooms.some((r) => r.plants.length > 0) && (
        <SitterList text={sitterText(summary.rooms, next ? `${date(next.starts_on, locale)} – ${date(next.ends_on, locale)}` : undefined, locale)} />
      )}
    </>
  );
}
