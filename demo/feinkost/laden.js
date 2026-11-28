// Beispiel-Shop Feinkost, aufgebaut wie ein Marktladen: Suche im Kopf, Abholen/Liefern, Regal-Leiste, Mosaik-Startseite,
// Shop mit Filterspalte und Produktzeilen, Produktseite mit Kaufbox und Reitern, Korb-Leiste unten (Demo – nichts wird bestellt)
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const euro = n => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const bild = n => `bilder/${n}.webp`;
  const FREI = 60;

  /* ---------- Sortiment (fiktiv) ---------- */
  const N = (kj, kcal, fett, ges, kh, zucker, eiweiss, salz) => ({ kj, kcal, fett, ges, kh, zucker, eiweiss, salz });
  const PRODUKTE = [
    { id: "oel", name: "Olivenöl Extra Vergine „Frantoio“", kat: "Öl & Essig", preis: 18.9, inhalt: "500 ml", grund: "37,80 € / l", bilder: ["oel"], marke: "Neue Ernte", herkunft: "Apulien, Italien", produzent: "Familie Muster", produzentBild: "oel",
      text: "Kaltgepresst innerhalb von vier Stunden nach der Ernte. Ein Öl mit Charakter: frisch, grün und mit dem typischen Kratzen im Hals, das gutes Olivenöl verrät.", noten: ["grasig", "Artischocke", "Mandel", "pfeffriger Abgang"],
      zutaten: "100 % natives Olivenöl extra aus Frantoio-Oliven.", allergene: [], lagerung: "Kühl, dunkel und gut verschlossen lagern. Nach dem Öffnen innerhalb von 3 Monaten aufbrauchen.", haltbar: "18 Monate ab Abfüllung", pro: "100 ml", naehr: N(3404, 828, 92, 13, 0, 0, 0, 0), passt: ["pasta", "balsamico", "kaese"] },
    { id: "balsamico", name: "Aceto Balsamico di Modena, 12 Jahre", kat: "Öl & Essig", preis: 24.9, inhalt: "250 ml", grund: "99,60 € / l", bilder: ["balsamico"], herkunft: "Modena, Italien", produzent: "Acetaia Esempio", produzentBild: "balsamico",
      text: "Zwölf Jahre in Fässern aus Kirsche, Eiche und Wacholder gereift. Dickflüssig, süß-säuerlich, mit Noten von Dörrpflaume – ein paar Tropfen genügen.", noten: ["Dörrpflaume", "Holz", "Karamell", "milde Säure"],
      zutaten: "Weinessig, eingekochter Traubenmost.", allergene: ["Sulfite"], lagerung: "Bei Zimmertemperatur, gut verschlossen.", haltbar: "Nahezu unbegrenzt", pro: "100 ml", naehr: N(1172, 276, 0, 0, 62, 60, 1, .05), passt: ["oel", "kaese", "brett"] },
    { id: "pasta", name: "Tagliatelle all'uovo, handgemacht", kat: "Pasta", preis: 6.9, inhalt: "500 g", grund: "13,80 € / kg", bilder: ["pasta", "pasta-hand"], marke: "Bestseller", herkunft: "Emilia-Romagna, Italien", produzent: "Pastificio Lucia", produzentBild: "pasta-hand",
      text: "Von Hand ausgerollt, mit frischen Eiern aus Freilandhaltung und langsam an der Luft getrocknet. Die raue Oberfläche hält jede Soße.", noten: ["eierig", "nussig", "bissfest"],
      zutaten: "Hartweizengrieß (enthält <b class=\"allergen\">Gluten</b>), frische <b class=\"allergen\">Eier</b> aus Freilandhaltung (30 %).", allergene: ["Gluten", "Ei"], lagerung: "Trocken und kühl lagern.", haltbar: "12 Monate", pro: "100 g", naehr: N(1550, 366, 4.1, 1.2, 66, 2.5, 15, .05), passt: ["oel", "kaese", "wein"] },
    { id: "kaese", name: "Pecorino stagionato, 12 Monate", kat: "Käse", preis: 14.5, inhalt: "300 g", grund: "48,33 € / kg", bilder: ["kaese"], herkunft: "Toskana, Italien", produzent: "Caseificio Esempio", produzentBild: "kaese", kuehl: true,
      text: "Aus roher Schafsmilch, zwölf Monate im Felsenkeller gereift. Kräftig, leicht salzig, mit feinen Kristallen – zu Honig und Birne ein Gedicht.", noten: ["kräftig", "salzig", "Heu", "Kristalle"],
      zutaten: "Schafs<b class=\"allergen\">milch</b> (roh), Salz, Lab. Rinde nicht zum Verzehr geeignet.", allergene: ["Milch"], lagerung: "Bei 4–8 °C im Kühlschrank, in Wachspapier.", haltbar: "Mindestens 6 Wochen ab Lieferung", pro: "100 g", naehr: N(1700, 410, 33, 22, .5, .5, 28, 1.8), passt: ["honig", "wein", "brett"] },
    { id: "honig", name: "Lindenblütenhonig aus Musterstadt", kat: "Süßes", preis: 9.9, inhalt: "500 g", grund: "19,80 € / kg", bilder: ["honig"], marke: "Regional", regional: true, herkunft: "Musterstadt, Deutschland", produzent: "Imkerei Beispiel", produzentBild: "honig",
      text: "Aus den Linden am Stadtrand, schonend geschleudert und nicht erhitzt. Flüssig, hell, mit einem Hauch Minze im Abgang.", noten: ["blumig", "Minze", "mild"],
      zutaten: "100 % Honig.", allergene: [], lagerung: "Trocken bei Zimmertemperatur. Kristallisiert natürlich – im Wasserbad bei 40 °C wieder flüssig.", haltbar: "2 Jahre", pro: "100 g", naehr: N(1390, 327, 0, 0, 81, 81, .3, 0), passt: ["kaese", "marmelade", "korb"] },
    { id: "marmelade", name: "Erdbeer-Fruchtaufstrich, 70 % Frucht", kat: "Süßes", preis: 5.9, inhalt: "220 g", grund: "26,82 € / kg", bilder: ["marmelade"], regional: true, marke: "Regional", herkunft: "Musterstadt, Deutschland", produzent: "Hof Muster", produzentBild: "marmelade",
      text: "Erdbeeren aus dem eigenen Feld, im kleinen Kupferkessel gekocht. Viel Frucht, wenig Zucker.", noten: ["fruchtig", "frisch", "wenig süß"],
      zutaten: "Erdbeeren (70 %), Rohrzucker, Zitronensaft, Geliermittel: Pektin.", allergene: [], lagerung: "Nach dem Öffnen im Kühlschrank, innerhalb von 3 Wochen aufbrauchen.", haltbar: "12 Monate", pro: "100 g", naehr: N(720, 170, .2, 0, 40, 38, .5, 0), passt: ["honig", "korb", "schokolade"] },
    { id: "schokolade", name: "Zartbitter 72 %, Ecuador", kat: "Süßes", preis: 4.9, inhalt: "80 g", grund: "61,25 € / kg", bilder: ["schokolade"], herkunft: "Ecuador / Musterstadt", produzent: "Manufaktur Esempio", produzentBild: "schokolade",
      text: "Edelkakao aus Ecuador, in kleinen Chargen geröstet und 72 Stunden conchiert. Fruchtig mit Noten von Kirsche und Kaffee.", noten: ["Kirsche", "Kaffee", "lang anhaltend"],
      zutaten: "Kakaomasse, Rohrzucker, Kakaobutter. Kann Spuren von <b class=\"allergen\">Milch</b> und <b class=\"allergen\">Haselnüssen</b> enthalten.", allergene: ["Spuren: Milch, Haselnuss"], lagerung: "Trocken bei 16–18 °C.", haltbar: "18 Monate", pro: "100 g", naehr: N(2420, 584, 43, 26, 33, 26, 8.5, .02), passt: ["wein", "marmelade", "korb"] },
    { id: "gewuerze", name: "Gewürz-Set Mediterran, 6 Gläser", kat: "Geschenke", preis: 29.9, inhalt: "6 × 40 g", grund: "124,58 € / kg", bilder: ["gewuerze"], herkunft: "Mittelmeerraum", produzent: "Gewürzhandel Muster", produzentBild: "gewuerze",
      text: "Oregano aus Griechenland, Rosmarin aus der Provence, Fenchelsamen, Chiliflocken, Zitronenpfeffer und Meersalz – in wiederbefüllbaren Gläsern.", noten: ["würzig", "aromatisch"],
      zutaten: "Oregano, Rosmarin, Fenchelsamen, Chili, Zitronenpfeffer (Pfeffer, Zitronenschale, Salz), Meersalz.", allergene: [], lagerung: "Trocken und lichtgeschützt.", haltbar: "24 Monate", pro: "100 g", naehr: N(1100, 265, 4, .5, 30, 4, 9, 2), passt: ["oel", "pasta", "korb"] },
    { id: "wein", name: "Primitivo di Manduria DOC 2022", kat: "Wein", preis: 16.9, inhalt: "0,75 l", grund: "22,53 € / l", bilder: ["wein"], herkunft: "Apulien, Italien", produzent: "Cantina Esempio", produzentBild: "wein", ab18: true,
      text: "Dicht, samtig und warm – mit Aromen von Brombeere, Pflaume und einem Hauch Vanille aus dem Barrique. 14,5 % vol.", noten: ["Brombeere", "Pflaume", "Vanille", "samtig"],
      zutaten: "Wein aus Primitivo-Trauben. Enthält <b class=\"allergen\">Sulfite</b>.", allergene: ["Sulfite"], lagerung: "Liegend, dunkel, bei 12–16 °C.", haltbar: "Trinkreif bis 2030", pro: "100 ml", naehr: N(360, 86, 0, 0, 2.6, .6, .1, 0), passt: ["kaese", "pasta", "schokolade"] },
    { id: "brett", name: "Probierbox Käse & Salumi", kat: "Käse", preis: 34.9, inhalt: "ca. 650 g", grund: "53,69 € / kg", bilder: ["brett"], marke: "Für 2–3 Personen", herkunft: "Italien", produzent: "Unsere Auswahl", produzentBild: "brett", kuehl: true,
      text: "Drei Käse, zwei Salumi, Feigensenf und Grissini – fertig für den Abend. Jede Woche neu zusammengestellt.", noten: ["vielfältig", "zum Teilen"],
      zutaten: "Pecorino, Taleggio, Gorgonzola (aus <b class=\"allergen\">Milch</b>), Salami, Prosciutto, Feigensenf (<b class=\"allergen\">Senf</b>), Grissini (<b class=\"allergen\">Gluten</b>).", allergene: ["Milch", "Senf", "Gluten"], lagerung: "Bei 4–8 °C, innerhalb von 5 Tagen genießen.", haltbar: "5 Tage ab Lieferung", pro: "100 g", naehr: N(1500, 360, 28, 15, 6, 3, 22, 2.6), passt: ["wein", "balsamico", "honig"] },
    { id: "korb", name: "Geschenkkorb „Genießer“", kat: "Geschenke", preis: 69, inhalt: "7 Produkte", grund: "", bilder: ["korb"], marke: "Mit Grußkarte", herkunft: "Unsere Auswahl", produzent: "Feinkost Reeder", produzentBild: "korb",
      text: "Olivenöl, Balsamico, Tagliatelle, Honig, Fruchtaufstrich, Schokolade und Gewürzsalz – im Weidenkorb, mit handgeschriebener Karte.", noten: ["zum Verschenken"],
      zutaten: "Siehe einzelne Produkte. Enthält <b class=\"allergen\">Gluten</b>, <b class=\"allergen\">Ei</b>, <b class=\"allergen\">Sulfite</b>.", allergene: ["Gluten", "Ei", "Sulfite"], lagerung: "Trocken und kühl.", haltbar: "Mindestens 6 Monate", pro: "", naehr: null, passt: ["wein", "kaese", "schokolade"] },
  ];
  const WOCHENKISTE = { id: "wochenkiste", name: "Wochenkiste Gemüse & Obst", preis: 24.9, bilder: ["kiste"], inhalt: "Größe M" };
  const KISTE_GROESSE = { S: [17.9, "1–2 Personen"], M: [24.9, "2–3 Personen"], L: [34.9, "4–5 Personen"] };
  const finde = id => PRODUKTE.find(p => p.id === id) || (id === "wochenkiste" ? WOCHENKISTE : null);
  const pbild = p => p.produzentBild === "pasta" ? "pasta-hand" : p.produzentBild;

  /* ---------- Korb, Merkliste, Abholen/Liefern ---------- */
  const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let korb = lies("feinkost-korb", []), merk = lies("feinkost-merk", []), weg = lies("feinkost-weg", "abholen");
  const preisVon = x => x.id === "wochenkiste" ? KISTE_GROESSE[x.groesse || "M"][0] : finde(x.id).preis;
  const nameVon = x => x.id === "wochenkiste" ? `Wochenkiste ${x.groesse} · ${x.rhythmus}` : finde(x.id).name;
  const summe = () => korb.reduce((s, x) => s + preisVon(x) * x.menge, 0);
  const stueck = () => korb.reduce((s, x) => s + x.menge, 0);
  const speichern = () => { schreib("feinkost-korb", korb); anzeigen(); };
  const hupf = el => { el.classList.remove("hupf"); void el.offsetWidth; el.classList.add("hupf"); };
  const anzeigen = (neu) => {
    const z = summe(), n = stueck();
    $("[data-korb-summe]").textContent = euro(z);
    const zz = $("[data-korb-zahl]"); zz.textContent = n; zz.hidden = !n;
    const mz = $("[data-merk-zahl]"); mz.textContent = merk.length; mz.hidden = !merk.length;
    const leiste = $("#korbleiste"); leiste.hidden = !n || SEITE === "kasse" || SEITE === "danke";
    $("[data-leiste-zahl]").textContent = n; $("[data-leiste-summe]").textContent = euro(z);
    $("[data-leiste-frei]").textContent = weg === "abholen" ? "Abholung im Laden – kostenlos" : z >= FREI ? "Lieferung kostenlos" : `Noch ${euro(FREI - z)} bis zur kostenlosen Lieferung`;
    $("[data-leiste-balken]").style.transform = `scaleX(${Math.min(1, z / FREI).toFixed(3)})`;
    if (neu) { hupf($(".lk__korb")); leiste.classList.remove("wackel"); void leiste.offsetWidth; leiste.classList.add("wackel"); }
    if (!$("#blatt").hidden) blattFuellen();
  };
  const inDenKorb = (eintrag, menge = 1) => {
    const p = korb.find(x => x.id === eintrag.id && x.groesse === eintrag.groesse && x.rhythmus === eintrag.rhythmus);
    if (p) p.menge += menge; else korb.push({ ...eintrag, menge });
    schreib("feinkost-korb", korb); anzeigen(true);
    melden(`${menge}× ${esc(eintrag.id === "wochenkiste" ? "Wochenkiste" : finde(eintrag.id).name)} im Korb`);
  };
  const merkUmschalten = id => { merk = merk.includes(id) ? merk.filter(x => x !== id) : [...merk, id]; schreib("feinkost-merk", merk); anzeigen(); $$(`[data-merk="${id}"]`).forEach(b => b.classList.toggle("ist-an", merk.includes(id))); };
  const meldung = $("#meldung");
  const melden = t => { meldung.innerHTML = t; meldung.hidden = false; clearTimeout(melden.t); melden.t = setTimeout(() => { meldung.hidden = true; }, 2600); };

  /* Blatt: der Korb zieht sich von unten auf */
  const blatt = $("#blatt"), blattInhalt = $("#blatt-inhalt");
  const freiZeile = z => weg === "abholen" ? `<div class="frei"><b>Abholung im Laden</b> – kostenlos, ab morgen 9 Uhr bereit.</div>` : `<div class="frei">${z >= FREI ? "<b>Ihre Lieferung ist kostenlos.</b>" : `Noch <b>${euro(FREI - z)}</b> bis zur kostenlosen Lieferung`}<i><b style="transform:scaleX(${Math.min(1, z / FREI).toFixed(3)})"></b></i></div>`;
  const blattFuellen = neuId => {
    const z = summe();
    blattInhalt.innerHTML = korb.length ? `${korb.map((x, i) => { const p = finde(x.id); return `<div class="posten${x.id === neuId ? " ist-neu" : ""}"><img src="${bild(p.bilder[0])}" alt=""><div><b>${esc(nameVon(x))}</b><small>${x.id === "wochenkiste" ? "Abo · erste Kiste am Donnerstag" : (p.inhalt || "") + (p.grund ? " · " + p.grund : "")}</small></div>
        <div class="posten__rechts"><b>${euro(preisVon(x) * x.menge)}</b><div class="stepper"><button type="button" data-menge="${i}" data-d="-1" aria-label="Weniger">−</button><span>${x.menge}</span><button type="button" data-menge="${i}" data-d="1" aria-label="Mehr">+</button></div></div></div>`; }).join("")}
      ${freiZeile(z)}<div class="summenzeile"><span>Summe</span><span>${euro(z)}</span></div>
      <div class="blatt__knoepfe"><button type="button" class="knopf knopf--rand" data-zu>Weiter einkaufen</button><a class="knopf" href="#/kasse">Zur Kasse</a></div>`
      : `<p class="leer">Ihr Korb ist noch leer.</p><a class="knopf" href="#/shop" data-zu>Zum Sortiment</a>`;
  };
  const blattAuf = auf => {
    if (!auf) { if (blatt.hidden) return; blatt.classList.remove("ist-offen"); setTimeout(() => { blatt.hidden = true; }, 380); document.body.style.overflow = ""; return; }
    blattFuellen(); blatt.hidden = false; void blatt.offsetWidth; blatt.classList.add("ist-offen"); document.body.style.overflow = "hidden";
  };
  blatt.addEventListener("click", e => {
    if (e.target.closest("[data-zu]")) return blattAuf(false);
    const me = e.target.closest("[data-menge]"); if (me) { const x = korb[+me.dataset.menge]; x.menge = Math.max(0, x.menge + +me.dataset.d); korb = korb.filter(y => y.menge > 0); speichern(); if (SEITE === "warenkorb") zeigen(); }
  });
  $$("[data-korb-auf]").forEach(b => b.addEventListener("click", () => blattAuf(true)));
  addEventListener("keydown", e => { if (e.key === "Escape") blattAuf(false); });

  // Abholen oder liefern – gilt für den ganzen Einkauf
  $$('input[name="weg-kopf"]').forEach(r => { r.checked = r.value === weg; r.addEventListener("change", () => { weg = r.value; schreib("feinkost-weg", weg); anzeigen(); melden(weg === "abholen" ? "Abholung im Laden gewählt – kostenlos" : "Lieferung gewählt – ab 60 € kostenlos"); }); });

  // Suche im Kopf
  $("[data-suche]").addEventListener("submit", e => { e.preventDefault(); const q = e.target.q.value.trim(); location.hash = q ? "#/suche/" + encodeURIComponent(q) : "#/shop"; });

  /* ---------- Bausteine ---------- */
  const herz = '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  const etikett = p => `<article class="etikett"><a href="#/produkt/${p.id}" class="etikett__bild">${p.marke ? `<span class="stempel${p.regional ? "" : " stempel--rot"}">${p.marke}</span>` : ""}<img src="${bild(p.bilder[0])}" alt="${esc(p.name)}" loading="lazy"></a>
      <div class="etikett__text"><span class="marke-klein">${esc(p.herkunft)}</span><h3><a href="#/produkt/${p.id}">${esc(p.name)}</a></h3>
      <div class="etikett__fuss"><span class="etikett__preis"><b>${euro(p.preis)}</b><small>${p.inhalt}${p.grund ? " · " + p.grund : ""}</small></span><button type="button" class="plus" data-plus="${p.id}" aria-label="${esc(p.name)} in den Korb">+</button></div></div></article>`;
  const zeile = p => `<article class="zeile rein"><a href="#/produkt/${p.id}" class="zeile__bild">${p.marke ? `<span class="stempel${p.regional ? "" : " stempel--rot"}">${p.marke}</span>` : ""}<img src="${bild(p.bilder[0])}" alt="${esc(p.name)}" loading="lazy"></a>
      <div><span class="marke-klein">${esc(p.herkunft)} · ${esc(p.produzent)}</span><h3><a href="#/produkt/${p.id}">${esc(p.name)}</a></h3><p class="zeile__info">${p.inhalt}${p.kuehl ? " · ❄ Kühlware" : ""}${p.ab18 ? " · ab 18" : ""}</p><div class="noten">${p.noten.map(t => `<span>${t}</span>`).join("")}</div></div>
      <div class="zeile__kauf"><div class="zeile__preis"><b>${euro(p.preis)}</b><small>${p.grund || "&nbsp;"}</small></div><div class="zeile__knoepfe"><div class="stepper" data-stepper><button type="button" data-anz="-1" aria-label="Weniger">−</button><span>1</span><button type="button" data-anz="1" aria-label="Mehr">+</button></div><button type="button" class="knopf knopf--klein" data-kaufen="${p.id}">In den Korb</button><button type="button" class="merk${merk.includes(p.id) ? " ist-an" : ""}" data-merk="${p.id}" aria-label="Merken">${herz}</button></div></div></article>`;
  const kistenPillen = (hell) => `<div class="pillen${hell ? " pillen--hell" : ""}">${Object.entries(KISTE_GROESSE).map(([g, [pr, fuer]]) => `<label><input type="radio" name="groesse" value="${g}" ${g === "M" ? "checked" : ""}><span>${g} · ${euro(pr)} <small>${fuer}</small></span></label>`).join("")}</div>
      <div class="pillen${hell ? " pillen--hell" : ""}"><label><input type="radio" name="rhythmus" value="wöchentlich" checked><span>Jede Woche</span></label><label><input type="radio" name="rhythmus" value="alle 2 Wochen"><span>Alle 2 Wochen</span></label></div>`;

  /* ---------- Ansichten ---------- */
  const ansicht = $("#ansicht");
  let SEITE = "start";
  const ANSICHTEN = {
    start() {
      document.title = "Feinkost Reeder – Olivenöl, Pasta, Käse & Wochenkiste | Muster-Feinkost";
      const KATS = [["Öl & Essig", "oel", "kaltgepresst"], ["Pasta", "pasta", "von Hand"], ["Käse", "kaese", "aus Rohmilch"], ["Süßes", "honig", "Honig & mehr"], ["Wein", "wein", "aus Apulien"], ["Geschenke", "korb", "Körbe & Sets"]];
      const p1 = finde("honig"), p2 = finde("kaese");
      return `<section class="mosaik" aria-label="Willkommen">
          <div class="kachel kachel--film"><video autoplay muted loop playsinline preload="auto" aria-hidden="true"><source src="bilder/oel-960.mp4" type="video/mp4" media="(max-width:760px)"><source src="bilder/oel-1920.mp4" type="video/mp4"></video>
            <div class="kachel__text"><span class="marke-klein">Neue Ernte 2026 · seit 1996 am Marktplatz</span><h1>Ehrliche Lebensmittel von Menschen, die wir kennen.</h1><a class="knopf knopf--hell" href="#/shop">Ins Sortiment</a></div></div>
          <div class="kachel kachel--tafel tafel"><span class="marke-klein">Kreidetafel</span><h2>Diese Woche frisch</h2><ul>
            <li><a href="#/produkt/oel">Olivenöl, neue Ernte</a><b>18,90 €</b></li><li><a href="#/produkt/kaese">Pecorino, frisch angeschnitten</a><b>14,50 €</b></li><li><a href="#/produkt/honig">Lindenblütenhonig, frisch geschleudert</a><b>9,90 €</b></li><li><a href="#/wochenkiste">Wochenkiste: Kürbis &amp; Feldsalat</a><b>ab 17,90 €</b></li></ul></div>
          <div class="mosaik__unten"><a class="kachel" href="#/produkt/${p1.id}"><img src="${bild(p1.bilder[0])}" alt="${esc(p1.name)}"><span class="preisschild">Honig vom Stadtrand<b>${euro(p1.preis)}</b></span></a><a class="kachel" href="#/produkt/${p2.id}"><img src="${bild(p2.bilder[0])}" alt="${esc(p2.name)}"><span class="preisschild">Pecorino, 12 Monate<b>${euro(p2.preis)}</b></span></a></div>
        </section>
        <section class="abschnitt kategorien"><div class="titelzeile"><h2>Was darf's sein?</h2><a href="#/shop">Ganzes Sortiment →</a></div>
          <div class="runde">${KATS.map(([k, b, u]) => `<a class="rund rein" href="#/shop/${k}"><span><img src="${bild(b)}" alt="" loading="lazy"></span>${k}<small>${u}</small></a>`).join("")}</div></section>
        <section class="abschnitt laden-leiste"><div class="titelzeile"><h2>Aus dem Laden</h2><div class="leiste__pfeile"><button type="button" data-schieben="-1" aria-label="Zurück">←</button><button type="button" data-schieben="1" aria-label="Weiter">→</button></div></div>
          <div class="leiste"><div class="leiste__spur" data-spur>${PRODUKTE.map(etikett).join("")}</div></div></section>
        <section class="abschnitt collage"><div class="collage__bilder rein"><img src="${bild("pasta-hand")}" alt="Pasta wird von Hand gemacht" loading="lazy"><img src="${bild("oel")}" alt="" loading="lazy"><img src="${bild("honig")}" alt="" loading="lazy"></div>
          <div class="rein"><span class="marke-klein">Unsere Produzenten</span><h2>Wir kennen jeden, der für uns arbeitet.</h2><p>Lucia rollt unsere Tagliatelle seit 40 Jahren von Hand. Die Oliven kommen von Familie Muster aus Apulien, der Honig von den Linden am Stadtrand.</p><div class="regionen"><span>Apulien</span><span>Emilia-Romagna</span><span>Toskana</span><span>Modena</span><span>Musterstadt</span></div><a class="knopf knopf--rand" href="#/herkunft">Alle Produzenten</a></div></section>
        <section class="band"><div><span class="marke-klein">Im Abo · jederzeit pausierbar</span><h2>Die Wochenkiste.</h2><p>Gemüse und Obst der Saison von drei Höfen aus der Region – jeden Donnerstag frisch gepackt.</p>${kistenPillen(false)}<button type="button" class="knopf knopf--hell" data-kiste>Kiste in den Korb</button></div><div class="band__bild"><img src="${bild("gemuese")}" alt="Frisches Gemüse" loading="lazy"></div></section>
        <section class="abschnitt"><div class="wege">
          <div class="weg rein"><svg viewBox="0 0 24 24"><path d="M3 10l9-6 9 6v10H3z"/><path d="M9 20v-6h6v6"/></svg><div><b>Abholen im Laden</b><p>Bis 18 Uhr bestellt, ab 9 Uhr am nächsten Morgen bereit – kostenlos.</p></div></div>
          <div class="weg rein"><svg viewBox="0 0 24 24"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/></svg><div><b>Lieferung in Musterstadt</b><p>Am nächsten Tag mit dem Lastenrad, ab 60 € kostenlos.</p></div></div>
          <div class="weg rein"><svg viewBox="0 0 24 24"><path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/></svg><div><b>Versand deutschlandweit</b><p>Kühlware im isolierten Karton, in 1–2 Werktagen.</p></div></div></div></section>`;
    },
    shop(kat, suche) {
      const kats = [...new Set(PRODUKTE.map(p => p.kat))];
      const aktiv = kats.includes(kat) ? kat : null;
      const q = (suche || "").toLowerCase();
      document.title = `${suche ? "Suche: " + suche : aktiv || "Sortiment"} – Feinkost Reeder`;
      const liste = PRODUKTE.filter(p => (!aktiv || p.kat === aktiv) && (!q || [p.name, p.herkunft, p.produzent, p.kat, ...p.noten].join(" ").toLowerCase().includes(q)));
      return `<section class="shop"><aside class="filterspalte"><div><h3>Kategorie</h3><nav><a href="#/shop" class="${!aktiv && !q ? "ist-an" : ""}">Alle <span>${PRODUKTE.length}</span></a>${kats.map(k => `<a href="#/shop/${k}" class="${k === aktiv ? "ist-an" : ""}">${k} <span>${PRODUKTE.filter(p => p.kat === k).length}</span></a>`).join("")}</nav></div>
          <div><h3>Eigenschaften</h3><label class="haken"><input type="checkbox" data-filter="regional"> Aus der Region</label><label class="haken"><input type="checkbox" data-filter="kuehl"> Kühlware</label><label class="haken"><input type="checkbox" data-filter="geschenk"> Geschenkidee</label><label class="haken"><input type="checkbox" data-filter="frei"> Ohne Allergene</label></div></aside>
        <div><div class="werkzeug"><div><h1>${suche ? `„${esc(suche)}“` : aktiv || "Unser Sortiment"}</h1><p data-anzahl-text>${liste.length} Produkte · ${weg === "abholen" ? "Abholung im Laden" : "Lieferung"}</p></div><select data-sort aria-label="Sortieren"><option value="">Empfohlen</option><option value="auf">Preis aufsteigend</option><option value="ab">Preis absteigend</option><option value="grund">Grundpreis</option></select></div>
          <div class="zeilen" data-liste>${liste.length ? liste.map(zeile).join("") : `<p class="leer">Dazu haben wir leider nichts gefunden.<br><br><a class="knopf knopf--rand" href="#/shop">Ganzes Sortiment</a></p>`}</div></div></section>`;
    },
    suche(q) { return ANSICHTEN.shop(null, q); },
    produkt(id) {
      const p = PRODUKTE.find(x => x.id === id); if (!p) return ANSICHTEN.shop();
      document.title = `${p.name} – Feinkost Reeder`;
      const n = p.naehr, z = v => String(v).replace(".", ",");
      const reiter = [["beschreibung", "Beschreibung", `<p>${esc(p.text)}</p><div class="noten" style="margin-top:14px">${p.noten.map(t => `<span>${t}</span>`).join("")}</div>`],
        ["herkunft", "Herkunft", `<div class="produzent-kurz"><img src="${bild(pbild(p))}" alt=""><div><b>${esc(p.produzent)}</b><br>${esc(p.herkunft)}<br><a href="#/herkunft" style="color:var(--gruen);font-weight:600">Alle Produzenten →</a></div></div>`],
        ["zutaten", "Zutaten & Allergene", `<p>${p.zutaten}</p><p><b>Allergene:</b> ${p.allergene.length ? p.allergene.join(", ") : "keine kennzeichnungspflichtigen"}</p>`],
        ...(n ? [["naehrwerte", "Nährwerte", `<table class="naehrwerte"><caption style="text-align:left;color:var(--grau);font-size:14px;padding-bottom:6px">Durchschnittliche Nährwerte pro ${p.pro}</caption><tbody><tr><th>Energie</th><td>${n.kj} kJ / ${n.kcal} kcal</td></tr><tr><th>Fett</th><td>${z(n.fett)} g</td></tr><tr class="ein"><th>davon gesättigte Fettsäuren</th><td>${z(n.ges)} g</td></tr><tr><th>Kohlenhydrate</th><td>${z(n.kh)} g</td></tr><tr class="ein"><th>davon Zucker</th><td>${z(n.zucker)} g</td></tr><tr><th>Eiweiß</th><td>${z(n.eiweiss)} g</td></tr><tr><th>Salz</th><td>${z(n.salz)} g</td></tr></tbody></table>`]] : []),
        ["lagerung", "Lagerung", `<p>${esc(p.lagerung)}</p><p><b>Haltbarkeit:</b> ${esc(p.haltbar)}</p>`]];
      return `<p class="pfad"><a href="#/shop">Sortiment</a> › <a href="#/shop/${p.kat}">${p.kat}</a> › ${esc(p.name)}</p>
        <section class="pseite"><div class="pbilder"><div class="pbilder__gross"><img src="${bild(p.bilder[0])}" alt="${esc(p.name)}" data-gross></div>${p.bilder.length > 1 ? `<div class="pbilder__klein">${p.bilder.map((b, i) => `<button type="button" class="${i ? "" : "ist-an"}" data-bild="${b}" aria-label="Bild ${i + 1}"><img src="${bild(b)}" alt=""></button>`).join("")}</div>` : ""}</div>
          <div class="kaufbox"><p class="kaufbox__herkunft"><i></i>${esc(p.herkunft)} · ${esc(p.produzent)}</p><h1>${esc(p.name)}</h1>
            <div class="kaufbox__preis"><b>${euro(p.preis)}</b><span>${p.inhalt}${p.grund ? " · Grundpreis " + p.grund : ""}</span></div>
            ${p.kuehl ? '<p class="hinweis hinweis--kalt">❄ Kühlware – kommt im isolierten Karton</p>' : ""}${p.ab18 ? '<p class="hinweis hinweis--alter">Abgabe nur an Personen ab 18 Jahren</p>' : ""}
            <div class="kaufbox__knoepfe"><div class="stepper" data-stepper><button type="button" data-anz="-1" aria-label="Weniger">−</button><span>1</span><button type="button" data-anz="1" aria-label="Mehr">+</button></div><button type="button" class="knopf" data-kaufen="${p.id}">In den Korb · ${euro(p.preis)}</button><button type="button" class="merk${merk.includes(p.id) ? " ist-an" : ""}" data-merk="${p.id}" aria-label="Merken">${herz}</button></div>
            <div class="kaufbox__weg"><div><b>Abholen</b>morgen ab 9 Uhr · kostenlos</div><div><b>Liefern</b>morgen · ab 60 € kostenlos</div></div>
            <p style="font-size:13px;color:var(--grau)">inkl. MwSt. · Preise und Angaben sind Beispiele</p></div></section>
        <section class="reiter"><div class="reiter__leiste" role="tablist" aria-label="Produktdetails">${reiter.map(([k, t], i) => `<button type="button" role="tab" id="tab-${k}" aria-controls="panel-${k}" aria-selected="${i === 0}" data-reiter="${k}">${t}</button>`).join("")}</div>
          ${reiter.map(([k, , inhalt], i) => `<div class="reiter__inhalt" role="tabpanel" id="panel-${k}" aria-labelledby="tab-${k}" ${i ? "hidden" : ""}>${inhalt}</div>`).join("")}</section>
        <section class="abschnitt laden-leiste passt"><div class="titelzeile"><h2>Passt dazu</h2></div><div class="leiste"><div class="leiste__spur">${p.passt.map(finde).filter(Boolean).concat(PRODUKTE.filter(x => x.id !== p.id && !p.passt.includes(x.id)).slice(0, 2)).map(etikett).join("")}</div></div></section>`;
    },
    herkunft() {
      document.title = "Unsere Produzenten – Feinkost Reeder";
      return `<section class="seitenkopf"><span class="marke-klein">Herkunft</span><h1>Wir kennen jeden, der für uns arbeitet.</h1><p>Jedes Jahr besuchen wir unsere Produzenten – hier sind einige von ihnen.</p></section>
        <section class="produzenten">${["oel", "pasta", "kaese", "honig", "balsamico", "wein"].map(finde).map(p => `<article class="produzent rein"><img src="${bild(pbild(p))}" alt="" loading="lazy"><div><span class="marke-klein">${esc(p.herkunft)}</span><h3>${esc(p.produzent)}</h3><p>${esc(p.text)}</p><a href="#/produkt/${p.id}">${esc(p.name)} →</a></div></article>`).join("")}</section>`;
    },
    wochenkiste() {
      document.title = "Wochenkiste im Abo – Feinkost Reeder";
      return `<section class="kiste-seite"><div class="kiste-seite__bild"><img src="${bild("gemuese")}" alt="Frisches Gemüse"></div>
        <div><span class="marke-klein">Drei Höfe aus der Region · im Abo</span><h1>Die Wochenkiste</h1><p>Gemüse und Obst der Saison, jeden Donnerstag frisch gepackt. Diese Woche (Größe M): Kartoffeln, Möhren, Lauch, Rote Bete, Feldsalat, Äpfel, Birnen und ein Glas Fruchtaufstrich vom Hof Muster.</p>
          <p class="kiste-seite__preis" data-kiste-preis>${euro(24.9)} <small>pro Kiste</small></p>
          <h3>Größe</h3>${kistenPillen(true).replace('<div class="pillen pillen--hell"><label><input type="radio" name="rhythmus"', '<h3>Rhythmus</h3><div class="pillen pillen--hell"><label><input type="radio" name="rhythmus"')}
          <button type="button" class="knopf" data-kiste>Abo starten</button><p style="margin-top:14px;font-size:14px;color:var(--grau)">Jederzeit pausieren oder kündigen · Abneigungen hinterlegen</p></div></section>`;
    },
    merkliste() {
      document.title = "Merkliste – Feinkost Reeder";
      const liste = merk.map(finde).filter(Boolean);
      return `<section class="seitenkopf"><h1>Merkliste</h1><p>${liste.length ? liste.length + " Produkte gemerkt" : "Noch nichts gemerkt – tippen Sie auf das Herz bei einem Produkt."}</p></section>
        <section class="shop" style="grid-template-columns:1fr"><div class="zeilen">${liste.map(zeile).join("")}</div></section>`;
    },
    warenkorb() { setTimeout(() => blattAuf(true), 50); return ANSICHTEN.shop(); },
    kasse() {
      document.title = "Kasse – Feinkost Reeder";
      if (!korb.length) return `<section class="danke"><h1>Ihr Korb ist leer.</h1><a class="knopf" href="#/shop">Zum Sortiment</a></section>`;
      const z = summe(), tage = []; for (let d = 1; tage.length < 4 && d < 14; d++) { const t = new Date(); t.setDate(t.getDate() + d); if (t.getDay() >= 2 && t.getDay() <= 6) tage.push(t.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })); }
      const lieferPreis = z >= FREI ? 0 : 4.9;
      return `<section class="kasse"><h1>Fast geschafft.</h1>
        <form data-kasse><div class="schritt"><h2><span>1</span>Abholen oder liefern?</h2><div class="wahlkarten">
            <label><input type="radio" name="weg" value="abholen" ${weg === "abholen" ? "checked" : ""}><span><b>Abholen</b>im Laden<small>kostenlos</small></span></label>
            <label><input type="radio" name="weg" value="liefern" ${weg === "liefern" ? "checked" : ""}><span><b>Liefern</b>in Musterstadt<small>${lieferPreis ? euro(lieferPreis) : "kostenlos"}</small></span></label>
            <label><input type="radio" name="weg" value="versand"><span><b>Versand</b>deutschlandweit<small>${z >= FREI ? "kostenlos" : "6,90 €"}</small></span></label></div>
            <label class="feld">Wunschtag<select name="tag">${tage.map(t => `<option>${t}</option>`).join("")}</select></label></div>
          <div class="schritt"><h2><span>2</span>Ihre Daten</h2><div class="felder"><label class="feld">Vorname<input name="vorname" autocomplete="given-name" required></label><label class="feld">Nachname<input name="nachname" autocomplete="family-name" required></label></div><label class="feld">E-Mail für die Bestätigung<input type="email" name="mail" autocomplete="email" required></label></div>
          <div class="schritt"><h2><span>3</span>Bezahlen</h2><div class="wahlkarten"><label><input type="radio" name="zahl" checked><span><b>PayPal</b></span></label><label><input type="radio" name="zahl"><span><b>Karte</b></span></label><label><input type="radio" name="zahl"><span><b>Bar im Laden</b><small>bei Abholung</small></span></label></div>
            <button class="knopf" type="submit">Zahlungspflichtig bestellen · ${euro(z)}</button><p style="font-size:13px;color:var(--grau)">Beispiel-Shop: Es wird nichts bestellt und keine Zahlung ausgelöst.</p></div></form>
        <aside class="bon"><h2>Ihr Einkauf</h2>${korb.map(x => `<div class="bon__zeile"><span>${x.menge}× ${esc(nameVon(x))}</span><span>${euro(preisVon(x) * x.menge)}</span></div>`).join("")}<div class="bon__zeile bon__zeile--summe"><span>Summe</span><span>${euro(z)}</span></div></aside></section>`;
    },
    danke() { document.title = "Danke – Feinkost Reeder"; return `<section class="danke"><span class="marke-klein">Bestellung eingegangen</span><h1>Danke – wir packen schon.</h1><p>In einem echten Shop kämen jetzt die Bestätigung per E-Mail und die Abholnummer. Hier ist es nur ein Beispiel – es wurde nichts bestellt.</p><a class="knopf" href="#/">Zur Startseite</a></section>`; },
  };

  /* ---------- Seitenwechsel ---------- */
  const zeigen = () => {
    const teile = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/");
    const name = ANSICHTEN[teile[0]] ? teile[0] : "start";
    SEITE = name; blattAuf(false);
    ansicht.innerHTML = ANSICHTEN[name](teile[1]);
    ansicht.classList.remove("ansicht-neu"); void ansicht.offsetWidth; ansicht.classList.add("ansicht-neu");
    $$(".regal a").forEach(a => { const ziel = decodeURIComponent(a.getAttribute("href")); a.classList.toggle("ist-an", ziel === "#/" + teile.filter(Boolean).join("/") || (name === "produkt" && ziel === "#/shop/" + (PRODUKTE.find(x => x.id === teile[1])?.kat || ""))); });
    if (name !== "suche") $("[data-suche]").q.value = "";
    scrollTo({ top: 0, behavior: "instant" });
    const v = $(".kachel--film video"); if (v && ruhig) { v.removeAttribute("autoplay"); v.pause(); }
    anzeigen(); einblenden(); erklaert.setze(name);
  };
  addEventListener("hashchange", zeigen);

  /* ---------- Bedienung ---------- */
  ansicht.addEventListener("click", e => {
    const m = e.target.closest("[data-merk]"); if (m) { e.preventDefault(); merkUmschalten(m.dataset.merk); if (SEITE === "merkliste") zeigen(); return; }
    const a = e.target.closest("[data-anz]"); if (a) { const sp = a.closest("[data-stepper]").querySelector("span"); sp.textContent = Math.max(1, Math.min(20, +sp.textContent + +a.dataset.anz)); const k = a.closest(".kaufbox"); if (k) k.querySelector("[data-kaufen]").textContent = "In den Korb · " + euro(finde(k.querySelector("[data-kaufen]").dataset.kaufen).preis * +sp.textContent); return; }
    const k = e.target.closest("[data-kaufen]"); if (k) { const sp = k.parentElement.querySelector("[data-stepper] span"); inDenKorb({ id: k.dataset.kaufen }, +(sp?.textContent || 1)); if (sp) sp.textContent = 1; return; }
    const pl = e.target.closest("[data-plus]"); if (pl) { inDenKorb({ id: pl.dataset.plus }); pl.textContent = "✓"; setTimeout(() => { pl.textContent = "+"; }, 1200); return; }
    const ki = e.target.closest("[data-kiste]"); if (ki) { inDenKorb({ id: "wochenkiste", groesse: $("input[name=groesse]:checked").value, rhythmus: $("input[name=rhythmus]:checked").value }); return; }
    const sc = e.target.closest("[data-schieben]"); if (sc) { const s = $("[data-spur]"); s.scrollBy({ left: +sc.dataset.schieben * s.clientWidth * .8, behavior: "smooth" }); return; }
    const b = e.target.closest("[data-bild]"); if (b) { $("[data-gross]").src = bild(b.dataset.bild); $$("[data-bild]").forEach(x => x.classList.toggle("ist-an", x === b)); return; }
    const r = e.target.closest("[data-reiter]"); if (r) { $$("[data-reiter]").forEach(x => x.setAttribute("aria-selected", x === r)); $$(".reiter__inhalt").forEach(p => { p.hidden = p.id !== "panel-" + r.dataset.reiter; }); }
  });
  ansicht.addEventListener("keydown", e => {   // Reiter mit Pfeiltasten
    const r = e.target.closest("[data-reiter]"); if (!r || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const alle = $$("[data-reiter]"), i = alle.indexOf(r), n = alle[(i + (e.key === "ArrowRight" ? 1 : alle.length - 1)) % alle.length]; n.focus(); n.click();
  });
  ansicht.addEventListener("change", e => {
    if (e.target.name === "groesse") { const el = $("[data-kiste-preis]"); if (el) el.firstChild.textContent = euro(KISTE_GROESSE[e.target.value][0]) + " "; }
    if (e.target.name === "weg") { weg = e.target.value === "versand" ? "liefern" : e.target.value; schreib("feinkost-weg", weg); $$('input[name="weg-kopf"]').forEach(r => { r.checked = r.value === weg; }); anzeigen(); }
    if (e.target.matches("[data-filter]")) {
      const an = $$("[data-filter]:checked").map(x => x.dataset.filter);
      let n = 0;
      $$(".zeile", $("[data-liste]")).forEach(z => { const p = finde(z.querySelector("[data-kaufen]").dataset.kaufen); const ok = an.every(f => f === "regional" ? p.regional : f === "kuehl" ? p.kuehl : f === "geschenk" ? p.kat === "Geschenke" || p.id === "wein" : !p.allergene.length); z.hidden = !ok; if (ok) n++; });
      $("[data-anzahl-text]").textContent = `${n} Produkte · ${weg === "abholen" ? "Abholung im Laden" : "Lieferung"}`;
    }
    if (e.target.matches("[data-sort]")) {
      const liste = $("[data-liste]"), zeilen = $$(".zeile", liste), p = z => finde(z.querySelector("[data-kaufen]").dataset.kaufen), gp = x => parseFloat((x.grund || "999").replace(",", ".")) || 999;
      const v = e.target.value; if (v) zeilen.sort((a, b) => v === "auf" ? p(a).preis - p(b).preis : v === "ab" ? p(b).preis - p(a).preis : gp(p(a)) - gp(p(b))).forEach(z => liste.append(z));
    }
  });
  ansicht.addEventListener("submit", e => {
    e.preventDefault();
    if (e.target.matches("[data-kasse]")) { if (!e.target.checkValidity()) return melden("Bitte alle Felder ausfüllen."); korb = []; speichern(); location.hash = "#/danke"; }
  });

  const einblenden = () => {
    if (!("IntersectionObserver" in window) || ruhig) return $$(".rein").forEach(el => el.classList.add("ist-da"));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("ist-da"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    $$(".rein").forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; io.observe(el); });
  };

  /* ---------- „Reeder erklärt“ ---------- */
  const TEXTE = {
    start: [
      { sel: ".mosaik", titel: "Ein Laden, kein Katalog", punkte: ["Mosaik aus Video, Kreidetafel und Preisschildern – wie der Blick ins Schaufenster", "„Diese Woche frisch“ gibt jeden Montag einen Grund, wiederzukommen"] },
      { sel: ".kategorien", titel: "Stöbern wie am Regal", punkte: ["Runde Bilder statt Menüs – man sieht, was man bekommt"] },
      { sel: ".laden-leiste", titel: "Mit einem Tipp im Korb", punkte: ["Das Plus legt das Produkt sofort in den Korb – die Leiste unten zählt mit"] },
      { sel: ".collage", titel: "Menschen hinter dem Produkt", punkte: ["Namen, Regionen und Bilder machen den Preis verständlich"] },
      { sel: ".band", titel: "Wiederkehrender Umsatz", punkte: ["Die Wochenkiste lässt sich direkt hier zusammenstellen – Größe, Rhythmus, fertig"] },
    ],
    shop: [{ sel: ".filterspalte", titel: "Filtern wie im Fachhandel", punkte: ["Kategorien mit Anzahl, dazu regional, Kühlware, Geschenkidee, ohne Allergene"] }, { sel: ".zeilen", titel: "Kaufen direkt in der Liste", punkte: ["Jede Zeile zeigt Herkunft, Geschmack, Preis und Grundpreis – Menge wählen, in den Korb, ohne die Seite zu wechseln"] }],
    suche: [{ sel: ".zeilen", titel: "Suche, die versteht", punkte: ["Gesucht wird in Namen, Herkunft, Produzent und Geschmack – „Apulien“ findet Öl und Wein"] }],
    produkt: [{ sel: ".kaufbox", titel: "Alles in einer Kaufbox", punkte: ["Preis, Grundpreis, Menge, Abholen oder Liefern – der Knopf zeigt sofort den Gesamtpreis"] }, { sel: ".reiter", titel: "Details, sauber sortiert", punkte: ["Beschreibung, Herkunft, Zutaten mit markierten Allergenen, Nährwerte, Lagerung – in Reitern statt endloser Seite"] }, { sel: ".passt", titel: "Mehr pro Einkauf", punkte: ["Öl zur Pasta, Wein zum Käse – mit einem Tipp im Korb"] }],
    herkunft: [{ sel: ".produzenten", titel: "Vertrauen durch Gesichter", punkte: ["Jeder Produzent mit Region, Geschichte und Weg zu seinem Produkt"] }],
    wochenkiste: [{ sel: ".kiste-seite", titel: "Ein Abo in zwei Klicks", punkte: ["Größe und Rhythmus wählen – pausieren und kündigen jederzeit senkt die Hürde"] }],
    kasse: [{ sel: ".schritt", titel: "Drei klare Schritte", punkte: ["Abholen oder liefern zuerst – mit Preis an jeder Karte; „Bar im Laden“ für Stammkunden"] }],
  };
  const erklaert = (() => {
    const karte = document.createElement("aside"); karte.className = "erklaert"; karte.setAttribute("aria-live", "polite"); karte.setAttribute("aria-label", "Reeder erklärt");
    const an = document.createElement("button"); an.className = "erklaert-an"; an.type = "button"; an.innerHTML = '<span class="erklaert__marke">R</span> Erklärungen einblenden';
    document.body.append(karte, an);
    let liste = [], aus = false, aktiv = -1, start = true, tauschT = 0, hoeheT = 0;
    try { aus = sessionStorage.getItem("erklaert-aus-feinkost") === "1"; } catch {}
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
      if (start && scrollY <= 40) return zeig(-1);
      const linie = innerHeight * .55; let treffer = -1;
      liste.forEach((e, k) => { const r = e.el.getBoundingClientRect(); if (r.top <= linie && r.bottom >= linie) treffer = k; });
      if (treffer < 0) { let best = 1e9; liste.forEach((e, k) => { const r = e.el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - linie); if (d < best) { best = d; treffer = k; } }); }
      zeig(treffer);
    };
    let wartet = false;
    addEventListener("scroll", () => { if (wartet) return; wartet = true; requestAnimationFrame(() => { wartet = false; pruefen(); }); }, { passive: true });
    karte.addEventListener("click", e => { if (!e.target.closest(".erklaert__zu")) return; aus = true; try { sessionStorage.setItem("erklaert-aus-feinkost", "1"); } catch {} zeig(aktiv); });
    an.addEventListener("click", () => { aus = false; try { sessionStorage.removeItem("erklaert-aus-feinkost"); } catch {} aktiv = -1; pruefen(); });
    return { setze(name) { liste = (TEXTE[name] || []).map(e => ({ ...e, el: $(e.sel, ansicht) })).filter(e => e.el); start = name === "start"; aktiv = -1; karte.classList.remove("ist-da"); setTimeout(pruefen, 300); } };
  })();

  const kopf = $("#kopf"), hoehe = () => document.documentElement.style.setProperty("--kh", kopf.offsetHeight + "px");
  if ("ResizeObserver" in window) new ResizeObserver(hoehe).observe(kopf); hoehe();
  zeigen();
})();
