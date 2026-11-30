// Neuigkeiten je Projekt: alles, was seit dem letzten Besuch einer Person im Projekt passiert ist –
// Verlauf (events), Anmerkungen und Chat-Nachrichten des Kunden, neue Stände von Claude, Prüfberichte, gelieferte Übergabe-Dateien.
// Was die Person selbst ausgelöst hat, zählt nicht (events.user_id, gesetzt über den Anfrage-Kontext „wer“).
// Gesehen-Stand je Person und Projekt in projekt_gesehen; ohne Eintrag gilt der Start dieser Funktion als Stand.
import { AsyncLocalStorage } from "node:async_hooks";
import { db, getSetting, setSetting } from "./db.mjs";
import { memberProjectIds } from "./access.mjs";

/** Wer gerade eine Board-Anfrage stellt (für logEvent) – wird in adminApi gesetzt */
export const wer = new AsyncLocalStorage();

if (!db.prepare("PRAGMA table_info(events)").all().some(c => c.name === "user_id")) db.exec("ALTER TABLE events ADD COLUMN user_id INTEGER");
db.exec(`CREATE TABLE IF NOT EXISTS projekt_gesehen (user_id INTEGER NOT NULL, project_id INTEGER NOT NULL, gesehen_at TEXT NOT NULL, vorher_at TEXT,
  PRIMARY KEY (user_id, project_id))`);
// Einstellungen sind Objekte: { ab: "JJJJ-MM-TT hh:mm:ss" } = Start der Neuigkeiten (älteres zählt nie als neu)
if (!getSetting("neuigkeiten", {}).ab) setSetting("neuigkeiten", { ab: db.prepare("SELECT datetime('now') t").get().t });
const ab = () => String(getSetting("neuigkeiten", {}).ab || "2000-01-01 00:00:00");

const tabelle = n => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(n);
const seit = (uid, pid) => db.prepare("SELECT gesehen_at FROM projekt_gesehen WHERE user_id = ? AND project_id = ?").get(uid, pid)?.gesehen_at || ab();
const kurz = (s, n = 90) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

/** Alle neuen Einträge eines Projekts für eine Person (neueste zuerst) */
export function eintraege(uid, pid, grenze = 40) {
  const s = seit(uid, pid), out = [];
  for (const e of db.prepare("SELECT kind, title, detail, created_at FROM events WHERE project_id = ? AND datetime(created_at) > datetime(?) AND (user_id IS NULL OR user_id != ?) ORDER BY id DESC LIMIT ?").all(pid, s, uid, grenze))
    out.push({ art: e.kind, titel: e.title, detail: kurz(e.detail), at: e.created_at, ziel: e.kind === "prototyp" ? "web" : e.kind === "termin" ? "termine" : null });
  for (const a of db.prepare("SELECT a.author, a.comment, a.created_at FROM annotations a JOIN prototypes pr ON pr.id = a.prototype_id WHERE pr.project_id = ? AND a.author_kind != 'team' AND datetime(a.created_at) > datetime(?) ORDER BY a.id DESC LIMIT ?").all(pid, s, grenze))
    out.push({ art: "anmerkung", titel: `Anmerkung von ${a.author}`, detail: kurz(a.comment || "(nur eingezeichnet)"), at: a.created_at, ziel: "anmerkungen" });
  for (const m of db.prepare("SELECT author, body, created_at FROM messages WHERE project_id = ? AND sender = 'client' AND datetime(created_at) > datetime(?) ORDER BY id DESC LIMIT ?").all(pid, s, grenze))
    out.push({ art: "chat", titel: `Nachricht von ${m.author}`, detail: kurz(m.body), at: m.created_at, ziel: "chat" });
  for (const v of db.prepare("SELECT version, changes, created_at FROM prototypes WHERE project_id = ? AND state = 'kandidat' AND datetime(created_at) > datetime(?) ORDER BY id DESC LIMIT 10").all(pid, s))
    out.push({ art: "stand", titel: `Version ${v.version} von Claude – wartet auf Freigabe`, detail: kurz(v.changes), at: v.created_at, ziel: "freigabe" });
  if (tabelle("pruefberichte")) for (const b of db.prepare("SELECT version, created_at FROM pruefberichte WHERE project_id = ? AND datetime(created_at) > datetime(?) ORDER BY id DESC LIMIT 5").all(pid, s))
    out.push({ art: "pruefung", titel: `Neuer Prüfbericht von Claude${b.version ? ` (Version ${b.version})` : ""}`, detail: "", at: b.created_at, ziel: "pruefbericht" });
  if (tabelle("uebergabe")) { const u = db.prepare("SELECT fertig_at FROM uebergabe WHERE project_id = ? AND fertig_at IS NOT NULL AND datetime(fertig_at) > datetime(?)").get(pid, s);
    if (u) out.push({ art: "uebergabe", titel: "Übergabe-Dateien von Claude geliefert", detail: "", at: u.fertig_at, ziel: "abschluss" }); }
  const t = x => Date.parse(String(x).includes("T") ? x : String(x).replace(" ", "T") + "Z") || 0;
  return out.sort((a, b) => t(b.at) - t(a.at)).slice(0, grenze);
}

/** Übersicht für die Projektliste und die Seitenleiste: { [projectId]: { n, letzte } } */
export function uebersicht(user) {
  const pids = memberProjectIds(user);
  const projekte = db.prepare(`SELECT id FROM projects WHERE status != 'abgeschlossen'${pids ? ` AND id IN (${pids.map(Number).join(",") || 0})` : ""}`).all();
  const out = {};
  for (const { id } of projekte) { const e = eintraege(user.id, id, 20); if (e.length) out[id] = { n: e.length, letzte: e[0].titel }; }
  return out;
}
export const anzahlProjekte = user => Object.keys(uebersicht(user)).length;

export function createNeuigkeiten({ json, readJson }) {
  async function admin(req, res, p, m, user) {
    if (p === "/neuigkeiten" && m === "GET") return json(res, 200, { projekte: uebersicht(user) });
    const mm = p.match(/^\/projects\/(\d+)\/(neuigkeiten|gesehen)$/); if (!mm) return null;
    const pid = +mm[1], pids = memberProjectIds(user);
    if (pids && !pids.includes(pid)) return json(res, 403, { error: "Kein Zugriff auf dieses Projekt." });
    if (mm[2] === "neuigkeiten" && m === "GET") return json(res, 200, { seit: seit(user.id, pid), eintraege: eintraege(user.id, pid) });
    if (mm[2] === "gesehen" && m === "POST") {
      const d = await readJson(req);
      const alt = db.prepare("SELECT * FROM projekt_gesehen WHERE user_id = ? AND project_id = ?").get(user.id, pid);
      if (d.ungelesen) {   // „Als ungelesen markieren“: auf den Stand vor dem letzten Öffnen zurück
        if (alt) db.prepare("UPDATE projekt_gesehen SET gesehen_at = ? WHERE user_id = ? AND project_id = ?").run(alt.vorher_at || ab(), user.id, pid);
      } else db.prepare(`INSERT INTO projekt_gesehen(user_id, project_id, gesehen_at, vorher_at) VALUES(?, ?, datetime('now'), ?)
        ON CONFLICT(user_id, project_id) DO UPDATE SET vorher_at = projekt_gesehen.gesehen_at, gesehen_at = datetime('now')`).run(user.id, pid, alt?.gesehen_at || ab());
      return json(res, 200, { ok: true, seit: seit(user.id, pid) });
    }
    return null;
  }
  return { admin };
}
