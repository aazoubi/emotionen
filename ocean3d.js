/* ocean3d.js — Three.js WebGL ocean layer
   Replaces the 2-D canvas. Needs THREE global loaded before this.
   API: window.Ocean3D = { init(canvas), draw(opts), resize(w,h,dpr) }   */
(function () {
  'use strict';
  if (!window.THREE) { console.error('ocean3d: THREE not found'); return; }
  const T = THREE;

  /* ── Water-colour stops (identical to app.js STOPS) ──────── */
  const STOPS = [[0,[38,120,150]],[40,[27,100,132]],[200,[12,62,92]],
    [500,[7,40,66]],[1000,[4,24,44]],[2500,[2,14,28]],
    [4000,[1,8,18]],[6000,[0,5,12]],[10935,[0,2,6]]];
  function waterRGB(d) {
    for (let i = 1; i < STOPS.length; i++) {
      if (d <= STOPS[i][0]) {
        const t = (d - STOPS[i-1][0]) / (STOPS[i][0] - STOPS[i-1][0]);
        return STOPS[i-1][1].map((v, k) => (v + (STOPS[i][1][k] - v) * t) / 255);
      }
    }
    return STOPS[STOPS.length-1][1].map(v => v / 255);
  }

  /* ── Sprite textures ──────────────────────────────────────── */
  function mkTex(size, fn) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    fn(c.getContext('2d'), size / 2);
    return new T.CanvasTexture(c);
  }

  const bioTex = mkTex(64, (cx, r) => {
    const g = cx.createRadialGradient(r,r,0, r,r,r);
    g.addColorStop(0,    'rgba(150,215,255,1)');
    g.addColorStop(0.18, 'rgba(127,184,255,.9)');
    g.addColorStop(0.5,  'rgba(100,155,240,.35)');
    g.addColorStop(1,    'rgba(70,120,220,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, r*2, r*2);
  });

  const snwTex = mkTex(32, (cx, r) => {
    cx.fillStyle = 'rgba(200,214,222,1)';   cx.fillRect(r-4, r-4, 8, 8);
    cx.fillStyle = 'rgba(200,214,222,.35)'; cx.fillRect(r-7, r-7, 14, 14);
  });

  const bubTex = mkTex(48, (cx, r) => {
    cx.strokeStyle = 'rgba(220,245,255,.75)'; cx.lineWidth = 2.5;
    cx.beginPath(); cx.arc(r, r, r*.54, 0, Math.PI*2); cx.stroke();
    cx.strokeStyle = 'rgba(220,245,255,.3)';  cx.lineWidth = 1.2;
    cx.beginPath(); cx.arc(r*.68, r*.55, r*.17, 0, Math.PI*2); cx.stroke();
  });

  /* Streak sprite for hadal zone: horizontal glow bar */
  const strkTex = mkTex(128, (cx, r) => {
    const g = cx.createLinearGradient(0, r, r*2, r);
    g.addColorStop(0,   'rgba(100,180,255,0)');
    g.addColorStop(0.3, 'rgba(120,190,255,.7)');
    g.addColorStop(0.5, 'rgba(140,205,255,1)');
    g.addColorStop(0.7, 'rgba(120,190,255,.7)');
    g.addColorStop(1,   'rgba(100,180,255,0)');
    const h = cx.createLinearGradient(r, 0, r, r*2);
    h.addColorStop(0,   'rgba(0,0,0,0)');
    h.addColorStop(0.4, 'rgba(0,0,0,1)');
    h.addColorStop(0.5, 'rgba(0,0,0,1)');
    h.addColorStop(1,   'rgba(0,0,0,0)');
    cx.fillStyle = g; cx.fillRect(0, r*.35, r*2, r*1.3);
  });

  /* ── Shader sources ───────────────────────────────────────── */
  const BG_V = `varying vec2 vUv;
void main(){ vUv=uv; gl_Position=vec4(position,1.0); }`;

  const BG_F = `precision mediump float;
uniform vec3 uTop,uBot;
uniform float uRayA,uLampK,uTime;
uniform vec2 uLamp;
varying vec2 vUv;
void main(){
  vec3 col=mix(uTop,uBot,pow(vUv.y,.88));
  if(uRayA>.001){
    for(int i=0;i<7;i++){
      float fi=float(i);
      float xc=.04+fi*.145+sin(uTime*1.1e-4+fi*1.73)*.038;
      float w=.019+mod(fi,3.)*.013;
      float px=vUv.x-xc-vUv.y*.26;
      if(px>=0.&&px<=w) col+=vec3(.74,.92,.96)*(1.-px/w)*(1.-vUv.y)*uRayA*.105;
    }
  }
  if(uLampK>.001){
    float d=length(vUv-uLamp);
    col+=vec3(.67,.75,.78)*(1.-smoothstep(0.,.44,d))*uLampK*.08;
  }
  gl_FragColor=vec4(col,1.);
}`;

  const PT_V = `attribute float aA,aS; varying float vA;
void main(){
  vA=aA; gl_PointSize=aS;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;

  const PT_F = `precision mediump float;
uniform sampler2D uT; varying float vA;
void main(){
  vec4 c=texture2D(uT,gl_PointCoord);
  gl_FragColor=vec4(c.rgb,c.a*vA);
  if(gl_FragColor.a<.005) discard;
}`;

  /* ── Three.js scene ───────────────────────────────────────── */
  let renderer, scene, camera, bgMesh, bgU;
  let ptsB, geoB, ptsS, geoS, ptsL, geoL, ptsK, geoK;
  let W = 0, H = 0;

  /* ── Particle state ───────────────────────────────────────── */
  const NB = 450, NS = 1300, NL = 650, NK = 50;  // bubble, snow, bio, streak

  function mkArr(n) {
    return { x:new Float32Array(n), y:new Float32Array(n), z:new Float32Array(n),
             vx:new Float32Array(n), vy:new Float32Array(n), ph:new Float32Array(n), fr:new Float32Array(n) };
  }
  const B = mkArr(NB), S = mkArr(NS), L = mkArr(NL), K = mkArr(NK);

  const rr = (a, b) => a + Math.random() * (b - a);

  function spB(i, y) { const z=rr(.3,1); B.x[i]=Math.random(); B.y[i]=y??Math.random(); B.z[i]=z;
    B.vx[i]=rr(-5e-5,5e-5); B.vy[i]=-rr(8e-5,3e-4)*z; B.ph[i]=rr(0,6.28); B.fr[i]=rr(.3,1.5); }
  function spS(i, y) { const z=rr(.2,1); S.x[i]=Math.random(); S.y[i]=y??Math.random(); S.z[i]=z;
    S.vx[i]=rr(-3e-5,3e-5); S.vy[i]=rr(3e-5,1.2e-4)*z; S.ph[i]=rr(0,6.28); S.fr[i]=rr(.2,.8); }
  function spL(i, y) { const z=rr(.3,1); L.x[i]=Math.random(); L.y[i]=y??Math.random(); L.z[i]=z;
    L.vx[i]=rr(-4e-5,4e-5); L.vy[i]=rr(-5e-5,5e-5); L.ph[i]=rr(0,6.28); L.fr[i]=rr(.3,1.2); }
  function spK(i)    { const z=rr(.4,1); K.x[i]=Math.random(); K.y[i]=Math.random(); K.z[i]=z;
    K.vx[i]=rr(2e-5,8e-5); K.vy[i]=rr(-2e-5,2e-5); K.ph[i]=rr(0,6.28); K.fr[i]=rr(.1,.5); }

  function mkGeo(n) {
    const g = new T.BufferGeometry();
    const p = new Float32Array(n*3);
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('aA',       new T.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('aS',       new T.BufferAttribute(new Float32Array(n), 1));
    return g;
  }

  function mkPts(n, tex, blend, order) {
    const geo = mkGeo(n);
    const mat = new T.ShaderMaterial({
      uniforms: { uT: { value: tex } },
      vertexShader: PT_V, fragmentShader: PT_F,
      blending: blend, depthTest: false, depthWrite: false, transparent: true
    });
    const pts = new T.Points(geo, mat);
    pts.renderOrder = order; pts.frustumCulled = false;
    scene.add(pts);
    return [pts, geo];
  }

  const cl = (v, a=0, b=1) => Math.min(b, Math.max(a, v));

  /* ── init ─────────────────────────────────────────────────── */
  function init(canvas) {
    renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'default' });
    scene = new T.Scene();
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    bgU = {
      uTop:  { value: new T.Color(.15,.47,.59) }, uBot: { value: new T.Color(0,.03,.09) },
      uRayA: { value: 1 }, uLamp: { value: new T.Vector2(.5,.5) },
      uLampK:{ value: 0 }, uTime: { value: 0 }
    };
    bgMesh = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
      uniforms: bgU, vertexShader: BG_V, fragmentShader: BG_F, depthTest: false, depthWrite: false
    }));
    bgMesh.renderOrder = 0; scene.add(bgMesh);

    [ptsB, geoB] = mkPts(NB, bubTex,  T.NormalBlending,   1);
    [ptsS, geoS] = mkPts(NS, snwTex,  T.NormalBlending,   2);
    [ptsL, geoL] = mkPts(NL, bioTex,  T.AdditiveBlending, 3);
    [ptsK, geoK] = mkPts(NK, strkTex, T.AdditiveBlending, 4);

    for (let i=0;i<NB;i++) spB(i);
    for (let i=0;i<NS;i++) spS(i);
    for (let i=0;i<NL;i++) spL(i);
    for (let i=0;i<NK;i++) spK(i);
  }

  /* ── draw ─────────────────────────────────────────────────── */
  function draw({ t, dt, depth, lampX, lampY, lampK, scrollDelta, reduced }) {
    if (!renderer) return;

    /* background */
    const tr = waterRGB(Math.max(0, depth - 40));
    const br = waterRGB(depth + Math.max(120, depth * .35));
    bgU.uTop.value.setRGB(tr[0], tr[1], tr[2]);
    bgU.uBot.value.setRGB(br[0], br[1], br[2]);
    bgU.uRayA.value  = cl(1 - depth / 250);
    bgU.uLamp.value.set(lampX / W, lampY / H);
    bgU.uLampK.value = lampK;
    bgU.uTime.value  = t;

    if (!reduced) {
      const sc = Math.min(W, H) / 800;
      const lx = lampX / W, ly = lampY / H;

      /* bubbles — surface only */
      { const pos=geoB.attributes.position.array, aA=geoB.attributes.aA.array, aS=geoB.attributes.aS.array;
        const vis = cl(1 - depth / 320);
        for (let i=0;i<NB;i++) {
          B.x[i] += B.vx[i]*dt + Math.sin(t*.003+B.ph[i])*.00009;
          B.y[i] += B.vy[i]*dt - scrollDelta*B.z[i]*2.8e-4/Math.max(H,1);
          if (B.x[i]<0) B.x[i]+=1; if (B.x[i]>1) B.x[i]-=1;
          if (B.y[i]<-.06) spB(i,1.06); else if (B.y[i]>1.06) spB(i,-.06);
          pos[i*3]=B.x[i]*2-1; pos[i*3+1]=1-B.y[i]*2; pos[i*3+2]=0;
          aA[i] = .5*B.z[i]*cl(vis,.06,1);
          aS[i] = (4+B.z[i]*20)*sc;
        }
        geoB.attributes.position.needsUpdate=true;
        geoB.attributes.aA.needsUpdate=true;
        geoB.attributes.aS.needsUpdate=true;
      }

      /* marine snow */
      { const pos=geoS.attributes.position.array, aA=geoS.attributes.aA.array, aS=geoS.attributes.aS.array;
        const nearL = lampK > 0;
        for (let i=0;i<NS;i++) {
          S.x[i] += S.vx[i]*dt;
          S.y[i] += S.vy[i]*dt + scrollDelta*S.z[i]*1.8e-4/Math.max(H,1);
          if (S.x[i]<0) S.x[i]+=1; if (S.x[i]>1) S.x[i]-=1;
          if (S.y[i]<-.05) spS(i,1.05); else if (S.y[i]>1.05) spS(i,-.05);
          pos[i*3]=S.x[i]*2-1; pos[i*3+1]=1-S.y[i]*2; pos[i*3+2]=0;
          let a = (.1+S.z[i]*.28)*cl(1-depth/1700,.07,1);
          if (nearL) { const dx=S.x[i]-lx, dy=S.y[i]-ly; a=Math.max(a,cl(1-Math.sqrt(dx*dx+dy*dy)/.43)*lampK*S.z[i]*.55); }
          aA[i]=a; aS[i]=(2+S.z[i]*5.5)*sc;
        }
        geoS.attributes.position.needsUpdate=true;
        geoS.attributes.aA.needsUpdate=true;
        geoS.attributes.aS.needsUpdate=true;
      }

      /* bioluminescent plankton — flash pulses */
      { const pos=geoL.attributes.position.array, aA=geoL.attributes.aA.array, aS=geoL.attributes.aS.array;
        const vis = cl((depth - 600) / 1200);
        for (let i=0;i<NL;i++) {
          L.x[i]+=L.vx[i]*dt; L.y[i]+=L.vy[i]*dt;
          if (L.x[i]<0) L.x[i]+=1; if (L.x[i]>1) L.x[i]-=1;
          if (L.y[i]<0) L.y[i]+=1; if (L.y[i]>1) L.y[i]-=1;
          pos[i*3]=L.x[i]*2-1; pos[i*3+1]=1-L.y[i]*2; pos[i*3+2]=0;
          const fl = Math.pow(cl(Math.sin(t*.001*L.fr[i]+L.ph[i])), 8);
          aA[i] = fl * L.z[i] * vis;
          aS[i] = (10+L.z[i]*32)*sc;
        }
        geoL.attributes.position.needsUpdate=true;
        geoL.attributes.aA.needsUpdate=true;
        geoL.attributes.aS.needsUpdate=true;
      }

      /* hadal streaks — slow horizontal bioluminescent drift, >4000 m */
      { const pos=geoK.attributes.position.array, aA=geoK.attributes.aA.array, aS=geoK.attributes.aS.array;
        const vis = cl((depth - 4000) / 2000);
        for (let i=0;i<NK;i++) {
          K.x[i]+=K.vx[i]*dt;
          if (K.x[i]>1.1) K.x[i]=-0.1;
          pos[i*3]=K.x[i]*2-1; pos[i*3+1]=1-K.y[i]*2; pos[i*3+2]=0;
          const pulse = .3 + .7*Math.pow(cl(Math.sin(t*.0004*K.fr[i]+K.ph[i])), 4);
          aA[i] = pulse * K.z[i] * vis * .7;
          aS[i] = (40+K.z[i]*80)*sc;
        }
        geoK.attributes.position.needsUpdate=true;
        geoK.attributes.aA.needsUpdate=true;
        geoK.attributes.aS.needsUpdate=true;
      }
    }

    renderer.render(scene, camera);
  }

  /* ── resize ───────────────────────────────────────────────── */
  function resize(w, h, dpr) {
    W = w; H = h;
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(dpr, 1.75));
    renderer.setSize(w, h, false);
  }

  window.Ocean3D = { init, draw, resize };
})();
