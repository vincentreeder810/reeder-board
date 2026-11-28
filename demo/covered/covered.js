// Covered – Produkt-Demo: So sieht die App für den Nutzer aus. Willkommen, Nova, Team-Büros, Kalender, Nachrichten.
// Drei Aufträge laufen komplett durch (Anruf, Rückfrage zur Erlaubnis, Agent spricht mit Agent). Alles vorbereitet, nichts wird gesendet.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const zwei = n => String(n).padStart(2, "0");
  const app = $("#app");

  /* ---------- Kommende Woche ---------- */
  const heute = new Date(), montag = new Date(heute); montag.setDate(heute.getDate() + ((8 - heute.getDay()) % 7 || 7));
  const tag = i => { const d = new Date(montag); d.setDate(montag.getDate() + i); return d; };
  const TAGNAME = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag"];
  const datum = i => { const d = tag(i); return `${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}.`; };

  /* ---------- Symbole ---------- */
  const I = {
    nova: '<svg viewBox="0 0 24 24"><path d="M12 3l1.6 4.6L18 9l-4.4 1.4L12 15l-1.6-4.6L6 9l4.4-1.4zM18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8zM5.5 15l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/></svg>',
    person: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    kalender: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7.5 14h.01M12 14h.01M16.5 14h.01M7.5 17.5h.01M12 17.5h.01"/></svg>',
    telefon: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>',
    stift: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    haken: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    frage: '<svg viewBox="0 0 24 24"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="M12 8v4M12 15.5h.01"/></svg>',
    tauschen: '<svg viewBox="0 0 24 24"><path d="M7 7h12l-3-3M17 17H5l3 3"/></svg>',
    menue: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    mikro: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    welle: '<svg viewBox="0 0 24 24"><path d="M3 12h3l2-5 3 10 2-7 2 4h2"/><circle cx="19.5" cy="12" r="1.5"/></svg>',
    tisch: '<svg viewBox="0 0 24 24"><path d="M4 10h16M6 10v9M18 10v9M8 6c0-1.5 1.8-3 4-3s4 1.5 4 3"/></svg>',
  };

  /* ---------- Nova: lebendige Partikelwolke ---------- */
  const novas = new Set();
  const novaBauen = el => {
    const c = document.createElement("canvas"); el.appendChild(c);
    const n = { el, c, ctx: c.getContext("2d"), p: [], t: Math.random() * 100 };
    // Drei geneigte, dünne Bahnen mit hellen Knoten, dazu ein Kern aus Sternenstaub
    const ringe = [[-.55, .38, .78, .35], [.75, .46, .62, -.28], [1.95, .3, .5, .22], [0, 1, .3, 0]];
    for (let i = 0; i < 1500; i++) {
      const k = i < 1200 ? i % 3 : 3, [phi, f, rr, v0] = ringe[k];
      const knoten = Math.random() < .35, a = knoten ? [0.6, 2.4, 4.3][i % 3] + (Math.random() - .5) * .5 : Math.random() * Math.PI * 2;
      const r = k === 3 ? Math.pow(Math.random(), 1.8) * rr : rr + (Math.random() + Math.random() - 1) * .07;
      n.p.push({ k, phi, f, r, a, v: k === 3 ? (Math.random() - .5) * .6 : v0 * (.9 + Math.random() * .2), g: knoten ? .9 + Math.random() * 1.4 : .5 + Math.random() * .9, h: Math.random() });
    }
    novas.add(n); novaMalen(n, 0); return n;
  };
  const novaMalen = (n, dt) => {
    const { c, ctx } = n, w = n.el.clientWidth, h = n.el.clientHeight; if (!w) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const R = Math.min(w, h) * .42, cx = w / 2, cy = h / 2, tempo = S.arbeitet ? 2.4 : 1;
    n.t += dt * tempo;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.1); glow.addColorStop(0, "rgba(170,160,255,.28)"); glow.addColorStop(.35, "rgba(110,95,240,.12)"); glow.addColorStop(1, "rgba(60,50,160,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (const q of n.p) {
      const a = q.a + n.t * q.v, wob = Math.sin(n.t * .7 + q.h * 9) * .04;
      let x = Math.cos(a) * (q.r + wob), y = Math.sin(a) * (q.r + wob) * q.f;
      const cs = Math.cos(q.phi + n.t * .05), sn = Math.sin(q.phi + n.t * .05);
      const px = cx + (x * cs - y * sn) * R, py = cy + (x * sn + y * cs) * R;
      const al = (q.k === 3 ? .55 : .75) * (S.arbeitet ? 1 : .85);
      ctx.fillStyle = q.h < .15 ? `rgba(255,255,255,${al})` : q.h < .6 ? `rgba(200,192,255,${al * .8})` : `rgba(130,150,255,${al * .6})`;
      ctx.fillRect(px, py, q.g, q.g);
    }
    const kern = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * .22); kern.addColorStop(0, "rgba(255,255,255,.9)"); kern.addColorStop(.4, "rgba(210,205,255,.35)"); kern.addColorStop(1, "rgba(150,140,255,0)");
    ctx.fillStyle = kern; ctx.beginPath(); ctx.arc(cx, cy, R * .22, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  };
  let zuletzt = performance.now();
  const schleife = jetzt => {
    const dt = Math.min(.05, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
    for (const n of novas) { if (!n.el.isConnected) { novas.delete(n); continue; } if (!ruhig) novaMalen(n, dt); }
    requestAnimationFrame(schleife);
  };
  requestAnimationFrame(schleife);
  const novaEinsetzen = () => $$("[data-nova]", app).forEach(el => { if (!el.querySelector("canvas")) novaBauen(el); });

  /* ---------- Team-Büros (isometrisch) ---------- */
  const raum = deko => `<svg viewBox="0 0 200 152" aria-hidden="true">
    <defs><linearGradient id="bo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5636"/><stop offset="1" stop-color="#4c3220"/></linearGradient></defs>
    <polygon points="10,96 100,51 100,-4 10,41" fill="rgba(120,110,255,.07)" stroke="rgba(170,160,255,.35)"/>
    <polygon points="100,51 190,96 190,41 100,-4" fill="rgba(120,110,255,.05)" stroke="rgba(170,160,255,.3)"/>
    ${deko}
    <polygon points="10,96 100,141 100,149 10,104" fill="#2c1d12"/><polygon points="100,141 190,96 190,104 100,149" fill="#3a2717"/>
    <polygon points="10,96 100,51 190,96 100,141" fill="url(#bo)"/>
    <polyline points="10,96 100,141 190,96" fill="none" stroke="#8b7cff" stroke-width="1.6"/>
    <polygon points="84,86 112,72 128,80 100,94" fill="#8a6440"/><polygon points="84,86 100,94 100,104 84,96" fill="#5e4129"/><polygon points="100,94 128,80 128,90 100,104" fill="#6e4d31"/>
    <g fill="#e8e6ff">${Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, r = 3 + (i % 5) * 1.6; return `<circle cx="${(104 + Math.cos(a) * r).toFixed(1)}" cy="${(62 + Math.sin(a) * r * 1.3 - (i % 3) * 2).toFixed(1)}" r="${i % 4 ? .9 : 1.4}" opacity="${.5 + (i % 3) * .2}"/>`; }).join("")}</g>
    <ellipse cx="142" cy="112" rx="9" ry="5" fill="#2e7d4a"/><path d="M142 110c-6-10-2-16 0-18 2 2 6 8 0 18zM142 110c-9-5-10-10-9-13 4 0 9 4 9 13zM142 110c9-5 10-10 9-13-4 0-9 4-9 13z" fill="#4cc46a"/>
    <circle cx="183" cy="46" r="3" fill="#ffc46b"/><circle cx="183" cy="46" r="7" fill="#ffc46b" opacity=".2"/>
  </svg>`;
  const DEKO = {
    telefon: `<g transform="matrix(.9 -.45 0 1 22 30)">${Array.from({ length: 12 }, (_, i) => `<rect x="${(i % 4) * 9}" y="${Math.floor(i / 4) * 9}" width="6" height="6" rx="1" fill="#4be08a" opacity=".85"/>`).join("")}</g>`,
    mail: `<g transform="matrix(.9 -.45 0 1 24 34)"><rect width="10" height="8" fill="#fff" opacity=".85"/><rect x="14" y="4" width="10" height="8" fill="#fff" opacity=".7"/><rect x="4" y="14" width="10" height="8" fill="#fff" opacity=".8"/><rect x="20" y="18" width="10" height="8" fill="#fff" opacity=".6"/></g><g transform="matrix(.9 .45 0 1 128 28)"><rect width="34" height="20" rx="2" fill="#1d1a3a" stroke="#8b7cff"/><path d="M5 6h20M5 11h14M5 15h18" stroke="#9fb4ff"/></g>`,
    kalender: `<g transform="matrix(.9 -.45 0 1 22 30)"><rect width="34" height="26" rx="2" fill="#f4f3fb" opacity=".9"/><rect width="34" height="6" fill="#e5484d"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${3 + (i % 4) * 8}" y="${10 + Math.floor(i / 4) * 7}" width="5" height="4" fill="#5b4fe0" opacity=".7"/>`).join("")}</g>`,
    designer: `<g transform="matrix(.9 -.45 0 1 22 30)"><rect width="12" height="10" fill="#ff7a59"/><rect x="14" width="12" height="10" fill="#ffd166"/><rect y="12" width="12" height="10" fill="#4be08a"/><rect x="14" y="12" width="12" height="10" fill="#7aa2ff"/><rect x="28" y="6" width="12" height="10" fill="#e879f9"/></g><g transform="translate(46 70)"><rect width="22" height="16" fill="#fff"/><path d="M4 12c4-8 8-8 14-2" stroke="#e879f9" fill="none" stroke-width="2"/><path d="M8 16l-4 14M14 16l4 14" stroke="#c9c2ff"/></g>`,
  };
  const BUEROS = [["telefon", "Telefon", I.telefon], ["mail", "Mail", I.mail], ["kalender", "Kalender", I.kalender], ["designer", "Designer", I.stift]];

  /* ---------- Die drei Aufträge ---------- */
  const AUFTRAEGE = [
    { id: "zahnarzt", kurz: "Zahnarzttermin", icon: "telefon", buero: "telefon", text: "Mach mir nächste Woche einen Termin beim Zahnarzt – am liebsten vormittags.", unter: "Covered ruft die Praxis an" },
    { id: "tisch", kurz: "Tisch reservieren", icon: "tisch", buero: "telefon", text: "Reservier Freitag einen Tisch für vier beim Italiener.", unter: "Covered fragt vorher um Erlaubnis" },
    { id: "max", kurz: "Termin mit Max", icon: "tauschen", buero: "kalender", text: "Stimm mit Max einen Termin fürs Projekt ab.", unter: "Agent spricht mit Agent" },
  ];
  const GRUNDKALENDER = [[0, "9:00", "Wochenplanung", "Büro"], [2, "12:30", "Mittagessen mit Lisa", "Café am Markt"], [3, "18:00", "Sport", "Fitnessstudio"]];
  const S = { schirm: "willkommen", tab: "nova", chat: [], erledigt: {}, laeuft: null, arbeitet: null, kalender: [], nachrichten: [], neu: { kalender: 0, nachrichten: 0 }, eingabe: "", frage: null };
  const grundNachrichten = () => [{ von: "Nova", icon: "nova", text: "Guten Morgen, Thomas! Heute ist dein Kalender frei – gute Zeit für Erledigungen.", zeit: "8:00" }, { von: "Mail-Büro", icon: "mail", text: "12 Mails sortiert, 1 wichtig: Angebot von Muster GmbH liegt bereit.", zeit: "7:45" }];
  S.nachrichten = grundNachrichten();

  /* ---------- Zeichnen ---------- */
  const verlaufHTML = m => {
    if (m.typ === "ich") return `<div class="m m--ich${m.alt ? " alt" : ""}">${m.text}</div>`;
    if (m.typ === "nova") return `<div class="m m--nova">${m.text}</div>`;
    if (m.typ === "tippt") return '<div class="m m--tippt"><i></i><i></i><i></i></div>';
    const icon = m.art === "erledigt" ? I.haken : m.art === "frage" ? I.frage : m.art === "zwei" ? I.tauschen : I.telefon;
    return `<div class="karte karte--${m.art}" data-karte="${m.id}"><div class="karte__kopf"><span class="karte__icon">${icon}</span>${m.titel}${m.klein ? `<small data-klein>${m.klein}</small>` : ""}</div>
      ${m.art === "zwei" ? '<div class="zwei"><span><i></i>Dein Covered</span><b>⇄</b><span><i></i>Covered von Max</span></div>' : ""}
      ${m.zeilen && m.zeilen.length ? `<div class="karte__zeilen">${m.zeilen.map(z => `<p>${z}</p>`).join("")}</div>` : ""}
      ${m.laeuft ? '<div class="karte__balken"><i></i></div>' : ""}
      ${m.knoepfe ? `<div class="karte__knoepfe"><button type="button" data-erlauben>Erlauben</button><button type="button" data-ablehnen>Nein</button></div>` : ""}</div>`;
  };
  const tabsHTML = () => `<nav class="tabs" aria-label="App-Bereiche">${[["nova", "Nova", I.nova], ["team", "Team", I.person], ["nachrichten", "Nachrichten", I.mail], ["kalender", "Kalender", I.kalender]].map(([k, n, ic]) => `<button type="button" class="${S.tab === k ? "an" : ""}" data-tab="${k}">${ic}${n}${S.neu[k] ? `<b>${S.neu[k]}</b>` : ""}</button>`).join("")}</nav>`;
  const kopfHTML = () => `<div class="akopf"><span class="akopf__menue">${I.menue}</span><span class="verfuegbar${S.arbeitet ? " arbeitet" : ""}" data-verfuegbar><i></i>${S.arbeitet ? "Arbeitet …" : "Verfügbar"}</span><span class="akopf__rechts"><span class="akopf__ring"></span><span class="akopf__ich">${I.person}</span></span></div>`;
  const zeichnen = () => {
    if (S.schirm === "willkommen") {
      app.innerHTML = `<div class="sterne"></div><div class="willkommen"><div class="nova" data-nova></div><h2>COVERED</h2><p class="willkommen__unter">Dein persönlicher Assistent.</p>
        <ul><li>${I.nova}Spricht mit dir – wie ein Mensch.</li><li>${I.person}Ein Team aus Agenten, das für dich arbeitet.</li><li>${I.telefon}Telefoniert, plant und schreibt. Du entscheidest.</li></ul>
        <button type="button" class="knopf-weiss" data-los>Los geht's</button><small>Deine Daten gehören dir. Dein Assistent handelt nur mit deiner Zustimmung.</small></div>`;
      novaEinsetzen(); return;
    }
    let inhalt = "";
    if (S.tab === "nova") {
      const chat = S.chat.length > 0;
      inhalt = `${kopfHTML()}<div class="start${chat ? " chat" : ""}"><div class="nova" data-nova></div>
        <div class="start__gruss"><h2>Hallo Thomas!</h2><p>Wie kann ich dir heute helfen?</p><div class="start__linie"></div></div>
        <div class="verlauf" data-verlauf>${S.chat.map(verlaufHTML).join("")}</div>
        ${chat ? "" : '<p class="zieh">⌄ Nova nach unten ziehen für dein Team</p>'}
        <div class="vorschlaege">${AUFTRAEGE.map((a, i) => `<button type="button" data-vorschlag="${i}" class="${S.erledigt[a.id] ? "fertig" : ""}">${a.kurz}</button>`).join("")}</div>
        <div class="eingabe"><span class="eingabe__plus">+</span><span class="eingabe__feld${S.eingabe ? " getippt" : ""}" data-eingabe>${S.eingabe || "Nachricht an Nova …"}</span>${I.mikro}<span class="eingabe__welle">${I.welle}</span></div></div>`;
    } else if (S.tab === "team") {
      inhalt = `<div class="team"><div class="team__kopf"><h2>Dein Team</h2><p>4 im Team · ${S.arbeitet ? "1 arbeitet gerade" : "alle bereit"}</p><span class="demo-chip">Demo</span></div>
        <div class="team__feld"><svg class="linien" viewBox="0 0 100 120" preserveAspectRatio="none"><path d="M50 60 24 30M50 60 76 30M50 60 22 86M50 60 78 86" stroke="rgba(139,124,255,.35)" stroke-width=".3"/><ellipse cx="50" cy="60" rx="44" ry="22" fill="none" stroke="rgba(139,124,255,.18)" stroke-width=".3"/></svg>
          <div class="team__mitte"></div>
          ${BUEROS.map(([k, n, ic], i) => `<div class="buero buero--${i + 1}${S.arbeitet === k ? " arbeitet" : ""}" data-buero="${k}"><div class="buero__schild"><b>${ic}${n}</b><small><i></i>${S.arbeitet === k ? "arbeitet …" : "bereit"}</small></div>${raum(DEKO[k])}</div>`).join("")}</div>
        <p class="team__tipp">Büro antippen zum Öffnen · Nova antippen zum Sprechen</p></div>`;
    } else if (S.tab === "kalender") {
      const l = [...GRUNDKALENDER.map(([t, z, ti, o]) => ({ t, z, ti, o })), ...S.kalender].sort((a, b) => a.t - b.t || parseFloat(a.z) - parseFloat(b.z));
      inhalt = `<div class="liste"><h2>Kalender</h2><p>Nächste Woche · ${l.length} Termine</p>${[0, 1, 2, 3, 4].filter(t => l.some(x => x.t === t)).map(t => `<div class="tag"><b>${TAGNAME[t]}, ${datum(t)}</b>${l.filter(x => x.t === t).map(x => `<div class="eintrag${x.neu ? " neu" : ""}"><time>${x.z}</time><div><b>${x.ti}</b><small>${x.o}</small></div></div>`).join("")}</div>`).join("")}</div>`;
    } else {
      inhalt = `<div class="liste"><h2>Nachrichten</h2><p>Von deinem Team</p>${S.nachrichten.map(n => `<div class="nachricht${n.neu ? " neu" : ""}"><i>${I[n.icon]}</i><div><b>${n.von}<small>${n.zeit}</small></b><span>${n.text}</span></div></div>`).join("")}</div>`;
    }
    app.innerHTML = `<div class="sterne"></div>${inhalt}${tabsHTML()}`;
    novaEinsetzen();
  };
  const auftraegeZeichnen = () => {
    $("[data-auftraege]").innerHTML = AUFTRAEGE.map((a, i) => { const st = S.laeuft === a.id ? "laeuft" : S.erledigt[a.id] ? "fertig" : ""; return `<button type="button" class="auftrag ${st}" data-auftrag="${i}" ${S.laeuft ? "disabled" : ""}><i>${I[a.icon]}</i><div><b>${a.kurz}</b><span>„${a.text}“</span></div><em>${st === "laeuft" ? "läuft …" : st === "fertig" ? "✓ erledigt" : a.unter}</em></button>`; }).join("");
  };

  /* ---------- Verlauf live ergänzen ---------- */
  const verlauf = () => $("[data-verlauf]");
  const hinzu = m => { S.chat.push(m); if (S.schirm === "app" && S.tab === "nova") { const v = verlauf(); if (!v || !$(".start.chat")) { zeichnen(); return; } v.insertAdjacentHTML("beforeend", verlaufHTML(m)); kuerzen(); } };
  const kuerzen = () => { const v = verlauf(); if (!v) return; while (v.children.length > 9) v.firstElementChild.remove(); };
  const ersetzen = m => { if (S.tab !== "nova") return; const el = $(`[data-karte="${m.id}"]`); if (el) el.outerHTML = verlaufHTML(m); };
  const tippenWeg = () => { S.chat = S.chat.filter(m => m.typ !== "tippt"); const t = $(".m--tippt"); if (t) t.remove(); };
  const sagt = async text => { hinzu({ typ: "tippt" }); await warte(ruhig ? 150 : 1100); tippenWeg(); hinzu({ typ: "nova", text }); await warte(ruhig ? 200 : 900); };
  const kopfAktualisieren = () => { const v = $("[data-verfuegbar]"); if (v) v.outerHTML = `<span class="verfuegbar${S.arbeitet ? " arbeitet" : ""}" data-verfuegbar><i></i>${S.arbeitet ? "Arbeitet …" : "Verfügbar"}</span>`; if (S.tab === "team") zeichnen(); };
  const neuMelden = (bereich, n = 1) => { if (S.tab !== bereich) S.neu[bereich] += n; const t = $(".tabs"); if (t) t.outerHTML = tabsHTML(); };

  /* ---------- Ein Auftrag läuft ---------- */
  let abbruch = false;
  const pruefe = () => { if (abbruch) throw "abbruch"; };
  const tippen = async text => { S.eingabe = ""; for (const z of text) { pruefe(); S.eingabe += z; const f = $("[data-eingabe]"); if (f) { f.textContent = S.eingabe; f.classList.add("getippt"); } await warte(ruhig ? 0 : 28); } await warte(ruhig ? 50 : 350); S.eingabe = ""; };
  const anruf = async (m, zeilen, sek) => {
    m.zeilen = []; m.laeuft = true; m.klein = "00:00"; hinzu(m);
    let s = 0; const uhr = setInterval(() => { s++; m.klein = `${zwei(Math.floor(s / 60))}:${zwei(s % 60)}`; const k = $(`[data-karte="${m.id}"] [data-klein]`); if (k) k.textContent = m.klein; }, ruhig ? 1000 : 1000 * 12 / sek);
    try { for (const z of zeilen) { await warte(ruhig ? 200 : 1600); pruefe(); m.zeilen.push(z); ersetzen(m); } await warte(ruhig ? 200 : 1200); }
    finally { clearInterval(uhr); }
    m.laeuft = false; m.klein = `${zwei(Math.floor(sek / 60))}:${zwei(sek % 60)}`; ersetzen(m);
  };
  const erlaubnis = () => new Promise(res => { S.frage = res; });
  const ABLAUF = {
    async zahnarzt() {
      await sagt("Klar, Thomas. Du hast Dienstag und Donnerstag vormittags frei – ich gebe das an dein Telefon-Büro.");
      S.arbeitet = "telefon"; kopfAktualisieren();
      await anruf({ typ: "karte", art: "anruf", id: "k1", titel: "Anruf · Zahnarztpraxis Muster" }, ["<b>Covered:</b> Guten Tag, ich rufe für Thomas Muster an – er bräuchte nächste Woche einen Kontrolltermin, gern vormittags.", "<b>Praxis:</b> Dienstag um 9:30 Uhr wäre frei.", "<b>Covered:</b> Perfekt, bitte eintragen. Vielen Dank!"], 102);
      S.arbeitet = null; kopfAktualisieren();
      hinzu({ typ: "karte", art: "erledigt", id: "e1", titel: `Erledigt: Dienstag, ${datum(1)}, 9:30 Uhr`, zeilen: ["Zahnarztpraxis Muster · Kontrolle", "Steht in deinem Kalender – ich erinnere dich am Vortag."] });
      S.kalender.push({ t: 1, z: "9:30", ti: "Zahnarzt · Kontrolle", o: "Zahnarztpraxis Muster", neu: true }); neuMelden("kalender");
      S.nachrichten.unshift({ von: "Telefon-Büro", icon: "telefon", text: `Zahnarzttermin gebucht: Dienstag, ${datum(1)}, 9:30 Uhr.`, zeit: "jetzt", neu: true }); neuMelden("nachrichten");
      return true;
    },
    async tisch() {
      await sagt("Gern! Die Trattoria Muster ist neu für mich – bei neuen Kontakten frage ich vorher.");
      hinzu({ typ: "karte", art: "frage", id: "f2", titel: "Darf Covered die Trattoria Muster anrufen?", zeilen: ["Einmalig für diese Reservierung. Du kannst das jederzeit ändern."], knoepfe: true });
      let wacht = 0;
      const ja = await Promise.race([erlaubnis(), new Promise((_, nein) => { wacht = setInterval(() => { if (abbruch) nein("abbruch"); }, 150); })]).finally(() => clearInterval(wacht));
      const f = S.chat.find(m => m.id === "f2"); f.knoepfe = false; f.zeilen = [ja ? "✓ Erlaubt – nur für diese Reservierung." : "Abgelehnt."]; ersetzen(f);
      if (!ja) { await sagt("Alles klar, dann rufe ich nicht an. Sag Bescheid, wenn ich es doch tun soll."); return false; }
      S.arbeitet = "telefon"; kopfAktualisieren();
      await anruf({ typ: "karte", art: "anruf", id: "k2", titel: "Anruf · Trattoria Muster" }, ["<b>Covered:</b> Guten Tag, ich hätte gern für Freitag einen Tisch für vier Personen, gegen 19:30 Uhr.", "<b>Trattoria:</b> Freitag, 19:30 Uhr – geht klar. Auf welchen Namen?", "<b>Covered:</b> Auf Muster. Grazie!"], 48);
      S.arbeitet = null; kopfAktualisieren();
      hinzu({ typ: "karte", art: "erledigt", id: "e2", titel: `Tisch reserviert: Freitag, ${datum(4)}, 19:30 Uhr`, zeilen: ["Trattoria Muster · 4 Personen", "Auf deinen Namen – steht im Kalender."] });
      S.kalender.push({ t: 4, z: "19:30", ti: "Essen · Trattoria Muster", o: "Tisch für 4 Personen", neu: true }); neuMelden("kalender");
      S.nachrichten.unshift({ von: "Telefon-Büro", icon: "telefon", text: `Tisch für vier reserviert: Freitag, ${datum(4)}, 19:30 Uhr.`, zeit: "jetzt", neu: true }); neuMelden("nachrichten");
      return true;
    },
    async max() {
      await sagt("Mache ich – ich frage Max' Covered. Ihr müsst euch um nichts kümmern.");
      S.arbeitet = "kalender"; kopfAktualisieren();
      const m = { typ: "karte", art: "zwei", id: "z3", titel: "Abstimmung mit Max", zeilen: [], laeuft: true }; hinzu(m);
      for (const z of ["<b>Dein Covered:</b> Thomas kann Mittwoch 14–16 Uhr oder Donnerstag 10–12 Uhr.", "<b>Covered von Max:</b> Donnerstag 10 Uhr passt. Max hat Raum 2 gebucht.", "<b>Dein Covered:</b> Prima – ist bei Thomas eingetragen."]) { await warte(ruhig ? 200 : 1700); pruefe(); m.zeilen.push(z); ersetzen(m); }
      await warte(ruhig ? 200 : 900); m.laeuft = false; ersetzen(m);
      S.arbeitet = null; kopfAktualisieren();
      hinzu({ typ: "karte", art: "erledigt", id: "e3", titel: `Projekttermin: Donnerstag, ${datum(3)}, 10:00 Uhr`, zeilen: ["Mit Max · Besprechungsraum 2", "In beiden Kalendern eingetragen."] });
      S.kalender.push({ t: 3, z: "10:00", ti: "Projekt mit Max", o: "Besprechungsraum 2", neu: true }); neuMelden("kalender");
      S.nachrichten.unshift({ von: "Kalender-Büro", icon: "kalender", text: `Mit Max' Covered abgestimmt: Donnerstag, ${datum(3)}, 10:00 Uhr.`, zeit: "jetzt", neu: true }); neuMelden("nachrichten");
      return true;
    },
  };
  const auftragStarten = async i => {
    const a = AUFTRAEGE[i]; if (S.laeuft) return;
    if (S.erledigt[a.id]) return;
    S.laeuft = a.id; abbruch = false; auftraegeZeichnen();
    if (S.schirm !== "app") { S.schirm = "app"; }
    if (S.tab !== "nova") { S.tab = "nova"; }
    zeichnen();
    try {
      await tippen(a.text); pruefe();
      hinzu({ typ: "ich", text: a.text }); zeichneEingabe();
      const ok = await ABLAUF[a.id]();
      if (ok) S.erledigt[a.id] = true;
      if (Object.keys(S.erledigt).length === 3) await sagt("Das war's für heute: drei Aufgaben erledigt, drei Termine im Kalender. Ich erinnere dich rechtzeitig.");
    } catch { tippenWeg(); S.arbeitet = null; S.eingabe = ""; }
    S.laeuft = null; auftraegeZeichnen(); if (S.tab === "nova") { const v = $(".vorschlaege"); if (v) zeichnenVorschlaege(); } else zeichnen();
  };
  const zeichneEingabe = () => { const f = $("[data-eingabe]"); if (f) { f.textContent = "Nachricht an Nova …"; f.classList.remove("getippt"); } };
  const zeichnenVorschlaege = () => { $$(".vorschlaege button").forEach((b, i) => b.classList.toggle("fertig", !!S.erledigt[AUFTRAEGE[i].id])); };

  /* ---------- Klicks ---------- */
  document.addEventListener("click", e => {
    let t;
    if (e.target.closest("[data-los]")) { S.schirm = "app"; S.tab = "nova"; zeichnen(); hinweis("Das ist Nova", "Sag einfach, was erledigt werden soll – rechts findest du drei Aufträge zum Ausprobieren."); return; }
    if ((t = e.target.closest("[data-tab]"))) { S.tab = t.dataset.tab; S.neu[S.tab] = 0; zeichnen(); if (S.tab === "kalender") S.kalender.forEach(k => { k.neu = false; }); if (S.tab === "nachrichten") S.nachrichten.forEach(n => { n.neu = false; }); return; }
    if ((t = e.target.closest("[data-auftrag], [data-vorschlag]"))) { auftragStarten(+(t.dataset.auftrag ?? t.dataset.vorschlag)); return; }
    if (e.target.closest("[data-erlauben]") && S.frage) { const r = S.frage; S.frage = null; r(true); return; }
    if (e.target.closest("[data-ablehnen]") && S.frage) { const r = S.frage; S.frage = null; r(false); return; }
    if ((t = e.target.closest("[data-buero]"))) { hinweis(`${t.dataset.buero[0].toUpperCase()}${t.dataset.buero.slice(1)}-Büro`, "Jedes Büro ist ein Agent mit eigener Aufgabe. Du bestimmst, was er darf."); return; }
  });

  /* ---------- „Reeder erklärt“ ---------- */
  const box = $("#erklaert"); let hinweisT = 0;
  const hinweis = (titel, text, schritt, extra = "") => {
    if (vorfuehrung.laeuft && !schritt) return;
    clearTimeout(hinweisT);
    box.innerHTML = `<div class="erklaert__kopf"><i>R</i>Reeder erklärt${schritt ? `<span>${schritt[0]} / ${schritt[1]}</span>` : ""}<button type="button" class="erklaert__zu" data-erkl-zu aria-label="Schließen">✕</button></div><h4>${titel}</h4><p>${text}</p>${extra}${schritt ? `<div class="erklaert__balken"><i style="width:${schritt[0] / schritt[1] * 100}%"></i></div>` : ""}`;
    box.hidden = false; box.style.animation = "none"; void box.offsetWidth; box.style.animation = "";
    if (!schritt && !extra) hinweisT = setTimeout(() => { box.hidden = true; }, 7000);
  };
  box.addEventListener("click", e => { if (e.target.closest("[data-erkl-zu]")) { if (vorfuehrung.laeuft) vorfuehrung.stopp = true; box.hidden = true; } if (e.target.closest("[data-erkl-start]")) starteVorfuehrung(); });

  /* ---------- Vorführung ---------- */
  const cursor = $("#cursor"), vorfuehrung = { laeuft: false, stopp: false }, SCHRITTE = 8;
  // Mauszeiger der Vorführung: erst zielen, wenn das Ziel ruhig steht, und vor dem Klick nachfassen
  const ruhigStehen = async el => { let a = el.getBoundingClientRect(); for (let i = 0; i < 15; i++) { await warte(80); const b = el.getBoundingClientRect(); if (Math.abs(a.top - b.top) < .5 && Math.abs(a.left - b.left) < .5) return; a = b; } };
  const zeigeAuf = () => { const [x, y] = cursor._ziel(); cursor._pos = [x, y]; cursor.style.transform = `translate(${x}px, ${y}px)`; };
  const angekommen = async () => { for (let i = 0; i < 40; i++) { const m = new DOMMatrix(getComputedStyle(cursor).transform), [x, y] = cursor._pos; if (Math.abs(m.e - x) < 1.5 && Math.abs(m.f - y) < 1.5) return; await warte(50); } };
  const nachfassen = async () => { if (!cursor._ziel) return; for (let n = 0; n < 4; n++) { const [x, y] = cursor._ziel(), [px, py] = cursor._pos || [x, y]; if (Math.abs(x - px) > 2 || Math.abs(y - py) > 2) zeigeAuf(); await angekommen(); const [x2, y2] = cursor._ziel(); if (Math.abs(x2 - cursor._pos[0]) <= 2 && Math.abs(y2 - cursor._pos[1]) <= 2) return; } };
  const hin = async sel => {
    if (vorfuehrung.stopp) throw 0;
    const el = typeof sel === "string" ? $(sel) : sel; if (!el) throw 0;
    await ruhigStehen(el); cursor._ziel = () => { const r = (el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el).getBoundingClientRect(); return [r.left + Math.min(r.width / 2, 80) - 4, r.top + Math.min(r.height / 2, 26) - 2]; }; zeigeAuf(); await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); await nachfassen(); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); const frisch = el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el; frisch.click(); await warte(450); };
  const bis = async (bed, max = 60000) => { const t0 = Date.now(); while (!bed()) { if (vorfuehrung.stopp) throw 0; if (Date.now() - t0 > max) throw 0; await warte(150); } };
  const zuruecksetzen = () => { abbruch = true; Object.assign(S, { schirm: "willkommen", tab: "nova", chat: [], erledigt: {}, laeuft: null, arbeitet: null, kalender: [], neu: { kalender: 0, nachrichten: 0 }, eingabe: "", frage: null }); S.nachrichten = grundNachrichten(); zeichnen(); auftraegeZeichnen(); };
  const ablauf = async () => {
    zuruecksetzen(); await warte(300);
    hinweis("Covered – dein persönliches Team", "So sieht die App für den Nutzer aus: ruhig, dunkel, mit Nova in der Mitte.", [1, SCHRITTE]); await warte(2800);
    await klick("[data-los]"); await warte(700);
    hinweis("Sag einfach, was erledigt werden soll", "Kein Formular, keine Menüs: Thomas bittet Nova um einen Zahnarzttermin.", [2, SCHRITTE]);
    await klick('[data-auftrag="0"]'); await bis(() => $('[data-karte="k1"]'));
    hinweis("Das Telefon-Büro ruft an", "Ein Agent telefoniert in natürlicher Sprache mit der Praxis – Thomas muss nichts tun.", [3, SCHRITTE]);
    await warte(1800); await klick('[data-tab="team"]'); await warte(2600); await klick('[data-tab="nova"]');
    await bis(() => S.erledigt.zahnarzt);
    hinweis("Erledigt – mit Termin im Kalender", "Nova meldet das Ergebnis, der Termin steht im Kalender, eine Erinnerung ist gesetzt.", [4, SCHRITTE]); await warte(3000);
    hinweis("Du behältst die Kontrolle", "Bei neuen Kontakten fragt Covered vorher – Thomas tippt auf „Erlauben“.", [5, SCHRITTE]);
    await klick('[data-auftrag="1"]'); await bis(() => $("[data-erlauben]")); await warte(800); await klick("[data-erlauben]");
    await bis(() => S.erledigt.tisch);
    hinweis("Agent spricht mit Agent", "Termin mit Max? Die beiden Covered stimmen sich direkt ab – ohne Hin und Her.", [6, SCHRITTE]);
    await klick('[data-auftrag="2"]'); await bis(() => S.erledigt.max && !S.laeuft); await warte(1200);
    hinweis("Alles an einem Ort", "Drei Aufgaben, drei Termine – ohne ein einziges eigenes Telefonat.", [7, SCHRITTE]);
    await klick('[data-tab="kalender"]'); await warte(3600);
    hinweis("Jetzt du", "Starte selbst einen Auftrag rechts oder tippe dich durch Team, Nachrichten und Kalender.", [8, SCHRITTE]); await warte(5000);
  };
  const vfKnopf = $("[data-vorfuehrung]");
  const starteVorfuehrung = async () => {
    if (vorfuehrung.laeuft) { vorfuehrung.stopp = true; abbruch = true; return; }
    if (S.laeuft) { abbruch = true; while (S.laeuft) await warte(100); }
    vorfuehrung.laeuft = true; vorfuehrung.stopp = false; vfKnopf.classList.add("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung anhalten"; vfKnopf.querySelector("i").textContent = "■";
    cursor.hidden = false; cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`;
    try { await ablauf(); } catch {}
    if (S.laeuft) abbruch = true;
    vorfuehrung.laeuft = false; cursor.hidden = true; vfKnopf.classList.remove("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung abspielen"; vfKnopf.querySelector("i").textContent = "▶"; box.hidden = true;
  };
  vfKnopf.addEventListener("click", starteVorfuehrung);

  /* ---------- Bühne einpassen: alles immer auf einen Blick ---------- */
  const buehne = $("[data-buehne]"), flaeche = $("[data-flaeche]");
  const einpassen = () => {
    const breite = buehne.clientWidth - 24, verfuegbar = Math.max(200, innerHeight - buehne.offsetTop - 26);
    const masse = m => { document.body.classList.toggle("quer", m === "quer"); document.body.classList.toggle("hoch", m === "hoch"); return [flaeche.offsetWidth, flaeche.offsetHeight]; };
    const [qb, qh] = masse("quer"), sq = Math.min(1.3, breite / qb, verfuegbar / qh);
    const [hb, hh] = masse("hoch"), sh = Math.min(1.3, breite / hb, verfuegbar / hh);
    const modus = sq >= sh * .85 ? "quer" : "hoch";
    const [, h] = masse(modus), sk = modus === "quer" ? sq : sh;
    flaeche.style.transform = `translateX(-50%) scale(${sk})`;
    buehne.style.height = Math.ceil(h * sk + 18) + "px";
  };
  addEventListener("resize", einpassen);

  /* ---------- Start ---------- */
  const uhrZeigen = () => { const d = new Date(); $("[data-uhr]").textContent = `${d.getHours()}:${zwei(d.getMinutes())}`; };
  uhrZeigen(); setInterval(uhrZeigen, 30000);
  zeichnen(); auftraegeZeichnen(); einpassen();
  setTimeout(() => hinweis("Covered – unsere eigene App", "Tippe im iPhone auf „Los geht's“ und gib Nova einen Auftrag – oder sieh dir alles in der Vorführung an.", null, '<button type="button" class="erklaert__start" data-erkl-start>▶ Vorführung starten</button>'), 700);
})();
