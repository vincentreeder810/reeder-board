// Projektgruppen: mehrere Projekte gehören zusammen (z. B. zwei Fahrzeuge, die zusammen fliegen sollen).
// Jedes Projekt bleibt ein eigenes Projekt mit eigenem Ordner, Konzept und Claude-Sitzung; die Gruppe nennt nur, wer
// dazugehört. Der Inhaber wählt frei (auch über Kunden und Bereiche hinweg), ein Projekt darf in mehreren Gruppen stecken.
// Löschen einer Gruppe löst nur die Zuordnung, an den Projekten ändert sich nichts.
// Konzept: Reeder Hardware GmbH/Konzept Projektverbund und gemeinsame Simulation.md
import { db } from "./db.mjs";
import { isOwner, memberProjectIds } from "./access.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS projektgruppen (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, zweck TEXT NOT NULL DEFAULT '', angelegt_von TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS projektgruppe_projekte (
  gruppe_id INTEGER NOT NULL REFERENCES projektgruppen(id) ON DELETE CASCADE,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  pos INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (gruppe_id, project_id));`);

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
      return json(res, 200, aus(db.prepare("SELECT * FROM projektgruppen WHERE id = ?").get(g.id), darf));
    }
    if (!mm[2] && m === "DELETE") { db.prepare("DELETE FROM projektgruppen WHERE id = ?").run(g.id); return json(res, 200, { ok: true }); }
    return null;
  }
  return { admin };
}
