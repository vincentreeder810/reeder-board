/* Board – Täglicher Stand (Baustein H1): Ordner verknüpfen, Änderungen sehen, neuen Stand mit einem Klick hochladen,
   Verbindung für Claude Code (Stand-Schlüssel). Nutzt $, esc, api, toast, ME, UI, DD, C. */
(() => {
  const C = window.RSChat;
  let S = null;
  const ago = iso => C.fmt(iso.replace(" ", "T") + "Z", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const list = (label, a) => a.length ? `<div class="stdiff__g"><b>${label}</b>${a.slice(0, 12).map(p => `<code>${esc(p)}</code>`).join("")}${a.length > 12 ? `<span>+ ${a.length - 12} weitere</span>` : ""}</div>` : "";

  async function projectCard(p) {
    const box = $("#pStand"); if (!box) return;
    box.dataset.pid = p.id;
    try { S = await api(`/projects/${p.id}/stand`); } catch (err) { box.innerHTML = ""; return; }
    BR = ME.owner ? await api("/bruecke").catch(() => null) : null;
    render(box);
  }
  // Brücke zum Rechner des Inhabers: Ordner anlegen, Claude öffnen, neuen Stand hochladen – auch vom Online-Board aus
  const BR_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17V9a8 8 0 0 1 16 0v8"/><path d="M2 17h20"/><path d="M8 17v-5M12 17V9M16 17v-5"/></svg>`;
  function brueckeKarte() {
    if (!S?.canEdit || !BR) return "";
    const st = BR.verbunden ? `<span style="color:#16774f">● Brücke verbunden</span>` : BR.eingerichtet ? `<span class="warn">● Brücke nicht verbunden</span> – auf deinem Rechner „Bruecke im Hintergrund starten“ ausführen` : `Noch nicht eingerichtet: <a href="#einstellungen/livegang">Einstellungen → Livegang → Brücke zu Claude</a>`;
    return `<div class="stand stand--bruecke"><div class="stand__ic">${BR_ICON}</div>
      <div style="min-width:0"><b>Mit Claude am Projekt arbeiten</b>
        <p>Legt auf deinem Rechner den Projektordner an – mit den Angaben des Kunden und dem bisherigen Entwurf – und öffnet Claude darin. Fertige Arbeit lädst du von hier als neuen Stand hoch.</p>
        <p class="stand__st">${st}</p></div>
      <div class="acts"><button class="btn btn--grad btn--sm" data-br="claude" ${BR.verbunden ? "" : "disabled"}>Mit Claude arbeiten</button>
        <button class="btn btn--ghost btn--sm" data-br="stand" ${BR.verbunden ? "" : "disabled"}>Neuen Stand hochladen</button>
        <button class="btn btn--ghost btn--sm" data-br="ordner" ${BR.verbunden ? "" : "disabled"}>Ordner öffnen</button></div></div>`;
  }
  let BR = null;
  function render(box = $("#pStand")) {
    if (!box || !S) return;
    renderAlt(box);
    box.insertAdjacentHTML("afterbegin", brueckeKarte());
  }
  function renderAlt(box) {
    const linked = S.source_dir || S.key;
    if (!linked) {
      box.innerHTML = S.canEdit ? `<div class="stand stand--empty"><div class="stand__ic">${ICON}</div><div><b>Täglicher Stand</b><p>Projektordner verknüpfen oder Claude Code verbinden – dann genügt ein Klick oder ein Befehl, und der Kunde sieht den neuen Stand mit Änderungsliste.</p></div>
        <div class="acts"><button class="btn btn--ghost btn--sm" data-stand="folder">Ordner verknüpfen</button><button class="btn btn--ghost btn--sm" data-stand="key">Claude Code verbinden</button></div></div>` : "";
      return;
    }
    const pend = S.pending, t = S.target;
    const status = S.folderError ? `<p class="stand__st stand__st--err">${esc(S.folderError)}</p>`
      : pend?.waiting ? `<p class="stand__st">⏳ ${esc(pend.summary)}</p>`
      : pend?.unchanged ? `<p class="stand__st">✓ ${esc(pend.summary)}</p>`
      : pend ? `<p class="stand__st stand__st--new"><b>${t ? `Seit Version ${t.version} geändert` : "Bereit für den ersten Stand"}:</b> ${esc(pend.summary)}</p>` : "";
    const more = [{ v: "refresh", l: "Erneut prüfen" }, ...(S.canEdit ? [{ v: "folder", l: S.source_dir ? "Ordner ändern" : "Ordner verknüpfen" }, { v: "key", l: S.key ? "Neuen Schlüssel erzeugen" : "Claude Code verbinden" },
      ...(S.key ? [{ v: "revoke", l: "Schlüssel widerrufen", danger: true }] : []), ...(S.source_dir ? [{ v: "unlink", l: "Ordner-Verknüpfung lösen", danger: true }] : [])] : [])];
    box.innerHTML = `<div class="stand"><div class="stand__ic">${ICON}</div>
      <div style="min-width:0"><b>Täglicher Stand${t ? ` → „${esc(t.title)}“ <em class="vtag">V${t.version}</em>` : ""}</b>
        <p>${S.source_dir ? `Ordner <code title="${esc(S.source_dir)}">${esc(S.source_dir)}</code>` : "Kein Ordner verknüpft"}${S.key ? ` · Claude Code verbunden (…${esc(S.key.hint)})` : ""}${t ? ` · letzter Stand ${ago(t.created_at)}` : ""}</p>
        ${status}
        ${pend && !pend.unchanged && !pend.waiting ? `<details class="stdiff"><summary>Dateien ansehen</summary>${list("Geändert", pend.diff.changed)}${list("Neu", pend.diff.added)}${list("Entfernt", pend.diff.removed)}</details>` : ""}</div>
      <div class="acts">${S.source_dir ? `<button class="btn btn--grad btn--sm" data-stand="publish" ${pend && !pend.unchanged && !pend.waiting && !S.folderError ? "" : "disabled"}>Neuen Stand hochladen</button>` : ""}
        ${DD.html("stand-" + S.project_id, more, "", { trigger: "Mehr", align: "right" })}</div></div>`;
  }
  const ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>`;

  function modal(html) {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<form class="card form-grid" style="width:min(620px,100%);max-height:90vh;overflow:auto">${html}<p class="err span2" hidden></p></form>`;
    document.body.appendChild(m);
    const close = () => m.remove();
    m.addEventListener("click", e => { if (e.target === m || e.target.closest("[data-close]")) close(); });
    m.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    return { m, f: m.querySelector("form"), close, fail: msg => { const p = m.querySelector(".err"); p.textContent = msg; p.hidden = false; } };
  }
  const reloadPage = () => window.KUNDEN?.openProjectPage(S.project_id, true);

  const actions = {
    async refresh() { await projectCard({ id: S.project_id }); toast("Ordner geprüft"); },
    async folder() {
      const d = modal(`<h2 class="span2">Projektordner verknüpfen</h2>
        <p class="hint span2" style="margin:0">Der Ordner, in dem die fertige Website liegt – meist der Ausgabe-Ordner wie <code>dist</code>, <code>build</code> oder <code>public</code>. Versteckte Dateien und <code>node_modules</code> werden nie hochgeladen. Das Board liest den Ordner nur, wenn Sie auf „Neuen Stand hochladen“ klicken.</p>
        <label class="span2"><span>Vollständiger Pfad</span><input name="dir" required value="${esc(S.source_dir || "")}" placeholder="C:\\Projekte\\cafe-mueller\\dist" autocomplete="off" spellcheck="false"></label>
        <p class="hint span2" style="margin:0">Tipp: Im Explorer den Ordner mit gedrückter Umschalttaste rechts anklicken → „Als Pfad kopieren“ und hier einfügen (Anführungszeichen werden entfernt).</p>
        <div class="span2" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-close>Abbrechen</button><button class="btn btn--grad">Verknüpfen</button></div>`);
      d.f.dir.focus();
      d.f.addEventListener("submit", async e => { e.preventDefault();
        try { S = { ...S, ...(await api(`/projects/${S.project_id}/stand`, { method: "PUT", body: { source_dir: d.f.dir.value.trim().replace(/^"|"$/g, "") } })) }; d.close(); toast("Ordner verknüpft"); projectCard({ id: S.project_id }); }
        catch (err) { d.fail(err.message); } });
    },
    async unlink() {
      if (!(await UI.confirm("Bisherige Versionen bleiben erhalten. Neue Stände kommen dann nur noch über Claude Code oder das normale Hochladen.", { title: "Ordner-Verknüpfung lösen?", ok: "Lösen", danger: true }))) return;
      await api(`/projects/${S.project_id}/stand`, { method: "PUT", body: { source_dir: "" } }); projectCard({ id: S.project_id });
    },
    async publish() {
      const p = S.pending, t = S.target;
      const d = modal(`<h2 class="span2">${t ? `Neuer Stand: Version ${p.version}` : "Ersten Stand veröffentlichen"}</h2>
        <div class="upsum span2"><b>${p.files} Dateien</b><span>${C.size(p.bytes)}</span><span style="margin-left:auto;color:var(--ink2)">${t ? `nach „${esc(t.title)}“` : "neuer Prototyp für dieses Projekt"}</span></div>
        <p class="span2" style="margin:0"><b>Automatisch erkannt:</b> ${esc(p.summary)}</p>
        <label class="span2">Was hat sich geändert? (sieht der Kunde – leer lassen für die automatische Liste)<textarea name="changes" rows="3" placeholder="z. B. Überschriften ruhiger, Öffnungszeiten ergänzt, Speisekarte als eigene Seite"></textarea></label>
        ${KANAL.html({ hinweis: "Bei „Nicht benachrichtigen“ sieht der Kunde die neue Version nur, wenn er selbst ins Portal schaut." })}
        <div class="span2" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-close>Abbrechen</button><button class="btn btn--grad">Hochladen</button></div>`);
      d.f.addEventListener("submit", async e => { e.preventDefault(); const b = d.f.querySelector("button:not([data-close])"); b.disabled = true; b.textContent = "Wird hochgeladen …";
        try { const r = await api(`/projects/${S.project_id}/stand`, { method: "POST", body: { changes: d.f.changes.value, announce: KANAL.werte(d.f).chat, mail: KANAL.werte(d.f).mail, erinnern: KANAL.werte(d.f).erinnern } });
          d.close(); toast(r.unchanged ? r.summary : `Version ${r.version} ist online`); reloadPage(); }
        catch (err) { d.fail(err.message); b.disabled = false; b.textContent = "Hochladen"; } });
    },
    async key() {
      if (S.key && !(await UI.confirm("Der bisherige Schlüssel funktioniert danach nicht mehr – die Datei .reeder-stand.json im Projektordner muss ersetzt werden.", { title: "Neuen Schlüssel erzeugen?", ok: "Neu erzeugen" }))) return;
      const r = await api(`/projects/${S.project_id}/stand/key`, { method: "POST", body: {} }); S = { ...S, ...r };
      const cfg = JSON.stringify({ url: location.origin, key: r.secret, ordner: "dist" }, null, 2);
      const cmd = `node "${CLI}"`;
      const claude = `## Reeder Board\nKundenwünsche abholen: ${cmd} --auftrag  (schreibt REEDER-AUFTRAG.md mit den geklärten Änderungen – genau diese umsetzen, nichts anderes)\nDanach bauen und als Kandidat hochladen: ${cmd} --kandidat <Auftragsnummer> --text "<kurz, für den Kunden verständlich, was umgesetzt wurde>"\nDer Kunde sieht den Kandidaten erst nach der Freigabe im Board.\nEigene Weiterentwicklung ohne Auftrag: erst ${cmd} --pruefen, dann ${cmd} --text "…"\nDie Datei .reeder-stand.json niemals committen.`;
      const d = modal(`<h2 class="span2">Claude Code verbinden</h2>
        <p class="hint span2" style="margin:0">Der Schlüssel erlaubt nur eines: neue Stände für <b>dieses</b> Projekt hochladen. Er wird nur jetzt angezeigt.</p>
        <label class="span2"><span>1. Im Projektordner die Datei <code>.reeder-stand.json</code> anlegen (und in die <code>.gitignore</code> eintragen)</span><textarea readonly rows="5" class="mono" data-copyarea>${esc(cfg)}</textarea></label>
        <p class="hint span2" style="margin:-6px 0 0">„ordner“ ist der Ausgabe-Ordner relativ zur Datei – bei einfachen Seiten ohne Build einfach <code>"."</code>.</p>
        <label class="span2"><span>2. Neuen Stand hochladen – im Projektordner ausführen</span><textarea readonly rows="2" class="mono" data-copyarea>${esc(cmd)}</textarea></label>
        <label class="span2"><span>3. Optional für die CLAUDE.md des Projekts – dann macht Claude Code das selbst</span><textarea readonly rows="5" class="mono" data-copyarea>${esc(claude)}</textarea></label>
        <div class="span2" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-copyall>Alles kopieren</button><button type="button" class="btn btn--grad" data-close>Fertig</button></div>`);
      d.m.addEventListener("click", e => {
        const ta = e.target.closest("[data-copyarea]"); if (ta) { ta.select(); navigator.clipboard?.writeText(ta.value); toast("Kopiert"); }
        if (e.target.closest("[data-copyall]")) { navigator.clipboard?.writeText(`.reeder-stand.json\n${cfg}\n\nBefehl\n${cmd}\n\nCLAUDE.md\n${claude}`); toast("Alles kopiert"); }
      });
      render();
    },
    async revoke() {
      if (!(await UI.confirm("Claude Code kann danach keine Stände mehr für dieses Projekt hochladen.", { title: "Schlüssel widerrufen?", ok: "Widerrufen", danger: true }))) return;
      S = { ...S, ...(await api(`/projects/${S.project_id}/stand/key`, { method: "DELETE", body: {} })) }; render(); toast("Schlüssel widerrufen");
    },
  };
  let CLI = "server/stand-cli.mjs";
  fetch("/api/admin/stand-cli", { credentials: "same-origin" }).then(r => r.ok ? r.json() : null).then(d => { if (d?.path) CLI = d.path; }).catch(() => {});

  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-br]"); if (!b || b.closest(".modal") || !S) return;
    const pid = S.project_id, art = b.dataset.br;
    try {
      if (art === "stand") {
        const d = modal(`<h2 class="span2">Neuen Stand hochladen</h2>
          <p class="hint span2" style="margin:0">Die Brücke lädt den Inhalt des Ordners <code>website</code> aus dem Projektordner auf deinem Rechner hoch. Das Board vergleicht mit der letzten Version; hat sich nichts geändert, entsteht keine neue.</p>
          <label class="span2">Was hat sich geändert? (sieht der Kunde – leer lassen für die automatische Liste)<textarea name="changes" rows="3" placeholder="z. B. Startseite überarbeitet, Leistungen ergänzt, Kontaktformular eingebaut"></textarea></label>
          ${KANAL.html({ hinweis: "Bei „Nicht benachrichtigen“ sieht der Kunde die neue Version nur, wenn er selbst ins Portal schaut." })}
          <div class="span2" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-close>Abbrechen</button><button class="btn btn--grad">Hochladen</button></div>`);
        d.f.addEventListener("submit", async ev => { ev.preventDefault();
          try { await api(`/bruecke/projekt/${pid}/stand`, { method: "POST", body: { changes: d.f.changes.value, announce: KANAL.werte(d.f).chat, mail: KANAL.werte(d.f).mail, erinnern: KANAL.werte(d.f).erinnern } });
            d.close(); toast("Die Brücke lädt den Stand hoch. Die Seite aktualisiert sich gleich …"); setTimeout(reloadPage, 9000); }
          catch (err) { d.fail(err.message); } });
        return;
      }
      b.disabled = true;
      await api(`/bruecke/projekt/${pid}/${art}`, { method: "POST", body: {} });
      toast(art === "claude" ? "Die Claude-App öffnet sich auf deinem Rechner. Dort den Ordner bestätigen, dann abschicken." : "Der Ordner öffnet sich auf deinem Rechner.");
      setTimeout(() => { b.disabled = false; }, 2500);
    } catch (err) { toast(err.message); b.disabled = false; }
  });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-stand]"); if (!b || b.closest(".modal")) return;
    Promise.resolve(actions[b.dataset.stand]?.()).catch(err => toast(err.message));
  });
  document.addEventListener("click", e => {
    const item = e.target.closest('.dd[data-dd^="stand-"] .dd__menu [data-v]'); if (!item) return;
    Promise.resolve(actions[item.dataset.v]?.()).catch(err => toast(err.message));
  }, true);
  /* ---------- Arbeitsbereich: was Claude im Projektordner in arbeitsstand.json festhält ---------- */
  let W = null;
  const absatz = t => esc(t).replace(/\n+/g, "<br>");
  async function workspace(p) {
    const box = $("#pWs"); if (!box || !p || p.bereich === "hardware") return;
    W = await api(`/projects/${p.id}/workspace`).catch(() => null); if (!W) return;
    box.dataset.pid = p.id; box.hidden = false;
    if (W.leer) W = { leer: true, stand: "", letzteSitzung: "", notizen: [], fragen: [] };
    const offen = W.fragen.filter(f => f.status === "offen"), klar = W.fragen.filter(f => f.status !== "offen");
    const tag = iso => C.fmt(iso, { day: "numeric", month: "short" });
    // Lange Texte werden auf drei Zeilen gekürzt und lassen sich aufklappen
    const kurz = (t, leer) => !t ? `<p><i>${leer}</i></p>` : `<p class="pclamp">${absatz(t)}</p><button type="button" class="link" data-mehr>ganz anzeigen</button>`;
    const frage = f => `<div class="ws__f"><input type="checkbox" value="${esc(f.id)}" aria-label="Zum Senden auswählen"><span>${absatz(f.text)}<small>${f.vonTeam ? "von dir" : "von Claude"} · noch nicht an den Kunden geschickt</small></span>
      <span class="ws__fk"><button type="button" class="link" data-wsf="antwort" data-id="${esc(f.id)}">Antwort eintragen</button><button type="button" class="link link--leise" data-wsf="loeschen" data-id="${esc(f.id)}">Löschen</button></span></div>`;
    // Schon geschickt: klar als „beim Kunden“ markiert, mit Datum und „Erneut schicken“
    const frageWeg = f => `<div class="ws__f ws__f--weg"><span class="ws__bk" title="An den Kunden geschickt">${ICON_PFEIL}</span><span>${absatz(f.text)}<small><b class="ws__ok">An den Kunden geschickt</b> am ${tag(f.gesendet)} · wartet auf Antwort</small></span>
      <span class="ws__fk"><button type="button" class="link" data-wsf="erneut" data-id="${esc(f.id)}">↻ Erneut schicken</button><button type="button" class="link" data-wsf="antwort" data-id="${esc(f.id)}">Antwort eintragen</button><button type="button" class="link link--leise" data-wsf="loeschen" data-id="${esc(f.id)}">Löschen</button></span></div>`;
    const neuF = offen.filter(f => !f.gesendet), wegF = offen.filter(f => f.gesendet);
    const ZEIG_N = 3, ZEIG_F = 4;
    // Neue Antworten des Kunden: bleiben oben stehen, bis du sie mit „Gesehen“ wegdrückst
    const neuA = W.neueAntworten || [];
    const antwortZeile = a => `<div class="ws__a"><span class="ws__ai" aria-hidden="true">✓</span><span class="ws__at"><small>${absatz(a.text)}</small><b>${absatz(a.antwort || "")}</b><small>vom Kunden beantwortet am ${tag(a.beantwortet_at)}</small></span><button type="button" class="link" data-wsa="${a.id}">✓ Gesehen</button></div>`;
    const antwortBlock = neuA.length ? `<div class="ws__na"><div class="ws__na-kopf"><b>Antwort erhalten <em>${neuA.length}</em></b>
        <span class="ws__na-acts">${ME.owner ? `<button type="button" class="btn btn--grad btn--sm" data-br="claude" title="Claude bekommt die Antworten im Projektordner">Mit Claude weiterarbeiten</button>` : ""}${neuA.length > 1 ? `<button type="button" class="btn btn--ghost btn--sm" data-wsa="alle">Alle gesehen</button>` : ""}</span></div>
        <p class="ws__woher">Der Kunde hat geantwortet. Claude findet die Antworten im Projektordner – sag ihm: <b>„Übernimm die Antworten des Kunden.“</b></p>
        ${neuA.slice(0, 4).map(antwortZeile).join("")}${weitere(neuA.length - 4, neuA.slice(4).map(antwortZeile).join(""), ["weitere Antwort", "weitere Antworten"])}</div>` : "";
    const fragenBlock = `<div class="ws__b ws__fragen"><b>Fragen an den Kunden${offen.length ? ` <em>${offen.length}</em>` : ""}</b>
        ${antwortBlock}
        ${!offen.length && !neuA.length ? `<p>Keine offenen Fragen.</p>` : ""}
        ${wegF.length ? `<p class="ws__gruppe">Beim Kunden – wartet auf Antwort <em>${wegF.length}</em></p>` + wegF.map(frageWeg).join("") : ""}
        ${neuF.length ? `<p class="ws__gruppe">Noch nicht geschickt <em>${neuF.length}</em></p><p class="ws__woher">Von Claude gesammelt oder von dir angelegt. Zum Senden ankreuzen – oder, wenn du die Antwort schon hast, eintragen.</p>`
          + neuF.slice(0, ZEIG_F).map(frage).join("") + weitere(neuF.length - ZEIG_F, neuF.slice(ZEIG_F).map(frage).join(""), ["weitere Frage", "weitere Fragen"]) : ""}
        <form class="ws__neu" data-wsf-neu><input name="text" maxlength="600" placeholder="Eigene Frage an den Kunden hinzufügen …" autocomplete="off"><button class="btn btn--ghost btn--sm">Hinzufügen</button></form>
        ${neuF.length && S?.canEdit ? `<div class="acts" style="margin-top:10px;justify-content:flex-start"><button class="btn btn--grad btn--sm" data-ws="senden">Angekreuzte Fragen an den Kunden senden</button></div>` : ""}
        ${weitere(klar.length, klar.map(f => `<p class="ws__klarf"><s>${esc(f.text)}</s>${f.antwort ? `<br>→ ${absatz(f.antwort)}` : ""}${f.vomKunden ? `<br><small><em>vom Kunden beantwortet am ${tag(f.vomKunden)}</em></small>` : ""}</p>`).join(""), ["geklärte Frage", "geklärte Fragen"])}</div>`;
    const kopf = sub => `<div class="chead" style="margin-bottom:12px"><div><h2 style="font-size:18px">Arbeitsbereich</h2><p>${sub}</p></div></div>`;
    if (W.leer) { box.innerHTML = kopf("Stand, Notizen und Fragen an den Kunden") + `<p class="ws__leer">Von Claude ist noch nichts da. Öffne das Projekt oben mit „Mit Claude arbeiten“ und sag Claude am Ende: <b>„Aktualisiere den Arbeitsstand.“</b> Fragen an den Kunden kannst du schon jetzt selbst anlegen.</p>` + fragenBlock; return; }
    box.innerHTML = kopf(`Aus dem Projektordner · aktualisiert ${ago(W.aktualisiert)} · der Kunde sieht das nicht`) + `
      <div class="ws__zwei"><div class="ws__b"><b>Aktueller Stand</b>${kurz(W.stand, "Noch nicht beschrieben.")}</div>
        <div class="ws__b"><b>Letzte Sitzung</b>${kurz(W.letzteSitzung, "Noch nichts eingetragen.")}</div></div>
      ${W.notizen.length ? `<div class="ws__b"><b>Notizen</b><ul>${W.notizen.slice(0, ZEIG_N).map(n => `<li>${absatz(n)}</li>`).join("")}</ul>
        ${weitere(W.notizen.length - ZEIG_N, `<ul>${W.notizen.slice(ZEIG_N).map(n => `<li>${absatz(n)}</li>`).join("")}</ul>`, ["weitere Notiz", "weitere Notizen"])}</div>` : ""}
      ${fragenBlock}`;
    window.kuerzungPruefen?.();
  }
  // „Gesehen“: Antwort aus dem Block „Antwort erhalten“ nehmen
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-wsa]"); if (!b) return;
    const pid = +$("#pWs").dataset.pid; b.disabled = true;
    try { await api(`/projects/${pid}/workspace/antworten-gesehen`, { method: "POST", body: b.dataset.wsa === "alle" ? {} : { ids: [+b.dataset.wsa] } }); workspace({ id: pid }); }
    catch (err) { toast(err.message); b.disabled = false; }
  });
  // Eigene Fragen: anlegen, Antwort eintragen, löschen
  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-wsf-neu]"); if (!f) return; e.preventDefault();
    const text = f.text.value.trim(); if (!text) return;
    const pid = +$("#pWs").dataset.pid; f.querySelector("button").disabled = true;
    try { await api(`/projects/${pid}/workspace/fragen`, { method: "POST", body: { text } }); toast("Frage hinzugefügt – Claude bekommt sie im Projektordner."); workspace({ id: pid }); }
    catch (err) { toast(err.message); f.querySelector("button").disabled = false; }
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-wsf]"); if (!b) return;
    const pid = +$("#pWs").dataset.pid, id = b.dataset.id, fr = W?.fragen.find(x => x.id === id); if (!fr) return;
    try {
      if (b.dataset.wsf === "erneut") return fragenSenden(pid, [id], true);
      if (b.dataset.wsf === "antwort") {
        const a = await UI.prompt("Antwort eintragen", { text: fr.text, label: "Was hat der Kunde geantwortet? Die Frage gilt danach als geklärt, Claude bekommt die Antwort im Projektordner.", value: "", multiline: true, ok: "Als geklärt speichern" });
        if (a === null) return;
        await api(`/projects/${pid}/workspace/fragen/${encodeURIComponent(id)}`, { method: "PATCH", body: { antwort: a } }); toast("Gespeichert"); return workspace({ id: pid });
      }
      if (!(await UI.confirm(fr.text, { title: "Frage löschen?", ok: "Löschen", danger: true }))) return;
      await api(`/projects/${pid}/workspace/fragen/${encodeURIComponent(id)}`, { method: "DELETE", body: {} }); toast("Gelöscht"); workspace({ id: pid });
    } catch (err) { toast(err.message); }
  });

  /* ---------- Freigabe: Was Claude über die Brücke hochlädt, sieht der Kunde erst nach dem Okay des Inhabers ---------- */
  let F = null;
  async function freigabe(p) {
    const box = $("#pFrei"); if (!box || !p || !ME.owner || p.bereich === "hardware") return;
    F = await api(`/bruecke/projekt/${p.id}/wartend`).catch(() => null);
    const w = F?.wartend; box.hidden = !w; if (!w) return;
    box.dataset.pid = p.id;
    box.innerHTML = `<div class="pfrei__k"><span class="pfrei__ic">${ICON}</span><div><b>Version ${w.version} wartet auf deine Freigabe</b>
        <p>Von Claude hochgeladen ${ago(w.created_at)}. ${F.live ? `Der Kunde sieht noch Version ${F.live.version}.` : "Der Kunde sieht noch nichts."}${w.erledigt ? ` Mit der Freigabe ${w.erledigt === 1 ? "wird 1 Anmerkung" : `werden ${w.erledigt} Anmerkungen`} abgehakt.` : ""}</p>
        ${w.changes ? `<p class="pfrei__t pclamp">„${esc(w.changes)}“</p><button type="button" class="link" data-mehr>ganz anzeigen</button>` : ""}
        ${pbKurz(w.pruefbericht)}</div></div>
      <div class="acts"><button class="btn btn--ghost btn--sm" data-fr="verwerfen">Verwerfen</button><button class="btn btn--ghost btn--sm" data-fr="ansehen">Ansehen</button><button class="btn btn--grad btn--sm" data-fr="freigeben">Freigeben</button></div>`;
    window.kuerzungPruefen?.();
  }
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-fr]"); if (!b || !F?.wartend) return;
    const w = F.wartend, pid = +$("#pFrei").dataset.pid;
    try {
      if (b.dataset.fr === "ansehen") return window.RSViewer.open({ id: w.id, title: w.title, url: w.url, base: w.base, entry: w.entry, version: w.version, created_at: w.created_at });
      if (b.dataset.fr === "verwerfen") {
        if (!(await UI.confirm(`Version ${w.version} wird gelöscht. Der Kunde merkt davon nichts, im Projektordner bleibt alles, wie es ist.`, { title: "Version verwerfen?", ok: "Verwerfen", danger: true }))) return;
        await api(`/bruecke/projekt/${pid}/verwerfen`, { method: "POST", body: {} }); toast("Verworfen"); return window.KUNDEN?.openProjectPage(pid, true);
      }
      const d = modal(`<h2 class="span2">Version ${w.version} freigeben</h2>
        <p class="hint span2" style="margin:0">Mit der Freigabe sieht der Kunde diese Version im Kundenportal.</p>
        <label class="span2">Was ist neu? (sieht der Kunde)<textarea name="text" rows="3">${esc(w.changes || "")}</textarea></label>
        ${KANAL.html({ hinweis: "Bei „Nicht benachrichtigen“ sieht der Kunde die neue Version nur, wenn er selbst ins Portal schaut." })}
        <div class="span2" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-close>Abbrechen</button><button class="btn btn--grad">Freigeben</button></div>`);
      d.f.addEventListener("submit", async ev => { ev.preventDefault(); const k = d.f.querySelector("button:not([data-close])"); k.disabled = true;
        try { const r = await api(`/bruecke/projekt/${pid}/freigeben`, { method: "POST", body: { text: d.f.text.value, announce: KANAL.werte(d.f).chat, mail: KANAL.werte(d.f).mail, erinnern: KANAL.werte(d.f).erinnern } });
          d.close(); toast(`Version ${r.version} ist jetzt beim Kunden${r.erledigt ? ` · ${r.erledigt} Anmerkung${r.erledigt === 1 ? "" : "en"} abgehakt` : ""}`); window.KUNDEN?.openProjectPage(pid, true); }
        catch (err) { d.fail(err.message); k.disabled = false; } });
    } catch (err) { toast(err.message); }
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-ws]"); if (!b) return;
    if (b.dataset.ws === "website" || b.dataset.ws === "anmerkungen") { const k = $('[data-act="openProto"]'); if (!k) return; k.dataset.liste = b.dataset.ws === "website" ? "0" : "1"; k.click(); delete k.dataset.liste; return; }
    const box = $("#pWs"), pid = +box.dataset.pid, ids = $$(".ws__f input:checked", box).map(i => i.value);
    if (!ids.length) return toast("Bitte mindestens eine Frage ankreuzen.");
    fragenSenden(pid, ids, false);
  });
  function fragenSenden(pid, ids, erneut) {
    const fragen = W.fragen.filter(f => ids.includes(f.id));
    const d = modal(`<h2 class="span2">${erneut ? "Frage erneut an den Kunden schicken" : "Fragen an den Kunden senden"}</h2>
      ${erneut ? `<p class="hint span2" style="margin:0">Zuletzt geschickt am ${C.fmt(fragen[0]?.gesendet, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} Uhr. Die Frage kommt nochmal als Karte in den Projekt-Chat.</p>` : ""}
      <p class="hint span2" style="margin:0">So sieht der Kunde die Fragen – jede mit eigenem Antwortfeld. Sie erscheinen außerdem im Projekt-Chat.</p>
      <div class="span2 wsv" aria-label="Vorschau, wie der Kunde die Fragen sieht">${fragen.map(f => `<div class="wsv__k"><p class="wsv__q">${absatz(f.text)}</p><div class="wsv__feld" aria-hidden="true">Ihre Antwort …</div><span class="wsv__knopf" aria-hidden="true">Antwort senden</span></div>`).join("")}</div>
      ${KANAL.html({ modus: "rueckfragen", titel: "Die Fragen kommen in den Chat – und per E-Mail?", hinweis: "Die E-Mail ist nur ein Hinweis, die Fragen selbst stehen nicht darin." })}
      <div class="span2" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-close>Abbrechen</button><button class="btn btn--grad">Senden</button></div>`);
    d.f.addEventListener("submit", async ev => { ev.preventDefault(); const k = d.f.querySelector("button:not([data-close])"); k.disabled = true;
      try { const r = await api(`/projects/${pid}/workspace/fragen-senden`, { method: "POST", body: { ids, mail: KANAL.werte(d.f).mail, erinnern: KANAL.werte(d.f).erinnern } });
        d.close(); toast(`${r.anzahl === 1 ? "Frage" : r.anzahl + " Fragen"} gesendet – im Kundenportal unter Rückfragen und im Projekt-Chat${r.mailed ? ", mit E-Mail-Hinweis" : ""}.`);
        if (window.KUNDEN?.openProjectPage && $("#pChat")) window.KUNDEN.openProjectPage(pid, true); else workspace({ id: pid }); }   // neu zeichnen, damit die Karte „Nachrichten“ die Rückfragen gleich zeigt
      catch (err) { d.fail(err.message); k.disabled = false; } });
  }
  const ICON_PFEIL = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>`;
  /* ---------- Prüfbericht von Claude (pruefbericht.json über die Brücke) ---------- */
  const SCHW = { kritisch: "Kritisch", hoch: "Hoch", mittel: "Mittel", hinweis: "Hinweis" };
  const ZAHLEN = [["zeilenGeaendert", "Zeilen geändert"], ["dateienGeaendert", "Dateien"], ["aenderungen", "Änderungen"], ["testlaeufe", "Testläufe"], ["pruefungen", "Prüfungen"], ["behoben", "Behoben"], ["offen", "Offen"]];
  const n = v => Number(v || 0).toLocaleString("de-DE");
  /* Kurzfassung (auch auf der Freigabe-Karte): sagt, was geprüft und gelöst wurde – keine Entscheidungen */
  function pbKurz(b) {
    if (!b) return `<p class="pb__kurz pb__kurz--nix">Kein Prüfbericht von Claude zu dieser Version.</p>`;
    const geloest = (b.funde || []).filter(f => f.status === "behoben").length, hinweise = (b.funde || []).filter(f => f.status === "offen").length;
    return `<p class="pb__kurz pb__kurz--ok">✓ Von Claude geprüft${b.zahlen?.pruefungen ? ` · ${n(b.zahlen.pruefungen)} Prüfungen` : ""}${b.geprueft?.length ? ` auf ${b.geprueft.length} Größen` : ""}${geloest ? ` · ${geloest} Problem${geloest === 1 ? "" : "e"} gelöst` : ""}${hinweise ? ` · ${hinweise} Hinweis${hinweise === 1 ? "" : "e"}` : ""}</p>`;
  }
  /* Prüfstufe: klein (Endprüfung) · groß (Prüfkatalog) · XXL – vorbelegt aus dem Angebot, von Hand änderbar */
  const STUFE = { klein: "Kleiner Prüfbericht", gross: "Großer Prüfbericht", xxl: "XXL-Prüfung" };
  const QUELLE = { angebot: "aus dem Angebot", standard: "Standard", manuell: "von Hand festgelegt" };
  function stufeWahl(r) {
    const s = r?.pruefstufe || { stufe: "klein", quelle: "standard" }, auto = s.quelle !== "manuell";
    return `<label class="pb__stufe"><span>Prüfstufe</span><select data-pruefstufe>
        <option value="" ${auto ? "selected" : ""}>Automatisch${auto ? ` · ${STUFE[s.stufe]}` : ""}</option>
        ${Object.entries(STUFE).map(([k, t]) => `<option value="${k}" ${!auto && s.stufe === k ? "selected" : ""}>${t}${k === "xxl" ? " (folgt)" : ""}</option>`).join("")}
      </select><small>${auto ? QUELLE[s.quelle] : QUELLE.manuell}${s.stufe === "gross" ? " · Claude prüft jeden Punkt des Katalogs" : ""}</small></label>`;
  }
  function stufeBinden(box, p) {
    box.querySelector("[data-pruefstufe]")?.addEventListener("change", async e => {
      try { const r = await api(`/bruecke/projekt/${p.id}/pruefstufe`, { method: "POST", body: { stufe: e.target.value || null } });
        toast(`Prüfstufe: ${STUFE[r.pruefstufe.stufe]}${r.pruefstufe.stufe !== "klein" ? " – der Katalog kommt beim nächsten Abgleich in den Projektordner" : ""}`); pruefbericht(p); }
      catch (err) { toast(err.message); }
    });
  }
  /* Großer Prüfbericht: Status je Katalogpunkt */
  const KS = { ok: ["✓", "erfüllt"], teilweise: ["~", "teilweise"], nein: ["✕", "nicht erfüllt"], nichtRelevant: ["–", "nicht relevant"], fehlt: ["?", "nicht geprüft"] };
  function katalogHtml(b, punkte) {
    if (!(b.katalog || []).length) return "";
    const st = new Map(b.katalog.map(k => [k.nr, k])), liste = (punkte?.length ? punkte : b.katalog.map(k => ({ nr: k.nr, titel: "", bereich: "", ko: false })))
      .map(pt => ({ ...pt, ...(st.get(pt.nr) || { status: "fehlt", nachweis: "" }) }));
    const anz = s => liste.filter(x => x.status === s).length;
    const koOffen = liste.filter(x => x.ko && x.status !== "ok" && x.status !== "nichtRelevant");
    const zeile = x => `<li class="pbk__z pbk__z--${x.status}"><span class="pbk__st" title="${KS[x.status][1]}">${KS[x.status][0]}</span><span class="pbk__nr">${esc(x.nr)}</span><span class="pbk__t"><b>${esc(x.titel || x.nr)}${x.ko ? ` <em>K.O.</em>` : ""}</b>${x.nachweis ? `<small>${esc(x.nachweis)}</small>` : ""}</span></li>`;
    const bereiche = [...new Set(liste.map(x => x.bereich))];
    return `<div class="pbk"><p class="pb__h">Großer Prüfbericht · ${liste.length} Prüfpunkte</p>
      <div class="pbk__sum"><span class="pbk__c pbk__c--ok">✓ ${anz("ok")} erfüllt</span><span class="pbk__c pbk__c--teilweise">~ ${anz("teilweise")} teilweise</span><span class="pbk__c pbk__c--nein">✕ ${anz("nein")} nicht erfüllt</span><span class="pbk__c">– ${anz("nichtRelevant")} nicht relevant</span>${anz("fehlt") ? `<span class="pbk__c pbk__c--fehlt">? ${anz("fehlt")} nicht geprüft</span>` : ""}</div>
      ${koOffen.length ? `<p class="pbk__ko">⚠ ${koOffen.length} K.O.-Punkt${koOffen.length === 1 ? "" : "e"} nicht oder nur teilweise erfüllt – vor dem Go-Live klären:</p><ul class="pbk__l">${koOffen.map(zeile).join("")}</ul>` : `<p class="pbk__ok">Alle K.O.-Punkte erfüllt.</p>`}
      <details class="pbk__alle"><summary>Alle Prüfpunkte ansehen</summary>${bereiche.map(be => `<p class="pbk__be">${esc(be || "Prüfpunkte")}</p><ul class="pbk__l">${liste.filter(x => x.bereich === be).map(zeile).join("")}</ul>`).join("")}</details></div>`;
  }
  async function pruefbericht(p) {
    const box = $("#pPruef"); if (!box || !p || !ME.owner || p.bereich === "hardware") return;
    const r = await api(`/bruecke/projekt/${p.id}/pruefbericht`).catch(() => null), b = r?.aktuell, g = r?.gesamt;
    box.hidden = false;
    if (!b) { box.innerHTML = `<div class="pb__leer"><span class="pb__logo" aria-hidden="true">✓</span><div><b>Prüfbericht</b><p>Noch kein Bericht. Sag Claude, wenn er fertig ist: <b>„Prüfe die Website in allen Größen und schreib den Prüfbericht.“</b> Daraus entsteht am Ende auch der Prüfbericht als PDF für den Kunden.</p></div></div>${stufeWahl(r)}`; stufeBinden(box, p); return; }
    const z = g?.zahlen || b.zahlen || {}, geloest = g ? g.behoben.length : (b.funde || []).filter(f => f.status === "behoben").length;
    const kachel = (wert, text, haupt) => `<div class="pb__t ${haupt ? "pb__t--haupt" : ""}"><b>${n(wert)}</b><small>${text}</small></div>`;
    const tokens = g?.tokens, kosten = [["Claude", g?.kosten ? { betrag: g.kosten, waehrung: "USD" } : b.kiKosten], ["KI im Board", r.pruefKosten != null ? { betrag: r.pruefKosten, waehrung: "USD" } : null]].filter(([, k]) => k);
    const geld = k => Number(k.betrag).toLocaleString("de-DE", { style: "currency", currency: k.waehrung || "USD" });
    const fund = f => `<li class="pb__f pb__f--${f.schwere}"><span class="pb__s">${SCHW[f.schwere] || f.schwere}</span><span><b>${esc(f.titel)}</b>${f.loesung ? `<em>→ ${esc(f.loesung)}</em>` : ""}<small>${[f.seite, f.geraet].filter(Boolean).map(esc).join(" · ")}</small></span></li>`;
    const offen = (b.funde || []).filter(f => f.status === "offen"), behoben = (b.funde || []).filter(f => f.status === "behoben");
    const auf = (() => { try { return sessionStorage.getItem("pb-auf") === "1"; } catch { return false; } })();
    box.innerHTML = `<div class="pb__kopf"><div class="pb__titel"><span class="pb__logo" aria-hidden="true">✓</span><div><b>Prüfbericht</b><small>Ganzes Projekt · ${g?.berichte || 1} Bericht${(g?.berichte || 1) === 1 ? "" : "e"} von Claude · zuletzt ${ago(b.created_at)}${b.version ? ` (Version ${b.version})` : ""}</small></div></div>
        <a class="btn btn--ghost btn--sm pb__pdf" href="/api/admin/bruecke/projekt/${p.id}/pruefbericht/pdf" target="_blank" rel="noopener">PDF ansehen</a></div>
      ${stufeWahl(r)}
      <div class="pb__kacheln">${kachel(z.zeilenGeaendert, "Zeilen Code", true)}${kachel(z.aenderungen, "Änderungen")}${kachel(z.pruefungen, `Prüfungen${z.testlaeufe ? ` · ${n(z.testlaeufe)} Läufe` : ""}`)}${kachel(geloest, "Probleme gelöst")}</div>
      ${pbKurz(b)}
      ${katalogHtml(b, r.katalogPunkte)}
      <details class="pb__auf" ${auf ? "open" : ""}><summary>Details zum letzten Bericht</summary><div class="pb__body">
        ${b.zusammenfassung ? `<p class="pb__text">${esc(b.zusammenfassung)}</p>` : ""}
        ${(b.aenderungen || []).length ? `<p class="pb__h">Umgesetzt</p><ul class="pb__u">${b.aenderungen.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${behoben.length ? `<p class="pb__h">Gefunden und gelöst</p><ul class="pb__l pb__l--ok">${behoben.map(fund).join("")}</ul>` : ""}
        ${offen.length ? `<p class="pb__h">Hinweise</p><ul class="pb__l">${offen.map(fund).join("")}</ul>` : ""}
        ${b.geprueft?.length ? `<div class="pb__chips">${b.geprueft.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}
        ${tokens || kosten.length ? `<p class="pb__kosten">KI: ${[tokens ? `${n(tokens)} Tokens` : "", ...kosten.map(([l, k]) => `${l} ${geld(k)}`)].filter(Boolean).join(" · ")}</p>` : ""}
      </div></details>`;
    box.querySelector("details.pb__auf").addEventListener("toggle", e => { try { sessionStorage.setItem("pb-auf", e.target.open ? "1" : "0"); } catch {} });
    stufeBinden(box, p);
  }
  /* ---------- Abschluss: Abnahme → Abgenommen → Endrechnung → Übergabe (Schritt 1 von 3) ---------- */
  let AB = null, UE = null;
  const groesse = b => b > 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
  /* Übergabe-Dateien: was der Kunde bekommt (ankreuzen), Auftrag an Claude, angekommene Dateien */
  function uebergabeSenden(pid, neu) {
    const docs = UE?.dateien || [];
    const warnung = !AB.uebergabeBereit ? (!AB.abgenommen_at ? "Das Projekt ist noch nicht als abgenommen eingetragen." : AB.uebergabe_nach === "zahlung" ? "Die Endrechnung ist noch nicht bezahlt." : "Die Endrechnung ist noch nicht verschickt.") : "";
    const d = modal(`<h2 class="span2">Übergabe an den Kunden senden</h2>
      ${warnung ? `<p class="span2 pab__warnbox">⚠ ${warnung} Du kannst trotzdem senden.</p>` : ""}
      <div class="span2 vlog"><b>Diese Dateien werden für den Kunden freigeschaltet</b><ul>${docs.map(x => `<li><span>${esc(x.title)} · ${esc(x.file_name)} · ${groesse(x.bytes)}</span></li>`).join("")}</ul></div>
      <label class="span2">Persönliche Nachricht (optional, steht in Mail und Chat)<textarea name="nachricht" rows="3" placeholder="z. B. Vielen Dank für das Vertrauen – bei Fragen sind wir gern weiter für Sie da."></textarea></label>
      ${KANAL.html({ modus: "haken", titel: "Dem Kunden schicken", mailText: "Abschluss-Mail, Endrechnung als PDF im Anhang", hinweis: "Die Dateien selbst liegen im Kundenportal unter Dokumente → Übergabe (große Dateien passen in keine Mail)." })}
      <label class="check span2"><input type="checkbox" name="abschliessen" checked> Projekt danach auf „Abgeschlossen“ setzen</label>
      <div class="span2" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-close>Abbrechen</button><button class="btn btn--grad">Übergabe senden</button></div>`);
    d.f.addEventListener("submit", async ev => { ev.preventDefault(); const k = d.f.querySelector("button:not([data-close])"), w = KANAL.werte(d.f); k.disabled = true;
      try { const r = await api(`/projects/${pid}/uebergabe/senden`, { method: "POST", body: { chat: w.chat, mail: w.mail, nachricht: d.f.nachricht.value, abschliessen: d.f.abschliessen.checked, trotzdem: !!warnung } });
        d.close(); toast(`Übergabe gesendet · ${r.dateien} Datei${r.dateien === 1 ? "" : "en"} freigeschaltet${w.mail ? (r.mailed === false ? " · Mail im Postausgang" : " · Mail ist raus") : ""}${r.abgeschlossen ? " · Projekt abgeschlossen" : ""}`);
        window.KUNDEN?.openProjectPage(+pid, true); }
      catch (err) { d.fail(err.message); k.disabled = false; } });
  }
  /* Übergabe festlegen: Auswahl, Zeitpunkt und Kanäle speichern – das Board sendet von selbst, sobald alles erfüllt ist */
  const nachText = n => n === "rechnung" ? "sobald die Endrechnung verschickt ist" : "nach Zahlungseingang der Endrechnung";
  function ueText() {
    if (AB.uebergeben_at) return `Gesendet am ${tagZeit(AB.uebergeben_at)} Uhr.`;
    const w = UE?.wartet, pl = UE?.plan;
    if (pl && w) {
      const punkt = (ok, t) => `<span class="pab__w ${ok ? "pab__w--ok" : ""}">${ok ? "✓" : "○"} ${t}</span>`;
      return `<b class="pab__fest">Festgelegt</b> am ${tagZeit(pl.am)} Uhr – geht automatisch raus, sobald alles erfüllt ist:
        <span class="pab__ws">${punkt(w.abgenommen, "Abgenommen")}${w.ohnePlan ? punkt(true, "Kein Zahlungsplan") : punkt(w.rechnung, w.nach === "rechnung" ? "Endrechnung verschickt" : "Endrechnung bezahlt")}${punkt(w.dateien, "Dateien da")}</span>
        <span class="pab__wie">Per ${[pl.chat ? "Chat" : "", pl.mail ? "Mail" : ""].filter(Boolean).join(" und ") || "– (nur freischalten)"}${pl.abschliessen ? " · Projekt wird danach abgeschlossen" : ""}</span>`;
    }
    if (AB.uebergabeBereit || (AB.abgenommen_at && !AB.endzahlung)) return `${AB.bezahlt ? "Endrechnung bezahlt ✓ – " : ""}Bereit: Dateien, Prüfbericht${AB.endrechnung ? " und Rechnung" : ""} können sofort raus.`;
    if (AB.bezahlt) return "Endrechnung bezahlt ✓ – die Übergabe geht raus, sobald das Projekt als abgenommen eingetragen ist.";
    return `Leg fest, was der Kunde bekommt und wann. Die Übergabe geht dann von selbst raus (${nachText(AB.uebergabe_nach)}).`;
  }
  function ueAkt() {
    if (AB.uebergeben_at) return `<button class="btn btn--ghost btn--sm" data-ue="senden">Erneut senden</button>`;
    const jetzt = `<button class="btn btn--ghost btn--sm" data-ue="senden" ${UE?.dateien.length ? "" : "disabled title=\"Erst die Übergabe-Dateien vorbereiten\""}>Jetzt senden</button>`;
    if (UE?.plan) return `<button class="btn btn--ghost btn--sm" data-ue="festlegen">Ändern</button>${jetzt}<button class="link link--leise" data-ue="aufheben">aufheben</button>`;
    const sofort = (AB.uebergabeBereit || (AB.abgenommen_at && !AB.endzahlung)) && UE?.dateien.length;
    if (sofort) return `<button class="btn btn--grad btn--sm" data-ue="festlegen">Jetzt übergeben</button>`;
    return `<button class="btn btn--grad btn--sm" data-ue="festlegen">Übergabe festlegen</button>${jetzt}`;
  }
  function uebergabeFestlegen(pid, neu) {
    const pl = UE?.plan, z = AB.endzahlung, e = AB.endrechnung;
    const rechnungOk = !z || AB.bezahlt || (AB.uebergabe_nach === "rechnung" && e?.versandt);
    const sofort = !!(AB.abgenommen_at && rechnungOk && UE?.dateien.length);
    const wannHtml = AB.bezahlt ? `<p class="span2 pab__okbox">✓ Endrechnung bezahlt${AB.bezahlt_am ? ` am ${datum(AB.bezahlt_am)}` : ""}. ${sofort ? "Die Übergabe geht beim Klick auf „Jetzt übergeben“ sofort an den Kunden." : AB.abgenommen_at ? "Die Übergabe geht raus, sobald die Dateien da sind." : "Die Übergabe geht raus, sobald du das Projekt als abgenommen einträgst."}</p><input type="hidden" name="nach" value="${esc(AB.uebergabe_nach)}">`
      : !z ? `<p class="span2 pab__okbox">Kein Zahlungsplan – es wird auf keine Rechnung gewartet.${sofort ? " Die Übergabe geht sofort an den Kunden." : ""}</p><input type="hidden" name="nach" value="${esc(AB.uebergabe_nach)}">`
      : `<label class="span2">Wann senden?<select name="nach"><option value="zahlung" ${AB.uebergabe_nach === "zahlung" ? "selected" : ""}>Nach Zahlungseingang der Endrechnung</option><option value="rechnung" ${AB.uebergabe_nach === "rechnung" ? "selected" : ""}>Sobald die Endrechnung verschickt ist</option></select></label>`;
    const d = modal(`<h2 class="span2">${sofort ? "Übergabe an den Kunden" : "Übergabe festlegen"}</h2>
      <p class="hint span2" style="margin:0">${sofort ? "Alles erledigt: abgenommen, Rechnung in Ordnung, Dateien da. Wähle, was der Kunde bekommt – die Übergabe geht dann sofort raus." : "Wird gespeichert und geht automatisch an den Kunden, sobald das Projekt abgenommen ist, die Endrechnung passt und die Dateien da sind. Bis dahin sieht der Kunde nichts."}</p>
      <div class="span2 pue__liste pue__liste--modal"><b>Was der Kunde bekommt</b>${UE.katalog.map(x => `<label class="pue__o"><input type="checkbox" name="fmt" value="${esc(x.k)}" ${UE.gewaehlt.includes(x.k) ? "checked" : ""}><span><b>${esc(x.l)}</b>${x.h ? `<small>${esc(x.h)}</small>` : ""}</span></label>`).join("")}</div>
      ${wannHtml}
      <label class="span2">Persönliche Nachricht (optional, steht in Mail und Chat)<textarea name="nachricht" rows="3" placeholder="z. B. Vielen Dank für das Vertrauen – bei Fragen sind wir gern weiter für Sie da.">${esc(pl?.nachricht || "")}</textarea></label>
      ${KANAL.html({ modus: "haken", titel: "Dem Kunden schicken", mailText: "Abschluss-Mail, Endrechnung als PDF im Anhang", hinweis: "Die Dateien selbst liegen im Kundenportal unter Dokumente → Übergabe." })}
      <label class="check span2"><input type="checkbox" name="abschliessen" ${pl?.abschliessen === false ? "" : "checked"}> Projekt danach auf „Abgeschlossen“ setzen</label>
      ${z && !e && !AB.bezahlt ? `<label class="check span2"><input type="checkbox" name="rechnung" checked> Danach gleich die Endrechnung erstellen (${esc(z.label)})</label>` : ""}
      <div class="span2" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-close>Abbrechen</button><button class="btn btn--grad">${sofort ? "Jetzt übergeben" : "Festlegen"}</button></div>`);
    if (pl) { const f = d.f; const setze = (n, v) => { const x = f.querySelector(`[name="${n}"]`); if (x && x.type === "checkbox") x.checked = v; }; setze("k_chat", pl.chat); setze("k_mail", pl.mail); }
    d.f.addEventListener("submit", async ev => { ev.preventDefault(); const k = d.f.querySelector("button:not([data-close])"), w = KANAL.werte(d.f); k.disabled = true;
      const formate = [...d.f.querySelectorAll("[name=fmt]:checked")].map(x => x.value);
      if (!formate.length) { d.fail("Bitte mindestens eine Datei auswählen."); k.disabled = false; return; }
      try {
        await api(`/projects/${pid}/uebergabe`, { method: "POST", body: { formate } });
        if (sofort) {   // Alles erfüllt: direkt senden statt vormerken
          const r = await api(`/projects/${pid}/uebergabe/senden`, { method: "POST", body: { chat: w.chat, mail: w.mail, erinnern: w.erinnern, nachricht: d.f.nachricht.value, abschliessen: d.f.abschliessen.checked } });
          d.close(); toast(`Übergabe gesendet · ${r.dateien} Datei${r.dateien === 1 ? "" : "en"} freigeschaltet${w.mail ? (r.mailed === false ? " · Mail im Postausgang" : " · Mail ist raus") : ""}${r.abgeschlossen ? " · Projekt abgeschlossen" : ""}`);
          return window.KUNDEN?.openProjectPage(+pid, true);
        }
        await api(`/projects/${pid}/uebergabe/festlegen`, { method: "POST", body: { nach: d.f.nach.value, chat: w.chat, mail: w.mail, erinnern: w.erinnern, nachricht: d.f.nachricht.value, abschliessen: d.f.abschliessen.checked } });
        const mitRechnung = d.f.rechnung?.checked;
        d.close(); toast(`Übergabe festgelegt – geht automatisch raus, ${nachText(d.f.nach.value)}.`);
        await neu();
        if (mitRechnung) { const b = $("#pAbschluss [data-rechnung]"); if (b) b.click(); }
      } catch (err) { d.fail(err.message); k.disabled = false; } });
  }
  /* Angaben für die Anleitung: nur was hier steht, kommt in die Anleitung – sonst schreibt Claude allgemein */
  function angabenBlock() {
    if (!UE?.anleitungen || !UE.gewaehlt.some(k => UE.anleitungen.includes(k))) return "";
    const g = UE.angaben || {}, sw = UE.bereich === "software";
    return `<div class="pue__ang"><div class="pue__k"><b>Angaben für die Anleitung</b><small>Nur diese Angaben stehen in der Anleitung. Leere Felder lässt Claude allgemein („Ihr Hosting-Anbieter“).</small></div>
      <div class="pue__ang-f">
        ${UE.bereich === "website" ? `<label>Website-Adresse<input data-ang="domain" value="${esc(g.domain)}" placeholder="www.kunde.de"></label>
        <label>Anbieter (Hosting)<select data-ang="anbieter"><option value="">Weiß ich nicht – allgemein schreiben</option>${Object.entries(UE.anbieter || {}).map(([k, v]) => `<option value="${k}" ${g.anbieter === k ? "selected" : ""}>${esc(v)}</option>`).join("")}<option value="sonstiger" ${g.anbieter === "sonstiger" ? "selected" : ""}>Anderer Anbieter …</option></select></label>
        <label ${g.anbieter === "sonstiger" ? "" : "hidden"} data-ang-name>Name des Anbieters<input data-ang="anbieterName" value="${esc(g.anbieterName)}" placeholder="z. B. Mittwald"></label>` : ""}
        ${sw ? `<label>Plattform<input data-ang="plattform" value="${esc(g.plattform)}" placeholder="z. B. Windows 11, iPhone und Android"></label>` : ""}
        <label>Ansprechpartner bei uns<input data-ang="ansprechpartner" value="${esc(g.ansprechpartner)}" placeholder="Name"></label>
      </div></div>`;
  }
  function ueBlock() {
    if (!UE) return "";
    const lab = k => UE.katalog.find(x => x.k === k)?.l || k;
    const status = UE.fertig_at ? `Von Claude geliefert am ${tagZeit(UE.fertig_at)} Uhr${UE.hinweis ? ` · „${esc(UE.hinweis)}“` : ""}`
      : UE.angefordert_at ? `Auftrag an Claude geschickt am ${tagZeit(UE.angefordert_at)} Uhr – die Dateien kommen über die Brücke.` : "Noch nicht vorbereitet.";
    return `<div class="pue"><div class="pue__k"><b>Übergabe-Dateien</b><small>${status}</small></div>
      <details class="pue__wahl"><summary>Was der Kunde bekommt · ${UE.gewaehlt.length} ausgewählt</summary>
        <div class="pue__liste">${UE.katalog.map(x => `<label class="pue__o"><input type="checkbox" data-ue-format value="${esc(x.k)}" ${UE.gewaehlt.includes(x.k) ? "checked" : ""}><span><b>${esc(x.l)}</b>${x.h ? `<small>${esc(x.h)}</small>` : ""}</span></label>`).join("")}</div></details>
      ${UE.dateien.length ? `<ul class="pue__d">${UE.dateien.map(d => `<li><a href="${d.url}" target="_blank" rel="noopener"><b>${esc(d.title)}</b><small>${esc(d.file_name)} · ${groesse(d.bytes)}${d.format ? ` · ${esc(lab(d.format))}` : ""}</small></a><span class="pue__vis">${d.verborgen ? "für den Kunden noch verborgen" : "beim Kunden"}</span><button type="button" class="link link--leise" data-ue-weg="${d.id}" title="Datei entfernen">✕</button></li>`).join("")}</ul>` : ""}
      ${angabenBlock()}
      <div class="pue__a"><button type="button" class="btn btn--${UE.dateien.length ? "ghost" : "grad"} btn--sm" data-ue="vorbereiten">${UE.dateien.length ? "Neu vorbereiten lassen" : "Übergabe vorbereiten (Claude)"}</button></div></div>`;
  }
  const datum = s => C.fmt(String(s).includes("T") ? s : String(s).replace(" ", "T") + (String(s).length > 10 ? "Z" : "T12:00:00Z"), { day: "numeric", month: "long", year: "numeric" });
  const euroN = c => (Number(c || 0) / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  const tagZeit = s => C.fmt(String(s).includes("T") ? s : String(s).replace(" ", "T") + "Z", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  async function abschluss(p) {
    const box = $("#pAbschluss"); if (!box || !p || !ME.owner) return;
    if (!["aktiv", "abgeschlossen"].includes(p.status)) { box.hidden = true; return; }
    AB = await api(`/projects/${p.id}/abschluss`).catch(() => null); if (!AB) return;
    UE = await api(`/projects/${p.id}/uebergabe`).catch(() => null);
    box.hidden = false; box.dataset.pid = p.id; box.dataset.cid = p.client_id;
    box.classList.toggle("pab--zu", AB.status === "abgeschlossen");
    if (AB.status === "abgeschlossen") {
      const chip = (ok, t) => `<span class="pab__zc ${ok ? "pab__zc--ok" : ""}">${ok ? "✓" : "–"} ${t}</span>`;
      box.innerHTML = `<div class="pab__zu"><span class="pab__zi" aria-hidden="true">✓</span>
        <div class="pab__zm"><b>Projekt abgeschlossen${AB.abgeschlossen_at ? ` am ${datum(AB.abgeschlossen_at)}` : ""}</b>
          <span class="pab__zcs">${chip(!!AB.abgenommen_at, "Abgenommen")}${AB.endzahlung ? chip(AB.bezahlt, AB.bezahlt ? "Endrechnung bezahlt" : "Endrechnung noch offen") : ""}${chip(!!AB.uebergeben_at, AB.uebergeben_at ? `Übergeben am ${datum(AB.uebergeben_at)}` : "Keine Übergabe gesendet")}</span></div>
        <div class="pab__za">${UE?.dateien?.length ? `<button class="btn btn--ghost btn--sm" data-ue="senden">${AB.uebergeben_at ? "Übergabe erneut senden" : "Übergabe senden"}</button>` : ""}<button class="btn btn--ghost btn--sm" data-ab="wiederoeffnen">Wieder öffnen</button></div></div>`;
      return;
    }
    const sw = AB.bereich === "software", jetzt = Date.now();
    const abn = AB.abnahme[0], inst = AB.installation[0];
    const terminText = t => t ? `${Date.parse(t.start) > jetzt ? "geplant" : "war"} am ${tagZeit(t.start)} Uhr` : "";
    const e = AB.endrechnung, z = AB.endzahlung;
    // Stand je Schritt: fertig / dran / später
    const s1 = (abn && Date.parse(abn.start) <= jetzt) || AB.abgenommen_at ? "ok" : "dran";
    const s2 = AB.abgenommen_at ? "ok" : (abn ? "dran" : "spaeter");
    const s3 = !z ? (AB.abgenommen_at ? "dran" : "spaeter") : (z.status === "bezahlt" ? "ok" : e?.versandt ? "warte" : AB.abgenommen_at ? "dran" : "spaeter");
    const s4 = AB.uebergabeBereit ? "dran" : "spaeter";
    const fertig = [s1, s2, s3].filter(x => x === "ok").length;
    const schritt = (st, titel, text, akt = "") => `<li class="pab__s pab__s--${st}"><span class="pab__i" aria-hidden="true">${st === "ok" ? "✓" : st === "warte" ? "…" : ""}</span>
      <div class="pab__m"><b>${titel}</b><small>${text}</small></div><div class="pab__a">${akt}</div></li>`;
    const endAkt = z?.status === "bezahlt" ? (e?.locked ? `<button class="btn btn--ghost btn--sm" data-ab="rechnung" data-id="${e.id}">Ansehen</button>` : "") : !z ? `<a class="btn btn--ghost btn--sm" href="#finanzen/rechnungen">Zu den Finanzen</a>`
      : !e ? `<button class="btn btn--${AB.abgenommen_at ? "grad" : "ghost"} btn--sm" data-rechnung='${esc(JSON.stringify({ client_id: p.client_id, project_id: p.id, payment_id: z.id }))}'>Endrechnung erstellen</button>`
      : !e.locked ? `<button class="btn btn--grad btn--sm" data-ab="rechnung" data-id="${e.id}">Entwurf fertigstellen</button>`
      : `<button class="btn btn--ghost btn--sm" data-ab="rechnung" data-id="${e.id}">Ansehen</button>`;
    const endText = !z ? "Kein Zahlungsplan – die Endrechnung stellst du in den Finanzen."
      : `${esc(z.label)} · ${euroN(z.netto)} netto · ${z.status === "bezahlt" ? `bezahlt${z.paid_at ? " am " + C.fmt(z.paid_at, { day: "numeric", month: "short" }) : ""}` : !e ? "noch keine Rechnung" : !e.locked ? "Entwurf liegt bereit" : e.versandt ? `${esc(e.number)} verschickt · wartet auf Zahlung` : `${esc(e.number)} festgeschrieben · noch nicht verschickt`}${AB.offeneVorher ? ` · <span class="pab__warn">${AB.offeneVorher} frühere Rate${AB.offeneVorher === 1 ? "" : "n"} noch offen</span>` : ""}`;
    // Zu Beginn eines Projekts nur eine Zeile; offen, sobald es einen Abnahmetermin gibt oder schon etwas erledigt ist
    const offen = !!(abn || inst || AB.abgenommen_at || e);
    box.innerHTML = `<details class="pab__auf" ${offen ? "open" : ""}><summary class="pab__sum"><span><b>Abschluss</b><small>${fertig ? `${fertig} von 3 erledigt` : "Abnahme, Endrechnung und Übergabe an den Kunden"}</small></span><svg class="pb__chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></summary>
      <ol class="pab__l">
        ${schritt(s1, sw ? "Abnahme- oder Installationstermin" : "Abnahmetermin",
          abn ? terminText(abn) : inst ? `Installation ${terminText(inst)}` : AB.abgenommen_at ? "Ohne eigenen Termin abgenommen." : "Mit dem Kunden gemeinsam durchgehen und abnehmen.",
          AB.abgenommen_at && !abn && !inst ? "" : `<button class="btn btn--${abn ? "ghost" : "grad"} btn--sm" data-ab="termin" data-typ="abnahme">${abn ? "Neuer Termin" : "Abnahmetermin vereinbaren"}</button>${sw ? `<button class="btn btn--ghost btn--sm" data-ab="termin" data-typ="installation">Installation</button>` : ""}`)}
        ${schritt(s2, "Abgenommen", AB.abgenommen_at ? `am ${tagZeit(AB.abgenommen_at)} Uhr · eingetragen von ${esc(AB.abgenommen_von || "")}` : "Trag ein, wenn der Kunde das Ergebnis abgenommen hat.",
          AB.abgenommen_at ? `<button class="link link--leise" data-ab="zurueck">zurücknehmen</button>` : `<button class="btn btn--${s2 === "dran" ? "grad" : "ghost"} btn--sm" data-ab="abgenommen">Als abgenommen eintragen</button>`)}
        ${schritt(s3, "Endrechnung", endText, endAkt)}
        ${schritt(AB.uebergeben_at ? "ok" : UE?.plan ? "warte" : s4, "Übergabe an den Kunden", ueText(), ueAkt())}
      </ol>${ueBlock()}</details>`;
  }
  document.addEventListener("click", async e => {
    const u = e.target.closest("#pAbschluss [data-ue], #pAbschluss [data-ue-weg]");
    if (u) { const box = $("#pAbschluss"), pid = box.dataset.pid, neu = () => abschluss({ id: +pid, client_id: +box.dataset.cid, status: AB?.status || "aktiv" });
      try {
        if (u.dataset.ue === "senden") return uebergabeSenden(pid, neu);
        if (u.dataset.ue === "festlegen") return uebergabeFestlegen(pid, neu);
        if (u.dataset.ue === "aufheben") { if (!(await UI.confirm("Die Übergabe geht dann nicht mehr automatisch raus. Deine Auswahl der Dateien bleibt.", { title: "Festlegung aufheben?", ok: "Aufheben" }))) return;
          await api(`/projects/${pid}/uebergabe/festlegen`, { method: "POST", body: { aus: true } }); toast("Aufgehoben"); return neu(); }
        if (u.dataset.ueWeg) { if (!(await UI.confirm("Die Datei wird aus der Übergabe entfernt.", { title: "Datei entfernen?", ok: "Entfernen", danger: true }))) return;
          await api(`/projects/${pid}/uebergabe/datei/${u.dataset.ueWeg}`, { method: "DELETE", body: {} }); return neu(); }
        if (!(await UI.confirm("Claude öffnet sich auf deinem Rechner im Projektordner und erzeugt die ausgewählten Dateien. Die Brücke bringt sie danach hierher – der Kunde sieht sie erst, wenn du die Übergabe sendest.", { title: "Übergabe vorbereiten lassen?", ok: "Claude beauftragen" }))) return;
        u.disabled = true; await api(`/projects/${pid}/uebergabe/vorbereiten`, { method: "POST", body: {} }); toast("Auftrag an Claude geschickt – die Claude-App öffnet sich gleich."); return neu();
      } catch (err) { toast(err.message); u.disabled = false; } return; }
    const b = e.target.closest("[data-ab]"); if (!b || b.tagName === "SELECT" || !b.closest("#pAbschluss")) return;
    const box = $("#pAbschluss"), pid = +box.dataset.pid, cid = +box.dataset.cid, neu = () => abschluss({ id: pid, client_id: cid, status: AB?.status || "aktiv" });
    try {
      if (b.dataset.ab === "termin") return window.KUNDEN?.schedule(cid, { type: b.dataset.typ, project_id: pid });
      if (b.dataset.ab === "rechnung") return window.FIN?.open(+b.dataset.id);
      if (b.dataset.ab === "abgenommen") {
        if (!(await UI.confirm("Der Kunde sieht im Kundenportal, dass das Projekt abgenommen ist. Danach folgt die Endrechnung.", { title: "Projekt als abgenommen eintragen?", ok: "Abgenommen" }))) return;
        await api(`/projects/${pid}/abschluss`, { method: "POST", body: { aktion: "abgenommen" } }); toast("Als abgenommen eingetragen"); return neu();
      }
      if (b.dataset.ab === "wiederoeffnen") {
        if (!(await UI.confirm("Das Projekt steht dann wieder unter „Aktiv“. Übergabe, Rechnungen und Dateien bleiben, wie sie sind.", { title: "Projekt wieder öffnen?", ok: "Wieder öffnen" }))) return;
        await api(`/projects/${pid}`, { method: "PATCH", body: { status: "aktiv", notify: false } }); toast("Projekt wieder geöffnet"); return window.KUNDEN?.openProjectPage(pid, true);
      }
      if (b.dataset.ab === "zurueck") {
        if (!(await UI.confirm("Die Abnahme wird wieder entfernt.", { title: "Abnahme zurücknehmen?", ok: "Zurücknehmen" }))) return;
        await api(`/projects/${pid}/abschluss`, { method: "POST", body: { aktion: "zuruecknehmen" } }); return neu();
      }
    } catch (err) { toast(err.message); }
  });
  document.addEventListener("change", async e => {
    const an = e.target.closest("#pAbschluss [data-ang]");
    if (an) { const box = $("#pAbschluss"), angaben = {}; $$("[data-ang]", box).forEach(x => { angaben[x.dataset.ang] = x.value; });
      const nm = $("[data-ang-name]", box); if (nm) nm.hidden = angaben.anbieter !== "sonstiger";
      try { UE = await api(`/projects/${box.dataset.pid}/uebergabe`, { method: "POST", body: { angaben } }); toast("Angaben gespeichert"); } catch (err) { toast(err.message); } return; }
    const cb = e.target.closest("#pAbschluss [data-ue-format]");
    if (cb) { const box = $("#pAbschluss"), formate = $$("[data-ue-format]:checked", box).map(x => x.value);
      try { UE = await api(`/projects/${box.dataset.pid}/uebergabe`, { method: "POST", body: { formate } }); const s = $(".pue__wahl summary", box); if (s) s.textContent = `Was der Kunde bekommt · ${UE.gewaehlt.length} ausgewählt`;
        const alt = $(".pue__ang", box), neu = angabenBlock(); if (alt && !neu) alt.remove(); else if (!alt && neu) $(".pue__a", box)?.insertAdjacentHTML("beforebegin", neu); } catch (err) { toast(err.message); } return; }
    const s = e.target.closest("#pAbschluss [data-ab=nach]"); if (!s) return;
    const box = $("#pAbschluss");
    try { await api(`/projects/${box.dataset.pid}/abschluss`, { method: "POST", body: { aktion: "uebergabe_nach", wert: s.value } }); toast("Gespeichert"); abschluss({ id: +box.dataset.pid, client_id: +box.dataset.cid, status: AB?.status || "aktiv" }); }
    catch (err) { toast(err.message); }
  });
  /* ---------- Personen beim Kunden: Hauptkontakt und weitere Personen mit eigenem Konto ---------- */
  const kuerzel = n => String(n || "").split(/[\s.-]+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  async function personen(el, cid) {
    if (!el) return; el.dataset.cid = cid;
    let d; try { d = await api(`/clients/${cid}/mitglieder`); } catch { el.hidden = true; return; }
    el.hidden = false;
    const st = s => `<span class="ppl__st ${s === "aktiv" ? "ppl__st--ok" : s === "eingeladen" ? "" : "ppl__st--warn"}">${esc(s)}</span>`;
    const zeile = (p, extra, akt = "") => `<div class="ppl__r"><span class="avatar">${esc(kuerzel(p.name))}</span><span class="ppl__m"><b>${esc(p.name)}</b><small>${esc(p.email)}${extra}</small></span>${st(p.status)}${akt}</div>`;
    el.innerHTML = `<div class="chead" style="margin-bottom:6px"><h2 style="font-size:18px">Personen beim Kunden</h2>${ME.owner ? `<div class="acts"><button class="btn btn--ghost btn--sm" data-ppl="neu">+ Person einladen</button></div>` : ""}</div>
      <p class="ppl__hint">Alle sehen das ganze Kundenportal und schreiben in jedem Chat mit – jede Person unter ihrem eigenen Namen.</p>
      <div class="ppl">${zeile(d.hauptkontakt, " · Hauptkontakt")}
        ${d.mitglieder.map(m => zeile(m, m.invited_by ? ` · eingeladen von ${esc(m.invited_by)}` : "", ME.owner ? `<span class="ppl__a">${m.status !== "aktiv" ? `<button class="link link--leise" data-ppl="erneut" data-id="${m.id}">erneut einladen</button>` : ""}<button class="link link--leise" data-ppl="weg" data-id="${m.id}" data-name="${esc(m.name)}" title="Zugang entfernen">✕</button></span>` : "")).join("")}</div>`;
  }
  const personenNeu = el => personen(el, +el.dataset.cid);
  function linkZeigen(link, mailed, name) {
    const d = modal(`<h2 class="span2">Einladung für ${esc(name)}</h2>
      <p class="span2 hint" style="margin:0">${mailed === true ? "Die Einladung ist per E-Mail raus. Zur Sicherheit hier noch der Link:" : mailed === false ? "Die Mail liegt im Postausgang (Versand noch nicht eingerichtet). Schick der Person diesen Link selbst:" : "Schick der Person diesen Link. Er ist 14 Tage gültig:"}</p>
      <input class="span2" readonly value="${esc(link)}" onclick="this.select()">
      <div class="span2" style="display:flex;justify-content:flex-end"><button type="button" class="btn btn--grad" data-close>Fertig</button></div>`);
    d.f.addEventListener("submit", e => e.preventDefault());
  }
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-ppl]"); if (!b) return;
    const el = b.closest("[data-cid]"); if (!el) return; const cid = +el.dataset.cid;
    try {
      if (b.dataset.ppl === "neu") {
        const d = modal(`<h2 class="span2">Person einladen</h2>
          <p class="span2 hint" style="margin:0">Die Person bekommt ein eigenes Konto im Kundenportal: Sie sieht alle Projekte, Termine und Dokumente dieses Kunden und schreibt in allen Chats mit.</p>
          <label>Name<input name="name" required placeholder="Vor- und Nachname"></label>
          <label>E-Mail<input name="email" type="email" required placeholder="name@firma.de"></label>
          <label class="check span2"><input type="checkbox" name="send" checked> Einladung per E-Mail senden</label>
          <div class="span2" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn--ghost" data-close>Abbrechen</button><button class="btn btn--grad">Einladen</button></div>`);
        d.f.addEventListener("submit", async ev => { ev.preventDefault(); const k = d.f.querySelector("button:not([data-close])"); k.disabled = true;
          try { const r = await api(`/clients/${cid}/mitglieder`, { method: "POST", body: { name: d.f.name.value, email: d.f.email.value, send: d.f.send.checked } });
            d.close(); toast(r.mailed === true ? "Einladung verschickt" : "Person angelegt"); await personenNeu(el); if (r.mailed !== true) linkZeigen(r.link, r.mailed, d.f.name.value); }
          catch (err) { d.fail(err.message); k.disabled = false; } });
        d.f.name.focus(); return;
      }
      if (b.dataset.ppl === "erneut") { const r = await api(`/clients/${cid}/mitglieder/${b.dataset.id}/neu`, { method: "POST", body: { send: true } });
        toast(r.mailed === true ? "Einladung erneut verschickt" : "Neuer Link erstellt"); await personenNeu(el); if (r.mailed !== true) linkZeigen(r.link, r.mailed, ""); return; }
      if (b.dataset.ppl === "weg") {
        if (!(await UI.confirm(`${b.dataset.name} wird sofort abgemeldet und kann das Kundenportal nicht mehr öffnen. Bisherige Nachrichten bleiben.`, { title: "Zugang entfernen?", ok: "Entfernen", danger: true }))) return;
        await api(`/clients/${cid}/mitglieder/${b.dataset.id}`, { method: "DELETE", body: {} }); toast("Zugang entfernt"); return personenNeu(el);
      }
    } catch (err) { toast(err.message); }
  });
  window.STAND = { projectCard, workspace, freigabe, pruefbericht, abschluss, personen };
})();
