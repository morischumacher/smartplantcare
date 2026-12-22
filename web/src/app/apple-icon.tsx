import { ImageResponse } from "next/og";
import { DOT, MARKS, STROKE, TILE } from "../../vendor/mos-design/momacher-marks.js";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Gleiches Zeichen wie icon.svg (tools/make-icon.mjs), volle weiße Fläche – iOS rundet die Ecken selbst.
export default function AppleIcon() {
  const [x, y, a] = DOT;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: TILE.light.bg }}>
        <svg width="180" height="180" viewBox="0 0 24 24">
          <path d={MARKS.plantcare.d} fill="none" stroke={TILE.light.line} strokeWidth={STROKE} strokeLinecap="square" />
          <rect x={x} y={y} width={a} height={a} fill={TILE.dot} />
        </svg>
      </div>
    ),
    size,
  );
}
