import type { Metadata } from "next";
import { Suspense } from "react";
import { SpeciesBrowser } from "@/components/species-ui";
import { Loader } from "@/components/loader";
import { getSpeciesList } from "@/lib/data";
import { PageTransition } from "@/components/page-transition";
import { getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).pages.species };
}

export default async function SpeciesPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="space-y-5">
        <div>
          <h1>{m.pages.species}</h1>
          <p className="text-sm text-stone-500">
            {m.pages.speciesIntro}
          </p>
        </div>
        <Suspense fallback={<Loader className="h-96" />}>
          <List />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function List() {
  return <SpeciesBrowser species={await getSpeciesList()} />;
}
