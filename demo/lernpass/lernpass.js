// Lernpass – Produkt-Demo: Lernstoff erfassen, Rechercheauftrag mit KI-Rückmeldung, Karteikarten, Tagesziel und Serie.
// Die KI-Antworten sind vorbereitet und erscheinen „getippt“. Alles bleibt im Browser – nichts wird gespeichert.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const warte = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- Bildschirm auf Glasgröße skalieren (393 Punkte breit wie ein echtes iPhone) ---------- */
  const glas = $(".iphone__glas"), schirm = $("#schirm");
  const passe = () => { const s = glas.clientWidth / 393 || 1; schirm.style.transform = `scale(${s})`; schirm.style.height = `${glas.clientHeight / s}px`; };
  new ResizeObserver(passe).observe(glas); passe();

  /* ---------- Beispielinhalte ---------- */
  const BEISPIEL = "Bei der Fotosynthese wandeln Pflanzen Lichtenergie in chemische Energie um. In den Chloroplasten der Blattzellen fängt der grüne Farbstoff Chlorophyll das Sonnenlicht ein. Über winzige Spaltöffnungen an der Blattunterseite nimmt die Pflanze Kohlenstoffdioxid aus der Luft auf, über die Wurzeln Wasser. Daraus baut sie mithilfe der Lichtenergie Traubenzucker (Glukose) auf und gibt Sauerstoff ab: 6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂. Die Fotosynthese ist die Grundlage fast aller Nahrungsketten.";
  const KARTEN_FOTO = [
    { stufe: "kern", f: "Was passiert bei der Fotosynthese – in einem Satz?", a: "Pflanzen wandeln Lichtenergie in chemische Energie um und bauen aus CO₂ und Wasser Traubenzucker auf." },
    { stufe: "kern", f: "Woher stammt der Kohlenstoff im Traubenzucker?", a: "Aus dem Kohlenstoffdioxid der Luft – es gelangt über die Spaltöffnungen ins Blatt." },
    { stufe: "kern", f: "Wie lautet die Gesamtgleichung der Fotosynthese?", a: "6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂" },
    { stufe: "wichtig", f: "Wo in der Zelle findet die Fotosynthese statt?", a: "In den Chloroplasten – dort fängt das Chlorophyll das Licht ein." },
    { stufe: "wichtig", f: "Was gibt die Pflanze als Nebenprodukt ab?", a: "Sauerstoff (O₂) – genau den, den wir atmen." },
    { stufe: "kontext", f: "Warum ist die Fotosynthese für fast alle Lebewesen wichtig?", a: "Sie ist die Grundlage fast aller Nahrungsketten und liefert Sauerstoff." },
  ];
  const KARTEN_ZELLE = [
    { stufe: "kern", f: "Welche Aufgabe haben die Mitochondrien?", a: "Sie sind die Kraftwerke der Zelle und gewinnen Energie aus Nährstoffen." },
    { stufe: "kern", f: "Was haben Pflanzenzellen, Tierzellen aber nicht?", a: "Zellwand, Chloroplasten und eine große Vakuole." },
    { stufe: "wichtig", f: "Wo liegt die Erbinformation der Zelle?", a: "Im Zellkern – als DNA in den Chromosomen." },
  ];
  const STUFE = { kern: "Kern", wichtig: "Wichtig", kontext: "Kontext" };

  /* ---------- Zustand ---------- */
  const neuerZustand = () => ({
    reiter: "start", coins: 200, serie: 4, zielHeute: 8, zielMax: 10, gelernt: 148, modulDa: false, feier: false, serieHeute: false,
    neu: { phase: "eingabe", titel: "", text: "", antwort: "", schritte: 0, chat: [] },
    deck: { karten: KARTEN_ZELLE.slice(), i: 0, offen: false },
  });
  let S = neuerZustand();
  let mid = 0, aktiv = 0; // Nachrichtennummer, laufende Tipp-Animationen

  /* ---------- Bausteine ---------- */
  const ICON = {
    muenze: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#FFD23F" stroke="#C99A00" stroke-width="1.6"/><circle cx="12" cy="12" r="6" fill="none" stroke="#C99A00" stroke-width="1.4"/><path d="M12 9v6" stroke="#8A6400" stroke-width="1.8" stroke-linecap="round"/></svg>',
    flamme: '<svg viewBox="0 0 24 24"><path d="M12 2c1 3.5 5.2 5.6 5.2 11.2a5.2 5.2 0 0 1-10.4 0c0-2.7 1.3-4.3 2.7-5.6.2 1.8 1 2.9 2.1 3.3C11.1 8.4 10.9 5 12 2z" fill="#FF8A2A"/><path d="M12 13c1.5 1 2.1 2.2 2.1 3.4a2.1 2.1 0 0 1-4.2 0c0-1.2.7-2.4 2.1-3.4z" fill="#FFD23F"/></svg>',
    bot: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#fff"/><circle cx="9" cy="10.5" r="1.4" fill="#17243F"/><circle cx="15" cy="10.5" r="1.4" fill="#17243F"/><path d="M8.6 14.2c1.9 1.9 4.9 1.9 6.8 0" fill="none" stroke="#17243F" stroke-width="1.6" stroke-linecap="round"/></svg>',
  };
  const TABS = [
    ["start", "Start", '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'],
    ["neu", "Neu", '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'],
    ["lernen", "Lernen", '<rect x="8" y="3" width="12" height="16" rx="2.5"/><path d="M5 6.5V19a2 2 0 0 0 2 2h9"/>'],
    ["spiele", "Spiele", '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 4v4.5M12 15.5V20M4 12h4.5M15.5 12H20"/>'],
    ["profil", "Profil", '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/>'],
  ];
  const STATUS = '<div class="status" aria-hidden="true"><b>9:41</b><span class="status__insel"></span><span class="status__icons"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 16 12"><path d="M8 11.5 1 4.6a10 10 0 0 1 14 0z"/></svg><svg viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="18" height="9" rx="2"/><rect x="24.6" y="4.5" width="1.8" height="4" rx=".9" opacity=".45"/></svg></span></div>';
  // Lerninsel im Stil der 3D-Welt der App
  const INSEL = `<svg class="insel" viewBox="0 0 393 388" aria-hidden="true"><defs><linearGradient id="erde" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C97A3D"/><stop offset="1" stop-color="#8E4F22"/></linearGradient></defs>
    <g fill="#fff" opacity=".95"><ellipse cx="350" cy="212" rx="34" ry="16"/><ellipse cx="372" cy="200" rx="22" ry="16"/><ellipse cx="34" cy="318" rx="40" ry="18"/><ellipse cx="62" cy="306" rx="24" ry="18"/></g>
    <g class="insel__schweben">
      <path d="M48 268 Q196 304 345 268 L226 368 Q196 386 166 368Z" fill="url(#erde)"/><path d="M196 300 L226 368 Q210 378 196 380Z" fill="#7a421b" opacity=".35"/>
      <ellipse cx="196" cy="274" rx="150" ry="36" fill="#1F8A49"/><ellipse cx="196" cy="262" rx="150" ry="36" fill="#2BA55B"/><ellipse cx="190" cy="258" rx="118" ry="24" fill="#33B163"/>
      <path d="M144 254 L196 266 L248 254 L248 260 L196 272 L144 260Z" fill="#1E7FC4"/><path d="M148 252 L196 262 L196 234 L148 224Z" fill="#FFFDF4"/><path d="M196 262 L244 252 L244 224 L196 234Z" fill="#F1EEDF"/>
      <path d="M156 236l30 6M156 243l30 6M206 242l30-6M206 249l30-6" stroke="#9fd0f5" stroke-width="2" stroke-linecap="round"/>
      <rect x="88" y="236" width="9" height="22" rx="2" fill="#8E4F22"/><path d="M92 168 L62 242 L122 242Z" fill="#5CCB7E"/><path d="M92 168 L92 242 L122 242Z" fill="#2BA55B"/>
      <rect x="117" y="256" width="7" height="16" rx="2" fill="#8E4F22"/><path d="M120 210 L100 260 L140 260Z" fill="#5CCB7E"/><path d="M120 210 L120 260 L140 260Z" fill="#2BA55B"/>
      <rect x="296" y="232" width="9" height="24" rx="2" fill="#8E4F22"/><path d="M300 172 L272 238 L328 238Z" fill="#5CCB7E"/><path d="M300 172 L300 238 L328 238Z" fill="#2BA55B"/>
      <rect x="262" y="214" width="4" height="40" fill="#9AA8C0"/><circle cx="264" cy="208" r="20" fill="#E5484D"/><circle cx="264" cy="208" r="13" fill="#fff"/><circle cx="264" cy="208" r="6" fill="#E5484D"/>
    </g></svg>`;
  const datum = new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  const ring = (wert, max, gr = 84) => { const r = 34, U = 2 * Math.PI * r, q = Math.min(1, wert / max);
    return `<div class="lp-ring" style="width:${gr}px;height:${gr}px"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" fill="none" stroke="rgba(23,36,63,.08)" stroke-width="10"/><g transform="rotate(-90 42 42)"><circle cx="42" cy="42" r="${r}" fill="none" stroke="${q >= 1 ? "#2BA55B" : "#FF8A2A"}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(U * q).toFixed(1)} ${U.toFixed(1)}"/></g></svg><span>${wert}<small>von ${max}</small></span></div>`; };
  const phasen = n => `<div class="lp-phasen">${[1, 2, 3, 4].map(i => `<i class="${i < n ? "fertig" : i === n ? "jetzt" : ""}"></i>`).join("")}</div><p class="lp-phasen-text">Phase ${n} von 4 · <b>${["Erfassen", "Recherchieren", "Lernen", "Festigen"][n - 1]}</b></p>`;
  const kiText = m => m.anim ? `<p data-tippen="${m.id}"></p>` : `<p>${esc(m.text)}</p>`;

  /* ---------- Bildschirme ---------- */
  const SEITEN = {
    start: () => {
      const z = S.zielHeute >= S.zielMax;
      return `<div class="lp-himmel">${INSEL}<div class="lp-kopf"><div><small>${datum}</small><h1>Hallo<br>Mia!</h1></div><div class="lp-chips"><span class="lp-chip" data-chip="coins" title="Coins">${ICON.muenze}${S.coins}</span><span class="lp-chip" data-chip="serie" title="Serie in Tagen">${ICON.flamme}${S.serie}</span><span class="lp-av" aria-label="Profil Mia">M</span></div></div></div>
        <div class="lp-glas lp-heute"><span class="lp-pille${z ? " lp-pille--rasen" : ""}">${z ? "Geschafft" : "Heute"}</span><h2>${z ? "Tagesziel erreicht – stark!" : `Noch ${S.zielMax - S.zielHeute} Karten bis zum Tagesziel`}</h2><p>${z ? `Deine Serie steht bei ${S.serie} Tagen. Morgen geht’s weiter.` : `Deine Serie: ${S.serie} Tage. Bleib dran!`}</p>${ring(S.zielHeute, S.zielMax)}
          <button type="button" class="lp-knopf lp-knopf--breit${z ? " lp-knopf--rasen" : ""}" data-a="zuLernen">${z ? "Freiwillig weiterlernen" : "Fällige Karten lernen"}</button></div>
        <div class="lp-glas lp-module"><h3>Deine Module</h3>
          ${S.modulDa ? `<button type="button" class="lp-modul${S.frisch ? " neu" : ""}" data-a="zuLernen"><i style="background:#2BA55B">F</i><span><b>Fotosynthese</b><small>Neu · 6 Karteikarten · Biologie</small><span class="lp-balken"><i style="width:${Math.round(S.deck.i / 6 * 100)}%"></i></span></span><em>${Math.round(S.deck.i / 6 * 100)} %</em></button>` : ""}
          <button type="button" class="lp-modul" data-a="zuLernen"><i style="background:#3FA9F5">Z</i><span><b>Zellbiologie</b><small>Biologie · Klausur in 12 Tagen</small><span class="lp-balken"><i style="width:72%"></i></span></span><em>72 %</em></button>
          <button type="button" class="lp-modul" data-a="spielInfo"><i style="background:#FF8A2A">E</i><span><b>Englisch Unit 4</b><small>Vokabeln · 24 Karten</small><span class="lp-balken"><i style="width:40%"></i></span></span><em>40 %</em></button>
          <button type="button" class="lp-link" data-reiter="neu">＋ Neues Modul erstellen</button></div>`;
    },
    neu: () => {
      const n = S.neu;
      const kopf = (klein, gross) => `<div class="lp-oben"><button type="button" class="lp-zurueck" data-reiter="start" aria-label="Zurück zum Start">‹</button><div><small>${klein}</small><h1>${esc(gross)}</h1></div></div>`;
      if (n.phase === "eingabe") return `${kopf("Neues Modul", "Was lernst du gerade?")}${phasen(1)}
        <label class="lp-feld">Thema<input data-feld="titel" autocomplete="off" placeholder="z. B. Fotosynthese" value="${esc(n.titel)}"></label>
        <label class="lp-feld">Dein Lernstoff<textarea data-feld="text" rows="8" placeholder="Kapitel abtippen, einfügen oder diktieren …">${esc(n.text)}</textarea></label>
        <div class="lp-zeile"><button type="button" class="lp-knopf lp-knopf--hell lp-mikro" data-a="diktat">🎤 Diktieren</button><button type="button" class="lp-knopf lp-knopf--hell" data-a="beispiel">Beispieltext</button></div>
        <button type="button" class="lp-knopf lp-knopf--breit" data-a="erfassen">Lernpass, erfass das!</button>
        <p class="lp-klein" style="text-align:center;margin-top:14px">Die KI ordnet deinen Stoff – die Antworten erarbeitest du selbst.</p>`;
      if (n.phase === "analyse") return `${kopf("Neues Modul", n.titel)}${phasen(1)}
        <div class="lp-info lp-bot"><span class="lp-bot__icon">${ICON.bot}</span><div><b>Lernpass liest deinen Text …</b><span class="tippt" aria-label="Lernpass arbeitet"><i></i><i></i><i></i></span>
          <ul class="lp-schritte">${["Kernwissen erkennen", "Karteikarten bauen", "Rechercheaufträge formulieren"].map((t, i) => `<li class="${i < n.schritte ? "ok" : i === n.schritte ? "laeuft" : ""}"><i>${i < n.schritte ? "✓" : ""}</i>${t}</li>`).join("")}</ul></div></div>`;
      const karten = KARTEN_FOTO, zahl = st => karten.filter(k => k.stufe === st).length;
      const intro = n.chat[0];
      if (n.phase === "ergebnis") return `${kopf("Neues Modul", n.titel)}${phasen(2)}
        <div class="lp-info lp-bot"><span class="lp-bot__icon">${ICON.bot}</span><div><b>Lernpass hat alles erfasst</b>${kiText(intro)}</div></div>
        <div class="lp-glas"><h2 class="lp-h2">${karten.length} Karteikarten</h2><p class="lp-klein">aus deinem Text</p>
          <div class="lp-stufen"><div><b>${zahl("kern")}</b>Kern</div><div><b>${zahl("wichtig")}</b>Wichtig</div><div><b>${zahl("kontext")}</b>Kontext</div></div>
          <div class="lp-kartenliste">${karten.map(k => `<div class="${k.stufe}"><i></i><span>${esc(k.f)}</span></div>`).join("")}</div>
          ${n.eigen ? '<p class="lp-hinweis">Im Beispiel zeigt Lernpass vorbereitete Karten zum Thema Fotosynthese – in der echten App entstehen sie aus deinem Text.</p>' : ""}</div>
        <button type="button" class="lp-knopf lp-knopf--himmel lp-knopf--breit" data-a="auftrag">Ersten Rechercheauftrag starten</button>`;
      // Rechercheauftrag mit Rückmeldung
      const fertig = n.chat.slice(1).some(m => m.von === "ki" && !m.denkt && m.art === "voll");
      return `${kopf("Rechercheauftrag 1 von 3", n.titel)}${phasen(2)}
        <div class="lp-glas lp-auftrag"><span class="lp-pille">Kernwissen</span><h2>Woher nimmt die Pflanze den Kohlenstoff, aus dem sie Zucker baut?</h2><p class="lp-klein">Schau in deinem Text nach und erklär es in eigenen Worten.</p><div class="lp-tipp">💡 Tipp: Lies den Satz über die Blattunterseite.</div></div>
        <div class="lp-chat">${n.chat.slice(1).map(m => m.von === "ich" ? `<p class="lp-ich">${esc(m.text)}</p>`
          : `<div class="lp-antwort lp-bot${m.anim || m.denkt ? "" : " fertig"}"><span class="lp-bot__icon">${ICON.bot}</span><div>${m.denkt ? '<b>Lernpass prüft …</b><span class="tippt"><i></i><i></i><i></i></span>' : `<b>${m.titel}</b>${kiText(m)}
              <div class="nach"><div class="lp-bewertung"><span class="lp-pille ${m.art === "voll" ? "lp-pille--rasen" : m.art === "teil" ? "lp-pille--sonne" : "lp-pille--himmel"}">${m.art === "voll" ? "Volltreffer" : m.art === "teil" ? "Fast komplett" : "Noch nicht"}</span>${m.coins ? `<b>+${m.coins} Coins</b>` : ""}</div>
              <button type="button" class="lp-knopf lp-knopf--rasen lp-knopf--breit" data-a="zuKarten">Weiter zu den Karteikarten</button></div>`}</div></div>`).join("")}</div>
        ${fertig ? "" : `<label class="lp-feld">Deine Antwort<textarea data-feld="antwort" rows="3" placeholder="In eigenen Worten …">${esc(n.antwort)}</textarea></label>
        <button type="button" class="lp-knopf lp-knopf--breit" data-a="pruefen">Antwort prüfen</button>`}`;
    },
    lernen: () => {
      const d = S.deck, k = d.karten[d.i], z = S.zielHeute >= S.zielMax;
      const kopf = `<div class="lp-deckkopf"><div><small>${S.modulDa ? "Fotosynthese" : "Zellbiologie"} · ${d.karten.length - d.i} fällig</small><h1 class="lp-h1">Karteikarten</h1></div><span class="lp-ziel">${ICON.flamme}${Math.min(S.zielHeute, S.zielMax)}/${S.zielMax}${z ? " ✓" : ""}</span></div>
        <div class="lp-fortschritt">${d.karten.map((_, i) => `<i class="${i < d.i ? "ok" : i === d.i ? "jetzt" : ""}"></i>`).join("")}</div>`;
      if (!k) return `${kopf}<div class="lp-glas lp-fertig"><p class="gross">🎉</p><h2 class="lp-h2">Alle fälligen Karten gelernt!</h2><p class="lp-klein" style="margin:8px 0 16px">Was gesessen hat, kommt erst in ein paar Tagen wieder.</p><button type="button" class="lp-knopf lp-knopf--himmel lp-knopf--breit" data-reiter="spiele">Lernspiel starten</button></div>`;
      return `${kopf}
        <button type="button" class="lp-karte${d.offen ? " offen" : ""}" data-a="drehen" aria-label="Karte umdrehen"><div class="lp-karte__innen">
          <div class="lp-karte__seite"><span class="lp-pille${k.stufe === "wichtig" ? " lp-pille--himmel" : k.stufe === "kontext" ? " lp-pille--rasen" : ""}" style="align-self:flex-start">${STUFE[k.stufe]}</span><p>${esc(k.f)}</p><small>Tippen zum Umdrehen</small></div>
          <div class="lp-karte__seite lp-karte__seite--hinten"><span class="lp-pille lp-pille--rasen" style="align-self:flex-start">Antwort</span><p>${esc(k.a)}</p><small>Wusstest du es?</small></div></div></button>
        ${d.offen ? '<div class="lp-bewerten"><button type="button" class="lp-knopf lp-knopf--hell" data-a="nochmal">Nochmal</button><button type="button" class="lp-knopf lp-knopf--rasen" data-a="gewusst">Gewusst</button></div>'
          : '<p class="lp-leise">Erst selbst überlegen, dann umdrehen.</p>'}`;
    },
    spiele: () => `<div class="lp-deckkopf"><div><small>Gelerntes spielerisch festigen</small><h1 class="lp-h1">Lernspiele</h1></div></div>
      <div class="lp-spiele">${[["🗣️", "Tabu", "Erklär Begriffe ohne Schlüsselwörter", "#3FA9F5"], ["💰", "Millionär", "15 Fragen bis zur Million", "#FF8A2A"], ["🎓", "Professor", "Erklär es der KI wie im Hörsaal", "#2BA55B"], ["🩺", "Patienten­gespräch", "Fachwissen im Gespräch anwenden", "#E5484D"], ["🎤", "Mündliche Prüfung", "Mit 3D-Prüfer üben", "#17243F"], ["🗓️", "Klausurplan", "Lernweg bis zum Prüfungstag", "#C99A00"]]
        .map(([i, t, s, f]) => `<button type="button" class="lp-spiel" style="background:${f}" data-a="spielInfo"><span>${i}</span><span><b>${t}</b><small>${s}</small></span></button>`).join("")}</div>`,
    profil: () => `<div class="lp-profilkopf"><span class="lp-av">M</span><div><h1 class="lp-h1">Mia</h1><p class="lp-klein">Level 3 · Entdeckerin</p></div></div>
      <div class="lp-glas"><div style="display:flex;justify-content:space-between;font-weight:800"><span>Level 3</span><span>${620 + (S.coins - 200)} / 1000 XP</span></div><div class="lp-balken"><i style="width:${Math.min(100, (620 + S.coins - 200) / 10)}%;background:var(--himmel)"></i></div></div>
      <div class="lp-werte"><div><b>${S.serie} 🔥</b><small>Tage Serie</small></div><div><b>${S.coins}</b><small>Coins</small></div><div><b>${S.gelernt}</b><small>Karten gelernt</small></div><div><b>${S.modulDa ? 4 : 3}</b><small>Module</small></div></div>
      <div class="lp-glas"><span class="lp-pille lp-pille--himmel">Klausur</span><h2 class="lp-h2" style="margin-top:8px">Bio-Klausur in 12 Tagen</h2><p class="lp-klein">Dein Lernweg bis zum Prüfungstag</p>
        <div class="lp-weg">${["Zelle", "Fotosynthese", "Atmung", "Genetik", "Probe"].map((t, i) => `<span class="${i === 0 || (i === 1 && S.zielHeute >= S.zielMax) ? "ok" : i === (S.zielHeute >= S.zielMax ? 2 : 1) ? "jetzt" : ""}"><i></i>${t}</span>`).join("")}</div></div>`,
  };

  /* ---------- Zeichnen ---------- */
  let zuletzt = "";
  const zeichne = (oben = false) => {
    const sc = $(".lp-scroll", schirm), alt = sc ? sc.scrollTop : 0, schluessel = S.reiter + S.neu.phase;
    schirm.className = "schirm" + (S.reiter === "start" ? " dunkel" : "");
    schirm.innerHTML = `${STATUS}<div class="lp-scroll${S.reiter === "start" ? " lp-scroll--start" : ""}">${SEITEN[S.reiter]()}</div>
      <nav class="lp-tabs" aria-label="Bereiche">${TABS.map(([id, l, p]) => `<button type="button" data-reiter="${id}" class="${id === S.reiter ? "ist-an" : ""}" aria-label="${l}"><svg viewBox="0 0 24 24">${p}</svg>${l}</button>`).join("")}</nav>
      ${S.feier ? feierHTML() : ""}<i class="home" aria-hidden="true"></i>`;
    const neu = $(".lp-scroll", schirm); neu.scrollTop = oben || schluessel !== zuletzt ? 0 : alt; zuletzt = schluessel;
    if (S.reiter === "start") { S.frisch = false; const st = () => schirm.classList.toggle("gescrollt", neu.scrollTop > 120); neu.addEventListener("scroll", st, { passive: true }); st(); }
    $$("[data-tippen]", schirm).forEach(el => { const m = finde(+el.dataset.tippen); if (m) { m.anim = false; tippeAus(el, m.text); } });
  };
  const finde = id => S.neu.chat.find(m => m.id === id);
  const feierHTML = () => `<div class="lp-feier"><div class="lp-feier__karte"><div class="lp-konfetti">${Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${["#FF8A2A", "#3FA9F5", "#2BA55B", "#FFD23F"][i % 4]};animation-delay:${(i % 6) * .12}s"></i>`).join("")}</div>
    <div class="lp-feier__flamme">${ICON.flamme}</div><h2>Tagesziel geschafft!</h2><p>${S.serie} Tage in Folge gelernt – deine Serie wächst.<br><b>+25 Bonus-Coins</b></p><button type="button" class="lp-knopf lp-knopf--rasen lp-knopf--breit" data-a="feierZu">Weiter</button></div></div>`;
  // Text Wort für Wort „tippen“ (bricht ab, wenn der Bildschirm neu gezeichnet wurde)
  const tippeAus = async (el, text) => {
    aktiv++;
    try {
      const sc = $(".lp-scroll", schirm), worte = text.split(/(\s+)/);
      if (ruhig) el.textContent = text;
      else for (const w of worte) { if (!el.isConnected) break; el.textContent += w; if (sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 160) sc.scrollTop = sc.scrollHeight; await warte(w.trim() ? 34 : 0); }
      el.closest(".lp-antwort")?.classList.add("fertig");
      const sc2 = $(".lp-scroll", schirm); if (sc2 && el.isConnected) sc2.scrollTo({ top: sc2.scrollHeight, behavior: ruhig ? "auto" : "smooth" });
    } finally { aktiv--; }
  };
  const meldung = text => { const t = document.createElement("div"); t.className = "lp-toast"; t.textContent = text; schirm.append(t); setTimeout(() => t.remove(), 2500); };
  const coins = n => { S.coins += n; meldung(`+${n} Coins`); };

  /* ---------- Abläufe ---------- */
  const erfassen = async () => {
    const n = S.neu;
    if (n.text.trim().length < 40) { meldung("Füg etwas mehr Stoff ein"); n.text = BEISPIEL; if (!n.titel) n.titel = "Fotosynthese"; zeichne(); return; }
    n.eigen = n.text.trim() !== BEISPIEL; if (!n.titel.trim()) n.titel = n.eigen ? "Mein Modul" : "Fotosynthese";
    n.phase = "analyse"; n.schritte = 0; zeichne(true);
    for (let i = 1; i <= 3; i++) { await warte(ruhig ? 150 : 850); n.schritte = i; if (S.reiter === "neu") zeichne(); }
    await warte(ruhig ? 100 : 500);
    n.phase = "ergebnis"; S.modulDa = true; S.frisch = true; S.deck = { karten: KARTEN_FOTO.slice(), i: 0, offen: false };
    n.chat = [{ id: ++mid, von: "ki", anim: true, text: "Aus deinem Text sind 6 Karteikarten entstanden – nach Relevanz sortiert. Das Kernwissen erarbeitest du gleich selbst mit Rechercheaufträgen, die wichtigen Karten gehst du danach durch." }];
    if (S.reiter === "neu") zeichne(true);
    hinweis("Die KI ordnet den Stoff", "Kernwissen, Wichtiges, Kontext – automatisch sortiert und gleich als Karteikarten angelegt.");
  };
  const pruefen = async () => {
    const n = S.neu, a = n.antwort.trim(); if (!a) { meldung("Schreib zuerst deine Antwort"); return; }
    const co2 = /co2|co₂|kohlen(stoff)?dioxid|luft/i.test(a), weg = /spalt|stomata|blattunterseite|öffnung/i.test(a);
    const r = co2 && weg ? { art: "voll", coins: 20, titel: "Genau so!", text: "Du hast beides erkannt: Der Kohlenstoff stammt aus dem CO₂ der Luft, und es gelangt über die Spaltöffnungen ins Blatt. Diese Kernkarte gehört jetzt dir." }
      : co2 ? { art: "teil", coins: 10, titel: "Richtig erkannt!", text: "Der Kohlenstoff stammt aus dem CO₂ der Luft – stark. Eine Sache fehlt noch: Wie kommt das CO₂ eigentlich ins Blatt? Lies den dritten Satz deines Textes noch einmal. Ich verrate es dir nicht – die Karte merkt sich die Frage für später." }
      : { art: "hilfe", coins: 0, titel: "Noch nicht ganz", text: "Kleiner Hinweis: Zucker besteht aus Kohlenstoff, Wasserstoff und Sauerstoff. Welcher der Stoffe, die die Pflanze aufnimmt, enthält Kohlenstoff? Schau dir den Satz über die Blattunterseite an – du findest es selbst." };
    n.chat.push({ id: ++mid, von: "ich", text: a }); n.antwort = "";
    const m = { id: ++mid, von: "ki", denkt: true, ...r, art: "" }; n.chat.push(m); zeichne();
    $(".lp-scroll", schirm).scrollTop = 1e5;
    await warte(ruhig ? 100 : 1300);
    Object.assign(m, r, { denkt: false, anim: true });
    if (S.reiter === "neu") zeichne(); if (r.coins) coins(r.coins);
    hinweis("Rückmeldung ohne Lösung", "Die KI erkennt, was stimmt, und gibt einen gezielten Hinweis auf das, was fehlt – wie gute Nachhilfe, rund um die Uhr.");
  };
  const gewusst = ok => {
    const d = S.deck, k = d.karten[d.i];
    if (ok) { S.gelernt++; S.zielHeute++; coins(5); } else d.karten.push(k);
    d.i++; d.offen = false;
    if (ok && S.zielHeute === S.zielMax && !S.serieHeute) { S.serieHeute = true; S.serie++; S.coins += 25; S.feier = true; }
    zeichne();
  };
  let diktatLaeuft = false;
  const diktat = async () => {
    if (diktatLaeuft) return; diktatLaeuft = true;
    const knopf = $('[data-a="diktat"]', schirm); if (knopf) { knopf.classList.add("hoert"); knopf.textContent = "● Hört zu …"; }
    S.neu.text = ""; if (!S.neu.titel) S.neu.titel = "Fotosynthese";
    const feldT = $('[data-feld="titel"]', schirm); if (feldT) feldT.value = S.neu.titel;
    for (const w of BEISPIEL.split(/(\s+)/)) { S.neu.text += w; const f = $('[data-feld="text"]', schirm); if (f) { f.value = S.neu.text; f.scrollTop = f.scrollHeight; } if (!ruhig && w.trim()) await warte(45); }
    diktatLaeuft = false; if (S.reiter === "neu" && S.neu.phase === "eingabe") zeichne();
  };

  /* ---------- Bedienung im Handy ---------- */
  schirm.addEventListener("input", e => { const f = e.target.dataset.feld; if (f) S.neu[f] = e.target.value; });
  schirm.addEventListener("click", e => {
    const r = e.target.closest("[data-reiter]"); if (r) { S.reiter = r.dataset.reiter; if (S.reiter === "neu" && S.neu.phase !== "eingabe" && S.neu.phase !== "analyse" && r.closest(".lp-module")) S.neu = { ...neuerZustand().neu }; zeichne(true); return; }
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    if (a === "zuLernen") { S.reiter = "lernen"; zeichne(true); }
    else if (a === "beispiel") { S.neu.text = BEISPIEL; if (!S.neu.titel) S.neu.titel = "Fotosynthese"; zeichne(); }
    else if (a === "diktat") diktat();
    else if (a === "erfassen") erfassen();
    else if (a === "auftrag") { S.neu.phase = "auftrag"; zeichne(true); hinweis("Fragen statt Vorsagen", "Lernpass gibt Rechercheaufträge – die Antwort erarbeitet man selbst. So bleibt Wissen wirklich hängen."); }
    else if (a === "pruefen") pruefen();
    else if (a === "zuKarten") { S.reiter = "lernen"; zeichne(true); }
    else if (a === "drehen") { S.deck.offen = !S.deck.offen; $(".lp-karte", schirm)?.classList.toggle("offen", S.deck.offen); setTimeout(() => { if (S.reiter === "lernen") zeichne(); }, ruhig ? 0 : 380); }
    else if (a === "gewusst") gewusst(true);
    else if (a === "nochmal") gewusst(false);
    else if (a === "feierZu") { S.feier = false; zeichne(); }
    else if (a === "spielInfo") meldung("Im Beispiel nur angedeutet");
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

  /* ---------- Vorführung: Mauszeiger tippt sich durch die App ---------- */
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
  const tippe = async (sel, text) => { const el = await hin(sel); el.focus({ preventScroll: true }); for (const z of text) { if (vorfuehrung.stopp) throw 0; el.value += z; el.dispatchEvent(new Event("input", { bubbles: true })); await warte(ruhig ? 0 : 60); } };
  const ruhe = async () => { do { if (vorfuehrung.stopp) throw 0; await warte(150); } while (aktiv > 0 || S.neu.phase === "analyse"); };
  const N = 8;
  const ablauf = async () => {
    S = neuerZustand(); zeichne(true);
    if (schmal()) $(".handy").scrollIntoView({ block: "start", behavior: ruhig ? "auto" : "smooth" });
    hinweis("Das ist Lernpass", "Unsere eigene Lern-App: Tagesziel, Serie und Coins auf dem Startbildschirm – damit Lernende jeden Tag wiederkommen.", [1, N]); await warte(3200);
    await klick('.lp-tabs [data-reiter="neu"]');
    hinweis("Stoff rein – in Sekunden", "Kapitel abtippen, diktieren oder einfügen. Niemand muss vorher Material oder Fragen vorbereiten.", [2, N]);
    await tippe('[data-feld="titel"]', "Fotosynthese");
    await klick('[data-a="beispiel"]'); await warte(800);
    await klick('[data-a="erfassen"]');
    hinweis("Die KI ordnet den Stoff", "Kernwissen, Wichtiges, Kontext – automatisch sortiert und gleich als Karteikarten angelegt.", [3, N]);
    await ruhe(); await warte(2200);
    await klick('[data-a="auftrag"]');
    hinweis("Fragen statt Vorsagen", "Lernpass gibt Rechercheaufträge – die Antwort erarbeitet man selbst. So bleibt Wissen wirklich hängen.", [4, N]); await warte(1800);
    await tippe('[data-feld="antwort"]', "Aus dem CO2 in der Luft.");
    await klick('[data-a="pruefen"]');
    hinweis("Rückmeldung ohne Lösung", "Die KI erkennt, was stimmt, und gibt einen gezielten Hinweis auf das, was fehlt – wie gute Nachhilfe, rund um die Uhr.", [5, N]);
    await ruhe(); await warte(2600);
    await klick('[data-a="zuKarten"]');
    hinweis("Karteikarten aus dem eigenen Stoff", "Erst überlegen, dann umdrehen und ehrlich bewerten. Was hakt, kommt wieder – was sitzt, seltener.", [6, N]); await warte(1400);
    await klick('[data-a="drehen"]'); await warte(1700);
    await klick('[data-a="gewusst"]'); await warte(700);
    await klick('[data-a="drehen"]'); await warte(1500);
    await klick('[data-a="gewusst"]'); await warte(800);
    hinweis("Dranbleiben wird belohnt", "Tagesziel geschafft, Serie verlängert, Bonus-Coins verdient – Motivation, die Schulen und Betriebe sonst mühsam erzeugen.", [7, N]); await warte(3000);
    await klick('[data-a="feierZu"]'); await klick('.lp-tabs [data-reiter="start"]'); await warte(800);
    hinweis("Jetzt Sie", "Tippen Sie sich selbst durch die App. Lernpass gibt es auch in Ihren Farben – für Schule, Ausbildung oder Weiterbildung. Alles bleibt in Ihrem Browser.", [8, N]); await warte(5000);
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
  setTimeout(() => hinweis("Probieren Sie es aus", "Tippen Sie im iPhone auf „Neu“ und lassen Sie Lernpass einen Text erfassen – oder starten Sie die Vorführung."), 900);
})();
