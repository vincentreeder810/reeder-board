// KI-Telefonassistent – Beispiel: Links ruft ein Kunde auf dem iPhone an, rechts sieht der Betrieb live, was der Assistent
// im System erledigt (Kunde erkennen, Lager prüfen, Angebot rechnen, Auftrag anlegen, E-Mail, Rückruf-Notiz).
// Alles läuft nur im Browser – nichts wird gespeichert, nichts wird wirklich telefoniert.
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
  const mmss = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const msKurz = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  // Zahnrad als SVG-Pfad (für Logo und Artikelbild)
  const zahnradPfad = (z = 14, ra = 11, rf = 8.4, rl = 3) => {
    let d = "";
    for (let i = 0; i < z; i++) { const s = 2 * Math.PI / z, a = i * s;
      [[a, rf], [a + s * .18, ra], [a + s * .46, ra], [a + s * .64, rf]].forEach(([w, r], j) => { d += `${i || j ? "L" : "M"}${(12 + r * Math.cos(w)).toFixed(2)} ${(12 + r * Math.sin(w)).toFixed(2)}`; }); }
    return `${d}ZM${12 + rl} 12a${rl} ${rl} 0 1 0 ${-2 * rl} 0a${rl} ${rl} 0 1 0 ${2 * rl} 0Z`;
  };
  const RAD = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${zahnradPfad()}"/></svg>`;
  const RAD32 = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${zahnradPfad(32, 11.2, 10, 3.4)}"/><circle cx="12" cy="12" r="6.4" fill="none" stroke="currentColor" stroke-width=".5" opacity=".5"/></svg>`;
  const TEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>';

  /* ---------- Fiktive Stammdaten ---------- */
  const heute = new Date(), JAHR = heute.getFullYear();
  const KD = { nr: "10472", firma: "Muster-Maschinenbau GmbH", name: "Thomas Müller", rolle: "Einkauf", ort: "Musterstadt", mail: "t.mueller@beispiel.de", tel: "0123 456789-12", seit: 2019, auftraege: 23 };
  const ART = { nr: "ZR-15-32-C45", name: "Stirnrad Modul 1,5 · z = 32", werkstoff: "Stahl C45, unbehandelt", bestand: 64, platz: "B-07-3", staffel: [[1, 14.8], [10, 12.9], [50, 11.4]] };
  const MENGE = 40;
  const stueckpreis = m => ART.staffel.filter(([ab]) => m >= ab).pop()[1];
  const NETTO = Math.round(MENGE * stueckpreis(MENGE) * 100) / 100, LISTE = Math.round(MENGE * ART.staffel[0][1] * 100) / 100;
  const MWST = Math.round(NETTO * 19) / 100, BRUTTO = Math.round((NETTO + MWST) * 100) / 100;
  const AUFTRAG = `A-${JAHR}-0418`;
  // Liefertermin: Dienstag der kommenden Woche
  const lieferDatum = (() => { const d = new Date(heute); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7) + 1); return d; })();
  const LIEFER = lieferDatum.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  const LIEFER_KURZ = lieferDatum.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });
  const WOCHENTAG = heute.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });

  // Anrufe je Stunde heute: [automatisch erledigt, an Team übergeben] – „jetzt“ ist 14:32 Uhr
  const JETZT_H = 14;
  const STUNDEN_START = [[0,0],[0,0],[1,0],[0,0],[0,0],[1,0],[2,0],[4,1],[7,2],[9,2],[7,1],[8,2],[5,0],[6,1],[4,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]];
  const LETZTE_START = [
    { zeit: "14:21", wer: "Muster-Elektro KG", was: "Lieferstatus A-" + JAHR + "-0415 abgefragt", dauer: 72, art: "auto" },
    { zeit: "13:58", wer: "Muster-Hydraulik AG", was: "200 × Passfeder 8 × 7 × 40 bestellt", dauer: 151, art: "auto" },
    { zeit: "13:40", wer: "Unbekannte Nummer", was: "Reklamation – an Qualität übergeben", dauer: 185, art: "team" },
    { zeit: "13:12", wer: "Muster-Anlagenbau GmbH", was: "Angebot für Kegelräder angefragt", dauer: 168, art: "auto" },
    { zeit: "05:47", wer: "Muster-Agrartechnik", was: "12 × Kettenrad bestellt – vor Geschäftsbeginn", dauer: 114, art: "auto" },
  ];
  const AUFTRAEGE_START = [
    { nr: `A-${JAHR}-0417`, kunde: "Muster-Hydraulik AG", was: "200 × Passfeder 8 × 7 × 40", summe: 148, quelle: "Telefon-Assistent · 13:58", status: ["Versandbereit", "gruen"] },
    { nr: `A-${JAHR}-0416`, kunde: "Muster-Agrartechnik", was: "12 × Kettenrad 1/2\" z = 18", summe: 538.8, quelle: "Telefon-Assistent · 05:47", status: ["In Fertigung", ""] },
    { nr: `A-${JAHR}-0415`, kunde: "Muster-Elektro KG", was: "6 × Lagerbock LB-30", summe: 189, quelle: "Web-Shop · gestern", status: ["Versendet", "grau"] },
  ];
  const kopie = x => JSON.parse(JSON.stringify(x));
  let STUNDEN, LETZTE, AUFTRAEGE, dauerSumme, neueStunde = -1;
  const startwerte = () => { STUNDEN = kopie(STUNDEN_START); LETZTE = kopie(LETZTE_START); AUFTRAEGE = kopie(AUFTRAEGE_START); dauerSumme = 126 * 63; };
  startwerte();
  const anrufe = () => STUNDEN.reduce((s, [a, t]) => s + a + t, 0), automatisch = () => STUNDEN.reduce((s, [a]) => s + a, 0);

  /* ---------- Gesprächszustand ---------- */
  let call, lauf = null, anrufPromise = null;
  const callNeu = () => { call = { status: "bereit", sek: 0, zeilen: [], aktionen: [], sprecher: null, abgebrochen: false, fertig: false }; };
  callNeu();

  /* ---------- Sprachausgabe (optional, nur nach Klick) ---------- */
  const kannTon = "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
  let tonAn = false, stimmen = [];
  const stimmenLaden = () => { try { stimmen = speechSynthesis.getVoices().filter(v => /^de([-_]|$)/i.test(v.lang)); } catch { stimmen = []; } };
  if (kannTon) { stimmenLaden(); try { speechSynthesis.addEventListener("voiceschanged", stimmenLaden); } catch {} }
  const sprich = (text, wer) => new Promise(fertig => {
    if (!tonAn || !kannTon) return fertig();
    let erledigt = false; const ende = () => { if (!erledigt) { erledigt = true; fertig(); } };
    try {
      const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; u.rate = 1.06;
      const v = wer === "A" ? stimmen[0] : (stimmen[1] || stimmen[0]); if (v) u.voice = v;
      u.pitch = wer === "K" && !stimmen[1] ? .78 : 1;
      u.onend = ende; u.onerror = ende;
      speechSynthesis.speak(u);
      setTimeout(ende, Math.max(4000, text.length * 95) + 3000);
    } catch { ende(); }
  });
  const tonStopp = () => { try { if (kannTon) speechSynthesis.cancel(); } catch {} };

  /* ---------- Das Telefonat (Drehbuch) ---------- */
  const SKRIPT = [
    { wer: "A", text: "Muster-Fertigung Reeder, guten Tag! Sie sprechen mit dem digitalen Assistenten. Wie kann ich Ihnen helfen?",
      vf: ["Rund um die Uhr erreichbar", "Der Assistent nimmt sofort ab – auch nachts, am Wochenende und wenn alle im Gespräch sind. Kein Besetztzeichen, keine Warteschleife."] },
    { wer: "K", text: `Hallo, hier Müller von der Muster-Maschinenbau GmbH. Ich bräuchte ${MENGE} Stirnräder Modul 1,5 mit 32 Zähnen, aus Stahl, bis nächste Woche.`,
      danach: () => aktion("absicht"), wechsel: true,
      vf: ["Versteht, was Ihr Kunde will", "Herr Müller redet, wie er immer redet. Der Assistent erkennt sofort: Bestellung, 40 Stück, Modul 1,5, 32 Zähne, Stahl, Termin."] },
    { wer: "A", text: "Sehr gern, Herr Müller. Damit ich Sie richtig zuordne: Haben Sie Ihre Kundennummer zur Hand?" },
    { wer: "K", text: `Ja, die ${KD.nr}.`, sprich: "Ja, die 1 0 4 7 2.", danach: () => aktion("kunde"),
      vf: ["Kennt Ihre Kunden", "Kundennummer genügt: Firma, Ansprechpartner, Konditionen und bisherige Aufträge sind sofort da."] },
    { wer: "A", text: "Danke, ich habe Sie gefunden. Einen Moment, ich schaue kurz ins Lager …", danach: () => aktion("artikel"),
      vf: ["Schaut live in Ihr Lager", "Bestand, Lagerplatz und Preise kommen direkt aus Ihrem System – keine Rückfrage beim Kollegen, kein „Ich rufe Sie zurück“."] },
    { wer: "A", text: `Das Stirnrad Modul 1,5 mit 32 Zähnen aus C45-Stahl haben wir ${ART.bestand}-mal auf Lager. Bei ${MENGE} Stück gilt unser Staffelpreis: 12,90 Euro statt 14,80 Euro pro Stück – zusammen ${NETTO.toLocaleString("de-DE")} Euro netto, versandkostenfrei.`,
      vor: () => aktion("angebot"),
      vf: ["Rechnet mit Ihren Preisen", `Staffelpreis, Versand, Summe – exakt nach Ihren Regeln: 40 × 12,90 € = ${euro(NETTO)} netto. Der Kunde hört sofort einen verbindlichen Preis.`] },
    { wer: "A", text: `Wenn Sie heute bestellen, liefern wir am ${LIEFER}. Soll ich das so für Sie anlegen?` },
    { wer: "K", text: "Ja, passt. Ach so – können die Zahnräder auch gehärtet werden?",
      vf: ["Weiß, wann ein Mensch ran muss", "Technische Sonderwünsche beantwortet der Assistent nicht auf Verdacht – er legt Ihrer Technik eine Rückruf-Notiz mit allen Details hin."] },
    { wer: "A", text: "Das klärt am besten unsere Technik. Ich lege die Bestellung jetzt fest an und vermerke den Härtewunsch. Herr Becker aus der Technik ruft Sie heute bis 16:30 Uhr zurück. Ist das in Ordnung?" },
    { wer: "K", text: "Ja, perfekt. Unter welcher Nummer läuft das?", danach: async () => { await aktion("auftrag"); await aktion("notiz"); },
      vf: ["Die Bestellung steht direkt im System", "Auftrag angelegt, Rückruf-Notiz an die Technik, Auftragsbestätigung per E-Mail – noch während des Gesprächs. Niemand tippt etwas ab."] },
    { wer: "A", text: `Ihre Auftragsnummer ist ${AUFTRAG}. Die Auftragsbestätigung habe ich Ihnen gerade an t.mueller@beispiel.de geschickt. Kann ich sonst noch etwas für Sie tun?`,
      sprich: `Ihre Auftragsnummer ist A, ${JAHR}, 0 4 1 8. Die Auftragsbestätigung habe ich Ihnen gerade per E-Mail geschickt. Kann ich sonst noch etwas für Sie tun?`, vor: () => aktion("mail") },
    { wer: "K", text: "Nein, danke – das war’s. Schönen Tag noch!" },
    { wer: "A", text: "Danke für Ihren Anruf, Herr Müller. Ihnen auch einen schönen Tag!" },
  ];

  // Abbruch-sicheres Warten innerhalb eines Gesprächs
  const ABBRUCH = Symbol("abbruch");
  const lw = async (l, ms) => { await warte(ms); if (l.stopp) throw ABBRUCH; };
  let vfNr = 0; const SCHRITTE = 10;

  const sage = async (l, z) => {
    const zeile = { wer: z.wer, text: "", zeit: mmss(call.sek) }; call.zeilen.push(zeile); call.sprecher = z.wer;
    zeileNeu(zeile); untertitel();
    const woerter = z.text.split(" "), ton = sprich(z.sprich || z.text, z.wer);
    const proWort = ruhig ? 0 : tonAn ? Math.max(150, (z.sprich || z.text).length * 62 / woerter.length) : 150;
    for (let i = 1; i <= woerter.length; i++) { zeile.text = woerter.slice(0, i).join(" "); zeileText(zeile); untertitel(); if (proWort) await lw(l, proWort); }
    await ton; if (l.stopp) throw ABBRUCH;
    call.sprecher = null; zeileText(zeile, true); untertitel();
    await lw(l, ruhig ? 300 : z.wer === "K" ? 550 : 700);
  };

  const gespraech = async () => {
    const l = { stopp: false }; lauf = l;
    callNeu(); call.status = "waehlt"; anrufZeichnen(); appZeichnen();
    try {
      await lw(l, ruhig ? 300 : 1600);
      call.status = "laeuft"; anrufZeichnen(); liveKopf();
      l.uhr = setInterval(() => { call.sek++; const d = $("[data-dauer]"); if (d) d.textContent = mmss(call.sek); }, 1000);
      for (const z of SKRIPT) {
        if (z.vor) await z.vor(l);
        if (z.vf && z.wer === "A" && z === SKRIPT[0]) erklaere(z);
        await sage(l, z);
        if (z.vf && z !== SKRIPT[0]) erklaere(z);
        if (z.wechsel && vorfuehrung.laeuft && schmal()) { zeige("betreiber"); await lw(l, 500); }
        if (z.danach) await z.danach(l);
      }
      clearInterval(l.uhr);
      if (lauf !== l) return false;
      call.status = "ende"; call.fertig = true; call.sprecher = null;
      abschluss(); anrufZeichnen(); appZeichnen(true);
      toast("gruen", "✓", "Anruf erledigt", `${KD.firma} · ${msKurz(call.sek)} Min. · Auftrag ${AUFTRAG}`);
      lauf = null; return true;
    } catch (e) {
      clearInterval(l.uhr); tonStopp();
      if (lauf === l) { call.status = "ende"; call.abgebrochen = true; call.sprecher = null; anrufZeichnen(); liveKopf(); lauf = null; }
      return false;
    }
  };
  const erklaere = z => { if (vorfuehrung.laeuft) hinweis(z.vf[0], z.vf[1], [++vfNr, SCHRITTE]); else hinweis(z.vf[0], z.vf[1]); };
  const anrufStarten = () => { if (lauf) return anrufPromise; anrufPromise = gespraech(); return anrufPromise; };
  const anrufStoppen = () => { if (lauf) { lauf.stopp = true; clearInterval(lauf.uhr); } tonStopp(); };

  // Nach dem Gespräch: Kennzahlen, Anrufliste und Aufträge fortschreiben
  const abschluss = () => {
    STUNDEN[JETZT_H][0]++; neueStunde = JETZT_H; dauerSumme += call.sek;
    LETZTE.unshift({ zeit: "14:32", wer: KD.firma, was: `${MENGE} × Stirnrad bestellt · Rückruf Technik offen`, dauer: call.sek, art: "auto", neu: true });
    call.aktionen.push({ typ: "fertig", fertig: true, zeit: mmss(call.sek) }); aktionenZeichnen();
  };

  /* ---------- Aktionen des Assistenten im System ---------- */
  const AKT = {
    absicht: ["Anliegen erkannt", "Sprache wird ausgewertet …"],
    kunde: ["Kunde erkannt", "Kundenstamm wird durchsucht …"],
    artikel: ["Artikel gefunden", "Lager und Preise werden geprüft …"],
    angebot: ["Angebot berechnet", "Staffelpreis wird berechnet …"],
    auftrag: ["Auftrag angelegt", "Auftrag wird angelegt …"],
    notiz: ["Rückruf-Notiz an Technik", "Notiz wird erstellt …"],
    mail: ["Auftragsbestätigung versendet", "E-Mail wird verschickt …"],
    fertig: ["Gespräch abgeschlossen", ""],
  };
  const AKT_ICON = {
    absicht: '<svg viewBox="0 0 24 24"><path d="M4 12h3l2-6 4 12 2-6h5"/></svg>',
    kunde: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4"/></svg>',
    artikel: '<svg viewBox="0 0 24 24"><path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/></svg>',
    angebot: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
    auftrag: '<svg viewBox="0 0 24 24"><path d="M5 12l4 4 10-10"/></svg>',
    notiz: '<svg viewBox="0 0 24 24"><path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>',
    fertig: '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>',
  };
  const aktion = async typ => {
    const l = lauf; const a = { typ, fertig: false, zeit: mmss(call.sek) }; call.aktionen.push(a); aktionenZeichnen(true);
    if (l) await lw(l, ruhig ? 200 : 900);
    a.fertig = true; aktionenZeichnen(true);
    if (typ === "auftrag") { AUFTRAEGE.unshift({ nr: AUFTRAG, kunde: KD.firma, was: `${MENGE} × ${ART.name}`, summe: NETTO, quelle: "Telefon-Assistent · 14:32", status: ["Rückfrage Technik", "orange"], neu: true }); toast("", "＋", "Neuer Auftrag per Telefon", `${AUFTRAG} · ${KD.firma} · ${euro(NETTO)} netto`); navZeichnen(); }
    if (typ === "notiz") toast("gelb", "☎", "Rückruf für die Technik", `Herr Becker: ${KD.name} bis 16:30 Uhr zurückrufen (Härtung)`);
    if (typ === "mail") toast("gruen", "✉", "E-Mail verschickt", `Auftragsbestätigung an ${KD.mail}`);
  };
  const chips = l => l.map(([k, w]) => `<span class="ent"><small>${k}</small>${w}</span>`).join("");
  const aktInhalt = a => {
    switch (a.typ) {
      case "absicht": return `<div class="ents">${chips([["Absicht", "Bestellung"], ["Teil", "Stirnrad"], ["Menge", `${MENGE} Stück`], ["Modul", "1,5"], ["Zähne", "32"], ["Werkstoff", "Stahl"], ["Termin", "nächste Woche"]])}</div><div class="sicher"><span>Sicherheit</span><i><b style="width:96%"></b></i><em>96 %</em></div>`;
      case "kunde": return `<div class="kunde"><span class="kunde__av">MM</span><div><b>${KD.firma}</b><small>Kd.-Nr. ${KD.nr} · ${KD.name}, ${KD.rolle} · ${KD.ort}</small></div></div>
        <div class="fakten"><span><small>Kunde seit</small>${KD.seit}</span><span><small>Aufträge</small>${KD.auftraege}</span><span><small>Zahlung</small>30 Tage netto</span></div>`;
      case "artikel": return `<div class="artikel"><span class="artikel__bild">${RAD32}</span><div><b>${ART.name}</b><small class="mono">${ART.nr}</small><small>${ART.werkstoff}</small></div></div>
        <div class="bestand"><span><b>${ART.bestand}</b> auf Lager · Platz <span class="mono">${ART.platz}</span></span><i><b style="width:${Math.min(100, ART.bestand / 80 * 100)}%"></b><em style="left:${MENGE / 80 * 100}%" title="Bedarf ${MENGE}"></em></i><small>Bedarf ${MENGE} Stück – reicht, Rest ${ART.bestand - MENGE}</small></div>
        <table class="staffel"><tr><th>Staffel</th>${ART.staffel.map(([ab], i) => `<th>${ab}${ART.staffel[i + 1] ? "–" + (ART.staffel[i + 1][0] - 1) : "+"} Stk.</th>`).join("")}</tr><tr><td>Preis/Stk.</td>${ART.staffel.map(([ab, p], i) => `<td class="${p === stueckpreis(MENGE) ? "an" : ""}">${euro(p)}</td>`).join("")}</tr></table>`;
      case "angebot": return `<table class="rechnung"><tr><td>${MENGE} × ${ART.name}<small class="mono">${ART.nr} · je ${euro(stueckpreis(MENGE))} (Staffel ab 10)</small></td><td>${euro(NETTO)}</td></tr>
        <tr><td>Versand<small>frei ab 250,00 € netto</small></td><td>${euro(0)}</td></tr>
        <tr class="summe"><td>Summe netto</td><td>${euro(NETTO)}</td></tr><tr><td>zzgl. 19 % USt.</td><td>${euro(MWST)}</td></tr><tr class="gesamt"><td>Gesamt</td><td>${euro(BRUTTO)}</td></tr></table>
        <p class="spar">Staffelvorteil für den Kunden: ${euro(LISTE - NETTO)} · Lieferung ${LIEFER_KURZ}</p>`;
      case "auftrag": return `<div class="auftrag"><div><small>Auftragsnummer</small><b class="mono">${AUFTRAG}</b></div><span class="chip chip--orange">Rückfrage Technik</span></div><p class="klein">${MENGE} × ${ART.name} · ${euro(NETTO)} netto · Lieferung ${LIEFER_KURZ}</p><button type="button" class="knopf knopf--klein" data-oeffnen="auftrag">Auftrag öffnen</button>`;
      case "notiz": return `<p class="notiz">„${KD.name} (${KD.firma}) fragt, ob die ${MENGE} Stirnräder aus ${AUFTRAG} gehärtet werden können. Bitte bis 16:30 Uhr zurückrufen: <span class="mono">${KD.tel}</span>.“</p><div class="zuweisung"><span class="mini-av">JB</span>Für J. Becker · Technik<em>fällig 16:30</em></div>`;
      case "mail": return `<p class="klein">An <b>${KD.mail}</b> · Betreff: „Auftragsbestätigung ${AUFTRAG}“ · PDF im Anhang</p><button type="button" class="knopf knopf--hell knopf--klein" data-oeffnen="mail">E-Mail ansehen</button>`;
      case "fertig": return `<p class="klein">Bestellung aufgenommen, Auftrag ${AUFTRAG} angelegt, Bestätigung versendet, Rückruf an die Technik übergeben. Dauer ${msKurz(call.sek)} Min. – ohne dass jemand aus Ihrem Team abheben musste.</p>`;
    }
    return "";
  };
  const aktHTML = a => `<div class="akt akt--${a.typ}${a.fertig ? "" : " laedt"}" data-akt="${a.typ}"><div class="akt__kopf"><i>${AKT_ICON[a.typ]}</i><b>${a.fertig ? AKT[a.typ][0] : AKT[a.typ][1]}</b><small class="mono">${a.zeit}</small></div>${a.fertig ? `<div class="akt__inhalt">${aktInhalt(a)}</div>` : '<div class="akt__laden"><i></i><i></i><i></i></div>'}</div>`;
  const bereitHTML = () => `<div class="bereit"><span class="bereit__puls">${TEL}</span><b>Bereit für den nächsten Anruf</b><small>Der Assistent nimmt ab, sobald es klingelt – rund um die Uhr.</small></div>
    <h4 class="zwischen">Letzte Anrufe</h4>${LETZTE.slice(0, 5).map(anrufZeile).join("")}`;
  const anrufZeile = c => `<div class="anr${c.neu ? " neu" : ""}"><span class="anr__zeit mono">${c.zeit}</span><div><b>${esc(c.wer)}</b><small>${esc(c.was)}</small></div><span class="chip${c.art === "auto" ? " chip--mint" : ""}">${c.art === "auto" ? "erledigt" : "an Team"}</span></div>`;

  /* ---------- Handy: Anruf-Bildschirm ---------- */
  const anruf = $("#anruf"), insel = $("[data-insel]");
  const STRICHE = 34;
  const knopfReihe = () => `<div class="anruf__knoepfe">
      <button type="button" class="rund" data-stumm aria-label="Stummschalten"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg><span>Stumm</span></button>
      <button type="button" class="rund" aria-label="Tastenfeld"><svg viewBox="0 0 24 24">${[5, 12, 19].flatMap(y => [6, 12, 18].map(x => `<circle cx="${x}" cy="${y}" r="1.6"/>`)).join("")}</svg><span>Tastenfeld</span></button>
      <button type="button" class="rund${tonAn ? " an" : ""}" data-ton aria-pressed="${tonAn}" aria-label="Lautsprecher – Ton ein- oder ausschalten"${kannTon ? "" : " disabled"}><svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg><span>Lautspr.</span></button>
    </div>`;
  const kopfHTML = (zeile) => `<div class="anruf__kopf"><span class="anruf__logo">${RAD}</span><h2>Muster-Fertigung Reeder</h2><p data-anruf-zeile>${zeile}</p></div>`;
  const anrufZeichnen = () => {
    const s = call.status;
    anruf.dataset.status = s; insel.className = s === "laeuft" || s === "waehlt" ? "an" : "";
    if (s === "bereit") {
      anruf.innerHTML = `<div class="anruf__grund"></div>${kopfHTML("Vertrieb · 0123 456789-0")}
        <div class="anruf__karte"><b>Rund um die Uhr erreichbar</b><span>Bestellungen, Lieferstatus, Preise und Rückrufe – der Assistent nimmt sofort ab.</span></div>
        <div class="anruf__start"><button type="button" class="anruf__gruen" data-anrufen aria-label="Muster-Fertigung Reeder anrufen">${TEL}</button><span>Anrufen</span></div>`;
    } else if (s === "ende") {
      anruf.innerHTML = `<div class="anruf__grund anruf__grund--ende"></div>${kopfHTML(`Anruf beendet · ${mmss(call.sek)}`)}
        <div class="anruf__karte">${call.fertig ? `<b>Erledigt in ${msKurz(call.sek)} Min.</b><span>Auftrag <span class="mono">${AUFTRAG}</span> · Bestätigung liegt im Postfach · Rückruf der Technik bis 16:30 Uhr</span>` : "<b>Gespräch beendet</b><span>Der Anruf wurde vorzeitig aufgelegt.</span>"}</div>
        <div class="anruf__start"><button type="button" class="anruf__gruen" data-anrufen aria-label="Erneut anrufen">${TEL}</button><span>Nochmal anrufen</span></div>`;
    } else {
      anruf.innerHTML = `<div class="anruf__grund"></div>${kopfHTML(s === "waehlt" ? "Anruf wird verbunden …" : `<span data-dauer>${mmss(call.sek)}</span> · KI-Telefonassistent`)}
        <div class="welle" data-welle aria-hidden="true">${"<i></i>".repeat(STRICHE)}</div>
        <div class="untertitel" data-untertitel aria-live="off"></div>
        ${knopfReihe()}
        <div class="anruf__start"><button type="button" class="anruf__rot" data-auflegen aria-label="Auflegen">${TEL}</button></div>`;
      untertitel();
    }
  };
  const untertitel = () => {
    const u = $("[data-untertitel]"); if (!u) return;
    const z = call.zeilen[call.zeilen.length - 1];
    u.innerHTML = z ? `<small class="${z.wer === "A" ? "a" : "k"}">${z.wer === "A" ? "Assistent" : "Sie"}${call.sprecher ? " · spricht" : ""}</small><p>${esc(z.text)}</p>` : '<small class="a">Live-Untertitel</small><p class="leise">Verbinde mit dem Assistenten …</p>';
    const w = $("[data-welle]"); if (w) w.dataset.wer = call.sprecher || "";
  };
  // Pegel-Animation der Wellenform
  const welleLoop = t => {
    const w = $("[data-welle]");
    if (w) { const st = w.children, wer = call.sprecher;
      for (let i = 0; i < st.length; i++) {
        const h = !wer || ruhig ? .08 + (wer ? .35 : 0) : .18 + .82 * Math.abs(Math.sin(t / 170 + i * .55) * Math.sin(t / 420 + i * 1.7)) * (0.55 + .45 * Math.sin(t / 900 + i));
        st[i].style.transform = `scaleY(${Math.max(.08, h).toFixed(3)})`;
      } }
    requestAnimationFrame(welleLoop);
  };
  requestAnimationFrame(welleLoop);

  anruf.addEventListener("click", e => {
    if (e.target.closest("[data-anrufen]")) { anrufStarten(); return; }
    if (e.target.closest("[data-auflegen]")) { if (vorfuehrung.laeuft) vorfuehrung.stopp = true; anrufStoppen(); return; }
    const st = e.target.closest("[data-stumm]"); if (st) st.classList.toggle("an");
  });

  /* ---------- System (rechts) ---------- */
  const app = $("#app");
  let ansicht = "live", offen = null;
  const ICONS = {
    live: '<svg viewBox="0 0 24 24"><path d="M3 12h3l2-5 4 10 2-5h7"/></svg>',
    anrufe: '<svg viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    auftraege: '<svg viewBox="0 0 24 24"><path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/></svg>',
    einstellungen: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>',
  };
  const NAV = [["live", "Live"], ["anrufe", "Anrufliste"], ["auftraege", "Aufträge"], ["einstellungen", "Einstellungen"]];
  const kpiHTML = () => { const n = anrufe(), a = automatisch();
    return [["anrufe", "Anrufe heute", n, `${STUNDEN.slice(0, 7).reduce((s, [x, y]) => s + x + y, 0)} vor 7 Uhr`],
      ["auto", "Automatisch erledigt", a, `${Math.round(a / n * 100)} %`],
      ["dauer", "Ø Gesprächsdauer", msKurz(dauerSumme / n), "Min."],
      ["verpasst", "Verpasste Anrufe", 0, "wie immer"]].map(([id, l, w, d]) => `<div class="kpi kpi--${id}"><small>${l}</small><b data-kpi="${id}">${w}</b><em>${d}</em></div>`).join(""); };
  // Säulendiagramm: Anrufe je Stunde (gestapelt)
  const diagrammHTML = () => {
    const W = 420, H = 180, L = 30, R = 8, O = 22, U = 148, max = Math.max(12, Math.ceil(Math.max(...STUNDEN.map(([a, t]) => a + t)) / 4) * 4);
    const sp = (W - L - R) / 24, bw = Math.min(13, sp * .62), y = v => U - v / max * (U - O);
    let s = "";
    for (let v = 0; v <= max; v += max / 4) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="g-linie"/><text x="${L - 7}" y="${y(v) + 3.5}" text-anchor="end" class="g-text">${v}</text>`;
    STUNDEN.forEach(([a, t], h) => { const x = L + h * sp + (sp - bw) / 2, cx = (x + bw / 2).toFixed(1);
      if (h > JETZT_H) s += `<rect x="${x.toFixed(1)}" y="${U - 2}" width="${bw.toFixed(1)}" height="2" rx="1" class="g-zukunft"/>`;
      else { s += `<g>${a + t ? `<title>${h} Uhr: ${a + t} Anrufe</title>` : ""}`; if (a) s += `<rect x="${x.toFixed(1)}" y="${y(a).toFixed(1)}" width="${bw.toFixed(1)}" height="${(U - y(a)).toFixed(1)}" rx="2.5" class="g-auto${h === neueStunde ? " g-neu" : ""}"/>`;
        if (t) s += `<rect x="${x.toFixed(1)}" y="${(y(a + t) - (a ? 1.5 : 0)).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(a) - y(a + t)).toFixed(1)}" rx="2.5" class="g-team"/>`;
        s += "</g>"; }
      if (h % 3 === 0) s += `<text x="${cx}" y="${U + 16}" text-anchor="middle" class="g-text">${String(h).padStart(2, "0")}</text>`;
      if (h === JETZT_H) { const sum = a + t; s += `<text x="${cx}" y="${(y(sum) - 6).toFixed(1)}" text-anchor="middle" class="g-wert">${sum}</text>`; }
    });
    const jx = L + (JETZT_H + .5) * sp + sp * .5 + 1;
    s += `<line x1="${jx.toFixed(1)}" x2="${jx.toFixed(1)}" y1="${O - 8}" y2="${U}" class="g-jetzt"/><text x="${(jx + 4).toFixed(1)}" y="${O - 1}" class="g-text g-jetzt-text">jetzt</text>`;
    return `<div class="karte__kopf"><h3>Anrufe je Stunde</h3><small class="legende"><i class="l-auto"></i>automatisch <i class="l-team"></i>an Team</small></div>
      <svg class="diagramm__svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Anrufe je Stunde heute, insgesamt ${anrufe()}">${s}<text x="${W - R}" y="${H - 2}" text-anchor="end" class="g-text">Uhr</text></svg>`;
  };
  const zeileHTML = z => `<div class="zeile zeile--${z.wer === "A" ? "a" : "k"}"><div class="zeile__kopf"><b>${z.wer === "A" ? "Assistent" : "Kunde"}</b><small class="mono">${z.zeit}</small></div><p data-zeile-text>${esc(z.text)}</p></div>`;
  const liveStatus = () => call.status === "laeuft" ? `<span class="pille pille--live"><i></i>Im Gespräch · ${call.zeilen.length > 3 ? KD.firma : KD.tel}</span>` : call.status === "waehlt" ? '<span class="pille pille--live"><i></i>Eingehender Anruf …</span>' : '<span class="pille"><i></i>Bereit · nimmt rund um die Uhr ab</span>';
  const liveHTML = () => `<div class="kopfzeile"><div><p class="kopfzeile__gruss">${WOCHENTAG} · 14:32 Uhr</p><h2>Telefon-Assistent</h2></div><div data-live-status>${liveStatus()}</div></div>
    <div class="oben"><div class="kpis" data-kpis>${kpiHTML()}</div><div class="karte diagramm" data-diagramm>${diagrammHTML()}</div></div>
    <div class="live">
      <div class="karte spalte"><div class="karte__kopf"><h3>Live-Mitschrift</h3><small>Sprecher getrennt</small></div><div class="liste" data-mitschrift>${call.zeilen.length ? call.zeilen.map(zeileHTML).join("") : '<p class="leer">Sobald jemand anruft, erscheint hier jedes Wort – live mitgeschrieben.</p>'}</div></div>
      <div class="karte spalte"><div class="karte__kopf"><h3>Was der Assistent erledigt</h3><small>${call.aktionen.length ? "in Ihrem System" : "live"}</small></div><div class="liste" data-aktionen>${call.aktionen.length ? call.aktionen.map(aktHTML).join("") : bereitHTML()}</div></div>
    </div>`;
  const tabellenKopf = (titel, unter) => `<div class="kopfzeile"><div><p class="kopfzeile__gruss">${unter}</p><h2>${titel}</h2></div></div>`;
  const INHALT = {
    live: liveHTML,
    anrufe: () => `${tabellenKopf("Anrufliste", `heute ${anrufe()} Anrufe · 0 verpasst`)}<div class="karte"><table class="tabelle"><thead><tr><th>Zeit</th><th>Anrufer</th><th>Anliegen</th><th>Dauer</th><th>Ergebnis</th></tr></thead><tbody>${LETZTE.map(c => `<tr class="${c.neu ? "neu" : ""}"><td class="mono">${c.zeit}</td><td><b>${esc(c.wer)}</b></td><td>${esc(c.was)}</td><td class="mono">${msKurz(c.dauer)}</td><td><span class="chip${c.art === "auto" ? " chip--mint" : ""}">${c.art === "auto" ? "automatisch erledigt" : "an Team übergeben"}</span></td></tr>`).join("")}</tbody></table></div>`,
    auftraege: () => `${tabellenKopf("Aufträge", "aus Telefon, Web-Shop und E-Mail")}<div class="karte"><table class="tabelle"><thead><tr><th>Nummer</th><th>Kunde</th><th>Position</th><th>Netto</th><th>Quelle</th><th>Status</th></tr></thead><tbody>${AUFTRAEGE.map(a => `<tr class="${a.neu ? "neu" : ""}"><td class="mono">${a.nr}</td><td><b>${esc(a.kunde)}</b></td><td>${esc(a.was)}</td><td class="mono">${euro(a.summe)}</td><td>${a.quelle}</td><td><span class="chip${a.status[1] ? " chip--" + a.status[1] : ""}">${a.status[0]}</span></td></tr>`).join("")}</tbody></table></div>`,
    einstellungen: () => `${tabellenKopf("Einstellungen", "So arbeitet Ihr Telefon-Assistent")}<div class="einst">${[["Rund um die Uhr annehmen", "Auch nachts, am Wochenende und wenn alle Leitungen belegt sind", true], ["Bestellungen direkt anlegen", "Bei Lagerware mit bekanntem Kunden – sonst als Angebot", true], ["Rückruf-Notiz bei Technikfragen", "Geht an die zuständige Person, mit Frist", true], ["Auftragsbestätigung per E-Mail", "Sofort nach dem Gespräch, mit PDF", true], ["Gespräche an Mitarbeiter durchstellen", "Werktags 7–18 Uhr, wenn der Kunde es wünscht", false]].map(([a, b, an]) => `<label><span><b>${a}</b><small>${b}</small></span><span class="schalter${an ? " an" : ""}" data-schalter></span></label>`).join("")}</div>`,
  };
  const navHTML = () => `<div class="nav__marke"><i>${RAD}</i><div><b>Muster-Fertigung</b><small>Telefon-Assistent</small></div></div>
    ${NAV.map(([v, l]) => `<button type="button" data-nav="${v}" class="${v === ansicht ? "ist-an" : ""}" title="${l}">${ICONS[v]}<span>${l}</span>${v === "auftraege" && AUFTRAEGE.some(a => a.neu) ? "<b>1</b>" : ""}</button>`).join("")}
    <div class="nav__fuss"><span class="mini-av mini-av--gross">VL</span><div><b>Vertriebsleitung</b><small>Muster-Fertigung Reeder</small></div></div>`;
  const navZeichnen = () => { const n = $(".nav", app); if (n) n.innerHTML = navHTML(); };
  const appZeichnen = lebendig => {
    const alt = $$("[data-kpi]").reduce((o, el) => ({ ...o, [el.dataset.kpi]: el.textContent }), {});
    app.innerHTML = `<nav class="nav">${navHTML()}</nav>
      <div class="haupt"><div class="haupt__oben"><span class="status"><i></i>Assistent aktiv</span><span class="haupt__nummer mono">0123 456789-0</span><button type="button" class="glocke" aria-label="Benachrichtigungen"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/></svg>${TOASTS.length ? "<i></i>" : ""}</button><span class="avatar">VL</span></div>
        <div class="inhalt inhalt--${ansicht}">${INHALT[ansicht]()}</div><div class="toasts" data-toasts></div><div class="detail${offen ? " offen" : ""}" data-detail>${offen ? detailHTML() : ""}</div></div>`;
    toastsZurueck(); listenUnten();
    if (lebendig) $$("[data-kpi]").forEach(el => { if (alt[el.dataset.kpi] && alt[el.dataset.kpi] !== el.textContent) { el.classList.add("neu"); setTimeout(() => el.classList.remove("neu"), 1600); } });
  };
  const listenUnten = () => $$("[data-mitschrift],[data-aktionen]").forEach(l => { l.scrollTop = l.scrollHeight; });
  // Gezielte Aktualisierungen ohne alles neu zu zeichnen
  const liveKopf = () => { const s = $("[data-live-status]"); if (s) s.innerHTML = liveStatus(); };
  const zeileNeu = z => { const m = $("[data-mitschrift]"); if (!m) return; if (call.zeilen.length === 1) m.innerHTML = ""; m.insertAdjacentHTML("beforeend", zeileHTML(z)); m.lastElementChild.classList.add("spricht"); m.scrollTop = m.scrollHeight; liveKopf(); };
  const zeileText = (z, fertig) => { const m = $("[data-mitschrift]"); if (!m) return; const el = m.children[call.zeilen.indexOf(z)]; if (!el) return; $("[data-zeile-text]", el).textContent = z.text; if (fertig) el.classList.remove("spricht"); m.scrollTop = m.scrollHeight; };
  const aktionenZeichnen = scroll => { const l = $("[data-aktionen]"); if (!l) return; l.innerHTML = call.aktionen.map(aktHTML).join(""); l.scrollTop = l.scrollHeight;
    if (scroll && vorfuehrung.laeuft && schmal()) l.lastElementChild?.scrollIntoView({ block: "nearest", behavior: ruhig ? "auto" : "smooth" }); };

  const detailHTML = () => offen === "mail"
    ? `<div class="detail__kopf"><div><h3>Auftragsbestätigung</h3><small>an ${KD.mail} · gerade eben</small></div><button type="button" class="detail__zu" data-detail-zu aria-label="Schließen">✕</button></div>
      <div class="mail"><p><b>Von:</b> auftrag@muster-fertigung.de<br><b>An:</b> ${KD.mail}<br><b>Betreff:</b> Auftragsbestätigung ${AUFTRAG}</p><hr>
      <p>Guten Tag Herr Müller,</p><p>vielen Dank für Ihren Anruf. Wir bestätigen Ihren Auftrag <b>${AUFTRAG}</b>:</p>
      <p class="mail__pos">${MENGE} × ${ART.name} (${ART.nr}) à ${euro(stueckpreis(MENGE))}<br><b>Summe netto ${euro(NETTO)}</b> · Lieferung ${LIEFER}</p>
      <p>Zu Ihrem Wunsch nach gehärteten Zahnrädern meldet sich Herr Becker aus unserer Technik heute bis 16:30 Uhr bei Ihnen.</p><p>Freundliche Grüße<br>Muster-Fertigung Reeder</p><span class="anhang">PDF · Auftragsbestaetigung_${AUFTRAG}.pdf</span></div>`
    : `<div class="detail__kopf"><div><h3 class="mono">${AUFTRAG}</h3><small>${KD.firma} · angelegt vom Telefon-Assistenten um 14:32</small></div><button type="button" class="detail__zu" data-detail-zu aria-label="Schließen">✕</button></div>
      <div class="ablauf">${[["Bestellung aufgenommen", true], ["Bestand reserviert (40 von 64)", true], ["Bestätigung versendet", true], ["Härtung klären – Rückruf Technik", false], ["Versand", false]].map(([t, ok]) => `<span class="${ok ? "ok" : ""}"><i>${ok ? "✓" : ""}</i>${t}</span>`).join("")}</div>
      <h4>Positionen</h4><table class="rechnung"><tr><td>${MENGE} × ${ART.name}<small class="mono">${ART.nr} · Lager ${ART.platz}</small></td><td>${euro(NETTO)}</td></tr><tr><td>Versand</td><td>${euro(0)}</td></tr><tr class="summe"><td>Summe netto</td><td>${euro(NETTO)}</td></tr><tr><td>zzgl. 19 % USt.</td><td>${euro(MWST)}</td></tr><tr class="gesamt"><td>Gesamt</td><td>${euro(BRUTTO)}</td></tr></table>
      <h4>Kunde</h4><p class="klein">${KD.name} · ${KD.rolle}<br>${KD.firma}, ${KD.ort}<br>${KD.mail} · <span class="mono">${KD.tel}</span></p>
      <h4>Gesprächsnotiz</h4><p class="klein">Wunsch: Zähne gehärtet. Lieferung erst nach Freigabe durch den Kunden. Mitschrift und Aufnahme hängen am Auftrag.</p>`;

  // Meldungen überleben das Neuzeichnen
  let TOASTS = [];
  const toast = (art, icon, titel, text) => { const t = { art, icon, titel, text, id: String(Math.random()).slice(2) }; TOASTS.push(t); if (TOASTS.length > 3) TOASTS.shift(); toastsZurueck(); setTimeout(() => { TOASTS = TOASTS.filter(x => x !== t); const el = $(`[data-toast="${t.id}"]`); if (el) { el.classList.add("raus"); setTimeout(toastsZurueck, 380); } }, 5200); };
  const toastsZurueck = () => { const z = $("[data-toasts]"); if (z) z.innerHTML = TOASTS.map(t => `<div class="toast${t.art ? " toast--" + t.art : ""}" data-toast="${t.id}"><i>${t.icon}</i><div><b>${esc(t.titel)}</b><span>${esc(t.text)}</span></div></div>`).join(""); };

  app.addEventListener("click", e => {
    const nv = e.target.closest("[data-nav]"); if (nv) { ansicht = nv.dataset.nav; offen = null; appZeichnen(); if (ansicht === "auftraege") AUFTRAEGE.forEach(a => { a.neu = false; }); return; }
    const o = e.target.closest("[data-oeffnen]"); if (o) { offen = o.dataset.oeffnen; const d = $("[data-detail]"); d.innerHTML = detailHTML(); d.classList.add("offen");
      hinweis(offen === "mail" ? "Bestätigung ohne Tipparbeit" : "Alles hängt am Auftrag", offen === "mail" ? "Der Kunde hat seine Auftragsbestätigung, bevor er aufgelegt hat – mit Preis, Liefertermin und Rückruf-Zusage." : "Positionen, Reservierung, Rückruf und Mitschrift – Ihr Team sieht sofort, was zu tun ist."); return; }
    if (e.target.closest("[data-detail-zu]")) { offen = null; $("[data-detail]").classList.remove("offen"); return; }
    const s = e.target.closest("[data-schalter]"); if (s) s.classList.toggle("an");
  });

  /* ---------- Ton an/aus ---------- */
  const tonSetzen = an => {
    tonAn = an && kannTon; if (!tonAn) tonStopp();
    $$("[data-ton]").forEach(b => { b.setAttribute("aria-pressed", tonAn); b.classList.toggle("an", tonAn); });
    const t = $("[data-ton-text]"); if (t) t.textContent = tonAn ? "Ton an" : "Ton aus";
    if (tonAn && !stimmen.length) stimmenLaden();
  };
  if (kannTon) { const b = $(".leiste [data-ton]"); b.hidden = false; }
  document.addEventListener("click", e => { if (e.target.closest("[data-ton]")) tonSetzen(!tonAn); });

  /* ---------- „Reeder erklärt“ ---------- */
  const box = $("#erklaert");
  let hinweisT = 0;
  const hinweis = (titel, text, schritt) => {
    if (vorfuehrung.laeuft && !schritt) return;
    clearTimeout(hinweisT);
    box.innerHTML = `<div class="erklaert__kopf"><i>R</i>Reeder erklärt${schritt ? `<span>${schritt[0]} / ${schritt[1]}</span>` : ""}</div><h4>${esc(titel)}</h4><p>${esc(text)}</p>${schritt ? `<div class="erklaert__balken"><i style="width:${schritt[0] / schritt[1] * 100}%"></i></div>` : ""}`;
    box.hidden = false; box.style.animation = "none"; void box.offsetWidth; box.style.animation = "";
    if (!schritt) hinweisT = setTimeout(() => { box.hidden = true; }, 7000);
  };

  /* ---------- Schmaler Bildschirm: Kunde oder Betrieb zeigen ---------- */
  const zeige = seite => { document.body.dataset.zeige = seite; $$("[data-seite]").forEach(b => b.setAttribute("aria-selected", b.dataset.seite === seite)); };
  $$("[data-seite]").forEach(b => b.addEventListener("click", () => zeige(b.dataset.seite)));
  zeige("kunde");
  const schmal = () => matchMedia("(max-width:900px)").matches;

  /* ---------- Vorführung: Mauszeiger klickt, das Telefonat läuft ---------- */
  const cursor = $("#cursor");
  const vorfuehrung = { laeuft: false, stopp: false };
  const vw = async ms => { await warte(ms); if (vorfuehrung.stopp) throw 0; };
  const hin = async sel => {
    if (vorfuehrung.stopp) throw 0;
    const alle = $$(sel), el = alle[alle.length - 1]; if (!el) throw 0;
    el.scrollIntoView({ block: "nearest", behavior: ruhig ? "auto" : "smooth" }); await warte(300);
    for (const x of document.querySelectorAll("*")) { const s = getComputedStyle(x); if (s.overflowX === "hidden" && x.scrollLeft) x.scrollLeft = 0; if (s.overflowY === "hidden" && x.scrollTop) x.scrollTop = 0; } // versteckte Container nicht verschieben
    const r = el.getBoundingClientRect(); cursor.style.transform = `translate(${r.left + r.width / 2 - 4}px, ${r.top + r.height / 2 - 2}px)`; await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); el.click(); await warte(450); };
  const zuruecksetzen = () => { anrufStoppen(); lauf = null; startwerte(); neueStunde = -1; callNeu(); TOASTS = []; ansicht = "live"; offen = null; anrufZeichnen(); appZeichnen(); };
  const ablauf = async () => {
    zuruecksetzen(); vfNr = 1;
    if (schmal()) zeige("kunde");
    hinweis("Ein Kunde ruft an", "Herr Müller aus dem Einkauf braucht Zahnräder – und greift einfach zum Telefon. So wie immer.", [1, SCHRITTE]); await vw(2600);
    await klick("[data-anrufen]");
    const ok = await anrufPromise; if (!ok || vorfuehrung.stopp) throw 0;
    if (schmal()) { zeige("betreiber"); await vw(500); }
    hinweis("Alles dokumentiert", "Ein Klick auf den Auftrag: Positionen, Reservierung, Rückruf und Mitschrift – Ihr Team weiß sofort Bescheid.", [9, SCHRITTE]);
    await klick('[data-oeffnen="auftrag"]'); await vw(3400);
    await klick("[data-detail-zu]");
    hinweis("Nie wieder verpasste Anrufe", "Jeder Anruf wird angenommen, jede Bestellung landet im System – auch um 5:47 Uhr morgens. Rufen Sie jetzt selbst an, gern mit „Ton an“.", [10, SCHRITTE]); await vw(5000);
  };
  const vfKnopf = $("[data-vorfuehrung]");
  vfKnopf.addEventListener("click", async () => {
    if (vorfuehrung.laeuft) { vorfuehrung.stopp = true; anrufStoppen(); return; }
    vorfuehrung.laeuft = true; vorfuehrung.stopp = false; vfKnopf.classList.add("laeuft"); $("[data-vorfuehrung-text]").textContent = "Anhalten"; vfKnopf.querySelector(".vorfuehrung__icon").textContent = "■";
    cursor.hidden = false; cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`;
    try { await ablauf(); } catch {}
    vorfuehrung.laeuft = false; cursor.hidden = true; vfKnopf.classList.remove("laeuft"); $("[data-vorfuehrung-text]").textContent = "Anruf abspielen"; vfKnopf.querySelector(".vorfuehrung__icon").textContent = "▶";
    box.hidden = true;
  });

  anrufZeichnen(); appZeichnen();
  setTimeout(() => hinweis("Links Ihr Kunde, rechts Ihr System", "Tippen Sie links auf „Anrufen“ – oder starten Sie oben „Anruf abspielen“."), 900);
})();
