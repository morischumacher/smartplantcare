import { ImageResponse } from "next/og";
import { MARKS, TILT, detail, ring } from "../../vendor/mos-design/marks.js";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Gleiches Zeichen wie icon.svg (tools/make-icon.mjs): Creme-Blatt auf grüner Kachel. iOS rundet die Ecken selbst.
const FILL = "#276b41";
const CREAM = "#fff8f0";

export default function AppleIcon() {
  const m = MARKS.plantcare;
  const det = detail(180, m.rings);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: FILL }}>
        <svg width="180" height="180" viewBox="0 0 24 24">
          <g transform={`rotate(${TILT} 12 12) translate(12 12) scale(.82) translate(-12 -12)`}>
            <path d={m.d} fill={CREAM} />
            {det.rings.map((f) => (
              <path key={f} d={m.d} transform={ring(m.anchor, f)} fill="none" stroke={FILL} strokeWidth={det.sw / f} />
            ))}
          </g>
        </svg>
      </div>
    ),
    size,
  );
}
