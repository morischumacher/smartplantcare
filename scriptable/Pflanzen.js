// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-green; icon-glyph: leaf;

// Mo’s Plant Care – Widget für Scriptable (iPhone). Liest die kompakte Übersicht der Edge Function `summary`
// und zeigt, welche Pflanzen Wasser brauchen. Größen: klein, mittel, groß und Sperrbildschirm.
// Aussehen nach Mo’s Design: Papier-Grund, ein Grün als Akzent, das Blatt-Zeichen aus `vendor/mos-design/marks.js`.
//
// Einrichtung: Skript in Scriptable einmal direkt starten – es fragt nach dem Read-Token
// (SUMMARY_TOKEN) und der Adresse der Web-App und legt beides im Schlüsselbund ab. Später zeigt ein
// Start in der App eine Vorschau oder ändert die Einstellungen.

const SUMMARY_URL = "https://zvymcgkkjrfxqoartwrp.supabase.co/functions/v1/summary?view=compact";
const WEB_DEFAULT = "https://plantcare.momacher.com";
const TOKEN_KEY = "plants.summary-token";
const WEB_KEY = "plants.web-url";
const CACHE_FILE = "plants-summary.json";
const REFRESH_MIN = 15;

// Farben wie in der Web-App (hell / dunkel); Text mindestens 4,5 : 1 auf dem Grund.
const dyn = (light, dark) => Color.dynamic(new Color(light), new Color(dark));
const BG = dyn("#f7f6f1", "#141411");
const TEXT = dyn("#1f1e1a", "#f7f6f1");
const MUTED = dyn("#68635a", "#a5a091");
const GREEN = dyn("#276b41", "#82bb93");
const STATUS = {
  water_now: { label: "Gießen", color: dyn("#b4462a", "#f0937a"), bar: "#c25637", symbol: "drop.fill" },
  water_soon: { label: "Bald", color: dyn("#8a5a06", "#e0b85a"), bar: "#d5a434", symbol: "drop" },
  no_data: { label: "Keine Daten", color: MUTED, bar: "#a5a091", symbol: "wifi.slash" },
  ok: { label: "Gut", color: GREEN, bar: "#2f8a55", symbol: "leaf.fill" },
};
const ALERT = {
  critical: STATUS.water_now.color,
  warning: STATUS.water_soon.color,
  symbol: { humidity: "humidity.fill", temperature: "thermometer.medium", silent: "wifi.slash" },
};
// Blatt-Zeichen „Plant Care“ (24er-Raster), gleiche Form wie Web-App und Homebase-Kachel.
const LEAF = [[4, 20.4], [3.2, 13, 8.2, 4.8, 20.6, 3.4], [21, 10.6, 16.8, 18.6, 9.6, 19.9], [7.6, 20.3, 5.6, 20.6, 4.6, 20.3], [4.4, 20.4, 4.2, 20.4, 4, 20.4]];

// --- Setup -------------------------------------------------------------------

async function ask(title, message, placeholder, current) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addTextField(placeholder, current ?? "");
  a.addAction("Speichern");
  a.addCancelAction("Abbrechen");
  if ((await a.presentAlert()) === -1) return null;
  return a.textFieldValue(0).trim() || null;
}

async function setup() {
  const token = await ask("Read-Token", "SUMMARY_TOKEN aus Supabase (Edge Functions → Secrets).", "Token", null);
  if (token) Keychain.set(TOKEN_KEY, token);
  const web = await ask("Web-App", "Adresse der Web-App, wird beim Antippen geöffnet.", WEB_DEFAULT, Keychain.contains(WEB_KEY) ? Keychain.get(WEB_KEY) : WEB_DEFAULT);
  if (web) Keychain.set(WEB_KEY, web.replace(/\/$/, ""));
}

// --- Data --------------------------------------------------------------------

function cache() {
  const fm = FileManager.local();
  return { fm, path: fm.joinPath(fm.cacheDirectory(), CACHE_FILE) };
}

/** Fresh data, or the last good response when offline (marked as stale). */
async function load() {
  const { fm, path } = cache();
  try {
    if (!Keychain.contains(TOKEN_KEY)) throw new Error("Kein Token – Skript in Scriptable einmal starten.");
    const req = new Request(SUMMARY_URL);
    req.headers = { "x-read-token": Keychain.get(TOKEN_KEY) };
    req.timeoutInterval = 20;
    const data = await req.loadJSON();
    if (req.response.statusCode !== 200) throw new Error(data.error ?? `HTTP ${req.response.statusCode}`);
    fm.writeString(path, JSON.stringify(data));
    return { data, stale: false, error: null };
  } catch (e) {
    if (fm.fileExists(path)) return { data: JSON.parse(fm.readString(path)), stale: true, error: String(e.message ?? e) };
    return { data: null, stale: true, error: String(e.message ?? e) };
  }
}

// --- Formatting --------------------------------------------------------------

function ago(iso) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "gerade eben";
  if (min < 60) return `vor ${min} Min.`;
  const h = Math.round(min / 60);
  return h < 24 ? `vor ${h} Std.` : `vor ${Math.round(h / 24)} T.`;
}

function until(iso) {
  if (!iso) return null;
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86400000);
  if (days <= 0) return "heute";
  if (days === 1) return "morgen";
  return `in ${days} T.`;
}

const moisture = (p) => (p.moisture === null ? "–" : `${p.moisture} %`);
const urgent = (data) => data.plants.filter((p) => p.status === "water_now" || p.status === "water_soon");
// climate alerts come from the backend (older responses have none)
const alerts = (data) => data.alerts ?? [];
const alertTitle = (a) => `${a.room}: ${a.message.split(" (")[0]}`;
/** The number on small and lock-screen widgets: the same thing the headline says, plants to water now, else alerts. */
const todo = (data) => data.plants.filter((p) => p.status === "water_now").length || alerts(data).length;

/** Most urgent first: water now, climate, water soon. */
function headline(data) {
  const now = data.plants.filter((p) => p.status === "water_now").length;
  if (now > 0) return now === 1 ? "1 Pflanze gießen" : `${now} Pflanzen gießen`;
  const a = alerts(data)[0];
  if (a) return alertTitle(a);
  const soon = data.plants.filter((p) => p.status === "water_soon").length;
  if (soon > 0) return soon === 1 ? "1 Pflanze bald" : `${soon} Pflanzen bald`;
  if (data.plants.length > 0 && data.plants.every((p) => p.status === "no_data")) return "Keine Sensordaten";
  return "Alles gut";
}

// --- Drawing -----------------------------------------------------------------

/** Mo’s Blatt-Zeichen als Bild (Bilder kennen kein Hell/Dunkel: ein Grün, das auf beiden Gründen trägt). */
function leaf() {
  const dc = new DrawContext();
  dc.size = new Size(24, 24);
  dc.opaque = false;
  dc.respectScreenScale = true;
  const p = new Path();
  const [start, ...curves] = LEAF;
  p.move(new Point(start[0], start[1]));
  for (const [c1x, c1y, c2x, c2y, x, y] of curves) p.addCurve(new Point(x, y), new Point(c1x, c1y), new Point(c2x, c2y));
  p.closeSubpath();
  dc.addPath(p);
  dc.setFillColor(new Color("#2f8a55"));
  dc.fillPath();
  return dc.getImage();
}

function addLeaf(stack, size) {
  const img = stack.addImage(leaf());
  img.imageSize = new Size(size, size);
  return img;
}

/** Feuchte als schmaler Balken: Spur grau, Füllung in der Farbe des Status. */
function bar(stack, p, width) {
  const dc = new DrawContext();
  dc.size = new Size(width, 6);
  dc.opaque = false;
  dc.respectScreenScale = true;
  const track = new Path();
  track.addRoundedRect(new Rect(0, 0, width, 6), 3, 3);
  dc.addPath(track);
  dc.setFillColor(new Color("#a5a091", 0.3));
  dc.fillPath();
  if (p.moisture !== null) {
    const fill = new Path();
    fill.addRoundedRect(new Rect(0, 0, Math.max(6, (width * Math.min(100, p.moisture)) / 100), 6), 3, 3);
    dc.addPath(fill);
    dc.setFillColor(new Color(STATUS[p.status].bar));
    dc.fillPath();
  }
  const img = stack.addImage(dc.getImage());
  img.imageSize = new Size(width, 6);
  return img;
}

function symbol(name, size, color, stack) {
  const img = stack.addImage(SFSymbol.named(name).image);
  img.imageSize = new Size(size, size);
  img.tintColor = color;
  return img;
}

function text(stack, value, size, { bold = false, weight = null, color = TEXT, lines = 1 } = {}) {
  const t = stack.addText(value);
  t.font = weight === "semibold" ? Font.semiboldSystemFont?.(size) ?? Font.boldSystemFont(size)
    : bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = lines;
  t.minimumScaleFactor = 0.8;
  return t;
}

/** Kopfzeile: Zeichen + Name der App, rechts optional ein Raumwert. */
function header(w, right) {
  const head = w.addStack();
  head.layoutHorizontally();
  head.centerAlignContent();
  head.spacing = 5;
  addLeaf(head, 14);
  text(head, "Plant Care", 12, { weight: "semibold", color: MUTED });
  head.addSpacer();
  if (right) text(head, right, 11, { color: MUTED });
}

function plantRow(stack, p, size, withBar) {
  const row = stack.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  row.spacing = 8;
  symbol(STATUS[p.status].symbol, size - 1, STATUS[p.status].color, row);
  text(row, p.name, size, { bold: p.status === "water_now" });
  row.addSpacer();
  if (withBar) bar(row, p, 44);
  const detail = p.status === "water_now" && p.ml ? `${moisture(p)} · ${p.ml} ml` : moisture(p);
  text(row, detail, size - 1, { color: p.status === "water_now" ? STATUS.water_now.color : MUTED, bold: p.status === "water_now" });
}

function alertRow(stack, a, size) {
  const row = stack.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  row.spacing = 8;
  symbol(ALERT.symbol[a.kind] ?? "exclamationmark.triangle.fill", size - 1, ALERT[a.severity] ?? ALERT.warning, row);
  text(row, a.room, size, { bold: a.severity === "critical" });
  row.addSpacer();
  text(row, a.message, size - 1, { color: MUTED });
}

/** Alter nur, wenn es etwas bedeutet: offline oder länger als zwei Abrufe her. */
function footer(w, data, stale) {
  const old = Date.now() - new Date(data.generated_at).getTime() > 2 * REFRESH_MIN * 60000;
  if (!stale && !old) return;
  w.addSpacer(4);
  text(w, `${stale ? "offline · " : ""}${ago(data.generated_at)}`, 10, { color: MUTED });
}

/** Farbe der großen Zahl: rot bei „gießen“, ocker bei Klima/bald, sonst grün. */
function heroColor(data) {
  if (data.plants.some((p) => p.status === "water_now")) return STATUS.water_now.color;
  if (todo(data) > 0) return STATUS.water_soon.color;
  return GREEN;
}

function small(w, data, stale) {
  const top = urgent(data)[0] ?? data.plants[0];
  const alert = alerts(data)[0];
  // a climate alert outranks "water soon", not "water now"
  const showAlert = alert && top?.status !== "water_now";
  const head = w.addStack();
  head.layoutHorizontally();
  head.centerAlignContent();
  addLeaf(head, 18);
  head.addSpacer();
  text(head, String(todo(data)), 34, { bold: true, color: heroColor(data) });
  w.addSpacer();
  text(w, headline(data), 15, { bold: true, lines: 2 });
  w.addSpacer(2);
  if (showAlert) {
    text(w, alert.message, 12, { color: MUTED, lines: 2 });
  } else if (top && top.status !== "ok" && top.status !== "no_data") {
    text(w, `${top.name} · ${moisture(top)}`, 12, { color: MUTED });
    if (top.ml) text(w, `${top.ml} ml`, 12, { bold: true, color: STATUS[top.status].color });
  } else if (top) {
    const next = data.plants.map((p) => p.next).filter(Boolean).sort()[0];
    if (next) text(w, `Nächstes Gießen ${until(next)}`, 12, { color: MUTED, lines: 2 });
  }
  footer(w, data, stale);
}

function list(w, data, stale, max, large) {
  // rows: water now, climate alerts, then the rest of the plants
  const now = data.plants.filter((p) => p.status === "water_now");
  const rest = data.plants.filter((p) => p.status !== "water_now");
  const rows = [...now.map((p) => ["plant", p]), ...alerts(data).map((a) => ["alert", a]), ...rest.map((p) => ["plant", p])];
  const room = data.rooms.find((r) => r.humidity !== null);
  // what does not fit is counted in the header, so every row keeps its place
  header(w, rows.length > max ? `+ ${rows.length - max} weitere` : room ? `${room.name} ${room.humidity} %` : null);
  w.addSpacer(large ? 10 : 6);
  text(w, headline(data), large ? 20 : 17, { bold: true, color: todo(data) > 0 ? heroColor(data) : TEXT });
  w.addSpacer(large ? 10 : 6);
  for (const [kind, item] of rows.slice(0, max)) {
    if (kind === "plant") plantRow(w, item, 13, large);
    else alertRow(w, item, 13);
    w.addSpacer(large ? 8 : 3);
  }
  w.addSpacer();
  footer(w, data, stale);
}

function lockScreen(w, data, family) {
  const now = data.plants.filter((p) => p.status === "water_now").length;
  if (family === "accessoryInline") {
    text(w, now > 0 ? `💧 ${headline(data)}` : `🌿 ${headline(data)}`, 12);
    return;
  }
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const s = w.addStack();
    s.layoutVertically();
    s.centerAlignContent();
    symbol(now > 0 ? "drop.fill" : "leaf.fill", 14, Color.white(), s);
    text(s, String(todo(data)), 16, { bold: true, color: Color.white() });
    return;
  }
  // accessoryRectangular
  text(w, headline(data), 13, { bold: true, color: Color.white() });
  const lines = [
    ...data.plants.filter((p) => p.status === "water_now").map((p) => `${p.name} · ${moisture(p)}`),
    ...alerts(data).map(alertTitle),
    ...data.plants.filter((p) => p.status === "water_soon").map((p) => `${p.name} · ${moisture(p)}`),
  ].filter((l) => l !== headline(data));
  for (const l of lines.slice(0, 2)) text(w, l, 11, { color: Color.white() });
  if (lines.length === 0 && headline(data) === "Alles gut") text(w, `${data.plants.length} Pflanzen im grünen Bereich`, 11, { color: Color.white() });
}

function build(family, { data, stale, error }) {
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + REFRESH_MIN * 60000);
  w.url = Keychain.contains(WEB_KEY) ? Keychain.get(WEB_KEY) : WEB_DEFAULT;
  const lock = family.startsWith("accessory");
  if (!lock) {
    w.backgroundColor = BG;
    w.setPadding(14, 16, 12, 16);
  }
  if (!data) {
    if (!lock) {
      header(w, null);
      w.addSpacer(8);
    }
    text(w, lock ? "Plant Care" : "Noch keine Daten", 15, { bold: true, color: lock ? Color.white() : TEXT });
    text(w, error ?? "Keine Daten", 12, { color: lock ? Color.white() : MUTED, lines: 4 });
    return w;
  }
  if (lock) lockScreen(w, data, family);
  else if (family === "small") small(w, data, stale);
  else list(w, data, stale, family === "medium" ? 4 : 9, family === "large");
  return w;
}

// --- Main --------------------------------------------------------------------

async function inApp() {
  if (!Keychain.contains(TOKEN_KEY)) await setup();
  const menu = new Alert();
  menu.title = "Mo’s Plant Care";
  for (const a of ["Vorschau klein", "Vorschau mittel", "Vorschau groß", "Token / Adresse ändern"]) menu.addAction(a);
  menu.addCancelAction("Fertig");
  const choice = await menu.presentSheet();
  if (choice === 3) return setup();
  if (choice < 0) return;
  const result = await load();
  const family = ["small", "medium", "large"][choice];
  const w = build(family, result);
  await [w.presentSmall, w.presentMedium, w.presentLarge][choice].call(w);
}

if (config.runsInWidget) Script.setWidget(build(config.widgetFamily ?? "medium", await load()));
else await inApp();
Script.complete();
