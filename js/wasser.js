/* Laufzeit des Wassers: WebGL2 ohne Bibliothek. Kennt weder Seite noch Scrollstand, nur einen Zustand (regie.js)
   und die Hand. Alle Lagen bleiben auf der GPU, je Bild gehen nur Uniforms hinüber. */
import { ANFANG_FS, ART, BREITE, DIVERGENZ_FS, DRUCK_FS, FLUSS_FS, GLEICH_FS, GRUND_FS, LAGE_FS, TROPFEN_FS, TROPFEN_VS, VOLL_VS } from "./shader.js";

const NAMEN = Object.keys(ART);
export const BLICK = 50 * Math.PI / 180;
export const TAN = Math.tan(BLICK / 2);

function programm(gl, vs, fs) {
  const p = gl.createProgram();
  const teile = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([art, text]) => {
    const s = gl.createShader(art);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  gl.linkProgram(p);
  return { p, teile, u: null };
}
function fertig(gl, q) {
  if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error([gl.getProgramInfoLog(q.p), ...q.teile.map((s) => gl.getShaderInfoLog(s))].join("\n"));
  q.teile.forEach((s) => gl.deleteShader(s));
  q.u = {};
  for (let i = 0; i < gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(q.p, i);
    q.u[name.replace("[0]", "")] = gl.getUniformLocation(q.p, name);
  }
  return q;
}

/** Wirft, wenn WebGL2 oder Gleitkomma-Ziele fehlen: dann zeigt die Seite ihre Standbilder. */
export function wasser(canvas, { zeilen: formZeilen = 256, strangZeilen = 56, dprMax = 2, bereit = () => {} } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("WebGL2 with float targets is missing");
  const zeilen = formZeilen + strangZeilen, N = BREITE * zeilen, AB = BREITE * formZeilen; // die letzten Zeilen gehören dem Wurzelstrang
  const [fluss, divergenz, druck, gleich, lage, anfang, grund, tropfen] = [[VOLL_VS, FLUSS_FS], [VOLL_VS, DIVERGENZ_FS], [VOLL_VS, DRUCK_FS], [VOLL_VS, GLEICH_FS], [VOLL_VS, LAGE_FS], [VOLL_VS, ANFANG_FS], [VOLL_VS, GRUND_FS], [TROPFEN_VS, TROPFEN_FS]]
    .map(([v, f]) => programm(gl, v, f)).map((q) => fertig(gl, q));
  const leer = gl.createVertexArray(); // die Tropfen holen ihre Lage aus Texturen, nicht aus Puffern
  gl.bindVertexArray(leer);

  // ---------- Texturen: feste Plätze, damit nichts umgebunden werden muss ----------
  const textur = (w, h, intern, filter) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, intern, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  };
  const ziel = (...texturen) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    texturen.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(texturen.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("float target is not writable");
    return { f, t: texturen };
  };
  let [her, hin] = [0, 1].map(() => ziel(textur(BREITE, zeilen, gl.RGBA32F, gl.NEAREST), textur(BREITE, zeilen, gl.RGBA32F, gl.NEAREST), textur(BREITE, zeilen, gl.RGBA16F, gl.NEAREST)));
  const reihe = (platz, intern) => {
    gl.activeTexture(gl.TEXTURE0 + platz);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, intern, BREITE, zeilen, NAMEN.length);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.NEAREST);
  };
  reihe(4, gl.RGBA32F);
  reihe(5, gl.RGBA8);
  reihe(6, gl.RGBA8_SNORM);

  const formen = new Set();
  const baumeister = new Worker(new URL("./formen.js", import.meta.url), { type: "module" });
  baumeister.onmessage = ({ data: { name, pos, col, dir } }) => {
    const l = NAMEN.indexOf(name);
    [[4, gl.FLOAT, pos], [5, gl.UNSIGNED_BYTE, col], [6, gl.BYTE, dir]].forEach(([platz, art, feld]) => {
      gl.activeTexture(gl.TEXTURE0 + platz);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, BREITE, formZeilen, 1, gl.RGBA, art, feld);
    });
    formen.add(name);
    if (formen.size === NAMEN.length) baumeister.terminate();
    bereit(name);
  };
  baumeister.postMessage({ n: AB, namen: NAMEN });

  // ---------- Strömungsgitter ----------
  const GH = 96;
  let GW = 0, v0, v1, div, p0, p1;
  const gitter = (w) => {
    for (const q of [v0, v1, div, p0, p1]) if (q) { gl.deleteFramebuffer(q.f); gl.deleteTexture(q.t[0]); }
    GW = w;
    [v0, v1] = [0, 1].map(() => ziel(textur(GW, GH, gl.RG16F, gl.LINEAR)));
    [div, p0, p1] = [0, 1, 2].map(() => ziel(textur(GW, GH, gl.R16F, gl.LINEAR)));
  };
  const binde = (platz, t) => { gl.activeTexture(gl.TEXTURE0 + platz); gl.bindTexture(gl.TEXTURE_2D, t); };
  const voll = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const rechne = (q, nach, a, b, setze) => {
    gl.useProgram(q.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, nach.f);
    binde(7, a.t[0]);
    gl.uniform1i(q.u.uA, 7);
    if (b) { binde(8, b.t[0]); gl.uniform1i(q.u.uB, 8); }
    gl.uniform2f(q.u.uPx, 1 / GW, 1 / GH);
    setze?.(q.u);
    voll();
  };
  const stroemung = (dt, hand, ruhe) => {
    gl.viewport(0, 0, GW, GH);
    rechne(fluss, v1, v0, null, (u) => {
      gl.uniform1f(u.uDt, dt);
      gl.uniform1f(u.uSeite, W / H);
      gl.uniform1f(u.uRuhe, ruhe);
      gl.uniform1f(u.uGriff, hand.griff);
      gl.uniform4f(u.uHand, hand.x0, hand.y0, hand.x, hand.y);
      gl.uniform2f(u.uZug, hand.vx, hand.vy);
    });
    [v0, v1] = [v1, v0];
    rechne(divergenz, div, v0);
    for (let i = 0; i < 14; i++) { rechne(druck, p1, p0, div); [p0, p1] = [p1, p0]; }
    rechne(gleich, v1, v0, p0);
    [v0, v1] = [v1, v0];
  };

  // ---------- Fenster ----------
  let W = 1, H = 1, dpr = 1, deckel = dprMax;
  const messen = () => {
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    dpr = Math.min(devicePixelRatio || 1, deckel);
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    const g = Math.max(32, Math.min(220, Math.round((GH * W) / H)));
    if (g !== GW) gitter(g);
  };
  messen();

  const allgemein = (u, z) => {
    gl.uniform1f(u.uTime, z.zeit);
    gl.uniform1f(u.uTan, TAN);
    gl.uniform1f(u.uAspect, W / H);
    gl.uniformMatrix3fv(u.uRot, false, z.rot);
    gl.uniform1f(u.uCamY, z.camY);
  };
  gl.viewport(0, 0, BREITE, zeilen);
  gl.useProgram(anfang.p);
  gl.bindFramebuffer(gl.FRAMEBUFFER, her.f);
  gl.uniform1f(anfang.u.uTan, TAN);
  gl.uniform1f(anfang.u.uAspect, W / H);
  voll();

  const ebene = (z) => (z.form && formen.has(z.form) ? NAMEN.indexOf(z.form) : -1);
  const schritt = (z, dt, sprung) => {
    gl.disable(gl.BLEND);
    if (!sprung) stroemung(dt, z.hand, z.ruhe);
    const { p, u } = lage;
    gl.useProgram(p);
    gl.viewport(0, 0, BREITE, zeilen);
    gl.bindFramebuffer(gl.FRAMEBUFFER, hin.f);
    her.t.forEach((t, i) => binde(i, t));
    binde(3, v0.t[0]);
    allgemein(u, z);
    gl.uniform1i(u.uP, 0); gl.uniform1i(u.uV, 1); gl.uniform1i(u.uC, 2); gl.uniform1i(u.uFluid, 3);
    gl.uniform1i(u.uFPos, 4); gl.uniform1i(u.uFCol, 5); gl.uniform1i(u.uFDir, 6);
    gl.uniform1f(u.uDt, dt);
    gl.uniform1f(u.uSprung, sprung ? 1 : 0);
    gl.uniform1f(u.uMisch, z.misch ? 1 : 0);
    gl.uniform1f(u.uFahrt, z.fahrt);
    gl.uniform1f(u.uWeg, z.weg);
    gl.uniform1f(u.uTiefe, z.tiefe);
    gl.uniform1i(u.uForm, ebene(z));
    gl.uniform1i(u.uArt, ART[z.form] ?? 0);
    gl.uniform1f(u.uDa, z.da);
    gl.uniformMatrix3fv(u.uM, false, z.m);
    gl.uniform3fv(u.uAt, z.at);
    gl.uniform1f(u.uFlaeche, z.flaeche);
    gl.uniform1ui(u.uAb, AB);
    gl.uniform1f(u.uStrangFahrt, z.strangFahrt);
    gl.uniform1f(u.uStrangWeg, z.strangWeg);
    gl.uniform4fv(u.uStrangAt, z.strangAt);
    gl.uniform1fv(u.uEnden, z.enden);
    gl.uniform1f(u.uZone, z.strangZone);
    gl.uniform1fv(u.uBlaetter, z.blaetter);
    gl.uniform1i(u.uBlatt, z.blatt);
    gl.uniform1f(u.uBlattDa, z.blattDa);
    gl.uniform1i(u.uGefuehl, z.gefuehl);
    gl.uniform1f(u.uSeit, z.seit);
    gl.uniform2fv(u.uMitte, z.mitte);
    gl.uniform4f(u.uHandW, z.hand.wx, z.hand.wy, z.hand.da, z.hand.still);
    gl.uniform2f(u.uSchub, z.hand.sx, z.hand.sy);
    gl.uniform3fv(u.uStoss, z.stoss);
    gl.uniform1f(u.uBio, z.bio);
    gl.uniform1f(u.uUnruhe, z.unruhe);
    gl.uniform3fv(u.uRegion, z.region);
    voll();
    [her, hin] = [hin, her];
  };

  const bild = (z) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(grund.p);
    let u = grund.u;
    binde(3, v0.t[0]);
    allgemein(u, z);
    gl.uniform1i(u.uFluid, 3);
    gl.uniform1f(u.uLinse, 0.16);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform3fv(u.uWasser, z.wasser);
    gl.uniform1f(u.uTag, z.tag);
    voll();

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(tropfen.p);
    u = tropfen.u;
    her.t.forEach((t, i) => binde(i, t));
    allgemein(u, z);
    gl.uniform1i(u.uP, 0); gl.uniform1i(u.uV, 1); gl.uniform1i(u.uC, 2);
    gl.uniform1i(u.uFPos, 4); gl.uniform1i(u.uFDir, 6);
    gl.uniform1ui(u.uAb, AB);
    gl.uniform1f(u.uLinse, 0.16);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1i(u.uForm, ebene(z));
    gl.uniform1f(u.uDa, z.da);
    gl.uniformMatrix3fv(u.uM, false, z.m);
    gl.uniform3fv(u.uSonne, z.sonne);
    gl.uniform1f(u.uTag, z.tag);
    gl.uniform4fv(u.uLampe, z.lampe);
    gl.uniform3f(u.uKamera, 0, z.zug, 0);
    gl.uniform1f(u.uTiefe, z.tiefe);
    gl.uniform1i(u.uGefuehl, z.gefuehl);
    gl.uniform1f(u.uBelichtung, z.form === "schwarm" ? 0.075 : 0.028);
    gl.uniform1f(u.uSelbst, z.form === "angler" ? 1 : z.form === "koerper" ? 0.55 : 0);
    gl.uniform4fv(u.uRuhig, z.ruhig);
    gl.uniform1fv(u.uRest, z.rest);
    gl.uniform1i(u.uTexte, z.texte);
    gl.uniform1f(u.uLeise, z.leise);
    if (z.camY > 0.05) {
      gl.uniform1i(u.uVersatz, 0);
      gl.uniform1i(u.uSpiegel, 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
    }
    if (z.camY < -0.1 && z.camY > -16) { // unter der Fläche: der Strang spiegelt sich an ihr
      gl.uniform1i(u.uSpiegel, 2);
      gl.uniform1i(u.uVersatz, AB);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N - AB);
    }
    gl.uniform1i(u.uVersatz, 0);
    gl.uniform1i(u.uSpiegel, 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
  };

  return {
    n: N, gl, schritt, bild, messen, formen,
    /** Für js/worte.js: eigenen Zustand der Attribute zurückgeben, Strömung auf Platz 3 binden */
    vao: () => gl.bindVertexArray(leer),
    strom: () => binde(3, v0.t[0]),
    get w() { return W; },
    get h() { return H; },
    get dpr() { return dpr; },
    /** Auflösung senken, wenn das Gerät nicht nachkommt */
    sparen() { if (deckel <= 1) return false; deckel = deckel > 1.5 ? 1.5 : 1; messen(); return true; },
  };
}
