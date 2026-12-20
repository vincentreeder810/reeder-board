// Projektgruppen: mehrere Projekte gehören zusammen (z. B. zwei Fahrzeuge, die zusammen fliegen sollen).
// Jedes Projekt bleibt ein eigenes Projekt mit eigenem Ordner, Konzept und Claude-Sitzung; die Gruppe nennt nur, wer
// dazugehört. Der Inhaber wählt frei (auch über Kunden und Bereiche hinweg), ein Projekt darf in mehreren Gruppen stecken.
// Löschen einer Gruppe löst nur die Zuordnung, an den Projekten ändert sich nichts.
// Konzept: Reeder Hardware GmbH/Konzept Projektverbund und gemeinsame Simulation.md
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { db } from "./db.mjs";
import { isOwner, memberProjectIds } from "./access.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS projektgruppen (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, zweck TEXT NOT NULL DEFAULT '', angelegt_von TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS projektgruppe_projekte (
  gruppe_id INTEGER NOT NULL REFERENCES projektgruppen(id) ON DELETE CASCADE,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  pos INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (gruppe_id, project_id));`);

// Ordner der Gruppe (Schritt 4b): projektgruppe.json mit den Szenarien, die auch Claude schreiben darf, und CLAUDE.md dazu.
// Ablage wie bei den Projekten: auf dem eigenen Rechner neben „Projekte“, sonst unter DATA_DIR.
if (!db.prepare("PRAGMA table_info(projektgruppen)").all().some(c => c.name === "ordner"))
  db.exec("ALTER TABLE projektgruppen ADD COLUMN ordner TEXT");
const FIRMA = path.resolve("..", "Reeder Hardware GmbH");
const GRUPPEN = process.env.HARDWARE_PROJEKTE_DIR ? path.join(path.dirname(path.resolve(process.env.HARDWARE_PROJEKTE_DIR)), "Projektgruppen")
  : !process.env.DATA_DIR && fs.existsSync(FIRMA) ? path.join(FIRMA, "Projektgruppen") : path.join(path.resolve(process.env.DATA_DIR || "data"), "projektgruppen");
const MARKE = "<!-- Vom Reeder Board erzeugt";
const ordnerName = t => String(t || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/, "").trim().slice(0, 70) || "Projektgruppe";

/** Ordnername der Gruppe; beim ersten Mal aus dem Namen vergeben und dann behalten (laufende Claude-Gespräche reißen sonst ab) */
function gruppeOrdner(g) {
  if (g.ordner) return g.ordner;
  const belegt = new Set(db.prepare("SELECT ordner FROM projektgruppen WHERE ordner IS NOT NULL").all().map(r => r.ordner.toLowerCase()));
  let name = ordnerName(g.name), n = 2;
  while (belegt.has(name.toLowerCase())) name = `${ordnerName(g.name)} (${n++})`;
  db.prepare("UPDATE projektgruppen SET ordner = ? WHERE id = ?").run(name, g.id);
  g.ordner = name;
  return name;
}
export const gruppenPfad = g => path.join(GRUPPEN, gruppeOrdner(g));
export const gruppenDatei = g => path.join(gruppenPfad(g), "projektgruppe.json");
/** Kopf der Datei: wer zur Gruppe gehört. Schreibt nur das Board; Claude schreibt die Szenarien. */
const gruppeKopf = g => ({ id: g.id, name: g.name, zweck: g.zweck || "",
  projekte: mitglieder(g.id).map(p => ({ id: p.id, titel: p.title, bereich: p.bereich || "software", ...(p.hw_ordner ? { ordner: p.hw_ordner } : {}) })) });

/** Inhalt der Gruppendatei lesen (ohne Datei: nur Kopf, keine Szenarien); fehler: Datei ist gerade kein gültiges JSON */
export function gruppeLesen(g) {
  const f = gruppenDatei(g);
  if (!fs.existsSync(f)) return { inhalt: { gruppe: gruppeKopf(g), szenarien: [] }, fehler: "" };
  try { const j = JSON.parse(fs.readFileSync(f, "utf8")); return { inhalt: j && typeof j === "object" && !Array.isArray(j) ? j : {}, fehler: "" }; }
  catch (e) { return { inhalt: null, fehler: `projektgruppe.json ist kein gültiges JSON (${e.message})` }; }
}
/** Gruppendatei schreiben; der Kopf kommt immer frisch aus der Datenbank, CLAUDE.md nur, wenn sie vom Board stammt */
export function gruppeSchreiben(g, inhalt) {
  const dir = gruppenPfad(g);
  fs.mkdirSync(dir, { recursive: true });
  const neu = { ...inhalt, gruppe: gruppeKopf(g) };
  if (!Array.isArray(neu.szenarien)) neu.szenarien = [];
  const f = path.join(dir, "projektgruppe.json"), tmp = f + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify({ gruppe: neu.gruppe, ...neu }, null, 2) + "\n"); fs.renameSync(tmp, f);
  const anl = path.join(dir, "CLAUDE.md"), alt = fs.existsSync(anl) ? fs.readFileSync(anl, "utf8") : null, text = gruppenAnleitungDatei(g);
  if (alt === null || (alt.startsWith(MARKE) && alt !== text)) fs.writeFileSync(anl, text);
}
/** Kopf in der Datei nachziehen, wenn sich Name, Zweck oder Projekte geändert haben (nur, wenn es die Datei schon gibt) */
function kopfNachziehen(g) {
  if (!fs.existsSync(gruppenDatei(g))) return;
  const { inhalt } = gruppeLesen(g);
  if (inhalt && JSON.stringify(inhalt.gruppe) !== JSON.stringify(gruppeKopf(g))) gruppeSchreiben(g, inhalt);
}
/** Stand der Datei (Änderungszeit), damit offene Seiten und die Brücke Änderungen bemerken */
export const gruppeStand = g => { try { return Math.round(fs.statSync(gruppenDatei(g)).mtimeMs); } catch { return 0; } };
export const alleGruppen = () => db.prepare("SELECT * FROM projektgruppen ORDER BY id").all();
export const gruppeVon = id => db.prepare("SELECT * FROM projektgruppen WHERE id = ?").get(id);

/** Anleitung für Claude im Ordner der Gruppe: Format der Szenarien */
function gruppenAnleitungDatei(g) {
  const kopf = gruppeKopf(g);
  return `${MARKE} – wird bei Änderungen an der Gruppe ersetzt. Eigene Notizen bitte in notizen.md. -->
# Projektgruppe „${g.name}“

${g.zweck ? g.zweck + "\n\n" : ""}Projekte der Gruppe (jedes hat einen eigenen Ordner unter \`../../Projekte\` und eine eigene Claude-Sitzung; dort nur lesen):

${kopf.projekte.map(p => `- ${p.titel} (Projekt ${p.id}, ${p.bereich === "hardware" ? "Hardware" : "Software"}${p.ordner ? `, Ordner \`../../Projekte/${p.ordner}\`` : ""})`).join("\n") || "- (noch keine)"}

## Was hier hingehört

In \`projektgruppe.json\` stehen die **Szenarien** für die gemeinsame Flugsimulation. Das Feld \`gruppe\` schreibt das Board, nicht ändern. Das Feld \`szenarien\` darfst du schreiben; die Datei gezielt bearbeiten, nie aus einem alten Stand neu schreiben. Das Board lädt Änderungen nach wenigen Sekunden nach (online über die Brücke).

## Format eines Szenarios

In der Datei stehen keine Kommentare; die \`//\`-Zeilen hier erklären nur die Felder.

\`\`\`jsonc
{
  "id": "patrouille",                 // kurz, eindeutig in dieser Datei
  "name": "Gemeinsame Patrouille",
  "beschreibung": "Ein Satz, worum es geht.",
  "aufgabe": "Was am Ende erreicht sein soll (steht in der Auswertung).",
  "fahrzeuge": [
    { "projekt": 4,                   // Projektnummer aus der Liste oben (nur Hardware-Projekte mit Fahrzeug)
      "name": "Sarus 1",              // freiwillig, sonst der Projektname
      "anzahl": 1,                    // freiwillig, mehrere gleiche Fahrzeuge stehen 30 m hintereinander
      "start": { "x": 0, "z": 0 },    // Startpunkt in Metern; Bahn des Flugplatzes läuft vom Ursprung nach +z, x ist quer (+x links)
      "route": [ { "x": 0, "z": 400, "h": 80 }, { "x": -300, "z": 400, "h": 80 } ],   // freiwillig; Orte in Weltmetern (nicht verschoben), h = Höhe über dem eigenen Startpunkt
      "danach": "landen" }            // oder "wiederholen"; ohne Route fliegt das Fahrzeug seine Platzrunde
  ],
  "wetter": { "wind": 4, "windAus": 270, "boee": 1, "temperatur": 12, "uhrzeit": 9.5 },   // freiwillig; wind in m/s, windAus in Grad (aus Norden = 0)
  "ereignisse": []                    // freiwillig, wie im Planer „Wetter und Hindernisse“ (z. B. { "art": "regen", "x": 800, "z": 1200, "radius": 600, "staerke": 0.6, "ab": 0 })
}
\`\`\`

- Das Gelände am Flugplatz ist im Umkreis von 900 m eben. Startpunkte weiter draußen liegen im Gelände (Höhe des Bodens dort).
- Alle Fahrzeuge fliegen wie „Nur Test“ (Bord als vorhanden angenommen) mit der Standard-Flugsoftware; das beobachtete Fahrzeug fliegt, wie im Menü gewählt, und nimmt seine Route aus dem Szenario, wenn es dort eine hat.
- Noch nicht möglich: Start in der Luft, Startkurs (alle stehen in Bahnrichtung), Zusammenstöße und Funk zwischen den Fahrzeugen.
`;
}

/** Gruppen eines Projekts (für Projektliste und Projektseite) */
export const gruppenVonProjekt = id => db.prepare("SELECT g.id, g.name FROM projektgruppen g JOIN projektgruppe_projekte gp ON gp.gruppe_id = g.id WHERE gp.project_id = ? ORDER BY g.name COLLATE NOCASE").all(id);

const mitglieder = gid => db.prepare(`SELECT p.id, p.title, p.bereich, p.kind, p.phase, p.status, p.hw_ordner, p.client_id, c.company
  FROM projektgruppe_projekte gp JOIN projects p ON p.id = gp.project_id JOIN clients c ON c.id = p.client_id WHERE gp.gruppe_id = ? ORDER BY gp.pos, p.id`).all(gid);

/**
 * Abschnitt für die Claude-Anleitung im Projektordner: Gruppen dieses Projekts und die anderen Projekte darin.
 * Leer, wenn das Projekt in keiner Gruppe ist (dann bleibt die Anleitung wie bisher).
 */
export function gruppenAnleitung(projektId) {
  const gruppen = gruppenVonProjekt(projektId);
  if (!gruppen.length) return "";
  const zeilen = gruppen.map(g => {
    const zweck = db.prepare("SELECT zweck FROM projektgruppen WHERE id = ?").get(g.id)?.zweck || "";
    const andere = mitglieder(g.id).filter(p => p.id !== projektId).map(p => `  - ${p.title} (${p.bereich === "hardware" ? "Hardware" : "Software"}${p.hw_ordner ? `, Ordner \`../${p.hw_ordner}\`` : ""})`);
    return `- **${g.name}**${zweck ? `: ${zweck}` : ""}\n${andere.length ? andere.join("\n") : "  - (noch keine weiteren Projekte)"}`;
  });
  return `
## Projektgruppen

Dieses Projekt gehört zu ${gruppen.length === 1 ? "einer Projektgruppe" : "mehreren Projektgruppen"}. Die anderen Projekte sind eigene Projekte mit eigener \`projekt.json\` und eigener Claude-Sitzung:

${zeilen.join("\n")}

- Lesen ist erlaubt, etwa um eine gemeinsame Schnittstelle abzugleichen. Geschrieben wird nur in dieses Projekt.
- Betrifft eine Änderung ein anderes Projekt der Gruppe, das dem Nutzer sagen statt es dort selbst zu ändern.
`;
}

export function createProjektgruppen({ json, readJson, clean }) {
  /** Sichtbare Projekte: Inhaber alle, sonst nur zugewiesene */
  const sichtbar = user => { const ids = memberProjectIds(user); return ids === null ? () => true : id => ids.includes(id); };
  const aus = (g, darf) => {
    const projekte = mitglieder(g.id).filter(p => darf(p.id)).map(p => ({ id: p.id, title: p.title, bereich: p.bereich || "software", kind: p.kind, phase: p.phase, status: p.status, client: { id: p.client_id, company: p.company } }));
    return { id: g.id, name: g.name, zweck: g.zweck, angelegt_von: g.angelegt_von, created_at: g.created_at, updated_at: g.updated_at, projekte };
  };
  /** Projekt-IDs prüfen: nur vorhandene, ohne Doppelte, Reihenfolge wie übergeben */
  const projektIds = liste => [...new Set((Array.isArray(liste) ? liste : []).map(Number).filter(Number.isInteger))]
    .filter(id => db.prepare("SELECT 1 FROM projects WHERE id = ?").get(id));
  const setzen = (gid, ids) => {
    db.prepare("DELETE FROM projektgruppe_projekte WHERE gruppe_id = ?").run(gid);
    const ein = db.prepare("INSERT INTO projektgruppe_projekte(gruppe_id, project_id, pos) VALUES(?,?,?)");
    ids.forEach((id, i) => ein.run(gid, id, i));
    db.prepare("UPDATE projektgruppen SET updated_at = datetime('now') WHERE id = ?").run(gid);
    try { kopfNachziehen(gruppeVon(gid)); } catch { /* Datei später */ }
  };

  /** Board: /projektgruppen … */
  async function admin(req, res, p, m, user) {
    const darf = sichtbar(user), owner = isOwner(user);
    if (p === "/projektgruppen" && m === "GET") {
      const alle = db.prepare("SELECT * FROM projektgruppen ORDER BY updated_at DESC").all().map(g => aus(g, darf));
      // Ohne Inhaberrecht nur Gruppen, in denen man mindestens ein Projekt sieht
      return json(res, 200, owner ? alle : alle.filter(g => g.projekte.length));
    }
    if (p === "/projektgruppen" && m === "POST") {
      if (!owner) return json(res, 403, { error: "Dafür fehlt Ihnen die Berechtigung." });
      const d = await readJson(req), name = clean(d.name, 120);
      if (name.length < 2) return json(res, 400, { error: "Bitte der Projektgruppe einen Namen geben." });
      const ids = projektIds(d.projekte);
      const r = db.prepare("INSERT INTO projektgruppen(name, zweck, angelegt_von) VALUES(?,?,?)").run(name, clean(d.zweck, 600), user.name || "");
      setzen(r.lastInsertRowid, ids);
      return json(res, 201, aus(db.prepare("SELECT * FROM projektgruppen WHERE id = ?").get(r.lastInsertRowid), darf));
    }
    const ms = p.match(/^\/projektgruppen\/(\d+)\/(szenarien|claude|ordner)$/);
    if (ms) return szenarienRoute(req, res, ms, m, user, darf, owner);
    const mm = p.match(/^\/projektgruppen\/(\d+)(\/projekte)?$/); if (!mm) return null;
    const g = db.prepare("SELECT * FROM projektgruppen WHERE id = ?").get(+mm[1]);
    if (!g) return json(res, 404, { error: "Projektgruppe nicht gefunden" });
    if (m === "GET" && !mm[2]) {
      const o = aus(g, darf);
      if (!owner && !o.projekte.length) return json(res, 404, { error: "Projektgruppe nicht gefunden" });
      return json(res, 200, o);
    }
    if (!owner) return json(res, 403, { error: "Dafür fehlt Ihnen die Berechtigung." });
    if (mm[2] && m === "PUT") { const d = await readJson(req); setzen(g.id, projektIds(d.projekte)); return json(res, 200, aus(db.prepare("SELECT * FROM projektgruppen WHERE id = ?").get(g.id), darf)); }
    if (mm[2] && m === "POST") {   // ein Projekt hinzufügen (z. B. aus dem Menü der Projektseite)
      const d = await readJson(req), [id] = projektIds([d.project_id]);
      if (!id) return json(res, 400, { error: "Projekt nicht gefunden" });
      const ids = mitglieder(g.id).map(x => x.id); if (!ids.includes(id)) setzen(g.id, [...ids, id]);
      return json(res, 200, aus(db.prepare("SELECT * FROM projektgruppen WHERE id = ?").get(g.id), darf));
    }
    if (!mm[2] && m === "PATCH") {
      const d = await readJson(req), name = d.name === undefined ? g.name : clean(d.name, 120);
      if (name.length < 2) return json(res, 400, { error: "Bitte der Projektgruppe einen Namen geben." });
      db.prepare("UPDATE projektgruppen SET name = ?, zweck = ?, updated_at = datetime('now') WHERE id = ?").run(name, d.zweck === undefined ? g.zweck : clean(d.zweck, 600), g.id);
      try { kopfNachziehen(gruppeVon(g.id)); } catch { /* Datei später */ }
      return json(res, 200, aus(db.prepare("SELECT * FROM projektgruppen WHERE id = ?").get(g.id), darf));
    }
    if (!mm[2] && m === "DELETE") { db.prepare("DELETE FROM projektgruppen WHERE id = ?").run(g.id); return json(res, 200, { ok: true }); }
    return null;
  }
  /** Szenarien der Gruppe (projektgruppe.json): lesen, speichern; Claude im Ordner der Gruppe öffnen */
  async function szenarienRoute(req, res, ms, m, user, darf, owner) {
    const g = gruppeVon(+ms[1]);
    if (!g || (!owner && !aus(g, darf).projekte.length)) return json(res, 404, { error: "Projektgruppe nicht gefunden" });
    if (ms[2] === "szenarien" && m === "GET") {
      const { inhalt, fehler } = gruppeLesen(g);
      const szenarien = Array.isArray(inhalt?.szenarien) ? inhalt.szenarien.filter(s => s && typeof s === "object") : [];
      return json(res, 200, { szenarien, stand: gruppeStand(g), ordner: gruppeOrdner(g), fehler: fehler || (inhalt && inhalt.szenarien !== undefined && !Array.isArray(inhalt.szenarien) ? "Feld „szenarien“ ist keine Liste" : "") });
    }
    if (!owner) return json(res, 403, { error: "Dafür fehlt Ihnen die Berechtigung." });
    if (ms[2] === "szenarien" && m === "PUT") {
      const d = await readJson(req, 2 * 1024 * 1024);
      if (!Array.isArray(d.szenarien)) return json(res, 400, { error: "szenarien muss eine Liste sein" });
      const { inhalt, fehler } = gruppeLesen(g);
      if (fehler) return json(res, 409, { error: `${fehler}. Bitte erst die Datei reparieren.` });
      gruppeSchreiben(g, { ...inhalt, szenarien: d.szenarien });
      return json(res, 200, { stand: gruppeStand(g) });
    }
    if ((ms[2] === "claude" || ms[2] === "ordner") && m === "POST") {
      const d = await readJson(req, 64 * 1024).catch(() => ({}));
      if (!fs.existsSync(gruppenDatei(g))) gruppeSchreiben(g, { szenarien: [] });
      else kopfNachziehen(g);
      const lokal = !process.env.HARDWARE_UEBER_BRUECKE && ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
      if (!lokal) {
        const { brueckeAuftrag, brueckeVerbunden } = await import("./bruecke.mjs");
        if (!brueckeVerbunden()) return json(res, 400, { error: "Die Brücke auf deinem Rechner ist gerade nicht verbunden. Bitte dort „Brücke starten“ ausführen und noch einmal drücken." });
        brueckeAuftrag(0, ms[2] === "claude" ? "gruppe-app" : "gruppe-ordner", d.auftrag, { gruppe: g.id });
        return json(res, 200, { gestartet: true, programm: "bruecke" });
      }
      const pfad = gruppenPfad(g);
      if (ms[2] === "ordner") {
        const [prog, args] = process.platform === "win32" ? ["explorer.exe", [pfad]] : process.platform === "darwin" ? ["open", [pfad]] : ["xdg-open", [pfad]];
        try { spawn(prog, args, { detached: true, stdio: "ignore" }).unref(); } catch { return json(res, 500, { error: "Der Ordner ließ sich nicht öffnen." }); }
        return json(res, 200, { pfad, gestartet: true });
      }
      const enc = t => encodeURIComponent(t).replace(/'/g, "%27");
      const auftrag = String(d.auftrag || "").slice(0, 12000);
      const bauen = q => `claude://code/new?folder=${enc(pfad)}&q=${enc(q)}`;
      let link = bauen(auftrag);
      if (link.length > 1900) {
        fs.writeFileSync(path.join(pfad, "auftrag.md"), `<!-- Vom Reeder Board geschrieben, wird beim nächsten Auftrag ersetzt. -->\n${auftrag}\n`);
        link = bauen("Mein Auftrag steht in der Datei auftrag.md in diesem Ordner. Lies ihn bitte und fang damit an.");
      }
      const [prog, args] = process.platform === "win32" ? ["powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Start-Process '${link}'`]]
        : process.platform === "darwin" ? ["open", [link]] : ["xdg-open", [link]];
      try { spawn(prog, args, { detached: true, stdio: "ignore", windowsHide: true }).on("error", () => {}).unref(); }
      catch { return json(res, 500, { error: "Die Claude-App ließ sich nicht öffnen." }); }
      return json(res, 200, { pfad, gestartet: true, programm: "app" });
    }
    return null;
  }
  return { admin };
}
