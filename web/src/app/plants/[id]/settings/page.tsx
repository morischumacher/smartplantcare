import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { archivePlant } from "@/app/actions";
import { DeletePlantButton, PlantForm, RepotForm } from "@/components/plant-forms";
import { Loader } from "@/components/loader";
import { getPlant, getRooms, getSensors, getSpeciesList } from "@/lib/data";
import { date, isUuid, num } from "@/lib/format";
import { sensorOptions } from "@/lib/sensors";
import { NAV_BACK, PageTransition } from "@/components/page-transition";
import { fmt } from "@/lib/i18n/locale";
import { getLocale, getMessages } from "@/lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/plants/[id]/settings">): Promise<Metadata> {
  const { id } = await params;
  const p = isUuid(id) ? await getPlant(id) : null;
  return { title: p ? `${p.name} bearbeiten` : "Bearbeiten" };
}

export default function PlantSettingsPage({ params }: PageProps<"/plants/[id]/settings">) {
  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl">
        <Suspense fallback={<Loader className="h-[40rem]" />}>
          <Settings params={params} />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function Settings({ params }: Pick<PageProps<"/plants/[id]/settings">, "params">) {
  const [M, locale] = await Promise.all([getMessages(), getLocale()]);
  const t = M.plantSettings;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [plant, rooms, sensors, species] = await Promise.all([getPlant(id), getRooms(), getSensors(), getSpeciesList()]);
  if (!plant) notFound();

  return (
    <div className="space-y-6">
      <div>
        <p className="hidden text-sm text-stone-500 sm:block"><Link href={`/plants/${id}`} transitionTypes={NAV_BACK} className="hover:underline">← {plant.name}</Link></p>
        <h1>{fmt(M.plant.editName, { name: plant.name })}</h1>
      </div>
      <section className="card p-5">
        <PlantForm
          plant={{ ...plant, sensor_ids: plant.plant_sensors.map((s: { sensor_id: string }) => s.sensor_id) }}
          rooms={rooms}
          sensors={await sensorOptions(sensors, id)}
          species={species}
        />
      </section>

      <section className="card p-5">
        <h2 className="mb-1 font-medium">{t.repotted}</h2>
        <p className="mb-4 text-sm text-stone-500">
          {t.repotText}
        </p>
        <RepotForm plantId={id} />
        {plant.pots.length > 0 && (
          <ul className="mt-5 space-y-1 border-t border-stone-100 pt-3 text-sm dark:border-stone-800">
            {plant.pots.map((p: { id: string; started_at: string; volume_l: number | null; diameter_cm: number | null; soil_type: string }, i: number) => (
              <li key={p.id} className="flex justify-between gap-3">
                <span className="text-stone-500">{fmt(M.plant.since, { date: date(p.started_at, locale) })}{i === 0 && t.current}</span>
                <span>
                  {[p.volume_l && `${num(p.volume_l, 1, locale)} l`, p.diameter_cm && `Ø ${num(p.diameter_cm, 0, locale)} cm`, M.soil[p.soil_type as keyof typeof M.soil]].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <h2 className="mb-1 font-medium">{t.archive}</h2>
        <p className="mb-3 text-sm text-stone-500">
          {t.archiveText}
        </p>
        <form action={archivePlant.bind(null, id)}>
          <button className="btn-ghost">{t.archiveButton}</button>
        </form>
      </section>

      <section className="card p-5">
        <h2 className="mb-1 font-medium">{t.delete}</h2>
        <p className="mb-3 text-sm text-stone-500">{t.deleteText}</p>
        <DeletePlantButton plantId={id} name={plant.name} />
      </section>
    </div>
  );
}
