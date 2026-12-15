"use client";

import { ConfirmButton } from "@/components/confirm-button";
import { useState, useSyncExternalStore, useTransition } from "react";
import { addVacation, deleteRoom, saveWateringDays, deleteSensor, deleteVacation, ignoreSensor, restorePlant, unignoreSensor, saveNotifySettings, saveRoom, saveSensor, sendTestPush, type ActionResult } from "@/app/actions";
import { FormStatus, useFormAction } from "@/components/form-status";
import { useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";

type Option = { id: string; name: string };

export function RoomForm({
  room,
  hygrometers,
  hygrometerId,
}: {
  room?: { id: string; name: string; humidity_min: number; humidity_max: number };
  hygrometers: Option[];
  hygrometerId?: string | null;
}) {
  const [state, onSubmit, pending] = useFormAction(saveRoom);
  const t = useMessages().forms;
  const [deleting, start] = useTransition();
  return (
    <form onSubmit={onSubmit} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_2fr_auto]">
      {room && <input type="hidden" name="id" value={room.id} />}
      <label className="col-span-2 sm:col-span-1">
        <span className="label">{t.name}</span>
        <input className="input" name="name" defaultValue={room?.name} required placeholder={t.roomPlaceholder} />
      </label>
      <label>
        <span className="label">{t.humidityMin}</span>
        <input className="input" name="humidity_min" type="number" inputMode="numeric" defaultValue={room?.humidity_min ?? 40} />
      </label>
      <label>
        <span className="label">{t.max}</span>
        <input className="input" name="humidity_max" type="number" inputMode="numeric" defaultValue={room?.humidity_max ?? 60} />
      </label>
      <label className="col-span-2 sm:col-span-1">
        <span className="label">{t.hygrometer}</span>
        <select className="input" name="hygrometer_id" defaultValue={hygrometerId ?? ""}>
          <option value="">{t.none}</option>
          {hygrometers.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
      </label>
      <div className="col-span-2 flex gap-1 sm:col-span-1">
        <button className="btn" disabled={pending}>{room ? t.save : t.create}</button>
        {room && (
          <ConfirmButton
            disabled={deleting}
            question={fmt(t.deleteRoom, { name: room.name })}
            onConfirm={() => start(async () => void (await deleteRoom(room.id)))}
          >
            {t.delete}
          </ConfirmButton>
        )}
      </div>
      <div className="col-span-2 sm:col-span-5"><FormStatus state={state} /></div>
    </form>
  );
}

export function SensorForm({ sensor, rooms }: { sensor: { id: string; name: string | null; mac: string; type: string; room_id: string | null }; rooms: Option[] }) {
  const [state, onSubmit, pending] = useFormAction(saveSensor);
  const t = useMessages().forms;
  const [deleting, start] = useTransition();
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={sensor.id} />
      <label className="min-w-40 flex-1">
        <span className="label">{t.name}</span>
        <input className="input" name="name" defaultValue={sensor.name ?? ""} placeholder={sensor.mac} />
      </label>
      {sensor.type === "hygrometer" && (
        <label className="min-w-40 flex-1">
          <span className="label">{t.room}</span>
          <select className="input" name="room_id" defaultValue={sensor.room_id ?? ""}>
            <option value="">–</option>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
      )}
      {sensor.type !== "hygrometer" && <input type="hidden" name="room_id" value={sensor.room_id ?? ""} />}
      <button className="btn-ghost" disabled={pending}>{t.save}</button>
      <ConfirmButton
        disabled={deleting}
        question={t.ignoreQuestion}
        confirmLabel={t.ignoreYes}
        className="btn-ghost"
        onConfirm={() => start(async () => void (await ignoreSensor(sensor.id)))}
      >
        {t.ignore}
      </ConfirmButton>
      <ConfirmButton
        disabled={deleting}
        question={t.deleteSensor}
        onConfirm={() => start(async () => void (await deleteSensor(sensor.id)))}
      >
        {t.delete}
      </ConfirmButton>
      <FormStatus state={state} />
    </form>
  );
}

export function VacationForm() {
  const [state, onSubmit, pending] = useFormAction(addVacation);
  const t = useMessages().forms;
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <label><span className="label">{t.from}</span><input className="input" type="date" name="starts_on" required /></label>
      <label><span className="label">{t.to}</span><input className="input" type="date" name="ends_on" required /></label>
      <label className="min-w-40 flex-1"><span className="label">{t.note}</span><input className="input" name="notes" placeholder={t.notePlaceholder} /></label>
      <button className="btn" disabled={pending}>{t.add}</button>
      <FormStatus state={state} />
    </form>
  );
}

export function DeleteVacation({ id }: { id: string }) {
  const t = useMessages().forms;
  const [pending, start] = useTransition();
  return (
    <button className="text-xs text-stone-500 hover:text-rose-600" disabled={pending} onClick={() => start(async () => void (await deleteVacation(id)))}>
      {t.delete}
    </button>
  );
}

/** Random, hard-to-guess topic: anyone who knows the topic can read the notifications. */
function newTopic() {
  return `pflanzen-${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
}

/** Weekday toggles (ISO 1–7) for the shared watering routine. */
export function WateringDaysForm({ days }: { days: number[] }) {
  const [state, onSubmit, pending] = useFormAction(saveWateringDays);
  const [picked, setPicked] = useState(days);
  const t = useMessages().forms;
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {t.weekdays.split(",").map((label, i) => {
          const day = i + 1;
          const on = picked.includes(day);
          return (
            <label
              key={day}
              className={`flex size-11 cursor-pointer items-center justify-center rounded-full text-sm font-medium transition ${on ? "bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950" : "bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"}`}
            >
              <input
                type="checkbox"
                name="day"
                value={day}
                checked={on}
                onChange={() => setPicked((cur) => (on ? cur.filter((d) => d !== day) : [...cur, day]))}
                className="sr-only"
              />
              {label}
            </label>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <button className="btn" disabled={pending}>{t.save}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

export function NotifyForm({ settings }: { settings: { ntfy_topic: string | null; quiet_from: number | null; quiet_to: number | null } }) {
  const [state, onSubmit, pending] = useFormAction(saveNotifySettings);
  const t = useMessages().forms;
  const [topic, setTopic] = useState(settings.ntfy_topic ?? "");
  const [test, setTest] = useState<ActionResult | null>(null);
  const [testing, start] = useTransition();
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-56 flex-1">
          <span className="label">{t.topic}</span>
          <input className="input font-mono" name="ntfy_topic" value={topic} onChange={(e) => setTopic(e.target.value.trim())} placeholder={t.topicPlaceholder} />
        </label>
        {!topic && <button type="button" className="btn-ghost" onClick={() => setTopic(newTopic())}>{t.newTopic}</button>}
        {topic && <CopyButton text={topic} />}
        <button
          type="button"
          className="btn-ghost"
          disabled={testing || !topic}
          onClick={() => start(async () => setTest(await sendTestPush(topic)))}
        >
          {testing ? t.sending : t.sendTest}
        </button>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="w-28"><span className="label">{t.quietFrom}</span><input className="input" name="quiet_from" type="number" min="0" max="23" defaultValue={settings.quiet_from ?? ""} /></label>
        <label className="w-28"><span className="label">{t.quietTo}</span><input className="input" name="quiet_to" type="number" min="0" max="23" defaultValue={settings.quiet_to ?? ""} /></label>
        <button className="btn" disabled={pending}>{t.save}</button>
        <FormStatus state={state} />
      </div>
      {test && <FormStatus state={test} />}
    </form>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const t = useMessages().forms;
  return (
    <button
      type="button"
      className="btn-ghost"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {}
      }}
    >
      {copied ? t.copied : t.copy}
    </button>
  );
}

export function UnignoreSensor({ id }: { id: string }) {
  const t = useMessages().forms;
  const [pending, start] = useTransition();
  return (
    <button className="btn-ghost shrink-0" disabled={pending} onClick={() => start(async () => void (await unignoreSensor(id)))}>
      {pending ? "…" : t.restore}
    </button>
  );
}

export function RestorePlant({ id }: { id: string }) {
  const t = useMessages().forms;
  const [pending, start] = useTransition();
  return (
    <button className="btn-ghost shrink-0" disabled={pending} onClick={() => start(async () => void (await restorePlant(id)))}>
      {pending ? "…" : t.restore}
    </button>
  );
}

const noSubscribe = () => () => {};

/** The watering list for a plant sitter: preview, then share (iOS share sheet) or copy. */
export function SitterList({ text }: { text: string }) {
  // server render: no share button; the client adds it where the browser has a share sheet
  const t = useMessages().forms;
  const canShare = useSyncExternalStore(noSubscribe, () => "share" in navigator, () => false);
  return (
    <details className="group rounded-2xl border border-stone-200 dark:border-stone-800">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between p-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {t.sitter}
        <span className="text-xs font-normal text-stone-500 group-open:hidden">{t.show}</span>
      </summary>
      <div className="space-y-3 border-t border-stone-200 p-3 dark:border-stone-800">
        <pre className="font-sans text-sm whitespace-pre-wrap text-stone-700 dark:text-stone-300">{text}</pre>
        <div className="flex gap-2">
          {canShare && (
            <button type="button" className="btn" onClick={() => navigator.share({ text }).catch(() => {})}>
              {t.share}
            </button>
          )}
          <CopyButton text={text} />
        </div>
      </div>
    </details>
  );
}
