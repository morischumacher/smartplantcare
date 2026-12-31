import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader } from "@/components/loader";
import { PageTransition } from "@/components/page-transition";
import { RoomForm } from "@/components/settings-forms";
import { getSensors } from "@/lib/data";
import { getMessages } from "@/lib/i18n/server";
import { hygrometerOptions } from "@/lib/sensors";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).pages.newRoom };
}

export default async function NewRoomPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="max-w-2xl space-y-5">
        <h1>{m.pages.newRoom}</h1>
        <p className="m-sub">{m.pages.roomsIntro}</p>
        <Suspense fallback={<Loader className="h-40" />}>
          <Form />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function Form() {
  return <RoomForm hygrometers={hygrometerOptions(await getSensors())} />;
}
