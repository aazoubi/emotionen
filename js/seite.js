/* Die Seite: verbindet Scrollstand, Hand und Text mit dem Wasser. */
import { GEFUEHLE } from "./shader.js";
import { TAN, wasser } from "./wasser.js";
import { HALTE, druck, klemme, licht, misch, regie, temperatur, weich } from "./regie.js";

const html = document.documentElement;
const $ = (q, w = document) => w.querySelector(q);
const $$ = (q, w = document) => [...w.querySelectorAll(q)];

/** Tiefe, in der ein Gefühl antwortet, je Zone aus data.js */
const ORT = { epi: 35, meso: 240, bathy: 2500, abysso: 5000, roots: 10935 };
const STANDZEIT = 40; // Uhrzeit der Standbilder

function start() {
  const canvas = $("#water");
  const schmal = Math.min(innerWidth, screen.width) < 760;
  let gezeichnet = false;
  const see = wasser(canvas, { zeilen: schmal ? 144 : 256, dprMax: schmal ? 2 : 1.75, bereit: (name) => { if (name === "baum") baumSeit = zeit; if (still) standbild(); } });
  const plan = regie();
  let zeit = 0, letzte = 0, raf = 0, baumSeit = Infinity;

  const z = {
    zeit: 0, camY: 1.7, tiefe: 0, fahrt: 0, weg: 0, wegZiel: 0, zug: 0, form: null, da: 0, m: new Float32Array(9), at: new Float32Array(3), rot: new Float32Array(9),
    flaeche: 1, strang: 0, strangX: 0, gefuehl: 0, seit: 0, mitte: new Float32Array(2), stoss: new Float32Array([0, 0, -1]), bio: 0, unruhe: 0, ruhe: 0.4, region: new Float32Array(3),
    wasser: [0, 0, 0], sonne: [1, 1, 1], tag: 1, lampe: new Float32Array([0, 0, 0.8, 0]), ruhig: new Float32Array(24), rest: new Float32Array(6), texte: 0,
    hand: { x0: 0, y0: 0, x: 0, y: 0, vx: 0, vy: 0, griff: 0.05, wx: 0, wy: 0, da: 0, still: 9, sx: 0, sy: 0 },
  };

  // ---------- Bewegung anhalten ----------
  const wunsch = matchMedia("(prefers-reduced-motion: reduce)");
  let still = wunsch.matches;
  const schalter = $("#pause");
  const zeigeSchalter = () => { const [lang, kurz] = still ? ["Let the water flow", "Resume"] : ["Pause the water", "Pause"]; schalter.setAttribute("aria-label", lang); schalter.innerHTML = `<span class="lang">${lang}</span><span class="kurz">${kurz}</span>`; html.classList.toggle("ruht", still); };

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
  const antwort = $("#answer");
  const wahl = { m: 0, zone: "", tiefe: 0, von: 0, seit: 0 };
  let zurueckZu = null;
  const oeffne = (id) => {
    const text = document.getElementById(id), i = GEFUEHLE.indexOf(id);
    if (!text || i < 0) return;
    $("#answer-name").textContent = $(".g-name", text).textContent;
    $("#answer-place").textContent = $(".g-ort", text).textContent;
    $("#answer-text").textContent = $(".g-text", text).textContent;
    const fakt = $(".g-fakt", text);
    $("#answer-fact").textContent = fakt?.textContent ?? "";
    $("#answer-fact").hidden = !fakt;
    const next = GEFUEHLE[(i + 1) % GEFUEHLE.length];
    const w = $("#answer-next");
    w.textContent = `Next: ${$(".g-name", document.getElementById(next)).textContent}`;
    w.dataset.gefuehl = next;
    Object.assign(wahl, { m: i + 1, zone: text.dataset.zone, tiefe: ORT[text.dataset.zone], von: anzeige, seit: 0 });
    history.replaceState(null, "", `#${id}`);
    if (!antwort.open) { zurueckZu = document.activeElement; antwort.showModal(); html.classList.add("antwortet"); }
    $("#answer-name").focus({ preventScroll: true });
    if (still) standbild();
  };
  const zu = () => {
    if (antwort.open) return;
    wahl.m = 0; wahl.von = anzeige; wahl.seit = 0;
    html.classList.remove("antwortet");
    history.replaceState(null, "", location.pathname + location.search);
    zurueckZu?.focus?.({ preventScroll: true });
    if (still) standbild();
  };
  antwort.addEventListener("close", zu);
  $("#answer-back").addEventListener("click", () => antwort.close());
  $("#answer-next").addEventListener("click", (e) => oeffne(e.currentTarget.dataset.gefuehl));
  $("#depths").addEventListener("click", (e) => { if (e.target.closest("a")) $("#depths").hidePopover(); });
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-gefuehl]");
    if (!a) return;
    e.preventDefault();
    a.closest("[popover]")?.hidePopover();
    oeffne(a.dataset.gefuehl);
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
    let imKopf = false;
    for (const el of ruhig) {
      const offen = antwort.contains(el);
      if (offen !== antwort.open) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.bottom < -20 || r.top > h + 20) continue;
      if (!offen && r.top < 78 && r.bottom > 4) imKopf = true;
      if (liste.length === 6) continue;
      z.ruhig.set([r.left - 6, r.top - 4, r.right + 6, r.bottom + 4], liste.length * 4);
      z.rest[liste.length] = +el.dataset.ruhig || 0.06;
      liste.push(r);
    }
    if (!imKopf && !antwort.open) for (const el of kopf.children) {
      const r = el.getBoundingClientRect();
      if (liste.length < 6) { z.ruhig.set([r.left, r.top, r.right, r.bottom], liste.length * 4); z.rest[liste.length] = 0.03; liste.push(r); }
    }
    z.texte = liste.length;
    // Zwischen 17 und 24 m ist das Wasser oben weder hell noch dunkel genug für eine Schrift: der Kopf wartet
    const zwischen = !wahl.m && z.pitch > 0.12 && z.camY < -17 && z.camY > -26;
    kopf.classList.toggle("weicht", imKopf || zwischen);
  };

  // ---------- Tiefenmesser ----------
  const zahl = new Intl.NumberFormat("en-US"), eine = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), zwei = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
  const feld = { m: $("#depth"), w: $("#readings") };
  let alt = "", altZone = "", messerZeit = 0;
  const messer = (jetzt, d) => {
    if (jetzt - messerZeit < 90) return;
    messerZeit = jetzt;
    const m = d < 1000 ? Math.round(d) : Math.round(d / 5) * 5, l = licht(d), t = temperatur(d);
    const text = d < 0.5 ? "Waterline" : `${zahl.format(m)} m`;
    if (text !== alt) {
      alt = text;
      feld.m.textContent = text;
      feld.w.textContent = `${l === 0 ? "no" : l >= 1 ? `${zahl.format(Math.round(l))}%` : l >= 0.01 ? `${zwei.format(l)}%` : "under 0.01%"} light, ${zahl.format(Math.round(druck(d)))} bar, ${t < 10 ? eine.format(t) : zahl.format(Math.round(t))} °C`;
    }
    if (z.ort !== altZone) {
      altZone = z.ort;
      $$("#depths a").forEach((a) => (a.hash === `#${z.ort}` ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current")));
    }
  };
  const ton = () => { // dunkle Schrift, solange der Kopf vor dem Himmel steht
    const hell = !wahl.m && z.camY > -20 && (z.camY > -0.12 || z.pitch > 0.12);
    if (hell !== html.classList.contains("hell")) html.classList.toggle("hell", hell);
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
      z.camY = -Math.max(d, 30); z.tiefe = d; z.flaeche = 0; z.strang = 0; z.form = null; z.da = 0;
      z.seit = wahl.seit;
      z.rot.set([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      const Y = 10 * TAN, breit = see.w / see.h > 1.05;
      z.mitte[0] = breit ? Math.min(Y * see.w / see.h, Y * 1.45) * 0.30 : 0; z.mitte[1] = Y * (breit ? 0.02 : 0.2);
    }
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
  const lampe = [0, 0, 0.8, 0];

  // ---------- Standbild ----------
  let bildNr = -1, blende = 0;
  const naechster = () => { let best = 0, nah = Infinity; HALTE.forEach(([id, s], i) => { const q = Math.abs(plan.von[id] + s * see.h - scrollY); if (q < nah) [nah, best] = [q, i]; }); return best; };
  const male = () => {
    zeit = STANDZEIT - 3;
    const [id, s] = HALTE[bildNr], y = plan.von[id] + s * see.h;
    wahl.seit = wahl.m ? 8 : 99;
    lenke(y); z.lampe.set(lampe); texteLesen(); ton(); messer(performance.now() + 1e6, anzeige); messerZeit = 0;
    Object.assign(z.hand, { vx: 0, vy: 0, da: 0, still: 9, sx: 0, sy: 0 });
    z.misch = true; z.weg = z.wegZiel; z.fahrt = 0; z.zug = 0; z.unruhe = 0; z.stoss[2] = -1; z.zeit = zeit;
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
    z.zug = misch(klemme(fahrt / dt, -26, 26), z.zug, Math.exp(-dt * 9));
    for (let i = 0; i < 4; i++) z.lampe[i] = misch(lampe[i], z.lampe[i], Math.exp(-dt * 2.4));
    for (let i = 0; i < 3; i++) z.region[i] = misch(i === region ? 1 : 0, z.region[i], Math.exp(-dt * 3.5));
    texteLesen();
    ton();
    messer(jetzt, anzeige);
    see.schritt(z, dt, false);
    see.bild(z);
  };
  const los = () => { if (still || raf || document.hidden) return; letzte = 0; raf = requestAnimationFrame(lauf); };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener("visibilitychange", () => (document.hidden ? halt() : los()));

  const setze = (wert) => {
    still = wert;
    zeigeSchalter();
    if (still) { halt(); standbild(); } else { canvas.style.opacity = "1"; wahl.seit = wahl.m ? wahl.seit : 99; erstes = true; los(); }
  };
  schalter.addEventListener("click", () => setze(!still));
  wunsch.addEventListener("change", () => setze(wunsch.matches));

  const vermessen = () => { see.messen(); plan.messen(scrollY, see.h); if (still) standbild(); };
  new ResizeObserver(vermessen).observe($("main"));
  addEventListener("resize", vermessen);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); halt(); html.className = "still"; });

  wahl.seit = 99;
  plan.messen(scrollY, see.h);
  zeigeSchalter();
  schalter.hidden = false;
  const ausAdresse = () => { const id = location.hash.slice(1); if (GEFUEHLE.includes(id)) oeffne(id); };
  addEventListener("hashchange", ausAdresse);
  ausAdresse();
  if (still) standbild(); else los();
}

try {
  start();
} catch (fehler) {
  html.className = "still";
  console.info("Stills instead of water:", fehler.message);
}
