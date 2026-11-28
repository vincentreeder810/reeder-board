// Kurs- & Buchungsplattform – Beispiel (Fassung 2): Kunde bucht links im iPhone, Betreiber sieht es rechts live
// (Zeitraster-Kalender, Kennzahlen mit Verlauf, Live-Aktivität, Warteliste). „Vorführung abspielen“ zeigt den Ablauf automatisch.
// Alles läuft nur im Browser – nichts wird gespeichert.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const kuerzel = n => n.replace(/[()]/g, "").split(" ").map(x => x[0]).join("").slice(0, 2).toUpperCase();
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const FARBEN = ["#6d4aff", "#e0870b", "#14a06a", "#e5484d", "#0ea5e9", "#db2777", "#7c3aed", "#0d9488", "#ca8a04"];
  const farbe = n => FARBEN[[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % FARBEN.length];
  const av = (n, kl = "") => `<i class="${kl}" style="background:${farbe(n)}" title="${esc(n)}">${kuerzel(n)}</i>`;
  const TRAINER = { Lena: "#8b5cf6", Ole: "#d97706", Mara: "#0f9a63" };

  /* ---------- Woche und Kursplan (fiktiv) ---------- */
  const heute = new Date(), montag = new Date(heute); montag.setDate(heute.getDate() - ((heute.getDay() + 6) % 7));
  const TAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa"].map((k, i) => { const d = new Date(montag); d.setDate(montag.getDate() + i); return { k, d: d.getDate(), lang: d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }) }; });
  const heuteIdx = Math.min(5, (heute.getDay() + 6) % 7);
  const NAMEN = ["Lea B.", "Jonas K.", "Mia S.", "Paul W.", "Emma R.", "Noah F.", "Sofia L.", "Ben H.", "Clara M.", "Finn T.", "Ida N.", "Luis G.", "Marie D.", "Tom A.", "Hanna P.", "Elias V."];
  let n = 0; const leute = k => Array.from({ length: k }, () => NAMEN[n++ % NAMEN.length]);
  const DAUER = { vinyasa: 75, yin: 75, pilates: 60, kurz: 45 };
  const K = (tag, zeit, name, trainer, kap, belegt, typ = "vinyasa", warteliste = []) => ({ id: `${tag}-${zeit}`, tag, zeit, name, trainer, kap, tn: leute(belegt), warte: warteliste, typ: typ === "kurz" ? "vinyasa" : typ, dauer: DAUER[typ], preis: 18 });
  let KURSE = [
    K(0, "07:00", "Morning Flow", "Lena", 12, 7, "kurz"), K(0, "18:00", "Vinyasa Flow", "Lena", 14, 11), K(0, "19:30", "Yin Yoga", "Ole", 10, 6, "yin"),
    K(1, "09:30", "Pilates Basics", "Mara", 10, 4, "pilates"), K(1, "18:00", "Vinyasa Flow", "Lena", 14, 12), K(1, "19:30", "Yin Yoga", "Ole", 10, 10, "yin", ["Jonas K.", "Ida N."]),
    K(2, "07:00", "Morning Flow", "Lena", 12, 8, "kurz"), K(2, "12:15", "Mittags-Yoga", "Mara", 8, 5, "kurz"), K(2, "18:00", "Power Yoga", "Ole", 14, 13),
    K(3, "09:30", "Pilates Basics", "Mara", 10, 7, "pilates"), K(3, "18:00", "Vinyasa Flow", "Lena", 14, 9), K(3, "19:30", "Yin Yoga", "Ole", 10, 8, "yin"),
    K(4, "07:00", "Morning Flow", "Lena", 12, 5, "kurz"), K(4, "18:00", "Pilates Power", "Mara", 10, 10, "pilates", ["Elias V."]),
    K(5, "09:30", "Weekend Flow", "Lena", 16, 12), K(5, "12:15", "Yin & Meditation", "Ole", 12, 6, "yin"),
  ];
  const finde = id => KURSE.find(k => k.id === id);
  const ende = k => { const [h, m] = k.zeit.split(":").map(Number), e = h * 60 + m + k.dauer; return `${String(Math.floor(e / 60)).padStart(2, "0")}:${String(e % 60).padStart(2, "0")}`; };
  // Der Kunde auf dem Handy hat schon eine Buchung im vollen Kurs (für die Storno-Vorführung)
  const ICH = { name: "", buchungen: ["1-19:30"] };
  finde("1-19:30").tn[0] = "Sie (Gast)";
  let umsatz = 4212, buchungenHeute = 14;
  let FEED = [
    { wer: "Mia S.", was: "hat <b>Power Yoga</b> gebucht", wann: "vor 4 Min." },
    { wer: "Elias V.", was: "steht auf der Warteliste für <b>Pilates Power</b>", wann: "vor 12 Min." },
    { wer: "Clara M.", was: "hat eine <b>10er-Karte</b> gekauft", wann: "vor 26 Min." },
    { wer: "Ben H.", was: "hat <b>Morning Flow</b> storniert", wann: "vor 41 Min." },
  ];
  const feedNeu = (wer, was) => { FEED.unshift({ wer, was, wann: "gerade eben", neu: true }); FEED = FEED.slice(0, 6); };

  /* ---------- Studio-App (Kunde, links im iPhone) ---------- */
  const studio = $("#studio"), glas = $(".iphone__glas");
  let stTag = heuteIdx <= 1 ? 1 : heuteIdx, stReiter = "plan", blattKurs = null;
  const TAB_ICON = {
    plan: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    meine: '<svg viewBox="0 0 24 24"><path d="M6 4h12v16l-6-4-6 4z"/></svg>',
    profil: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/></svg>',
  };
  const frei = k => { const f = k.kap - k.tn.length, q = Math.min(100, k.tn.length / k.kap * 100);
    const [kl, t] = f <= 0 ? ["voll", `Ausgebucht · Warteliste ${k.warte.length}`] : f <= 2 ? ["knapp", `Nur noch ${f} ${f === 1 ? "Platz" : "Plätze"}`] : ["", `${f} Plätze frei`];
    return `<span class="kurs__frei${kl ? " kurs__frei--" + kl : ""}"><i><b style="width:${q}%"></b></i>${t}</span>`; };
  const trainerAv = t => `<span class="mini-av" style="background:${TRAINER[t]}">${t[0]}</span>`;
  const zeitKachel = k => `<div class="kurs__zeit"><span>${k.zeit}<small>${k.dauer} min</small></span></div>`;
  const stZeichnen = (oben = false) => {
    const alt = $(".st-scroll", studio)?.scrollTop || 0;
    const meine = ICH.buchungen.map(finde).filter(Boolean);
    const kopf = stReiter === "plan"
      ? `<div class="st-kopf"><img src="bilder/studio.webp" alt=""><div class="st-kopf__oben"><span class="st-kopf__logo"><i>Y</i>Muster-Yoga</span><span class="st-avatar">${ICH.name ? kuerzel(ICH.name) : "Gast"}</span></div><div class="st-kopf__text"><small>Muster-Yoga Reeder · Beispiel</small><h1>Finde deine Mitte.</h1></div></div>`
      : `<div class="st-kopf st-kopf--klein"><img src="bilder/raum.webp" alt=""><div class="st-kopf__oben"><span class="st-kopf__logo"><i>Y</i>Muster-Yoga</span></div><div class="st-kopf__text"><h1>${stReiter === "meine" ? "Deine Buchungen" : "Dein Profil"}</h1></div></div>`;
    let inhalt;
    if (stReiter === "plan") {
      const liste = KURSE.filter(k => k.tag === stTag);
      inhalt = `<div class="st-titel"><h2>Kursplan</h2><span>${TAGE[stTag].lang.split(",")[0]}</span></div>
        <div class="tage">${TAGE.map((t, i) => `<button type="button" data-st-tag="${i}" class="${i === stTag ? "ist-an" : ""}"><small>${t.k}</small><b>${t.d}</b>${KURSE.some(k => k.tag === i && ICH.buchungen.includes(k.id)) ? "<i></i>" : ""}</button>`).join("")}</div>
        ${liste.map(k => { const gebucht = ICH.buchungen.includes(k.id), voll = k.tn.length >= k.kap, aufListe = k.warte.includes(ICH.name || "Sie (Gast)");
          return `<div class="kurs kurs--${k.typ}">${zeitKachel(k)}<div><b>${esc(k.name)}</b><span class="kurs__trainer">${trainerAv(k.trainer)}${k.trainer} · ${ende(k)} Uhr</span>${frei(k)}</div>
            ${gebucht ? '<span class="st-knopf st-knopf--ok">✓ Gebucht</span>' : aufListe ? '<span class="st-knopf st-knopf--ok">Wartet</span>' : `<button type="button" class="st-knopf${voll ? " st-knopf--rand" : ""}" data-st-buchen="${k.id}">${voll ? "Warteliste" : "Buchen"}</button>`}</div>`; }).join("")}`;
    } else if (stReiter === "meine") {
      inhalt = `<div class="st-titel"><h2>Anstehend</h2><span>${meine.length} ${meine.length === 1 ? "Kurs" : "Kurse"}</span></div>` + (meine.length
        ? meine.map(k => `<div class="buchung kurs--${k.typ}">${zeitKachel(k)}<div><b>${esc(k.name)}</b><span>${TAGE[k.tag].k}, ${TAGE[k.tag].d}. · ${k.zeit}–${ende(k)} · ${k.trainer}</span></div><div class="buchung__aktionen"><button type="button" class="st-knopf st-knopf--rand">In Kalender</button><button type="button" class="st-knopf st-knopf--rand" data-st-storno="${k.id}">Stornieren</button></div></div>`).join("") + '<p class="leer-st">Kostenlos stornierbar bis 12 Stunden vorher.</p>'
        : '<p class="leer-st">Noch keine Buchungen – such dir im Kursplan etwas aus.</p>');
    } else {
      inhalt = `<div class="st-profil"><div class="st-karte"><small>Deine 10er-Karte</small><b>7 Einheiten übrig</b><small>gültig bis März · auch für Freunde nutzbar</small></div>
        <div class="buchung"><div class="kurs__zeit"><span>12<small>Kurse</small></span></div><div><b>Dieses Jahr besucht</b><span>Lieblingskurs: Vinyasa Flow mit Lena</span></div></div>
        <div class="buchung"><div class="kurs__zeit"><span>✉</span></div><div><b>Erinnerungen</b><span>2 Stunden vorher per E-Mail</span></div></div></div>`;
    }
    studio.innerHTML = `<div class="st-scroll">${kopf}<div class="st-inhalt">${inhalt}</div></div>
      <nav class="st-tabs">${[["plan", "Kurse"], ["meine", "Buchungen"], ["profil", "Profil"]].map(([r, l]) => `<button type="button" data-st-reiter="${r}" class="${r === stReiter ? "ist-an" : ""}">${TAB_ICON[r]}${l}${r === "meine" && meine.length ? `<b>${meine.length}</b>` : ""}</button>`).join("")}</nav>
      <div class="st-grund${blattKurs ? " offen" : ""}" data-st-zu></div><div class="st-blatt${blattKurs ? " offen" : ""}" data-st-blatt>${blattKurs ? blattInhalt(finde(blattKurs)) : ""}</div>`;
    const sc = $(".st-scroll", studio); sc.scrollTop = oben ? 0 : alt;
    const status = () => glas.classList.toggle("hell", sc.scrollTop > (stReiter === "plan" ? 250 : 140));
    sc.addEventListener("scroll", status, { passive: true }); status();
  };
  const blattInhalt = k => { const voll = k.tn.length >= k.kap; return `<div class="st-blatt__griff"></div>
      <div class="st-blatt__kopf kurs--${k.typ}">${zeitKachel(k)}<div><h3>${esc(k.name)}</h3><p>${TAGE[k.tag].lang} · mit ${k.trainer}${voll ? "<br>Ausgebucht – du kommst auf die Warteliste" : ""}</p></div></div>
      <label class="st-feld">Name<input data-st-name autocomplete="off" placeholder="Vor- und Nachname" value="${esc(ICH.name)}"></label><label class="st-feld">E-Mail<input data-st-mail type="email" autocomplete="off" placeholder="fuer@erinnerung.de"></label>
      ${voll ? "" : '<div class="st-zahlung"><span>Einzelstunde · vor Ort oder online</span><b>18,00 €</b></div>'}
      <button type="button" class="st-knopf st-knopf--gross" data-st-bestaetigen="${k.id}">${voll ? "Auf die Warteliste" : "Verbindlich buchen"}</button>`; };
  const stErfolg = (k, warteliste) => { $("[data-st-blatt]").innerHTML = `<div class="st-blatt__griff"></div><div class="st-erfolg"><i>✓</i><h3>${warteliste ? "Du stehst auf der Warteliste" : "Du bist dabei!"}</h3><p>${esc(k.name)} · ${TAGE[k.tag].k} ${k.zeit} Uhr mit ${k.trainer}<br>${warteliste ? "Wird ein Platz frei, rückst du automatisch nach." : "Die Erinnerung kommt 2 Stunden vorher."}</p><button type="button" class="st-knopf st-knopf--gross" data-st-zu>Fertig</button></div>`; };

  studio.addEventListener("click", e => {
    const r = e.target.closest("[data-st-reiter]"); if (r) { stReiter = r.dataset.stReiter; blattKurs = null; stZeichnen(true); return; }
    const t = e.target.closest("[data-st-tag]"); if (t) { stTag = +t.dataset.stTag; stZeichnen(); return; }
    const b = e.target.closest("[data-st-buchen]"); if (b) { blattKurs = b.dataset.stBuchen; stZeichnen(); setTimeout(() => $("[data-st-name]")?.focus({ preventScroll: true }), 350); return; }
    if (e.target.closest("[data-st-zu]")) { blattKurs = null; stZeichnen(); return; }
    const ok = e.target.closest("[data-st-bestaetigen]"); if (ok) buchen(ok.dataset.stBestaetigen, $("[data-st-name]").value.trim() || "Gast");
    const s = e.target.closest("[data-st-storno]"); if (s) stornieren(s.dataset.stStorno);
  });

  /* ---------- Gemeinsame Logik: Buchen, Warteliste, Storno ---------- */
  const buchen = (id, name) => {
    const k = finde(id); ICH.name = name; const voll = k.tn.length >= k.kap;
    if (voll) { k.warte.push(name); toast("gelb", "⏳", "Neu auf der Warteliste", `${name} – ${k.name}, ${TAGE[k.tag].k} ${k.zeit} (Platz ${k.warte.length})`); feedNeu(name, `steht auf der Warteliste für <b>${esc(k.name)}</b>`); }
    else { k.tn.push(name); ICH.buchungen.push(id); buchungenHeute++; umsatz += k.preis; toast("", "＋", "Neue Buchung", `${name} – ${k.name}, ${TAGE[k.tag].k} ${k.zeit} · ${k.tn.length}/${k.kap} belegt`); feedNeu(name, `hat <b>${esc(k.name)}</b> gebucht · 18 €`); neu = { id, name }; }
    stErfolg(k, voll); appZeichnen(true); hinweis("Rechts sehen Sie es sofort", "Die Buchung ist in derselben Sekunde in Ihrer Verwaltung – als Meldung, im Kalender, in den Kennzahlen und im Live-Verlauf.");
  };
  const stornieren = id => {
    const k = finde(id), wer = ICH.name || "Sie (Gast)"; const zeigeName = id === "1-19:30" ? "Sofia L." : wer;
    k.tn = k.tn.filter(x => x !== wer && x !== "Sie (Gast)"); ICH.buchungen = ICH.buchungen.filter(x => x !== id); umsatz -= k.preis;
    toast("gelb", "−", "Storno", `${zeigeName} – ${k.name}, ${TAGE[k.tag].k} ${k.zeit}`); feedNeu(zeigeName, `hat <b>${esc(k.name)}</b> storniert`);
    if (k.warte.length) { const nach = k.warte.shift(); k.tn.push(nach); umsatz += k.preis;
      setTimeout(() => { neu = { id, name: nach }; toast("gruen", "↑", "Automatisch nachgerückt", `${nach} hat den freien Platz – Bestätigung ist raus`); feedNeu(nach, `ist in <b>${esc(k.name)}</b> nachgerückt`); appZeichnen(true); }, 900); }
    stZeichnen(); appZeichnen(true); hinweis("Warteliste rückt automatisch nach", "Ein Platz wird frei – die erste Person auf der Warteliste bekommt ihn sofort, mit Bestätigung. Kein Telefonat, keine Lücke.");
  };

  /* ---------- Verwaltung (Betreiber, rechts) ---------- */
  const app = $("#app");
  let ansicht = "kalender", offen = null, neu = null;
  const ICONS = {
    kalender: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    kurse: '<svg viewBox="0 0 24 24"><path d="M12 4c2 2.5 2 5 0 8-2-3-2-5.5 0-8zM5 13c3 0 5.5 1.5 7 5 1.5-3.5 4-5 7-5M4 20h16"/></svg>',
    teilnehmer: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="3.5"/><path d="M3 19c0-3 3-5 6-5s6 2 6 5M16 6.5a3 3 0 0 1 0 6M18 14c2 .6 3 2.2 3 5"/></svg>',
    warteliste: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
    umsatz: '<svg viewBox="0 0 24 24"><path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/></svg>',
    einstellungen: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>',
  };
  const NAV = [["Übersicht", [["kalender", "Kalender"], ["kurse", "Kurse"], ["teilnehmer", "Teilnehmer"], ["warteliste", "Warteliste"]]], ["Studio", [["umsatz", "Umsatz"], ["einstellungen", "Einstellungen"]]]];
  const belegt = k => Math.min(k.tn.length, k.kap);
  const auslastung = (liste = KURSE) => { const p = liste.reduce((s, k) => s + belegt(k), 0), g = liste.reduce((s, k) => s + k.kap, 0); return g ? Math.round(p / g * 100) : 0; };
  const warteGesamt = () => KURSE.reduce((s, k) => s + k.warte.length, 0);
  const euro = v => v.toLocaleString("de-DE") + " €";
  // kleine Verlaufslinie für die Kennzahlen
  const spark = (werte, f) => { const max = Math.max(...werte), min = Math.min(...werte), b = 200, h = 30, x = i => i / (werte.length - 1) * b, y = v => h - 3 - (v - min) / ((max - min) || 1) * (h - 8);
    const d = werte.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" "), g = `sp${f.slice(1)}`;
    return `<svg viewBox="0 0 ${b} ${h}" preserveAspectRatio="none"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${f}" stop-opacity=".22"/><stop offset="1" stop-color="${f}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${b} ${h} L0 ${h}Z" fill="url(#${g})"/><path d="${d}" fill="none" stroke="${f}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x(werte.length - 1)}" cy="${y(werte[werte.length - 1])}" r="3" fill="${f}"/></svg>`; };
  const kpiHTML = () => [
    ["heute", "Buchungen heute", buchungenHeute, "+21 %", spark([8, 11, 9, 12, 10, 13, buchungenHeute], "#6d4aff")],
    ["aus", "Auslastung Woche", auslastung() + " %", "Ziel 75 %", spark([62, 66, 64, 70, 71, 74, auslastung()], "#14a06a")],
    ["warte", "Auf Warteliste", warteGesamt(), "rückt nach", spark([1, 3, 2, 4, 2, 3, warteGesamt()], "#e0870b")],
    ["umsatz", `Umsatz ${heute.toLocaleDateString("de-DE", { month: "long" })}`, euro(umsatz), "+12 %", spark([3100, 3350, 3290, 3620, 3800, 3990, umsatz], "#0ea5e9")],
  ].map(([id, l, w, d, s]) => `<div class="kpi"><small>${l}<em>${d}</em></small><b data-kpi="${id}">${w}</b>${s}</div>`).join("");
  // Kalender als Zeitraster 07–21 Uhr
  const STD = 40, VON = 7, BIS = 21;
  const ab = z => { const [h, m] = z.split(":").map(Number); return (h - VON) * 60 + m; };
  const evHTML = k => { const voll = k.tn.length >= k.kap, h = k.dauer / 60 * STD - 3;
    return `<div class="ev ev--${k.typ}${voll ? " ev--voll" : ""}${h < 40 ? " ev--kurz" : ""}${neu && neu.id === k.id ? " blitz" : ""}" style="top:${ab(k.zeit) / 60 * STD + 1}px;height:${h}px" data-kurs="${k.id}" role="button" tabindex="0" title="${k.zeit}–${ende(k)} · ${esc(k.name)} · ${k.trainer}">
      <b>${esc(k.name)}</b><div class="ev__fuss"><span class="stapel">${k.tn.slice(-3).map(t => av(t)).join("")}</span><span class="ev__zahl">${belegt(k)}/${k.kap}${k.warte.length ? " +" + k.warte.length : ""}</span></div></div>`; };
  const kalenderHTML = () => { const H = (BIS - VON) * STD, jetzt = heute.getHours() * 60 + heute.getMinutes() - VON * 60;
    return `<div class="kal" style="--std:${STD}px"><div></div>${TAGE.map((t, i) => `<div class="kal__tag${i === heuteIdx ? " heute" : ""}"><small>${t.k}</small><b>${t.d}</b></div>`).join("")}
      <div class="kal__zeiten" style="height:${H}px">${Array.from({ length: BIS - VON }, (_, i) => i ? `<span style="top:${i * STD}px">${String(VON + i).padStart(2, "0")}:00</span>` : "").join("")}</div>
      ${TAGE.map((_, i) => `<div class="kal__spalte${i === heuteIdx ? " heute" : ""}" style="height:${H}px">${i === heuteIdx && jetzt > 0 && jetzt < H / STD * 60 ? `<div class="jetzt" style="top:${jetzt / 60 * STD}px"></div>` : ""}${KURSE.filter(k => k.tag === i).map(evHTML).join("")}</div>`).join("")}</div>`; };
  const naechsterKurs = () => { const jetzt = heute.getHours() * 60 + heute.getMinutes() - VON * 60;
    return KURSE.filter(k => k.tag > heuteIdx || (k.tag === heuteIdx && ab(k.zeit) > jetzt)).sort((a, b) => a.tag - b.tag || ab(a.zeit) - ab(b.zeit))[0] || KURSE[0]; };
  const seiteHTML = () => { const k = naechsterKurs(), q = belegt(k) / k.kap, U = 2 * Math.PI * 22;
    const typen = [["vinyasa", "Yoga Flow", "#6d4aff"], ["yin", "Yin Yoga", "#e0870b"], ["pilates", "Pilates", "#14a06a"]].map(([t, l, f]) => ({ l, f, w: KURSE.filter(x => x.typ === t).reduce((s, x) => s + belegt(x), 0) }));
    const summe = typen.reduce((s, t) => s + t.w, 0), R = 2 * Math.PI * 48; let off = 0;
    return `<div class="naechster" data-kurs="${k.id}" role="button" tabindex="0"><small>Als Nächstes · ${k.tag === heuteIdx ? "heute" : TAGE[k.tag].k}</small><h3>${esc(k.name)}</h3><p>${k.zeit}–${ende(k)} Uhr · mit ${k.trainer} · Raum Ost</p>
        <div class="naechster__unten"><span class="stapel">${k.tn.slice(0, 5).map(t => av(t)).join("")}</span><div class="ring"><svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="22" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="5"/><circle cx="27" cy="27" r="22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(U * Math.min(1, q)).toFixed(1)} ${U.toFixed(1)}"/></svg><span>${belegt(k)}/${k.kap}</span></div></div></div>
      <div class="karte"><div class="karte__kopf"><h3>Belegung nach Kursart</h3><small>diese Woche</small></div><div class="donut"><svg class="donut__kreis" viewBox="0 0 120 120" role="img" aria-label="Auslastung ${auslastung()} Prozent"><circle cx="60" cy="60" r="48" fill="none" stroke="#f1f0f6" stroke-width="14"/><g transform="rotate(-90 60 60)">${typen.map(t => { const l = t.w / summe * R, s = `<circle cx="60" cy="60" r="48" fill="none" stroke="${t.f}" stroke-width="14" stroke-dasharray="${Math.max(0, l - 3).toFixed(1)} ${R.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`; off += l; return s; }).join("")}</g><text x="60" y="61" text-anchor="middle" class="donut__zahl">${auslastung()} %</text><text x="60" y="77" text-anchor="middle" class="donut__text">Auslastung</text></svg>
        <ul>${typen.map(t => `<li><i style="background:${t.f}"></i><span>${t.l}</span><b>${t.w}</b><em>${Math.round(t.w / summe * 100)} %</em></li>`).join("")}</ul></div></div>
      <div class="karte"><div class="karte__kopf"><h3>Live-Aktivität</h3><small><span style="color:var(--gruen)">●</span> live</small></div><div class="feed">${FEED.map(f => `<div class="feed__punkt${f.neu ? " neu" : ""}">${av(f.wer)}<div><b>${esc(f.wer)}</b> ${f.was}<small>${f.wann}</small></div></div>`).join("")}</div></div>`; };
  const gruss = () => { const h = heute.getHours(); return h < 11 ? "Guten Morgen" : h < 18 ? "Guten Tag" : "Guten Abend"; };
  const kopf = (titel, unter, knoepfe = "") => `<div class="kopfzeile"><div>${unter}<h2>${titel}</h2></div><div class="knoepfe">${knoepfe}</div></div>`;
  const tnZelle = t => `<div class="tn">${av(t)}<div>${esc(t)}<small>${t === "Sie (Gast)" ? "Gastbuchung" : t.toLowerCase().replace(/[^a-z]/g, "") + "@beispiel.de"}</small></div></div>`;
  const INHALT = {
    kalender: () => `${kopf(`${gruss()}, Studio-Leitung`, `<p class="kopfzeile__gruss">${TAGE[heuteIdx].lang} · ${KURSE.filter(k => k.tag === heuteIdx).length} Kurse heute</p>`, '<button type="button" class="knopf knopf--hell">＋ Kurs</button><button type="button" class="knopf" data-erinnern>✉ Erinnerungen senden</button>')}
      <div class="kpis">${kpiHTML()}</div>
      <div class="raster"><div class="karte karte--kal"><div class="karte__kopf"><h3>Woche ${TAGE[0].d}.–${TAGE[5].d}. ${montag.toLocaleDateString("de-DE", { month: "long" })}</h3><small><span class="chip">Yoga Flow</span> <span class="chip chip--orange">Yin</span> <span class="chip chip--gruen">Pilates</span></small></div>${kalenderHTML()}</div>
        <div class="seite">${seiteHTML()}</div></div>`,
    kurse: () => `${kopf("Kurse", '<p class="kopfzeile__gruss">16 Termine diese Woche</p>', '<button type="button" class="knopf">＋ Kurs anlegen</button>')}<div class="karte"><table class="tabelle"><thead><tr><th>Kurs</th><th>Termin</th><th>Trainer</th><th>Belegung</th><th>Warteliste</th></tr></thead><tbody>${KURSE.map(k => `<tr><td><b>${esc(k.name)}</b></td><td>${TAGE[k.tag].k} ${k.zeit}–${ende(k)}</td><td><span class="kurs__trainer">${trainerAv(k.trainer)}${k.trainer}</span></td><td>${belegt(k)}/${k.kap}</td><td>${k.warte.length ? `<span class="chip chip--orange">${k.warte.length} wartend</span>` : "–"}</td></tr>`).join("")}</tbody></table></div>`,
    teilnehmer: () => { const alle = [...new Set(KURSE.flatMap(k => k.tn))]; return `${kopf("Teilnehmer", `<p class="kopfzeile__gruss">${alle.length} aktiv diese Woche</p>`, '<button type="button" class="knopf knopf--hell">Export</button>')}<div class="karte"><table class="tabelle"><thead><tr><th>Name</th><th>Kurse diese Woche</th><th>Tarif</th></tr></thead><tbody>${alle.map((t, i) => `<tr><td>${tnZelle(t)}</td><td>${KURSE.filter(k => k.tn.includes(t)).length}</td><td><span class="chip${i % 3 ? " chip--gruen" : ""}">${i % 3 ? "10er-Karte" : "Monatsabo"}</span></td></tr>`).join("")}</tbody></table></div>`; },
    warteliste: () => `${kopf("Warteliste", '<p class="kopfzeile__gruss">rückt bei Storno automatisch nach</p>')}<div class="karte"><table class="tabelle"><thead><tr><th>Kurs</th><th>Termin</th><th>Wartend</th></tr></thead><tbody>${KURSE.filter(k => k.warte.length).map(k => `<tr><td><b>${esc(k.name)}</b></td><td>${TAGE[k.tag].k} ${k.zeit}</td><td>${k.warte.map((w, i) => `<span class="chip chip--orange">${i + 1}. ${esc(w)}</span>`).join(" ")}</td></tr>`).join("") || '<tr><td colspan="3">Niemand wartet.</td></tr>'}</tbody></table></div>`,
    umsatz: () => `${kopf("Umsatz", '<p class="kopfzeile__gruss">Einzelstunden, Karten und Abos</p>')}<div class="kpis">${kpiHTML()}</div><div class="karte"><table class="tabelle"><thead><tr><th>Posten</th><th>Anzahl</th><th>Betrag</th></tr></thead><tbody><tr><td>Einzelstunden</td><td>${Math.round(umsatz * .32 / 18)}</td><td>${euro(Math.round(umsatz * .32))}</td></tr><tr><td>10er-Karten</td><td>9</td><td>${euro(1350)}</td></tr><tr><td>Monatsabos</td><td>18</td><td>${euro(umsatz - Math.round(umsatz * .32) - 1350)}</td></tr></tbody></table></div>`,
    einstellungen: () => `${kopf("Einstellungen", '<p class="kopfzeile__gruss">So arbeitet Ihr Studio automatisch</p>')}<div class="einst">${[["Erinnerung vor dem Kurs", "2 Stunden vorher per E-Mail und SMS", true], ["Warteliste automatisch", "Freie Plätze gehen sofort an die nächste Person", true], ["Stornofrist", "Kostenlos bis 12 Stunden vorher", true], ["Online-Zahlung", "PayPal, Karte – oder vor Ort", false]].map(([a, b, an]) => `<label><span><b>${a}</b><small>${b}</small></span><span class="schalter${an ? " an" : ""}" data-schalter></span></label>`).join("")}</div>`,
  };
  const appZeichnen = lebendig => {
    const alt = $$("[data-kpi]").reduce((o, el) => ({ ...o, [el.dataset.kpi]: el.textContent }), {}), altScroll = $(".inhalt", app)?.scrollTop || 0, altAnsicht = app.dataset.ansicht;
    app.innerHTML = `<nav class="nav"><div class="nav__marke"><i>Y</i><div><b>Muster-Yoga</b><small>Studio-Verwaltung</small></div></div>
        ${NAV.map(([g, liste]) => `<p class="nav__gruppe">${g}</p>${liste.map(([v, l]) => `<button type="button" data-nav="${v}" class="${v === ansicht ? "ist-an" : ""}" title="${l}">${ICONS[v]}<span>${l}</span>${v === "warteliste" && warteGesamt() ? `<b>${warteGesamt()}</b>` : ""}</button>`).join("")}`).join("")}
        <div class="nav__fuss"><span class="tn">${av("Studio Leitung")}</span><div><b>Studio-Leitung</b><small>Muster-Yoga Reeder</small></div></div></nav>
      <div class="haupt"><div class="haupt__oben"><div class="suche"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>Kurse, Teilnehmer suchen …<kbd>⌘K</kbd></div><button type="button" class="glocke" aria-label="Benachrichtigungen"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/></svg>${TOASTS.length || FEED.some(f => f.neu) ? "<i></i>" : ""}</button><span class="avatar">SL</span></div>
        <div class="inhalt">${INHALT[ansicht]()}</div><div class="toasts" data-toasts></div><div class="detail${offen ? " offen" : ""}" data-detail>${offen ? detailHTML(finde(offen)) : ""}</div></div>`;
    app.dataset.ansicht = ansicht;
    if (altAnsicht === ansicht) $(".inhalt", app).scrollTop = altScroll;
    toastsZurueck();
    if (lebendig) $$("[data-kpi]").forEach(el => { if (alt[el.dataset.kpi] && alt[el.dataset.kpi] !== el.textContent) { el.classList.add("neu"); setTimeout(() => el.classList.remove("neu"), 1400); } });
    FEED.forEach(f => { f.neu = false; });
    setTimeout(() => { neu = null; }, 50);
  };
  const detailHTML = k => `<div class="detail__kopf"><div><h3>${esc(k.name)}</h3><small>${TAGE[k.tag].lang} · ${k.zeit}–${ende(k)} · ${k.trainer}</small></div><button type="button" class="detail__zu" data-detail-zu aria-label="Schließen">✕</button></div>
      <div class="belegung"><b>${belegt(k)}</b><span> von ${k.kap} Plätzen belegt${k.warte.length ? ` · ${k.warte.length} auf der Warteliste` : ""}</span><div class="belegung__balken"><i style="width:${Math.min(100, k.tn.length / k.kap * 100)}%"></i></div></div>
      <h4>Teilnehmer · Anwesenheit</h4>${k.tn.map(t => `<div class="tn${neu && neu.name === t ? " neu" : ""}">${av(t)}<div>${esc(t)}<small>${neu && neu.name === t ? "gerade gebucht" : "10er-Karte"}</small></div><input type="checkbox" aria-label="${esc(t)} anwesend"></div>`).join("")}
      <h4>Warteliste</h4>${k.warte.length ? k.warte.map((t, i) => `<div class="tn">${av(t)}<div>${i + 1}. ${esc(t)}<small>rückt automatisch nach</small></div></div>`).join("") : '<p style="color:var(--grau);font-size:13px">Niemand wartet.</p>'}
      <div style="display:flex;gap:8px;margin-top:18px"><button type="button" class="knopf" data-erinnern>✉ Erinnerung senden</button><button type="button" class="knopf knopf--hell">Nachricht an alle</button></div>`;
  // Meldungen überleben das Neuzeichnen
  let TOASTS = [];
  const toast = (art, icon, titel, text) => { const t = { art, icon, titel, text, id: String(Math.random()).slice(2) }; TOASTS.push(t); if (TOASTS.length > 3) TOASTS.shift(); toastsZurueck(); setTimeout(() => { TOASTS = TOASTS.filter(x => x !== t); const el = $(`[data-toast="${t.id}"]`); if (el) { el.classList.add("raus"); setTimeout(toastsZurueck, 380); } }, 5200); };
  const toastsZurueck = () => { const z = $("[data-toasts]"); if (z) z.innerHTML = TOASTS.map(t => `<div class="toast${t.art ? " toast--" + t.art : ""}" data-toast="${t.id}"><i>${t.icon}</i><div><b>${esc(t.titel)}</b><span>${esc(t.text)}</span></div></div>`).join(""); };

  app.addEventListener("click", e => {
    const nv = e.target.closest("[data-nav]"); if (nv) { ansicht = nv.dataset.nav; offen = null; appZeichnen(); return; }
    const k = e.target.closest("[data-kurs]"); if (k && !e.target.closest("[data-detail]")) { offen = k.dataset.kurs; appZeichnen(); hinweis("Alles zu einem Kurs", "Teilnehmer abhaken, Warteliste sehen, Erinnerung oder Nachricht senden – mit einem Klick."); return; }
    if (e.target.closest("[data-detail-zu]")) { offen = null; appZeichnen(); return; }
    if (e.target.closest("[data-erinnern]")) { const kk = offen ? finde(offen) : null, zahl = kk ? kk.tn.length : KURSE.filter(x => x.tag === heuteIdx).reduce((s, x) => s + x.tn.length, 0);
      toast("gruen", "✉", "Erinnerungen verschickt", kk ? `${zahl} Teilnehmer – ${kk.name}, ${TAGE[kk.tag].k} ${kk.zeit}` : `${zahl} Teilnehmer der heutigen Kurse`); feedNeu("Studio Leitung", `hat <b>${zahl} Erinnerungen</b> verschickt`); appZeichnen(true);
      hinweis("Erinnerungen automatisch", "Weniger Leerplätze: Jeder bekommt 2 Stunden vorher eine Erinnerung – automatisch oder per Klick."); return; }
    const s = e.target.closest("[data-schalter]"); if (s) s.classList.toggle("an");
  });
  app.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-kurs]")) { e.preventDefault(); e.target.click(); } });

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

  /* ---------- Schmaler Bildschirm: Kunde oder Betreiber zeigen ---------- */
  const zeige = seite => { document.body.dataset.zeige = seite; $$("[data-seite]").forEach(b => b.setAttribute("aria-selected", b.dataset.seite === seite)); };
  $$("[data-seite]").forEach(b => b.addEventListener("click", () => zeige(b.dataset.seite)));
  zeige("kunde");
  const schmal = () => false; // Handy und Verwaltung stehen in jedem Format nebeneinander

  /* ---------- Bühne einpassen: alles immer auf einen Blick ---------- */
  const buehne = $("[data-buehne]"), flaeche = $("[data-flaeche]");
  const einpassen = () => {
    const breite = buehne.clientWidth - 16, verfuegbar = Math.max(200, innerHeight - buehne.offsetTop - 22);
    const masse = m => { document.body.classList.toggle("quer", m === "quer"); document.body.classList.toggle("hoch", m === "hoch"); return [flaeche.offsetWidth, flaeche.offsetHeight]; };
    const [qb, qh] = masse("quer"), sq = Math.min(1, breite / qb, verfuegbar / qh);
    const [hb, hh] = masse("hoch"), sh = Math.min(1, breite / hb, verfuegbar / hh);
    const modus = sq >= sh * .85 ? "quer" : "hoch";
    const [, h] = masse(modus), sk = modus === "quer" ? sq : sh;
    flaeche.style.transform = `translateX(-50%) scale(${sk})`;
    buehne.style.height = Math.ceil(h * sk + 14) + "px";
  };
  addEventListener("resize", einpassen);
  if (window.ResizeObserver) new ResizeObserver(einpassen).observe(document.querySelector(".leiste"));
  einpassen();

  /* ---------- Vorführung: Mauszeiger klickt sich durch den Ablauf ---------- */
  const cursor = $("#cursor");
  const vorfuehrung = { laeuft: false, stopp: false };
  // Mauszeiger der Vorführung: erst zielen, wenn das Ziel ruhig steht (weiches Scrollen, Animationen), und vor dem Klick nachfassen
  const ruhigStehen = async el => { let a = el.getBoundingClientRect(); for (let i = 0; i < 15; i++) { await warte(80); const b = el.getBoundingClientRect(); if (Math.abs(a.top - b.top) < .5 && Math.abs(a.left - b.left) < .5) return; a = b; } };
  const zeigeAuf = () => { const [x, y] = cursor._ziel(); cursor._pos = [x, y]; cursor.style.transform = `translate(${x}px, ${y}px)`; };
  const angekommen = async () => { for (let i = 0; i < 40; i++) { const m = new DOMMatrix(getComputedStyle(cursor).transform), [x, y] = cursor._pos; if (Math.abs(m.e - x) < 1.5 && Math.abs(m.f - y) < 1.5) return; await warte(50); } };
  const nachfassen = async () => { if (!cursor._ziel) return; for (let n = 0; n < 4; n++) { const [x, y] = cursor._ziel(), [px, py] = cursor._pos || [x, y]; if (Math.abs(x - px) > 2 || Math.abs(y - py) > 2) zeigeAuf(); await angekommen(); const [x2, y2] = cursor._ziel(); if (Math.abs(x2 - cursor._pos[0]) <= 2 && Math.abs(y2 - cursor._pos[1]) <= 2) return; } };
  const hin = async sel => {
    if (vorfuehrung.stopp) throw 0;
    const el = typeof sel === "string" ? $(sel) : sel; if (!el) throw 0;
    el.scrollIntoView({ block: "nearest", behavior: ruhig ? "auto" : "smooth" }); await warte(300);
    for (const x of document.querySelectorAll("*")) { const s = getComputedStyle(x); if (s.overflowX === "hidden" && x.scrollLeft) x.scrollLeft = 0; if (s.overflowY === "hidden" && x.scrollTop) x.scrollTop = 0; } // versteckte Container nicht verschieben
    await ruhigStehen(el); cursor._ziel = () => { const r = (el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el).getBoundingClientRect(); return [r.left + r.width / 2 - 4, r.top + r.height / 2 - 2]; }; zeigeAuf(); await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); await nachfassen(); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); const frisch = el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el; frisch.click(); await warte(450); };
  const tippe = async (sel, text) => { const el = await hin(sel); el.focus({ preventScroll: true }); for (const z of text) { if (vorfuehrung.stopp) throw 0; el.value += z; await warte(ruhig ? 0 : 55); } };
  const SCHRITTE = 9;
  const ablauf = async () => {
    stReiter = "plan"; stTag = 1; blattKurs = null; ICH.name = ""; stZeichnen(true); ansicht = "kalender"; offen = null; appZeichnen();
    if (schmal()) zeige("kunde");
    hinweis("So bucht Ihr Kunde", "Links das Handy Ihrer Kundin: Sie öffnet Ihre Studio-App und sieht den Kursplan der Woche.", [1, SCHRITTE]); await warte(2400);
    await klick('[data-st-tag="1"]');
    hinweis("Kurs wählen", "Freie Plätze stehen direkt dabei – „Nur noch 2 Plätze“ motiviert zum Buchen.", [2, SCHRITTE]);
    await klick('[data-st-buchen="1-18:00"]');
    hinweis("Zwei Felder, fertig", "Kein Konto, kein Passwort: Name und E-Mail reichen.", [3, SCHRITTE]);
    await tippe("[data-st-name]", "Anna Muster"); await tippe("[data-st-mail]", "anna@beispiel.de"); await warte(300);
    await klick('[data-st-bestaetigen="1-18:00"]'); await warte(900);
    if (schmal()) { zeige("betreiber"); await warte(600); }
    hinweis("… und Sie sehen es sofort", "Meldung, Kalender, Kennzahlen und Live-Verlauf: Die Buchung ist in derselben Sekunde in Ihrer Verwaltung.", [4, SCHRITTE]); await warte(2800);
    await klick('.kal [data-kurs="1-18:00"]');
    hinweis("Alles zu einem Kurs", "Teilnehmerliste mit Anwesenheit, Warteliste und Nachrichten – Anna steht schon drin.", [5, SCHRITTE]); await warte(2600);
    await klick("[data-detail-zu]");
    if (schmal()) { zeige("kunde"); await warte(500); }
    if (blattKurs) await klick('[data-st-blatt] [data-st-zu]');
    hinweis("Jemand sagt ab", "Eine andere Kundin storniert ihren Platz im ausgebuchten Yin Yoga.", [6, SCHRITTE]);
    await klick('[data-st-reiter="meine"]'); await warte(500);
    await klick('[data-st-storno="1-19:30"]'); await warte(700);
    if (schmal()) { zeige("betreiber"); await warte(500); }
    hinweis("Die Warteliste rückt nach – automatisch", "Jonas war Erster auf der Warteliste: Er bekommt den Platz sofort und eine Bestätigung. Keine Lücke, kein Telefonat.", [7, SCHRITTE]); await warte(3200);
    await klick(".kopfzeile [data-erinnern]");
    hinweis("Erinnerungen mit einem Klick", "Oder automatisch 2 Stunden vorher – das senkt die Zahl der Leerplätze spürbar.", [8, SCHRITTE]); await warte(2600);
    await klick('[data-nav="warteliste"]'); await warte(1400); await klick('[data-nav="kalender"]');
    hinweis("Jetzt Sie", "Klicken Sie selbst: Kurs buchen, stornieren, Kurse im Kalender öffnen. Alles bleibt in Ihrem Browser.", [9, SCHRITTE]); await warte(4500);
  };
  const vfKnopf = $("[data-vorfuehrung]");
  vfKnopf.addEventListener("click", async () => {
    if (vorfuehrung.laeuft) { vorfuehrung.stopp = true; return; }
    vorfuehrung.laeuft = true; vorfuehrung.stopp = false; vfKnopf.classList.add("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung anhalten"; vfKnopf.querySelector(".vorfuehrung__icon").textContent = "■";
    cursor.hidden = false; cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`;
    try { await ablauf(); } catch {}
    vorfuehrung.laeuft = false; cursor.hidden = true; vfKnopf.classList.remove("laeuft"); $("[data-vorfuehrung-text]").textContent = "Vorführung abspielen"; vfKnopf.querySelector(".vorfuehrung__icon").textContent = "▶";
    box.hidden = true;
  });

  stZeichnen(); appZeichnen();
  setTimeout(() => hinweis("Links Kunde, rechts Sie", "Buchen Sie links einen Kurs – oder starten Sie oben die Vorführung."), 900);
})();
