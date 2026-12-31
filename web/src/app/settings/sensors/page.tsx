import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SensorForm, UnignoreSensor } from "@/components/settings-forms";
import { SettingsHeader } from "@/components/settings-ui";
import { Empty } from "@/components/ui";
import { Loader } from "@/components/loader";
import { getIgnoredSensors, getRooms, getSensors } from "@/lib/data";
import { relTime } from "@/lib/format";
import { isSending, silentSensors } from "@/lib/sensors";
import { NAV_FORWARD, PageTransition } from "@/components/page-transition";
import { fmt } from "@/lib/i18n/locale";
import { getLocale, getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).sensorsPage.title };
}

export default async function SensorsPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="max-w-2xl space-y-5">
        <SettingsHeader title={m.sensorsPage.title} />
        <Suspense fallback={<Loader className="h-64" />}>
          <Sensors />
        </Suspense>
        <Suspense>
          <Ignored />
        </Suspense>
        <p className="pc-note">{m.sensorsPage.intro}</p>
      </div>
    </PageTransition>
  );
}

async function Sensors() {
  const [sensors, rooms] = await Promise.all([getSensors(), getRooms()]);
  const [M, locale] = await Promise.all([getMessages(), getLocale()]);
  const t = M.sensorsPage;
  if (sensors.length === 0) return <Empty>{t.empty}</Empty>;
  const silent = new Set(silentSensors(sensors).map((s) => s.id));
  const sending = new Set(sensors.filter((s) => isSending(s)).map((s) => s.id));
  const unused = (s: (typeof sensors)[number]) => s.type !== "hygrometer" && s.plant_sensors.length === 0;
  // what needs a hand first: silent, then new, then plants and rooms by name
  const rank = (s: (typeof sensors)[number]) => (silent.has(s.id) ? 0 : unused(s) ? 1 : s.type === "hygrometer" ? 3 : 2);
  const roomName = new Map(rooms.map((r) => [r.id, r.name]));
  const title = (s: (typeof sensors)[number]) =>
    s.type === "hygrometer" ? (s.room_id ? fmt(t.climate, { room: roomName.get(s.room_id) ?? "?" }) : (s.name ?? "Hygrometer")) : unused(s) ? (s.name ?? t.newSensor) : plantName(s.plant_sensors[0].plants);
  const list = [...sensors].sort((a, b) => rank(a) - rank(b) || title(a).localeCompare(title(b), locale));
  return (
    <>
      <p className="m-sub">{silent.size === 0 ? fmt(t.send, { n: sending.size }) : silent.size === 1 ? t.oneSilent : fmt(t.manySilent, { n: silent.size })}</p>
      <div className="pc-more">
        {list.map((s) => {
          const plant = s.plant_sensors[0];
          return (
            <details key={s.id}>
              <summary>
                <span className="min-w-0">
                  <span className="break-words">{title(s)}</span>
                  <small className={silent.has(s.id) ? "pc-line__state--warn" : ""}>
                    {[
                      silent.has(s.id) ? fmt(t.silentSince, { when: relTime(s.last_seen_at, undefined, locale) }) : s.last_seen_at ? (unused(s) ? (sending.has(s.id) ? t.sendsFree : fmt(t.freeOld, { when: relTime(s.last_seen_at, undefined, locale) })) : fmt(t.sends, { when: relTime(s.last_seen_at, undefined, locale) })) : t.never,
                      s.last_battery !== null && fmt(t.battery, { value: s.last_battery }),
                    ].filter(Boolean).join(", ")}
                  </small>
                </span>
              </summary>
              <div>
              {plant && <p><Link href={`/plants/${plant.plant_id}`} transitionTypes={NAV_FORWARD} className="underline">{fmt(t.toPlant, { name: plantName(plant.plants) })}</Link></p>}
              {unused(s) && <p><Link href={`/plants/new?sensor=${s.id}`} transitionTypes={NAV_FORWARD} className="underline">{t.toNew}</Link></p>}
              <p className="flex flex-wrap gap-x-3 text-xs text-ink-2">
                <span>{s.type === "hygrometer" ? "Hygrometer" : "Flower Care"}</span>
                <span className="font-mono">{s.mac}</span>
                {s.last_rssi !== null && <span>{fmt(t.signal, { value: s.last_rssi })}</span>}
              </p>
              <SensorForm sensor={s} rooms={rooms} />
              </div>
            </details>
          );
        })}
      </div>
    </>
  );
}

// Foreign sensors: their readings are dropped, but they stay listed so a mistake can be undone.
async function Ignored() {
  const [ignored, M, locale] = await Promise.all([getIgnoredSensors(), getMessages(), getLocale()]);
  if (ignored.length === 0) return null;
  return (
    <section className="space-y-3">
      <div>
        <h2 className="h2">{(await getMessages()).sensorsPage.ignored}</h2>
        <p className="text-sm text-ink-2">{(await getMessages()).sensorsPage.ignoredText}</p>
      </div>
      <ul className="card divide-y divide-band text-sm">
        {ignored.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-4">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{s.name ?? (s.type === "hygrometer" ? "Hygrometer" : "Flower Care")}</span>
              <span className="block truncate text-xs text-ink-2">
                <span className="font-mono">{s.mac}</span> · {fmt(M.sensorsPage.lastSeenAt, { when: relTime(s.last_seen_at, undefined, locale) })}
                {s.last_rssi !== null && ` · ${s.last_rssi} dBm`}
              </span>
            </span>
            <UnignoreSensor id={s.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// the embedded relation comes back as an object or a one-element array depending on the generated types
function plantName(p: { name: string } | { name: string }[] | null): string {
  return (Array.isArray(p) ? p[0]?.name : p?.name) ?? "–";
}
