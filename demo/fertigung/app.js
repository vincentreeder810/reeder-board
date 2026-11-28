// Beispiel-Portal Fertigung (B2B): CAD hochladen (STL), eigene 3D-Ansicht mit Maßen, Sofortangebot mit Staffelpreisen und Fertigbarkeits-Prüfung,
// Normteile per Artikelnummer, Bestellliste und Bestellung auf Rechnung (Demo – nichts wird gefertigt)
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.top !== window) {
    document.documentElement.classList.add("in-blase");
    document.querySelectorAll('a[href^="/beispiele.html"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); window.parent.postMessage("demo-schliessen", location.origin); }));
  }
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const euro = n => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  const zahl = (n, s = 1) => n.toLocaleString("de-DE", { minimumFractionDigits: s, maximumFractionDigits: s });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* =================== 3D: Bauteile erzeugen, STL lesen, vermessen =================== */
  // Ein Netz ist eine Float32Array-Liste von Dreiecken (je 9 Zahlen, Einheit mm)
  const netz = () => [];
  const dreieck = (n, a, b, c) => n.push(...a, ...b, ...c);
  const quad = (n, a, b, c, d) => { dreieck(n, a, b, c); dreieck(n, a, c, d); };
  const quader = (n, x0, y0, z0, x1, y1, z1) => {
    const p = (x, y, z) => [x, y, z];
    const A = p(x0, y0, z0), B = p(x1, y0, z0), C = p(x1, y1, z0), D = p(x0, y1, z0), E = p(x0, y0, z1), F = p(x1, y0, z1), G = p(x1, y1, z1), H = p(x0, y1, z1);
    quad(n, A, D, C, B); quad(n, E, F, G, H); quad(n, A, B, F, E); quad(n, B, C, G, F); quad(n, C, D, H, G); quad(n, D, A, E, H);
  };
  // Prisma aus einem Umriss (Punkte gegen den Uhrzeigersinn), optional mit gleich vielen Punkten innen als Loch
  const extrudiere = (n, aussen, innen, z0, z1) => {
    const k = aussen.length;
    for (let i = 0; i < k; i++) {
      const a = aussen[i], b = aussen[(i + 1) % k];
      quad(n, [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]);
      if (innen) { const c = innen[i], d = innen[(i + 1) % k]; quad(n, [d[0], d[1], z0], [c[0], c[1], z0], [c[0], c[1], z1], [d[0], d[1], z1]);
        quad(n, [a[0], a[1], z1], [b[0], b[1], z1], [d[0], d[1], z1], [c[0], c[1], z1]); quad(n, [b[0], b[1], z0], [a[0], a[1], z0], [c[0], c[1], z0], [d[0], d[1], z0]); }
      else { const m = aussen.reduce((s, p) => [s[0] + p[0] / k, s[1] + p[1] / k], [0, 0]); dreieck(n, [m[0], m[1], z1], [a[0], a[1], z1], [b[0], b[1], z1]); dreieck(n, [m[0], m[1], z0], [b[0], b[1], z0], [a[0], a[1], z0]); }
    }
  };
  const kreis = (cx, cy, r, k) => Array.from({ length: k }, (_, i) => [cx + r * Math.cos(i / k * Math.PI * 2), cy + r * Math.sin(i / k * Math.PI * 2)]);
  const BEISPIELE = {
    halterung: { name: "Winkelhalterung", datei: "halterung_v3.stl", baue() {
      const n = netz(); quader(n, 0, 0, 0, 90, 44, 6); quader(n, 0, 0, 6, 7, 44, 64);
      // Versteifungsrippen als Dreiecksprismen
      [[8, 12], [32, 36]].forEach(([y0, y1]) => { const p = [[7, 6], [40, 6], [7, 44]]; for (const [z, y] of [[0, y0], [0, y1]]) void z; const P = (x, z, y) => [x, y, z];
        dreieck(n, P(7, 6, y0), P(40, 6, y0), P(7, 44, y0)); dreieck(n, P(7, 6, y1), P(7, 44, y1), P(40, 6, y1));
        quad(n, P(7, 6, y0), P(7, 6, y1), P(40, 6, y1), P(40, 6, y0)); quad(n, P(40, 6, y0), P(40, 6, y1), P(7, 44, y1), P(7, 44, y0)); quad(n, P(7, 44, y0), P(7, 44, y1), P(7, 6, y1), P(7, 6, y0)); void p; });
      [[62, 12], [62, 32], [80, 22]].forEach(([x, y]) => extrudiere(n, kreis(x, y, 6, 28), kreis(x, y, 2.6, 28), 6, 11));
      return n; } },
    zahnrad: { name: "Stirnrad z = 24", datei: "zahnrad_m2_z24.stl", baue(p = {}) {
      const n = netz(), z = p.z || 24, m = p.modul || 2, rk = m * z / 2, aussen = [], innen = [], rb = Math.max(4, rk * .25);
      for (let i = 0; i < z; i++) { const w = i / z * Math.PI * 2, s = Math.PI * 2 / z;
        [[w, rk - 1.25 * m], [w + s * .18, rk + m], [w + s * .42, rk + m], [w + s * .6, rk - 1.25 * m]].forEach(([a, r]) => aussen.push([r * Math.cos(a), r * Math.sin(a)])); }
      for (let i = 0; i < aussen.length; i++) { const a = i / aussen.length * Math.PI * 2; innen.push([rb * Math.cos(a), rb * Math.sin(a)]); }
      extrudiere(n, aussen, innen, 0, 10);
      extrudiere(n, kreis(0, 0, rb + Math.max(4, rk * .2), 48), kreis(0, 0, rb, 48), 10, 17);
      return n; } },
    lager: { name: "Rillenkugellager", datei: "rillenkugellager.stl", baue(p = {}) {
      const n = netz(), d = p.d || 22, i = p.i || 8, b = p.b || 7, k = 48, rm = (d + i) / 4;
      extrudiere(n, kreis(0, 0, d / 2, k), kreis(0, 0, rm + 1.6, k), 0, b);   // Außenring
      extrudiere(n, kreis(0, 0, rm - 1.6, k), kreis(0, 0, i / 2, k), 0, b);   // Innenring
      extrudiere(n, kreis(0, 0, rm + 1.6, k), kreis(0, 0, rm - 1.6, k), b * .15, b * .35); // Dichtscheibe vorn
      extrudiere(n, kreis(0, 0, rm + 1.6, k), kreis(0, 0, rm - 1.6, k), b * .65, b * .85); // Dichtscheibe hinten
      return n; } },
    scheibe: { name: "Zahnriemenscheibe", datei: "zahnriemenscheibe.stl", baue(p = {}) {
      const n = netz(), z = p.z || 20, r = Math.max(6, z * .32), aussen = [], innen = [], bohr = (p.bohrung || 5) / 2;
      for (let q = 0; q < z; q++) { const w = q / z * Math.PI * 2, s = Math.PI * 2 / z; [[w, r - .75], [w + s * .25, r], [w + s * .75, r], [w + s, r - .75]].forEach(([a, rr]) => aussen.push([rr * Math.cos(a), rr * Math.sin(a)])); }
      for (let q = 0; q < aussen.length; q++) { const a = q / aussen.length * Math.PI * 2; innen.push([bohr * Math.cos(a), bohr * Math.sin(a)]); }
      extrudiere(n, kreis(0, 0, r + 2, 48), kreis(0, 0, bohr, 48), 0, 1.2);
      extrudiere(n, aussen, innen, 1.2, 8.2);
      extrudiere(n, kreis(0, 0, r + 2, 48), kreis(0, 0, bohr, 48), 8.2, 9.4);
      extrudiere(n, kreis(0, 0, Math.max(bohr + 3, r * .7), 40), kreis(0, 0, bohr, 40), 9.4, 16);
      return n; } },
    kupplung: { name: "Wellenkupplung", datei: "wellenkupplung.stl", baue(p = {}) {
      const n = netz(), r = 12.5, b = (p.bohrung || 8) / 2;
      extrudiere(n, kreis(0, 0, r, 40), kreis(0, 0, b, 40), 0, 10);
      for (let q = 0; q < 3; q++) extrudiere(n, kreis(0, 0, r, 40), kreis(0, 0, b + 2, 40), 11 + q * 2.4, 12.6 + q * 2.4); // Wendelschlitz-Lamellen
      extrudiere(n, kreis(0, 0, r, 40), kreis(0, 0, b, 40), 18.6, 28.6);
      return n; } },
    spindel: { name: "Trapezgewindespindel", datei: "trapezspindel.stl", baue(p = {}) {
      const n = netz(), L = Math.min(p.laenge || 300, 400), d = 12;
      for (let z = 0; z < L; z += 3) extrudiere(n, kreis(0, 0, d / 2, 24), null, z, z + 1.6), extrudiere(n, kreis(0, 0, d / 2 - 1.5, 24), null, z + 1.6, z + 3);
      return n; } },
    zahnstange: { name: "Zahnstange", datei: "zahnstange.stl", baue(p = {}) {
      const n = netz(), m = p.modul || 1.5, L = 120, h = 15, B = 15, P = Math.PI * m;
      quader(n, 0, 0, 0, L, B, h);
      for (let x = 0; x + P <= L; x += P) { const q = (a, z) => [a, 0, z], profil = [[x, h], [x + P * .2, h + 2.2 * m], [x + P * .5, h + 2.2 * m], [x + P * .7, h]];
        // Zahn als Prisma entlang Y: Profil in XZ
        const v = (pt, y) => [pt[0], y, pt[1]];
        for (let k = 0; k < 4; k++) { const a = profil[k], b2 = profil[(k + 1) % 4]; quad(n, v(a, 0), v(b2, 0), v(b2, B), v(a, B)); }
        dreieck(n, v(profil[0], 0), v(profil[2], 0), v(profil[1], 0)); dreieck(n, v(profil[0], 0), v(profil[3], 0), v(profil[2], 0));
        dreieck(n, v(profil[0], B), v(profil[1], B), v(profil[2], B)); dreieck(n, v(profil[0], B), v(profil[2], B), v(profil[3], B)); void q; }
      return n; } },
    gehaeuse: { name: "Elektronik-Gehäuse", datei: "gehaeuse_unterteil.stl", baue() {
      const n = netz(), L = 110, B = 70, H = 34, w = 2.4;
      quader(n, 0, 0, 0, L, B, w); quader(n, 0, 0, w, L, w, H); quader(n, 0, B - w, w, L, B, H); quader(n, 0, w, w, w, B - w, H); quader(n, L - w, w, w, L, B - w, H);
      [[8, 8], [L - 8, 8], [8, B - 8], [L - 8, B - 8]].forEach(([x, y]) => extrudiere(n, kreis(x, y, 4.2, 24), kreis(x, y, 1.6, 24), w, H - 4));
      quader(n, 30, w, 10, 44, w + .01, 18); // Aussparung als Markierung
      return n; } },
  };
  const liesSTL = puffer => {
    const dv = new DataView(puffer);
    if (puffer.byteLength >= 84) { const anz = dv.getUint32(80, true); if (84 + anz * 50 === puffer.byteLength) {
      const f = new Float32Array(anz * 9); for (let i = 0; i < anz; i++) for (let j = 0; j < 9; j++) f[i * 9 + j] = dv.getFloat32(84 + i * 50 + 12 + j * 4, true); return f; } }
    const text = new TextDecoder().decode(puffer), v = [...text.matchAll(/vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/g)].map(m => [+m[1], +m[2], +m[3]]);
    if (v.length < 3) throw new Error("Keine gültige STL-Datei");
    return new Float32Array(v.flat());
  };
  // Vermessen: Abmessungen, Volumen (über Tetraeder), Oberfläche, Dreiecke
  const vermesse = f => {
    let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9], vol = 0, flaeche = 0;
    for (let i = 0; i < f.length; i += 9) {
      const a = [f[i], f[i + 1], f[i + 2]], b = [f[i + 3], f[i + 4], f[i + 5]], c = [f[i + 6], f[i + 7], f[i + 8]];
      [a, b, c].forEach(p => p.forEach((x, k) => { if (x < min[k]) min[k] = x; if (x > max[k]) max[k] = x; }));
      vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      flaeche += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
    }
    return { min, max, mass: max.map((x, k) => x - min[k]), vol: Math.abs(vol) / 1000, flaeche: flaeche / 100, dreiecke: f.length / 9 };
  };

  /* =================== 3D-Ansicht (eigene Darstellung auf Canvas, flach schattiert, mit Raster und Maßlinien) =================== */
  const ansicht3d = (leinwand, opt = {}) => {
    const ctx = leinwand.getContext("2d");
    let f = null, info = null, farbe = [255, 90, 31], gier = -.7, nick = .5, zoom = 1, auto = !ruhig, zieh = null, modus = "voll", raf = 0, normalen = null;
    const groesse = () => { const r = leinwand.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); leinwand.width = r.width * d; leinwand.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); zeichne(); };
    const setze = (neu, inf) => {
      f = neu; info = inf; normalen = new Float32Array(f.length / 3);
      for (let i = 0, t = 0; i < f.length; i += 9, t += 3) { const u = [f[i + 3] - f[i], f[i + 4] - f[i + 1], f[i + 5] - f[i + 2]], w = [f[i + 6] - f[i], f[i + 7] - f[i + 1], f[i + 8] - f[i + 2]];
        let nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0], l = Math.hypot(nx, ny, nz) || 1; normalen[t] = nx / l; normalen[t + 1] = ny / l; normalen[t + 2] = nz / l; }
      zoom = 1; zeichne();
    };
    const zeichne = () => {
      const W = leinwand.clientWidth, H = leinwand.clientHeight; ctx.clearRect(0, 0, W, H);
      // Hintergrund-Raster wie Millimeterpapier
      if (!opt.leer) { ctx.fillStyle = "#f8fafc"; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = "#e6ebf2"; ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke(); } }
      if (!f) return;
      const m = info.min.map((x, k) => x + info.mass[k] / 2), diag = Math.hypot(...info.mass) || 1, s = Math.min(W, H) / diag * .78 * zoom;
      const cg = Math.cos(gier), sg = Math.sin(gier), cn = Math.cos(nick), sn = Math.sin(nick);
      // Modell: Z zeigt nach oben; Drehung um Z (Gieren), dann Neigen
      const proj = (x, y, z) => { x -= m[0]; y -= m[1]; z -= m[2]; const x1 = x * cg - y * sg, y1 = x * sg + y * cg; const y2 = y1 * cn - z * sn, z2 = y1 * sn + z * cn; return [W / 2 + x1 * s, H / 2 + 12 - z2 * s, y2]; };
      const rot = (x, y, z) => { const x1 = x * cg - y * sg, y1 = x * sg + y * cg; return [x1, y1 * cn - z * sn, y1 * sn + z * cn]; };
      // Bodenraster unter dem Teil
      ctx.strokeStyle = "rgba(10,156,192,.22)"; const g = Math.max(info.mass[0], info.mass[1]) * .75 + 10, st = Math.pow(10, Math.floor(Math.log10(g / 3)));
      for (let a = -g; a <= g + .01; a += st) { let p = proj(m[0] + a, m[1] - g, info.min[2]), q = proj(m[0] + a, m[1] + g, info.min[2]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); p = proj(m[0] - g, m[1] + a, info.min[2]); q = proj(m[0] + g, m[1] + a, info.min[2]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
      // Dreiecke projizieren, Rückseiten weglassen, von hinten nach vorn zeichnen
      const n = f.length / 9, liste = [];
      for (let t = 0; t < n; t++) { const nn = rot(normalen[t * 3], normalen[t * 3 + 1], normalen[t * 3 + 2]); if (nn[1] > .02 && modus !== "draht") continue;
        const i = t * 9, a = proj(f[i], f[i + 1], f[i + 2]), b = proj(f[i + 3], f[i + 4], f[i + 5]), c = proj(f[i + 6], f[i + 7], f[i + 8]); liste.push([a, b, c, (a[2] + b[2] + c[2]) / 3, nn]); }
      liste.sort((p, q) => q[3] - p[3]);
      const L = [-.45, -.55, .7], ll = Math.hypot(...L);
      for (const [a, b, c, , nn] of liste) {
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath();
        if (modus === "draht") { ctx.strokeStyle = "rgba(13,23,38,.35)"; ctx.lineWidth = .6; ctx.stroke(); continue; }
        const hell = .42 + .58 * Math.max(0, -(nn[0] * L[0] + nn[1] * L[1] - nn[2] * L[2]) / ll);
        const col = `rgb(${farbe.map(x => Math.round(Math.min(255, x * hell + 18))).join(",")})`;
        ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = modus === "kanten" ? "rgba(13,23,38,.18)" : col; ctx.lineWidth = .7; ctx.stroke();
      }
      // Maßlinien entlang der Hüllbox (X, Y, Z)
      const [x0, y0, z0] = info.min, [dx, dy, dz] = info.mass, off = diag * .06;
      const mass = (p, q, text) => { const a = proj(...p), b = proj(...q); ctx.strokeStyle = "#ff5a1f"; ctx.fillStyle = "#ff5a1f"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        [a, b].forEach(e => { ctx.beginPath(); ctx.arc(e[0], e[1], 2.6, 0, 7); ctx.fill(); });
        ctx.font = "600 12px ui-monospace,Consolas,monospace"; const tx = (a[0] + b[0]) / 2, ty = (a[1] + b[1]) / 2, tw = ctx.measureText(text).width + 10;
        ctx.fillStyle = "#fff"; ctx.fillRect(tx - tw / 2, ty - 10, tw, 20); ctx.strokeRect(tx - tw / 2 + .5, ty - 9.5, tw - 1, 19); ctx.fillStyle = "#0d1726"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, tx, ty + .5); };
      if (opt.ohneMasse) return;
      mass([x0, y0 - off, z0], [x0 + dx, y0 - off, z0], zahl(dx) + " mm");
      mass([x0 + dx + off, y0, z0], [x0 + dx + off, y0 + dy, z0], zahl(dy) + " mm");
      mass([x0 - off, y0 + dy, z0], [x0 - off, y0 + dy, z0 + dz], zahl(dz) + " mm");
    };
    const schleife = () => { if (auto && !zieh) { gier += .004; zeichne(); } raf = requestAnimationFrame(schleife); };
    if (!opt.still) leinwand.addEventListener("pointerdown", e => { zieh = { x: e.clientX, y: e.clientY, g: gier, n: nick }; auto = false; leinwand.setPointerCapture(e.pointerId); });
    leinwand.addEventListener("pointermove", e => { if (!zieh) return; gier = zieh.g + (e.clientX - zieh.x) * .01; nick = Math.max(-.2, Math.min(1.45, zieh.n + (e.clientY - zieh.y) * .008)); zeichne(); });
    leinwand.addEventListener("pointerup", () => { zieh = null; });
    leinwand.addEventListener("wheel", e => { e.preventDefault(); zoom = Math.max(.4, Math.min(3, zoom * (e.deltaY < 0 ? 1.1 : .9))); zeichne(); }, { passive: false });
    const ro = "ResizeObserver" in window ? new ResizeObserver(groesse) : null; ro?.observe(leinwand); groesse();
    raf = requestAnimationFrame(schleife);
    return { setze, farbe(c) { farbe = c; zeichne(); }, modus(m) { modus = m; zeichne(); }, blick(g, n) { gier = g; nick = n; auto = false; zeichne(); }, stopp() { cancelAnimationFrame(raf); ro?.disconnect(); } };
  };

  /* =================== Verfahren, Material, Preisberechnung =================== */
  const VERFAHREN = {
    fdm: { name: "3D-Druck FDM", kurz: "FDM", ruest: 12, raum: [300, 300, 300], tol: "± 0,3 mm", wand: 1.2, tage: 3, mat: ["petg", "asa", "pacf"], text: "Robust, günstig, schnell – ideal für Vorrichtungen und Prototypen." },
    sls: { name: "3D-Druck SLS", kurz: "SLS", ruest: 28, raum: [340, 340, 600], tol: "± 0,2 mm", wand: .8, tage: 4, mat: ["pa12", "pa11", "tpu"], text: "Ohne Stützstruktur, belastbar – für Kleinserien und Funktionsteile." },
    sla: { name: "3D-Druck SLA (Harz)", kurz: "SLA", ruest: 18, raum: [145, 145, 175], tol: "± 0,1 mm", wand: .6, tage: 3, mat: ["standard", "zaeh", "klar"], text: "Feinste Details und glatte Oberflächen – für Sichtteile und Formen." },
    cnc: { name: "CNC-Fräsen", kurz: "CNC", ruest: 85, raum: [500, 400, 200], tol: "± 0,05 mm", wand: 1, tage: 6, mat: ["alu", "edel", "pom"], text: "Aus dem Vollen gefräst – für präzise, metallische Endbauteile." },
  };
  const MATERIAL = {
    petg: { name: "PETG", preis: .14, dichte: 1.27, farbe: [235, 120, 50], temp: "70 °C", zug: "50 MPa" }, asa: { name: "ASA (UV-beständig)", preis: .18, dichte: 1.07, farbe: [70, 80, 95], temp: "95 °C", zug: "45 MPa" }, pacf: { name: "PA-CF (Carbon)", preis: .42, dichte: 1.18, farbe: [55, 58, 64], temp: "150 °C", zug: "95 MPa" },
    pa12: { name: "PA12", preis: .55, dichte: 1.01, farbe: [200, 200, 196], temp: "175 °C", zug: "48 MPa" }, pa11: { name: "PA11 (biobasiert)", preis: .65, dichte: 1.03, farbe: [214, 205, 188], temp: "185 °C", zug: "52 MPa" }, tpu: { name: "TPU 88A (flexibel)", preis: .78, dichte: 1.2, farbe: [60, 64, 72], temp: "120 °C", zug: "27 MPa" },
    standard: { name: "Standardharz grau", preis: .62, dichte: 1.15, farbe: [150, 156, 166], temp: "60 °C", zug: "60 MPa" }, zaeh: { name: "Zähes Harz", preis: .85, dichte: 1.18, farbe: [96, 118, 152], temp: "65 °C", zug: "55 MPa" }, klar: { name: "Klarharz", preis: .9, dichte: 1.17, farbe: [170, 215, 228], temp: "60 °C", zug: "62 MPa" },
    alu: { name: "Aluminium EN AW-6082", preis: .38, dichte: 2.7, farbe: [182, 190, 200], temp: "> 300 °C", zug: "310 MPa", vollmaterial: true }, edel: { name: "Edelstahl 1.4305", preis: .95, dichte: 7.9, farbe: [150, 156, 162], temp: "> 500 °C", zug: "600 MPa", vollmaterial: true }, pom: { name: "POM-C schwarz", preis: .22, dichte: 1.41, farbe: [45, 47, 52], temp: "110 °C", zug: "67 MPa", vollmaterial: true },
  };
  const STAFFEL = [[1, 1], [10, .78], [50, .62], [100, .54], [500, .44], [1000, .38]];
  const staffelFaktor = n => STAFFEL.reduce((f, [ab, x]) => n >= ab ? x : f, 1);
  const berechne = (teil, cfg) => {
    const v = VERFAHREN[cfg.verf], m = MATERIAL[cfg.mat], [dx, dy, dz] = teil.info.mass;
    const huelle = dx * dy * dz / 1000; // cm³ Rohteil/Bauraum
    const materialKosten = m.vollmaterial ? huelle * m.preis * 1.15 : teil.info.vol * m.preis;
    const maschine = v.kurz === "CNC" ? 14 + teil.info.flaeche * .045 + huelle * .03 : v.kurz === "SLS" ? 3 + huelle * .018 : 2.5 + teil.info.vol * .09 + dz * .02;
    const stueckRoh = (materialKosten + maschine) * (cfg.oberflaeche === "fein" ? 1.25 : cfg.oberflaeche === "lackiert" ? 1.6 : 1) * (cfg.tol === "fein" ? 1.35 : 1);
    const stueck = stueckRoh * staffelFaktor(cfg.menge) * (cfg.express ? 1.45 : 1);
    const gesamt = v.ruest + stueck * cfg.menge;
    const tage = Math.max(2, v.tage + (cfg.menge >= 500 ? 4 : cfg.menge >= 100 ? 2 : 0) - (cfg.express ? 2 : 0));
    return { stueck: gesamt / cfg.menge, gesamt, ruest: v.ruest, tage, gewicht: (m.vollmaterial ? teil.info.vol : teil.info.vol) * m.dichte };
  };
  const pruefe = (teil, cfg) => {
    const v = VERFAHREN[cfg.verf], s = [...teil.info.mass].sort((a, b) => a - b), r = [...v.raum].sort((a, b) => a - b), aus = [];
    if (s.some((x, i) => x > r[i])) aus.push(["fehler", `Zu groß für ${v.kurz}: Bauraum ${v.raum.join(" × ")} mm`]); else aus.push(["ok", `Passt in den Bauraum (${v.raum.join(" × ")} mm)`]);
    if (teil.wand && teil.wand < v.wand) aus.push(["warn", `Dünnste Wand ${zahl(teil.wand)} mm – empfohlen ab ${zahl(v.wand)} mm`]); else aus.push(["ok", `Wandstärken ausreichend (ab ${zahl(v.wand)} mm)`]);
    if (v.kurz === "CNC" && teil.hinterschnitt) aus.push(["warn", "Innenliegende Taschen – 5-Achs-Bearbeitung nötig (im Preis enthalten)"]);
    if (cfg.menge >= 100 && v.kurz === "FDM") aus.push(["warn", "Ab 100 Stück ist SLS meist günstiger – einfach umschalten"]);
    return aus;
  };
  const datumIn = tage => { const d = new Date(); let n = 0; while (n < tage) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n++; } return d.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" }); };

  /* =================== Normteile =================== */
  const NORMTEILE = [
    ["RF-912-M3x10", "Zylinderschraube mit Innensechskant", "DIN 912", "M3 × 10", "A2 Edelstahl", 100, 4.9, "Schrauben"], ["RF-912-M4x16", "Zylinderschraube mit Innensechskant", "DIN 912", "M4 × 16", "A2 Edelstahl", 100, 6.4, "Schrauben"],
    ["RF-912-M5x20", "Zylinderschraube mit Innensechskant", "DIN 912", "M5 × 20", "8.8 verzinkt", 100, 5.2, "Schrauben"], ["RF-7380-M4x8", "Flachkopfschraube", "ISO 7380", "M4 × 8", "A2 Edelstahl", 100, 7.1, "Schrauben"],
    ["RF-934-M3", "Sechskantmutter", "DIN 934", "M3", "A2 Edelstahl", 200, 3.6, "Muttern"], ["RF-934-M4", "Sechskantmutter", "DIN 934", "M4", "A2 Edelstahl", 200, 4.2, "Muttern"], ["RF-985-M5", "Sicherungsmutter", "DIN 985", "M5", "8 verzinkt", 100, 4.8, "Muttern"],
    ["RF-GE-M3x5", "Gewindeeinsatz zum Einschmelzen", "–", "M3 × 5,7", "Messing", 100, 9.9, "Gewindeeinsätze"], ["RF-GE-M4x8", "Gewindeeinsatz zum Einschmelzen", "–", "M4 × 8,1", "Messing", 100, 12.5, "Gewindeeinsätze"], ["RF-GE-M5x10", "Gewindeeinsatz zum Einschmelzen", "–", "M5 × 9,5", "Messing", 50, 11.8, "Gewindeeinsätze"],
    ["RF-608-2RS", "Rillenkugellager, beidseitig gedichtet", "DIN 625", "8 × 22 × 7", "Wälzlagerstahl", 10, 8.9, "Lager"], ["RF-6001-2RS", "Rillenkugellager, beidseitig gedichtet", "DIN 625", "12 × 28 × 8", "Wälzlagerstahl", 10, 11.4, "Lager"],
    ["RF-6325-3x12", "Zylinderstift, gehärtet", "ISO 8734", "Ø 3 m6 × 12", "Stahl gehärtet", 50, 6.2, "Stifte"], ["RF-6325-4x16", "Zylinderstift, gehärtet", "ISO 8734", "Ø 4 m6 × 16", "Stahl gehärtet", 50, 7.4, "Stifte"],
  ].map(([nr, name, norm, mass, mat, ve, preis, kat], i) => ({ nr, name, norm, mass, mat, ve, preis, kat, bestand: i % 5 === 3 ? 40 : 800 + i * 137 }));
  /* =================== Katalog: fertige Teile ab Lager =================== */
  // Jede Variante hat Wahlmöglichkeiten mit Preisfaktor; „modell“ + „param“ erzeugen das passende 3D-Modell
  const KATALOG = [
    { id: "stirnrad", name: "Stirnrad, gerade verzahnt", kat: "Zahnräder", bilder: ["zahnrad", "zahnraeder"], preis: 18.9, modell: "zahnrad", marke: "Bestseller",
      text: "Gefräst und an den Zahnflanken induktiv gehärtet. Eingriffswinkel 20°, Bohrung H7 mit Nut nach DIN 6885 auf Wunsch.",
      varianten: [["Modul", [["1", .8, { modul: 1 }], ["1,5", 1, { modul: 1.5 }], ["2", 1.3, { modul: 2 }]]], ["Zähnezahl", [["16", .8, { z: 16 }], ["24", 1, { z: 24 }], ["32", 1.25, { z: 32 }], ["48", 1.7, { z: 48 }]]], ["Werkstoff", [["C45 Stahl", 1], ["POM schwarz", .55], ["Messing", 1.6]]]],
      daten: [["Eingriffswinkel", "20°"], ["Zahnbreite", "10 mm"], ["Bohrung", "H7"], ["Verzahnungsqualität", "8 nach DIN 3962"]] },
    { id: "zahnstange", name: "Zahnstange, gerade verzahnt", kat: "Zahnräder", bilder: ["zahnraeder"], preis: 24.5, modell: "zahnstange",
      text: "Passend zu unseren Stirnrädern. Stirnseiten bearbeitet, beliebig aneinander setzbar.",
      varianten: [["Modul", [["1", .85, { modul: 1 }], ["1,5", 1, { modul: 1.5 }], ["2", 1.25, { modul: 2 }]]], ["Länge", [["500 mm", 1], ["1.000 mm", 1.85]]], ["Werkstoff", [["C45 Stahl", 1], ["Edelstahl", 1.9]]]],
      daten: [["Querschnitt", "15 × 15 mm"], ["Eingriffswinkel", "20°"], ["Teilungsfehler", "± 0,05 mm / 300 mm"]] },
    { id: "rillenlager", name: "Rillenkugellager, gedichtet", kat: "Kugellager", bilder: ["lager", "lager2"], preis: 4.9, modell: "lager", marke: "Ab Lager",
      text: "Einreihiges Rillenkugellager, beidseitig gedichtet und lebensdauergeschmiert. Für radiale und mittlere axiale Lasten.",
      varianten: [["Baugröße", [["608 · 8×22×7", 1, { d: 22, i: 8, b: 7 }], ["6000 · 10×26×8", 1.2, { d: 26, i: 10, b: 8 }], ["6001 · 12×28×8", 1.35, { d: 28, i: 12, b: 8 }], ["6201 · 12×32×10", 1.7, { d: 32, i: 12, b: 10 }]]], ["Abdichtung", [["2RS Gummi", 1], ["ZZ Stahl", .9]]]],
      daten: [["Norm", "DIN 625"], ["Schmierung", "Lebensdauer, Fett"], ["Temperatur", "−20 bis +110 °C"], ["Lagerluft", "C3"]] },
    { id: "riemenscheibe", name: "Zahnriemenscheibe", kat: "Antrieb", bilder: ["riemen"], preis: 12.5, modell: "scheibe",
      text: "Aus Aluminium gefräst, mit zwei Bordscheiben und zwei Gewindestiften M4 zur Befestigung auf der Welle.",
      varianten: [["Profil", [["GT2 · 6 mm", 1], ["HTD 3M · 9 mm", 1.3], ["HTD 5M · 15 mm", 1.7]]], ["Zähnezahl", [["20", 1, { z: 20 }], ["30", 1.25, { z: 30 }], ["40", 1.5, { z: 40 }]]], ["Bohrung", [["5 mm", 1, { bohrung: 5 }], ["8 mm", 1, { bohrung: 8 }], ["10 mm", 1.05, { bohrung: 10 }]]]],
      daten: [["Werkstoff", "AlMgSi1, natur eloxiert"], ["Befestigung", "2 × Gewindestift M4"], ["Rundlauf", "≤ 0,05 mm"]] },
    { id: "kupplung", name: "Wellenkupplung, spielfrei", kat: "Antrieb", bilder: ["kupplung"], preis: 16.9, modell: "kupplung", marke: "Neu",
      text: "Spielfreie Wendelkupplung aus Aluminium. Gleicht Winkel- und Axialversatz aus – ideal für Schrittmotoren und Spindeln.",
      varianten: [["Bohrung", [["5 / 8 mm", 1, { bohrung: 6 }], ["8 / 8 mm", 1, { bohrung: 8 }], ["8 / 10 mm", 1.1, { bohrung: 9 }], ["10 / 14 mm", 1.35, { bohrung: 12 }]]], ["Klemmung", [["Klemmnabe", 1], ["Gewindestift", .85]]]],
      daten: [["Außendurchmesser", "25 mm"], ["Länge", "28,6 mm"], ["Max. Drehmoment", "2 Nm"], ["Winkelversatz", "≤ 3°"]] },
    { id: "spindel", name: "Trapezgewindespindel Tr12×3", kat: "Lineartechnik", bilder: ["spindel"], preis: 21, modell: "spindel",
      text: "Gerollte Trapezgewindespindel, eingängig rechts. Auf Wunsch mit bearbeiteten Enden nach Zeichnung – einfach „Abwandeln“.",
      varianten: [["Länge", [["300 mm", 1, { laenge: 300 }], ["500 mm", 1.5, { laenge: 500 }], ["1.000 mm", 2.6, { laenge: 1000 }]]], ["Werkstoff", [["C15 Stahl", 1], ["Edelstahl 1.4305", 1.8]]]],
      daten: [["Gewinde", "Tr12 × 3, rechts"], ["Steigungsfehler", "± 0,05 mm / 300 mm"], ["Geradheit", "≤ 0,3 mm / m"]] },
  ];
  const STAFFEL_LAGER = [[1, 1], [10, .88], [50, .78], [100, .7]];
  const lagerBestand = id => ({ stirnrad: 412, zahnstange: 38, rillenlager: 5120, riemenscheibe: 860, kupplung: 236, spindel: 74 }[id] || 100);
  const versandHeute = () => new Date().getHours() < 14;
  const katalogPreis = (p, wahl, menge = 1) => p.preis * p.varianten.reduce((f, [, opts], i) => f * opts[wahl[i] || 0][1], 1) * STAFFEL_LAGER.reduce((f, [ab, x]) => menge >= ab ? x : f, 1);
  const katalogParam = (p, wahl) => p.varianten.reduce((o, [, opts], i) => ({ ...o, ...(opts[wahl[i] || 0][2] || {}) }), {});
  const finde = nr => NORMTEILE.find(t => t.nr.toLowerCase() === nr.toLowerCase());

  /* =================== Bestellliste =================== */
  const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let liste = lies("fertigung-liste", []);
  const speichern = (neu) => { schreib("fertigung-liste", liste); const z = $("[data-korb-zahl]"); z.textContent = liste.length; z.hidden = !liste.length; if (neu) { z.classList.remove("hupf"); void z.offsetWidth; z.classList.add("hupf"); } };
  const netto = () => liste.reduce((s, p) => s + p.gesamt, 0);
  const meldung = $("#meldung");
  const melden = t => { meldung.innerHTML = t; meldung.hidden = false; clearTimeout(melden.t); melden.t = setTimeout(() => { meldung.hidden = true; }, 3200); };

  /* =================== Ansichten =================== */
  const ansicht = $("#ansicht");
  let vorschau = null;
  let SEITE = "start", viewer = null, teile = [], aktivTeil = 0, cfg = { verf: "sls", mat: "pa12", oberflaeche: "standard", tol: "standard", menge: 10, express: false };
  const neuesTeil = (name, datei, f, extra = {}) => ({ name, datei, f, info: vermesse(f), ...extra });
  const ladeBeispiel = k => { const b = BEISPIELE[k]; return neuesTeil(b.name, b.datei, new Float32Array(b.baue()), k === "gehaeuse" ? { wand: 2.4, hinterschnitt: true } : k === "halterung" ? { wand: 6 } : { wand: 5 }); };
  const ablageHTML = (gross) => `<label class="${gross ? "ablage" : "teile__neu"}" data-ablage>${gross ? '<canvas class="ablage__vorschau" data-vorschau aria-hidden="true"></canvas><i class="ablage__ecke"></i><i class="ablage__ecke"></i><i class="ablage__ecke"></i><i class="ablage__ecke"></i><svg viewBox="0 0 64 64"><path d="M10 22 32 11l22 11v22L32 55 10 44z"/><path d="M10 22l22 11 22-11M32 33v22"/><path d="M32 4v16M25 11l7-7 7 7"/></svg><b>CAD-Datei hierher ziehen</b><p>STL bis 50 MB · STEP im echten Portal · Ihre Daten bleiben vertraulich</p>' : "<span>＋ Weiteres Teil</span><small>STL hochladen</small>"}<input type="file" accept=".stl,.step,.stp" data-datei aria-label="CAD-Datei auswählen"></label>`;
  const KAT_WAHL = {};
  const wahlFuer = p => KAT_WAHL[p.id] || (KAT_WAHL[p.id] = p.varianten.map((v, i) => p.id === "stirnrad" && i === 1 ? 1 : i === 0 && p.varianten[0][1].length > 2 ? 1 : 0));
  const artikelNr = (p, wahl) => "RF-" + p.id.slice(0, 4).toUpperCase() + "-" + p.varianten.map(([, o], i) => o[wahl[i] || 0][0].split(/[ ·/]/)[0].replace(/[^\w,]/g, "")).join("-");
  const produktKarte = p => { const wahl = wahlFuer(p); return `<a class="produkt rein" href="#/teil/${p.id}"><div class="produkt__bild">${p.marke ? `<span class="produkt__marke">${p.marke}</span>` : ""}<img src="bilder/${p.bilder[0]}.webp" alt="${esc(p.name)}" loading="lazy"></div>
      <div class="produkt__text"><span class="label">${p.kat}</span><h3>${esc(p.name)}</h3><p class="mono">${p.daten.slice(0, 2).map(d => d[1]).join(" · ")}</p>
      <div class="produkt__fuss"><span><small>ab</small> <b class="mono">${euro(Math.min(...p.varianten[0][1].map((_, k) => katalogPreis(p, wahl.map((w, i) => i ? w : k)))))}</b></span><span class="bestand">${versandHeute() ? "Versand heute" : "ab Lager"}</span></div></div></a>`; };
  const ANSICHTEN = {
    start() {
      document.title = "Zahnräder, Lager & Antriebsteile ab Lager – Sonderteile per CAD-Upload | Muster-Fertigung Reeder";
      const KATS = [["Zahnräder", "zahnrad"], ["Kugellager", "lager2"], ["Antrieb", "riemen"], ["Lineartechnik", "spindel"]];
      return `<section class="held raster-grund"><div class="held__text"><span class="label">Antriebstechnik &amp; Fertigung</span><h1>Ab Lager. <span>Oder nach Ihrer Zeichnung.</span></h1><p>Zahnräder, Lager und Antriebsteile versandfertig ab Lager – und alles, was es nicht von der Stange gibt, fertigen wir aus Ihrer CAD-Datei. Ein Portal, eine Rechnung.</p>
          <div class="wege"><a class="weg" href="#/katalog"><span class="schritt__nr">A / AB LAGER</span><b>Katalog öffnen</b><small>${KATALOG.length} Produktfamilien · Versand ${versandHeute() ? "heute" : "morgen"}</small></a><a class="weg weg--signal" href="#/angebot"><span class="schritt__nr">B / NACH ZEICHNUNG</span><b>CAD hochladen</b><small>Sofortpreis in 8 Sekunden</small></a></div>
          <div class="held__pills"><span>FDM</span><span>SLS</span><span>SLA</span><span>CNC 3/5-Achs</span><span>± 0,05 mm</span><span>Kauf auf Rechnung</span></div></div>
        <div>${ablageHTML(true)}<div class="beispiele"><span class="label" style="width:100%;justify-content:center">Oder Beispielteil ansehen</span>${["halterung", "gehaeuse", "zahnrad"].map(k => `<button type="button" data-beispiel="${k}">◇ ${BEISPIELE[k].name}</button>`).join("")}</div></div></section>
        <section class="kennzahlen"><div><b>8<span> s</span></b><small>bis zum Angebot</small></div><div><b>1<span>–10.000</span></b><small>Stück pro Auftrag</small></div><div><b>± 0,05<span> mm</span></b><small>Toleranz beim Fräsen</small></div><div><b>3<span> Tage</span></b><small>Lieferzeit ab Freigabe</small></div></section>
        <section class="abschnitt kat-abschnitt"><div class="kopfzeile"><div><span class="label">A · Ab Lager</span><h2>Fertige Teile. Versand ${versandHeute() ? "heute" : "morgen"}.</h2></div><a class="knopf knopf--rand" href="#/katalog">Ganzer Katalog</a></div>
          <div class="kategorien">${KATS.map(([k, b]) => `<a class="kategorie rein" href="#/katalog/${k}"><img src="bilder/${b}.webp" alt="" loading="lazy"><span><b>${k}</b><small>${KATALOG.filter(p => p.kat === k).length} Produktfamilien</small></span></a>`).join("")}</div>
          <div class="produkte" style="margin-top:14px">${KATALOG.slice(0, 4).map(produktKarte).join("")}</div></section>
        <section class="abschnitt" style="padding-top:0"><div class="kopfzeile"><div><span class="label">B · Nach Zeichnung</span><h2>Sonderteil in drei Schritten.</h2></div><p>Kein Warten auf Rückruf: Preis, Lieferdatum und Fertigbarkeit sehen Sie sofort.</p></div>
          <div class="schritte"><div class="schritt rein"><span class="schritt__nr">01 / UPLOAD</span><h3>Datei hochladen</h3><p>STL oder STEP – das Teil erscheint sofort als 3D-Modell mit Maßen und Volumen.</p></div><div class="schritt rein"><span class="schritt__nr">02 / KONFIGURIEREN</span><h3>Verfahren und Material wählen</h3><p>Preis, Staffel und Lieferdatum rechnen sich live. Die Fertigbarkeit wird automatisch geprüft.</p></div><div class="schritt rein"><span class="schritt__nr">03 / BESTELLEN</span><h3>Auf Rechnung bestellen</h3><p>Mit Ihrer Bestellnummer, auf Wunsch mit NDA. Das Angebot gibt es als PDF für Ihren Einkauf.</p></div></div></section>
        <section class="abschnitt verfahren-abschnitt" style="padding-top:0"><div class="kopfzeile"><div><span class="label">Verfahren</span><h2>Vier Verfahren. Ein Ansprechpartner.</h2></div><a class="knopf knopf--rand" href="#/verfahren">Alle Materialien</a></div>
          <div class="verfahren">${Object.values(VERFAHREN).map(v => `<article class="verf rein"><div class="verf__kopf"><span>${v.kurz}</span><span>ab ${v.tage} Tagen</span></div><h3>${v.name}</h3><p>${v.text}</p><table class="daten"><tr><th>Bauraum</th><td>${v.raum.join("×")}</td></tr><tr><th>Toleranz</th><td>${v.tol}</td></tr><tr><th>Wand min.</th><td>${zahl(v.wand)} mm</td></tr></table></article>`).join("")}</div></section>
        <section class="abschnitt vertrauen-abschnitt" style="padding-top:0"><div class="vertrauen">
          <div class="rein"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><div><b>Vertraulich</b><p>Daten verschlüsselt übertragen, Server in Deutschland, NDA mit einem Haken.</p></div></div>
          <div class="rein"><svg viewBox="0 0 24 24"><path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h4"/></svg><div><b>Für Ihren Einkauf</b><p>Angebot als PDF, Bestellnummer, Kauf auf Rechnung mit 30 Tagen Ziel.</p></div></div>
          <div class="rein"><svg viewBox="0 0 24 24"><path d="M12 3l8 4v6c0 4-3.5 7-8 8-4.5-1-8-4-8-8V7z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg><div><b>Geprüfte Qualität</b><p>Erstmusterprüfbericht auf Wunsch, Messprotokoll bei CNC-Teilen.</p></div></div></div></section>
        <section class="band"><div><h2>Ihr Teil. Ihr Preis. Jetzt.</h2><p>Kein Konto nötig, um ein Angebot zu sehen.</p></div><a class="knopf" href="#/angebot">Sofortangebot starten</a></section>`;
    },
    angebot() {
      document.title = "Sofortangebot – Muster-Fertigung Reeder";
      if (!teile.length) teile = [ladeBeispiel("halterung")];
      return `<section class="platz"><aside class="teile"><h2>Teile</h2><div data-teilliste></div>${ablageHTML(false)}<p class="teile__hinweis">Tipp: Mehrere Teile in einem Auftrag sparen Rüstkosten.</p></aside>
        <div class="buehne"><canvas data-canvas aria-label="3D-Ansicht des Bauteils – mit der Maus drehen, mit dem Mausrad zoomen" role="img"></canvas>
          <div class="buehne__oben"><div class="buehne__name" data-teilname></div><div class="ansichten"><button type="button" data-modus="voll" class="ist-an">Volumen</button><button type="button" data-modus="kanten">Kanten</button><button type="button" data-modus="draht">Draht</button><button type="button" data-blick="iso">Iso</button><button type="button" data-blick="oben">Oben</button></div></div>
          <div class="messwerte" data-messwerte></div></div>
        <aside class="konfig" data-konfig></aside></section>`;
    },
    katalog(kat) {
      const kats = [...new Set(KATALOG.map(p => p.kat))], aktiv = kats.includes(kat) ? kat : null;
      document.title = `${aktiv || "Katalog"} – Muster-Fertigung Reeder`;
      const liste = KATALOG.filter(p => !aktiv || p.kat === aktiv);
      return `<section class="katalog-kopf raster-grund"><span class="label">Katalog · ab Lager</span><h1>${aktiv || "Antriebstechnik ab Lager"}</h1><p>Versandfertig ${versandHeute() ? "heute bei Bestellung bis 14 Uhr" : "morgen früh"} · Staffelpreise ab 10 Stück · jedes Teil auch als Sonderanfertigung abwandelbar.</p>
          <div class="reiter" style="margin-top:20px"><a href="#/katalog" class="${aktiv ? "" : "ist-an"}">Alle</a>${kats.map(k => `<a href="#/katalog/${k}" class="${k === aktiv ? "ist-an" : ""}">${k}</a>`).join("")}</div></section>
        <section class="abschnitt" style="padding-top:28px"><div class="produkte">${liste.map(produktKarte).join("")}</div>
          <div class="abwandeln-band rein"><div><span class="label">Nicht das Richtige dabei?</span><h2>Jedes Teil lässt sich abwandeln.</h2><p>Andere Bohrung, mehr Zähne, eigener Werkstoff: Öffnen Sie ein Produkt und klicken Sie „Abwandeln“ – oder laden Sie Ihre eigene Zeichnung hoch.</p></div><a class="knopf" href="#/angebot">CAD hochladen</a></div></section>`;
    },
    teil(id) {
      const p = KATALOG.find(x => x.id === id); if (!p) return ANSICHTEN.katalog();
      document.title = `${p.name} – Muster-Fertigung Reeder`;
      const wahl = wahlFuer(p), preis = katalogPreis(p, wahl), bestand = lagerBestand(p.id);
      return `<p class="pfad"><a href="#/katalog">Katalog</a> / <a href="#/katalog/${p.kat}">${p.kat}</a> / ${esc(p.name)}</p>
        <section class="pdetail"><div class="pdetail__medien"><div class="medien-reiter" role="tablist"><button type="button" role="tab" aria-selected="true" data-medien="foto">Foto</button><button type="button" role="tab" aria-selected="false" data-medien="3d">In 3D ansehen</button></div>
            <div class="medien" data-medien-feld><img src="bilder/${p.bilder[0]}.webp" alt="${esc(p.name)}" data-foto><canvas data-teil3d hidden aria-label="3D-Ansicht ${esc(p.name)}"></canvas></div>
            ${p.bilder.length > 1 ? `<div class="medien-klein">${p.bilder.map((b, i) => `<button type="button" data-fotowahl="${b}" class="${i ? "" : "ist-an"}"><img src="bilder/${b}.webp" alt=""></button>`).join("")}</div>` : ""}</div>
          <div class="pdetail__kauf"><span class="label">${p.kat}${p.marke ? " · " + p.marke : ""}</span><h1>${esc(p.name)}</h1><p class="pdetail__text">${esc(p.text)}</p>
            ${p.varianten.map(([name, opts], i) => `<div class="feldgruppe"><span>${name}</span><div class="optionen">${opts.map(([t], k) => `<button type="button" data-variante="${i}" data-wert="${k}" class="${(wahl[i] || 0) === k ? "ist-an" : ""}">${t}</button>`).join("")}</div></div>`).join("")}
            <div class="pdetail__preis"><div><b class="mono" data-kpreis>${euro(preis)}</b><small>netto je Stück · <span data-kart>${artikelNr(p, wahl)}</span></small></div><span class="bestand${bestand < 100 ? " bestand--knapp" : ""}">${bestand.toLocaleString("de-DE")} Stück ab Lager · Versand ${versandHeute() ? "heute" : "morgen"}</span></div>
            <table class="staffel"><thead><tr><th>ab Stück</th>${STAFFEL_LAGER.map(([ab]) => `<th>${ab}</th>`).join("")}</tr></thead><tbody><tr><td>je Stück</td>${STAFFEL_LAGER.map(([ab]) => `<td data-kstaffel="${ab}">${euro(katalogPreis(p, wahl, ab))}</td>`).join("")}</tr></tbody></table>
            <div class="pdetail__knoepfe"><input type="number" min="1" value="1" class="mono" data-kmenge aria-label="Stückzahl"><button type="button" class="knopf" data-kkauf="${p.id}">In die Bestellliste</button></div>
            <div class="pdetail__extra"><button type="button" class="knopf knopf--dunkel" data-abwandeln="${p.id}">⟲ Abwandeln: als Sonderanfertigung</button><button type="button" class="knopf knopf--rand" data-pdf>CAD laden (STEP)</button></div>
            <table class="daten">${p.daten.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join("")}</table></div></section>
        <section class="abschnitt" style="padding-top:0"><div class="kopfzeile"><div><span class="label">Passt dazu</span><h2>Aus derselben Baugruppe.</h2></div></div><div class="produkte">${KATALOG.filter(x => x.id !== p.id).slice(0, 4).map(produktKarte).join("")}</div></section>`;
    },
    verfahren() {
      document.title = "Verfahren & Materialien – Muster-Fertigung Reeder";
      return `<section class="abschnitt"><div class="kopfzeile"><div><span class="label">Verfahren &amp; Material</span><h2>Was wir fertigen.</h2></div><a class="knopf" href="#/angebot">Sofortangebot</a></div>
        ${Object.entries(VERFAHREN).map(([k, v]) => `<div class="mat-gruppe rein"><div class="mat-kopf"><h3>${v.name}</h3><span>Bauraum ${v.raum.join(" × ")} mm</span><span>Toleranz ${v.tol}</span><span>ab ${v.tage} Tagen</span></div><div class="tabelle-huelle"><table class="tabelle mat-tabelle"><colgroup><col class="sp-farbe"><col class="sp-name"><col class="sp-wert"><col class="sp-wert"><col class="sp-wert"><col class="sp-preis"></colgroup><thead><tr><th></th><th>Material</th><th>Dichte</th><th>Zugfestigkeit</th><th>Temperatur</th><th style="text-align:right">Material ab</th></tr></thead><tbody>
          ${v.mat.map(mk => { const m = MATERIAL[mk]; return `<tr><td><i style="display:block;width:16px;height:16px;border-radius:3px;background:rgb(${m.farbe})"></i></td><td><b>${m.name}</b></td><td class="mono" data-l="Dichte">${zahl(m.dichte, 2)} g/cm³</td><td class="mono" data-l="Zugfestigkeit">${m.zug}</td><td class="mono" data-l="Temperatur">${m.temp}</td><td class="mono mat-preis" data-l="Material ab" style="text-align:right">${euro(m.preis)}/cm³</td></tr>`; }).join("")}</tbody></table></div></div>`).join("")}</section>`;
    },
    normteile() {
      document.title = "Normteile – Muster-Fertigung Reeder";
      const kats = ["Alle", ...new Set(NORMTEILE.map(t => t.kat))];
      return `<section class="katalog"><div class="katalog__kopf"><span class="label">Normteile ab Lager</span><h1>Schrauben, Einsätze, Lager.</h1><p>Was Sie zu Ihren Bauteilen brauchen – mit Ihren Kundenpreisen, versandfertig am selben Tag. Bestellen Sie per Artikelnummer oder direkt aus der Liste.</p></div>
        <div><div class="reiter" data-kats>${kats.map((k, i) => `<button type="button" data-kat="${k}" class="${i ? "" : "ist-an"}">${k}</button>`).join("")}</div>
          <div class="tabelle-huelle"><table class="tabelle"><thead><tr><th>Artikel-Nr.</th><th>Bezeichnung</th><th>Norm</th><th>Abmessung</th><th>Werkstoff</th><th>VE</th><th style="text-align:right">Preis / VE</th><th>Lager</th><th style="text-align:right">Menge (VE)</th></tr></thead><tbody>
          ${NORMTEILE.map(t => `<tr data-zeile="${t.kat}"><td class="mono">${t.nr}</td><td>${t.name}</td><td class="mono">${t.norm}</td><td class="mono">${t.mass}</td><td>${t.mat}</td><td class="mono">${t.ve}</td><td class="mono" style="text-align:right">${euro(t.preis)}</td><td><span class="bestand${t.bestand < 100 ? " bestand--knapp" : ""}">${t.bestand < 100 ? "knapp" : t.bestand.toLocaleString("de-DE")}</span></td><td><div class="mini"><input type="number" min="1" value="1" aria-label="Menge ${t.nr}"><button type="button" data-norm="${t.nr}">Hinzu</button></div></td></tr>`).join("")}</tbody></table></div></div>
        <aside class="schnell"><h2>Schnellbestellung</h2><p>Eine Zeile pro Artikel: <span class="mono">Artikelnummer; Menge</span> – z. B. aus Ihrer Stückliste kopiert.</p><textarea data-schnell spellcheck="false">RF-912-M4x16; 2\nRF-GE-M4x8; 1\nRF-608-2RS; 3</textarea><button type="button" class="knopf knopf--dunkel" data-schnell-los>Alle in die Liste</button><div class="schnell__ergebnis" data-schnell-ergebnis></div></aside></section>`;
    },
    warenkorb() {
      document.title = "Bestellliste – Muster-Fertigung Reeder";
      if (!liste.length) return `<section class="danke raster-grund"><span class="label">Bestellliste</span><h1>Noch keine Positionen.</h1><p>Laden Sie ein Teil hoch oder wählen Sie Normteile aus dem Katalog.</p><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><a class="knopf" href="#/angebot">Sofortangebot</a><a class="knopf knopf--rand" href="#/normteile">Normteile</a></div></section>`;
      const n = netto();
      return `<section class="liste"><span class="label">Bestellliste</span><h1>${liste.length} Position${liste.length > 1 ? "en" : ""}</h1>
        <div class="tabelle-huelle"><table class="tabelle positionen"><thead><tr><th>Pos.</th><th>Teil / Artikel</th><th>Spezifikation</th><th>Menge</th><th>Stückpreis</th><th>Summe</th><th></th></tr></thead><tbody>
        ${liste.map((p, i) => `<tr><td class="mono">${String(i + 1).padStart(2, "0")}</td><td><b>${esc(p.name)}</b><div class="spez">${esc(p.nr)}</div></td><td class="spez">${esc(p.spez)}</td><td class="mono">${p.menge.toLocaleString("de-DE")}</td><td class="mono">${euro(p.gesamt / p.menge)}</td><td class="mono"><b>${euro(p.gesamt)}</b></td><td><button type="button" class="entf" data-entf="${i}" aria-label="Position ${i + 1} entfernen">×</button></td></tr>`).join("")}</tbody></table></div>
        <div class="summen"><div><span>Summe netto</span><span class="mono">${euro(n)}</span></div><div><span>zzgl. 19 % USt.</span><span class="mono">${euro(n * .19)}</span></div><div class="summen__gesamt"><span>Gesamt brutto</span><span class="mono">${euro(n * 1.19)}</span></div></div>
        <div class="liste__knoepfe"><button type="button" class="knopf knopf--rand" data-pdf>Angebot als PDF</button><a class="knopf" href="#/kasse">Bestellen</a></div></section>`;
    },
    kasse() {
      document.title = "Bestellung – Muster-Fertigung Reeder";
      if (!liste.length) return ANSICHTEN.warenkorb();
      const n = netto();
      return `<section class="kasse"><div><span class="label">Bestellung</span><h1>Bestellen auf Rechnung</h1></div>
        <form data-kasse><div class="block"><h2>Firma</h2><div class="felder"><label class="feld">Firmenname<input name="firma" autocomplete="organization" required></label><label class="feld">USt-IdNr. <small>(für Rechnungen ins EU-Ausland)</small><input name="ust" placeholder="DE123456789"></label></div>
            <div class="felder"><label class="feld">Ansprechpartner<input name="name" autocomplete="name" required></label><label class="feld">E-Mail<input type="email" name="mail" autocomplete="email" required></label></div>
            <label class="feld">Ihre Bestellnummer <small>(erscheint auf Lieferschein und Rechnung)</small><input name="bestellnr" placeholder="z. B. PO-2026-0417"></label></div>
          <div class="block"><h2>Zahlung &amp; Vertraulichkeit</h2><label class="feld">Zahlungsart<select name="zahl"><option>Rechnung · 30 Tage netto</option><option>Rechnung · 2 % Skonto bei 10 Tagen</option><option>Vorkasse</option><option>Kreditkarte</option></select></label>
            <label class="haken"><input type="checkbox" name="nda"> Vertraulichkeitsvereinbarung (NDA) für diesen Auftrag</label><label class="haken"><input type="checkbox" name="ez"> Erstmusterprüfbericht mitliefern (+ 45 €)</label>
            <button class="knopf" type="submit">Verbindlich bestellen · ${euro(n * 1.19)}</button><p style="font-size:13px;color:var(--grau)">Beispiel-Portal: Es wird nichts gefertigt und keine Rechnung erstellt.</p></div></form>
        <aside class="beleg"><h2>Zusammenfassung</h2>${liste.map(p => `<div class="beleg__zeile"><span>${p.menge.toLocaleString("de-DE")} × ${esc(p.name)}</span><span>${euro(p.gesamt)}</span></div>`).join("")}<div class="beleg__zeile"><span>Netto</span><span>${euro(n)}</span></div><div class="beleg__zeile"><span>USt. 19 %</span><span>${euro(n * .19)}</span></div><div class="beleg__zeile beleg__zeile--gesamt"><span>Gesamt</span><span>${euro(n * 1.19)}</span></div></aside></section>`;
    },
    danke() { document.title = "Auftrag eingegangen – Muster-Fertigung Reeder"; return `<section class="danke raster-grund"><span class="label">Auftrag eingegangen</span><h1>Danke. Wir legen los.</h1><div class="danke__nr">Auftrag RF-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}</div><p>In einem echten Portal kämen jetzt Auftragsbestätigung, Fertigungsstatus und Sendungsverfolgung. Hier ist es nur ein Beispiel – es wurde nichts bestellt.</p><a class="knopf knopf--rand" href="#/">Zur Startseite</a></section>`; },
  };

  /* =================== Arbeitsplatz „Sofortangebot“ =================== */
  const konfigHTML = () => {
    const teil = teile[aktivTeil], v = VERFAHREN[cfg.verf], m = MATERIAL[cfg.mat], p = berechne(teil, cfg), dfm = pruefe(teil, cfg), fehler = dfm.some(d => d[0] === "fehler");
    return `<div class="feldgruppe"><h2>Verfahren</h2><div class="segmente">${Object.entries(VERFAHREN).map(([k, x]) => `<label><input type="radio" name="verf" value="${k}" ${k === cfg.verf ? "checked" : ""}><span>${x.kurz === "CNC" ? "CNC-Fräsen" : x.kurz}<small>${x.tol} · ab ${x.tage} T.</small></span></label>`).join("")}</div></div>
      <div class="feldgruppe"><label for="mat">Material</label><select id="mat" class="auswahl" name="mat">${v.mat.map(k => `<option value="${k}" ${k === cfg.mat ? "selected" : ""}>${MATERIAL[k].name}</option>`).join("")}</select>
        <div class="eigenschaften"><div><small>Zug</small><b>${m.zug}</b></div><div><small>Temp.</small><b>${m.temp}</b></div><div><small>Dichte</small><b>${zahl(m.dichte, 2)}</b></div></div></div>
      <div class="feldgruppe"><span>Oberfläche &amp; Toleranz</span><div class="segmente"><label><input type="radio" name="oberflaeche" value="standard" ${cfg.oberflaeche === "standard" ? "checked" : ""}><span>Standard<small>wie gefertigt</small></span></label><label><input type="radio" name="oberflaeche" value="fein" ${cfg.oberflaeche === "fein" ? "checked" : ""}><span>Feingestrahlt<small>+ 25 %</small></span></label><label><input type="radio" name="tol" value="standard" ${cfg.tol === "standard" ? "checked" : ""}><span>Toleranz Standard<small>${v.tol}</small></span></label><label><input type="radio" name="tol" value="fein" ${cfg.tol === "fein" ? "checked" : ""}><span>Toleranz fein<small>+ 35 %</small></span></label></div></div>
      <div class="feldgruppe"><label for="menge">Stückzahl</label><div class="stueck"><input id="menge" type="number" min="1" max="10000" value="${cfg.menge}" name="menge" inputmode="numeric"></div>
        <table class="staffel"><thead><tr><th>Menge</th><th>Stück</th><th>Gesamt</th></tr></thead><tbody>${STAFFEL.map(([ab]) => { const q = berechne(teil, { ...cfg, menge: ab }); return `<tr data-staffel="${ab}" class="${cfg.menge === ab ? "ist-an" : ""}"><td>${ab.toLocaleString("de-DE")}</td><td>${euro(q.stueck)}</td><td>${euro(q.gesamt)}</td></tr>`; }).join("")}</tbody></table></div>
      <div class="feldgruppe"><span>Lieferung</span><div class="segmente"><label><input type="radio" name="express" value="0" ${cfg.express ? "" : "checked"}><span>Standard<small>${datumIn(berechne(teil, { ...cfg, express: false }).tage)}</small></span></label><label><input type="radio" name="express" value="1" ${cfg.express ? "checked" : ""}><span>Express<small>${datumIn(berechne(teil, { ...cfg, express: true }).tage)} · + 45 %</small></span></label></div></div>
      <div class="dfm"><h2>Fertigbarkeit</h2>${dfm.map(([k, t]) => `<p class="${k}">${k === "ok" ? "✓" : k === "warn" ? "!" : "×"} ${t}</p>`).join("")}</div>
      <div class="preisbox"><div class="preisbox__zeile"><span>Stückpreis</span><span class="mono">${euro(p.stueck)}</span></div><div class="preisbox__zeile"><span>inkl. Rüstkosten</span><span class="mono">${euro(p.ruest)}</span></div><div class="preisbox__zeile"><span>Lieferung bis</span><span class="mono">${datumIn(p.tage)}</span></div>
        <div class="preisbox__gross"><span>Gesamt netto · ${cfg.menge.toLocaleString("de-DE")} Stück</span><b class="mono" data-gesamt>${euro(p.gesamt)}</b></div>
        <div class="preisbox__knoepfe"><button type="button" class="knopf" data-in-liste ${fehler ? "disabled" : ""}>In die Bestellliste</button><button type="button" class="knopf knopf--rand" data-pdf title="Angebot als PDF">PDF</button></div></div>`;
  };
  const platzAufbauen = () => {
    viewer?.stopp(); viewer = ansicht3d($("[data-canvas]"));
    const zeichneTeile = () => { $("[data-teilliste]").innerHTML = teile.map((t, i) => `<button type="button" class="teil${i === aktivTeil ? " ist-an" : ""}" data-teil="${i}"><b>${esc(t.name)}</b><span>${t.info.mass.map(x => zahl(x, 0)).join("×")} mm · ${zahl(t.info.vol)} cm³</span></button>`).join(""); };
    const zeigeTeil = () => {
      const t = teile[aktivTeil]; if (!MATERIAL[cfg.mat] || !VERFAHREN[cfg.verf].mat.includes(cfg.mat)) cfg.mat = VERFAHREN[cfg.verf].mat[0];
      viewer.setze(t.f, t.info); viewer.farbe(MATERIAL[cfg.mat].farbe);
      $("[data-teilname]").innerHTML = `${esc(t.datei)}<small>${t.info.dreiecke.toLocaleString("de-DE")} Dreiecke</small>`;
      $("[data-messwerte]").innerHTML = `<div><small>Abmessung</small><b>${t.info.mass.map(x => zahl(x)).join(" × ")} mm</b></div><div><small>Volumen</small><b>${zahl(t.info.vol, 2)} cm³</b></div><div><small>Oberfläche</small><b>${zahl(t.info.flaeche)} cm²</b></div><div><small>Gewicht (${MATERIAL[cfg.mat].name.split(" ")[0]})</small><b>${zahl(t.info.vol * MATERIAL[cfg.mat].dichte)} g</b></div>`;
      zeichneTeile(); konfigNeu();
    };
    const konfigNeu = (blink) => { $("[data-konfig]").innerHTML = konfigHTML(); if (blink) { const g = $("[data-gesamt]"); g.classList.add("neu"); setTimeout(() => g.classList.remove("neu"), 500); } };
    platzAufbauen.zeigeTeil = zeigeTeil; platzAufbauen.konfigNeu = konfigNeu;
    zeigeTeil();
  };

  /* =================== Seitenwechsel =================== */
  const zeigen = () => {
    const teile2 = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/"), teil = teile2[0];
    const name = ANSICHTEN[teil] ? teil : "start";
    if (SEITE === "angebot" && name !== "angebot") { viewer?.stopp(); viewer = null; }
    teilViewer?.stopp(); teilViewer = null;
    SEITE = name; document.body.classList.toggle("am-platz", name === "angebot");
    ansicht.innerHTML = ANSICHTEN[name](teile2[1]);
    $$(".tk__nav a").forEach(a => a.classList.toggle("ist-an", a.getAttribute("href") === "#/" + (name === "teil" ? "katalog" : name)));
    $$(".reiter a").forEach(a => a.classList.toggle("ist-an", decodeURIComponent(a.getAttribute("href")) === decodeURIComponent(location.hash) || (a.getAttribute("href") === "#/katalog" && decodeURIComponent(location.hash) === "#/katalog")));
    scrollTo({ top: 0, behavior: "instant" });
    if (name === "angebot") platzAufbauen();
    // Startseite: ein Bauteil dreht sich leise im Upload-Feld – Vorgeschmack auf die 3D-Ansicht
    vorschau?.stopp(); vorschau = null;
    const vc = $("[data-vorschau]"); if (vc) { vorschau = ansicht3d(vc, { leer: true, ohneMasse: true, still: true }); const t = ladeBeispiel("zahnrad"); vorschau.setze(t.f, t.info); vorschau.farbe([255, 120, 70]); }
    einblenden(); erklaert.setze(name);
  };
  addEventListener("hashchange", zeigen);

  /* =================== Dateien annehmen (Ziehen oder Auswählen) =================== */
  const nimmDatei = async datei => {
    if (!datei) return;
    if (/\.(step|stp)$/i.test(datei.name)) return melden("STEP-Dateien wandelt das echte Portal auf dem Server um – in dieser Demo bitte eine STL-Datei verwenden.");
    if (datei.size > 50 * 1024 * 1024) return melden("Die Datei ist größer als 50 MB.");
    try {
      const f = liesSTL(await datei.arrayBuffer());
      if (f.length / 9 > 400000) return melden("Das Modell hat sehr viele Dreiecke – bitte vereinfacht exportieren (max. 400.000).");
      teile.push(neuesTeil(datei.name.replace(/\.stl$/i, ""), datei.name, f)); aktivTeil = teile.length - 1;
      if (SEITE !== "angebot") location.hash = "#/angebot"; else platzAufbauen.zeigeTeil();
      melden(`${esc(datei.name)} geladen – ${(f.length / 9).toLocaleString("de-DE")} Dreiecke vermessen.`);
    } catch (e) { melden("Die Datei konnte nicht gelesen werden – bitte als STL (binär oder ASCII) exportieren."); }
  };
  ansicht.addEventListener("change", e => {
    if (e.target.matches("[data-datei]")) return nimmDatei(e.target.files[0]);
    if (SEITE !== "angebot" || !e.target.name) return;
    const n = e.target.name, w = e.target.value;
    if (n === "verf") { cfg.verf = w; cfg.mat = VERFAHREN[w].mat[0]; viewer.farbe(MATERIAL[cfg.mat].farbe); platzAufbauen.zeigeTeil(); return; }
    if (n === "mat") { cfg.mat = w; viewer.farbe(MATERIAL[w].farbe); platzAufbauen.zeigeTeil(); return; }
    if (n === "menge") cfg.menge = Math.max(1, Math.min(10000, Math.round(+w) || 1));
    if (n === "oberflaeche" || n === "tol") cfg[n] = w;
    if (n === "express") cfg.express = w === "1";
    platzAufbauen.konfigNeu(true);
  });
  ["dragenter", "dragover"].forEach(t => ansicht.addEventListener(t, e => { const z = e.target.closest("[data-ablage]"); if (!z) return; e.preventDefault(); z.classList.add("ist-drueber"); }));
  ["dragleave", "drop"].forEach(t => ansicht.addEventListener(t, e => { const z = e.target.closest("[data-ablage]"); if (!z) return; e.preventDefault(); z.classList.remove("ist-drueber"); if (t === "drop") nimmDatei(e.dataTransfer.files[0]); }));

  ansicht.addEventListener("click", e => {
    const va = e.target.closest("[data-variante]"); if (va) { const p = KATALOG.find(x => location.hash.endsWith("/" + x.id)); const w = wahlFuer(p); w[+va.dataset.variante] = +va.dataset.wert;
      $$(`[data-variante="${va.dataset.variante}"]`).forEach(x => x.classList.toggle("ist-an", x === va)); katalogAktualisieren(p); return; }
    const me = e.target.closest("[data-medien]"); if (me) { const drei = me.dataset.medien === "3d"; $$("[data-medien]").forEach(x => x.setAttribute("aria-selected", x === me)); $("[data-foto]").hidden = drei; $("[data-teil3d]").hidden = !drei; if (drei) teil3dZeigen(); return; }
    const fw = e.target.closest("[data-fotowahl]"); if (fw) { $("[data-foto]").src = `bilder/${fw.dataset.fotowahl}.webp`; $$("[data-fotowahl]").forEach(x => x.classList.toggle("ist-an", x === fw)); $("[data-medien=foto]").click(); return; }
    const kk = e.target.closest("[data-kkauf]"); if (kk) { const p = KATALOG.find(x => x.id === kk.dataset.kkauf), w = wahlFuer(p), m = Math.max(1, +$("[data-kmenge]").value || 1);
      liste.push({ name: p.name, nr: artikelNr(p, w), menge: m, gesamt: katalogPreis(p, w, m) * m, spez: p.varianten.map(([n, o], i) => n + " " + o[w[i] || 0][0]).join(" · ") + " · ab Lager" }); speichern(true);
      melden(`${m} × ${esc(p.name)} in der Bestellliste – <a href="#/warenkorb" style="text-decoration:underline">ansehen</a>`); return; }
    const ab = e.target.closest("[data-abwandeln]"); if (ab) { const p = KATALOG.find(x => x.id === ab.dataset.abwandeln), w = wahlFuer(p), b = BEISPIELE[p.modell];
      teile = [neuesTeil(p.name + " (abgewandelt)", artikelNr(p, w).toLowerCase() + ".stl", new Float32Array(b.baue(katalogParam(p, w))), { wand: 3 })]; aktivTeil = 0; cfg.verf = p.id === "stirnrad" || p.id === "zahnstange" ? "cnc" : "sls"; cfg.mat = VERFAHREN[cfg.verf].mat[0];
      location.hash = "#/angebot"; setTimeout(() => melden("Katalogteil als Vorlage geladen – Verfahren, Material und Stückzahl frei wählbar."), 400); return; }
    const b = e.target.closest("[data-beispiel]"); if (b) { teile = [ladeBeispiel(b.dataset.beispiel)]; aktivTeil = 0; location.hash = "#/angebot"; return; }
    const t = e.target.closest("[data-teil]"); if (t) { aktivTeil = +t.dataset.teil; platzAufbauen.zeigeTeil(); return; }
    const mo = e.target.closest("[data-modus]"); if (mo) { viewer.modus(mo.dataset.modus); $$("[data-modus]").forEach(x => x.classList.toggle("ist-an", x === mo)); return; }
    const bl = e.target.closest("[data-blick]"); if (bl) { bl.dataset.blick === "oben" ? viewer.blick(0, 1.45) : viewer.blick(-.7, .5); return; }
    const st = e.target.closest("[data-staffel]"); if (st) { cfg.menge = +st.dataset.staffel; platzAufbauen.konfigNeu(true); return; }
    const il = e.target.closest("[data-in-liste]"); if (il) { const teil = teile[aktivTeil], p = berechne(teil, cfg);
      liste.push({ name: teil.name, nr: teil.datei, menge: cfg.menge, gesamt: p.gesamt, spez: `${VERFAHREN[cfg.verf].kurz} · ${MATERIAL[cfg.mat].name} · ${cfg.oberflaeche === "fein" ? "feingestrahlt" : "Standard"} · ${cfg.express ? "Express" : "Standard"} bis ${datumIn(p.tage)}` });
      speichern(true); melden(`${esc(teil.name)} · ${cfg.menge.toLocaleString("de-DE")} Stück in der Bestellliste – <a href="#/warenkorb" style="text-decoration:underline">ansehen</a>`); return; }
    if (e.target.closest("[data-pdf]")) return melden("Beispiel-Portal: Hier würde jetzt das Angebot als PDF für Ihren Einkauf erstellt.");
    const k = e.target.closest("[data-kat]"); if (k) { $$("[data-kat]").forEach(x => x.classList.toggle("ist-an", x === k)); $$("[data-zeile]").forEach(z => { z.hidden = k.dataset.kat !== "Alle" && z.dataset.zeile !== k.dataset.kat; }); return; }
    const nm = e.target.closest("[data-norm]"); if (nm) { const teil = finde(nm.dataset.norm), ve = Math.max(1, +nm.previousElementSibling.value || 1); normHinzu(teil, ve); melden(`${ve} VE ${teil.nr} in der Bestellliste`); return; }
    if (e.target.closest("[data-schnell-los]")) {
      const zeilen = $("[data-schnell]").value.split(/\n/).map(z => z.trim()).filter(Boolean), out = [];
      zeilen.forEach(z => { const [nr, m] = z.split(/[;,\t ]+/); const teil = finde(nr || ""); if (!teil) return out.push(`<span class="fehler">× ${esc(nr)} – unbekannte Artikelnummer</span>`); const ve = Math.max(1, parseInt(m) || 1); normHinzu(teil, ve); out.push(`<span class="ok">✓ ${teil.nr} · ${ve} VE</span>`); });
      $("[data-schnell-ergebnis]").innerHTML = out.join("<br>"); return;
    }
    const en = e.target.closest("[data-entf]"); if (en) { liste.splice(+en.dataset.entf, 1); speichern(); zeigen(); }
  });
  // Produktseite: Preis, Artikelnummer und Staffel nach Variantenwahl; 3D-Modell passend zur Variante
  let teilViewer = null;
  const teil3dZeigen = () => { const p = KATALOG.find(x => location.hash.endsWith("/" + x.id)); if (!p) return; const c = $("[data-teil3d]"); if (!teilViewer) teilViewer = ansicht3d(c);
    const f = new Float32Array(BEISPIELE[p.modell].baue(katalogParam(p, wahlFuer(p)))); teilViewer.setze(f, vermesse(f)); teilViewer.farbe(/POM|schwarz/.test(p.varianten.flatMap(([, o], i) => o[wahlFuer(p)[i] || 0][0]).join(" ")) ? [60, 62, 68] : /Messing/.test(p.varianten.flatMap(([, o], i) => o[wahlFuer(p)[i] || 0][0]).join(" ")) ? [200, 160, 70] : [168, 176, 186]); };
  const katalogAktualisieren = p => { const w = wahlFuer(p); $("[data-kpreis]").textContent = euro(katalogPreis(p, w)); $("[data-kart]").textContent = artikelNr(p, w);
    $$("[data-kstaffel]").forEach(td => { td.textContent = euro(katalogPreis(p, w, +td.dataset.kstaffel)); }); const g = $("[data-kpreis]"); g.classList.add("neu"); setTimeout(() => g.classList.remove("neu"), 400);
    if (!$("[data-teil3d]").hidden) teil3dZeigen(); };
  const normHinzu = (teil, ve) => { const v = liste.find(p => p.nr === teil.nr); if (v) { v.menge += ve * teil.ve; v.gesamt += ve * teil.preis; } else liste.push({ name: teil.name + " " + teil.mass, nr: teil.nr, menge: ve * teil.ve, gesamt: ve * teil.preis, spez: `${teil.norm} · ${teil.mat} · VE ${teil.ve}` }); speichern(true); };
  ansicht.addEventListener("submit", e => { e.preventDefault(); if (!e.target.matches("[data-kasse]")) return; if (!e.target.checkValidity()) return melden("Bitte Firmenname, Ansprechpartner und E-Mail ausfüllen."); liste = []; speichern(); location.hash = "#/danke"; });

  const einblenden = () => {
    if (!("IntersectionObserver" in window) || ruhig) return $$(".rein").forEach(el => el.classList.add("ist-da"));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("ist-da"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    $$(".rein").forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; io.observe(el); });
  };

  /* =================== „Reeder erklärt“ =================== */
  const TEXTE = {
    start: [{ sel: ".held", titel: "Zwei Wege, eine Botschaft", punkte: ["„Ab Lager. Oder nach Ihrer Zeichnung.“ – Shop und Web-App in einem Satz", "Katalog und Upload stehen gleichwertig nebeneinander"] },
      { sel: ".kat-abschnitt", titel: "Shop mit Produktshots", punkte: ["Kategorien mit Fotos, Bestseller mit Preis „ab“ und Versand heute"] },
      { sel: ".kennzahlen", titel: "Zahlen statt Adjektive", punkte: ["8 Sekunden, ± 0,05 mm, 3 Tage – Ingenieure vertrauen Messwerten"] },
      { sel: ".schritte", titel: "Ablauf ohne Rätsel", punkte: ["Drei Schritte zeigen: kein Telefonat, kein Warten"] },
      { sel: ".verfahren-abschnitt", titel: "Technische Daten auf den ersten Blick", punkte: ["Bauraum, Toleranz und Mindestwand für jedes Verfahren – wie im Datenblatt"] },
      { sel: ".vertrauen-abschnitt", titel: "Was der Einkauf braucht", punkte: ["NDA, Rechnung, PDF-Angebot, Prüfbericht – B2B-Hürden sind abgeräumt"] }],
    angebot: [{ sel: ".buehne", titel: "Das Teil sofort in 3D", punkte: ["Eigene 3D-Ansicht mit Maßlinien, Volumen und Gewicht – drehen, zoomen, Draht- und Kantenansicht", "Ihre STL-Datei wird direkt im Browser gelesen"] },
      { sel: ".konfig", titel: "Preis in Echtzeit", punkte: ["Verfahren, Material, Menge – Stückpreis, Staffel und Lieferdatum rechnen sich sofort", "Die Fertigbarkeit wird automatisch geprüft (Bauraum, Wandstärke)"] }],
    katalog: [{ sel: ".produkte", titel: "Fertige Teile, technisch beschrieben", punkte: ["Foto, Kerndaten in Monospace, Preis ab und Versandstatus auf jeder Karte"] }, { sel: ".abwandeln-band", titel: "Die Brücke zur Fertigung", punkte: ["Was es nicht ab Lager gibt, wird aus dem Katalogteil oder Ihrer Datei gefertigt"] }],
    teil: [{ sel: ".pdetail__kauf", titel: "Varianten wie im Fachhandel", punkte: ["Modul, Zähnezahl, Werkstoff – Preis, Artikelnummer und Staffel ändern sich sofort", "„In 3D ansehen“ zeigt genau die gewählte Variante"] }, { sel: "[data-abwandeln]", titel: "Shop trifft Web-App", punkte: ["„Abwandeln“ lädt das Katalogteil direkt in den CAD-Arbeitsplatz – als Vorlage für die Sonderanfertigung"] }],
    verfahren: [{ sel: ".tabelle-huelle", titel: "Datenblatt statt Werbetext", punkte: ["Dichte, Zugfestigkeit, Temperatur und Preis je cm³ – vergleichbar auf einen Blick"] }],
    normteile: [{ sel: ".tabelle-huelle", titel: "Großhandel, wie Profis bestellen", punkte: ["Artikelnummer, Norm, Werkstoff, Verpackungseinheit, Lagerbestand – in einer Tabelle"] }, { sel: ".schnell", titel: "Schnellbestellung", punkte: ["Stückliste einfügen, fertig – unbekannte Nummern werden sofort markiert"] }],
    warenkorb: [{ sel: ".positionen", titel: "Bestellliste wie ein Angebot", punkte: ["Positionen mit Spezifikation, netto und brutto – direkt als PDF für den Einkauf"] }],
    kasse: [{ sel: ".block", titel: "B2B-Kasse", punkte: ["USt-IdNr., eigene Bestellnummer, Rechnung mit Skonto, NDA per Haken"] }], danke: [],
  };
  const erklaert = (() => {
    const karte = document.createElement("aside"); karte.className = "erklaert"; karte.setAttribute("aria-live", "polite"); karte.setAttribute("aria-label", "Reeder erklärt");
    const an = document.createElement("button"); an.className = "erklaert-an"; an.type = "button"; an.innerHTML = '<span class="erklaert__marke">R</span> Erklärungen einblenden';
    document.body.append(karte, an);
    let liste2 = [], aus = false, aktiv = -1, start = true, tauschT = 0, hoeheT = 0;
    try { aus = sessionStorage.getItem("erklaert-aus-fertigung") === "1"; } catch {}
    const zeichnen = i => { const e = liste2[i]; karte.innerHTML = `<div class="erklaert__inhalt"><div class="erklaert__kopf"><span class="erklaert__marke">R</span>Reeder erklärt<span class="erklaert__nr">${i + 1} / ${liste2.length}</span><button type="button" class="erklaert__zu" aria-label="Erklärungen ausblenden">✕</button></div><h4>${e.titel}</h4><ul>${e.punkte.map(p => `<li>${p}</li>`).join("")}</ul><div class="erklaert__punkte" aria-hidden="true">${liste2.map((_, k) => `<i class="${k <= i ? "an" : ""}"></i>`).join("")}</div></div>`; };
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
      if (!liste2.length) return zeig(-1);
      if (start && scrollY <= 40) return zeig(-1);
      const linie = innerHeight * .55; let treffer = -1;
      liste2.forEach((e, k) => { const r = e.el.getBoundingClientRect(); if (r.top <= linie && r.bottom >= linie) treffer = k; });
      if (treffer < 0) { let best = 1e9; liste2.forEach((e, k) => { const r = e.el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - linie); if (d < best) { best = d; treffer = k; } }); }
      zeig(treffer);
    };
    let wartet = false;
    addEventListener("scroll", () => { if (wartet) return; wartet = true; requestAnimationFrame(() => { wartet = false; pruefen(); }); }, { passive: true });
    karte.addEventListener("click", e => { if (!e.target.closest(".erklaert__zu")) return; aus = true; try { sessionStorage.setItem("erklaert-aus-fertigung", "1"); } catch {} zeig(aktiv); });
    an.addEventListener("click", () => { aus = false; try { sessionStorage.removeItem("erklaert-aus-fertigung"); } catch {} aktiv = -1; pruefen(); });
    // Auf dem Arbeitsplatz wechselt die Erklärung beim Drehen (Bühne) bzw. Konfigurieren (rechte Spalte)
    ansicht.addEventListener("pointerdown", e => { if (SEITE !== "angebot" || aus) return; const i = liste2.findIndex(x => x.el.contains(e.target)); if (i >= 0) zeig(i); });
    return { setze(name) { liste2 = (TEXTE[name] || []).map(e => ({ ...e, el: $(e.sel, ansicht) })).filter(e => e.el); start = name === "start"; aktiv = -1; karte.classList.remove("ist-da"); setTimeout(pruefen, 300); } };
  })();

  const kopf = $("#kopf"), hoehe = () => document.documentElement.style.setProperty("--kh", kopf.offsetHeight + "px");
  if ("ResizeObserver" in window) new ResizeObserver(hoehe).observe(kopf); hoehe();
  speichern(); zeigen();
})();
