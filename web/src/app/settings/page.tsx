import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader } from "@/components/loader";
import { LanguageSwitch } from "@/components/nav";
import { PageTransition } from "@/components/page-transition";
import { StateRow } from "@/components/settings-ui";
import { summarize } from "@/lib/ai-cost";
import { getAiUsage, getCareSettings, getNotifySettings, getSensors, getSpeciesList, getVacations } from "@/lib/data";
import { date, litres } from "@/lib/format";
import { fmt } from "@/lib/i18n/locale";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { isSending, silentSensors } from "@/lib/sensors";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).settings.title };
}

export default async function SettingsPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="max-w-2xl">
        <h1>{m.settings.title}</h1>
        <Suspense fallback={<Loader className="h-80" />}>
          <Menu />
        </Suspense>
      </div>
    </PageTransition>
  );
}

// Every row says how things stand, so most visits end here.
async function Menu() {
  const [sensors, vacations, notify, usage, care, species, m, locale] = await Promise.all([
    getSensors(),
    getVacations(),
    getNotifySettings(),
    getAiUsage().catch(() => []),
    getCareSettings(),
    getSpeciesList(),
    getMessages(),
    getLocale(),
  ]);
  const t = m.settings;
  const days = care?.watering_days ?? [];
  const calls = summarize(usage).calls;
  const silent = silentSensors(sensors).length;
  const sending = sensors.filter((s) => isSending(s)).length;
  const can = care?.can_ml;
  const v = vacations[0];
  return (
    <>
      <ul className="pc-list">
        <StateRow href="/settings/vacation" title={m.pages.vacation} state={v ? fmt(t.trip, { from: date(v.starts_on, locale), to: date(v.ends_on, locale) }) : t.noTrip} />
        <StateRow
          href="/settings/sensors"
          title={m.sensorsPage.title}
          state={sensors.length === 0 ? t.noSensors : silent > 0 ? fmt(t.silent, { n: silent, rest: sending }) : fmt(t.send, { n: sending })}
          warn={silent > 0}
        />
        <StateRow href="/settings/can" title={m.canPage.title} state={can ? fmt(t.can, { l: litres(can, locale) }) : t.noCan} />
      </ul>
      <section className="pc-block" aria-label={t.rare}>
        <h2>{t.rare}</h2>
        <ul>
          <StateRow href="/settings/watering" title={m.daysPage.title} state={days.length ? days.map((d) => t.weekdays.split(",")[d - 1]).join(", ") : t.daysOff} />
          <StateRow href="/settings/notifications" title={m.pages.notifications} state={notify?.ntfy_topic ? t.on : t.off} />
          <StateRow href="/settings/ai" title={m.aiPage.title} state={fmt(t.checks, { n: calls })} />
          <StateRow href="/species" title={m.pages.species} state={String(species.length)} />
          <li className="pc-line">
            <span className="pc-line__name">{m.nav.language}</span>
            <LanguageSwitch full />
          </li>
          <StateRow href="/settings/account" title={t.account} state={t.accountState} />
        </ul>
      </section>
    </>
  );
}
