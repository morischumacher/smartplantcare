import type { Metadata } from "next";
import { Suspense } from "react";
import { PlantForm } from "@/components/plant-forms";
import { Loader } from "@/components/loader";
import { getRooms, getSensors, getSpeciesList } from "@/lib/data";
import { freeSensors, sensorOptions } from "@/lib/sensors";
import { PageTransition } from "@/components/page-transition";
import { getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).pages.newPlant };
}

export default async function NewPlantPage({ searchParams }: PageProps<"/plants/new">) {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="max-w-2xl">
        <h1 className="mb-5">{m.pages.newPlant}</h1>
        <div className="card py-5">
          <Suspense fallback={<Loader className="h-96" />}>
            <Form searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </PageTransition>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/plants/new">, "searchParams">) {
  const [{ sensor }, m, rooms, sensors, species] = await Promise.all([searchParams, getMessages(), getRooms(), getSensors(), getSpeciesList()]);
  // coming from a sensor, or the only free one that sends: that is the one just put into the pot
  const free = freeSensors(sensors);
  const picked = typeof sensor === "string" ? sensor : free.length === 1 ? free[0].id : null;
  return <PlantForm rooms={rooms} sensors={await sensorOptions(sensors, m.sensorsPage.newSensor)} species={species} sensorId={picked} />;
}
