// Perspektive – Produkt-Demo: Thema wählen, mit einer erfundenen Figur der Gegenposition sprechen, Auswertung der eigenen
// Rhetorik mit besserer Formulierung, dann gezielt üben. KI-Antworten sind vorbereitet und erscheinen „getippt“.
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

  /* ---------- Bildschirm skalieren (393 Punkte breit) ---------- */
  const glas = $(".iphone__glas"), schirm = $("#schirm");
  const passe = () => { const s = glas.clientWidth / 393 || 1; schirm.style.transform = `scale(${s})`; schirm.style.height = `${glas.clientHeight / s}px`; };
  new ResizeObserver(passe).observe(glas); passe();

  /* ---------- Erfundene Figuren (Gegenpositionen) ---------- */
  const F = {
    juergen: { name: "Jürgen", alter: 58, info: "Bäckermeister mit 14 Angestellten · Münsterland", farbe: "#B4573E",
      kern: "Ich gönne jedem mehr Freizeit – aber eine Vier-Tage-Woche als Pflicht würde Betriebe wie meinen kaputt machen.",
      text: "Meine Backstube läuft sechs Tage die Woche, ab drei Uhr nachts. Seit zwei Jahren suche ich einen Gesellen – vergeblich. Wenn alle nur noch vier Tage arbeiten, brauche ich Leute, die es schlicht nicht gibt. Dann bleibt die Filiale samstags zu, und samstags machen wir ein Drittel unseres Umsatzes. Ich habe selbst zwanzig Jahre lang kaum Urlaub gemacht, damit der Laden läuft. Ich trage Verantwortung für vierzehn Familien.",
      gefuehl: ["Verantwortung für sein Team und dessen Familien", "Sorge, den Familienbetrieb zu verlieren", "Eigene Opfer: jahrelang kaum Urlaub"],
      fakten: ["Fachkräftemangel im Bäckerhandwerk", "Backstube und Verkauf laufen sechs Tage", "Der Samstag bringt ein Drittel des Umsatzes"],
      stich: /backstube|betrieb|gesell|samstag|familie|verantwortung|handwerk|umsatz|personal|leute/i,
      warm: "Danke, dass du das mit dem Betrieb ernst nimmst. Dass Firmen damit Leute finden, habe ich auch gelesen – im Büro mag das klappen. Aber meine Brötchen backen sich nicht an vier Tagen. Wie soll das bei uns konkret aussehen?",
      kuehl: "Das klingt in der Theorie schön. Aber hast du schon mal einen Dienstplan für eine Backstube geschrieben? Wenn ich vier Tage anbiete, fehlen mir jede Woche zwei Tage Besetzung.",
      schluss: "Ich sehe es immer noch anders. Aber ich merke, dass du nicht einfach über uns Kleine hinweggehst – das ist mehr, als ich sonst höre.",
      vorschlag: "Ich verstehe, dass du Verantwortung für vierzehn Familien trägst – das nehme ich ernst. Was müsste passieren, damit eine Vier-Tage-Woche auch in deiner Backstube funktioniert?",
      verbindet: "Ihr wollt beide, dass Arbeit Menschen nicht kaputt macht. Jürgen denkt an seine vierzehn Leute und den Betrieb, du an alle, die mehr Erholung brauchen. Euer gemeinsamer Ausgangspunkt: Gute Leute sollen bleiben wollen – offen ist nur, wie das in jeder Branche gelingt." },
    selin: { name: "Selin", alter: 34, info: "Pflegefachkraft und Mutter · Leipzig", farbe: "#2D6B70",
      kern: "Für mich ist die Vier-Tage-Woche kein Luxus – sie ist der Grund, warum Leute wie ich überhaupt im Beruf bleiben.",
      text: "Ich arbeite seit zwölf Jahren in der Pflege. Fünf Schichten pro Woche habe ich irgendwann nicht mehr geschafft – mein Rücken nicht und meine Familie auch nicht. Zwei Kolleginnen haben ganz aufgehört. Seit unser Haus eine Vier-Tage-Woche mit längeren Schichten anbietet, kommen sogar wieder Bewerbungen. Ich arbeite nicht weniger gern. Ich arbeite endlich wieder gesund.",
      gefuehl: ["Erschöpfung nach Jahren im Schichtdienst", "Wunsch nach Zeit für die Familie", "Angst, den Beruf aufgeben zu müssen"],
      fakten: ["Viele Pflegekräfte steigen vorzeitig aus", "Ihr Haus bekommt seit dem Modell wieder Bewerbungen", "Gleiche Stunden in längeren Schichten"],
      stich: /pflege|schicht|rücken|familie|kolleg|bewerbung|gesund|erschöpf/i,
      warm: "Schön, dass du die Sorgen der Betriebe nicht wegwischst. Ich sage ja nicht, dass es überall gleich laufen muss. Aber wenn niemand mehr in der Pflege arbeiten will, hilft uns auch keine Sechs-Tage-Woche. Was wäre für dich ein fairer Mittelweg?",
      kuehl: "Ich verstehe den Einwand, aber er klingt, als wäre Erschöpfung ein Privatproblem. In meinem Beruf ist sie der Grund, warum Stationen schließen.",
      schluss: "Wir sind uns nicht einig – aber du hast mir zugehört. Das passiert in solchen Debatten selten.",
      vorschlag: "Ich verstehe, dass zwölf Jahre Schichtdienst an die Substanz gehen. Wäre ein Modell, das Betriebe freiwillig wählen können, für dich ein Schritt in die richtige Richtung?",
      verbindet: "Ihr wollt beide, dass Betriebe ihre Leute halten. Selin erlebt, wie Erschöpfung Fachkräfte vertreibt, du siehst die Grenzen kleiner Betriebe. Euer gemeinsamer Nenner: Arbeit muss so gestaltet sein, dass Menschen bleiben – und Betriebe bestehen." },
    martina: { name: "Martina", alter: 47, info: "Lehrerin an einer Gesamtschule · Bremen", farbe: "#B4573E",
      kern: "Ich bin für ein Handyverbot an Schulen, weil ich jeden Tag sehe, wie Kinder sich gegenseitig nicht mehr wahrnehmen.",
      text: "In meiner siebten Klasse sitzen in der Pause zwanzig Kinder nebeneinander und reden kaum. Wer kein Handy hat, gehört nicht dazu. Letztes Jahr ging ein Video herum, auf dem ein Mädchen weinend im Treppenhaus saß – gefilmt von Mitschülern. Seit wir die Handys morgens einsammeln, wird auf dem Schulhof wieder gespielt. Ich will die Technik nicht verteufeln. Ich will den Kindern sieben Stunden am Tag zurückgeben.",
      gefuehl: ["Schutzinstinkt für ihre Schülerinnen und Schüler", "Betroffenheit über Mobbing per Video", "Sehnsucht nach echtem Miteinander"],
      fakten: ["Erfahrungen mit Video-Mobbing an ihrer Schule", "Mehr Bewegung seit dem Einsammeln", "Ausgrenzung von Kindern ohne Handy"],
      stich: /mobbing|video|pause|schulhof|kinder|klasse|miteinander|spiel/i,
      warm: "Schön, dass du das Mobbing ernst nimmst. Medienkompetenz ist wichtig, da bin ich ganz bei dir – aber die lernt man im Unterricht mit Anleitung, nicht nebenbei in der Pause. Wie würdest du die Pausen schützen?",
      kuehl: "Das sagen viele, die nicht jeden Tag vor einer Klasse stehen. Ein Video ist in Sekunden verschickt – und das Kind trägt es jahrelang mit sich.",
      schluss: "Ich bleibe dabei: Die Pausen gehören den Kindern. Aber deinen Punkt zur Medienkompetenz nehme ich mit ins Kollegium.",
      vorschlag: "Ich verstehe, dass du die Kinder vor Mobbing schützen willst – das ist mir auch wichtig. Wie könnten Pausen handyfrei werden und der gute Umgang trotzdem im Unterricht geübt werden?",
      verbindet: "Ihr wollt beide, dass Kinder gut mit Handys umgehen können. Martina setzt auf geschützte Räume, du auf das Lernen im Alltag. Gemeinsam: Schule soll Kinder stark machen – online wie offline." },
    jonas: { name: "Jonas", alter: 17, info: "Schülersprecher · Freiburg", farbe: "#2D6B70",
      kern: "Ein komplettes Verbot macht es sich zu leicht – so lernen wir nie, vernünftig mit dem Handy umzugehen.",
      text: "Ich bin Schülersprecher und habe die Diskussion bei uns hautnah mitbekommen. Mit dem Handy organisieren wir Lerngruppen, schauen Vokabeln nach und erreichen unsere Eltern, wenn der Bus ausfällt. Ein Verbot behandelt uns, als könnten wir uns nicht beherrschen. Nach dem Abi nimmt uns diese Entscheidung keiner mehr ab. Schule sollte uns beibringen, wann das Handy hilft und wann es stört – zusammen mit uns, nicht über uns hinweg.",
      gefuehl: ["Wunsch, ernst genommen zu werden", "Ärger über Regeln ohne Mitsprache", "Sorge um die Erreichbarkeit der Familie"],
      fakten: ["Handys für Lerngruppen und Nachschlagen", "Erreichbarkeit bei Ausfällen", "Nach der Schule gibt es keine Verbote mehr"],
      stich: /mitsprache|abi|lerngruppe|eltern|bus|ernst|beherrsch|umgang|lernen/i,
      warm: "Danke, dass du die Mobbing-Sache nicht kleinredest – das ist echt ein Problem. Vielleicht wäre eine handyfreie Pause okay, wenn wir die Regeln mitbestimmen dürfen. Würdest du da mitgehen?",
      kuehl: "Ich verstehe dein Argument, aber genau so klingt es bei uns auch immer: Erwachsene entscheiden, wir halten uns dran.",
      schluss: "Wir sehen es unterschiedlich, aber du hast mich ausreden lassen. Das hätte ich mir in unserer Schulkonferenz auch gewünscht.",
      vorschlag: "Ich verstehe, dass du als Schülersprecher mitreden willst, statt nur Regeln zu bekommen. Wie könnte eine Lösung aussehen, die ihr selbst mit aufstellt?",
      verbindet: "Ihr wollt beide, dass Schule auf das Leben vorbereitet. Jonas will den Umgang lernen, du willst geschützte Lernräume. Gemeinsam: Regeln wirken am besten, wenn die Betroffenen sie verstehen und mittragen." },
    ralf: { name: "Ralf", alter: 52, info: "Inhaber eines Schuhgeschäfts · Kassel", farbe: "#B4573E",
      kern: "Autofreie Innenstädte sehen auf Plakaten schön aus – aber meine Kundschaft kommt nun mal mit dem Auto.",
      text: "Mein Laden ist seit 1971 in Familienhand. Viele meiner Stammkunden sind über siebzig und kommen aus den Dörfern ringsum. Seit das Parkhaus nebenan teurer geworden ist, merke ich das an der Kasse. Wenn jetzt noch die Zufahrt wegfällt, bestellen die Leute im Internet. Ich bin nicht gegen Fahrräder. Ich bin dagegen, dass über meine Straße entschieden wird, ohne dass jemand mit uns Händlern redet.",
      gefuehl: ["Angst um das Familiengeschäft", "Gefühl, übergangen zu werden", "Verbundenheit mit treuen Stammkunden"],
      fakten: ["Stammkundschaft vom Land und im Alter", "Weniger Umsatz nach höheren Parkpreisen", "Konkurrenz durch den Online-Handel"],
      stich: /laden|geschäft|kund|parkhaus|händler|dörfer|stamm|online|zufahrt/i,
      warm: "Gut, dass du die Händler mitdenkst. Ruhigere Straßen sind ja nicht verkehrt. Aber was ist mit meiner Kundin, 78, die zweimal im Jahr Schuhe bei mir kauft? Die fährt nicht mit dem Lastenrad.",
      kuehl: "Das sagen alle, die nicht jeden Monat die Miete für einen Laden zahlen müssen.",
      schluss: "Überzeugt bin ich nicht. Aber wenn so mit uns geredet würde wie gerade eben, wäre schon viel gewonnen.",
      vorschlag: "Ich verstehe, dass dein Laden seit Jahrzehnten von Stammkunden lebt – das darf nicht kaputtgehen. Was bräuchten deine älteren Kunden, um trotzdem gut zu dir zu kommen?",
      verbindet: "Ihr wollt beide eine lebendige Innenstadt. Ralf denkt an Läden, die überleben müssen, du an Plätze, auf denen man gern ist. Gemeinsam: Die Stadt soll ein Ort sein, an den Menschen kommen – und wiederkommen." },
    aylin: { name: "Aylin", alter: 29, info: "Fahrradkurierin · Köln", farbe: "#2D6B70",
      kern: "Innenstädte gehören den Menschen – nicht den Autos, die dort die meiste Zeit nur herumstehen.",
      text: "Ich fahre jeden Tag sechzig Kilometer durch die Stadt. Zweimal hat mich eine plötzlich geöffnete Autotür vom Rad geholt. In Städten, die ihren Kern autofrei gemacht haben, sitzen Familien draußen, Kinder fahren allein zur Schule, die Läden sind voll. Ich will niemandem das Auto wegnehmen. Ich will, dass meine Nichte irgendwann gefahrlos durch die Innenstadt radeln kann.",
      gefuehl: ["Eigene Unfälle und Angst im Verkehr", "Wunsch nach Sicherheit für Kinder", "Freude an belebten Plätzen"],
      fakten: ["Täglich rund 60 km beruflich im Stadtverkehr", "Beispiele autofreier Stadtkerne", "Parkende Autos belegen viel öffentlichen Raum"],
      stich: /unfall|autotür|sicher|kinder|nichte|plätze|rad|kurier/i,
      warm: "Danke, dass du meine Unfälle ernst nimmst. Lieferverkehr und Menschen mit Behinderung müssen natürlich weiter hinein, das ist klar. Wäre ein autofreier Kern mit klaren Ausnahmen ein Kompromiss für dich?",
      kuehl: "Ich verstehe den Punkt, aber wer morgens zwischen Lieferwagen und Autotüren Slalom fährt, sieht das anders.",
      schluss: "Wir landen nicht am selben Punkt. Aber du hast verstanden, worum es mir geht – und ich jetzt auch besser, worum es dir geht.",
      vorschlag: "Ich verstehe, dass du nach zwei Unfällen Angst im Verkehr hast – das wünsche ich niemandem. Wie könnte eine Lösung aussehen, bei der Radfahrende sicher sind und Läden trotzdem erreichbar bleiben?",
      verbindet: "Ihr wollt beide eine Innenstadt, in die Menschen gern kommen. Aylin denkt an Sicherheit und Platz, du an Erreichbarkeit. Gemeinsam: Die Innenstadt soll für alle funktionieren – für Kinder, Ältere und die Läden." },
  };
  // Thema → Figur mit der Gegenposition (dafür → Gegner, dagegen → Befürworter)
  const THEMEN = {
    woche: { kurz: "Vier-Tage-Woche", tag: "Arbeit", titel: "Sollte die Vier-Tage-Woche zum Standard werden?", dafuer: "juergen", dagegen: "selin" },
    handy: { kurz: "Handyverbot an Schulen", tag: "Bildung", titel: "Sollten Handys an Schulen ganz verboten werden?", dafuer: "jonas", dagegen: "martina" },
    stadt: { kurz: "Autofreie Innenstadt", tag: "Stadt", titel: "Sollten Innenstädte autofrei werden?", dafuer: "ralf", dagegen: "aylin" },
  };
  const KAT = [["einfuehlung", "Einfühlung"], ["zuhoeren", "Zuhören"], ["begruendung", "Begründung"], ["klarheit", "Klarheit"], ["offenheit", "Offenheit"], ["gelassenheit", "Gelassenheit"]];
  const STIL = { einfuehlung: "Brückenbauer", zuhoeren: "Zuhörer", begruendung: "Sachkenner", klarheit: "Klartext", offenheit: "Fragensteller", gelassenheit: "Ruhepol" };
  // Übung „Zuhören“: Welche Antwort trifft den Kern?
  const UEBUNG = [
    { wer: "Petra, Kollegin", farbe: "#A88A55", satz: "Ich mache ja gern Überstunden. Aber dass es keiner merkt, nervt mich langsam.", richtig: 1,
      opt: ["Überstunden sind doch normal, das geht allen so.", "Dir fehlt also vor allem Anerkennung – nicht die Zeit, oder?", "Dann mach halt keine mehr."],
      gut: "Genau. Du hast den Kern getroffen – Anerkennung – und nachgefragt. So fühlt sich Zuhören für dein Gegenüber an.",
      nein: "Damit gehst du am Kern vorbei: Petra beschwert sich nicht über die Arbeit, sondern darüber, dass sie niemand sieht." },
    { wer: "Herr Krämer, Nachbar", farbe: "#2D6B70", satz: "Ich habe nichts gegen den neuen Radweg. Ich frage mich nur, wo meine Mutter dann parken soll, wenn sie mich besucht.", richtig: 2,
      opt: ["Radwege sind gut fürs Klima.", "Sie sind also gegen den Radweg?", "Es geht Ihnen um die Erreichbarkeit für Ihre Mutter – nicht um den Radweg an sich."],
      gut: "Stark. Du hast die eigentliche Sorge benannt, statt ihm eine Position zu unterstellen.",
      nein: "Er hat ausdrücklich gesagt, dass er nichts gegen den Radweg hat. Sein Punkt ist die Mutter." },
    { wer: "Frau Ludwig, Kundin", farbe: "#B4573E", satz: "Der Preis ist in Ordnung. Mir ist nur unklar, was passiert, wenn das Gerät nach zwei Jahren kaputtgeht.", richtig: 0,
      opt: ["Sie möchten Sicherheit für die Zeit nach der Garantie – habe ich das richtig verstanden?", "Unsere Geräte gehen nicht kaputt.", "Beim Preis können wir noch etwas machen."],
      gut: "Perfekt zusammengefasst und rückversichert. Jetzt fühlt sich die Kundin verstanden.",
      nein: "Der Preis ist für sie gar nicht das Thema – sie wünscht sich Sicherheit für später." },
  ];

  /* ---------- Zustand ---------- */
  const neuerZustand = () => ({ reiter: "home", sub: null, weg: 0, thema: null, pos: null, fig: null, chat: [], eingabe: "", warum: false, zweite: false, gespraeche: [],
    auswertung: null, uebung: { runde: 0, wahl: null, ergebnisse: [] },
    faehig: { einfuehlung: 58, zuhoeren: 52, begruendung: 66, klarheit: 71, offenheit: 49, gelassenheit: 63 } });
  let S = neuerZustand();
  let mid = 0, aktiv = 0;

  /* ---------- Bausteine ---------- */
  const LOGO = '<span class="pv-logo"><svg viewBox="0 0 30 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="19.5" cy="10" r="8" fill="currentColor"/></svg>Perspektive</span>';
  const STATUS = '<div class="status" aria-hidden="true"><b>9:41</b><span class="status__insel"></span><span class="status__icons"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 16 12"><path d="M8 11.5 1 4.6a10 10 0 0 1 14 0z"/></svg><svg viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="18" height="9" rx="2"/><rect x="24.6" y="4.5" width="1.8" height="4" rx=".9" opacity=".45"/></svg></span></div>';
  const FUNDAMENT = '<svg viewBox="0 0 34 34" fill="none" stroke="#2F7457" stroke-width="2" stroke-linejoin="round"><rect x="5" y="22" width="11" height="6" rx="1"/><rect x="18" y="22" width="11" height="6" rx="1"/><rect x="11.5" y="14" width="11" height="6" rx="1"/><rect x="5" y="14" width="5" height="6" rx="1" opacity=".5"/><rect x="24" y="14" width="5" height="6" rx="1" opacity=".5"/><rect x="11.5" y="6" width="11" height="6" rx="1"/></svg>';
  const TABS = [
    ["home", "Home", '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'],
    ["gespraeche", "Gespräche", '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10l-4 3v-3H6a2 2 0 0 1-2-2z"/>'],
    ["training", "Training", '<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>'],
    ["typen", "Typen", '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'],
    ["profil", "Profil", '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/>'],
  ];
  const WEG = ["Verstehen", "Auswerten", "Üben", "Beweisen"];
  const tageszeit = () => { const h = new Date().getHours(); return h < 11 ? "Guten Morgen," : h < 18 ? "Guten Tag," : "Guten Abend,"; };
  const fig = () => F[S.fig];
  const av = (f, kl = "pv-figur__av") => `<span class="${kl}" style="background:${f.farbe}">${f.name[0]}</span>`;
  const tippText = (m, kl = "") => m.anim ? `<p class="${kl}" data-tippen="${m.id}"></p>` : `<p class="${kl}">${esc(m.text)}</p>`;
  const farbeWert = w => w >= 75 ? "#2E7558" : w >= 60 ? "#A88A55" : "#A2445E";

  /* ---------- Bildschirme (Reiter) ---------- */
  const SEITEN = {
    home: () => {
      const w = Math.min(S.weg, 3), K = [
        ["Dein erstes Gespräch", "Alles beginnt damit, jemandem zuzuhören, der es anders erlebt. Nach zwei, drei Antworten kommst du einfach zurück – dann geht es hier weiter.", "Gespräch beginnen", "beginnen"],
        ["Schau dir dein Gespräch an", "Wie einfühlsam, klar und offen warst du? Die Auswertung zeigt es dir – mit einem Vorschlag, wie es noch stärker klingt.", "Zur Auswertung", "zurAuswertung"],
        ["Eine Fähigkeit gezielt üben", "Drei kurze Runden für genau eine Fähigkeit. Heute empfohlen: Zuhören.", "Übung starten", "ueben"],
        ["Mittendrin beweisen", "Eine 360-Grad-Diskussion mit wechselnden Gästen – zeig, was du gelernt hast.", "Mittendrin starten", "mittendrin"]][w];
      return `${LOGO}<div class="pv-gruss"><small>${tageszeit()}</small><h1>Thomas.</h1></div>
        <button type="button" class="pv-typ" data-reiter="typen">${`<span class="pv-typ__icon">${FUNDAMENT}</span>`}<span><small>Dein Typ · SBOV</small><b>Das Fundament</b><span>Ergebnis im Detail ›</span></span></button>
        <h2 class="pv-h2">Dein Weg</h2><p class="pv-unter">${S.weg >= 4 ? "Alle vier Schritte geschafft – stark." : "Vier Schritte, dann kennst du die App."}</p>
        <div class="pv-weg"><div class="pv-weg__stufen">${WEG.map((t, i) => `<span class="${i < S.weg ? "ok" : i === w ? "jetzt" : ""}">${t}</span>`).join("")}</div>
          <p class="pv-ober">Schritt ${w + 1} von 4 · ${WEG[w]}</p><h3>${K[0]}</h3><p>${K[1]}</p>
          <button type="button" class="pv-knopf pv-knopf--weiss pv-knopf--breit" data-a="${K[3]}">${K[2]}</button>${w === 0 ? '<button type="button" class="pv-leise" data-a="ueberspringen">Diesen Schritt überspringen</button>' : ""}</div>
        <h2 class="pv-h2">Heute</h2><p class="pv-unter">Das Thema des Tages – und wer es ganz anders sieht.</p>
        <button type="button" class="pv-thema" data-a="tagesthema"><span class="pv-chip" style="justify-self:start">Stadt</span><em>›</em><b>Sollten Innenstädte autofrei werden?</b><small>Ralf, 52, und Aylin, 29, sehen es völlig unterschiedlich.</small></button>`;
    },
    gespraeche: () => `${LOGO}<h1 class="pv-titel" style="margin:22px 0 4px">Gespräche</h1><p class="pv-unter">Wähle ein Thema – du sprichst mit jemandem, der es anders sieht.</p>
      ${Object.entries(THEMEN).map(([id, t]) => `<button type="button" class="pv-thema${S.thema === id ? " ist-an" : ""}" data-thema="${id}"><span class="pv-chip" style="justify-self:start">${t.tag}</span><em>${S.thema === id ? "⌄" : "›"}</em><b>${esc(t.titel)}</b><small>${esc(t.kurz)}</small></button>
        ${S.thema === id ? `<div class="pv-position"><p>Wo stehst du?</p><div class="pv-wahl">${[["dafuer", "Dafür"], ["dagegen", "Dagegen"], ["weiss", "Weiß nicht"]].map(([p, l]) => `<button type="button" data-pos="${p}" class="${S.pos === p ? "ist-an" : ""}">${l}</button>`).join("")}</div>
          <button type="button" class="pv-knopf pv-knopf--breit" data-a="kennenlernen"${S.pos ? "" : " disabled style=\"opacity:.45\""}>Gegenüber kennenlernen</button></div>` : ""}`).join("")}
      ${S.gespraeche.length ? `<h2 class="pv-h2">Deine Gespräche</h2><p class="pv-unter">Bleiben nur auf deinem Gerät.</p>${S.gespraeche.map(g => `<div class="pv-karte"><b style="font:600 17px var(--serif)">${esc(g)}</b><p class="pv-unter" style="margin:2px 0 0">gerade eben</p></div>`).join("")}` : ""}`,
    training: () => `${LOGO}<h1 class="pv-titel" style="margin:22px 0 4px">Training</h1><p class="pv-unter">Jeder Modus trainiert etwas anderes – mit Rückmeldung nach jeder Runde.</p>
      ${[["ueben", "🎯", "#E0EDED", "Gezielt üben", "Kurze Übungen für eine Fähigkeit. Heute empfohlen: Zuhören.", true], ["mittendrin", "◎", "#F5E6DF", "Mittendrin", "360-Grad-Diskussion gegen wechselnde Gäste."], ["mittendrin", "⚑", "#E8EAF3", "Diskussionstypen", "Politprofi, Provokateur & Co. – lerne, souverän zu bleiben."], ["mittendrin", "⇄", "#F3EEE3", "Rollentausch", "Vertritt die Gegenseite so gut, dass sie sich verstanden fühlt."]]
        .map(([a, i, f, t, s, emp]) => `<button type="button" class="pv-modus${emp ? " pv-modus--empfohlen" : ""}" data-a="${a}"><i style="background:${f}">${i}</i><span><b>${t}</b><small>${s}</small></span></button>`).join("")}`,
    typen: () => {
      const ACH = [["Solidarisch", "Eigenverantwortlich", 28], ["Bewahrend", "Erneuernd", 36], ["Schützend", "Freiheitlich", 41], ["Verwurzelt", "Weltoffen", 46]];
      return `${LOGO}<h1 class="pv-titel" style="margin:22px 0 14px">Dein Typ</h1>
        <div class="pv-typ" style="cursor:default"><span class="pv-typ__icon">${FUNDAMENT}</span><span><small>SBOV</small><b>Das Fundament</b><span>Verlässlich, verbindend, verantwortungsvoll</span></span></div>
        <div class="pv-karte" style="margin-top:12px"><p class="pv-ober pv-ober--weich" style="margin-bottom:14px">Deine vier Achsen</p>
          ${ACH.map(([a, b, w]) => `<div class="pv-achse"><span>${a}</span><span>${b}</span><div class="pv-achse__balken"><i style="left:${w}%;background:${w < 50 ? "var(--polA)" : "var(--polB)"}"></i></div></div>`).join("")}</div>
        <div class="pv-karte"><p class="pv-ober pv-ober--weich" style="margin-bottom:10px">Was dich antreibt</p><div class="pv-antriebe"><span>Zusammenhalt</span><span>Fürsorge</span><span>Ordnung</span></div>
          <p class="pv-unter" style="margin:12px 0 0">Familie, Gemeinschaft und verlässliche Regeln geben dir Halt.</p></div>
        <button type="button" class="pv-knopf pv-knopf--rand pv-knopf--breit" data-a="teilen">Ergebnis-Karte teilen</button>`;
    },
    profil: () => `${LOGO}<h1 class="pv-titel" style="margin:22px 0 2px">Thomas</h1><p class="pv-unter">Das Fundament · ${S.gespraeche.length + 3} Gespräche geführt</p>
      <div class="pv-karte"><p class="pv-ober pv-ober--weich" style="margin-bottom:14px">Deine Fähigkeiten</p><div class="pv-faehig">${KAT.map(([k, l]) => `<div class="pv-faehig__zeile"><b>${l}</b><em>${S.faehig[k]}</em><span class="pv-balken"><i style="width:${S.faehig[k]}%;background:${farbeWert(S.faehig[k])}"></i></span></div>`).join("")}</div></div>
      <div class="pv-privat"><i>🔒</i><span><b>Persönliche Inhalte bleiben auf deinem Gerät.</b><br>Gespräche und Testergebnisse werden nicht auf einem Server gesammelt.</span></div>`,
  };

  /* ---------- Vollbild-Ansichten: Gespräch, Auswertung, Übung ---------- */
  const gespraechHTML = () => {
    const f = fig(), t = THEMEN[S.thema], hatIch = S.chat.some(m => m.art === "ich");
    const posText = { dafuer: "Du bist dafür", dagegen: "Du bist dagegen", weiss: "Du bist unentschieden" }[S.pos];
    return `<div class="pv-oben"><button type="button" data-a="zurueckThemen">‹ Zurück</button>${LOGO}<button type="button" data-a="auswerten"${hatIch && aktiv === 0 ? "" : " disabled"}>Auswerten</button></div>
      <div class="pv-scroll pv-scroll--voll pv-scroll--chat"><p class="pv-ober" style="margin-bottom:10px">${esc(t.kurz)} · ${posText}</p>
        ${S.chat.map(m => {
          if (m.art === "karte") { const g = F[m.fig];
            return `<div class="pv-figur"><div class="pv-figur__kopf">${av(g)}<div><b>${g.name}, ${g.alter}</b><small>${esc(g.info)}</small></div></div><span class="pv-erfunden">Erfundene Figur</span>
              ${m.denkt ? `<p class="pv-unter" style="margin:0">${g.name} erzählt <span class="tippt"><i></i><i></i><i></i></span></p>` : `<p class="pv-kern" style="color:${g.farbe === "#2D6B70" ? "#245a5e" : "#2E7558"}">${esc(g.kern)}</p>${tippText(m, "pv-text")}
              ${m.fig === S.fig && !m.anim ? (S.warum ? `<div class="pv-analyse"><div class="gefuehl"><small>Was ${g.name} bewegt</small><ul>${g.gefuehl.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div><div class="fakten"><small>Worauf ${g.name} sich stützt</small><ul>${g.fakten.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div></div>`
                : `<button type="button" class="pv-warum" data-a="warum">Warum denkt ${g.name} so? ›</button>`) : ""}`}</div>`; }
          if (m.art === "ich") return `<p class="pv-ich">${esc(m.text)}</p>`;
          const g = m.art === "figur" ? F[m.fig] : null;
          return `<div class="pv-antwort${g ? "" : " pv-antwort--perspektive"}">${g ? av(g, "pv-antwort__av") : '<span class="pv-antwort__av">◐</span>'}<div class="pv-antwort__blase"><b>${g ? g.name : m.titel || "Perspektive"}</b>${m.denkt ? '<span class="tippt"><i></i><i></i><i></i></span>' : tippText(m)}</div></div>`;
        }).join("")}
        ${S.chat.filter(m => m.art === "ich").length >= 2 && aktiv === 0 ? '<div class="pv-ende"><button type="button" class="pv-knopf pv-knopf--gruen" data-a="auswerten">Gespräch auswerten</button></div>' : ""}</div>
      <div class="pv-eingabe"><div class="pv-vorschlaege"><button type="button" data-a="andereSicht"${S.zweite ? " disabled" : ""}>Noch eine andere Sicht</button><button type="button" data-a="verbindet"${S.chat.some(m => m.titel === "Was euch verbindet") ? " disabled" : ""}>Was verbindet uns?</button></div>
        <div class="pv-feld"><textarea data-feld="eingabe" rows="1" placeholder="Antworte ${f.name} …" aria-label="Antwort an ${f.name}">${esc(S.eingabe)}</textarea><button type="button" class="pv-senden" data-a="senden" aria-label="Senden">↑</button></div></div>`;
  };
  const auswertungHTML = () => {
    const a = S.auswertung, f = fig();
    if (a.denkt) return `<div class="pv-oben"><button type="button" data-a="zumGespraech">‹ Gespräch</button>${LOGO}<span></span></div><div class="pv-scroll pv-scroll--voll"><p class="pv-ober">Auswertung</p><h1 class="pv-titel" style="margin:6px 0 10px">Einen Moment …</h1><p class="pv-unter">Perspektive liest euer Gespräch <span class="tippt"><i></i><i></i><i></i></span></p></div>`;
    const U = 2 * Math.PI * 40;
    return `<div class="pv-oben"><button type="button" data-a="zumGespraech">‹ Gespräch</button>${LOGO}<button type="button" data-a="fertig">Fertig</button></div>
      <div class="pv-scroll pv-scroll--voll"><p class="pv-ober">Auswertung · ${esc(THEMEN[S.thema].kurz)} mit ${f.name}</p>
        <div class="pv-ergebnis" style="margin:8px 0 18px"><div><h1 class="pv-titel">${a.titel}</h1><span class="pv-stil">Dein Stil heute: ${a.stil}</span></div>
          <div class="pv-ring"><svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="40" fill="none" stroke="#EEEBE4" stroke-width="8"/><g transform="rotate(-90 48 48)"><circle cx="48" cy="48" r="40" fill="none" stroke="${farbeWert(a.gesamt)}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(U * a.gesamt / 100).toFixed(1)} ${U.toFixed(1)}"/></g></svg><span>${a.gesamt}<small>von 100</small></span></div></div>
        <div class="pv-karte"><p class="pv-ober pv-ober--weich" style="margin-bottom:14px">Sechs Fähigkeiten</p><div class="pv-faehig">${KAT.map(([k, l]) => `<div class="pv-faehig__zeile"><b>${l}</b><em style="color:${farbeWert(a.werte[k])}">${a.werte[k]}</em><span class="pv-balken"><i style="width:${a.werte[k]}%;background:${farbeWert(a.werte[k])}"></i></span><small>${esc(a.gruende[k])}</small></div>`).join("")}</div></div>
        <div class="pv-vorschlag"><p class="pv-ober">So wird es noch stärker</p><small>Du hast geschrieben</small><div class="pv-vorher">„${esc(a.vorher)}“</div><small>Stärker wäre</small><div class="pv-nachher">„${esc(f.vorschlag)}“</div><p class="pv-warum-text">${esc(a.warum)}</p></div>
        <div class="pv-zwei"><button type="button" class="pv-knopf pv-knopf--breit" data-a="ueben">Zuhören gezielt üben</button><button type="button" class="pv-knopf pv-knopf--rand pv-knopf--breit" data-a="neuesGespraech">Neues Gespräch</button></div></div>`;
  };
  const uebungHTML = () => {
    const u = S.uebung, r = UEBUNG[u.runde];
    const kopf = `<div class="pv-oben"><button type="button" data-a="zumTraining">‹ Training</button><span class="pv-logo" style="font-size:16px">Zuhören</span><span></span></div>`;
    const punkte = `<div class="pv-punkte">${UEBUNG.map((_, i) => `<i class="${u.ergebnisse[i] === true ? "ok" : u.ergebnisse[i] === false ? "nein" : i === u.runde ? "jetzt" : ""}"></i>`).join("")}</div>`;
    if (!r) { const ok = u.ergebnisse.filter(Boolean).length;
      return `${kopf}<div class="pv-scroll pv-scroll--voll"><p class="pv-ober">Gezielt üben · Zuhören</p>${punkte}<h1 class="pv-titel" style="margin-bottom:8px">${ok} von 3 getroffen.</h1><p class="pv-unter">Zuhören steigt auf <b>${S.faehig.zuhoeren}</b>. Tipp für dein nächstes Gespräch: Fass zuerst in einem Satz zusammen, was du gehört hast.</p>
        <div class="pv-zwei"><button type="button" class="pv-knopf pv-knopf--breit" data-a="nochmalUeben">Noch eine Runde</button><button type="button" class="pv-knopf pv-knopf--rand pv-knopf--breit" data-a="zumTraining">Zurück zum Training</button></div></div>`; }
    const gew = u.wahl;
    return `${kopf}<div class="pv-scroll pv-scroll--voll"><p class="pv-ober">Runde ${u.runde + 1} von 3 · Welche Antwort trifft den Kern?</p>${punkte}
      <div class="pv-karte pv-aussage"><span class="pv-figur__av" style="background:${r.farbe}">${r.wer[0]}</span><div><b>${esc(r.wer)}</b><p>„${esc(r.satz)}“</p></div></div>
      <div class="pv-optionen">${r.opt.map((o, i) => `<button type="button" class="pv-option${gew !== null && i === r.richtig ? " richtig" : gew === i && i !== r.richtig ? " falsch" : ""}" data-wahl="${i}"${gew !== null ? " disabled" : ""}><span>${"ABC"[i]}</span>${esc(o)}</button>`).join("")}</div>
      ${gew !== null ? `<div class="pv-rueck ${gew === r.richtig ? "pv-rueck--gut" : "pv-rueck--nein"}"><b>${gew === r.richtig ? "Kern getroffen." : "Knapp daneben."}</b>${esc(gew === r.richtig ? r.gut : r.nein)}</div>
        <button type="button" class="pv-knopf pv-knopf--breit" style="margin-top:12px" data-a="weiterRunde">${u.runde < 2 ? "Nächste Runde" : "Ergebnis ansehen"}</button>` : ""}</div>`;
  };

  /* ---------- Zeichnen ---------- */
  let zuletzt = "";
  const zeichne = (oben = false) => {
    const sc = $(".pv-scroll", schirm), alt = sc ? sc.scrollTop : 0, schluessel = S.sub || S.reiter;
    const inhalt = S.sub === "gespraech" ? gespraechHTML() : S.sub === "auswertung" ? auswertungHTML() : S.sub === "uebung" ? uebungHTML()
      : `<div class="pv-scroll">${SEITEN[S.reiter]()}</div><nav class="pv-tabs" aria-label="Bereiche">${TABS.map(([id, l, p]) => `<button type="button" data-reiter="${id}" class="${id === S.reiter ? "ist-an" : ""}" aria-label="${l}"><svg viewBox="0 0 24 24">${p}</svg>${l}</button>`).join("")}</nav>`;
    const fokus = document.activeElement?.dataset?.feld;
    schirm.innerHTML = `${STATUS}${inhalt}<i class="home" aria-hidden="true"></i>`;
    const neu = $(".pv-scroll", schirm); if (neu) neu.scrollTop = oben || schluessel !== zuletzt ? 0 : alt; zuletzt = schluessel;
    if (fokus) { const f = $(`[data-feld="${fokus}"]`, schirm); if (f) { f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); } }
    $$("[data-tippen]", schirm).forEach(el => { const m = S.chat.find(x => x.id === +el.dataset.tippen); if (m) { m.anim = false; tippeAus(el, m.text); } });
  };
  const nachUnten = () => { const sc = $(".pv-scroll", schirm); if (sc) sc.scrollTo({ top: sc.scrollHeight, behavior: ruhig ? "auto" : "smooth" }); };
  const tippeAus = async (el, text) => {
    aktiv++;
    try {
      const sc = $(".pv-scroll", schirm);
      if (ruhig) el.textContent = text;
      else for (const w of text.split(/(\s+)/)) { if (!el.isConnected) break; el.textContent += w; if (sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 140) sc.scrollTop = sc.scrollHeight; await warte(w.trim() ? 36 : 0); }
    } finally { aktiv--; }
    if (aktiv === 0 && S.sub === "gespraech") zeichne(); // Knöpfe „Auswerten“ freigeben
  };
  const meldung = text => { const t = document.createElement("div"); t.className = "pv-toast"; t.textContent = text; schirm.append(t); setTimeout(() => t.remove(), 2700); };
  // KI-Nachricht: erst Tipp-Indikator, dann Text
  const kiSagt = async (eintrag, pause = 1200) => {
    const m = { id: ++mid, denkt: true, ...eintrag }; S.chat.push(m); if (S.sub === "gespraech") { zeichne(); nachUnten(); }
    await warte(ruhig ? 80 : pause); m.denkt = false; m.anim = true; if (S.sub === "gespraech") zeichne(); else m.anim = false;
  };

  /* ---------- Abläufe ---------- */
  const kennenlernen = async () => {
    const t = THEMEN[S.thema]; S.fig = t[S.pos === "dagegen" ? "dagegen" : "dafuer"]; S.chat = []; S.warum = false; S.zweite = false; S.eingabe = ""; S.auswertung = null;
    S.sub = "gespraech"; zeichne(true);
    await kiSagt({ art: "karte", fig: S.fig, text: fig().text }, 1500);
  };
  const senden = async () => {
    const text = S.eingabe.trim(); if (!text || aktiv) return;
    S.eingabe = ""; S.chat.push({ id: ++mid, art: "ich", text }); zeichne(); nachUnten();
    const f = fig(), n = S.chat.filter(m => m.art === "ich").length;
    const warm = /versteh|nachvollzieh|kann ich|respekt|ernst|verständlich|sorge|recht/i.test(text);
    if (n === 1) await kiSagt({ art: "figur", fig: S.fig, text: warm ? f.warm : f.kuehl });
    else if (n === 2) await kiSagt({ art: "figur", fig: S.fig, text: f.schluss });
    else await kiSagt({ art: "pv", titel: "Perspektive", text: "Ein guter Moment, das Gespräch auszuwerten – oben rechts oder mit dem Knopf unten." }, 700);
    if (S.weg < 1) S.weg = 1;
  };
  const auswerten = async () => {
    const f = fig(), ich = S.chat.filter(m => m.art === "ich").map(m => m.text), t = ich.join(" ");
    if (!ich.length) return;
    const emp = /versteh|nachvollzieh|kann ich|respekt|ernst|verständlich|sorge|recht/i.test(t), stich = f.stich.test(t), weil = /weil|denn|zum beispiel|deshalb|daher/i.test(t), frage = /\?/.test(t);
    const ruppig = /quatsch|unsinn|lächerlich|blödsinn|dumm/i.test(t), ausruf = (t.match(/!/g) || []).length, len = t.length;
    const k = v => Math.max(30, Math.min(96, Math.round(v)));
    const werte = { einfuehlung: k(52 + (emp ? 26 : 0) + (/\b(du|dein)/i.test(t) ? 4 : 0)), zuhoeren: k(48 + (stich ? 28 : 0) + (emp ? 6 : 0)), begruendung: k(50 + (weil ? 22 : 0) + (len > 110 ? 8 : 0)),
      klarheit: k(58 + (len >= 40 && len <= 420 ? 18 : 4)), offenheit: k(44 + (frage ? 24 : 0) + (/recht|stimmt|zugegeben|guter punkt/i.test(t) ? 12 : 0)), gelassenheit: k(88 - ausruf * 6 - (ruppig ? 34 : 0)) };
    const gesamt = Math.round(Object.values(werte).reduce((s, v) => s + v, 0) / 6), beste = ["einfuehlung", "zuhoeren", "begruendung", "offenheit"].sort((a, b) => werte[b] - werte[a])[0];
    S.auswertung = { denkt: true }; S.sub = "auswertung"; zeichne(true);
    await warte(ruhig ? 100 : 1600);
    S.auswertung = { werte, gesamt, stil: STIL[beste], vorher: ich[0].length > 170 ? ich[0].slice(0, 167) + " …" : ich[0],
      titel: gesamt >= 75 ? "Du hast Brücken gebaut." : gesamt >= 60 ? "Ein gutes Gespräch." : "Ein Anfang – da geht mehr.",
      warum: frage ? "Du hast schon gefragt – noch stärker wird es, wenn du das Gefühl zuerst benennst und dich auf ein Detail aus der Geschichte beziehst."
        : `Erst das Gefühl anerkennen, dann eine echte Frage stellen – so bleibt ${f.name} im Gespräch, statt sich zu verteidigen.`,
      gruende: { einfuehlung: emp ? "Du hast die Sorge deines Gegenübers ausdrücklich anerkannt." : "Sprich das Gefühl hinter der Position einmal direkt an.",
        zuhoeren: stich ? "Du bist auf einen konkreten Punkt aus der Geschichte eingegangen." : `Greif ein Detail auf, das ${f.name} erzählt hat.`,
        begruendung: weil ? "Dein Argument hat ein klares „weil“." : "Gib deinem Punkt ein „weil“ und ein Beispiel aus dem Leben.",
        klarheit: len >= 40 && len <= 420 ? "Ein Gedanke pro Beitrag – gut auf den Punkt." : "Etwas ausführlicher oder kürzer wäre klarer.",
        offenheit: frage ? "Du hast eine echte Frage gestellt." : "Eine echte Frage hätte das Gespräch weiter geöffnet.",
        gelassenheit: werte.gelassenheit >= 75 ? "Ruhiger, respektvoller Ton – ohne Spitzen." : "Ein paar Spitzen – lies den Beitrag einmal mit den Augen des anderen." } };
    KAT.forEach(([id]) => { S.faehig[id] = Math.round(S.faehig[id] * .7 + werte[id] * .3); });
    const name = `${THEMEN[S.thema].kurz} mit ${f.name}`; if (!S.gespraeche.includes(name)) S.gespraeche.unshift(name);
    if (S.weg < 2) S.weg = 2;
    if (S.sub === "auswertung") zeichne(true);
    hinweis("Rückmeldung zur eigenen Rhetorik", "Sechs Fähigkeiten mit Begründung – und ein konkreter Vorschlag, wie derselbe Gedanke stärker ankommt.");
  };
  const uebungStart = () => { S.uebung = { runde: 0, wahl: null, ergebnisse: [] }; S.sub = "uebung"; zeichne(true); };
  const waehlen = i => {
    const u = S.uebung, r = UEBUNG[u.runde]; if (u.wahl !== null) return;
    u.wahl = i; u.ergebnisse[u.runde] = i === r.richtig; if (i === r.richtig) S.faehig.zuhoeren = Math.min(96, S.faehig.zuhoeren + 2);
    zeichne(); setTimeout(nachUnten, 50);
  };

  /* ---------- Bedienung im Handy ---------- */
  schirm.addEventListener("input", e => { const f = e.target.dataset.feld; if (f) S[f] = e.target.value; });
  schirm.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && e.target.dataset.feld === "eingabe") { e.preventDefault(); senden(); } });
  schirm.addEventListener("click", e => {
    const r = e.target.closest("[data-reiter]"); if (r) { S.reiter = r.dataset.reiter; S.sub = null; zeichne(true); return; }
    const th = e.target.closest("[data-thema]"); if (th) { S.thema = S.thema === th.dataset.thema ? null : th.dataset.thema; S.pos = null; zeichne(); return; }
    const p = e.target.closest("[data-pos]"); if (p) { S.pos = p.dataset.pos; zeichne(); return; }
    const w = e.target.closest("[data-wahl]"); if (w && !w.disabled) { waehlen(+w.dataset.wahl); return; }
    const b = e.target.closest("[data-a]"); if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === "beginnen") { S.reiter = "gespraeche"; S.thema = "woche"; S.pos = null; zeichne(true); }
    else if (a === "tagesthema") { S.reiter = "gespraeche"; S.thema = "stadt"; S.pos = null; zeichne(true); }
    else if (a === "ueberspringen") { S.weg = 1; zeichne(); }
    else if (a === "zurAuswertung") { if (S.auswertung && !S.auswertung.denkt) { S.sub = "auswertung"; zeichne(true); } else if (S.fig) { S.sub = "gespraech"; zeichne(true); } else { S.reiter = "gespraeche"; zeichne(true); } }
    else if (a === "kennenlernen") { if (S.pos) kennenlernen(); }
    else if (a === "zurueckThemen") { S.sub = null; S.reiter = "gespraeche"; zeichne(true); }
    else if (a === "warum") { S.warum = true; zeichne(); hinweis("Warum denkt jemand so?", "Gefühle und Fakten hinter einer Position werden sichtbar – die Grundlage für jedes gute Gespräch."); }
    else if (a === "senden") senden();
    else if (a === "andereSicht") { S.zweite = true; const t = THEMEN[S.thema], andere = t.dafuer === S.fig ? t.dagegen : t.dafuer; kiSagt({ art: "karte", fig: andere, text: F[andere].text }, 1200); }
    else if (a === "verbindet") kiSagt({ art: "pv", titel: "Was euch verbindet", text: fig().verbindet });
    else if (a === "auswerten") auswerten();
    else if (a === "zumGespraech") { S.sub = "gespraech"; zeichne(true); }
    else if (a === "fertig" || a === "neuesGespraech") { S.sub = null; S.reiter = a === "fertig" ? "home" : "gespraeche"; if (a === "neuesGespraech") { S.thema = null; S.pos = null; } zeichne(true); }
    else if (a === "ueben") uebungStart();
    else if (a === "weiterRunde") { S.uebung.runde++; S.uebung.wahl = null; if (S.uebung.runde >= 3 && S.weg < 3) S.weg = 3; zeichne(true); }
    else if (a === "nochmalUeben") uebungStart();
    else if (a === "zumTraining") { S.sub = null; S.reiter = "training"; zeichne(true); }
    else if (a === "mittendrin") meldung("Im Beispiel nur angedeutet");
    else if (a === "teilen") meldung("Ergebnis-Karte erstellt – im Beispiel nicht geteilt");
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
  const tippe = async (sel, text) => { const el = await hin(sel); el.focus({ preventScroll: true }); for (const z of text) { if (vorfuehrung.stopp) throw 0; el.value += z; el.dispatchEvent(new Event("input", { bubbles: true })); await warte(ruhig ? 0 : 45); } };
  const ruhe = async () => { do { if (vorfuehrung.stopp) throw 0; await warte(150); } while (aktiv > 0 || S.chat.some(m => m.denkt) || S.auswertung?.denkt); };
  const N = 8;
  const ablauf = async () => {
    S = neuerZustand(); zeichne(true);
    if (schmal()) $(".handy").scrollIntoView({ block: "start", behavior: ruhig ? "auto" : "smooth" });
    hinweis("Das ist Perspektive", "Unsere App für Verständnis und Rhetorik: eigener Persönlichkeitstyp, ein klarer Lernweg und ein ruhiges, hochwertiges Design.", [1, N]); await warte(3200);
    await klick('[data-a="beginnen"]');
    hinweis("Ein Thema, eine Gegenposition", "Man wählt ein Thema und sagt, wo man steht. Perspektive sucht jemanden, der es anders sieht.", [2, N]);
    await klick('[data-pos="dafuer"]'); await klick('[data-a="kennenlernen"]');
    hinweis("Ein Mensch statt einer Meinung", "Die KI spricht als erfundene Figur mit Lebensgeschichte. So versteht man, wie jemand zu seiner Position kommt – mit Gefühl und Fakten.", [3, N]);
    await ruhe(); await warte(1200); await klick('[data-a="warum"]'); await warte(2600);
    await tippe('[data-feld="eingabe"]', "Ich verstehe deine Sorge um den Betrieb. Aber viele Firmen finden gerade wegen der Vier-Tage-Woche wieder Leute, weil sie attraktiver werden.");
    await klick('[data-a="senden"]');
    hinweis("Ein echtes Gespräch", "Jürgen antwortet auf das, was gesagt wurde – freundlicher, wenn man seine Sorge anerkennt. Niemand wird belehrt.", [4, N]);
    await ruhe(); await warte(1800);
    await klick('[data-a="verbindet"]');
    hinweis("Gemeinsamkeiten finden", "Auf Knopfdruck zeigt Perspektive, was beide Seiten verbindet – der Schlüssel für Gespräche, die nicht im Streit enden.", [5, N]);
    await ruhe(); await warte(2200);
    await klick('.pv-oben [data-a="auswerten"]');
    hinweis("Rückmeldung zur eigenen Rhetorik", "Sechs Fähigkeiten mit Begründung – von Einfühlung bis Gelassenheit.", [6, N]);
    await ruhe(); await warte(2400);
    await hin(".pv-vorschlag");
    hinweis("Besser formulieren", "Perspektive zeigt, wie derselbe Gedanke stärker ankommt: erst das Gefühl anerkennen, dann eine echte Frage stellen.", [7, N]); await warte(3600);
    await klick('[data-a="ueben"]'); await warte(1200);
    await klick('[data-wahl="1"]');
    hinweis("Gezielt üben – und jetzt Sie", "Kurze Runden für genau eine Fähigkeit. Probieren Sie es selbst: Thema wählen, antworten, auswerten. Alles bleibt in Ihrem Browser.", [8, N]); await warte(5200);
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
  setTimeout(() => hinweis("Probieren Sie es aus", "Tippen Sie im iPhone auf „Gespräch beginnen“ – oder starten Sie oben die Vorführung."), 900);
})();
