# Großer Prüfbericht – Website-Prüfkriterien vor Go-Live

Stand: 29.11.2026 · Vincent Reeder · Prüfstufe „groß“ (Baukasten: Qualität & Sicherheit L – Abnahmeprüfung)

Dieser Katalog ist der feste Prüfrahmen für jeden großen Prüfbericht, bevor eine Website oder Web-App an einen Kunden geht. Er wird laufend erweitert: Jeder Fehler, der nachträglich auffällt, kommt unten unter „Nachträglich gefunden“ dazu und wird danach als fester Prüfpunkt in die passende Kategorie übernommen.

Jeder Prüfpunkt hat eine feste Nummer (z. B. `1.1`). Im Bericht wird jeder Punkt mit dieser Nummer, einem Status und einem Nachweis aufgeführt.

## 0. So wird geprüft

- **Status pro Punkt:** ✅ erfüllt · 🟡 teilweise oder unklar · ❌ nicht erfüllt · ➖ nicht relevant (mit Begründung, z. B. „kein Shop“).
- **Nachweis ist Pflicht:** Dateipfad plus Funktion oder CSS-Selektor, getestete Gerätebreite, Browser, Screenshot oder Messwert. Nichts gilt als geprüft, nur weil der Code „so aussieht“. Wo nur ein echtes Gerät Klarheit bringt, steht das im Bericht.
- **Priorität:** Punkte mit **(K.O.)** blockieren den Go-Live. Alle anderen werden behoben oder bewusst mit Begründung zurückgestellt.
- **Prüfmatrix:** Breiten 320, 360, 375, 390, 414, 430 px (Handy), 768 und 1024 px (Tablet, hoch und quer), 1280, 1440, 1920 px und ein sehr breiter Monitor (2560 px). Browser: Safari iOS, Chrome Android, Samsung Internet, Chrome, Safari macOS, Firefox, Edge. Mindestens ein echtes iPhone und ein echtes Android-Gerät, nicht nur Emulation.
- **Inhalts-Stresstest:** Jede Seite einmal mit sehr kurzen und sehr langen Texten, langen deutschen Wörtern, langen E-Mail-Adressen und URLs, fehlenden Bildern und leeren Listen prüfen.
- **Recht:** Rechtliche Punkte werden recherchiert und mit Quelle belegt, ersetzen aber keine anwaltliche Prüfung. Bei Zweifeln steht 🟡 mit Hinweis „anwaltlich klären“.

## 1. Layout und Responsive

- **1.1 Kein horizontales Scrollen (K.O.):** Auf keiner Breite lässt sich die Seite seitlich verschieben oder herauszoomen. Typische Ursachen: Dropdowns, Menüs, Tabellen, lange Wörter oder URLs, `100vw` mit Scrollbalken, negative Margins, Slider, eingebettete Karten oder Videos. Prüfung per `document.documentElement.scrollWidth > clientWidth` auf jeder Seite und in jedem geöffneten Zustand (Menü auf, Dropdown auf, Modal auf).
- **1.2 Dropdowns und Popover passen in den Bildschirm (K.O.):** Aufklappende Elemente sind nie breiter als der Viewport, öffnen nicht über den Rand hinaus und weichen am Rand automatisch aus. Auf Mobil ggf. als Vollbreite oder Bottom-Sheet.
- **1.3 Abstände Mobil vs. Desktop:** Außen- und Innenabstände sind für jede Breite eigens abgestimmt, nicht einfach vom Desktop übernommen oder zu eng gequetscht. Seitenränder auf Mobil einheitlich (z. B. 16–24 px), Abstände zwischen Sektionen kleiner als auf Desktop, aber nicht gedrängt.
- **1.4 Einheitliches Abstandssystem:** Alle Abstände folgen einer festen Skala (z. B. 4/8-px-Raster). Keine zufälligen Einzelwerte wie 13 px oder 27 px.
- **1.5 Breakpoints ohne Lücken:** Auch zwischen den Standardbreiten (z. B. 900 px, 1100 px) bricht nichts. Fenster langsam von schmal nach breit ziehen.
- **1.6 Sehr breite Bildschirme:** Inhalte haben eine maximale Breite, Texte laufen nicht über die ganze Bildschirmbreite, Hintergründe und Bilder enden sauber.
- **1.7 Querformat Handy:** Header, Menüs und Vollbild-Bereiche funktionieren auch bei geringer Höhe.
- **1.8 Raster und Karten:** Karten in einer Reihe sind gleich hoch oder bewusst unterschiedlich, Buttons stehen auf einer Linie, die letzte Reihe sieht nicht verwaist aus.
- **1.9 Ausrichtung:** Linke Kanten von Text, Bildern und Buttons fluchten. Nichts ist um wenige Pixel versetzt.
- **1.10 Reihenfolge auf Mobil:** Beim Stapeln stimmt die logische Reihenfolge (Bild und zugehöriger Text bleiben zusammen, wechselnde Bild-Text-Blöcke ergeben auf Mobil Sinn).
- **1.11 Flexbox- und Grid-Überlauf:** Elemente mit `min-width: 0` bzw. `minmax(0, 1fr)`, damit lange Inhalte Spalten nicht sprengen (häufiger Safari-Fehler).
- **1.12 Zoom:** Die Seite bleibt bei 200 % Browser-Zoom und bei vergrößerter Systemschrift benutzbar. Zoomen auf Mobil wird nie per `user-scalable=no` verboten.

## 2. Scrollen, Viewport und Ränder

- **2.1 Overscroll-Farbe (K.O.):** Beim Überscrollen oben und unten (Gummiband-Effekt, v. a. iOS) erscheint keine weiße oder schwarze Fläche, sondern die Farbe der Website. `background-color` auf `html` und `body`, passend zu Header- bzw. Footer-Farbe.
- **2.2 Browserleisten-Farbe:** `theme-color` passt zur Seite, auch im Dunkelmodus. Die Safari-Leiste oben und unten färbt sich nicht unpassend.
- **2.3 Viewport-Höhe:** Vollbild-Bereiche nutzen `svh`, `dvh` oder `lvh` statt `100vh`, damit nichts von der Browserleiste abgeschnitten wird und beim Scrollen nichts springt.
- **2.4 Safe Areas:** Bei Notch, Dynamic Island, Home-Indikator und Android-Navigationsleiste wird nichts verdeckt (`viewport-fit=cover`, `env(safe-area-inset-*)`).
- **2.5 Sticky und fixierte Elemente:** Header, Cookie-Banner, Chat-Buttons und Bottom-Bars verdecken keine Inhalte und keine Buttons. Fixierte Elemente springen nicht, wenn sich die Browserleiste ein- und ausblendet.
- **2.6 Anker-Sprünge:** Beim Klick auf Sprungmarken landet die Überschrift nicht unter dem Sticky Header (`scroll-margin-top`).
- **2.7 Scroll-Sperre bei Overlays:** Ist ein Menü oder Modal offen, scrollt der Hintergrund nicht mit. Nach dem Schließen steht die Seite wieder an derselben Stelle und nicht ganz oben.
- **2.8 Scroll-Ketten:** Scrollbare Bereiche (Modal, Liste) geben das Scrollen am Ende nicht an die Seite weiter (`overscroll-behavior: contain`).
- **2.9 Smooth Scroll und Scroll-Effekte:** Kein Scroll-Hijacking, kein Ruckeln, Effekte funktionieren auch beim schnellen Wischen.
- **2.10 Scroll-Position beim Zurückgehen:** Mit dem Zurück-Button landet man wieder an der vorherigen Stelle.
- **2.11 Doppelte Scrollbalken:** Keine verschachtelten Scrollbereiche, wo keine sein sollen.

## 3. Navigation, Menüs, Dropdowns und Overlays

- **3.1 Mobiles Menü (K.O.):** Öffnet und schließt zuverlässig, schließt nach Klick auf einen Link, lässt sich per Tippen außerhalb und mit Escape schließen, ist vollständig scrollbar, wenn es länger als der Bildschirm ist.
- **3.2 Untermenüs auf Touch:** Untermenüs, die am Desktop per Hover aufgehen, sind auf Touch-Geräten per Tippen erreichbar.
- **3.3 Aktive Seite:** Der aktuelle Menüpunkt ist markiert.
- **3.4 Alle Links funktionieren (K.O.):** Keine toten Links, keine `#`-Platzhalter, keine Links auf Staging- oder Localhost-Adressen, Logo führt zur Startseite.
- **3.5 Externe Links:** Öffnen wie gewollt, mit `rel="noopener"` bei neuem Tab.
- **3.6 Telefon, E-Mail, Adresse:** `tel:`- und `mailto:`-Links funktionieren, Adresse öffnet Karten-App, Telefonnummer im internationalen Format.
- **3.7 Modals und Popups:** Schließen-Button sichtbar und groß genug, Inhalt passt auf jedes Handy, Fokus bleibt im Modal, Escape schließt. Popups erscheinen nicht sofort beim Laden und nicht über dem Cookie-Banner.
- **3.8 Brotkrümel und Footer-Navigation:** Vorhanden, wo sinnvoll, mit korrekten Links.
- **3.9 404-Seite:** Eigene, gestaltete Fehlerseite mit Weg zurück, liefert echten 404-Statuscode.
- **3.10 Zurück-Button des Browsers:** Funktioniert in Einseiten-Apps und öffnet kein Menü oder Modal neu.

## 4. Formulare und Tastatur

- **4.1 Formular kommt wirklich an (K.O.):** Testabsendung auf der Live-Seite, nicht nur in der Vorschau. Die Nachricht kommt beim richtigen Empfänger an, landet nicht im Spam, und die Erfolgsmeldung erscheint nur bei echtem Erfolg.
- **4.2 Eingabefeld über der Tastatur (K.O.):** Beim Antippen bleibt das Feld sichtbar, auch ganz unten auf der Seite, in Modals und in fixierten Leisten.
- **4.3 Mitwachsende Textfelder:** Mehrzeilige Felder wachsen mit oder scrollen sauber, Text rutscht nicht unter die Tastatur.
- **4.4 Kein Auto-Zoom auf iOS:** Schrift in Eingabefeldern mindestens 16 px.
- **4.5 Richtige Tastatur:** `type` und `inputmode` passend (E-Mail, Telefon, Zahl, PLZ), sinnvolles `autocomplete` für Name, Adresse, E-Mail. Keine automatische Großschreibung oder Autokorrektur in E-Mail-Feldern.
- **4.6 Labels:** Jedes Feld hat ein sichtbares Label. Platzhaltertext ersetzt kein Label.
- **4.7 Validierung:** Verständliche Fehlermeldung direkt am Feld, nicht nur rote Farbe. Eingaben bleiben bei Fehlern erhalten.
- **4.8 Prüfung auch auf dem Server:** Pflichtfelder und Formate werden serverseitig geprüft, nicht nur im Browser.
- **4.9 Doppelt absenden:** Doppelklick erzeugt keine doppelte Anfrage, Button zeigt Ladezustand und ist währenddessen gesperrt.
- **4.10 Spamschutz:** Honeypot, Rate-Limit oder datenschutzfreundliches Captcha. Kein Google reCAPTCHA ohne Einwilligung.
- **4.11 Datenschutzhinweis am Formular:** Kurzer Hinweis mit Link zur Datenschutzerklärung. Einwilligungs-Checkboxen nie vorausgefüllt.
- **4.12 Bestätigungsmail:** Falls vorhanden, korrekt formatiert, mit richtigem Absender und ohne Platzhalter.
- **4.13 Datei-Uploads:** Typ und Größe werden geprüft, Fortschritt ist sichtbar, Fehler werden erklärt.
- **4.14 Datum, Uhrzeit, Auswahlfelder:** Bedienbar auf Touch, deutsches Format (TT.MM.JJJJ), Auswahllisten nicht breiter als der Bildschirm.

## 5. Typografie und Zeilenumbrüche

- **5.1 Keine abgeschnittenen Wörter (K.O.):** Kein Text läuft aus Containern, Buttons oder Karten heraus.
- **5.2 Silbentrennung:** Lange deutsche Wörter werden sauber getrennt (`lang="de"`, `hyphens: auto`, ggf. `&shy;` an Schlüsselstellen). Keine Trennung in Markennamen.
- **5.3 Einzelne Wörter in der letzten Zeile:** Keine verwaisten Wörter in Überschriften (`text-wrap: balance` für Überschriften, `pretty` für Fließtext).
- **5.4 Geschützte Leerzeichen:** Kein Umbruch zwischen Zahl und Einheit („30 min“, „1,1 Mio. €“), bei Telefonnummern und bei „z. B.“.
- **5.5 Lesbarkeit:** Fließtext auf Mobil mindestens 16 px, Zeilenlänge ca. 45–75 Zeichen, Zeilenhöhe ca. 1,4–1,6.
- **5.6 Klare Hierarchie:** Überschriften-Größen folgen einer festen Skala und unterscheiden sich deutlich.
- **5.7 Schriften laden sauber:** Kein unsichtbarer Text und kein starkes Springen beim Laden (`font-display`, passende Fallback-Schrift), nur benötigte Schnitte, Umlaute und ß im Zeichensatz.
- **5.8 Typografische Zeichen:** Deutsche Anführungszeichen „…“, echte Gedankenstriche, korrektes Dezimal- und Tausendertrennzeichen (1.234,56 €).
- **5.9 Groß- und Kleinschreibung:** Einheitlich bei Buttons und Überschriften, keine englische Title-Case-Schreibweise auf deutschen Seiten.

## 6. Visuelles Design und Konsistenz

- **6.1 Design-System:** Farben, Schriftgrößen, Abstände, Radien und Schatten kommen aus festen Variablen. Keine hart codierten Ausreißer.
- **6.2 Kontrast (K.O.):** Text mindestens 4,5 : 1, großer Text und Bedienelemente mindestens 3 : 1. Typische KI-Fehler: hellgrauer Text auf Weiß, weißer Text auf hellen Bildern, Text über Verläufen.
- **6.3 Buttons einheitlich:** Gleiche Button-Arten sehen überall gleich aus, haben gleiche Höhe, Hover-, Fokus-, Aktiv- und Deaktiviert-Zustand.
- **6.4 Icons:** Ein einheitlicher Icon-Stil, gleiche Strichstärke und Größe, scharf auf allen Bildschirmen (SVG).
- **6.5 Dunkelmodus:** Entweder sauber unterstützt oder bewusst festgelegt (`color-scheme`). Prüfen, dass Browser im Dunkelmodus keine Farben automatisch umkehren.
- **6.6 Markenidentität:** Logo, Farben und Schriften entsprechen den Vorgaben des Kunden. Logo in ausreichender Auflösung, nicht verzerrt.
- **6.7 Visuelle Ruhe:** Nicht zu viele Akzentfarben, Schatten, Rahmen und Effekte gleichzeitig.
- **6.8 Favicon und App-Icons:** Favicon (auch auf dunklen Tabs erkennbar), Apple-Touch-Icon und Manifest-Icons vorhanden.

## 7. Typische KI-Design-Merkmale („generischer Look“)

- **7.1 Standard-Lila-Verlauf:** Kein lila-blauer Verlauf und kein Indigo-Standardbutton, wenn das nicht zur Marke gehört.
- **7.2 Emojis als Icons:** Keine Emojis (🚀✨⚡) als Feature-Icons, Aufzählungszeichen oder Menüpunkte.
- **7.3 Schablonen-Aufbau:** Nicht automatisch „Hero mit Verlauf + drei Karten mit Icons + Preistabelle + FAQ“. Aufbau folgt Inhalt und Ziel des Kunden.
- **7.4 Standardschrift ohne Entscheidung:** Schrift bewusst gewählt, nicht automatisch Inter oder Roboto für alles.
- **7.5 Effekte ohne Zweck:** Kein Glassmorphism, keine schwebenden 3D-Blobs, keine Animation, die nur dekoriert.
- **7.6 Erfundene Dashboards und Zahlen:** Keine Fantasie-Grafiken oder Platzhalter-Statistiken.
- **7.7 KI-Bilder:** Auf typische Fehler prüfen (Hände, Schrift auf Schildern, verschwimmende Hintergründe, unnatürliche Gesichter). Echte Fotos des Kunden bevorzugen.
- **7.8 Floskeln:** Keine austauschbaren Werbesätze („Entfesseln Sie Ihr Potenzial“, „innovative Lösungen“). Texte sind konkret und klingen nach dem Kunden.

## 8. Bilder, Videos und Medien

- **8.1 Keine verzerrten Bilder:** Seitenverhältnis stimmt, `object-fit` sinnvoll, Bildausschnitt auf Mobil zeigt das Wichtige.
- **8.2 Scharf, aber leicht:** WebP oder AVIF, passende Größen per `srcset`, keine 5-MB-Fotos, scharf auf Retina-Bildschirmen.
- **8.3 Feste Größen:** `width` und `height` bzw. `aspect-ratio` gesetzt, damit nichts beim Laden springt.
- **8.4 Lazy Loading richtig:** Bilder weiter unten verzögert laden, das Hauptbild oben aber nicht.
- **8.5 Alt-Texte:** Inhaltsbilder mit aussagekräftigem Alt-Text, Deko-Bilder mit leerem `alt=""`.
- **8.6 Fehlende Bilder:** Kein kaputtes Bild-Symbol.
- **8.7 Videos:** Kein Autoplay mit Ton, auf iOS `playsinline`, Vorschaubild, Untertitel bei Sprache, YouTube oder Vimeo erst nach Einwilligung bzw. mit Zwei-Klick-Lösung.
- **8.8 Karten:** Google Maps erst nach Einwilligung oder als statisches Bild mit Link.
- **8.9 Platzhalterbilder:** Keine Stock-Platzhalter oder Zufallsbilder mehr auf der Live-Seite.

## 9. Interaktion, Animation und Zustände

- **9.1 Alle Zustände gestaltet:** Laden, leer, Fehler, Erfolg und „keine Ergebnisse“, nicht nur der Idealfall.
- **9.2 Tippflächen:** Mindestens 44 × 44 px empfohlen (WCAG-Minimum 24 × 24 px), genug Abstand zwischen Links.
- **9.3 Hover auf Touch:** Hover-Effekte bleiben auf Touch nicht hängen, wichtige Infos sind nicht nur per Hover erreichbar.
- **9.4 Fokus sichtbar:** Jedes klickbare Element hat einen deutlich sichtbaren Fokus-Rahmen.
- **9.5 Feedback:** Jeder Klick hat sichtbare Reaktion. Nichts sieht klickbar aus, was es nicht ist, und umgekehrt.
- **9.6 Animationen:** Dezent, flüssig (`transform` und `opacity`), respektieren `prefers-reduced-motion`. Kein Flackern.
- **9.7 Slider und Karussells:** Wischbar, nicht zu schnell, mit Pause, nicht einzige Stelle für wichtige Infos.
- **9.8 Akkordeons und Tabs:** Öffnen zuverlässig, Inhalt für Suchmaschinen und Screenreader vorhanden.
- **9.9 Kopier- und Teilen-Buttons:** Funktionieren auf iOS und Android.

## 10. Inhalte und Texte

- **10.1 Keine Platzhalter (K.O.):** Kein Lorem ipsum, kein „TODO“, kein „Max Mustermann“, keine Beispiel-Telefonnummern, kein veraltetes „© 2024“, keine englischen Reste.
- **10.2 Keine erfundenen Fakten (K.O.):** Keine von der KI ausgedachten Zahlen, Kundenzahlen, Auszeichnungen, Zertifikate, Partner-Logos, Zitate oder Bewertungen. Jede Zahl stammt vom Kunden oder hat eine Quelle.
- **10.3 Rechtschreibung und Grammatik:** Komplett geprüft, einheitliche Anrede (Sie oder Du), einheitliche Schreibweisen.
- **10.4 Aktuelle Daten:** Öffnungszeiten, Preise, Adressen, Team und Leistungen stimmen und sind vom Kunden freigegeben.
- **10.5 Klare Handlungsaufforderung:** Auf jeder wichtigen Seite ist klar, was der Besucher tun soll, und der Weg dahin funktioniert.
- **10.6 Tonalität und Gendern:** Nach Wunsch des Kunden, aber einheitlich.

## 11. Typische KI-Programmierfehler (Funktion)

- **11.1 Schein-Funktionen (K.O.):** Buttons, Filter, Suche, Login oder Formulare, die nur so aussehen, als würden sie funktionieren. Jede Funktion wird einmal komplett durchgespielt.
- **11.2 Vorschau vs. Live:** Was lokal oder in der Vorschau funktioniert, wird auf der Live-Domain erneut getestet. Umgebungsvariablen, API-Schlüssel, Datenbankrechte und Weiterleitungs-URLs sind für die Produktion gesetzt.
- **11.3 Erfolgsmeldung ohne Erfolg:** Die Seite meldet „Gesendet“, obwohl der Server einen Fehler zurückgibt.
- **11.4 Fehler als leere Ergebnisse:** Ein Serverfehler wird nicht als „Keine Einträge“ angezeigt, sondern als Fehler gemeldet.
- **11.5 Fehlende Fehlerbehandlung:** Jeder Netzwerkaufruf fängt Fehler ab und zeigt eine verständliche Meldung.
- **11.6 Fehlende Ladezustände:** Beim Laden erscheinen Platzhalter statt leerer Bereiche oder springender Inhalte.
- **11.7 Erfundene Funktionen und Bibliotheken:** Alle Pakete, Funktionen und APIs existieren in der eingesetzten Version.
- **11.8 Doppelte Datensätze und Race Conditions:** Mehrfachklicks, paralleles Absenden und langsames Netz erzeugen keine doppelten Einträge.
- **11.9 Regressionen:** Neue Änderungen haben nichts Funktionierendes kaputt gemacht. Nach jeder größeren Änderung werden die Kernabläufe erneut getestet.
- **11.10 Client-Routing:** Direktaufruf und Neuladen jeder Unterseite funktioniert, Links lassen sich in neuem Tab öffnen.
- **11.11 Konsole sauber:** Keine Fehler oder Warnungen, keine `console.log`-Reste mit Daten.
- **11.12 Reste entfernt:** Keine ungenutzten Seiten, Testdaten, Demo-Konten, auskommentierten Blöcke oder Debug-Schalter.
- **11.13 Zeitzonen und Formate:** Datum, Uhrzeit, Währung und Zahlen in deutschem Format und richtiger Zeitzone.
- **11.14 Langsames Netz:** Seite bleibt bei schlechter Verbindung verständlich (Test mit Netzwerk-Drosselung).

## 12. Sicherheit

- **12.1 Keine Geheimnisse im Frontend (K.O.):** Keine API-Schlüssel, Passwörter oder Datenbank-Zugangsdaten im Quellcode oder in öffentlichen Variablen (`NEXT_PUBLIC_`, `VITE_`). Keine `.env`-Dateien im Repository.
- **12.2 Rechte auf dem Server (K.O.):** Zugriffsprüfungen passieren auf dem Server, nicht nur durch Ausblenden im Frontend. Jede Abfrage nach ID prüft, ob der Nutzer diese Daten sehen darf.
- **12.3 Datenbankregeln:** Keine offenen Tabellen (z. B. Supabase Row Level Security aktiv, Firebase-Regeln nicht öffentlich).
- **12.4 Login:** Sitzungen laufen ab, Passwort-Reset ist sicher, Login-Prüfung schlägt bei Fehlern „zu“ statt „auf“, Schutz gegen massenhaftes Durchprobieren.
- **12.5 Eingaben absichern:** Schutz gegen SQL-Injection (keine zusammengesetzten SQL-Strings) und Cross-Site-Scripting bei Nutzerinhalten.
- **12.6 HTTPS und Sicherheits-Header:** HTTPS mit Weiterleitung, HSTS, Content-Security-Policy, `X-Content-Type-Options`, Schutz vor Einbettung (`frame-ancestors`), `Referrer-Policy`. Prüfung z. B. mit securityheaders.com.
- **12.7 Cookies:** Sitzungs-Cookies mit `Secure`, `HttpOnly` und `SameSite`.
- **12.8 Abhängigkeiten:** Keine bekannten Sicherheitslücken (`npm audit`), CMS und Plugins aktuell.
- **12.9 Admin-Bereich:** Geschützt, starke Passwörter, Zwei-Faktor-Anmeldung.
- **12.10 Fehlermeldungen:** Zeigen Nutzern keine technischen Details.
- **12.11 Uploads:** Werden geprüft und nicht ausführbar gespeichert.

## 13. Performance

- **13.1 Core Web Vitals:** LCP unter 2,5 s, INP unter 200 ms, CLS unter 0,1, gemessen mobil.
- **13.2 PageSpeed:** Lighthouse mobil möglichst 90+ in Leistung, Barrierefreiheit, Best Practices und SEO.
- **13.3 Gewicht:** Keine überflüssigen Skripte, Schriften und Bibliotheken. Minimiert, Caching und Komprimierung aktiv.
- **13.4 Drittanbieter:** Chat-Widgets, Tracking und Einbettungen bremsen nicht und laden erst nach Einwilligung.
- **13.5 Kein Layout-Springen:** Banner, Bilder, Schriften und nachgeladene Inhalte verschieben nichts.

## 14. Browser und Geräte

- **14.1 Testmatrix abgearbeitet:** Alle Browser und Breiten aus Abschnitt 0 geprüft und im Bericht dokumentiert.
- **14.2 Safari-Eigenheiten:** Datumsfelder, `position: sticky` in Containern mit `overflow`, Flexbox-Abstände, Videos, Backdrop-Filter, Formular-Styling.
- **14.3 Druckansicht:** Wichtige Seiten (Preise, Anfahrt, Speisekarte) drucken sinnvoll.

## 15. SEO technisch

- **15.1 Indexierung (K.O.):** Live-Seite nicht auf `noindex`, `robots.txt` sperrt nichts Wichtiges. Staging- und Testseiten gesperrt und nicht indexiert.
- **15.2 Eine Domain:** Nur eine Variante (mit oder ohne www, nur HTTPS), alle anderen per 301 weitergeleitet, keine Weiterleitungsketten.
- **15.3 Weiterleitungen bei Relaunch (K.O.):** Alte URLs leiten auf passende neue Seiten weiter.
- **15.4 Titel und Beschreibung:** Jede Seite mit eigenem Title (ca. 50–60 Zeichen) und eigener Meta-Description (ca. 140–160 Zeichen), keine Duplikate.
- **15.5 Überschriften:** Genau eine H1 pro Seite, logische H2/H3-Struktur.
- **15.6 Canonical:** Korrekt, zeigt auf die Live-Domain.
- **15.7 Sitemap:** `sitemap.xml` aktuell und in der Google Search Console eingereicht.
- **15.8 URL-Struktur:** Sprechend, kurz, einheitlich klein geschrieben.
- **15.9 Strukturierte Daten:** Schema.org passend (LocalBusiness, Organization, Product, FAQ, Breadcrumb), fehlerfrei im Rich-Results-Test.
- **15.10 Sprache:** `lang="de"`, bei mehreren Sprachen vollständiges `hreflang`.
- **15.11 Rendering:** Wichtige Inhalte stehen im HTML und werden nicht nur per JavaScript nachgeladen.
- **15.12 Interne Verlinkung:** Wichtige Seiten intern verlinkt, keine verwaisten Seiten, aussagekräftige Linktexte.
- **15.13 Statuscodes:** Keine 404 oder 500 auf internen Links, Fehlerseiten liefern echte Fehlercodes.

## 16. SEO inhaltlich, lokal und KI-Suche

- **16.1 Suchbegriffe:** Jede Seite hat ein klares Thema und deckt die Begriffe ab, nach denen Kunden suchen.
- **16.2 Einzigartige Inhalte:** Keine kopierten Texte von anderen Seiten, keine doppelten Texte auf mehreren Unterseiten.
- **16.3 Lokale SEO:** Name, Adresse und Telefonnummer überall identisch, Google-Unternehmensprofil verknüpft und gepflegt, Ort in Titeln und Texten, wo sinnvoll.
- **16.4 Vertrauen:** Echte Personen, Qualifikationen, Referenzen und Kontaktmöglichkeiten sichtbar.
- **16.5 KI-Suche:** Klare Antworten auf typische Kundenfragen und saubere Struktur, damit Inhalte auch in KI-Antworten (Google AI Overviews, ChatGPT) gefunden werden. Optional `llms.txt`.
- **16.6 Bilder-SEO:** Sprechende Dateinamen und Alt-Texte.

## 17. Teilen und Social Media

- **17.1 Link-Vorschau:** Open-Graph-Titel, -Beschreibung und -Bild (1200 × 630 px) für jede wichtige Seite, getestet in WhatsApp, LinkedIn, Facebook und iMessage.
- **17.2 Social-Links:** Zeigen auf die richtigen Profile des Kunden, nicht auf Platzhalter.
- **17.3 Social-Plugins:** Keine eingebetteten Like-Buttons oder Feeds, die ohne Einwilligung Daten senden.

## 18. Barrierefreiheit (WCAG 2.2 AA, BFSG)

- **18.1 BFSG-Pflicht klären:** Seit 28.06.2025 müssen viele Websites, über die Verbraucher Verträge schließen (Shops, Buchungen, Online-Verträge), barrierefrei sein. Kleinstunternehmen (unter 10 Beschäftigte und höchstens 2 Mio. € Umsatz) sind bei Dienstleistungen ausgenommen. Pro Kunde klären und im Bericht festhalten.
- **18.2 Barrierefreiheitserklärung:** Vorhanden und verlinkt, wenn das BFSG greift.
- **18.3 Tastatur:** Gesamte Seite inkl. Menü, Formularen und Modals nur mit Tastatur bedienbar, logische Tab-Reihenfolge, „Zum Inhalt springen“-Link.
- **18.4 Screenreader:** Kurztest mit VoiceOver und TalkBack. Buttons und Icons haben verständliche Namen.
- **18.5 Struktur:** Überschriften, Listen und Bereiche (`header`, `nav`, `main`, `footer`) semantisch korrekt.
- **18.6 Formulare:** Labels vorhanden, Fehlermeldungen werden angesagt, Pflichtfelder gekennzeichnet.
- **18.7 Farbe nicht allein:** Informationen werden nicht nur über Farbe vermittelt.
- **18.8 Bewegung:** Nichts blinkt, `prefers-reduced-motion` wird respektiert, automatisch laufende Inhalte sind pausierbar.
- **18.9 Videos:** Untertitel bzw. Transkript.
- **18.10 Automatischer Test:** axe oder WAVE ohne schwere Fehler. Ersetzt nicht die manuelle Prüfung.
- **18.11 Keine Overlay-Tools als Ersatz:** Barrierefreiheits-Widgets ersetzen keine echte Umsetzung.

## 19. Recht: Pflichtangaben und Datenschutz

- **19.1 Impressum (K.O.):** Vollständig nach § 5 DDG (Name, Rechtsform, Vertretungsberechtigte, ladungsfähige Anschrift, E-Mail und schnelle zweite Kontaktmöglichkeit, Register und Registernummer, USt-IdNr., bei reglementierten Berufen Kammer, Berufsbezeichnung und Berufsordnung). Von jeder Seite mit höchstens zwei Klicks erreichbar, auch auf Mobil. Kein Verweis mehr auf das alte TMG.
- **19.2 Datenschutzerklärung (K.O.):** Passt genau zu dem, was die Seite wirklich einsetzt (Hosting, Formulare, Analytics, Schriften, Karten, Videos, Chat, Newsletter, Zahlung). Keine Abschnitte für ungenutzte Dienste, keine fehlenden für genutzte.
- **19.3 Cookie-Banner (K.O.):** Nur nötig bei nicht notwendigen Cookies oder Diensten (§ 25 TDDDG). Dann: Ablehnen auf der ersten Ebene so einfach wie Akzeptieren, keine vorausgewählten Häkchen, keine Tracking- oder Marketing-Skripte vor der Einwilligung, jederzeit widerrufbar (Link im Footer). Banner verdeckt auf Mobil nicht Impressum und Datenschutz.
- **19.4 Keine Datenübertragung vor Einwilligung:** Mit leerem Browser und Netzwerk-Tab prüfen, dass vor dem Klick nichts an Google, Meta & Co. geht.
- **19.5 Google Fonts und CDNs:** Schriften lokal einbinden. Dynamisch geladene Google Fonts führten bereits zu Urteilen und Abmahnwellen.
- **19.6 Auftragsverarbeitung:** AV-Verträge mit Hoster, Formular-Dienst, Newsletter-Tool und Analytics vorhanden. Bei US-Diensten die Grundlage der Datenübermittlung prüfen.
- **19.7 Newsletter:** Double-Opt-in, Abmeldelink, keine Einwilligung versteckt in anderen Formularen.
- **19.8 Pauschaler Haftungsausschluss:** Keine Disclaimer, die pauschal jede Verantwortung für Inhalte ausschließen. Solche Klauseln gelten als wettbewerbswidrig.
- **19.9 Veraltete Pflichtlinks:** Früheren Link zur EU-Streitschlichtungsplattform entfernen (Plattform eingestellt). Hinweis zur Verbraucherschlichtung nach VSBG prüfen, wenn der Kunde mehr als 10 Beschäftigte hat.

## 20. Recht: Werbeaussagen und Versprechen

- **20.1 Keine irreführenden Aussagen (K.O.):** Jede Behauptung ist wahr und belegbar (§ 5 UWG). Die KI prüft jede Aussage einzeln und markiert alles, wofür kein Beleg vom Kunden vorliegt.
- **20.2 Superlative und Alleinstellung:** „Der beste“, „Nr. 1“, „führend“, „günstigster“, „einzigartig“ nur mit Nachweis.
- **20.3 Garantien und Erfolgsversprechen:** „Garantiert“, „100 % Erfolg“, „ohne Risiko“, „Geld zurück“ nur, wenn wirklich so angeboten und mit klaren Bedingungen.
- **20.4 Selbstverständlichkeiten:** Gesetzliche Rechte (Gewährleistung, Widerrufsrecht) nicht als besonderen Vorteil bewerben.
- **20.5 Siegel, Testurteile, Auszeichnungen:** Nur echte und aktuelle, mit Fundstelle. Keine erfundenen „Qualitätssiegel“.
- **20.6 Umweltaussagen (seit 27.09.2026 verschärft):** Allgemeine Begriffe wie „umweltfreundlich“, „nachhaltig“, „grün“, „klimaneutral“, „ökologisch“ nur mit konkretem Nachweis. Klimaneutral-Aussagen für Produkte auf Basis von CO₂-Kompensation sind verboten. Nachhaltigkeitssiegel nur mit Zertifizierungssystem.
- **20.7 Kundenbewertungen und Testimonials (K.O., wenn vorhanden):** Nur echte Bewertungen mit Einwilligung. Nach § 5b Abs. 3 UWG muss gut sichtbar bei den Bewertungen stehen, ob und wie die Echtheit geprüft wird, auch bei eingebundenen Google-Bewertungen. Nie „verifiziert“ oder „echt“ behaupten ohne Prüfung. Keine KI-generierten Bewertungen.
- **20.8 Preise:** Gegenüber Verbrauchern Gesamtpreise inkl. Mehrwertsteuer (PAngV), ggf. Grundpreis und Versandkosten. Bei Rabatt mit Streichpreis: niedrigster Preis der letzten 30 Tage als Referenz. „Ab“-Preise nur, wenn wirklich erhältlich.
- **20.9 Countdowns und Knappheit:** Keine falschen Countdowns, künstliche Knappheit („Nur noch 2 frei!“) oder erfundene Besucherzahlen.
- **20.10 Dark Patterns:** Keine versteckten Kosten, vorausgewählten Zusatzoptionen oder absichtlich versteckten Ablehnen-Buttons.
- **20.11 Vergleichende Werbung:** Konkurrenten nur sachlich, nachprüfbar und nicht herabsetzend vergleichen.
- **20.12 Werbung erkennbar:** Gesponserte Inhalte und Affiliate-Links gekennzeichnet.

## 21. Recht: Branchen mit Sonderregeln

- **21.1 Gesundheit (Physiotherapie, Ärzte, Heilpraktiker, Kosmetik mit Heilversprechen):** Heilmittelwerbegesetz beachten. Keine Aussage, dass ein Behandlungserfolg sicher eintritt, keine wissenschaftlich nicht belegten Wirkversprechen, keine Werbung für Fernbehandlung, Vorsicht mit Patientenstimmen, Vorher-Nachher-Bildern und angstmachenden Aussagen. Berufsrecht und Berufsbezeichnungen prüfen.
- **21.2 Lebensmittel und Nahrungsergänzung:** Nur zugelassene gesundheitsbezogene Angaben (Health-Claims-Verordnung), Allergenkennzeichnung bei Speisekarten und Lieferdiensten.
- **21.3 Alkohol, Tabak, Glücksspiel:** Jugendschutz und Werbebeschränkungen.
- **21.4 Anwälte, Steuerberater, Architekten:** Berufsrechtliche Werbegrenzen und Pflichtangaben.
- **21.5 Finanzen, Versicherungen, Immobilien:** Pflichtangaben wie Erlaubnis, Vermittlerregister oder Energieausweis-Angaben in Immobilienanzeigen.
- **21.6 Recherchepflicht:** Bei jeder neuen Branche recherchiert die KI die geltenden Sonderregeln mit Quelle und ergänzt diesen Abschnitt.

## 22. Recht: Online-Verträge, Shops und Buchungen

- **22.1 Bestellbutton:** Eindeutig beschriftet, z. B. „zahlungspflichtig bestellen“ (§ 312j BGB). Vorher alle wesentlichen Infos und der Gesamtpreis sichtbar.
- **22.2 Widerrufsbutton (seit 19.06.2026):** Bei Online-Verträgen mit Verbrauchern eine gut lesbare, jederzeit erreichbare Schaltfläche „Vertrag widerrufen“ (§ 356a BGB), zweistufig, mit Eingangsbestätigung. Widerrufsbelehrung und Datenschutzerklärung entsprechend angepasst.
- **22.3 Kündigungsbutton:** Bei Abos und Dauerverträgen „Verträge hier kündigen“ (§ 312k BGB). Nicht mit dem Widerrufsbutton verwechseln.
- **22.4 Neue Informationspflichten seit 27.09.2026:** Angaben zu Gewährleistung und Garantien sowie zu umweltfreundlichen Lieferoptionen (soweit vorhanden) prüfen.
- **22.5 AGB, Widerrufsbelehrung, Versand- und Zahlungsinfos:** Vorhanden, aktuell, passend zum Geschäftsmodell, nicht von anderen kopiert.
- **22.6 Bestellbestätigung:** Per E-Mail mit Vertragstext und Widerrufsbelehrung.
- **22.7 Zahlungen:** Testkauf im Live-Modus, Zahlungsanbieter nicht mehr im Testmodus, Rückerstattung getestet.
- **22.8 Lieferzeiten und Verfügbarkeit:** Konkret und richtig.

## 23. Recht: Urheber-, Marken- und Nutzungsrechte

- **23.1 Bilder und Videos (K.O.):** Für jedes Bild ist die Lizenz dokumentiert. Keine Bilder aus der Google-Suche, Bildnachweise wo verlangt.
- **23.2 Fotos von Personen:** Einwilligung der abgebildeten Personen liegt vor.
- **23.3 Schriften und Icons:** Lizenz erlaubt die Web-Nutzung beim Kunden.
- **23.4 Texte:** Keine kopierten Texte, KI-Texte auf zu große Nähe zu fremden Texten prüfen.
- **23.5 Marken und Logos:** Keine fremden Marken oder Kundenlogos ohne Erlaubnis. Domain und Firmenname verletzen keine Marke.
- **23.6 Karten:** Keine kopierten Kartenausschnitte ohne Lizenz.
- **23.7 Code-Lizenzen:** Open-Source-Lizenzen eingehalten.

## 24. Recht: KI-Transparenz (EU AI Act, Art. 50)

- **24.1 Chatbots (seit 02.08.2026):** Ein KI-Chatbot oder Voicebot muss als KI erkennbar sein, spätestens bei der ersten Interaktion.
- **24.2 KI-Bilder und Deepfakes:** Realistische KI-Bilder, Videos oder Stimmen echter Personen oder Orte kennzeichnen.
- **24.3 KI-Texte zu öffentlichen Themen:** Prüfen, ob eine Kennzeichnungspflicht greift. Eine allgemeine KI-Erklärung für die ganze Website ist nicht vorgeschrieben.
- **24.4 Datenschutz bei KI-Funktionen:** Was an KI-Anbieter übermittelt wird, steht in der Datenschutzerklärung.

## 25. Tracking, Analytics und Conversion

- **25.1 Messung funktioniert:** Analytics und Ziele (Anfrage, Anruf, Kauf) feuern korrekt, aber erst nach Einwilligung, wo nötig.
- **25.2 Keine doppelte Zählung:** Tracking-Code nur einmal eingebunden.
- **25.3 Eigene Zugriffe ausgeschlossen:** Agentur und Kunde verfälschen die Statistik nicht.
- **25.4 Search Console und Bing Webmaster Tools:** Eingerichtet und dem Kunden zugänglich.

## 26. E-Mails und Benachrichtigungen

- **26.1 Zustellbarkeit:** Absender-Domain mit SPF, DKIM und DMARC, Mails landen nicht im Spam.
- **26.2 Absender und Antwortadresse:** Antworten gehen an den Kunden, nicht an die Agentur oder ein No-Reply ohne Hinweis.
- **26.3 Darstellung:** Mails sehen in Gmail, Outlook und Apple Mail sauber aus, auch auf dem Handy.

## 27. Hosting, Domain und Betrieb

- **27.1 Domain und DNS:** Domain läuft auf den Kunden, DNS korrekt, SSL-Zertifikat gültig und verlängert sich automatisch.
- **27.2 Hosting:** Möglichst in der EU, mit AV-Vertrag.
- **27.3 Backups:** Automatisch eingerichtet, Wiederherstellung einmal getestet.
- **27.4 Monitoring:** Ausfallüberwachung und Fehler-Logging aktiv.
- **27.5 Staging getrennt:** Testumgebung passwortgeschützt und nicht indexiert.
- **27.6 Wartung:** Zuständigkeit für Updates, Sicherheit und Verlängerungen geklärt.

## 28. Übergabe an den Kunden

- **28.1 Freigabe:** Kunde hat Inhalte, Texte, Preise und Rechtstexte schriftlich freigegeben.
- **28.2 Zugänge:** Hosting, Domain, CMS, Analytics, Search Console und Google-Unternehmensprofil dokumentiert und an den Kunden übergeben bzw. auf ihn laufend.
- **28.3 Anleitung:** Kurze Anleitung, wie der Kunde Inhalte selbst pflegt.
- **28.4 Prüfbericht:** Finaler Bericht mit allen Punkten, Status und Nachweisen wird mit übergeben.

## Nachträglich gefunden

Hier kommt jeder Fehler hinzu, der erst nach einem Prüfbericht auffällt – mit Datum, Projekt und kurzer Beschreibung. Danach wird er als fester Prüfpunkt in die passende Kategorie übernommen.

- 28.11.2026 · reeder-tech.de · Unterleiste (Kategorien) wurde beim Hochscrollen von der wieder wachsenden Kopfleiste verdeckt → gehört zu 2.5 (Sticky-Elemente in allen Zuständen der Kopfleiste prüfen).
- 28.11.2026 · reeder-tech.de · Unterstrich des aktiven Menüpunkts kürzer als der Menüpunkt bei mittleren Breiten → gehört zu 1.5 (Breakpoints ohne Lücken).
- 28.11.2026 · Demos · Mauszeiger der Vorführung klickte neben das Ziel, wenn die Seite noch weich scrollte → neuer Punkt für 9.5 (Feedback): Automatische Abläufe treffen ihr Ziel auch bei weichem Scrollen.
