// Beispiel-Shop Boutique: Startseite mit schnellen Kampagnen-Schnitten, Kollektion, Produktseite, Merkliste, Warenkorb und Kasse (Demo – nichts wird bestellt)
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const euro = n => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- Sortiment (fiktiv) ---------- */
  const FARBE = { Sand: "#cdb89a", Rosé: "#d9a6a4", Rouge: "#a8322d", Safran: "#e39a2d", Oliv: "#7b7a52", Noir: "#1c1a17", Blanc: "#f3efe8", Natur: "#d8c7a6", Taupe: "#9b8a78" };
  const PRODUKTE = [
    { id: "trench", name: "Trenchcoat Lisboa", preis: 289, kat: "Mäntel", farben: ["Sand"], bilder: ["trench"], marke: "Bestseller", text: "Der klassische Trench, neu gedacht: leicht tailliert, mit Bindegürtel und abnehmbarem Kragen. Begleitet Sie vom ersten Frühlingstag bis tief in den Herbst.", material: ["Gewachste Bio-Baumwolle", "Wasserabweisend", "Gefertigt in Portugal"], aus: ["XL"] },
    { id: "rose", name: "Wollmantel Rosé", preis: 329, kat: "Mäntel", farben: ["Rosé", "Sand"], bilder: ["rose"], marke: "Neu", text: "Weich fallender Wickelmantel aus doppelseitig gewebter Wolle. Ohne Futter, deshalb federleicht – und trotzdem warm.", material: ["80 % Schurwolle, 20 % Kaschmir", "Doppelseitig gewebt", "Gefertigt in Italien"], aus: [] },
    { id: "blanc", name: "Mantel Blanc", preis: 299, kat: "Mäntel", farben: ["Blanc"], bilder: ["weiss"], text: "Klarer Schnitt, offene Kanten, viel Ausdruck: der Mantel für besondere Abende.", material: ["Wolle-Seide-Mischung", "Unverarbeitete Kanten", "Gefertigt in Italien"], aus: ["XS"] },
    { id: "rouge", name: "Blazer Rouge", preis: 219, kat: "Blazer", farben: ["Rouge", "Noir"], bilder: ["rouge"], marke: "Neu", text: "Ein Blazer, der den Raum betritt, bevor Sie es tun. Doppelreihig, mit schmaler Taille und tiefem Revers.", material: ["Schurwolle mit Stretch", "Viskosefutter", "Gefertigt in Portugal"], aus: [] },
    { id: "noir", name: "Blazer Noir", preis: 239, kat: "Blazer", farben: ["Noir"], bilder: ["noir"], text: "Das schwarze Basic, das nichts Basisches hat: lässig geschnitten, mit leicht überschnittenen Schultern.", material: ["Schurwolle", "Halbfutter", "Gefertigt in Portugal"], aus: ["S"], knapp: true },
    { id: "safran", name: "Wickelkleid Safran", preis: 159, kat: "Kleider", farben: ["Safran"], bilder: ["safran"], text: "Leuchtende Farbe, fließender Stoff, ein Knoten in der Taille – mehr braucht es nicht.", material: ["100 % Lyocell", "Fließend und knitterarm", "Gefertigt in Portugal"], aus: [] },
    { id: "oliv", name: "Leinenkleid Oliv", preis: 149, kat: "Kleider", farben: ["Oliv", "Natur"], bilder: ["oliv", "oliv-2"], marke: "Bestseller", text: "Weites Hängerkleid aus vorgewaschenem Leinen mit Volant-Saum. Wird mit jeder Wäsche weicher.", material: ["100 % Leinen, vorgewaschen", "Volant-Saum", "Gefertigt in Litauen"], aus: [] },
    { id: "overall", name: "Leinen-Overall Siena", preis: 179, kat: "Kleider", farben: ["Taupe"], bilder: ["overall"], text: "Ein Teil, fertig angezogen: Overall mit Hemdkragen und Bindegürtel.", material: ["Leinen-Baumwoll-Mischung", "Durchgehende Knopfleiste", "Gefertigt in Portugal"], aus: ["XS", "XL"], knapp: true },
    { id: "strick", name: "Strickpullover Sand", preis: 129, kat: "Strick", farben: ["Sand", "Natur"], bilder: ["strick"], text: "Grob gestrickt, locker geschnitten, angenehm schwer. Ihr Lieblingspullover für die nächsten zehn Winter.", material: ["Alpaka-Wolle-Mischung", "Rippbündchen", "Gestrickt in Peru"], aus: [] },
    { id: "lune", name: "Tasche Lune", preis: 199, kat: "Accessoires", farben: ["Natur"], bilder: ["tasche"], marke: "Neu", text: "Halbmondförmige Henkeltasche aus geflochtenem Leder – klein genug für den Abend, groß genug für den Tag.", material: ["Geflochtenes Rindsleder", "Innentasche mit Reißverschluss", "Handgefertigt in Spanien"], aus: [], einheitsgroesse: true },
  ];
  const GROESSEN = ["XS", "S", "M", "L", "XL"];
  const finde = id => PRODUKTE.find(p => p.id === id);
  const bild = n => `bilder/${n}.webp`;

  /* ---------- Merkliste und Warenkorb (bleiben im Browser) ---------- */
  const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let korb = lies("boutique-korb", []), merk = lies("boutique-merk", []);
  const zaehler = (sel, n) => { const el = $(sel); el.textContent = n; el.hidden = !n; el.classList.remove("hupf"); void el.offsetWidth; el.classList.add("hupf"); };
  const zaehlerAktualisieren = () => { zaehler("[data-korb-zahl]", korb.reduce((s, p) => s + p.menge, 0)); zaehler("[data-merk-zahl]", merk.length); };
  const merkUmschalten = id => { merk = merk.includes(id) ? merk.filter(x => x !== id) : [...merk, id]; schreib("boutique-merk", merk); zaehlerAktualisieren(); $$(`[data-merk="${id}"]`).forEach(b => b.classList.toggle("ist-an", merk.includes(id))); };
  const inDenKorb = (id, groesse) => {
    const p = korb.find(x => x.id === id && x.groesse === groesse);
    if (p) p.menge++; else korb.push({ id, groesse, menge: 1 });
    schreib("boutique-korb", korb); zaehlerAktualisieren();
    schublade(true, id);
  };
  const meldung = $("#meldung");
  /* Warenkorb-Schublade: fährt rechts heraus, sobald etwas hineingelegt wird oder man auf die Tasche tippt */
  const sch = $("#schublade"), schInhalt = $("#schublade-inhalt");
  const schublade = (auf, neuId) => {
    if (!auf) { if (sch.hidden) return; sch.classList.remove("ist-offen"); setTimeout(() => { sch.hidden = true; }, 350); document.body.classList.remove("schublade-offen"); return; }
    const zwischen = korb.reduce((s, x) => s + finde(x.id).preis * x.menge, 0), frei = 150;
    schInhalt.innerHTML = korb.length ? `${neuId ? `<p class="schublade__neu">✓ ${esc(finde(neuId).name)} hinzugefügt</p>` : ""}
      <div class="schublade__liste">${korb.map(x => { const p = finde(x.id); return `<div class="schublade__posten${x.id === neuId ? " ist-neu" : ""}"><img src="${bild(p.bilder[0])}" alt=""><div><b>${esc(p.name)}</b><span>${x.groesse ? "Größe " + x.groesse + " · " : ""}${x.menge}×</span></div><span>${euro(p.preis * x.menge)}</span></div>`; }).join("")}</div>
      <div class="versand">${zwischen >= frei ? "<b>Ihr Versand ist kostenlos.</b>" : `Noch <b>${euro(frei - zwischen)}</b> bis zum kostenlosen Versand`}<div class="versand__balken"><i style="transform:scaleX(${Math.min(1, zwischen / frei).toFixed(3)})"></i></div></div>
      <div class="summe__zeile summe__zeile--gesamt"><span>Zwischensumme</span><span>${euro(zwischen)}</span></div>
      <a class="knopf" href="#/kasse">Zur Kasse</a><a class="knopf knopf--rand" href="#/warenkorb">Warenkorb ansehen</a>`
      : `<p class="leer">Ihr Warenkorb ist leer.</p><a class="knopf" href="#/shop">Zum Shop</a>`;
    sch.hidden = false; void sch.offsetWidth; sch.classList.add("ist-offen"); document.body.classList.add("schublade-offen");
    sch.querySelector(".schublade__zu").focus({ preventScroll: true });
  };
  sch.addEventListener("click", e => { if (e.target.closest("[data-zu]")) schublade(false); });
  addEventListener("keydown", e => { if (e.key === "Escape") schublade(false); });
  $(".kopf__korb").addEventListener("click", e => { e.preventDefault(); schublade(true); });
  const melden = html => { meldung.innerHTML = html; meldung.hidden = false; clearTimeout(melden.t); melden.t = setTimeout(() => { meldung.hidden = true; }, 4200); };

  const herz = '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  const karte = p => `<a class="karte rein" href="#/produkt/${p.id}">
      <div class="karte__bild">${p.marke ? `<span class="karte__marke">${p.marke}</span>` : p.knapp ? '<span class="karte__marke karte__marke--knapp">Nur noch wenige</span>' : ""}
        <img src="${bild(p.bilder[0])}" alt="${esc(p.name)}" loading="lazy">${p.bilder[1] ? `<img src="${bild(p.bilder[1])}" alt="" loading="lazy">` : ""}</div>
      <button type="button" class="merk${merk.includes(p.id) ? " ist-an" : ""}" data-merk="${p.id}" aria-label="${esc(p.name)} merken">${herz}</button>
      <p class="karte__name">${esc(p.name)}</p><p class="karte__preis">${euro(p.preis)}</p>
      <div class="karte__farben">${p.farben.map(f => `<i style="background:${FARBE[f]}" title="${f}"></i>`).join("")}</div></a>`;

  /* ---------- Ansichten ---------- */
  const ansicht = $("#ansicht");
  const ANSICHTEN = {
    start() {
      document.title = "Maison Reeder – Mode für Damen | Muster-Boutique";
      return `<section class="montage" aria-label="Kampagne Herbst/Winter">
          ${STREIFEN.map(pool => `<div class="streifen">${pool.map(([nr]) => `<video muted playsinline preload="auto" src="bilder/clip-${nr}.mp4"></video>`).join("")}</div>`).join("")}
          <span class="blitz" aria-hidden="true"></span>
          <div class="montage__text"><p class="klein">Herbst / Winter 2026</p><h1>MAISON<br>REEDER</h1><a class="knopf knopf--hell" href="#/kollektion">Kollektion entdecken</a><a class="montage__shop" href="#/shop">Direkt zum Shop →</a></div>
        </section>
        <section class="abschnitt neu"><div class="kopfzeile"><h2>Neu im Shop</h2><a href="#/shop">Zum Shop</a></div>
          <div class="raster">${["rose", "rouge", "lune", "oliv"].map(id => karte(finde(id))).join("")}</div></section>
        <section class="edit"><div class="edit__bild"><img src="${bild("look")}" alt="Model im Leinenkleid vor hellen Vorhängen" loading="lazy"></div>
          <div class="edit__text rein"><p class="klein">Die Leinen-Edit</p><h2>Leicht. Lässig.<br>Für immer.</h2><p>Vorgewaschenes Leinen aus Litauen, geschnitten in Portugal. Kleider und Overalls, die mit jedem Tragen schöner werden.</p><a class="knopf knopf--rand" href="#/shop/Kleider">Kleider im Shop</a></div></section>
        <section class="werte" aria-label="Unsere Versprechen"><div><b>Versand gratis</b><span>ab 150 € Bestellwert</span></div><div><b>30 Tage Rückgabe</b><span>kostenlos und ohne Begründung</span></div><div><b>Natürliche Materialien</b><span>Leinen, Wolle, Seide</span></div><div><b>Gefertigt in Europa</b><span>Portugal, Italien, Spanien</span></div></section>
        <section class="abschnitt brief"><p class="klein">Newsletter</p><h2>Zuerst wissen, was kommt.</h2><p>Neue Kollektionen, Einblicke ins Atelier und 10 % auf Ihre erste Bestellung.</p><form data-brief><input type="email" placeholder="Ihre E-Mail-Adresse" aria-label="E-Mail-Adresse" required><button type="submit">Anmelden</button></form></section>`;
    },
    shop(kat) {
      const kats = ["Alle", ...new Set(PRODUKTE.map(p => p.kat))];
      const aktiv = kats.includes(kat) ? kat : "Alle";
      document.title = `${aktiv === "Alle" ? "Shop" : aktiv} – Maison Reeder Online-Shop`;
      const liste = PRODUKTE.filter(p => aktiv === "Alle" || p.kat === aktiv);
      return `<section class="seitenkopf"><p class="klein">Online-Shop</p><h1>${aktiv === "Alle" ? "Alle Artikel" : aktiv}</h1><p>${liste.length} Artikel</p></section>
        <section class="abschnitt" style="padding-top:0"><div class="filter"><div class="filter__chips">${kats.map(k => `<a href="#/shop${k === "Alle" ? "" : "/" + k}" class="${k === aktiv ? "ist-an" : ""}">${k}</a>`).join("")}</div>
          <select data-sort aria-label="Sortieren"><option value="">Empfohlen</option><option value="auf">Preis aufsteigend</option><option value="ab">Preis absteigend</option></select></div>
          <div class="raster raster--3" data-liste>${liste.map(karte).join("")}</div></section>`;
    },
    produkt(id) {
      const p = finde(id); if (!p) return ANSICHTEN.shop();
      document.title = `${p.name} – Maison Reeder`;
      const passt = PRODUKTE.filter(x => x.id !== p.id && x.kat !== p.kat).slice(0, 4);
      return `<section class="produkt"><p class="pfad"><a href="#/shop">Shop</a> / <a href="#/shop/${p.kat}">${p.kat}</a> / ${esc(p.name)}</p>
        <div class="galerie">${p.bilder.map((b, i) => `<figure><img src="${bild(b)}" alt="${esc(p.name)}${i ? " – Ansicht " + (i + 1) : ""}"></figure>`).join("")}</div>
        <div class="kauf">
          <div>${p.marke ? `<p class="klein" style="color:var(--akzent)">${p.marke}</p>` : ""}<h1>${esc(p.name)}</h1></div>
          <p class="kauf__preis">${euro(p.preis)}<small>inkl. MwSt., zzgl. Versand – ab 150 € versandkostenfrei</small></p>
          <div class="wahl"><h3>Farbe <span>${p.farben[0]}</span></h3><div class="karte__farben" style="gap:10px">${p.farben.map((f, i) => `<i style="width:28px;height:28px;background:${FARBE[f]};outline:${i ? "none" : "1px solid var(--tinte)"};outline-offset:3px" title="${f}"></i>`).join("")}</div></div>
          ${p.einheitsgroesse ? "" : `<div class="wahl"><h3>Größe <span>Fällt normal aus</span></h3><div class="groessen">${GROESSEN.map(g => `<button type="button" data-groesse="${g}" ${p.aus.includes(g) ? "disabled aria-label=\"" + g + " ausverkauft\"" : ""}>${g}</button>`).join("")}</div></div>`}
          ${p.knapp ? '<p class="kauf__knapp">Nur noch wenige Teile verfügbar</p>' : ""}
          <div class="kauf__knoepfe"><button type="button" class="knopf" data-kaufen="${p.id}" ${p.einheitsgroesse ? "" : "disabled"}>${p.einheitsgroesse ? "In den Warenkorb" : "Größe wählen"}</button><button type="button" class="merk${merk.includes(p.id) ? " ist-an" : ""}" data-merk="${p.id}" aria-label="Merken">${herz}</button></div>
          <ul class="vorteile"><li>Versand in 1–2 Werktagen</li><li>30 Tage kostenlose Rückgabe</li><li>Sicher bezahlen mit PayPal, Karte oder Rechnung</li></ul>
          <div class="akkordeon"><details open><summary>Beschreibung</summary><p>${esc(p.text)}</p></details><details><summary>Material &amp; Pflege</summary><ul>${p.material.map(m => `<li>${esc(m)}</li>`).join("")}</ul></details><details><summary>Versand &amp; Rückgabe</summary><p>Lieferung in 1–2 Werktagen mit DHL. Rücksendungen innerhalb von 30 Tagen kostenlos – das Etikett liegt bei.</p></details></div>
        </div></section>
        <section class="abschnitt passt" style="padding-top:0"><div class="kopfzeile"><h2>Passt dazu</h2></div><div class="raster">${passt.map(karte).join("")}</div></section>`;
    },
    kollektion() {
      document.title = "Kollektion Herbst/Winter 2026 – Maison Reeder";
      const LOOKS = [["look", "oliv"], ["trench", "trench"], ["rose", "rose"], ["safran", "safran"], ["noir", "noir"], ["strick", "strick"], ["oliv-2", "oliv"], ["tasche", "lune"], ["rouge", "rouge"]];
      return `<section class="seitenkopf lookbook__kopf"><p class="klein">Herbst / Winter 2026</p><h1>Stille Stärke.</h1><p>Natürliche Materialien, klare Linien, warme Erdtöne. Neun Looks aus der neuen Kollektion.</p></section>
        <section class="lookbook">${LOOKS.map(([b, id], i) => { const p = finde(id); return `<a class="look rein" href="#/produkt/${id}"><img src="${bild(b)}" alt="Look ${i + 1}: ${esc(p.name)}" loading="lazy"><span><b>Look ${String(i + 1).padStart(2, "0")}</b>${esc(p.name)} · ${euro(p.preis)}</span></a>`; }).join("")}</section>
        <section class="abschnitt brief"><h2>Alle Teile im Shop.</h2><a class="knopf" href="#/shop">Zum Shop</a></section>`;
    },
    ueber() {
      document.title = "Über uns – Maison Reeder";
      return `<section class="edit"><div class="edit__bild"><img src="${bild("oliv-2")}" alt="Model im Leinenkleid im Atelier"></div>
          <div class="edit__text"><p class="klein">Über uns</p><h2>Weniger, aber besser.</h2><p>Maison Reeder entstand 2014 in einem kleinen Atelier in Musterstadt. Die Idee: Kleidung, die Jahre hält statt einer Saison – aus Leinen, Wolle und Seide, gefertigt in kleinen Familienbetrieben in Portugal, Italien und Spanien.</p><a class="knopf knopf--rand" href="#/kollektion">Zur Kollektion</a></div></section>
        <section class="werte" aria-label="Was uns ausmacht"><div><b>Seit 2014</b><span>aus Musterstadt</span></div><div><b>12 Ateliers</b><span>in Südeuropa, alle persönlich besucht</span></div><div><b>Natürlich</b><span>Leinen, Wolle, Seide, Leder</span></div><div><b>Reparatur</b><span>kostenlos im ersten Jahr</span></div></section>
        <section class="abschnitt ueber-raster"><div class="ueber-raster__bild rein"><img src="${bild("overall")}" alt="Leinen-Overall im Atelier" loading="lazy"></div><div class="ueber-raster__text rein"><h2>Jedes Teil hat eine Herkunft.</h2><p>Wir kennen jede Schneiderei, mit der wir arbeiten. Darum steht bei jedem Artikel, wo und von wem er gefertigt wurde.</p><a class="knopf" href="#/shop">Zum Shop</a></div></section>`;
    },
    merkliste() {
      document.title = "Merkliste – Maison Reeder";
      const liste = merk.map(finde).filter(Boolean);
      return `<section class="seitenkopf"><h1>Merkliste</h1><p>${liste.length ? liste.length + " Artikel gemerkt" : ""}</p></section>
        <section class="abschnitt" style="padding-top:30px">${liste.length ? `<div class="raster">${liste.map(karte).join("")}</div>` : '<p class="leer">Noch nichts gemerkt – tippen Sie auf das Herz bei einem Artikel.<br><br><a class="knopf knopf--rand" href="#/shop">Zum Shop</a></p>'}</section>`;
    },
    warenkorb() {
      document.title = "Warenkorb – Maison Reeder";
      if (!korb.length) return `<section class="danke"><h1>Ihr Warenkorb ist leer.</h1><p>Entdecken Sie die neue Kollektion.</p><a class="knopf" href="#/shop">Zum Shop</a></section>`;
      const zwischen = korb.reduce((s, x) => s + finde(x.id).preis * x.menge, 0), frei = 150, versand = zwischen >= frei ? 0 : 4.95;
      return `<section class="korb"><h1>Warenkorb</h1>
        <div class="posten-liste">${korb.map((x, i) => { const p = finde(x.id); return `<div class="posten"><a href="#/produkt/${p.id}"><img src="${bild(p.bilder[0])}" alt="${esc(p.name)}"></a>
          <div><h3>${esc(p.name)}</h3><p>${p.farben[0]}${x.groesse ? " · Größe " + x.groesse : ""}</p><div class="menge"><button type="button" data-menge="${i}" data-d="-1" aria-label="Weniger">−</button><span>${x.menge}</span><button type="button" data-menge="${i}" data-d="1" aria-label="Mehr">+</button></div><button type="button" class="entfernen" data-entfernen="${i}">Entfernen</button></div>
          <p class="posten__preis">${euro(p.preis * x.menge)}</p></div>`; }).join("")}</div>
        <aside class="summe"><h2>Übersicht</h2>
          <div class="versand">${versand ? `Noch <b>${euro(frei - zwischen)}</b> bis zum kostenlosen Versand` : "<b>Ihr Versand ist kostenlos.</b>"}<div class="versand__balken"><i style="transform:scaleX(${Math.min(1, zwischen / frei).toFixed(3)})"></i></div></div>
          <div class="summe__zeile"><span>Zwischensumme</span><span>${euro(zwischen)}</span></div>
          <div class="summe__zeile"><span>Versand</span><span>${versand ? euro(versand) : "kostenlos"}</span></div>
          <div class="summe__zeile summe__zeile--gesamt"><span>Gesamt</span><span>${euro(zwischen + versand)}</span></div>
          <a class="knopf" href="#/kasse">Zur Kasse</a>
          <div class="zahlarten"><span>PayPal</span><span>Visa</span><span>Mastercard</span><span>Rechnung</span><span>Apple Pay</span></div></aside></section>`;
    },
    kasse() {
      document.title = "Kasse – Maison Reeder";
      if (!korb.length) return ANSICHTEN.warenkorb();
      const gesamt = korb.reduce((s, x) => s + finde(x.id).preis * x.menge, 0);
      return `<section class="kasse"><h1>Kasse</h1><p class="schritte"><b>1 Adresse</b> → <b>2 Zahlung</b> → 3 Fertig</p>
        <form class="formular" data-kasse><h2>Lieferadresse</h2>
          <div class="formular__reihe"><label>Vorname<input type="text" name="vorname" autocomplete="given-name" required></label><label>Nachname<input type="text" name="nachname" autocomplete="family-name" required></label></div>
          <label>Straße und Hausnummer<input type="text" name="strasse" autocomplete="street-address" required></label>
          <div class="formular__reihe"><label>PLZ<input type="text" name="plz" autocomplete="postal-code" inputmode="numeric" required></label><label>Ort<input type="text" name="ort" autocomplete="address-level2" required></label></div>
          <label>E-Mail für die Bestellbestätigung<input type="email" name="mail" autocomplete="email" required></label>
          <h2>Zahlung</h2><div class="zahlung"><label><input type="radio" name="zahl" checked> PayPal</label><label><input type="radio" name="zahl"> Kreditkarte</label><label><input type="radio" name="zahl"> Rechnung (in 30 Tagen zahlen)</label></div>
          <button class="knopf" type="submit">Zahlungspflichtig bestellen · ${euro(gesamt + (gesamt >= 150 ? 0 : 4.95))}</button>
          <p style="font-size:13px;color:var(--grau)">Beispiel-Shop: Es wird nichts bestellt und keine Zahlung ausgelöst.</p></form>
        <aside class="summe"><h2>Ihre Bestellung</h2>${korb.map(x => { const p = finde(x.id); return `<div class="summe__zeile"><span>${x.menge}× ${esc(p.name)}${x.groesse ? " (" + x.groesse + ")" : ""}</span><span>${euro(p.preis * x.menge)}</span></div>`; }).join("")}
          <div class="summe__zeile summe__zeile--gesamt"><span>Gesamt</span><span>${euro(gesamt + (gesamt >= 150 ? 0 : 4.95))}</span></div></aside></section>`;
    },
    danke() { document.title = "Danke – Maison Reeder"; return `<section class="danke"><p class="klein">Bestellung eingegangen</p><h1>Danke für Ihre Bestellung.</h1><p>In einem echten Shop kämen jetzt die Bestätigung per E-Mail und die Sendungsnummer. Hier ist es nur ein Beispiel – es wurde nichts bestellt.</p><a class="knopf" href="#/">Zur Startseite</a></section>`; },
  };

  /* ---------- Seitenwechsel ---------- */
  const SHOP_SEITEN = ["shop", "produkt", "merkliste", "warenkorb", "kasse", "danke"];
  let montageStopp = null;
  const zeigen = () => {
    const teile = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/");
    let name = teile[0] || "start"; if (name === "ueber-uns") name = "ueber";
    document.body.classList.toggle("shop-modus", SHOP_SEITEN.includes(name));
    schublade(false);
    montageStopp?.(); montageStopp = null;
    ansicht.innerHTML = (ANSICHTEN[name] || ANSICHTEN.start)(teile[1]);
    ansicht.classList.remove("ansicht-neu"); void ansicht.offsetWidth; ansicht.classList.add("ansicht-neu");
    $$(".ko-nav a").forEach(a => { const ziel = decodeURIComponent(a.getAttribute("href")); a.classList.toggle("ist-an", ziel === "#/" + teile.filter(Boolean).join("/") || (name === "produkt" && ziel === "#/shop/" + (finde(teile[1])?.kat || ""))); });
    scrollTo({ top: 0, behavior: "instant" });
    if (name === "start" || !ANSICHTEN[name]) montageStopp = montage();
    einblenden(); erklaert.setze(name in ANSICHTEN ? name : "start");
  };
  addEventListener("hashchange", zeigen);

  /* ---------- Startseite: schnelle Schnitte – jeder Streifen hat eigene Clips, der nächste Schnitt wird unsichtbar vorbereitet ---------- */
  const montage = () => {
    const streifen = $$(".streifen").filter(s => s.offsetParent); if (!streifen.length) return null;
    // Am Handy ist nur ein Streifen sichtbar: er bekommt alle Clips nacheinander
    const handy = streifen.length === 1;
    const zustand = streifen.map((s, k) => {
      let videos = [...s.querySelectorAll("video")], pool = STREIFEN[k].map(x => x[1]);
      if (handy) { const alle = $$(".streifen video"); s.append(...alle.slice(2)); videos = [...s.querySelectorAll("video")]; pool = STREIFEN.flat().map(x => x[1]); }
      return { videos, pool, schritt: 0, k };
    });
    const bereite = z => { const i = (z.schritt + 1) % z.videos.length, v = z.videos[i], offs = z.pool[i]; v.pause(); const sprung = offs[(Math.floor(z.schritt / z.videos.length) + 1) % offs.length]; if (v.readyState >= 1) v.currentTime = sprung; else v.addEventListener("loadedmetadata", () => { v.currentTime = sprung; }, { once: true }); };
    const schneide = z => {
      const alt = z.videos[z.schritt % z.videos.length], neu = z.videos[(z.schritt + 1) % z.videos.length];
      z.schritt++;
      const zeig = () => { neu.classList.add("an"); alt.classList.remove("an"); setTimeout(() => { alt.pause(); bereite(z); }, 120); };
      neu.play().then(zeig).catch(zeig);
      if (z.k === (handy ? 0 : 1) && z.schritt % 3 === 0) { const bl = $(".blitz"); bl.classList.remove("an"); void bl.offsetWidth; bl.classList.add("an"); }
    };
    zustand.forEach(z => { const v = z.videos[0]; v.currentTime = z.pool[0][0]; v.play().catch(() => {}); v.classList.add("an"); bereite(z); });
    if (ruhig) return () => {};
    const takt = handy ? 1300 : 1600, timer = [];
    zustand.forEach((z, k) => timer.push(setTimeout(() => timer.push(setInterval(() => schneide(z), takt)), 900 + k * 530)));
    return () => { timer.forEach(t => { clearTimeout(t); clearInterval(t); }); $$(".streifen video").forEach(v => v.pause()); };
  };
  // Je Streifen zwei feste Clips, jeweils mit mehreren Einstiegspunkten (Sekunden)
  const STREIFEN = [[[1, [.2, 3.2, 5.5]], [4, [.8, 4.5, 7]]], [[2, [.3, 2.6, 4.4]], [5, [2.5, 8.5, 13]]], [[3, [1.5, 6.5, 11]], [3, [9, 14, 3.5]]]];

  /* ---------- Bedienung ---------- */
  let gewaehlt = null;
  ansicht.addEventListener("click", e => {
    const m = e.target.closest("[data-merk]"); if (m) { e.preventDefault(); merkUmschalten(m.dataset.merk); if (location.hash === "#/merkliste") zeigen(); return; }
    const g = e.target.closest("[data-groesse]"); if (g) { gewaehlt = g.dataset.groesse; $$("[data-groesse]").forEach(b => b.classList.toggle("ist-an", b === g)); const k = $("[data-kaufen]"); k.disabled = false; k.textContent = "In den Warenkorb"; return; }
    const k = e.target.closest("[data-kaufen]"); if (k) { const p = finde(k.dataset.kaufen); inDenKorb(p.id, p.einheitsgroesse ? null : gewaehlt); return; }
    const me = e.target.closest("[data-menge]"); if (me) { const x = korb[+me.dataset.menge]; x.menge = Math.max(0, x.menge + +me.dataset.d); korb = korb.filter(y => y.menge > 0); schreib("boutique-korb", korb); zaehlerAktualisieren(); zeigen(); return; }
    const en = e.target.closest("[data-entfernen]"); if (en) { korb.splice(+en.dataset.entfernen, 1); schreib("boutique-korb", korb); zaehlerAktualisieren(); zeigen(); }
  });
  ansicht.addEventListener("change", e => {
    if (!e.target.matches("[data-sort]")) return;
    const liste = $("[data-liste]"), karten = $$(".karte", liste), preis = el => finde(el.getAttribute("href").split("/").pop()).preis;
    if (e.target.value) karten.sort((a, b) => e.target.value === "auf" ? preis(a) - preis(b) : preis(b) - preis(a)).forEach(k => liste.append(k));
  });
  ansicht.addEventListener("submit", e => {
    e.preventDefault();
    if (e.target.matches("[data-brief]")) { e.target.reset(); return melden("<span>Beispiel-Shop: Hier wären Sie jetzt für den Newsletter angemeldet.</span>"); }
    if (e.target.matches("[data-kasse]")) { if (!e.target.checkValidity()) return melden("<span>Bitte alle Felder ausfüllen.</span>"); korb = []; schreib("boutique-korb", korb); zaehlerAktualisieren(); location.hash = "#/danke"; }
  });

  const einblenden = () => {
    if (!("IntersectionObserver" in window) || ruhig) return $$(".rein").forEach(el => el.classList.add("ist-da"));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("ist-da"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    $$(".rein").forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 80}ms`; io.observe(el); });
  };

  /* ---------- „Reeder erklärt“: je Seite eigene Erklärungen ---------- */
  const TEXTE = {
    start: [
      { sel: ".montage", titel: "Gefühl vor Information", punkte: ["Schnelle Schnitte aus kurzen Clips wirken wie ein Kampagnenfilm – die Marke wird gespürt, bevor man liest", "Ein einziger Knopf: Kollektion entdecken"] },
      { sel: ".neu", titel: "Marke und Shop getrennt", punkte: ["Oben führt „Shop“ in einen eigenen Shop-Bereich – die Marken-Seiten bleiben ruhig", "Neuheiten mit Preis und Merk-Herz – ein Klick bis zum Produkt"] },
      { sel: ".edit", titel: "Geschichten verkaufen", punkte: ["Eine Edit mit großem Bild verkauft ein Gefühl, nicht nur ein Kleid"] },
      { sel: ".werte", titel: "Einwände vorwegnehmen", punkte: ["Versand, Rückgabe, Material: die häufigsten Bedenken sind beantwortet, bevor sie entstehen"] },
      { sel: ".brief", titel: "Kunden zurückholen", punkte: ["10 % für die erste Bestellung machen aus Besuchern Abonnenten – und aus Abonnenten Wiederkäufer"] },
    ],
    kollektion: [{ sel: ".lookbook__kopf", titel: "Marke vor Shop", punkte: ["Die Kollektion als Lookbook: Stimmung zuerst, jedes Bild führt direkt zum Artikel"] }, { sel: ".lookbook", titel: "Bilder, die verkaufen", punkte: ["Jeder Look nennt Artikel und Preis – vom Gefühl zum Kauf in einem Klick"] }],
    ueber: [{ sel: ".edit", titel: "Menschen kaufen Geschichten", punkte: ["Herkunft und Haltung machen aus einem Kleid eine Marke"] }, { sel: ".werte", titel: "Vertrauen durch Fakten", punkte: ["Zahlen statt Floskeln: seit 2014, 12 Ateliers, Reparatur kostenlos"] }],
    shop: [{ sel: ".filter", titel: "Finden statt suchen", punkte: ["Kategorien und Sortierung bleiben beim Scrollen oben stehen"] }, { sel: "[data-liste]", titel: "Bilder verkaufen", punkte: ["Große Bilder, klare Preise, Knappheit sichtbar („Nur noch wenige“)"] }],
    produkt: [{ sel: ".galerie", titel: "Bilder, die überzeugen", punkte: ["Große Produktbilder, am Handy zum Wischen"] }, { sel: ".kauf", titel: "Ohne Umwege zum Warenkorb", punkte: ["Der Warenkorb fährt rechts heraus – man bleibt auf der Seite und kauft weiter", "Ausverkaufte Größen sind sichtbar durchgestrichen"] }, { sel: ".passt", titel: "Mehr pro Bestellung", punkte: ["„Passt dazu“ erhöht den Warenkorbwert ganz nebenbei"] }],
    merkliste: [{ sel: ".seitenkopf", titel: "Merkliste", punkte: ["Gemerkte Teile bleiben im Browser gespeichert – auch beim nächsten Besuch"] }],
    warenkorb: [{ sel: ".summe", titel: "Der Balken motiviert", punkte: ["„Noch 40 € bis zum kostenlosen Versand“ – Kunden legen gern etwas dazu", "Bekannte Zahlarten schaffen Vertrauen"] }],
    kasse: [{ sel: ".formular", titel: "Kasse ohne Hürden", punkte: ["Gastbestellung ohne Konto, Felder mit Autovervollständigung, klarer Gesamtpreis am Knopf"] }],
    danke: [],
  };
  const erklaert = (() => {
    const karte = document.createElement("aside"); karte.className = "erklaert"; karte.setAttribute("aria-live", "polite"); karte.setAttribute("aria-label", "Reeder erklärt");
    const an = document.createElement("button"); an.className = "erklaert-an"; an.type = "button"; an.innerHTML = '<span class="erklaert__marke">R</span> Erklärungen einblenden';
    document.body.append(karte, an);
    let liste = [], aus = false, aktiv = -1, start = true, tauschT = 0, hoeheT = 0;
    try { aus = sessionStorage.getItem("erklaert-aus-boutique") === "1"; } catch {}
    const zeichnen = i => { const e = liste[i]; karte.innerHTML = `<div class="erklaert__inhalt"><div class="erklaert__kopf"><span class="erklaert__marke">R</span>Reeder erklärt<span class="erklaert__nr">${i + 1} / ${liste.length}</span><button type="button" class="erklaert__zu" aria-label="Erklärungen ausblenden">✕</button></div><h4>${e.titel}</h4><ul>${e.punkte.map(p => `<li>${p}</li>`).join("")}</ul><div class="erklaert__punkte" aria-hidden="true">${liste.map((_, k) => `<i class="${k <= i ? "an" : ""}"></i>`).join("")}</div></div>`; };
    const tauschen = i => { clearTimeout(tauschT); clearTimeout(hoeheT); karte.classList.add("wechselt"); tauschT = setTimeout(() => { const h0 = karte.offsetHeight; karte.style.height = "auto"; zeichnen(i); const h1 = karte.offsetHeight; karte.style.height = h0 + "px"; void karte.offsetHeight; karte.style.height = h1 + "px"; requestAnimationFrame(() => karte.classList.remove("wechselt")); hoeheT = setTimeout(() => { karte.style.height = ""; }, 500); }, 230); };
    const zeig = i => {
      if (aus) { karte.classList.remove("ist-da"); an.classList.toggle("ist-da", !start || scrollY > 40); return; }
      an.classList.remove("ist-da");
      if (i < 0) { karte.classList.remove("ist-da"); aktiv = -1; return; }
      if (i === aktiv && karte.classList.contains("ist-da")) return;
      if (karte.classList.contains("ist-da")) tauschen(i); else { zeichnen(i); requestAnimationFrame(() => karte.classList.add("ist-da")); }
      aktiv = i;
    };
    const pruefen = () => {
      if (!liste.length) return zeig(-1);
      if (start && scrollY <= 40) return zeig(-1);   // auf der Startseite bleibt der erste Eindruck frei
      const linie = innerHeight * .55; let treffer = -1;
      liste.forEach((e, k) => { const r = e.el.getBoundingClientRect(); if (r.top <= linie && r.bottom >= linie) treffer = k; });
      if (treffer < 0) { let best = 1e9; liste.forEach((e, k) => { const r = e.el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - linie); if (d < best) { best = d; treffer = k; } }); }
      zeig(treffer);
    };
    let wartet = false;
    addEventListener("scroll", () => { if (wartet) return; wartet = true; requestAnimationFrame(() => { wartet = false; pruefen(); }); }, { passive: true });
    karte.addEventListener("click", e => { if (!e.target.closest(".erklaert__zu")) return; aus = true; try { sessionStorage.setItem("erklaert-aus-boutique", "1"); } catch {} zeig(aktiv); });
    an.addEventListener("click", () => { aus = false; try { sessionStorage.removeItem("erklaert-aus-boutique"); } catch {} aktiv = -1; pruefen(); });
    return { setze(name) { liste = (TEXTE[name] || []).map(e => ({ ...e, el: $(e.sel, ansicht) })).filter(e => e.el); start = name === "start"; aktiv = -1; karte.classList.remove("ist-da"); setTimeout(pruefen, 300); } };
  })();

  // Höhe des Kopfes merken: Filterleiste und Kauf-Spalte kleben genau darunter
  const kopf = $("#kopf"), hoehe = () => document.documentElement.style.setProperty("--kh", kopf.offsetHeight + "px");
  if ("ResizeObserver" in window) new ResizeObserver(hoehe).observe(kopf); hoehe();
  zaehlerAktualisieren(); $$("[data-korb-zahl],[data-merk-zahl]").forEach(el => el.classList.remove("hupf"));
  zeigen();
})();
