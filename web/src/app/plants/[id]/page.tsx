import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SensorCharts } from "@/components/charts";
import { LightLabel } from "@/components/labels";
import { Loader } from "@/components/loader";
import { LoaderText } from "@/components/loader-label";
import { NAV_BACK, NAV_FORWARD, PageTransition } from "@/components/page-transition";
import { RepotForm } from "@/components/plant-forms";
import { PlantView } from "@/components/plant-view";
import { ImageCredit } from "@/components/species-ui";
import { getHistory, getHourly, getPhotos, getPlant, getSpecies, getSummary, getWaterings } from "@/lib/data";
import { date, isUuid, lightCategory, num, relTime } from "@/lib/format";
import { fmt } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { usualMl } from "@/lib/plant";
import { kindOf } from "@/lib/today";

export async function generateMetadata({ params }: PageProps<"/plants/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = isUuid(id) ? await getPlant(id) : null;
  return { title: p?.name ?? (await getMessages()).nav.home };
}

export default function PlantPage({ params }: PageProps<"/plants/[id]">) {
  return (
    <PageTransition>
      <Suspense fallback={<PlantLoading />}>
        <Plant params={params} />
      </Suspense>
    </PageTransition>
  );
}


async function Plant({ params }: Pick<PageProps<"/plants/[id]">, "params">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [M, locale] = await Promise.all([getMessages(), getLocale()]);
  const t = M.plantPage;
  const [summary, plant, hourly, points, waterings, photos] = await Promise.all([
    getSummary(),
    getPlant(id),
    getHourly(id, 7),
    getHistory(id),
    getWaterings(id),
    getPhotos(id),
  ]);
  const room = summary.rooms.find((r) => r.plants.some((p) => p.id === id));
  const s = room?.plants.find((p) => p.id === id);
  if (!plant || !s) notFound();
  const pot = plant.pots[0];
  const species = plant.species_id ? await getSpecies(plant.species_id) : null;
  const light = lightCategory(s.light_peak_7d);
  const now = Date.parse(summary.generated_at);
  const hasSensor = plant.plant_sensors.length > 0;
  const kind = kindOf(s);
  const liters = potVolumeL(pot?.volume_l, pot?.diameter_cm);
  const usual = usualMl(waterings);
  const lasts = s.fill_lasts_days ?? null;
  const own = photos.find((p) => p.url);

  const like = (
    <>
      <p>
        {lasts === null && usual === null
          ? t.stillLearning
          : [lasts !== null && (lasts <= 1 ? t.lastsOne : fmt(t.lasts, { n: lasts })), usual && fmt(t.usual, { ml: num(usual, 0, locale) })].filter(Boolean).join(" ")}
      </p>
      {species && (species.care_notes || species.toxic_to_pets) && (
        <p>
          <span className="text-ink-2">{t.kind}</span> {[species.care_notes, species.toxic_to_pets && t.toxic].filter(Boolean).join(" ")}
        </p>
      )}
    </>
  );

  const more = (
    <>
      <details>
        <summary>{t.why}</summary>
        <div>
          <p>
            {s.recommended_ml
              ? [liters && fmt(t.whyPot, { ml: num(s.recommended_ml, 0, locale), share: num(s.recommended_ml / liters / 10, 0, locale) }), t.whyMl].filter(Boolean).join(" ")
              : kind === "check" ? t.whyCheck : kind === "silent" || kind === "unknown" ? t.whySilent : t.whyNone}
          </p>
          <dl>
            <Row label={M.plant.mlPerPoint}>{s.learning.ml_per_point ? `${num(s.learning.ml_per_point, 0, locale)} ml` : "–"}</Row>
            <Row label={M.plant.dryRate}>{s.learning.dry_rate_per_day ? fmt(M.plant.perDay, { value: num(s.learning.dry_rate_per_day, 1, locale) }) : "–"}</Row>
            <Row label={M.plant.basis}>{M.plant.source[s.learning.source]}</Row>
            <Row label={M.plant.certainty}>{fmt(s.learning.samples === 1 ? M.plant.samplesOne : M.plant.samples, { confidence: M.plant.confidence[s.learning.confidence], n: s.learning.samples })}</Row>
          </dl>
        </div>
      </details>
      <details>
        <summary>{t.lightWarm}</summary>
        <div>
          <dl>
            <Row label={M.plant.light}>
              {light ? <LightLabel light={light.key} /> : "–"}
              {s.light_peak_7d !== null && <Small>{fmt(t.brightest, { value: num(s.light_peak_7d, 0, locale) })}</Small>}
              {s.light_season?.min != null && s.light_peak_7d != null && <Small>{s.light_peak_7d >= s.light_season.min ? M.plant.winterNormal : M.plant.winterTooDark}</Small>}
            </Row>
            <Row label={M.plant.temperature}>
              {s.temperature === null ? "–" : `${num(s.temperature, 1, locale)} °C`}
              {plant.temp_min_c !== null && <Small>{fmt(t.likes, { min: num(plant.temp_min_c, 0, locale) })}</Small>}
            </Row>
            <Row label={t.feed}>{s.winter ? t.feedWinter : species?.fertilize_every_days ? fmt(t.feedEvery, { n: species.fertilize_every_days }) : t.feedUnknown}</Row>
            <Row label={t.ec}>{s.conductivity === null ? "–" : fmt(t.ecText, { value: num(s.conductivity, 0, locale) })}</Row>
          </dl>
          {s.winter && <p>{s.winter === "rest" ? M.plant.winterNoteRest : M.plant.winterNotePause}</p>}
          <h3 className="m-label">{t.week7}</h3>
          <SensorCharts data={hourly} days={7} now={now} />
        </div>
      </details>
      <details>
        <summary>{t.potSensor}</summary>
        <div>
          <dl>
            {pot && (
              <Row label={M.plant.pot}>
                {[pot.volume_l && `${num(pot.volume_l, 1, locale)} l`, pot.diameter_cm && `Ø ${num(pot.diameter_cm, 0, locale)} cm`, M.soil[pot.soil_type as keyof Messages["soil"]]].filter(Boolean).join(" · ")}
                <Small>{fmt(M.plant.since, { date: date(pot.started_at, locale) })}</Small>
              </Row>
            )}
            <Row label={t.sensor}>{!hasSensor ? t.noSensor : s.last_reading_at ? fmt(t.sends, { when: relTime(s.last_reading_at, now, locale) }) : t.neverSent}</Row>
          </dl>
        </div>
      </details>
      <details>
        <summary>{t.repot}</summary>
        <div>
          <p>{M.plantSettings.repotText}</p>
          <RepotForm plantId={id} />
          {plant.pots.length > 1 && (
            <dl>
              {plant.pots.slice(1).map((p: { id: string; started_at: string; volume_l: number | null; diameter_cm: number | null }) => (
                <Row key={p.id} label={fmt(M.plant.since, { date: date(p.started_at, locale) })}>
                  {[p.volume_l && `${num(p.volume_l, 1, locale)} l`, p.diameter_cm && `Ø ${num(p.diameter_cm, 0, locale)} cm`].filter(Boolean).join(" · ") || "–"}
                </Row>
              ))}
            </dl>
          )}
        </div>
      </details>
      {species && (
        <Link href={`/species/${species.id}`} transitionTypes={NAV_FORWARD}>
          <span className="min-w-0">{t.species}<small>{species.common_name_de}, <i>{species.scientific_name}</i></small></span>
          <span aria-hidden="true">›</span>
        </Link>
      )}
    </>
  );

  return (
    <div className="pc-page">
      <p className="m-label hidden sm:flex">
        <span>
          <Link href="/rooms" transitionTypes={NAV_BACK} className="hover:underline">{M.nav.home}</Link>
          {room?.id && <> · <Link href={`/rooms/${room.id}`} transitionTypes={NAV_BACK} className="hover:underline">{room.name}</Link></>}
        </span>
      </p>
      <PlantView
        plant={{
          id, name: plant.name, moisture: s.moisture, status: s.status, problem: s.problem, last_reading_at: s.last_reading_at,
          recommended_ml: s.recommended_ml, next_watering_at: s.next_watering_at, hints: s.hints, pending_waterings: s.pending_waterings,
          ml_per_point: s.learning.ml_per_point, target: s.target, diagnosis: s.diagnosis ?? null, photo_request: s.photo_request,
        }}
        asOf={summary.generated_at}
        subtitle={[plant.species !== plant.name && plant.species, room?.id && room.name].filter(Boolean).join(" · ")}
        picture={own ? { id: own.id, url: own.url! } : species?.image_url ? { id: species.id, url: species.image_url } : null}
        credit={!own && species ? <ImageCredit species={species} /> : null}
        hasSensor={hasSensor}
        waterings={waterings}
        photos={photos}
        points={points}
        pots={plant.pots.slice(0, -1).map((p: { started_at: string }) => p.started_at)}
        like={like}
        more={more}
      />
    </div>
  );
}

const Small = ({ children }: { children: React.ReactNode }) => <span className="block text-sm text-ink-2">{children}</span>;

/** Litres, measured or estimated from the diameter (as in the backend). */
function potVolumeL(volume: number | null | undefined, diameter: number | null | undefined): number | null {
  return volume ? Number(volume) : diameter ? (0.49 * Number(diameter) ** 3) / 1000 : null;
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
