import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArchiveIcon, MapIcon, PlusIcon } from "@/components/icons";
import { Loader } from "@/components/loader";
import { LoaderText } from "@/components/loader-label";
import { NAV_FORWARD, PageTransition } from "@/components/page-transition";
import { RoomPlants } from "@/components/room-plants";
import { Empty } from "@/components/ui";
import { getSummary } from "@/lib/data";
import { num } from "@/lib/format";
import { fmt, type Locale } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { getLocale, getMessages } from "@/lib/i18n/server";
import type { RoomSummary, Summary } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).home.title };
}

export default function HomePage() {
  return (
    <PageTransition>
      <Suspense fallback={<Loader className="min-h-96" label={<LoaderText k="plants" />} />}>
        <Rooms />
      </Suspense>
    </PageTransition>
  );
}

/** Every room with all its plants. */
async function Rooms() {
  const [summary, m, locale] = await Promise.all([getSummary(), getMessages(), getLocale()]);
  const h = m.home;
  const n = summary.rooms.reduce((s, r) => s + r.plants.length, 0);
  return (
    <div className="pc-page">
      <header className="m-section">
        <h1 className="m-title">{h.title}</h1>
        <p className="m-sub">{n === 1 ? h.countOne : fmt(h.countMany, { n })}</p>
      </header>
      {summary.rooms.filter((r) => r.plants.length > 0 || r.id).map((room) => (
        <RoomSection key={room.id ?? "none"} room={room} alert={summary.alerts?.find((a) => a.kind === "temperature" && a.room === room.name)?.direction} h={h} locale={locale} />
      ))}
      <section className="m-section">
        <div className="m-actions">
          <Link href="/plants/new" transitionTypes={NAV_FORWARD} className="m-btn">
            <PlusIcon className="size-4" aria-hidden="true" /> {h.add}
          </Link>
          <Link href="/settings/archive" transitionTypes={NAV_FORWARD} className="m-btn">
            <ArchiveIcon className="size-4" aria-hidden="true" /> {m.settings.archive}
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
