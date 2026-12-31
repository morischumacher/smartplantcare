import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MapLegend } from "@/components/floor-plan";
import { CandidateList } from "@/components/candidates";
import { RoomMapEditor } from "@/components/room-map-editor";
import { Loader } from "@/components/loader";
import { RoomForm } from "@/components/settings-forms";
import { getCandidates, getRoom, getSensors, getSpeciesList, getSummary, signedUrls } from "@/lib/data";
import { isUuid } from "@/lib/format";
import { hygrometerOptions } from "@/lib/sensors";
import type { FloorPlan } from "@/lib/types";
import { PageTransition } from "@/components/page-transition";
import { getMessages } from "@/lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/rooms/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = isUuid(id) ? await getRoom(id) : null;
  return { title: p?.name ?? (await getMessages()).pages.room };
}

export default function RoomPage({ params }: PageProps<"/rooms/[id]">) {
  return (
    <PageTransition>
      <Suspense fallback={<Loader className="h-[32rem]" />}>
        <Room params={params} />
      </Suspense>
    </PageTransition>
  );
}

/** Rarely needed: change the plan and the room itself. Its plants and climate are on "Home". */
async function Room({ params }: Pick<PageProps<"/rooms/[id]">, "params">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [room, summary, candidates, species, sensors, M] = await Promise.all([getRoom(id), getSummary(), getCandidates(id), getSpeciesList(), getSensors(), getMessages()]);
  if (!room) notFound();
  const plants = summary.rooms.find((r) => r.id === id)?.plants ?? [];
  const paths = (room.photo_paths as string[]) ?? [];
  const urls = await signedUrls(room.scan_path ? [...paths, room.scan_path] : paths);

  return (
    <div className="space-y-6">
      <h1 className="break-words">{room.name}</h1>
      <CandidateList candidates={candidates} species={species} />
      <section className="space-y-5" aria-label={M.mapEditor.floorPlanTitle}>
        <RoomMapEditor
          roomId={id}
          plan={room.floor_plan as FloorPlan | null}
          plants={plants}
          photos={paths.map((p) => ({ path: p, url: urls.get(p) ?? null }))}
          candidates={candidates}
          scan={room.scan_path ? { path: room.scan_path, url: urls.get(room.scan_path) ?? null } : null}
          scanPlan={room.scan_plan as FloorPlan | null}
          species={species}
        />
        {room.floor_plan && <MapLegend />}
      </section>
      <section className="pc-block" aria-label={M.rooms.settings}>
        <h2>{M.rooms.settings}</h2>
        <div className="py-4">
          <RoomForm room={room} hygrometers={hygrometerOptions(sensors)} hygrometerId={sensors.find((s) => s.type === "hygrometer" && s.room_id === id)?.id} />
        </div>
      </section>
    </div>
  );
}
