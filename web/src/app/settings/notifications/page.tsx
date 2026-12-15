import type { Metadata } from "next";
import { Suspense } from "react";
import { NotifyForm } from "@/components/settings-forms";
import { SettingsHeader } from "@/components/settings-ui";
import { Loader } from "@/components/loader";
import { getNotifySettings } from "@/lib/data";
import { PageTransition } from "@/components/page-transition";
import { getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).pages.notifications };
}

export default async function NotificationsPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl space-y-5">
        <SettingsHeader title={m.pages.notifications}>
          {m.pages.notifyIntro}
        </SettingsHeader>
        <ol className="card list-inside list-decimal space-y-1.5 p-4 text-sm marker:font-medium marker:text-emerald-700">
          <li>{m.pages.notifyStep1}</li>
          <li>{m.pages.notifyStep2}</li>
          <li>{m.pages.notifyStep3}</li>
          <li>{m.pages.notifyStep4}</li>
        </ol>
        <Suspense fallback={<Loader className="h-40" />}>
          <Form />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function Form() {
  const notify = await getNotifySettings();
  return (
    <div className="card p-4">
      {notify ? <NotifyForm settings={notify} /> : <p className="text-sm text-stone-500">{(await getMessages()).pages.notifyPending}</p>}
    </div>
  );
}
