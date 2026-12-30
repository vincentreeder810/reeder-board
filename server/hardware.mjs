// Reeder Hardware – Konzepte für physische Produkte im Admin-Board.
// Ein Hardware-Projekt ist ein normales Projekt (Tabelle projects, bereich = 'hardware') mit einem
// zusätzlichen Konzept: Anforderungen, Varianten, Module, 3D-Modell, Stückliste, Bauanleitung, Prüfung.
//   <Projekte>/<Projektname>/projekt.json   – das Konzept (Format: siehe Reeder Hardware GmbH/konzept-studio/src/types.ts)
//   <Projekte>/<Projektname>/dateien/       – Skizzen, Datenblätter usw. zum Projekt
// <Projekte> ist der Ordner "Reeder Hardware GmbH/Projekte" neben dem Website-Ordner (siehe PROJEKTE unten).
// Das Konzept liegt bewusst als Datei vor: Claude Code arbeitet es direkt in der Datei aus,
// die Oberfläche fragt den Änderungsstand ab und lädt neu.
import path from "node:path";
import fs from "node:fs";
import { db, getSetting, DEFAULT_COMPANY } from "./db.mjs";
import { randomBytes } from "node:crypto";
import { sendMail } from "./mail.mjs";
import { vorlage } from "./mail-vorlagen.mjs";
import { firmaVonProjekt } from "./firmen.mjs";
import { renderKonzeptPdf } from "./konzept-pdf.mjs";
import { isOwner, memberProjectIds, canProject, clientIdsFor } from "./access.mjs";
import { spawn } from "node:child_process";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import { netzGepackt, netzMarke } from "./netzpack.mjs";
import { brueckeAuftrag, brueckeVerbunden, brueckeEingerichtet } from "./bruecke.mjs";
import { gruppenAnleitung } from "./projektgruppen.mjs";

// Wo die Projektordner liegen:
//   1. HARDWARE_PROJEKTE_DIR, wenn gesetzt.
//   2. Auf dem eigenen Rechner (DATA_DIR nicht gesetzt): "../Reeder Hardware GmbH/Projekte" neben dem Website-Ordner,
//      damit jedes Projekt als normaler Ordner im Explorer zu finden ist.
//   3. Sonst (Demo-Board, Testinstanz, Server im Internet): DATA_DIR/hardware – dort gibt es den Firmenordner nicht.
// Platinen: Skript in Reeder Hardware GmbH/werkzeuge/platine, läuft mit dem Python von KiCad
const PLATINE_SKRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "Reeder Hardware GmbH", "werkzeuge", "platine", "platine.py");
const platinenLaeufe = new Map();
function platinePython() {
  const kandidaten = [process.env.KICAD_PYTHON, path.join(process.env.LOCALAPPDATA || "", "Programs", "KiCad", "10.0", "bin", "python.exe"), "C:\\Program Files\\KiCad\\10.0\\bin\\python.exe", "C:\\Program Files\\KiCad\\9.0\\bin\\python.exe"];
  return kandidaten.find(k => k && fs.existsSync(k) && fs.existsSync(PLATINE_SKRIPT)) || null;
}
const ALT = path.join(path.resolve(process.env.DATA_DIR || "data"), "hardware");   // früherer Ablageort: <ID> als Ordnername
const FIRMA = path.resolve("..", "Reeder Hardware GmbH");
const PROJEKTE = process.env.HARDWARE_PROJEKTE_DIR ? path.resolve(process.env.HARDWARE_PROJEKTE_DIR)
  : !process.env.DATA_DIR && fs.existsSync(FIRMA) ? path.join(FIRMA, "Projekte") : ALT;
const DIR = PROJEKTE;
const MAX_FILE = 30 * 1024 * 1024;

// Jedes Projekt gehört zu einem Bereich. Bestehende Projekte sind Software.
if (!db.prepare("PRAGMA table_info(projects)").all().some(c => c.name === "bereich"))
  db.exec("ALTER TABLE projects ADD COLUMN bereich TEXT NOT NULL DEFAULT 'software'");
// Name des Projektordners. Bleibt stehen, auch wenn das Projekt später umbenannt wird.
if (!db.prepare("PRAGMA table_info(projects)").all().some(c => c.name === "hw_ordner"))
  db.exec("ALTER TABLE projects ADD COLUMN hw_ordner TEXT");

const PHASEN = [
  { id: "anforderungen", name: "Anforderungen klären" },
  { id: "analyse", name: "Analyse & Varianten" },
  { id: "module", name: "Modulkonzept" },
  { id: "detail", name: "Ausarbeitung & 3D" },
  { id: "beschaffung", name: "Bau & Montage" },
  { id: "pruefung", name: "Konzept & Prüfplan" },
];
const leeresKonzept = () => ({
  kurzbeschreibung: "",
  phasen: PHASEN.map((p, i) => ({ ...p, status: i === 0 ? "aktiv" : "offen" })),
  anforderungen: [], entscheidungen: [], module: [],
  konzept: { funktionsprinzip: "", eckdaten: [], risiken: [], offeneFragen: [] },
  ebenen: [], bauteile: [], stueckliste: [], anleitung: [], pruefung: [],
});

const INLINE = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".txt": "text/plain; charset=utf-8" };
const safeName = raw => (path.basename(String(raw || "")).replace(/[^\w .()\-äöüÄÖÜß]/g, "_").replace(/^\.+/, "").slice(0, 120)) || "datei";

const ordnerName = t => String(t || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/, "").trim().slice(0, 70);
/** Ordner eines Projekts. Beim ersten Zugriff wird der Name festgelegt; ein Ordner am früheren Ablageort zieht um. */
function ordner(id) {
  const x = db.prepare("SELECT id, title, hw_ordner FROM projects WHERE id = ?").get(id);
  if (!x) return path.join(ALT, String(id));
  if (x.hw_ordner) return path.join(PROJEKTE, x.hw_ordner);
  let name = ordnerName(x.title) || `Projekt ${id}`;
  const frei = n => !fs.existsSync(path.join(PROJEKTE, n)) && !db.prepare("SELECT 1 FROM projects WHERE hw_ordner = ?").get(n);
  if (!frei(name)) name = `${name} (${id})`;
  fs.mkdirSync(PROJEKTE, { recursive: true });
  const alt = path.join(ALT, String(id)), neu = path.join(PROJEKTE, name);
  if (fs.existsSync(alt) && alt !== neu) {
    try { fs.renameSync(alt, neu); }
    catch { fs.cpSync(alt, neu, { recursive: true }); fs.rmSync(alt, { recursive: true, force: true }); }   // z. B. anderes Laufwerk
  }
  db.prepare("UPDATE projects SET hw_ordner = ? WHERE id = ?").run(name, id);
  return neu;
}
const konzeptDatei = id => path.join(ordner(id), "projekt.json");
const dateiOrdner = id => path.join(ordner(id), "dateien");

function konzeptLesen(id) {
  try { return JSON.parse(fs.readFileSync(konzeptDatei(id), "utf8")); }
  catch (e) { if (e.code === "ENOENT") return leeresKonzept(); throw Object.assign(new Error("Die Konzeptdatei ist gerade nicht lesbar."), { code: 409 }); }
}
function konzeptSchreiben(id, k) {
  fs.mkdirSync(ordner(id), { recursive: true });
  // Erst in eine Nebendatei schreiben, dann umbenennen: so sieht niemand eine halbe Datei.
  const tmp = konzeptDatei(id) + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(k, null, 2) + "\n");
  fs.renameSync(tmp, konzeptDatei(id));
}
const stand = id => { try { return Math.round(fs.statSync(konzeptDatei(id)).mtimeMs); } catch { return 0; } };
function dateiListe(id) {
  try {
    return fs.readdirSync(dateiOrdner(id)).map(name => { const s = fs.statSync(path.join(dateiOrdner(id), name)); return s.isFile() ? { name, groesse: s.size, geaendert: s.mtime.toISOString() } : null; }).filter(Boolean);
  } catch { return []; }
}

/* ---------- Arbeitsordner: hier arbeitet Claude Code am Projekt ---------- */
// Der Ordner des Projekts (Reeder Hardware GmbH/Projekte/<Projektname>) ist zugleich der Arbeitsordner. Das Board öffnet Claude Code
// per Link (Claude-App: claude://code/new?folder=…, Terminal: claude-cli://open?cwd=…) direkt darin; alles, was Claude braucht, liegt in diesem Ordner.
const MARKE = "<!-- Vom Reeder Board erzeugt. Wird bei jedem Öffnen neu geschrieben; eigene Hinweise bitte in notizen/ ablegen. -->";
const anleitung = (x) => `${MARKE}
# ${x.title}

Hardware-Projekt im Reeder Board (Projekt ${x.id}, Kunde: ${x.company || "–"}). Dieser Ordner ist der Arbeitsordner des Projekts.

## Was hier liegt

- \`projekt.json\` – das Konzept. Das Board zeigt diese Datei an und lädt Änderungen nach wenigen Sekunden von selbst nach.
- \`dateien/\` – Unterlagen des Kunden (Skizzen, Fotos, Datenblätter). Lesen erlaubt.
- \`notizen/\` – Gesprächsnotizen des Inhabers. Lesen erlaubt, nicht verändern.
- \`ergebnisse/\` – hier Berechnungen, Recherchen und Hilfsskripte ablegen.

## Wer ist wer

- Du sprichst mit dem Inhaber von Reeder Hardware. Er entwickelt das Produkt im Auftrag des Kunden. Sprich ihn mit „du“ an.
- Der Steckbrief in \`projekt.json\` und die Unterlagen in \`dateien/\` stammen vom Kunden (${x.company || "–"}), meist aus einem kurzen Online-Fragebogen. Der Kunde liest hier nicht mit. Schreibe also nicht „Ihr Steckbrief“, sondern „die Angaben des Kunden“.
- Was nur der Kunde beantworten kann, kläre zuerst mit dem Inhaber (vielleicht weiß er es aus dem Gespräch) und sammle den Rest unter \`konzept.offeneFragen\` als Fragen an den Kunden für das nächste Gespräch.
- Bei eigenen Produktideen (Kunde „Reeder intern“) ist der Inhaber selbst der Auftraggeber.

## Gespräch zuerst

Der Inhaber entwickelt seine Ideen am liebsten im Gespräch und spricht seine Nachrichten oft ein (Diktat – Hörfehler mitdenken, bei Unklarheit nachfragen).

- Nicht still alles ausarbeiten. Erst kurz sagen, wie du die Aufgabe verstehst, eigene Ideen und Einwände einbringen und Rückfragen einzeln stellen, nicht als Liste.
- \`projekt.json\` erst ändern, wenn ihr euch einig seid oder er „übernimm das“ sagt. Ausnahme: Der Auftrag sagt ausdrücklich „direkt ausarbeiten“.
- Nach jeder Änderung in zwei, drei Sätzen sagen, was jetzt im Board anders ist und wo er es sieht. Wichtige Zwischenstände eines längeren Gesprächs in \`ergebnisse/gespraech-<Datum>.md\` festhalten.
- Wünsche zu einzelnen Baugruppen („mach das Gehäuse kompakter“) ernst nehmen und nachrechnen, statt den bisherigen Stand zu verteidigen. Sagen, was dadurch an anderen Modulen mitgeändert werden muss.

## Projektname

Heißt das Projekt noch wie der Anfang der Idee (ein halber Satz) oder „Neues Projekt“, dann trage gleich zu Beginn einen kurzen Produktnamen (zwei bis vier Wörter) als \`"namensvorschlag": "…"\` auf oberster Ebene in \`projekt.json\` ein und nenne ihn dem Nutzer. Das Board übernimmt ihn sofort als Projektnamen und entfernt das Feld wieder; der Nutzer kann ihn im Board ändern. Der Ordner behält seinen Namen.

## Arbeitsweise

- Oberfläche und Inhalte sind deutsch. Der Nutzer ist kein Techniker: Entscheidungen verständlich begründen.
- Das Board schreibt selbst in \`projekt.json\` (Status, Entscheidungen, Prüfliste). Deshalb die Datei gezielt bearbeiten und nie aus einem alten Stand neu schreiben. Gültiges JSON hinterlassen.
- Schritt für Schritt arbeiten, nicht alles auf einmal: 1 Anforderungen (\`steckbrief\` → \`anforderungen\`), 2 Varianten (\`entscheidungen\`), 3 Module (\`module\`), 4 3D-Modell (\`ebenen\`, \`bauteile\`), 5 Bau & Montage (\`stueckliste\`, \`anleitung\`, \`verbindungen\`, \`leitungen\`), 6 Prüfung (\`pruefung\`).
- Erst analysieren, dann bauen: vergleichbare Produkte recherchieren, Physik nachrechnen, Schätzungen als solche kennzeichnen. Entscheidungen zwischen Varianten trifft der Nutzer im Board; nur \`optionen\` und eine Empfehlung liefern.
- Offene Punkte ehrlich in \`module[].offenePunkte\` und \`konzept.risiken\` festhalten.

## Format von projekt.json (Kurzfassung)

- \`steckbrief\`: Antworten des Kunden – \`zweck\`, \`nutzer\`, \`groesse\`, \`budget\`, \`stueckzahl\`, \`wichtig\`.
- \`phasen\`: \`[{id, name, status: "offen"|"aktiv"|"fertig"}]\`.
- \`anforderungen\`: \`[{id, text, prio: "muss"|"soll"|"kann", zielwert, status: "offen"|"erfuellt"|"kritisch", notiz}]\`.
- \`entscheidungen\`: \`[{id, frage, kontext, status: "offen"|"entschieden", gewaehlt, begruendung, optionen: [{id, name, beschreibung, vorteile[], nachteile[], kosten, bewertung 1–5}]}]\`.
- \`module\`: \`[{id, name, funktion, status: "geplant"|"in Arbeit"|"ausgearbeitet"|"geprüft", farbe, huelle: {position, masse: {breite, hoehe, tiefe}}, schnittstellen[], offenePunkte[]}]\`.
- \`konzept\`: \`{funktionsprinzip, eckdaten: [{label, wert}], risiken[], offeneFragen[]}\`.
- \`ebenen\`: \`[{id, name, farbe, explosion: [x, y, z]}]\` – zum Ein- und Ausblenden im 3D-Modell.
- \`bauteile\`: \`[{id, name, ebene, modul, gruppe, form, masse, position, rotation, farbe, deckkraft, material, beschreibung, zweck, funktion, gewicht, gewichtLeer, etikett, fertigung, wand}]\`. Maße in Millimetern, x = Breite, y = Höhe (Boden bei 0), z = Tiefe.
- \`zweck\` am Bauteil: **ein kurzer Satz, wofür das Teil da ist** (\`"zweck": "Beruhigt die Randwirbel an der Flügelspitze und verbessert die Rollstabilität."\`). Das Board zeigt ihn beim Zeigen mit der Maus, in der Blase und in der Teilekarte. Jedes Teil, das du anlegst oder umbaust, bekommt ihn gleich mit; fehlt er an Teilen, die du sowieso bearbeitest, ergänze ihn. Sachlich und konkret (Aufgabe, nicht Form oder Maße), höchstens etwa 120 Zeichen. Längere Erklärungen gehören in \`beschreibung\`. Bei Normteilen genügt der Zweck der Verbindung („Hält den Motorträger am Spant.“).
  - \`quader\`: masse.breite/hoehe/tiefe, position = Mittelpunkt. \`zylinder\`: masse.durchmesser/hoehe, steht senkrecht, mit rotation (Grad) kippen. \`kugel\`: masse.durchmesser.
  - \`rohr\`: masse.durchmesser, masse.biegeradius, \`pfad\` als Punktliste in absoluten Koordinaten. Beide Enden müssen an einem Bauteil oder Rohrende anschließen (Toleranz 12 mm); kein Rohr durch massive Bauteile.
  - \`deckkraft\` unter 1 = durchsichtig (Gehäuse ca. 0,15). \`bestand: true\` für Teile, die der Kunde schon hat.
  - **Baugruppen (\`gruppe\`), immer setzen:** Besteht ein Ding aus mehreren Bauteilen (Gitter aus Stäben, Rahmen aus Profilen, Kühlrippen, Schraubenkranz, Kabelbaum, Speichen), bekommen alle diese Teile denselben Wert in \`gruppe\`, z. B. \`"gruppe": "Gitter Schaftschulter"\`. Der Name beschreibt das Ding, nicht das Einzelteil, und gilt innerhalb des Moduls. In der Ansicht leuchtet beim Zeigen und beim ersten Klick die ganze Gruppe auf; erst ein zweiter Klick wählt das einzelne Teil. Einzelstücke (ein Gehäuse, ein Motor) brauchen keine Gruppe. Neue Teile für ein bestehendes Ding bekommen dessen Gruppe. Einzelteile trotzdem eindeutig benennen („Stab 07 diagonal“).
  - Was als ein Stück gefertigt wird (gedruckter Schaft, gegossenes Gehäuse), ist **ein** Bauteil mit passender Form (\`loft\`, \`drehkoerper\`, \`extrusion\`), kein Stapel aus Scheiben oder Klötzen. Nur wenn das wirklich nicht geht, die Teile wenigstens zu einer Gruppe zusammenfassen.
  - Bauteile eines Moduls müssen in dessen \`huelle\` liegen. Lange Rohrverläufe mit einem Skript in \`ergebnisse/\` erzeugen.

- **Wechselteile** (\`wechsel\`, oberste Ebene): \`[{id, name, ausfuehrungen: [{id, name, notiz}], aktiv}]\` – Stellen, an denen der Nutzer Teile tauscht (verschiedene Köpfe, Abwurfbehälter gegen Tank). Jedes Teil einer Ausführung bekommt \`wechsel: {platz, ausfuehrung}\`; Teile ohne dieses Feld sind immer eingebaut. Das Board zeigt, prüft und simuliert nur die Ausführung in \`aktiv\`, die anderen ruhen in der Datei. Alle Ausführungen eines Platzes an derselben Schnittstelle konstruieren (gleiche Befestigungspunkte, gleiche Stecker) und die Schnittstelle selbst (Aufnahme, Bohrbild) ohne \`wechsel\` lassen. Verbindungen, Leitungen, Stücklistenpositionen und Anleitungsschritte, die nur zu einer Ausführung gehören, ganz normal eintragen; das Board blendet sie mit aus. Nie eine ruhende Ausführung löschen, wenn nur umgeschaltet werden soll: dafür \`aktiv\` ändern.
- \`stueckliste\`: \`[{id, modul, bezeichnung, menge, einheit, einzelpreis (Euro netto, Schätzung), bezugsquelle, notiz, bauteile[]}]\`.
- \`anleitung\`: \`[{modul, titel, text, bauteile[], verbindungen[], werkzeug[], dauerMin}]\`.
- \`pruefung\`: \`[{id, text, status: "offen"|"ok"|"problem", notiz}]\` – was nur am echten Aufbau messbar ist.

### Innenleben, Gewicht und Schwerpunkt

Das Board hat den Ansichtsmodus „Innenleben“: Die Hülle wird glasig, alle Teile innen sind nach Funktion gefärbt und beschriftet. Damit das funktioniert, beim Modellieren gleich mitpflegen:

- \`profil\` (oberste Ebene): \`"geraet"\` (Standard), \`"fluggeraet"\` (Schwerpunkt ist Pflicht) oder \`"implantat"\` (Montage heißt OP-Ablauf, Instrumente zählen nicht zum Produkt).
- \`funktion\` am Bauteil: \`huelle\`, \`struktur\`, \`antrieb\`, \`energie\` (Akku, Tank, Kraftstoff), \`elektronik\`, \`sensorik\`, \`leitung\`, \`bedienung\` (Schalter, Anzeigen, Griffe), \`instrument\` (nur Implantat: OP-Werkzeug). Teile mit \`deckkraft\` unter 0,25 gelten ohne Angabe als \`huelle\`.
- \`gewicht\` in Gramm (geschätzt aus Volumen × Dichte oder aus dem Datenblatt). Bei Teilen, deren Gewicht sich im Betrieb ändert (Tank, Wassertank; ein Akku nicht), zusätzlich \`gewichtLeer\`. Mindestens 90 % der Teile brauchen ein Gewicht, sonst ist der Schwerpunkt ungenau.
- \`etikett\`: kurzer Name für die Beschriftung im Innenleben („Tank 2 l“, „Flugsteuerung“). Je Baugruppe reicht ein Etikett an einem Teil.
- \`schwerpunktZiel\` (oberste Ebene): \`{position, masse: {breite, hoehe, tiefe}, begruendung}\` – den Zielbereich schlägst du vor und begründest ihn (z. B. Drohne: über der Mitte der Rotoren, 25 % der Flügeltiefe; Gerät: niedrig und mittig gegen Kippen). Das Board zeigt den berechneten Schwerpunkt (voll und leer) und meldet einen Fehler, wenn er außerhalb liegt. Teile dann so platzieren, dass er stimmt – schwere, wechselnde Massen (Tank, Akku) nahe an den Zielbereich.

### Verbindungen, Montage und Elektrik

- \`verbindungen\` (oberste Ebene): \`[{id, art, von, an, position, richtung, weg, elektrisch[], notiz}]\`. \`art\`: \`steck\`, \`schnapp\`, \`clip\`, \`bajonett\`, \`schraube\`, \`einsatz\` (Gewindeeinsatz), \`magnet\`, \`loet\`, \`kleben\`, \`konus\` (z. B. Kopf auf Schaft), \`press\` (Presspassung), \`einteilig\`. \`von\` ist das Teil oder die Baugruppe, die beim Fügen bewegt wird, \`an\` das, woran es kommt (Bauteil-ID, Bauteilname oder Gruppenname). \`position\` ist die Fügestelle in mm, \`richtung\` die Bewegungsrichtung beim Fügen (z. B. \`[0, -1, 0]\` = von oben hineinstecken), \`weg\` der Fügeweg in mm. \`elektrisch\`: Signale, die beim Stecken mitverbunden werden („VBAT“, „GND“, „PWM1“).
- Jede Baugruppe hängt an mindestens einer Verbindung. Das Board prüft, ob der Fügeweg frei ist (andere Teile im Weg, die laut Bauanleitung schon eingebaut sind).
- \`anleitung[].verbindungen\`: IDs der Verbindungen, die in diesem Schritt gefügt werden. Die Reihenfolge der Schritte ist die Montagereihenfolge; das Board spielt sie in 3D ab (Teile fliegen entlang \`richtung\` ein). Bei Implantaten ist das der OP-Ablauf; Instrumente (\`funktion: "instrument"\`) erscheinen nur in ihrem Schritt.
- \`leitungen\` (oberste Ebene): \`[{id, signal, von, an, art, ueber[], querschnitt, strom, pfad, farbe, notiz}]\`. \`von\`/\`an\` als \`"bauteilId:Pin"\` (Pin optional). \`art\`: \`kabel\` (Standard), \`leiterbahn\`, \`kontakt\` (Steckkontakt), \`loetstelle\`. \`ueber\`: IDs der Steckverbindungen, über die das Signal läuft (dann muss es dort unter \`elektrisch\` stehen). \`querschnitt\` in mm², \`strom\` in A (Faustregel für kurze Silikonkabel höchstens ca. 15 A/mm²). \`pfad\`: Verlauf als Punktliste in mm, damit das Kabel im Innenleben sichtbar ist.
- Bei Bauweise mit Stecksystem keine losen Kabel zwischen Baugruppen: Signale laufen über Steckkontakte der Verbindung. Daraus erzeugt das Board Verbindungsliste und Lötliste.

### Fertigung und Konstruktionsbausteine

- \`fertigung\` am Bauteil: \`kaufteil\`, \`druck-fdm\`, \`druck-sla\`, \`druck-sls\`, \`druck-metall\`, \`cnc\`, \`guss\`, \`platine\`, \`kabel\`, \`zuschnitt\`. Kaufteile gehören in die Stückliste. Gedruckte Teile kann das Board als STL ausgeben (Seite „Bau & Montage“).
- Fertige Bausteine für Halter und Steckverbindungen (position = Mittelpunkt der Grundfläche, \`rotation\` wie üblich):
  - \`platinenhalter\`: Rahmen mit Nut für eine Platine. \`masse.breite\`, \`tiefe\` (Platinenmaß), \`platinendicke\` (Standard 1,6), \`wand\` (Standard 2), \`hoehe\`.
    \`{"form": "platinenhalter", "masse": {"breite": 36, "tiefe": 36, "platinendicke": 1.6, "hoehe": 8}, "position": [0, 40, 0], "fertigung": "druck-fdm"}\`
  - \`schnapphaken\`: Rasthaken. \`masse.laenge\` (federnde Länge), \`breite\`, \`dicke\`, \`haken\` (Hakenhöhe). Das Board prüft die Dehnung nach Faustregel.
    \`{"form": "schnapphaken", "masse": {"laenge": 14, "breite": 6, "dicke": 1.4, "haken": 1}, "position": [20, 30, 0]}\`
  - \`steckaufnahme\`: Buchse mit Führung für ein Steckmodul. \`masse.breite\`, \`tiefe\`, \`hoehe\`, \`wand\`.
  - \`gewindeeinsatz\`: Einschmelzmutter. \`masse.durchmesser\` (Gewinde, z. B. 3 für M3), \`hoehe\`.
  - \`konsole\`: Stützdreieck bzw. Winkel als Auflage an gewölbten Wänden. Rechter Winkel im Nullpunkt, Auflagefläche oben (y = 0, x von 0 bis \`masse.breite\`), Schenkel nach unten (\`masse.hoehe\`), Länge \`masse.tiefe\` entlang z. Mit \`rotation\` an die Wand drehen.
    \`{"form": "konsole", "masse": {"breite": 18, "hoehe": 14, "tiefe": 40}, "position": [-30, 22, 300], "rotation": [0, 0, 0], "fertigung": "druck-fdm"}\`

### Konstruktion im Detail: nichts schwebt, nichts entspringt aus dem Nichts

Ab Schritt 4 wird so gebaut, dass man es nachbauen könnte. Das Board prüft vieles davon an der echten Geometrie.

- **Echte Wandstärken.** Hüllen und Gehäuse sind Schalen, keine Vollkörper: Feld \`wand\` am Bauteil (bei quader, zylinder, kugel, kegel, drehkoerper, loft, fluegel, extrusion). Einheitlich als Zahl oder je Seite in Bauteilachsen (oben/unten = ±y, rechts/links = ±x, vorne/hinten = ±z), zwischen den Seiten weich übergeblendet. Mit kurzer \`begruendung\`. Dicken überlegen statt einheitlich wählen: Der Boden trägt Tank, Akku und Landestöße und wird dicker, das Dach dünner (Gewicht); Lastpunkte, Schraubstellen und Kanten eher dicker. FDM-Richtwerte: 1,2–2 mm Haut, 2,5–4 mm tragende Böden.
  \`"wand": {"standard": 1.6, "unten": 3, "oben": 1.2, "begruendung": "Boden trägt Tank und Akku, Dach nur Deckel"}\`
- **Jedes schwere Teil hat einen Halter, der modelliert wird**: Spant, Bodenplatte, Tankmulde, Akkuschacht mit Klettband, Platinenhalter (Platine sichtbar in der Nut oder auf Abstandsbolzen), Sensorhalter, Motorspant. Halter berühren sowohl das Teil als auch die Schale oder einen Spant. Das Board meldet „Teile ohne Halt“, wenn ein Teil über Berührungen nicht mit dem tragenden Hauptteil verbunden ist (Toleranz 1 mm).
- **Flache Teile in runden Rümpfen**: nicht den ganzen Boden abflachen, sondern an den Auflagepunkten \`konsole\`n oder Leisten auf die Rundung setzen, die genau bis an die Schale reichen. Eine Kerbe oder Aussparung für die Montage (Werkzeug, Kabel) als eigenes Teil oder in der Anleitung beschreiben.
- **Echte Referenzteile.** Kaufteile (Akku, Motor, Regler, Servo, Sensor, Flugsteuerung, Stecker) im Internet recherchieren: konkretes Produkt mit Hersteller, Maßen und Gewicht laut Datenblatt, Link als \`datenblatt\` in der Stücklistenposition (\`hersteller\`, \`artikel\`, \`abmessungen\`, \`gewicht\`, \`datenblatt\`). Das Modell nimmt diese Maße. Dann prüfen, ob es passt; passt es nicht, eine Lösung vorschlagen (zwei kleinere Packs nebeneinander, Akku liegend statt stehend, anderer Hersteller) und als \`entscheidung\` oder \`offenePunkte\` festhalten. Referenzbilder höchstens herunterladen, wenn der Nutzer es erlaubt; sie liegen dann in \`dateien/\` und werden mit \`bild\` verknüpft (nur intern).
- **Leitungen im Detail** (\`leitungen\`): \`pfad\` entlang von Wänden und Spanten statt quer durch den Raum, \`befestigungen\` mit \`position\`, \`art\` (\`kabelbinder\`, \`clip\`, \`klebesockel\`, \`schelle\`, \`tuelle\`, \`kanal\`) und \`an\` (woran). Etwa alle 100–150 mm eine Befestigung; wo ein Kabel durch eine Wand oder einen Spant geht, eine \`tuelle\` an dieser Stelle (das Board meldet Durchgänge ohne Tülle). \`stecker\` je Ende (z. B. \`{"von": "XT60 Buchse", "an": "XT60 Stecker"}\`); ein Ende ohne Stecker heißt gelötet und steht in der Lötliste. Schaltpläne bleiben bei der Verbindungsliste.
- **Schläuche** (Kraftstoff, Luft, Wasser): \`medium\`, Außendurchmesser \`durchmesser\`, an beiden Enden ein Anschluss in \`stecker\` (z. B. „Schlauchtülle 4 mm + Schlauchschelle“, „Tanknippel mit Filzpendel“), Befestigung mit \`schelle\` oder \`clip\`.
  \`{"id": "S1", "signal": "Kraftstoff Tank → Vergaser", "medium": "kraftstoff", "von": "tank", "an": "motor", "durchmesser": 4, "stecker": {"von": "Tanknippel + Schelle", "an": "Vergasernippel + Schelle"}, "pfad": [[0, 70, 250], [0, 60, 420], [0, 80, 600]], "befestigungen": [{"position": [0, 60, 420], "art": "clip", "an": "spant_2"}]}\`
- **Montage**: Die Halter kommen in der Anleitung vor den Teilen, die sie tragen; jeder Schritt nennt Werkzeug, Schrauben/Kleber und wie Kabel befestigt werden.

### Teilsysteme: Produkt und zugehörige Systeme

Gehört zum Produkt etwas, das mit konstruiert werden muss (Bodenstation, Ladestation, Einbauwerkzeug, Ladegerät, Koffer), bleibt es **im selben Projekt** als eigenes Teilsystem. Konzept: \`Reeder Hardware GmbH/Konzept Zugehoerige Systeme.md\`.
- Oben \`teilsysteme\`: \`[{"id": "produkt", "name": "Fluggerät", "art": "produkt"}, {"id": "station", "name": "Bodenstation", "art": "station", "zweck": "Landen, Laden, Tanken am Flugplatz"}]\`. Arten: \`produkt\` (das Produkt; genau eines), \`station\` (steht fest an einem Ort), \`werkzeug\` (zum Einbauen, Einstellen, Warten, z. B. Einschläger einer Prothese), \`zubehoer\` (wird mitgegeben).
- Am Modul \`teilsystem\` mit der id; Module ohne Angabe gehören zum Produkt (bestehende Module nicht ändern). Jedes Teilsystem bekommt eigene Module mit eigenem Bauraum (\`huelle\`).
- **Lage:** alles in einem Koordinatensystem. Ein zugehöriges System neben das Produkt bauen (z. B. 1500 mm daneben in x), nicht in dieselbe Stelle; die gekoppelte Stellung (Drohne steht auf der Station) kommt später über ein eigenes Feld.
- Das Board rechnet Gewicht, Schwerpunkt, Zielbereich, Aerodynamik, Windkanal, Startcheck und Simulation **nur mit dem Produkt**; Stückliste, Bauanleitung, Verbindungen, Schaltplan und Modellprüfung umfassen alles. Schaltplan-Bauteile des zugehörigen Systems mit \`teil\` an ein Bauteil des Systems hängen, damit der Startcheck sie nicht dem Produkt zurechnet.
- Erst anlegen, wenn der Nutzer das zugehörige System wirklich ausarbeiten will; vorher mit ihm klären, welche Art es ist und was es können muss (wie bei Anforderungen).
- **Kopplungen** (wie ein Teilsystem an ein anderes kommt: Drohne landet auf der Station, Einschläger sitzt auf dem Schaft): oben \`kopplungen\`:
  \`{"id": "landen", "name": "Drohne angedockt", "von": "produkt", "an": "station", "punkt": {"von": [0, -45, 150], "an": [-1500, 60, 0]}, "weg": {"richtung": [0, -1, 0], "laenge": 300}, "paare": [{"art": "fuehrung", "von": "Landebein links", "an": "Zentriertrichter links"}, {"art": "strom", "von": "Ladekontakt Plus", "an": "Gegenkontakt Plus"}, {"art": "medium", "medium": "kraftstoff", "von": "Tankstutzen", "an": "Tankkupplung"}, {"art": "frei", "von": "Propeller", "an": "Wetterschutz", "toleranz": 30}]}\`
  \`von\` wird bewegt, \`an\` steht. Gekoppelte Stellung = \`von\` um (\`punkt.an\` − \`punkt.von\`) verschoben, **ohne Drehung**: beide Systeme gleich ausgerichtet konstruieren. \`weg\` = Richtung, in der \`von\` in die Kopplung fährt, und Länge des Anfahrwegs. Paar-Arten: \`fuehrung\` (Trichter, Konus, Nut; Fangbereich), \`formschluss\`, \`strom\`, \`medium\` (mit \`medium\`), \`daten\`, \`frei\` (Mindestabstand = \`toleranz\`). \`toleranz\` sonst = erlaubter Versatz quer zum Weg (Standard 0,5–2 mm je Art). \`von\`/\`an\` der Paare: Bauteil-ID, Baugruppe oder Name, jeweils im passenden Teilsystem.
  Das Board zeigt die Kopplung unter „3D-Modell“ (Modulwahl → Gekoppelt, mit Anfahren) und prüft auf der Seite „Prüfung“ (Karte „Kopplungen“): Versatz, Auflage, Fangbereich (aus Hüllboxen), Anstoßen an der echten Geometrie in der Endlage und auf dem Anfahrweg. Gepaarte Teile dürfen sich berühren, alles andere nicht.
  Für die Flugsimulation (Station am Flugplatz): Paare \`medium\` mit \`menge\` (l/h der Pumpe laut Datenblatt), Paare \`strom\` mit \`leistung\` (W des Ladegeräts); fehlt der Wert, rechnet der Simulator mit einem gekennzeichneten Standardwert. Die Station steht dort so, dass das Fahrzeug auf ihr startet; landet es mit dem Andockpunkt im Fangbereich der Führungen, tankt und lädt es.
- **Vorräte und Verbrennungsmotor** (für die Simulation): Tank, Blase oder Ölfüllung mit \`vorrat: {medium: "benzin"|"diesel"|"kerosin"|"oel"|"wasser", inhalt: Liter}\`; sonst erkennt der Simulator Vorräte am Namen und nimmt \`gewicht\` − \`gewichtLeer\` als Inhalt. Am Motorteil (Kurbelwelle, Zylinder …) \`verbrenner: {leistung: W Wellenleistung, verbrauch: g/kWh, oel: g/kWh, mischung: 50 bei Zweitakt-Gemisch, kraftstoff}\` aus dem Datenblatt. Ohne Angaben gelten Standardwerte mit Hinweis.

### Arbeit in Modulen (Modul-Werkstatt)

Jedes Modul wird im Board in fünf Schritten ausgearbeitet; der Nutzer öffnet Claude dafür aus dem Modul heraus, der Auftrag nennt den Schritt. Bleib im jeweiligen Modul und im jeweiligen Schritt.

1. **Klären**: Was muss das Modul können – messbar, abgeleitet aus Anforderungen, Schnittstellen und kurzen Rechnungen. Am Modul \`ziele: [{text, wert, quelle}]\` und \`budget: {gewicht (g), kosten (€)}\`. Rückfragen stellen, noch keine Lösung.
2. **Kaufen oder bauen**: Im Internet nach fertigen Lösungen suchen und ehrlich berichten, was es gibt und was nicht („Ich finde keinen Boxermotor dieser Leistungsklasse unter 12 kg“). Als Entscheidung in \`entscheidungen\` mit \`"modul": "<Modul-ID>"\` und \`"art": "beschaffung"\`; jede Option mit \`art\` (\`kaufen\`, \`anpassen\`, \`eigen\`), bei Kaufteilen \`hersteller\`, \`eckdaten\`, \`datenblatt\` (Link), Preis in \`kosten\`. Eine begründete Empfehlung geben – auch wenn sie aus Kostengründen gegen die Eigenentwicklung spricht. Die Wahl trifft der Nutzer.
   \`{"id": "E-M5-1", "modul": "M5", "art": "beschaffung", "frage": "Boxermotor kaufen oder selbst entwickeln?", "optionen": [{"id": "a", "name": "Kaufmotor 2-Zylinder-Boxer", "art": "kaufen", "hersteller": "…", "eckdaten": "…", "datenblatt": "https://…", "beschreibung": "…", "vorteile": [], "nachteile": [], "kosten": "ca. … €", "bewertung": 4}], "status": "offen"}\`
3. **Gliedern**: Das Modul in Unterbaugruppen zerlegen, wie ein Konstrukteur es täte, und nichts vergessen, was zum Funktionieren nötig ist (beim Verbrenner z. B. Kurbeltrieb, Zylinder und Köpfe, Ventiltrieb, Untersetzungsgetriebe, Propellerwelle, Gemischaufbereitung, Zündung, Kühlung, Schmierung, Abgas, Starter/Generator, Motorlager). Am Modul \`unterbaugruppen: [{id, name, funktion, status, gruppen, beschaffung, notiz}]\`; \`status\`: \`fehlt\` (nicht im Modell), \`platzhalter\` (nur grobe Form), \`ausgearbeitet\`. \`gruppen\` sind die Baugruppennamen (Feld \`gruppe\` der Bauteile) im Modul; ohne Angabe gilt der gleichnamige.
4. **Ausarbeiten**: Unterbaugruppe für Unterbaugruppe maßgenau konstruieren: Größen nachrechnen, echte Formen statt Kästen, Werkstoffe, Befestigung im Detail, Leitungen. Grobe Formen tragen \`"platzhalter": true\` am Bauteil (im Modell halb durchsichtig mit orangen Kanten) – nie einen Kasten als fertiges Teil ausgeben. Ist die Unterbaugruppe fertig: Platzhalter ersetzen, \`status\` auf \`ausgearbeitet\`, Stückliste und Bauanleitung ergänzen. Nach jeder Unterbaugruppe anhalten und zeigen, was entstanden ist.
5. **Einpassen**: Bauraum, Gewicht und Schwerpunkt, Kosten, Verbindungen zu den Nachbarmodulen, Fügewege, Wartung prüfen. Passt etwas nicht, beide Wege zeigen – das Modul ändern oder das Gesamtkonstrukt anpassen – und als \`anpassungen: [{id, text, art: "modul" | "gesamt", status: "vorschlag", begruendung}]\` eintragen. Nichts außerhalb des Moduls ändern, bevor der Nutzer die Anpassung in der App angenommen hat; angenommene Anpassungen umsetzen und danach aus der Liste entfernen.

**Offene Punkte aktuell halten**: Was im Gespräch geklärt oder entschieden wird, sofort aus \`offenePunkte\` entfernen – auch in anderen Modulen und in \`konzept.offeneFragen\` (z. B. die Generatorfrage in der Energieversorgung, sobald die Leistung des Kopfs feststeht). Das Ergebnis gehört in \`ziele\`, eine Entscheidung oder die Unterbaugruppe. Neue offene Punkte nur für Arbeit, die wirklich noch aussteht, als Aufgabe formuliert. Am Ende jeder Antwort kurz sagen, welche offenen Punkte du entfernt und welche du neu angelegt hast.

Ein Modul steht erst auf „ausgearbeitet“, wenn keine Unterbaugruppe fehlt, kein Platzhalter übrig ist und die Prüfung beim Einpassen keine Fehler zeigt.

**Begonnen eintragen**: Arbeitest du mit dem Nutzer wirklich an einem Modul (er hat es angesprochen, ihr klärt, entscheidet oder konstruiert gemeinsam daran), setze am Modul \`"werkstatt": {"begonnen": "JJJJ-MM-TT"}\` (heutiges Datum, ein vorhandenes Datum nicht ändern, übrige Felder in \`werkstatt\` behalten). Erst dann zeigt das Board das Modul als „in Arbeit“ und die eingetragenen Schritte als gemacht. Trägst du nur nebenbei etwas in ein anderes Modul ein (Vorschlag, offener Punkt, Abstimmung an der Schnittstelle), setze dort **kein** \`begonnen\` – das Modul bleibt „nicht begonnen“. Den Modul-\`status\` nicht von dir aus auf „in Arbeit“ stellen.

### Bewegliche Teile

Alles, was sich am fertigen Produkt bewegt, bekommt beim Konstruieren gleich \`bewegung\` am Bauteil – Rotoren, Ruder, Klappen, Fahrwerk, Deckel, Schubladen:

\`\`\`json
"bewegung": { "art": "schwenken", "achse": [1, 0, 0], "punkt": [0, 335, -540], "bereich": [-25, 25], "name": "Höhenruder", "mit": ["ruderhorn-hl"] }
\`\`\`

- \`art\`: \`drehen\` (endlos, Rotor/Lüfter, dazu \`drehzahl\` in U/min), \`schwenken\` (Winkelbereich in Grad), \`schieben\` (Weg in mm entlang der Achse).
- \`achse\`: Richtung in Weltkoordinaten; \`punkt\`: ein Punkt auf der Achse, also das Scharnier bzw. die Wellenmitte (ohne Angabe die \`position\` des Teils – bei Rudern fast immer falsch, das Scharnier liegt an der Vorderkante).
- \`bereich\`: von/bis, 0 ist die modellierte Stellung. Echte Ausschläge nehmen (Ruder typisch ±20–30°, Klappen 0–40°).
- \`mit\`: Teile, die sich mitbewegen (id, Name oder Baugruppe), z. B. Ruderhorn, Schrauben am Ruder, Propellermutter.
- Verschachtelt: Ein Teil mit eigener Bewegung darf im \`mit\` einer anderen stehen (Rotor oder Riegeltaste auf der abziehbaren Flügelhälfte). Es macht erst seine eigene Bewegung und fährt dann mit dem Träger; gekoppelte Teile fahren mit dem Träger ihres Antriebs, ausdrücklich eintragen schadet nicht. Kein Kreis (A im \`mit\` von B und B im \`mit\` von A). Die Prüfung rechnet dann auch mit ganz ausgefahrenem Träger.
- Propeller (\`fluegel\` mit \`blaetter\`) erkennt das Board selbst (Drehachse = lokale z-Achse); \`bewegung\` nur eintragen, um \`drehzahl\` oder \`mit\` (Spinner) anzugeben.
- Die Prüfung fährt jeden Bewegungsbereich ab und meldet, wo ein Teil anstößt. Was schon in der Ruhelage berührt (Scharnier, Lager), zählt nicht. Ein Anstoßen ist ein Konstruktionsfehler: Spalt vergrößern, Bereich begrenzen oder Ausschnitt vorsehen – nicht den Bereich kleinrechnen, nur damit die Prüfung schweigt.

#### Gekoppelte Bewegungen (Motor, Getriebe, Gestänge)

Was sich zwangsweise mitbewegt (Kurbelwelle → Kolben und Pleuel → Nockenwelle → Ventile, Motor → Getriebe → Propeller, Servo → Gestänge → Ruder), bekommt \`bewegung\` plus \`kopplung\` an sein antreibendes Teil. Nur der Antrieb (das Teil ohne \`kopplung\`) hat eine eigene Stellung; alles andere folgt ihm. Alle Lagen gelten für Stellung 0 des Antriebs, so wie modelliert.

\`\`\`json
"bewegung": { "art": "drehen", "achse": [0, 0, 1], "punkt": [0, 60, 0], "name": "Kurbelwelle", "zyklus": 720, "mindestspalt": 0.5 }
"bewegung": { "art": "schieben", "achse": [0, 1, 0], "kopplung": { "an": "kw-welle", "art": "kurbeltrieb", "rolle": "kolben", "zapfen": [0, 75, 0], "bolzen": [0, 130, 0] } }
"bewegung": { "art": "drehen", "achse": [0, 0, 1], "punkt": [0, 160, 0], "kopplung": { "an": "kw-welle", "art": "uebersetzung", "faktor": 0.5 } }
"bewegung": { "art": "schieben", "achse": [0, -1, 0], "kopplung": { "an": "nockenwelle", "art": "nocken", "hub": 6, "offen": [170, 300] } }
\`\`\`

- \`uebersetzung\`: Stellung = \`faktor\` × Antrieb + \`versatz\` (Zahnräder, Riemen; negativ = Gegenlauf; drehen → schieben = mm je Grad, Zahnstange).
- \`kurbeltrieb\`: \`rolle\` \`kolben\` (schiebt entlang \`zylinder\`, ohne Angabe von der Kurbelachse zum Bolzen) oder \`pleuel\`; \`zapfen\` = Mitte Kurbelzapfen, \`bolzen\` = Mitte Kolbenbolzen, beide bei Antrieb 0. Pleuellänge = deren Abstand, Hub = 2 × Kurbelradius.
- \`nocken\`: hebt um \`hub\` (mm bzw. Grad), solange der Antrieb zwischen \`offen[0]\` und \`offen[1]\` Grad steht (weich, Kosinus). Beim Viertakter hängt der Nocken an der Nockenwelle (Faktor 0,5), die Winkel gelten für die Nockenwelle.
- \`tabelle\`: \`punkte\` [[Antrieb, Stellung], …], dazwischen gerade (Servo → Klappe, Gestänge mit ungleichem Weg).
- Am Antrieb: \`zyklus\` = ein voller Arbeitsablauf in Grad (Viertakter 720; ohne Angabe aus den Übersetzungen), \`mindestspalt\` in mm (Standard 0,5).
- Die Ablaufprüfung fährt den ganzen Zyklus ab (6°-Schritte, um Treffer fein nachgeprüft) und meldet: Teil stößt an (mit Winkel), Spalt kleiner als \`mindestspalt\`, Kurbeltrieb klemmt (Pleuel zu kurz). Teile, die sich in Ruhelage berühren, gelten als Partner (Lager, Zahneingriff); was in Ruhelage enger als der Mindestspalt sitzt, wird nur auf Durchdringung geprüft. Ein Befund ist ein Konstruktionsfehler: Steuerzeiten, Hub, Freigang (Ventiltaschen) oder Spiel ändern, nicht die Kopplung verbiegen.
- Im Board dreht der Nutzer jede Achse an einem Knopf; gekoppelte Teile laufen mit, \`Entkoppeln\` bewegt ein Teil allein. Das ist nur Ansicht, in die Datei kommt nichts davon.

### Tasten und Abläufe (Mechanik)

- Taste = Bauteil mit \`bewegung.art: "schieben"\` und \`funktion: "bedienung"\`, ohne Kopplung. Im Board hält der Nutzer sie im Modell gedrückt: sie fährt auf \`bereich[1]\`, Loslassen federt zurück; gekoppelte Teile und \`mit\` laufen mit.
- Zu jedem Teil, das an einer Taste hängt (Kopplung), gehört eine Rückstellfeder in derselben Baugruppe (\`funktion: "bedienung"\`, Form \`torus\` oder Name mit „Feder“). Jedes bewegte Teil braucht in Ruhelage Berührung (≤ 1 mm) mit einem Lager oder einer Führung, die nicht mitläuft.
- \`ablaeufe\` (oberste Ebene): \`[{ "id", "name", "schritte": [{ "bewegung": "<Bauteil-ID oder Bewegungsname>", "ziel": 8, "dauer": 0.4, "halten": true, "text": "Taste drücken" }] }]\`. Schritte laufen nacheinander. Eine Taste ohne \`halten\` federt nach ihrem Schritt zurück; mit \`halten\` bleibt sie gedrückt, bis ein späterer Schritt sie auf 0 setzt.
- Fügebewegung als Schritt: \`{ "verbindung": "<Verbindungs-ID>", "ziel": 20 }\` bewegt das Teil „von“ (mit allem, was daran gefügt ist) um \`ziel\` mm gegen die Fügerichtung, also heraus. Andere Richtung mit \`richtung\` (z. B. erst 20 mm nach vorn, dann \`"richtung": [0, -1, 0], "ziel": 15\` nach unten). Teile, die nicht über Verbindungen daran hängen (z. B. die Raste am Ausleger), mit \`"teile": ["<Baugruppe>"]\` mitnehmen.
- \`erwartet: "gesperrt"\` bzw. \`"frei"\` an einem Fügeschritt: Die Prüfung („Mechanik“) fährt ihn ab und meldet, ob er anstößt. So wird eine Raste geprüft: ein Ablauf ohne Taste (\`gesperrt\`), einer mit gehaltener Taste (\`frei\`). Ein gesperrter Schritt fährt in der Wiedergabe nur bis zum Anschlag.
- Ganze Abläufe prüft das Board auf Anstoßen und Spalt (0,5 mm). Teile, die schon am Anfang eines Schritts ineinanderstecken (Passung), zählen nicht.

### Fahrzeug und Startcheck (Simulator)

Das Board prüft auf der Seite „Prüfung“ im „Startcheck“, ob ein Fahrzeug überhaupt fliegen, fahren oder schwimmen kann (bei \`profil: "fluggeraet"\` oder mit Feld \`fahrzeug\`). Es erkennt Bausteine selbst. Damit das klappt:
- **Tragflächen:** Form \`fluegel\` ohne Blätter. Die größte ist der Hauptflügel, senkrechte sind Seitenleitwerke.
- **Propeller und Rotoren:** \`fluegel\` mit \`blaetter\`. Drehachse senkrecht = Hub, sonst Vortrieb. Den Propeller mit \`kopplung\` an die Motorwelle hängen, dann ist der Motor eindeutig.
- **Steuerflächen:** \`bewegung.art: "schwenken"\` mit sprechendem Namen (Querruder, Höhenruder, Seitenruder, Landeklappe, Elevon, V-Leitwerk). Jede Steuerfläche mit \`kopplung\` an ihren Servo hängen. Der Servo ist ein Bauteil mit eigener Bewegung und steht im Schaltplan als \`art: "servo"\` mit \`teil\` und \`drehmoment\` (Ncm).
- **Fahrwerk:** Name mit Fahrwerk, Rad, Bein oder Kufe. Einziehbar = mit \`bewegung\` und Kopplung an einen Servo oder Motor.
- **Rumpf:** die größte Hülle.
- **Motoren** im Schaltplan mit \`teil\` und \`leistung\` (W), damit der Schub geschätzt werden kann.

Feld \`fahrzeug\` (oberste Ebene, freiwillig): \`{ "art": "flugzeug" | "senkrechtstarter" | "multikopter" | "auto" | "boot" | "uboot", "vmax": 30, "bausteine": [{ "teil": "<ID, Name oder Baugruppe>", "art": "tragflaeche" | "steuerflaeche" | "propeller" | "triebwerk" | "rumpf" | "fahrwerk" | "abwurf" | "keiner", "rolle": "quer", "schub": 25 }] }\`.
- \`art\` nur eintragen, wenn die Erkennung falsch liegt. \`vmax\` in m/s, daraus wird die Ruderlast gerechnet.
- \`bausteine\` korrigiert die Erkennung: \`"keiner"\` nimmt ein Teil heraus, \`schub\` in N am Propeller ersetzt die Schätzung. Der Nutzer legt dieselben Einträge im Board fest („Bitte kurz bestätigen“); seine Einträge nicht überschreiben.
- Ein Ruder gehört zu der Fläche, an der es sitzt, und trägt mit ihr. Es muss deshalb wirklich an der Hinterkante der Fläche liegen; ein Teil, das nur so heißt, wirkt nicht.
- Antriebe: Elektromotor über \`leistung\` im Schaltplan, Verbrennungsmotor über \`verbrenner\` (\`leistung\`) am Motor, Strahltriebwerk über \`turbine: { "schub": N, "verbrauch": g/min, "kraftstoff": … }\` am Triebwerk. Nur Werte aus dem Datenblatt; ohne Schub rechnet „Realistisch“ keinen Antrieb.
- Ein Verbrennungsmotor braucht ein Servo an der Drosselklappe oder ein Motorsteuergerät (ECU) im Schaltplan, verbunden mit der Flugsteuerung, sonst lässt sich das Gas nicht verstellen.
- Auto, Boot und U-Boot haben noch keine eigenen Bausteine (folgen in späteren Stufen).

**Probeflug:** Aus dem Startcheck startet der Nutzer den Probeflug (bisher Flugzeuge mit festen Flächen). Das Board rechnet die Flugphysik aus dem Modell: Masse, Schwerpunkt und Trägheit aus den Gewichten der Bauteile, Auftrieb aus den Tragflächen, Ruderwirkung aus Lage und Größe der Steuerflächen, Schub aus \`leistung\` des Motors und dem Propellerdurchmesser, Energie aus \`kapazitaet\` und \`zellen\` des Akkus, Aufstandspunkte aus dem Fahrwerk. Damit der Flug stimmt: jedes Bauteil mit \`gewicht\`, Ruder als eigene Teile an der Hinterkante ihrer Fläche, Räder als unterste Teile der Fahrwerks-Baugruppe. Welt, Flugzeug und Flugsoftware sind getrennt: Die Flugsoftware läuft nur, wenn eine Flugsteuerung im Schaltplan steht, und sieht nur ihre Sensoren (GPS nur mit GPS-Bauteil; Fahrt nur mit Staurohr, Name mit „Staurohr“ oder „Pitot“; Tastatur nur mit Telemetrie oder Empfänger). Ein Ruder bewegt sich nur, wenn sein Servo Strom hat und ein Signal-Netz von der Flugsteuerung bekommt; ein zu schwacher Servo gibt bei hohem Tempo nach. \`fahrzeug.faehigkeiten\` (Liste aus \`hand\`, \`autonom\`, \`abwurf\`, \`suche\`) sagt, was das Fahrzeug können soll; das Feld nur eintragen, wenn der Inhaber es so entschieden hat, sonst schlägt das Board selbst vor und er bestätigt im Startcheck. Für „abwurf“ braucht das Modell ein bewegliches Teil mit „Abwurf“, „Auslösung“ oder „Klinke“ im Namen, das an einen Servo gekoppelt ist, und die abfallenden Teile mit „Last“, „Nutzlast“, „Fracht“ oder „Paket“ im Namen und mit Gewicht.

**Wetter im Probeflug:** Der Probeflug rechnet mit Lufttemperatur, Regen, Eis und Tageszeit. Kameras für sichtbares Licht brauchen dafür im Feld \`kamera\` die \`mindestlicht\` (Mindestbeleuchtung in Lux aus dem Datenblatt); fehlt sie, gilt 0,5 Lux als Standardwert, und nachts bleibt das Bild schwarz. Ein Staurohr friert bei Eisansatz zu und zeigt dann keine Fahrt mehr, außer es ist beheizt: Dann muss „beheizt“ oder „Heizung“ im Namen oder in der Artikelbezeichnung des Schaltplan-Bauteils stehen. Der Akku gilt als ungeheizt.\n\n**Kameras, Funk und KI-Rechner im Probeflug:** Der Probeflug zeigt nie ein erfundenes Bild, sondern das, was die eingebaute Kamera liefern kann und was davon über Funk am Boden ankommt. Darum gehören zu jeder Kamera die Daten aus ihrem Datenblatt, am Schaltplan-Bauteil der Kamera (\`art: "kamera"\`, \`teil\` = ihr 3D-Bauteil) im Feld \`kamera\`: \`art\` (\`sichtbar\` oder \`waerme\`), \`aufloesung\` [breit, hoch] in Bildpunkten, \`bildrate\`, \`bildwinkel\` waagerecht in Grad (oder \`brennweite\` in mm und \`pixel\` in µm), bei Wärmebild \`netd\` in mK und \`bereich\` [min, max] in °C, dazu der Einbau: \`achse\` (Blickachse in den Achsen des Kamera-Bauteils vor seiner Drehung, z. B. [0, -1, 0] für nach unten) und \`oben\` (was im Bild oben ist). Nur Werte aus dem Datenblatt eintragen, nichts schätzen; was fehlt, ersetzt das Board durch Standardwerte und schreibt „Standardwerte“ dazu. Aufgenommen wird an der Stirnfläche des Kamera-Bauteils in Blickrichtung, durch das Modell hindurch, wie es gebaut ist: Sitzt die Kamera hinter einer Wand, braucht die Wand einen Ausschnitt (\`bohrungen\`), sonst zeigt das Bild die Wand; ein zu kleiner Ausschnitt schattet den Rand ab. Vor einer Wärmebildkamera lässt nur ein Fenster aus Germanium, Zinkselenid oder Zinksulfid (im Namen oder \`material\`) die Wärmestrahlung durch, Glas und Kunststoff nicht. Ein Bild gibt es nur, wenn die Kamera Strom hat und ihr Signal entweder direkt an einem \`videosender\` hängt oder an einem Rechner, der selbst einen Sender hat (Videosender, Telemetrie, LTE-Modem). Sender bekommen ihre Datenblattwerte im Feld \`funk\`: \`art\` (\`analog\`, \`digital\`, \`telemetrie\`, \`mobilfunk\`, \`satellit\`), \`reichweite\` in m, \`datenrate\` in Mbit/s (Senderichtung), \`laufzeit\` in ms, bei Satellit \`sichtwinkel\` (voller Öffnungswinkel der Antenne in Grad; sie schaut am Fahrzeug nach oben). Wohin eine Strecke führt, folgt aus der Art: Videosender und Telemetrie zur Fernsteuerung am Boden, Mobilfunk und Satellit zum Server. Daten (Lage, Funde) gehen nur über Sender, die an der Flugsteuerung oder an einem Rechner hängen; mit Datenleitung zwischen KI-Rechner und Flugsteuerung nutzt jeder auch die Sender des anderen. Hat ein Rechner mehrere Sender zum selben Ziel (Mobilfunk und Satellit), weicht die Software aus, wenn einer ausfällt. Einblendungen im Kamerabild (Höhe, Tempo, Akku, Rahmen um Funde) sind nur möglich, wenn das Bild durch einen Rechner läuft; eine Kamera direkt am Videosender bleibt ohne. Der KI-Rechner ist ein eigenes Schaltplan-Bauteil (Name mit „KI“, „Jetson“, „Raspberry“, „Bordrechner“ …); für die Fähigkeit \`suche\` (Gebiet nach Wärmequellen absuchen) braucht er Strom, eine Wärmebildkamera nach unten an einem seiner Anschlüsse und eine Datenleitung zur Flugsteuerung.

**Multikopter und Senkrechtstarter im Probeflug:** Ein Senkrechtstarter braucht Hubrotoren, eine Tragfläche und einen Vortriebspropeller (waagerechte Achse); Kipprotoren rechnet der Simulator nicht. Rotoren sind Propeller mit senkrechter Achse (mindestens drei). Den Drehsinn im Namen des Propellers angeben („CW“ oder „CCW“, auch „rechtsdrehend“/„linksdrehend“); fehlt er, nimmt der Simulator reihum abwechselnd an und sagt das dazu. Landebeine und Kufen so benennen („Landebein“, „Kufe“, „Landegestell“), dann stehen sie fest; alles andere am Fahrwerk gilt als Rad.

### Elektronik (Schaltplan)

Der Nutzer hat keine Elektronik-Vorkenntnisse: alles in einfachen Worten erklären, Fachbegriffe beim ersten Mal kurz übersetzen. Du entwirfst, die Prüfung im Board kontrolliert. Die Elektronik steht im Feld \`elektronik\` der projekt.json:

\`\`\`json
"elektronik": {
  "bauteile": [
    { "id": "akku", "name": "LiPo 6S 10000 mAh", "art": "akku", "teil": "akku", "kapazitaet": 10000, "zellen": 6, "herkunft": "kauf",
      "pins": [ { "id": "+", "art": "quelle", "spannung": [19.8, 25.2], "strom": 250 }, { "id": "-", "art": "masse" } ] },
    { "id": "gps", "name": "GPS M10", "art": "gps", "hersteller": "…", "artikel": "…", "datenblatt": "https://…",
      "pins": [ { "id": "VCC", "art": "versorgung", "spannung": [4.5, 5.5], "strom": 0.05 }, { "id": "GND", "art": "masse" },
                { "id": "TX", "art": "ausgang", "protokoll": "uart-tx", "pegel": 3.3 }, { "id": "RX", "art": "eingang", "protokoll": "uart-rx", "pegel": 3.3, "tolerant": 3.6 } ] }
  ],
  "netze": [ { "id": "GPS_RX", "name": "GPS → Flugsteuerung", "pins": ["gps:TX", "fc:RX1"], "leitungen": ["L12"] } ]
}
\`\`\`

- Pin-Arten: \`quelle\` (gibt Spannung ab: Akku +, 5-V-Ausgang eines Reglers; \`spannung\` und höchster \`strom\`), \`versorgung\` (braucht Spannung; erlaubter Bereich [min, max] und Bedarf \`strom\`, Spitze \`stromSpitze\`), \`masse\`, \`ausgang\`/\`eingang\`/\`beides\` (Signale mit \`protokoll\`, Logikpegel \`pegel\`, höchste Eingangsspannung \`tolerant\`), \`last\` (Motorphasen u. Ä.). \`frei: true\` für absichtlich offene Anschlüsse.
- Protokolle: pwm, dshot, uart-tx, uart-rx, i2c-sda, i2c-scl, spi-sck/mosi/miso/cs, can-h, can-l, usb-dp, usb-dm, analog, digital, video, phase.
- Werte aus dem Datenblatt nehmen (Link in \`datenblatt\`), nie raten; Unsicheres in \`notiz\` vermerken. Pin-Namen wie auf dem Bauteil aufgedruckt.
- Ein Netz ist alles, was elektrisch verbunden ist. Ein Anschluss steht in genau einem Netz. TX gehört an RX, SDA an SDA. Jedes Bauteil braucht Masse.
- Regler (Bauteil mit \`versorgung\` und \`quelle\`, z. B. Flugsteuerung mit 5-V-Ausgang): Was am Ausgang hängt, rechnet das Board mit 85 % Wirkungsgrad auf den Eingang um.
- \`teil\` verknüpft mit dem 3D-Modell; Kabel im Modell (\`leitungen\`, \`von\`/\`an\` als „Teil:Pin“) im Netz unter \`leitungen\` eintragen. \`querschnitt\` an der Leitung passend zum Strom wählen (höchstens etwa 15 A/mm² bei Silikonlitze).
- Die Prüfung meldet: offene Anschlüsse, Kurzschluss Plus/Masse, Verbraucher ohne Quelle, zu hohe oder zu niedrige Spannung, Überlast, Ausgänge gegeneinander, TX an TX, falsche Protokolle, 5-V-Signal an 3,3-V-Eingang, fehlende gemeinsame Masse, Kabel ohne Netz, zu dünne Kabel. Danach die Befunde im Reiter „Elektronik“ bzw. auf der Seite „Prüfung“ lesen und beheben – nicht die Werte schönrechnen.
- Erst mit Kaufmodulen (\`herkunft: "kauf"\`) beginnen. Eigene Platinen (\`herkunft: "platine"\`, einzelne Chips) erst, wenn der Nutzer das will; der Weg dahin (KiCad, Leiterbahnen, Fertigungsdaten) folgt in einer späteren Stufe.

### Eigene Software für den Probeflug (software)

Programme für die Rechner an Bord liegen im Projektordner unter \`software/\` (Python) und stehen oben in der projekt.json im Feld \`software\`. Im Probeflug wählt der Nutzer je Rechner, was läuft; das Board startet das Programm dann auf seinem Rechner und spricht es unter \`http://localhost:<port><pfad>\` an.

\`{"id": "erkennung1", "name": "Personenerkennung", "aufgabe": "erkennung", "datei": "software/erkennung.py", "port": 8765}\`

- \`aufgabe\`: \`erkennung\` (bekommt jedes Bild des KI-Rechners per POST auf \`/erkennen\`, antwortet mit Treffern) \`weltdaten\` (bekommt Einsatzmeldung und Wettervorhersage per POST auf \`/welt\`) oder \`flugsteuerung\` (eigene Flugsoftware: bekommt 100-mal je Flugsekunde Sensorwerte, Fernsteuerung und Auftrag auf \`/flug\`, per WebSocket oder POST, und gibt die Stellung jedes Ausgangs zurück; Vorlage \`werkzeuge/flugsoftware/beispiel_flugsoftware.py\`). Aufbau der Daten: Beispiele unter \`<Reeder Hardware GmbH>\\werkzeuge\\erkennung\` und \`werkzeuge\\weltdaten\`.
- Das Programm bekommt den Port als erstes Argument, lauscht nur auf 127.0.0.1 und läuft, bis es beendet wird. Jeder Eintrag braucht einen eigenen Port (1024 bis 65535).

### Eigene Platine (elektronik.platinen)

Eine eigene Platine ist im Übersichtsplan ein Bauteil mit \`"herkunft": "platine"\`; ihre Bestückung steht in \`elektronik.platinen\`. Du entwirfst sie (Bauteile, Werte, Lage), das Werkzeug macht daraus mit KiCad und Freerouting die echte Platine, prüft sie und schreibt die Fertigungsdateien.

\`{"id": "pdb", "name": "Verteilerplatine", "bauteil": "pdb", "anschluesse": {"BAT+": "J1:1", "BAT-": "J1:2"}, "umriss": {"breite": 70, "hoehe": 57, "radius": 3}, "loecher": [{"position": [3.5, 3.5], "durchmesser": 3.2}], "lagen": 2, "kupfer": 70, "erwaermung": 20, "netze": [{"name": "VBAT", "strom": 45, "spannung": 25.2, "flaeche": {"punkte": [[21, 45], [69, 45], [69, 56], [21, 56]]}}, {"name": "GND", "flaeche": true}, {"name": "5V", "strom": 3}], "bauteile": [{"ref": "U2", "wert": "LMR33630ADDA", "footprint": "Package_SO:TI_SO-PowerPAD-8", "position": [12, 18], "rotation": 0, "pins": {"1": "GND", "2": "VBAT", "8": "SW5", "9": "GND"}, "hersteller": "Texas Instruments", "artikel": "LMR33630ADDAR", "lcsc": "C…", "aufgabe": "Spannungsregler 5 V"}], "einbau": {"position": [0, 245, 555], "rotation": [0, 0, 0], "ebene": "struktur", "modul": "rumpf"}}\`

Regeln:
- Koordinaten in mm, Ursprung links unten an der Platine, x nach rechts, y nach oben; \`position\` ist der Ursprung des Gehäuses (bei Steckerleisten Pin 1, sonst meist die Mitte), \`rotation\` in Grad gegen den Uhrzeigersinn.
- \`footprint\` nur aus der KiCad-Standardbibliothek ("Bibliothek:Name", z. B. \`Resistor_SMD:R_0603_1608Metric\`). Bibliothek auf diesem Rechner: \`%LOCALAPPDATA%\\Programs\\KiCad\\10.0\\share\\kicad\\footprints\`. Pad-Nummern und Maße vorher nachsehen (Python von KiCad, \`pcbnew.FootprintLoad\`), nicht raten.
- Pinbelegung und Beschaltung (Kondensatoren, Spannungsteiler, Spule) immer aus dem Datenblatt des Herstellers, mit Quelle in \`datenblatt\`; Werte aus Anwendungsbeispielen übernehmen und in \`aufgabe\` kurz begründen. \`lcsc\` nur mit echter Bestellnummer, sonst weglassen.
- \`pins\` ordnet jede Pad-Nummer einem Netznamen zu; ungenutzte Pads weglassen. \`anschluesse\` verbindet jeden Anschluss des Übersichts-Bauteils mit einem Pad ("Ref:Pad").
- Ströme über etwa 5 A nicht als Leiterbahn, sondern als Kupferfläche (\`netze[].flaeche\` mit Bereich); Masse als ganze Fläche (\`"flaeche": true\`). Das Werkzeug rechnet die nötige Breite (IPC-2221) und warnt, wenn der Bereich zu schmal ist.
- Bauteile mit Abstand setzen (Sperrflächen dürfen sich nicht überlappen), zusammengehörige Teile nah beieinander (Regler, Eingangs-/Ausgangskondensatoren, Spule), Stecker an den Rand.
- \`einbau\`: Lage der Platinenmitte im 3D-Modell (mm), Platine in der x/z-Ebene, Bauteile nach +y; dann erscheint sie als Teil \`platine_<id>\` im Modell (nicht selbst in \`bauteile\` eintragen). Im Übersichtsplan \`"teil": "platine_<id>"\` setzen.
- Durchleitung im Übersichtsplan: ein Ausgang, der den Strom eines Eingangs nur weiterreicht (Akku → Motorregler), bekommt \`"durch": "<Eingang>"\` statt einer eigenen Spannung.
- Erzeugen und prüfen (dauert etwa 10–30 s): im Projektordner \`& "$env:LOCALAPPDATA\\Programs\\KiCad\\10.0\\bin\\python.exe" "<Reeder Hardware GmbH>\\werkzeuge\\platine\\platine.py" . <id>\` (der Pfad zu Reeder Hardware GmbH ist der Ordner über \`Projekte\`). Das Werkzeug schreibt \`ergebnis\` (Bahnen, Befunde der KiCad-Prüfung, offene Verbindungen) und die Dateien unter \`dateien/platinen/<id>/\` (Gerber-ZIP, Stückliste und Bestückungsplan für JLCPCB, KiCad-Platine, 3D-Modell). \`ergebnis\` nie von Hand schreiben.
- Dichte Platinen (Prozessor im 0,5-mm-Raster): \`"lagen": 4\`, Masse und 3,3 V als ganze Innenlagen (\`{"name": "GND", "flaeche": {"lagen": ["innen1"]}}\`, \`{"name": "3V3", "flaeche": {"lagen": ["innen2"]}}\`), feinere Standardregeln \`"regeln": {"breite": 0.2, "abstand": 0.15, "via": 0.5, "bohr": 0.25}\`. Entkopplungskondensatoren dürfen auf die Unterseite (\`"seite": "unten"\`, Koordinaten wie von oben gesehen). Berührt der Bestückungsdruck eines Bibliotheks-Footprints seine eigenen Pads, \`"druck": false\` am Bauteil.
- Ersetzt die Platine ein vorhandenes Teil im Modell (Platzhalter, Kaufteil), \`einbau.ersetzt\` auf dessen Kennung setzen und im Übersichtsplan \`"teil"\` auf dieselbe Kennung: Die Platine übernimmt Kennung, Gruppe und Etikett, Stückliste, Bauanleitung und Kabel bleiben gültig, das Original bleibt in der Datei. Passt sie nicht in den alten Halter, den Halter anpassen.
- Firmware für eine eigene Flugsteuerung (ArduPilot): \`"firmware": {"art": "ardupilot", "board": "Name", "prozessor": "U1", "symbol": "MCU_ST_STM32H7:STM32H743VITx", "hwdef": [Zeilen von hwdef.dat], "bootloader": [Zeilen von hwdef-bl.dat], "lies": "Bauanleitung als Markdown"}\`. Das Werkzeug prüft jede Pinzeile (\`PA5 SPI1_SCK SPI1\`): Gibt es den Pin, ist er auf der Platine verdrahtet, kann er die Funktion laut KiCad-Bibliothek; dann ZIP unter \`dateien/platinen/<id>/\`. Pinbelegung an einer bewährten ArduPilot-Boardbeschreibung ausrichten, Sonderfunktionen jedes Pins vorher in der Symbolbibliothek nachsehen (\`share/kicad/symbols\`, Feld \`alternate\`). Kennung (APJ_BOARD_ID), Sensorlage (ROTATION) und Kalibrierwerte als offen kennzeichnen, bis sie am echten Aufbau geprüft sind.
- Danach \`ergebnis.befunde\` und \`ergebnis.offen\` lesen, Fehler beheben (Bauteile verschieben, Platine vergrößern, Fläche verbreitern) und neu erzeugen, bis die Prüfung fehlerfrei ist. Dem Nutzer die Befunde in einfachen Worten erklären.

### Aerodynamik besprechen

Klickt der Nutzer im Reiter „Aerodynamik“ auf „Mit Claude besprechen“, steht das Ergebnis des 3D-Windkanals im Feld \`aerodynamik\` der projekt.json (Einstellungen mit Windrichtung, Gitter, cW/cA/cS mit Bezugsfläche, Druckbeiwert cp je Bauteil, Werte der Tragflächen) und Bilder des Wirbelfilms in \`dateien/\` („Aerodynamik Wirbelfilm …“, hell = starke Wirbel, grau = Modell, Strömung von links nach rechts; Draufsicht: oben = rechte Seite des Modells). Das Feld schreibt nur das Board; nicht von Hand ändern.

- cp: positiv = Staudruck (Luft prallt auf), negativ = Sog. Stark negatives cp hinten (\`cpHinten\`) heißt Ablösung und Druckwiderstand.
- Die Reynoldszahl im Gitter ist weit kleiner als in echt; Beiwerte sind Vergleichswerte zwischen Varianten, keine absoluten Zahlen. Das ehrlich sagen.
- Erst erklären, dann zwei bis vier konkrete Verbesserungen mit geschätzter Wirkung vorschlagen; das Modell erst nach Zustimmung ändern. Danach rechnet der Nutzer im Board neu.

### Befestigung im Detail: Schrauben, Bohrungen, Gewinde

Jede lösbare oder tragende Verbindung wird so beschrieben, dass man sie ohne Rückfrage bauen kann: welche Schraube, welches Gewinde, welche Bohrung in welchem Teil, welches Zwischenteil, welches Moment. „An den Rumpf geschraubt“ im Text reicht nicht – das Board meldet das als „Verschraubungen nur im Text beschrieben“.

- **Normteile als eigene Bauteile** (Form \`schraube\`, \`mutter\`, \`scheibe\`), je Stück ein Bauteil, gleiche Teile in einer \`gruppe\` (z. B. „Kufenschrauben“). Felder: \`norm\`, \`gewinde\` („M2“ bis „M12“), \`festigkeit\` (z. B. „A2-70“, „8.8“), bei Schrauben \`masse.laenge\` (Nennlänge nach Norm, bei Senkkopf mit Kopf). Die Maße von Kopf, Mutter und Scheibe kommen aus der Norm.
  - Schrauben: \`ISO 4762\` (Zylinderkopf Innensechskant), \`ISO 7380\` (Linsenkopf), \`ISO 10642\` (Senkkopf), \`ISO 4017\` (Sechskant). Muttern: \`ISO 4032\`, \`ISO 10511\` (Stoppmutter). Scheiben: \`ISO 7089\`.
  - Lage: \`position\` ist bei der Schraube die Auflage des Kopfs (bei Senkkopf die Kopfoberseite), Mutter und Scheibe sitzen mittig auf \`position\`. Ohne \`rotation\` zeigt der Schaft nach −y (Kopf oben). Drehungen: \`[180, 0, 0]\` Schaft nach +y, \`[0, 0, 90]\` nach +x, \`[0, 0, -90]\` nach −x, \`[-90, 0, 0]\` nach +z, \`[90, 0, 0]\` nach −z. Für schräge Flächen dieselbe Drehung wie das Teil, an dem die Schraube anliegt.
  \`{"id": "kufenschraube_1", "gruppe": "Kufenschrauben", "form": "schraube", "norm": "ISO 7380", "gewinde": "M4", "festigkeit": "A2-70", "masse": {"laenge": 16}, "position": [8, 231.4, 612], "rotation": [-5, 0, 0], "fertigung": "kaufteil"}\`
- **Bohrungen am Teil** (\`bohrungen\`), werden im Modell echt ausgeschnitten: \`[{art, position, richtung, durchmesser?, gewinde?, tiefe?, senkung?, weitere?, verbindung, vorhanden?, notiz?}]\`. Koordinaten in Weltkoordinaten wie \`position\` der Teile; \`position\` liegt auf der Eintrittsfläche, \`richtung\` zeigt ins Material. \`art\`: \`durchgang\` (ohne \`durchmesser\` Durchgangsbohrung mittel nach ISO 273, mit \`gewinde\` angeben, z. B. M4 → Ø 4,5), \`gewinde\` (Kernloch und Gewinde, \`tiefe\` = nutzbare Gewindetiefe), \`senkung\` (\`senkung\` = Durchmesser oben, 90°), \`sackloch\`, \`passung\` (H7). \`tiefe\` bei \`durchgang\` begrenzt den Schnitt (z. B. nur die Bodenschale, nicht den ganzen Rumpf). \`weitere\`: weitere Stellen mit denselben Angaben (Bohrbild). \`verbindung\`: ID der Verbindung. \`vorhanden: true\` für Bohrungen ab Werk (Gewinde im Motor) – kein Arbeitsgang.
  \`"bohrungen": [{"art": "durchgang", "gewinde": "M3", "durchmesser": 3.2, "position": [19, 294, 683.5], "richtung": [0, 0, 1], "weitere": [[-19, 294, 683.5], [0, 313, 683.5], [0, 275, 683.5]], "verbindung": "V2"}]\`
  **Eckige Öffnungen** nie als Kette sich überlappender Kreise eintragen (das gibt wellige Ränder), sondern als eigene Art in \`bohrungen\`: \`"art": "ausschnitt"\` mit \`umriss\` (Punkte \`[u, v]\` oder \`[u, v, eckradius]\` wie bei \`extrusion\`, in der Ebene senkrecht zu \`richtung\` um \`position\`), \`"art": "langloch"\` mit \`breite\` und \`laenge\` (über die Rundungen gemessen) und \`"art": "rechteck"\` mit \`breite\`, \`laenge\`, \`eckradius\`. Achsen: \`quer\` (Weltkoordinaten) gibt die Richtung von u vor, v = \`richtung\` × \`quer\`; bei Langloch und Rechteck liegt \`laenge\` entlang \`quer\`. Ohne \`quer\` gilt Welt-x, und wenn \`richtung\` selbst entlang x zeigt, Welt-z. Beispiel: \`richtung\` [0, -1, 0] (von oben ins Teil) und \`quer\` [1, 0, 0] ergeben v = +z. \`tiefe\`, \`weitere\`, \`verbindung\`, \`notiz\` gelten wie bei Bohrungen (ohne \`tiefe\` ganz durch). Ein Umriss darf sich nicht selbst überschneiden. Ausschnitte zählen nicht als Schraubenbohrung; in der Bauanleitung steht „nach Lehre fräsen“. Ragt ein Ausschnitt über den Rand des Teils, ist es eine Kerbe.
  \`"bohrungen": [{"art": "ausschnitt", "position": [0, 670, 65.5], "richtung": [0, -1, 0], "quer": [1, 0, 0], "tiefe": 34, "umriss": [[-114.5, -240.5, 8], [114.5, -240.5, 8], [114.5, 240.5, 8], [-114.5, 240.5, 8]], "notiz": "Dachausschnitt"}, {"art": "langloch", "position": [130, 550, 0], "richtung": [-1, 0, 0], "quer": [0, 0, 1], "breite": 12, "laenge": 40}, {"art": "rechteck", "position": [0, 420, 100], "richtung": [0, 1, 0], "quer": [0, 0, 1], "breite": 30, "laenge": 80, "eckradius": 4}]\`
- **Trennfugen an Formteilen** (\`teilung\` am Bauteil): für Teile, die in Hälften gebaut und fest verklebt werden (Rumpf links/rechts). Das Teil bleibt ein Bauteil, Gewicht und Schwerpunkt bleiben am ganzen Teil. \`"teilung": [{"ebene": "x", "wert": 0, "art": "klebefuge", "namen": ["Rumpfhalbschale rechts", "Rumpfhalbschale links"]}]\` – \`ebene\` ist die Weltachse, auf der die Trennebene senkrecht steht, \`wert\` ihre Lage in mm. \`namen\`: zuerst die Hälfte mit den kleineren Werten entlang dieser Achse, dann die mit den größeren (zeigt die Nase nach +z, ist +x in Flugrichtung links). Das Modell zeigt eine feine Fugenlinie, in der Explosionsansicht fahren die Hälften auseinander, und „Bau & Montage“ gibt je Hälfte eine eigene STL-Datei mit ihrem Namen aus.
- **Vollständige Schraubverbindung** in \`verbindungen\`: zusätzlich \`elemente\` (Gruppen oder IDs der Schrauben, Muttern, Scheiben), \`zusatzteile\` (Verstärkungsplatte, Adapter, Distanzhülse), \`anzugsmoment\` in Nm, \`sicherung\` (z. B. „Loctite 243“, „Stoppmutter ISO 10511“), \`last\` (welche Kraft, kurz nachgerechnet). Jede Schraube braucht in jedem Teil, durch das sie geht, eine Bohrung auf ihrer Achse, und am Ende ein Gewinde, einen Gewindeeinsatz oder eine Mutter.
  \`{"id": "V23", "art": "schraube", "von": "Landekufe", "an": "rumpf", "position": [0, 222, 600], "richtung": [0, 1, 0], "weg": 20, "elemente": ["Kufenschrauben"], "zusatzteile": ["doppler"], "anzugsmoment": 2, "sicherung": "Stoppmutter ISO 10511", "last": "Landestoß ca. 115 N je Kufe; kritisch ist die Lochleibung im GFK"}\`
- **Regeln, die das Board prüft**: Schraube durch ein Teil ohne Bohrung (Fehler), Bohrung kleiner als die Schraube oder falsches Gewinde (Fehler), Einschraubtiefe in Stahl mindestens 1 × d, in Aluminium 1,5 × d, in Kunststoff 2 × d (sonst Gewindeeinsatz), mindestens ein Gewindegang Überstand hinter der Mutter, Randabstand der Bohrung mindestens 1,5 × Ø, Schraubverbindung ohne Schrauben oder ohne Moment, Normteil ohne Stücklistenposition.
- **Konstruieren, was fehlt.** Reicht das vorhandene Material nicht, ein Teil entwerfen und modellieren: Verstärkungsplatte (Doppler) innen gegen dünne Schalen, Adapterplatte zwischen zwei Bohrbildern, Winkel, Distanzhülse, Gewindeeinsatz in Druckteilen. In dünnen Verbundschalen nie direkt in die Schale schrauben, sondern durch Schale und Verstärkungsplatte mit Scheibe und Stoppmutter, Moment niedrig halten.
- **Stückliste**: Normteile als eigene Positionen mit vollständiger Bezeichnung („Linsenkopfschraube ISO 7380 M4×16 A2-70“), \`bauteile\` verweisen auf die einzelnen Normteile.
- **Bauanleitung**: Der Schritt nennt die Verbindung in \`verbindungen\` und die Normteile in \`bauteile\`; Bohren, Gewindeschneiden, Ansenken, Setzen und Anziehen erzeugt das Board als Arbeitsgänge daraus. \`werkzeug\` mit Bohrergröße, Schlüsselweite bzw. Innensechskant und Drehmomentschlüssel.
- **Wann ist ein Modul ausgearbeitet?** Erst wenn jede tragende Verbindung darin vollständig ist (Schrauben, Bohrungen, Moment, ggf. Zwischenteil) und die Prüfung dazu keine Fehler meldet. Bis dahin steht im Modul ein offener Punkt.

### Weitere Formen für glatte, gekrümmte Körper

Organische Formen (Rümpfe, Gehäuse, Griffe, Flügel, Propeller) mit \`drehkoerper\`, \`loft\` oder \`fluegel\` bauen, **nicht aus vielen Klötzen**. Das Board glättet Profile und Querschnitte selbst; es reichen wenige Stützpunkte. Bei diesen Formen ist \`position\` der Nullpunkt der Profil- bzw. Umrisskoordinaten (nicht der Mittelpunkt), \`rotation\` dreht um diesen Punkt.

- \`quader\` mit gerundeten Kanten: zusätzlich \`masse.rundung\` (Kantenradius in mm).
  \`{"form": "quader", "masse": {"breite": 120, "hoehe": 40, "tiefe": 80, "rundung": 6}, "position": [0, 20, 0]}\`
- \`kegel\` (Kegelstumpf, steht senkrecht wie der Zylinder, position = Mittelpunkt): \`masse.durchmesserUnten\`, \`durchmesserOben\` (0 = Spitze), \`hoehe\`.
  \`{"form": "kegel", "masse": {"durchmesserUnten": 40, "durchmesserOben": 12, "hoehe": 30}, "position": [0, 15, 0]}\`
- \`torus\` (Ring, liegt waagerecht, position = Mittelpunkt): \`masse.durchmesser\` = Durchmesser der Ringmitte, \`masse.dicke\` = Stärke (z. B. O-Ring, Griff).
  \`{"form": "torus", "masse": {"durchmesser": 60, "dicke": 4}, "position": [0, 50, 0]}\`
- \`drehkoerper\` (Rotationskörper um die lokale z-Achse): \`profil\` als \`[[radius, z], …]\` in mm, von einem Ende zum anderen. Offene Enden schließt das Board mit einer ebenen Stirnfläche, Radius 0 ergibt eine Spitze. Ein dritter Wert \`"ecke"\` hält an diesem Punkt eine scharfe Kante, sonst wird geglättet. Für Rümpfe, Nasen, Spinner, Flaschen, Griffe.
  \`{"form": "drehkoerper", "profil": [[0, 0], [18, 12], [30, 45], [32, 120], [26, 220], [8, 300], [0, 310]], "position": [0, 80, -150]}\`
- \`loft\` (Körper aus Querschnitten entlang der lokalen z-Achse): \`schnitte: [{z, breite, hoehe, rundung, versatzY, versatzX}]\`. \`rundung\` 0 = Rechteck … 1 = Ellipse (Standard), dazwischen abgerundete Rechtecke. \`versatzY\` hebt den Schnitt an (z. B. eine nach oben gezogene Nase). Breite und Höhe 0 ergeben eine Spitze. Für Rümpfe mit nicht kreisrundem Querschnitt, Gehäuse, Gondeln, Verkleidungen.
  \`{"form": "loft", "schnitte": [{"z": 0, "breite": 0, "hoehe": 0}, {"z": 60, "breite": 70, "hoehe": 60, "rundung": 0.8}, {"z": 400, "breite": 90, "hoehe": 80, "rundung": 0.6}, {"z": 700, "breite": 30, "hoehe": 30, "versatzY": 15}], "position": [0, 100, -350]}\`
- \`fluegel\` (Tragfläche, Leitwerk, Propeller- oder Rotorblatt): Spannweite entlang +x ab der Wurzel bei x = 0, Vorderkante vorn (+z), Oberseite oben (+y).
  - \`masse.spannweite\` (Länge eines Flügels von Wurzel bis Spitze), \`tiefeWurzel\`, \`tiefeSpitze\` (Profiltiefe in mm).
  - \`profil\`: NACA-4-Ziffern-Kennung als Text, z. B. \`"0012"\` (symmetrisch, 12 % dick, für Leitwerke) oder \`"2412"\` (gewölbt, für Tragflächen). Ohne Angabe \`"0012"\`.
  - optional \`pfeilung\` (Vorderkante nach hinten), \`vstellung\` (Spitze nach oben), \`anstellung\` (Einstellwinkel an der Wurzel), \`verwindung\` (Änderung bis zur Spitze), alles in Grad; \`spitze: "rund"\` oder \`"gerade"\` (Standard).
  - \`symmetrisch: true\` erzeugt linke und rechte Seite zusammen (Gesamtspannweite = 2 × spannweite). Seitenleitwerk: \`rotation: [0, 0, 90]\` stellt die Spannweite senkrecht.
  - Propeller und Rotoren: \`blaetter\` (Anzahl) verteilt die Blätter um die lokale z-Achse (Drehachse = Flugrichtung), \`masse.nabe\` ist der Abstand der Blattwurzel von der Achse. Dann ist \`anstellung\` der Blattwinkel zur Drehebene an der Wurzel und \`verwindung\` die Änderung bis zur Spitze (z. B. 35 und -22). \`gegenlaeufig: true\` für den anderen Drehsinn. Nabe und Spinner extra als \`drehkoerper\`.
  \`{"form": "fluegel", "masse": {"spannweite": 900, "tiefeWurzel": 220, "tiefeSpitze": 130}, "profil": "2412", "pfeilung": 3, "vstellung": 4, "anstellung": 2, "verwindung": -2, "spitze": "rund", "symmetrisch": true, "position": [0, 110, 80]}\`
  \`{"form": "fluegel", "masse": {"spannweite": 160, "tiefeWurzel": 28, "tiefeSpitze": 14, "nabe": 12}, "profil": "4412", "blaetter": 2, "anstellung": 38, "verwindung": -24, "spitze": "rund", "position": [0, 100, 360]}\`
- \`extrusion\` (ebener Umriss mit Dicke, für Halterungen, Rippen, Platten mit Ausschnitten): \`umriss\` als \`[[x, y], …]\` in der x-y-Ebene; ein dritter Wert rundet die Ecke mit diesem Radius ab, z. B. \`[40, 0, 8]\`. \`masse.tiefe\` ist die Dicke entlang z (mittig um den Nullpunkt), dazu \`masse.rundung\` oder \`masse.fase\` für die Kanten. \`loecher\`: Liste von Umrissen; ein einzelner Punkt \`[[x, y, d]]\` ist eine runde Bohrung mit Durchmesser d.
  \`{"form": "extrusion", "umriss": [[-40, 0, 6], [40, 0, 6], [40, 30, 10], [10, 60, 10], [-10, 60, 10], [-40, 30, 10]], "loecher": [[[0, 35, 12]], [[-25, 12, 4]], [[25, 12, 4]]], "masse": {"tiefe": 6, "rundung": 1}, "position": [0, 40, 0]}\`
  Ein Loch in \`loecher\` muss ganz im Umriss liegen. Berührt oder schneidet es den Umriss, meldet die Prüfung einen Fehler: Dann die Öffnung als Einbuchtung in den \`umriss\` selbst legen.
- \`rohr\` zusätzlich: \`masse.durchmesserEnde\` (konisch bis zum letzten Pfadpunkt), \`kappen: true\` für geschlossene Enden.
- \`feder\` (Feder aus Runddraht; Federn nie mehr als STL-Datei erzeugen): \`art\` \`"druck"\` (Standard, angelegte flache Endwindungen), \`"zug"\` (Ösen an beiden Enden) oder \`"schenkel"\`. \`masse.drahtdurchmesser\`, \`aussendurchmesser\`, \`laenge\` (ungespannt, bei Druckfedern Pflicht, bei Zugfedern über die Ösen gemessen), \`windungen\` (federnde Windungen), \`endwindungen\` (angelegte je Ende, Standard 1). Achse = lokale y, \`position\` = Mitte der unteren Stirn, \`rotation\` wie üblich. Schenkelfeder zusätzlich \`schenkel: [[x, y, z], [x, y, z]]\` je Ende (unten, oben) als Vektor in Teilachsen (Länge und Richtung). Ohne \`gewicht\` rechnet das Board das Gewicht aus den Maßen (Federstahl 7,85 g/cm³), die Hüllbox kommt aus der Geometrie.
  Optional \`zwischen: ["teilUnten", "teilOben"]\`: Dann folgt die Länge der Feder beim Bewegen (Regler, Abläufe, Vorführen) dem Abstand der beiden Teile, sie wird sichtbar zusammengedrückt bzw. gestreckt. Die Prüfung meldet eine Druckfeder, die auf Blocklänge ((windungen + 2 × endwindungen) × drahtdurchmesser) gedrückt würde, und Enden, die frei in der Luft stehen (Toleranz 1 mm; mit \`zwischen\` gegen das genannte Teil). Federn zählen beim Anstoßen nicht und gelten als Rückstellfeder einer Taste in derselben Baugruppe.
  \`{"form": "feder", "art": "druck", "masse": {"drahtdurchmesser": 0.8, "aussendurchmesser": 9.5, "laenge": 14, "windungen": 5, "endwindungen": 1}, "position": [0, 4, 0], "zwischen": ["grundplatte", "stoessel"]}\`
  Rohre fein genug: Das Board teilt Rohre nach Krümmung (Bögen nach Winkel), dünne Drähte und enge Bögen werden glatt gezeichnet; für eine Wendel reichen 16 Pfadpunkte je Windung.

Fehlende oder ungültige Formangaben meldet die Prüfung; solche Teile zeigt das 3D-Modell als roten Platzhalter.

### Oberflächen für die realistische Ansicht

Das Board zeigt das Modell wahlweise realistisch (Materialien, Studiolicht, Schatten), technisch (Modulfarben, wahlweise mit Kanten) oder als Röntgenbild, und rendert auf Knopfdruck Produktfotos. Für die realistische Ansicht, den Foto-Render und die Bilder im Konzept-Dokument an jedem Bauteil \`oberflaeche\` setzen:
- Metall: \`aluminium\`, \`aluminium-eloxiert\`, \`edelstahl\`, \`titan\` (gestrahlt oder 3D-gedruckt, körnig), \`titan-poliert\`, \`chrom\`, \`messing\`, \`kupfer\`
- Kunststoff: \`kunststoff\`, \`polyethylen\` (milchig, durchscheinend), \`elastomer\` (Urethan, TPU, seidenmatt, leicht durchscheinend), \`silikon\`, \`gummi\`
- Verbund und Faser: \`cfk\` (Kohlefaser-Struktur), \`gfk\`, \`faser\` (geflochten, Textil)
- Keramik und Glas: \`keramik\`, \`zirkon-oxidiert\` (blauschwarz glänzend), \`glas\` (durchsichtig)
- Lack und Holz: \`lack-matt\`, \`lack-glanz\`, \`holz\`
Metalle, Keramik, Polyethylen, Silikon, Gummi, Glas und Holz bringen eine passende Farbe mit; sonst gilt \`farbe\` bzw. die Farbe der Ebene (bei Lack, Kunststoff, Elastomer, eloxiertem Aluminium, GFK und Faser also \`farbe\` setzen). Eine gesetzte \`farbe\` gilt immer vor der Farbe der Oberfläche.
Fehlt \`oberflaeche\`, erkennt das Board sie aus dem Freitext \`material\` („Titan Ti-6Al-4V“ → titan, „Elastomer (Polycarbonat-Urethan)“ → elastomer, „AlMg3, eloxiert“ → aluminium-eloxiert). \`oberflaeche\` ausdrücklich setzen, wenn der Materialtext mehrdeutig ist oder die sichtbare Oberfläche eine andere ist als der Werkstoff (z. B. lackierter Stahl → \`lack-matt\`). Der Nutzer kann die Oberfläche auch selbst in der 3D-Ansicht wählen (Bauteil anklicken → Oberfläche → ändern); das Board schreibt sie dann in die \`projekt.json\`.
\`{"id": "gehaeuse", "form": "quader", "masse": {"breite": 120, "hoehe": 40, "tiefe": 80, "rundung": 6}, "oberflaeche": "aluminium-eloxiert", "farbe": "#2f3640", "material": "AlMg3, schwarz eloxiert"}\`

### Fertige 3D-Dateien und CAD-Skripte (Form \`netz\`)

Wenn eine Form mit den Formen oben nicht sauber geht (Freiformflächen, Gussteile, Verrundungen zwischen Körpern, gekaufte Teile mit Herstellerdatei), das Teil als 3D-Datei in den Projektordner legen und mit \`netz\` einbinden:
\`{"id": "rumpf", "name": "Rumpf", "form": "netz", "datei": "ergebnisse/rumpf-v1.glb", "position": [0, 0, 0], "oberflaeche": "gfk", "farbe": "#e9ecef"}\`
- \`datei\`: Pfad relativ zum Projektordner (am besten unter \`ergebnisse/\`). Erlaubt sind \`.glb\` (empfohlen), \`.gltf\` mit eingebetteten Daten, \`.stl\` und \`.obj\`. Andere Ordner liest das Board nicht.
- Einheiten: glb/gltf gelten als Meter (glTF-Festlegung) und werden in mm umgerechnet; STL und OBJ gelten als Millimeter. Weicht eine Datei davon ab: \`"masse": {"skalierung": 1000}\` (Faktor auf die Datei).
- Ursprung und Achsen der Datei bleiben erhalten; \`position\` und \`rotation\` verschieben und drehen wie bei allen Teilen. Am einfachsten die Datei gleich in Board-Koordinaten erzeugen (x Breite, y oben, z Tiefe) und \`position\` [0, 0, 0] lassen.
- Die Hüllbox für die Prüfung kommt aus der geladenen Datei. Fehlt die Datei oder ist sie nicht lesbar, meldet die Prüfung einen Fehler. Für den Test „Rohre durch Bauteile“ zählt ein \`netz\` nicht als massiv.
- Eine geänderte Fassung unter neuem Namen speichern (\`rumpf-v2.glb\`) und \`datei\` umstellen; dann lädt die offene Seite sie sofort, und die alte Fassung bleibt zum Vergleich.
- Erzeugen per Skript, z. B. mit CadQuery oder build123d (Python): Modell als Code in \`ergebnisse/cad/<teil>.py\` ablegen, daraus STL (in mm) oder glb exportieren. So bleibt das Teil parametrisch und lässt sich später für die Fertigung als STEP ausgeben. Vor dem Installieren von Paketen den Nutzer fragen.
- Für alles, was sich gut aus den Formen oben bauen lässt, weiter diese nehmen: Sie bleiben in der \`projekt.json\` lesbar und änderbar.

Das Board kann das gezeigte Modell selbst als glb speichern (Knopf „Als 3D-Datei (glb) speichern“ in der 3D-Ansicht), etwa für Blender oder zum Weitergeben.

Das Board prüft das Modell automatisch (Kachel „Prüfung“ gleich nach „3D-Modell“): offene Rohrenden, Rohre durch Bauteile, zu enge Bögen, Bauteile außerhalb des Modul-Bauraums, tote Verweise. Nach Änderungen am Modell den Nutzer bitten, dort nachzusehen.
${gruppenAnleitung(x.id)}`;
function arbeitsordnerAnlegen(x) {
  for (const d of ["dateien", "notizen", "ergebnisse"]) fs.mkdirSync(path.join(ordner(x.id), d), { recursive: true });
  if (!fs.existsSync(konzeptDatei(x.id))) konzeptSchreiben(x.id, { ...leeresKonzept(), name: x.title, kurzbeschreibung: x.description || "" });
  const datei = path.join(ordner(x.id), "CLAUDE.md");
  // Nur die eigene, automatisch erzeugte Anleitung überschreiben – nie eine von Hand angelegte
  const alt = fs.existsSync(datei) ? fs.readFileSync(datei, "utf8") : null, neu = anleitung(x);
  if (alt === null || (alt.startsWith(MARKE) && alt !== neu)) fs.writeFileSync(datei, neu);
  return ordner(x.id);
}
/** Programmdatei von Claude Code suchen: npm-Installation im Pfad oder die eigenständige Installation im Benutzerordner */
function claudeExe() {
  const win = process.platform === "win32", name = win ? "claude.exe" : "claude";
  const pfade = String(process.env.PATH || process.env.Path || "").split(path.delimiter).filter(Boolean);
  const heim = process.env.USERPROFILE || process.env.HOME || "";
  const orte = [
    // 1. npm-Installation: im Pfad liegt nur ein Starter, die Programmdatei daneben in node_modules
    ...pfade.map(d => path.join(d, "node_modules", "@anthropic-ai", "claude-code", "bin", name)),
    ...(heim ? [path.join(heim, "AppData", "Roaming", "npm", "node_modules", "@anthropic-ai", "claude-code", "bin", name), path.join(heim, ".local", "bin", name)] : []),
    // 2. eigenständige Installation im Pfad – aber nicht die Desktop-App, die unter Windows ebenfalls Claude.exe heißt
    ...pfade.filter(d => !/WindowsApps|\app$/i.test(d)).map(d => path.join(d, name)),
  ];
  return orte.find(o => { try { return fs.statSync(o).isFile(); } catch { return false; } }) || null;
}
// HARDWARE_UEBER_BRUECKE=1 behandelt auch den eigenen Rechner wie das Online-Board (zum Testen der Brücke)
const lokal = req => !process.env.HARDWARE_UEBER_BRUECKE && ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);

/** Für das Onboarding: Konzeptdatei eines neuen Hardware-Projekts mit Startwerten anlegen */
export function hardwareKonzeptAnlegen(id, felder = {}) {
  konzeptSchreiben(id, { ...leeresKonzept(), ...felder });
  fs.mkdirSync(dateiOrdner(id), { recursive: true });
}
export const hardwareDateiOrdner = dateiOrdner;
/** Einzelne Felder des Konzepts setzen (z. B. Name und Kurzbeschreibung aus der KI-Zusammenfassung) */
export function hardwareKonzeptFelder(id, felder) { try { konzeptSchreiben(id, { ...konzeptLesen(id), ...felder }); } catch { /* Datei gerade nicht lesbar */ } }
/** Für die Brücke zum Rechner des Inhabers (bruecke.mjs) */
/** Rückmeldung der Brücke nach dem Erzeugen einer Platine auf dem Rechner */
function platineGemeldet(id, pid, { ok, fehler, sekunden }) {
  const lauf = platinenLaeufe.get(`${id}:${pid}`) || { start: Date.now() - (sekunden || 0) * 1000, bruecke: true };
  Object.assign(lauf, { laeuft: false, ok: !!ok, ende: Date.now(), ausgabe: String(fehler || "").slice(-4000) });
  platinenLaeufe.set(`${id}:${pid}`, lauf);
}
// Eigene Software des Projekts (projekt.json: software[]): Programme aus <Projektordner>/software/, die der Probeflug anspricht
// (Erkennung, Weltdaten). Lokal startet sie dieser Server, online die Brücke auf dem Rechner des Inhabers.
const softwareLaeufe = new Map();   // "<Projekt>:<Software-ID>" → { laeuft, start, ausgabe, port, kind?, bruecke? }
const softwareEintrag = (id, sid) => { try { return (konzeptLesen(id).software || []).find(e => e && e.id === sid) || null; } catch { return null; } };
/** Nur Python-Dateien unterhalb von <Projektordner>/software/, auch über Verknüpfungen nicht hinaus */
function softwareDatei(id, eintrag) {
  const basis = path.resolve(ordner(id), "software"), z = path.resolve(ordner(id), String(eintrag?.datei || ""));
  if (!z.startsWith(basis + path.sep) || path.extname(z).toLowerCase() !== ".py" || !fs.existsSync(z)) return null;
  try { const echt = fs.realpathSync(z), b = fs.realpathSync(basis); return echt.startsWith(b + path.sep) ? echt : null; } catch { return null; }
}
const softwarePort = e => { const p = Number(e?.port); return Number.isInteger(p) && p >= 1024 && p <= 65535 ? p : null; };
function softwareGemeldet(id, sid, { laeuft, fehler, port }) {
  const lauf = softwareLaeufe.get(`${id}:${sid}`) || { start: Date.now(), bruecke: true };
  Object.assign(lauf, { laeuft: !!laeuft, angefragt: false, port: Number(port) || lauf.port, ausgabe: String(fehler || "").slice(-2000), ende: laeuft ? null : Date.now() });
  softwareLaeufe.set(`${id}:${sid}`, lauf);
}
process.on("exit", () => { for (const l of softwareLaeufe.values()) { try { l.kind?.kill(); } catch { /* schon beendet */ } } });
export const hwIntern = { ordnerName, ordner, konzeptDatei, konzeptLesen, konzeptSchreiben, stand, dateiListe, dateiOrdner, anleitung, platineGemeldet, softwareGemeldet };

/** Kunde für eigene Produktideen ohne Auftraggeber */
function internerKunde() {
  const mail = "intern@reeder-hardware.invalid";
  const c = db.prepare("SELECT id FROM clients WHERE email = ?").get(mail);
  if (c) return c.id;
  return Number(db.prepare("INSERT INTO clients(company, name, email, active, stage, source) VALUES(?, ?, ?, 0, 'mandant', 'intern')").run("Reeder intern", "Eigene Produktidee", mail).lastInsertRowid);
}

const INTERN_MAIL = "intern@reeder-hardware.invalid";
const DOC_DIR = path.resolve(process.env.DATA_DIR || "data", "documents");
/** Offenes (versendetes, noch nicht beantwortetes) Angebot zu einem Projekt */
const offenesAngebot = pid => db.prepare("SELECT id, number, gross FROM invoices WHERE project_id = ? AND kind = 'angebot' AND locked = 1 AND status = 'versendet' ORDER BY id DESC LIMIT 1").get(pid) || null;

/* ---------- Konzept-Dokument: PDFs liegen im Projektordner unter ergebnisse/ ---------- */
const KONZEPT_RE = /^Konzept V(\d+) (Kundenfassung|intern)\.pdf$/;
const ergebnisOrdner = id => path.join(ordner(id), "ergebnisse");
const versandDatei = id => path.join(ergebnisOrdner(id), "konzept-versand.json");
const versandLesen = id => { try { return JSON.parse(fs.readFileSync(versandDatei(id), "utf8")); } catch { return {}; } };
function konzeptListe(id) {
  let namen = []; try { namen = fs.readdirSync(ergebnisOrdner(id)); } catch {}
  const versand = versandLesen(id);
  return namen.map(name => { const m = name.match(KONZEPT_RE); if (!m) return null; const s = fs.statSync(path.join(ergebnisOrdner(id), name));
    return { name, version: +m[1], fassung: m[2] === "intern" ? "intern" : "kunde", groesse: s.size, erstellt: s.mtime.toISOString(), gesendet: versand[name] || null }; })
    .filter(Boolean).sort((a, b) => b.version - a.version || a.fassung.localeCompare(b.fassung));
}

export function createHardware({ json, send, readJson, clean, logEvent = () => {}, SITE_URL = "" }) {
  const zeile = id => db.prepare("SELECT p.*, c.company, c.name client_name, c.email client_email FROM projects p JOIN clients c ON c.id = p.client_id WHERE p.id = ? AND p.bereich = 'hardware'").get(id);
  const mitglieder = pid => db.prepare("SELECT u.id, u.name FROM project_members pm JOIN users u ON u.id = pm.user_id WHERE pm.project_id = ? ORDER BY u.name").all(pid);
  const kopf = x => ({ id: x.id, name: x.title, status: x.status, archiviert: x.status === "abgeschlossen", erstellt: String(x.created_at || "").slice(0, 10),
    kunde: { id: x.client_id, name: x.company, ansprechpartner: x.client_name }, mitglieder: mitglieder(x.id),
    // Für den Hinweis „noch kein Auftrag“: eigenes Projekt ohne Kunde? Liegt ein Angebot beim Kunden?
    intern: x.client_email === INTERN_MAIL, angebot: offenesAngebot(x.id) });

  async function api(req, res, url, p, m, user) {
    const owner = isOwner(user);

    // Kunden zur Auswahl beim Anlegen
    if (p === "/hardware/kunden" && m === "GET") {
      const erlaubt = clientIdsFor(user);
      return json(res, 200, db.prepare("SELECT id, company, name FROM clients WHERE stage != 'archiv' ORDER BY company").all()
        .filter(c => !erlaubt || erlaubt.includes(c.id)).map(c => ({ id: c.id, name: c.company, ansprechpartner: c.name })));
    }

    if (p === "/hardware/projekte") {
      if (m === "GET") {
        const erlaubt = memberProjectIds(user);
        const rows = db.prepare("SELECT p.*, c.company, c.name client_name, c.email client_email FROM projects p JOIN clients c ON c.id = p.client_id WHERE p.bereich = 'hardware' ORDER BY p.updated_at DESC").all()
          .filter(x => !erlaubt || erlaubt.includes(x.id));
        return json(res, 200, rows.map(x => {
          let k, fehlerhaft = false;
          try { k = konzeptLesen(x.id); } catch { k = leeresKonzept(); fehlerhaft = true; }
          const summe = (k.stueckliste || []).reduce((s, q) => s + (+q.menge || 0) * (+q.einzelpreis || 0), 0);
          return { ...kopf(x), fehlerhaft, naechstesMal: k.naechstesMal || "", kurzbeschreibung: k.kurzbeschreibung || x.description || "",
            aktualisiert: new Date(Math.max(stand(x.id), Date.parse(String(x.updated_at).replace(" ", "T") + "Z") || 0)).toISOString(),
            phasen: (k.phasen || []).map(ph => ({ id: ph.id, name: ph.name, status: ph.status })),
            zahlen: { module: (k.module || []).length, bauteile: (k.bauteile || []).length, material: Math.round(summe),
              offeneEntscheidungen: (k.entscheidungen || []).filter(e => e.status !== "entschieden").length, dateien: dateiListe(x.id).length } };
        }));
      }
      if (m === "POST") {
        if (!owner) return json(res, 403, { error: "Projekte legt der Inhaber an." });
        const d = await readJson(req);
        const name = clean(d.name, 160);
        if (!name) return json(res, 400, { error: "Bitte einen Projektnamen angeben." });
        let kunde = +d.kundeId || 0;
        if (kunde && !db.prepare("SELECT 1 FROM clients WHERE id = ?").get(kunde)) return json(res, 400, { error: "Diesen Kunden gibt es nicht." });
        if (!kunde) kunde = internerKunde();
        const id = Number(db.prepare("INSERT INTO projects(client_id, title, kind, description, phase, bereich) VALUES(?, ?, 'Hardware', ?, 'Konzept', 'hardware')")
          .run(kunde, name, clean(d.kurzbeschreibung, 4000)).lastInsertRowid);
        db.prepare("INSERT OR IGNORE INTO project_members(project_id, user_id) VALUES(?, ?)").run(id, user.id);
        konzeptSchreiben(id, { ...leeresKonzept(), name, kurzbeschreibung: clean(d.kurzbeschreibung, 4000) });
        fs.mkdirSync(dateiOrdner(id), { recursive: true });
        return json(res, 201, { id });
      }
    }

    const mm = p.match(/^\/hardware\/projekte\/(\d+)(?:\/(stand|dateien|arbeitsordner|konzept|netz|platine|software)(?:\/([^/]+))?(?:\/(senden|bauen|starten|stoppen))?)?$/);
    if (!mm) return null;
    const id = +mm[1], x = zeile(id);
    if (!x || !canProject(user, id)) return json(res, 404, { error: "Projekt nicht gefunden" });

    if (!mm[2]) {
      if (m === "GET") {
        let k = konzeptLesen(id), zeileJetzt = x;
        // Letztes Gespräch mit dem Kunden samt internen Notizen (nur für den Inhaber): steht im Überblick des Projekts
        const g = owner && x.client_email !== INTERN_MAIL ? db.prepare("SELECT id, title, start, notes_intern FROM appointments WHERE client_id = ? AND start < ? ORDER BY start DESC LIMIT 1").get(x.client_id, new Date().toISOString()) : null;
        const gespraech = g ? { id: g.id, title: g.title, start: g.start, notiz: g.notes_intern || "" } : null;
        // Claude schlägt im Gespräch einen kurzen Projektnamen vor (Feld namensvorschlag): übernehmen und das Feld entfernen
        if (typeof k.namensvorschlag === "string") {
          const name = clean(k.namensvorschlag, 160);
          delete k.namensvorschlag;
          if (name) { k.name = name; db.prepare("UPDATE projects SET title = ?, updated_at = datetime('now') WHERE id = ?").run(name, id); zeileJetzt = zeile(id); }
          konzeptSchreiben(id, k);
        }
        // Auf dem eigenen Rechner die Anleitung im Projektordner aktuell halten, auch wenn Claude direkt in der App geöffnet wird
        if (lokal(req) && PROJEKTE !== ALT && fs.existsSync(konzeptDatei(id))) { try { arbeitsordnerAnlegen(zeileJetzt); } catch {} }
        return json(res, 200, { ...k, ...kopf(zeileJetzt), gespraech, geaendert: stand(id) });
      }
      if (m === "PATCH") {
        // Nur die gesendeten Felder ersetzen, damit parallele Änderungen an anderen Feldern erhalten bleiben.
        const d = await readJson(req, 20 * 1024 * 1024);
        for (const k of ["id", "kunde", "mitglieder", "geaendert", "erstellt", "intern", "angebot", "gespraech"]) delete d[k];
        if (typeof d.name === "string") { d.name = clean(d.name, 160) || x.title; db.prepare("UPDATE projects SET title = ? WHERE id = ?").run(d.name, id); }
        if (typeof d.kurzbeschreibung === "string") db.prepare("UPDATE projects SET description = ? WHERE id = ?").run(clean(d.kurzbeschreibung, 4000), id);
        // Aus einer Anfrage wird ein Auftrag: nur der Inhaber, nur in diese Richtung
        if (d.status === "aktiv" && x.status === "anfrage") { if (!owner) return json(res, 403, { error: "Das entscheidet der Inhaber." }); db.prepare("UPDATE projects SET status = 'aktiv' WHERE id = ?").run(id); }
        // Zurück zur Anfrage: nur der Inhaber, und nur solange kein Angebot angenommen und keine Rechnung gestellt ist
        if (d.status === "anfrage" && x.status === "aktiv") {
          if (!owner) return json(res, 403, { error: "Das entscheidet der Inhaber." });
          if (db.prepare("SELECT 1 FROM invoices WHERE project_id = ? AND locked = 1 AND (kind != 'angebot' OR status = 'angenommen')").get(id)) return json(res, 409, { error: "Zu diesem Projekt gibt es ein angenommenes Angebot oder eine Rechnung – es bleibt ein Auftrag." });
          db.prepare("UPDATE projects SET status = 'anfrage' WHERE id = ?").run(id);
        }
        delete d.status;
        if (typeof d.archiviert === "boolean") { db.prepare("UPDATE projects SET status = ? WHERE id = ?").run(d.archiviert ? "abgeschlossen" : "aktiv", id); delete d.archiviert; }
        if (d.kundeId !== undefined) {
          if (!owner) return json(res, 403, { error: "Den Kunden ändert der Inhaber." });
          const kunde = +d.kundeId || internerKunde();
          if (!db.prepare("SELECT 1 FROM clients WHERE id = ?").get(kunde)) return json(res, 400, { error: "Diesen Kunden gibt es nicht." });
          db.prepare("UPDATE projects SET client_id = ? WHERE id = ?").run(kunde, id); delete d.kundeId;
        }
        db.prepare("UPDATE projects SET updated_at = datetime('now') WHERE id = ?").run(id);
        konzeptSchreiben(id, { ...konzeptLesen(id), ...d });
        return json(res, 200, { ...konzeptLesen(id), ...kopf(zeile(id)), geaendert: stand(id) });
      }
      return null;
    }

    // Arbeitsordner anlegen (liefert den Pfad für den Claude-Link) und auf Wunsch im Explorer öffnen.
    // Beides ergibt nur Sinn, wenn Board und Browser auf demselben Rechner laufen.
    if (mm[2] === "arbeitsordner" && m === "POST") {
      if (!lokal(req)) {
        // Online-Board: Ordner anlegen und Claude starten kann nur die Brücke auf dem Rechner des Inhabers
        if (!owner) return json(res, 403, { error: "Das geht nur am Rechner des Inhabers." });
        if (!brueckeEingerichtet()) return json(res, 400, { error: "Dafür braucht es die Brücke auf deinem Rechner. Einrichten unter Einstellungen → Livegang → „Brücke zu Claude“." });
        if (!brueckeVerbunden()) return json(res, 400, { error: "Die Brücke auf deinem Rechner ist gerade nicht verbunden. Bitte dort „Brücke starten“ ausführen und noch einmal drücken." });
        const d = mm[3] === "claude" ? await readJson(req, 64 * 1024) : {};
        brueckeAuftrag(id, mm[3] === "claude" ? (d.wo === "terminal" ? "terminal" : "app") : mm[3] === "oeffnen" ? "ordner" : "anlegen", d.auftrag);
        return json(res, 200, { pfad: "", gestartet: true, programm: "bruecke" });
      }
      const pfad = arbeitsordnerAnlegen(x);
      if (mm[3] === "claude") {
        // Claude Code im Projektordner öffnen, Auftrag vorbelegt. Der Server ruft den Link selbst auf: Das klappt in jedem Browser,
        // auch in solchen, die fremde Link-Typen nicht an Windows weiterreichen.
        const d = await readJson(req, 64 * 1024);
        if (d.wo !== "terminal") {
          // Claude-App (Reiter Code) mit neuer Sitzung im Projektordner, Auftrag vorbelegt:
          // claude://code/new?folder=…&q=… (Anthropic-Hilfe „Open Claude Desktop with a link“). Die App fragt vor dem Öffnen nach.
          const enc = t => encodeURIComponent(t).replace(/'/g, "%27");
          const auftrag = String(d.auftrag || "").slice(0, 12000);
          const bauen = q => `claude://code/new?folder=${enc(pfad)}&q=${enc(q)}`;
          let link = bauen(auftrag);
          // Windows reicht Links nur bis gut 2000 Zeichen weiter; längere verschwinden ohne Meldung.
          // Dann steht der Auftrag als Datei im Projektordner und der Link verweist nur darauf.
          if (link.length > 1900) {
            fs.writeFileSync(path.join(pfad, "auftrag.md"), `<!-- Vom Reeder Board geschrieben, wird beim nächsten Auftrag ersetzt. -->\n${auftrag}\n`);
            link = bauen("Mein Auftrag steht in der Datei auftrag.md in diesem Ordner. Lies ihn bitte und fang damit an.");
          }
          const [prog, args] = process.platform === "win32" ? ["powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Start-Process '${link}'`]]
            : process.platform === "darwin" ? ["open", [link]] : ["xdg-open", [link]];
          try { spawn(prog, args, { detached: true, stdio: "ignore", windowsHide: true }).on("error", () => {}).unref(); }
          catch { return json(res, 500, { error: "Die Claude-App ließ sich nicht öffnen." }); }
          return json(res, 200, { pfad, gestartet: true, programm: "app" });
        }
        const url = `claude-cli://open?cwd=${encodeURIComponent(pfad)}&q=${encodeURIComponent(String(d.auftrag || "").slice(0, 4800))}`;
        // Claude Code direkt aufrufen (claude --handle-uri <Link>). Der Umweg über den bei Windows registrierten Link-Typ ist
        // unzuverlässig, je nachdem, aus welcher Umgebung Claude Code zuerst gestartet wurde.
        const exe = claudeExe();
        if (!exe) return json(res, 400, { error: "Claude Code wurde auf diesem Rechner nicht gefunden. Bitte installieren und einmal anmelden." });
        try { spawn(exe, ["--handle-uri", url], { detached: true, stdio: "ignore", windowsHide: true }).unref(); } catch { return json(res, 500, { error: "Claude Code ließ sich nicht starten." }); }
        return json(res, 200, { pfad, gestartet: true, programm: exe });
      }
      if (mm[3] === "oeffnen") {
        const [prog, args] = process.platform === "win32" ? ["explorer.exe", [pfad]] : process.platform === "darwin" ? ["open", [pfad]] : ["xdg-open", [pfad]];
        try { spawn(prog, args, { detached: true, stdio: "ignore" }).unref(); } catch { return json(res, 500, { error: "Der Ordner ließ sich nicht öffnen." }); }
      }
      return json(res, 200, { pfad });
    }
    /* ---------- Konzept-Dokument ---------- */
    if (mm[2] === "konzept") {
      if (!mm[3]) {
        if (m === "GET") return json(res, 200, konzeptListe(id));
        if (m === "POST") {
          // Neue Version erzeugen: beide Fassungen aus demselben Stand, mit den Bildern aus der 3D-Ansicht des Browsers
          const d = await readJson(req, 40 * 1024 * 1024), k = konzeptLesen(id);
          const bilder = (Array.isArray(d.bilder) ? d.bilder : []).slice(0, 16).map(b => {
            const roh = String(b?.data || "").replace(/^data:image\/(png|jpeg);base64,/, ""), buf = Buffer.from(roh, "base64");
            return buf.length > 200 && buf.length < 6 * 1024 * 1024 ? { titel: clean(b.titel, 120), modul: clean(b.modul, 60), buf } : null; }).filter(Boolean);
          const version = Math.max(0, ...konzeptListe(id).map(e => e.version)) + 1;
          fs.mkdirSync(ergebnisOrdner(id), { recursive: true });
          for (const [fassung, wort] of [["intern", "intern"], ["kunde", "Kundenfassung"]]) {
            const buf = await renderKonzeptPdf({ company: getSetting("company", DEFAULT_COMPANY), kunde: x.client_email === INTERN_MAIL ? "" : x.company, name: x.title, version, fassung, k, bilder });
            fs.writeFileSync(path.join(ergebnisOrdner(id), `Konzept V${version} ${wort}.pdf`), buf);
          }
          return json(res, 201, konzeptListe(id));
        }
        return null;
      }
      const name = decodeURIComponent(mm[3]);
      if (!KONZEPT_RE.test(name)) return json(res, 404, { error: "Dokument nicht gefunden" });
      const ziel = path.join(ergebnisOrdner(id), name);
      if (!fs.existsSync(ziel)) return json(res, 404, { error: "Dokument nicht gefunden" });
      if (!mm[4] && m === "GET") return send(res, 200, fs.readFileSync(ziel), { "Content-Type": "application/pdf", "Cache-Control": "no-store",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(`${x.title} – ${name}`)}` });
      if (mm[4] === "senden" && m === "POST") {
        // Nur die Kundenfassung geht raus: als Dokument ins Kundenportal und per Mail im Anhang. Immer nur auf Knopfdruck.
        if (!owner) return json(res, 403, { error: "Das Konzept verschickt der Inhaber." });
        if (!/Kundenfassung/.test(name)) return json(res, 400, { error: "An Kunden geht nur die Kundenfassung." });
        const c = db.prepare("SELECT * FROM clients WHERE id = ?").get(x.client_id);
        if (!c || c.email === INTERN_MAIL || !c.email) return json(res, 400, { error: "Dieses Projekt hat keinen Kunden mit E-Mail-Adresse." });
        const buf = fs.readFileSync(ziel), token = randomBytes(24).toString("hex"), version = name.match(KONZEPT_RE)[1];
        fs.mkdirSync(DOC_DIR, { recursive: true }); fs.writeFileSync(path.join(DOC_DIR, token), buf);
        const titel = `Entwicklungskonzept ${x.title} (V${version})`.slice(0, 160), datei = `Entwicklungskonzept-${safeName(x.title)}-V${version}.pdf`;
        db.prepare("INSERT INTO documents(client_id, project_id, kind, title, doc_date, file_token, file_name, mime, bytes) VALUES(?,?,?,?,date('now'),?,?,?,?)")
          .run(c.id, id, "Konzept", titel, token, datei, "application/pdf", buf.length);
        const mailed = await sendMail({ to: c.email, ...vorlage("konzept_versand", { name: c.name, titel: x.title, version,
            portalLink: c.stage === "mandant" && SITE_URL ? `${SITE_URL}/portal/` : "", firma: firmaVonProjekt(id) }),
          attachments: [{ filename: datei, content: buf, contentType: "application/pdf" }] });
        try { logEvent(c.id, id, "dokument", "Entwicklungskonzept übersendet", titel, false); } catch {}
        const v = versandLesen(id); v[name] = { am: new Date().toISOString(), an: c.email, mail: !!mailed }; fs.writeFileSync(versandDatei(id), JSON.stringify(v, null, 2));
        return json(res, 200, { mailed: !!mailed, liste: konzeptListe(id) });
      }
      return null;
    }
    if (mm[2] === "stand" && m === "GET") return json(res, 200, { geaendert: stand(id), dateien: dateiListe(id).length });

    // 3D-Datei aus dem Projektordner für die Form "netz" (z. B. ergebnisse/rumpf.glb).
    // Nur Dateien unterhalb des Projektordners und nur 3D-Formate; kein Zugriff auf andere Ordner.
    if (mm[2] === "netz" && m === "GET" && !mm[3]) {
      const rel = String(url.searchParams.get("datei") || "").split("\\").join("/");
      const typ = { ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".stl": "model/stl", ".obj": "model/obj" }[path.extname(rel).toLowerCase()];
      if (!rel || !typ || rel.includes("\u0000")) return json(res, 400, { error: "Nur .glb, .gltf, .stl oder .obj aus dem Projektordner." });
      const basis = path.resolve(ordner(id)), ziel = path.resolve(basis, rel);
      if (!ziel.startsWith(basis + path.sep)) return json(res, 400, { error: "Die Datei muss im Projektordner liegen." });
      let echt;
      try { echt = fs.realpathSync(ziel); } catch { return json(res, 404, { error: "Datei nicht gefunden" }); }
      // Auch über Verknüpfungen nicht aus dem Projektordner heraus
      if (!echt.startsWith(fs.realpathSync(basis) + path.sep) || !fs.statSync(echt).isFile()) return json(res, 404, { error: "Datei nicht gefunden" });
      if (fs.statSync(echt).size > 80 * 1024 * 1024) return json(res, 413, { error: "Die Datei ist größer als 80 MB." });
      // Große Dateien (Hauben als STL, 8 MB und mehr) nicht bei jedem Aufruf neu schicken: Prüfwert aus Größe und Zeit,
      // der Browser fragt nach (304), und gepackt übertragen (STL schrumpft etwa auf die Hälfte).
      const st = fs.statSync(echt), etag = `"${netzMarke(st)}"`;
      const kopf = { "Content-Type": typ, "Cache-Control": "private, no-cache", ETag: etag, Vary: "Accept-Encoding" };
      if (req.headers["if-none-match"] === etag) return send(res, 304, "", kopf);
      if (/\bgzip\b/.test(String(req.headers["accept-encoding"] || ""))) {
        // gepackte Fassung von der Platte; beim ersten Mal im Hintergrund packen, ohne den Server anzuhalten (netzpack.mjs)
        const gz = await netzGepackt(echt, st);
        if (gz) return send(res, 200, gz, { ...kopf, "Content-Encoding": "gzip" });
      }
      return send(res, 200, await fs.promises.readFile(echt), kopf);
    }

    // Eigene Software: Liste der Programme im Projektordner, Starten und Stoppen
    if (mm[2] === "software") {
      const stande = () => Object.fromEntries([...softwareLaeufe].filter(([k]) => k.startsWith(`${id}:`)).map(([k, l]) => {
        // meldet sich die Brücke 40 s lang nicht, gilt der Start als gescheitert
        if (l.angefragt && Date.now() - l.start > 40000) Object.assign(l, { angefragt: false, laeuft: false, ausgabe: "Die Brücke hat sich nicht zurückgemeldet. Läuft sie auf dem Rechner?" });
        return [k.slice(String(id).length + 1), { laeuft: !!l.laeuft, angefragt: !!l.angefragt, port: l.port || null, fehler: l.laeuft || l.angefragt ? "" : String(l.ausgabe || "").slice(-600) }];
      }));
      if (!mm[3] && m === "GET") {
        let dateien = [];
        if (lokal(req)) { try { dateien = fs.readdirSync(path.join(ordner(id), "software")).filter(n => n.toLowerCase().endsWith(".py")).map(n => `software/${n}`); } catch { /* Ordner fehlt */ } }
        return json(res, 200, { moeglich: lokal(req) || brueckeVerbunden(), ueberBruecke: !lokal(req), dateien, laeufe: stande() });
      }
      const sid = decodeURIComponent(mm[3] || "");
      if (!/^[\w-]{1,40}$/.test(sid) || m !== "POST" || !["starten", "stoppen"].includes(mm[4])) return json(res, 400, { error: "Ungültige Anfrage" });
      const eintrag = softwareEintrag(id, sid), port = softwarePort(eintrag), schluessel = `${id}:${sid}`;
      if (!eintrag) return json(res, 404, { error: "Diese Software steht nicht im Projekt." });
      const lauf = softwareLaeufe.get(schluessel);
      if (!lokal(req)) {
        if (!brueckeVerbunden()) return json(res, 409, { error: "Programme startet der Rechner. Dafür muss die Brücke auf dem Rechner laufen." });
        if (mm[4] === "starten" && !port) return json(res, 400, { error: "Port fehlt (1024 bis 65535)." });
        softwareLaeufe.set(schluessel, { ...(lauf || {}), laeuft: mm[4] === "stoppen" ? false : !!lauf?.laeuft, angefragt: mm[4] === "starten", start: Date.now(), port, ausgabe: "", bruecke: true });
        brueckeAuftrag(id, "software", "", { sid, aktion: mm[4], datei: String(eintrag.datei || ""), port });
        return json(res, 202, { laeufe: stande() });
      }
      if (mm[4] === "stoppen") {
        try { lauf?.kind?.kill(); } catch { /* schon beendet */ }
        if (lauf) Object.assign(lauf, { laeuft: false, ausgabe: "" });
        return json(res, 200, { laeufe: stande() });
      }
      if (lauf?.laeuft) return json(res, 200, { laeufe: stande() });
      const datei = softwareDatei(id, eintrag);
      if (!datei) return json(res, 400, { error: "Die Datei muss eine Python-Datei im Ordner „software“ des Projekts sein." });
      if (!port) return json(res, 400, { error: "Port fehlt (1024 bis 65535)." });
      const neu = { laeuft: true, start: Date.now(), ausgabe: "", port };
      softwareLaeufe.set(schluessel, neu);
      const kind = spawn(process.env.PYTHON || "python", ["-u", datei, String(port)], { cwd: ordner(id), windowsHide: true });
      neu.kind = kind;
      const mit = d => { neu.ausgabe = (neu.ausgabe + d.toString()).slice(-2000); };
      kind.stdout.on("data", mit);
      kind.stderr.on("data", mit);
      kind.on("error", e => { neu.laeuft = false; neu.ausgabe += `Python ließ sich nicht starten: ${e.message}`; });
      kind.on("close", () => { neu.laeuft = false; neu.ende = Date.now(); });
      return json(res, 202, { laeufe: stande() });
    }

    // Eigene Platine (elektronik.platinen): mit KiCad und Freerouting auf diesem Rechner erzeugen, Fertigungsdateien laden
    if (mm[2] === "platine" && mm[3]) {
      const pid = decodeURIComponent(mm[3]);
      if (!/^[\w-]{1,40}$/.test(pid)) return json(res, 400, { error: "Ungültige Platinen-ID" });
      const schluessel = `${id}:${pid}`;
      if (mm[4] === "bauen" && m === "POST") {
        if (!lokal(req)) {
          // Online: KiCad läuft auf dem Rechner des Inhabers – die Brücke erzeugt die Platine dort und meldet sich zurück
          if (!brueckeVerbunden()) return json(res, 409, { error: "Platinen erzeugt der Rechner mit KiCad. Dafür muss die Brücke auf dem Rechner laufen." });
          if (platinenLaeufe.get(schluessel)?.laeuft) return json(res, 409, { error: "Die Platine wird gerade erzeugt." });
          platinenLaeufe.set(schluessel, { laeuft: true, start: Date.now(), ausgabe: "", ok: null, bruecke: true });
          brueckeAuftrag(id, "platine", "", { pid });
          return json(res, 202, { laeuft: true });
        }
        const py = platinePython();
        if (!py) return json(res, 500, { error: "KiCad ist auf diesem Rechner nicht installiert." });
        const lauf = platinenLaeufe.get(schluessel);
        if (lauf?.laeuft) return json(res, 409, { error: "Die Platine wird gerade erzeugt." });
        const neu = { laeuft: true, start: Date.now(), ausgabe: "", ok: null };
        platinenLaeufe.set(schluessel, neu);
        const kind = spawn(py, [PLATINE_SKRIPT, ordner(id), pid], { windowsHide: true });
        const mit = d => { neu.ausgabe = (neu.ausgabe + d.toString()).slice(-4000); };
        kind.stdout.on("data", mit);
        kind.stderr.on("data", mit);
        kind.on("error", e => { neu.laeuft = false; neu.ok = false; neu.ausgabe += String(e); });
        kind.on("close", code => { neu.laeuft = false; neu.ok = code === 0; neu.ende = Date.now(); });
        return json(res, 202, { laeuft: true });
      }
      if (!mm[4] && m === "GET") {
        const rel = url.searchParams.get("datei");
        if (!rel) {
          const lauf = platinenLaeufe.get(schluessel);
          // Meldet sich die Brücke nicht zurück (Rechner aus, Brücke beendet), gilt der Lauf nach 6 Minuten als gescheitert
          if (lauf?.laeuft && lauf.bruecke && Date.now() - lauf.start > 6 * 60000) Object.assign(lauf, { laeuft: false, ok: false, ende: Date.now(), ausgabe: "Die Brücke hat sich nicht zurückgemeldet. Läuft sie auf dem Rechner?" });
          return json(res, 200, { moeglich: lokal(req) ? !!platinePython() : brueckeVerbunden(), ueberBruecke: !lokal(req), laeuft: !!lauf?.laeuft, ok: lauf?.ok ?? null, sekunden: lauf ? Math.round(((lauf.ende || Date.now()) - lauf.start) / 1000) : 0, fehler: lauf && lauf.ok === false ? lauf.ausgabe.slice(-600) : "" });
        }
        // Download: nur Dateien dieser Platine unter dateien/platinen/<id>/
        const typ = { ".zip": "application/zip", ".csv": "text/csv; charset=utf-8", ".kicad_pcb": "application/octet-stream", ".kicad_pro": "application/json", ".glb": "model/gltf-binary" }[path.extname(rel).toLowerCase()];
        const basis = path.resolve(ordner(id), "dateien", "platinen", pid), ziel = path.resolve(ordner(id), String(rel).split("\\").join("/"));
        if (!typ || !ziel.startsWith(basis + path.sep) || !fs.existsSync(ziel) || !fs.statSync(ziel).isFile()) return json(res, 404, { error: "Datei nicht gefunden" });
        return send(res, 200, fs.readFileSync(ziel), { "Content-Type": typ, "Content-Disposition": `attachment; filename="${path.basename(ziel).replace(/[^\w.\-]/g, "_")}"`, "Cache-Control": "no-store" });
      }
      return null;
    }

    if (mm[2] === "dateien") {
      if (!mm[3]) {
        if (m === "GET") return json(res, 200, dateiListe(id));
        if (m === "POST") {
          const d = await readJson(req, Math.ceil(MAX_FILE * 1.4));
          const buf = Buffer.from(String(d.data || ""), "base64");
          if (!buf.length) return json(res, 400, { error: "Die Datei ist leer." });
          if (buf.length > MAX_FILE) return json(res, 413, { error: "Die Datei ist größer als 30 MB." });
          fs.mkdirSync(dateiOrdner(id), { recursive: true });
          const wunsch = safeName(d.name), ext = path.extname(wunsch), stamm = wunsch.slice(0, wunsch.length - ext.length);
          let name = wunsch;
          for (let n = 2; fs.existsSync(path.join(dateiOrdner(id), name)); n++) name = `${stamm} (${n})${ext}`;
          fs.writeFileSync(path.join(dateiOrdner(id), name), buf);
          return json(res, 201, { name });
        }
        return null;
      }
      const name = safeName(decodeURIComponent(mm[3])), ziel = path.join(dateiOrdner(id), name);
      if (name !== decodeURIComponent(mm[3]) || !fs.existsSync(ziel)) return json(res, 404, { error: "Datei nicht gefunden" });
      if (m === "GET") {
        const typ = INLINE[path.extname(name).toLowerCase()];
        return send(res, 200, fs.readFileSync(ziel), { "Content-Type": typ || "application/octet-stream", "Cache-Control": "no-store",
          "Content-Disposition": `${typ ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(name)}` });
      }
      if (m === "DELETE") { fs.unlinkSync(ziel); return json(res, 200, { ok: true }); }
    }
    return null;
  }

  return { api, DIR };
}
