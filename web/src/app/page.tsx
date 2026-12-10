import Link from "next/link";
import { Suspense } from "react";
import { AlertIcon, ChevronIcon, DropIcon, MapIcon, PlusIcon } from "@/components/icons";
import { InstallHint } from "@/components/install-hint";
import { RoomPlants } from "@/components/room-plants";
import { QuickWater } from "@/components/watering";
import { Empty } from "@/components/ui";
import { Loader } from "@/components/loader";
import { LoaderText } from "@/components/loader-label";
import { getSensors, getSummary, getVacations } from "@/lib/data";
import { silentSensors } from "@/lib/sensors";
import { date, num, relTime } from "@/lib/format";
import type { RoomSummary } from "@/lib/types";
import { NAV_FORWARD, PageTransition } from "@/components/page-transition";
import { fmt, type Locale } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { getLocale, getMessages } from "@/lib/i18n/server";

export default function OverviewPage() {
  return (
    <PageTransition>
      <Suspense fallback={<OverviewLoading />}>
        <Overview />
      </Suspense>
    </PageTransition>
  );
}

async function Overview() {
  const [summary, vacations, sensors, m, locale] = await Promise.all([getSummary(), getVacations(), getSensors(), getMessages(), getLocale()]);
  const h = m.home;
  const plants = summary.rooms.flatMap((r) => r.plants);
  const today = new Date().toISOString().slice(0, 10);
  const vacation = vacations.find((v) => v.starts_on <= today);
  // when the data is from, rather than when the page was built: the gateway may have stopped sending
  const lastSeen = sensors.map((x) => x.last_seen_at).filter((t): t is string => !!t).sort().at(-1);
  const silent = silentSensors(sensors);
  const thirsty = plants.filter((p) => p.status === "water_now" || p.status === "water_soon");

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1>{h.title}</h1>
          <p className="text-sm text-stone-500">
            {plants.length === 1 ? h.countOne : fmt(h.countMany, { n: plants.length })}
            {lastSeen && ` · ${fmt(h.readings, { when: relTime(lastSeen, undefined, locale) })}`}
          </p>
        </div>
        <Link href="/plants/new" transitionTypes={NAV_FORWARD} className="btn shrink-0" aria-label={h.add}>
          <PlusIcon className="size-4" /> <span className="hidden sm:inline">{h.addShort}</span>
        </Link>
      </div>

      <InstallHint />

      {silent.length > 0 && (
        <Link href="/settings/sensors" transitionTypes={NAV_FORWARD} className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-400/10 dark:text-amber-100">
          <AlertIcon className="size-5 shrink-0" />
          <span className="flex-1">
            {fmt(silent.length === 1 ? h.silentOne : h.silentMany, {
              n: silent.length,
              since: relTime(silent.map((x) => x.last_seen_at!).sort()[0], undefined, locale).replace(/^(vor|ago) | ago$/, ""),
            })}{" "}
            {h.silentHint}
          </span>
          <ChevronIcon className="size-4 shrink-0" />
        </Link>
      )}

      {vacation && (
        <div className="card border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
          {fmt(h.vacation, { date: date(vacation.ends_on, locale) })}
        </div>
      )}

      {thirsty.length > 0 && (
        <section className="card overflow-hidden border-rose-200 bg-rose-50/70 dark:border-rose-900/70 dark:bg-rose-950/30">
          <h2 className="flex items-center gap-2 px-4 pt-4 pb-2 text-sm font-medium text-rose-700 dark:text-rose-300">
            <DropIcon className="size-4" /> {thirsty.length === 1 ? h.thirstyOne : fmt(h.thirstyMany, { n: thirsty.length })}
          </h2>
          <ul className="divide-y divide-rose-200/60 dark:divide-rose-900/50">
            {thirsty.map((p) => (
              <li key={p.id} className="flex items-center gap-2 pr-4">
                <Link href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD} className="row flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 hover:opacity-80 active:opacity-60">
                  <span className={`size-2 shrink-0 rounded-full ${p.status === "water_now" ? "bg-rose-500" : "bg-amber-400"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block text-xs text-stone-500">
                      {num(p.moisture, 0, locale)} % · {p.status === "water_now" ? (p.recommended_ml ? fmt(h.nowMl, { ml: num(p.recommended_ml, 0, locale) }) : h.now) : p.next_watering_at ? relTime(p.next_watering_at, undefined, locale) : h.soon}
                    </span>
                  </span>
                </Link>
                {p.recommended_ml ? (
                  <QuickWater plantId={p.id} ml={p.recommended_ml} />
                ) : (
                  <ChevronIcon className="size-4 shrink-0 text-stone-500" />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary.routine?.next_day && thirsty.length === 0 && (
        <Link href="/settings/watering" transitionTypes={NAV_FORWARD} className="card flex items-center gap-3 p-4 text-sm">
          <DropIcon className="size-5 shrink-0 text-sky-700 dark:text-sky-300" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">
              {fmt(h.nextDay, {
                day: new Date(summary.routine.next_day).toLocaleDateString(locale === "de" ? "de-DE" : "en-GB", { weekday: "long", day: "numeric", month: "numeric", timeZone: "Europe/Vienna" }),
              })}
            </span>
            <span className="block text-stone-500">
              {summary.routine.plants.length === 0
                ? h.nothingToWater
                : summary.routine.plants.map((p) => (p.ml ? fmt(h.aboutMl, { name: p.name, ml: num(p.ml, 0, locale) }) : p.name)).join(" · ")}
            </span>
          </span>
          <ChevronIcon className="size-4 shrink-0 text-stone-500" />
        </Link>
      )}

      {plants.length === 0 && (
        <Welcome hasRooms={summary.rooms.some((r) => r.id)} h={h} />
      )}

      {summary.rooms.filter((r) => r.plants.length > 0 || r.id).map((room) => (
        <RoomSection key={room.id ?? "none"} room={room} h={h} locale={locale} />
      ))}
    </div>
  );
}

function RoomSection({ room, h, locale }: { room: RoomSummary; h: Messages["home"]; locale: Locale }) {
  const c = room.climate;
  const climateClass =
    c?.status === "ok"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
      : c?.status === "no_data" || !c
        ? "bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
        : "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200";

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {room.id ? (
          <Link href={`/rooms/${room.id}`} transitionTypes={NAV_FORWARD} className="group flex items-center gap-1">
            <h2 className="h2 group-hover:text-emerald-700 dark:group-hover:text-emerald-400">{room.name}</h2>
            <ChevronIcon className="size-4 text-stone-500" />
          </Link>
        ) : (
          <h2 className="h2">{room.name}</h2>
        )}
        {c && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${climateClass}`}>
            {c.humidity === null && c.temperature === null ? (
              h.noClimate
            ) : (
              <>
                {num(c.temperature, 1, locale)} °C · {fmt(h.humidity, { value: num(c.humidity, 0, locale) })}
                {c.status === "too_dry" && ` · ${h.tooDry}`}
                {c.status === "too_humid" && ` · ${h.tooHumid}`}
              </>
            )}
          </span>
        )}
        {room.id && !room.floor_plan && (
          <Link href={`/rooms/${room.id}`} transitionTypes={NAV_FORWARD} className="ml-auto flex items-center gap-1 rounded-full px-2 py-1 text-sm text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950">
            <MapIcon className="size-4" /> {h.addMap}
          </Link>
        )}
      </div>
      {room.plants.length > 0 ? <RoomPlants plan={room.floor_plan} plants={room.plants} /> : <Empty>{h.roomEmpty}</Empty>}
    </section>
  );
}

/** First start: what to do, in order. */
function Welcome({ hasRooms, h }: { hasRooms: boolean; h: Messages["home"] }) {
  const steps = [
    { done: hasRooms, title: h.step1, text: h.step1Text, href: "/settings/rooms" },
    { done: false, title: h.step2, text: h.step2Text, href: "/plants/new" },
    { done: false, title: h.step3, text: h.step3Text, href: "/settings/notifications" },
  ];
  return (
    <section className="card p-5">
      <h2 className="h2">{h.welcome}</h2>
      <p className="mt-1 text-sm text-stone-500">{h.welcomeText}</p>
      <ol className="mt-4 space-y-2">
        {steps.map((s, i) => (
          <li key={s.title}>
            <Link href={s.href} transitionTypes={NAV_FORWARD} className="row flex items-center gap-3 rounded-2xl border border-stone-200 p-3 hover:bg-stone-50 active:bg-stone-100 dark:border-stone-800 dark:hover:bg-stone-800/50">
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium ${s.done ? "bg-emerald-700 text-white" : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"}`}>
                {s.done ? "✓" : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{s.title}</span>
                <span className="block text-xs text-stone-500">{s.text}</span>
              </span>
              <ChevronIcon className="size-4 text-stone-500" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function OverviewLoading() {
  return <Loader className="min-h-96" label={<LoaderText k="plants" />} />;
}
