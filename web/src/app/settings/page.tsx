import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/actions";
import { ArchiveIcon, BellIcon, BookIcon, DropIcon, DoorIcon, SensorIcon, SparkIcon, SuitcaseIcon } from "@/components/icons";
import { SettingsRow } from "@/components/settings-ui";
import { Loader } from "@/components/loader";
import { summarize, usd } from "@/lib/ai-cost";
import { getAiUsage, getArchivedPlants, getCareSettings, getNotifySettings, getRooms, getSensors, getVacations } from "@/lib/data";
import { date } from "@/lib/format";
import { silentSensors } from "@/lib/sensors";
import { PageTransition } from "@/components/page-transition";
import { LanguageSwitch } from "@/components/nav";
import { PasskeySetup } from "@/components/passkey";
import { fmt } from "@/lib/i18n/locale";
import { getLocale, getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).settings.title };
}

export default async function SettingsPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="max-w-2xl space-y-6">
        <h1>{m.settings.title}</h1>
        <Suspense fallback={<Loader className="h-80" />}>
          <Menu />
        </Suspense>
        <PasskeySetup />
        <p className="flex items-center gap-3">
          <span className="text-ink-2">{m.nav.language}</span>
          <LanguageSwitch full />
        </p>
        <form action={signOut} className="m-wide-hide">
          <button className="btn-ghost w-full">{m.nav.signOut}</button>
        </form>
      </div>
    </PageTransition>
  );
}

// One row per area with its current state, so you see at a glance what is set up and what needs attention.
async function Menu() {
  const [rooms, sensors, vacations, notify, archived, usage, care] = await Promise.all([
    getRooms(),
    getSensors(),
    getVacations(),
    getNotifySettings(),
    getArchivedPlants(),
    getAiUsage().catch(() => []),
    getCareSettings(),
  ]);
  const [M, locale] = await Promise.all([getMessages(), getLocale()]);
  const t = M.settings;
  const days = care?.watering_days ?? [];
  const ai = summarize(usage);
  const soil = sensors.filter((s) => s.type !== "hygrometer");
  const hygro = sensors.length - soil.length;
  const unassigned = soil.filter((s) => s.plant_sensors.length === 0).length;
  const silent = silentSensors(sensors).length;
  const today = new Date().toISOString().slice(0, 10);
  const v = vacations[0];

  return (
    <div className="space-y-6">
      <div className="card divide-y divide-band">
        <SettingsRow
          href="/settings/rooms"
          icon={<DoorIcon className="size-5" />}
          title={t.rooms}
          detail={rooms.length ? rooms.map((r) => r.name).join(", ") : t.noRoom}
          warn={rooms.length === 0}
        />
        <SettingsRow
          href="/settings/sensors"
          icon={<SensorIcon className="size-5" />}
          title={t.sensors}
          detail={
            sensors.length === 0
              ? t.noSensors
              : silent
                ? fmt(silent === 1 ? t.silentOne : t.silentMany, { n: silent })
                : unassigned
                  ? fmt(t.unassigned, { n: unassigned })
                  : [soil.length === 1 ? t.soilOne : fmt(t.soilMany, { n: soil.length }), hygro && fmt(t.hygrometers, { n: hygro })].filter(Boolean).join(" · ")
          }
          warn={silent > 0 || unassigned > 0}
        />
        <SettingsRow
          href="/settings/watering"
          icon={<DropIcon className="size-5" />}
          title={t.wateringDays}
          detail={days.length ? days.map((d) => t.weekdays.split(",")[d - 1]).join(", ") : t.daysOff}
        />
        <SettingsRow
          href="/settings/notifications"
          icon={<BellIcon className="size-5" />}
          title={t.notifications}
          detail={notify?.ntfy_topic ? t.notifyOn : t.notifyOff}
        />
        <SettingsRow
          href="/settings/vacation"
          icon={<SuitcaseIcon className="size-5" />}
          title={t.vacation}
          detail={v ? `${v.starts_on <= today ? t.running : t.planned}: ${date(v.starts_on, locale)} – ${date(v.ends_on, locale)}` : t.nothingPlanned}
        />
        <SettingsRow href="/species" icon={<BookIcon className="size-5" />} title={M.pages.species} detail={t.speciesDetail} />
        <SettingsRow
          href="/settings/ai"
          icon={<SparkIcon className="size-5" />}
          title={t.aiCosts}
          detail={ai.calls ? fmt(t.aiCalls, { n: ai.calls, cost: usd(ai.costUsd) }) : t.aiNone}
        />
        <SettingsRow
          href="/settings/archive"
          icon={<ArchiveIcon className="size-5" />}
          title={t.archive}
          detail={archived.length === 0 ? t.archiveEmpty : archived.length === 1 ? t.archivedOne : fmt(t.archivedMany, { n: archived.length })}
        />
      </div>
    </div>
  );
}
