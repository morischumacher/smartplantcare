import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SensorForm, UnignoreSensor } from "@/components/settings-forms";
import { SettingsHeader } from "@/components/settings-ui";
import { Empty } from "@/components/ui";
import { Loader } from "@/components/loader";
import { getIgnoredSensors, getRooms, getSensors } from "@/lib/data";
import { relTime } from "@/lib/format";
import { silentSensors } from "@/lib/sensors";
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
        <SettingsHeader title={m.sensorsPage.title}>
          {m.sensorsPage.intro}
        </SettingsHeader>
        <Suspense fallback={<Loader className="h-64" />}>
          <Sensors />
        </Suspense>
        <Suspense>
          <Ignored />
        </Suspense>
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
  return (
    <div className="card divide-y divide-band">
      {sensors.map((s) => {
        const plant = s.plant_sensors[0];
        return (
          <div key={s.id} className="space-y-2 py-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium">{s.name ?? (s.type === "hygrometer" ? "Hygrometer" : t.soilSensor)}</p>
              <p className={`shrink-0 text-xs ${silent.has(s.id) ? "pc-tag pc-tag--warn font-semibold" : "text-ink-2"}`}>
                {s.last_seen_at ? fmt(t.lastSeen, { when: relTime(s.last_seen_at, undefined, locale) }) : t.never}
              </p>
            </div>
            {s.type !== "hygrometer" && (
              <p className="text-sm">
                {plant ? (
                  <>{t.inPlant} <Link href={`/plants/${plant.plant_id}`} transitionTypes={NAV_FORWARD} className="font-medium text-ink hover:underline">{plantName(plant.plants)}</Link></>
                ) : (
                  <span className="font-semibold">{t.unassigned}</span>
                )}
              </p>
            )}
            <p className="flex flex-wrap gap-x-3 text-xs text-ink-2">
              <span>{s.type === "hygrometer" ? "Hygrometer" : "Flower Care"}</span>
              <span className="font-mono">{s.mac}</span>
              {s.last_battery !== null && <span>{fmt(t.battery, { value: s.last_battery })}</span>}
              {s.last_rssi !== null && <span>{fmt(t.signal, { value: s.last_rssi })}</span>}
            </p>
            {/* closed once it has a name; a new sensor opens so it can be named right away */}
            <details open={!s.name}>
              <summary className="tap cursor-pointer text-sm underline underline-offset-4">{t.edit}</summary>
              <div className="pt-2 pb-1"><SensorForm sensor={s} rooms={rooms} /></div>
            </details>
          </div>
        );
      })}
    </div>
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
