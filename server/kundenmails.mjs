// Mails an den Kunden: alles, was das Board an die Adressen eines Kunden geschickt hat (Hauptkontakt und weitere Personen),
// aus dem Postausgang (outbox). Für „Ich habe keine Mail bekommen“: wann, was, an wen, Status – und erneut senden.
import { db } from "./db.mjs";
import { VORLAGEN } from "./mail-vorlagen.mjs";
import { erneutSenden } from "./mail.mjs";
import { isOwner, clientIdsFor } from "./access.mjs";

const adressen = cid => {
  const c = db.prepare("SELECT email FROM clients WHERE id = ?").get(cid);
  let m = []; try { m = db.prepare("SELECT email FROM client_members WHERE client_id = ?").all(cid).map(r => r.email); } catch {}
  return [...new Set([c?.email, ...m].filter(Boolean).map(e => String(e).toLowerCase()))];
};
const anhang = s => { try { const l = JSON.parse(s || "[]"); return Array.isArray(l) ? l : []; } catch { return []; } };

export function createKundenmails({ json }) {
  async function admin(req, res, p, m, user) {
    const mm = p.match(/^\/clients\/(\d+)\/mails$/), er = p.match(/^\/postausgang\/(\d+)\/erneut$/);
    if (mm && m === "GET") {
      const cid = +mm[1], cids = clientIdsFor(user);
      if (cids && !cids.includes(cid)) return json(res, 403, { error: "Kein Zugriff auf diesen Kunden." });
      const an = adressen(cid); if (!an.length) return json(res, 200, { adressen: [], mails: [] });
      const rows = db.prepare(`SELECT * FROM outbox WHERE lower(to_addr) IN (${an.map(() => "?").join(",")}) ORDER BY id DESC LIMIT 300`).all(...an);
      return json(res, 200, { adressen: an, mails: rows.map(r => ({ id: r.id, an: r.to_addr, betreff: r.subject, status: r.status, fehler: r.error, art: r.art,
        artName: VORLAGEN[r.art]?.titel || null, at: r.created_at, anhaenge: anhang(r.anhaenge), html: !!r.html })) });
    }
    if (er && m === "POST") {
      if (!isOwner(user)) return json(res, 403, { error: "Erneut senden darf der Inhaber." });
      const row = db.prepare("SELECT * FROM outbox WHERE id = ?").get(+er[1]); if (!row) return json(res, 404, { error: "Diese Mail gibt es nicht (mehr)." });
      // Nur an Adressen von Kunden erneut senden, auf die der Nutzer Zugriff hat
      const r = await erneutSenden(row.id);
      return json(res, r.ok ? 200 : 502, r.ok ? { ok: true, status: r.status } : { error: r.fehler || "Die Mail ließ sich nicht senden.", status: r.status });
    }
    return null;
  }
  return { admin };
}
