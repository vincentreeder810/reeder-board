// Weitere Personen beim Kunden: Der Hauptkontakt (clients) bleibt, dazu kommen Mitglieder mit eigenem Konto.
// Ein Mitglied sieht und kann im Kundenportal alles wie der Hauptkontakt: alle Projekte, alle Chats (dadurch automatisch
// eine Gruppe), Dokumente, Termine. Es schreibt unter seinem eigenen Namen. Eingeladen wird aus dem Board per E-Mail;
// das Mitglied legt über den Link sein eigenes Passwort fest.
import { randomBytes } from "node:crypto";
import { db } from "./db.mjs";
import { sendMail } from "./mail.mjs";
import { vorlage } from "./mail-vorlagen.mjs";
import { isOwner } from "./access.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS client_members (
  id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, pw_hash TEXT, invite_token TEXT UNIQUE, invite_expires INTEGER,
  active INTEGER NOT NULL DEFAULT 1, notify_email INTEGER NOT NULL DEFAULT 1, notified_at INTEGER, last_seen TEXT,
  invited_by TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
if (!db.prepare("PRAGMA table_info(client_sessions)").all().some(c => c.name === "member_id")) db.exec("ALTER TABLE client_sessions ADD COLUMN member_id INTEGER");

const TAGE = 14;
export const mitgliedPerToken = token => db.prepare("SELECT * FROM client_members WHERE invite_token = ? AND active = 1").get(token) || null;
export const mitgliedPerMail = email => db.prepare("SELECT * FROM client_members WHERE email = ? AND active = 1").get(email) || null;
export const mitgliedPerId = id => db.prepare("SELECT * FROM client_members WHERE id = ?").get(id) || null;
/** Mitglieder, die über neue Nachrichten per Mail informiert werden wollen */
export const mitgliederFuerMail = clientId => db.prepare("SELECT * FROM client_members WHERE client_id = ? AND active = 1 AND pw_hash IS NOT NULL AND notify_email = 1").all(clientId);

const status = m => m.pw_hash ? "aktiv" : (m.invite_expires > Date.now() ? "eingeladen" : "Einladung abgelaufen");
const out = m => ({ id: m.id, name: m.name, email: m.email, status: status(m), last_seen: m.last_seen, created_at: m.created_at, invited_by: m.invited_by });

export function createMitglieder({ json, readJson, clean, isEmail, logEvent, portalUrl }) {
  function einladen(m) {
    const token = randomBytes(24).toString("hex");
    db.prepare("UPDATE client_members SET invite_token = ?, invite_expires = ? WHERE id = ?").run(token, Date.now() + TAGE * 86400000, m.id);
    return `${portalUrl}#einladung=${token}`;
  }
  function mail(m, c, link, von) {
    return sendMail({ to: m.email, ...vorlage("portal_mitglied", { name: m.name, unternehmen: c.company, hauptkontakt: c.name, von, tage: TAGE, link }) })
      .then(() => true).catch(e => { console.warn("Mitglied-Mail:", e.message); return false; });
  }
  /** Board: /clients/<id>/mitglieder … */
  async function admin(req, res, p, m, user) {
    const mm = p.match(/^\/clients\/(\d+)\/mitglieder(?:\/(\d+)(\/neu)?)?$/); if (!mm) return null;
    const c = db.prepare("SELECT * FROM clients WHERE id = ?").get(+mm[1]); if (!c) return json(res, 404, { error: "Kunde nicht gefunden" });
    const liste = () => ({ hauptkontakt: { name: c.name, email: c.email, status: c.pw_hash ? "aktiv" : "kein Zugang" },
      mitglieder: db.prepare("SELECT * FROM client_members WHERE client_id = ? AND active = 1 ORDER BY id").all(c.id).map(out) });
    if (!mm[2] && m === "GET") return json(res, 200, liste());
    if (!isOwner(user)) return json(res, 403, { error: "Das entscheidet der Inhaber." });
    if (!mm[2] && m === "POST") {
      const d = await readJson(req), name = clean(d.name, 120), email = clean(d.email, 160).toLowerCase();
      if (!name || !isEmail(email)) return json(res, 400, { error: "Bitte Name und eine gültige E-Mail-Adresse angeben." });
      if (db.prepare("SELECT 1 FROM clients WHERE email = ?").get(email)) return json(res, 409, { error: "Diese E-Mail-Adresse hat schon einen eigenen Kundenzugang." });
      const alt = db.prepare("SELECT * FROM client_members WHERE email = ?").get(email);
      if (alt && alt.active && alt.client_id !== c.id) return json(res, 409, { error: "Diese Person gehört schon zu einem anderen Kunden." });
      let mid;
      if (alt) { db.prepare("UPDATE client_members SET client_id = ?, name = ?, active = 1, invited_by = ? WHERE id = ?").run(c.id, name, user.name, alt.id); mid = alt.id; }
      else mid = Number(db.prepare("INSERT INTO client_members(client_id, name, email, invited_by) VALUES(?, ?, ?, ?)").run(c.id, name, email, user.name).lastInsertRowid);
      const mb = mitgliedPerId(mid), link = einladen(mb);
      const mailed = d.send !== false ? await mail(mb, c, link, user.name) : null;
      logEvent?.(c.id, null, "projekt", `${name} zum Kundenportal eingeladen`, email, false);
      return json(res, 201, { ...liste(), link, mailed });
    }
    const mb = mitgliedPerId(+mm[2]); if (!mb || mb.client_id !== c.id) return json(res, 404, { error: "Person nicht gefunden" });
    if (mm[3] && m === "POST") {   // Einladung erneut senden
      const d = await readJson(req), link = einladen(mb), mailed = d.send !== false ? await mail(mb, c, link, user.name) : null;
      return json(res, 200, { ...liste(), link, mailed });
    }
    if (!mm[3] && m === "DELETE") {   // Zugang entfernen: sofort abgemeldet, Nachrichten bleiben
      db.prepare("UPDATE client_members SET active = 0, invite_token = NULL, pw_hash = NULL WHERE id = ?").run(mb.id);
      db.prepare("DELETE FROM client_sessions WHERE member_id = ?").run(mb.id);
      logEvent?.(c.id, null, "projekt", `Zugang von ${mb.name} entfernt`, "", false);
      return json(res, 200, liste());
    }
    return null;
  }
  return { admin };
}
