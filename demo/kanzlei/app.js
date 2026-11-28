// Beispiel-Website Kanzlei: Licht-Animation, Einblenden, Wort-für-Wort-Satz, Zeitleiste, Formular (Demo – es wird nichts verschickt)
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // In der Blase (Seite „Beispiele“): „Zurück“ schließt die Blase
  // Die Geschichte („Es klingelt.“) startet erst, wenn man nach dem Auftakt dort ankommt
  const held = document.querySelector(".held");
  if (held) {
    if ("IntersectionObserver" in window) { const hio = new IntersectionObserver(([e]) => { if (e.isIntersecting) { held.classList.add("los"); hio.disconnect(); } }, { threshold: .45 }); hio.observe(held); }
    else held.classList.add("los");
  }
  const heldVideo = document.querySelector(".held__video");
  if (heldVideo && ruhig) { heldVideo.removeAttribute("autoplay"); heldVideo.pause(); }
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }

  /* ---------- Licht durch eine Jalousie: eigene Animation statt Stockvideo ---------- */
  const leinwand = document.querySelector(".licht");
  if (leinwand) {
    const ctx = leinwand.getContext("2d");
    let w = 0, h = 0, s = 1, hoch = false, laeuft = false, maus = { x: .5, y: .5 }, ziel = { x: .5, y: .5 };
    const staub = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.4 + .4, v: Math.random() * .00004 + .00001, p: Math.random() * 6.28 }));
    const groesse = () => {
      const r = leinwand.getBoundingClientRect(); s = Math.min(devicePixelRatio || 1, 1.5) * .6;
      w = leinwand.width = Math.round(r.width * s); h = leinwand.height = Math.round(r.height * s); hoch = r.width / r.height < 1;
    };
    const malen = t => {
      maus.x += (ziel.x - maus.x) * .03; maus.y += (ziel.y - maus.y) * .03;
      const atem = .86 + Math.sin(t * .0006) * .1 + Math.sin(t * .0023) * .03;
      const px = (maus.x - .5) * w * .03, py = (maus.y - .5) * h * .03;
      ctx.globalCompositeOperation = "source-over"; ctx.filter = "none";
      const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#0c0c0e"); g.addColorStop(1, "#060607"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // Wand, auf die das Licht fällt
      const cx = hoch ? w * .62 : w * .7, cy = hoch ? h * .3 : h * .46;
      const wand = ctx.createRadialGradient(cx + px, cy + py, 0, cx + px, cy + py, Math.max(w, h) * .6);
      wand.addColorStop(0, `rgba(201,169,110,${.11 * atem})`); wand.addColorStop(1, "rgba(201,169,110,0)"); ctx.fillStyle = wand; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      // Lichtkegel vom Fenster oben links
      const kegel = ctx.createLinearGradient(w * .05, -h * .1, cx, cy + h * .4);
      kegel.addColorStop(0, `rgba(232,211,166,${.07 * atem})`); kegel.addColorStop(1, "rgba(232,211,166,0)");
      ctx.fillStyle = kegel; ctx.beginPath(); ctx.moveTo(-w * .05, -h * .1); ctx.lineTo(w * .3, -h * .1); ctx.lineTo(cx + w * .3 + px, cy + h * .55 + py); ctx.lineTo(cx - w * .22 + px, cy + h * .55 + py); ctx.closePath(); ctx.fill();
      // Lamellen-Streifen auf der Wand, leicht schwankend
      const bw = hoch ? w * .9 : w * .46, bh = hoch ? h * .42 : h * .82, n = 9, lam = bh / n;
      const schwank = Math.sin(t * .00018) * lam * .22;
      ctx.save(); ctx.translate(cx + px, cy + py); ctx.rotate(-.12); ctx.transform(1, 0, -.42, 1, 0, 0);
      ctx.filter = `blur(${Math.max(2, 7 * s)}px)`;
      for (let i = 0; i < n; i++) {
        const y = -bh / 2 + i * lam + schwank, a = (.2 + (i % 3) * .015) * atem * (1 - Math.abs(i - n / 2) / n * .9);
        const lg = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
        lg.addColorStop(0, "rgba(232,211,166,0)"); lg.addColorStop(.25, `rgba(240,220,180,${a})`); lg.addColorStop(.7, `rgba(232,200,150,${a * .8})`); lg.addColorStop(1, "rgba(232,211,166,0)");
        ctx.fillStyle = lg; ctx.fillRect(-bw / 2, y, bw, lam * .52);
      }
      ctx.restore(); ctx.filter = "none";
      // Staub im Licht
      const ax = w * .12, ay = -h * .1, bx = cx, by = cy + h * .3, lx = bx - ax, ly = by - ay, ll = Math.hypot(lx, ly), breit = w * .2;
      staub.forEach(p => {
        p.y -= p.v * 16; p.x += Math.sin(t * .0003 + p.p) * .00006; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
        const x = p.x * w, y = p.y * h, d = Math.abs((x - ax) * ly - (y - ay) * lx) / ll, a = Math.max(0, 1 - d / breit);
        if (a <= 0) return;
        ctx.fillStyle = `rgba(245,228,195,${a * a * (.5 + .5 * Math.sin(t * .002 + p.p)) * .8})`;
        ctx.beginPath(); ctx.arc(x, y, p.r * s * 1.6, 0, 6.29); ctx.fill();
      });
      // Abdunkeln für die Schrift und Vignette
      ctx.globalCompositeOperation = "source-over";
      // Mitte leicht abdunkeln, damit der Satz davor ruhig steht
      const lesbar = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * .45);
      lesbar.addColorStop(0, "rgba(9,9,10,.55)"); lesbar.addColorStop(1, "rgba(9,9,10,0)"); ctx.fillStyle = lesbar; ctx.fillRect(0, 0, w, h);
      const vig = ctx.createRadialGradient(w * .6, h * .45, Math.min(w, h) * .2, w * .5, h * .5, Math.max(w, h) * .8);
      vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,.7)"); ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
    };
    const schleife = t => { if (!laeuft) return; malen(t); requestAnimationFrame(schleife); };
    groesse(); malen(4000);
    addEventListener("resize", () => { groesse(); malen(performance.now()); });
    if (!ruhig) {
      addEventListener("pointermove", e => { ziel.x = e.clientX / innerWidth; ziel.y = e.clientY / innerHeight; }, { passive: true });
      new IntersectionObserver(([e]) => { const war = laeuft; laeuft = e.isIntersecting; if (laeuft && !war) requestAnimationFrame(schleife); }).observe(leinwand);
    }
  }

  /* ---------- Einblenden beim Scrollen ---------- */
  const ziele = document.querySelectorAll(".kopfzeile, .regeln li, .register li, .person, .ergebnisse article, .kontakt__text, .formular, .stark__text > *, .stark__fakten li, .tuer__inhalt > *, .saal blockquote, .wende__unter");
  if ("IntersectionObserver" in window && !ruhig) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("ist-da"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    ziele.forEach((el, i) => { el.classList.add("rein"); el.style.transitionDelay = `${(i % 3) * 110}ms`; io.observe(el); });
  }

  /* ---------- Satz leuchtet Wort für Wort auf ---------- */
  const satz = document.querySelector("[data-woerter]");
  const woerter = [];
  if (satz) {
    satz.innerHTML = satz.textContent.trim().split(/\s+/).map(x => `<span class="w">${x}</span>`).join(" ");
    woerter.push(...satz.querySelectorAll(".w"));
  }
  const leiste = document.querySelector(".zeitleiste");
  // Akt I: Vollbilder und Sätze wechseln mit dem Scrollen, jedes Bild zoomt langsam heran
  const akt = document.querySelector(".akt");
  const aktBilder = akt ? [...akt.querySelectorAll(".akt__bild")] : [], aktTexte = akt ? [...akt.querySelectorAll(".akt__text")] : [], aktPunkte = akt ? [...akt.querySelectorAll(".akt__punkte li")] : [];
  let aktIndex = 0;
  // Große Bilder bewegen sich langsamer als die Seite (Tiefenwirkung)
  const tiefe = [...document.querySelectorAll(".stark__bild img, .tuer img, .saal img")];
  const scrollen = () => {
    if (akt) {
      const r = akt.getBoundingClientRect(), n = aktBilder.length;
      const p = Math.min(.9999, Math.max(0, -r.top / (r.height - innerHeight)));
      const i = Math.min(n - 1, Math.floor(p * n));
      aktBilder.forEach((b, k) => b.style.setProperty("--zoom", Math.min(1, Math.max(0, p * n - k)).toFixed(3)));
      if (i !== aktIndex) {
        aktIndex = i;
        [aktBilder, aktTexte, aktPunkte].forEach(l => l.forEach((el, k) => el.classList.toggle("ist-an", k === i)));
        aktBilder.forEach((b, k) => { const v = b.querySelector("video"); if (!v) return; if (k === i && r.bottom > 0 && !ruhig) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause(); });
      }
    }
    if (!ruhig) tiefe.forEach(img => { const r = img.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; img.style.setProperty("--par", ((r.top + r.height / 2 - innerHeight / 2) * -.12).toFixed(1) + "px"); });
    if (woerter.length) {
      const r = satz.getBoundingClientRect(), start = innerHeight * .85, ende = innerHeight * .35;
      const p = ruhig ? 1 : Math.min(1, Math.max(0, (start - r.top) / (start - ende + r.height * .5)));
      const n = Math.round(p * woerter.length); woerter.forEach((x, i) => x.classList.toggle("an", i < n));
    }
    if (leiste) {
      const r = leiste.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * .7 - r.top) / r.height));
      leiste.style.setProperty("--fortschritt", ruhig ? 1 : p.toFixed(3));
    }
  };
  addEventListener("scroll", scrollen, { passive: true }); addEventListener("resize", scrollen); scrollen();

  /* ---------- Zahlen zählen hoch ---------- */
  if ("IntersectionObserver" in window && !ruhig) {
    const zio = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; zio.unobserve(e.target);
      const el = e.target, ende = +el.dataset.zahl, t0 = performance.now();
      const lauf = t => { const p = Math.min(1, (t - t0) / 1600), q = 1 - Math.pow(1 - p, 4); el.textContent = Math.round(ende * q); if (p < 1) requestAnimationFrame(lauf); };
      requestAnimationFrame(lauf);
    }), { threshold: .6 });
    document.querySelectorAll("[data-zahl]").forEach(el => { el.textContent = "0"; zio.observe(el); });
  }

  /* ---------- Anfrage (Demo) ---------- */
  const meldung = document.getElementById("meldung");
  const melden = text => { meldung.textContent = text; meldung.hidden = false; clearTimeout(melden.t); melden.t = setTimeout(() => { meldung.hidden = true; }, 4200); };
  document.getElementById("anfrage").addEventListener("submit", e => {
    e.preventDefault(); const f = e.target;
    if (!f.name.value.trim() || !f.tel.value.trim()) return melden("Bitte Name und Telefonnummer eintragen.");
    melden("Beispiel-Website: Hier würde Ihre Anfrage jetzt vertraulich bei der Kanzlei ankommen.");
    f.reset();
  });
})();

/* „Reeder erklärt“: Beim Scrollen erklärt eine Glas-Karte, warum der Abschnitt Ausstrahlung erzeugt.
   Der erste Eindruck bleibt frei – die erste Erklärung kommt erst, wenn man zu scrollen beginnt. */
(() => {
  const ERKLAERUNGEN = [
    { sel: ".auftakt", titel: "Erst die Marke", punkte: ["Gerichtssäulen, Messing, ein großer Name: Würde vor Dramatik", "Notruf und vertrauliche Anfrage sind vom ersten Moment an da", "Der Satz unten lädt in die Geschichte ein"] },
    { sel: ".held", titel: "Der Moment, den jeder fürchtet", punkte: ["Blaulicht und zwei kurze Sätze: Der Besucher erkennt seine eigene Lage, bevor er irgendetwas liest", "Die Überschrift „klingelt“ wirklich – sie zittert kurz, sobald man hier ankommt"] },
    { sel: ".akt", titel: "Erst die Angst …", punkte: ["Dramaturgie wie im Film: Vollbilder und Sätze wechseln beim Scrollen", "Freiheit, Ruf, Familie – genau das, woran Betroffene in dieser Nacht denken"] },
    { sel: ".wende", titel: "… dann die Wende", punkte: ["Schwarz, Stille, ein Satz: Hier dreht die Geschichte", "Wer hier ankommt, will, dass jemand übernimmt"] },
    { sel: "#kanzlei", titel: "Die starke Hand", punkte: ["Anzug, Haltung, harte Fakten – Kraft ohne Prahlerei", "Das Berufsrecht verbietet Erfolgsversprechen – die Wirkung kommt aus Bild und Sprache"] },
    { sel: ".tuer", titel: "Präsenz, die man fühlt", punkte: ["Die Silhouette in der Tür verspricht: Sie sind nicht allein", "Die Nummer steht genau dort, wo die Entscheidung fällt"] },
    { sel: "#verteidiger", titel: "Gesichter mit Gewicht", punkte: ["Schwarz-Weiß-Porträts: ernst, nahbar, stark – man sieht, wem man vertraut"] },
    { sel: ".saal", titel: "Die Bühne", punkte: ["Ein Satz über Vorbereitung statt Versprechen – souverän und berufsrechtlich sauber"] },
    { sel: "#sofort", titel: "Halt in der Krise", punkte: ["Drei klare Regeln geben sofort Orientierung – wer hilft, bevor er bezahlt wird, gewinnt Vertrauen"] },
    { sel: "#schwerpunkte", titel: "Klar wie ein Aktenregister", punkte: ["Jedes Rechtsgebiet eine Zeile – Spezialisierung auf einen Blick"] },
    { sel: "#ergebnisse", titel: "Beweis ohne Versprechen", punkte: ["Anonymisierte Ausgänge zeigen Können – rechtssicher formuliert"] },
    { sel: "#kontakt", titel: "Diskretion als Leistung", punkte: ["Schweigepflicht und verschlüsselte Anfrage nehmen die Scheu vor dem ersten Kontakt", "Rückruf-Wunsch bei Dringlichkeit"] },
  ].map(e => ({ ...e, el: document.querySelector(e.sel) })).filter(e => e.el);
  if (!ERKLAERUNGEN.length) return;
  const karte = document.createElement("aside"); karte.className = "erklaert"; karte.setAttribute("aria-live", "polite"); karte.setAttribute("aria-label", "Reeder erklärt");
  const an = document.createElement("button"); an.className = "erklaert-an"; an.type = "button"; an.innerHTML = '<span class="erklaert__marke">R</span> Erklärungen einblenden';
  document.body.append(karte, an);
  let aus = false, aktiv = -1, gescrollt = false, tauschT = 0, hoeheT = 0;
  try { aus = sessionStorage.getItem("erklaert-aus-kanzlei") === "1"; } catch {}
  const zeichnen = i => {
    const e = ERKLAERUNGEN[i];
    karte.innerHTML = `<div class="erklaert__inhalt"><div class="erklaert__kopf"><span class="erklaert__marke">R</span>Reeder erklärt<span class="erklaert__nr">${i + 1} / ${ERKLAERUNGEN.length}</span><button type="button" class="erklaert__zu" aria-label="Erklärungen ausblenden">✕</button></div>
      <h4>${e.titel}</h4><ul>${e.punkte.map(p => `<li>${p}</li>`).join("")}</ul>
      <div class="erklaert__punkte" aria-hidden="true">${ERKLAERUNGEN.map((_, k) => `<i class="${k <= i ? "an" : ""}"></i>`).join("")}</div></div>`;
  };
  // Weicher Wechsel: alter Inhalt blendet aus, die Karte gleitet auf die neue Höhe, neuer Inhalt blendet ein
  const tauschen = i => {
    clearTimeout(tauschT); clearTimeout(hoeheT); karte.classList.add("wechselt");
    tauschT = setTimeout(() => {
      const h0 = karte.offsetHeight; karte.style.height = "auto"; zeichnen(i); const h1 = karte.offsetHeight;
      karte.style.height = h0 + "px"; void karte.offsetHeight; karte.style.height = h1 + "px";
      requestAnimationFrame(() => karte.classList.remove("wechselt"));
      hoeheT = setTimeout(() => { karte.style.height = ""; }, 500);
    }, 230);
  };
  const zeigen = i => {
    if (aus) { karte.classList.remove("ist-da"); an.classList.toggle("ist-da", gescrollt); return; }
    an.classList.remove("ist-da");
    if (i < 0) { karte.classList.remove("ist-da"); aktiv = -1; return; }
    if (i === aktiv && karte.classList.contains("ist-da")) return;
    if (karte.classList.contains("ist-da")) tauschen(i);
    else { clearTimeout(tauschT); zeichnen(i); requestAnimationFrame(() => karte.classList.add("ist-da")); }
    aktiv = i;
  };
  const pruefen = () => {
    // Ganz oben bleibt der erste Eindruck immer frei
    if (scrollY <= 40) { clearTimeout(pruefen.t); pruefen.ziel = -1; return zeigen(-1); }
    gescrollt = true;
    const linie = innerHeight * .55, puffer = innerHeight * .12; let treffer = -1;
    ERKLAERUNGEN.forEach((e, k) => { const r = e.el.getBoundingClientRect(); if (r.top <= linie && r.bottom >= linie) treffer = k; });
    // Kein Hin- und Herspringen an Abschnittsgrenzen
    if (aktiv >= 0 && treffer !== aktiv && karte.classList.contains("ist-da")) {
      const r = ERKLAERUNGEN[aktiv].el.getBoundingClientRect();
      if (r.top <= linie + puffer && r.bottom >= linie - puffer) treffer = aktiv;
    }
    if (treffer < 0) return;
    if (treffer === aktiv || !karte.classList.contains("ist-da")) { clearTimeout(pruefen.t); pruefen.ziel = -1; return zeigen(treffer); }
    if (pruefen.ziel === treffer) return;
    clearTimeout(pruefen.t); pruefen.ziel = treffer;
    pruefen.t = setTimeout(() => { pruefen.ziel = -1; zeigen(treffer); }, 140);
  };
  let wartet = false;
  addEventListener("scroll", () => { if (wartet) return; wartet = true; requestAnimationFrame(() => { wartet = false; pruefen(); }); }, { passive: true });
  addEventListener("resize", pruefen);
  karte.addEventListener("click", e => { if (!e.target.closest(".erklaert__zu")) return; aus = true; try { sessionStorage.setItem("erklaert-aus-kanzlei", "1"); } catch {} zeigen(aktiv); });
  an.addEventListener("click", () => { aus = false; try { sessionStorage.removeItem("erklaert-aus-kanzlei"); } catch {} aktiv = -1; pruefen(); });
  pruefen();
})();
