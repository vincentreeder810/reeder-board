// Brücke zum Rechner des Inhabers: Das Online-Board kann weder auf dessen Festplatte schreiben noch dort die Claude-App starten.
// Ein kleines Hilfsprogramm auf dem Rechner (Reeder Hardware GmbH/bruecke/bruecke.mjs) meldet sich mit einem eigenen Schlüssel
// alle paar Sekunden hier, holt Aufträge ab („Mit Claude besprechen“), legt den Projektordner lokal an und gleicht die
// Konzeptdatei in beide Richtungen ab. Der Schlüssel gibt nur Zugriff auf Hardware-Konzepte, nicht auf Kunden oder Finanzen.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db, getSetting, setSetting } from "./db.mjs";
import { hwIntern } from "./hardware.mjs";
import { netzVorpacken } from "./netzpack.mjs";
import { anfrageBeschreiben } from "./projektname.mjs";
import { anmerkungenStempel } from "./anmerkungen.mjs";
import { workspaceStempel } from "./workspace.mjs";
import { anleitungsStempel } from "./pruefstufe.mjs";
import { alleGruppen, gruppeVon, gruppeLesen, gruppeSchreiben, gruppeStand, gruppenPfad } from "./projektgruppen.mjs";

const sha = t => createHash("sha256").update(String(t)).digest("hex");
const FRIST = 15000;          // so lange gilt die Brücke nach der letzten Meldung als verbunden
let gesehen = 0, nr = 0;
const auftraege = [];

export const brueckeEingerichtet = () => !!getSetting("bruecke", {}).keyHash;
export const brueckeVerbunden = () => Date.now() - gesehen < FRIST;
/** Auftrag für die Brücke vormerken. Hardware: art = "app" | "terminal" | "ordner" | "anlegen";
 *  Software/Website (bruecke-software.mjs): "sw-app" | "sw-ordner" | "sw-stand" (daten: { changes, announce }) */
export function brueckeAuftrag(projekt, art, auftrag = "", daten = null) {
  auftraege.push({ id: ++nr, projekt, art, auftrag: String(auftrag || "").slice(0, 12000), daten, at: Date.now() });
  return nr;
}
/** Schlüssel der Brücke prüfen (Kopf „Authorization: Bearer …“); bei Erfolg gilt sie als verbunden */
export function brueckePruefen(req) {
  const hash = getSetting("bruecke", {}).keyHash, m = String(req.headers.authorization || "").match(/^Bearer\s+([a-f0-9]{64})$/);
  if (!hash || !m) return false;
  const a = Buffer.from(sha(m[1]), "hex"), b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  gesehen = Date.now();
  return true;
}

export function createBruecke({ json, send, readJson }) {
  const erlaubt = req => {
    const hash = getSetting("bruecke", {}).keyHash, m = String(req.headers.authorization || "").match(/^Bearer\s+([a-f0-9]{64})$/);
    if (!hash || !m) return false;
    const a = Buffer.from(sha(m[1]), "hex"), b = Buffer.from(hash, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  };
  const projekt = id => db.prepare("SELECT p.id, p.title, p.description, c.company FROM projects p JOIN clients c ON c.id = p.client_id WHERE p.id = ? AND p.bereich = 'hardware'").get(id);

  /** Board (nur Inhaber): Stand ansehen, neuen Schlüssel erzeugen */
  async function admin(req, res, p, m) {
    if (p === "/bruecke" && m === "GET") return json(res, 200, { eingerichtet: brueckeEingerichtet(), verbunden: brueckeVerbunden(), zuletzt: gesehen ? new Date(gesehen).toISOString() : null });
    if (p === "/bruecke/schluessel" && m === "POST") {
      const key = randomBytes(32).toString("hex");
      setSetting("bruecke", { keyHash: sha(key), erzeugt: new Date().toISOString() }); gesehen = 0;
      return json(res, 201, { schluessel: key });   // wird nur dieses eine Mal gezeigt; gespeichert ist nur der Prüfwert
    }
    return null;
  }

  /** Hilfsprogramm: /api/bruecke/… mit dem Schlüssel im Kopf „Authorization: Bearer …“ */
  async function publicRoute(req, res, url) {
    const p = url.pathname.replace(/^\/api\/bruecke/, ""), m = req.method;
    if (!erlaubt(req)) return json(res, 401, { error: "Der Schlüssel der Brücke stimmt nicht." });
    gesehen = Date.now();
    if (p === "/poll" && m === "GET") {
      const jetzt = Date.now(); for (let i = auftraege.length - 1; i >= 0; i--) if (jetzt - auftraege[i].at > 90000) auftraege.splice(i, 1);   // Verfallenes verwerfen
      const ids = String(url.searchParams.get("ids") || "").split(",").map(Number).filter(Boolean).slice(0, 60);
      // Software- und Website-Projekte: Stempel der offenen Anmerkungen – ändert er sich, holt die Brücke anmerkungen.md neu
      const sw = String(url.searchParams.get("sw") || "").split(",").map(Number).filter(Boolean).slice(0, 60);
      return json(res, 200, { auftraege: auftraege.splice(0), projekte: ids.filter(id => projekt(id)).map(id => ({ id, stand: hwIntern.stand(id) })), software: sw.map(id => ({ id, anm: `${anmerkungenStempel(id)}|${anleitungsStempel(id)}`, ws: workspaceStempel(id) })),
        // Projektgruppen mit Datei (Szenarien): die Brücke hält projektgruppe.json in ../Projektgruppen/<Ordner> gleich
        gruppen: alleGruppen().filter(g => gruppeStand(g)).map(g => ({ id: g.id, stand: gruppeStand(g) })) });
    }
    // Projektgruppe: Datei (Kopf + Szenarien) und Anleitung holen; Änderungen vom Rechner feldweise zurück (Kopf schreibt nur das Board)
    let mm = p.match(/^\/gruppe\/(\d+)(\/datei)?$/);
    if (mm) {
      const g = gruppeVon(+mm[1]); if (!g) return json(res, 404, { error: "Projektgruppe nicht gefunden" });
      if (!mm[2] && m === "GET") {
        const { inhalt, fehler } = gruppeLesen(g);
        if (fehler) return json(res, 409, { error: fehler });
        let anleitung = ""; try { anleitung = fs.readFileSync(path.join(gruppenPfad(g), "CLAUDE.md"), "utf8"); } catch { /* keine */ }
        return json(res, 200, { id: g.id, name: g.name, ordner: path.basename(gruppenPfad(g)), inhalt, anleitung, stand: gruppeStand(g) });
      }
      if (mm[2] && m === "POST") {
        const d = await readJson(req, 4 * 1024 * 1024), { inhalt, fehler } = gruppeLesen(g);
        if (fehler) return json(res, 409, { error: fehler });
        for (const [feld, wert] of Object.entries(d.setzen || {})) if (feld !== "gruppe") inhalt[feld] = wert;
        for (const feld of Array.isArray(d.entfernen) ? d.entfernen : []) if (feld !== "gruppe") delete inhalt[String(feld)];
        gruppeSchreiben(g, inhalt);
        return json(res, 200, { stand: gruppeStand(g), inhalt: gruppeLesen(g).inhalt });
      }
    }
    mm = p.match(/^\/projekt\/(\d+)$/);
    if (mm && m === "GET") {
      let x = projekt(+mm[1]); if (!x) return json(res, 404, { error: "Hardware-Projekt nicht gefunden" });
      // Der Ordner auf dem Rechner bekommt seinen Namen beim ersten Anlegen und behält ihn (sonst reißen Claude-Gespräche ab).
      // Deshalb vorher für einen ordentlichen Projektnamen sorgen: Hat die KI das Projekt noch nie benannt, tut sie es jetzt.
      const stand0 = db.prepare("SELECT name_ki, description FROM projects WHERE id = ?").get(x.id);
      if (!stand0.name_ki) {
        const k0 = hwIntern.konzeptLesen(x.id), text = [stand0.description, k0.steckbrief?.zweck].filter(Boolean).join("\n");
        const r = await anfrageBeschreiben(x.id, text).catch(() => null);
        if (r) { hwIntern.konzeptSchreiben(x.id, { ...hwIntern.konzeptLesen(x.id), name: r.name, ...(r.zusammenfassung ? { kurzbeschreibung: r.zusammenfassung } : {}) }); x = projekt(x.id); }
      }
      if (!fs.existsSync(hwIntern.konzeptDatei(x.id))) hwIntern.konzeptSchreiben(x.id, { ...hwIntern.konzeptLesen(x.id), name: x.title, kurzbeschreibung: x.description || "" });
      return json(res, 200, { id: x.id, titel: x.title, ordner: hwIntern.ordnerName(x.title) || `Projekt ${x.id}`, konzept: hwIntern.konzeptLesen(x.id), anleitung: hwIntern.anleitung(x), dateien: hwIntern.dateiListe(x.id), stand: hwIntern.stand(x.id) });
    }
    mm = p.match(/^\/projekt\/(\d+)\/datei\/([^/]+)$/);
    if (mm && m === "GET") {
      const x = projekt(+mm[1]); if (!x) return json(res, 404, { error: "Hardware-Projekt nicht gefunden" });
      const name = path.basename(decodeURIComponent(mm[2])), datei = path.join(hwIntern.dateiOrdner(x.id), name);
      if (!fs.existsSync(datei)) return json(res, 404, { error: "Datei nicht gefunden" });
      return send(res, 200, fs.readFileSync(datei), { "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store" });
    }
    // Änderungen vom Rechner: nur die geänderten Felder der obersten Ebene, damit gleichzeitige Änderungen im Board an anderen Feldern erhalten bleiben
    mm = p.match(/^\/projekt\/(\d+)\/konzept$/);
    if (mm && m === "POST") {
      const x = projekt(+mm[1]); if (!x) return json(res, 404, { error: "Hardware-Projekt nicht gefunden" });
      const d = await readJson(req, 20 * 1024 * 1024), k = hwIntern.konzeptLesen(x.id);
      for (const [feld, wert] of Object.entries(d.setzen || {})) k[feld] = wert;
      for (const feld of Array.isArray(d.entfernen) ? d.entfernen : []) delete k[String(feld)];
      hwIntern.konzeptSchreiben(x.id, k);
      db.prepare("UPDATE projects SET updated_at = datetime('now') WHERE id = ?").run(x.id);
      return json(res, 200, { stand: hwIntern.stand(x.id), konzept: hwIntern.konzeptLesen(x.id) });
    }
    // 3D-Dateien der Form „netz“ (z. B. ergebnisse/haube.glb): Das Online-Board liest sie aus dem Projektordner auf dem Server,
    // Claude legt sie aber auf dem Rechner an. Die Brücke fragt nach dem Prüfwert und schickt nur, was fehlt oder sich geändert hat.
    mm = p.match(/^\/projekt\/(\d+)\/netz(\/pruefen)?$/);
    if (mm && m === "POST") {
      const x = projekt(+mm[1]); if (!x) return json(res, 404, { error: "Hardware-Projekt nicht gefunden" });
      const basis = path.resolve(hwIntern.ordner(x.id));
      const ziel = rel => {
        const r = String(rel || "").split("\\").join("/");
        if (!r || r.includes("\u0000") || ![".glb", ".gltf", ".stl", ".obj"].includes(path.extname(r).toLowerCase())) return null;
        const z = path.resolve(basis, r);
        return z.startsWith(basis + path.sep) ? z : null;
      };
      if (mm[2]) {
        const d = await readJson(req, 256 * 1024), sha = {};
        for (const rel of (Array.isArray(d.dateien) ? d.dateien : []).slice(0, 200)) {
          const z = ziel(rel); if (!z) continue;
          try { sha[rel] = fs.statSync(z).isFile() ? createHash("sha256").update(fs.readFileSync(z)).digest("hex") : null; } catch { sha[rel] = null; }
        }
        return json(res, 200, { sha });
      }
      // Neu: Die Brücke schickt die Datei roh (Dateiname in der Adresse) – ein Viertel weniger Daten als in Text verpackt.
      // Die ältere Brücke schickt weiter JSON mit base64; beides wird angenommen.
      let z, buf;
      if (String(req.headers["content-type"] || "").startsWith("application/octet-stream")) {
        z = ziel(url.searchParams.get("datei"));
        if (!z) return json(res, 400, { error: "Nur .glb, .gltf, .stl oder .obj unterhalb des Projektordners." });
        let size = 0; const teile = [];
        for await (const c of req) { size += c.length; if (size > 80 * 1024 * 1024) return json(res, 413, { error: "Die Datei ist größer als 80 MB." }); teile.push(c); }
        buf = Buffer.concat(teile);
        const soll = String(req.headers["x-sha256"] || "");
        if (soll && createHash("sha256").update(buf).digest("hex") !== soll) return json(res, 400, { error: "Die Datei ist unvollständig angekommen." });
      } else {
        const d = await readJson(req, Math.ceil(80 * 1024 * 1024 * 1.4)); z = ziel(d.datei);
        if (!z) return json(res, 400, { error: "Nur .glb, .gltf, .stl oder .obj unterhalb des Projektordners." });
        buf = Buffer.from(String(d.data || ""), "base64");
      }
      if (!buf.length) return json(res, 400, { error: "Die Datei ist leer." });
      if (buf.length > 80 * 1024 * 1024) return json(res, 413, { error: "Die Datei ist größer als 80 MB." });
      fs.mkdirSync(path.dirname(z), { recursive: true });
      const tmp = z + ".tmp"; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, z);
      netzVorpacken(z);
      // Stand weiterzählen, damit offene Seiten neu laden und die Datei jetzt finden
      try { const k = hwIntern.konzeptDatei(x.id), jetzt = new Date(); if (fs.existsSync(k)) fs.utimesSync(k, jetzt, jetzt); } catch { /* egal */ }
      return json(res, 201, { sha: createHash("sha256").update(buf).digest("hex"), stand: hwIntern.stand(x.id) });
    }
    // Eigene Software: Die Brücke meldet, ob ein Programm aus dem Projektordner auf dem Rechner läuft
    mm = p.match(/^\/projekt\/(\d+)\/software\/([\w-]{1,40})\/stand$/);
    if (mm && m === "POST") {
      const x = projekt(+mm[1]); if (!x) return json(res, 404, { error: "Hardware-Projekt nicht gefunden" });
      const d = await readJson(req, 64 * 1024);
      hwIntern.softwareGemeldet(x.id, mm[2], { laeuft: !!d.laeuft, fehler: String(d.fehler || ""), port: Number(d.port) || 0 });
      return json(res, 200, { ok: true });
    }
    // Eigene Platine: Die Brücke hat sie auf dem Rechner mit KiCad erzeugt und schickt die Fertigungsdateien (dateien/platinen/<pid>/)
    mm = p.match(/^\/projekt\/(\d+)\/platine\/([\w-]{1,40})\/(datei|fertig)$/);
    if (mm && m === "POST") {
      const x = projekt(+mm[1]); if (!x) return json(res, 404, { error: "Hardware-Projekt nicht gefunden" });
      const pid = mm[2];
      if (mm[3] === "fertig") {
        const d = await readJson(req, 64 * 1024);
        hwIntern.platineGemeldet(x.id, pid, { ok: !!d.ok, fehler: String(d.fehler || ""), sekunden: Number(d.sekunden) || 0 });
        return json(res, 200, { ok: true });
      }
      const d = await readJson(req, Math.ceil(60 * 1024 * 1024 * 1.4));
      const name = path.basename(String(d.name || ""));
      if (!/^[\w.\-]{1,120}$/.test(name) || ![".zip", ".csv", ".kicad_pcb", ".kicad_pro", ".glb"].includes(path.extname(name).toLowerCase())) return json(res, 400, { error: "Unerlaubter Dateiname" });
      const buf = Buffer.from(String(d.data || ""), "base64");
      if (!buf.length || buf.length > 60 * 1024 * 1024) return json(res, 400, { error: "Datei leer oder größer als 60 MB" });
      const dir = path.join(hwIntern.ordner(x.id), "dateien", "platinen", pid), z = path.join(dir, name);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(z + ".tmp", buf); fs.renameSync(z + ".tmp", z);
      return json(res, 201, { ok: true });
    }
    return json(res, 404, { error: "Unbekannt" });
  }
  return { admin, publicRoute };
}
