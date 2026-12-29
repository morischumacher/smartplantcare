import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SensorCharts } from "@/components/charts";
import { PhotoTimeline, PhotoUpload } from "@/components/photos";
import { MoistureBar, StatusPill } from "@/components/ui";
import { Loader } from "@/components/loader";
import { LoaderText } from "@/components/loader-label";
import { PendingWaterings, WateringForm, WateringHistory } from "@/components/watering";
import { getHourly, getPhotos, getPlant, getSpecies, getSummary, getWaterings } from "@/lib/data";
import { ImageCredit, SpeciesImage } from "@/components/species-ui";
import { date, isUuid, lightCategory, num, relTime } from "@/lib/format";
import { NAV_BACK, NAV_FORWARD, PageTransition } from "@/components/page-transition";
import { fmt } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { LightLabel } from "@/components/labels";
import { displayStatus } from "@/lib/plant-state";
import { hintText, photoRequestText } from "@/lib/hints";

export async function generateMetadata({ params }: PageProps<"/plants/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = isUuid(id) ? await getPlant(id) : null;
  return { title: p?.name ?? (await getMessages()).plant.fallbackTitle };
}

export default function PlantPage({ params, searchParams }: PageProps<"/plants/[id]">) {
  return (
    <PageTransition>
      <Suspense fallback={<PlantLoading />}>
        <Plant params={params} searchParams={searchParams} />
      </Suspense>
    </PageTransition>
  );
}


async function Plant({ params, searchParams }: Pick<PageProps<"/plants/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [M, locale] = await Promise.all([getMessages(), getLocale()]);
  const t = M.plant;
  const days = (await searchParams).days === "30" ? 30 : 7;
  const [summary, plant, hourly, waterings, photos] = await Promise.all([
    getSummary(),
    getPlant(id),
    getHourly(id, days),
    getWaterings(id),
    getPhotos(id),
  ]);
  const room = summary.rooms.find((r) => r.plants.some((p) => p.id === id));
  const s = room?.plants.find((p) => p.id === id);
  if (!plant || !s) notFound();
  const pot = plant.pots[0];
  const species = plant.species_id ? await getSpecies(plant.species_id) : null;
  const light = lightCategory(s.light_peak_7d);
  const now = new Date(summary.generated_at).getTime();
  const since = now - days * 86_400_000;
  const measured = (plant.plant_sensors as { sensors: { last_seen_at: string | null } | null }[])
    .map((ps) => ps.sensors?.last_seen_at)
    .filter((t): t is string => !!t)
    .sort()
    .at(-1);

  // background facts: beside the chart on large screens, at the very end on phones
  const about = (
    <>
      <section className="m-section" aria-label={t.learnedTitle}>
        <h2 className="m-heading">{t.learnedTitle}</h2>
        <dl className="m-rows">
          <Row label={t.mlPerPoint}>{s.learning.ml_per_point ? `${num(s.learning.ml_per_point, 0, locale)} ml` : "–"}</Row>
          <Row label={t.dryRate}>{s.learning.dry_rate_per_day ? fmt(t.perDay, { value: num(s.learning.dry_rate_per_day, 1, locale) }) : "–"}</Row>
          <Row label={t.basis}>{t.source[s.learning.source]}</Row>
          <Row label={t.certainty}>{fmt(s.learning.samples === 1 ? t.samplesOne : t.samples, { confidence: t.confidence[s.learning.confidence], n: s.learning.samples })}</Row>
          {pot && (
            <Row label={t.pot}>
              {[pot.volume_l && `${num(pot.volume_l, 1, locale)} l`, pot.diameter_cm && `Ø ${num(pot.diameter_cm, 0, locale)} cm`, M.soil[pot.soil_type as keyof Messages["soil"]]]
                .filter(Boolean)
                .join(" · ")}
              <span className="block text-sm text-ink-2">{fmt(t.since, { date: date(pot.started_at, locale) })}</span>
            </Row>
          )}
        </dl>
      </section>
      {species && (
        <section className="m-section" aria-label={species.common_name_de}>
          <Link href={`/species/${species.id}`} transitionTypes={NAV_FORWARD} className="m-item">
            <SpeciesImage species={species} className="size-16 shrink-0" />
            <span className="min-w-0">
              <span className="m-item__title">{species.common_name_de}</span>
              <span className="m-item__text italic">{species.scientific_name}</span>
              <span className="m-item__text">
                {[
                  species.winter_rest && t.winterRest,
                  species.fertilize_every_days && fmt(t.fertilizeEvery, { n: species.fertilize_every_days }),
                  species.toxic_to_pets && t.toxic,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <span className="m-item__go" aria-hidden="true">›</span>
          </Link>
          {species.care_notes && <p className="max-w-prose">{species.care_notes}</p>}
          <ImageCredit species={species} />
        </section>
      )}
    </>
  );

  const hints = s.hints.filter((h) => h.code !== "confirm_watering");
  return (
    <div className="pc-page">
      <header className="m-section">
        <p className="m-label hidden sm:flex">
          <span>
            <Link href="/" transitionTypes={NAV_BACK} className="hover:underline">{t.overview}</Link>
            {room?.id && <> · <Link href={`/rooms/${room.id}`} transitionTypes={NAV_BACK} className="hover:underline">{room.name}</Link></>}
          </span>
        </p>
        <div className="flex flex-wrap items-start gap-4">
          {species && <SpeciesImage species={species} className="size-16 shrink-0" />}
          <div className="min-w-0 flex-1 basis-52">
            <h1 className="m-title break-words">{plant.name}</h1>
            <p className="m-sub mt-1 flex flex-wrap items-baseline gap-x-3">
              <StatusPill status={displayStatus(s)} />
              {s.winter && <span>{s.winter === "rest" ? t.winterRest : t.winterPause}</span>}
              {plant.species && plant.species !== plant.name && <span className="italic">{plant.species}</span>}
            </p>
          </div>
          <Link href={`/plants/${id}/settings`} transitionTypes={NAV_FORWARD} className="m-btn shrink-0">{t.edit}</Link>
        </div>
      </header>

      <div className="grid gap-x-10 lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* large screens: readings, chart, diary and log on the left; hints, watering and facts beside them from the top */}
        <div className="min-w-0">
          {s.moisture == null && s.temperature == null ? (
            <NoReadings t={t} plantId={id} hasSensor={plant.plant_sensors.length > 0} silentText={s.last_reading_at ? fmt(t.sensorStopped, { when: relTime(s.last_reading_at, undefined, locale) }) : null} />
          ) : (
            <section className="m-section" aria-label={t.moisture}>
              <div className="m-rows pc-values">
                <div className="m-row">
                  <span className="m-row__name">{t.moisture}</span>
                  <span className="m-row__value">{num(s.moisture, 0, locale)}</span>
                  <span className="m-row__unit">%</span>
                  <span className="m-row__status">{fmt(t.target, { min: s.target.min, max: s.target.max })}</span>
                </div>
              </div>
              <div className="max-w-(--m-max)">
                <MoistureBar value={s.moisture} min={s.target.min} max={s.target.max} />
              </div>
              <div className="m-rows pc-values">
                <div className="m-row">
                  <span className="m-row__name">{t.temperature}</span>
                  <span className="m-row__value">{num(s.temperature, 1, locale)}</span>
                  <span className="m-row__unit">°C</span>
                  <span className="m-row__status" />
                </div>
                <div className="m-row">
                  <span className="m-row__name">{t.light}</span>
                  <span className="m-row__value">{num(s.light, 0, locale)}</span>
                  <span className="m-row__unit">lx</span>
                  <span className={`m-row__status ${s.light_season?.min != null && s.light_peak_7d != null && s.light_peak_7d < s.light_season.min ? "m-row__status--warn" : ""}`}>
                    {s.light_season?.min != null && s.light_peak_7d != null && (s.light_peak_7d >= s.light_season.min ? t.winterNormal : t.winterTooDark)}
                  </span>
                  {light && (
                    <span className="col-span-full -mt-3 text-sm text-ink-2">
                      {t.location}: <LightLabel light={light.key} /> ({fmt(t.max, { value: num(s.light_peak_7d, 0, locale) })})
                    </span>
                  )}
                </div>
                <div className="m-row">
                  <span className="m-row__name">{t.fertilizer}</span>
                  <span className="m-row__value">{num(s.conductivity, 0, locale)}</span>
                  <span className="m-row__unit">µS/cm</span>
                  <span className="m-row__status" />
                </div>
              </div>
              {measured && <p className="m-label m-label--plain">{fmt(t.measured, { when: relTime(measured, undefined, locale) })}</p>}
              {s.winter && <p className="m-sub">{s.winter === "rest" ? t.winterNoteRest : t.winterNotePause}</p>}
            </section>
          )}
        </div>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {hints.length > 0 && (
            <section className="m-agent" aria-label={M.home.agent}>
              <p className="m-agent__who">
                <span className="m-dot" aria-hidden="true" />
                {M.home.agent}
              </p>
              {hints.map((h) => (
                <p key={h.code} className={`m-agent__text ${h.severity === "warning" ? "font-semibold" : ""}`}>
                  {hintText(h, locale)}
                </p>
              ))}
            </section>
          )}

          <section className="m-section" aria-labelledby="watering">
            <h2 id="watering" className="m-heading">{t.watering}</h2>
            <p className="m-sub">
              {s.problem === "too_wet"
                ? t.tooWet
                : s.hints.some((h) => h.code === "just_watered")
                ? t.watered
                : s.hints.some((h) => h.code === "no_recovery") && s.status === "water_now"
                ? [t.checkFirst, waterings[0]?.amount_ml && fmt(t.notMoreThan, { ml: num(waterings[0].amount_ml, 0, locale) })].filter(Boolean).join(" ")
                : s.status === "water_now"
                ? s.recommended_ml ? fmt(t.waterNowMl, { ml: num(s.recommended_ml, 0, locale) }) : t.waterNowEven
                : s.next_watering_at
                  ? fmt(t.nextWatering, { when: relTime(s.next_watering_at, undefined, locale) })
                  : s.status === "no_data"
                    ? t.noRecommendation
                    : t.inRange}
              {waterings[0] && (
                <span className="block text-sm">{fmt(t.lastWatered, { when: relTime(waterings[0].ts, undefined, locale) })}{waterings[0].amount_ml !== null && ` · ${num(waterings[0].amount_ml, 0, locale)} ml`}</span>
              )}
            </p>
            {s.pending_waterings.length > 0 && (
              <div className="mb-3">
                <h3 className="m-label mb-2">
                  <span>{t.confirmDetected}</span>
                </h3>
                <PendingWaterings plantId={id} pending={s.pending_waterings} mlPerPoint={s.learning.ml_per_point} />
              </div>
            )}
            <WateringForm plantId={id} recommended={s.recommended_ml} />
          </section>

          <div className="hidden lg:block">{about}</div>
        </div>

        <div className="min-w-0 lg:col-start-1">
          <section className="m-section" aria-labelledby="history">
            <div className="flex items-center justify-between gap-3">
              <h2 id="history" className="m-heading">{t.history}</h2>
              <div className="flex gap-4">
                {[7, 30].map((d) => (
                  <Link
                    key={d}
                    href={`/plants/${id}${d === 30 ? "?days=30" : ""}`}
                    scroll={false}
                    aria-current={d === days ? "true" : undefined}
                    className={`tap m-label m-label--plain ${d === days ? "text-ink underline underline-offset-4" : ""}`}
                  >
                    {fmt(t.days, { n: d })}
                  </Link>
                ))}
              </div>
            </div>
            <SensorCharts
              data={hourly}
              target={s.target}
              days={days}
              now={now}
              waterings={waterings.filter((w) => new Date(w.ts).getTime() >= since)}
            />
          </section>

        <section className="m-section" aria-labelledby="diary">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="diary" className="m-heading">{t.diary}</h2>
            <PhotoUpload plantId={id} reason={s.photo_request?.reason ?? null} />
          </div>
          {s.photo_request && (
            <div className="m-agent m-agent--inline">
              <p className="m-agent__who">
                <span className="m-dot" aria-hidden="true" />
                {M.home.agent}
              </p>
              <p className="m-agent__text">{photoRequestText(s.photo_request, locale)}</p>
            </div>
          )}
          <PhotoTimeline key={photos[0]?.id ?? "none"} photos={photos} />
        </section>

        <section className="m-section lg:border-b-0" aria-labelledby="log">
          <h2 id="log" className="m-heading">{t.log}</h2>
          <WateringHistory items={waterings} />
        </section>
        </div>
      </div>

      <div className="pc-page lg:hidden">{about}</div>
    </div>
  );
}

// No sensor values yet: say why and what to do, instead of four cards full of dashes.
function NoReadings({ plantId, hasSensor, silentText, t }: { plantId: string; hasSensor: boolean; silentText: string | null; t: Messages["plant"] }) {
  return (
    <section className="m-empty">
      <p className="m-item__title">{hasSensor && silentText ? t.sensorStoppedTitle : t.noReadings}</p>
      <p className="m-empty__text">{hasSensor && silentText ? silentText : hasSensor ? t.sensorSilent : t.noSensor}</p>
      {!hasSensor && (
        <Link href={`/plants/${plantId}/settings`} transitionTypes={NAV_FORWARD} className="m-btn">
          {t.assignSensor}
        </Link>
      )}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="m-row pc-row-text">
      <dt className="m-row__name text-ink-2">{label}</dt>
      <dd className="m-row__name text-right">{children}</dd>
    </div>
  );
}

function PlantLoading() {
  return <Loader className="min-h-96" label={<LoaderText k="plant" />} />;
}
