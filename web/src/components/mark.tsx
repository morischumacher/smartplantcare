// Zeichen „Blatt“ aus momacher (vendor/mos-design/momacher-marks.js): weiße Kachel (nicht sensibel), Linie in Tinte,
// oranges Quadrat oben rechts. Markup nach Skill momacher-design §2. Dekorativ (aria-hidden).
import { DOT, MARKS, STROKE, TILE_RX } from "../../vendor/mos-design/momacher-marks.js";

const SIZE = { s: "m-tile--s", m: "", l: "m-tile--l" } as const;

export function Mark({ size = "s", className = "" }: { size?: keyof typeof SIZE; className?: string }) {
  const [x, y, a] = DOT;
  return (
    <svg className={`m-tile ${SIZE[size]} ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-mark="plantcare">
      <rect className="m-tile__bg" x="0.25" y="0.25" width="23.5" height="23.5" rx={TILE_RX} strokeWidth="0.5" />
      <path className="m-tile__line" d={MARKS.plantcare.d} strokeWidth={STROKE} strokeLinecap="square" />
      <rect className="m-tile__dot" x={x} y={y} width={a} height={a} />
    </svg>
  );
}
