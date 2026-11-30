// Anleitungen für Kunden als gesetztes Dokument im Reeder-Design: Installation, „Website online bringen“, Bedienung, Montage.
// Aufbau: Titelseite · „Auf einen Blick“ (Projektdaten, Vorbereitung, Inhalt mit Seitenzahlen, Ablauf) · Kapitel mit
// nummerierten Schritten · Anhang (Hilfe, Begriffe, Kontakt). Kopf- und Fußzeilen mit Kapitel, Dokumentnummer und Seite.
// Claude liefert nur den Inhalt (anleitung.json, siehe ANLEITUNG_FORMAT); Projektdaten kommen aus dem Board, nie aus Annahmen.
import PDFDocument from "pdfkit";
import path from "node:path";

const FONTS = path.resolve("assets/fonts");
const mm = v => v * 72 / 25.4;
const INK = "#111114", INK2 = "#3a3a40", MUTED = "#6e6e73", LINE = "#dedee3", HAIR = "#ececf0", PAPER = "#f6f6f8", ACCENT = "#5b3fd6";
const OK = "#16774f", OK_L = "#2fb67c", WARN = "#8a4b08", WARN_L = "#e0a030", TIPP_L = "#8b7cf0";
const txt = (s, max = 2000) => String(s ?? "").replace(/\r/g, "").trim().slice(0, max);
const liste = (a, max = 60) => (Array.isArray(a) ? a : []).slice(0, max);
const datum = d => d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" });

/** Anbieter, die das Board kennt (Angaben für die Anleitung) */
export const ANBIETER = { ionos: "IONOS", strato: "STRATO", allinkl: "ALL-INKL.COM", hostinger: "Hostinger", hosteurope: "Host Europe", netcup: "netcup" };
export const ARTEN = { hosting_anleitung: "Website online bringen", installation: "Installation", handbuch: "Bedienung", bauanleitung: "Montage" };

/** Aufbau der anleitung.json – steht so auch im Auftrag an Claude */
export const ANLEITUNG_FORMAT = `{
  "titel": "Ihre Website online bringen",
  "untertitel": "Ein Satz, worum es geht und für wen",
  "dauer": "ca. 20 Minuten",
  "brauchen": ["Was der Kunde vorher bereitlegt – je ein Punkt"],
  "abschnitte": [
    { "titel": "Kurzer Kapiteltitel", "ziel": "Ein Satz: Was ist nach diesem Kapitel erreicht?",
      "schritte": [
        { "tun": "Genau eine Handlung, beginnend mit dem Verb.",
          "detail": "Optional: kurze Erklärung.",
          "bild": "optional: data:image/png;base64,… (echtes Bildschirmfoto, höchstens 400 KB)",
          "bildtext": "optional: Unterschrift zum Bild",
          "ergebnis": "Optional: Woran der Kunde erkennt, dass es geklappt hat." }
      ],
      "hinweis": { "art": "tipp oder achtung", "text": "Optional" } }
  ],
  "fertig": "Was der Kunde am Ende hat.",
  "probleme": [ { "frage": "Typisches Problem aus Sicht des Kunden", "antwort": "So lösen Sie es …" } ],
  "begriffe": [ { "wort": "Fachbegriff", "erklaerung": "Erklärung in einem Satz." } ]
}`;

/** Inhalt prüfen und auf das Nötige kürzen; wirft bei leerem Inhalt */
export function anleitungSaeubern(roh) {
  const a = typeof roh === "string" ? JSON.parse(roh) : roh;
  const abschnitte = liste(a?.abschnitte, 20).map(s => ({
    titel: txt(s?.titel, 90), ziel: txt(s?.ziel || s?.einleitung, 400),
    schritte: liste(s?.schritte, 30).map(x => ({ tun: txt(x?.tun, 500), detail: txt(x?.detail, 1000), ergebnis: txt(x?.ergebnis, 400), bildtext: txt(x?.bildtext, 160),
      bild: /^data:image\/(png|jpe?g);base64,/.test(String(x?.bild || "")) && String(x.bild).length < 700000 ? String(x.bild) : null })).filter(x => x.tun),
    hinweis: s?.hinweis && txt(s.hinweis.text) ? { art: s.hinweis.art === "achtung" ? "achtung" : "tipp", text: txt(s.hinweis.text, 700) } : null,
  })).filter(s => s.titel && s.schritte.length);
  if (!txt(a?.titel) || !abschnitte.length) throw new Error("Die Anleitung braucht einen Titel und mindestens einen Abschnitt mit Schritten.");
  return { titel: txt(a.titel, 110), untertitel: txt(a.untertitel, 220), dauer: txt(a.dauer, 40), brauchen: liste(a.brauchen, 10).map(x => txt(x, 200)).filter(Boolean),
    abschnitte, fertig: txt(a.fertig, 600),
    probleme: liste(a.probleme, 12).map(x => ({ frage: txt(x?.frage, 200), antwort: txt(x?.antwort, 700) })).filter(x => x.frage && x.antwort),
    begriffe: liste(a.begriffe, 16).map(x => ({ wort: txt(x?.wort, 50), erklaerung: txt(x?.erklaerung, 300) })).filter(x => x.wort && x.erklaerung) };
}

/** Angaben aus dem Board lesbar machen (nur was bekannt ist) */
export function angabenZeilen(g = {}) {
  const anb = g.anbieter === "sonstiger" ? txt(g.anbieterName, 60) : ANBIETER[g.anbieter] || "";
  return [["Website-Adresse", txt(g.domain, 120)], ["Anbieter (Hosting)", anb], ["Plattform", txt(g.plattform, 80)], ["Ihr Ansprechpartner bei uns", txt(g.ansprechpartner, 120)]].filter(([, v]) => v);
}

/** d: { firma: {name, brand, email, phone, website}, kunde, projekt, art, dokNr, version, angaben, dateien: [name], a } → PDF-Buffer */
export function renderAnleitungPdf(d) {
  return new Promise((resolve, reject) => {
    const a = d.a, f = d.firma || {}, brand = f.brand || "Software";
    const L = mm(22), R = mm(188), W = R - L, TOP = mm(26), BOT = mm(24);
    const doc = new PDFDocument({ size: "A4", bufferPages: true, margins: { top: TOP, bottom: BOT, left: L, right: mm(22) }, autoFirstPage: true,
      info: { Title: a.titel, Author: f.name || "Reeder Software GmbH", Creator: "Reeder Board", Subject: d.projekt || "" } });
    const chunks = []; doc.on("data", x => chunks.push(x)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
    doc.registerFont("R", path.join(FONTS, "Inter_400Regular.ttf")); doc.registerFont("M", path.join(FONTS, "Inter_500Medium.ttf"));
    doc.registerFont("S", path.join(FONTS, "Inter_600SemiBold.ttf")); doc.registerFont("B", path.join(FONTS, "Inter_700Bold.ttf"));
    const grad = (x1, y1, x2, y2) => { const g = doc.linearGradient(x1, y1, x2, y2); g.stop(0, "#4f7cff").stop(.55, "#8b5cf6").stop(1, "#ec4899"); return g; };
    const unten = () => doc.page.height - BOT - mm(4);
    const kopf = []; let kapitelJetzt = "";
    const seite = (label = kapitelJetzt) => { doc.addPage(); kopf[doc.bufferedPageRange().count - 1] = label; doc.y = TOP + mm(4); };
    const need = h => { if (doc.y + h > unten()) seite(); };
    const H = (t, font, size, w, gap = 2.6) => doc.font(font).fontSize(size).heightOfString(t, { width: w, lineGap: gap });
    const t = (s, x, y, o = {}) => doc.font(o.f || "R").fontSize(o.s || 10).fillColor(o.c || INK2).text(s, x, y, { width: o.w ?? W, lineGap: o.g ?? 2.6, ...(o.o || {}) });
    const linie = (y, x1 = L, x2 = R, farbe = LINE, b = .6) => doc.moveTo(x1, y).lineTo(x2, y).lineWidth(b).strokeColor(farbe).stroke();
    const logo = (x, y, gr) => { doc.save().translate(x, y).scale(gr / 72).translate(-16.5, -9);
      doc.path("M52 10C66 30 75 54 78 80H52Z").fill(grad(52, 10, 78, 80)); doc.path("M45 28C37 44 30 62 27 80H45Z").fill(INK); doc.restore(); };
    const art = ARTEN[d.art] || "Anleitung";
    const zeilen = angabenZeilen(d.angaben);
    const anzahl = a.abschnitte.reduce((s, x) => s + x.schritte.length, 0);

    // ================= Seite 1: Titel =================
    kopf[0] = null;
    logo(L, mm(20), mm(10));
    t("Reeder", L + mm(13), mm(22.2), { f: "B", s: 12.5, c: INK, w: 200, o: { continued: true } }); doc.font("R").fillColor(MUTED).text(` ${brand}`);
    t(`Dokument ${d.dokNr}`, L, mm(22.6), { s: 9, c: MUTED, o: { align: "right" } });
    const ty = mm(92);
    doc.rect(L, ty, 3, mm(46)).fill(grad(L, ty, L + 3, ty + mm(46)));
    t(`Anleitung · ${art}`.toUpperCase(), L + mm(8), ty + 1, { f: "S", s: 8.5, c: ACCENT, w: W - mm(8), o: { characterSpacing: 1.3 } });
    t(a.titel, L + mm(8), doc.y + mm(3), { f: "B", s: 27, c: INK, w: W - mm(8), g: 1 });
    if (a.untertitel) t(a.untertitel, L + mm(8), doc.y + mm(3), { s: 12, c: INK2, w: W - mm(20) });
    t([d.kunde, zeilen.find(z => z[0] === "Website-Adresse")?.[1]].filter(Boolean).join("  ·  "), L + mm(8), doc.y + mm(5), { f: "M", s: 10.5, c: MUTED, w: W - mm(8) });
    // Eckdaten unten
    const my = mm(232); linie(my);
    const meta = [["Erstellt für", d.kunde || "–"], ["Erstellt von", f.name || "Reeder Software GmbH"], ["Version", d.version], ["Stand", datum(new Date())], ["Umfang", "…"], ["Zeitaufwand", a.dauer || "–"]];
    const mw = W / 3; let umfangPos = null;
    meta.forEach(([k, v], i) => { const x = L + (i % 3) * mw, y = my + mm(5) + Math.floor(i / 3) * mm(15);
      t(k, x, y, { s: 8, c: MUTED, w: mw - mm(4) }); if (k === "Umfang") umfangPos = { x, y: y + 11 }; else t(v, x, y + 11, { f: "M", s: 10.5, c: INK, w: mw - mm(4), o: { lineBreak: false, ellipsis: true } }); });

    // ================= Seite 2: Auf einen Blick =================
    seite("Auf einen Blick"); kapitelJetzt = "Auf einen Blick";
    t("Auf einen Blick", L, doc.y, { f: "B", s: 21, c: INK });
    t(`Diese Anleitung führt Sie in ${a.abschnitte.length} Kapiteln und ${anzahl} Schritten durch ${art === "Anleitung" ? "den Ablauf" : `das Thema „${art}“`}. Sie brauchen keine Vorkenntnisse. Arbeiten Sie die Kapitel der Reihe nach durch.`, L, doc.y + mm(2), { s: 10.5, w: W - mm(10) });
    doc.y += mm(7);
    const tabelle = (titel, rows, w1 = mm(56)) => {
      t(titel, L, doc.y, { f: "S", s: 11.5, c: INK }); doc.y += mm(2.5); linie(doc.y, L, R, INK, .8);
      for (const [k, v] of rows) { const h = Math.max(H(v, "M", 10, W - w1), H(k, "R", 9.5, w1 - mm(4)), 12) + mm(4.4); need(h); const y = doc.y + mm(2.2);
        t(k, L, y, { s: 9.5, c: MUTED, w: w1 - mm(4) }); t(v, L + w1, y, { f: "M", s: 10, c: INK, w: W - w1 }); doc.y = y + h - mm(2.2); linie(doc.y, L, R, HAIR); }
      doc.y += mm(7);
    };
    const daten = [...zeilen];
    if (liste(d.dateien).length) daten.push(["Ihre Dateien", liste(d.dateien, 8).join(", ")]);
    daten.push(["Fragen an", [f.name, f.email, f.phone].filter(Boolean).join(" · ")]);
    tabelle("Ihre Projektdaten", daten);
    if (a.brauchen.length) {
      t("Vorbereitung – das brauchen Sie", L, doc.y, { f: "S", s: 11.5, c: INK }); doc.y += mm(2.5); linie(doc.y, L, R, INK, .8); doc.y += mm(2);
      a.brauchen.forEach((b, i) => { const h = H(b, "R", 10, W - mm(10)) + mm(2.6); need(h); const y = doc.y;
        t(String(i + 1).padStart(2, "0"), L, y + .8, { f: "S", s: 9, c: ACCENT, w: mm(8) }); t(b, L + mm(10), y, { s: 10, w: W - mm(10) }); doc.y = y + h; });
      doc.y += mm(6);
    }
    // Inhalt (Seitenzahlen werden am Ende eingetragen)
    need(mm(20) + (a.abschnitte.length + 1) * mm(8));
    t("Inhalt", L, doc.y, { f: "S", s: 11.5, c: INK }); doc.y += mm(2.5); linie(doc.y, L, R, INK, .8);
    const inhalt = [];
    const inhaltZeile = (nr, titel) => { const y = doc.y + mm(2.6);
      t(nr, L, y, { f: "S", s: 10, c: ACCENT, w: mm(10) }); t(titel, L + mm(10), y, { f: "M", s: 10.5, c: INK, w: W - mm(30), o: { lineBreak: false, ellipsis: true } });
      inhalt.push({ y, seite: 0 }); doc.y = y + mm(5.6); linie(doc.y, L, R, HAIR); };
    a.abschnitte.forEach((s, i) => inhaltZeile(String(i + 1), s.titel));
    const anhangDa = a.probleme.length || a.begriffe.length || true;
    if (anhangDa) inhaltZeile("A", "Anhang: Hilfe, Begriffe und Kontakt");
    doc.y += mm(8);
    // Ablauf als Grafik
    const n = a.abschnitte.length, bw = (W - (n - 1) * mm(6)) / Math.min(n, 4), rows = Math.ceil(n / 4);
    need(mm(12) + rows * mm(22));
    t("Ablauf", L, doc.y, { f: "S", s: 11.5, c: INK }); doc.y += mm(4); const ab0 = doc.y;
    a.abschnitte.forEach((s, i) => { const r = Math.floor(i / 4), c = i % 4, x = L + c * (bw + mm(6)), y = ab0 + r * mm(22);
      doc.roundedRect(x, y, bw, mm(16), 6).lineWidth(.8).strokeColor(LINE).stroke();
      t(String(i + 1), x + mm(3.5), y + mm(3), { f: "B", s: 10, c: ACCENT, w: mm(6) });
      t(s.titel, x + mm(9), y + mm(3), { f: "M", s: 8.8, c: INK, w: bw - mm(12), g: 1.2, o: { height: mm(11), ellipsis: true } });
      if (c < 3 && i < n - 1) { const ax = x + bw + mm(1.2), ay = y + mm(8); doc.moveTo(ax, ay).lineTo(ax + mm(3.4), ay).lineWidth(.8).strokeColor(MUTED).stroke();
        doc.moveTo(ax + mm(2.4), ay - 2.2).lineTo(ax + mm(3.6), ay).lineTo(ax + mm(2.4), ay + 2.2).stroke(); } });
    doc.y = ab0 + rows * mm(22);

    // ================= Kapitel =================
    let abb = 0;
    a.abschnitte.forEach((s, i) => {
      kapitelJetzt = `${i + 1}  ${s.titel}`; seite(kapitelJetzt); inhalt[i].seite = doc.bufferedPageRange().count;
      t(`KAPITEL ${i + 1}`, L, doc.y, { f: "S", s: 8.5, c: ACCENT, o: { characterSpacing: 1.3 } });
      t(s.titel, L, doc.y + mm(1.5), { f: "B", s: 20, c: INK, g: 1 });
      if (s.ziel) { doc.y += mm(3); const y = doc.y; t("Ziel", L, y + .5, { f: "S", s: 9.5, c: INK, w: mm(16) }); t(s.ziel, L + mm(16), y, { s: 10, w: W - mm(16) }); doc.y = y + H(s.ziel, "R", 10, W - mm(16)); }
      doc.y += mm(5); linie(doc.y, L, R, INK, .8);
      s.schritte.forEach((x, k) => {
        const nr = `${i + 1}.${k + 1}`, tx = L + mm(16), tw = W - mm(16);
        let im = null, bh = 0; if (x.bild) { try { im = doc.openImage(Buffer.from(x.bild.split(",")[1], "base64")); bh = Math.min(mm(80), im.height * ((tw - 2) / im.width)); } catch { im = null; } }
        const hT = H(x.tun, "S", 11, tw), hD = x.detail ? H(x.detail, "R", 10, tw) + 4 : 0, hE = x.ergebnis ? H(`Ergebnis: ${x.ergebnis}`, "R", 9.8, tw - mm(5)) + mm(5) : 0;
        need(Math.min(mm(5) + hT + hD + (im ? bh + mm(10) : 0) + hE + mm(4), unten() - TOP - mm(10)));
        const y0 = doc.y + mm(4.5);
        t(nr, L, y0 + .5, { f: "S", s: 10.5, c: ACCENT, w: mm(14) });
        t(x.tun, tx, y0, { f: "S", s: 11, c: INK, w: tw });
        if (x.detail) t(x.detail, tx, doc.y + 3, { s: 10, w: tw });
        if (im) { abb++; doc.y += mm(3); need(bh + mm(8)); const by = doc.y; doc.rect(tx, by, tw, bh + 2).lineWidth(.6).strokeColor(LINE).stroke();
          doc.image(im, tx + 1, by + 1, { fit: [tw - 2, bh], align: "center", valign: "center" });
          t(`Abb. ${abb}${x.bildtext ? `  ${x.bildtext}` : ""}`, tx, by + bh + mm(2), { s: 8.5, c: MUTED, w: tw }); }
        if (x.ergebnis) { doc.y += mm(3); const ey = doc.y, h = H(`Ergebnis: ${x.ergebnis}`, "R", 9.8, tw - mm(5));
          doc.rect(tx, ey, 2.2, h + 2).fill(OK_L);
          doc.font("S").fontSize(9.8).fillColor(OK).text("Ergebnis: ", tx + mm(4), ey + 1, { continued: true, width: tw - mm(5), lineGap: 2.4 }).font("R").text(x.ergebnis); doc.y = ey + h + 2; }
        doc.y += mm(4.5); if (k < s.schritte.length - 1) linie(doc.y, L, R, HAIR);
      });
      if (s.hinweis) { const warn = s.hinweis.art === "achtung", lab = warn ? "Achtung" : "Tipp", h = H(s.hinweis.text, "R", 10, W - mm(10)) + mm(10);
        doc.y += mm(3); need(h); const y = doc.y; doc.rect(L, y, W, h).fill(PAPER); doc.rect(L, y, 2.6, h).fill(warn ? WARN_L : TIPP_L);
        t(lab, L + mm(6), y + mm(3.2), { f: "S", s: 9.5, c: warn ? WARN : ACCENT }); t(s.hinweis.text, L + mm(6), doc.y + 1, { s: 10, c: warn ? WARN : INK2, w: W - mm(10) }); doc.y = y + h + mm(3); }
    });

    // ================= Abschluss =================
    if (a.fertig) { const h = H(a.fertig, "R", 10.5, W - mm(10)) + mm(15); doc.y += mm(6); need(h); const y = doc.y;
      doc.rect(L, y, 2.6, h).fill(OK_L);
      t("Geschafft", L + mm(6), y + mm(1), { f: "B", s: 14, c: OK }); t(a.fertig, L + mm(6), doc.y + 2, { s: 10.5, c: INK2, w: W - mm(10) }); doc.y = y + h; }

    // ================= Anhang =================
    kapitelJetzt = "A  Anhang"; seite(kapitelJetzt); inhalt[inhalt.length - 1].seite = doc.bufferedPageRange().count;
    t("ANHANG", L, doc.y, { f: "S", s: 8.5, c: ACCENT, o: { characterSpacing: 1.3 } });
    t("Hilfe, Begriffe und Kontakt", L, doc.y + mm(1.5), { f: "B", s: 20, c: INK }); doc.y += mm(6);
    if (a.probleme.length) { t("A.1  Wenn etwas nicht klappt", L, doc.y, { f: "S", s: 11.5, c: INK }); doc.y += mm(2.5); linie(doc.y, L, R, INK, .8);
      for (const p of a.probleme) { const h = H(p.frage, "S", 10, W) + H(p.antwort, "R", 10, W) + mm(7); need(h); const y = doc.y + mm(2.6);
        t(p.frage, L, y, { f: "S", s: 10, c: INK }); t(p.antwort, L, doc.y + 2, { s: 10 }); doc.y += mm(2.6); linie(doc.y, L, R, HAIR); } doc.y += mm(7); }
    if (a.begriffe.length) { need(mm(20)); t("A.2  Begriffe kurz erklärt", L, doc.y, { f: "S", s: 11.5, c: INK }); doc.y += mm(2.5); linie(doc.y, L, R, INK, .8);
      for (const b of a.begriffe) { const h = Math.max(H(b.erklaerung, "R", 10, W - mm(44)), 12) + mm(4.4); need(h); const y = doc.y + mm(2.2);
        t(b.wort, L, y, { f: "S", s: 10, c: INK, w: mm(40) }); t(b.erklaerung, L + mm(44), y, { s: 10, w: W - mm(44) }); doc.y = y + h - mm(2.2); linie(doc.y, L, R, HAIR); } doc.y += mm(7); }
    const kontakt = [["Firma", f.name], ["E-Mail", f.email], ["Telefon", f.phone], ["Web", f.website]].filter(([, v]) => v);
    const ktext = "Kommen Sie an einer Stelle nicht weiter? Schreiben Sie uns – am schnellsten über den Chat im Kundenportal. Nennen Sie dabei die Schrittnummer, z. B. „Schritt 2.3“.";
    const kh = mm(10) + H(ktext, "R", 10, W - mm(12)) + mm(3) + kontakt.length * mm(6.2) + mm(2); need(kh + mm(12));
    t(`A.${(a.probleme.length ? 1 : 0) + (a.begriffe.length ? 1 : 0) + 1}  Kontakt`, L, doc.y, { f: "S", s: 11.5, c: INK }); doc.y += mm(3.5);
    const ky = doc.y; doc.roundedRect(L, ky, W, kh, 8).fill(PAPER);
    t(ktext, L + mm(6), ky + mm(5), { s: 10, w: W - mm(12) });
    let yk = doc.y + mm(2.5); for (const [k, v] of kontakt) { t(k, L + mm(6), yk, { s: 9.5, c: MUTED, w: mm(22) }); t(v, L + mm(30), yk, { f: "M", s: 10, c: INK, w: W - mm(36), o: { lineBreak: false } }); yk += mm(6.2); }

    // ================= Seitenzahlen, Inhalt, Kopf- und Fußzeilen =================
    const range = doc.bufferedPageRange(), gesamt = range.count;
    doc.switchToPage(0); if (umfangPos) t(`${gesamt} Seiten`, umfangPos.x, umfangPos.y, { f: "M", s: 10.5, c: INK, w: mw - mm(4), o: { lineBreak: false } });
    doc.switchToPage(1); for (const e of inhalt) t(String(e.seite || ""), L, e.y, { f: "M", s: 10.5, c: MUTED, o: { align: "right", lineBreak: false } });
    for (let i = 0; i < gesamt; i++) {
      doc.switchToPage(i); const altB = doc.page.margins.bottom, altT = doc.page.margins.top; doc.page.margins.bottom = 0; doc.page.margins.top = 0;
      if (i > 0) { t(kopf[i] || "", L, mm(13), { s: 8, c: MUTED, w: W * .6, o: { lineBreak: false, ellipsis: true } });
        t(a.titel, L, mm(13), { s: 8, c: MUTED, o: { align: "right", lineBreak: false, ellipsis: true } }); linie(mm(17.5), L, R, HAIR, .5); }
      const y = doc.page.height - mm(14); linie(y - 5, L, R, HAIR, .5);
      t(`${f.name || "Reeder Software GmbH"}  ·  ${d.dokNr}  ·  Version ${d.version}`, L, y, { s: 7.8, c: MUTED, w: W * .7, o: { lineBreak: false, ellipsis: true } });
      t(`Seite ${i + 1} von ${gesamt}`, L, y, { s: 7.8, c: MUTED, o: { align: "right", lineBreak: false } });
      doc.page.margins.bottom = altB; doc.page.margins.top = altT;
    }
    doc.end();
  });
}
