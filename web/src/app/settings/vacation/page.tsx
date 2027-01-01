import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader } from "@/components/loader";
import { PageTransition } from "@/components/page-transition";
import { TripPlanner } from "@/components/trip-planner";
import { getCareSettings, getPictures, getSummary, getVacations } from "@/lib/data";
import { getMessages } from "@/lib/i18n/server";
import type { TripPlant } from "@/lib/trip";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).trip.title };
}

export default function TripPage() {
  return (
    <PageTransition>
      <div className="pc-page">
        <Suspense fallback={<Loader className="min-h-96" />}>
          <Trip />
        </Suspense>
      </div>
    </PageTransition>
  );
}

async function Trip() {
  const [trips, summary, care] = await Promise.all([getVacations(), getSummary(), getCareSettings()]);
  const plants: TripPlant[] = summary.rooms.flatMap((r) =>
    r.plants.map(({ id, name, moisture, target, winter, status, problem, hints, last_reading_at, recommended_ml, last_watering, learning }) => ({
      id, name, room: r.name, moisture, target, winter, status, problem, hints, last_reading_at, recommended_ml, last_watering,
      learning: { ml_per_point: learning.ml_per_point, dry_rate_per_day: learning.dry_rate_per_day, max_ml: learning.max_ml, saturation: learning.saturation },
    })),
  );
  return <TripPlanner trips={trips} plants={plants} asOf={summary.generated_at} pictures={await getPictures(plants.map((p) => p.id))} canMl={care?.can_ml ?? null} />;
}
