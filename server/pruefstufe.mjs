// Prüfstufe je Projekt: klein (Endprüfung wie bisher), groß (Prüfkatalog server/pruefkataloge/gross.md), XXL (folgt).
// Vorbelegt aus dem Angebot (Baukasten „Qualität & Sicherheit“ L → groß, XXL → XXL), von Hand jederzeit änderbar.
// Der Katalog wird bei jedem Aufruf frisch gelesen (nach Dateizeit zwischengespeichert): Ergänzungen gelten ohne Neustart.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "./db.mjs";

export const STUFEN = { klein: "Kleiner Prüfbericht", gross: "Großer Prüfbericht", xxl: "XXL-Prüfung" };
const KATALOG = path.join(path.dirname(fileURLToPath(import.meta.url)), "pruefkataloge", "gross.md");
export const KATALOG_MARKE = "<!-- Vom Reeder Board erzeugt: Prüfkatalog für den großen Prüfbericht. Wird bei jedem Öffnen neu geschrieben, bitte nicht hier ändern. -->";

{ const pc = db.prepare("PRAGMA table_info(projects)").all().map(c => c.name);
  if (!pc.includes("pruefstufe")) db.exec("ALTER TABLE projects ADD COLUMN pruefstufe TEXT"); }

/** Stufe aus dem Angebot des Projekts: angenommenes Angebot zuerst, sonst das neueste */
function ausAngebot(projectId) {
  try {
    const a = db.prepare("SELECT id FROM invoices WHERE kind = 'angebot' AND project_id = ? AND status NOT IN ('abgelehnt','storniert') ORDER BY (status = 'angenommen') DESC, id DESC LIMIT 1").get(projectId);
    if (!a) return null;
    const t = db.prepare("SELECT title FROM invoice_items WHERE invoice_id = ? AND title LIKE 'Qualität & Sicherheit %'").all(a.id).map(r => r.title);
    if (t.some(x => /^Qualität & Sicherheit XXL\b/.test(x))) return "xxl";
    if (t.some(x => /^Qualität & Sicherheit L\b/.test(x))) return "gross";
    return null;
  } catch { return null; }
}

/** { stufe, quelle: "manuell" | "angebot" | "standard", name } */
export function stufeVon(project) {
  const p = typeof project === "object" ? project : db.prepare("SELECT id, pruefstufe FROM projects WHERE id = ?").get(project);
  if (!p) return { stufe: "klein", quelle: "standard", name: STUFEN.klein };
  if (STUFEN[p.pruefstufe]) return { stufe: p.pruefstufe, quelle: "manuell", name: STUFEN[p.pruefstufe] };
  const a = ausAngebot(p.id); if (a) return { stufe: a, quelle: "angebot", name: STUFEN[a] };
  return { stufe: "klein", quelle: "standard", name: STUFEN.klein };
}
/** null setzt zurück auf „automatisch aus dem Angebot“ */
export function setzeStufe(projectId, stufe) {
  db.prepare("UPDATE projects SET pruefstufe = ? WHERE id = ?").run(STUFEN[stufe] ? stufe : null, projectId);
  return stufeVon(projectId);
}

let cache = { mtime: 0, text: "", punkte: [] };
function lesen() {
  try {
    const st = fs.statSync(KATALOG); if (st.mtimeMs === cache.mtime) return cache;
    const text = fs.readFileSync(KATALOG, "utf8"), punkte = []; let bereich = "";
    for (const z of text.split(/\r?\n/)) {
      const h = z.match(/^## (\d+)\. (.+)$/); if (h) { bereich = `${h[1]}. ${h[2]}`; continue; }
      const m = z.match(/^- \*\*(\d+\.\d+) ([^*]+?)\*\*/);
      if (m) punkte.push({ nr: m[1], titel: m[2].replace(/:$/, "").replace(/\s*\(K\.O\.[^)]*\)/, "").trim(), ko: /\(K\.O\./.test(m[2]), bereich });
    }
    cache = { mtime: st.mtimeMs, text, punkte };
  } catch { cache = { mtime: 0, text: "", punkte: [] }; }
  return cache;
}
export const katalogText = () => { const t = lesen().text; return t ? `${KATALOG_MARKE}\n${t}` : null; };
export const katalogPunkte = () => lesen().punkte;
/** Ändert sich, sobald Anleitung oder Katalog für den Projektordner neu geschrieben werden müssen:
 *  Prüfstufe, Stand des Katalogs, Serverstart (neue Fassung der Anleitung nach jedem Deploy) */
const START = Date.now().toString(36);
export const anleitungsStempel = id => `${stufeVon(id).stufe}.${Math.round(lesen().mtime).toString(36)}.${START}`;

/** Abschnitt für die Anleitung (CLAUDE.md) – passend zur Stufe */
export function anleitungsTeil(project) {
  const s = stufeVon(project);
  if (s.stufe === "klein") return `
## Prüfstufe dieses Projekts: kleiner Prüfbericht

Für dieses Projekt gilt die Endprüfung wie oben beschrieben (vier Größen, Funde beheben, \`pruefbericht.json\`).
`;
  if (s.stufe === "xxl") return `
## Prüfstufe dieses Projekts: XXL-Prüfung

Die XXL-Prüfung ist noch nicht festgelegt. Bis dahin prüfst du mindestens nach dem großen Prüfbericht: Sag dem Inhaber vor der Prüfung, dass die XXL-Stufe noch fehlt, und frag, ob du den großen Prüfkatalog nehmen sollst.
`;
  return `
## Prüfstufe dieses Projekts: großer Prüfbericht

Für dieses Projekt ist der große Prüfbericht gebucht (Baukasten: Qualität & Sicherheit L – Abnahmeprüfung). Zusätzlich zur Endprüfung oben gilt:

- Der Prüfkatalog liegt als \`pruefkatalog.md\` in diesem Ordner. Er wird vom Board geschrieben und bei jedem Öffnen aktualisiert – nicht hier ändern. Lies ihn vor der Prüfung ganz.
- Geh **jeden** Prüfpunkt einzeln durch (Nummer z. B. \`1.1\`). Status: \`ok\` (erfüllt), \`teilweise\` (teilweise oder unklar), \`nein\` (nicht erfüllt), \`nichtRelevant\` (mit Begründung, z. B. „kein Shop“).
- Nachweis ist Pflicht: Datei und Selektor, getestete Breite, Browser, Messwert. Nichts gilt als geprüft, nur weil der Code so aussieht. Was nur ein echtes Gerät klären kann (Safari iOS, Android), bekommt \`teilweise\` mit dem Hinweis „nur Emulation“.
- Punkte mit (K.O.) blockieren das Hochladen: Ist einer \`nein\`, nicht hochladen, sondern dem Inhaber sagen, was offen ist.
- Rechtliche Punkte recherchierst du mit Quelle; sie ersetzen keine anwaltliche Prüfung. Bei Zweifeln \`teilweise\` mit „anwaltlich klären“.
- Schreib in \`pruefbericht.json\` zusätzlich \`"stufe": "gross"\` und die Liste \`katalog\` – je Prüfpunkt ein Eintrag, in der Reihenfolge des Katalogs:

\`\`\`json
"stufe": "gross",
"katalog": [
  { "nr": "1.1", "status": "ok", "nachweis": "scrollWidth = clientWidth auf allen Seiten bei 320–2560 px, Menü und Dropdowns offen" },
  { "nr": "22.1", "status": "nichtRelevant", "nachweis": "kein Shop, keine Online-Verträge" }
]
\`\`\`

- Fällt dir ein Fehler auf, den der Katalog noch nicht abdeckt, sag es dem Inhaber im Gespräch – er ergänzt ihn unter „Nachträglich gefunden“.
`;
}
