/* Die Seite: verbindet Scrollstand, Hand und Text mit dem Wasser. */
import { GEFUEHLE } from "./shader.js";
import { TAN, wasser } from "./wasser.js";
import { setze as schriftzug, worte } from "./worte.js";
import { HALTE, druck, klemme, licht, misch, regie, temperatur, weich } from "./regie.js";

const html = document.documentElement;
const $ = (q, w = document) => w.querySelector(q);
const $$ = (q, w = document) => [...w.querySelectorAll(q)];

/** Tiefe, in der ein Gefühl antwortet, je Zone aus data.js */
const ORT = { epi: 35, meso: 240, bathy: 2500, abysso: 5000, roots: 10935 };
const STANDZEIT = 40; // Uhrzeit der Standbilder

function start() {
  const canvas = $("#water");
  const schmal = Math.min(innerWidth, screen.width) < 760, W = JSON.parse($("#worte").textContent), rtl = html.dir === "rtl";
  const mit = (s, n) => s.replace("{n}", n);
  let gezeichnet = false;
  const see = wasser(canvas, { zeilen: schmal ? 144 : 256, strangZeilen: schmal ? 36 : 60, dprMax: schmal ? 2 : 1.75, bereit: (name) => { if (name === "baum") baumSeit = zeit; if (still) standbild(); } });
  const plan = regie(), feder = worte(see, { richtung: rtl ? -1 : 1, strom: see.strom });
  let zeit = 0, letzte = 0, raf = 0, baumSeit = Infinity;

  const z = {
    zeit: 0, camY: 1.7, tiefe: 0, fahrt: 0, weg: 0, wegZiel: 0, zug: 0, form: null, da: 0, m: new Float32Array(9), at: new Float32Array(3), rot: new Float32Array(9),
    flaeche: 1, strangWeg: 0, strangFahrt: 0, strangZone: 80, strangAt: new Float32Array(4), enden: new Float32Array(8), blaetter: new Float32Array(24).fill(-99), blatt: -1, blattDa: 0, leise: 0, gefuehl: 0, seit: 0, mitte: new Float32Array(2), stoss: new Float32Array([0, 0, -1]), bio: 0, unruhe: 0, ruhe: 0.4, region: new Float32Array(3),
    wasser: [0, 0, 0], sonne: [1, 1, 1], tag: 1, lampe: new Float32Array([0, 0, 0.8, 0]), ruhig: new Float32Array(24), rest: new Float32Array(6), texte: 0,
    hand: { x0: 0, y0: 0, x: 0, y: 0, vx: 0, vy: 0, griff: 0.05, wx: 0, wy: 0, da: 0, still: 9, sx: 0, sy: 0 },
  };

  // ---------- Bewegung anhalten ----------
  const wunsch = matchMedia("(prefers-reduced-motion: reduce)");
  let still = wunsch.matches;
  const schalter = $("#pause");
  const zeigeSchalter = () => { const [lang, kurz] = still ? [W.weiter, W.weiterKurz] : [W.halt, W.haltKurz]; schalter.setAttribute("aria-label", lang); schalter.innerHTML = `<span class="lang">${lang}</span><span class="kurz">${kurz}</span>`; html.classList.toggle("ruht", still); };

  // ---------- Hand ----------
  const zeiger = { x: 0, y: 0, lx: 0, ly: 0, neu: true, da: false };
  const bewegt = (x, y) => { if (zeiger.neu) { zeiger.lx = x; zeiger.ly = y; zeiger.neu = false; } zeiger.x = x; zeiger.y = y; zeiger.da = true; };
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") bewegt(e.clientX, e.clientY); }, { passive: true });
  html.addEventListener("pointerleave", () => { zeiger.da = false; zeiger.neu = true; });
  addEventListener("touchstart", (e) => { zeiger.neu = true; bewegt(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  addEventListener("touchmove", (e) => bewegt(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  addEventListener("touchend", () => { zeiger.da = false; zeiger.neu = true; }, { passive: true });
  addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button, summary, [popover]")) return;
    const [x, y] = ebene(e.clientX, e.clientY);
    z.stoss.set([x, y, 0]);
  }, { passive: true });
  const ebene = (x, y) => [((x / see.w) * 2 - 1) * 10 * TAN * (see.w / see.h), (1 - (y / see.h) * 2) * 10 * TAN];

  // ---------- Antwort auf ein Gefühl ----------
  const antwort = $("#answer"), beleg = $("#answer-evidence"), zumVers = $("#answer-verse");
  const wahl = { m: 0, zone: "", tiefe: 0, von: 0, seit: 0, strang: [0, 0, 0] };
  const amStrang = () => [z.strangWeg, z.strangAt[0], z.strangAt[1]];
  plan.setzeZonen(GEFUEHLE.map((id) => document.getElementById(id).dataset.zone));
  let zurueckZu = null, danach = null;
  const name = feder.kennen($("#answer-name"), 0), satz = feder.kennen($("#answer-text"), 0);
  /** Das Gefühl geht, wie es ist. Steht ein Vers im Bild, geht es still: kein Tropfen darf in ihn hineinfallen. */
  const gehe = (eile = 0) => { for (const w of [name, satz]) if (z.leise > 0.01 || still) feder.leere(w); else feder.loese(w, wahl.m, zeiger, eile); };
  const namen = $$("#names a[data-gefuehl]");
  /** aus: ein Name aus der Karte (karte.js). Er borgt sich nur die Bewegung, Satz und Vers gehören dem Gefühl selbst. */
  const oeffne = (id, aus = null) => {
    const geborgt = aus?.dataset.ort;
    const text = document.getElementById(id), i = GEFUEHLE.indexOf(id);
    if (!text || i < 0) return;
    const war = antwort.open;
    if (war) gehe(1); else if (!still) for (const w of kapitel) feder.loese(w, i + 1, zeiger);
    const selbst = $(".g-name", text).textContent;
    schriftzug(name.el, geborgt ? aus.textContent : selbst);
    $("#answer-place").textContent = (geborgt ? `${geborgt}. ` : "") + $(".g-ort", text).textContent;
    schriftzug(satz.el, geborgt ? W.karteWie.replace("{name}", selbst) : $(".g-text", text).textContent);
    const fakt = geborgt ? null : $(".g-fakt", text);
    $("#answer-fact").textContent = fakt?.textContent ?? "";
    $("#answer-fact").hidden = !fakt;
    const next = GEFUEHLE[(i + 1) % GEFUEHLE.length];
    danach = aus ? namen[(namen.indexOf(aus) + 1) % namen.length] : null;
    for (const w of $$("[data-weiter]", antwort)) { w.textContent = W.naechstes.replace("{name}", (danach ?? $(".g-name", document.getElementById(next))).textContent); w.dataset.weiter = danach?.dataset.gefuehl ?? next; }
    const vers = geborgt ? null : $(".beleg", text);
    beleg.hidden = zumVers.hidden = !vers;
    beleg.firstElementChild.replaceChildren(...(vers ? [vers.cloneNode(true)] : []));
    if (vers) zumVers.textContent = vers.dataset.stelle;
    antwort.scrollTop = 0;
    Object.assign(wahl, { m: i + 1, zone: text.dataset.zone, tiefe: ORT[text.dataset.zone], von: anzeige, seit: 0, strang: amStrang() });
    history.replaceState(null, "", `#${id}`);
    if (!antwort.open) { zurueckZu = document.activeElement; antwort.showModal(); html.classList.add("antwortet"); }
    $("#answer-name").focus({ preventScroll: true });
    if (still) { feder.stehe(name); feder.stehe(satz); } else { feder.schreibe(name, quelle(), war ? 0.08 : 0); feder.schreibe(satz, quelle(), war ? 0.12 : 0.06); }
    if (still) standbild();
  };
  const zu = () => {
    if (antwort.open) return;
    Object.assign(wahl, { m: 0, von: anzeige, seit: 0, strang: amStrang() });
    html.classList.remove("antwortet");
    history.replaceState(null, "", location.pathname + location.search);
    zurueckZu?.focus?.({ preventScroll: true });
    if (still) standbild();
  };
  antwort.addEventListener("close", zu);
  antwort.addEventListener("click", (e) => {
    const w = e.target.closest("[data-weiter]");
    if (w) oeffne(w.dataset.weiter, danach); else if (e.target.closest("[data-zu]")) { gehe(); antwort.close(); }
  });
  antwort.addEventListener("cancel", () => gehe());
  antwort.addEventListener("scroll", () => { if (still && gezeichnet) { texteLesen(); see.bild(z); } }, { passive: true });
  zumVers.addEventListener("click", () => beleg.scrollIntoView({ behavior: still ? "instant" : "smooth" }));
  $("#depths").addEventListener("click", (e) => { if (e.target.closest("a")) $("#depths").hidePopover(); });
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-gefuehl]");
    if (!a) return;
    e.preventDefault();
    a.closest("[popover]")?.hidePopover();
    oeffne(a.dataset.gefuehl, a.closest("#names") && a);
  });

  // ---------- Körper: Gesicht, Brust, Bauch ----------
  const regionen = $$("[data-region]");
  let region = -1, fest = -1;
  const zeigeRegion = (i) => { region = i; if (still) standbild(); };
  regionen.forEach((el, i) => {
    const b = $("button", el);
    b.addEventListener("click", () => { fest = fest === i ? -1 : i; regionen.forEach((o, k) => $("button", o).setAttribute("aria-pressed", String(k === fest))); zeigeRegion(fest); });
    el.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") zeigeRegion(i); });
    el.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") zeigeRegion(fest); });
    el.addEventListener("focusin", () => zeigeRegion(i));
    el.addEventListener("focusout", () => zeigeRegion(fest));
  });

  // ---------- Texte, vor denen das Wasser zurücktritt ----------
  const ruhig = $$("[data-ruhig]");
  const kopf = $("#top");
  const texteLesen = () => {
    const { h } = see, liste = [];
    let imKopf = false, leise = 0;
    for (const el of ruhig) {
      const offen = antwort.contains(el);
      if (offen !== antwort.open) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.bottom < -20 || r.top > h + 20) continue;
      if (!offen && r.top < 78 && r.bottom > 4) imKopf = true;
      if (liste.length === 6) continue;
      z.ruhig.set([r.left - 6, r.top - 4, r.right + 6, r.bottom + 4], liste.length * 4);
      z.rest[liste.length] = el.dataset.ruhig === "" ? 0.06 : +el.dataset.ruhig;
      if (el === beleg) leise = weich(h * 0.95, h * 0.45, r.top); // vor dem Vers kommt das Wasser zur Ruhe
      liste.push(r);
    }
    if (!imKopf && !antwort.open) for (const el of kopf.children) {
      const r = el.getBoundingClientRect();
      if (liste.length < 6) { z.ruhig.set([r.left, r.top, r.right, r.bottom], liste.length * 4); z.rest[liste.length] = 0.03; liste.push(r); }
    }
    z.texte = liste.length;
    z.leise = leise;
    // Zwischen 12 und 26 m ist das Wasser oben weder hell noch dunkel genug für eine Schrift, und beim Aufblicken
    // läuft der Rand des Fensters durch die Zeile: dann wartet der Kopf
    const zwischen = !wahl.m && z.camY < -0.6 && ((z.pitch > 0.12 && z.camY < -12.5 && z.camY > -26) || (z.pitch > 0.12 && z.pitch < 0.58));
    kopf.classList.toggle("weicht", imKopf || zwischen);
  };

  // ---------- Tiefenmesser ----------
  const zahl = new Intl.NumberFormat(W.zahlen), eine = new Intl.NumberFormat(W.zahlen, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), zwei = new Intl.NumberFormat(W.zahlen, { maximumFractionDigits: 2 });
  const feld = { m: $("#depth"), w: $("#readings") };
  let alt = "", altZone = "", messerZeit = 0;
  const messer = (jetzt, d) => {
    if (jetzt - messerZeit < 90) return;
    messerZeit = jetzt;
    const m = d < 1000 ? Math.round(d) : Math.round(d / 5) * 5, l = licht(d), t = temperatur(d);
    const text = d < 0.5 ? W.wasserlinie : mit(W.m, zahl.format(m));
    if (text !== alt) {
      alt = text;
      feld.m.textContent = text;
      feld.w.textContent = [l === 0 ? W.keinLicht : l >= 1 ? mit(W.licht, zahl.format(Math.round(l))) : l >= 0.01 ? mit(W.licht, zwei.format(l)) : W.kaumLicht, mit(W.druck, zahl.format(Math.round(druck(d)))), mit(W.grad, t < 10 ? eine.format(t) : zahl.format(Math.round(t)))].join(rtl ? "، " : ", ");
    }
    if (z.ort !== altZone) {
      altZone = z.ort;
      $$("#depths a").forEach((a) => (a.hash === `#${z.ort}` ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current")));
    }
  };
  const ton = () => { // dunkle Schrift, solange der Kopf vor dem Himmel steht
    const hell = !wahl.m && z.camY > -20 && (z.camY > -0.12 || z.pitch > 0.5);
    if (hell !== html.classList.contains("hell")) html.classList.toggle("hell", hell);
  };

  // ---------- Worte aus Tropfen ----------
  const kapitel = $$("[data-wort]").map((el) => feder.kennen(el, +el.dataset.wort));
  /** Woher die Tropfen eines Worts kommen: aus dem Tier im Bild, beim Gefühl von der Wurzel, sonst aus dem Wasser ringsum */
  const quelle = () => {
    const a = see.w / see.h, ort = wahl.m ? [z.strangAt[0], 0, z.strangAt[1]] : z.form && z.da > 0.3 ? z.at : null;
    const x = ort ? klemme(ort[0] / (-ort[2] * TAN * a), -0.95, 0.95) : 0, y = ort ? klemme(ort[1] / (-ort[2] * TAN), -0.8, 0.8) : 0;
    return [(x * 0.5 + 0.5) * see.w, (0.5 - y * 0.5) * see.h, see.h * (ort ? 0.22 : 0.7), see.h * (ort ? 0.3 : 0.5)];
  };
  /** Kleine Texte im Bild: Fakten, Wege, Knöpfe */
  const klein = $$("main p:not([data-wort]), main button, main .wahl, #answer .klein, #answer .antwort-vers, #answer .antwort-wege, #answer-evidence");
  const kleine = () => klein.filter((el) => antwort.contains(el) === antwort.open).map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.bottom > 0 && r.top < see.h);
  /** Auf der Reise: Ein Wort schreibt sich, wenn es ins Bild kommt, und löst sich, bevor es oben hinausgeht */
  const worteFuehren = (dt, tempo) => {
    if (!antwort.open) for (const w of kapitel) {
      const r = w.el.getBoundingClientRect(), mitte = (r.top + r.bottom) / 2;
      const drin = r.top < see.h * 0.93 && mitte > see.h * (w.stand === "leer" ? 0.13 : 0.09);
      if (drin && w.stand === "leer") feder.schreibe(w, quelle(), (w.el.tagName === "P" ? 0.1 : 0) + (feder.fort.length ? 0.3 : 0));
      else if (!drin && w.stand !== "leer") { if (r.bottom > 0 && r.top < see.h) feder.loese(w, w.gesetz, zeiger); else feder.leere(w); }
    }
    feder.takt(dt, { x: zeiger.x, y: zeiger.y, da: zeiger.da, tempo });
  };

  // ---------- Zustand für einen Scrollstand ----------
  let anzeige = 0; // Tiefe, die Licht und Messer zeigen
  const lenke = (y) => {
    plan.reise(z, y, see.w);
    let d = z.tiefe;
    if (wahl.m || wahl.seit < 2.4) {
      const ziel = wahl.m ? wahl.tiefe : z.tiefe, k = still ? 1 : weich(0, 2.4, wahl.seit);
      d = Math.exp(misch(Math.log(1 + wahl.von), Math.log(1 + ziel), k)) - 1;
    }
    anzeige = d;
    z.gefuehl = wahl.m;
    if (wahl.m) {
      z.camY = -Math.max(d, 30); z.tiefe = d; z.flaeche = 0; z.form = null; z.da = 0;
      z.seit = wahl.seit;
      z.rot.set([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      const Y = 10 * TAN, breit = see.w / see.h > 1.05;
      z.mitte[0] = breit ? Math.min(Y * see.w / see.h, Y * 1.45) * 0.30 : 0; z.mitte[1] = Y * (breit ? 0.02 : 0.2);
    }
    // Der Strang: auf der Reise folgt er dem Scrollstand, beim Gefühl hält er an dessen Blatt
    let ziel = [z.wegZiel, z.strangAt[0], z.strangAt[1]];
    const breit = see.w / see.h > 1.05, k = still ? 1 : weich(0, 2.4, wahl.seit);
    if (wahl.m) { ziel = breit ? [z.blaetter[wahl.m - 1] + 0.1, Math.min(X10() * 0.74, 5.6), -8.4] : [z.blaetter[wahl.m - 1] + 1.3, 1.45, -9]; z.strangAt[2] = breit ? 7.6 : 4.0; }
    if (wahl.m || wahl.seit < 2.4) ziel = ziel.map((v, i) => misch(wahl.strang[i], v, k));
    z.strangFahrt = z.misch ? 0 : ziel[0] - z.strangWeg;
    z.strangWeg = ziel[0]; z.strangAt[0] = ziel[1]; z.strangAt[1] = ziel[2];
    z.blatt = wahl.m ? wahl.m - 1 : z.blatt; z.blattDa = wahl.m ? k : (wahl.seit < 2.4 ? 1 - k : 0);
    plan.beleuchten(z, d);
    if (wahl.zone === "meso" && wahl.m) z.sonne = z.sonne.map((v) => v * 2.1); // das Auge hat sich an die Dämmerung gewöhnt
    if (baumSeit < Infinity && z.form === "baum" && y < see.h) z.da *= still ? 1 : weich(0, 2.6, zeit - baumSeit + 0.2);
    // Lampe: sucht die Form, folgt ein wenig der Hand; in der Mitternachtszone bleibt sie aus
    const a = see.w / see.h, f = z.form && z.da > 0.2;
    const lx = f ? klemme(z.at[0] / (-z.at[2] * TAN * a), -0.8, 0.8) : 0, ly = f ? klemme(z.at[1] / (-z.at[2] * TAN), -0.5, 0.5) : 0;
    const hx = z.hand.wx / (10 * TAN * a), hy = z.hand.wy / (10 * TAN), h = z.hand.da * 0.35;
    const an = wahl.m ? (wahl.zone === "abysso" || wahl.zone === "roots" ? 1 : 0) : z.zone === "bathy" ? 0 : f ? 1.9 : z.ort === "question" ? 1.4 : 0.35;
    lampe[0] = misch(lx, hx, h); lampe[1] = misch(ly, hy, h); lampe[2] = z.form === "wal" || z.ort === "question" ? 1.25 : wahl.m ? 1.1 : 0.95; lampe[3] = an * weich(420, 900, d);
  };
  const X10 = () => (10 * TAN * see.w) / see.h;
  const lampe = [0, 0, 0.8, 0];

  // ---------- Sprachwechsel: Gefühl oder Tiefe bleiben ----------
  const verweise = () => {
    for (const a of $$(".sprachen a")) a.addEventListener("click", () => {
      const orte = Object.entries(plan.von).filter(([, y]) => y <= scrollY + 2).sort((p, q) => q[1] - p[1])[0];
      a.hash = wahl.m ? GEFUEHLE[wahl.m - 1] : orte && scrollY > 40 ? `${orte[0]}/${((scrollY - orte[1]) / see.h).toFixed(2)}` : "";
    });
  };

  // ---------- Standbild ----------
  let bildNr = -1, blende = 0;
  const naechster = () => { let best = 0, nah = Infinity; HALTE.forEach(([id, s], i) => { const q = Math.abs(plan.von[id] + s * see.h - scrollY); if (q < nah) [nah, best] = [q, i]; }); return best; };
  const male = () => {
    zeit = STANDZEIT - 3;
    const [id, s] = HALTE[bildNr], y = plan.von[id] + s * see.h;
    wahl.seit = wahl.m ? 8 : 99;
    lenke(y); z.lampe.set(lampe); texteLesen(); ton(); messer(performance.now() + 1e6, anzeige); messerZeit = 0;
    Object.assign(z.hand, { vx: 0, vy: 0, da: 0, still: 9, sx: 0, sy: 0 });
    z.misch = true; z.weg = z.wegZiel; z.fahrt = 0; z.strangFahrt = 0; z.zug = 0; z.unruhe = 0; z.stoss[2] = -1; z.zeit = zeit;
    regionen.forEach((_, i) => (z.region[i] = i === region ? 1 : 0));
    see.schritt(z, 0.033, true);
    z.misch = false;
    // Zustände entstehen aus Bewegung: ein paar Sekunden vorrechnen, dann anhalten
    for (let i = 0; i < 90; i++) { zeit += 1 / 30; z.zeit = zeit; if (wahl.m) z.seit = 8 + i / 30; see.schritt(z, 1 / 30, false); }
    see.bild(z);
    gezeichnet = true;
  };
  function standbild() {
    if (!still) return;
    bildNr = naechster();
    clearTimeout(blende);
    canvas.style.opacity = gezeichnet ? "0" : "1";
    blende = setTimeout(() => { male(); canvas.style.opacity = "1"; }, gezeichnet ? 220 : 0);
  }
  addEventListener("scroll", () => { if (!still) return; if (naechster() !== bildNr) standbild(); else requestAnimationFrame(texteLesen); }, { passive: true });

  // ---------- Bild ----------
  let y = scrollY, altY = scrollY, langsam = 16, bilder = 0, erstes = true;
  const lauf = (jetzt) => {
    raf = requestAnimationFrame(lauf);
    const luecke = letzte ? jetzt - letzte : 16, dt = klemme(luecke / 1000, 0.004, 1 / 28);
    letzte = jetzt;
    if (luecke < 200) { langsam = misch(langsam, luecke, 0.03); if (++bilder > 150 && langsam > 24) { see.sparen(); bilder = 0; langsam = 16; } }
    zeit += dt; z.zeit = zeit;
    wahl.seit += dt;
    if (z.stoss[2] >= 0) z.stoss[2] = z.stoss[2] > 12 ? -1 : z.stoss[2] + dt;

    // Scrollen hat etwas Masse; große Sprünge werden nicht nachgefahren
    const soll = scrollY;
    z.misch = Math.abs(soll - y) > see.h * 3;
    y = z.misch ? soll : misch(soll, y, Math.exp(-dt * 11));
    if (Math.abs(soll - y) < 0.2) y = soll;
    const tempo = Math.abs(y - altY) / see.h / dt; altY = y;

    // Hand
    const h = z.hand, sx = zeiger.x / see.h, sy = zeiger.y / see.h, dx = (zeiger.x - zeiger.lx) / see.h, dy = (zeiger.y - zeiger.ly) / see.h, v = Math.hypot(dx, dy) / dt, deckel = Math.min(1, 3.2 / Math.max(v, 1e-6));
    h.x0 = zeiger.lx / see.w; h.y0 = 1 - zeiger.ly / see.h; h.x = zeiger.x / see.w; h.y = 1 - zeiger.y / see.h;
    h.vx = (dx / dt) * deckel; h.vy = (-dy / dt) * deckel; h.griff = 0.045 + Math.min(v, 2) * 0.012;
    zeiger.lx = zeiger.x; zeiger.ly = zeiger.y;
    [h.wx, h.wy] = ebene(zeiger.x, zeiger.y);
    h.still = v > 0.03 ? 0 : h.still + dt;
    h.da = misch(zeiger.da ? 1 : 0, h.da, Math.exp(-dt * 3));
    h.sx = misch(h.vx, h.sx, Math.exp(-dt * 2.2)); h.sy = misch(h.vy, h.sy, Math.exp(-dt * 2.2));
    // Aufgewühlt wird Wasser schnell, ruhig wird es langsam
    const reiz = klemme(v * 0.55 + Math.max(0, tempo - 0.6) * 0.22);
    z.unruhe = misch(reiz, z.unruhe, Math.exp(-dt * (reiz > z.unruhe ? 5 : 0.42)));
    z.ruhe = 0.28 + 0.9 * weich(0.8, 4, h.still);

    lenke(y);
    if (erstes) { z.weg = z.wegZiel; z.lampe.set(lampe); erstes = false; }
    let fahrt = z.wegZiel - z.weg;
    if (Math.abs(fahrt) > 12) fahrt = 0;
    z.weg = z.wegZiel;
    if (wahl.m || wahl.seit < 2.4) { // hinab- oder hinaufgezogen in die Tiefe des Gefühls
      const r = Math.sign((wahl.m ? wahl.tiefe : z.tiefe) - wahl.von), k = klemme(wahl.seit / 2.4);
      const q = r * Math.sin(k * Math.PI) ** 2 * 13 * dt; fahrt = wahl.m ? q : fahrt + q; z.weg += q;
    }
    z.fahrt = fahrt;
    z.zug = misch(klemme(fahrt / dt, -9, 9), z.zug, Math.exp(-dt * 9));
    for (let i = 0; i < 4; i++) z.lampe[i] = misch(lampe[i], z.lampe[i], Math.exp(-dt * 2.4));
    for (let i = 0; i < 3; i++) z.region[i] = misch(i === region ? 1 : 0, z.region[i], Math.exp(-dt * 3.5));
    texteLesen();
    ton();
    messer(jetzt, anzeige);
    see.schritt(z, dt, false);
    see.bild(z);
    worteFuehren(dt, v);
    feder.bild(kleine());
  };
  const los = () => { if (still || raf || document.hidden) return; letzte = 0; raf = requestAnimationFrame(lauf); };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener("visibilitychange", () => (document.hidden ? halt() : los()));

  const setze = (wert) => {
    still = wert;
    zeigeSchalter();
    if (still) { halt(); feder.ruhe(); for (const w of feder.liste) if (antwort.open === antwort.contains(w.el) || !antwort.contains(w.el)) feder.stehe(w); standbild(); } else { canvas.style.opacity = "1"; wahl.seit = wahl.m ? wahl.seit : 99; erstes = true; los(); }
  };
  schalter.addEventListener("click", () => setze(!still));
  wunsch.addEventListener("change", () => setze(wunsch.matches));

  const vermessen = () => { see.messen(); plan.messen(scrollY, see.h); if (breite !== innerWidth) { breite = innerWidth; feder.neu(); feder.vorab(); } if (still) standbild(); };
  let breite = innerWidth;
  new ResizeObserver(vermessen).observe($("main"));
  addEventListener("resize", vermessen);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); halt(); html.className = "still"; });

  wahl.seit = 99;
  plan.messen(scrollY, see.h);
  zeigeSchalter();
  schalter.hidden = false;
  html.classList.add("gefuehrt");
  if (still) for (const w of kapitel) feder.stehe(w);
  verweise();
  const ausAdresse = () => {
    const [id, s] = location.hash.slice(1).split("/");
    if (GEFUEHLE.includes(id)) oeffne(id);
    else if (s && plan.von[id] !== undefined) { scrollTo({ top: plan.von[id] + s * see.h, behavior: "instant" }); history.replaceState(null, "", location.pathname + location.search); }
  };
  addEventListener("hashchange", ausAdresse);
  ausAdresse();
  // Der Browser springt beim Laden noch zum Anker und nimmt den Fokus mit
  if (antwort.open) addEventListener("load", () => setTimeout(() => $("#answer-name").focus({ preventScroll: true })), { once: true });
  if (still) standbild(); else { los(); feder.vorab(); }
}

try {
  start();
} catch (fehler) {
  html.className = "still";
  console.info("Stills instead of water:", fehler.message);
}
