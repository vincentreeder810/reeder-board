/* Board: Cockpit, Posteingang, Projekt-Board, Team (nutzt $, $$, esc, api, toast, fmt, ME aus admin.js) */
(() => {
  const C = window.RSChat;
  const money = c => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format((c || 0) / 100);
  const initials = n => String(n || "").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  const when = iso => C.fmt(iso, { weekday: "short", day: "numeric", month: "short" }) + " · " + C.fmt(iso, { hour: "2-digit", minute: "2-digit" }) + " Uhr";
  const ago = s => { const m = Math.round((Date.now() - C.toDate(s).getTime()) / 60000); return m < 1 ? "gerade eben" : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : C.fmt(s, { day: "numeric", month: "short" }); };
  const ICON = Object.fromEntries(["chat", "termin", "anmerkung", "buchung", "lead", "summary", "overdue"].map(k => [k, ICO(k)]));

  /* ---------- Heute: je Vorgang eine Karte ---------- */
  // Ein Vorgang = ein Vorhaben eines Kunden. Er kommt genau einmal vor, zeigt seinen Weg (Termin … Prototyp) und den einen nächsten Schritt.
  // Den Stand rechnet der Server aus (vorgang in /projects); hier wird nur gezeichnet.
  const HW_SEITE = { anforderungen: ["anforderungen", "Anforderungen klären"], analyse: ["varianten", "Varianten entscheiden"], module: ["module", "Module festlegen"], detail: ["modell", "3D-Modell ausarbeiten"], beschaffung: ["einkauf", "Stückliste und Bauanleitung"], pruefung: ["pruefung", "Konzept-Dokument erstellen"] };
  // Der Weg eines Vorhabens. Der erste Schritt heißt „Anfrage“ (früher „Termin“ – das las sich, als hätte das Gespräch schon stattgefunden).
  const WEG = { hardware: ["Anfrage", "Gespräch", "Angebot", "Auftrag", "Konzept", "Prototyp"], software: ["Anfrage", "Gespräch", "Angebot", "Auftrag", "Umsetzung", "Abnahme"] };
  let heuteDaten = { karten: [] };
  async function heute() {
    const box = $("#ckHeute"); if (!box) return;
    const tag0 = new Date(); tag0.setHours(0, 0, 0, 0); const jetzt = Date.now();
    const [projekte, hw, clients, verein, uhr] = await Promise.all([api("/projects"), api("/hardware/projekte").catch(() => []), ME.owner ? api("/clients").catch(() => []) : [], ME.owner ? api("/vereinbarungen").catch(() => []) : [], api("/timer").catch(() => ({}))]);
    // Läuft meine Stoppuhr für ein Projekt, zeigt dessen Karte die laufende Zeit mit Stopp statt „Zeit starten“
    const lauf = uhr?.timer || null, uhrText = tm => { const s = Math.max(0, Math.floor((Date.now() - Date.parse(tm.started_at)) / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
    const zeitKnopf = p => lauf && +lauf.project_id === +p.id
      ? `<button class="vneben vuhr" data-wp="stop" title="Stoppuhr stoppen und Zeit speichern"><i aria-hidden="true"></i><span class="vuhr__t" data-seit="${esc(lauf.started_at)}">${uhrText(lauf)}</span> · Stoppen</button>`
      : `<button class="vneben" data-ptime-start data-pid="${p.id}" title="Stoppuhr für dieses Projekt starten">▶ Zeit starten</button>`;
    clearInterval(heute.tick); heute.tick = setInterval(() => { const el = $("#ckHeute .vuhr__t"); if (!el) return; el.textContent = uhrText({ started_at: el.dataset.seit }); }, 1000);
    const hwNach = new Map((hw || []).map(h => [h.id, h]));
    const tagZeit = iso => { const d = new Date(iso), heuteTag = d.toDateString() === new Date().toDateString();
      return `${heuteTag ? "heute" : "am " + C.fmt(iso, { weekday: "short", day: "numeric", month: "short" })} um ${C.fmt(iso, { hour: "2-digit", minute: "2-digit" })}`; };
    const karten = [];
    const bauen = (p, v, c) => {
      // p: Projekt oder null (Kontakt ohne Projekt); v: Vorgang; c: { id, company, name }
      const bereich = p?.bereich === "hardware" ? "hardware" : "software", h = p ? hwNach.get(p.id) : null;
      let schritt = v.schritt, wer = v.wer, stand = "", naechstes = "", haupt = "", neben = [], zusatz = "";
      const k = { cid: c.id, pid: p?.id || "", ptitle: p?.title || "", bereich: p?.bereich || "", firma: c.company };
      const d = extra => Object.entries({ ...k, ...extra }).map(([n, w]) => `data-${n}="${esc(String(w ?? ""))}"`).join(" ");
      const knopf = (act, text, extra = {}) => `<button class="btn btn--sm btn--grad" data-va="${act}" ${d(extra)}>${text}</button>`;
      const klein = (act, text, extra = {}) => `<button class="vneben" data-va="${act}" ${d(extra)}>${text}</button>`;
      const href = p ? `#projekte/${p.id}` : `#kunden/${c.id}`;
      const video = v.termin?.video_url && new Date(v.termin.start).toDateString() === new Date().toDateString() ? `<a class="vneben" href="${esc(v.termin.video_url)}" target="_blank" rel="noopener">Video beitreten</a>` : "";
      if (schritt === 4) {            // Auftrag läuft
        if (h) { const ph = (h.phasen || []).find(x => x.status !== "fertig"), seite = ph ? HW_SEITE[ph.id] : null, nr = ph ? (h.phasen || []).indexOf(ph) + 1 : 0;
          if (seite) { stand = "Auftrag erteilt, Konzept läuft"; naechstes = `${seite[1]} (Schritt ${nr} von ${h.phasen.length})`; haupt = `<a class="btn btn--sm btn--grad" href="#hardware/projekt/${p.id}/${seite[0]}">Weiterarbeiten</a>`; }
          else { schritt = 5; stand = "Konzept fertig"; naechstes = "Prototyp kalkulieren und anbieten"; haupt = `<a class="btn btn--sm btn--grad" href="#hardware/projekt/${p.id}/pruefung">Zur Kalkulation</a>`; }
        } else { if (["Launch", "Betreuung"].includes(p.phase)) schritt = 5; stand = `Auftrag erteilt · Phase ${esc(p.phase)}`; naechstes = "Am Projekt weiterarbeiten"; haupt = `<a class="btn btn--sm btn--grad" href="${href}">Weiterarbeiten</a>`; }
        if (v.termin) stand += ` · Termin ${tagZeit(v.termin.start)}`;
        neben = [video];
        // Wo war ich zuletzt? Letzter Stand und Notiz fürs nächste Mal; Hinweis, wenn zugesagte tägliche Updates fehlen
        const notiz = h ? h.naechstesMal : p.notiz, letzt = h ? h.aktualisiert : p.stand?.at;
        const tage = letzt ? Math.floor((jetzt - C.toDate(letzt).getTime()) / 864e5) : null;
        zusatz = [letzt ? `<span>Zuletzt bearbeitet ${tage === 0 ? "heute" : tage === 1 ? "gestern" : `vor ${tage} Tagen`}${p.stand ? ` · Stand V${p.stand.version}` : ""}${p.stand?.text ? " · " + esc(p.stand.text.slice(0, 160)) : ""}</span>` : "",
          (p.vereinbarungen || []).length ? `<span class="vverein"><b>Vereinbarung:</b> ${p.vereinbarungen.map(x => esc(x.titel + (x.prozent ? ` ${String(x.prozent).replace(".", ",")} %` : "") + (x.text ? " – " + x.text.slice(0, 120) : ""))).join(" · ")}</span>` : "",
          notiz ? `<span class="vnotiz"><b>Fürs nächste Mal:</b> ${esc(notiz.slice(0, 220))}</span>` : "",
          p.taeglich && (tage === null || tage >= 2) ? `<span class="vwarn">Tägliche Updates zugesagt – ${tage === null ? "noch kein Stand hochgeladen" : `seit ${tage} Tagen kein neuer Stand`}</span>` : ""].filter(Boolean).join("");
      } else if (wer === "kunde") {   // Angebot liegt beim Kunden
        const tage = Math.max(0, Math.floor((jetzt - new Date((v.angebot?.issue_date || "") + "T00:00:00").getTime()) / 864e5));
        stand = `Angebot ${esc(v.angebot?.number || "")} ${tage ? `seit ${tage} ${tage === 1 ? "Tag" : "Tagen"}` : "heute"} verschickt · ${money(v.angebot?.gross)}`; naechstes = "Der Kunde muss unterschreiben";
        neben = [`<a class="vneben" href="#finanzen/angebote">Angebot ansehen</a>`, klein("won", "Zusage erhalten", { oid: v.angebot?.id, name: c.name })];
      } else if (wer === "geplant") { // Termin steht
        const heuteT = new Date(v.termin.start).toDateString() === new Date().toDateString();
        stand = `Gespräch ${tagZeit(v.termin.start)}`; naechstes = heuteT ? "Gespräch führen" : "Nichts zu tun bis zum Termin";
        if (heuteT) { wer = "ich"; haupt = knopf("held", "Gespräch geführt", { aid: v.termin.id }); }
        neben = [video, klein("prep", "Notizen", { aid: v.termin.id }), heuteT ? "" : klein("held", "Schon geführt", { aid: v.termin.id }), klein("move", "Verschieben", { aid: v.termin.id, start: v.termin.start })];
      } else if (schritt === 2) {     // Gespräch war, Angebot fehlt
        stand = `Gespräch ${tagZeit(v.letztes.start)} geführt`; naechstes = bereich === "hardware" ? "Angebot für das Konzept schreiben" : "Angebot schreiben";
        haupt = knopf("offer", v.entwurf ? "Angebot fertigstellen" : "Angebot erstellen", { notiz: v.letztes.notiz, entwurf: v.entwurf ? 1 : "" });
        // Vor dem Angebot ist oft noch etwas zu klären: ein weiterer Termin, oder erst im Projekt vorarbeiten und kalkulieren
        neben = [klein("notes", v.letztes.notiz ? "Notizen bearbeiten" : "Notizen eintragen", { aid: v.letztes.id }), klein("schedule", "Weiterer Termin"), p ? `<a class="vneben" href="${href}">Vorarbeiten</a>` : ""];
      } else {                        // noch kein Termin
        stand = v.buchung ? `Wunschtermin ${tagZeit(v.buchung.start)} wartet auf Bestätigung` : "Noch kein Termin"; naechstes = v.buchung ? "Termin bestätigen" : "Erstgespräch vereinbaren";
        haupt = v.buchung ? knopf("confirm", "Termin bestätigen", { bid: v.buchung.id }) : knopf("schedule", "Termin vereinbaren");
        neben = [klein("held", "Gespräch schon geführt"), klein("offer", "Angebot erstellen")];
      }
      const weg = WEG[bereich];
      const html = `<div class="vkarte"><div class="vkarte__kopf"><a href="${href}"><b>${esc(p?.title || c.company)}</b> ${p ? bereichTag(p) : ""}</a><p>${esc(c.company)}${c.name && c.name !== c.company ? " · " + esc(c.name) : ""} · ${stand}</p></div>
        <div class="vweg" title="${weg.map((w, i) => (i < schritt ? "✓ " : i === schritt ? "→ " : "") + w).join("  ·  ")}"><div class="vweg__b">${weg.map((w, i) => `<i class="${i < schritt ? "ok" : i === schritt ? "jetzt" : ""}"></i>`).join("")}</div>
          <span>Schritt ${Math.min(schritt, weg.length - 1) + 1} von ${weg.length} · <b>${weg[Math.min(schritt, weg.length - 1)]}</b>${schritt < weg.length - 1 ? ` · danach ${weg[schritt + 1]}` : ""}</span></div>
        ${zusatz ? `<div class="vzusatz">${zusatz}</div>` : ""}
        <div class="vkarte__fuss"><p>${wer === "ich" ? "Nächster Schritt: " : ""}${naechstes}</p><div>${p && schritt >= 4 ? zeitKnopf(p) : ""}${neben.filter(Boolean).join("")}${p && !haupt.includes("Weiterarbeiten") && !neben.join("").includes("Vorarbeiten") ? `<a class="vneben" href="${href}">Projekt öffnen</a>` : ""}${haupt}</div></div></div>`;
      // Reihenfolge: erst Termine von heute, dann je näher am Geld, desto weiter oben
      const heuteT = v.termin && new Date(v.termin.start).toDateString() === new Date().toDateString();
      const mein = !p || p.status === "anfrage" || !(p.members || []).length || (p.members || []).some(u => u.id === ME.id);
      karten.push({ wer, mein, html, rang: (heuteT ? 100 : 0) + (schritt === 2 ? 30 : schritt === 0 ? 20 : schritt >= 4 ? 10 : 0), zeit: p?.last_activity || p?.updated_at || "" });
    };
    for (const p of projekte) if (p.vorgang) bauen(p, p.vorgang, p.client);
    // Kontakte im Vertrieb, zu denen es noch kein Projekt gibt
    const mitProjekt = new Set(projekte.filter(p => p.vorgang).map(p => p.client.id));
    for (const c of clients.filter(c => (c.stage === "anfrage" || c.stage === "interessent") && !mitProjekt.has(c.id))) {
      const v = { schritt: c.offer ? 2 : c.next ? 1 : c.last ? 2 : 0, wer: c.offer ? "kunde" : c.next ? "geplant" : "ich", termin: c.next || null, letztes: c.last || null, angebot: c.offer || null,
        buchung: c.lead?.booking?.status === "neu" && !c.next ? c.lead.booking : null, entwurf: !!c.offerDraft };
      bauen(null, v, c);
    }
    const sort = l => l.sort((a, b) => b.rang - a.rang || String(b.zeit).localeCompare(String(a.zeit)));
    // „Meine“ = Projekte, in denen ich im Team bin; für den Inhaber zusätzlich alles vor dem Auftrag und alles ohne Team
    const wahl = $("#vgWahl"), modus = localStorage.getItem("rs-vorgaenge") === "alle" ? "alle" : "meine";
    if (wahl) { wahl.hidden = !ME.owner; $$("button", wahl).forEach(b2 => b2.classList.toggle("on", b2.dataset.vg === modus)); }
    if (ME.owner && modus === "meine") for (let i = karten.length - 1; i >= 0; i--) if (!karten[i].mein) karten.splice(i, 1);
    const ich = sort(karten.filter(x => x.wer === "ich")), rest = sort(karten.filter(x => x.wer !== "ich"));
    const gruppe = (name, l) => l.length ? `<p class="vgruppe">${name} <em>${l.length}</em></p>${l.map(x => x.html).join("")}` : "";
    // Umsatzbeteiligungen, bei denen die Zahlen des Kunden fällig sind
    const zahlen = verein.filter(a => a.faellig_jetzt).map(a => `<div class="vrn vrn--faellig"><div><b>Umsatzzahlen abfragen: ${esc(a.company)}</b>
      <p>${esc(a.titel)}${a.prozent ? ` · ${String(a.prozent).replace(".", ",")} %` : ""}${a.project_title ? " · " + esc(a.project_title) : ""}</p><small>fällig seit ${C.fmt(a.faellig + "T12:00", { day: "numeric", month: "long", year: "numeric" })}</small></div>
      <button class="btn btn--sm btn--grad" data-vr="zahl" data-id="${a.id}" data-pz="${a.prozent || ""}">Zahlen eintragen</button></div>`).join("");
    box.innerHTML = (zahlen ? `<p class="vgruppe">Vereinbarungen <em>${verein.filter(a => a.faellig_jetzt).length}</em></p>${zahlen}` : "") + (karten.length ? gruppe("Jetzt bist du dran", ich) + gruppe("Wartet auf den Kunden oder auf einen Termin", rest)
      : zahlen ? "" : `<div class="allclear"><b>Alles erledigt.</b><span>Kein Vorgang wartet auf dich.</span></div>`);
  }
  // Aktionen der Karten: alles passiert hier, ohne in einen anderen Bereich zu springen
  $("#ckHeute")?.addEventListener("click", async e => {
    const b = e.target.closest("[data-va]"); if (!b) return;
    const x = b.dataset, cid = +x.cid, nachher = () => { heute().catch(() => {}); window.updateBadges?.(); };
    const notizen = async (aid, alt = "") => { const text = await UI.prompt(`Gesprächsnotizen · ${x.firma}`, { label: "Interne Stichpunkte aus dem Gespräch – der Kunde sieht sie nicht. Sie stehen beim Erstellen des Angebots daneben.", value: alt, multiline: true, ok: "Speichern" });
      if (text === null) return false; await api(`/appointments/${aid}`, { method: "PATCH", body: { notes_intern: text, notify: false } }); return true; };
    try {
      if (x.va === "offer") { if (x.entwurf) { location.hash = "#finanzen/angebote"; return toast("Der Entwurf steht bei den Angeboten – dort fertigstellen und versenden."); }
        return window.angebotErstellen?.({ client_id: cid, project_id: +x.pid || null, title: x.ptitle, bereich: x.bereich, notizen: x.notiz || "" }); }
      // Notizen, Zusammenfassung und nächste Schritte in einem Dialog – vor, während und nach dem Gespräch
      if (x.va === "notes" || x.va === "prep" || x.va === "held") return window.KUNDEN.gespraech({ cid, aid: +x.aid || null, pid: +x.pid || null, firma: x.firma, gefuehrt: x.va === "held", danach: nachher });
      if (x.va === "move") { const d0 = new Date(x.start), p2 = n => String(n).padStart(2, "0");
        const neu = await UI.prompt(`Termin verschieben · ${x.firma}`, { label: "Neue Zeit. Heute geht auch. Der Kunde bekommt die Änderung per E-Mail.", type: "datetime-local", value: `${d0.getFullYear()}-${p2(d0.getMonth() + 1)}-${p2(d0.getDate())}T${p2(d0.getHours())}:${p2(d0.getMinutes())}`, ok: "Verschieben" });
        if (!neu) return; await api(`/appointments/${x.aid}`, { method: "PATCH", body: { start: new Date(neu).toISOString(), notify: true } }); toast("Termin verschoben"); return nachher(); }
      if (x.va === "confirm") { b.disabled = true; const r = await api(`/bookings/${x.bid}`, { method: "PATCH", body: { status: "bestaetigt", notify: true } }); toast(r.mailed ? "Bestätigt – Einladung ist raus." : "Bestätigt – Einladung liegt im Postausgang."); return nachher(); }
      if (x.va === "schedule") { await window.loadVertrieb?.(); return window.KUNDEN?.schedule(cid); }
      if (x.va === "won") { const name = await UI.prompt(`Zusage von ${x.firma}`, { label: "Wer hat zugesagt? Der Name steht in der Auftragsbestätigung. Der Kontakt wird Kunde, das Projekt ein Auftrag.", value: x.name || "", ok: "Als Auftrag übernehmen" });
        if (name === null) return; await api(`/contracts/quote/${x.oid}/accept`, { method: "POST", body: { name, via: "Zusage per Telefon oder E-Mail" } }); toast(`${x.firma} ist jetzt Kunde – das Projekt ist ein Auftrag.`); return nachher(); }
    } catch (err) { toast(err.message); b.disabled = false; }
  });

  $("#vgWahl")?.addEventListener("click", e => { const b = e.target.closest("[data-vg]"); if (!b) return; localStorage.setItem("rs-vorgaenge", b.dataset.vg); heute().catch(() => {}); });
  const vorgaenge = () => heute().catch(err => { const b = $("#ckHeute"); if (b) b.innerHTML = `<div class="empty">Die Vorgänge ließen sich nicht laden (${esc(err.message)}).</div>`; });
  window.addEventListener("hashchange", () => { if (location.hash.startsWith("#arbeitsplatz")) vorgaenge(); });
  if (location.hash.startsWith("#arbeitsplatz")) setTimeout(vorgaenge, 600);

  /* ---------- Arbeitsstand auf der Projektseite ---------- */
  async function arbeitsstand(p) {
    const box = $("#pArbeit"); if (!box || !p) return;
    if (p.bereich === "hardware") {
      // Hardware: die Notiz steht im Konzept (projekt.json, Feld naechstesMal) – dieselbe wie auf der Karte in „Mein Arbeitsplatz“
      const k = await api(`/hardware/projekte/${p.id}`).catch(() => null); if (!k) return;
      box.hidden = false;
      box.innerHTML = `<div class="chead" style="margin-bottom:10px"><h2 style="font-size:18px">Fürs nächste Mal</h2></div>
        <label class="astand__notiz"><textarea rows="3" placeholder="Deine eigene Notiz: Womit geht es weiter? Was ist noch offen?">${esc(k.naechstesMal || "")}</textarea></label>`;
      $("textarea", box).addEventListener("change", e => api(`/hardware/projekte/${p.id}`, { method: "PATCH", body: { naechstesMal: e.target.value } }).then(() => toast("Gespeichert")).catch(x => toast(x.message)));
      return;
    }
    const a = await api(`/projects/${p.id}/arbeitsstand`).catch(() => null); if (!a) return;
    const tag = iso => C.fmt(iso, { weekday: "short", day: "numeric", month: "short" });
    box.hidden = false;
    box.innerHTML = `<div class="chead" style="margin-bottom:10px"><h2 style="font-size:18px">Fürs nächste Mal</h2></div>
      <label class="astand__notiz"><textarea rows="3" placeholder="Deine eigene Notiz: Womit geht es weiter? Was ist noch offen?">${esc(a.notiz)}</textarea></label>
      <details class="pmehr"><summary>Tägliche Updates</summary><div class="pmehr__in"><div class="astand__tage" style="margin-top:0">${a.verlauf.map(d => `<span class="${d.versionen.length ? "ok" : ""}" title="${d.tag.split("-").reverse().join(".")}${d.versionen.length ? " · Stand V" + d.versionen.join(", V") : " · kein Update"}"><i>${d.tag.slice(8)}.</i>${d.versionen.length ? "V" + d.versionen[d.versionen.length - 1] : "–"}</span>`).join("")}</div>
      <label class="check" style="margin-top:10px"><input type="checkbox" ${a.taeglich ? "checked" : ""}> Tägliche Updates zugesagt <small class="muted">– „Mein Arbeitsplatz“ warnt, wenn zwei Tage kein Stand kommt</small></label></div></details>`;
    const speichern = body => api(`/projects/${p.id}/arbeitsstand`, { method: "PATCH", body }).then(() => toast("Gespeichert")).catch(x => toast(x.message));
    $("textarea", box).addEventListener("change", e => speichern({ notiz: e.target.value }));
    $("input[type=checkbox]", box).addEventListener("change", e => speichern({ taeglich: e.target.checked }));
  }

  /* ---------- Vereinbarungen: Karte auf der Projektseite, Liste unter „Verträge & Produkte“ ---------- */
  const RHYTHMUS = [[0, "gar nicht"], [1, "jeden Monat"], [3, "jedes Quartal"], [6, "jedes halbe Jahr"], [12, "einmal im Jahr"]];
  const geldV = c => (c / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  const vZeile = (a, mitProjekt) => `<div class="vrn ${a.status !== "aktiv" ? "aus" : ""}"><div><b>${esc(a.titel)}${a.prozent ? ` · ${String(a.prozent).replace(".", ",")} %` : ""}</b>
      ${a.text ? `<p>${esc(a.text)}</p>` : ""}
      ${a.status === "aktiv" ? `<div class="vrn__er">Zahlen beim Kunden abfragen: <select data-vrh="${a.id}">${RHYTHMUS.map(([n, t]) => `<option value="${n}" ${+a.rhythmus === n ? "selected" : ""}>${t}</option>`).join("")}</select>
        ${a.rhythmus > 0 ? `nächstes Mal <input type="date" data-vdat="${a.id}" value="${esc(a.faellig || "")}">${a.faellig_jetzt ? ` <em>jetzt fällig</em>` : ""}` : ""}</div>` : ""}
      ${(a.meldungen || []).map(x => `<div class="vrn__m"><span>${esc(x.zeitraum)}</span><span>Umsatz ${geldV(x.umsatz)}</span><b>${a.prozent ? "dein Anteil " + geldV(x.anteil) : ""}</b></div>`).join("")}<small>${mitProjekt ? esc(a.company) + (a.project_title ? " · " + esc(a.project_title) : "") + " · " : ""}${a.angebot ? "aus Angebot " + esc(a.angebot) : "von Hand eingetragen"} · ${a.status === "aktiv" ? "gilt" : "beendet"}</small></div>
      <div class="vrn__k">${a.status === "aktiv" ? `<button class="btn btn--ghost btn--sm" data-vr="zahl" data-id="${a.id}" data-pz="${a.prozent || ""}">Zahlen eintragen</button>` : ""}
      <button class="ibtn" data-vr="${a.status === "aktiv" ? "ende" : "wieder"}" data-id="${a.id}">${a.status === "aktiv" ? "Beenden" : "Wieder aktiv"}</button></div></div>`;
  async function vereinbarungen(p) {
    const box = $("#pVerein"); if (!box || !p || !ME.owner) return;
    const l = await api(`/projects/${p.id}/vereinbarungen`).catch(() => []);
    box.hidden = false; box.dataset.pid = p.id;
    box.innerHTML = `<div class="chead" style="margin-bottom:8px"><div><h2 style="font-size:18px">Vereinbarungen</h2><p>Was über Preis und Leistung hinaus gilt, zum Beispiel eine Umsatzbeteiligung.</p></div><button class="btn btn--ghost btn--sm" data-vr="neu">Hinzufügen</button></div>
      ${l.length ? l.map(a => vZeile(a, false)).join("") : `<div class="empty">Keine besonderen Vereinbarungen.</div>`}`;
  }
  async function vereinbarungenAlle() {
    const box = $("#swVerein"); if (!box || !ME.owner) return;
    const l = await api("/vereinbarungen").catch(() => []);
    box.innerHTML = `<div class="card" style="margin-top:16px"><h2>Vereinbarungen</h2><p class="hint">Zusagen aus Angeboten, die über Preis und Leistung hinausgehen: Umsatzbeteiligungen, Nachlässe gegen Gegenleistung und Ähnliches.</p>
      ${l.length ? l.map(a => vZeile(a, true)).join("") : `<div class="empty">Noch keine Vereinbarungen. Sie entstehen, wenn ein Angebot mit „Besondere Vereinbarung“ angenommen wird, oder von Hand im Projekt.</div>`}</div>`;
  }
  // Nach einer Änderung dort neu zeichnen, wo die Vereinbarung gerade zu sehen ist
  const vNeu = el => { const k = el.closest("#pVerein"); if (k) return vereinbarungen({ id: +k.dataset.pid }); if (el.closest("#ckHeute")) return vorgaenge(); return vereinbarungenAlle(); };
  document.addEventListener("change", async e => {
    const rh = e.target.closest("[data-vrh]"), dat = e.target.closest("[data-vdat]"); if (!rh && !dat) return;
    try { await api(`/vereinbarungen/${(rh || dat).dataset[rh ? "vrh" : "vdat"]}`, { method: "PATCH", body: rh ? { rhythmus: +rh.value } : { faellig: dat.value } }); toast("Erinnerung gespeichert"); vNeu(e.target); }
    catch (x) { toast(x.message); }
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-vr]"); if (!b) return;
    try {
      if (b.dataset.vr === "zahl") {
        const zeitraum = await UI.prompt("Zahlen eintragen", { label: "Für welchen Zeitraum? Zum Beispiel: 3. Quartal 2026", value: "", ok: "Weiter" }); if (!zeitraum) return;
        const umsatz = await UI.prompt(zeitraum, { label: "Netto-Umsatz des Kunden in diesem Zeitraum (in Euro)", value: "", placeholder: "z. B. 12500", ok: "Eintragen" }); if (umsatz === null) return;
        const r = await api(`/vereinbarungen/${b.dataset.id}/meldung`, { method: "POST", body: { zeitraum, umsatz } });
        toast(b.dataset.pz ? `Eingetragen. Dein Anteil: ${geldV(r.anteil)}` : "Eingetragen"); return vNeu(b); }
      if (b.dataset.vr === "neu") { const pid = b.closest("#pVerein").dataset.pid;
        const titel = await UI.prompt("Vereinbarung hinzufügen", { label: "Worum geht es? Zum Beispiel: Umsatzbeteiligung 5 %", value: "", ok: "Weiter" }); if (!titel) return;
        const text = await UI.prompt(titel, { label: "Was genau gilt? Zum Beispiel: 5 % des Nettoumsatzes ab Markteinführung, für 36 Monate.", value: "", multiline: true, ok: "Speichern" }); if (text === null) return;
        const pz = (titel.match(/(\d+(?:[.,]\d+)?)\s*%/) || [])[1] || "";
        await api(`/projects/${pid}/vereinbarungen`, { method: "POST", body: { titel, text, prozent: pz } }); toast("Vereinbarung gespeichert"); return vereinbarungen({ id: +pid }); }
      await api(`/vereinbarungen/${b.dataset.id}`, { method: "PATCH", body: { status: b.dataset.vr === "ende" ? "beendet" : "aktiv" } });
      vNeu(b);
    } catch (x) { toast(x.message); }
  });
  window.addEventListener("hashchange", () => { if (location.hash.startsWith("#software")) vereinbarungenAlle(); });
  if (location.hash.startsWith("#software")) setTimeout(vereinbarungenAlle, 700);

  /* ---------- Cockpit: Mini-Kalender (Monat, Punkte an Tagen mit Terminen, Klick zeigt den Tag) ---------- */
  const MK = { monat: null, tag: null, daten: null };
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  async function miniKalender(verschieben = 0) {
    const box = $("#ckKal"); if (!box) return;
    const heute = new Date(); if (!MK.monat) MK.monat = new Date(heute.getFullYear(), heute.getMonth(), 1);
    if (verschieben) { MK.monat = new Date(MK.monat.getFullYear(), MK.monat.getMonth() + verschieben, 1); MK.tag = null; }
    const m = MK.monat, start = new Date(m.getFullYear(), m.getMonth(), 1), ende = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    if (!verschieben || !MK.daten || MK.daten.key !== ymd(start)) {
      const r = await api(`/kalender?from=${ymd(start)}&to=${ymd(ende)}`).catch(() => ({ events: [] }));
      MK.daten = { key: ymd(start), events: r.events || [] };
    }
    const proTag = {}; for (const ev of MK.daten.events) (proTag[ymd(new Date(ev.start))] ||= []).push(ev);
    if (!MK.tag) MK.tag = m.getMonth() === heute.getMonth() && m.getFullYear() === heute.getFullYear() ? ymd(heute) : null;
    const versatz = (start.getDay() + 6) % 7, tage = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    let zellen = ""; for (let i = 0; i < versatz; i++) zellen += `<span></span>`;
    for (let t = 1; t <= tage; t++) { const k = ymd(new Date(m.getFullYear(), m.getMonth(), t)), n = (proTag[k] || []).length;
      zellen += `<button type="button" data-mk-tag="${k}" class="${k === ymd(heute) ? "heute" : ""} ${k === MK.tag ? "on" : ""} ${n ? "hat" : ""}" title="${n ? `${n} Termin${n === 1 ? "" : "e"}` : ""}">${t}${n ? `<i>${n > 3 ? "•••" : "•".repeat(n)}</i>` : ""}</button>`; }
    const tagListe = MK.tag ? (proTag[MK.tag] || []) : [];
    box.innerHTML = `<div class="mkal__kopf"><button type="button" class="mkal__nav" data-mk="-1" aria-label="Voriger Monat">‹</button><b>${C.fmt(start.toISOString(), { month: "long", year: "numeric" })}</b><button type="button" class="mkal__nav" data-mk="1" aria-label="Nächster Monat">›</button><a class="link link--leise" href="#termine">Kalender öffnen</a></div>
      <div class="mkal__wt">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(w => `<span>${w}</span>`).join("")}</div>
      <div class="mkal__grid">${zellen}</div>
      ${MK.tag ? `<div class="mkal__tag"><small>${C.fmt(MK.tag + "T12:00:00Z", { weekday: "long", day: "numeric", month: "long" })}</small>${tagListe.length ? tagListe.map(ev => `<a class="mkal__ev ${ev.tentative ? "mkal__ev--frei" : ""}" href="${ev.client?.id ? `#kunden/${ev.client.id}/termine` : "#termine"}"><b>${C.fmt(ev.start, { hour: "2-digit", minute: "2-digit" })}</b><span>${esc(ev.title)}${ev.client?.company ? ` · ${esc(ev.client.company)}` : ""}</span></a>`).join("") : `<p>Keine Termine.</p>`}</div>` : ""}`;
  }
  document.addEventListener("click", e => {
    const n = e.target.closest("#ckKal [data-mk]"); if (n) return miniKalender(+n.dataset.mk);
    const t = e.target.closest("#ckKal [data-mk-tag]"); if (t) { MK.tag = t.dataset.mkTag; return miniKalender(0.0001 * 0); }
  });

  /* ---------- Cockpit ---------- */
  async function cockpit() {
    miniKalender().catch(() => {});
    const o = await api("/cockpit");
    const h = new Date().getHours();
    $("#hello").textContent = `${h < 11 ? "Guten Morgen" : h < 18 ? "Guten Tag" : "Guten Abend"}, ${o.name}.`;
    $("#today").textContent = fmt(new Date().toISOString(), { weekday: "long", day: "numeric", month: "long" });
    const warten = (await api("/projects").catch(() => [])).filter(p => p.vorgang?.wer === "ich").length;
    const tiles = [
      { href: "#arbeitsplatz", k: "Vorgänge warten auf dich", v: warten, s: "weiter in „Mein Arbeitsplatz“", grad: true },
      { href: "#chats", k: "Wartet auf Antwort", v: o.unread + o.openRequests, nograd: true, s: `${o.unread} Nachricht${o.unread === 1 ? "" : "en"} · ${o.openRequests} Terminanfrage${o.openRequests === 1 ? "" : "n"}`, grad: true },
      { href: "#kunden", k: "Termine heute", v: o.today.length, s: o.today[0] ? `als Nächstes ${C.fmt(o.today[0].start, { hour: "2-digit", minute: "2-digit" })} Uhr` : `${o.week.length} in den nächsten 7 Tagen` },
      { href: "#projekte", k: "Offene Anmerkungen", v: o.openNotes, s: "an Prototypen" },
    ];
    if (o.owner) tiles.push(
      { href: "#projekte", k: "Noch offen aus Aufträgen", v: money(o.receivables), s: `laut Zahlungsplan, brutto · ${money(o.invoiced)} davon schon berechnet${o.overdue.length ? ` · <b style="color:#ffb4c0">${o.overdue.length} überfällig</b>` : ""}`, dark: true },
      { href: "#projekte", k: "Als bezahlt markiert", v: money(o.paidMonth), s: `diesen Monat · ${money(o.paidYear)} im Jahr · von Hand bestätigt, kein Kontoabgleich` },
      { href: "#anfragen", k: "Neue Anfragen", v: o.newBookings + o.newLeads, s: `${o.newBookings} Website-Buchung${o.newBookings === 1 ? "" : "en"} · ${o.newLeads} Projektanfrage${o.newLeads === 1 ? "" : "n"}` });
    else tiles.push({ href: "#projekte", k: "Meine Projekte", v: o.projects.length, s: `bei ${o.clients} Kunde${o.clients === 1 ? "" : "n"}` });
    $("#ckTiles").innerHTML = tiles.map(t => `<a class="tile ${t.grad && !t.nograd ? "tile--grad" : ""} ${t.dark ? "tile--dark" : ""}" href="${t.href}"><small>${t.k}</small><b>${t.v}</b><span>${t.s}</span></a>`).join("");

    // Heute zu tun: Vorschläge der Automatik (mit Ein-Klick-Aktion) + Nachrichten/Anmerkungen der Kunden
    const [inbox, nudges] = await Promise.all([api("/inbox"), api("/automation/nudges").catch(() => [])]);
    cockpit.nudges = nudges;
    const todo = inbox.filter(i => i.kind !== "buchung" && i.kind !== "lead").slice(0, 8).map(i => ({ icon: ICON[i.kind], title: i.title, text: i.text, href: i.href, at: ago(i.at), count: i.count }));
    const SHOW = 6, more = nudges.length - SHOW;
    $("#ckTodo").innerHTML = (nudges.length ? `<p class="todo__sec">Vorschläge der Automatik <em>${nudges.length}</em></p>${nudges.slice(0, SHOW).map(nudgeRow).join("")}
        ${more > 0 ? `<div class="todo__rest" hidden>${nudges.slice(SHOW).map(nudgeRow).join("")}</div><button class="todo__more" type="button" data-more>Alle ${nudges.length} Vorschläge anzeigen <span>+${more}</span></button>` : ""}` : "")
      + (todo.length ? `<p class="todo__sec">Nachrichten &amp; Anmerkungen von Kunden</p>${todo.map(t => `<a class="todo__item" href="${t.href}"><span class="todo__ico">${t.icon}</span><div><b>${esc(t.title)}${t.count > 1 ? ` <em>${t.count}</em>` : ""}</b><p>${esc(t.text)}</p></div>${t.at ? `<span class="todo__at">${t.at}</span>` : ""}</a>`).join("")}` : "")
      || `<div class="allclear"><b>Alles erledigt.</b><span>Keine offenen Hinweise, Nachrichten oder Anmerkungen.</span></div>`;
    $("#ckTodo [data-more]")?.addEventListener("click", e => { const rest = $("#ckTodo .todo__rest"), open = rest.hidden;
      rest.hidden = !open; e.currentTarget.innerHTML = open ? "Weniger anzeigen" : `Alle ${nudges.length} Vorschläge anzeigen <span>+${more}</span>`; });

    const appts = [...o.today.map(a => ({ ...a, today: true })), ...o.week];
    $("#ckAppts").innerHTML = appts.length ? appts.map(a => `<a class="item ${a.today ? "item--today" : ""}" href="#kunden/${a.client_id}/termine" style="text-decoration:none">
      <div class="date"><span>${C.fmt(a.start, { month: "short" })}</span><b>${C.fmt(a.start, { day: "numeric" })}</b></div>
      <div><h3>${esc(a.title)}</h3><p>${C.fmt(a.start, { weekday: "short", hour: "2-digit", minute: "2-digit" })} Uhr · ${esc(a.company)}${a.project ? " · " + esc(a.project) : ""}</p></div>${a.today ? `<span class="pill pill--neu">heute</span>` : ""}</a>`).join("")
      : `<div class="empty">Keine Termine in den nächsten 7 Tagen.</div>`;

    const max = Math.max(1, ...o.phases.map(ph => o.projects.filter(p => p.phase === ph).length));
    $("#ckPhases").innerHTML = o.projects.length ? o.phases.map(ph => { const n = o.projects.filter(p => p.phase === ph).length;
      return `<a class="phasebar" href="#projekte"><span>${ph}</span><i><em style="width:${n / max * 100}%"></em></i><b>${n}</b></a>`; }).join("") : `<div class="empty">Noch keine aktiven Projekte.</div>`;
  }

  /* ---------- Vorschläge der Automatik ---------- */
  const NUDGE_ICON = { lead: "lead", buchung: "buchung", angebot: "angebot", mahnung: "overdue", summary: "summary", inactive: "projekt", freigabe: "zahlung", team: "kontakt", absage: "angebot", frist: "termin", aufgabe: "status", support: "chat", ausfall: "overdue", speicher: "overdue", stand: "projekt" };
  const NUDGE_BTN = { schedule: "Termin vorschlagen", confirm: "Bestätigen & einladen", quoteReminder: "Kunden erinnern", openAppt: "Jetzt eintragen", open: "Projekt öffnen", release: "Freigeben & senden", assign: "Team zuweisen", openClient: "Kunde öffnen", openContract: "Vertrag öffnen", openTask: "Aufgabe öffnen", openTicket: "Anfrage öffnen", openOps: "Status ansehen" };
  const nudgeRow = n => `<div class="nudge nudge--${n.kind}" data-nid="${n.id}"><span class="todo__ico">${ICO(NUDGE_ICON[n.kind] || "status")}</span>
    <div class="nudge__m"><b>${esc(n.title)}</b><p>${esc(n.text)}</p>
      <div class="nudge__acts"><button class="ibtn ibtn--ok" data-na="go">${esc(n.action === "dunning" ? n.title.split(" fällig")[0] + " senden" : NUDGE_BTN[n.action] || "Öffnen")}</button>
        ${n.action === "release" ? `<button class="ibtn" data-na="view">Ansehen</button>` : ""}<button class="ibtn" data-na="snooze" title="3 Tage ausblenden">Später</button><button class="ibtn" data-na="done" title="Ohne Aktion als erledigt markieren">Erledigt</button></div></div></div>`;
  $("#ckTodo").addEventListener("click", async e => {
    const b = e.target.closest("[data-na]"); if (!b) return;
    const n = (cockpit.nudges || []).find(x => x.id === +b.closest("[data-nid]").dataset.nid); if (!n) return;
    const a = b.dataset.na, done = () => api(`/automation/nudges/${n.id}/done`, { method: "POST", body: {} });
    try {
      if (a === "done") { await done(); toast("Als erledigt markiert"); }
      else if (a === "snooze") { await api(`/automation/nudges/${n.id}/snooze`, { method: "POST", body: { days: 3 } }); toast("Für 3 Tage ausgeblendet"); }
      else if (n.action === "schedule") return window.KUNDEN.schedule(n.client_id);
      else if (n.action === "openAppt") return window.KUNDEN.editAppt(n.ref_id, n.client_id);
      else if (n.action === "open" || n.action === "openClient") { location.hash = n.href; return; }
      else if (a === "view") return window.FIN.open(n.ref_id);
      else if (n.action === "openContract") return window.SOFT.open(n.ref_id);
      else if (n.action === "openTask") return window.WORK.openTask(n.ref_id);
      else if (n.action === "openTicket" || n.action === "openOps") { location.hash = n.href; return; }
      else if (n.action === "assign") { const p = await api(`/projects/${n.ref_id}`); return assign(p, () => { cockpit(); window.updateBadges?.(); }); }
      else {
        b.disabled = true;
        if (n.action === "confirm") { const r = await api(`/bookings/${n.ref_id}`, { method: "PATCH", body: { status: "bestaetigt", notify: true } }); await done(); toast(r.mailed ? "Bestätigt – Einladung mit Video-Link ist raus." : "Bestätigt – Einladung liegt im Postausgang."); }
        if (n.action === "release") {
          const inv = await api(`/finance/invoices/${n.ref_id}`);
          if (!(await UI.confirm(`${inv.title || "Rechnung"} · ${money(inv.gross)} brutto an ${inv.client_email}. Die Rechnung bekommt ihre Nummer, ist danach nicht mehr änderbar und geht mit PDF an den Kunden.`, { title: "Rechnung festschreiben & senden?", ok: "Freigeben & senden" }))) { b.disabled = false; return; }
          const r = await api(`/finance/invoices/${n.ref_id}/issue`, { method: "POST", body: { send: true } });
          toast(`${r.invoice.number} ${r.mailed ? "festgeschrieben und verschickt" : "festgeschrieben – Mail liegt im Postausgang"}.`);
        }
        if (n.action === "quoteReminder") { const r = await api(`/automation/nudges/${n.id}/send`, { method: "POST", body: {} }); toast(r.mailed ? "Nachfrage zum Angebot verschickt." : "Nachfrage liegt im Postausgang (E-Mail noch nicht eingerichtet)."); }
        if (n.action === "dunning") {
          const label = n.title.split(" fällig")[0];
          if (!(await UI.confirm(`${n.text.split(" – ")[0]}: Die ${label} geht mit der Rechnung als PDF an den Kunden.`, { title: `${label} senden?`, ok: "Senden" }))) { b.disabled = false; return; }
          const r = await api(`/finance/invoices/${n.ref_id}/remind`, { method: "POST", body: {} }); await done(); toast(`${r.label} ${r.mailed ? "verschickt" : "liegt im Postausgang"}.`);
        }
      }
      cockpit(); window.updateBadges?.();
    } catch (err) { toast(err.message); b.disabled = false; }
  });

  /* ---------- Posteingang ----------
     Der frühere Posteingang ist jetzt die Ansicht „Chats“ (admin/chats.js). Terminanfragen und Anmerkungen stehen weiter im Cockpit
     unter „Hinweise und Nachrichten“ (Terminanfragen führen in die Kundenakte → Termine, dort mit Annehmen/Ablehnen). Alte Fassung: _sicherung-2026-11-27/chats/admin/board.js */

  /* ---------- Projekte: Team-Auslastung, Filter, kompakte Liste ---------- */
  const PH = ["Erstgespräch", "Konzept", "Prototyp", "Umsetzung", "Launch", "Betreuung"];
  // Aufwand je Phase (Umsetzung bindet am meisten); 8 Punkte ≈ eine volle Person
  const EFFORT = { "Erstgespräch": .3, "Konzept": .7, "Prototyp": 1, "Umsetzung": 1.2, "Launch": .8, "Betreuung": .3 }, CAPACITY = 8;
  const loadOf = u => { const pts = Object.entries(u.load?.phases || {}).reduce((s, [ph, n]) => s + (EFFORT[ph] || .5) * n, 0); return Math.round(pts / CAPACITY * 100); };
  const level = pct => pct >= 100 ? ["voll ausgelastet", "full"] : pct >= 70 ? ["gut ausgelastet", "mid"] : ["hat Kapazität", "free"];
  let pPhase = "aktiv", pTeam = "alle", pKind = "alle", pModel = "alle", pBereich = "alle", pSort = "aktivitaet", pSearch = "";
  const pState = { all: [], team: [], neu: {}, gruppen: [] };

  async function projects() {
    const [, pid, gid] = location.hash.slice(1).split("/");
    // Seite einer Projektgruppe (#projekte/gruppe/<id>), server/projektgruppen.mjs
    if (pid === "gruppe" && gid) { $("#pList").hidden = true; $("#projectPage").hidden = false; return gruppeSeite(+gid); }
    if (pid) {
      // Alle Bereiche (Website, Software, Hardware) haben dieselbe Projektseite; Hardware bekommt dort die Karte „Ausarbeitung“
      $("#pList").hidden = true; $("#projectPage").hidden = false; return window.KUNDEN.openProjectPage(+pid); }
    $("#pList").hidden = false; $("#projectPage").hidden = true;
    const [all, team, neu, gruppen] = await Promise.all([api("/projects"), ME.owner ? api("/team") : Promise.resolve([]), api("/neuigkeiten").catch(() => ({ projekte: {} })), api("/projektgruppen").catch(() => [])]);
    pState.all = all; pState.team = team.filter(u => u.active && !u.invited); pState.neu = neu.projekte || {}; pState.gruppen = gruppen;
    renderProjects();
  }
  function filtered() {
    const all = pState.all, active = all.filter(p => p.status === "aktiv");
    let list = pPhase === "neu" ? all.filter(p => pState.neu[p.id]) : pPhase === "aktiv" ? active : PH.includes(pPhase) ? active.filter(p => p.phase === pPhase) : pPhase === "angebot" ? all.filter(p => p.status === "anfrage" && p.offerOpen) : pPhase === "anfrage" ? all.filter(p => p.status === "anfrage" && !p.offerOpen) : all.filter(p => p.status === pPhase);
    const has = (p, id) => (p.members || []).some(m => String(m.id) === String(id));
    if (pTeam === "me") list = list.filter(p => has(p, ME.id)); else if (pTeam === "none") list = list.filter(p => !(p.members || []).length); else if (pTeam !== "alle") list = list.filter(p => has(p, pTeam));
    if (pBereich !== "alle") list = list.filter(p => (p.bereich || "software") === pBereich);
    if (pKind !== "alle") list = list.filter(p => (p.kind || "–") === pKind);
    if (pModel !== "alle") list = list.filter(p => (p.model || "–") === pModel);
    const q = pSearch.trim().toLowerCase(); if (q) list = list.filter(p => `${p.title} ${p.client.company} ${p.kind || ""} ${(p.members || []).map(m => m.name).join(" ")}`.toLowerCase().includes(q));
    const sorters = { aktivitaet: (a, b) => String(b.last_activity).localeCompare(String(a.last_activity)), termin: (a, b) => (a.next?.start || "9").localeCompare(b.next?.start || "9"),
      phase: (a, b) => a.phaseIndex - b.phaseIndex, kunde: (a, b) => a.client.company.localeCompare(b.client.company, "de"), aufmerksamkeit: (a, b) => (b.openNotes + b.unread * 2) - (a.openNotes + a.unread * 2),
      wert: (a, b) => (b.offer_net || 0) - (a.offer_net || 0), neu: (a, b) => (pState.neu[b.id]?.n || 0) - (pState.neu[a.id]?.n || 0) || String(b.last_activity).localeCompare(String(a.last_activity)) };
    return list.sort(sorters[pSort]);
  }
  function renderProjects() {
    const all = pState.all, team = pState.team, active = all.filter(p => p.status === "aktiv"), unassigned = active.filter(p => !(p.members || []).length);
    $("#pbTitle").textContent = ME.owner ? "Alle Projekte" : "Meine Projekte";
    { const anfragen = all.filter(p => p.status === "anfrage").length; $("#pbSub").textContent = `${active.length} aktiv${anfragen ? ` · ${anfragen} Anfrage${anfragen === 1 ? "" : "n"}` : ""} · ${all.length - active.length - anfragen} pausiert oder abgeschlossen`; }
    // Team-Auslastung: wer macht gerade wie viel – Klick filtert die Liste
    $("#pLoad").innerHTML = ME.owner ? team.map(u => { const pct = loadOf(u), [lt, lc] = level(pct);
      return `<button class="wl ${String(pTeam) === String(u.id) ? "on" : ""}" data-team="${u.id}"><span class="avatar">${esc(initials(u.name))}</span>
        <span class="wl__m"><b>${esc(u.name)}${u.me ? " (Sie)" : ""}</b><small>${u.load.active} Projekt${u.load.active === 1 ? "" : "e"} · ${u.load.clients} Kunde${u.load.clients === 1 ? "" : "n"}</small><span class="wl__vol">${money(u.load.volume)} <small>Auftragsvolumen</small></span>
        <span class="meter meter--${lc}"><i style="width:${Math.min(100, Math.max(4, pct))}%"></i></span><small class="meter__l meter__l--${lc}">${pct} % · ${lt}</small></span></button>`; }).join("")
      + `<button class="wl wl--none ${pTeam === "none" ? "on" : ""} ${unassigned.length ? "wl--warn" : ""}" data-team="none"><span class="avatar avatar--none">?</span><span class="wl__m"><b>Nicht zugewiesen</b><small>${unassigned.length ? `${unassigned.length} aktive${unassigned.length === 1 ? "s Projekt wartet" : " Projekte warten"} auf ein Team` : "alles verteilt ✓"}</small></span></button>` : "";
    const chips = [["aktiv", "Alle aktiven", active.length], ["neu", "Mit Neuigkeiten", Object.keys(pState.neu).length], ["anfrage", "Vor dem Auftrag", all.filter(p => p.status === "anfrage" && !p.offerOpen).length], ["angebot", "Angebot offen", all.filter(p => p.status === "anfrage" && p.offerOpen).length], ...PH.map(ph => [ph, ph, active.filter(p => p.phase === ph).length]), ["pausiert", "Pausiert", all.filter(p => p.status === "pausiert").length], ["abgeschlossen", "Abgeschlossen", all.filter(p => p.status === "abgeschlossen").length]];
    const count = (key, fn) => { const m = new Map(); active.forEach(p => { const k = fn(p) || "–"; m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]).map(([v, n]) => ({ v, l: v, n })); };
    const teamOpts = ME.owner ? [{ v: "alle", l: "Ganzes Team" }, { v: "me", l: "Meine Projekte" }, { v: "none", l: "Nicht zugewiesen", n: unassigned.length }, { sep: "Person" }, ...team.map(u => ({ v: u.id, l: u.name, av: initials(u.name), n: u.load.active }))] : null;
    const any = pTeam !== "alle" || pBereich !== "alle" || pKind !== "alle" || pModel !== "alle" || pSearch;
    $("#pboard").innerHTML = `
      <div class="pctl">
        <div class="pchips">${chips.filter(c => c[2] || c[0] === "aktiv").map(([k, l, n]) => `<button data-pf="${esc(k)}" class="${k === pPhase ? "on" : ""}">${esc(l)}<em>${n}</em></button>`).join("")}</div>
        <div class="pctl__r"><input type="search" id="pSearch" class="lsearch" placeholder="Projekt, Kunde oder Person suchen …" value="${esc(pSearch)}" autocomplete="off">
          ${teamOpts ? DD.html("pTeam", teamOpts, pTeam, { label: "Wer" }) : ""}
          ${DD.html("pBereich", [{ v: "alle", l: "Software & Hardware" }, { v: "software", l: "Software", n: active.filter(p => p.bereich !== "hardware").length }, { v: "hardware", l: "Hardware", n: active.filter(p => p.bereich === "hardware").length }], pBereich, { label: "Bereich" })}
          ${DD.html("pKind", [{ v: "alle", l: "Alle Arten" }, ...count("kind", p => p.kind)], pKind, { label: "Art" })}
          ${DD.html("pModel", [{ v: "alle", l: "Alle Modelle" }, ...count("model", p => p.model)], pModel, { label: "Modell" })}
          ${DD.html("pSort", [{ v: "aktivitaet", l: "Zuletzt aktiv" }, { v: "neu", l: "Neuigkeiten zuerst" }, { v: "aufmerksamkeit", l: "Braucht Aufmerksamkeit" }, { v: "termin", l: "Nächster Termin" }, { v: "phase", l: "Phase" }, { v: "kunde", l: "Kunde A–Z" }, ...(ME.owner ? [{ v: "wert", l: "Auftragswert" }] : [])], pSort, { label: "Sortierung" })}
          ${any ? `<button class="link" data-reset>Filter zurücksetzen</button>` : ""}</div></div>
      ${gruppenLeiste()}
      <div id="plist"></div>`;
    renderList();
  }
  function renderList() {
    const list = filtered(), all = pState.all;
    $("#plist").innerHTML = list.length ? `<div class="ptab"><div class="ptab__h"><span>Projekt</span><span>Phase</span><span>Team</span><span>Nächster Termin</span><span>Offen</span>${ME.owner ? `<span class="num">Auftrag</span>` : ""}<span>Aktivität</span></div>
      ${list.map(p => `<div class="ptab__r ${p.status !== "aktiv" ? "ptab__r--off" : ""} ${pState.neu[p.id] ? "ptab__r--neu" : ""}" data-href="${projektHref(p)}" role="link" tabindex="0">
        <span class="pt__main"><b>${esc(p.title)} ${bereichTag(p)}${p.status === "anfrage" ? (p.vorgang?.wer === "kunde" ? ` <span class="bereich bereich--angebot">Angebot offen</span>` : p.vorgang?.wer === "geplant" ? ` <span class="bereich bereich--anfrage">Gespräch geplant</span>` : p.vorgang?.schritt === 2 ? ` <span class="bereich bereich--anfrage">Gespräch geführt · Angebot fehlt</span>` : ` <span class="bereich bereich--anfrage">Neu · noch kein Termin</span>`) : ""}</b><small>${esc(p.client.company)}${p.kind ? " · " + esc(p.kind) : ""}${(p.gruppen || []).length ? ` · <span class="pgr__in">in ${p.gruppen.map(g => esc(g.name)).join(", ")}</span>` : ""}</small>${pState.neu[p.id] ? `<small class="pneu"><em>${pState.neu[p.id].n} neu</em>${esc(pState.neu[p.id].letzte)}</small>` : ""}</span>
        <span><span class="mstep ${p.status === "abgeschlossen" ? "mstep--zu" : ""}">${PH.map((_, k) => `<i class="${p.status === "abgeschlossen" || k < p.phaseIndex ? "done" : k === p.phaseIndex ? "now" : ""}"></i>`).join("")}</span><small>${p.status === "abgeschlossen" ? "✓ Abgeschlossen" : esc(p.phase)}${p.prototype && p.status !== "abgeschlossen" ? ` · V${p.prototype}` : ""}</small></span>
        <span class="pteam">${(p.members || []).map(m => `<span class="avatar avatar--xs" title="${esc(m.name)}">${esc(initials(m.name))}</span>`).join("") || (ME.owner ? `<button class="assignbtn" data-assign="${p.id}">+ Zuweisen</button>` : "")}</span>
        <span>${p.next ? `<b class="ptab__date">${C.fmt(p.next.start, { day: "numeric", month: "short" })}</b><small>${esc(p.next.title)}</small>` : `<small class="muted">–</small>`}</span>
        <span class="pflags">${p.unread ? `<em class="flag flag--chat" title="Ungelesene Nachrichten des Kunden">${ICO("chat")}${p.unread}</em>` : ""}${p.openNotes ? `<em class="flag flag--note" title="Offene Anmerkungen">${ICO("anmerkung")}${p.openNotes}</em>` : ""}${!p.unread && !p.openNotes ? `<small class="muted">–</small>` : ""}</span>
        ${ME.owner ? `<span class="num">${p.offer_net ? money(p.offer_net) : "–"}</span>` : ""}
        <span><small>${ago(p.last_activity)}</small></span>
        <span class="akt-zeile">${AKT.knopf("pZeile", { punkte: true, extra: `data-pid="${p.id}"`, titel: `Aktionen für ${p.title}` })}</span></div>`).join("")}</div>
      <p class="pcount">${list.length} von ${all.length} Projekten</p>`
      : `<div class="empty">${all.length ? "Keine Projekte für diese Filter." : ME.owner ? "Noch keine Projekte – legen Sie oben rechts das erste an." : "Ihnen ist noch kein Projekt zugewiesen."}</div>`;
  }
  // ⋯ in der Projektliste – gilt auch für Hardware-Projekte (deren Seite ist die Hardware-App)
  AKT.on("pZeile", btn => {
    const p = pState.all.find(x => x.id === +btn.dataset.pid); if (!p) return [];
    const offen = p.status !== "abgeschlossen";
    return [
      { t: "", items: [{ l: "Öffnen", fn: () => { location.hash = projektHref(p); } }] },
      { t: "Verkaufen", items: ME.owner && offen ? [{ l: "Angebot erstellen", hint: p.bereich === "hardware" ? "zuerst das Entwicklungskonzept" : "", fn: () => window.angebotErstellen({ client_id: p.client.id, project_id: p.id, title: p.title, bereich: p.bereich }) }] : [] },
      { t: "Kunde", items: [{ l: "Nachricht an Kunden", hint: p.client.company, fn: () => { location.hash = `#chats/${p.client.id}/${p.id}`; } }] },
      { t: "Projektgruppe", items: ME.owner ? [{ l: "Zu Projektgruppe hinzufügen", hint: "Projekte, die zusammengehören", fn: () => zurGruppe(p, projects) }] : [] },
      { t: "Projekt", items: ME.owner && offen ? [{ l: "Abschließen", hint: "steht danach unter „Abgeschlossen“", fn: async () => {
        if (!(await UI.confirm(`„${p.title}“ gilt dann als abgeschlossen. Der Kunde sieht es im Portal.`, { title: "Projekt abschließen?", ok: "Abschließen" }))) return;
        await api(`/projects/${p.id}`, { method: "PATCH", body: { status: "abgeschlossen", notify: true } }); toast("Projekt abgeschlossen");
        pState.all = await api("/projects"); renderProjects(); } }] : [] },
    ];
  });
  DD.on("pTeam", v => { pTeam = v; renderProjects(); });
  DD.on("pBereich", v => { pBereich = v; renderProjects(); });
  DD.on("pKind", v => { pKind = v; renderProjects(); });
  DD.on("pModel", v => { pModel = v; renderProjects(); });
  DD.on("pSort", v => { pSort = v; renderProjects(); });
  $("#pLoad").addEventListener("click", e => { const b = e.target.closest("[data-team]"); if (!b) return; pTeam = String(pTeam) === b.dataset.team ? "alle" : b.dataset.team; renderProjects(); });
  $("#pboard").addEventListener("click", e => {
    const c = e.target.closest("[data-pf]"); if (c) { pPhase = c.dataset.pf; return renderProjects(); }
    if (e.target.closest("[data-gneu]")) return gruppeBearbeiten(null, []);
    if (e.target.closest("[data-reset]")) { pTeam = pKind = pModel = pBereich = "alle"; pSearch = ""; return renderProjects(); }
    const as = e.target.closest("[data-assign]"); if (as) { e.stopPropagation(); const p = pState.all.find(x => x.id === +as.dataset.assign); return assign(p, projects); }
    const r = e.target.closest("[data-href]"); if (r) location.hash = r.dataset.href;
  });
  $("#pboard").addEventListener("keydown", e => { const r = e.target.closest("[data-href]"); if (r && e.key === "Enter") location.hash = r.dataset.href; });
  $("#pboard").addEventListener("input", e => { if (e.target.id === "pSearch") { pSearch = e.target.value; renderList(); } });
  $("#newProjectBtn").addEventListener("click", () => newProject().catch(err => toast(err.message)));

  /* ---------- Zuweisen mit Blick auf die Auslastung ---------- */
  const assignList = (team, on) => `<div class="asgl">${team.map(u => { const pct = loadOf(u), [lt, lc] = level(pct);
    return `<label class="asg"><input type="checkbox" value="${u.id}" ${on.has(u.id) ? "checked" : ""}><span class="asg__chk"></span>
      <span class="avatar">${esc(initials(u.name))}</span>
      <span class="asg__m"><b>${esc(u.name)}${u.me ? " (Sie)" : ""} <small>${esc(u.roleLabel)}</small></b>
        <small>${u.load.active} aktive Projekte · ${u.load.clients} Kunden · ${money(u.load.volume)} Auftragsvolumen${u.load.appts ? ` · ${u.load.appts} Termin${u.load.appts === 1 ? "" : "e"} diese Woche` : ""}</small>
        <span class="asg__ph">${PH.filter(ph => u.load.phases[ph]).map(ph => `<i>${u.load.phases[ph]}× ${ph}</i>`).join("") || "<i>noch frei</i>"}</span></span>
      <span class="asg__load"><span class="meter meter--${lc}"><i style="width:${Math.min(100, Math.max(4, pct))}%"></i></span><small class="meter__l meter__l--${lc}">${pct} %<br>${lt}</small></span></label>`; }).join("")}</div>`;
  async function assign(p, onDone) {
    const team = (await api("/team")).filter(u => u.active && !u.invited);
    modal(`<h2>Wer setzt „${esc(p.title)}“ um?</h2><p class="hint" style="margin:0">Die Auslastung rechnet aktive Projekte nach Aufwand der Phase (Umsetzung zählt mehr als Betreuung). Entwickler sehen nur Projekte, denen sie zugewiesen sind – ohne Beträge.</p>
      ${assignList(team, new Set((p.members || []).map(m => m.id)))}`,
      async f => { const ids = $$(".asg input:checked", f).map(i => +i.value); await api(`/projects/${p.id}/members`, { method: "PUT", body: { user_ids: ids } });
        toast(ids.length ? `Zugewiesen: ${team.filter(u => ids.includes(u.id)).map(u => u.name.split(" ")[0]).join(", ")}` : "Niemand mehr zugewiesen."); onDone?.(); }, { wide: true, ok: "Zuweisen" });
  }
  async function startOrder(c) {
    const team = (await api("/team")).filter(u => u.active && !u.invited), L = c.lead || {};
    const MODELS = ["Festpreis", "Festpreis + Betreuung", "Signature", "Anpassung bestehender Software", "Beratung"];
    modal(`<h2>Auftrag starten · ${esc(c.company)}</h2>
      <ol class="steps3"><li><b>Kunde</b><span>${esc(c.name)} bekommt Zugang zum Kundenportal</span></li><li><b>Projekt</b><span>wird angelegt – mit Auftragswert</span></li><li><b>Team</b><span>wer setzt es um?</span></li></ol>
      <label>Projekttitel<input name="title" required maxlength="160" placeholder="z. B. ${esc((L.kinds || "Web-App").split(/,\s*/)[0])} für ${esc(c.company)}"></label>
      <div class="field"><span>Bereich</span>${DD.html("so-bereich", [{ v: "software", l: "Software – digitale Lösung" }, { v: "hardware", l: "Hardware – physisches Produkt" }], /hardware/i.test(L.kinds || "") ? "hardware" : "software", { field: "bereich" })}</div>
      <div class="two"><label>Art<input name="kind" value="${esc((L.kinds || "").split(/,\s*/)[0] || "")}" placeholder="z. B. Web-App"></label>
        <div class="field"><span>Modell</span>${DD.html("so-model", [{ v: "", l: "– noch offen –" }, ...MODELS.map(m => ({ v: m, l: m }))], "", { field: "model" })}</div></div>
      <div class="two"><label>Auftragswert netto (€)<input name="offer_net" inputmode="decimal" placeholder="${L.budget ? esc(L.budget) : "z. B. 24.000"}"></label>
        <div class="field"><span>Startphase</span>${DD.html("so-phase", PH.map(ph => ({ v: ph, l: ph })), "Konzept", { field: "phase" })}</div></div>
      <div><b class="flabel">Wer setzt es um? <small class="muted" style="font-weight:400">– Auslastung und Auftragsvolumen je Person</small></b>${assignList(team, new Set())}</div>
      <label class="check"><input type="checkbox" name="invite" checked> Einladung zum Kundenportal an ${esc(c.email)} senden</label>`,
      async f => {
        const ids = $$(".asg input:checked", f).map(i => +i.value);
        if (!ids.length && !(await UI.confirm("Das Projekt erscheint dann unter „Nicht zugewiesen“, bis jemand zugewiesen ist.", { title: "Ohne Team starten?", ok: "Ohne Team starten" }))) throw new Error("Bitte wählen Sie, wer das Projekt umsetzt.");
        const r = await api(`/clients/${c.id}/stage`, { method: "PATCH", body: { stage: "mandant", sendInvite: f.invite.checked } });
        const p = await api(`/clients/${c.id}/projects`, { method: "POST", body: { title: f.title.value, bereich: f.bereich.value, kind: f.kind.value, model: f.model.value, phase: f.phase.value, description: "", notify: false } });
        if (f.offer_net.value.trim()) await api(`/projects/${p.id}`, { method: "PATCH", body: { offer_net: f.offer_net.value.trim(), notify: false } });
        if (ids.length) await api(`/projects/${p.id}/members`, { method: "PUT", body: { user_ids: ids } });
        window.updateBadges?.(); location.hash = `#projekte/${p.id}`;
        toast(`${c.company} ist jetzt Kunde – Projekt angelegt${ids.length ? " und zugewiesen" : ""}.`);
        if (r.inviteLink && r.mailed !== true) setTimeout(() => UI.link("Zugang zum Kundenportal", f.invite.checked ? "Die Einladung liegt im Postausgang (E-Mail noch nicht eingerichtet). Schicken Sie den Link bis dahin selbst:" : "Schicken Sie diesen Link (14 Tage gültig):", r.inviteLink), 400);
      }, { wide: true, ok: "Auftrag starten" });
  }
  async function newProject(clientId) {
    const [clients, team, all] = await Promise.all([api("/clients"), api("/team"), api("/projects")]);
    const cands = clients.filter(c => c.stage === "mandant" || c.stage === "interessent").sort((a, b) => a.company.localeCompare(b.company, "de"));
    const kinds = [...new Set(all.map(p => p.kind).filter(Boolean))].sort();
    const MODELS = ["Festpreis", "Festpreis + Betreuung", "Signature", "Anpassung bestehender Software", "Beratung"];
    modal(`<h2>Neues Projekt</h2>
      <div class="field"><span>Bereich</span>${DD.html("np-bereich", [{ v: "software", l: "Software – digitale Lösung" }, { v: "hardware", l: "Hardware – physisches Produkt" }], "software", { field: "bereich" })}</div>
      <div class="field"><span>Kunde</span>${DD.html("np-client", [...cands.filter(c => c.stage === "mandant").map(c => ({ v: c.id, l: c.company })), ...(cands.some(c => c.stage === "interessent") ? [{ sep: "Interessenten" }] : []), ...cands.filter(c => c.stage === "interessent").map(c => ({ v: c.id, l: c.company }))], clientId || "", { field: "client", placeholder: "Kunde wählen …" })}</div>
      <label>Titel<input name="title" required maxlength="160" placeholder="z. B. Praxissoftware mit Online-Anamnese"></label>
      <div class="two"><label>Art<input name="kind" list="npKinds" placeholder="z. B. Web-App"><datalist id="npKinds">${kinds.map(k => `<option value="${esc(k)}">`).join("")}</datalist></label>
        <div class="field"><span>Modell</span>${DD.html("np-model", [{ v: "", l: "– noch offen –" }, ...MODELS.map(m => ({ v: m, l: m }))], "", { field: "model" })}</div></div>
      <div class="field"><span>Startphase</span>${DD.html("np-phase", PH.map(ph => ({ v: ph, l: ph })), "Erstgespräch", { field: "phase" })}</div>
      <label>Kurzbeschreibung (sieht der Kunde)<textarea name="description" rows="2"></textarea></label>
      <div><b class="flabel">Wer setzt es um?</b>${assignList(team.filter(u => u.active && !u.invited), new Set())}</div>
      <label class="check"><input type="checkbox" name="notify" checked> Kunden informieren, dass das Projekt angelegt ist</label>`,
      async f => {
        const cid = +f.client.value; if (!cid) throw new Error("Bitte einen Kunden wählen.");
        const p = await api(`/clients/${cid}/projects`, { method: "POST", body: { title: f.title.value, bereich: f.bereich.value, kind: f.kind.value, model: f.model.value, phase: f.phase.value, description: f.description.value, notify: f.notify.checked } });
        const ids = $$(".asg input:checked", f).map(i => +i.value);
        if (ids.length) await api(`/projects/${p.id}/members`, { method: "PUT", body: { user_ids: ids } });
        toast(ids.length ? "Projekt angelegt und zugewiesen" : "Projekt angelegt – noch niemand zugewiesen"); location.hash = projektHref(p);
      }, { wide: true, ok: "Projekt anlegen" });
  }

  /* ---------- Team ---------- */
  async function team() {
    const list = await api("/team");
    $("#teamList").innerHTML = list.map(u => `
      <div class="tm ${u.active ? "" : "tm--off"}" data-id="${u.id}">
        <span class="avatar tm__av">${esc(initials(u.name))}</span>
        <div class="tm__main"><b>${esc(u.name)}${u.me ? ` <em class="pill" style="font-size:11px">Sie</em>` : ""}</b><span>${esc(u.email)}</span>
          <p>${u.invited ? "Einladung offen" : u.last_login ? "zuletzt angemeldet " + ago(u.last_login) : "noch nie angemeldet"}${u.active ? "" : " · gesperrt"}</p>
          ${u.active && !u.invited ? (() => { const pct = loadOf(u), [lt, lc] = level(pct); return `<span class="tm__load"><span class="meter meter--${lc}"><i style="width:${Math.min(100, Math.max(4, pct))}%"></i></span><small class="meter__l meter__l--${lc}">${u.load.active} aktive Projekte · ${money(u.load.volume)} Auftragsvolumen · ${pct} % · ${lt}</small></span>`; })() : ""}</div>
        <div class="tm__role"><span class="pill ${u.role === "inhaber" ? "pill--neu" : ""}">${esc(u.roleLabel)}</span></div>
        <div class="tm__projects">${u.projects.filter(p => p.status === "aktiv").length ? u.projects.filter(p => p.status === "aktiv").map(p => `<a class="tag" href="#projekte/${p.id}">${esc(p.title)} <small>· ${esc(p.company)}</small></a>`).join("") : u.role === "inhaber" ? `<span class="hint" style="margin:0">sieht alle Projekte</span>` : `<span class="hint" style="margin:0">noch keinem Projekt zugewiesen</span>`}</div>
        <div class="tm__acts">${u.me ? "" : `
          <button class="btn btn--ghost btn--sm" data-tm="projects">Projekte</button>
          <button class="btn btn--ghost btn--sm" data-tm="role">${u.role === "inhaber" ? "Zu Entwickler" : "Zu Inhaber"}</button>
          ${u.invited ? `<button class="btn btn--ghost btn--sm" data-tm="invite">Link</button>` : ""}
          <button class="btn ${u.active ? "btn--danger" : "btn--ghost"} btn--sm" data-tm="active">${u.active ? "Sperren" : "Aktivieren"}</button>`}</div>
      </div>`).join("");
    team.list = list;
  }
  $("#teamList").addEventListener("click", async e => {
    const b = e.target.closest("[data-tm]"); if (!b) return;
    const u = team.list.find(x => x.id === +b.closest(".tm").dataset.id), act = b.dataset.tm;
    try {
      if (act === "role") { if (!(await UI.confirm(u.role !== "inhaber" ? "Inhaber sehen auch Finanzen, Vertrieb und das Team." : "Entwickler sehen nur zugewiesene Projekte.", { title: `${u.name} zum ${u.role === "inhaber" ? "Entwickler" : "Inhaber"} machen?` }))) return; await api(`/team/${u.id}`, { method: "PATCH", body: { role: u.role === "inhaber" ? "entwickler" : "inhaber" } }); }
      if (act === "active") { if (u.active && !(await UI.confirm("Die Person wird sofort abgemeldet.", { title: `Zugang von ${u.name} sperren?`, ok: "Sperren", danger: true }))) return; await api(`/team/${u.id}`, { method: "PATCH", body: { active: !u.active } }); }
      if (act === "invite") { const r = await api(`/team/${u.id}/invite`, { method: "POST", body: {} }); UI.link("Einladungslink", "14 Tage gültig – ein älterer Link wird ungültig.", r.inviteLink); }
      if (act === "projects") return projectPicker(u);
      team(); toast("Gespeichert");
    } catch (err) { toast(err.message); }
  });
  async function projectPicker(u) {
    const clients = await api("/clients");
    const groups = await Promise.all(clients.map(c => api(`/clients/${c.id}/projects`).then(ps => ({ c, ps }))));
    const on = new Set(u.projects.map(p => p.id));
    modal(`<h2>Projekte für ${esc(u.name)}</h2><p class="hint">${esc(u.name.split(" ")[0])} sieht nur diese Projekte – mit Chat, Prototypen, Anmerkungen und Terminen, aber ohne Beträge.</p>
      <div class="pickgrid">${groups.filter(g => g.ps.length).map(g => `<div><b>${esc(g.c.company)}</b>${g.ps.map(p => `<label class="check"><input type="checkbox" value="${p.id}" ${on.has(p.id) ? "checked" : ""}> ${esc(p.title)}</label>`).join("")}</div>`).join("") || `<p class="hint">Noch keine Projekte vorhanden.</p>`}</div>`,
      async box => { await api(`/team/${u.id}`, { method: "PATCH", body: { projects: $$("input:checked", box).map(i => +i.value) } }); toast("Projekte zugewiesen"); team(); });
  }
  $("#newMember").addEventListener("click", () => modal(`<h2>Person ins Team einladen</h2>
      <label>Name<input name="name" required maxlength="120"></label>
      <label>E-Mail<input name="email" type="email" required maxlength="160"></label>
      <label>Rolle<select name="role"><option value="entwickler">Entwickler – nur zugewiesene Projekte</option><option value="inhaber">Inhaber – alles</option></select></label>
      <label class="check"><input type="checkbox" name="sendInvite" checked> Einladung per E-Mail senden</label>`,
    async box => {
      const f = $("form", box) || box;
      const r = await api("/team", { method: "POST", body: { name: f.name.value, email: f.email.value, role: f.role.value, sendInvite: f.sendInvite.checked } });
      team(); UI.link("Einladung", r.mailed === true ? "Einladung verschickt. Zur Sicherheit hier noch der Link:" : "Zugang angelegt. Diesen Link der Person schicken (14 Tage gültig):", r.inviteLink);
    }));

  /* ---------- Projektgruppen: Projekte, die zusammengehören (server/projektgruppen.mjs) ---------- */
  // Der Inhaber wählt frei, auch über Kunden und Bereiche hinweg; ein Projekt darf in mehreren Gruppen stecken.
  // Auflösen löscht nur die Gruppe, an den Projekten ändert sich nichts.
  function gruppenLeiste() {
    const gs = pState.gruppen || [];
    if (!gs.length && !ME.owner) return "";
    const n = k => `${k} Projekt${k === 1 ? "" : "e"}`;
    return `<div class="pgr"><div class="pgr__kopf"><span><b>Projektgruppen</b><small>Projekte, die zusammengehören, z. B. Fahrzeuge, die gemeinsam fliegen sollen</small></span>${ME.owner ? `<button class="btn btn--ghost btn--sm" type="button" data-gneu>+ Projektgruppe</button>` : ""}</div>
      ${gs.length ? `<div class="pgr__liste">${gs.map(g => `<a class="pgr__k" href="#projekte/gruppe/${g.id}"><b>${esc(g.name)}</b><small>${n(g.projekte.length)}</small>
        <span class="pgr__chips">${g.projekte.slice(0, 4).map(p => `<i>${esc(p.title)}</i>`).join("")}${g.projekte.length > 4 ? `<i>+${g.projekte.length - 4}</i>` : ""}</span></a>`).join("")}</div>`
        : `<p class="pgr__leer">Noch keine Projektgruppe. Mit „+ Projektgruppe“ mehrere Projekte zusammenfassen.</p>`}</div>`;
  }
  async function gruppeBearbeiten(g, vorwahl = [], fertig) {
    const alle = pState.all.length ? pState.all : await api("/projects");
    const an = new Set(g ? g.projekte.map(p => p.id) : vorwahl);
    const liste = [...alle].sort((a, b) => (an.has(b.id) ? 1 : 0) - (an.has(a.id) ? 1 : 0));
    modal(`<h2>${g ? "Projektgruppe bearbeiten" : "Neue Projektgruppe"}</h2>
      <label>Name<input name="name" required maxlength="120" value="${esc(g?.name || "")}" placeholder="z. B. Sarus 1 und 2"></label>
      <label>Wofür <small class="muted">(freiwillig)</small><textarea name="zweck" rows="2" maxlength="600" placeholder="z. B. Drohne und Jet Drohne sollen gemeinsam Einsätze fliegen">${esc(g?.zweck || "")}</textarea></label>
      <div class="pgr__feld"><b class="flabel">Projekte <small class="muted" style="font-weight:400">– frei wählbar, auch von verschiedenen Kunden. Jedes Projekt bleibt ein eigenes Projekt.</small></b>
        <input type="search" class="lsearch" data-gsuche placeholder="Projekt oder Kunde suchen …" autocomplete="off">
        <div class="pgr__wahl">${liste.map(p => `<label class="pgr__opt" data-text="${esc(`${p.title} ${p.client.company}`.toLowerCase())}"><input type="checkbox" value="${p.id}" ${an.has(p.id) ? "checked" : ""}>
          <span><b>${esc(p.title)}</b> ${bereichTag(p)}<small>${esc(p.client.company)}${p.status !== "aktiv" ? " · " + esc(p.status) : ""}</small></span></label>`).join("")}</div></div>`,
      async f => {
        const ids = $$(".pgr__wahl input:checked", f).map(i => +i.value);
        if (!ids.length) throw new Error("Bitte mindestens ein Projekt wählen.");
        const body = { name: f.name.value, zweck: f.zweck.value };
        let neu;
        if (g) { await api(`/projektgruppen/${g.id}`, { method: "PATCH", body }); neu = await api(`/projektgruppen/${g.id}/projekte`, { method: "PUT", body: { projekte: ids } }); }
        else neu = await api("/projektgruppen", { method: "POST", body: { ...body, projekte: ids } });
        toast(g ? "Projektgruppe gespeichert" : `Projektgruppe „${neu.name}“ angelegt`);
        if (fertig) fertig(); else location.hash = `#projekte/gruppe/${neu.id}`;
      }, { wide: true, ok: g ? "Speichern" : "Anlegen" });
    const box = $$(".modal").pop(), such = box && $("[data-gsuche]", box);
    such?.addEventListener("input", () => { const q = such.value.trim().toLowerCase(); $$(".pgr__opt", box).forEach(o => { o.hidden = !!q && !o.dataset.text.includes(q); }); });
  }
  async function zurGruppe(p, fertig) {
    const frei = (await api("/projektgruppen")).filter(g => !g.projekte.some(x => x.id === p.id));
    if (!frei.length) return gruppeBearbeiten(null, [p.id], fertig);
    modal(`<h2>„${esc(p.title)}“ zu einer Projektgruppe</h2>
      <div class="pgr__wahl">${frei.map((g, i) => `<label class="pgr__opt"><input type="radio" name="g" value="${g.id}" ${i ? "" : "checked"}><span><b>${esc(g.name)}</b><small>${g.projekte.map(x => esc(x.title)).join(", ") || "noch leer"}</small></span></label>`).join("")}
        <label class="pgr__opt"><input type="radio" name="g" value="neu"><span><b>Neue Projektgruppe …</b></span></label></div>`,
      async f => {
        const v = f.g.value;
        if (v === "neu") { setTimeout(() => gruppeBearbeiten(null, [p.id], fertig), 0); return; }
        const g = await api(`/projektgruppen/${v}/projekte`, { method: "POST", body: { project_id: p.id } });
        toast(`„${p.title}“ gehört jetzt zu „${g.name}“`); fertig?.();
      }, { ok: "Hinzufügen" });
  }
  async function gruppeSeite(id) {
    const host = $("#projectPage");
    let g;
    try { g = await api(`/projektgruppen/${id}`); }
    catch (err) { host.innerHTML = `<a class="back" href="#projekte">← Alle Projekte</a><div class="empty">${esc(err.message)}</div>`; return; }
    const kunden = [...new Set(g.projekte.map(p => p.client.company))];
    const hw = g.projekte.filter(p => p.bereich === "hardware");
    host.innerHTML = `<a class="back" href="#projekte">← Alle Projekte</a>
      <div class="card phead"><div class="khead__top">
        <div class="khead__id"><p class="kicker">Projektgruppe</p><h1>${esc(g.name)}</h1>
          <p>${g.projekte.length} Projekt${g.projekte.length === 1 ? "" : "e"}${kunden.length ? " · " + kunden.map(esc).join(", ") : ""}${g.angelegt_von ? ` · angelegt von ${esc(g.angelegt_von)}` : ""}</p>
          ${g.zweck ? `<p class="pgr__zweck">${esc(g.zweck)}</p>` : ""}</div>
        <div class="khead__acts">${ME.owner ? `<button class="btn btn--ghost btn--sm" type="button" data-gact="bearbeiten">Bearbeiten</button><button class="btn btn--ghost btn--sm" type="button" data-gact="loesen">Gruppe auflösen</button>` : ""}</div></div></div>
      <div class="pgr__karten">${g.projekte.map(p => `<div class="card pgr__pk"><a class="pgr__pt" href="#projekte/${p.id}"><b>${esc(p.title)}</b> ${bereichTag(p)}</a>
          <small>${esc(p.client.company)}${p.kind ? " · " + esc(p.kind) : ""}</small>${p.status !== "aktiv" ? `<small class="muted">${esc(p.status)}</small>` : p.bereich !== "hardware" && p.phase ? `<small class="muted">${esc(p.phase)}</small>` : ""}
          <div class="pgr__pa"><a class="btn btn--ghost btn--sm" href="#projekte/${p.id}">Projekt öffnen</a>${p.bereich === "hardware" ? `<a class="btn btn--ghost btn--sm" href="#hardware/projekt/${p.id}/modell">3D-Modell</a>` : ""}</div></div>`).join("")
        || `<div class="empty">Noch keine Projekte in dieser Gruppe.</div>`}</div>
      <div class="card pgr__hinweis"><b>Gemeinsam fliegen</b>${hw.length > 1
        ? `<small>Wähle das Fahrzeug, das du beobachtest. Die anderen Hardware-Projekte der Gruppe fliegen in derselben Welt mit (Flugsimulation → Start → „Mit Projektgruppe fliegen“).</small><div class="pgr__pa">${hw.map(x => `<button class="btn btn--ghost btn--sm" type="button" data-gflug="${x.id}">Von ${esc(x.title)} aus</button>`).join("")}</div>`
        : `<small>Dafür braucht die Gruppe mindestens zwei Hardware-Projekte.</small>`}<small>Jedes Projekt bleibt ein eigenes Projekt mit eigenem Ordner und eigener Claude-Sitzung; die Claude-Anleitung jedes Projekts nennt die anderen Projekte der Gruppe.</small></div>`;
    $$("[data-gflug]", host).forEach(b => b.addEventListener("click", () => {
      try { localStorage.setItem(`hw-gruppe-${b.dataset.gflug}`, String(g.id)); } catch { /* voll */ }
      location.hash = `#hardware/projekt/${b.dataset.gflug}/pruefen`;
    }));
    if (hw.length > 1) szenarienKarte(g, hw, host);
    $$("[data-gact]", host).forEach(b => b.addEventListener("click", async () => {
      if (b.dataset.gact === "bearbeiten") return gruppeBearbeiten(g, [], () => gruppeSeite(id));
      if (!(await UI.confirm(`„${g.name}“ wird aufgelöst. Die Projekte bleiben, wie sie sind.`, { title: "Projektgruppe auflösen?", ok: "Auflösen", danger: true }))) return;
      try { await api(`/projektgruppen/${g.id}`, { method: "DELETE", body: {} }); } catch (err) { return toast(err.message); }
      toast("Projektgruppe aufgelöst"); location.hash = "#projekte";
    }));
  }

  /** Szenarien der Gruppe (projektgruppe.json im Ordner der Gruppe, Claude darf sie schreiben); lädt alle 5 s nach, solange die Seite offen ist */
  async function szenarienKarte(g, hw, host) {
    const karte = document.createElement("div"); karte.className = "card pgr__hinweis pgr__szen";
    host.appendChild(karte);
    let stand = -1;
    const zeigen = async () => {
      if (!karte.isConnected) return false;
      let r; try { r = await api(`/projektgruppen/${g.id}/szenarien`); } catch (err) { karte.innerHTML = `<b>Szenarien</b><small>${esc(err.message)}</small>`; return true; }
      if (r.stand === stand && karte.innerHTML) return true;
      stand = r.stand;
      const liste = r.szenarien || [];
      karte.innerHTML = `<b>Szenarien</b>
        <small>Ein Szenario legt fest, welche Fahrzeuge wo starten, was sie fliegen, Wetter und Aufgabe. Es steht in <code>projektgruppe.json</code> im Ordner der Gruppe (${esc(r.ordner || "")}); Claude schreibt es dir.</small>
        ${r.fehler ? `<small class="pgr__fehler">${esc(r.fehler)}</small>` : ""}
        ${liste.length ? `<div class="pgr__szliste">${liste.map(s => `<div class="pgr__sz"><b>${esc(s.name || s.id)}</b>${s.beschreibung ? `<small>${esc(String(s.beschreibung))}</small>` : ""}
          <small class="muted">${(Array.isArray(s.fahrzeuge) ? s.fahrzeuge : []).map(f => { const p = g.projekte.find(x => x.id === Number(f.projekt)); return esc((f.name || p?.title || `Projekt ${f.projekt}`) + ((f.anzahl || 1) > 1 ? ` × ${f.anzahl}` : "")); }).join(" · ") || "keine Fahrzeuge"}</small>
          <div class="pgr__pa">${hw.map(x => `<button class="btn btn--ghost btn--sm" type="button" data-szflug="${x.id}" data-sz="${esc(s.id)}">Von ${esc(x.title)} aus</button>`).join("")}</div></div>`).join("")}</div>`
          : `<small class="muted">Noch keine Szenarien.</small>`}
        ${ME.owner ? `<div class="pgr__pa"><button class="btn btn--grad btn--sm" type="button" data-szclaude>Szenario mit Claude besprechen</button><button class="btn btn--ghost btn--sm" type="button" data-szordner>Ordner öffnen</button></div>` : ""}`;
      $$("[data-szflug]", karte).forEach(b => b.addEventListener("click", () => {
        try { localStorage.setItem(`hw-gruppe-${b.dataset.szflug}`, String(g.id)); localStorage.setItem(`hw-szenario-${b.dataset.szflug}`, JSON.stringify({ gruppe: g.id, id: b.dataset.sz })); } catch { /* voll */ }
        location.hash = `#hardware/projekt/${b.dataset.szflug}/pruefen`;
      }));
      $("[data-szclaude]", karte)?.addEventListener("click", async () => {
        const auftrag = `Wir planen ein Szenario für die gemeinsame Flugsimulation der Projektgruppe „${g.name}“. Lies CLAUDE.md und projektgruppe.json in diesem Ordner. Frag mich zuerst, was passieren soll (welche Fahrzeuge, wo sie starten, was sie fliegen, Wetter, Aufgabe), und trag das Szenario dann in projektgruppe.json ein.`;
        try { await api(`/projektgruppen/${g.id}/claude`, { method: "POST", body: { auftrag } }); toast("Claude wird im Ordner der Projektgruppe geöffnet"); } catch (err) { toast(err.message); }
      });
      $("[data-szordner]", karte)?.addEventListener("click", async () => {
        try { await api(`/projektgruppen/${g.id}/ordner`, { method: "POST", body: {} }); } catch (err) { toast(err.message); }
      });
      return true;
    };
    await zeigen();
    const uhr = setInterval(async () => { if (!(await zeigen())) clearInterval(uhr); }, 5000);
  }

  function modal(html, onSave, { wide = false, ok = "Speichern" } = {}) {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<form class="card bmodal" style="width:min(${wide ? 760 : 560}px,100%);max-height:90vh;overflow:auto;display:grid;gap:14px">${html}<p class="err" hidden></p>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-close>Abbrechen</button><button class="btn btn--grad" type="submit">${esc(ok)}</button></div></form>`;
    document.body.appendChild(m);
    const f = $("form", m);
    m.addEventListener("click", e => { if (e.target === m || e.target.closest("[data-close]")) m.remove(); });
    f.addEventListener("submit", async e => { e.preventDefault(); try { await onSave(f); m.remove(); } catch (err) { const p = $(".err", f); p.textContent = err.message; p.hidden = false; } });
    $("input:not([type=hidden]):not([type=checkbox]),select", f)?.focus();
  }

  window.BOARD = { cockpit, projects, team, assign, newProject, startOrder, arbeitsstand, vorgaenge, vereinbarungen, zurGruppe, refresh: async () => {
    if (ME.owner) await api("/automation/run", { method: "POST", body: {} }).catch(() => {}); if (location.hash.startsWith("#cockpit") || location.hash === "") cockpit(); window.updateBadges?.(); } };
})();
