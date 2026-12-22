// Der eine Lader der App: `.m-loading` aus momacher (oranges Quadrat pulsiert, Text daneben; Mo’s Standard E1).
// Erscheint erst nach --pc-loader-delay (globals.css), steht immer mit Text (role="status"), bei reduzierter
// Bewegung steht das Quadrat still (momacher.css).
import { DefaultLabel } from "./loader-label";

/**
 * @param label  was lädt – immer sichtbar neben dem Quadrat
 * @param inline klein in einer Zeile (z. B. während eines KI-Schritts) statt als Fläche mit Mindesthöhe
 * @param className z. B. eine Höhe, damit der Platz der kommenden Inhalte schon reserviert ist
 */
export function Loader({ label, inline = false, className = "" }: { label?: React.ReactNode; inline?: boolean; className?: string }) {
  return (
    <div role="status" className={`pc-loader ${inline ? "" : "flex items-start pt-8"} ${className}`}>
      <span className="m-loading">
        <span className="m-dot" aria-hidden="true" />
        {label ?? <DefaultLabel />}
      </span>
    </div>
  );
}
