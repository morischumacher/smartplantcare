import type { Metadata } from "next";
import { Suspense } from "react";
import { WateringDaysForm } from "@/components/settings-forms";
import { SettingsHeader } from "@/components/settings-ui";
import { Loader } from "@/components/loader";
import { getCareSettings } from "@/lib/data";
import { PageTransition } from "@/components/page-transition";
import { getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).daysPage.title };
}

export default async function WateringDaysPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl space-y-5">
        <SettingsHeader title={m.daysPage.title}>
          {m.daysPage.intro}
        </SettingsHeader>
        <Suspense fallback={<Loader className="h-32" />}>
          <Form />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function Form() {
  const care = await getCareSettings();
  return (
    <div className="card p-4">
      {care ? <WateringDaysForm days={care.watering_days} /> : <p className="text-sm text-stone-500">{(await getMessages()).pages.notifyPending}</p>}
    </div>
  );
}
