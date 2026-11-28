// Muster-Haustechnik – Auftragsverwaltung (Beispiel): Übersicht, Aufträge als Kanban, Einsatzplan, Auftrag mit
// Live-Meldungen vom Monteur, Rechnung auf Knopfdruck. Alles bleibt im Browser.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const euro = (ct, d = 2) => (ct / 100).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d }) + " €";
  const zahl = (v, d = 2) => v.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ---------- Datum ---------- */
  const heute = new Date(); while (heute.getDay() === 0 || heute.getDay() === 6) heute.setDate(heute.getDate() - 1);
  const montag = new Date(heute); montag.setDate(heute.getDate() - (heute.getDay() + 6) % 7);
  const TAGE = Array.from({ length: 5 }, (_, i) => { const d = new Date(montag); d.setDate(montag.getDate() + i); return d; });
  const heuteIdx = (heute.getDay() + 6) % 7;
  const datum = d => d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const KW = (() => { const d = new Date(Date.UTC(heute.getFullYear(), heute.getMonth(), heute.getDate())); const t = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - t); const j = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return Math.ceil(((d - j) / 864e5 + 1) / 7); })();
  const MONAT = heute.toLocaleDateString("de-DE", { month: "long" });

  /* ---------- Stammdaten (fiktiv) ---------- */
  const MONTEURE = { kai: { name: "Kai Brandt", rolle: "Sanitär · Heizung", farbe: "#2f6fd0" }, jana: { name: "Jana Roth", rolle: "Heizung · Kundendienst", farbe: "#6e56c9" }, timo: { name: "Timo Wendt", rolle: "Elektro", farbe: "#b27712" }, aylin: { name: "Aylin Demir", rolle: "Sanitär", farbe: "#c2412d" } };
  const mtr = id => `<span class="mtr" style="background:${MONTEURE[id].farbe}" title="${MONTEURE[id].name}">${MONTEURE[id].name.split(" ").map(x => x[0]).join("")}</span>`;
  const STUFEN = [["anfrage", "Anfrage", "#98a1aa"], ["angebot", "Angebot", "#2f6fd0"], ["beauftragt", "Beauftragt", "#6e56c9"], ["arbeit", "In Arbeit", "#b27712"], ["fertig", "Fertig", "#16b36b"], ["abgerechnet", "Abgerechnet", "#39434d"]];
  const A = (nr, stufe, kunde, titel, betrag, wer, termin) => ({ nr, stufe, kunde, titel, betrag, wer, termin });
  const startAuftraege = () => [
    A("A-2493", "anfrage", "Hausverwaltung Muster", "Warmwasser fällt aus, 3. OG", 0, "", "Rückruf heute"), A("A-2492", "anfrage", "Familie Becker", "Gästebad modernisieren", 0, "", "Besichtigung Do"),
    A("A-2490", "angebot", "Muster-Bäckerei", "Fettabscheider warten", 64000, "", "Angebot seit 3 Tagen"), A("A-2489", "angebot", "Herr Seidel", "Wärmepumpe Beratung", 1840000, "", "Angebot seit gestern"), A("A-2486", "angebot", "Café Muster", "Spülmaschine anschließen", 38000, "", "Angebot heute"),
    A("A-2487", "beauftragt", "Familie Krüger", "Heizkörper Wohnzimmer tauschen", 129000, "jana", "Di nächste Woche"), A("A-2484", "beauftragt", "Familie Schulz", "Elektro-Unterverteilung", 238000, "timo", "Fr"),
    A("A-2481", "arbeit", "Familie Winter", "Heizkörpertausch Bad + Thermostate", 73230, "kai", "heute vor Ort"), A("A-2479", "arbeit", "Muster-Bäckerei", "Wasseranschluss Backstube", 92000, "aylin", "heute"),
    A("A-2475", "fertig", "Herr Hartmann", "Thermostate EG", 41200, "jana", "gestern fertig"),
    A("A-2470", "abgerechnet", "Familie Schulz", "Wartung Gastherme", 18900, "kai", "RE-2026-0415"), A("A-2466", "abgerechnet", "Café Muster", "Leckage Küche", 46300, "aylin", "RE-2026-0413"),
  ];
  let AUFTRAEGE = startAuftraege();
  const auftrag = nr => AUFTRAEGE.find(a => a.nr === nr);
  // Positionen des Hauptauftrags in Cent
  const POSTEN = [["Badheizkörper 600 × 1.200 mm, weiß", 1, "Stk.", 38900], ["Thermostatkopf mit Voreinstellung", 3, "Stk.", 2450], ["Pressfitting-Set 15 mm, Kupfer", 1, "Set", 4680], ["Kleinmaterial (Dichtungen, Halter)", 1, "pausch.", 1800]];
  const STUNDENSATZ = 6800, ANFAHRT = 3500;
  const S = { ansicht: "uebersicht", auftrag: "A-2481", live: 0, stunden: 0, fotos: [], material: 0, unterschrift: false, rechnung: null, gesendet: false, feed: [], wochen: [984000, 1121000, 895000, 642000] };
  const startFeed = () => [
    { i: "uhr", t: "<b>Kai Brandt</b> ist bei Familie Winter angekommen", w: "08:12" },
    { i: "euro", t: "Zahlung eingegangen: <b>RE-2026-0415</b> · 189,00 €", w: "07:55" },
    { i: "haken", t: "<b>Jana Roth</b> hat A-2475 fertig gemeldet", w: "gestern" },
  ];
  S.feed = startFeed();
  const LIVE = [
    { i: "uhr", text: "Arbeitszeit gestartet", detail: "Kai Brandt · A-2481 · 08:15 Uhr", f: () => { S.stunden = 0.25; } },
    { i: "foto", text: "Foto hochgeladen: Alter Heizkörper demontiert", detail: "A-2481 · Familie Winter", f: () => S.fotos.push(["rohre", "Alter Heizkörper demontiert"]) },
    { i: "material", text: "Material erfasst", detail: "Badheizkörper, 3 Thermostatköpfe, Fittings", f: () => { S.material = 4; } },
    { i: "foto", text: "Foto hochgeladen: Neuer Heizkörper montiert", detail: "A-2481 · Familie Winter", f: () => { S.fotos.push(["heizkoerper", "Neuer Heizkörper montiert"]); S.fotos.push(["thermostat", "Thermostat eingestellt"]); } },
    { i: "stift", text: "Kundin hat unterschrieben", detail: "Sabine Winter · Arbeiten abgenommen", f: () => { S.unterschrift = true; S.stunden = 2.5; } },
    { i: "haken", text: "Auftrag fertig gemeldet", detail: "A-2481 · 2,50 Std. · bereit zur Abrechnung", f: () => { auftrag("A-2481").stufe = "fertig"; auftrag("A-2481").termin = "heute fertig"; } },
  ];

  /* ---------- Symbole ---------- */
  const I = {
    uhr: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>', euro: '<svg viewBox="0 0 24 24"><path d="M17 6.8A6.8 6.8 0 1 0 17 17.2"/><path d="M4.5 10.5h8.5M4.5 13.5h8.5"/></svg>',
    haken: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', foto: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    material: '<svg viewBox="0 0 24 24"><path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/></svg>', stift: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    senden: '<svg viewBox="0 0 24 24"><path d="M4 12 20 4l-6 16-3-7z"/></svg>',
  };

  /* ---------- Berechnung ---------- */
  const material = () => POSTEN.slice(0, S.material ? POSTEN.length : 0);
  const rechnung = () => {
    const pos = [...POSTEN.map(p => ({ text: p[0], menge: p[1], einheit: p[2], ep: p[3], gp: p[1] * p[3] })), { text: "Arbeitszeit Monteur (Kai Brandt)", menge: 2.5, einheit: "Std.", ep: STUNDENSATZ, gp: Math.round(2.5 * STUNDENSATZ) }, { text: "Anfahrtspauschale", menge: 1, einheit: "pausch.", ep: ANFAHRT, gp: ANFAHRT }];
    const netto = pos.reduce((s, p) => s + p.gp, 0), mwst = Math.round(netto * 0.19), lohn = Math.round(2.5 * STUNDENSATZ) + ANFAHRT;
    return { pos, netto, mwst, brutto: netto + mwst, lohn, lohnMwst: Math.round(lohn * 1.19) };
  };
  const umsatzMonat = () => S.wochen.reduce((a, b) => a + b, 0);
  const offen = () => AUFTRAEGE.filter(a => a.stufe === "angebot").reduce((s, a) => s + a.betrag, 0);
  const offeneRechnungen = () => 987420 + (S.gesendet ? rechnung().brutto : 0);
  const spark = (w, f) => { const max = Math.max(...w), min = Math.min(...w), B = 200, H = 34, x = i => i / (w.length - 1) * B, y = v => H - 3 - (v - min) / ((max - min) || 1) * (H - 8);
    const d = w.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
    return `<svg viewBox="0 0 ${B} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d} L${B} ${H} L0 ${H}Z" fill="${f}" opacity=".1"/><path d="${d}" fill="none" stroke="${f}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`; };
  const wochenDiagramm = () => {
    const W = 560, H = 230, L = 46, R = 12, O = 26, U = 194, max = 1300000, n = S.wochen.length, slot = (W - L - R) / n, bw = 64;
    return `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto" role="img" aria-label="Umsatz je Woche">${[0, 500000, 1000000].map(v => { const y = U - v / max * (U - O); return `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#eef0f3"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" class="d-achse">${v / 100000}k</text>`; }).join("")}
      ${S.wochen.map((v, i) => { const h = v / max * (U - O), x = L + i * slot + (slot - bw) / 2, akt = i === n - 1; return `<rect x="${x.toFixed(1)}" y="${(U - h).toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="8" fill="${akt ? "#16b36b" : "#232a31"}"/><text x="${(x + bw / 2).toFixed(1)}" y="${(U - h - 9).toFixed(1)}" text-anchor="middle" class="d-wert">${euro(v, 0)}</text><text x="${(x + bw / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle" class="d-achse">KW ${KW - (n - 1 - i)}${akt ? " · laufend" : ""}</text>`; }).join("")}</svg>`;
  };

  /* ---------- Ansichten ---------- */
  const seite = $("#seite");
  const karte = a => { const live = a.nr === "A-2481" && a.stufe === "arbeit" && S.live > 0;
    return `<button type="button" class="ak${live ? " ak--live" : ""}${a.neu ? " ak--neu" : ""}" data-auftrag="${a.nr}"><span class="ak__oben"><span class="nr">${a.nr}</span>${a.wer ? mtr(a.wer) : ""}</span><span><b>${esc(a.titel)}</b><small>${esc(a.kunde)}</small></span>
      <span class="ak__unten">${live ? '<span class="ak__live"><i></i>Monteur vor Ort</span>' : `<small>${esc(a.termin)}</small>`}<span class="ak__betrag">${a.betrag ? euro(a.betrag, 0) : "–"}</span></span></button>`; };
  const ANSICHT = {
    uebersicht() {
      const anzahl = s => AUFTRAEGE.filter(a => a.stufe === s).length, gesamt = AUFTRAEGE.length;
      return `<div class="titel"><div><small>${heute.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })} · KW ${KW}</small><h1>Guten Tag, Frau Reeder</h1><p>4 Monteure im Einsatz · ${anzahl("fertig")} ${anzahl("fertig") === 1 ? "Auftrag wartet" : "Aufträge warten"} auf die Rechnung.</p></div><div class="knoepfe"><a class="knopf knopf--rand" href="#/einsatzplan">Einsatzplan</a><a class="knopf" href="#/auftraege">Aufträge öffnen</a></div></div>
        <div class="kz-reihe"><div class="karte kz"><small>Umsatz ${MONAT}</small><b data-kz="umsatz">${euro(umsatzMonat(), 0)}</b><span>netto, abgerechnet</span>${spark([2.8, 3.1, 2.9, 3.3, 3.4, 3.6, umsatzMonat() / 1e6], "#16b36b")}</div>
          <div class="karte kz"><small>Offene Angebote</small><b>${euro(offen(), 0)}</b><span>${anzahl("angebot")} Angebote</span>${spark([1.6, 2.2, 1.9, 2.4, 2.1, 2.3, offen() / 1e6], "#2f6fd0")}</div>
          <div class="karte kz"><small>Laufende Aufträge</small><b>${anzahl("beauftragt") + anzahl("arbeit")}</b><span>${anzahl("arbeit")} gerade in Arbeit</span>${spark([5, 6, 4, 6, 5, 4, anzahl("beauftragt") + anzahl("arbeit")], "#b27712")}</div>
          <div class="karte kz"><small>Offene Rechnungen</small><b data-kz="re">${euro(offeneRechnungen())}</b><span>${S.gesendet ? 7 : 6} Rechnungen</span>${spark([7.2, 8.9, 8.1, 10.4, 9.3, 9.9, offeneRechnungen() / 1e5], "#6e56c9")}</div></div>
        <div class="uebersicht"><div class="spalte">
            <div class="karte"><div class="karte__kopf"><h2>Umsatz ${MONAT} je Woche</h2><small>netto · abgerechnete Aufträge</small></div>${wochenDiagramm()}
              <div style="display:flex;gap:22px;flex-wrap:wrap;margin-top:6px;font-size:13px;color:var(--grau)"><span>Summe <b class="mono" style="color:var(--tinte)">${euro(umsatzMonat())}</b></span><span>Ø je Woche <b class="mono" style="color:var(--tinte)">${euro(Math.round(umsatzMonat() / 4))}</b></span></div></div>
            <div class="karte"><div class="karte__kopf"><h2>Auftragspipeline</h2><small>${gesamt} Vorgänge</small></div><div class="pipeline">${STUFEN.map(([k, , f]) => `<i style="width:${anzahl(k) / gesamt * 100}%;background:${f}"></i>`).join("")}</div>
              <div class="pipeline-legende">${STUFEN.map(([k, n, f]) => `<span><i style="background:${f}"></i>${n}<b>${anzahl(k)}</b></span>`).join("")}</div></div></div>
          <div class="spalte"><div class="karte"><div class="karte__kopf"><h2>Live von den Baustellen</h2><small style="color:var(--signal-dunkel);font-weight:600">● live</small></div><div class="feed" data-feed>${feedHTML()}</div></div>
            <div class="karte"><div class="karte__kopf"><h2>Heute im Einsatz</h2></div><div class="team">${Object.entries(MONTEURE).map(([id, m]) => { const st = id === "kai" ? (auftrag("A-2481").stufe === "arbeit" ? ["e-signal", "vor Ort · Winter"] : ["e-grau", "unterwegs · Becker 14:00"]) : id === "aylin" ? ["e-signal", "vor Ort · Bäckerei"] : id === "jana" ? ["e-blau", "unterwegs · Krüger"] : ["e-grau", "Werkstatt"]; return `<div class="team__zeile">${mtr(id)}<div><b>${m.name}</b><small>${m.rolle}</small></div><span class="etikett ${st[0]}">${st[1]}</span></div>`; }).join("")}</div></div></div></div>`;
    },
    auftraege() {
      return `<div class="titel"><div><small>Aufträge</small><h1>Vom Anruf bis zur Rechnung</h1><p>Jeder Auftrag an einem Platz – mit Live-Stand vom Monteur.</p></div><div class="knoepfe"><button type="button" class="knopf knopf--signal" data-meldung="In der echten Software öffnet sich hier die Erfassung.">＋ Neue Anfrage</button></div></div>
        <div class="kanban">${STUFEN.map(([k, n, f]) => { const l = AUFTRAEGE.filter(a => a.stufe === k); return `<section class="spalte-k" aria-label="${n}"><div class="spalte-k__kopf"><b><i style="background:${f}"></i>${n}</b><small>${l.length} · ${euro(l.reduce((s, a) => s + a.betrag, 0), 0)}</small></div>${l.map(karte).join("")}</section>`; }).join("")}</div>`;
    },
    einsatzplan() {
      const E = { kai: [["Wartung Gastherme", "Schulz"], ["Thermenwartung", "Lange"], ["Wasserhahn Küche", "Becker"], ["Notdienst", "Rufbereitschaft"], ["Thermostate", "Müller"]], jana: [["Kundendienst", "Hartmann"], ["Thermostate EG", "Hartmann"], ["Heizkörper", "Krüger"], ["Wartung", "Muster-Bäckerei"], ["Beratung", "Seidel"]], timo: [["Unterverteilung", "Schulz"], ["Werkstatt", "Material"], ["Elektro-Check", "Café Muster"], ["Unterverteilung", "Schulz"], ["Zählerschrank", "Hausverwaltung"]], aylin: [["Leckage", "Café Muster"], ["Backstube", "Muster-Bäckerei"], ["Backstube", "Muster-Bäckerei"], ["Gästebad", "Becker"], ["Spülmaschine", "Café Muster"]] };
      // Die laufenden Einsätze stehen immer am heutigen Tag
      E.kai[heuteIdx] = ["Heizkörpertausch", "Winter", true]; E.aylin[heuteIdx] = ["Backstube", "Muster-Bäckerei", true];
      return `<div class="titel"><div><small>Einsatzplan · KW ${KW}</small><h1>Wer ist wann wo?</h1><p>Die Woche aller Monteure – der Live-Stand kommt direkt von der Baustelle.</p></div></div>
        <div class="karte"><div class="plan"><div></div>${TAGE.map((d, i) => `<div class="plan__kopf${i === heuteIdx ? " heute" : ""}">${d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" })}${i === heuteIdx ? " · heute" : ""}</div>`).join("")}
          ${Object.entries(MONTEURE).map(([id, m]) => `<div class="plan__mtr">${mtr(id)}<div><b>${m.name}</b><small>${m.rolle}</small></div></div>${E[id].map(([t, k, live], i) => { const fertig = i < heuteIdx || (i === heuteIdx && id === "kai" && auftrag("A-2481").stufe !== "arbeit"); return `<div class="plan__zelle${i === heuteIdx ? " heute" : ""}"><div class="einsatz${i === heuteIdx && live && !fertig ? " einsatz--live" : ""}${fertig ? " einsatz--fertig" : ""}" style="border-left-color:${m.farbe}"><b>${t}</b><small>${k}${i === heuteIdx && live && !fertig ? " · vor Ort" : ""}</small></div></div>`; }).join("")}`).join("")}</div></div>`;
    },
    auftrag() {
      const a = auftrag(S.auftrag), haupt = a.nr === "A-2481", idx = STUFEN.findIndex(s => s[0] === a.stufe), mat = haupt ? material() : [];
      const arbeitszeit = haupt ? S.stunden : 0;
      return `<div class="titel"><div><small><a href="#/auftraege" style="color:var(--grau2)">← Aufträge</a> · <span class="nr">${a.nr}</span></small><h1>${esc(a.titel)}</h1><p>${esc(a.kunde)} · ${haupt ? "Lindenweg 12, 12345 Musterstadt" : "Musterstadt"}</p></div>
          <div class="knoepfe">${a.stufe === "fertig" ? '<button type="button" class="knopf knopf--signal" data-rechnung-erstellen>Rechnung erstellen</button>' : a.stufe === "abgerechnet" ? '<a class="knopf knopf--rand" href="#/rechnungen">Zur Rechnung</a>' : '<button type="button" class="knopf knopf--rand" data-meldung="Der Auftrag ist noch nicht fertig gemeldet.">Rechnung erstellen</button>'}</div></div>
        <ol class="stufen">${STUFEN.map(([k, n], i) => `<li class="${i < idx ? "fertig" : i === idx ? "jetzt" : ""}">${n}</li>`).join("")}</ol>
        <div class="auftrag"><div class="spalte">
            <div class="karte"><div class="karte__kopf"><h2>Material & Leistungen</h2><small>${haupt ? (S.material ? "vom Monteur erfasst" : "wird vor Ort erfasst") : "aus dem Angebot"}</small></div>
              <div class="tabelle-huelle"><table class="tabelle"><thead><tr><th>Position</th><th>Menge</th><th class="r">Betrag</th></tr></thead><tbody>
                ${haupt ? (mat.length ? mat.map(p => `<tr class="neu"><td>${esc(p[0])}</td><td>${zahl(p[1], 0)} ${p[2]}</td><td class="r">${euro(p[1] * p[3])}</td></tr>`).join("") : '<tr><td colspan="3" style="color:var(--grau2)">Noch kein Material erfasst.</td></tr>') : `<tr><td>Leistungen laut Angebot</td><td>1 pausch.</td><td class="r">${euro(a.betrag)}</td></tr>`}
                ${haupt && arbeitszeit ? `<tr><td>Arbeitszeit Kai Brandt</td><td>${zahl(arbeitszeit)} Std.</td><td class="r">${euro(Math.round(arbeitszeit * STUNDENSATZ))}</td></tr>` : ""}</tbody></table></div></div>
            <div class="karte"><div class="karte__kopf"><h2>Fotos von der Baustelle</h2><small>${haupt ? S.fotos.length : 0} Fotos</small></div><div class="fotos" data-fotos>${haupt ? S.fotos.map(([b, t], i) => `<figure class="${i === S.fotos.length - 1 ? "neu" : ""}"><img src="bilder/${b}.webp" alt="${esc(t)}"><figcaption>${esc(t)}</figcaption></figure>`).join("") : ""}${(haupt ? S.fotos.length : 0) < 4 ? '<div class="leer">Fotos kommen direkt aus der Monteur-App</div>' : ""}</div></div></div>
          <div class="spalte"><div class="karte"><div class="karte__kopf"><h2>Einsatz</h2>${haupt && a.stufe === "arbeit" && S.live ? '<span class="ak__live"><i></i>live</span>' : ""}</div>
              <div class="info"><div><span>Monteur</span><b>${a.wer ? MONTEURE[a.wer].name : "–"}</b></div><div><span>Termin</span><b>${esc(a.termin)}</b></div><div><span>Arbeitszeit</span><b class="mono">${zahl(arbeitszeit)} Std.</b></div><div><span>Auftragswert</span><b class="mono">${a.betrag ? euro(a.betrag) : "–"}</b></div></div></div>
            <div class="karte"><div class="karte__kopf"><h2>Abnahme</h2></div>${haupt && S.unterschrift ? `<div class="unterschrift" style="border-style:solid;border-color:var(--signal-hell);background:var(--signal-hell)"><svg viewBox="0 0 200 60"><path d="M10 40c15-25 25-28 30-10s10 15 22-8 20-12 24 8 14-5 22-14 16 8 22 6 20-12 40-10"/></svg></div><p style="margin-top:8px;font-size:13px;color:var(--grau)">Sabine Winter · heute, Arbeiten ohne Mängel abgenommen</p>` : '<div class="unterschrift">Unterschrift der Kundin folgt per App</div>'}</div></div></div>`;
    },
    rechnung() {
      const r = rechnung();
      return `<div class="titel"><div><small><a href="#/auftrag" style="color:var(--grau2)">← Auftrag A-2481</a> · Rechnung</small><h1>Rechnung RE-2026-0418</h1><p>Aus dem Auftrag erstellt – Positionen, Stunden und Fotos sind übernommen.</p></div>
          <div class="knoepfe"><button type="button" class="knopf knopf--rand" data-meldung="PDF wird in der echten Software heruntergeladen.">PDF</button>${S.gesendet ? '<span class="etikett e-signal" style="height:40px;padding:0 16px">✓ Versendet</span>' : `<button type="button" class="knopf knopf--signal" data-senden>${I.senden.replace("<svg", '<svg width="16" height="16"')} Rechnung senden</button>`}</div></div>
        <div class="papier">${S.gesendet ? '<div class="stempel">VERSENDET</div>' : ""}
          <div class="papier__kopf"><div class="papier__firma"><span class="marke__zeichen" style="width:44px;height:44px"><svg viewBox="0 0 24 24" style="width:24px;height:24px;fill:none;stroke:#fff;stroke-width:1.8"><path d="M14.5 5.5a4 4 0 0 0-5.3 5.3L4 16v4h4l5.2-5.2a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/></svg></span><div><b>Muster-Haustechnik Reeder</b><small>Sanitär · Heizung · Elektro</small></div></div>
            <div class="papier__absender">Gewerbering 5 · 12345 Musterstadt<br>Tel. 01234 567890<br>rechnung@beispiel.de</div></div>
          <div class="papier__mitte"><p>Sabine und Jörg Winter<br>Lindenweg 12<br>12345 Musterstadt</p><div class="papier__daten"><span>Rechnungs-Nr.</span><b>RE-2026-0418</b><span>Datum</span><b>${datum(heute)}</b><span>Leistungsdatum</span><b>${datum(heute)}</b><span>Auftrag</span><b>A-2481</b></div></div>
          <h2>Rechnung</h2><p style="color:var(--grau)">Heizkörpertausch Bad und Thermostate – vielen Dank für Ihren Auftrag!</p>
          <div class="tabelle-huelle"><table class="tabelle tabelle--karten"><thead><tr><th>Pos.</th><th>Bezeichnung</th><th class="r">Menge</th><th class="r">Einzelpreis</th><th class="r">Gesamt</th></tr></thead><tbody>${r.pos.map((p, i) => `<tr><td class="mono k0">${i + 1}</td><td class="k1">${esc(p.text)}</td><td class="r k3">${zahl(p.menge, p.menge % 1 ? 2 : 0)} ${p.einheit}<span class="nur-handy"> × ${euro(p.ep)}</span></td><td class="r k0">${euro(p.ep)}</td><td class="r k2">${euro(p.gp)}</td></tr>`).join("")}</tbody></table></div>
          <div class="summen"><div><span>Summe netto</span><b>${euro(r.netto)}</b></div><div><span>zzgl. 19 % MwSt.</span><b>${euro(r.mwst)}</b></div><div class="gesamt"><span>Rechnungsbetrag</span><b>${euro(r.brutto)}</b></div></div>
          <div class="papier__fuss">Zahlbar innerhalb von 14 Tagen ohne Abzug. Enthaltene Arbeits- und Fahrtkosten nach § 35a EStG: ${euro(r.lohn)} netto (${euro(r.lohnMwst)} brutto).<br>Muster-Bank · IBAN DE00 0000 0000 0000 0000 00 · Beispielrechnung, nicht gültig.</div></div>`;
    },
    rechnungen() {
      const l = [...(S.gesendet ? [["RE-2026-0418", "Familie Winter", rechnung().brutto, "versendet heute", "e-blau", "offen"]] : []), ["RE-2026-0417", "Herr Seidel", 152320, "fällig in 9 Tagen", "e-gelb", "offen"], ["RE-2026-0416", "Muster-Bäckerei", 309400, "fällig in 4 Tagen", "e-gelb", "offen"], ["RE-2026-0415", "Familie Schulz", 18900, "bezahlt heute", "e-signal", "bezahlt"], ["RE-2026-0414", "Familie Krüger", 211800, "überfällig 3 Tage", "e-rot", "Mahnung"], ["RE-2026-0413", "Café Muster", 46300, "bezahlt", "e-signal", "bezahlt"]];
      return `<div class="titel"><div><small>Rechnungen</small><h1>Rechnungen</h1><p>${euro(offeneRechnungen())} offen · Zahlungseingänge werden automatisch abgeglichen.</p></div></div>
        <div class="karte"><div class="tabelle-huelle"><table class="tabelle tabelle--karten"><thead><tr><th>Nummer</th><th>Kunde</th><th class="r">Betrag</th><th>Fällig</th><th>Status</th></tr></thead><tbody>${l.map(([nr, k, b, f, e, st]) => `<tr class="${nr === "RE-2026-0418" ? "klickbar neu" : ""}" ${nr === "RE-2026-0418" ? 'data-zur-rechnung' : ""}><td class="nr k3" style="white-space:nowrap">${nr}<span class="nur-handy"> · ${f}</span></td><td class="k1">${esc(k)}</td><td class="r k2">${euro(b)}</td><td class="k0">${f}</td><td class="k4"><span class="etikett ${e}">${st}</span></td></tr>`).join("")}</tbody></table></div></div>`;
    },
  };
  const feedHTML = () => S.feed.slice(0, 6).map(f => `<div class="feed__punkt${f.neu ? " neu" : ""}"><i>${I[f.i]}</i><div>${f.t}<small>${f.w}</small></div></div>`).join("");

  /* ---------- Navigation ---------- */
  const navZeichnen = () => {
    const fertig = AUFTRAEGE.filter(a => a.stufe === "fertig").length;
    $("[data-nav]").innerHTML = [["uebersicht", "Übersicht"], ["auftraege", "Aufträge", fertig], ["einsatzplan", "Einsatzplan"], ["rechnungen", "Rechnungen"]].map(([k, n, z]) => `<a href="#/${k}" class="${S.ansicht === k || (k === "auftraege" && S.ansicht === "auftrag") || (k === "rechnungen" && S.ansicht === "rechnung") ? "an" : ""}" data-navlink="${k}">${n}${z ? `<b class="signal" title="${z} fertig zur Abrechnung">${z}</b>` : ""}</a>`).join("");
  };

  /* ---------- Live-Meldungen vom Monteur ---------- */
  const meldung = (icon, titel, text = "") => {
    const z = $("[data-toasts]"), t = document.createElement("div"); t.className = "toast";
    t.innerHTML = `<i>${I[icon] || I.haken}</i><div><b>${esc(titel)}</b>${text ? `<small>${esc(text)}</small>` : ""}</div>`;
    z.prepend(t); while (z.children.length > (innerWidth <= 640 ? 1 : 3)) z.lastChild.remove();
    setTimeout(() => { t.classList.add("raus"); setTimeout(() => t.remove(), 400); }, 4600);
  };
  const liveSchritt = () => {
    if (S.live >= LIVE.length) return false;
    const e = LIVE[S.live]; S.live++; e.f();
    S.feed.forEach(f => { f.neu = false; }); S.feed.unshift({ i: e.i, t: `<b>Kai Brandt</b> · ${esc(e.text)}`, w: "gerade eben", neu: true });
    meldung(e.i, e.text, e.detail); zeichnen(false);
    return true;
  };
  let liveT = 0;
  const liveAutomatisch = () => { clearTimeout(liveT); liveT = setTimeout(function weiter() { if (vorfuehrung.laeuft) return; if (liveSchritt()) liveT = setTimeout(weiter, 7000); }, 8000); };

  /* ---------- Klicks ---------- */
  document.addEventListener("click", e => {
    let t;
    if ((t = e.target.closest("[data-auftrag]"))) { S.auftrag = t.dataset.auftrag; location.hash = "#/auftrag"; if (S.ansicht === "auftrag") zeichnen(); return; }
    if ((t = e.target.closest("[data-meldung]"))) { meldung("haken", t.dataset.meldung); return; }
    if (e.target.closest("[data-rechnung-erstellen]")) { S.rechnung = "RE-2026-0418"; location.hash = "#/rechnung"; hinweis("Rechnung am selben Tag", "Positionen, Stunden und Material kommen aus dem Auftrag – Netto, 19 % MwSt. und Brutto sind sofort korrekt berechnet."); return; }
    if (e.target.closest("[data-senden]")) {
      S.gesendet = true; const a = auftrag("A-2481"); a.stufe = "abgerechnet"; a.termin = "RE-2026-0418"; a.neu = true; S.wochen[3] += rechnung().netto;
      S.feed.forEach(f => { f.neu = false; }); S.feed.unshift({ i: "senden", t: `Rechnung <b>RE-2026-0418</b> an Familie Winter gesendet · ${euro(rechnung().brutto)}`, w: "gerade eben", neu: true });
      zeichnen(false); meldung("senden", "Rechnung versendet", `RE-2026-0418 · ${euro(rechnung().brutto)} per E-Mail an Familie Winter`);
      hinweis("Geld kommt früher rein", "Der Auftrag wandert nach „Abgerechnet“, Umsatz und offene Posten sind sofort aktuell."); return;
    }
    if (e.target.closest("[data-zur-rechnung]")) { location.hash = "#/rechnung"; return; }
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
  box.addEventListener("click", e => { if (e.target.closest("[data-erkl-zu]")) { if (vorfuehrung.laeuft) vorfuehrung.stopp = true; box.hidden = true; } if (e.target.closest("[data-erkl-start]")) starteVorfuehrung(); });

  /* ---------- Router ---------- */
  const TITEL = { uebersicht: "Übersicht", auftraege: "Aufträge", einsatzplan: "Einsatzplan", auftrag: "Auftrag", rechnung: "Rechnung", rechnungen: "Rechnungen" };
  const zeichnen = (oben = true) => {
    const r = location.hash.replace(/^#\/?/, "") || "uebersicht"; S.ansicht = ANSICHT[r] ? r : "uebersicht";
    const y = scrollY; seite.innerHTML = ANSICHT[S.ansicht](); navZeichnen();
    AUFTRAEGE.forEach(a => { a.neu = false; });
    // Auf schmalen Bildschirmen den Einsatzplan beim heutigen Tag öffnen
    const plan = $(".plan"), heuteZelle = $(".plan__kopf.heute");
    if (plan && heuteZelle && plan.scrollWidth > plan.clientWidth) plan.scrollLeft = heuteZelle.getBoundingClientRect().left - plan.getBoundingClientRect().left - 60;
    if (!oben) scrollTo({ top: y, behavior: "instant" });
    document.title = `${TITEL[S.ansicht]} – Muster-Haustechnik Auftragsverwaltung | Beispiel von Reeder`;
  };
  addEventListener("hashchange", () => { zeichnen(); scrollTo({ top: 0, behavior: "instant" }); });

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
    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: ruhig ? "instant" : "smooth" });
    const r0 = el.getBoundingClientRect();
    if (r0.top < 110 || r0.bottom > innerHeight - 40) { scrollTo({ top: Math.max(0, scrollY + r0.top - innerHeight * 0.4), behavior: ruhig ? "instant" : "smooth" }); }
    await warte(ruhig ? 60 : 650);
    await ruhigStehen(el); cursor._ziel = () => { const r = (el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el).getBoundingClientRect(); return [r.left + Math.min(r.width / 2, 70) - 4, r.top + Math.min(r.height / 2, 30) - 2]; }; zeigeAuf(); await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); await nachfassen(); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); const frisch = el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el; frisch.click(); await warte(550); };
  const geheZu = async h => { location.hash = h; await warte(600); };
  const zuruecksetzen = () => { clearTimeout(liveT); AUFTRAEGE = startAuftraege(); Object.assign(S, { auftrag: "A-2481", live: 0, stunden: 0, fotos: [], material: 0, unterschrift: false, rechnung: null, gesendet: false, wochen: [984000, 1121000, 895000, 642000] }); S.feed = startFeed(); };
  const live = async (n, pause) => { for (let i = 0; i < n; i++) { if (vorfuehrung.stopp) throw 0; liveSchritt(); await warte(ruhig ? 200 : pause); } };
  const ablauf = async () => {
    zuruecksetzen(); await geheZu("#/uebersicht"); zeichnen(); scrollTo({ top: 0, behavior: "instant" });
    hinweis("Das Büro sieht alles", "Umsatz, offene Angebote, laufende Aufträge und Rechnungen – und live, was draußen passiert.", [1, SCHRITTE]); await warte(3200);
    hinweis("Die Aufträge als Tafel", "Von der Anfrage bis zur Rechnung: Jede Karte zeigt Kunde, Wert und Monteur.", [2, SCHRITTE]);
    await klick('[data-navlink="auftraege"]'); await warte(1600);
    hinweis("Der Monteur ist vor Ort", "Kai Brandt arbeitet bei Familie Winter. Was er in der App erfasst, erscheint sofort hier.", [3, SCHRITTE]);
    await live(1, 1200); await klick('[data-auftrag="A-2481"]'); await warte(700);
    hinweis("Fotos, Material, Stunden – live", "Kein Zettel, kein Nachtelefonieren: Fotos als Nachweis, Material und Arbeitszeit kommen direkt von der Baustelle.", [4, SCHRITTE]);
    await live(3, 2600);
    hinweis("Abnahme mit Unterschrift", "Die Kundin unterschreibt auf dem Handy des Monteurs – der Auftrag ist fertig gemeldet.", [5, SCHRITTE]);
    await live(2, 2400); await warte(600);
    hinweis("Rechnung mit einem Klick", "Alles ist schon erfasst – die Rechnung entsteht in Sekunden, am selben Tag.", [6, SCHRITTE]);
    await klick("[data-rechnung-erstellen]"); await warte(1200); await hin(".summen"); await warte(2200);
    hinweis("Senden – und das Geld kommt früher", "Die Rechnung geht per E-Mail raus, der Auftrag wandert nach „Abgerechnet“.", [7, SCHRITTE]);
    await klick("[data-senden]"); await warte(2000);
    await klick('[data-navlink="uebersicht"]'); await warte(600);
    hinweis("Jetzt Sie", "Klicken Sie sich durch: Aufträge, Einsatzplan, Rechnungen. Alles bleibt in Ihrem Browser.", [8, SCHRITTE]); await warte(5000);
  };
  const vfKnopf = $("[data-vorfuehrung]");
  const starteVorfuehrung = async () => {
    if (vorfuehrung.laeuft) { vorfuehrung.stopp = true; return; }
    vorfuehrung.laeuft = true; vorfuehrung.stopp = false; vfKnopf.classList.add("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung anhalten"; vfKnopf.querySelector("i").textContent = "■";
    cursor.hidden = false; cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`;
    try { await ablauf(); } catch {}
    vorfuehrung.laeuft = false; cursor.hidden = true; vfKnopf.classList.remove("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung abspielen"; vfKnopf.querySelector("i").textContent = "▶"; box.hidden = true;
  };
  vfKnopf.addEventListener("click", starteVorfuehrung);

  /* ---------- Start ---------- */
  if (!location.hash) history.replaceState(null, "", "#/uebersicht");
  zeichnen();
  setTimeout(() => hinweis("Auftragsverwaltung für Handwerksbetriebe", "Vom Angebot bis zur Rechnung, mit Live-Stand vom Monteur. Gleich meldet sich Kai von der Baustelle …", null, '<button type="button" class="knopf knopf--signal knopf--klein" data-erkl-start>▶ Vorführung starten</button>'), 700);
  liveAutomatisch();
})();
