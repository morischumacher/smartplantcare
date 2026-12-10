// Der eine Lader der App: L2 „Wachsen“ (PLAN §5, Mo’s Standard E1). Umriss zeichnet sich, Ringe wachsen nacheinander
// aus dem Anker, alles zieht sich zurück (2,4 s). Reines SVG mit SMIL – kein JS, keine Bibliothek.
// Erscheint erst nach --mos-loader-delay (CSS), steht immer mit Text (role="status"), bei reduzierter Bewegung still.
import { MARKS, TILT, detail } from "../../vendor/mos-design/marks.js";
import { DefaultLabel } from "./loader-label";

const EASE = "0.32 0.72 0 1"; // --mos-ease
const DUR = "2.4s";

function Grow({ size }: { size: number }) {
  const m = MARKS.plantcare;
  const { rings, sw } = detail(size, m.rings);
  const [ax, ay] = m.anchor;
  return (
    <svg className="anim" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <g transform={`rotate(${TILT} 12 12)`} fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
        <path d={m.d} pathLength={100} strokeDasharray="100" strokeWidth={sw}>
          <animate
            attributeName="stroke-dashoffset"
            values="100;0;0;-100"
            keyTimes="0;0.35;0.8;1"
            calcMode="spline"
            keySplines={`${EASE};0 0 1 1;${EASE}`}
            dur={DUR}
            repeatCount="indefinite"
          />
        </path>
        {rings.map((f, i) => {
          const t0 = 0.2 + i * 0.08;
          const t1 = Math.min(t0 + 0.3, 0.78);
          return (
            <g key={f} transform={`translate(${ax} ${ay})`}>
              <g>
                <animateTransform
                  attributeName="transform"
                  type="scale"
                  values={`0;0;${f};${f};${f * 0.001}`}
                  keyTimes={`0;${t0.toFixed(2)};${t1.toFixed(2)};0.85;1`}
                  calcMode="spline"
                  keySplines={`0 0 1 1;${EASE};0 0 1 1;${EASE}`}
                  dur={DUR}
                  repeatCount="indefinite"
                />
                <path d={m.d} transform={`translate(${-ax} ${-ay})`} strokeWidth={sw} />
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function Still({ size }: { size: number }) {
  const m = MARKS.plantcare;
  const { sw } = detail(size, m.rings);
  return (
    <svg className="still" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={m.d} transform={`rotate(${TILT} 12 12)`} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinejoin="round" />
    </svg>
  );
}

/**
 * @param label  was lädt – immer sichtbar neben dem Zeichen
 * @param inline klein in einer Zeile (z. B. während eines KI-Schritts) statt als Fläche mit Mindesthöhe
 * @param className z. B. eine Höhe, damit der Platz der kommenden Inhalte schon reserviert ist
 */
export function Loader({ label, inline = false, className = "" }: { label?: React.ReactNode; inline?: boolean; className?: string }) {
  const size = inline ? 20 : 48;
  return (
    <div
      role="status"
      className={`mos-loader text-emerald-700 dark:text-emerald-400 ${inline ? "flex items-center gap-2 text-xs" : "flex flex-col items-center justify-center gap-3 text-sm"} ${className}`}
    >
      <Grow size={size} />
      <Still size={size} />
      <span className="text-stone-500">{label ?? <DefaultLabel />}</span>
    </div>
  );
}
