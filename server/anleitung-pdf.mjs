// Anleitungen für Kunden im Reeder-Design: Installation, „So bringen Sie die Website online“, Bedienung, Montage.
// Claude liefert nur den Inhalt (anleitung.json, Aufbau siehe ANLEITUNG_FORMAT); Gestaltung und Aufbau kommen immer von hier –
// damit jede Anleitung gleich schön und für Laien verständlich ist.
import PDFDocument from "pdfkit";
import path from "node:path";

const FONTS = path.resolve("assets/fonts");
const mm = v => v * 72 / 25.4;
const INK = "#0a0a0c", INK2 = "#3a3a40", MUTED = "#6e6e73", LINE = "#e5e5ea", PAPER = "#f5f5f7", VIOLET = "#6d28d9", SOFT = "#f4f0ff";
const OK_BG = "#e9f8f0", OK_FG = "#0f6b3a", WARN_BG = "#fff4e5", WARN_FG = "#8a4b08";
const txt = (s, max = 2000) => String(s ?? "").replace(/\r/g, "").trim().slice(0, max);
const liste = (a, max = 60) => (Array.isArray(a) ? a : []).slice(0, max);
const tag = d => d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "numeric", month: "long", year: "numeric" });

/** Aufbau der anleitung.json – steht so auch im Auftrag an Claude */
export const ANLEITUNG_FORMAT = `{
  "titel": "So bringen Sie Ihre Website online",
  "untertitel": "Schritt für Schritt – ohne Vorkenntnisse",
  "dauer": "ca. 30 Minuten",
  "brauchen": ["Ihre Zugangsdaten für IONOS", "Die Datei website.zip aus dem Kundenportal"],
  "abschnitte": [
    { "titel": "Webspace öffnen", "einleitung": "Ein Satz, worum es in diesem Abschnitt geht.",
      "schritte": [
        { "tun": "Öffnen Sie www.ionos.de und klicken Sie oben rechts auf „Login“.",
          "detail": "Optional: ein, zwei Sätze Erklärung.",
          "bild": "optional: data:image/png;base64,… (echter Bildschirmausschnitt, höchstens 400 KB)",
          "ergebnis": "Optional: Woran der Kunde erkennt, dass es geklappt hat." }
      ],
      "hinweis": { "art": "tipp oder achtung", "text": "Optional" } }
  ],
  "fertig": "Was der Kunde am Ende sieht bzw. hat.",
  "probleme": [ { "frage": "Die Seite zeigt noch die alte Version", "antwort": "So lösen Sie es …" } ],
  "begriffe": [ { "wort": "Webspace", "erklaerung": "Speicherplatz im Internet, auf dem Ihre Website liegt." } ]
}`;

/** Inhalt prüfen und auf das Nötige kürzen; wirft bei leerem Inhalt */
export function anleitungSaeubern(roh) {
  const a = typeof roh === "string" ? JSON.parse(roh) : roh;
  const abschnitte = liste(a?.abschnitte, 30).map(s => ({
    titel: txt(s?.titel, 120), einleitung: txt(s?.einleitung, 800),
    schritte: liste(s?.schritte, 40).map(x => ({ tun: txt(x?.tun, 600), detail: txt(x?.detail, 1200), ergebnis: txt(x?.ergebnis, 400),
      bild: /^data:image\/(png|jpe?g);base64,/.test(String(x?.bild || "")) && String(x.bild).length < 700000 ? String(x.bild) : null })).filter(x => x.tun),
    hinweis: s?.hinweis && txt(s.hinweis.text) ? { art: s.hinweis.art === "achtung" ? "achtung" : "tipp", text: txt(s.hinweis.text, 800) } : null,
  })).filter(s => s.titel && s.schritte.length);
  if (!txt(a?.titel) || !abschnitte.length) throw new Error("Die Anleitung braucht einen Titel und mindestens einen Abschnitt mit Schritten.");
  return { titel: txt(a.titel, 120), untertitel: txt(a.untertitel, 200), dauer: txt(a.dauer, 40), brauchen: liste(a.brauchen, 12).map(x => txt(x, 200)).filter(Boolean),
    abschnitte, fertig: txt(a.fertig, 600),
    probleme: liste(a.probleme, 15).map(x => ({ frage: txt(x?.frage, 200), antwort: txt(x?.antwort, 800) })).filter(x => x.frage && x.antwort),
    begriffe: liste(a.begriffe, 20).map(x => ({ wort: txt(x?.wort, 60), erklaerung: txt(x?.erklaerung, 400) })).filter(x => x.wort && x.erklaerung) };
}

/** d: { firma: { name, brand, email, phone, website }, kunde, projekt, a: anleitungSaeubern(...) } → PDF-Buffer */
export function renderAnleitungPdf(d) {
  return new Promise((resolve, reject) => {
    const a = d.a, f = d.firma || {}, brand = f.brand || "Software";
    const L = mm(20), R = mm(190), W = R - L;
    const doc = new PDFDocument({ size: "A4", bufferPages: true, margins: { top: mm(22), bottom: mm(24), left: L, right: mm(20) },
      info: { Title: a.titel, Author: f.name || "Reeder Software GmbH", Creator: "Reeder Board" } });
    const chunks = []; doc.on("data", x => chunks.push(x)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
    doc.registerFont("R", path.join(FONTS, "Inter_400Regular.ttf")); doc.registerFont("M", path.join(FONTS, "Inter_500Medium.ttf"));
    doc.registerFont("S", path.join(FONTS, "Inter_600SemiBold.ttf")); doc.registerFont("B", path.join(FONTS, "Inter_700Bold.ttf"));
    const grad = (x1, y1, x2, y2) => { const g = doc.linearGradient(x1, y1, x2, y2); g.stop(0, "#4f7cff").stop(.55, "#8b5cf6").stop(1, "#ec4899"); return g; };
    const bottom = () => doc.page.height - mm(26);
    const neueSeite = () => { doc.addPage(); doc.y = mm(22); };
    const need = h => { if (doc.y + h > bottom()) neueSeite(); };
    const hoehe = (t, font, size, w, gap = 2.4) => doc.font(font).fontSize(size).heightOfString(t, { width: w, lineGap: gap });
    const haken = (x, y, s, farbe) => { doc.save().lineWidth(s * .16).lineCap("round").lineJoin("round").strokeColor(farbe)
      .moveTo(x + s * .2, y + s * .52).lineTo(x + s * .42, y + s * .74).lineTo(x + s * .8, y + s * .3).stroke().restore(); };
    const logo = (x, y, groesse) => { doc.save().translate(x, y).scale(groesse / 72).translate(-16.5, -9);
      doc.path("M52 10C66 30 75 54 78 80H52Z").fill(grad(52, 10, 78, 80)); doc.path("M45 28C37 44 30 62 27 80H45Z").fill(INK); doc.restore(); };
    const box = (x, y, w, h, farbe, r = 12) => doc.roundedRect(x, y, w, h, r).fill(farbe);

    // ---------- Titelseite ----------
    logo(L, mm(16), mm(11));
    doc.font("B").fontSize(13).fillColor(INK).text("Reeder", L + mm(14), mm(18.2), { continued: true }).font("R").fillColor(MUTED).text(` ${brand}`);
    // Farbband
    box(L, mm(42), W, mm(70), grad(L, mm(42), R, mm(112)), 18);
    doc.font("S").fontSize(9).fillColor("#ffffff").opacity(.85).text("ANLEITUNG", L + mm(10), mm(52), { characterSpacing: 1.6 }).opacity(1);
    doc.font("B").fontSize(27).fillColor("#ffffff").text(a.titel, L + mm(10), mm(59), { width: W - mm(20), lineGap: 1 });
    if (a.untertitel) doc.font("R").fontSize(12).fillColor("#ffffff").text(a.untertitel, L + mm(10), doc.y + mm(2), { width: W - mm(20) });
    doc.font("M").fontSize(9.5).fillColor("#ffffff").opacity(.9).text([d.projekt, d.kunde ? `für ${d.kunde}` : "", `Stand ${tag(new Date())}`].filter(Boolean).join("  ·  "), L + mm(10), mm(101), { width: W - mm(20) }).opacity(1);

    // Eckdaten
    const anzahl = a.abschnitte.reduce((s, x) => s + x.schritte.length, 0);
    const kacheln = [[a.dauer || "–", "Zeitaufwand"], [String(anzahl), anzahl === 1 ? "Schritt" : "Schritte"], ["Keine", "Vorkenntnisse nötig"]];
    const ky = mm(120), kw = (W - mm(8)) / 3;
    kacheln.forEach(([v, l], i) => { const x = L + i * (kw + mm(4)); box(x, ky, kw, mm(22), PAPER);
      doc.font("B").fontSize(15).fillColor(INK).text(v, x + mm(5), ky + mm(4.5), { width: kw - mm(10), lineBreak: false, ellipsis: true });
      doc.font("R").fontSize(8.5).fillColor(MUTED).text(l, x + mm(5), ky + mm(13.5), { width: kw - mm(10) }); });
    doc.y = ky + mm(30);

    // Das brauchen Sie
    if (a.brauchen.length) {
      const zeilen = a.brauchen.map(t => hoehe(t, "R", 10.5, W - mm(22)) + 7), h = zeilen.reduce((s, x) => s + x, 0) + mm(17);
      need(h); const y0 = doc.y; box(L, y0, W, h, SOFT);
      doc.font("S").fontSize(11.5).fillColor(VIOLET).text("Das brauchen Sie", L + mm(7), y0 + mm(6));
      let y = y0 + mm(13.5);
      a.brauchen.forEach((t, i) => { doc.roundedRect(L + mm(7), y + 1, 11, 11, 3).lineWidth(1).strokeColor("#b9a8f5").stroke();
        doc.font("R").fontSize(10.5).fillColor(INK2).text(t, L + mm(14), y, { width: W - mm(22), lineGap: 2.4 }); y += zeilen[i]; });
      doc.y = y0 + h + mm(6);
    }
    // Überblick
    need(mm(20) + a.abschnitte.length * 18);
    doc.font("S").fontSize(11.5).fillColor(INK).text("So gehen wir vor", L, doc.y); doc.y += mm(2.5);
    a.abschnitte.forEach((s, i) => { const y = doc.y;
      doc.circle(L + 8, y + 7, 8).fill(grad(L, y, L + 16, y + 16));
      doc.font("B").fontSize(8.5).fillColor("#ffffff").text(String(i + 1), L, y + 3.4, { width: 16, align: "center" });
      doc.font("M").fontSize(10.5).fillColor(INK2).text(s.titel, L + mm(9), y + 1.5, { width: W - mm(9) }); doc.y = Math.max(doc.y, y + 16) + 5; });

    // ---------- Abschnitte ----------
    let lauf = 0;
    a.abschnitte.forEach((s, i) => {
      neueSeite();
      doc.font("S").fontSize(9).fillColor(VIOLET).text(`TEIL ${i + 1} VON ${a.abschnitte.length}`, L, doc.y, { characterSpacing: 1.4 });
      doc.font("B").fontSize(21).fillColor(INK).text(s.titel, L, doc.y + 3, { width: W, lineGap: 1 });
      if (s.einleitung) doc.font("R").fontSize(11).fillColor(MUTED).text(s.einleitung, L, doc.y + mm(2), { width: W, lineGap: 2.6 });
      doc.y += mm(7);
      for (const x of s.schritte) {
        lauf++;
        const tx = L + mm(13), tw = W - mm(13);
        let bildH = 0, im = null;
        if (x.bild) { try { im = doc.openImage(Buffer.from(x.bild.split(",")[1], "base64")); bildH = Math.min(mm(85), im.height * ((tw - 8) / im.width)) + 8; } catch { im = null; } }
        const hTun = hoehe(x.tun, "S", 11.5, tw), hDet = x.detail ? hoehe(x.detail, "R", 10, tw) + 4 : 0;
        const hErg = x.ergebnis ? hoehe(x.ergebnis, "R", 9.8, tw - mm(14)) + mm(7) : 0;
        need(Math.min(hTun + hDet + (bildH ? bildH + 8 : 0) + (hErg ? hErg + 6 : 0) + mm(8), bottom() - mm(30)));
        const y0 = doc.y;
        doc.circle(L + mm(4.5), y0 + mm(4.5), mm(4.5)).fill(grad(L, y0, L + mm(9), y0 + mm(9)));
        doc.font("B").fontSize(11).fillColor("#ffffff").text(String(lauf), L, y0 + mm(4.5) - 6.5, { width: mm(9), align: "center" });
        doc.font("S").fontSize(11.5).fillColor(INK).text(x.tun, tx, y0 + 2, { width: tw, lineGap: 2.4 });
        if (x.detail) doc.font("R").fontSize(10).fillColor(INK2).text(x.detail, tx, doc.y + 4, { width: tw, lineGap: 2.4 });
        if (im) { doc.y += 8; need(bildH); const by = doc.y; box(tx, by, tw, bildH, PAPER, 10);
          doc.image(im, tx + 4, by + 4, { fit: [tw - 8, bildH - 8], align: "center", valign: "center" }); doc.y = by + bildH; }
        if (x.ergebnis) { doc.y += 7; need(hErg); const ey = doc.y; box(tx, ey, tw, hErg, OK_BG, 10);
          doc.circle(tx + mm(5.5), ey + mm(5.2), mm(2.8)).fill("#22c58b"); haken(tx + mm(2.9), ey + mm(2.6), mm(5.2), "#ffffff");
          doc.font("R").fontSize(9.8).fillColor(OK_FG).text(x.ergebnis, tx + mm(11), ey + mm(3.4), { width: tw - mm(14), lineGap: 2.2 }); doc.y = ey + hErg; }
        // Verbindungslinie zum nächsten Schritt
        doc.y += mm(7);
      }
      if (s.hinweis) { const warn = s.hinweis.art === "achtung", h = hoehe(s.hinweis.text, "R", 10, W - mm(16)) + mm(15);
        need(h); const y = doc.y; box(L, y, W, h, warn ? WARN_BG : SOFT);
        doc.rect(L, y, mm(1.4), h).fill(warn ? "#f59e0b" : "#8b5cf6");
        doc.font("S").fontSize(10).fillColor(warn ? WARN_FG : VIOLET).text(warn ? "Achtung" : "Tipp", L + mm(7), y + mm(4.5));
        doc.font("R").fontSize(10).fillColor(warn ? WARN_FG : INK2).text(s.hinweis.text, L + mm(7), y + mm(9.5), { width: W - mm(16), lineGap: 2.4 }); doc.y = y + h + mm(5); }
    });

    // ---------- Geschafft ----------
    if (a.fertig) { const h = hoehe(a.fertig, "R", 11, W - mm(36)) + mm(20); need(h + mm(6)); doc.y += mm(4); const y = doc.y;
      box(L, y, W, h, OK_BG, 16); doc.circle(L + mm(13), y + h / 2, mm(6.5)).fill("#22c58b"); haken(L + mm(7.2), y + h / 2 - mm(5.8), mm(11.6), "#ffffff");
      doc.font("B").fontSize(15).fillColor(OK_FG).text("Geschafft!", L + mm(25), y + mm(6));
      doc.font("R").fontSize(11).fillColor(OK_FG).text(a.fertig, L + mm(25), doc.y + 3, { width: W - mm(36), lineGap: 2.4 }); doc.y = y + h + mm(8); }

    // ---------- Wenn etwas nicht klappt ----------
    if (a.probleme.length) { need(mm(30)); doc.font("B").fontSize(17).fillColor(INK).text("Wenn etwas nicht klappt", L, doc.y); doc.y += mm(3);
      for (const p of a.probleme) { const h = hoehe(p.frage, "S", 10.5, W) + hoehe(p.antwort, "R", 10, W) + mm(7); need(h);
        doc.font("S").fontSize(10.5).fillColor(INK).text(p.frage, L, doc.y, { width: W, lineGap: 2 });
        doc.font("R").fontSize(10).fillColor(INK2).text(p.antwort, L, doc.y + 2, { width: W, lineGap: 2.4 });
        doc.y += mm(3); doc.moveTo(L, doc.y).lineTo(R, doc.y).lineWidth(.5).strokeColor(LINE).stroke(); doc.y += mm(3); } doc.y += mm(4); }

    // ---------- Begriffe ----------
    if (a.begriffe.length) { need(mm(28)); doc.font("B").fontSize(17).fillColor(INK).text("Kurz erklärt", L, doc.y); doc.y += mm(3);
      for (const b of a.begriffe) { const h = Math.max(hoehe(b.erklaerung, "R", 10, W - mm(42)), 12) + mm(3.5); need(h); const y = doc.y;
        doc.font("S").fontSize(10).fillColor(VIOLET).text(b.wort, L, y, { width: mm(38) });
        doc.font("R").fontSize(10).fillColor(INK2).text(b.erklaerung, L + mm(42), y, { width: W - mm(42), lineGap: 2.4 }); doc.y = y + h; } doc.y += mm(4); }

    // ---------- Hilfe ----------
    const kontakt = [f.email && `E-Mail: ${f.email}`, f.phone && `Telefon: ${f.phone}`, f.website && `Web: ${f.website}`].filter(Boolean);
    const hilfe = "Wenn Sie an einer Stelle nicht weiterkommen, melden Sie sich einfach – am schnellsten über den Chat im Kundenportal.";
    const hh = mm(7) + hoehe("Wir helfen Ihnen gern", "B", 14, W - mm(18)) + 3 + hoehe(hilfe, "R", 10, W - mm(18)) + (kontakt.length ? 8 + kontakt.length * 16 : 0) + mm(7);
    need(hh + mm(4)); doc.y += mm(2); const hy = doc.y;
    box(L, hy, W, hh, INK, 16);
    doc.font("B").fontSize(14).fillColor("#ffffff").text("Wir helfen Ihnen gern", L + mm(9), hy + mm(7));
    doc.font("R").fontSize(10).fillColor("#d6d6db").text(hilfe, L + mm(9), doc.y + 3, { width: W - mm(18), lineGap: 2.4 });
    let ky2 = doc.y + 8; for (const k of kontakt) { doc.font("M").fontSize(10).fillColor("#ffffff").text(k, L + mm(9), ky2, { lineBreak: false }); ky2 += 16; }

    // ---------- Fußzeilen ----------
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i); const y = doc.page.height - mm(14), alt = doc.page.margins.bottom; doc.page.margins.bottom = 0;
      doc.moveTo(L, y - 6).lineTo(R, y - 6).lineWidth(.4).strokeColor(LINE).stroke();
      doc.font("R").fontSize(7.8).fillColor(MUTED).text(`${f.name || "Reeder Software GmbH"}  ·  ${a.titel}`, L, y, { width: W - mm(30), lineBreak: false, ellipsis: true });
      doc.text(`Seite ${i + 1} von ${range.count}`, L, y, { width: W, align: "right", lineBreak: false });
      doc.page.margins.bottom = alt;
    }
    doc.end();
  });
}
