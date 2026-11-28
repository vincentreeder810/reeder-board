// Muster-Physio – Praxissoftware (Beispiel): Tagesübersicht, Kalender je Therapeut, Patientenakte mit Verlauf und
// Dokumentation, Verordnungen und Abrechnung. Online-Buchungen kommen live an. Alles bleibt im Browser.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const euro = (v, d = 2) => v.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d }) + " €";
  const uhr = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const kuerzel = n => n.split(" ").map(x => x[0]).join("").slice(0, 2).toUpperCase();
  const FARBEN = ["#2e7d5a", "#2c6aa5", "#a06a12", "#7d5aa6", "#b4402f", "#1f7a8c", "#6b7d2a"];
  const farbe = n => FARBEN[[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % FARBEN.length];
  const av = (n, gross) => `<span class="av" style="background:${farbe(n)}${gross ? "" : ""}">${kuerzel(n)}</span>`;

  /* ---------- Datum: Werktag, feste Uhrzeit 10:40 ---------- */
  const heute = new Date(); while (heute.getDay() === 0 || heute.getDay() === 6) heute.setDate(heute.getDate() + 1);
  const JETZT = 10 * 60 + 40;
  const datumLang = d => d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  const inTagen = n => { const d = new Date(heute); d.setDate(d.getDate() + n); return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }).replace(/\.?$/, "."); };
  const WOCHE = Array.from({ length: 5 }, (_, i) => { const d = new Date(heute); d.setDate(d.getDate() + i); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 2); return d; });

  /* ---------- Stammdaten (fiktiv) ---------- */
  const THERA = [{ id: "ml", name: "Mara Lindner", auslastung: 0 }, { id: "tk", name: "Tobias Kern" }, { id: "sa", name: "Selin Aydın" }];
  const ART = { kg: "Krankengymnastik", mt: "Manuelle Therapie", ld: "Lymphdrainage" };
  const P = (id, name, alter, kasse, diag, icd, art, anzahl, erledigt, gueltig) => ({ id, name, alter, kasse, diag, icd, vo: { art, anzahl, erledigt, gueltig, abgerechnet: false } });
  const PATIENTEN = [
    P("1042", "Jana Albers", 34, "Muster-BKK", "Schulter-Impingement rechts", "M75.4", "kg", 6, 3, 18),
    P("1007", "Leonie Graf", 52, "Muster-AOK", "Koxarthrose rechts", "M16.1", "mt", 6, 2, 6),
    P("1011", "Torben Mahn", 41, "privat", "Lumbalgie", "M54.5", "kg", 6, 4, 6),
    P("1015", "Emil Wendt", 63, "Muster-Ersatzkasse", "Lumbalgie", "M54.5", "kg", 10, 4, 6),
    P("1019", "Henrik Hoffer", 29, "Muster-BKK", "Z. n. Kreuzband-OP rechts", "S83.5", "kg", 6, 6, 9),
    P("1023", "Jakob Sauer", 47, "Muster-AOK", "Zervikalgie", "M54.2", "mt", 6, 2, 14),
    P("1027", "Maike Seidel", 38, "Muster-IKK", "Zervikalgie", "M54.2", "kg", 10, 4, 21),
    P("1031", "Ines Brenner", 58, "Muster-AOK", "Lymphödem Bein links", "I89.0", "ld", 10, 7, 12),
    P("1035", "Dana Wolters", 44, "Muster-BKK", "Lumbalgie", "M54.5", "kg", 6, 6, 8),
    P("1039", "Fabian Wolters", 36, "privat", "Gonarthrose links", "M17.1", "mt", 10, 7, 22),
    P("1046", "Leonie Haupt", 27, "Muster-TK", "Epicondylitis lateralis", "M77.1", "kg", 6, 0, 27),
    P("1050", "Lukas Jessen", 33, "Muster-AOK", "Sprunggelenk-Distorsion", "S93.4", "kg", 6, 5, 16),
    P("1054", "Bastian Demir", 55, "Muster-Ersatzkasse", "Periarthropathie Schulter", "M75.0", "mt", 6, 3, 19),
    P("1058", "Ole Thomsen", 61, "Muster-BKK", "Z. n. Hüft-TEP links", "Z96.6", "kg", 10, 10, 30),
  ];
  const pat = id => PATIENTEN.find(p => p.id === id);
  const patName = n => PATIENTEN.find(p => p.name === n);
  // Verlauf der Hauptpatientin (Schmerz NRS 0–10, Schulter-Flexion in Grad)
  const VERLAUF = { "1042": [
    { datum: inTagen(-14), nrs: 7, rom: 110, text: "Erstbefund: schmerzhafter Bogen 60–120°, Kraft 4/5. Ziel: Überkopfarbeit schmerzfrei.", massn: ["KG", "Wärme"] },
    { datum: inTagen(-9), nrs: 6, rom: 120, text: "Zentrierung des Humeruskopfs, Eigenübungen mit Theraband eingeführt.", massn: ["KG", "Eigenübungen"] },
    { datum: inTagen(-4), nrs: 5, rom: 128, text: "Deutlich weniger Nachtschmerz. Übungen werden regelmäßig gemacht.", massn: ["KG", "Mobilisation"] },
  ] };
  // Termine des Tages je Therapeut: [Start, Dauer, Patient-ID, Art, Status, online]
  const T = (th, s, d, pid, art, status = "geplant", online = false) => ({ id: `${th}-${s}`, th, start: s, dauer: d, pid, art, status, online });
  const h = (std, min = 0) => std * 60 + min;
  let TERMINE = [];
  const termineStart = () => [
    T("ml", h(8), 30, "1007", "mt", "erledigt"), T("ml", h(8, 40), 30, "1011", "kg", "erledigt"), T("ml", h(9, 20), 30, "1015", "kg", "erledigt"), T("ml", h(10), 25, "1019", "kg", "erledigt"),
    T("ml", h(10, 30), 30, "1023", "mt"), T("ml", h(12), 30, "1027", "kg"), T("ml", h(14), 45, "1031", "ld"), T("ml", h(15), 30, "1035", "kg"), T("ml", h(15, 40), 30, "1039", "mt"), T("ml", h(16, 20), 30, "1046", "kg", "geplant", true),
    T("tk", h(8), 30, "1050", "kg", "erledigt"), T("tk", h(8, 40), 30, "1054", "mt", "erledigt"), T("tk", h(9, 20), 30, "1058", "kg", "erledigt"), T("tk", h(10, 10), 30, "1007", "kg", "abgesagt"), T("tk", h(11), 30, "1015", "kg"), T("tk", h(11, 40), 30, "1027", "mt", "geplant", true), T("tk", h(13, 30), 45, "1031", "ld"), T("tk", h(14, 30), 30, "1019", "kg"), T("tk", h(15, 10), 30, "1011", "mt"), T("tk", h(16), 30, "1050", "kg"),
    T("sa", h(8, 20), 30, "1039", "kg", "erledigt"), T("sa", h(9), 30, "1046", "mt", "erledigt"), T("sa", h(9, 40), 45, "1031", "ld", "erledigt"), T("sa", h(10, 40), 30, "1054", "kg"), T("sa", h(11, 20), 30, "1058", "kg"), T("sa", h(12, 40), 30, "1023", "kg", "geplant", true), T("sa", h(14), 30, "1035", "mt"), T("sa", h(14, 40), 30, "1050", "kg"), T("sa", h(15, 20), 30, "1007", "kg"), T("sa", h(16, 30), 30, "1019", "mt"),
  ];
  TERMINE = termineStart();
  const ONLINE_NEU = { th: "ml", start: h(11, 20), dauer: 30, pid: "1042", art: "kg" };

  /* ---------- Zustand ---------- */
  const S = { ansicht: "heute", akte: "1042", tag: 0, online: false, gelesen: true, doku: null, dokuFertig: false, folge: false, abgerechnet: [], filterVo: "alle" };
  const neueDoku = () => ({ nrs: 4, rom: 135, massn: ["KG", "Mobilisation"], text: "" });
  S.doku = neueDoku();

  /* ---------- Kennzahlen ---------- */
  const aktiv = () => TERMINE.filter(t => t.status !== "abgesagt");
  const auslastung = th => { const l = aktiv().filter(t => !th || t.th === th), min = l.reduce((s, t) => s + t.dauer, 0); return Math.round(min / ((th ? 1 : THERA.length) * 540) * 100); };
  const offeneVo = () => PATIENTEN.filter(p => p.vo.erledigt < p.vo.anzahl);
  const knapp = () => offeneVo().filter(p => p.vo.gueltig <= 10);
  const bereit = () => PATIENTEN.filter(p => p.vo.erledigt >= p.vo.anzahl && !S.abgerechnet.includes(p.id));
  const PREIS = { kg: 30.3, mt: 36.8, ld: 41.9 };
  const voBetrag = p => Math.round(PREIS[p.vo.art] * p.vo.anzahl * 100) / 100;

  /* ---------- Symbole ---------- */
  const I = {
    heute: '<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/></svg>',
    kalender: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    patienten: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="3.5"/><path d="M3 19c0-3 3-5 6-5s6 2 6 5M16 6.5a3 3 0 0 1 0 6M18 14c2 .6 3 2.2 3 5"/></svg>',
    verordnungen: '<svg viewBox="0 0 24 24"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M10 12h5M10 15.5h5M14 3.5V8h4"/></svg>',
    abrechnung: '<svg viewBox="0 0 24 24"><path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/></svg>',
    mikro: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  };
  const navZeichnen = () => {
    const nr = knapp().length, br = bereit().length;
    $("[data-nav-liste]").innerHTML = `<p>Praxis</p>${[["heute", "Heute"], ["kalender", "Kalender"], ["patienten", "Patienten"]].map(([k, n]) => `<a href="#/${k}" class="${S.ansicht === k || (k === "patienten" && S.ansicht === "akte") ? "an" : ""}" data-nav="${k}" title="${n}">${I[k]}<span>${n}</span></a>`).join("")}
      <p>Verwaltung</p><a href="#/verordnungen" class="${S.ansicht === "verordnungen" ? "an" : ""}" data-nav="verordnungen" title="Verordnungen">${I.verordnungen}<span>Verordnungen</span>${nr ? `<b>${nr}</b>` : ""}</a><a href="#/abrechnung" class="${S.ansicht === "abrechnung" ? "an" : ""}" data-nav="abrechnung" title="Abrechnung">${I.abrechnung}<span>Abrechnung</span>${br ? `<b>${br}</b>` : ""}</a>`;
    $("[data-glocke-zahl]").textContent = S.online && !S.gelesen ? "1" : "";
  };

  /* ---------- Ansichten ---------- */
  const seite = $("#seite");
  const slot = t => { const p = pat(t.pid), jetzt = t.start <= JETZT && JETZT < t.start + t.dauer;
    const st = t.status === "erledigt" ? '<span class="etikett etikett--grau">erledigt</span>' : jetzt ? '<span class="etikett etikett--wald">läuft gerade</span>' : t.online ? '<span class="etikett etikett--blau">online gebucht</span>' : '<span class="etikett etikett--gruen">bestätigt</span>';
    return `<div class="slot${t.status === "erledigt" ? " slot--erledigt" : ""}${jetzt ? " slot--jetzt" : ""}${t.neu ? " slot--neu" : ""}" data-termin="${t.id}" role="button" tabindex="0"><span class="slot__zeit">${uhr(t.start)}<small>${t.dauer} Min.</small></span><i class="slot__strich"></i><span><b>${esc(p.name)}</b><span class="unter">${ART[t.art]} · ${esc(p.diag)}</span></span>${st}</div>`; };
  const ANSICHT = {
    heute() {
      const meine = aktiv().filter(t => t.th === "ml").sort((a, b) => a.start - b.start), naechster = meine.find(t => t.start > JETZT) || meine[meine.length - 1], np = pat(naechster.pid);
      const alle = aktiv().length, online = aktiv().filter(t => t.online).length, abges = TERMINE.filter(t => t.status === "abgesagt").length;
      const onlineListe = aktiv().filter(t => t.online).sort((a, b) => (b.neu ? 1 : 0) - (a.neu ? 1 : 0));
      return `<div class="kopf"><div><small>${datumLang(heute)} · 10:40 Uhr</small><h1>Guten Morgen, Mara</h1><p>${meine.filter(t => t.status !== "erledigt").length} Patienten warten heute noch auf Sie – der nächste um ${uhr(naechster.start)} Uhr.</p></div>
          <div class="kopf__knoepfe"><a class="knopf knopf--rand" href="#/kalender">Zum Kalender</a></div></div>
        <div class="kennzahlen"><div class="karte kz"><small>Termine heute</small><b data-kz-termine>${alle}</b><span>davon <b style="display:inline;font-size:inherit;margin:0" data-kz-online>${online}</b> online gebucht</span></div>
          <div class="karte kz"><small>Auslastung Praxis</small><b>${auslastung()} %</b><div class="mini"><i style="width:${auslastung()}%"></i></div></div>
          <div class="karte kz"><small>Ausfälle heute</small><b>${abges}</b><span>${(abges / (alle + abges) * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % · Platz wird nachbesetzt</span></div>
          <div class="karte kz"><small>Verordnungen mit Frist</small><b>${knapp().length}</b><span>laufen in ≤ 10 Tagen ab</span></div></div>
        <div class="heute"><div class="karte"><div class="karte__kopf"><h2>Mein Tag</h2><small>${meine.length} Termine · Auslastung ${auslastung("ml")} %</small></div><div class="tag">${meine.map(slot).join("")}</div></div>
          <div class="spalte spalte--seite"><div class="naechster"><small>Als Nächstes · ${uhr(naechster.start)} Uhr</small><h3>${esc(np.name)}</h3><p>${ART[naechster.art]} · ${esc(np.diag)}</p>
              <div class="naechster__fakten"><div><span>Verordnung</span><b>${np.vo.erledigt}/${np.vo.anzahl}</b></div><div><span>Gültig bis</span><b>${inTagen(np.vo.gueltig)}</b></div><div><span>Kasse</span><b>${np.kasse === "privat" ? "privat" : "GKV"}</b></div></div>
              <button type="button" class="knopf" data-akte="${np.id}">Akte öffnen</button></div>
            <div class="karte"><div class="karte__kopf"><h2>Online gebucht</h2><small>${onlineListe.length} heute</small></div>${onlineListe.map(t => { const p = pat(t.pid); return `<div class="eintrag${t.neu ? " eintrag--neu" : ""}">${av(p.name)}<div><b>${esc(p.name)}</b><small>${uhr(t.start)} Uhr · ${THERA.find(x => x.id === t.th).name.split(" ")[0]} · ${ART[t.art]}</small></div>${t.neu ? '<span class="etikett etikett--blau">neu</span>' : '<span class="etikett etikett--grau">bestätigt</span>'}</div>`; }).join("")}</div>
            <div class="karte"><div class="karte__kopf"><h2>Hinweise</h2></div><div class="hinweisliste">
              <div class="gelb"><i>!</i><span><b>${knapp().length} Verordnungen</b> laufen bald ab – Folgetermine fehlen.</span></div>
              <div class="gruen"><i>€</i><span><b>${bereit().length} Verordnungen</b> sind fertig und abrechnungsbereit.</span></div>
              <div class="blau"><i>↻</i><span>Absage 10:10 Uhr bei Tobias – Platz wurde an die Warteliste gemeldet.</span></div></div></div>
          </div></div>`;
    },
    kalender() {
      const STD = 64, VON = 8, BIS = 18, H = (BIS - VON) * STD, tag = S.tag;
      const ter = t => { const p = pat(t.pid), top = (t.start - VON * 60) / 60 * STD, hoehe = t.dauer / 60 * STD - 3;
        return `<button type="button" class="ter ter--${t.art}${t.status === "erledigt" ? " ter--erledigt" : ""}${t.online ? " ter--online" : ""}${t.status === "abgesagt" ? " ter--abgesagt" : ""}${t.neu ? " ter--neu" : ""}" style="top:${top}px;height:${hoehe}px" data-termin="${t.id}" title="${uhr(t.start)} · ${esc(p.name)}"><b>${esc(p.name)}</b>${hoehe > 34 ? `<small>${uhr(t.start)} · ${ART[t.art]}</small>` : ""}</button>`; };
      return `<div class="kopf"><div><small>Terminkalender</small><h1>${datumLang(WOCHE[tag])}</h1><p>${aktiv().length} Termine · 08:00–18:00 Uhr</p></div><div class="kopf__knoepfe"><button type="button" class="knopf knopf--rand" data-meldung="Krankmeldung erfasst – betroffene Termine werden zum Umbuchen vorgeschlagen.">Krankmeldung</button><button type="button" class="knopf" data-neuer-termin>＋ Neuer Termin</button></div></div>
        <div class="kal-kopf"><div class="tage">${WOCHE.map((d, i) => `<button type="button" class="${i === tag ? "an" : ""}" data-tag="${i}">${i ? d.toLocaleDateString("de-DE", { weekday: "short" }) : "Heute"}<b>${d.getDate()}</b></button>`).join("")}</div>
          <div class="legende"><span><i style="background:var(--minze-hell);box-shadow:inset 3px 0 0 var(--wald)"></i>Krankengymnastik</span><span><i style="background:#e6eef6;box-shadow:inset 3px 0 0 #4a78a8"></i>Manuelle Therapie</span><span><i style="background:#f1ebf7;box-shadow:inset 3px 0 0 #7d5aa6"></i>Lymphdrainage</span><span><i style="box-shadow:inset 0 0 0 1.5px var(--blau)"></i>online gebucht</span></div></div>
        <div class="karte kalender"><div class="kal" style="--std:${STD}px"><div></div>${THERA.map(t => `<div class="kal__kopf">${av(t.name)}<div><b>${t.name}</b><small>${auslastung(t.id)} % ausgelastet</small></div></div>`).join("")}
          <div class="kal__zeiten" style="height:${H}px">${Array.from({ length: BIS - VON + 1 }, (_, i) => `<span style="top:${i * STD}px">${String(VON + i).padStart(2, "0")}:00</span>`).join("")}</div>
          ${THERA.map(th => `<div class="kal__spalte" style="height:${H}px">${tag === 0 ? `<i class="jetzt-linie" style="top:${(JETZT - VON * 60) / 60 * STD}px" aria-hidden="true"></i>` : ""}${(tag === 0 ? TERMINE : TERMINE.filter(t => t.status !== "erledigt").map(t => ({ ...t, status: "geplant", neu: false }))).filter(t => t.th === th.id).map(ter).join("")}</div>`).join("")}</div></div>`;
    },
    patienten() {
      return `<div class="kopf"><div><small>Patienten</small><h1>Alle Patienten</h1><p>${PATIENTEN.length} Patienten · ${offeneVo().length} in laufender Behandlung</p></div></div>
        <div class="karte"><div class="tabelle-huelle"><table class="tabelle"><thead><tr><th>Patient</th><th>Verordnung</th><th>Diagnose</th><th>Kasse</th><th>Nächster Termin</th></tr></thead><tbody>
          ${PATIENTEN.map(p => { const n = aktiv().filter(t => t.pid === p.id && t.status !== "erledigt").sort((a, b) => a.start - b.start)[0]; return `<tr data-akte="${p.id}"><td><span class="person">${av(p.name)}<span><b>${esc(p.name)}</b><span class="id">P-${p.id}</span></span></span></td><td><span class="fortschritt"><i><b style="width:${p.vo.erledigt / p.vo.anzahl * 100}%"></b></i><span>${p.vo.erledigt}/${p.vo.anzahl}</span></span></td><td>${esc(p.diag)}</td><td>${esc(p.kasse)}</td><td>${n ? `heute ${uhr(n.start)}` : '<span style="color:var(--grau2)">–</span>'}</td></tr>`; }).join("")}</tbody></table></div></div>`;
    },
    akte() {
      const p = pat(S.akte), v = VERLAUF[p.id] || [], d = S.doku, offen = p.vo.anzahl - p.vo.erledigt, geplant = aktiv().filter(t => t.pid === p.id && t.status !== "erledigt").length + (S.folge && p.id === "1042" ? 2 : 0);
      return `<div class="akte-kopf"><span class="av" style="background:${farbe(p.name)}">${kuerzel(p.name)}</span><div><h1>${esc(p.name)}</h1><p><span class="id">P-${p.id}</span> · ${p.alter} Jahre · ${esc(p.kasse)}</p></div>
          <div class="kopf__knoepfe"><span class="etikett etikett--grau"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>Zugriff protokolliert</span></div></div>
        <div class="akte"><div class="spalte">
          <div class="karte"><div class="karte__kopf"><h2>${esc(p.diag)} <span class="id">${p.icd}</span></h2><small>${p.vo.anzahl}× ${ART[p.vo.art]}</small></div>
            <div class="vo"><div class="vo__punkte" data-vo-punkte>${Array.from({ length: p.vo.anzahl }, (_, i) => `<i class="${i < p.vo.erledigt ? "fertig" : i < p.vo.erledigt + geplant ? "geplant" : ""}${S.dokuFertig && i === p.vo.erledigt - 1 && p.id === "1042" ? " neu" : ""}">${i + 1}</i>`).join("")}</div>
              ${offen - geplant > 0 ? `<div class="warnung"><b>!</b><span>Noch ${offen} Einheiten offen, aber nur ${geplant} terminiert – Verordnung gültig bis ${inTagen(p.vo.gueltig)}</span><button type="button" class="knopf knopf--klein" data-folge>Folgetermine vorschlagen</button></div>` : `<div class="warnung warnung--ok"><b>✓</b><span>Alle offenen Einheiten sind terminiert.</span><span></span></div>`}</div></div>
          ${v.length ? `<div class="diagramme"><div class="karte diagramm"><div class="diagramm__kopf"><b>Schmerz (NRS 0–10)</b><span>${v[0].nrs} → ${v[v.length - 1].nrs}</span></div>${linie(v.map(x => x.nrs), v.map(x => x.datum), 0, 10, "#b4402f", "")}</div>
            <div class="karte diagramm"><div class="diagramm__kopf"><b>Schulter-Flexion</b><span>${v[0].rom}° → ${v[v.length - 1].rom}°</span></div>${linie(v.map(x => x.rom), v.map(x => x.datum), 90, 180, "#2e7d5a", "°")}</div></div>` : ""}
          <div class="karte"><div class="karte__kopf"><h2>Behandlungsverlauf</h2><small>${v.length} Einträge</small></div><div class="verlauf">${v.length ? v.slice().reverse().map((x, i) => `<div class="verlauf__eintrag${i === 0 && S.dokuFertig ? " neu" : ""}"><span><b>${x.datum}</b><small>NRS ${x.nrs} · ${x.rom}°</small></span><span>${esc(x.text)}<br><small>${x.massn.join(" · ")} · Mara Lindner</small></span></div>`).join("") : '<p style="color:var(--grau)">Noch keine Einträge.</p>'}</div></div>
        </div>
        <div class="karte doku" data-doku><div class="karte__kopf" style="margin-bottom:0"><h2>Dokumentation heute</h2>${S.dokuFertig ? '<span class="etikett etikett--gruen">✓ abgeschlossen</span>' : '<span class="etikett etikett--gelb">offen</span>'}</div>
          ${S.dokuFertig ? '<p style="color:var(--grau)">Die Behandlung ist dokumentiert. Verordnung, Verlauf und Abrechnung sind automatisch aktualisiert.</p><button type="button" class="knopf knopf--rand" data-doku-neu>Neue Dokumentation</button>' : `
          <div><span class="feldname">Schmerz heute (NRS)</span><div class="skala">${Array.from({ length: 11 }, (_, i) => `<button type="button" class="${d.nrs === i ? "an" : ""}" data-nrs="${i}">${i}</button>`).join("")}</div></div>
          <div><span class="feldname">Schulter-Flexion aktiv</span><div class="wert"><button type="button" data-rom="-5" aria-label="5 Grad weniger">−</button><output data-rom-wert>${d.rom}°</output><button type="button" data-rom="5" aria-label="5 Grad mehr">+</button></div></div>
          <div><span class="feldname">Maßnahmen</span><div class="chips">${["KG", "Mobilisation", "Kräftigung", "Wärme", "Eigenübungen", "Taping"].map(m => `<button type="button" class="chip${d.massn.includes(m) ? " an" : ""}" data-massn="${m}">${m}</button>`).join("")}</div></div>
          <label><span>Befund & Verlauf</span><textarea data-doku-text placeholder="Kurz notieren – oder einsprechen …">${esc(d.text)}</textarea></label>
          <div class="diktat"><button type="button" class="knopf knopf--rand mikro" data-diktat>${I.mikro.replace("<svg", '<svg width="16" height="16"')} Einsprechen</button><button type="button" class="knopf" data-doku-fertig>Dokumentation abschließen</button></div>`}
        </div></div>`;
    },
    verordnungen() {
      const l = PATIENTEN.filter(p => S.filterVo === "alle" || (S.filterVo === "frist" ? p.vo.erledigt < p.vo.anzahl && p.vo.gueltig <= 10 : p.vo.erledigt >= p.vo.anzahl)).sort((a, b) => a.vo.gueltig - b.vo.gueltig);
      return `<div class="kopf"><div><small>Verordnungen</small><h1>Verordnungen im Blick</h1><p>${offeneVo().length} laufend · ${knapp().length} mit knapper Frist · ${bereit().length} abrechnungsbereit</p></div></div>
        <div class="filter">${[["alle", "Alle"], ["frist", "Frist knapp"], ["bereit", "Abrechnungsbereit"]].map(([k, n]) => `<button type="button" class="chip${S.filterVo === k ? " an" : ""}" data-vofilter="${k}">${n}</button>`).join("")}</div>
        <div class="karte"><div class="tabelle-huelle"><table class="tabelle"><thead><tr><th>Patient</th><th>Fortschritt</th><th>Gültig bis</th><th>Art</th><th>Status</th></tr></thead><tbody>
          ${l.map(p => { const fertig = p.vo.erledigt >= p.vo.anzahl, ab = S.abgerechnet.includes(p.id); return `<tr data-akte="${p.id}"><td><span class="person">${av(p.name)}<span><b>${esc(p.name)}</b><span class="id">${p.vo.anzahl}× ${p.vo.art.toUpperCase()} · ${esc(p.diag)}</span></span></span></td><td><span class="fortschritt"><i><b style="width:${p.vo.erledigt / p.vo.anzahl * 100}%"></b></i><span>${p.vo.erledigt}/${p.vo.anzahl}</span></span></td><td>${inTagen(p.vo.gueltig)}<br><span class="id">in ${p.vo.gueltig} Tagen</span></td><td>${ART[p.vo.art]}</td>
            <td>${ab ? '<span class="etikett etikett--grau">abgerechnet</span>' : fertig ? '<span class="etikett etikett--gruen">abrechnungsbereit</span>' : p.vo.gueltig <= 10 ? '<span class="etikett etikett--rot">Frist knapp</span>' : '<span class="etikett etikett--gelb">läuft</span>'}</td></tr>`; }).join("")}</tbody></table></div></div>`;
    },
    abrechnung() {
      const br = bereit(), summe = br.reduce((s, p) => s + voBetrag(p), 0), monate = Array.from({ length: 6 }, (_, i) => { const d = new Date(heute); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return d.toLocaleDateString("de-DE", { month: "short" }).replace(".", ""); });
      const uebermittelt = 14210 + S.abgerechnet.reduce((s, id) => s + voBetrag(pat(id)), 0), werte = [21480, 22950, 21720, 23610, 24180, 19840 + (S.dokuFertig ? 30.3 : 0)];
      return `<div class="kopf"><div><small>Abrechnung</small><h1>Abrechnung & Kennzahlen</h1><p>Abrechnungsbereite Verordnungen gehen mit einem Klick an die Kassen.</p></div><div class="kopf__knoepfe"><button type="button" class="knopf" data-alle-abrechnen ${br.length ? "" : "disabled"}>Alle abrechnen (${br.length})</button></div></div>
        <div class="kennzahlen"><div class="karte kz"><small>Leistungen ${monate[5]}</small><b>${euro(werte[5], 0)}</b><span>bis heute</span></div><div class="karte kz"><small>Abrechnungsbereit</small><b>${euro(summe, 0)}</b><span>${br.length} Verordnungen</span></div><div class="karte kz"><small>Übermittelt ${monate[5]}</small><b>${euro(uebermittelt, 0)}</b><span>an die Kassen</span></div><div class="karte kz"><small>Ausfallquote</small><b>2,4 %</b><span>−2,6 Pkt. ggü. Vorjahr</span></div></div>
        <div class="abr-raster"><div class="karte"><div class="karte__kopf"><h2>Leistungen je Monat</h2><small>${monate[5]} bis heute · Beispielpreise</small></div>${saeulen(werte, monate)}</div>
          <div class="karte"><div class="karte__kopf"><h2>Abrechnungsbereit</h2><small>${br.length}</small></div>${br.length ? br.map(p => `<div class="eintrag">${av(p.name)}<div><b>${esc(p.name)}</b><small>${p.vo.anzahl}× ${ART[p.vo.art]} · ${euro(voBetrag(p))}</small></div><button type="button" class="knopf knopf--klein knopf--minze" data-abrechnen="${p.id}">Abrechnen</button></div>`).join("") : '<p style="color:var(--grau)">Alles abgerechnet.</p>'}</div></div>`;
    },
  };
  // Liniendiagramm mit Achsen und Werten
  const linie = (werte, labels, min, max, f, einheit) => {
    const W = 360, H = 170, L = 34, R = 14, O = 16, U = 140, x = i => L + i * (W - L - R) / Math.max(1, werte.length - 1), y = v => U - (v - min) / (max - min) * (U - O);
    const d = werte.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" "), schritte = 4;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf ${werte.join(", ")}">
      ${Array.from({ length: schritte + 1 }, (_, i) => { const v = min + (max - min) * i / schritte, yy = y(v); return `<line x1="${L}" x2="${W - R}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" stroke="#eff1ec"/><text x="${L - 8}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" class="d-achse">${Math.round(v)}${einheit}</text>`; }).join("")}
      <path d="${d} L${x(werte.length - 1).toFixed(1)} ${U} L${L} ${U}Z" fill="${f}" opacity=".08"/><path d="${d}" fill="none" stroke="${f}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${werte.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4.5" fill="#fff" stroke="${f}" stroke-width="2.5"/><text x="${x(i).toFixed(1)}" y="${(y(v) - 11).toFixed(1)}" text-anchor="middle" class="d-wert">${v}${einheit}</text><text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle" class="d-achse">${labels[i]}</text>`).join("")}</svg>`;
  };
  const saeulen = (werte, labels) => {
    const W = 560, H = 240, L = 40, R = 10, O = 24, U = 206, max = 26000, n = werte.length, slot = (W - L - R) / n, bw = Math.min(56, slot * .56);
    return `<svg class="balken-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Leistungen je Monat">${[0, 10000, 20000].map(v => { const yy = U - v / max * (U - O); return `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#eff1ec"/><text x="${L - 8}" y="${yy + 3.5}" text-anchor="end" class="d-achse">${v / 1000}k</text>`; }).join("")}
      ${werte.map((v, i) => { const hh = v / max * (U - O), xx = L + i * slot + (slot - bw) / 2, akt = i === n - 1; return `<rect x="${xx.toFixed(1)}" y="${(U - hh).toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}" rx="7" fill="${akt ? "#10302e" : "#c8ddd8"}"/><text x="${(xx + bw / 2).toFixed(1)}" y="${(U - hh - 8).toFixed(1)}" text-anchor="middle" class="d-wert">${(v / 1000).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}k</text><text x="${(xx + bw / 2).toFixed(1)}" y="${H - 10}" text-anchor="middle" class="d-achse">${labels[i]}</text>`; }).join("")}</svg>`;
  };

  /* ---------- Schublade: Termin-Details ---------- */
  const schublade = $("[data-schublade]");
  const terminZeigen = id => {
    const t = TERMINE.find(x => x.id === id); if (!t) return; const p = pat(t.pid), th = THERA.find(x => x.id === t.th);
    schublade.innerHTML = `<div class="schublade__innen" role="dialog" aria-label="Termin"><div class="schublade__kopf"><div><span class="etikett ${t.online ? "etikett--blau" : "etikett--grau"}">${t.online ? "online gebucht" : t.status === "erledigt" ? "erledigt" : t.status === "abgesagt" ? "abgesagt" : "bestätigt"}</span><h3 style="margin-top:10px">${esc(p.name)}</h3><span class="id">P-${p.id}</span></div><button type="button" class="schliessen" data-schliessen aria-label="Schließen">✕</button></div>
      <div class="zeilen"><div><span>Zeit</span><b>${uhr(t.start)}–${uhr(t.start + t.dauer)} Uhr</b></div><div><span>Behandlung</span><b>${ART[t.art]}</b></div><div><span>Therapeut/in</span><b>${th.name}</b></div><div><span>Diagnose</span><b>${esc(p.diag)}</b></div><div><span>Verordnung</span><b>${p.vo.erledigt}/${p.vo.anzahl} · bis ${inTagen(p.vo.gueltig)}</b></div></div>
      ${t.online ? '<p style="margin-bottom:16px;padding:12px 14px;border-radius:12px;background:var(--blau-hell);color:var(--blau);font-size:13.5px">Selbst gebucht über die Online-Buchung. Bestätigung und Erinnerung gehen automatisch raus.</p>' : ""}
      <button type="button" class="knopf" style="width:100%" data-akte="${p.id}">Akte öffnen</button></div>`;
    schublade.hidden = false;
  };
  schublade.addEventListener("click", e => { if (e.target === schublade || e.target.closest("[data-schliessen]")) schublade.hidden = true; });

  /* ---------- Online-Buchung kommt rein ---------- */
  const onlineBuchung = () => {
    if (S.online) return; S.online = true; S.gelesen = false;
    TERMINE.push({ ...ONLINE_NEU, id: `ml-${ONLINE_NEU.start}`, status: "geplant", online: true, neu: true });
    navZeichnen(); const g = $("[data-glocke]"); g.classList.remove("wackeln"); void g.offsetWidth; g.classList.add("wackeln");
    meldung("＋", "Neue Online-Buchung", `Jana Albers · heute ${uhr(ONLINE_NEU.start)} Uhr bei Mara · Krankengymnastik`, true);
    if (S.ansicht === "heute" || S.ansicht === "kalender") zeichnen();
    hinweis("Online-Termine laufen von selbst ein", "Die Patientin bucht abends vom Sofa – die Praxis sieht den Termin sofort im Kalender. Kein Anruf, kein Zettel.");
  };

  /* ---------- Meldung ---------- */
  let toastT = 0;
  const meldung = (icon, titel, text = "", ansehen = false) => { const t = $("#toast");
    t.innerHTML = `<i class="${icon === "✓" ? "gruen" : ""}">${icon}</i><div><b>${esc(titel)}</b>${text ? `<small>${esc(text)}</small>` : ""}</div>${ansehen ? '<button type="button" class="knopf knopf--klein knopf--rand" data-toast-ansehen>Ansehen</button>' : "<span></span>"}`;
    t.hidden = false; t.style.animation = "none"; void t.offsetWidth; t.style.animation = ""; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 6000); };
  $("#toast").addEventListener("click", e => { if (e.target.closest("[data-toast-ansehen]")) { $("#toast").hidden = true; S.gelesen = true; location.hash = "#/kalender"; } });

  /* ---------- Klicks & Eingaben ---------- */
  document.addEventListener("click", e => {
    let t;
    if ((t = e.target.closest("[data-akte]"))) { schublade.hidden = true; S.akte = t.dataset.akte; if (location.hash === "#/akte") zeichnen(); else location.hash = "#/akte"; return; }
    if ((t = e.target.closest("[data-termin]"))) { terminZeigen(t.dataset.termin); return; }
    if ((t = e.target.closest("[data-tag]"))) { S.tag = +t.dataset.tag; zeichnen(); return; }
    if ((t = e.target.closest("[data-meldung]"))) { meldung("i", t.dataset.meldung); return; }
    if (e.target.closest("[data-neuer-termin]")) { meldung("＋", "Neuer Termin", "In der echten Software öffnet sich hier die Terminmaske."); return; }
    if (e.target.closest("[data-glocke]")) { if (S.online) { S.gelesen = true; navZeichnen(); location.hash = "#/kalender"; } else meldung("i", "Keine neuen Online-Buchungen"); return; }
    if ((t = e.target.closest("[data-nrs]"))) { S.doku.nrs = +t.dataset.nrs; $$("[data-nrs]").forEach(b => b.classList.toggle("an", b === t)); return; }
    if ((t = e.target.closest("[data-rom]"))) { S.doku.rom = Math.max(60, Math.min(180, S.doku.rom + +t.dataset.rom)); $("[data-rom-wert]").textContent = S.doku.rom + "°"; return; }
    if ((t = e.target.closest("[data-massn]"))) { const m = t.dataset.massn, l = S.doku.massn; l.includes(m) ? l.splice(l.indexOf(m), 1) : l.push(m); t.classList.toggle("an"); return; }
    if (e.target.closest("[data-diktat]")) { diktat(); return; }
    if (e.target.closest("[data-doku-fertig]")) { dokuAbschliessen(); return; }
    if (e.target.closest("[data-doku-neu]")) { S.dokuFertig = false; S.doku = neueDoku(); zeichnen(); return; }
    if (e.target.closest("[data-folge]")) { S.folge = true; zeichnen(); meldung("✓", "2 Folgetermine vorgeschlagen", "Jana Albers bekommt die Vorschläge per App und bestätigt selbst."); hinweis("Kein Rezept läuft unbemerkt ab", "Die Software sieht offene Einheiten und schlägt Termine vor – die Patientin bestätigt per App."); return; }
    if ((t = e.target.closest("[data-vofilter]"))) { S.filterVo = t.dataset.vofilter; zeichnen(); return; }
    if ((t = e.target.closest("[data-abrechnen]"))) { abrechnen([t.dataset.abrechnen]); return; }
    if (e.target.closest("[data-alle-abrechnen]")) { abrechnen(bereit().map(p => p.id)); return; }
  });
  document.addEventListener("input", e => { if (e.target.matches("[data-doku-text]")) S.doku.text = e.target.value; });
  document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-termin]:not(button)")) { e.preventDefault(); e.target.click(); } if (e.key === "Escape") schublade.hidden = true; });
  let diktiert = false;
  const DIKTAT = "Schmerz bei Elevation deutlich reduziert, Bogen ab 140° frei. Kraft Außenrotation 4+/5. Eigenübungen gesteigert, Hausaufgabe: Theraband rot, 3 × 12.";
  const diktat = async () => {
    if (diktiert) return; diktiert = true; const b = $("[data-diktat]"), f = $("[data-doku-text]"); if (!b || !f) { diktiert = false; return; }
    b.classList.add("aktiv"); b.lastChild.textContent = " Hört zu …"; f.value = "";
    for (const w of DIKTAT.split(" ")) { if (vorfuehrung.stopp) break; f.value += (f.value ? " " : "") + w; S.doku.text = f.value; await warte(ruhig ? 0 : 110); }
    b.classList.remove("aktiv"); b.lastChild.textContent = " Einsprechen"; diktiert = false;
    hinweis("Einsprechen statt Abtippen", "Die Therapeutin spricht, die Software schreibt mit – die Doku ist in zwei Minuten fertig statt nach Feierabend.");
  };
  const dokuAbschliessen = () => {
    const p = pat(S.akte), d = S.doku;
    if (!d.text.trim()) { meldung("!", "Bitte kurz den Befund notieren", "Oder auf „Einsprechen“ tippen."); return; }
    (VERLAUF[p.id] = VERLAUF[p.id] || []).push({ datum: "heute", nrs: d.nrs, rom: d.rom, text: d.text.trim(), massn: d.massn.slice() });
    p.vo.erledigt = Math.min(p.vo.anzahl, p.vo.erledigt + 1); S.dokuFertig = true;
    const t = TERMINE.find(x => x.pid === p.id && x.th === "ml" && x.status === "geplant"); if (t) t.status = "erledigt";
    zeichnen(); navZeichnen();
    meldung("✓", "Dokumentation abgeschlossen", `${p.name} · Verordnung jetzt ${p.vo.erledigt}/${p.vo.anzahl} · Verlauf aktualisiert`);
    hinweis("Alles zählt automatisch mit", "Verordnung, Verlaufskurven und Abrechnung sind sofort aktuell – ohne doppelte Eingabe.");
  };
  const abrechnen = ids => { ids.forEach(id => { if (!S.abgerechnet.includes(id)) S.abgerechnet.push(id); }); zeichnen(); navZeichnen();
    meldung("✓", ids.length > 1 ? `${ids.length} Verordnungen abgerechnet` : "Verordnung abgerechnet", "Datei an die Abrechnungsstelle übermittelt.");
    hinweis("Abrechnen mit einem Klick", "Fertige Verordnungen landen automatisch hier – die Praxis verschenkt kein Geld mehr durch vergessene Abrechnungen."); };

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
  const TITEL = { heute: "Heute", kalender: "Kalender", patienten: "Patienten", akte: "Patientenakte", verordnungen: "Verordnungen", abrechnung: "Abrechnung" };
  const zeichnen = () => {
    const r = location.hash.replace(/^#\/?/, "") || "heute"; S.ansicht = ANSICHT[r] ? r : "heute";
    seite.innerHTML = ANSICHT[S.ansicht](); navZeichnen();
    TERMINE.forEach(t => { if (t.neu && S.ansicht !== "heute" && S.ansicht !== "kalender") t.neu = false; });
    document.title = `${S.ansicht === "akte" ? pat(S.akte).name : TITEL[S.ansicht]} – Muster-Physio Praxissoftware | Beispiel von Reeder`;
  };
  addEventListener("hashchange", () => { schublade.hidden = true; zeichnen(); scrollTo({ top: 0, behavior: "instant" }); });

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
    if (r0.top < 120 || r0.bottom > innerHeight - 40) { scrollTo({ top: Math.max(0, scrollY + r0.top - innerHeight * 0.4), behavior: ruhig ? "instant" : "smooth" }); await warte(ruhig ? 60 : 650); }
    await ruhigStehen(el); cursor._ziel = () => { const r = (el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el).getBoundingClientRect(); return [r.left + Math.min(r.width / 2, 70) - 4, r.top + r.height / 2 - 2]; }; zeigeAuf(); await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); await nachfassen(); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); const frisch = el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el; frisch.click(); await warte(550); };
  const geheZu = async h => { location.hash = h; await warte(600); };
  const zuruecksetzen = () => {
    TERMINE = termineStart(); Object.assign(S, { akte: "1042", tag: 0, online: false, gelesen: true, dokuFertig: false, folge: false, abgerechnet: [], filterVo: "alle" }); S.doku = neueDoku();
    VERLAUF["1042"] = VERLAUF["1042"].filter(v => v.datum !== "heute"); pat("1042").vo.erledigt = 3; schublade.hidden = true; $("#toast").hidden = true;
  };
  const ablauf = async () => {
    zuruecksetzen(); await geheZu("#/heute"); zeichnen(); scrollTo({ top: 0, behavior: "instant" });
    hinweis("Der Praxistag auf einen Blick", "Mara sieht morgens alles: ihre Termine, wer als Nächstes kommt, Auslastung und was liegen bleibt.", [1, SCHRITTE]); await warte(3400);
    onlineBuchung();
    hinweis("Eine Patientin bucht online", "Jana Albers hat sich gerade selbst einen Termin genommen – er erscheint sofort, mit Hinweis oben rechts.", [2, SCHRITTE]); await warte(2400);
    await klick("[data-toast-ansehen]"); await warte(500);
    hinweis("Der Kalender je Therapeut", "Online-Termine sind blau umrandet, Absagen durchgestrichen, die rote Linie zeigt die Uhrzeit.", [3, SCHRITTE]); await warte(1600);
    await klick('[data-termin="ml-680"]'); await warte(1600); await klick(".schublade [data-akte]");
    hinweis("Die Patientenakte", "Verordnung, Verlauf als Kurve und die Doku von heute – alles auf einer Seite.", [4, SCHRITTE]); await warte(2600);
    hinweis("Dokumentation in zwei Minuten", "Schmerzwert antippen, Beweglichkeit eintragen, Befund einsprechen – fertig.", [5, SCHRITTE]);
    await klick('[data-nrs="4"]'); await klick('[data-rom="5"]'); await klick('[data-massn="Kräftigung"]'); await klick("[data-diktat]"); await warte(ruhig ? 300 : 3200);
    await klick("[data-doku-fertig]"); await warte(1200); await hin(".diagramme"); await warte(1800);
    hinweis("Kein Rezept läuft unbemerkt ab", "Noch Einheiten offen? Die Software schlägt Folgetermine vor – die Patientin bestätigt per App.", [6, SCHRITTE]);
    await klick("[data-folge]"); await warte(1800);
    hinweis("Abrechnen mit einem Klick", "Fertige Verordnungen landen in der Abrechnung – ein Klick, und die Datei geht raus.", [7, SCHRITTE]);
    await klick('[data-nav="abrechnung"]'); await warte(800); await klick("[data-abrechnen]"); await warte(2200);
    hinweis("Jetzt Sie", "Klicken Sie selbst: Kalender, Akten, Verordnungen. Systeme dieser Art sind bei Kunden in Physiotherapie und Schönheitschirurgie im Einsatz.", [8, SCHRITTE]); await warte(5000);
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
  if (!location.hash) history.replaceState(null, "", "#/heute");
  zeichnen();
  setTimeout(() => hinweis("Praxissoftware für Physiotherapie", "Termine, Akten, Dokumentation, Verordnungen und Abrechnung in einem System. Gleich kommt eine Online-Buchung rein …", null, '<button type="button" class="knopf knopf--minze knopf--klein" data-erkl-start>▶ Vorführung starten</button>'), 700);
  setTimeout(() => { if (!vorfuehrung.laeuft) onlineBuchung(); }, 9000);
})();
