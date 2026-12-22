import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ImageCredit, SpeciesForm, SpeciesImage } from "@/components/species-ui";
import { Loader } from "@/components/loader";
import { getSpecies } from "@/lib/data";
import { isUuid, num } from "@/lib/format";
import { PageTransition } from "@/components/page-transition";
import { SoilLabel } from "@/components/labels";
import { fmt } from "@/lib/i18n/locale";
import { getLocale, getMessages } from "@/lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/species/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = isUuid(id) ? await getSpecies(id) : null;
  return { title: p?.common_name_de ?? (await getMessages()).speciesUi.species };
}

export default function SpeciesDetailPage({ params }: PageProps<"/species/[id]">) {
  return (
    <PageTransition>
      <Suspense fallback={<Loader className="h-[30rem]" />}>
        <Detail params={params} />
      </Suspense>
    </PageTransition>
  );
}

async function Detail({ params }: Pick<PageProps<"/species/[id]">, "params">) {
  const [M, locale] = await Promise.all([getMessages(), getLocale()]);
  const t = M.speciesPage;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const s = await getSpecies(id);
  if (!s) notFound();
  const range = (a: number | null, b: number | null, unit: string) => (a === null && b === null ? "–" : `${num(a, 0, locale)}–${num(b, 0, locale)} ${unit}`);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-1">
          <SpeciesImage species={s} className={`${s.image_url ? "aspect-[4/3]" : "aspect-[3/1]"} w-full sm:aspect-square`} />
          <ImageCredit species={s} />
        </div>
        <div className="space-y-4">
          <div>
            <h1>{s.common_name_de}</h1>
            <p className="text-ink-2 italic">{s.scientific_name}</p>
            {s.aliases.length > 0 && <p className="text-xs text-ink-2">{t.alsoCalled}: {s.aliases.join(", ")}</p>}
          </div>
          {s.care_notes && <p className="m-measure">{s.care_notes}</p>}
          <dl className="grid gap-x-8 sm:grid-cols-2">
            <Fact label={M.plant.moisture}>{range(s.moisture_min, s.moisture_max, "%")}</Fact>
            <Fact label={M.plant.light}>{range(s.light_min_lux, s.light_max_lux, "lx")}</Fact>
            <Fact label={M.plant.temperature}>{range(s.temp_min_c, s.temp_max_c, "°C")}</Fact>
            <Fact label={t.humidity}>{range(s.humidity_min, s.humidity_max, "%")}</Fact>
            <Fact label={M.plant.fertilizer}>{range(s.conductivity_min, s.conductivity_max, "µS/cm")}</Fact>
            <Fact label={t.fertilize}>{s.fertilize_every_days ? fmt(t.fertilizeEvery, { n: s.fertilize_every_days }) : "–"}</Fact>
            <Fact label={t.winterRest}>{s.winter_rest ? (s.winter_moisture_min !== null ? fmt(t.winterFrom, { value: num(s.winter_moisture_min, 0, locale) }) : t.yes) : t.no}</Fact>
            <Fact label={t.soil}><SoilLabel soil={s.soil_type} /></Fact>
            <Fact label={t.toxic}>{s.toxic_to_pets === null ? t.unknown : s.toxic_to_pets ? t.yes : t.no}</Fact>
            <Fact label={t.source}>{s.source === "ai" ? t.sourceAi : s.source === "manual" ? t.sourceManual : t.sourceBase}</Fact>
          </dl>
        </div>
      </div>
      <details className="card py-5">
        <summary className="cursor-pointer font-medium">{t.edit}</summary>
        <div className="mt-4"><SpeciesForm species={s} /></div>
      </details>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-rule py-3">
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="text-right font-semibold">{children}</dd>
    </div>
  );
}
