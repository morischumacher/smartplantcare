import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { archivePlant } from "@/app/actions";
import { DeletePlantButton, PlantForm } from "@/components/plant-forms";
import { Loader } from "@/components/loader";
import { getPlant, getRooms, getSensors, getSpeciesList } from "@/lib/data";
import { isUuid } from "@/lib/format";
import { sensorOptions } from "@/lib/sensors";
import { NAV_BACK, PageTransition } from "@/components/page-transition";
import { fmt } from "@/lib/i18n/locale";
import { getMessages } from "@/lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/plants/[id]/settings">): Promise<Metadata> {
  const { id } = await params;
  const p = isUuid(id) ? await getPlant(id) : null;
  const m = await getMessages();
  return { title: p ? fmt(m.plant.editName, { name: p.name }) : m.plant.edit };
}

export default function PlantSettingsPage({ params }: PageProps<"/plants/[id]/settings">) {
  return (
    <PageTransition>
      <div className="max-w-2xl">
        <Suspense fallback={<Loader className="h-[40rem]" />}>
          <Settings params={params} />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function Settings({ params }: Pick<PageProps<"/plants/[id]/settings">, "params">) {
  const M = await getMessages();
  const t = M.plantSettings;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [plant, rooms, sensors, species] = await Promise.all([getPlant(id), getRooms(), getSensors(), getSpeciesList()]);
  if (!plant) notFound();

  return (
    <div className="space-y-6">
      <div>
        <p className="hidden text-sm text-ink-2 sm:block"><Link href={`/plants/${id}`} transitionTypes={NAV_BACK} className="hover:underline">← {plant.name}</Link></p>
        <h1>{fmt(M.plant.editName, { name: plant.name })}</h1>
      </div>
      <section className="card py-5">
        <PlantForm
          plant={{ ...plant, sensor_ids: plant.plant_sensors.map((s: { sensor_id: string }) => s.sensor_id) }}
          rooms={rooms}
          sensors={await sensorOptions(sensors, M.sensorsPage.newSensor, id)}
          species={species}
        />
      </section>

      <section className="card py-5">
        <h2 className="mb-1 m-heading">{t.archive}</h2>
        <p className="mb-3 text-sm text-ink-2">
          {t.archiveText}
        </p>
        <form action={archivePlant.bind(null, id)}>
          <button className="btn-ghost">{t.archiveButton}</button>
        </form>
      </section>

      <section className="card py-5">
        <h2 className="mb-1 m-heading">{t.delete}</h2>
        <p className="mb-3 text-sm text-ink-2">{t.deleteText}</p>
        <DeletePlantButton plantId={id} name={plant.name} />
      </section>
    </div>
  );
}
