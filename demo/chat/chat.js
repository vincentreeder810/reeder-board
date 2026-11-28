// Chat-Assistent für die Website – Beispiel: Links die Website eines fiktiven Fertigungsbetriebs mit Chat-Blase,
// rechts sieht der Betrieb jede Anfrage live (Verlauf, erkannte Absicht, Lead-Daten, angelegter Auftrag, Rückruf).
// Einfache Schlüsselwort-Erkennung, alles nur im Browser – nichts wird gespeichert oder verschickt.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const euro = v => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  const euroRund = v => Math.round(v).toLocaleString("de-DE") + " €";
  const r2 = v => Math.round(v * 100) / 100;
  const JAHR = new Date().getFullYear();
  const uhr = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const lieferDatum = (() => { const d = new Date(); d.setDate(d.getDate() + 1); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1); return d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }); })();

  /* ---------- Teile ab Lager (fiktiv) ---------- */
  const PRODUKTE = [
    { id: "zr", name: "Stirnrad Modul 1,5 · z = 32", nr: "ZR-15-32-C45", bild: "zahnrad", info: "Stahl C45 · Bohrung 12 mm", bestand: 64, staffel: [[1, 14.8], [10, 12.9], [50, 11.4]], such: /zahn|stirn|ritzel|getriebe|\brad|räder/ },
    { id: "kl", name: "Rillenkugellager 6204-2RS", nr: "KL-6204-2RS", bild: "lager", info: "20 × 47 × 14 mm · abgedichtet", bestand: 380, staffel: [[1, 6.9], [10, 5.6], [50, 4.8]], such: /lager|kugel/ },
    { id: "ts", name: "Trapezgewindespindel Tr 20 × 4", nr: "TS-20-4-1000", bild: "spindel", info: "C15 · Länge 1.000 mm", bestand: 22, staffel: [[1, 48.5], [10, 42.9], [50, 38.4]], such: /spindel|gewinde|trapez/ },
    { id: "ks", name: "Keilriemenscheibe SPZ Ø 100", nr: "KS-SPZ-100-2", bild: "kupplung", info: "Grauguss · 2-rillig", bestand: 41, staffel: [[1, 36.9], [10, 32.5], [50, 28.9]], such: /riemen|scheibe|keil/ },
  ];
  const prod = id => PRODUKTE.find(p => p.id === id);
  const preis = (p, m) => p.staffel.filter(([ab]) => m >= ab).pop()[1];
  const staffelText = (p, m) => { const s = p.staffel.filter(([ab]) => m >= ab).pop(); return s[0] > 1 ? `Staffelpreis ab ${s[0]} Stk.` : `ab 10 Stk. ${euro(p.staffel[1][1])}`; };

  // Website: Teile-Kacheln
  $("[data-site-teile]").innerHTML = PRODUKTE.map(p => `<article class="s-teil"><img src="bilder/${p.bild}.webp" alt="${esc(p.name)}" loading="lazy"><div><small class="mono">${p.nr}</small><h3>${esc(p.name)}</h3><p>${p.info}</p>
    <div class="s-teil__unten"><span><b>ab ${euro(p.staffel[2][1])}</b><small>${p.bestand} auf Lager</small></span><button type="button" class="s-knopf s-knopf--rand" data-site-produkt="${p.id}">Anfragen</button></div></div></article>`).join("");

  /* ---------- Zustand ---------- */
  let S;
  const startZustand = () => ({ offen: false, begruesst: false, verlauf: [], absichten: [], korb: [], lead: { name: "", firma: "", mail: "", tel: "" }, auftraege: [], rueckruf: null, cad: null, gezaehlt: false,
    kpi: { chats: 17, geloest: 14, leads: 5, wert: 3240 }, besucherSeit: Date.now(), naechsteNr: 419, warteForm: null });
  S = startZustand();
  const ABSICHT = { bestellung: ["Bestellung", 97], lieferzeit: ["Lieferzeit", 94], cad: ["Sonderteil / CAD", 92], mensch: ["Rückruf gewünscht", 98], preis: ["Preisanfrage", 91], sonstiges: ["Allgemeine Frage", 60] };
  const absicht = k => { if (!S.absichten.includes(k)) { S.absichten.push(k); adZeichnen(); } };

  /* ---------- Chat-Oberfläche ---------- */
  const widget = $("#widget"), chat = $("[data-chat]"), verlauf = $("[data-verlauf]"), chipsEl = $("[data-chips]"), eingabe = $("[data-text]");
  const unten = () => { verlauf.scrollTop = verlauf.scrollHeight; };
  const chatAuf = () => {
    if (S.offen) return; S.offen = true; document.body.classList.add("chat-offen"); widget.classList.add("offen"); chat.setAttribute("aria-hidden", "false"); $("[data-punkt]").hidden = true; $("[data-gruss]").hidden = true;
    if (!S.begruesst) { S.begruesst = true; bot("Hallo! Ich bin der digitale Assistent der Muster-Fertigung Reeder. Ich suche Teile heraus, nenne Preise und Lieferzeiten, nehme CAD-Dateien an – oder verbinde Sie mit unserem Team. Was darf es sein?", { chips: "start" }); }
    if (!schmal()) setTimeout(() => eingabe.focus({ preventScroll: true }), 400);
  };
  const chatZu = () => { S.offen = false; document.body.classList.remove("chat-offen"); widget.classList.remove("offen"); chat.setAttribute("aria-hidden", "true"); };
  const CHIPS = {
    start: [["bestellen", "Teil bestellen"], ["lieferzeit", "Lieferzeit?"], ["cad", "CAD-Datei schicken"], ["mensch", "Mit Mensch sprechen"]],
    nachKorb: [["kasse", "Zur Bestellung"], ["bestellen", "Weiteres Teil"], ["lieferzeit", "Lieferzeit?"]],
    danach: [["lieferzeit", "Lieferzeit?"], ["cad", "CAD-Datei schicken"], ["mensch", "Mit Mensch sprechen"]],
    zeiten: [["slot:Heute, 15:00 Uhr", "Heute, 15:00"], ["slot:Heute, 16:30 Uhr", "Heute, 16:30"], ["slot:Morgen, 9:00 Uhr", "Morgen, 9:00"]],
  };
  const chipsZeigen = art => { chipsEl.innerHTML = (CHIPS[art] || []).map(([k, l]) => `<button type="button" class="chip-k" data-chip="${k}">${l}</button>`).join(""); chipsEl.hidden = !CHIPS[art]; };
  const blase = (wer, html, extra = "") => { verlauf.insertAdjacentHTML("beforeend", `<div class="nachricht nachricht--${wer}${extra}"><div class="nachricht__blase">${html}</div></div>`); unten(); };

  // Antworten des Assistenten laufen nacheinander, mit Tipp-Anzeige
  let kette = Promise.resolve();
  const bot = (text, opt = {}) => { kette = kette.then(async () => {
    chipsZeigen(null);
    verlauf.insertAdjacentHTML("beforeend", '<div class="nachricht nachricht--bot tippt" data-tippt><div class="nachricht__blase"><i></i><i></i><i></i></div></div>'); unten();
    await warte(ruhig ? 250 : Math.min(1500, 600 + text.length * 6));
    $("[data-tippt]")?.remove();
    if (text) { blase("bot", text); S.verlauf.push({ wer: "bot", text: text.replace(/<[^>]+>/g, "") }); }
    if (opt.html) { verlauf.insertAdjacentHTML("beforeend", opt.html); unten(); }
    if (opt.chips) chipsZeigen(opt.chips);
    if (opt.fokus && !schmal() && !vorfuehrung.laeuft) setTimeout(() => $(opt.fokus, verlauf.lastElementChild)?.focus({ preventScroll: true }), 50);
    if (opt.danach) opt.danach();
    adZeichnen();
  }); return kette; };
  const kunde = text => {
    blase("kunde", esc(text)); S.verlauf.push({ wer: "kunde", text });
    if (!S.gezaehlt) { S.gezaehlt = true; S.kpi.chats++; toast("", "✉", "Neuer Chat auf der Website", `Besucher aus Musterstadt: „${text.length > 48 ? text.slice(0, 46) + " …" : text}“`); }
    adZeichnen();
  };

  const kundeQ = text => { kette = kette.then(() => kunde(text)); return kette; };

  /* ---------- Bausteine im Chat ---------- */
  const karteHTML = (p, m = 1) => `<div class="pk" data-pk="${p.id}"><img src="bilder/${p.bild}.webp" alt="${esc(p.name)}"><div class="pk__text"><b>${esc(p.name)}</b><small class="mono">${p.nr}</small>
      <span class="pk__bestand"><i></i>${p.bestand} auf Lager · Versand heute</span>
      <div class="pk__preis"><b data-pk-preis>${euro(preis(p, m))}</b><small data-pk-hinweis>/Stk. · ${staffelText(p, m)}</small></div>
      <div class="pk__unten"><div class="menge"><button type="button" data-menge="-1" aria-label="Menge verringern">−</button><input data-pk-menge value="${m}" inputmode="numeric" aria-label="Menge"><button type="button" data-menge="1" aria-label="Menge erhöhen">+</button></div>
      <button type="button" class="pk__knopf" data-in-auftrag="${p.id}">In den Auftrag</button></div><small class="pk__summe" data-pk-summe>= ${euro(r2(preis(p, m) * m))} netto</small></div></div>`;
  const kartenReihe = (liste, m) => `<div class="pk-reihe${liste.length === 1 ? " pk-reihe--eins" : ""}">${liste.map(p => karteHTML(p, m)).join("")}</div>`;
  const summen = () => { const netto = r2(S.korb.reduce((s, x) => s + r2(preis(prod(x.id), x.menge) * x.menge), 0)), versand = netto >= 250 ? 0 : 9.9, mwst = r2((netto + versand) * .19); return { netto, versand, mwst, gesamt: r2(netto + versand + mwst) }; };
  const korbHTML = () => { const s = summen(); return `<table class="rechnung">${S.korb.map(x => { const p = prod(x.id); return `<tr><td>${x.menge} × ${esc(p.name)}<small>je ${euro(preis(p, x.menge))}</small></td><td>${euro(r2(preis(p, x.menge) * x.menge))}</td></tr>`; }).join("")}
    <tr><td>Versand<small>${s.versand ? "frei ab 250 € netto" : "frei ab 250 € netto – erfüllt"}</small></td><td>${euro(s.versand)}</td></tr><tr class="summe"><td>Summe netto</td><td>${euro(r2(s.netto + s.versand))}</td></tr><tr><td>zzgl. 19 % USt.</td><td>${euro(s.mwst)}</td></tr><tr class="gesamt"><td>Gesamt</td><td>${euro(s.gesamt)}</td></tr></table>`; };
  const formHTML = (art, felder, knopf) => `<div class="formkarte" data-form="${art}">${felder.map(([k, l, typ, ph]) => `<label>${l}<input data-f="${k}" type="${typ}" autocomplete="off" placeholder="${ph}" value="${esc(S.lead[k] || "")}"></label>`).join("")}<button type="button" class="pk__knopf pk__knopf--breit" data-form-senden="${art}">${knopf}</button></div>`;

  /* ---------- Was der Assistent tut ---------- */
  const A = {
    teile(ids, m) {
      absicht("bestellung");
      const liste = ids && ids.length ? ids.map(prod) : PRODUKTE, menge = m || (liste.length === 1 ? 10 : 1);
      return bot(liste.length === 1 ? `Gefunden – <b>${esc(liste[0].name)}</b>, sofort ab Lager lieferbar. Menge passt? Dann einfach „In den Auftrag“.` : "Gern! Hier unsere meistbestellten Teile ab Lager. Oder tippen Sie einfach, was Sie suchen – z. B. „40 Stirnräder Modul 1,5“.", { html: kartenReihe(liste, menge), chips: S.korb.length ? "nachKorb" : null });
    },
    inAuftrag(id, menge) {
      const p = prod(id); menge = Math.max(1, Math.min(9999, menge | 0));
      const da = S.korb.find(x => x.id === id); if (da) da.menge = menge; else S.korb.push({ id, menge });
      kunde(`${menge} × ${p.name} in den Auftrag`);
      const st = preis(p, menge), rest = menge - p.bestand;
      adEreignis("korb", `${menge} × ${p.name} in den Auftrag gelegt`);
      return bot(`Prima: <b>${menge} × ${esc(p.name)}</b> à ${euro(st)}${st < p.staffel[0][1] ? ` (Staffelpreis statt ${euro(p.staffel[0][1])})` : ""} = <b>${euro(r2(st * menge))} netto</b>. ${rest > 0 ? `${p.bestand} Stück gehen heute raus, die übrigen ${rest} fertigen wir nach – ca. 8 Werktage.` : "Alles sofort ab Lager lieferbar."} Noch etwas dazu?`, { chips: "nachKorb" });
    },
    kasse() {
      if (!S.korb.length) return A.teile();
      absicht("bestellung");
      return bot("Hier Ihre Bestellung im Überblick. Für die Auftragsbestätigung brauche ich noch drei Angaben:", { html: `<div class="zusammen">${korbHTML()}</div>${formHTML("bestellung", [["name", "Name", "text", "Vor- und Nachname"], ["firma", "Firma", "text", "Firmenname"], ["mail", "E-Mail", "email", "name@firma.de"]], "Verbindlich bestellen · auf Rechnung")}`, fokus: "[data-f=name]" });
    },
    bestellen(f) {
      const fehlt = [["name", "Ihren Namen"], ["firma", "die Firma"], ["mail", "eine gültige E-Mail-Adresse"]].filter(([k]) => k === "mail" ? !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.mail) : !f[k]);
      if (fehlt.length) return bot(`Fast geschafft – mir fehlt noch ${fehlt.map(x => x[1]).join(" und ")}.`);
      formSperren("bestellung");
      Object.assign(S.lead, f); kunde(`${f.name} · ${f.firma} · ${f.mail}`); leadZaehlen();
      const s = summen(), nr = `A-${JAHR}-0${S.naechsteNr++}`;
      S.auftraege.unshift({ nr, pos: S.korb.map(x => ({ ...x })), ...s, zeit: uhr() }); S.korb = [];
      S.kpi.wert += s.netto; S.kpi.geloest++;
      toast("gruen", "＋", "Neuer Auftrag aus dem Chat", `${nr} · ${f.firma} · ${euro(r2(s.netto + s.versand))} netto`);
      const vor = f.name.trim().split(/\s+/)[0];
      return bot(`Vielen Dank, ${esc(vor)}! Ihr Auftrag ist angelegt.`, { html: `<div class="bestaetigt"><i>✓</i><div><small>Auftragsnummer</small><b class="mono">${nr}</b><span>Bestätigung an ${esc(f.mail)} · Lieferung voraussichtlich ${lieferDatum}</span></div></div>`, chips: "danach" });
    },
    lieferzeit() {
      absicht("lieferzeit");
      return bot("Lagerteile, die bis <b>14 Uhr</b> bestellt sind, verlassen uns noch am selben Tag – meist sind sie am nächsten Werktag bei Ihnen. Gefräste Sonderteile: <b>5–8 Werktage</b>, 3D-Druck: <b>3–5 Werktage</b>. Express geht auf Anfrage.", { chips: S.korb.length ? "nachKorb" : "start" });
    },
    cad() {
      absicht("cad");
      return bot("Sehr gern! Schicken Sie mir Ihre STEP-, STL- oder DXF-Datei. Unsere Technik prüft die Fertigbarkeit und meldet sich mit einem Angebot.", { html: `<div class="upload"><label class="pk__knopf pk__knopf--rand">Datei auswählen<input type="file" data-datei accept=".step,.stp,.stl,.dxf,.igs,.iges,.pdf" hidden></label><button type="button" class="pk__knopf" data-beispieldatei>Beispieldatei verwenden</button><small>Die Datei bleibt in Ihrem Browser – nur der Name wird angezeigt.</small></div>` });
    },
    datei(name, groesse) {
      $$("[data-beispieldatei]").forEach(b => { b.disabled = true; });
      kunde(`Datei gesendet: ${name} (${groesse})`); S.cad = { name, groesse, zeit: uhr() };
      adEreignis("cad", `CAD-Datei ${name} empfangen`); toast("", "⬡", "Neue Zeichnung für die Technik", `${name} · Angebot bis morgen 12 Uhr`);
      if (S.lead.mail) return bot(`Danke – <b>${esc(name)}</b> ist angekommen und liegt bei unserer Technik. Das Angebot schicken wir bis morgen 12 Uhr an ${esc(S.lead.mail)}.`, { chips: "danach" });
      return bot(`Danke – <b>${esc(name)}</b> ist angekommen und liegt bei unserer Technik. Wohin dürfen wir das Angebot schicken?`, { html: formHTML("cad", [["name", "Name", "text", "Vor- und Nachname"], ["mail", "E-Mail", "email", "name@firma.de"]], "Angebot anfordern"), fokus: "[data-f=name]" });
    },
    cadKontakt(f) {
      if (!f.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.mail)) return bot("Bitte noch Name und eine gültige E-Mail-Adresse eintragen.");
      formSperren("cad"); Object.assign(S.lead, f); kunde(`${f.name} · ${f.mail}`); leadZaehlen();
      return bot(`Danke! Das Angebot zu ${esc(S.cad.name)} kommt bis morgen 12 Uhr an ${esc(f.mail)}.`, { chips: "danach" });
    },
    mensch() {
      absicht("mensch");
      return bot("Klar – ich verbinde Sie mit unserem Vertrieb. Frau Kaya ist gerade im Gespräch und ruft Sie gern zurück. Wann passt es Ihnen?", { chips: "zeiten" });
    },
    slot(zeit) {
      kunde(zeit); S.rueckruf = { zeit, tel: "", offen: true };
      return bot(`${esc(zeit)} ist notiert. Unter welcher Nummer erreicht Frau Kaya Sie?`, { html: formHTML("rueckruf", [["name", "Name", "text", "Vor- und Nachname"], ["tel", "Telefon", "tel", "0123 …"]], "Rückruf vereinbaren"), fokus: S.lead.name ? "[data-f=tel]" : "[data-f=name]" });
    },
    rueckruf(f) {
      if (!f.name || f.tel.replace(/\D/g, "").length < 6) return bot("Bitte noch Name und Telefonnummer eintragen – dann trage ich den Rückruf ein.");
      formSperren("rueckruf"); Object.assign(S.lead, f); kunde(`${f.name} · ${f.tel}`); leadZaehlen();
      S.rueckruf.tel = f.tel; S.rueckruf.offen = false;
      toast("gelb", "☎", "Rückruf für Frau Kaya", `${S.rueckruf.zeit} · ${f.name} · ${f.tel}`);
      return bot(`Erledigt: Frau Kaya ruft Sie <b>${esc(S.rueckruf.zeit.replace(", ", " um ").replace(/^./, c => c.toLowerCase()))}</b> unter ${esc(f.tel)} an. Sie sieht unseren Chat schon – Sie müssen nichts wiederholen.`, { chips: "danach" });
    },
    preis() {
      absicht("preis");
      return bot("Bei uns gilt: Je mehr, desto günstiger – ab 10 Stück rund 13 % Staffelrabatt, ab 50 Stück rund 23 %. Versand ist ab 250 € netto frei. Für welches Teil darf ich rechnen?", { html: kartenReihe(PRODUKTE, 10) });
    },
  };
  const leadZaehlen = () => { if (!S.leadGezaehlt) { S.leadGezaehlt = true; S.kpi.leads++; } adZeichnen(); };
  const formSperren = art => { const f = $$(`[data-form="${art}"]`).pop(); if (f) { f.classList.add("fertig"); $$("input,button", f).forEach(x => { x.disabled = true; }); } };
  const formWerte = art => { const f = $$(`[data-form="${art}"]`).pop(), o = {}; $$("[data-f]", f).forEach(i => { o[i.dataset.f] = i.value.trim(); }); return o; };

  // Freitext verstehen: einfache Schlüsselwörter, Menge und Teil herauslesen
  const verstehe = text => {
    const t = text.toLowerCase();
    const treffer = PRODUKTE.filter(p => p.such.test(t)).map(p => p.id);
    const m = (t.match(/(?:^|\s)(\d{1,4})(?=\s*(?:x\b|×|stk|stück|[a-zäöü]))/) || [])[1];
    if (/mensch|mitarbeiter|rückruf|zurückruf|anrufen|telefon|sprechen|berater|persönlich/.test(t)) return A.mensch();
    if (/cad|step|\bstl\b|dxf|zeichnung|datei|sonderteil|fräs|dreh|3d|druck/.test(t)) return A.cad();
    if (/liefer|wann|dauer|schnell|express|versand/.test(t) && !treffer.length) return A.lieferzeit();
    if (treffer.length) return A.teile(treffer, m ? +m : null);
    if (/bestell|kauf|brauch|benötig|suche|teil/.test(t)) return A.teile(null, m ? +m : null);
    if (/preis|kost|rabatt|staffel|günstig|angebot/.test(t)) return A.preis();
    if (/^(hallo|hi|hey|guten|moin|servus)/.test(t)) return bot("Hallo! Womit kann ich helfen – ein Teil bestellen, eine Lieferzeit erfragen oder eine Zeichnung schicken?", { chips: "start" });
    if (/danke/.test(t)) return bot("Sehr gern! Wenn noch etwas ist – ich bin rund um die Uhr da.", { chips: "danach" });
    absicht("sonstiges");
    return bot("Das kann ich leider nicht sicher beantworten. Soll ich Sie mit einem Kollegen verbinden – oder wählen Sie eines davon:", { chips: "start" });
  };

  const senden = () => { const text = eingabe.value.trim(); if (!text) return; eingabe.value = ""; kunde(text); verstehe(text); };
  $("[data-senden]").addEventListener("click", senden);
  eingabe.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); senden(); } });
  const CHIP_TEXT = { bestellen: "Teil bestellen", lieferzeit: "Wie schnell liefern Sie?", cad: "Ich möchte eine CAD-Datei schicken", mensch: "Ich möchte mit einem Menschen sprechen", kasse: "Zur Bestellung" };
  widget.addEventListener("click", e => {
    if (e.target.closest("[data-chat-auf]")) { S.offen ? chatZu() : chatAuf(); hinweis("Ihr Assistent begrüßt jeden Besucher", "Rund um die Uhr, ohne Wartezeit – und er kennt Ihr Lager, Ihre Preise und Ihre Lieferzeiten."); return; }
    if (e.target.closest("[data-chat-zu]")) { chatZu(); return; }
    if (e.target.closest("[data-gruss-zu]")) { $("[data-gruss]").hidden = true; return; }
    const c = e.target.closest("[data-chip]"); if (c) { const k = c.dataset.chip; chipsZeigen(null);
      if (k.startsWith("slot:")) { A.slot(k.slice(5)); return; }
      kunde(CHIP_TEXT[k]); ({ bestellen: () => A.teile(), lieferzeit: A.lieferzeit, cad: A.cad, mensch: A.mensch, kasse: A.kasse })[k](); return; }
    const mb = e.target.closest("[data-menge]"); if (mb) { const pk = mb.closest("[data-pk]"), i = $("[data-pk-menge]", pk); i.value = Math.max(1, Math.min(9999, (parseInt(i.value, 10) || 1) + +mb.dataset.menge)); karteRechnen(pk); return; }
    const ia = e.target.closest("[data-in-auftrag]"); if (ia) { const pk = ia.closest("[data-pk]"); A.inAuftrag(ia.dataset.inAuftrag, parseInt($("[data-pk-menge]", pk).value, 10) || 1);
      hinweis("Rechnet mit Ihren Staffelpreisen", "Der Kunde sieht sofort seinen Preis – und Sie bekommen die Position fertig in den Auftrag."); return; }
    const fs = e.target.closest("[data-form-senden]"); if (fs) { const art = fs.dataset.formSenden, f = formWerte(art);
      ({ bestellung: A.bestellen, cad: A.cadKontakt, rueckruf: A.rueckruf })[art](f); return; }
    if (e.target.closest("[data-beispieldatei]")) { A.datei("halterung_v3.step", "2,4 MB"); return; }
  });
  widget.addEventListener("input", e => { const i = e.target.closest("[data-pk-menge]"); if (i) karteRechnen(i.closest("[data-pk]")); });
  widget.addEventListener("change", e => { const d = e.target.closest("[data-datei]"); if (d && d.files[0]) { const f = d.files[0]; A.datei(f.name, f.size > 1e6 ? (f.size / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " MB" : Math.max(1, Math.round(f.size / 1e3)) + " KB"); d.value = ""; } });
  widget.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.closest(".formkarte input")) { e.preventDefault(); e.target.closest(".formkarte").querySelector("[data-form-senden]").click(); } });
  const karteRechnen = pk => { const p = prod(pk.dataset.pk), m = Math.max(1, parseInt($("[data-pk-menge]", pk).value, 10) || 1);
    $("[data-pk-preis]", pk).textContent = euro(preis(p, m)); $("[data-pk-hinweis]", pk).textContent = `/Stk. · ${staffelText(p, m)}`; $("[data-pk-summe]", pk).textContent = `= ${euro(r2(preis(p, m) * m))} netto`; };

  // Website-Knöpfe öffnen den Chat passend
  $("#site").addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); const z = $(a.getAttribute("href")); if (z) $("#site").scrollTo({ top: z.offsetTop - 64, behavior: ruhig ? "auto" : "smooth" }); return; }
    if (e.target.closest("[data-site-chat]")) { chatAuf(); return; }
    if (e.target.closest("[data-site-cad]")) { chatAuf(); kundeQ("Ich möchte eine Zeichnung schicken"); A.cad(); return; }
    const sp = e.target.closest("[data-site-produkt]"); if (sp) { chatAuf(); const p = prod(sp.dataset.siteProdukt); kundeQ(`Ich interessiere mich für: ${p.name}`); A.teile([p.id], 10); }
  });

  /* ---------- Posteingang (Betreiber, rechts) ---------- */
  const admin = $("#admin");
  let offenDetail = null, LOG = [];
  const adEreignis = (typ, text) => { LOG.unshift({ typ, text, zeit: uhr() }); LOG = LOG.slice(0, 8); adZeichnen(); };
  const WEITERE = [
    ["Besucher #2814", "Lieferzeit für 200 × Passfeder", "erledigt", "vor 18 Min."],
    ["Muster-Hydraulik AG", "Bestellung · 2 Positionen · 486,40 €", "Auftrag", "vor 52 Min."],
    ["Besucher #2809", "Zeichnung Flansch.step – Angebot offen", "Technik", "vor 1 Std."],
    ["Muster-Agrartechnik", "Rückruf gewünscht – erledigt von Frau Kaya", "erledigt", "vor 2 Std."],
  ];
  const dauer = () => { const s = Math.round((Date.now() - S.besucherSeit) / 1000); return s < 60 ? `${s} Sek.` : `${Math.floor(s / 60)} Min.`; };
  const leadFeld = (l, w) => `<div class="lead__feld${w ? " voll" : ""}"><small>${l}</small><b>${w ? esc(w) : "–"}</b></div>`;
  const adHTML = () => {
    const aktiv = S.verlauf.length > 0, k = S.kpi;
    return `<div class="ad__kopf"><div><small>Website-Chat · heute</small><h2>Anfragen live</h2></div><span class="pille${aktiv ? " pille--live" : ""}"><i></i>${aktiv ? "1 Besucher im Chat" : "1 Besucher auf der Seite"}</span></div>
    <div class="ad__kpis">${[["chats", "Chats heute", k.chats, ""], ["geloest", "Automatisch gelöst", k.geloest, `${Math.round(k.geloest / k.chats * 100)} %`], ["leads", "Neue Kontakte", k.leads, ""], ["wert", "Auftragswert via Chat", euroRund(k.wert), ""]].map(([id, l, w, z]) => `<div class="ad-kpi"><small>${l}</small><b data-kpi="${id}">${w}</b>${z ? `<em>${z}</em>` : ""}</div>`).join("")}</div>
    <div class="ad__karte gespraech${aktiv ? " aktiv" : ""}">
      <div class="gespraech__kopf"><span class="gespraech__av">B</span><div><b>Besucher #2817${S.lead.firma ? ` · ${esc(S.lead.firma)}` : S.lead.name ? ` · ${esc(S.lead.name)}` : ""}</b><small>Musterstadt · Startseite · seit ${dauer()} auf der Seite</small></div><span class="chip${aktiv ? " chip--live" : ""}">${aktiv ? "live" : "liest"}</span></div>
      <h4>Erkannte Absicht</h4><div class="absichten">${S.absichten.length ? S.absichten.map(a => `<span class="absicht"><b>${ABSICHT[a][0]}</b><em>${ABSICHT[a][1]} %</em></span>`).join("") : '<span class="leer-k">noch keine – wartet auf die erste Nachricht</span>'}</div>
      <div class="gespraech__raster">
        <div><h4>Gesprächsverlauf</h4><div class="mini-verlauf" data-mini>${aktiv ? S.verlauf.map(v => `<p class="mv mv--${v.wer}"><b>${v.wer === "bot" ? "Assistent" : "Kunde"}</b>${esc(v.text.length > 180 ? v.text.slice(0, 178) + " …" : v.text)}</p>`).join("") : '<p class="leer-k">Sobald der Besucher schreibt, lesen Sie hier mit.</p>'}</div></div>
        <div><h4>Kontaktdaten</h4><div class="lead">${leadFeld("Name", S.lead.name)}${leadFeld("Firma", S.lead.firma)}${leadFeld("E-Mail", S.lead.mail)}${leadFeld("Telefon", S.lead.tel)}</div>
          ${S.korb.length ? `<h4>Im Auftrag (noch offen)</h4><div class="korb-mini">${S.korb.map(x => `<span>${x.menge} × ${esc(prod(x.id).name)}</span>`).join("")}</div>` : ""}</div>
      </div>
    </div>
    ${S.auftraege.map(a => `<div class="ad__karte ergebnis ergebnis--auftrag"><i>✓</i><div><small>Auftrag angelegt · ${a.zeit} Uhr</small><b class="mono">${a.nr}</b><span>${a.pos.map(x => `${x.menge} × ${esc(prod(x.id).name)}`).join(", ")} · ${euro(r2(a.netto + a.versand))} netto</span></div><button type="button" class="ad-knopf" data-auftrag-auf="${a.nr}">Öffnen</button></div>`).join("")}
    ${S.rueckruf ? `<div class="ad__karte ergebnis ergebnis--rueckruf"><i>☎</i><div><small>Rückruf-Aufgabe · für Frau Kaya</small><b>${esc(S.rueckruf.zeit)}</b><span>${S.rueckruf.tel ? `${esc(S.lead.name)} · ${esc(S.rueckruf.tel)} · Chatverlauf hängt an` : "wartet auf Telefonnummer …"}</span></div></div>` : ""}
    ${S.cad ? `<div class="ad__karte ergebnis ergebnis--cad"><i>⬡</i><div><small>Angebotsanfrage · an Technik</small><b>${esc(S.cad.name)}</b><span>${esc(S.cad.groesse)} · Angebot bis morgen 12 Uhr${S.lead.mail ? ` an ${esc(S.lead.mail)}` : ""}</span></div></div>` : ""}
    <div class="ad__karte"><h4 class="h4-oben">Weitere Chats heute</h4>${WEITERE.map(([w, was, st, z]) => `<div class="weiter"><span class="weiter__av">${w[0] === "B" ? "#" : w[0]}</span><div><b>${w}</b><small>${was}</small></div><span class="chip${st === "erledigt" ? " chip--gruen" : st === "Auftrag" ? " chip--kupfer" : ""}">${st}</span><em>${z}</em></div>`).join("")}</div>
`;
  };
  const adZeichnen = () => {
    const alt = $$("[data-kpi]", admin).reduce((o, el) => ({ ...o, [el.dataset.kpi]: el.textContent }), {}), sc = $(".ad__scroll", admin)?.scrollTop || 0;
    admin.innerHTML = `<div class="ad__scroll">${adHTML()}</div><div class="toasts" data-toasts></div><div class="detail${offenDetail ? " offen" : ""}" data-detail>${offenDetail ? detailHTML() : ""}</div>`;
    $(".ad__scroll", admin).scrollTop = sc;
    const m = $("[data-mini]", admin); if (m) m.scrollTop = m.scrollHeight;
    $$("[data-kpi]", admin).forEach(el => { if (alt[el.dataset.kpi] && alt[el.dataset.kpi] !== el.textContent) { el.classList.add("neu"); setTimeout(() => el.classList.remove("neu"), 1600); } });
    toastsZurueck();
  };
  const detailHTML = () => { const a = S.auftraege.find(x => x.nr === offenDetail); if (!a) return "";
    return `<div class="detail__kopf"><div><h3 class="mono">${a.nr}</h3><small>aus dem Website-Chat · ${a.zeit} Uhr</small></div><button type="button" class="detail__zu" data-detail-zu aria-label="Schließen">✕</button></div>
      <div class="ablauf">${[["Bestellung im Chat aufgenommen", true], ["Bestand reserviert", true], ["Bestätigung an Kunden versendet", true], ["Kommissionieren", false], ["Versand", false]].map(([t, ok]) => `<span class="${ok ? "ok" : ""}"><i>${ok ? "✓" : ""}</i>${t}</span>`).join("")}</div>
      <h4>Positionen</h4><table class="rechnung">${a.pos.map(x => { const p = prod(x.id); return `<tr><td>${x.menge} × ${esc(p.name)}<small class="mono">${p.nr} · je ${euro(preis(p, x.menge))}</small></td><td>${euro(r2(preis(p, x.menge) * x.menge))}</td></tr>`; }).join("")}
      <tr><td>Versand</td><td>${euro(a.versand)}</td></tr><tr class="summe"><td>Summe netto</td><td>${euro(r2(a.netto + a.versand))}</td></tr><tr><td>zzgl. 19 % USt.</td><td>${euro(a.mwst)}</td></tr><tr class="gesamt"><td>Gesamt</td><td>${euro(a.gesamt)}</td></tr></table>
      <h4>Kunde</h4><p class="klein">${esc(S.lead.name)}<br>${esc(S.lead.firma)}<br>${esc(S.lead.mail)}${S.lead.tel ? " · " + esc(S.lead.tel) : ""}</p>
      <h4>Zahlung</h4><p class="klein">Auf Rechnung, 30 Tage netto · Lieferung ${lieferDatum}</p>`; };
  admin.addEventListener("click", e => {
    const a = e.target.closest("[data-auftrag-auf]"); if (a) { offenDetail = a.dataset.auftragAuf; adZeichnen(); hinweis("Fertiger Auftrag statt E-Mail-Pingpong", "Positionen, Preise, Kontaktdaten – alles da. Ihr Team muss nur noch kommissionieren."); return; }
    if (e.target.closest("[data-detail-zu]")) { offenDetail = null; adZeichnen(); }
  });
  setInterval(() => { if (!vorfuehrung.laeuft && document.visibilityState === "visible") { const b = $(".gespraech__kopf small", admin); if (b) b.textContent = `Musterstadt · Startseite · seit ${dauer()} auf der Seite`; } }, 5000);

  // Meldungen überleben das Neuzeichnen
  let TOASTS = [];
  const toast = (art, icon, titel, text) => { const t = { art, icon, titel, text, id: String(Math.random()).slice(2) }; TOASTS.push(t); if (TOASTS.length > 3) TOASTS.shift(); toastsZurueck(); setTimeout(() => { TOASTS = TOASTS.filter(x => x !== t); const el = $(`[data-toast="${t.id}"]`); if (el) { el.classList.add("raus"); setTimeout(toastsZurueck, 380); } }, 5200); };
  const toastsZurueck = () => { const z = $("[data-toasts]", admin); if (z) z.innerHTML = TOASTS.map(t => `<div class="toast${t.art ? " toast--" + t.art : ""}" data-toast="${t.id}"><i>${t.icon}</i><div><b>${esc(t.titel)}</b><span>${esc(t.text)}</span></div></div>`).join(""); };

  /* ---------- „Reeder erklärt“ ---------- */
  const box = $("#erklaert");
  let hinweisT = 0;
  const hinweis = (titel, text, schritt) => {
    if (vorfuehrung.laeuft && !schritt) return;
    clearTimeout(hinweisT);
    box.innerHTML = `<div class="erklaert__kopf"><i>R</i>Reeder erklärt${schritt ? `<span>${schritt[0]} / ${schritt[1]}</span>` : ""}</div><h4>${esc(titel)}</h4><p>${esc(text)}</p>${schritt ? `<div class="erklaert__balken"><i style="width:${schritt[0] / schritt[1] * 100}%"></i></div>` : ""}`;
    box.hidden = false; box.style.animation = "none"; void box.offsetWidth; box.style.animation = "";
    if (!schritt) hinweisT = setTimeout(() => { box.hidden = true; }, 6500);
  };

  /* ---------- Schmaler Bildschirm: Website oder Posteingang ---------- */
  const zeige = seite => { document.body.dataset.zeige = seite; $$("[data-seite]").forEach(b => b.setAttribute("aria-selected", b.dataset.seite === seite)); };
  $$("[data-seite]").forEach(b => b.addEventListener("click", () => zeige(b.dataset.seite)));
  zeige("kunde");
  const schmal = () => matchMedia("(max-width:900px)").matches;

  /* ---------- Vorführung ---------- */
  const cursor = $("#cursor");
  const vorfuehrung = { laeuft: false, stopp: false };
  const vw = async ms => { await warte(ms); if (vorfuehrung.stopp) throw 0; };
  // Mauszeiger der Vorführung: erst zielen, wenn das Ziel ruhig steht (weiches Scrollen, Animationen), und vor dem Klick nachfassen
  const ruhigStehen = async el => { let a = el.getBoundingClientRect(); for (let i = 0; i < 15; i++) { await warte(80); const b = el.getBoundingClientRect(); if (Math.abs(a.top - b.top) < .5 && Math.abs(a.left - b.left) < .5) return; a = b; } };
  const zeigeAuf = () => { const [x, y] = cursor._ziel(); cursor._pos = [x, y]; cursor.style.transform = `translate(${x}px, ${y}px)`; };
  const angekommen = async () => { for (let i = 0; i < 40; i++) { const m = new DOMMatrix(getComputedStyle(cursor).transform), [x, y] = cursor._pos; if (Math.abs(m.e - x) < 1.5 && Math.abs(m.f - y) < 1.5) return; await warte(50); } };
  const nachfassen = async () => { if (!cursor._ziel) return; for (let n = 0; n < 4; n++) { const [x, y] = cursor._ziel(), [px, py] = cursor._pos || [x, y]; if (Math.abs(x - px) > 2 || Math.abs(y - py) > 2) zeigeAuf(); await angekommen(); const [x2, y2] = cursor._ziel(); if (Math.abs(x2 - cursor._pos[0]) <= 2 && Math.abs(y2 - cursor._pos[1]) <= 2) return; } };
  const hin = async sel => {
    if (vorfuehrung.stopp) throw 0;
    const alle = typeof sel === "string" ? $$(sel) : [sel], el = alle[alle.length - 1]; if (!el) throw 0;
    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: ruhig ? "auto" : "smooth" }); await warte(320);
    for (const x of document.querySelectorAll("*")) { const s = getComputedStyle(x); if (s.overflowX === "hidden" && x.scrollLeft) x.scrollLeft = 0; if (s.overflowY === "hidden" && x.scrollTop) x.scrollTop = 0; } // versteckte Container nicht verschieben
    await ruhigStehen(el); cursor._ziel = () => { const r = (el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el).getBoundingClientRect(); return [r.left + r.width / 2 - 4, r.top + r.height / 2 - 2]; }; zeigeAuf(); await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); await nachfassen(); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); const frisch = el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el; frisch.click(); await warte(450); };
  const tippe = async (sel, text) => { const el = await hin(sel); el.focus({ preventScroll: true }); el.value = ""; for (const z of text) { if (vorfuehrung.stopp) throw 0; el.value += z; el.dispatchEvent(new Event("input", { bubbles: true })); await warte(ruhig ? 0 : 50); } };
  const fertig = async () => { await kette; await vw(500); };
  const zuruecksetzen = () => {
    S = startZustand(); LOG = []; TOASTS = []; offenDetail = null; kette = Promise.resolve();
    verlauf.innerHTML = ""; chipsZeigen(null); eingabe.value = ""; chatZu(); $("[data-gruss]").hidden = false; $("[data-punkt]").hidden = false; $("#site").scrollTop = 0; adZeichnen();
  };
  const SCHRITTE = 8;
  const ablauf = async () => {
    zuruecksetzen(); if (schmal()) zeige("kunde");
    hinweis("Ihre Website – mit eingebautem Verkäufer", "Unten rechts wartet Ihr Assistent. Ein Klick, und der Besucher bekommt sofort Antworten – auch am Sonntagabend.", [1, SCHRITTE]); await vw(2600);
    await klick("[data-chat-auf]"); await fertig();
    hinweis("Der Kunde schreibt, wie er denkt", "Kein Formular, keine Suche: „Ich brauche 40 Stirnräder Modul 1,5“ – der Assistent versteht Teil und Menge.", [2, SCHRITTE]);
    await tippe("[data-text]", "Ich brauche 40 Stirnräder Modul 1,5"); await vw(300); await klick("[data-senden]"); await fertig();
    hinweis("Passendes Teil mit Bestand und Preis", "Bild, Lagerbestand und Staffelpreis direkt im Chat. 40 Stück? Dann gilt automatisch 12,90 € statt 14,80 €.", [3, SCHRITTE]); await vw(2200);
    await klick('[data-in-auftrag="zr"]'); await fertig();
    hinweis("Bestellen ohne Umweg", "Zur Bestellung, drei Felder, fertig – auf Rechnung, wie es Firmenkunden gewohnt sind.", [4, SCHRITTE]);
    await klick('[data-chip="kasse"]'); await fertig();
    await tippe('[data-form="bestellung"] [data-f="name"]', "Anna Muster"); await tippe('[data-form="bestellung"] [data-f="firma"]', "Muster-Anlagenbau GmbH"); await tippe('[data-form="bestellung"] [data-f="mail"]', "a.muster@beispiel.de");
    await klick('[data-form-senden="bestellung"]'); await fertig();
    if (schmal()) { zeige("betreiber"); await vw(600); }
    hinweis("… und bei Ihnen liegt ein fertiger Auftrag", "Rechts: Gesprächsverlauf, erkannte Absicht, Kontaktdaten und der angelegte Auftrag – ohne dass jemand tippen musste.", [5, SCHRITTE]); await vw(2600);
    await klick("[data-auftrag-auf]"); await vw(2800); await klick("[data-detail-zu]");
    if (schmal()) { zeige("kunde"); await vw(500); }
    hinweis("Wenn ein Mensch gefragt ist", "Der Assistent gibt elegant ab: Rückrufzeit wählen, Nummer da lassen – Ihr Vertrieb bekommt eine fertige Aufgabe.", [6, SCHRITTE]);
    await klick('[data-chip="mensch"]'); await fertig();
    await klick('[data-chip^="slot:Heute, 15"]'); await fertig();
    await tippe('[data-form="rueckruf"] [data-f="tel"]', "0123 456789-55"); await klick('[data-form-senden="rueckruf"]'); await fertig();
    if (schmal()) { zeige("betreiber"); await vw(600); }
    hinweis("Kein Lead geht verloren", "Rückruf-Aufgabe mit Uhrzeit, Nummer und komplettem Chatverlauf – Frau Kaya weiß vorher, worum es geht.", [7, SCHRITTE]); await vw(3400);
    hinweis("Jetzt Sie", "Schreiben Sie selbst: „Lieferzeit?“, „Kugellager 6204“ oder schicken Sie eine Zeichnung. Alles bleibt in Ihrem Browser.", [8, SCHRITTE]); await vw(4500);
  };
  const vfKnopf = $("[data-vorfuehrung]");
  vfKnopf.addEventListener("click", async () => {
    if (vorfuehrung.laeuft) { vorfuehrung.stopp = true; return; }
    vorfuehrung.laeuft = true; vorfuehrung.stopp = false; vfKnopf.classList.add("laeuft"); document.body.classList.add("vf"); $("[data-vorfuehrung-text]").textContent = "Anhalten"; vfKnopf.querySelector(".vorfuehrung__icon").textContent = "■";
    cursor.hidden = false; cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`;
    try { await ablauf(); } catch {}
    vorfuehrung.laeuft = false; cursor.hidden = true; vfKnopf.classList.remove("laeuft"); document.body.classList.remove("vf"); $("[data-vorfuehrung-text]").textContent = "Chat abspielen"; vfKnopf.querySelector(".vorfuehrung__icon").textContent = "▶";
    box.hidden = true;
  });

  adZeichnen();
  setTimeout(() => hinweis("Links Ihre Website, rechts Ihr Posteingang", "Klicken Sie unten rechts auf die Chat-Blase – oder starten Sie oben „Chat abspielen“."), 900);
})();
