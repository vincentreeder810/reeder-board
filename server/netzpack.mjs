// Gepackte Fassungen der 3D-Dateien (Form „netz“) auf der Platte.
// Früher hat der Server jede Datei beim Ausliefern im Hauptablauf neu gepackt und sich nur zwölf gemerkt: Bei einem Projekt
// mit 185 Dateien stand er dabei still. Jetzt wird je Datei einmal im Hintergrund gepackt, die Fassung bleibt liegen
// (auch über einen Neustart), und höchstens zwei Dateien werden gleichzeitig gepackt.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ORDNER = path.join(path.resolve(process.env.DATA_DIR || "data"), "netz-gepackt");
const GLEICHZEITIG = 2;
const laufend = new Map();   // Zieldatei → Versprechen
const warten = [];
let aktiv = 0;

const kennung = echt => createHash("sha1").update(echt).digest("hex").slice(0, 20);
/** Prüfwert einer Datei aus Größe und Änderungszeit – derselbe, den der Browser als ETag bekommt */
export const netzMarke = st => `${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}`;

function naechste() {
  while (aktiv < GLEICHZEITIG && warten.length) { aktiv++; warten.shift()(); }
}
const platz = () => new Promise(frei => { warten.push(frei); naechste(); });

async function packen(echt, ziel, kenn) {
  await platz();
  try {
    const roh = await fs.promises.readFile(echt);
    const gz = await new Promise((ok, nein) => zlib.gzip(roh, { level: 6 }, (e, b) => e ? nein(e) : ok(b)));
    await fs.promises.mkdir(ORDNER, { recursive: true });
    const tmp = `${ziel}.${process.pid}.tmp`;
    await fs.promises.writeFile(tmp, gz);
    await fs.promises.rename(tmp, ziel);
    // ältere Fassungen derselben Datei wegräumen
    for (const n of await fs.promises.readdir(ORDNER)) {
      if (n.startsWith(kenn + "-") && path.join(ORDNER, n) !== ziel && n.endsWith(".gz")) await fs.promises.unlink(path.join(ORDNER, n)).catch(() => {});
    }
    return gz;
  } finally { aktiv--; naechste(); }
}

/** Gepackte Fassung einer Datei: von der Platte, sonst einmal im Hintergrund packen. Wirft nicht – bei Fehlern null. */
export async function netzGepackt(echt, st) {
  const kenn = kennung(echt), ziel = path.join(ORDNER, `${kenn}-${netzMarke(st)}.gz`);
  try { return await fs.promises.readFile(ziel); } catch { /* noch nicht gepackt */ }
  let v = laufend.get(ziel);
  if (!v) {
    v = packen(echt, ziel, kenn).finally(() => laufend.delete(ziel));
    laufend.set(ziel, v);
  }
  try { return await v; } catch { return null; }
}

/** Gepackte Fassungen einer gelöschten Datei entfernen (kennung wie beim Packen: echter Pfad) */
export async function netzGepacktWeg(datei) {
  let echt = datei; try { echt = path.join(fs.realpathSync(path.dirname(datei)), path.basename(datei)); } catch { /* Ordner weg */ }
  const kenn = new Set([kennung(datei), kennung(echt)]);
  for (const n of await fs.promises.readdir(ORDNER).catch(() => [])) if (kenn.has(n.split("-")[0])) await fs.promises.unlink(path.join(ORDNER, n)).catch(() => {});
}

/** Nach dem Hochladen schon einmal packen, damit der erste Aufruf im Board nicht warten muss */
export function netzVorpacken(echt) {
  fs.promises.stat(echt).then(st => netzGepackt(echt, st)).catch(() => {});
}
