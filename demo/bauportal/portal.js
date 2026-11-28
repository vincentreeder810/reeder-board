// Muster-Ausbau – Bauherren-Portal (Beispiel): Fortschritt, Bautagebuch, Freigabe mit Unterschrift, Dokumente,
// Nachrichten, Termine und Zahlungen – so, wie der Bauherr sein Bauvorhaben sieht. Alles bleibt im Browser.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // Feine Linien-Symbole statt Emojis
  const ICO = {
    stift: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>',
    kalender: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    euro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 6.8A6.8 6.8 0 1 0 17 17.2"/><path d="M4.5 10.5h8.5M4.5 13.5h8.5"/></svg>',
    haken: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    kamera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    bild: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 16l5-5 4 4 3-3 5 5"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/></svg>',
  };
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const euro = (v, d = 2) => v.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d }) + " €";
  const jetzt = () => new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

  /* ---------- Daten (fiktiv) ---------- */
  const PHASEN = [["Planung", "Sep."], ["Abbruch", "Okt."], ["Rohinstallation", "Nov."], ["Fliesen", "bis 4.12."], ["Endmontage", "bis 15.12."], ["Abnahme", "18.12."]];
  const GEWICHT = [10, 10, 25, 25, 20, 10];
  const S = {
    phase: 3, phaseAnteil: .4,
    terminOk: false, nachtragFrei: false, bezahltGemeldet: false, gelesen: { nachrichten: false },
    dokFilter: "alle", faden: "bauleitung", anhang: "", nachrichten: null,
  };
  const fortschritt = () => Math.round(GEWICHT.slice(0, S.phase).reduce((a, b) => a + b, 0) + GEWICHT[S.phase] * S.phaseAnteil);
  const TAGEBUCH = [
    { datum: "Heute", phase: "Fliesen", notiz: "Die Wandfliesen in der Dusche sind zur Hälfte verlegt, morgen folgt die Nische. Bitte am Donnerstag den Zugang ab 7:30 Uhr freihalten.", fotos: [["fliesen", "Wandfliesen Dusche", "halb fertig"], ["roh-bad", "Duschbereich", "Fliesenspiegel gesetzt"], ["werkzeug", "Bodenfliesen", "zugeschnitten und bereit"]] },
    { datum: "Gestern", phase: "Fliesen", notiz: "Untergrund im ganzen Bad abgedichtet, die Wände sind verputzt und trocken.", fotos: [["putz", "Wände verputzt", "Trocknung 24 h"], ["fliesenleger", "Bodenvorbereitung", "Ausgleichsmasse"]] },
    { datum: "Mo, 23. Nov.", phase: "Rohinstallation", notiz: "Rohinstallation abgenommen und dicht – Druckprobe bestanden. Protokoll liegt in Ihren Dokumenten.", fotos: [["rohinstallation", "Druckprobe", "bestanden"]] },
    { datum: "Do, 19. Nov.", phase: "Dachgeschoss", notiz: "Dachstuhl gedämmt, neues Dachfenster eingesetzt.", fotos: [["dach", "Dämmung Dachstuhl", "Zwischensparren"], ["fenster", "Dachfenster", "eingesetzt"]] },
  ];
  const ALLE_FOTOS = TAGEBUCH.flatMap(t => t.fotos.map(f => ({ bild: f[0], titel: f[1], text: f[2], datum: t.datum })));
  const NACHTRAEGE = [
    { nr: 1, titel: "Steckdose + Nischenbeleuchtung", grund: "Sie hatten sich eine beleuchtete Nische in der Dusche gewünscht. Dafür brauchen wir eine zusätzliche Leitung und einen Trafo.", bild: "nische", posten: [["Zusätzliche Steckdose am Waschtisch inkl. Leitung", 1, 145], ["LED-Nischenbeleuchtung, warmweiß, IP65", 1, 289], ["Trafo und Anschluss durch Elektriker", 1, 104]], datum: "eingegangen gestern" },
    { nr: 0, titel: "Fensterbank Dachgeschoss in Eiche", frei: true, betrag: 476, datum: "freigegeben am 12. Nov." },
  ];
  const nachtragSumme = n => n.posten.reduce((s, p) => s + p[1] * p[2], 0);
  const DOKS = [
    { art: "vertrag", name: "Auftragsbestätigung", info: "Badsanierung + Dachgeschoss · 38.500,00 €", datum: "02.09.", typ: "PDF", groesse: "214 KB" },
    { art: "vertrag", name: "Angebot Nr. 2026-118", info: "inkl. Leistungsbeschreibung", datum: "21.08.", typ: "PDF", groesse: "388 KB" },
    { art: "plaene", name: "Grundriss Bad", info: "Maßstab 1:25 · Stand Planung", datum: "28.08.", typ: "PDF", groesse: "1,2 MB", bild: "grundriss" },
    { art: "plaene", name: "Elektroplan Dachgeschoss", info: "Steckdosen, Licht, Netzwerk", datum: "28.08.", typ: "PDF", groesse: "640 KB", bild: "grundriss" },
    { art: "rechnung", name: "1. Abschlagsrechnung", info: "9.600,00 € · bezahlt", datum: "05.11.", typ: "PDF", groesse: "96 KB", etikett: ["ok", "Bezahlt"] },
    { art: "rechnung", name: "2. Abschlagsrechnung", info: "8.400,00 € · fällig am 10.12.", datum: "26.11.", typ: "PDF", groesse: "98 KB", etikett: ["offen", "Offen"] },
    { art: "protokoll", name: "Protokoll Druckprobe", info: "Rohinstallation · bestanden", datum: "23.11.", typ: "PDF", groesse: "152 KB", etikett: ["ok", "Bestanden"] },
  ];
  const DOK_ART = { alle: "Alle", vertrag: "Angebot & Vertrag", plaene: "Pläne", rechnung: "Rechnungen", protokoll: "Protokolle" };
  const FAEDEN = {
    bauleitung: { name: "Tobias Wendt", rolle: "Bauleitung", kuerzel: "TW" },
    buero: { name: "Büro Muster-Ausbau", rolle: "Rechnungen & Termine", kuerzel: "MA" },
  };
  const startNachrichten = () => ({
    bauleitung: [
      { tag: "Mo" }, { von: "er", text: "Guten Tag! Die Rohinstallation ist abgenommen und dicht – die Fotos sind im Bautagebuch.", zeit: "Mo, 14:12" },
      { von: "ich", text: "Super, danke! Kommt der Fliesenleger wie geplant?", zeit: "Mo, 18:30" },
      { tag: "Heute" }, { von: "er", text: "Ja, am Donnerstag um 7:30 Uhr. Bitte bestätigen Sie den Termin kurz im Portal.", zeit: "08:05", neu: true },
    ],
    buero: [{ tag: "Do" }, { von: "er", text: "Die 2. Abschlagsrechnung finden Sie in Ihren Dokumenten. Zahlbar bis 10.12.", zeit: "Do, 10:40" }],
  });
  S.nachrichten = startNachrichten();
  const ZAHLPLAN = [
    { name: "1. Abschlag", info: "bei Auftragserteilung", betrag: 9600, status: "bezahlt", datum: "bezahlt am 05.11." },
    { name: "2. Abschlag", info: "nach Rohinstallation", betrag: 8400, status: "offen", datum: "fällig am 10.12." },
    { name: "3. Abschlag", info: "nach Fliesenarbeiten", betrag: 9600, status: "geplant", datum: "voraussichtlich Mitte Dez." },
    { name: "Schlussrechnung", info: "nach Abnahme, inkl. Nachträgen", betrag: 10900, status: "geplant", datum: "nach dem 18.12." },
  ];
  const AUFTRAG = 38500, NACHTRAG_FREI_VORHER = 476;

  /* ---------- Zähler im Kopf ---------- */
  const offeneAufgaben = () => [!S.nachtragFrei, !S.terminOk, !S.bezahltGemeldet].filter(Boolean).length;
  const zaehler = () => {
    const ungelesen = S.nachrichten.bauleitung.filter(n => n.neu).length;
    $("[data-zahl-nachrichten]").textContent = ungelesen || ""; $("[data-zahl-nachrichten2]").textContent = ungelesen || "";
    $("[data-zahl-freigaben]").textContent = S.nachtragFrei ? "" : "1"; $("[data-zahl-termine]").textContent = S.terminOk ? "" : "1";
  };
  const nachtragBetrag = () => Math.round(nachtragSumme(NACHTRAEGE[0]) * 119) / 100; // brutto
  const gesamt = () => AUFTRAG + NACHTRAG_FREI_VORHER + (S.nachtragFrei ? nachtragBetrag() : 0);
  const bezahlt = () => 9600;
  const gemeldet = () => S.bezahltGemeldet ? 8400 : 0;

  /* ---------- Bausteine ---------- */
  const foto = (f, i) => `<button type="button" class="foto" data-foto="${ALLE_FOTOS.findIndex(x => x.bild === f[0])}" aria-label="Foto ansehen: ${esc(f[1])}"><img src="bilder/${f[0]}.webp" alt="${esc(f[1])}" loading="lazy"><span>${esc(f[1])}<small>${esc(f[2])}</small></span></button>`;
  const ring = q => { const U = 2 * Math.PI * 64; return `<div class="ring"><svg viewBox="0 0 160 160" role="img" aria-label="${q} Prozent fertig"><circle cx="80" cy="80" r="64" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="12"/><g transform="rotate(-90 80 80)"><circle cx="80" cy="80" r="64" fill="none" stroke="#e3c99d" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(U * q / 100).toFixed(1)} ${U.toFixed(1)}"/></g><text x="80" y="86" text-anchor="middle" class="ring__zahl">${q} %</text><text x="80" y="108" text-anchor="middle" class="ring__text">fertig</text></svg></div>`; };
  const aufgaben = () => {
    const a = [];
    a.push(S.nachtragFrei ? `<div class="aufgabe aufgabe--erledigt"><i>${ICO.haken}</i><div><b>Nachtrag Nr. 1 freigegeben</b><small>${euro(nachtragBetrag())} · Material ist bestellt</small></div></div>`
      : `<div class="aufgabe"><i>${ICO.stift}</i><div><b>Nachtrag freigeben</b><small>Nischenbeleuchtung · ${euro(nachtragBetrag())}</small></div><a class="knopf knopf--klein knopf--messing" href="#/freigaben" data-aufgabe="nachtrag">Ansehen</a></div>`);
    a.push(S.terminOk ? `<div class="aufgabe aufgabe--erledigt"><i>${ICO.haken}</i><div><b>Termin bestätigt</b><small>Do, 3. Dez. · 7:30 Uhr Fliesenleger</small></div></div>`
      : `<div class="aufgabe"><i>${ICO.kalender}</i><div><b>Termin bestätigen</b><small>Do, 3. Dez. · 7:30 Uhr Fliesenleger</small></div><button type="button" class="knopf knopf--klein" data-termin-ok>Bestätigen</button></div>`);
    a.push(S.bezahltGemeldet ? `<div class="aufgabe aufgabe--erledigt"><i>${ICO.haken}</i><div><b>Zahlung gemeldet</b><small>2. Abschlag · ${euro(8400)}</small></div></div>`
      : `<div class="aufgabe"><i>${ICO.euro}</i><div><b>2. Abschlag zahlen</b><small>${euro(8400)} · fällig am 10.12.</small></div><a class="knopf knopf--klein knopf--rand" href="#/zahlungen">Details</a></div>`);
    return a.join("");
  };

  /* ---------- Seiten ---------- */
  const seite = $("#seite");
  const SEITEN = {
    uebersicht() {
      const q = fortschritt();
      return `<section class="innen">
        <div class="buehne"><img src="bilder/ziel-bad.webp" alt="So wird Ihr neues Bad">
          <div class="buehne__inhalt"><div><small>Guten Tag, Familie Muster</small><h1>Ihr Bad ist zu <em data-prozent>${q} %</em> fertig.</h1>
            <p>Phase ${S.phase + 1} von 6: <b>${PHASEN[S.phase][0]}</b>. Wir liegen im Plan – Fertigstellung voraussichtlich am Freitag, 18. Dezember.</p>
            <span class="buehne__ziel">${ICO.bild} Im Bild: So wird Ihr neues Bad (Entwurf)</span></div>${ring(q)}</div>
          <ol class="phasen">${PHASEN.map(([n, d], i) => `<li class="${i < S.phase ? "fertig" : i === S.phase ? "jetzt" : ""}" style="${i === S.phase ? `--q:${S.phaseAnteil * 100}%` : ""}"><b>${n}</b><small>${i < S.phase ? "erledigt" : i === S.phase ? `läuft · ${Math.round(S.phaseAnteil * 100)} %` : d}</small></li>`).join("")}</ol></div>
        <div class="raster3">
          <div class="karte"><div class="karte__kopf"><h2>Wartet auf Sie</h2><small data-offen>${offeneAufgaben() ? `${offeneAufgaben()} offen` : "alles erledigt"}</small></div><div data-aufgaben>${aufgaben()}</div></div>
          <div class="karte"><div class="karte__kopf"><h2>Nächster Termin</h2><a href="#/termine">Alle Termine</a></div>
            <div class="termin-gross"><div class="datum"><small>Dez.</small><b>3</b><span>Donnerstag</span></div><div><h3>Fliesenleger kommt</h3><p>7:30 – ca. 16:00 Uhr · Bad, Dusche</p></div></div>
            <div data-termin-box>${S.terminOk ? '<div class="bestaetigt">✓ Von Ihnen bestätigt</div>' : '<button type="button" class="knopf" style="margin-top:16px;width:100%" data-termin-ok>Termin bestätigen</button>'}</div></div>
          <div class="karte"><div class="karte__kopf"><h2>Ihr Bauleiter</h2></div>
            <div class="person"><span class="person__bild">TW</span><div><b>Tobias Wendt</b><small>Bauleitung · antwortet meist in 1 Std.</small></div></div>
            <div class="person__knoepfe"><a class="knopf knopf--rand knopf--klein" href="#/nachrichten">Nachricht</a><button type="button" class="knopf knopf--rand knopf--klein" data-meldung="In der echten Anwendung startet hier der Anruf.">Anrufen</button></div></div>
        </div>
        <div class="karte" style="margin-top:20px"><div class="karte__kopf"><h2>Neu im Bautagebuch</h2><a href="#/bautagebuch">Ganzes Bautagebuch →</a></div><div class="fotoreihe">${TAGEBUCH[0].fotos.map(foto).join("")}</div></div>
        <div class="raster2">
          <div class="karte"><div class="karte__kopf"><h2>Kosten im Blick</h2><a href="#/zahlungen">Zahlungsplan</a></div>${kostenHTML()}</div>
          <div class="karte"><div class="karte__kopf"><h2>So wird es</h2><small>Entwürfe</small></div><div class="zielbilder"><button type="button" class="foto" data-bild-gross="ziel-bad" aria-label="Entwurf Bad ansehen"><img src="bilder/ziel-bad.webp" alt="Entwurf Bad" loading="lazy"><span>Neues Bad<small>Entwurf · Holz &amp; Naturstein</small></span></button><button type="button" class="foto" data-bild-gross="dach-alt" aria-label="Entwurf Dachgeschoss ansehen"><img src="bilder/dach-alt.webp" alt="Entwurf Dachgeschoss" loading="lazy"><span>Dachgeschoss<small>Gästezimmer · Holzdecke</small></span></button></div></div>
        </div></section>`;
    },
    bautagebuch() {
      return `<section class="innen"><div class="seitenkopf"><div><h1>Bautagebuch</h1><p>Jeden Tag Fotos und eine kurze Notiz von Ihrem Bauleiter – Sie verpassen nichts.</p></div><span class="etikett etikett--grau">${ALLE_FOTOS.length} Fotos</span></div>
        <div class="tagebuch">${TAGEBUCH.map(t => `<div class="tag"><div class="tag__kopf"><h2>${t.datum}</h2><span class="etikett etikett--grau">${t.phase}</span></div>
          <div class="tag__notiz"><i>TW</i><div><small>Tobias Wendt, Bauleitung</small>${esc(t.notiz)}</div></div>
          <div class="fotoreihe">${t.fotos.map(foto).join("")}</div></div>`).join("")}</div></section>`;
    },
    freigaben() {
      const n = NACHTRAEGE[0], netto = nachtragSumme(n), mwst = Math.round(netto * 19) / 100;
      return `<section class="innen"><div class="seitenkopf"><div><h1>Freigaben</h1><p>Zusätzliche Leistungen geben Sie hier mit Ihrer Unterschrift frei – ohne Papier und ohne Termin.</p></div></div>
        <div class="freigaben"><div class="nachtragliste">
            <button type="button" class="nachtrag-zeile an"><b>Nachtrag Nr. 1</b><em>${euro(netto + mwst)}</em><small>${esc(n.titel)} · ${n.datum}</small><span class="etikett ${S.nachtragFrei ? "etikett--ok" : "etikett--offen"}">${S.nachtragFrei ? "Freigegeben" : "Wartet auf Sie"}</span></button>
            <button type="button" class="nachtrag-zeile" data-meldung="Diese Freigabe ist bereits erledigt."><b>Nachtrag Nr. 0</b><em>${euro(NACHTRAEGE[1].betrag)}</em><small>${esc(NACHTRAEGE[1].titel)} · ${NACHTRAEGE[1].datum}</small><span class="etikett etikett--ok">Freigegeben</span></button>
          </div>
          <div class="karte nachtrag"><div class="nachtrag__kopf"><div><h2>Nachtrag Nr. 1: ${esc(n.titel)}</h2><p>Bauvorhaben Musterweg 12 · ${n.datum}</p></div><span class="etikett ${S.nachtragFrei ? "etikett--ok" : "etikett--offen"}" data-n-status>${S.nachtragFrei ? "✓ Freigegeben" : "Wartet auf Ihre Freigabe"}</span></div>
            <div class="nachtrag__grund"><img src="bilder/${n.bild}.webp" alt="Beispiel einer beleuchteten Duschnische"><div><small>Warum dieser Nachtrag?</small><p>${esc(n.grund)}</p></div></div>
            <div class="tabelle-huelle"><table class="posten"><thead><tr><th>Leistung</th><th>Menge</th><th>Betrag</th></tr></thead><tbody>${n.posten.map(p => `<tr><td>${esc(p[0])}</td><td>${p[1]} Stk.</td><td>${euro(p[1] * p[2])}</td></tr>`).join("")}</tbody>
              <tfoot><tr><td colspan="2">Summe netto</td><td>${euro(netto)}</td></tr><tr><td colspan="2">zzgl. 19 % MwSt.</td><td>${euro(mwst)}</td></tr><tr><td colspan="2">Gesamt</td><td>${euro(netto + mwst)}</td></tr></tfoot></table></div>
            ${S.nachtragFrei ? erfolgHTML() : `<div class="unterschrift"><div class="unterschrift__feld" data-unterschrift><canvas data-canvas></canvas><span>Hier mit Finger oder Maus unterschreiben</span></div>
              <div class="unterschrift__leiste"><label class="haken"><input type="checkbox" data-gelesen>Ich habe die Leistungen gelesen und beauftrage diesen Nachtrag verbindlich.</label><span style="display:flex;gap:8px"><button type="button" class="knopf knopf--rand knopf--klein" data-loeschen>Löschen</button><button type="button" class="knopf knopf--messing" data-freigeben disabled>Verbindlich freigeben</button></span></div></div>`}
          </div></div></section>`;
    },
    dokumente() {
      const l = DOKS.filter(d => S.dokFilter === "alle" || d.art === S.dokFilter);
      return `<section class="innen"><div class="seitenkopf"><div><h1>Dokumente</h1><p>Angebote, Pläne, Rechnungen und Protokolle – immer aktuell an einem Ort.</p></div></div>
        <div class="filterleiste">${Object.entries(DOK_ART).map(([k, n]) => `<button type="button" class="chip${S.dokFilter === k ? " an" : ""}" data-dokfilter="${k}">${n}</button>`).join("")}</div>
        <div class="dokliste">${(S.nachtragFrei && (S.dokFilter === "alle" || S.dokFilter === "vertrag") ? [{ art: "vertrag", name: "Nachtrag Nr. 1 – unterschrieben", info: "Nischenbeleuchtung · " + euro(nachtragBetrag()), datum: "heute", typ: "PDF", groesse: "142 KB", etikett: ["ok", "Neu"] }] : []).concat(l).map(d => `<button type="button" class="dok" data-dok="${esc(d.name)}"><i>${d.typ}</i><div><b>${esc(d.name)}</b><small>${esc(d.info)} · ${d.datum} · ${d.groesse}</small></div>${d.etikett ? `<span class="etikett etikett--${d.etikett[0]}">${d.etikett[1]}</span>` : "<span></span>"}<span class="dok__pfeil" aria-hidden="true">›</span></button>`).join("")}</div></section>`;
    },
    nachrichten() {
      S.nachrichten.bauleitung.forEach(n => { n.neu = false; }); setTimeout(zaehler, 0);
      const f = FAEDEN[S.faden];
      return `<section class="innen"><div class="seitenkopf"><div><h1>Nachrichten</h1><p>Fragen mit Foto statt Telefon-Pingpong – alles bleibt im Projekt dokumentiert.</p></div></div>
        <div class="chat"><div class="chat__liste">${Object.entries(FAEDEN).map(([k, x]) => { const letzte = S.nachrichten[k].filter(n => n.text).slice(-1)[0]; return `<button type="button" class="faden${S.faden === k ? " an" : ""}" data-faden="${k}"><i>${x.kuerzel}</i><div><b>${x.name}</b><small>${esc(letzte ? letzte.text : "")}</small></div></button>`; }).join("")}</div>
          <div class="chat__verlauf"><div class="chat__kopf"><span class="person__bild" style="width:42px;height:42px;font-size:15px;border-radius:13px">${f.kuerzel}</span><div><b>${f.name}</b><small>● ${f.rolle}</small></div></div>
            <div class="blasen" data-blasen>${blasenHTML()}</div>
            <div class="anhang-vorschau" data-anhang-vorschau ${S.anhang ? "" : "hidden"}>${S.anhang ? `<img src="bilder/${S.anhang}.webp" alt="">Foto angehängt<button type="button" class="knopf knopf--rand knopf--klein" style="margin-left:auto" data-anhang-weg>Entfernen</button>` : ""}</div>
            <div class="chat__eingabe"><button type="button" class="anhang${S.anhang ? " an" : ""}" data-anhang aria-label="Foto anhängen">${ICO.kamera}</button><input type="text" data-chat-text placeholder="Nachricht an ${f.name} …" aria-label="Nachricht"><button type="button" class="knopf" data-senden>Senden</button></div></div></div></section>`;
    },
    termine() {
      const tage = 31, start = 1; // Dezember 2026 beginnt an einem Dienstag
      const mark = { 3: "termin", 7: "termin", 18: "abnahme" };
      return `<section class="innen"><div class="seitenkopf"><div><h1>Termine</h1><p>Wann wer kommt – und Sie bestätigen mit einem Klick.</p></div></div>
        <div class="termine"><div>
          ${[["3", "Do", "Fliesenleger kommt", "7:30 – ca. 16:00 Uhr · Bad, Dusche", "fliesen"], ["7", "Mo", "Elektro-Endmontage", "9:00 – 12:00 Uhr · Dachgeschoss", "elektro"], ["18", "Fr", "Abnahme mit Bauleitung", "14:00 Uhr · gesamte Baustelle", "abnahme"]].map(([d, w, t, z, id]) => `<div class="karte terminkarte"><div class="datum"><small>Dez.</small><b>${d}</b><span>${w}</span></div><div><h3>${t}</h3><p>${z}</p></div>
            <div class="terminkarte__knoepfe">${id === "fliesen" ? (S.terminOk ? '<span class="etikett etikett--ok">✓ Bestätigt</span>' : '<button type="button" class="knopf knopf--klein knopf--rand" data-meldung="Ein Alternativtermin wird an die Bauleitung geschickt.">Anderer Termin</button><button type="button" class="knopf knopf--klein" data-termin-ok>Bestätigen</button>') : '<span class="etikett etikett--grau">Vorgemerkt</span>'}</div></div>`).join("")}
          </div>
          <div class="karte"><div class="karte__kopf"><h2>Dezember</h2><small>2026</small></div><div class="monat">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(t => `<small>${t}</small>`).join("")}${Array.from({ length: start }, () => '<span class="leer"></span>').join("")}${Array.from({ length: tage }, (_, i) => `<span class="${mark[i + 1] || ""}">${i + 1}</span>`).join("")}</div>
            <div class="legende" style="margin-top:14px"><span><i style="background:var(--messing-hell);box-shadow:inset 0 0 0 1px var(--messing)"></i>Handwerker vor Ort</span><span><i style="background:var(--gruen-hell);box-shadow:inset 0 0 0 1px var(--gruen)"></i>Abnahme</span></div></div></div></section>`;
    },
    zahlungen() {
      const g = gesamt();
      return `<section class="innen"><div class="seitenkopf"><div><h1>Zahlungen</h1><p>Was bezahlt ist, was als Nächstes kommt – ohne Überraschungen.</p></div></div>
        <div class="zahlkacheln"><div class="karte zahlkachel"><small>Gesamtsumme</small><b data-z-gesamt>${euro(g, 0)}</b><span>Auftrag ${euro(AUFTRAG, 0)} + Nachträge ${euro(g - AUFTRAG, 0)}</span></div>
          <div class="karte zahlkachel"><small>Bezahlt</small><b>${euro(bezahlt() + gemeldet(), 0)}</b><span>${Math.round((bezahlt() + gemeldet()) / g * 100)} % der Gesamtsumme${S.bezahltGemeldet ? " · inkl. gemeldet" : ""}</span></div>
          <div class="karte zahlkachel"><small>Als Nächstes</small><b>${S.bezahltGemeldet ? euro(9600, 0) : euro(8400, 0)}</b><span>${S.bezahltGemeldet ? "3. Abschlag · Mitte Dezember" : "2. Abschlag · fällig am 10.12."}</span></div></div>
        <div class="karte"><div class="karte__kopf"><h2>Zahlungsplan</h2><small>alle Beträge brutto</small></div>${kostenBalken()}
          <div class="tabelle-huelle" style="margin-top:12px"><table class="plan"><thead><tr><th>Rate</th><th>Wann</th><th class="betrag">Betrag</th><th>Status</th><th></th></tr></thead><tbody>${ZAHLPLAN.map((z, i) => { const st = i === 1 && S.bezahltGemeldet ? "gemeldet" : z.status, betrag = i === 3 ? z.betrag + (g - AUFTRAG) : z.betrag;
            return `<tr><td><b>${z.name}</b><small>${z.info}</small></td><td>${i === 1 && S.bezahltGemeldet ? "gemeldet heute" : z.datum}</td><td class="betrag">${euro(betrag)}</td><td>${st === "bezahlt" ? '<span class="etikett etikett--ok">✓ Bezahlt</span>' : st === "gemeldet" ? '<span class="etikett etikett--ok">Gemeldet</span>' : st === "offen" ? '<span class="etikett etikett--offen">Offen</span>' : '<span class="etikett etikett--grau">Geplant</span>'}</td>
              <td class="plan__aktion">${st === "offen" ? '<button type="button" class="knopf knopf--klein knopf--messing" data-bezahlt>Als bezahlt melden</button>' : ""}</td></tr>`; }).join("")}</tbody></table></div></div></section>`;
    },
  };
  const kostenBalken = () => { const g = gesamt(), b = bezahlt() / g * 100, m = gemeldet() / g * 100;
    return `<div class="balken" role="img" aria-label="${Math.round(b + m)} Prozent bezahlt"><i class="b-bezahlt" style="width:${b}%"></i><i class="b-gemeldet" style="width:${m}%"></i></div><div class="legende"><span><i style="background:var(--gruen)"></i>Bezahlt ${euro(bezahlt(), 0)}</span>${m ? `<span><i style="background:#8fbfa6"></i>Gemeldet ${euro(gemeldet(), 0)}</span>` : ""}<span><i style="background:var(--stein2)"></i>Offen ${euro(g - bezahlt() - gemeldet(), 0)}</span></div>`; };
  const kostenHTML = () => { const g = gesamt();
    return `<div class="kosten__zeile"><span>Auftragssumme</span><b>${euro(AUFTRAG)}</b></div><div class="kosten__zeile"><span>Nachträge (freigegeben)</span><b>${euro(g - AUFTRAG)}</b></div><div class="kosten__zeile kosten__zeile--summe"><span>Gesamt</span><b>${euro(g)}</b></div>${kostenBalken()}`; };
  const erfolgHTML = () => `<div class="erfolg"><i>${ICO.haken}</i><div><b>Freigegeben – vielen Dank!</b>Unterschrieben von Familie Muster, heute um ${S.freigabeZeit || jetzt()} Uhr. Das Material ist bestellt, die PDF mit Ihrer Unterschrift liegt in den Dokumenten.${S.unterschriftBild ? `<br><img src="${S.unterschriftBild}" alt="Ihre Unterschrift">` : ""}</div></div>`;
  const blasenHTML = () => S.nachrichten[S.faden].map(n => n.tag ? `<span class="tag-trenner">${n.tag}</span>` : `<div class="blase blase--${n.von}">${n.bild ? `<img src="bilder/${n.bild}.webp" alt="">` : ""}${esc(n.text)}<small>${n.zeit}</small></div>`).join("");

  /* ---------- Lichtbild ---------- */
  const leuchte = $("#leuchte"); let fotoNr = 0;
  const lichtbild = i => { fotoNr = (i + ALLE_FOTOS.length) % ALLE_FOTOS.length; const f = ALLE_FOTOS[fotoNr];
    leuchte.innerHTML = `<button type="button" class="leuchte__zurueck" data-l-weiter="-1" aria-label="Vorheriges Foto">‹</button><figure><img src="bilder/${f.bild}.webp" alt="${esc(f.titel)}"><figcaption>${esc(f.titel)}<small>${f.datum} · ${esc(f.text)} · Foto ${fotoNr + 1} von ${ALLE_FOTOS.length}</small></figcaption></figure><button type="button" class="leuchte__vor" data-l-weiter="1" aria-label="Nächstes Foto">›</button><button type="button" class="leuchte__zu" data-l-zu aria-label="Schließen">✕</button>`;
    leuchte.hidden = false; };
  const bildGross = b => { leuchte.innerHTML = `<span></span><figure><img src="bilder/${b}.webp" alt=""><figcaption>Entwurf<small>So soll es nach der Fertigstellung aussehen</small></figcaption></figure><span></span><button type="button" class="leuchte__zu" data-l-zu aria-label="Schließen">✕</button>`; leuchte.hidden = false; };
  leuchte.addEventListener("click", e => { const w = e.target.closest("[data-l-weiter]"); if (w) { lichtbild(fotoNr + +w.dataset.lWeiter); return; } if (e.target.closest("[data-l-zu]") || e.target === leuchte) leuchte.hidden = true; });
  document.addEventListener("keydown", e => { if (leuchte.hidden) return; if (e.key === "Escape") leuchte.hidden = true; if (e.key === "ArrowRight" && leuchte.querySelector("[data-l-weiter]")) lichtbild(fotoNr + 1); if (e.key === "ArrowLeft" && leuchte.querySelector("[data-l-weiter]")) lichtbild(fotoNr - 1); });

  /* ---------- Unterschrift ---------- */
  let zeichnet = false, hatStriche = false, ctx = null;
  const unterschriftVorbereiten = () => {
    const c = $("[data-canvas]"); if (!c) return; hatStriche = false;
    const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; c.width = r.width * d; c.height = r.height * d;
    ctx = c.getContext("2d"); ctx.scale(d, d); ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1f2a33";
    const pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.addEventListener("pointerdown", e => { zeichnet = true; c.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); });
    c.addEventListener("pointermove", e => { if (!zeichnet) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); hatStriche = true; pruefeFreigabe(); });
    c.addEventListener("pointerup", () => { zeichnet = false; });
  };
  const pruefeFreigabe = () => { const k = $("[data-freigeben]"); if (k) k.disabled = !(hatStriche && $("[data-gelesen]")?.checked); };
  // Für die Vorführung: Unterschrift sichtbar zeichnen
  const zeichneUnterschrift = async () => {
    const c = $("[data-canvas]"); if (!c || !ctx) return; const r = c.getBoundingClientRect(), w = r.width, h = r.height;
    const pfad = []; for (let t = 0; t <= 1; t += 0.012) { const x = w * (0.12 + 0.62 * t), y = h * (0.58 + 0.16 * Math.sin(t * 15) * (1 - t * .4) - 0.12 * Math.sin(t * 4)); pfad.push([x, y]); }
    ctx.beginPath(); ctx.moveTo(...pfad[0]);
    for (const [x, y] of pfad) { if (vorfuehrung.stopp) throw 0; ctx.lineTo(x, y); ctx.stroke(); if (cursorAn) cursor.style.transform = `translate(${r.left + x - 4}px, ${r.top + y - 2}px)`; await warte(ruhig ? 0 : 14); }
    ctx.beginPath(); ctx.moveTo(w * .7, h * .42); ctx.lineTo(w * .82, h * .72); ctx.stroke();
    hatStriche = true; pruefeFreigabe();
  };

  /* ---------- Klicks ---------- */
  document.addEventListener("click", e => {
    let t;
    if ((t = e.target.closest("[data-foto]"))) { lichtbild(+t.dataset.foto); return; }
    if ((t = e.target.closest("[data-bild-gross]"))) { bildGross(t.dataset.bildGross); return; }
    if ((t = e.target.closest("[data-meldung]"))) { meldung(ICO.info, t.dataset.meldung); return; }
    if (e.target.closest("[data-termin-ok]")) { S.terminOk = true; zeichnen(); zaehler(); meldung(ICO.haken, "Termin bestätigt", "Tobias Wendt und der Fliesenleger wissen Bescheid."); hinweis("Ein Klick statt drei Anrufe", "Der Bauherr bestätigt den Termin im Portal – Ihr Team sieht es sofort und plant sicher."); return; }
    if (e.target.closest("[data-loeschen]")) { unterschriftVorbereiten(); pruefeFreigabe(); return; }
    if (e.target.closest("[data-freigeben]")) { S.unterschriftBild = $("[data-canvas]").toDataURL(); S.freigabeZeit = jetzt(); S.nachtragFrei = true; zeichnen(); zaehler(); meldung(ICO.haken, "Nachtrag freigegeben", "Die Bauleitung bestellt das Material."); hinweis("Freigabe in Minuten statt Tagen", "Unterschrift, Zeitstempel und PDF – rechtssicher dokumentiert. Kein Ausdrucken, kein Hinterhertelefonieren."); return; }
    if ((t = e.target.closest("[data-dokfilter]"))) { S.dokFilter = t.dataset.dokfilter; zeichnen(); return; }
    if ((t = e.target.closest("[data-dok]"))) { dokVorschau(t.dataset.dok); return; }
    if ((t = e.target.closest("[data-faden]"))) { S.faden = t.dataset.faden; zeichnen(); return; }
    if (e.target.closest("[data-anhang]")) { S.anhang = S.anhang ? "" : "nische"; zeichnenChatEingabe(); return; }
    if (e.target.closest("[data-anhang-weg]")) { S.anhang = ""; zeichnenChatEingabe(); return; }
    if (e.target.closest("[data-senden]")) { senden(); return; }
    if (e.target.closest("[data-bezahlt]")) { S.bezahltGemeldet = true; zeichnen(); meldung(ICO.euro, "Zahlung gemeldet", "Das Büro gleicht den Eingang ab und bestätigt ihn."); hinweis("Zahlungen ohne Rückfragen", "Der Bauherr sieht jederzeit, was bezahlt ist und was kommt – und meldet Zahlungen selbst."); return; }
    if (e.target.closest("[data-vorschau-zu]") || e.target.classList.contains("vorschau")) { $(".vorschau")?.remove(); }
  });
  document.addEventListener("change", e => { if (e.target.matches("[data-gelesen]")) pruefeFreigabe(); });
  document.addEventListener("keydown", e => { if (e.target.matches("[data-chat-text]") && e.key === "Enter") senden(); });
  const zeichnenChatEingabe = () => { const v = $("[data-anhang-vorschau]"); if (!v) return; v.hidden = !S.anhang; v.innerHTML = S.anhang ? `<img src="bilder/${S.anhang}.webp" alt="">Foto angehängt<button type="button" class="knopf knopf--rand knopf--klein" style="margin-left:auto" data-anhang-weg>Entfernen</button>` : ""; $("[data-anhang]").classList.toggle("an", !!S.anhang); };
  const senden = async () => {
    const f = $("[data-chat-text]"); if (!f) return; const text = f.value.trim(); if (!text && !S.anhang) return;
    const liste = S.nachrichten[S.faden]; liste.push({ von: "ich", text: text || "Foto", bild: S.anhang, zeit: jetzt() });
    const mitFoto = !!S.anhang; S.anhang = ""; f.value = ""; zeichnenChatEingabe();
    const b = $("[data-blasen]"); b.innerHTML = blasenHTML() + '<div class="blase blase--er tippt" data-tippt><i></i><i></i><i></i></div>'; b.scrollTop = b.scrollHeight;
    await warte(ruhig ? 300 : 1900);
    liste.push({ von: "er", text: S.faden === "bauleitung" ? (mitFoto ? "Ja, genau so – die Nische sitzt oben links. Ich zeige es Ihnen am Donnerstag vor Ort." : "Danke für Ihre Nachricht! Ich kümmere mich darum und melde mich heute noch.") : "Danke, wir haben Ihre Nachricht erhalten.", zeit: jetzt() });
    const b2 = $("[data-blasen]"); if (b2) { b2.innerHTML = blasenHTML(); b2.scrollTop = b2.scrollHeight; }
    hinweis("Antwort im Portal statt im privaten Chat", "Fragen mit Foto, Antworten der Bauleitung – alles bleibt beim Projekt und ist für das ganze Team nachvollziehbar.");
  };
  const dokVorschau = name => {
    const d = DOKS.find(x => x.name === name) || { name, info: "", datum: "heute" };
    const v = document.createElement("div"); v.className = "vorschau"; v.setAttribute("role", "dialog"); v.setAttribute("aria-label", "Dokument");
    v.innerHTML = `<div class="vorschau__blatt"><button type="button" class="vorschau__zu" data-vorschau-zu aria-label="Schließen">✕</button><small style="color:var(--grau)">Muster-Ausbau Reeder · Musterstraße 1 · 12345 Musterstadt</small><h3>${esc(d.name)}</h3><p style="color:var(--grau)">${esc(d.info)} · Stand ${d.datum}</p>${d.bild ? `<img src="bilder/${d.bild}.webp" alt="Plan">` : `<div style="margin-top:20px;display:grid;gap:10px">${["Leistung", "Material", "Arbeitszeit", "Summe"].map((z, i) => `<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--linie)"><span>${z}</span><b>${i === 3 ? esc(d.info.split("·")[0] || "") : "…"}</b></div>`).join("")}</div>`}<p style="margin-top:18px;font-size:13px;color:var(--grau)">Vorschau in der Demo – im echten Portal öffnet sich hier die PDF.</p></div>`;
    document.body.append(v);
  };

  /* ---------- Meldung & „Reeder erklärt“ ---------- */
  let toastT = 0;
  const meldung = (icon, titel, text = "") => { const t = $("#toast"); t.innerHTML = `<i>${icon}</i><div><b>${esc(titel)}</b>${text ? `<small>${esc(text)}</small>` : ""}</div>`; t.hidden = false; t.style.animation = "none"; void t.offsetWidth; t.style.animation = ""; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 4200); };
  const box = $("#erklaert"); let hinweisT = 0;
  const hinweis = (titel, text, schritt, extra = "") => {
    if (vorfuehrung.laeuft && !schritt) return;
    clearTimeout(hinweisT);
    box.innerHTML = `<div class="erklaert__kopf"><i>R</i>Reeder erklärt${schritt ? `<span>${schritt[0]} / ${schritt[1]}</span>` : ""}<button type="button" class="erklaert__zu" data-erkl-zu aria-label="Schließen">✕</button></div><h4>${esc(titel)}</h4><p>${esc(text)}</p>${extra}${schritt ? `<div class="erklaert__balken"><i style="width:${schritt[0] / schritt[1] * 100}%"></i></div>` : ""}`;
    box.hidden = false; box.style.animation = "none"; void box.offsetWidth; box.style.animation = "";
    if (!schritt && !extra) hinweisT = setTimeout(() => { box.hidden = true; }, 7000);
  };
  box.addEventListener("click", e => { if (e.target.closest("[data-erkl-zu]")) { if (vorfuehrung.laeuft) vorfuehrung.stopp = true; box.hidden = true; } if (e.target.closest("[data-erkl-start]")) starteVorfuehrung(); });

  /* ---------- Router ---------- */
  const route = () => (location.hash.replace(/^#\/?/, "").split("?")[0] || "uebersicht");
  const zeichnen = () => {
    const r = SEITEN[route()] ? route() : "uebersicht";
    seite.innerHTML = SEITEN[r]();
    $$("[data-reiter]").forEach(a => a.classList.toggle("an", a.dataset.reiter === r));
    if (r === "freigaben") unterschriftVorbereiten();
    if (r === "nachrichten") { const b = $("[data-blasen]"); if (b) b.scrollTop = b.scrollHeight; }
    const titel = { uebersicht: "Mein Bauvorhaben", bautagebuch: "Bautagebuch", freigaben: "Freigaben", dokumente: "Dokumente", nachrichten: "Nachrichten", termine: "Termine", zahlungen: "Zahlungen" };
    document.title = `${titel[r]} – Bauherren-Portal | Beispiel von Reeder`;
  };
  addEventListener("hashchange", () => { zeichnen(); scrollTo({ top: 0, behavior: "instant" }); });
  addEventListener("resize", () => { if (route() === "freigaben" && !S.nachtragFrei && !hatStriche) unterschriftVorbereiten(); });

  /* ---------- Vorführung ---------- */
  const cursor = $("#cursor"), vorfuehrung = { laeuft: false, stopp: false }, SCHRITTE = 8; let cursorAn = false;
  // Mauszeiger der Vorführung: erst zielen, wenn das Ziel ruhig steht (weiches Scrollen, Animationen), und vor dem Klick nachfassen
  const ruhigStehen = async el => { let a = el.getBoundingClientRect(); for (let i = 0; i < 15; i++) { await warte(80); const b = el.getBoundingClientRect(); if (Math.abs(a.top - b.top) < .5 && Math.abs(a.left - b.left) < .5) return; a = b; } };
  const zeigeAuf = () => { const [x, y] = cursor._ziel(); cursor._pos = [x, y]; cursor.style.transform = `translate(${x}px, ${y}px)`; };
  const angekommen = async () => { for (let i = 0; i < 40; i++) { const m = new DOMMatrix(getComputedStyle(cursor).transform), [x, y] = cursor._pos; if (Math.abs(m.e - x) < 1.5 && Math.abs(m.f - y) < 1.5) return; await warte(50); } };
  const nachfassen = async () => { if (!cursor._ziel) return; for (let n = 0; n < 4; n++) { const [x, y] = cursor._ziel(), [px, py] = cursor._pos || [x, y]; if (Math.abs(x - px) > 2 || Math.abs(y - py) > 2) zeigeAuf(); await angekommen(); const [x2, y2] = cursor._ziel(); if (Math.abs(x2 - cursor._pos[0]) <= 2 && Math.abs(y2 - cursor._pos[1]) <= 2) return; } };
  const hin = async sel => {
    if (vorfuehrung.stopp) throw 0;
    const el = typeof sel === "string" ? $(sel) : sel; if (!el) throw 0;
    const r0 = el.getBoundingClientRect();
    if (r0.top < 140 || r0.bottom > innerHeight - 40) { scrollTo({ top: Math.max(0, scrollY + r0.top - innerHeight * 0.4), behavior: ruhig ? "instant" : "smooth" }); await warte(ruhig ? 60 : 650); }
    await ruhigStehen(el); cursor._ziel = () => { const r = (el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el).getBoundingClientRect(); return [r.left + Math.min(r.width / 2, 70) - 4, r.top + r.height / 2 - 2]; }; zeigeAuf(); await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); await nachfassen(); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); const frisch = el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el; frisch.click(); await warte(500); };
  const tippe = async (sel, text) => { const el = await hin(sel); el.focus({ preventScroll: true }); for (const z of text) { if (vorfuehrung.stopp) throw 0; el.value += z; await warte(ruhig ? 0 : 50); } };
  const geheZu = async h => { location.hash = h; await warte(600); };
  const zuruecksetzen = () => { Object.assign(S, { terminOk: false, nachtragFrei: false, bezahltGemeldet: false, faden: "bauleitung", anhang: "", dokFilter: "alle", unterschriftBild: "", freigabeZeit: "" }); S.nachrichten = startNachrichten(); leuchte.hidden = true; $(".vorschau")?.remove(); };
  const ablauf = async () => {
    zuruecksetzen(); await geheZu("#/"); zeichnen(); zaehler(); scrollTo({ top: 0, behavior: "instant" });
    hinweis("Das Portal Ihres Bauherrn", "Familie Muster sieht jederzeit, wie weit ihr Bad ist – mit Fortschritt, Phasen und dem Zielbild.", [1, SCHRITTE]); await warte(3400);
    hinweis("Bautagebuch mit Fotos", "Jeden Tag ein paar Fotos und eine Notiz der Bauleitung. Das spart unzählige Nachfragen.", [2, SCHRITTE]);
    await klick('[data-reiter="bautagebuch"]'); await warte(500); await klick(".tagebuch .foto"); await warte(1700); await klick("[data-l-weiter='1']"); await warte(1400); await klick("[data-l-zu]");
    hinweis("Termine mit einem Klick bestätigen", "Statt drei Anrufen: ein Klick – und Ihr Team weiß, dass der Zugang frei ist.", [3, SCHRITTE]);
    await klick('[data-reiter="uebersicht"]'); await warte(400); await klick("[data-aufgaben] [data-termin-ok]"); await warte(1200);
    hinweis("Nachtrag freigeben – mit Unterschrift", "Positionen, Begründung mit Foto und Summe: Der Bauherr versteht, was er beauftragt, und unterschreibt direkt.", [4, SCHRITTE]);
    await klick('[data-aufgabe="nachtrag"]'); await warte(800); await hin("[data-unterschrift]"); await zeichneUnterschrift(); await warte(400);
    await klick("[data-gelesen]"); await klick("[data-freigeben]"); await warte(400);
    hinweis("Rechtssicher dokumentiert", "Unterschrift, Zeitstempel und PDF liegen beim Projekt – das Material kann sofort bestellt werden.", [5, SCHRITTE]); await warte(2800);
    hinweis("Frage mit Foto statt Anruf", "Der Bauherr fragt direkt die Bauleitung – die Antwort kommt ins Portal und bleibt dokumentiert.", [6, SCHRITTE]);
    await klick('[data-reiter="nachrichten"]'); await klick("[data-anhang]"); await tippe("[data-chat-text]", "Sitzt die Nische so wie auf dem Foto?"); await klick("[data-senden]"); await warte(ruhig ? 500 : 2600);
    hinweis("Zahlungen im Blick", "Was ist bezahlt, was kommt als Nächstes? Der Bauherr meldet Zahlungen selbst – Ihr Büro spart Rückfragen.", [7, SCHRITTE]);
    await klick('[data-reiter="zahlungen"]'); await klick("[data-bezahlt]"); await warte(1800);
    await klick('[data-reiter="uebersicht"]');
    hinweis("Jetzt Sie", "Klicken Sie sich durch: Bautagebuch, Freigabe, Dokumente, Nachrichten. Alles bleibt in Ihrem Browser.", [8, SCHRITTE]); await warte(5000);
  };
  const vfKnopf = $("[data-vorfuehrung]");
  const starteVorfuehrung = async () => {
    if (vorfuehrung.laeuft) { vorfuehrung.stopp = true; return; }
    vorfuehrung.laeuft = true; vorfuehrung.stopp = false; vfKnopf.classList.add("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung anhalten"; vfKnopf.querySelector("i").textContent = "■";
    cursor.hidden = false; cursorAn = true; cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`;
    try { await ablauf(); } catch {}
    vorfuehrung.laeuft = false; cursor.hidden = true; cursorAn = false; vfKnopf.classList.remove("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung abspielen"; vfKnopf.querySelector("i").textContent = "▶"; box.hidden = true;
  };
  vfKnopf.addEventListener("click", starteVorfuehrung);

  /* ---------- Start ---------- */
  if (!location.hash) history.replaceState(null, "", "#/");
  zeichnen(); zaehler();
  setTimeout(() => hinweis("Das sieht Ihr Bauherr", "Ein eigenes Portal für jedes Bauvorhaben: Fortschritt, Fotos, Freigaben, Dokumente und Nachrichten an einem Ort.", null, '<button type="button" class="knopf knopf--messing knopf--klein" data-erkl-start>▶ Vorführung starten</button>'), 700);
})();
