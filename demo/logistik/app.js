// Beispiel-Website Logistik: Vollbild-Bühne mit echten Videos (Straße, Schiene, See, Luft), weiche Übergänge, Links füllen die Anfrage vor
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const held = document.querySelector(".held__video");
  if (held && ruhig) { held.removeAttribute("autoplay"); held.pause(); }

  const klemm = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const modi = document.querySelector(".modi");
  const bilder = modi ? [...modi.querySelectorAll(".modus")] : [], texte = modi ? [...modi.querySelectorAll(".modus__text")] : [], navi = modi ? [...modi.querySelectorAll(".modi__nav a")] : [];
  const kopfNavi = [...document.querySelectorAll(".kopf__nav a")];
  const tiefe = [...document.querySelectorAll(".vollbild img")];
  let aktiv = -1;

  const zeige = i => {
    if (i === aktiv) return; aktiv = i;
    [bilder, texte, navi].forEach(l => l.forEach((el, k) => el.classList.toggle("ist-an", k === i)));
    bilder.forEach((b, k) => { const v = b.querySelector("video"); if (k === i && !ruhig) v.play().catch(() => {}); else v.pause(); });
  };
  const bewegen = () => {
    const vh = innerHeight;
    if (modi) {
      const r = modi.getBoundingClientRect(), n = bilder.length;
      const p = klemm(-r.top / (r.height - vh), 0, .9999), lauf = p * n, i = Math.min(n - 1, Math.floor(lauf));
      // Videos einzeln nachladen: das aktuelle und das nächste – erst wenn die Bühne näher kommt (spart Datenvolumen)
      if (r.top < vh * 1.6 && r.bottom > -vh) [i, i + 1].forEach(k => { const v = bilder[k]?.querySelector("video"); if (v && !v.dataset.geladen) { v.dataset.geladen = "1"; v.preload = "auto"; v.load(); } });
      const drin = r.top < vh * .5 && r.bottom > vh * .5;
      document.body.classList.toggle("auf-buehne", drin);
      if (drin) zeige(i);
      else {   // außerhalb der Bühne: richtiges Bild stehen lassen, Videos anhalten
        [bilder, texte, navi].forEach(l => l.forEach((el, k) => el.classList.toggle("ist-an", k === i)));
        bilder.forEach(b => b.querySelector("video").pause()); aktiv = -1;
      }
      bilder.forEach((b, k) => b.style.setProperty("--zoom", klemm(lauf - k).toFixed(3)));
      navi.forEach((a, k) => a.style.setProperty("--f", klemm(lauf - k).toFixed(3)));
      kopfNavi.forEach(a => a.classList.toggle("ist-an", drin && a.getAttribute("href") === navi[i]?.getAttribute("href")));
    }
    if (!ruhig) tiefe.forEach(img => { const r = img.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return; img.style.setProperty("--par", ((r.top + r.height / 2 - vh / 2) * -.1).toFixed(1) + "px"); });
  };
  let wartet = false;
  addEventListener("scroll", () => { if (wartet) return; wartet = true; requestAnimationFrame(() => { wartet = false; bewegen(); }); }, { passive: true });
  addEventListener("resize", bewegen); bewegen();

  // Links aus der Bühne und dem Lager wählen den passenden Verkehrsträger in der Anfrage vor
  const form = document.getElementById("anfrage");
  document.querySelectorAll("[data-art]").forEach(a => a.addEventListener("click", () => {
    const r = form.querySelector(`input[name="art"][value="${a.dataset.art}"]`); if (r) r.checked = true;
    form.classList.remove("hinweis"); setTimeout(() => form.classList.add("hinweis"), 600);
  }));

  // Einblenden und hochzählende Zahlen
  if ("IntersectionObserver" in window && !ruhig) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("ist-da"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".vollbild__text, .bildband figure, .karriere__bild, .karriere__text, .kontakt__text, .formular, .faq details").forEach((el, i) => { el.classList.add("rein"); el.style.transitionDelay = `${(i % 3) * 100}ms`; io.observe(el); });
    const zio = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; zio.unobserve(e.target);
      const el = e.target, ende = +el.dataset.zahl, t0 = performance.now();
      const lauf = t => { const p = Math.min(1, (t - t0) / 1600); el.textContent = Math.round(ende * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(lauf); };
      requestAnimationFrame(lauf);
    }), { threshold: .6 });
    document.querySelectorAll("[data-zahl]").forEach(el => { el.textContent = "0"; zio.observe(el); });
  }

  // Anfrage (Demo)
  const meldung = document.getElementById("meldung");
  const melden = t => { meldung.textContent = t; meldung.hidden = false; clearTimeout(melden.t); melden.t = setTimeout(() => { meldung.hidden = true; }, 4200); };
  form.addEventListener("submit", e => {
    e.preventDefault(); const f = e.target;
    if (!f.von.value.trim() || !f.nach.value.trim() || !f.kontakt.value.trim()) return melden("Bitte Von, Nach und Ihre Telefonnummer oder E-Mail eintragen.");
    melden(`Beispiel-Website: Ihre Anfrage (${f.art.value}, ${f.von.value} → ${f.nach.value}) wäre jetzt bei der Disposition.`); f.reset();
  });
})();

/* „Reeder erklärt“: Beim Scrollen erklärt eine Glas-Karte, wie die Seite gefunden wird und begeistert. */
(() => {
  const ERKLAERUNGEN = [
    { sel: ".held", titel: "Gefunden werden …", punkte: ["Die Überschrift enthält, wonach gesucht wird: „Spedition“, „Logistik“, „Musterstadt“", "Lichtspuren in Bewegung: Tempo und Größe vom ersten Moment an"] },
    { sel: ".modi", titel: "… und begeistert werden", punkte: ["Echte Videos blenden beim Scrollen weich ineinander: Straße, Schiene, See, Luft", "Pro Leistung ein Satz und ein Link – der Link wählt in der Anfrage gleich das Richtige vor"] },
    { sel: "#lager", titel: "Große Bilder, wenig Text", punkte: ["Ein Satz, eine Zahl, ein Versprechen – weich ein- und ausgeblendet statt harter Bildkanten"] },
    { sel: ".bildband", titel: "Echte Orte", punkte: ["Hafen, Container, Schiffe: Bilder, die Größe zeigen, wirken stärker als jede Behauptung"] },
    { sel: "#karriere", titel: "Die zweite Zielgruppe", punkte: ["Fahrer sind knapp – die Website wirbt gleichzeitig um Kunden und Bewerber", "Bewerbung in 2 Minuten senkt die Hürde"] },
    { sel: "#kontakt", titel: "Anfrage in 30 Sekunden", punkte: ["Verkehrsträger, Von, Nach – mehr braucht die Disposition nicht für ein Angebot"] },
    { sel: ".faq", titel: "Antworten, die Google zeigt", punkte: ["Häufige Fragen als strukturierte Daten – sichtbar direkt in den Suchergebnissen"] },
  ].map(e => ({ ...e, el: document.querySelector(e.sel) })).filter(e => e.el);
  if (!ERKLAERUNGEN.length) return;
  const karte = document.createElement("aside"); karte.className = "erklaert"; karte.setAttribute("aria-live", "polite"); karte.setAttribute("aria-label", "Reeder erklärt");
  const an = document.createElement("button"); an.className = "erklaert-an"; an.type = "button"; an.innerHTML = '<span class="erklaert__marke">R</span> Erklärungen einblenden';
  document.body.append(karte, an);
  let aus = false, aktiv = -1, gescrollt = false, tauschT = 0, hoeheT = 0;
  try { aus = sessionStorage.getItem("erklaert-aus-logistik") === "1"; } catch {}
  const zeichnen = i => {
    const e = ERKLAERUNGEN[i];
    karte.innerHTML = `<div class="erklaert__inhalt"><div class="erklaert__kopf"><span class="erklaert__marke">R</span>Reeder erklärt<span class="erklaert__nr">${i + 1} / ${ERKLAERUNGEN.length}</span><button type="button" class="erklaert__zu" aria-label="Erklärungen ausblenden">✕</button></div>
      <h4>${e.titel}</h4><ul>${e.punkte.map(p => `<li>${p}</li>`).join("")}</ul>
      <div class="erklaert__punkte" aria-hidden="true">${ERKLAERUNGEN.map((_, k) => `<i class="${k <= i ? "an" : ""}"></i>`).join("")}</div></div>`;
  };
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
    if (scrollY <= 40) { clearTimeout(pruefen.t); pruefen.ziel = -1; return zeigen(-1); }
    gescrollt = true;
    const linie = innerHeight * .55, puffer = innerHeight * .12; let treffer = -1;
    ERKLAERUNGEN.forEach((e, k) => { const r = e.el.getBoundingClientRect(); if (r.top <= linie && r.bottom >= linie) treffer = k; });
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
  karte.addEventListener("click", e => { if (!e.target.closest(".erklaert__zu")) return; aus = true; try { sessionStorage.setItem("erklaert-aus-logistik", "1"); } catch {} zeigen(aktiv); });
  an.addEventListener("click", () => { aus = false; try { sessionStorage.removeItem("erklaert-aus-logistik"); } catch {} aktiv = -1; pruefen(); });
  pruefen();
})();
