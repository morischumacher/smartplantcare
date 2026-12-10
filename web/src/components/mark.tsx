// Zeichen „Blatt“ aus dem gemeinsamen Paket (vendor/mos-design/marks.js, PLAN §5): Creme-Form auf Kachel in der
// App-Farbe, −14° gekippt, Ringe zum Ankerpunkt. Dekorativ (aria-hidden). Farben aus den Tokens (--mos-app-fill).
import { MARKS, TILT, detail, ring } from "../../vendor/mos-design/marks.js";

export function Mark({ size = 48, className }: { size?: number; className?: string }) {
  const m = MARKS.plantcare;
  const det = detail(size, m.rings);
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-mark="plantcare">
      <rect width="24" height="24" rx="5.3" fill="var(--mos-app-fill)" />
      <g transform={`rotate(${TILT} 12 12) translate(12 12) scale(.82) translate(-12 -12)`}>
        <path d={m.d} fill="var(--mos-cream)" />
        {det.rings.map((f) => (
          <path key={f} d={m.d} transform={ring(m.anchor, f)} fill="none" stroke="var(--mos-app-fill)" strokeWidth={det.sw / f} />
        ))}
      </g>
    </svg>
  );
}
