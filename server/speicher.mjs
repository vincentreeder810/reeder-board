// Speicherplatz des Servers: ersetzte 3D-Dateien wegräumen und warnen, bevor die Platte voll ist.
// Jede neue Fassung eines Teils (haube-v1.stl, haube-v2.stl …) lädt die Brücke hoch; ohne Aufräumen blieb die alte für immer liegen.
// Am 28.12.2026 war die Platte deshalb voll, und das Board konnte nichts mehr speichern.
//
// NUR auf dem Server im Internet: Auf dem Rechner des Inhabers arbeitet das Board direkt in den Projektordnern, dort liegen die Originale.
import fs from "node:fs";
import path from "node:path";
import { db } from "./db.mjs";
import { netzGepacktWeg } from "./netzpack.mjs";

const DATA = path.resolve(process.env.DATA_DIR || "data"), PROJEKTE = path.join(DATA, "hardware"), MERK = path.join(DATA, "netz-unbenutzt.json");
const AN = !!process.env.DATA_DIR && !process.env.HARDWARE_PROJEKTE_DIR && (!!process.env.RENDER || process.env.SPEICHER_AUFRAEUMEN === "1");
const ENDUNGEN = [".glb", ".gltf", ".stl", ".obj"], MB = 1e6, STUNDE = 3600e3;
const FRIST = +process.env.SPEICHER_FRIST_MS || 7 * 24 * STUNDE;           // so lange bleibt eine ersetzte Fassung noch liegen
const FRIST_KNAPP = +process.env.SPEICHER_FRIST_KNAPP_MS || STUNDE;        // … und so lange, wenn der Platz knapp ist
const KNAPP = +process.env.SPEICHER_KNAPP_MB * MB || 200 * MB;             // darunter warnt das Board

/** Freier und gesamter Platz des Datenordners in Byte, null wenn nicht messbar */
export async function speicherPlatz() {
  try { const s = await fs.promises.statfs(DATA); return { frei: s.bavail * s.bsize, gesamt: s.blocks * s.bsize, knapp: s.bavail * s.bsize < KNAPP }; } catch { return null; }
}

async function dateien(dir, aus = []) {
  for (const e of await fs.promises.readdir(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await dateien(p, aus); else if (ENDUNGEN.includes(path.extname(e.name).toLowerCase())) aus.push(p);
  }
  return aus;
}

/** Ersetzte 3D-Dateien löschen. Eine Datei gilt als unbenutzt, wenn ihr Pfad nirgends in der projekt.json steht (auch nicht in ruhenden Ausführungen). */
export async function netzAufraeumen() {
  if (!AN) return null;
  let merk = null;
  try { merk = JSON.parse(await fs.promises.readFile(MERK, "utf8")); } catch (e) { if (e.code !== "ENOENT") console.warn("Speicher: Merkliste nicht lesbar, wird neu angelegt"); }
  const erstesMal = !merk?.seit, alt = merk?.seit || {}, seit = {}, jetzt = Date.now(), platz = await speicherPlatz();
  const frist = platz?.knapp ? FRIST_KNAPP : FRIST;
  let anzahl = 0, bytes = 0;
  for (const { hw_ordner } of db.prepare("SELECT hw_ordner FROM projects WHERE hw_ordner IS NOT NULL AND hw_ordner != ''").all()) {
    const basis = path.resolve(PROJEKTE, hw_ordner);
    if (path.dirname(basis) !== PROJEKTE) continue;
    const behalten = () => { for (const k of Object.keys(alt)) if (k.startsWith(hw_ordner + "/")) seit[k] = alt[k]; };
    let liste; try { liste = await dateien(basis); } catch { behalten(); continue; }
    if (!liste.length) continue;
    // Erst die Dateiliste, dann das Konzept lesen: Was dazwischen neu dazukommt, steht nicht in der Liste
    let text; try { text = await fs.promises.readFile(path.join(basis, "projekt.json"), "utf8"); } catch { behalten(); continue; }
    if (!text.trimEnd().endsWith("}") || !text.includes('"bauteile"')) { behalten(); continue; }   // unvollständig: lieber nichts anfassen
    text = text.replaceAll("\\\\", "/");
    for (const z of liste) {
      const rel = path.relative(basis, z).split(path.sep).join("/"), key = `${hw_ordner}/${rel}`;
      if (rel.startsWith("dateien/")) continue;                              // im Board hochgeladene Unterlagen und Platinen: gibt es evtl. nur hier
      if (text.includes(JSON.stringify(rel).slice(1, -1))) continue;         // benutzt
      // Beim ersten Lauf schon Vorhandenes bleibt liegen (0): Davon gibt es nicht immer eine Kopie auf dem Rechner
      const ab = key in alt ? alt[key] : erstesMal ? 0 : jetzt;
      if (ab && jetzt - ab >= frist) {
        try { const n = (await fs.promises.stat(z)).size; await fs.promises.unlink(z); await netzGepacktWeg(z); anzahl++; bytes += n; continue; } catch (e) { console.warn("Speicher:", e.message); }
      }
      seit[key] = ab;
    }
  }
  if (erstesMal || JSON.stringify(seit) !== JSON.stringify(alt)) {
    const tmp = MERK + ".tmp"; await fs.promises.writeFile(tmp, JSON.stringify({ seit })); await fs.promises.rename(tmp, MERK);
  }
  if (anzahl) {
    const text = `${anzahl} ersetzte 3D-Datei${anzahl === 1 ? "" : "en"} gelöscht (${(bytes / MB).toFixed(1).replace(".", ",")} MB)`;
    console.log("Speicher: " + text);
    db.prepare("INSERT INTO audit_log(actor, action, entity, entity_id, summary) VALUES('Automatik', 'aufgeräumt', 'system', NULL, ?)").run(text);
  }
  return { anzahl, bytes };
}

let letzterLauf = 0;
/** Automatik (jede Minute): stündlich aufräumen, bei wenig Platz alle zehn Minuten */
export async function speicherAutomatik({ melden }) {
  const vorher = await speicherPlatz();
  const takt = +process.env.SPEICHER_TAKT_MS || (vorher?.knapp ? 10 * 60e3 : STUNDE);
  if (Date.now() - letzterLauf >= takt) { letzterLauf = Date.now(); try { await netzAufraeumen(); } catch (e) { console.warn("Speicher:", e.message); } }
  if (AN) await melden(await speicherPlatz());
}
