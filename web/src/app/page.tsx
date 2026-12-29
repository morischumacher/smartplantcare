import Link from "next/link";
import { Suspense } from "react";
import { MapIcon, PlusIcon } from "@/components/icons";
import { InstallHint } from "@/components/install-hint";
import { RoomPlants } from "@/components/room-plants";
import { DueList } from "@/components/due-list";
import { Empty } from "@/components/ui";
import { Loader } from "@/components/loader";
import { LoaderText } from "@/components/loader-label";
import { getSensors, getSummary, getVacations } from "@/lib/data";
import { silentSensors } from "@/lib/sensors";
import { date, num, relTime } from "@/lib/format";
import { plantsToCheck } from "@/lib/plant-state";
import { plantTodos } from "@/lib/todos";
import type { RoomSummary, Summary } from "@/lib/types";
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
  const due = (status: "water_now" | "water_soon") =>
    plants
      .filter((p) => p.status === status)
      .map(({ id, name, moisture, next_watering_at, recommended_ml, hints }) => ({
        id, name, moisture, next_watering_at, recommended_ml,
        checkFirst: hints.some((x) => x.code === "no_recovery"),
      }));
  const [now, soon] = [due("water_now"), due("water_soon")];
  const check = plantsToCheck(plants);
  // the same room alerts the widget shows, so whoever comes from there finds them here
  const roomAlerts = (summary.alerts ?? []).map((a) => ({ ...a, id: summary.rooms.find((r) => r.name === a.room)?.id }));

  return (
    <div className="pc-page">
      <header className="m-section">
        <h1 className="m-title">{h.title}</h1>
        <p className="m-sub">
          {plants.length === 1 ? h.countOne : fmt(h.countMany, { n: plants.length })}
          {lastSeen && ` · ${fmt(h.readings, { when: relTime(lastSeen, undefined, locale) })}`}
        </p>
        <div className="m-actions max-sm:hidden">
          <Link href="/plants/new" transitionTypes={NAV_FORWARD} className="m-btn">
            <PlusIcon className="size-4" aria-hidden="true" /> {h.add}
          </Link>
        </div>
      </header>

      <InstallHint />

      {(silent.length > 0 || vacation) && (
        <section className="m-agent" aria-label={h.agent}>
          <p className="m-agent__who">
            <span className="m-dot" aria-hidden="true" />
            {h.agent}
          </p>
          {silent.length > 0 && (
            <p className="m-agent__text">
              {fmt(silent.length === 1 ? h.silentOne : h.silentMany, {
                n: silent.length,
                since: relTime(silent.map((x) => x.last_seen_at!).sort().at(-1)!, undefined, locale),
              })}{" "}
              <Link href="/settings/sensors" transitionTypes={NAV_FORWARD} className="underline">
                {h.silentHint}
              </Link>
            </p>
          )}
          {vacation && <p className="m-agent__text">{fmt(h.vacation, { date: date(vacation.ends_on, locale) })}</p>}
        </section>
      )}

      {/* always mounted: it remembers what was just logged, also once nothing is due any more */}
      <DueList now={now} soon={soon} asOf={summary.generated_at} />

      {check.length + roomAlerts.length > 0 && (
        <section className="m-section" aria-labelledby="check">
          <h2 id="check" className="m-heading">{h.checkTitle}</h2>
          <ul className="m-list">
            {roomAlerts.map((a) => (
              <li key={`${a.room}-${a.kind}`}>
                <Link href={a.id ? `/rooms/${a.id}` : "/"} transitionTypes={NAV_FORWARD} className="m-item m-item--text">
                  <span className="min-w-0">
                    <span className="m-item__title break-words">{a.room}</span>
                    <span className="m-item__text">
                      {fmt(h.alert[`${a.kind}_${a.direction}`], { value: num(a.value, a.kind === "temperature" ? 1 : 0, locale) })}
                    </span>
                  </span>
                  <span className="m-item__go" aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
            {check.map((p) => (
              <li key={p.id}>
                <Link href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD} className="m-item m-item--text">
                  <span className="min-w-0">
                    <span className="m-item__title break-words">{p.name}</span>
                    {plantTodos(p, locale).filter((t) => t.level === "urgent").map((t) => (
                      <span key={t.text} className="m-item__text">{t.text}</span>
                    ))}
                  </span>
                  <span className="m-item__go" aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary.routine?.next_day && now.length + soon.length === 0 && (
        <section className="m-section" aria-labelledby="routine">
          <h2 id="routine" className="m-heading">{h.routineLabel}</h2>
          <Link href="/settings/watering" transitionTypes={NAV_FORWARD} className="m-item m-item--text">
            <span className="min-w-0">
              <span className="m-item__title">
                {fmt(h.nextDay, {
                  day: new Date(summary.routine.next_day).toLocaleDateString(locale === "de" ? "de-DE" : "en-GB", { weekday: "long", day: "numeric", month: "numeric", timeZone: "Europe/Vienna" }),
                })}
              </span>
              <span className="m-item__text">
                {summary.routine.plants.length === 0
                  ? h.nothingToWater
                  : summary.routine.plants.map((p) => (p.ml ? fmt(h.aboutMl, { name: p.name, ml: num(p.ml, 0, locale) }) : p.name)).join(" · ")}
              </span>
            </span>
            <span className="m-item__go" aria-hidden="true">›</span>
          </Link>
        </section>
      )}

      {plants.length === 0 && <Welcome hasRooms={summary.rooms.some((r) => r.id)} h={h} />}

      {summary.rooms.filter((r) => r.plants.length > 0 || r.id).map((room) => (
        <RoomSection key={room.id ?? "none"} room={room} alert={summary.alerts?.find((a) => a.kind === "temperature" && a.room === room.name)?.direction} h={h} locale={locale} />
      ))}

      {/* phones: adding is rare, so it follows the lists instead of pushing them down */}
      <section className="pc-phone-add m-section sm:hidden">
        <div className="m-actions">
          <Link href="/plants/new" transitionTypes={NAV_FORWARD} className="m-btn">
            <PlusIcon className="size-4" aria-hidden="true" /> {h.add}
          </Link>
        </div>
      </section>
    </div>
  );
}

function RoomSection({ room, alert, h, locale }: { room: RoomSummary; alert?: NonNullable<Summary["alerts"]>[number]["direction"]; h: Messages["home"]; locale: Locale }) {
  const c = room.climate;
  const off = c && (alert || c.status === "too_dry" || c.status === "too_humid");
  return (
    <section className="m-section" aria-label={room.name}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="pc-room-title">
          {room.id ? (
            <Link href={`/rooms/${room.id}`} transitionTypes={NAV_FORWARD} className="hover:underline">
              {room.name}
            </Link>
          ) : (
            room.name
          )}
        </h2>
        {c && (
          <p className={`m-sub ${off ? "font-semibold text-ink" : ""}`}>
            {c.humidity === null && c.temperature === null ? (
              h.noClimate
            ) : (
              <>
                {num(c.temperature, 1, locale)} °C{alert && ` ${alert === "low" ? h.tooCold : h.tooHot}`} · {fmt(h.humidity, { value: num(c.humidity, 0, locale) })}
                {c.status === "too_dry" && ` · ${h.tooDry}`}
                {c.status === "too_humid" && ` · ${h.tooHumid}`}
              </>
            )}
          </p>
        )}
        {room.id && !room.floor_plan && (
          <Link href={`/rooms/${room.id}`} transitionTypes={NAV_FORWARD} className="m-sub ml-auto flex items-center gap-1 underline">
            <MapIcon className="size-4" aria-hidden="true" /> {h.addMap}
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
    <section className="m-section" aria-labelledby="welcome">
      <h2 id="welcome" className="pc-room-title">{h.welcome}</h2>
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

function OverviewLoading() {
  return <Loader className="min-h-96" label={<LoaderText k="plants" />} />;
}
