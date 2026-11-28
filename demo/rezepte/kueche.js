// Muster-Küche – Beispiel einer Rezept- und Inhaltsplattform: finden, kochen, merken, eigenes Rezept teilen, Redaktion gibt frei.
// Alles läuft nur im Browser, nichts wird gespeichert.
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const klein = s => s.toLocaleLowerCase("de-DE").normalize("NFD").replace(/[̀-ͯ]/g, "");

  /* ---------- Inhalte (fiktiv) ---------- */
  const KAT = {
    schnell: { name: "Schnell & einfach", kurz: "Schnell", bild: "avocado", icon: "⏱" },
    vegetarisch: { name: "Vegetarisch", kurz: "Vegetarisch", bild: "bowl", icon: "🌿" },
    pasta: { name: "Pasta", kurz: "Pasta", bild: "penne", icon: "🍝" },
    backen: { name: "Backen", kurz: "Backen", bild: "schokotorte", icon: "🥐" },
    saisonal: { name: "Herbst & Winter", kurz: "Saisonal", bild: "kuerbissuppe", icon: "🍂" },
  };
  // Bühne: Zeitlupen-Clips im Wechsel (Pexels, freie Lizenz)
  const HELD = [
    { src: "buehne-1", text: "Pilze, in Butter geschwenkt" },
    { src: "buehne-2", text: "Soße, die alles zusammenhält" },
    { src: "buehne-3", text: "Wenn die Pfanne richtig heiß ist" },
  ];
  const STORIES = [
    { titel: "Rezept des Tages", video: "story-tag", bild: "avocado", ueber: "Avocado-Toast mit pochiertem Ei", text: "In 15 Minuten auf dem Tisch – das schnellste Wow-Frühstück der Woche.", rezept: "avocado" },
    { titel: "Teig-Liebe", video: "story-teig", bild: "pizza", ueber: "Teig-Tricks fürs Wochenende", text: "Ausstechen, backen, genießen – und mit demselben Kniff wird auch der Pizzaboden perfekt.", rezept: "pizza" },
    { titel: "Suppenzeit", video: "story-suppe", bild: "kuerbissuppe", ueber: "Kürbissuppe mit Ingwer", text: "Wärmt von innen – mit frischem Ingwer und einem Klecks Kokos.", rezept: "kuerbissuppe" },
    { titel: "Bunte Bowls", video: "kat-vegetarisch", bild: "bowl", ueber: "Bunte Gemüse-Bowl", text: "Alles, was der Kühlschrank hergibt – in 25 Minuten fertig.", rezept: "bowl" },
    { titel: "Süßes", video: "kat-backen", bild: "schokotorte", ueber: "Saftige Schokoladentorte", text: "Der Klassiker für jeden Geburtstag – innen saftig, außen glänzend.", rezept: "schokotorte" },
  ];
  const FARBEN = ["#c4462a", "#4c5a33", "#d9a43a", "#6a4c93", "#2f7a8a", "#b05d7a"];
  const farbe = n => FARBEN[[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % FARBEN.length];
  const kuerzel = n => n.split(" ").map(x => x[0]).join("").slice(0, 2).toUpperCase();
  const R = (id, titel, kat, zeit, stufe, kcal, autor, sterne, anzahl, intro, zutaten, schritte, tipp = "") => ({ id, titel, bild: id, kat, zeit, stufe, kcal, autor, sterne, anzahl, intro, basis: 4, zutaten, schritte, tipp, herzen: 80 + (anzahl * 3) % 400 });
  let REZEPTE = [
    R("kuerbissuppe", "Kürbissuppe mit Ingwer", ["saisonal", "vegetarisch"], 35, "Leicht", 290, "Mia Sommer", 4.8, 126,
      "Samtig, wärmend und in einer guten halben Stunde fertig – mit frischem Ingwer und einem Klecks Kokosmilch.",
      [[1, "", "Hokkaido-Kürbis (ca. 1 kg)"], [1, "", "Zwiebel"], [20, "g", "frischer Ingwer"], [1, "", "Knoblauchzehe"], [800, "ml", "Gemüsebrühe"], [200, "ml", "Kokosmilch"], [2, "EL", "Olivenöl"], [2, "EL", "Kürbiskerne"]],
      ["Kürbis waschen, entkernen und mit Schale in Würfel schneiden. Zwiebel, Ingwer und Knoblauch fein hacken.", "Öl im Topf erhitzen, Zwiebel glasig dünsten, Ingwer und Knoblauch 1 Minute mitrösten.", "Kürbis dazugeben, mit Brühe ablöschen und 20 Minuten köcheln lassen, bis er weich ist.", "Kokosmilch einrühren, alles fein pürieren und mit Salz, Pfeffer und etwas Limette abschmecken.", "Kürbiskerne ohne Fett rösten und über die Suppe streuen."],
      "Hokkaido muss nicht geschält werden – die Schale wird beim Kochen weich."),
    R("spaghetti", "Spaghetti mit Kirschtomaten", ["pasta", "schnell", "vegetarisch"], 20, "Leicht", 520, "Paul Weber", 4.7, 98,
      "Das Lieblingsessen unter der Woche: Kirschtomaten platzen in Olivenöl auf und werden zur schnellsten Soße der Welt.",
      [[400, "g", "Spaghetti"], [500, "g", "Kirschtomaten"], [2, "", "Knoblauchzehen"], [4, "EL", "Olivenöl"], [1, "Bund", "Basilikum"], [40, "g", "Parmesan"]],
      ["Spaghetti in reichlich Salzwasser bissfest kochen.", "Knoblauch in Scheiben schneiden und im Öl sanft anbraten.", "Tomaten dazugeben und 6–8 Minuten schmoren, bis sie aufplatzen.", "Nudeln mit etwas Kochwasser untermischen, mit Basilikum und Parmesan servieren."]),
    R("penne", "Penne all'arrabbiata", ["pasta", "vegetarisch"], 25, "Leicht", 480, "Luca Romano", 4.6, 74,
      "Feurig, ehrlich, italienisch – mit Chili, Knoblauch und gutem Olivenöl.",
      [[400, "g", "Penne"], [800, "g", "stückige Tomaten"], [2, "", "Knoblauchzehen"], [1, "", "getrocknete Chili"], [3, "EL", "Olivenöl"], [0.5, "Bund", "Petersilie"]],
      ["Penne in Salzwasser al dente kochen.", "Knoblauch und Chili im Öl anschwitzen.", "Tomaten dazugeben und 15 Minuten einkochen lassen.", "Mit den Nudeln vermengen und mit Petersilie bestreuen."]),
    R("suesskartoffel", "Ofen-Süßkartoffeln mit Bohnen-Chili", ["vegetarisch"], 45, "Mittel", 560, "Clara Mertens", 4.9, 141,
      "Knusprige Süßkartoffel-Spalten aus dem Ofen, dazu ein würziges Bohnen-Chili und kühler Joghurt.",
      [[2, "", "Süßkartoffeln"], [1, "Dose", "Kidneybohnen"], [1, "Dose", "Tomaten"], [1, "", "rote Zwiebel"], [1, "TL", "Kreuzkümmel"], [150, "g", "Joghurt"]],
      ["Ofen auf 220 °C vorheizen. Süßkartoffeln in Spalten schneiden, ölen, würzen und 30 Minuten backen.", "Zwiebel würfeln und mit Kreuzkümmel anbraten.", "Bohnen und Tomaten zugeben und 15 Minuten köcheln.", "Alles mit Joghurt und frischen Kräutern anrichten."]),
    R("pizza", "Pizza mit Kirschtomaten & Basilikum", ["backen"], 40, "Mittel", 690, "Ben Hartmann", 4.8, 112,
      "Dünner Boden, knuspriger Rand – mit ein paar Tricks auch aus dem normalen Backofen.",
      [[500, "g", "Pizzateig"], [200, "g", "Tomatensoße"], [250, "g", "Mozzarella"], [250, "g", "Kirschtomaten"], [1, "Bund", "Basilikum"]],
      ["Ofen mit Blech auf höchster Stufe 30 Minuten vorheizen.", "Teig dünn ausrollen und mit Soße bestreichen.", "Mozzarella und halbierte Tomaten verteilen.", "8–10 Minuten backen und mit Basilikum belegen."]),
    R("schokotorte", "Saftige Schokoladentorte", ["backen"], 90, "Mittel", 480, "Sofia Lang", 4.9, 203,
      "Für Geburtstage und alle anderen guten Tage: innen saftig, außen mit glänzender Ganache.",
      [[200, "g", "Zartbitterschokolade"], [200, "g", "Butter"], [4, "", "Eier"], [180, "g", "Zucker"], [120, "g", "Mehl"], [200, "ml", "Sahne"]],
      ["Schokolade und Butter schmelzen.", "Eier mit Zucker schaumig schlagen, Schokolade unterziehen, Mehl unterheben.", "Bei 170 °C etwa 35 Minuten backen und auskühlen lassen.", "Sahne aufkochen, über gehackte Schokolade gießen und die Torte damit überziehen."]),
    R("pancakes", "Fluffige Pancakes", ["schnell"], 20, "Leicht", 410, "Emma Roth", 4.7, 156,
      "Sonntagmorgen in 20 Minuten – hoch, fluffig und mit Ahornsirup.",
      [[250, "g", "Mehl"], [2, "", "Eier"], [300, "ml", "Milch"], [2, "EL", "Zucker"], [2, "TL", "Backpulver"], [30, "g", "Butter"]],
      ["Trockene Zutaten mischen.", "Eier, Milch und geschmolzene Butter verquirlen und kurz unterrühren.", "In einer Pfanne kleine Pancakes von beiden Seiten goldbraun backen."]),
    R("bowl", "Bunte Gemüse-Bowl", ["vegetarisch", "schnell"], 25, "Leicht", 450, "Noah Fischer", 4.6, 67,
      "Alles, was der Kühlschrank hergibt – mit Quinoa, Hummus und einem Zitronen-Dressing.",
      [[150, "g", "Quinoa"], [1, "", "Avocado"], [1, "", "Paprika"], [100, "g", "Hummus"], [1, "", "Zitrone"], [50, "g", "Feldsalat"]],
      ["Quinoa nach Packung garen.", "Gemüse schneiden.", "Alles in Schalen anrichten und mit Zitronen-Dressing beträufeln."]),
    R("nudelbowl", "Asiatische Nudelbowl", ["schnell", "pasta"], 25, "Leicht", 530, "Finn Thomsen", 4.5, 59,
      "Mit Sesam, Frühlingszwiebeln und einer Soße, die süchtig macht.",
      [[250, "g", "Mie-Nudeln"], [3, "EL", "Sojasoße"], [1, "EL", "Sesamöl"], [2, "", "Frühlingszwiebeln"], [1, "", "Karotte"]],
      ["Nudeln garen und abschrecken.", "Soße aus Sojasoße, Sesamöl und etwas Honig rühren.", "Mit Gemüse mischen und mit Sesam bestreuen."]),
    R("erdbeertorte", "Erdbeer-Sahne-Schnitte", ["backen"], 60, "Mittel", 390, "Mia Sommer", 4.8, 88,
      "Der Sommer auf dem Blech: luftiger Biskuit, Vanillesahne und frische Erdbeeren.",
      [[4, "", "Eier"], [120, "g", "Zucker"], [120, "g", "Mehl"], [400, "ml", "Sahne"], [500, "g", "Erdbeeren"]],
      ["Biskuit backen und auskühlen lassen.", "Sahne steif schlagen.", "Biskuit mit Sahne und Erdbeeren belegen und kühlen."]),
    R("avocado", "Avocado-Toast mit pochiertem Ei", ["schnell", "vegetarisch"], 15, "Leicht", 380, "Ida Neumann", 4.6, 77,
      "Das perfekte Frühstück, wenn es schnell gehen und trotzdem besonders sein soll.",
      [[2, "Scheiben", "Sauerteigbrot"], [1, "", "Avocado"], [2, "", "Eier"], [0.5, "", "Zitrone"], [1, "Prise", "Chiliflocken"]],
      ["Brot rösten.", "Avocado mit Zitrone und Salz zerdrücken.", "Eier pochieren, auf das Brot setzen und mit Chili bestreuen."]),
    R("haehnchen", "Zitronen-Hähnchen aus dem Ofen", ["saisonal"], 50, "Mittel", 610, "Tom Albers", 4.7, 93,
      "Ein Blech, wenig Arbeit, viel Geschmack – mit Zitrone, Knoblauch und Rosmarin.",
      [[4, "", "Hähnchenschenkel"], [2, "", "Zitronen"], [6, "", "Knoblauchzehen"], [2, "Zweige", "Rosmarin"], [600, "g", "kleine Kartoffeln"]],
      ["Ofen auf 200 °C vorheizen.", "Alles mit Öl, Salz und Zitrone auf ein Blech geben.", "45 Minuten goldbraun backen."]),
  ];
  // Zusätzliche, bereits veröffentlichte Rezepte aus der Community (Startseite „Neu von der Community“)
  const COMMUNITY = ["erdbeertorte", "haehnchen", "nudelbowl"];
  const GALERIE = [["brot", "Brot"], ["smoothie", "Bowl"], ["haehnchen", "Ofengericht"]];
  const finde = id => REZEPTE.find(r => r.id === id);

  /* ---------- Zustand ---------- */
  const S = {
    merk: new Set(["schokotorte"]), portionen: {}, abgehakt: {},
    suche: { q: "", kat: "", zeit: 0, stufe: "", veg: false, sort: "beliebt" },
    teilen: null, eigene: [], letzteEingabe: null,
  };
  const neuesTeilen = () => ({ schritt: 1, foto: "", titel: "", kat: "", zeit: 0, zutaten: "", schritte: "", fehler: "" });
  S.teilen = neuesTeilen();

  /* ---------- Bausteine ---------- */
  const ICON = {
    zeit: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    stufe: '<svg viewBox="0 0 24 24"><path d="M5 19V13M12 19V8M19 19V4"/></svg>',
    herz: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    suche: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  };
  const bildUrl = r => r.eigenBild || `bilder/${r.bild}.webp`;
  const grossUrl = r => r.eigenBild || `bilder/gross/${r.bild}.webp`; // hochauflösend für Bilder über die volle Breite
  const sterne = s => `<span class="stern">★</span> ${s.toLocaleString("de-DE", { minimumFractionDigits: 1 })}`;
  const avatar = n => `<i style="background:${farbe(n)}">${kuerzel(n)}</i>`;
  const karte = (r, opt = {}) => `<article class="karte${opt.rein !== undefined ? " rein" : ""}"${opt.rein !== undefined ? ` style="--v:${(opt.rein % 4) * 70}ms"` : ""}>
      <a class="karte__bild" href="#/rezept/${r.id}"><img src="${bildUrl(r)}" alt="${esc(r.titel)}" loading="lazy">${opt.neu ? '<span class="karte__neu">Neu</span>' : ""}</a>
      <button type="button" class="herz${S.merk.has(r.id) ? " an" : ""}" data-merken="${r.id}" aria-label="${S.merk.has(r.id) ? "Von der Merkliste nehmen" : "Merken"}">${ICON.herz}</button>
      <span class="karte__kat">${KAT[r.kat[0]] ? KAT[r.kat[0]].kurz : "Community"}</span>
      <h3><a href="#/rezept/${r.id}">${esc(r.titel)}</a></h3>
      <div class="meta"><span>${ICON.zeit}${r.zeit} Min.</span><span>${r.stufe}</span><span>${r.anzahl ? `${sterne(r.sterne)} (${r.anzahl})` : "noch keine Bewertung"}</span></div>
      ${opt.autor ? `<div class="autor">${avatar(r.autor)}von ${esc(r.autor)}</div>` : ""}${opt.status || ""}
    </article>`;

  /* ---------- Suche & Vorschläge ---------- */
  const treffer = q => { const k = klein(q.trim()); if (!k) return []; return REZEPTE.filter(r => klein(r.titel + " " + r.zutaten.map(z => z[2]).join(" ") + " " + r.kat.map(x => KAT[x]?.name || "").join(" ")).includes(k)); };
  const markiere = (t, q) => { const i = klein(t).indexOf(klein(q.trim())); return i < 0 || !q.trim() ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + q.trim().length)) + "</mark>" + esc(t.slice(i + q.trim().length)); };
  const vorschlaegeZeigen = (feld, kasten) => {
    const q = feld.value; if (!q.trim()) { kasten.hidden = true; return; }
    const rz = treffer(q).slice(0, 4), kz = Object.entries(KAT).filter(([, k]) => klein(k.name).includes(klein(q.trim()))).slice(0, 2);
    kasten.innerHTML = (kz.length ? "<small>Kategorien</small>" + kz.map(([id, k]) => `<a class="vorschlag vorschlag--kat" href="#/suche?kat=${id}"><i>${k.icon}</i><div><b>${markiere(k.name, q)}</b><span>Kategorie</span></div></a>`).join("") : "")
      + (rz.length ? "<small>Rezepte</small>" + rz.map(r => `<a class="vorschlag" href="#/rezept/${r.id}" data-vorschlag="${r.id}"><img src="${bildUrl(r)}" alt=""><div><b>${markiere(r.titel, q)}</b><span>${r.zeit} Min. · ${r.stufe} · ★ ${r.sterne.toLocaleString("de-DE")}</span></div></a>`).join("") : "")
      + (rz.length || kz.length ? `<a class="vorschlaege__alle" href="#/suche?q=${encodeURIComponent(q.trim())}">Alle Ergebnisse für „${esc(q.trim())}“ →</a>` : `<div class="vorschlaege__leer">Nichts zu „${esc(q.trim())}“ gefunden – wie wäre es mit <b>Pasta</b> oder <b>Kürbis</b>?</div>`);
    kasten.hidden = false;
  };
  document.addEventListener("input", e => {
    const f = e.target.closest("[data-suchfeld]"); if (!f) return;
    vorschlaegeZeigen(f, $(`[data-vorschlaege="${f.dataset.suchfeld}"]`));
  });
  document.addEventListener("keydown", e => {
    const f = e.target.closest("[data-suchfeld]");
    if (f && e.key === "Enter") { e.preventDefault(); location.hash = `#/suche?q=${encodeURIComponent(f.value.trim())}`; }
    if (f && e.key === "Escape") $(`[data-vorschlaege="${f.dataset.suchfeld}"]`).hidden = true;
  });
  document.addEventListener("click", e => { if (!e.target.closest(".grosssuche,.kopf__suche")) $$(".vorschlaege").forEach(v => { v.hidden = true; }); });

  /* ---------- Merkliste ---------- */
  const merkZahl = () => { const b = $("[data-merkzahl]"); b.textContent = S.merk.size; b.classList.toggle("null", !S.merk.size); };
  const merken = id => {
    const an = !S.merk.has(id); an ? S.merk.add(id) : S.merk.delete(id); merkZahl();
    $$(`[data-merken="${id}"]`).forEach(b => { b.classList.toggle("an", an); b.setAttribute("aria-label", an ? "Von der Merkliste nehmen" : "Merken"); const t = b.querySelector("[data-merk-text]"); if (t) t.textContent = an ? "Gemerkt" : "Merken"; });
    const k = $(".kopf__merk"); k.classList.remove("wackeln"); void k.offsetWidth; if (an) k.classList.add("wackeln");
    if (an) hinweis("Merkliste ohne Konto", "Ein Klick aufs Herz – das Rezept liegt in der Merkliste. Mitglieder kommen so immer wieder.");
  };
  document.addEventListener("click", e => { const b = e.target.closest("[data-merken]"); if (b) { e.preventDefault(); merken(b.dataset.merken); } });

  /* ---------- Seiten ---------- */
  const seite = $("#seite");
  const neuVonCommunity = () => [...S.eigene.filter(r => r.online).map(r => r.id), ...COMMUNITY].slice(0, 3).map(finde).filter(Boolean);
  const SEITEN = {
    start() {
      const beliebt = [...REZEPTE].filter(r => !r.eigen).sort((a, b) => b.anzahl - a.anzahl).slice(0, 8), woche = finde("suesskartoffel");
      const red = [finde("pizza"), finde("schokotorte"), finde("spaghetti")];
      return `<section class="held" data-held aria-label="Willkommen">
          <div class="held__videos" aria-hidden="true"><video class="held__video ist-an" muted playsinline preload="auto" poster="bilder/gross/pizza.webp" data-held-video></video><video class="held__video" muted playsinline preload="none" data-held-video></video></div>
          <div class="held__verlauf" aria-hidden="true"></div>
          <div class="innen held__innen">
            <div class="held__text rein"><span class="dachzeile dachzeile--hell">Über 1.200 Rezepte aus der Community</span>
              <h1>Was koche ich <em>heute?</em></h1>
              <p>Rezepte von Menschen, die gern kochen – ausprobiert, bewertet und von unserer Redaktion geprüft.</p>
              <div class="grosssuche"><label class="grosssuche__feld">${ICON.suche}<input type="search" placeholder="Rezept, Zutat oder Anlass …" aria-label="Rezepte durchsuchen" data-suchfeld="gross" autocomplete="off"></label><div class="vorschlaege" data-vorschlaege="gross" hidden></div></div>
              <div class="schnellwahl schnellwahl--hell"><a href="#/suche?zeit=30">Unter 30 Minuten</a><a href="#/suche?kat=vegetarisch">Vegetarisch</a><a href="#/suche?kat=saisonal">Herbstküche</a><a href="#/suche?kat=backen">Backen am Wochenende</a></div>
            </div>
            <a class="held__woche rein" href="#/rezept/${woche.id}"><img src="${bildUrl(woche)}" alt=""><span><small>Rezept der Woche</small><b>${esc(woche.titel)}</b><em>${woche.zeit} Min. · ★ ${woche.sterne.toLocaleString("de-DE")} · ${woche.anzahl} Bewertungen</em></span></a>
          </div>
          <div class="innen held__unten" aria-hidden="true"><span class="held__clip" data-held-text>${HELD[0].text}</span><span class="held__punkte">${HELD.map((_, i) => `<i class="${i ? "" : "an"}" data-held-punkt="${i}"></i>`).join("")}</span></div>
        </section>
        <section class="innen stories" aria-label="Stories"><p class="stories__titel">Heute in der Küche <span>· zum Ansehen antippen</span></p><div class="stories__reihe">${STORIES.map((s, i) => `<button type="button" class="story rein" style="--v:${i * 70}ms" data-story="${i}"><span class="story__ring"><img src="bilder/${s.bild}.webp" alt=""></span><b>${s.titel}</b></button>`).join("")}</div></section>
        <section class="innen abschnitt"><div class="ueber rein"><div><h2>Wonach ist Ihnen?</h2><p>Tippen Sie auf eine Kategorie – dort warten die passenden Rezepte.</p></div><a href="#/suche">Alle Rezepte →</a></div>
          <div class="kategorien">${Object.entries(KAT).map(([id, k], i) => `<a class="kat rein" style="--v:${i * 80}ms" href="#/suche?kat=${id}"><video muted loop playsinline preload="none" poster="bilder/${k.bild}.webp" data-kat-video="video/kat-${id}.mp4" aria-hidden="true"></video><span><b>${k.name}</b><small>${REZEPTE.filter(r => r.kat.includes(id)).length * 37 + 12} Rezepte</small></span></a>`).join("")}</div></section>
        <section class="innen abschnitt"><div class="ueber rein"><div><span class="dachzeile">Aus der Redaktion</span><h2>Diese Woche lieben wir</h2></div></div>
          <div class="redaktion-mosaik">
            <a class="mosaik mosaik--gross rein" href="#/rezept/${red[0].id}"><img src="${grossUrl(red[0])}" alt="" loading="lazy"><span><small>Wochenend-Projekt</small><b>${esc(red[0].titel)}</b><em>„Mit diesem Trick wird der Boden wie aus dem Steinofen.“ – Ben</em></span></a>
            <a class="mosaik rein" style="--v:90ms" href="#/rezept/${red[1].id}"><img src="${bildUrl(red[1])}" alt="" loading="lazy"><span><small>Für Geburtstage</small><b>${esc(red[1].titel)}</b></span></a>
            <a class="mosaik rein" style="--v:180ms" href="#/rezept/${red[2].id}"><img src="${bildUrl(red[2])}" alt="" loading="lazy"><span><small>In 20 Minuten</small><b>${esc(red[2].titel)}</b></span></a>
          </div></section>
        <section class="innen abschnitt"><div class="ueber rein"><div><h2>Beliebt diese Woche</h2><p>Am häufigsten gekocht und am besten bewertet.</p></div><a href="#/suche">Mehr entdecken →</a></div>
          <div class="karten">${beliebt.map((r, i) => karte(r, { rein: i })).join("")}</div></section>
        <section class="innen abschnitt" id="community"><div class="ueber rein"><div><h2>Neu von der Community</h2><p>Frisch eingereicht und von der Redaktion freigegeben.</p></div><a href="#/teilen">Eigenes Rezept teilen →</a></div>
          <div class="karten karten--3" data-community>${neuVonCommunity().map((r, i) => karte(r, { autor: true, neu: !!r.eigen, rein: i })).join("")}</div></section>
        <section class="band"><div class="innen"><div class="rein"><span class="dachzeile" style="color:var(--senf)">Mitmachen</span><h2>Ihr Lieblingsrezept verdient Publikum.</h2><p>In drei Schritten eingereicht – unsere Redaktion schaut drüber und gibt es frei. Danach kocht die ganze Community mit.</p><a class="knopf" href="#/teilen">Rezept teilen</a></div>
          <ol class="rein" style="--v:120ms"><li><b>1</b>Foto und Titel</li><li><b>2</b>Zutaten – eine pro Zeile</li><li><b>3</b>Zubereitung – fertig</li></ol></div></section>`;
    },
    suche(p) {
      const s = S.suche; s.q = p.get("q") ?? s.q; if (p.has("kat")) s.kat = p.get("kat"); if (p.has("zeit")) s.zeit = +p.get("zeit");
      if (!p.has("kat") && !p.has("q") && !p.has("zeit") && p.toString() === "") { s.q = ""; s.kat = ""; s.zeit = 0; s.stufe = ""; s.veg = false; }
      const titel = s.kat && KAT[s.kat] ? KAT[s.kat].name : s.q ? `Rezepte mit „${esc(s.q)}“` : "Alle Rezepte";
      return `<section class="innen"><div class="suchkopf"><span class="dachzeile">Rezepte finden</span><h1 data-suchtitel>${titel}</h1><p>Filtern Sie nach Zeit, Schwierigkeit und Kategorie – die Liste passt sich sofort an.</p></div>
        <div class="suchraster"><aside class="filter" aria-label="Filter">
            <div><h4>Kategorie</h4><div class="chips">${[["", "Alle"], ...Object.entries(KAT).map(([id, k]) => [id, k.kurz])].map(([id, n]) => `<button type="button" class="chip${s.kat === id ? " an" : ""}" data-f-kat="${id}">${n}</button>`).join("")}</div></div>
            <div><h4>Zubereitungszeit</h4><div class="chips">${[[0, "Egal"], [20, "bis 20 Min."], [30, "bis 30 Min."], [60, "bis 60 Min."]].map(([z, n]) => `<button type="button" class="chip${s.zeit === z ? " an" : ""}" data-f-zeit="${z}">${n}</button>`).join("")}</div></div>
            <div><h4>Schwierigkeit</h4><div class="chips">${[["", "Alle"], ["Leicht", "Leicht"], ["Mittel", "Mittel"]].map(([v, n]) => `<button type="button" class="chip${s.stufe === v ? " an" : ""}" data-f-stufe="${v}">${n}</button>`).join("")}</div></div>
            <div><h4>Ernährung</h4><label class="schalter">Nur vegetarisch<input type="checkbox" data-f-veg ${s.veg ? "checked" : ""}><i></i></label></div>
          </aside>
          <div><div class="ergebnisleiste"><span data-anzahl></span><label>Sortieren: <select data-f-sort><option value="beliebt">Beliebteste</option><option value="schnell">Schnellste</option><option value="neu">Neueste</option></select></label></div>
            <div class="karten karten--3" data-ergebnisse></div></div></div></section>`;
    },
    rezept(p, id) {
      const r = finde(id); if (!r) return SEITEN.start();
      const port = S.portionen[r.id] || r.basis;
      const aehnlich = REZEPTE.filter(x => x.id !== r.id && x.kat.some(k => r.kat.includes(k)) && !x.eigen).slice(0, 4);
      const stimmen = r.eigen ? [] : [["Lea B.", 5, "Genau so gemacht – die ganze Familie war begeistert. Kommt jetzt öfter auf den Tisch."], ["Jonas K.", 5, "Super erklärt, auch für Anfänger. Ich habe etwas mehr Gewürz genommen."], ["Hanna P.", 4, "Sehr lecker! Beim nächsten Mal mache ich die doppelte Menge."]];
      return `<section class="rz-held"><img src="${grossUrl(r)}" alt="${esc(r.titel)}"><div class="rz-held__verlauf" aria-hidden="true"></div>
          <div class="innen rz-held__text"><nav class="pfad pfad--hell" aria-label="Pfad"><a href="#/">Start</a><span>›</span><a href="#/suche?kat=${r.kat[0] || ""}">${KAT[r.kat[0]] ? KAT[r.kat[0]].name : "Community"}</a><span>›</span><span>${esc(r.titel)}</span></nav>
            <span class="dachzeile dachzeile--hell">${r.kat.map(k => KAT[k] ? KAT[k].kurz : "").filter(Boolean).join(" · ") || "Community"}</span><h1>${esc(r.titel)}</h1><p>${esc(r.intro)}</p>
            <div class="autor autor--hell">${avatar(r.autor)}<span>von <b>${esc(r.autor)}</b>${r.anzahl ? ` · ${sterne(r.sterne)} aus ${r.anzahl} Bewertungen` : " · gerade veröffentlicht"}</span></div></div></section>
        <section class="innen"><div class="rz-leiste"><div class="rz-fakten"><div><small>Zubereitung</small><b>${r.zeit} Min.</b></div><div><small>Schwierigkeit</small><b>${r.stufe}</b></div><div><small>pro Portion</small><b>${r.kcal ? r.kcal + " kcal" : "–"}</b></div><div><small>Gemerkt</small><b>${(r.herzen + (S.merk.has(r.id) ? 1 : 0)).toLocaleString("de-DE")}×</b></div></div>
            <div class="aktionen"><button type="button" class="knopf knopf--merken${S.merk.has(r.id) ? " an" : ""}" data-merken="${r.id}">${ICON.herz}<span data-merk-text>${S.merk.has(r.id) ? "Gemerkt" : "Merken"}</span></button><button type="button" class="knopf knopf--rand" data-meldung="Link kopiert – zum Teilen mit Freunden.">Teilen</button><button type="button" class="knopf knopf--rand" data-meldung="Druckansicht ist in dieser Demo nicht aktiv.">Drucken</button></div></div>
        <div class="rezept-inhalt"><aside class="zutaten"><div class="zutaten__kopf"><h2>Zutaten</h2><div class="portionen"><button type="button" data-port="-1" aria-label="Weniger Portionen">−</button><span data-port-zahl>${port} Portionen</span><button type="button" data-port="1" aria-label="Mehr Portionen">+</button></div></div>
            <div data-zutaten>${zutatenHTML(r, port)}</div></aside>
          <div class="zubereitung"><h2>Zubereitung</h2><ol>${r.schritte.map(s => `<li><p>${esc(s)}</p></li>`).join("")}</ol>${r.tipp ? `<div class="tipp"><b>Tipp:</b><span>${esc(r.tipp)}</span></div>` : ""}</div></div>
        ${stimmen.length ? `<div class="stimmen"><div class="ueber"><h2>Das sagen andere</h2></div><div class="stimmen__liste">${stimmen.map(([n, s, t]) => `<div class="stimme"><span class="stern">${"★".repeat(s)}${"☆".repeat(5 - s)}</span><p>${esc(t)}</p><div class="autor">${avatar(n)}${esc(n)}</div></div>`).join("")}</div></div>` : ""}
        ${aehnlich.length ? `<div class="abschnitt"><div class="ueber"><h2>Das könnte auch schmecken</h2></div><div class="karten">${aehnlich.map(x => karte(x)).join("")}</div></div>` : ""}</section>`;
    },
    teilen() {
      const t = S.teilen;
      const stufe = (n, name) => `<li class="${t.schritt === n ? "an" : t.schritt > n ? "fertig" : ""}"><i>${t.schritt > n ? "✓" : n}</i>${name}</li>`;
      let inhalt;
      if (t.schritt === 1) inhalt = `<div class="feld"><span>Foto <small>– aus Ihrer Galerie</small></span><div class="fotowahl">${GALERIE.map(([b, n]) => `<label><input type="radio" name="foto" value="${b}" ${t.foto === b ? "checked" : ""} data-t-foto><img src="bilder/${b}.webp" alt="${n}"></label>`).join("")}<label class="fotowahl__eigen"><input type="file" accept="image/*" data-t-datei><b>＋</b>Eigenes Foto</label></div></div>
          <label class="feld"><span>Titel</span><input type="text" data-t-titel value="${esc(t.titel)}" placeholder="z. B. Omas Apfelkuchen" maxlength="60"></label>
          <div class="feld"><span>Kategorie</span><div class="chips">${Object.entries(KAT).map(([id, k]) => `<button type="button" class="chip${t.kat === id ? " an" : ""}" data-t-kat="${id}">${k.kurz}</button>`).join("")}</div></div>
          <div class="feld"><span>Zubereitungszeit</span><div class="chips">${[15, 30, 45, 60, 90].map(z => `<button type="button" class="chip${t.zeit === z ? " an" : ""}" data-t-zeit="${z}">${z === 90 ? "90+ Min." : z + " Min."}</button>`).join("")}</div></div>`;
      else if (t.schritt === 2) inhalt = `<label class="feld"><span>Zutaten <small>– eine pro Zeile, Menge zuerst (für 4 Portionen)</small></span><textarea data-t-zutaten placeholder="500 g Dinkelmehl&#10;1 Würfel Hefe&#10;…">${esc(t.zutaten)}</textarea></label>`;
      else inhalt = `<label class="feld"><span>Zubereitung <small>– ein Schritt pro Zeile</small></span><textarea data-t-schritte placeholder="Hefe in lauwarmem Wasser auflösen.&#10;…">${esc(t.schritte)}</textarea></label>
          <label class="schalter" style="margin-bottom:22px">Ich habe das Rezept selbst gekocht und das Foto gemacht.<input type="checkbox" data-t-ok checked><i></i></label>`;
      return `<section class="innen teilen"><div><span class="dachzeile">Mitmachen</span><h1>Rezept teilen</h1><p class="teilen__lead">Drei kurze Schritte – danach schaut unsere Redaktion drüber und gibt es frei.</p>
          <ol class="stufen">${stufe(1, "Foto & Titel")}${stufe(2, "Zutaten")}${stufe(3, "Zubereitung")}</ol>
          <div class="formular">${inhalt}<div class="formular__fuss"><span class="fehler" data-t-fehler>${esc(t.fehler)}</span><span style="display:flex;gap:10px;margin-left:auto">${t.schritt > 1 ? '<button type="button" class="knopf knopf--rand" data-t-zurueck>Zurück</button>' : ""}<button type="button" class="knopf${t.schritt === 3 ? "" : " knopf--dunkel"}" data-t-weiter>${t.schritt === 3 ? "Zur Prüfung einreichen" : "Weiter"}</button></span></div></div></div>
        <aside class="vorschau" data-vorschau>${vorschauHTML()}</aside></section>`;
    },
    eingereicht() {
      const r = S.letzteEingabe ? finde(S.letzteEingabe) : null; if (!r) return SEITEN.teilen();
      return `<section class="innen"><div class="danke"><div class="danke__zeichen">✓</div><h1>Danke, Anna!</h1><p>„${esc(r.titel)}“ ist eingereicht. Unsere Redaktion prüft jedes Rezept, bevor es online geht – meist in wenigen Minuten.</p>
        <ol class="verlauf" data-verlauf><li class="fertig"><b>Eingereicht</b><small>gerade eben</small></li><li class="${r.online ? "fertig" : "laeuft"}"><b>Prüfung durch die Redaktion</b><small>${r.online ? "erledigt" : "läuft"}</small></li><li class="${r.online ? "fertig" : ""}"><b>Veröffentlicht</b><small>${r.online ? "für alle sichtbar" : "folgt"}</small></li></ol>
        <div class="redaktion"><div><div class="redaktion__kopf"><i>R</i>Einblick: So prüft die Redaktion</div><div class="pruefungen" data-pruefungen>${pruefungenHTML(r, r.online ? 5 : 0)}</div></div><div class="redaktion__status${r.online ? " frei" : ""}" data-redaktion-status>${r.online ? "✓ Freigegeben von Lisa (Redaktion)" : "Wird geprüft …"}</div></div>
        <div class="danke__knoepfe"><a class="knopf" href="#/rezept/${r.id}" data-zum-rezept ${r.online ? "" : "hidden"}>Zum Rezept</a><a class="knopf knopf--rand" href="#/" data-zur-startseite>Zur Startseite</a></div></div></section>`;
    },
    profil(p, reiter = "rezepte") {
      const eigene = [...S.eigene.slice().reverse(), finde("erdbeertorte"), finde("kuerbissuppe")].filter(Boolean);
      const merk = [...S.merk].map(finde).filter(Boolean);
      return `<section class="innen"><div class="profilkopf"><span class="avatar">AM</span><div><h1>Anna Muster</h1><p>Hobbyköchin aus Musterstadt · dabei seit 2023</p></div>
          <div class="zahlen"><div><b>${eigene.length}</b><small>Rezepte</small></div><div><b data-profil-merk>${merk.length}</b><small>Gemerkt</small></div><div><b>38</b><small>Bewertungen</small></div></div></div>
        <nav class="reiter"><a href="#/profil" class="${reiter === "rezepte" ? "an" : ""}">Meine Rezepte</a><a href="#/merkliste" class="${reiter === "merk" ? "an" : ""}">Merkliste (${merk.length})</a></nav>
        ${reiter === "merk" ? (merk.length ? `<div class="karten">${merk.map(r => karte(r)).join("")}</div>` : '<div class="leer"><b>Noch nichts gemerkt</b>Tippen Sie bei einem Rezept auf das Herz.</div>')
          : `<div class="karten">${eigene.map(r => karte(r, { status: r.eigen && !r.online ? '<span class="status status--pruefung">⏳ Wird geprüft</span>' : '<span class="status status--online">● Online</span>' })).join("")}</div>`}</section>`;
    },
  };
  const zutatenHTML = (r, port) => r.zutaten.map((z, i) => { const id = `${r.id}-${i}`; return `<label class="zutat"><input type="checkbox" data-abhaken="${id}" ${S.abgehakt[id] ? "checked" : ""}><i></i><b>${menge(z[0], z[1], port / r.basis)}</b><span>${esc(z[2])}</span></label>`; }).join("");
  const BRUCH = { 0.25: "¼", 0.5: "½", 0.75: "¾" };
  const menge = (m, einheit, f) => {
    if (!m) return einheit || "";
    let v = m * f, t;
    if ((einheit === "g" || einheit === "ml") && v >= 50) t = String(Math.round(v / 10) * 10);
    else if (einheit === "g" || einheit === "ml") t = String(Math.round(v));
    else { const q = Math.round(v * 4) / 4, g = Math.floor(q), r = +(q - g).toFixed(2); t = q === 0 ? "¼" : (g ? String(g) : "") + (r ? (g ? " " : "") + BRUCH[r] : ""); }
    return `${t}${einheit ? " " + einheit : ""}`;
  };
  const zeilen = t => t.split("\n").map(x => x.trim()).filter(Boolean);
  const vorschauHTML = () => {
    const t = S.teilen, z = zeilen(t.zutaten), s = zeilen(t.schritte);
    return `<small>So sieht Ihr Rezept aus</small><article class="karte"><span class="karte__bild">${t.foto ? `<img src="${t.foto.startsWith("blob:") ? t.foto : `bilder/${t.foto}.webp`}" alt="">` : '<span class="leerbild">Foto wählen</span>'}</span>
      <span class="karte__kat">${t.kat ? KAT[t.kat].kurz : "Kategorie"}</span><h3>${t.titel ? esc(t.titel) : "Ihr Rezepttitel"}</h3><div class="meta"><span>${ICON.zeit}${t.zeit ? t.zeit + " Min." : "– Min."}</span><span>${z.length} Zutaten</span><span>${s.length} Schritte</span></div>
      <div class="autor">${avatar("Anna Muster")}von Anna Muster</div>${z.length ? `<ul class="vorschau__liste">${z.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join("")}${z.length > 5 ? `<li>… und ${z.length - 5} weitere</li>` : ""}</ul>` : ""}</article>`;
  };
  const PRUEF = r => [["Foto vorhanden", !!r.bild || !!r.eigenBild], [`${r.zutaten.length} Zutaten mit Menge`, r.zutaten.length > 1], [`${r.schritte.length} Schritte`, r.schritte.length > 0], ["Keine Werbelinks", true], ["Titel passt zum Inhalt", true]];
  const pruefungenHTML = (r, bis) => PRUEF(r).map(([n], i) => `<span class="${i < bis ? "ok" : ""}">${esc(n)}</span>`).join("");

  /* ---------- Suche: Ergebnisse ---------- */
  const ergebnisse = () => {
    const s = S.suche, k = klein(s.q.trim());
    let l = REZEPTE.filter(r => (!s.kat || r.kat.includes(s.kat)) && (!s.zeit || r.zeit <= s.zeit) && (!s.stufe || r.stufe === s.stufe) && (!s.veg || r.kat.includes("vegetarisch")) && (!k || klein(r.titel + " " + r.zutaten.map(z => z[2]).join(" ")).includes(k)) && (!r.eigen || r.online));
    l = l.sort((a, b) => s.sort === "schnell" ? a.zeit - b.zeit : s.sort === "neu" ? (b.eigen ? 1 : 0) - (a.eigen ? 1 : 0) : b.anzahl - a.anzahl);
    const z = $("[data-ergebnisse]"); if (!z) return;
    z.innerHTML = l.length ? l.map(r => karte(r, { neu: !!r.eigen })).join("") : '<div class="leer" style="grid-column:1/-1"><b>Keine Treffer</b>Lockern Sie einen Filter – oder teilen Sie das fehlende Rezept selbst.</div>';
    $("[data-anzahl]").innerHTML = `<b>${l.length}</b> ${l.length === 1 ? "Rezept" : "Rezepte"}${s.q ? ` für „${esc(s.q)}“` : ""}`;
    const sel = $("[data-f-sort]"); if (sel) sel.value = s.sort;
  };
  document.addEventListener("click", e => {
    const s = S.suche; let t;
    if ((t = e.target.closest("[data-f-kat]"))) { s.kat = t.dataset.fKat; $$("[data-f-kat]").forEach(b => b.classList.toggle("an", b === t)); $("[data-suchtitel]").innerHTML = s.kat ? KAT[s.kat].name : s.q ? `Rezepte mit „${esc(s.q)}“` : "Alle Rezepte"; ergebnisse(); }
    else if ((t = e.target.closest("[data-f-zeit]"))) { s.zeit = +t.dataset.fZeit; $$("[data-f-zeit]").forEach(b => b.classList.toggle("an", b === t)); ergebnisse(); }
    else if ((t = e.target.closest("[data-f-stufe]"))) { s.stufe = t.dataset.fStufe; $$("[data-f-stufe]").forEach(b => b.classList.toggle("an", b === t)); ergebnisse(); }
  });
  document.addEventListener("change", e => {
    if (e.target.matches("[data-f-veg]")) { S.suche.veg = e.target.checked; ergebnisse(); }
    if (e.target.matches("[data-f-sort]")) { S.suche.sort = e.target.value; ergebnisse(); }
    if (e.target.matches("[data-abhaken]")) S.abgehakt[e.target.dataset.abhaken] = e.target.checked;
  });

  /* ---------- Rezeptseite: Portionen ---------- */
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-port]"); if (!b) return;
    const id = aktuelleRoute().id, r = finde(id); if (!r) return;
    const p = Math.max(1, Math.min(12, (S.portionen[id] || r.basis) + +b.dataset.port)); S.portionen[id] = p;
    $("[data-port-zahl]").textContent = `${p} ${p === 1 ? "Portion" : "Portionen"}`;
    $("[data-zutaten]").innerHTML = zutatenHTML(r, p); $$(".zutat").forEach(z => z.classList.add("neu-menge"));
    hinweis("Mengen rechnen mit", "Portionen ändern – alle Zutaten passen sich an. Kleine Details, die eine Plattform angenehm machen.");
  });
  document.addEventListener("click", e => { const b = e.target.closest("[data-meldung]"); if (b) meldung("ℹ", b.dataset.meldung); });

  /* ---------- Rezept teilen ---------- */
  const teilenNeu = () => { const v = $("[data-vorschau]"); if (v) v.innerHTML = vorschauHTML(); };
  document.addEventListener("input", e => {
    const t = S.teilen;
    if (e.target.matches("[data-t-titel]")) { t.titel = e.target.value; teilenNeu(); }
    if (e.target.matches("[data-t-zutaten]")) { t.zutaten = e.target.value; teilenNeu(); }
    if (e.target.matches("[data-t-schritte]")) { t.schritte = e.target.value; teilenNeu(); }
  });
  document.addEventListener("change", e => {
    if (e.target.matches("[data-t-foto]")) { S.teilen.foto = e.target.value; teilenNeu(); }
    if (e.target.matches("[data-t-datei]") && e.target.files[0]) { S.teilen.foto = URL.createObjectURL(e.target.files[0]); $$("[data-t-foto]").forEach(r => { r.checked = false; }); teilenNeu(); meldung("📷", "Ihr Foto ist übernommen – es bleibt nur in Ihrem Browser."); }
  });
  document.addEventListener("click", e => {
    const t = S.teilen; let b;
    if ((b = e.target.closest("[data-t-kat]"))) { t.kat = b.dataset.tKat; $$("[data-t-kat]").forEach(x => x.classList.toggle("an", x === b)); teilenNeu(); }
    else if ((b = e.target.closest("[data-t-zeit]"))) { t.zeit = +b.dataset.tZeit; $$("[data-t-zeit]").forEach(x => x.classList.toggle("an", x === b)); teilenNeu(); }
    else if (e.target.closest("[data-t-zurueck]")) { t.schritt--; t.fehler = ""; zeichnen(); }
    else if (e.target.closest("[data-t-weiter]")) {
      const fehlt = t.schritt === 1 ? (!t.foto ? "Bitte ein Foto wählen." : t.titel.trim().length < 3 ? "Bitte einen Titel eingeben." : !t.kat ? "Bitte eine Kategorie wählen." : !t.zeit ? "Bitte die Zeit wählen." : "")
        : t.schritt === 2 ? (zeilen(t.zutaten).length < 2 ? "Bitte mindestens zwei Zutaten eintragen." : "") : (zeilen(t.schritte).length < 1 ? "Bitte mindestens einen Schritt eintragen." : "");
      if (fehlt) { t.fehler = fehlt; $("[data-t-fehler]").textContent = fehlt; return; }
      t.fehler = "";
      if (t.schritt < 3) { t.schritt++; zeichnen(); if (t.schritt === 2) hinweis("Einfach für Mitglieder", "Eine Zutat pro Zeile – kein kompliziertes Formular. Rechts sieht man sofort, wie das Rezept später aussieht."); return; }
      einreichen();
    }
  });
  const einreichen = () => {
    const t = S.teilen, id = "eigen-" + Date.now().toString(36);
    const r = { id, titel: t.titel.trim(), bild: t.foto.startsWith("blob:") ? "" : t.foto, eigenBild: t.foto.startsWith("blob:") ? t.foto : "", kat: [t.kat], zeit: t.zeit, stufe: t.zeit > 45 ? "Mittel" : "Leicht", kcal: 0, autor: "Anna Muster", sterne: 0, anzahl: 0,
      intro: "Frisch aus der Community – eingereicht von Anna.", basis: 4, zutaten: zeilen(t.zutaten).map(z => { const m = z.match(/^([\d.,½¼¾]+)\s*([a-zA-ZäöüÄÖÜ]+\.?)?\s+(.*)$/); return m && m[3] ? [parseFloat(m[1].replace(",", ".")) || 1, ["g", "kg", "ml", "l", "EL", "TL", "Prise", "Würfel", "Bund", "Dose"].includes(m[2]) ? m[2] : "", m[2] && !["g", "kg", "ml", "l", "EL", "TL", "Prise", "Würfel", "Bund", "Dose"].includes(m[2]) ? m[2] + " " + m[3] : m[3]] : [0, "", z]; }),
      schritte: zeilen(t.schritte), tipp: "", eigen: true, online: false, herzen: 0 };
    REZEPTE.push(r); S.eigene.push(r); S.letzteEingabe = id; S.teilen = neuesTeilen();
    location.hash = "#/eingereicht";
    pruefen(r);
  };
  // Simulierte Redaktion: automatische Prüfung, dann Freigabe
  const pruefen = async r => {
    hinweis("Die Redaktion prüft – teilautomatisch", "Foto, Zutaten, Schritte und Werbelinks prüft das System selbst. Die Redaktion gibt nur noch mit einem Klick frei.", vorfuehrung.laeuft ? [7, SCHRITTE] : null);
    for (let i = 1; i <= 5; i++) { await warte(ruhig ? 50 : 650); const p = $("[data-pruefungen]"); if (p) p.innerHTML = pruefungenHTML(r, i); }
    await warte(ruhig ? 50 : 900);
    r.online = true; r.anzahl = 0;
    const st = $("[data-redaktion-status]"); if (st) { st.textContent = "✓ Freigegeben von Lisa (Redaktion)"; st.classList.add("frei"); }
    const v = $("[data-verlauf]"); if (v) { v.children[1].className = "fertig"; v.children[1].querySelector("small").textContent = "erledigt"; v.children[2].className = "fertig"; v.children[2].querySelector("small").textContent = "für alle sichtbar"; }
    const z = $("[data-zum-rezept]"); if (z) z.hidden = false;
    meldung("✓", `„${r.titel}“ ist online.`, "Die Redaktion hat Ihr Rezept freigegeben.");
    if (!vorfuehrung.laeuft) hinweis("Freigegeben – und sofort sichtbar", "Das Rezept steht jetzt auf der Startseite unter „Neu von der Community“. Ihre Plattform füllt sich von selbst.");
  };

  /* ---------- Meldungen ---------- */
  let toastT = 0;
  const meldung = (icon, titel, text = "") => { const t = $("#toast"); t.innerHTML = `<i>${icon}</i><div><b>${esc(titel)}</b>${text ? `<small>${esc(text)}</small>` : ""}</div>`; t.hidden = false; t.style.animation = "none"; void t.offsetWidth; t.style.animation = ""; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 4200); };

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

  /* ---------- Bewegung: Bühne, Kategorie-Videos, sanftes Erscheinen ---------- */
  const klein2 = () => innerWidth < 760;
  let heldT = 0, heldNr = 0, beobachter = [];
  const beleben = () => {
    beobachter.forEach(b => b.disconnect()); beobachter = []; clearTimeout(heldT);
    // sanftes Erscheinen (nur Startseite)
    const reins = $$(".rein", seite);
    if (ruhig || !("IntersectionObserver" in window)) reins.forEach(e => e.classList.add("da"));
    else { const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("da"); io.unobserve(x.target); } }), { rootMargin: "0px 0px -8% 0px" }); reins.forEach(e => io.observe(e)); beobachter.push(io); setTimeout(() => { if (!$(".rein.da", seite)) reins.forEach(e => e.classList.add("da")); }, 1600); }
    // Kategorie-Videos laufen nur, solange sie zu sehen sind
    const kv = $$("[data-kat-video]", seite);
    if (kv.length && !ruhig && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => es.forEach(x => { const v = x.target; if (x.isIntersecting) { if (!v.src) v.src = v.dataset.katVideo; v.play().catch(() => {}); } else v.pause(); }), { threshold: .25 });
      kv.forEach(v => io.observe(v)); beobachter.push(io);
    }
    // Bühne
    const held = $("[data-held]", seite); if (!held) return;
    const vids = $$("[data-held-video]", held); heldNr = 0;
    if (ruhig) return;
    const quelle = i => `video/${HELD[i].src}${klein2() ? "-klein" : ""}.mp4`;
    const zeige = i => {
      const an = vids.find(v => v.classList.contains("ist-an")) || vids[0], neu = vids.find(v => v !== an) || vids[1];
      const start = v => { v.currentTime = 0; v.play().catch(() => {}); };
      if (i === 0 && !an.src) { an.src = quelle(0); start(an); }
      else { neu.src = quelle(i); neu.preload = "auto"; const los = () => { neu.removeEventListener("playing", los); neu.classList.add("ist-an"); an.classList.remove("ist-an"); setTimeout(() => an.pause(), 900); }; neu.addEventListener("playing", los); start(neu); }
      const t = $("[data-held-text]", held); if (t) { t.classList.remove("neu"); void t.offsetWidth; t.textContent = HELD[i].text; t.classList.add("neu"); }
      $$("[data-held-punkt]", held).forEach(p => p.classList.toggle("an", +p.dataset.heldPunkt === i));
      clearTimeout(heldT); heldT = setTimeout(() => { if (document.body.contains(held)) zeige((i + 1) % HELD.length); }, 7000);
    };
    zeige(0);
    const io = new IntersectionObserver(es => es.forEach(x => { const v = vids.find(v => v.classList.contains("ist-an")); if (!v) return; x.isIntersecting ? v.play().catch(() => {}) : v.pause(); }), { threshold: .1 });
    io.observe(held); beobachter.push(io);
  };

  /* ---------- Stories ---------- */
  const sa = document.createElement("div"); sa.className = "storyansicht"; sa.hidden = true; sa.setAttribute("role", "dialog"); sa.setAttribute("aria-modal", "true"); sa.setAttribute("aria-label", "Story");
  document.body.append(sa);
  let storyNr = 0, storyT = 0;
  const storyZeigen = i => {
    storyNr = (i + STORIES.length) % STORIES.length; const s = STORIES[storyNr];
    sa.innerHTML = `<div class="storyansicht__karte"><div class="storyansicht__balken">${STORIES.map((_, j) => `<i class="${j < storyNr ? "voll" : ""}"><b ${j === storyNr ? "data-story-fort" : ""}></b></i>`).join("")}</div>
      <div class="storyansicht__kopf"><span class="story__ring story__ring--klein"><img src="bilder/${s.bild}.webp" alt=""></span><span><b>${s.titel}</b><small>Muster-Küche</small></span><button type="button" class="storyansicht__zu" data-story-zu aria-label="Story schließen">✕</button></div>
      <video src="video/${s.video}.mp4" muted playsinline autoplay ${ruhig ? "" : "loop"} poster="bilder/${s.bild}.webp"></video>
      <button type="button" class="storyansicht__zurueck" data-story-weiter="-1" aria-label="Vorherige Story"></button><button type="button" class="storyansicht__vor" data-story-weiter="1" aria-label="Nächste Story"></button>
      <div class="storyansicht__text"><small>${esc(s.titel)}</small><h3>${esc(s.ueber)}</h3><p>${esc(s.text)}</p><a class="knopf" href="#/rezept/${s.rezept}" data-story-rezept>Zum Rezept</a></div></div>`;
    sa.hidden = false; document.documentElement.classList.add("story-offen");
    const v = $("video", sa), f = $("[data-story-fort]", sa), dauer = 8000, t0 = Date.now();
    clearInterval(storyT);
    storyT = setInterval(() => { const q = Math.min(1, (Date.now() - t0) / dauer); if (f) f.style.width = q * 100 + "%"; if (q >= 1) { if (storyNr < STORIES.length - 1) storyZeigen(storyNr + 1); else storySchliessen(); } }, 80);
    v.play().catch(() => {});
  };
  const storySchliessen = () => { clearInterval(storyT); sa.hidden = true; sa.innerHTML = ""; document.documentElement.classList.remove("story-offen"); };
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-story]"); if (b) { storyZeigen(+b.dataset.story); hinweis("Stories wie auf Instagram", "Kurze Clips machen Lust – ein Tipp auf „Zum Rezept“ führt direkt zum Kochen."); return; }
    if (e.target.closest("[data-story-zu]") || e.target === sa) { storySchliessen(); return; }
    const w = e.target.closest("[data-story-weiter]"); if (w) { const n = storyNr + +w.dataset.storyWeiter; n < 0 ? storyZeigen(0) : n >= STORIES.length ? storySchliessen() : storyZeigen(n); return; }
    if (e.target.closest("[data-story-rezept]")) storySchliessen();
  });
  document.addEventListener("keydown", e => { if (sa.hidden) return; if (e.key === "Escape") storySchliessen(); if (e.key === "ArrowRight") storyZeigen(storyNr + 1); if (e.key === "ArrowLeft") storyZeigen(Math.max(0, storyNr - 1)); });

  /* ---------- Router ---------- */
  const aktuelleRoute = () => { const h = location.hash.replace(/^#\/?/, ""), [pfad, q = ""] = h.split("?"), teile = pfad.split("/"); return { name: teile[0] || "start", id: teile[1], p: new URLSearchParams(q) }; };
  const zeichnen = () => {
    const r = aktuelleRoute();
    let html;
    if (r.name === "rezept") html = SEITEN.rezept(r.p, r.id);
    else if (r.name === "suche") html = SEITEN.suche(r.p);
    else if (r.name === "teilen") html = SEITEN.teilen();
    else if (r.name === "eingereicht") html = SEITEN.eingereicht();
    else if (r.name === "profil") html = SEITEN.profil(r.p, "rezepte");
    else if (r.name === "merkliste") html = SEITEN.profil(r.p, "merk");
    else html = SEITEN.start();
    seite.innerHTML = html; beleben();
    if (r.name === "suche") ergebnisse();
    $("[data-kopfsuche]").hidden = r.name === "start" || r.name === "community";
    $$(".kopf__nav a").forEach(a => a.classList.toggle("ist-an", (r.name === "suche" && ((a.dataset.nav === "suche" && !S.suche.kat) || a.dataset.nav === S.suche.kat))));
    $("[data-teilen-knopf]").classList.toggle("knopf--dunkel", r.name === "teilen");
    const titel = { start: "Muster-Küche – Rezepte aus der Community", suche: "Rezepte finden – Muster-Küche", rezept: (finde(r.id)?.titel || "Rezept") + " – Muster-Küche", teilen: "Rezept teilen – Muster-Küche", eingereicht: "Danke! – Muster-Küche", profil: "Mein Profil – Muster-Küche", merkliste: "Merkliste – Muster-Küche" };
    document.title = (titel[r.name] || titel.start) + " | Beispiel von Reeder";
  };
  let letzteSeite = "";
  addEventListener("hashchange", () => {
    const r = aktuelleRoute();
    if (r.name === "community") { if (letzteSeite !== "start") { history.replaceState(null, "", "#/"); zeichnen(); letzteSeite = "start"; } const c = $("#community"); if (c) scrollTo({ top: c.getBoundingClientRect().top + scrollY - 90, behavior: "instant" }); return; }
    zeichnen(); letzteSeite = r.name; scrollTo({ top: 0, behavior: "instant" });
  });

  /* ---------- Vorführung ---------- */
  const cursor = $("#cursor"), vorfuehrung = { laeuft: false, stopp: false }, SCHRITTE = 9;
  // Mauszeiger der Vorführung: erst zielen, wenn das Ziel ruhig steht (weiches Scrollen, Animationen), und vor dem Klick nachfassen
  const ruhigStehen = async el => { let a = el.getBoundingClientRect(); for (let i = 0; i < 15; i++) { await warte(80); const b = el.getBoundingClientRect(); if (Math.abs(a.top - b.top) < .5 && Math.abs(a.left - b.left) < .5) return; a = b; } };
  const zeigeAuf = () => { const [x, y] = cursor._ziel(); cursor._pos = [x, y]; cursor.style.transform = `translate(${x}px, ${y}px)`; };
  const angekommen = async () => { for (let i = 0; i < 40; i++) { const m = new DOMMatrix(getComputedStyle(cursor).transform), [x, y] = cursor._pos; if (Math.abs(m.e - x) < 1.5 && Math.abs(m.f - y) < 1.5) return; await warte(50); } };
  const nachfassen = async () => { if (!cursor._ziel) return; for (let n = 0; n < 4; n++) { const [x, y] = cursor._ziel(), [px, py] = cursor._pos || [x, y]; if (Math.abs(x - px) > 2 || Math.abs(y - py) > 2) zeigeAuf(); await angekommen(); const [x2, y2] = cursor._ziel(); if (Math.abs(x2 - cursor._pos[0]) <= 2 && Math.abs(y2 - cursor._pos[1]) <= 2) return; } };
  const hin = async sel => {
    if (vorfuehrung.stopp) throw 0;
    const el = typeof sel === "string" ? $(sel) : sel; if (!el) throw 0;
    const r0 = el.getBoundingClientRect();
    if (r0.top < 90 || r0.bottom > innerHeight - 40) { scrollTo({ top: Math.max(0, scrollY + r0.top - innerHeight * 0.35), behavior: ruhig ? "instant" : "smooth" }); await warte(ruhig ? 60 : 650); }
    await ruhigStehen(el); cursor._ziel = () => { const r = (el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el).getBoundingClientRect(); return [r.left + Math.min(r.width / 2, 60) - 4, r.top + r.height / 2 - 2]; }; zeigeAuf(); await warte(ruhig ? 50 : 800);
    if (vorfuehrung.stopp) throw 0; return el;
  };
  const klick = async sel => { const el = await hin(sel); await nachfassen(); cursor.classList.remove("klick"); void cursor.offsetWidth; cursor.classList.add("klick"); el.classList.add("drueckt"); await warte(160); el.classList.remove("drueckt"); const frisch = el.isConnected || typeof sel !== "string" ? el : document.querySelector(sel) || el; frisch.click(); await warte(500); };
  const tippe = async (sel, text, tempo = 55) => { const el = await hin(sel); el.focus({ preventScroll: true }); for (const z of text) { if (vorfuehrung.stopp) throw 0; el.value += z; el.dispatchEvent(new Event("input", { bubbles: true })); await warte(ruhig ? 0 : z === "\n" ? 260 : tempo); } };
  const geheZu = async hash => { location.hash = hash; await warte(500); };
  const ablauf = async () => {
    S.teilen = neuesTeilen(); await geheZu("#/"); scrollTo({ top: 0, behavior: "instant" });
    hinweis("Eine Plattform, die Ihre Community füllt", "„Muster-Küche“ ist eine Rezept-Plattform: Mitglieder finden, kochen, merken – und teilen eigene Rezepte.", [1, SCHRITTE]); await warte(3200);
    hinweis("Finden in Sekunden", "Schon beim Tippen erscheinen passende Rezepte und Kategorien – auch nach Zutaten.", [2, SCHRITTE]);
    await tippe('[data-suchfeld="gross"]', "Kürbis", 140); await warte(1300);
    await klick('[data-vorschlag="kuerbissuppe"]'); await warte(600);
    hinweis("Rezeptseite zum Kochen gemacht", "Großes Bild, klare Fakten, Zutaten zum Abhaken – und Portionen, die mitrechnen.", [3, SCHRITTE]); await warte(1800);
    await klick('[data-port="1"]'); await klick('[data-port="1"]'); await warte(700);
    await klick(".zutaten .zutat"); await warte(500);
    hinweis("Merken ohne Umwege", "Ein Klick aufs Herz – oben in der Merkliste zählt es mit.", [4, SCHRITTE]);
    await klick(".rz-leiste [data-merken]"); await warte(1400);
    hinweis("Jetzt teilt Anna ein eigenes Rezept", "Mitglieder füllen Ihre Plattform selbst – mit einem Formular in drei kurzen Schritten.", [5, SCHRITTE]);
    await klick("[data-teilen-knopf]"); await warte(700);
    await klick($('[data-t-foto][value="brot"]').closest("label")); await tippe("[data-t-titel]", "Omas Dinkel-Walnussbrot", 45);
    await klick('[data-t-kat="backen"]'); await klick('[data-t-zeit="60"]'); await klick("[data-t-weiter]");
    hinweis("Eine Zutat pro Zeile", "Kein kompliziertes Formular – rechts sieht Anna live, wie ihr Rezept aussehen wird.", [6, SCHRITTE]);
    await tippe("[data-t-zutaten]", "500 g Dinkelmehl\n1 Würfel Hefe\n100 g Walnüsse\n350 ml Wasser\n2 TL Salz", 32); await klick("[data-t-weiter]");
    await tippe("[data-t-schritte]", "Hefe in lauwarmem Wasser auflösen.\nMit Mehl und Salz verkneten, Walnüsse unterheben.\nEine Stunde gehen lassen, dann 45 Minuten bei 220 °C backen.", 22);
    await klick("[data-t-weiter]"); await warte(ruhig ? 300 : 5600);
    hinweis("Freigegeben – sofort online", "Nach der Freigabe steht das Rezept auf der Startseite. Anna bekommt eine Nachricht, alle anderen können es kochen.", [8, SCHRITTE]); await warte(1500);
    await klick("[data-zur-startseite]"); await warte(500);
    const c = $("#community"); if (c) { scrollTo({ top: c.getBoundingClientRect().top + scrollY - 100, behavior: ruhig ? "instant" : "smooth" }); await warte(900); }
    await hin('[data-community] .karte'); await warte(1600);
    hinweis("Jetzt Sie", "Suchen, filtern, Portionen ändern, eigenes Rezept einreichen – alles funktioniert. Alles bleibt in Ihrem Browser.", [9, SCHRITTE]); await warte(5000);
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
  if (!location.hash) history.replaceState(null, "", "#/");
  zeichnen(); letzteSeite = aktuelleRoute().name; merkZahl();
  setTimeout(() => hinweis("Willkommen in der Muster-Küche", "Eine Rezept-Plattform, die ihre Mitglieder selbst füllen. Klicken Sie sich durch – oder sehen Sie sich die Vorführung an.", null, '<button type="button" class="knopf knopf--klein" data-erkl-start>▶ Vorführung starten</button>'), 700);
})();
