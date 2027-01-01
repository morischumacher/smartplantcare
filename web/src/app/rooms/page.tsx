import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Loader } from "@/components/loader";
import { LoaderText } from "@/components/loader-label";
import { NAV_FORWARD, PageTransition } from "@/components/page-transition";
import { PlantBoard, RoomPlan } from "@/components/room-plan";
import { StateRow } from "@/components/settings-ui";
import { UndoArchive } from "@/components/undo-archive";
import { getArchivedPlants, getPictures, getSensors, getSummary } from "@/lib/data";
import { isUuid, num } from "@/lib/format";
import { type Advice, roomAdvice } from "@/lib/home";
import { fmt, type Locale } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { freeSensors } from "@/lib/sensors";
import { heatingAir } from "@/lib/today";
import type { RoomSummary, Summary } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).home.title };
}

export default function HomePage({ searchParams }: PageProps<"/rooms">) {
  return (
    <PageTransition>
      <Suspense fallback={<Loader className="min-h-96" label={<LoaderText k="plants" />} />}>
        <Rooms searchParams={searchParams} />
      </Suspense>
    </PageTransition>
  );
}

/** Every room with its plants, the climate and at most one piece of advice. */
async function Rooms({ searchParams }: Pick<PageProps<"/rooms">, "searchParams">) {
  const [{ archived: justArchived, sensor }, summary, sensors, archived, m, locale] = await Promise.all([searchParams, getSummary(), getSensors(), getArchivedPlants(), getMessages(), getLocale()]);
  const t = m.rooms;
  const plants = summary.rooms.flatMap((r) => r.plants);
  const rooms = summary.rooms.filter((r) => r.plants.length > 0 || r.id);
  const pictures = await getPictures(plants.map((p) => p.id));
  const n = rooms.filter((r) => r.id).length;
  const free = freeSensors(sensors, Date.parse(summary.generated_at)).length;
  const undo = typeof justArchived === "string" && isUuid(justArchived) ? archived.find((p) => p.id === justArchived && Date.parse(summary.generated_at) - Date.parse(p.archived_at!) < 60 * 60_000) : undefined;
  return (
    <div className="pc-page">
      {undo && <UndoArchive id={undo.id} name={undo.name} sensors={[sensor ?? []].flat().filter(isUuid)} />}
      <header>
        <h1>{m.home.title}</h1>
        <p className="m-sub">{fmt(t.count, { plants: plants.length === 1 ? m.home.countOne : fmt(m.home.countMany, { n: plants.length }), rooms: n === 1 ? t.roomOne : fmt(t.roomMany, { n }) })}</p>
      </header>
      <div className="pc-rooms">
        {rooms.map((room) => <Room key={room.id ?? "none"} room={room} summary={summary} pictures={pictures} m={m} locale={locale} />)}
        <section className="pc-block" aria-label={t.also}>
          <h2>{t.also}</h2>
          <ul>
            <StateRow href="/plants/new" title={m.pages.newPlant} state={free === 0 ? "" : free === 1 ? t.freeOne : fmt(t.freeMany, { n: free })} />
            <StateRow href="/rooms/new" title={m.pages.newRoom} />
            <StateRow href="/rooms/archive" title={m.pages.archive} state={archived.length === 0 ? t.empty : archived.length <= 2 ? archived.map((p) => p.name).join(", ") : m.home.countMany.replace("{n}", String(archived.length))} />
          </ul>
        </section>
      </div>
    </div>
  );
}

function Room({ room, summary, pictures, m, locale }: { room: RoomSummary; summary: Summary; pictures: Record<string, string>; m: Messages; locale: Locale }) {
  const t = m.rooms;
  const advice = roomAdvice(room, summary.rooms);
  const plan = room.floor_plan;
  const missing = plan ? room.plants.filter((p) => !p.map) : [];
  const climate = climateText(room, summary, advice, t, locale);
  const arrow = advice?.kind === "dark" && typeof advice.where === "object" ? { id: advice.id, to: advice.where } : null;
  return (
    <section className="pc-block" aria-label={room.name} id={room.id ? `room-${room.id}` : undefined}>
      <h2>{room.name}</h2>
      {(climate || (room.id && plan)) && (
        <div className="pc-climate">
          <p>{climate}</p>
          {room.id && plan && <Link href={`/rooms/${room.id}`} transitionTypes={NAV_FORWARD} aria-label={fmt(t.changeAria, { room: room.name })}>{t.change}</Link>}
        </div>
      )}
      {plan && <RoomPlan plan={plan} plants={room.plants} pictures={pictures} arrow={arrow} />}
      {!plan && room.plants.length > 0 && <PlantBoard plants={room.plants} pictures={pictures} />}
      {room.plants.length === 0 && <p className="pc-note">{m.home.roomEmpty}</p>}
      {missing.length > 0 && (
        <>
          <p className="pc-note">{t.missing}</p>
          <PlantBoard plants={missing} pictures={pictures} />
        </>
      )}
      {advice && <p className="pc-advice">{adviceText(advice, t, locale)}</p>}
      {room.id && !plan && (
        <ul>
          <StateRow href={`/rooms/${room.id}`} title={t.create} state={t.none} />
        </ul>
      )}
    </section>
  );
}

function climateText(room: RoomSummary, summary: Summary, advice: Advice | null, t: Messages["rooms"], locale: Locale) {
  const c = room.climate;
  if (!c) return "";
  const alert = (kind: "temperature" | "humidity") => summary.alerts?.find((a) => a.kind === kind && a.room === room.name)?.direction;
  const air = alert("humidity");
  const warm = alert("temperature");
  return [
    c.temperature != null && `${num(c.temperature, 0, locale)} °C`,
    // with a plant named below, the room needs no word of its own
    warm && !(advice && advice.kind !== "dark") && (warm === "low" ? t.tooCold : t.tooHot),
    c.humidity != null && fmt(t.air, { value: num(c.humidity, 0, locale) }),
    air && (air === "high" ? t.tooHumid : heatingAir(c.humidity, Date.parse(summary.generated_at)) ? t.heating : t.tooDry),
  ].filter(Boolean).join(", ") || t.noClimate;
}

function adviceText(a: Advice, t: Messages["rooms"], locale: Locale) {
  if (a.kind === "cold") {
    const better = a.better ? fmt(t.coldBetter, { room: a.better.room, temp: num(a.better.temperature, 0, locale) }) : t.coldWarmer;
    return `${fmt(t.cold, { names: a.plants.join(", "), limit: num(a.limit, 0, locale) })} ${better}`;
  }
  if (a.kind === "hot") return fmt(t.hot, { names: a.plants.join(", ") });
  const step = a.where === "lamp" ? t.darkLamp : a.where === "window" ? (a.heater ? t.darkWindowHeater : t.darkWindow) : a.heater ? t.darkArrowHeater : t.darkArrow;
  return `${fmt(t.dark, { name: a.plant })} ${step}`;
}
