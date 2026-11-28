// KI-Telefonassistent für Muster-Physio (Beispiel): Links führt eine Patientin ein Telefonat mit dem Assistenten,
// rechts füllt sich die Praxissoftware über die Schnittstelle – Patientin, Termin, Notiz oder Rückruf-Aufgabe.
// Alles vorbereitet und lokal im Browser, es wird nichts gesendet.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const zwei = n => String(n).padStart(2, "0");
  const uhr = () => { const d = new Date(); return `${d.getHours()}:${zwei(d.getMinutes())}`; };

  /* ---------- Kommende Woche ---------- */
  const heute = new Date();
  const montag = new Date(heute); montag.setDate(heute.getDate() + ((8 - heute.getDay()) % 7 || 7));
  const TAGE = ["Mo", "Di", "Mi", "Do", "Fr"].map((k, i) => { const d = new Date(montag); d.setDate(montag.getDate() + i); return { k, d, txt: `${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}.` }; });
  const TAGNAME = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag"];
  const inZwei = new Date(TAGE[1].d); inZwei.setDate(inZwei.getDate() + 7);
  const datumLang = d => d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });

  /* ---------- Symbole ---------- */
  const I = {
    haken: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    telefon: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>',
    person: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
    kalender: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    nachricht: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    notiz: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg>',
    rueckruf: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/><path d="M12 8v4l3 2"/></svg>',
    warte: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    logo: '<svg viewBox="0 0 64 64"><path d="M15 44c6-14 18-22 34-24" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><circle cx="44" cy="40" r="6" fill="currentColor"/></svg>',
    hoerer: '<svg viewBox="0 0 24 24"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
    stumm: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/></svg>',
    tastatur: '<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="1.3"/><circle cx="12" cy="6" r="1.3"/><circle cx="18" cy="6" r="1.3"/><circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/><circle cx="6" cy="18" r="1.3"/><circle cx="12" cy="18" r="1.3"/><circle cx="18" cy="18" r="1.3"/></svg>',
    laut: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    hinzu: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    video: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="12" height="10" rx="2"/><path d="m15 11 6-3v8l-6-3"/></svg>',
    kontakte: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="3"/><path d="M6.5 18a6 6 0 0 1 11 0M4 4h16v16H4z"/></svg>',
    blase: '<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.5 1.4 4.7 3.6 6.1L5 21l4.2-2.3c.9.2 1.8.3 2.8.3 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/></svg>',
  };

  /* ---------- Die drei Anrufe ---------- */
  // Jede Zeile: wer (A = Assistent, P = Patientin), Text, und welche Daten danach erkannt sind.
  const FAELLE = [
    {
      id: "neu", kurz: "Neue Patientin", nummer: "0151 2345 6789", anrufer: "Lena Hoffmann",
      beschreibung: "Bucht als Neupatientin ihren ersten Termin", vorab: "Lena Hoffmann ruft zum ersten Mal in der Praxis an.",
      felder: ["Name", "Geburtsdatum", "Versicherung", "Anliegen", "Verordnung", "Wunschzeit", "Termin"],
      skript: [
        ["A", "Muster-Physio, guten Tag! Hier ist der digitale Assistent der Praxis. Wie kann ich Ihnen helfen?"],
        ["P", "Hallo, ich hätte gern einen Termin. Ich war noch nie bei Ihnen."],
        ["A", "Sehr gern! Darf ich Ihren Namen und Ihr Geburtsdatum haben?"],
        ["P", "Lena Hoffmann, geboren am 14. März 1991.", { Name: "Lena Hoffmann", Geburtsdatum: "14.03.1991" }],
        ["A", "Danke, Frau Hoffmann. Wie sind Sie versichert, und worum geht es?"],
        ["P", "Ich bin bei der Muster-Kasse. Ich habe Rückenschmerzen und eine Verordnung über sechsmal Krankengymnastik.", { Versicherung: "Muster-Kasse (gesetzlich)", Anliegen: "Rückenschmerzen", Verordnung: "6 × Krankengymnastik" }],
        ["A", "Gut, dass Sie die Verordnung schon haben. Wann passt es Ihnen am besten?"],
        ["P", "Am liebsten Donnerstagnachmittag.", { Wunschzeit: "Donnerstag, nachmittags" }],
        ["A", `Am Donnerstag, ${TAGE[3].txt}, um 15:30 Uhr ist bei Frau Lindner frei. Soll ich das eintragen?`],
        ["P", "Ja, perfekt!", { Termin: `Do ${TAGE[3].txt} · 15:30 Uhr` }],
        ["A", "Erledigt! Sie bekommen gleich eine SMS zur Bestätigung. Bitte bringen Sie die Verordnung mit. Auf Wiederhören!"],
      ],
      ergebnis: [
        ["person", "Patientin angelegt", "Lena Hoffmann · Muster-Kasse · Verordnung 6 × KG vermerkt"],
        ["kalender", `Termin eingetragen: Do ${TAGE[3].txt}, 15:30 Uhr`, "Krankengymnastik bei Mara Lindner"],
        ["nachricht", "SMS-Bestätigung gesendet", "mit Adresse und Hinweis auf die Verordnung"],
      ],
      protokoll: ["Lena Hoffmann", "Neupatientin · Termin gebucht", "gruen", "erledigt"],
      sms: `Ihr Termin bei Muster-Physio: Do ${TAGE[3].txt}, 15:30 Uhr bei Mara Lindner. Bitte Verordnung mitbringen.`,
    },
    {
      id: "absage", kurz: "Absage", nummer: "0170 9876 5432", anrufer: "Thomas Berger",
      beschreibung: "Sagt ab – die Warteliste rückt automatisch nach", vorab: "Thomas Berger ist krank und muss seinen Termin absagen.",
      felder: ["Name", "Geburtsdatum", "Termin gefunden", "Grund", "Neuer Termin", "Warteliste"],
      skript: [
        ["A", "Muster-Physio, guten Tag! Hier ist der digitale Assistent der Praxis. Wie kann ich Ihnen helfen?"],
        ["P", "Hallo, Thomas Berger hier. Ich muss meinen Termin am Dienstag absagen, ich bin krank.", { Name: "Thomas Berger", Grund: "krank" }],
        ["A", "Gute Besserung, Herr Berger! Zur Sicherheit: Wie ist Ihr Geburtsdatum?"],
        ["P", "Zweiter Juli 1975.", { Geburtsdatum: "02.07.1975", "Termin gefunden": `Di ${TAGE[1].txt} · 10:00 Uhr` }],
        ["A", `Ich habe Ihren Termin am Dienstag, ${TAGE[1].txt}, um 10 Uhr gefunden und abgesagt. Möchten Sie gleich einen neuen?`],
        ["P", "Ja, gern eine Woche später, wieder vormittags."],
        ["A", `Dienstag, ${zwei(inZwei.getDate())}.${zwei(inZwei.getMonth() + 1)}., um 10 Uhr ist frei. Passt das?`],
        ["P", "Passt, danke!", { "Neuer Termin": `Di ${zwei(inZwei.getDate())}.${zwei(inZwei.getMonth() + 1)}. · 10:00 Uhr`, Warteliste: "Petra Schulz rückt nach" }],
        ["A", "Ist eingetragen. Gute Besserung und bis bald!"],
      ],
      ergebnis: [
        ["kalender", `Termin Di ${TAGE[1].txt}, 10:00 Uhr abgesagt`, "Thomas Berger · Grund: krank"],
        ["warte", "Warteliste: Petra Schulz rückt nach", "per SMS informiert und bestätigt – der Platz bleibt nicht leer"],
        ["kalender", `Neuer Termin: Di ${zwei(inZwei.getDate())}.${zwei(inZwei.getMonth() + 1)}., 10:00 Uhr`, "für Thomas Berger, SMS-Bestätigung gesendet"],
      ],
      protokoll: ["Thomas Berger", "Absage · neu gebucht · Warteliste nachgerückt", "gruen", "erledigt"],
      sms: `Ihr Termin am Di ${TAGE[1].txt} ist abgesagt. Neuer Termin: Di ${zwei(inZwei.getDate())}.${zwei(inZwei.getMonth() + 1)}., 10:00 Uhr. Gute Besserung!`,
    },
    {
      id: "rezept", kurz: "Rezeptfrage", nummer: "0160 1122 3344", anrufer: "Ingrid Maier",
      beschreibung: "Fachliche Frage – wird zur Rückruf-Aufgabe", vorab: "Ingrid Maier hat eine Frage zu ihrer Verordnung.",
      felder: ["Name", "Geburtsdatum", "Anliegen", "Stand", "Rückruf"],
      skript: [
        ["A", "Muster-Physio, guten Tag! Hier ist der digitale Assistent der Praxis. Wie kann ich Ihnen helfen?"],
        ["P", "Guten Tag, Maier hier. Meine Termine sind bald durch – brauche ich ein neues Rezept?", { Name: "Ingrid Maier", Anliegen: "Folgeverordnung nötig?" }],
        ["A", "Das entscheidet Ihre Therapeutin gemeinsam mit Ihrem Arzt. Darf ich Ihr Geburtsdatum haben, damit ich Sie zuordnen kann?"],
        ["P", "Neunter November 1958.", { Geburtsdatum: "09.11.1958", Stand: "4 von 6 Terminen erledigt" }],
        ["A", "Danke, Frau Maier. Sie sind bei Frau Lindner, zwei Termine sind noch offen. Soll Frau Lindner Sie heute zurückrufen?"],
        ["P", "Ja, gern nach 16 Uhr.", { Rückruf: "heute ab 16:00 Uhr" }],
        ["A", "Notiert – Frau Lindner ruft Sie heute nach 16 Uhr an. Einen schönen Tag noch!"],
      ],
      ergebnis: [
        ["notiz", "Akte zugeordnet: Ingrid Maier", "Zusammenfassung des Gesprächs in der Akte gespeichert"],
        ["rueckruf", "Aufgabe an Mara Lindner: Rückruf heute ab 16 Uhr", "Frage: Folgeverordnung? · 4 von 6 Terminen erledigt", "gelb"],
      ],
      protokoll: ["Ingrid Maier", "Frage zur Verordnung · Rückruf angelegt", "gelb", "Rückruf"],
      sms: null,
    },
  ];

  /* ---------- Kalender (kommende Woche, Mara Lindner) ---------- */
  const K = (tag, start, name, art, extra = "") => ({ tag, start, name, art, extra });
  const GRUND = [
    K(0, 8, "Krause", "KG"), K(0, 9, "Yilmaz", "MT"), K(0, 11, "Becker", "KG"), K(0, 14, "Neumann", "MLD"), K(0, 16, "Frank", "KG"),
    K(1, 8.5, "Vogel", "KG"), K(1, 11.25, "Lang", "MT"), K(1, 14.5, "Maier", "KG"), K(1, 16, "Wolf", "KG"),
    K(2, 8, "Schmidt", "KG"), K(2, 9.5, "Kaya", "MT"), K(2, 13, "Teamsitzung", "", "grau"), K(2, 15, "Richter", "KG"),
    K(3, 8, "Hahn", "KG"), K(3, 10.5, "Braun", "MT"), K(3, 13.5, "Koch", "KG"), K(3, 17, "Peters", "KG"),
    K(4, 8, "Weber", "KG"), K(4, 9.5, "Schulte", "MT"), K(4, 11, "Krüger", "KG"), K(4, 13, "Fortbildung", "", "grau"),
  ];
  const S = { fall: 0, laeuft: false, abbruch: false, erledigt: {}, felder: {}, phase: "bereit", zeilen: [], sek: 0, neuFeld: "", ergebnis: null, protokoll: [], neuTermin: null };
  const termine = () => {
    const l = GRUND.slice();
    l.push(S.erledigt.absage ? K(1, 10, "Schulz", "KG · nachgerückt", S.neuTermin === "absage" ? "neu" : "") : K(1, 10, "Berger", "KG"));
    if (S.erledigt.neu) l.push(K(3, 15.5, "Hoffmann", "KG · neu", S.neuTermin === "neu" ? "neu" : ""));
    return l.sort((a, b) => a.tag - b.tag || a.start - b.start);
  };
  const zeit = h => `${Math.floor(h)}:${zwei(Math.round((h % 1) * 60))}`;

  /* ---------- Praxissoftware zeichnen ---------- */
  const praxis = $("#praxis");
  const kennzahlen = () => {
    const n = Object.keys(S.erledigt).length, selbst = ["neu", "absage"].filter(k => S.erledigt[k]).length;
    return [["Anrufe heute", 11 + n], ["Selbst erledigt", 10 + selbst], ["Rückrufe offen", 1 + (S.erledigt.rezept ? 1 : 0)], ["Ø Gesprächsdauer", "1:46 Min."]];
  };
  const statusHTML = () => S.phase === "klingelt" ? '<span class="bereit klingelt"><i></i>Anruf geht ein …</span>' : S.phase === "gespraech" ? `<span class="bereit spricht"><i></i>Im Gespräch · <span class="mono" data-p-zeit>${dauer()}</span></span>` : '<span class="bereit"><i></i>Assistent nimmt ab · rund um die Uhr</span>';
  const dauer = () => `${Math.floor(S.sek / 60)}:${zwei(S.sek % 60)}`;
  const gespraechHTML = () => {
    const f = FAELLE[S.fall];
    if (S.phase === "bereit" && !S.ergebnis) return `<div class="karte__kopf"><h3>Gespräch</h3><small>wartet auf den nächsten Anruf</small></div>
      <div class="leer"><p>Sobald jemand anruft, sehen Sie hier live, was der Assistent heraushört – und was er danach in die Software einträgt.</p>
      ${FAELLE.map((x, i) => `<div class="leer__fall"><i>${i + 1}</i><div><b>${x.kurz}</b><span>${x.beschreibung}</span></div></div>`).join("")}</div>`;
    if (S.ergebnis !== null && S.phase === "ende") {
      const e = FAELLE[S.ergebnis];
      return `<div class="karte__kopf"><h3>Ergebnis · ${esc(e.anrufer)}</h3><small>Gespräch beendet · ${dauer()} Min.</small></div>
        <div class="ergebnis">${e.ergebnis.map(([ic, t, u, farbe], i) => `<div class="ergebnis__punkt${farbe ? " ergebnis__punkt--" + farbe : ""}" style="animation-delay:${i * .35}s"><i>${I[ic]}</i><div><b>${esc(t)}</b><span>${esc(u)}</span></div></div>`).join("")}</div>
        <p class="uebernommen">${I.haken}Automatisch über die Schnittstelle in die Praxissoftware übernommen</p>`;
    }
    return `<div class="karte__kopf"><h3>Erkannt im Gespräch</h3><small class="mono">${esc(f.nummer)}</small></div>
      <div class="felder">${f.felder.map(k => { const v = S.felder[k]; return `<div class="feld${v ? " da" : ""}${k === S.neuFeld ? " neu" : ""}"><span>${esc(k)}</span>${v ? `<b>${esc(v)}</b>` : "<em>…</em>"}<i>${I.haken}</i></div>`; }).join("")}</div>
      ${S.phase === "gespraech" ? '<div class="hoert"><i><b></b><b></b><b></b><b></b></i>Der Assistent hört zu und versteht mit</div>' : ""}`;
  };
  const kalenderHTML = () => {
    const l = termine(), KH = 420, y = h => (h - 8) / 10 * KH;
    return `<div class="karte__kopf"><h3>Kalender · Mara Lindner</h3><span class="warteliste">${I.warte.replace("<svg", '<svg width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"')} Warteliste: ${S.erledigt.absage ? 2 : 3}</span></div>
      <div class="woche" style="--kh:${KH}px"><div></div>${TAGE.map(t => `<div class="woche__tag">${t.k}<small>${t.txt}</small></div>`).join("")}
        <div class="woche__achse">${[8, 10, 12, 14, 16, 18].map(h => `<span style="top:${y(h)}px">${h}</span>`).join("")}</div>
        ${TAGE.map((t, i) => `<div class="woche__spalte">${l.filter(x => x.tag === i).map(x => `<div class="ter${x.art ? "" : " ter--grau"}${x.extra === "neu" ? " ter--neu" : ""}" style="top:${y(x.start) + 1}px;height:${KH / 10 * .75 - 2}px" title="${zeit(x.start)} ${esc(x.name)}"><b>${esc(x.name)}</b><small>${zeit(x.start)}${x.art ? " · " + esc(x.art) : ""}</small></div>`).join("")}</div>`).join("")}
      </div>
      <div class="woche-liste">${TAGE.map((t, i) => `<div class="wl-tag${i === 1 || i === 3 ? " wl-tag--wichtig" : ""}"><b>${TAGNAME[i]}, ${t.txt}</b><div>${l.filter(x => x.tag === i).map(x => `<span class="wl-ter${x.art ? "" : " ter--grau"}${x.extra === "neu" ? " ter--neu" : ""}">${zeit(x.start)} ${esc(x.name)}</span>`).join("")}</div></div>`).join("")}</div>`;
  };
  const protokollHTML = () => {
    const l = [...S.protokoll, { t: "11:42", n: "Jonas Krause", u: "Termin verschoben", f: "gruen", e: "erledigt" }, { t: "10:15", n: "Unbekannte Nummer", u: "Öffnungszeiten erfragt", f: "gruen", e: "erledigt" }, { t: "08:03", n: "Heinz Vogel", u: "Frage zur Rechnung · Rückruf", f: "gelb", e: "Rückruf" }];
    return `<div class="karte__kopf"><h3>Anrufprotokoll heute</h3><small>alles nachvollziehbar</small></div>
      <div class="protokoll">${l.slice(0, 5).map(p => `<div class="pz${p.neu ? " neu" : ""}"><time>${p.t}</time><div><b>${esc(p.n)}</b><span>${esc(p.u)}</span></div><span class="etik etik--${p.f}">${p.e}</span></div>`).join("")}</div>`;
  };
  const zeichnePraxis = () => {
    praxis.innerHTML = `<div class="p-kopf"><div><small>Telefon-Assistent</small><h2>Anrufe & Ergebnisse</h2></div><span data-p-status>${statusHTML()}</span></div>
      <div class="kz-reihe">${kennzahlen().map(([k, v]) => `<div class="kz" data-kz="${k}"><small>${k}</small><b>${v}</b></div>`).join("")}</div>
      <div class="p-raster"><div><div class="karte" data-k-gespraech>${gespraechHTML()}</div><div class="karte" data-k-protokoll>${protokollHTML()}</div></div><div class="karte" data-k-kalender>${kalenderHTML()}</div></div>`;
  };
  const teil = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
  const kzAktualisieren = () => kennzahlen().forEach(([k, v]) => { const el = $(`[data-kz="${k}"]`); if (el && el.querySelector("b").textContent !== String(v)) { el.querySelector("b").textContent = v; el.classList.remove("neu"); void el.offsetWidth; el.classList.add("neu"); } });
  const leuchte = sel => { const el = $(sel); if (el) { el.classList.remove("leuchtet"); void el.offsetWidth; el.classList.add("leuchtet"); } };

  /* ---------- Handy zeichnen ---------- */
  const anruf = $("#anruf"), insel = $("[data-insel]"), schnitt = $("[data-schnittstelle]");
  const welle = `<div class="welle" aria-hidden="true">${"<i></i>".repeat(17)}</div>`;
  const zeichneHandy = () => {
    const f = FAELLE[S.fall];
    anruf.dataset.status = S.phase;
    const kopf = `<div class="anruf__kopf"><span class="anruf__logo">${I.logo}</span><span class="anruf__name">Muster-Physio</span><span class="anruf__unter">${S.phase === "bereit" ? "Praxis für Physiotherapie" : S.phase === "klingelt" ? "wird angerufen …" : S.phase === "ende" ? "Anruf beendet" : "Praxis · Assistent"}</span>${S.phase === "gespraech" || S.phase === "ende" ? `<span class="anruf__zeit" data-h-zeit>${dauer()}</span>` : ""}</div>`;
    if (S.phase === "bereit") {
      anruf.innerHTML = `${kopf}<div class="anruf__mitte"></div><div class="anruf__start"><p>${esc(f.vorab)}</p><button type="button" class="anrufen" data-anrufen><span>${I.hoerer}</span>Anrufen</button></div>`;
      return;
    }
    if (S.phase === "ende") {
      anruf.innerHTML = `${kopf}<div class="anruf__mitte">${S.zeilen.slice(-3).map(blase).join("")}</div><div class="anruf__ende">${S.ergebnis !== null && FAELLE[S.ergebnis].sms ? `<div class="sms"><i>${I.blase}</i><div><b>Muster-Physio <small>jetzt</small></b><span>${esc(FAELLE[S.ergebnis].sms)}</span></div></div>` : "<p>Die Praxis meldet sich wie besprochen.</p>"}<button type="button" class="anrufen" data-zuruecksetzen><span>${I.hoerer}</span>Nächster Anruf</button></div>`;
      return;
    }
    anruf.innerHTML = `${kopf}<div class="anruf__mitte" data-verlauf>${S.zeilen.map(blase).join("")}</div>${welle}
      <div class="anruf__tasten"><span class="taste"><span>${I.stumm}</span>Stumm</span><span class="taste"><span>${I.tastatur}</span>Tastatur</span><span class="taste"><span>${I.laut}</span>Lautspr.</span>
        <span class="taste"><span>${I.hinzu}</span>Hinzufügen</span><button type="button" class="taste taste--auflegen" data-auflegen aria-label="Auflegen"><span>${I.hoerer}</span>Beenden</button><span class="taste"><span>${I.kontakte}</span>Kontakte</span></div>`;
  };
  const blase = z => z.tippt ? `<div class="blase blase--${z.wer === "A" ? "a" : "k"} blase--tippt"><i></i><i></i><i></i></div>` : `<div class="blase blase--${z.wer === "A" ? "a" : "k"}"><small>${z.wer === "A" ? "Assistent" : esc(FAELLE[S.fall].anrufer.split(" ")[0])}</small>${esc(z.text)}</div>`;
  const zeichneVerlauf = () => { const v = $("[data-verlauf]"); if (v) v.innerHTML = S.zeilen.slice(-6).map(blase).join(""); };

  /* ---------- Fälle-Auswahl ---------- */
  const faelleZeichnen = () => {
    $("[data-faelle]").innerHTML = FAELLE.map((f, i) => `<button type="button" role="tab" aria-selected="${i === S.fall}" class="${S.erledigt[f.id] ? "erledigt" : ""}" data-fall="${i}" ${S.laeuft ? "disabled" : ""}><b>${S.erledigt[f.id] ? "✓" : i + 1}</b><span>${f.kurz}</span></button>`).join("");
  };
  const allesZeichnen = () => { faelleZeichnen(); zeichneHandy(); zeichnePraxis(); };

  /* ---------- Ton (freiwillig) ---------- */
  const kannTon = "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
  let tonAn = false, stimmen = [];
  const stimmenLaden = () => { try { stimmen = speechSynthesis.getVoices().filter(v => /^de([-_]|$)/i.test(v.lang)); } catch { stimmen = []; } };
  if (kannTon) { stimmenLaden(); try { speechSynthesis.addEventListener("voiceschanged", stimmenLaden); } catch {} $("[data-ton]").hidden = false; }
  const sprich = (text, wer) => new Promise(fertig => {
    if (!tonAn || !kannTon) return fertig();
    let erledigt = false; const ende = () => { if (!erledigt) { erledigt = true; fertig(); } };
    try {
      const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; u.rate = 1.05;
      const v = wer === "A" ? stimmen[0] : (stimmen[1] || stimmen[0]); if (v) u.voice = v;
      u.pitch = wer === "P" && !stimmen[1] ? 1.25 : 1;
      u.onend = ende; u.onerror = ende; speechSynthesis.speak(u);
      setTimeout(ende, Math.max(4000, text.length * 95) + 3000);
    } catch { ende(); }
  });
  const tonStopp = () => { try { if (kannTon) speechSynthesis.cancel(); } catch {} };
  $("[data-ton]").addEventListener("click", e => { tonAn = !tonAn; const b = e.currentTarget; b.classList.toggle("an", tonAn); b.setAttribute("aria-pressed", tonAn); $("[data-ton-text]").textContent = tonAn ? "Ton an" : "Ton aus"; if (!tonAn) tonStopp(); });

  /* ---------- Ein Anruf ---------- */
  let uhrT = 0;
  const tick = () => { S.sek++; const a = $("[data-h-zeit]"), b = $("[data-p-zeit]"); if (a) a.textContent = dauer(); if (b) b.textContent = dauer(); };
  const pruefe = () => { if (S.abbruch) throw "abbruch"; };
  const anrufStarten = async () => {
    if (S.laeuft) return;
    const f = FAELLE[S.fall];
    S.laeuft = true; S.abbruch = false; S.felder = {}; S.zeilen = []; S.sek = 0; S.neuFeld = ""; S.ergebnis = null; S.neuTermin = null;
    delete S.erledigt[f.id]; S.protokoll = S.protokoll.filter(p => p.id !== f.id);
    S.phase = "klingelt"; allesZeichnen(); insel.classList.add("an");
    try {
      await warte(ruhig ? 300 : 1700); pruefe();
      S.phase = "gespraech"; allesZeichnen(); schnitt.classList.add("fliesst"); clearInterval(uhrT); uhrT = setInterval(tick, 1000);
      for (const [wer, text, daten] of f.skript) {
        pruefe();
        S.zeilen.push({ wer, tippt: true }); zeichneVerlauf(); anruf.toggleAttribute("data-spricht", true);
        await warte(ruhig ? 120 : wer === "A" ? 650 : 500); pruefe();
        S.zeilen[S.zeilen.length - 1] = { wer, text }; zeichneVerlauf();
        const dauerMs = Math.min(4200, 900 + text.length * 34);
        await Promise.all([sprich(text, wer), warte(ruhig ? 250 : dauerMs)]); pruefe();
        if (daten) for (const [k, v] of Object.entries(daten)) { S.felder[k] = v; S.neuFeld = k; teil("[data-k-gespraech]", gespraechHTML()); await warte(ruhig ? 60 : 380); }
      }
      anruf.removeAttribute("data-spricht"); clearInterval(uhrT); insel.classList.remove("an");
      await warte(ruhig ? 100 : 500);
      // Ergebnis übernehmen
      S.erledigt[f.id] = true; S.ergebnis = S.fall; S.phase = "ende"; S.neuTermin = f.id;
      S.protokoll.unshift({ id: f.id, t: uhr(), n: f.protokoll[0], u: f.protokoll[1], f: f.protokoll[2], e: f.protokoll[3], neu: true });
      allesZeichnen(); leuchte("[data-k-gespraech]"); if (f.id !== "rezept") leuchte("[data-k-kalender]");
      S.protokoll.forEach(p => { p.neu = false; });
      setTimeout(() => schnitt.classList.remove("fliesst"), 1800);
    } catch {
      tonStopp(); clearInterval(uhrT); insel.classList.remove("an"); anruf.removeAttribute("data-spricht"); schnitt.classList.remove("fliesst");
      S.phase = "bereit"; S.felder = {}; S.zeilen = []; S.sek = 0; S.ergebnis = null; allesZeichnen();
    }
    S.laeuft = false; faelleZeichnen();
  };

  /* ---------- Klicks ---------- */
  document.addEventListener("click", e => {
    let t;
    if ((t = e.target.closest("[data-fall]")) && !S.laeuft) { S.fall = +t.dataset.fall; S.phase = "bereit"; S.ergebnis = null; S.zeilen = []; S.sek = 0; S.neuTermin = null; allesZeichnen(); return; }
    if (e.target.closest("[data-anrufen]")) { anrufStarten(); return; }
    if (e.target.closest("[data-auflegen]")) { S.abbruch = true; tonStopp(); if (vorfuehrung.laeuft) vorfuehrung.stopp = true; return; }
    if (e.target.closest("[data-zuruecksetzen]")) { const naechster = FAELLE.findIndex(f => !S.erledigt[f.id]); S.fall = naechster >= 0 ? naechster : (S.fall + 1) % FAELLE.length; S.phase = "bereit"; S.ergebnis = null; S.zeilen = []; S.sek = 0; S.neuTermin = null; allesZeichnen(); return; }
  });

  /* ---------- „Reeder erklärt“ ---------- */
  const box = $("#erklaert"); let hinweisT = 0;
  const hinweis = (titel, text, schritt, extra = "") => {
    if (vorfuehrung.laeuft && !schritt) return;
    clearTimeout(hinweisT);
    box.innerHTML = `<div class="erklaert__kopf"><i>R</i>Reeder erklärt${schritt ? `<span>${schritt[0]} / ${schritt[1]}</span>` : ""}<button type="button" class="erklaert__zu" data-erkl-zu aria-label="Schließen">✕</button></div><h4>${esc(titel)}</h4><p>${esc(text)}</p>${extra}${schritt ? `<div class="erklaert__balken"><i style="width:${schritt[0] / schritt[1] * 100}%"></i></div>` : ""}`;
    box.hidden = false; box.style.animation = "none"; void box.offsetWidth; box.style.animation = "";
    if (!schritt && !extra) hinweisT = setTimeout(() => { box.hidden = true; }, 7000);
  };
  box.addEventListener("click", e => { if (e.target.closest("[data-erkl-zu]")) { if (vorfuehrung.laeuft) { vorfuehrung.stopp = true; S.abbruch = true; } box.hidden = true; } if (e.target.closest("[data-erkl-start]")) starteVorfuehrung(); });

  /* ---------- Vorführung ---------- */
  const cursor = $("#cursor"), vorfuehrung = { laeuft: false, stopp: false }, SCHRITTE = 8;
  // Mauszeiger der Vorführung: erst zielen, wenn das Ziel ruhig steht (weiches Scrollen, Animationen), und vor dem Klick nachfassen
  const ruhigStehen = async el => { let a = el.getBoundingClientRect(); for (let i = 0; i < 15; i++) { await warte(80); const b = el.getBoundingClientRect(); if (Math.abs(a.top - b.top) < .5 && Math.abs(a.left - b.left) < .5) return; a = b; } };
  const zeigeAuf = () => { const [x, y] = cursor._ziel(); cursor._pos = [x, y]; cursor.style.transform = `translate(${x}px, ${y}px)`; };
  const angekommen = async () => { for (let i = 0; i < 40; i++) { const m = new DOMMatrix(getComputedStyle(cursor).transform), [x, y] = cursor._pos; if (Math.abs(m.e - x) < 1.5 && Math.abs(m.f - y) < 1.5) return; await warte(50); } };
  const nachfassen = async () => { if (!cursor._ziel) return; for (let n = 0; n < 4; n++) { const [x, y] = cursor._ziel(), [px, py] = cursor._pos || [x, y]; if (Math.abs(x - px) > 2 || Math.abs(y - py) > 2) zeigeAuf(); await angekommen(); const [x2, y2] = cursor._ziel(); if (Math.abs(x2 - cursor._pos[0]) <= 2 && Math.abs(y2 - cursor._pos[1]) <= 2) return; } };
  const hin = async sel => {
    if (vorfuehrung.stopp) throw 0;
    const el = typeof sel === "string" ? $(sel) : sel; if (!el) throw 0;
    const r0 = el.getBoundingClientRect();
    if (r0.top < 70 || r0.bottom > innerHeight - 30) { scrollTo({ top: Math.max(0, scrollY + r0.top - innerHeight * 0.35), behavior: ruhig ? "instant" : "smooth" }); await warte(ruhig ? 60 : 650); }
    await ruhigStehen(el); cursor._ziel = () => { const r = (el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el).getBoundingClientRect(); return [r.left + Math.min(r.width / 2, 70) - 4, r.top + Math.min(r.height / 2, 30) - 2]; }; zeigeAuf(); await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); await nachfassen(); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); const frisch = el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el; frisch.click(); await warte(450); };
  const fallSpielen = async i => {
    await klick(`[data-fall="${i}"]`); await warte(500);
    await klick("[data-anrufen]");
    while (S.laeuft) { if (vorfuehrung.stopp) throw 0; await warte(200); }
    if (S.phase !== "ende") throw 0;
  };
  const ablauf = async () => {
    S.erledigt = {}; S.protokoll = []; S.fall = 0; S.phase = "bereit"; S.ergebnis = null; S.neuTermin = null; allesZeichnen(); scrollTo({ top: 0, behavior: "instant" });
    hinweis("Kein Anruf geht mehr verloren", "Der Assistent nimmt in der Praxis ab – auch während der Behandlung, abends und am Wochenende.", [1, SCHRITTE]); await warte(3200);
    hinweis("Anruf 1: eine neue Patientin", "Links telefoniert Frau Hoffmann. Rechts sehen Sie, was der Assistent dabei heraushört.", [2, SCHRITTE]);
    await fallSpielen(0);
    hinweis("Direkt in der Praxissoftware", "Patientin angelegt, Termin im Kalender, SMS verschickt – ohne dass jemand am Empfang etwas tippen musste.", [3, SCHRITTE]);
    await hin(".ter--neu, .wl-ter.ter--neu"); await warte(2600);
    hinweis("Anruf 2: eine Absage", "Herr Berger ist krank. Der Assistent sagt ab, bucht neu – und füllt die Lücke aus der Warteliste.", [4, SCHRITTE]);
    await fallSpielen(1);
    hinweis("Die Lücke ist sofort wieder gefüllt", "Petra Schulz von der Warteliste rückt auf Dienstag 10 Uhr nach. Kein Leerlauf, kein Umsatzverlust.", [5, SCHRITTE]);
    await hin(".ter--neu, .wl-ter.ter--neu"); await warte(2600);
    hinweis("Anruf 3: eine fachliche Frage", "Was nur die Therapeutin entscheiden kann, gibt der Assistent sauber weiter.", [6, SCHRITTE]);
    await fallSpielen(2);
    hinweis("Rückruf statt Rätselraten", "Die Aufgabe liegt mit Zusammenfassung bei Frau Lindner – sie weiß vor dem Rückruf schon, worum es geht.", [7, SCHRITTE]);
    await hin("[data-k-protokoll]"); await warte(3000);
    hinweis("Passend zu Ihrer Software", "Wir binden den Assistenten an Ihr bestehendes System an – Praxis, Kanzlei, Werkstatt oder Shop.", [8, SCHRITTE]); await warte(5000);
  };
  const vfKnopf = $("[data-vorfuehrung]");
  const starteVorfuehrung = async () => {
    if (vorfuehrung.laeuft) { vorfuehrung.stopp = true; S.abbruch = true; return; }
    if (S.laeuft) { S.abbruch = true; while (S.laeuft) await warte(100); }
    vorfuehrung.laeuft = true; vorfuehrung.stopp = false; vfKnopf.classList.add("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung anhalten"; vfKnopf.querySelector("i").textContent = "■";
    cursor.hidden = false; cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`;
    try { await ablauf(); } catch {}
    if (S.laeuft) { S.abbruch = true; }
    vorfuehrung.laeuft = false; cursor.hidden = true; vfKnopf.classList.remove("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung abspielen"; vfKnopf.querySelector("i").textContent = "▶"; box.hidden = true;
  };
  vfKnopf.addEventListener("click", starteVorfuehrung);

  /* ---------- Bühne einpassen: alles immer auf einen Blick ---------- */
  const buehne = $("[data-buehne]"), flaeche = $("[data-flaeche]");
  const einpassen = () => {
    const breite = buehne.clientWidth - 16;
    const oben = buehne.offsetTop, verfuegbar = Math.max(200, innerHeight - oben - 22);
    const masse = m => { document.body.classList.toggle("quer", m === "quer"); document.body.classList.toggle("hoch", m === "hoch"); return [flaeche.offsetWidth, flaeche.offsetHeight]; };
    const [qb, qh] = masse("quer"), sq = Math.min(1, breite / qb, verfuegbar / qh);
    const [hb, hh] = masse("hoch"), sh = Math.min(1, breite / hb, verfuegbar / hh);
    const modus = sq >= sh * .85 ? "quer" : "hoch";
    const [b, h] = masse(modus), s = modus === "quer" ? sq : sh;
    flaeche.style.transform = `translateX(-50%) scale(${s})`;
    buehne.style.height = Math.ceil(h * s + 14) + "px";
  };
  addEventListener("resize", einpassen);
  if (window.ResizeObserver) new ResizeObserver(einpassen).observe(document.querySelector(".band"));

  /* ---------- Start ---------- */
  $("[data-uhr]").textContent = uhr(); setInterval(() => { $("[data-uhr]").textContent = uhr(); }, 30000);
  allesZeichnen(); einpassen();
  setTimeout(() => hinweis("KI-Telefonassistent für Ihre Praxis", "Wählen Sie oben einen Anruf und tippen Sie links auf „Anrufen“ – oder sehen Sie sich alle drei in der Vorführung an.", null, '<button type="button" class="knopf knopf--minze knopf--klein" data-erkl-start>▶ Vorführung starten</button>'), 700);
})();
