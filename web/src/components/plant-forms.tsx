"use client";

import { ConfirmButton } from "@/components/confirm-button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deletePlant, ensureSpecies, identifyPhoto, repot, savePlant } from "@/app/actions";
import { FormStatus, useFormAction } from "@/components/form-status";
import { SpeciesImage, SpeciesSelect } from "@/components/species-ui";
import { SOIL_KEYS } from "@/lib/format";
import { uploadPhoto } from "@/lib/image";
import type { Species } from "@/lib/types";
import { SoilLabel } from "@/components/labels";
import { useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";

type Plant = {
  id: string;
  name: string;
  species: string | null;
  room_id: string | null;
  moisture_min: number;
  moisture_max: number;
  light_min_lux: number | null;
  light_max_lux: number | null;
  temp_min_c: number | null;
  temp_max_c: number | null;
  photo_interval_days: number;
  notes: string | null;
  species_id: string | null;
  sensor_ids: string[];
  pots?: Pot[];
};

/** Species values that become the plant's targets. */
const TARGET_FIELDS = ["moisture_min", "moisture_max", "light_min_lux", "light_max_lux", "temp_min_c", "temp_max_c"] as const;

type Option = { id: string; name: string };

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

type Pot = { id: string; volume_l: number | null; diameter_cm: number | null; height_cm: number | null; soil_type: string };

function SoilSelect({ value = "universal" }: { value?: string }) {
  return (
    <select className="input" name="soil_type" defaultValue={value}>
      {SOIL_KEYS.map((k) => <option key={k} value={k}><SoilLabel soil={k} /></option>)}
    </select>
  );
}

function PotFields({ pot }: { pot?: Pot }) {
  const t = useMessages().plantForm;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Field label={t.diameter}><input className="input" name="diameter_cm" inputMode="decimal" placeholder={t.diameterHint} defaultValue={pot?.diameter_cm ?? ""} /></Field>
      <Field label={t.volume}><input className="input" name="volume_l" inputMode="decimal" placeholder={t.volumeHint} defaultValue={pot?.volume_l ?? ""} /></Field>
      <Field label={t.height}><input className="input" name="height_cm" inputMode="decimal" defaultValue={pot?.height_cm ?? ""} /></Field>
      <Field label={t.soil}>
        <SoilSelect value={pot?.soil_type} />
      </Field>
    </div>
  );
}

type SensorOption = Option & { taken_by: string | null };

function SensorBoxes({ sensors, checked }: { sensors: SensorOption[]; checked: string[] }) {
  const t = useMessages().plantForm;
  return (
    <div className="space-y-1.5">
      {sensors.map((s) => (
        <label key={s.id} className="flex min-h-11 items-center gap-2.5 text-sm">
          <input type="checkbox" name="sensor_ids" value={s.id} defaultChecked={checked.includes(s.id)} className="size-5 accent-ink" />
          <span>
            {s.name}
            {s.taken_by && <span className="block text-xs text-ink-2">{fmt(t.takenBy, { name: s.taken_by })}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

/**
 * A new plant asks for what is at hand, in that order: photo, name, pot, room, sensor. The rest is
 * filled in by the species and stays folded. Editing shows everything.
 */
export function PlantForm({
  plant,
  rooms,
  sensors,
  species,
  sensorId,
}: {
  plant?: Plant;
  rooms: Option[];
  sensors: SensorOption[];
  species: Species[];
  /** new plant: the sensor to tick */
  sensorId?: string | null;
}) {
  const [state, onSubmit, pending] = useFormAction(savePlant);
  const t = useMessages().plantForm;
  const form = useRef<HTMLFormElement>(null);
  const [speciesId, setSpeciesId] = useState(plant?.species_id ?? null);
  // a species the AI just created is not in the list until the page refreshes
  const [found, setFound] = useState<Species | null>(null);
  const list = found && !species.some((s) => s.id === found.id) ? [found, ...species] : species;
  const picked = list.find((s) => s.id === speciesId) ?? null;
  // editing an existing plant: species targets are offered, not applied silently over its own values
  const [offer, setOffer] = useState<Species | null>(null);
  const choose = (sp: Species) => (plant ? setOffer(sp) : apply(sp));

  function apply(sp: Species) {
    const el = form.current!.elements as unknown as Record<string, HTMLInputElement | HTMLSelectElement | undefined>;
    for (const f of TARGET_FIELDS) if (el[f]) el[f]!.value = sp[f] === null ? "" : String(sp[f]);
    if (el.species) el.species.value = sp.common_name_de;
    if (el.soil_type) el.soil_type.value = sp.soil_type;
  }

  const photo = (
    <FromPhoto
      onFound={(sp, name) => {
        const el = form.current!.elements as unknown as Record<string, HTMLInputElement | undefined>;
        if (el.name && !el.name.value) el.name.value = name;
        if (!sp) {
          if (el.species && !el.species.value) el.species.value = name;
          return;
        }
        setFound(sp);
        setSpeciesId(sp.id);
        choose(sp);
      }}
    />
  );
  const kind = (
    <div className="flex gap-3">
      {picked && <SpeciesImage species={picked} className="size-16 shrink-0" />}
      <div className="flex-1 space-y-1.5">
        <span className="label">{t.species}</span>
        <SpeciesSelect
          species={list}
          name="species_id"
          value={speciesId}
          onChange={(sp) => {
            setSpeciesId(sp?.id ?? null);
            setOffer(null);
            if (sp) choose(sp);
          }}
        />
        {plant && photo}
        {offer && (
          <button
            type="button"
            className="btn-ghost w-full"
            onClick={() => {
              apply(offer);
              setOffer(null);
            }}
          >
            {fmt(t.applyTargets, { name: offer.common_name_de })}
          </button>
        )}
        <p className="text-xs text-ink-2">
          {t.speciesHintBefore} <Link className="underline" href="/species">{t.speciesHintLink}</Link>{t.speciesHintAfter}
        </p>
      </div>
    </div>
  );
  const name = <Field label={t.name}><input className="input" name="name" defaultValue={plant?.name} required placeholder={t.namePlaceholder} /></Field>;
  const variety = <Field label={t.variety}><input className="input" name="species" defaultValue={plant?.species ?? ""} placeholder={t.varietyPlaceholder} /></Field>;
  const room = (
    <Field label={t.room}>
      <select className="input" name="room_id" defaultValue={plant ? (plant.room_id ?? "") : rooms.length === 1 ? rooms[0].id : ""}>
        <option value="">{t.noRoom}</option>
        {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      {rooms.length === 0 && (
        <span className="mt-1 block text-xs text-ink-2">
          {t.noRoomsBefore} <Link className="underline" href="/rooms/new">{t.noRoomsLink}</Link>{t.noRoomsAfter}
        </span>
      )}
    </Field>
  );
  const moisture = (
    <fieldset>
      <legend className="label">{t.moistureTarget}</legend>
      <div className="flex items-center gap-2">
        <input className="input" name="moisture_min" type="number" min="0" max="100" defaultValue={plant?.moisture_min ?? 20} aria-label="Minimum" />
        <span className="text-ink-2">{t.to}</span>
        <input className="input" name="moisture_max" type="number" min="0" max="100" defaultValue={plant?.moisture_max ?? 50} aria-label="Maximum" />
      </div>
      <p className="mt-1 text-xs text-ink-2">{t.moistureHint}</p>
    </fieldset>
  );
  const targets = (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label={t.lightMin}><input className="input" name="light_min_lux" inputMode="numeric" defaultValue={plant?.light_min_lux ?? ""} /></Field>
        <Field label={t.lightMax}><input className="input" name="light_max_lux" inputMode="numeric" defaultValue={plant?.light_max_lux ?? ""} /></Field>
        <Field label={t.tempMin}><input className="input" name="temp_min_c" inputMode="decimal" defaultValue={plant?.temp_min_c ?? ""} /></Field>
        <Field label={t.tempMax}><input className="input" name="temp_max_c" inputMode="decimal" defaultValue={plant?.temp_max_c ?? ""} /></Field>
        <div className="col-span-2">
          <Field label={t.photoEvery}>
            <input className="input" name="photo_interval_days" type="number" min="1" inputMode="numeric" defaultValue={plant?.photo_interval_days ?? 30} />
          </Field>
        </div>
      </div>
      <p className="mt-2 text-xs text-ink-2">{t.moreHint}</p>
    </>
  );
  const notes = <Field label={t.notes}><textarea className="input" name="notes" rows={2} defaultValue={plant?.notes ?? ""} /></Field>;

  const free = sensors.filter((s) => !s.taken_by);
  const taken = sensors.filter((s) => s.taken_by);
  return (
    <form ref={form} onSubmit={onSubmit} className="space-y-5">
      {plant ? (
        <>
          <input type="hidden" name="id" value={plant.id} />
          {kind}
          <div className="grid gap-3 sm:grid-cols-2">{name}{variety}{room}</div>
          {moisture}
          <details className="text-sm">
            <summary className="cursor-pointer py-1 text-ink-2">{t.more}</summary>
            <div className="mt-3">{targets}</div>
          </details>
          <fieldset>
            <legend className="label">{t.pot}</legend>
            {plant.pots?.[0] && <input type="hidden" name="pot_id" value={plant.pots[0].id} />}
            <PotFields pot={plant.pots?.[0]} />
            <p className="mt-1 text-xs text-ink-2">{t.potHint}{t.potRepot}</p>
          </fieldset>
          <fieldset>
            <legend className="label">{t.sensors}</legend>
            {sensors.length === 0 ? <p className="text-sm text-ink-2">{t.noSensors}</p> : <SensorBoxes sensors={sensors} checked={plant.sensor_ids} />}
          </fieldset>
          {notes}
        </>
      ) : (
        <>
          {photo}
          {name}
          <Field label={t.potWidth}><input className="input" name="diameter_cm" inputMode="decimal" placeholder={t.potExample} /></Field>
          {room}
          <fieldset>
            <legend className="label">{t.sensor}</legend>
            {free.length === 0 ? <p className="text-sm text-ink-2">{t.noFree}</p> : <SensorBoxes sensors={free} checked={sensorId ? [sensorId] : []} />}
          </fieldset>
          <div className="pc-more"><details>
            <summary>{t.fine}</summary>
            <div>
              {kind}
              {variety}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Field label={t.volume}><input className="input" name="volume_l" inputMode="decimal" placeholder={t.volumeHint} /></Field>
                <Field label={t.height}><input className="input" name="height_cm" inputMode="decimal" /></Field>
                <Field label={t.soil}><SoilSelect /></Field>
              </div>
              {moisture}
              {targets}
              {taken.length > 0 && (
                <fieldset>
                  <legend className="label">{t.moveSensor}</legend>
                  <SensorBoxes sensors={taken} checked={sensorId ? [sensorId] : []} />
                </fieldset>
              )}
              {notes}
            </div>
          </details></div>
        </>
      )}

      {/* bleibt beim Scrollen durch das lange Formular in Daumenreichweite (F27) */}
      <div className="pc-form-end">
        <button className="btn flex-1 sm:flex-none" disabled={pending}>{pending ? t.saving : plant ? t.save : t.create}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

export function RepotForm({ plantId }: { plantId: string }) {
  const [state, onSubmit, pending] = useFormAction(repot);
  const t = useMessages().plantForm;
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="plant_id" value={plantId} />
      <PotFields />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t.repottedOn}><input className="input" type="date" name="started_at" defaultValue={new Date().toISOString().slice(0, 10)} /></Field>
        <Field label={t.note}><input className="input" name="notes" placeholder={t.notePlaceholder} /></Field>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{t.saveRepot}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

export function DeletePlantButton({ plantId, name }: { plantId: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const t = useMessages().plantForm;
  return (
    <>
      <ConfirmButton
        className="btn-danger"
        disabled={pending}
        question={fmt(t.deleteQuestion, { name })}
        onConfirm={() =>
          start(async () => {
            const res = await deletePlant(plantId);
            if (res.ok) router.push("/rooms");
            else setError(res.error);
          })
        }
      >
        {pending ? t.deleting : t.delete}
      </ConfirmButton>
      {error && <p className="mt-2 m-field__error">{error}</p>}
    </>
  );
}

/** Photo → species via Claude. The photo is kept and becomes the plant's first diary photo. */
function FromPhoto({ onFound }: { onFound: (sp: Species | null, name: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState<string | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  // recognised, but not in the species list yet: offer to create it right here
  const [missing, setMissing] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const t = useMessages().plantForm;

  function pick(file: File | undefined) {
    if (!file) return;
    setNote(null);
    setMissing(null);
    start(async () => {
      try {
        const p = await uploadPhoto(file, "identify");
        setPath(p);
        const r = await identifyPhoto(p);
        if (!r.ok) return setNote({ ok: false, text: r.error });
        if (!r.name) return setNote({ ok: false, text: fmt(t.noPlant, { reason: r.reasoning }) });
        onFound(r.species, r.name);
        const sure = t[r.confidence];
        setNote({ ok: true, text: `${r.name} (${sure}): ${r.reasoning}` });
        if (!r.species) setMissing(r.name);
      } catch (e) {
        setNote({ ok: false, text: e instanceof Error ? e.message : t.uploadFailed });
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  return (
    <div className="space-y-1">
      {path && <input type="hidden" name="photo_path" value={path} />}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <button type="button" className="btn-ghost w-full" disabled={pending} onClick={() => input.current?.click()}>
        {pending ? t.identifying : path ? t.otherImage : t.fromImage}
      </button>
      {note && <p className={`text-xs ${note.ok ? "text-ink" : "text-danger"}`}>{note.text}</p>}
      {missing && (
        <button
          type="button"
          className="btn w-full"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await ensureSpecies(missing);
              if (!r.ok) return setNote({ ok: false, text: r.error });
              setMissing(null);
              onFound(r.species, missing);
            })
          }
        >
          {pending ? t.creatingSpecies : fmt(t.addSpecies, { name: missing })}
        </button>
      )}
      {missing && !pending && <p className="text-xs text-ink-2">{t.notListed}</p>}
    </div>
  );
}
