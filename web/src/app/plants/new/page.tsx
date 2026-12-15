import type { Metadata } from "next";
import { Suspense } from "react";
import { PlantForm } from "@/components/plant-forms";
import { Loader } from "@/components/loader";
import { getRooms, getSensors, getSpeciesList } from "@/lib/data";
import { sensorOptions } from "@/lib/sensors";
import { PageTransition } from "@/components/page-transition";
import { getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).pages.newPlant };
}

export default async function NewPlantPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-5">{m.pages.newPlant}</h1>
        <div className="card p-5">
          <Suspense fallback={<Loader className="h-96" />}>
            <Form />
          </Suspense>
        </div>
      </div>
    </PageTransition>
  );
}

async function Form() {
  const [rooms, sensors, species] = await Promise.all([getRooms(), getSensors(), getSpeciesList()]);
  return <PlantForm rooms={rooms} sensors={await sensorOptions(sensors)} species={species} />;
}
