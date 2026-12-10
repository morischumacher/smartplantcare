"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ensureSpecies, loadSpeciesImages, saveSpecies, type ActionResult } from "@/app/actions";
import { FormStatus, useFormAction } from "@/components/form-status";
import { ChevronIcon, LeafIcon, SparkIcon } from "@/components/icons";
import { normalize } from "@/lib/search";
import { num } from "@/lib/format";
import type { Species } from "@/lib/types";
import { NAV_FORWARD } from "@/components/page-transition";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";

export function SpeciesImage({ species, className = "" }: { species: Pick<Species, "image_url" | "common_name_de">; className?: string }) {
  return species.image_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={species.image_url} alt={species.common_name_de} className={`object-cover ${className}`} loading="lazy" />
  ) : (
    <div className={`flex items-center justify-center bg-emerald-50 text-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-800 ${className}`}>
      <LeafIcon className="size-1/3" />
    </div>
  );
}

export function ImageCredit({ species }: { species: Species }) {
  const t = useMessages().speciesUi;
  if (!species.image_url) return null;
  return (
    <p className="text-[11px] text-stone-500">
      {t.photo}{" "}
      <a href={species.image_source_url ?? "#"} target="_blank" rel="noreferrer" className="underline">
        {species.image_author ?? "Wikimedia Commons"}
      </a>
      {species.image_license && `, ${species.image_license}`}
    </p>
  );
}

export function SpeciesBrowser({ species }: { species: Species[] }) {
  const [q, setQ] = useState("");
  const t = useMessages().speciesUi;
  const locale = useLocale();
  const shown = useMemo(() => {
    const n = normalize(q);
    if (!n) return species;
    return species.filter((s) => [s.common_name_de, s.scientific_name, ...s.aliases].some((x) => normalize(x).includes(n)));
  }, [q, species]);
  const missingImages = species.filter((s) => !s.image_checked_at).length;

  return (
    <div className="space-y-4">
      {/* one field: search, and when nothing matches, add what was typed as a new species */}
      <input className="input" type="search" placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.length === 0 && (
        <div className="card space-y-3 p-4">
          <p className="text-sm text-stone-500">{fmt(t.notYet, { q })}</p>
          <AddSpecies name={q} />
        </div>
      )}
      {shown.length > 0 && <ul className="card divide-y divide-stone-100 overflow-hidden dark:divide-stone-800">
        {shown.map((s) => (
          <li key={s.id}>
            <Link href={`/species/${s.id}`} transitionTypes={NAV_FORWARD} className="row group flex items-center gap-3 px-4 py-2.5 hover:bg-stone-50 active:bg-stone-100 dark:hover:bg-stone-800/40 dark:active:bg-stone-800">
              <SpeciesImage species={s} className="size-12 shrink-0 rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium group-hover:text-emerald-700 dark:group-hover:text-emerald-400">{s.common_name_de}</span>
                <span className="block truncate text-xs text-stone-500">
                  <span className="italic">{s.scientific_name}</span> · {t.moisture} {num(s.moisture_min, 0, locale)}–{num(s.moisture_max, 0, locale)} %{s.winter_rest && ` · ${t.winterRest}`}
                </span>
              </span>
              {s.source === "ai" && <span className="shrink-0 rounded bg-violet-100 px-1 text-xs text-violet-700 dark:bg-violet-500/20 dark:text-violet-200">{t.ai}</span>}
              <ChevronIcon className="size-4 shrink-0 text-stone-300 dark:text-stone-600" />
            </Link>
          </li>
        ))}
      </ul>}
      {missingImages > 0 && <LoadImages count={missingImages} />}
    </div>
  );
}

function AddSpecies({ name }: { name: string }) {
  const router = useRouter();
  const t = useMessages().speciesUi;
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <button
        className="btn w-full sm:w-auto"
        disabled={pending || name.trim().length < 2}
        onClick={() =>
          start(async () => {
            const r = await ensureSpecies(name);
            if (!r.ok) return setState(r);
            router.push(`/species/${r.species.id}`);
          })
        }
      >
        <SparkIcon className="size-4" /> {pending ? t.writingProfile : fmt(t.addNew, { name: name.trim() })}
      </button>
      <FormStatus state={state} />
    </div>
  );
}

function LoadImages({ count }: { count: number }) {
  const t = useMessages().speciesUi;
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <button className="btn-ghost" disabled={pending} onClick={() => start(async () => setState(await loadSpeciesImages()))}>
        {pending ? t.loadingImages : fmt(t.loadImages, { n: count })}
      </button>
      <FormStatus state={state} />
    </div>
  );
}

export function SpeciesForm({ species: s }: { species: Species }) {
  const [state, onSubmit, pending] = useFormAction(saveSpecies);
  const t = useMessages().speciesUi;
  const field = (name: keyof Species, label: string) => (
    <label>
      <span className="label">{label}</span>
      <input className="input" name={name} inputMode="decimal" defaultValue={(s[name] as number | null) ?? ""} />
    </label>
  );
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="id" value={s.id} />
      <label className="block">
        <span className="label">{t.germanName}</span>
        <input className="input" name="common_name_de" defaultValue={s.common_name_de} />
      </label>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {field("moisture_min", t.moistureMin)}
        {field("moisture_max", t.moistureMax)}
        {field("light_min_lux", t.lightMin)}
        {field("light_max_lux", t.lightMax)}
        {field("temp_min_c", t.tempMin)}
        {field("temp_max_c", t.tempMax)}
        {field("humidity_min", t.humidityMin)}
        {field("humidity_max", t.humidityMax)}
        {field("conductivity_min", t.ecMin)}
        {field("conductivity_max", t.ecMax)}
        {field("fertilize_every_days", t.fertilizeEvery)}
        {field("winter_moisture_min", t.winterMoisture)}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="winter_rest" defaultChecked={s.winter_rest} className="accent-emerald-600" /> {t.winterRestLong}
      </label>
      <label className="block">
        <span className="label">{t.careNotes}</span>
        <textarea className="input" name="care_notes" rows={3} defaultValue={s.care_notes ?? ""} />
      </label>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{t.save}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

/** Species dropdown with search-as-you-type over all names; `onPick` gets the chosen species. */
export function SpeciesSelect({
  species,
  value,
  onChange,
  name,
  label,
}: {
  species: Species[];
  value: string | null;
  onChange: (s: Species | null) => void;
  name?: string;
  label?: string;
}) {
  const t = useMessages().speciesUi;
  return (
    <select
      className="input"
      aria-label={label ?? t.species}
      name={name}
      value={value ?? ""}
      onChange={(e) => onChange(species.find((s) => s.id === e.target.value) ?? null)}
    >
      <option value="">{t.pick}</option>
      {species.map((s) => (
        <option key={s.id} value={s.id}>
          {s.common_name_de} ({s.scientific_name})
        </option>
      ))}
    </select>
  );
}
