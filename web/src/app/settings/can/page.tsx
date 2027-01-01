import type { Metadata } from "next";
import { Suspense } from "react";
import { CanForm } from "@/components/can-form";
import { Loader } from "@/components/loader";
import { PageTransition } from "@/components/page-transition";
import { SettingsHeader } from "@/components/settings-ui";
import { getCareSettings } from "@/lib/data";
import { getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).canPage.title };
}

export default async function CanPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="max-w-2xl space-y-5">
        <SettingsHeader title={m.canPage.title}>{m.canPage.intro}</SettingsHeader>
        <Suspense fallback={<Loader className="h-40" />}>
          <Form />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function Form() {
  return <CanForm canMl={(await getCareSettings())?.can_ml ?? null} />;
}
