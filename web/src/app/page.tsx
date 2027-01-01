import Link from "next/link";
import { Suspense } from "react";
import { InstallHint } from "@/components/install-hint";
import { Loader } from "@/components/loader";
import { LoaderText } from "@/components/loader-label";
import { NAV_FORWARD, PageTransition } from "@/components/page-transition";
import { Today, type TodayRoom } from "@/components/today";
import { getCareSettings, getPictures, getSensors, getSummary, getVacations } from "@/lib/data";
import { num, relTime, weekday } from "@/lib/format";
import { fmt } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { silentSensors } from "@/lib/sensors";
import { kindOf, needsLook } from "@/lib/today";
import { addDays, longDay, viennaDate } from "@/lib/trip-text";

export default function TodayPage() {
  return (
    <PageTransition>
      <Suspense fallback={<TodayLoading />}>
        <TodayContent />
      </Suspense>
    </PageTransition>
  );
}

async function TodayContent() {
  const [summary, vacations, sensors, care, m, locale] = await Promise.all([getSummary(), getVacations(), getSensors(), getCareSettings(), getMessages(), getLocale()]);
  const today = viennaDate(Date.parse(summary.generated_at));
  const trip = vacations.find((v) => v.starts_on <= addDays(today, 3));
  const away = trip && trip.starts_on < today; // on the day itself: what to water before
  // when the data is from, rather than when the page was built: the gateway may have stopped sending
  const lastSeen = sensors.map((x) => x.last_seen_at).filter((t): t is string => !!t).sort().at(-1) ?? null;
  // only what the page shows, not floor plans and learning details
  const rooms: TodayRoom[] = summary.rooms
    .filter((r) => r.plants.length > 0 || r.id)
    .map((r) => ({
      id: r.id,
      name: r.name,
      plants: r.plants.map(({ id, name, moisture, status, problem, last_reading_at, recommended_ml, next_watering_at, hints, pending_waterings, learning }) => ({
        id, name, moisture, status, problem, last_reading_at, recommended_ml, next_watering_at, hints, pending_waterings, ml_per_point: learning.ml_per_point,
      })),
    }));
  const plants = rooms.flatMap((r) => r.plants);
  const shown = plants.filter((p) => ["wet", "water", "soon"].includes(kindOf(p)) || needsLook(p));
  const pictures = await getPictures(shown.map((p) => p.id));
  // a plant tells about its sensor once its values are too old to use; all others would go unnoticed
  const told = new Set(plants.filter((p) => kindOf(p) === "silent").map((p) => p.id));
  const other = silentSensors(sensors).filter((s) => !s.plant_sensors.some((x) => told.has(x.plant_id))).map((s) => s.last_seen_at!).sort();
  const routine = summary.routine;

  return (
    <div className="pc-page">
      <InstallHint />
      <p className="m-label pc-asof">{lastSeen && fmt(m.today.values, { when: relTime(lastSeen, undefined, locale) })}</p>
      {plants.length === 0 ? (
        <Welcome hasRooms={rooms.some((r) => r.id)} h={m.home} />
      ) : (
        <Today
          rooms={rooms}
          alerts={summary.alerts}
          asOf={summary.generated_at}
          otherSilent={other.length > 0 ? { n: other.length, since: other.at(-1)! } : null}
          silentSince={lastSeen}
          pictures={pictures}
          canMl={care?.can_ml ?? null}
        >
          {trip && (
            <Link href="/settings/vacation" transitionTypes={NAV_FORWARD} className="pc-next-day">
              <span className="min-w-0">
                <span className="pc-row__name">{fmt(away ? m.trip.homeAway : m.trip.homeSoon, { day: longDay(away ? trip.ends_on : trip.starts_on, locale, false) })}</span>
                <span className="pc-row__text">{away ? m.trip.homeAwayText : m.trip.homeSoonText}</span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          )}
          {routine?.next_day && (
            <Link href="/settings/watering" transitionTypes={NAV_FORWARD} className="pc-next-day">
              <span className="min-w-0">
                <span className="pc-row__name">{fmt(m.home.nextDay, { day: weekday(Date.parse(routine.next_day), locale, true) })}</span>
                <span className="pc-row__text">
                  {routine.plants.length === 0
                    ? m.home.nothingToWater
                    : routine.plants.map((p) => (p.ml ? fmt(m.home.aboutMl, { name: p.name, ml: num(p.ml, 0, locale) }) : p.name)).join(" · ")}
                </span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          )}
        </Today>
      )}
    </div>
  );
}

/** First start: what to do, in order. */
function Welcome({ hasRooms, h }: { hasRooms: boolean; h: Messages["home"] }) {
  const steps = [
    { done: hasRooms, title: h.step1, text: h.step1Text, href: "/rooms/new" },
    { done: false, title: h.step2, text: h.step2Text, href: "/plants/new" },
    { done: false, title: h.step3, text: h.step3Text, href: "/settings/notifications" },
  ];
  return (
    <section className="m-section" aria-labelledby="welcome">
      <h1 id="welcome">{h.welcome}</h1>
      <p className="m-sub">{h.welcomeText}</p>
      <ol className="m-list">
        {steps.map((s, i) => (
          <li key={s.title}>
            <Link href={s.href} transitionTypes={NAV_FORWARD} className="m-item">
              <span className="m-item__end">{s.done ? "✓" : `${i + 1}`}</span>
              <span className="min-w-0">
                <span className="m-item__title">{s.title}</span>
                <span className="m-item__text">{s.text}</span>
              </span>
              <span className="m-item__go" aria-hidden="true">›</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TodayLoading() {
  return <Loader className="min-h-96" label={<LoaderText k="plants" />} />;
}
