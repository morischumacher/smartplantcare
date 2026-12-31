"use client";

import { useEffect, useRef, useState } from "react";
import { DropIcon } from "@/components/icons";
import type { Photo } from "@/lib/data";
import { date, num } from "@/lib/format";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import { linePath, months, REM_PER_DAY, seasonStart, type StripPoint, visiblePhotos, weeks, YEAR } from "@/lib/strip";

const DAY = 86_400_000;

type Props = {
  points: StripPoint[];
  waterings: { ts: string; amount_ml: number | null }[];
  photos: Photo[];
  /** when she got a new pot */
  pots: string[];
  target: { min: number; max: number };
  now: number;
  onPhoto: (id: string) => void;
};

/** Her history: photos above the curve, waterings as drops, from left to right, today at the right edge. */
export function HistoryStrip({ points: all, waterings, photos, pots, target, now, onPhoto }: Props) {
  const M = useMessages();
  const t = M.plantPage;
  const locale = useLocale();
  const [range, setRange] = useState<"season" | "year">("season");
  const box = useRef<HTMLDivElement>(null);
  const season = seasonStart(now);
  const from = range === "year" ? now - YEAR : season.t;

  // today is what one wants to see first
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [range]);

  const x = (time: number) => ((time - from) / (now - from)) * 100;
  const within = (iso: string) => Date.parse(iso) >= from && Date.parse(iso) <= now;
  const points = all.filter(([time]) => time >= from);
  const top = Math.min(100, Math.max(target.max * 1.15, ...points.map((p) => p[1])));
  const y = (v: number) => 100 - (v / top) * 100;
  const given = waterings.filter((w) => within(w.ts));
  const last = points.at(-1);
  const month = (time: number) => new Date(time).toLocaleDateString(locale === "en" ? "en-GB" : "de-AT", { month: "short", timeZone: "UTC" });
  const place = (time: number) => ({ "--x": `${x(time)}%` }) as React.CSSProperties;

  return (
    <>
      <div className="pc-switch" role="group" aria-label={t.range}>
        <button type="button" aria-pressed={range === "season"} onClick={() => setRange("season")}>{season.month === 10 ? t.since10 : t.since4}</button>
        <button type="button" aria-pressed={range === "year"} onClick={() => setRange("year")}>{t.year}</button>
      </div>
      {points.length === 0 && photos.length === 0 && given.length === 0 ? (
        <p className="pc-note">{t.stripEmpty}</p>
      ) : (
        <>
          <div ref={box} className="pc-strip" tabIndex={0} role="group" aria-label={t.history}>
            <div className="pc-strip__in" style={{ "--w": `${((now - from) / DAY) * REM_PER_DAY}rem` } as React.CSSProperties}>
              {visiblePhotos(photos, from, now).map((p) => (
                <button key={p.id} type="button" className="pc-strip__photo" style={place(Date.parse(p.taken_at))} aria-label={fmt(t.photoOf, { date: date(p.taken_at, locale) })} onClick={() => onPhoto(p.id)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.url && <img src={p.url} alt="" loading="lazy" decoding="async" />}
                </button>
              ))}
              <div
                className="pc-strip__plot pc-target"
                role="img"
                aria-label={fmt(t.stripAria, { n: given.length, value: last ? fmt(t.stripValue, { value: num(last[1], 0, locale) }) : "" })}
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <rect className="m-chart__zone" x="0" width="100" y={y(target.max)} height={y(target.min) - y(target.max)} />
                  {given.map((w) => <line key={w.ts} className="m-chart__grid" x1={x(Date.parse(w.ts))} x2={x(Date.parse(w.ts))} y1="0" y2="100" strokeWidth="1" />)}
                  {pots.filter(within).map((p) => <line key={p} className="m-chart__compare" x1={x(Date.parse(p))} x2={x(Date.parse(p))} y1="0" y2="100" strokeWidth="1" strokeDasharray="3 3" />)}
                  <path className="m-chart__line" d={linePath(points, x, y)} strokeWidth="2" />
                </svg>
                {given.map((w) => <span key={w.ts} className="pc-strip__drop" style={place(Date.parse(w.ts))} aria-hidden="true"><DropIcon className="size-3" /></span>)}
              </div>
              <div className="pc-strip__months" aria-hidden="true">
                {months(from, now).map((time) => <span key={time} style={place(time)}>{month(time)}</span>)}
              </div>
              {pots.filter(within).map((p) => <span key={p} className={`pc-strip__pot ${x(Date.parse(p)) > 50 ? "pc-strip__pot--left" : ""}`} style={place(Date.parse(p))}>{t.newPot}</span>)}
            </div>
          </div>
          <p className="pc-note">{t.stripHint}{range === "year" && ` ${t.stripSwipe}`}</p>
          <table className="m-sr">
            <caption>{M.charts.moisture}</caption>
            <thead><tr><th scope="col">{t.week}</th><th scope="col">{M.charts.min}</th><th scope="col">{M.charts.max}</th></tr></thead>
            <tbody>
              {weeks(points, from).map((w) => (
                <tr key={w.start}><th scope="row">{date(new Date(w.start).toISOString(), locale)}</th><td>{num(w.min, 0, locale)} %</td><td>{num(w.max, 0, locale)} %</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
