// BusinessCat – Produkt-Demo: Geschäftsidee eingeben, drei Rückfragen der KI, Ideen-Check (Phase 0), Businessplan-Bausteine,
// Gründungs-Checkliste und Finanz-Überschlag mit Diagramm. KI-Antworten sind vorbereitet und erscheinen „getippt“.
// Alles bleibt im Browser – nichts wird gespeichert.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const euro = v => `${Math.round(v).toLocaleString("de-DE")} €`;

  /* ---------- Bildschirm skalieren (393 Punkte breit) ---------- */
  const glas = $(".iphone__glas"), schirm = $("#schirm");
  const passe = () => { const s = glas.clientWidth / 393 || 1; schirm.style.transform = `scale(${s})`; schirm.style.height = `${glas.clientHeight / s}px`; };
  new ResizeObserver(passe).observe(glas); passe();

  /* ---------- Inhalte ---------- */
  const BEISPIEL_IDEE = "Eine mobile Fahrradwerkstatt, die direkt zu Firmen kommt und die Diensträder der Mitarbeitenden vor Ort repariert.";
  const FRAGEN = [
    { t: "Wer bezahlt für Ihr Angebot?", a: ["Unternehmen (B2B)", "Privatkunden", "Beide"] },
    { t: "Wie viele Aufträge trauen Sie sich im ersten Monat zu?", a: ["Unter 20", "20 bis 50", "Mehr als 50"] },
    { t: "Bringen Sie Erfahrung aus der Branche mit?", a: ["Ja, mehrere Jahre", "Ein wenig", "Noch nicht"] },
  ];
  const PHASEN = [["Idee schärfen", "kostenlos"], ["Markt & Zielgruppe", "2,99 €"], ["Geschäftsmodell", "7,99 €"], ["Finanzen & Planung", "14,99 €"], ["Team & Experten", "24,99 €"], ["Investoren & Start", "79,99 €"]];
  const BAUSTEINE = [
    ["Problem & Lösung", "Pendelnde Mitarbeitende verlieren Zeit mit Reparaturen und Wartezeiten. Die mobile Werkstatt repariert direkt auf dem Firmenparkplatz – während der Arbeitszeit."],
    ["Zielgruppe", "Unternehmen ab 50 Beschäftigten mit Dienstrad-Angebot im Umkreis von 30 km. Ansprechpartner: Personalabteilung und Gebäudemanagement."],
    ["Geschäftsmodell", "Monatliche Firmenpauschale für feste Termine plus Preis je Einsatz; Ersatzteile mit Aufschlag."],
    ["Wettbewerb", "Stationäre Werkstätten mit ein bis zwei Wochen Wartezeit, wenige mobile Anbieter – kaum einer mit Fokus auf Firmenkunden."],
    ["Marketing & Vertrieb", "Direkte Ansprache über Dienstrad-Anbieter, Aktionstage auf dem Firmengelände, Empfehlungen zufriedener Firmenkunden."],
    ["Finanzen", null],
  ];
  const CHECKLISTE = [
    ["idee", "Geschäftsidee prüfen", "Phase 0 – der kostenlose Ideen-Check mit KI."],
    ["plan", "Businessplan-Entwurf erstellen", "Die Bausteine sind die Grundlage für Bank und Förderung."],
    ["rechtsform", "Rechtsform wählen", "KI-Tipp: Für einen Start mit wenig Risiko passen oft Einzelunternehmen oder UG (haftungsbeschränkt)."],
    ["gewerbe", "Gewerbe anmelden", "Beim Gewerbeamt Ihrer Stadt – meist auch online möglich."],
    ["steuer", "Fragebogen zur steuerlichen Erfassung", "Über das ELSTER-Portal, innerhalb eines Monats nach dem Start."],
    ["konto", "Geschäftskonto eröffnen", "Trennt Privates und Geschäftliches von Anfang an sauber."],
    ["versicherung", "Betriebshaftpflicht abschließen", "Wichtig, sobald Sie beim Kunden vor Ort arbeiten."],
    ["foerderung", "Förderung prüfen", "Etwa Gründungszuschuss oder Gründerkredit – Experten helfen in Phase 4."],
    ["kunden", "Erste Kunden ansprechen", "Drei Pilotkunden machen jeden Businessplan glaubwürdiger."],
  ];
  const REGLER = [["preis", "Preis je Einsatz", "Durchschnitt inkl. Arbeitszeit", 5, 20, 150, v => `${v} €`], ["start", "Einsätze im 1. Monat", "danach mit Wachstum", 5, 5, 200, v => `${v}`],
    ["wachstum", "Wachstum pro Monat", "mehr Firmenkunden", 1, 0, 20, v => `${v} %`], ["fix", "Fixkosten pro Monat", "Fahrzeug, Versicherung, Lohn", 100, 500, 8000, euro], ["invest", "Startinvestition", "Anhänger, Werkzeug, Erstausstattung", 500, 0, 50000, euro]];
  const MATERIAL = 12; // Material je Einsatz

  /* ---------- Zustand ---------- */
  const neuerZustand = () => ({ reiter: "cockpit", idee: null, eingabe: "", chat: [{ id: 1, art: "ki", text: "Willkommen bei BusinessCat. Beschreiben Sie Ihre Geschäftsidee in ein, zwei Sätzen – ich stelle Ihnen danach drei kurze Fragen." }],
    frage: 0, antworten: [], check: null, bausteine: 0, laeuft: false, erledigt: {}, neuPunkt: null, fin: { preis: 49, start: 40, wachstum: 8, fix: 2100, invest: 9500 } });
  let S = neuerZustand();
  let mid = 1, aktiv = 0;

  /* ---------- Rechnen ---------- */
  const rechne = () => {
    const f = S.fin, monate = []; let kum = -f.invest, min = kum, be = null, umsatz = 0;
    for (let m = 0; m < 12; m++) { const n = Math.round(f.start * Math.pow(1 + f.wachstum / 100, m)), u = n * f.preis, k = f.fix + n * MATERIAL, g = u - k;
      kum += g; min = Math.min(min, kum); umsatz += u; if (be === null && g > 0) be = m + 1; monate.push({ n, u, k, g }); }
    return { monate, be, kapital: Math.ceil(-min / 100) * 100, umsatz };
  };
  const erledigtZahl = () => CHECKLISTE.filter(([id]) => S.erledigt[id]).length;
  const fortschritt = () => Math.round((S.bausteine / 6 * .5 + erledigtZahl() / CHECKLISTE.length * .5) * 100);

  /* ---------- Bausteine ---------- */
  const PANTHER = '<svg viewBox="0 0 145 56" aria-hidden="true"><use href="#panther"/></svg>';
  const LOCKUP = `<span class="bc-lockup">${PANTHER}<span>Business<em>Cat</em></span></span>`;
  const KI = `<span class="bc-ki">${PANTHER}</span>`;
  const STATUS = '<div class="status" aria-hidden="true"><b>9:41</b><span class="status__insel"></span><span class="status__icons"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 16 12"><path d="M8 11.5 1 4.6a10 10 0 0 1 14 0z"/></svg><svg viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="18" height="9" rx="2"/><rect x="24.6" y="4.5" width="1.8" height="4" rx=".9" opacity=".45"/></svg></span></div>';
  const TABS = [
    ["cockpit", "Cockpit", '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'],
    ["coach", "KI-Coach", '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10l-4 3v-3H6a2 2 0 0 1-2-2z"/><path d="M12 7.5l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z"/>'],
    ["plan", "Plan", '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>'],
    ["finanzen", "Finanzen", '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V9M16 16v-6"/>'],
  ];
  const tippText = m => m.anim ? `<p data-tippen="${m.id}"></p>` : `<p>${esc(m.text)}</p>`;
  const ring = (w, gr = 74) => { const r = 30, U = 2 * Math.PI * r; return `<div class="bc-ring" style="width:${gr}px;height:${gr}px"><svg viewBox="0 0 74 74"><circle cx="37" cy="37" r="${r}" fill="none" stroke="rgba(152,168,164,.16)" stroke-width="7"/><g transform="rotate(-90 37 37)"><circle cx="37" cy="37" r="${r}" fill="none" stroke="url(#gold)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(U * w / 100).toFixed(1)} ${U.toFixed(1)}"/></g></svg><span>${w}<small>von 100</small></span></div>`; };

  // Finanz-Diagramm: Umsatz (Balken), Kosten (Linie), Gewinnschwelle markiert
  const diagramm = r => {
    const W = 345, H = 214, x0 = 46, x1 = 337, y0 = 22, y1 = 178, max = Math.max(1000, Math.ceil(Math.max(...r.monate.map(m => Math.max(m.u, m.k))) / 1000) * 1000);
    const slot = (x1 - x0) / 12, bw = slot * .58, y = v => y1 - v / max * (y1 - y0), kurz = v => `${(v / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} T€`;
    const raster = [0, max / 2, max].map(v => `<line x1="${x0}" x2="${x1}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(152,168,164,.14)"/><text x="${x0 - 8}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#98a8a4">${kurz(v)}</text>`).join("");
    const balken = r.monate.map((m, i) => { const x = x0 + i * slot + (slot - bw) / 2, h = y1 - y(m.u), be = r.be === i + 1;
      return `<rect x="${x.toFixed(1)}" y="${y(m.u).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" rx="3" fill="${be ? "#4fd1c5" : "url(#goldBalken)"}" opacity="${r.be && i + 1 > r.be ? 1 : .88}"/>
        <text x="${(x0 + i * slot + slot / 2).toFixed(1)}" y="${y1 + 15}" text-anchor="middle" font-size="10" fill="${be ? "#4fd1c5" : "#98a8a4"}" font-weight="${be ? 700 : 400}">${i + 1}</text>`; }).join("");
    const punkte = r.monate.map((m, i) => [x0 + i * slot + slot / 2, y(m.k)]);
    const linie = `<polyline points="${punkte.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="#EFE8D8" stroke-width="2" stroke-linejoin="round" stroke-dasharray="4 3"/>${punkte.map(([px, py]) => `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.6" fill="#EFE8D8"/>`).join("")}`;
    let marke = "";
    if (r.be) { const i = r.be - 1, cx = x0 + i * slot + slot / 2, top = Math.min(y(r.monate[i].u), y(r.monate[i].k)), tx = Math.min(Math.max(cx, x0 + 44), x1 - 44);
      marke = `<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${(top - 4).toFixed(1)}" y2="${Math.max(y0 - 2, top - 16).toFixed(1)}" stroke="#4fd1c5" stroke-width="1.5"/><text x="${tx.toFixed(1)}" y="${Math.max(y0 - 6, top - 20).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#4fd1c5">Gewinnschwelle · Monat ${r.be}</text>`; }
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Umsatz und Kosten der ersten 12 Monate${r.be ? `, Gewinnschwelle in Monat ${r.be}` : ""}"><defs><linearGradient id="goldBalken" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4b06a"/><stop offset="1" stop-color="#9a7a3f"/></linearGradient></defs>
      ${raster}${balken}${linie}${marke}<text x="${x1}" y="${H - 2}" text-anchor="end" font-size="10" fill="#98a8a4">Monat</text></svg>`;
  };

  /* ---------- Bildschirme ---------- */
  const SEITEN = {
    cockpit: () => {
      const r = rechne(), c = S.check;
      return `<div class="bc-kopf">${LOCKUP}<span class="bc-av" aria-label="Profil Lara K.">LK</span></div>
        <p class="bc-ober">Ihr Gründungsweg</p><h1 class="bc-h1">Guten Tag, Lara.</h1>
        ${S.idee ? `<div class="bc-karte bc-karte--gold"><p class="bc-ober">Ihre Idee</p><p class="bc-idee">„${esc(S.idee)}“</p>${c ? `<span class="bc-chip">Ideen-Check · ${c.gesamt} von 100</span>` : '<span class="bc-chip bc-chip--wire">Ideen-Check läuft</span>'}</div>`
          : `<div class="bc-karte bc-karte--gold"><p class="bc-ober">Phase 0 · kostenlos</p><h2 class="bc-h2" style="margin:6px 0 6px">Haben Sie eine Idee?</h2><p class="bc-unter" style="margin-bottom:14px">Die KI prüft sie in wenigen Minuten – ehrlich, strukturiert und ohne Fachchinesisch.</p><button type="button" class="bc-knopf bc-knopf--breit" data-a="ideePruefen">Idee prüfen</button></div>`}
        <div class="bc-karte"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2 class="bc-h2">Ihre Phasen</h2><span class="bc-unter">${c ? `${fortschritt()} % in Phase 1` : "Start bei Phase 0"}</span></div>
          <ol class="bc-phasen">${PHASEN.map(([n, p], i) => { const st = i === 0 ? (c ? "ok" : "jetzt") : i === 1 && c ? "jetzt" : "";
            return `<li class="${st}"><i>${st === "ok" ? "✓" : i}</i><span><b>${n}</b><small>Phase ${i}${i === 0 ? " · kostenlos" : ""}</small></span><em>${st === "ok" ? "erledigt" : st === "jetzt" ? (i === 0 ? "jetzt starten" : `${fortschritt()} %`) : `🔒 ${p}`}</em></li>`; }).join("")}</ol></div>
        <div class="bc-mini"><button type="button" data-reiter="finanzen"><small>Gewinnschwelle</small><b>${r.be ? `Monat ${r.be}` : "> 12 Mon."}</b><small>Kapitalbedarf ${euro(r.kapital)}</small></button>
          <button type="button" data-reiter="plan"><small>Gründungs-Checkliste</small><b>${erledigtZahl()} / ${CHECKLISTE.length}</b><small>Schritte erledigt</small></button></div>`;
    },
    coach: () => `<div class="bc-coachkopf">${KI}<div><b>BusinessCat AI</b><small>Ihr Gründungs-Coach · online</small></div></div>
      ${S.chat.map(m => {
        if (m.art === "ich") return `<p class="bc-ich">${esc(m.text)}</p>`;
        if (m.art === "check") return m.denkt ? `<div class="bc-msg">${KI}<div class="bc-msg__blase">Ich werte Ihre Idee aus <span class="tippt"><i></i><i></i><i></i></span></div></div>` : checkHTML(m);
        const offen = m.art === "frage" && m.q === S.frage && !m.denkt && !m.anim && !S.check;
        return `<div class="bc-msg">${KI}<div class="bc-msg__blase">${m.denkt ? '<span class="tippt"><i></i><i></i><i></i></span>' : tippText(m)}</div></div>
          ${offen ? `<div class="bc-antworten">${FRAGEN[m.q].a.map((a, i) => `<button type="button" data-antwort="${i}">${esc(a)}</button>`).join("")}</div>` : ""}`;
      }).join("")}`,
    plan: () => {
      if (!S.check) return `<div class="bc-kopf">${LOCKUP}<span class="bc-av">LK</span></div><p class="bc-ober">Businessplan</p><h1 class="bc-h1">Erst die Idee, dann der Plan.</h1>
        <div class="bc-karte"><p class="bc-unter" style="margin-bottom:14px">Sobald der Ideen-Check fertig ist, erstellt BusinessCat die ersten Bausteine Ihres Businessplans.</p><button type="button" class="bc-knopf bc-knopf--breit" data-a="ideePruefen">Zum Ideen-Check</button></div>${checklisteHTML()}`;
      const r = rechne(), fahrrad = /fahrrad|rad|bike|werkstatt/i.test(S.idee || "");
      return `<div class="bc-kopf">${LOCKUP}<span class="bc-av">LK</span></div><p class="bc-ober">Phase 1 · Markt &amp; Zielgruppe</p><h1 class="bc-h1">Ihr Businessplan</h1>
        <div class="bc-karte"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2 class="bc-h2">Bausteine</h2><span class="bc-unter">${S.bausteine} von 6 als Entwurf</span></div><div class="bc-fortschritt"><i style="width:${S.bausteine / 6 * 100}%"></i></div>
          <div style="margin-top:12px">${S.bausteine === 0 && !S.laeuft ? `<button type="button" class="bc-knopf bc-knopf--breit" data-a="bausteine">Bausteine erstellen</button>` : ""}
          ${BAUSTEINE.slice(0, S.bausteine).map(([t, x]) => `<div class="bc-baustein"><div class="bc-baustein__kopf"><b>${t}</b><span class="bc-chip">Entwurf ✓</span></div><p>${esc(x || `Gewinnschwelle ${r.be ? `in Monat ${r.be}` : "nach Monat 12"}, Kapitalbedarf rund ${euro(r.kapital)} – Details im Finanz-Überschlag.`)}</p></div>`).join("")}
          ${S.laeuft && S.bausteine < 6 ? `<div class="bc-baustein bc-baustein--laed">${KI}<span>BusinessCat schreibt „${BAUSTEINE[S.bausteine][0]}“ <span class="tippt"><i></i><i></i><i></i></span></span></div>` : ""}
          ${S.bausteine && !fahrrad ? '<p class="bc-hinweis">Im Beispiel zeigt BusinessCat vorbereitete Bausteine einer mobilen Fahrradwerkstatt – in der echten App entstehen sie aus Ihrer Idee.</p>' : ""}</div></div>
        ${checklisteHTML()}`;
    },
    finanzen: () => {
      const r = rechne();
      return `<div class="bc-kopf">${LOCKUP}<span class="bc-av">LK</span></div><p class="bc-ober">Phase 3 · Vorschau</p><h1 class="bc-h1">Finanz-Überschlag</h1>
        <div class="bc-kpis"><div><small>Umsatz im 1. Jahr</small><b data-kpi="umsatz">${euro(r.umsatz)}</b></div><div><small>Gewinnschwelle</small><b data-kpi="be">${r.be ? `Monat ${r.be}` : "> 12 Mon."}</b></div><div><small>Kapitalbedarf</small><b data-kpi="kapital">${euro(r.kapital)}</b></div></div>
        <div class="bc-karte bc-diagramm"><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px"><h2 class="bc-h2">Die ersten 12 Monate</h2></div>${diagramm(r)}
          <div class="bc-legende"><span><i style="background:linear-gradient(#d4b06a,#9a7a3f)"></i>Umsatz</span><span><i style="background:#EFE8D8;height:2px;border-radius:0"></i>Kosten</span><span><i style="background:#4fd1c5"></i>erster Monat mit Gewinn</span></div></div>
        <div class="bc-karte">${REGLER.map(([k, l, s, , , , fmt]) => `<div class="bc-regler"><span><b>${l}</b><small>${s}</small></span><span class="bc-stepper"><button type="button" data-schritt="${k}:-1" aria-label="${l} verringern">−</button><span>${fmt(S.fin[k])}</span><button type="button" data-schritt="${k}:1" aria-label="${l} erhöhen">+</button></span></div>`).join("")}
          <p class="bc-hinweis">Material je Einsatz: ${MATERIAL} €. Ein Überschlag zur Orientierung – keine Steuerberatung. In Phase 3 erstellt BusinessCat mit Ihnen den vollständigen Finanzplan.</p></div>`;
    },
  };
  const checklisteHTML = () => `<div class="bc-karte"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2 class="bc-h2">Gründungs-Checkliste</h2><span class="bc-unter">${erledigtZahl()} von ${CHECKLISTE.length}</span></div><div class="bc-fortschritt"><i style="width:${erledigtZahl() / CHECKLISTE.length * 100}%"></i></div>
    <div style="margin-top:6px">${CHECKLISTE.map(([id, t, s]) => `<button type="button" class="bc-punkt${S.neuPunkt === id ? " neu" : ""}" role="checkbox" aria-checked="${!!S.erledigt[id]}" data-punkt="${id}"><i>${S.erledigt[id] ? "✓" : ""}</i><span><b>${t}</b><small>${s}</small></span></button>`).join("")}</div></div>`;
  const checkHTML = m => { const c = S.check;
    return `<div class="bc-check"><div class="bc-check__kopf"><div><p class="bc-ober">Ideen-Check · Phase 0</p>${tippText(m)}</div>${ring(c.gesamt)}</div>
      <div class="bc-werte">${c.werte.map(([l, w]) => `<div><span>${l}</span><b>${w}</b><span class="bc-balken"><i style="width:${w}%"></i></span></div>`).join("")}</div>
      <div class="bc-urteil"><p class="plus"><b>Stärke</b>${esc(c.plus)}</p><p class="minus"><b>Darauf achten</b>${esc(c.minus)}</p></div>
      <button type="button" class="bc-knopf bc-knopf--breit" data-a="bausteine">Businessplan-Bausteine erstellen</button></div>`; };

  /* ---------- Zeichnen ---------- */
  let zuletzt = "", kpiAlt = {};
  const zeichne = (oben = false) => {
    const sc = $(".bc-scroll", schirm), alt = sc ? sc.scrollTop : 0, fokus = document.activeElement?.dataset?.feld;
    schirm.innerHTML = `${STATUS}<div class="bc-scroll${S.reiter === "coach" ? " bc-scroll--chat" : ""}">${SEITEN[S.reiter]()}</div>
      ${S.reiter === "coach" ? `<div class="bc-eingabe">${!S.idee ? `<button type="button" class="bc-eingabe__tipp" data-a="beispielIdee">Beispiel: Mobile Fahrradwerkstatt für Firmen</button>` : ""}<div class="bc-feld"><textarea data-feld="eingabe" rows="1" placeholder="${S.idee ? "Frage an BusinessCat …" : "Ihre Idee in ein, zwei Sätzen …"}" aria-label="Nachricht an BusinessCat">${esc(S.eingabe)}</textarea><button type="button" class="bc-senden" data-a="senden" aria-label="Senden">↑</button></div></div>` : ""}
      <nav class="bc-tabs" aria-label="Bereiche">${TABS.map(([id, l, p]) => `<button type="button" data-reiter="${id}" class="${id === S.reiter ? "ist-an" : ""}" aria-label="${l}"><svg viewBox="0 0 24 24">${p}</svg>${l}${id === "coach" && !S.idee ? "<b></b>" : ""}</button>`).join("")}</nav><i class="home" aria-hidden="true"></i>`;
    const neu = $(".bc-scroll", schirm); neu.scrollTop = oben || S.reiter !== zuletzt ? 0 : alt; zuletzt = S.reiter;
    if (fokus) { const f = $(`[data-feld="${fokus}"]`, schirm); if (f) { f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); } }
    $$("[data-kpi]", schirm).forEach(el => { if (kpiAlt[el.dataset.kpi] && kpiAlt[el.dataset.kpi] !== el.textContent) { el.classList.add("neu"); setTimeout(() => el.classList.remove("neu"), 1200); } kpiAlt[el.dataset.kpi] = el.textContent; });
    S.neuPunkt = null;
    $$("[data-tippen]", schirm).forEach(el => { const m = S.chat.find(x => x.id === +el.dataset.tippen); if (m) { m.anim = false; tippeAus(el, m.text); } });
  };
  const nachUnten = () => { const sc = $(".bc-scroll", schirm); if (sc) sc.scrollTo({ top: sc.scrollHeight, behavior: ruhig ? "auto" : "smooth" }); };
  const tippeAus = async (el, text) => {
    aktiv++;
    try {
      const sc = $(".bc-scroll", schirm);
      if (ruhig) el.textContent = text;
      else for (const w of text.split(/(\s+)/)) { if (!el.isConnected) break; el.textContent += w; if (sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 160) sc.scrollTop = sc.scrollHeight; await warte(w.trim() ? 32 : 0); }
    } finally { aktiv--; }
    if (aktiv === 0 && S.reiter === "coach") { zeichne(); nachUnten(); } // Antwort-Knöpfe einblenden
  };
  const meldung = text => { const t = document.createElement("div"); t.className = "bc-toast"; t.textContent = text; schirm.append(t); setTimeout(() => t.remove(), 2700); };
  const kiSagt = async (eintrag, pause = 1100) => {
    const m = { id: ++mid, art: "ki", denkt: true, ...eintrag }; S.chat.push(m); if (S.reiter === "coach") { zeichne(); nachUnten(); }
    await warte(ruhig ? 80 : pause); m.denkt = false; m.anim = true;
    if (S.reiter === "coach") { zeichne(); nachUnten(); } else m.anim = false;
    while (aktiv > 0) await warte(100);
  };

  /* ---------- Abläufe ---------- */
  const senden = async () => {
    const text = S.eingabe.trim(); if (!text || aktiv) return;
    S.eingabe = ""; S.chat.push({ id: ++mid, art: "ich", text }); zeichne(); nachUnten();
    if (!S.idee) {
      S.idee = text;
      await kiSagt({ text: "Spannende Idee. Drei kurze Fragen, damit ich sie richtig einordnen kann." }, 1000);
      await kiSagt({ art: "frage", q: 0, text: FRAGEN[0].t }, 700);
    } else await kiSagt({ text: "Gute Frage. In der echten App beantwortet BusinessCat sie ausführlich und passend zu Ihrer Phase – im Beispiel geht es mit Plan und Finanzen weiter." });
  };
  const antworten = async i => {
    if (S.frage >= 3 || aktiv) return;
    const q = S.frage; S.antworten[q] = i; S.chat.push({ id: ++mid, art: "ich", text: FRAGEN[q].a[i] }); S.frage++; zeichne(); nachUnten();
    if (S.frage < 3) { await kiSagt({ art: "frage", q: S.frage, text: FRAGEN[S.frage].t }, 900); return; }
    // Ideen-Check berechnen
    const [a0, a1, a2] = S.antworten, fahrrad = /fahrrad|rad|bike|werkstatt/i.test(S.idee);
    const werte = [["Marktpotenzial", [84, 72, 78][a0]], ["Machbarkeit", [80, 76, 58][a1]], ["Wettbewerb", 64], ["Gründerprofil", [90, 72, 55][a2]]];
    const gesamt = Math.round(werte[0][1] * .3 + werte[1][1] * .25 + werte[2][1] * .2 + werte[3][1] * .25);
    S.fin.start = [15, 40, 60][a1];
    S.check = { gesamt, werte,
      plus: fahrrad ? "Klarer Nutzen für Firmen: Mitarbeitende sparen Zeit, Diensträder bleiben im Einsatz. Firmenkunden zahlen verlässlich und buchen wiederkehrend." : "Ein klar umrissenes Angebot mit erkennbarem Nutzen – die beste Ausgangslage für die nächsten Phasen.",
      minus: a1 === 2 ? "Mehr als 50 Aufträge im ersten Monat sind ehrgeizig. Rechnen Sie im Finanz-Überschlag lieber vorsichtig." : fahrrad ? "Saisonalität: Im Winter sinkt die Nachfrage. Wartungsverträge oder Winter-Checks gleichen das aus." : "Noch offen ist, wie Sie die ersten Kunden erreichen – das klären wir in Phase 1." };
    S.erledigt.idee = true;
    await kiSagt({ art: "check", text: `${gesamt} von 100 Punkten – Ihre Idee hat Substanz. Phase 0 ist damit abgeschlossen. Als Nächstes erarbeiten wir die Bausteine Ihres Businessplans.` }, 1700);
  };
  const bausteine = async () => {
    if (S.laeuft || S.bausteine) { S.reiter = "plan"; zeichne(true); return; }
    S.reiter = "plan"; S.laeuft = true; zeichne(true);
    for (let i = 1; i <= 6; i++) { await warte(ruhig ? 60 : 750); S.bausteine = i; if (S.reiter === "plan") zeichne(); }
    S.laeuft = false; S.erledigt.plan = true; S.neuPunkt = "plan"; if (S.reiter === "plan") zeichne();
    hinweis("Businessplan in Bausteinen", "Statt vor einem leeren Blatt zu sitzen, bekommt man Entwürfe zum Überarbeiten – Schritt für Schritt, Phase für Phase.");
  };

  /* ---------- Bedienung im Handy ---------- */
  schirm.addEventListener("input", e => { const f = e.target.dataset.feld; if (f) S[f] = e.target.value; });
  schirm.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && e.target.dataset.feld === "eingabe") { e.preventDefault(); senden(); } });
  schirm.addEventListener("click", e => {
    const r = e.target.closest("[data-reiter]"); if (r) { S.reiter = r.dataset.reiter; zeichne(true); return; }
    const an = e.target.closest("[data-antwort]"); if (an) { antworten(+an.dataset.antwort); return; }
    const p = e.target.closest("[data-punkt]"); if (p) { const id = p.dataset.punkt; S.erledigt[id] = !S.erledigt[id]; S.neuPunkt = S.erledigt[id] ? id : null; zeichne(); if (S.erledigt[id]) meldung("Schritt erledigt ✓"); return; }
    const st = e.target.closest("[data-schritt]"); if (st) { const [k, d] = st.dataset.schritt.split(":"), R = REGLER.find(x => x[0] === k); S.fin[k] = Math.min(R[5], Math.max(R[4], S.fin[k] + +d * R[3])); zeichne(); return; }
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    if (a === "ideePruefen") { S.reiter = "coach"; zeichne(true); setTimeout(() => $('[data-feld="eingabe"]', schirm)?.focus({ preventScroll: true }), 100); }
    else if (a === "beispielIdee") { S.eingabe = BEISPIEL_IDEE; zeichne(); }
    else if (a === "senden") senden();
    else if (a === "bausteine") bausteine();
  });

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

  /* ---------- Vorführung ---------- */
  const cursor = $("#cursor");
  const vorfuehrung = { laeuft: false, stopp: false };
  const schmal = () => matchMedia("(max-width:900px)").matches;
  // Mauszeiger der Vorführung: erst zielen, wenn das Ziel ruhig steht (weiches Scrollen, Animationen), und vor dem Klick nachfassen
  const ruhigStehen = async el => { let a = el.getBoundingClientRect(); for (let i = 0; i < 15; i++) { await warte(80); const b = el.getBoundingClientRect(); if (Math.abs(a.top - b.top) < .5 && Math.abs(a.left - b.left) < .5) return; a = b; } };
  const zeigeAuf = () => { const [x, y] = cursor._ziel(); cursor._pos = [x, y]; cursor.style.transform = `translate(${x}px, ${y}px)`; };
  const angekommen = async () => { for (let i = 0; i < 40; i++) { const m = new DOMMatrix(getComputedStyle(cursor).transform), [x, y] = cursor._pos; if (Math.abs(m.e - x) < 1.5 && Math.abs(m.f - y) < 1.5) return; await warte(50); } };
  const nachfassen = async () => { if (!cursor._ziel) return; for (let n = 0; n < 4; n++) { const [x, y] = cursor._ziel(), [px, py] = cursor._pos || [x, y]; if (Math.abs(x - px) > 2 || Math.abs(y - py) > 2) zeigeAuf(); await angekommen(); const [x2, y2] = cursor._ziel(); if (Math.abs(x2 - cursor._pos[0]) <= 2 && Math.abs(y2 - cursor._pos[1]) <= 2) return; } };
  const hin = async sel => {
    if (vorfuehrung.stopp) throw 0;
    const el = typeof sel === "string" ? $(sel, schirm) : sel; if (!el) throw 0;
    el.scrollIntoView({ block: "nearest", behavior: ruhig ? "auto" : "smooth" }); await warte(350);
    for (const x of document.querySelectorAll("*")) { const s = getComputedStyle(x); if (s.overflowX === "hidden" && x.scrollLeft) x.scrollLeft = 0; if (s.overflowY === "hidden" && x.scrollTop) x.scrollTop = 0; } // versteckte Container nicht verschieben
    await ruhigStehen(el); cursor._ziel = () => { const r = (el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el).getBoundingClientRect(); return [r.left + r.width / 2 - 4, r.top + r.height / 2 - 2]; }; zeigeAuf(); await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); await nachfassen(); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); const frisch = el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el; frisch.click(); await warte(450); };
  const tippe = async (sel, text) => { const el = await hin(sel); el.focus({ preventScroll: true }); for (const z of text) { if (vorfuehrung.stopp) throw 0; el.value += z; el.dispatchEvent(new Event("input", { bubbles: true })); await warte(ruhig ? 0 : 38); } };
  const ruhe = async () => { do { if (vorfuehrung.stopp) throw 0; await warte(150); } while (aktiv > 0 || S.chat.some(m => m.denkt) || S.laeuft); };
  const N = 8;
  const ablauf = async () => {
    S = neuerZustand(); mid = 1; kpiAlt = {}; zeichne(true);
    if (schmal()) $(".handy").scrollIntoView({ block: "start", behavior: ruhig ? "auto" : "smooth" });
    hinweis("Das ist BusinessCat", "Unsere Web-App für Gründer: Von der Idee bis zu Investoren in klaren Phasen – Phase 0 ist kostenlos.", [1, N]); await warte(3200);
    await klick('[data-a="ideePruefen"]');
    hinweis("Die Idee in zwei Sätzen", "Kein Formular-Marathon: Man beschreibt die Idee so, wie man sie einem Freund erzählen würde.", [2, N]);
    await tippe('[data-feld="eingabe"]', BEISPIEL_IDEE); await klick('[data-a="senden"]');
    await ruhe();
    hinweis("Die KI fragt nach", "Drei gezielte Rückfragen statt hundert Felder – mit Antworten zum Antippen.", [3, N]);
    await klick('[data-antwort="0"]'); await ruhe(); await klick('[data-antwort="1"]'); await ruhe(); await klick('[data-antwort="0"]');
    await ruhe();
    hinweis("Ideen-Check in Minuten", "Marktpotenzial, Machbarkeit, Wettbewerb, Gründerprofil – mit ehrlicher Stärke und einem klaren Risiko.", [4, N]);
    await hin(".bc-check .bc-urteil"); await warte(3000);
    await klick('.bc-check [data-a="bausteine"]');
    hinweis("Businessplan in Bausteinen", "Statt vor einem leeren Blatt zu sitzen, bekommt man Entwürfe zum Überarbeiten – Schritt für Schritt, Phase für Phase.", [5, N]);
    await ruhe(); await warte(1200);
    await klick('[data-punkt="rechtsform"]');
    hinweis("Jeder Gründungsschritt als Checkliste", "Rechtsform, Gewerbe, Steuer, Konto, Versicherung – abhaken, mit kurzem Tipp zu jedem Punkt.", [6, N]); await warte(2600);
    await klick('.bc-tabs [data-reiter="finanzen"]');
    hinweis("Finanzen live durchrechnen", "Preis anheben – und sofort sehen, wie sich Gewinnschwelle und Kapitalbedarf verschieben. Ideal fürs Bankgespräch.", [7, N]); await warte(2000);
    await klick('[data-schritt="preis:1"]'); await warte(500); await klick('[data-schritt="preis:1"]'); await warte(2600);
    await klick('.bc-tabs [data-reiter="cockpit"]');
    hinweis("Jetzt Sie", "Probieren Sie eine eigene Idee aus oder spielen Sie mit den Zahlen. BusinessCat passen wir auch für Gründerzentren und Banken an. Alles bleibt in Ihrem Browser.", [8, N]); await warte(5200);
  };
  const knoepfe = $$("[data-vorfuehrung]");
  const knopfZustand = an => knoepfe.forEach(k => { k.classList.toggle("laeuft", an); k.setAttribute("aria-label", an ? "Vorführung anhalten" : "Vorführung abspielen"); $("[data-vorfuehrung-text]", k).textContent = an ? "Vorführung anhalten" : "Vorführung abspielen"; $(".vorfuehrung__icon", k).textContent = an ? "■" : "▶"; });
  knoepfe.forEach(k => k.addEventListener("click", async () => {
    if (vorfuehrung.laeuft) { vorfuehrung.stopp = true; return; }
    vorfuehrung.laeuft = true; vorfuehrung.stopp = false; knopfZustand(true); document.body.classList.add("vf");
    cursor.hidden = false; const r = glas.getBoundingClientRect(); cursor.style.transform = `translate(${r.left + r.width / 2}px, ${r.top + r.height / 2}px)`;
    try { await ablauf(); } catch {}
    vorfuehrung.laeuft = false; cursor.hidden = true; knopfZustand(false); document.body.classList.remove("vf"); box.hidden = true;
  }));

  zeichne(true);
  setTimeout(() => hinweis("Probieren Sie es aus", "Tippen Sie im iPhone auf „Idee prüfen“ – oder starten Sie oben die Vorführung."), 900);
})();
