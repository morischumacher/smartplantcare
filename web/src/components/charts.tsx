"use client";

import type { HourPoint } from "@/lib/types";
import { fmt } from "@/lib/i18n/locale";
import { useLocale, useMessages } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n/locale";

// Verlauf der Messwerte nach Skill momacher-design §5/§6b: Linien im SVG (viewBox 0–100, non-scaling-stroke),
// jede Beschriftung als HTML – die Schrift bleibt bei jeder Breite gleich. Eine Reihe in Tinte, Zielbereich als
// Band, Gießen gestrichelt. Jeder Graph hat eine Textfassung (Tabelle je Tag, M16 F6).

type Props = {
  data: HourPoint[];
  target: { min: number; max: number };
  waterings: { ts: string; amount_ml: number | null }[];
  days: number;
  /** Serverzeit der Daten = rechter Rand des Graphen. */
  now: number;
};

type Key = "moisture" | "temperature" | "light";
type Pt = { t: number; v: number };

const DAY = 86_400_000;
const TZ = "Europe/Vienna";
const tag = (locale: Locale) => (locale === "en" ? "en-GB" : "de-DE");

const dayLabel = (t: number, days: number, locale: Locale) =>
  new Date(t).toLocaleDateString(tag(locale), days <= 7 ? { weekday: "short", timeZone: TZ } : { day: "numeric", month: "numeric", timeZone: TZ });

/** Linie als SVG-Pfad; Lücken über 3 h unterbrechen die Linie (fehlende Messwerte nicht verbinden). */
function path(points: Pt[], x: (t: number) => number, y: (v: number) => number): string {
  let d = "";
  points.forEach((p, i) => {
    const gap = i === 0 || p.t - points[i - 1].t > 3 * 3_600_000;
    d += `${gap ? "M" : "L"}${x(p.t).toFixed(2)} ${y(p.v).toFixed(2)}`;
  });
  return d;
}

/** Runde Achsen-Grenzen: drei Marken (unten, Mitte, oben). */
function scale(key: Key, values: number[], target?: { min: number; max: number }): [number, number] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  if (key === "moisture") return [0, Math.max(60, Math.ceil(Math.max(hi, target?.max ?? 0) / 10) * 10)];
  if (key === "temperature") return [Math.floor((lo - 2) / 2) * 2, Math.ceil((hi + 2) / 2) * 2];
  return [0, Math.max(100, Math.ceil(hi / 100) * 100)];
}

function useFormat(key: Key) {
  const locale = useLocale();
  return (v: number) => {
    if (key === "light") return v >= 1000 ? `${(v / 1000).toLocaleString(tag(locale), { maximumFractionDigits: 1 })}k` : `${Math.round(v)}`;
    return `${Math.round(v * (key === "temperature" ? 10 : 1)) / (key === "temperature" ? 10 : 1)}`.replace(".", locale === "de" ? "," : ".");
  };
}

const UNIT: Record<Key, string> = { moisture: "%", temperature: "°C", light: "lx" };

function Chart({
  name,
  k,
  data,
  domain,
  days,
  target,
  waterings = [],
}: {
  name: string;
  k: Key;
  data: HourPoint[];
  domain: [number, number];
  days: number;
  target?: { min: number; max: number };
  waterings?: { ts: string; amount_ml: number | null }[];
}) {
  const m = useMessages();
  const locale = useLocale();
  const f = useFormat(k);
  const points: Pt[] = data
    .filter((p) => p[k] !== null)
    .map((p) => ({ t: new Date(p.hour).getTime(), v: p[k] as number }))
    .filter((p) => p.t >= domain[0] && p.t <= domain[1]);
  const [lo, hi] = scale(k, points.length ? points.map((p) => p.v) : [0], target);
  const x = (t: number) => ((t - domain[0]) / (domain[1] - domain[0])) * 100;
  const y = (v: number) => 100 - ((v - lo) / (hi - lo || 1)) * 100;
  const last = points.at(-1);
  const ticks = [hi, (hi + lo) / 2, lo];

  // Tage für die x-Achse und die Textfassung (Mitternacht Wien ≈ lokale Mitternacht des Servers reicht für Etiketten).
  const first = new Date(domain[0]);
  first.setHours(24, 0, 0, 0);
  const dayStarts = Array.from({ length: days }, (_, i) => first.getTime() + i * DAY).filter((t) => t <= domain[1]);
  const step = days <= 7 ? 1 : Math.ceil(dayStarts.length / 5);
  const xLabels = dayStarts.filter((_, i) => i % step === 0);
  const rows = [domain[0], ...dayStarts]
    .map((start) => {
      const vs = points.filter((p) => p.t >= start && p.t < start + DAY).map((p) => p.v);
      return vs.length ? { start, min: Math.min(...vs), max: Math.max(...vs) } : null;
    })
    .filter((r) => r !== null);

  return (
    <figure className="m-chart pc-target">
      <figcaption className="m-label">
        <span>
          {name} ({UNIT[k]})
        </span>
        {last && (
          <span className="flex items-center gap-2 text-ink" aria-hidden="true">
            <span className="m-dot" />
            {f(last.v)}
          </span>
        )}
      </figcaption>
      <div
        className="m-chart__plot"
        role="img"
        aria-label={fmt(m.charts.summary, { name, days, value: last ? `${f(last.v)} ${UNIT[k]}` : "–" })}
      >
        {ticks.map((v) => (
          <span key={v} className="m-chart__y" style={{ top: `${y(v)}%` }} aria-hidden="true">
            {f(v)}
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {target && (
            <rect className="m-chart__zone" x="0" width="100" y={y(Math.min(hi, target.max))} height={Math.max(0, y(target.min) - y(Math.min(hi, target.max)))} />
          )}
          {ticks.map((v) => (
            <line key={v} className="m-chart__grid" x1="0" x2="100" y1={y(v)} y2={y(v)} strokeWidth="1" />
          ))}
          {waterings
            .map((w) => x(new Date(w.ts).getTime()))
            .filter((wx) => wx >= 0 && wx <= 100)
            .map((wx, i) => (
              <line key={i} className="m-chart__compare" x1={wx} x2={wx} y1="0" y2="100" strokeWidth="1" strokeDasharray="3 3" />
            ))}
          {points.length > 0 && <path className="m-chart__line" d={path(points, x, y)} strokeWidth="2" />}
        </svg>
        {last && (
            <span className="m-chart__pin" style={{ left: `calc(var(--m-chart-axis) + (100% - var(--m-chart-axis)) * ${x(last.t) / 100})`, top: `${y(last.v)}%` }} aria-hidden="true" />
        )}
      </div>
      <div className="m-chart__x" aria-hidden="true">
        {xLabels.map((t) => (
          <span key={t}>{dayLabel(t, days, locale)}</span>
        ))}
      </div>
      {k === "moisture" && (
        <p className="m-legend">
          <span>
            <span className="m-legend__key pc-key-line" aria-hidden="true" />
            {m.charts.moistureShort}
          </span>
          {target && (
            <span>
              <span className="m-legend__key pc-key-zone" aria-hidden="true" />
              {m.charts.target} {target.min}–{target.max} %
            </span>
          )}
          {waterings.length > 0 && (
            <span>
              <span className="m-legend__key pc-key-dash" aria-hidden="true" />
              {m.charts.watered}
            </span>
          )}
        </p>
      )}
      <table className="m-sr">
        <caption>{name}</caption>
        <thead>
          <tr>
            <th scope="col">{m.charts.day}</th>
            <th scope="col">{m.charts.min}</th>
            <th scope="col">{m.charts.max}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.start}>
              <th scope="row">{dayLabel(r.start, 30, locale)}</th>
              <td>
                {f(r.min)} {UNIT[k]}
              </td>
              <td>
                {f(r.max)} {UNIT[k]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function SensorCharts({ data, target, waterings, days, now }: Props) {
  const m = useMessages();
  if (data.length === 0) return <p className="m-empty">{m.charts.empty}</p>;
  const domain: [number, number] = [now - days * DAY, now];
  return (
    <div className="flex flex-col gap-10">
      <Chart name={m.charts.moisture} k="moisture" data={data} domain={domain} days={days} target={target} waterings={waterings} />
      <div className="grid gap-10 sm:grid-cols-2">
        <Chart name={m.charts.temperature} k="temperature" data={data} domain={domain} days={days} />
        <Chart name={m.charts.light} k="light" data={data} domain={domain} days={days} />
      </div>
    </div>
  );
}
