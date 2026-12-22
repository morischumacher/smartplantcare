/**
 * Kontrast der app-eigenen Farb-Paare (Loop 2, DoD A6) – hell und dunkel. Die Paare des Systems prüft die Homebase.
 * Werte kommen aus momacher.css und globals.css (Ton + Anteil), nichts ist hier doppelt eingetragen.
 *   node tools/check-contrast-app.mjs   (Teil von make check-design)
 */
import { readFileSync } from 'node:fs';

const vendor = readFileSync('web/vendor/mos-design/momacher.css', 'utf8');
const app = readFileSync('web/src/app/globals.css', 'utf8');
const [light, darkPart] = vendor.split('@media (prefers-color-scheme: dark)');
const vars = (css) => Object.fromEntries([...css.matchAll(/(--m-[\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]));
const L = vars(light);
const modes = { hell: L, dunkel: { ...L, ...vars(darkPart.slice(0, darkPart.indexOf('\n}'))) } };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => {
    const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
};

const leafVar = /--pc-leaf:\s*var\((--m-[\w-]+)\)/.exec(app)?.[1];
const mix = /--pc-leaf-tint:\s*color-mix\(in srgb, var\((--m-[\w-]+)\) (\d+)%, var\((--m-[\w-]+)\)\)/.exec(app);
if (!leafVar || !mix) throw new Error('check-contrast: --pc-leaf / --pc-leaf-tint nicht gefunden');

let bad = 0;
for (const [mode, v] of Object.entries(modes)) {
    const c = (n) => rgb(v[n]);
    const share = Number(mix[2]) / 100;
    const tint = c(mix[1]).map((x, i) => x * share + c(mix[3])[i] * (1 - share));
    const pairs = [
        ['Grün auf Papier (Quadrat, Punkt)', c(leafVar), c('--m-paper'), 3],
        ['Grün auf Grundriss-Boden', c(leafVar), c('--m-band'), 3],
        ['Blatt auf Pflanzenpunkt', c('--m-paper'), c(leafVar), 3],
        ['Grün auf Tönung (Platzhalter-Blatt)', c(leafVar), tint, 3],
        ['Beschriftung Möbel im Grundriss', c('--m-ink-2'), c('--m-rule'), 4.5],
        ['Beschriftung Pflanze im Grundriss', c('--m-ink'), c('--m-band'), 4.5],
        ['Heizung und Punkt ohne Daten auf Boden', c('--m-ink-3'), c('--m-band'), 3],
        ['Blatt auf Gieß-Quadrat', c('--m-on-orange'), c('--m-orange'), 3],
        ['Rand des Gieß-Quadrats auf Boden', c('--m-ink'), c('--m-band'), 3],
        ['Verlaufslinie auf Zielbereich', c('--m-chart-main'), tint, 4.5],
    ];
    for (const [name, a, b, min] of pairs) {
        const r = ratio(a, b);
        if (r < min) bad++;
        console.log(`${r < min ? 'FEHLER' : 'ok'}  ${mode}  ${name}: ${r.toFixed(2)} (≥ ${min})`);
    }
}
process.exit(bad ? 1 : 0);
