/* Yield — WebGL layer: floating notes that fall when you scroll, and the money that comes back at the form.
   Reads scroll state from window.YS (written by app.js). */
import * as THREE from 'three';

const YS = window.YS || { mobile:false, reduced:false };
const canvas = document.getElementById('gl');
/* speed: let the headline and button paint first, then start the 3D on the next idle moment */
const boot = () => start().catch(err => { console.warn('[yield gl]', err); canvas.style.display = 'none'; });
if (!YS.reduced && canvas){
  const later = cb => ('requestIdleCallback' in window) ? requestIdleCallback(cb, {timeout:900}) : setTimeout(cb, 250);
  if (document.readyState === 'complete') later(boot); else addEventListener('load', () => later(boot), {once:true});
}

async function start(){
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:!YS.mobile, premultipliedAlpha:true, powerPreference:'high-performance' });
  } catch(e){ canvas.style.display = 'none'; document.documentElement.classList.add('nogl'); return; }
  let DPR = Math.min(window.devicePixelRatio || 1, YS.mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(DPR);
  const UPR = { value: DPR };
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  camera.position.z = 10;
  const TAN = Math.tan(THREE.MathUtils.degToRad(17.5));
  let W = 0, H = 0, viewW = 0, viewH = 0;
  function resize(force){
    const w = innerWidth, h = innerHeight;
    if (!force && w === W && Math.abs(h - H) < 140 && YS.mobile) return;
    W = w; H = h;
    renderer.setSize(W, H, true);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    viewH = 2 * 10 * TAN; viewW = viewH * camera.aspect;
    measureHero();
  }
  /* on very wide screens the headline reaches further right: nudge the right-hand notes clear of it */
  function measureHero(){ if (window.__yieldPost) window.__yieldPost.size(); }
  resize(true);
  addEventListener('resize', () => resize(false));

  /* ---------------- $100 bill textures (front + back), canvas note as a fallback ---------------- */
  const A = window.YIELD_ASSETS || {};
  const loadTex = url => new Promise(res => {
    if (!url) return res(null);
    new THREE.TextureLoader().load(url, t => res(t), undefined, () => res(null));
  });
  let [tex, texB] = await Promise.all([loadTex(A.front), loadTex(A.back)]);
  if (!tex){
    try { await Promise.all([document.fonts.load('800 100px Archivo'), document.fonts.load('500 30px "Geist Mono"'), document.fonts.load('italic 400 60px "Instrument Serif"')]); } catch(e){}
    tex = new THREE.CanvasTexture(drawNote(YS.mobile ? 1536 : 2048));
  }
  if (!texB) texB = tex;
  for (const t of [tex, texB]){
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  }

  /* ---------------- shaders ----------------
     Each note is drawn on a slightly bigger quad so it can smear along the way it moves (motion blur): the fragment
     shader samples the bill several times along uBlur, which gl.js sets from the note's speed every frame.
     v9: the burn is back. A burn front eats the bill from one edge (noise-shaped, not a straight line): a thin
     glowing edge, a charred band behind it, browned paper ahead of it, and embers that lift off as it goes. */
  const MX = .32, MY = .5;                       // spare room around the bill, in bill widths / heights, for the smear
  const TAPS = YS.mobile ? 8 : 10;
  const NOISE = `
    float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x), mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x), u.y); }
    float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return v; }
    float field(vec2 uv, vec2 ig, float seed){
      float n = fbm(uv*vec2(2.3,1.)*1.9 + seed*13.7);
      float d = length((uv-ig)*vec2(2.3,1.)) / 2.4;
      return n*.42 + d*.58;
    }`;
  const noteVS = `
    uniform float uTime, uSeed, uFlutter, uBurn; uniform vec2 uIgnite;
    varying vec2 vUv;
    ${NOISE}
    void main(){
      vUv = (uv - .5) * vec2(${(1 + 2*MX).toFixed(3)}, ${(1 + 2*MY).toFixed(3)}) + .5;
      vec3 p = position;
      p.z += (sin(vUv.x*3.2 + uTime*1.4 + uSeed*6.)*.045 + sin(vUv.y*2.5 + uTime*1.1 + uSeed*3.)*.03) * uFlutter;
      if (uBurn > 0.){                                   // paper curls up just behind the burn front
        float d = field(vUv, uIgnite, uSeed) - mix(-.1, 1.1, uBurn);
        float curl = smoothstep(.16, 0., d) * step(0., d);
        p.z += curl * .2; p.y += curl * .04;
      }
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    }`;
  const noteFS = `
    uniform sampler2D uTex, uTexB; uniform float uOpacity, uBurn, uTime, uSeed; uniform vec2 uBlur, uIgnite;
    varying vec2 vUv;
    ${NOISE}
    vec4 tap(vec2 uv, vec2 aa){
      vec2 m = smoothstep(vec2(0.), aa, uv) * smoothstep(vec2(0.), aa, 1. - uv);
      float inside = m.x * m.y;
      vec3 c = gl_FrontFacing ? texture2D(uTex, clamp(uv, 0., 1.)).rgb : texture2D(uTexB, vec2(1. - clamp(uv.x, 0., 1.), clamp(uv.y, 0., 1.))).rgb * .94;
      return vec4(c * inside, inside);
    }
    void main(){
      vec2 aa = fwidth(vUv) * 1.5 + .001;
      vec4 acc;
      if (dot(uBlur, uBlur) < .00002) acc = tap(vUv, aa);
      else {
        acc = vec4(0.);
        float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);   // per-pixel jitter hides the steps between taps
        for (int i = 0; i < ${TAPS}; i++){
          float k = (float(i) + j) / ${TAPS.toFixed(1)} - .5;
          acc += tap(vUv + uBlur * k, aa);
        }
        acc /= ${TAPS.toFixed(1)};
      }
      vec3 col = acc.a > .001 ? acc.rgb / acc.a : vec3(0.);
      float a = acc.a;
      vec3 glowAdd = vec3(0.);
      if (uBurn > 0.){
        float d = field(vUv, uIgnite, uSeed) - mix(-.1, 1.1, uBurn);
        float fw = fwidth(d) * 1.2 + .002;
        float paper = smoothstep(0., fw, d);                       // what's left of the bill
        float on = smoothstep(0., .05, uBurn);
        float flick = .7 + .3*vnoise(vUv*30. + uTime*5.);
        float scorch = (1. - smoothstep(.05, .2, d)) * on;          // paper browns ahead of the flame
        float charB = (1. - smoothstep(.012, .055, d)) * on;        // a black charred rim
        col = mix(col, col*vec3(.78,.6,.42), scorch*.8);
        col = mix(col, vec3(.05,.035,.025), charB);
        float edge = (1. - smoothstep(0., .02, abs(d - .006))) * on;  // the thin line that's actually on fire
        float halo = (1. - smoothstep(0., .07, -d)) * step(d, 0.) * on * step(0., a - .02);   // soft fire just outside the paper
        vec3 fire = mix(vec3(1.,.32,.04), vec3(1.,.86,.52), edge);
        glowAdd = fire * (edge*2.4 + halo*.55) * flick * acc.a;
        float speck = step(.88, vnoise(vUv*140. + uSeed*20.)) * charB * (.5+.5*sin(uTime*8. + vUv.x*60.));
        glowAdd += vec3(1.,.42,.08) * speck * paper;
        a *= paper;
      }
      a *= uOpacity;
      vec3 outc = col * a + glowAdd * uOpacity;
      if (a <= .002 && dot(glowAdd, glowAdd) < .0001) discard;
      gl_FragColor = vec4(outc, a);
    }`;
  const emberVS = `
    uniform float uBurn, uTime, uSeed, uSize, uPR, uLife; uniform vec2 uIgnite;
    attribute vec2 aUv; attribute float aRnd;
    varying float vAge; varying float vRnd;
    ${NOISE}
    void main(){
      float age = (mix(-.1, 1.1, uBurn) - field(aUv, uIgnite, uSeed)) / uLife;
      vAge = age; vRnd = aRnd;
      vec4 wp = modelMatrix * vec4((aUv.x-.5)*2.357, aUv.y-.5, 0., 1.);
      float a = clamp(age, 0., 1.);
      wp.y += a*(.5 + aRnd*1.2) + a*a*.8;                // sparks lift while the bill falls
      wp.x += sin(a*5. + aRnd*40. + uTime*1.7)*.12*a + (aRnd-.5)*.7*a;
      vec4 mv = viewMatrix * wp;
      gl_Position = projectionMatrix * mv;
      float alive = step(0., age) * step(age, 1.) * step(.001, uBurn);
      gl_PointSize = alive * uSize * uPR * (.35 + aRnd) * (1. - a*.6) * (10. / -mv.z);
      if (alive < .5) gl_Position = vec4(2., 2., 2., 1.);
    }`;
  const emberFS = `
    uniform float uTime, uOpacity;
    varying float vAge; varying float vRnd;
    void main(){
      vec2 c = gl_PointCoord - .5; float r = length(c);
      float disc = smoothstep(.5, 0., r), core = smoothstep(.18, 0., r);
      float a = clamp(vAge, 0., 1.);
      vec3 col = mix(vec3(1.,.9,.6), vec3(1.,.4,.06), smoothstep(0., .4, a));
      float fl = .6 + .4*sin(uTime*17. + vRnd*60.);
      float al = (disc*.7 + core*.7) * (1. - smoothstep(.5, 1., a)) * fl * uOpacity;
      gl_FragColor = vec4(col*al, al*.3);
    }`;

  const NW = 2.357;
  const noteGeo = new THREE.PlaneGeometry(NW * (1 + 2*MX), 1 + 2*MY, 24, 12);
  const EMB = YS.mobile ? 70 : 140;
  const embGeo = new THREE.BufferGeometry();
  { const pos = new Float32Array(EMB*3), uvs = new Float32Array(EMB*2), rnd = new Float32Array(EMB);
    for (let i=0;i<EMB;i++){ uvs[i*2] = Math.random(); uvs[i*2+1] = Math.random(); rnd[i] = Math.random(); }
    embGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); embGeo.setAttribute('aUv', new THREE.BufferAttribute(uvs, 2)); embGeo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1)); }
  function makeNote(seed, embers){
    const mat = new THREE.ShaderMaterial({
      uniforms:{ uTex:{value:tex}, uTexB:{value:texB}, uTime:{value:0}, uSeed:{value:seed}, uFlutter:{value:1}, uOpacity:{value:0}, uBlur:{value:new THREE.Vector2()},
        uBurn:{value:0}, uIgnite:{value:new THREE.Vector2(0,.5)} },
      vertexShader:noteVS, fragmentShader:noteFS, transparent:true, premultipliedAlpha:true, depthWrite:false, side:THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(noteGeo, mat); mesh.renderOrder = 1;
    if (embers){
      const emat = new THREE.ShaderMaterial({
        uniforms:{ uBurn:mat.uniforms.uBurn, uTime:mat.uniforms.uTime, uSeed:mat.uniforms.uSeed, uIgnite:mat.uniforms.uIgnite, uOpacity:mat.uniforms.uOpacity,
          uSize:{value:YS.mobile ? 24 : 28}, uPR:UPR, uLife:{value:.2} },
        vertexShader:emberVS, fragmentShader:emberFS, transparent:true, premultipliedAlpha:true, depthWrite:false, blending:THREE.AdditiveBlending
      });
      const pts = new THREE.Points(embGeo, emat); pts.frustumCulled = false; pts.renderOrder = 2; mesh.add(pts);
    }
    return mesh;
  }
  const qInv = new THREE.Quaternion(), vTmp = new THREE.Vector3();
  const SHUTTER = YS.mobile ? .065 : .06;          // how long the "exposure" is: longer = more smear
  function setBlur(n, vx, vy, vz){
    vTmp.set(vx, vy, vz).multiplyScalar(SHUTTER);
    qInv.copy(n.quaternion).invert(); vTmp.applyQuaternion(qInv);
    const s = n.scale.x || 1;
    let bx = vTmp.x / (NW*s), by = vTmp.y / s;
    const l = Math.hypot(bx, by), cap = 2*Math.min(MX, MY) * .95;
    if (l > cap){ bx *= cap/l; by *= cap/l; }
    n.material.uniforms.uBlur.value.set(bx, by);
  }

  /* ---------------- floating notes ---------------- */
  const cloud = new THREE.Group(); scene.add(cloud);
  // phones: the notes frame the headline like a window, top corners, both sides and the bottom corners, never behind the nav
  // v9: scattered, but never behind a word: phones keep the bills above the headline, at the far edges and below the button
  const SLOTS = YS.mobile ? [
    [-.68,.58,-2.2],[.55,.74,-1.6],[-.2,.47,-3.8],[-1.15,.05,-2.0],[1.16,.13,-2.4],[-.6,-.7,-1.8],[.6,-.81,-2.2]
  ] : [
    [.84,.5,.2],[-.8,.28,-.6],[.95,-.12,-1.6],[-.97,-.4,-1.1],[.74,-.72,-.3],[-.66,-.8,.3],
    [.58,.92,-3.4],[-.5,.9,-4.2],[.22,.97,-6.2],[-.14,-.95,-6.4],[.9,.9,-5]
  ];
  const notes = [];
  const R = (a, b) => a + Math.random()*(b - a);
  SLOTS.forEach((s, i) => {
    const n = makeNote(Math.random()*10, true);
    const sc = (YS.mobile ? .5 : .86) * (.85 + Math.random()*.45);
    n.scale.setScalar(sc);
    n.userData = {
      nx:s[0], ny:s[1], z:s[2], r:[(Math.random()-.5)*.9, (Math.random()-.5)*1.3, (Math.random()-.5)*1.1],
      ph:Math.random()*10, appear:.15 + i*.09, burnAt:-1, burn:0, burnDur:R(1.5, 2.3),       // v8: no fly-in, the notes simply fade in where they float
      st:'float', fade:0, wait:0, p:new THREE.Vector3(), v:new THREE.Vector3(), rot:new THREE.Vector3(),
      // how this note falls: every bill flutters at its own pace, sways its own width and tumbles its own way
      w:R(1.1, 2.3), sway:R(.25, .65), term:R(.75, 1.3), spin:[R(-1.6, 1.6), R(-1.1, 1.1)], tilt:R(.35, .7), ph2:Math.random()*10
    };
    cloud.add(n); notes.push(n);
  });

  /* ---------------- the payoff: money comes back with friends (CTA) ---------------- */
  const FR = YS.mobile
    ? [[.84,.84,-4],[-.9,-.72,-4.6],[.82,-.62,-3.6],[.1,.9,-5]]
    : [[-.9,.66,-1.8],[.9,.72,-1.4],[-.97,.04,-.6],[.98,-.06,-2.6],[-.86,-.62,.2],[.88,-.58,-.4],[.34,.96,-5.2],[-.36,.96,-4.8]];
  const friends = FR.map((s, i) => {
    const n = makeNote(20 + i*3.1, false);
    n.scale.setScalar((YS.mobile ? .5 : .8) * (.85 + Math.random()*.4));
    n.userData = { nx:s[0], ny:s[1], z:s[2], ph:Math.random()*10, d:i*.06, fx:(Math.random()-.5)*1.6, prev:null,
      r:[(Math.random()-.5)*.8, (Math.random()-.5)*1.2, (Math.random()-.5)*1.0] };
    n.visible = false; scene.add(n); return n;
  });

  /* ---------------- the lens: barrel distortion, colour fringing, and a loupe that follows the cursor ---------------- */
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: YS.mobile ? 0 : 4 });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new THREE.ShaderMaterial({
    uniforms:{ tMap:{value:rt.texture}, uAspect:{value:1}, uK:{value:-.06}, uCA:{value:.0035}, uMouse:{value:new THREE.Vector2(.5,.5)}, uLens:{value:0}, uR:{value:.15} },
    vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader:`
      uniform sampler2D tMap; uniform float uAspect, uK, uCA, uLens, uR; uniform vec2 uMouse; varying vec2 vUv;
      vec2 barrel(vec2 uv, float k){ vec2 c = uv - .5; c.x *= uAspect; float r2 = dot(c, c); c *= 1. + k*r2; c.x /= uAspect; return c + .5; }
      void main(){
        vec2 uv = vUv;
        vec2 d = uv - uMouse; d.x *= uAspect; float r = length(d);
        float m = smoothstep(uR, uR*.35, r) * uLens;                 // inside the loupe
        float rim = smoothstep(uR*.72, uR, r) * (1. - smoothstep(uR, uR*1.08, r)) * uLens;
        d *= 1. - .34*m; d.x /= uAspect; uv = uMouse + d;             // magnify under the cursor
        float ca = uCA + rim*.018;
        vec4 g = texture2D(tMap, barrel(uv, uK));
        vec4 rr = texture2D(tMap, barrel(uv, uK - ca));
        vec4 b = texture2D(tMap, barrel(uv, uK + ca));
        float a = max(g.a, max(rr.a, b.a));
        vec3 col = vec3(rr.r, g.g, b.b);
        float ring = smoothstep(uR*.9, uR, r) * (1. - smoothstep(uR, uR*1.04, r)) * uLens * .5 * a;   // the loupe's rim only shows on the money
        gl_FragColor = vec4(col + vec3(ring), a);
      }`,
    depthTest:false, depthWrite:false, transparent:false, blending:THREE.NoBlending
  });
  const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat); postQuad.frustumCulled = false; postScene.add(postQuad);
  window.__yieldPost = { size(){ const s = new THREE.Vector2(); renderer.getDrawingBufferSize(s); rt.setSize(Math.max(4, s.x), Math.max(4, s.y)); postMat.uniforms.uAspect.value = (W || 1) / (H || 1); } };
  window.__yieldPost.size();
  let lx = .5, ly = .5, lensOn = 0;
  function present(t, vel){
    const U = postMat.uniforms;
    U.uK.value = -.06 - Math.min(vel, 1) * .08;                          // the glass bends harder when you scroll fast
    const want = (YS.fine && !YS.mobile && YS.pointerSeen) ? (1 - smooth(.05, .45, YS.heroOut || 0)) : 0;
    lensOn += (want - lensOn) * .08;
    lx += ((YS.pointer ? YS.pointer.x : .5) - lx) * .12; ly += ((YS.pointer ? YS.pointer.y : .5) - ly) * .12;
    U.uMouse.value.set(lx, ly); U.uLens.value = lensOn;
    if (YS.mobile){ renderer.setRenderTarget(null); renderer.render(scene, camera); return; }   // v8 phones: straight to screen, no lens pass
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  }

  /* ---------------- loop ---------------- */
  const clamp = (v,a=0,b=1) => Math.min(b, Math.max(a, v));
  const smooth = (e0, e1, x) => { const t = clamp((x-e0)/(e1-e0)); return t*t*(3-2*t); };
  const ease = t => 1 - Math.pow(1-t, 3);
  const T0 = performance.now();
  dispatchEvent(new Event('yield:gl-ready'));
  let mx = 0, my = 0, hidden = false, lastNow = performance.now(), released = false;

  function halfW(z){ return (10 - z) * TAN * camera.aspect; }
  function halfH(z){ return (10 - z) * TAN; }

  // adaptive quality: if the first frames are slow, drop the pixel ratio once
  let fN = 0, fT = 0, fLast = 0, degraded = false;
  function adapt(now){
    if (degraded) return;
    if (fLast){ fT += now - fLast; fN++; }
    fLast = now;
    if (fN >= 90){
      if (fT / fN > 24 && DPR > 1){ DPR = 1; UPR.value = 1; renderer.setPixelRatio(1); resize(true); degraded = true; }
      else if (fN > 400) degraded = true;
      fN = 0; fT = 0;
    }
  }
  /* a falling note: gravity eases it up to a terminal speed that changes as it tilts (paper flutters, it doesn't drop),
     it sways side to side and tumbles, and a hard swipe pushes it down faster */
  function dropFrom(n, top){
    const u = n.userData;
    if (top){
      u.z = YS.mobile ? R(-2.6, -1) : R(-4.5, .2);
      u.p.set(R(-.9, .9)*halfW(u.z), halfH(u.z) + R(.7, 1.6), u.z);
      u.v.set(0, -R(.4, .9), 0);
      u.rot.set(R(-1, 1), R(-1, 1), R(-.6, .6));
      u.fade = 1;
    } else { u.v.set(0, 0, 0); u.rot.set(n.rotation.x, n.rotation.y, n.rotation.z); }
    u.st = 'fall'; u.t0 = performance.now()/1000;
    u.burnAt = -1; u.burn = 0; u.burnDur = R(2, 3);
    const side = Math.floor(Math.random()*4), tt = Math.random();     // fire starts at a random point on one edge
    n.material.uniforms.uIgnite.value.set(side < 2 ? tt : side - 2, side < 2 ? side : tt);
    n.material.uniforms.uSeed.value = Math.random()*10;
  }
  function frame(){
    const now = performance.now(), dt = Math.min(.05, (now - lastNow) / 1000); lastNow = now;
    if (!YS.glOn && !YS.glCta){ if (!hidden){ canvas.style.visibility = 'hidden'; hidden = true; } return; }
    if (hidden){ canvas.style.visibility = 'visible'; hidden = false; }
    if (document.hidden) return;
    adapt(now);
    const t = (now - T0) / 1000;
    mx += (YS.mouse.x - mx) * .05; my += (YS.mouse.y - my) * .05;
    const vel = Math.min(Math.abs(YS.velocity || 0) * .015, 1.2);

    /* the notes float in the hero; the first swipe lets them go, and they keep falling through the leak */
    const b = YS.burn, ho = YS.heroOut;
    const atTop = ho < .02 && b <= 0;
    const rain = ho > .03 && b < .56;                // money keeps leaking down the screen through the pain lines
    if (!released && ho > .03){ released = true; notes.forEach(n => { const u = n.userData; u.wait = R(0, .45) + (u.ny + 1)*.08; }); }
    if (released && atTop) released = false;
    cloud.rotation.y = mx * .09; cloud.rotation.x = -my * .06;
    let anyNote = false;
    const push = Math.min(Math.abs(YS.velocity || 0) * .02, 2.4);   // a hard swipe pushes the money down faster
    for (const n of notes){
      const u = n.userData, U = n.material.uniforms;
      U.uTime.value = t + u.ph; U.uFlutter.value = 1 + vel;
      if (u.st === 'gone'){
        if (rain) dropFrom(n, true);
        else if (!released){ u.st = 'float'; u.fade = 0; u.z = SLOTS[notes.indexOf(n)][2]; }
        else { n.visible = false; continue; }
      }
      if (u.st === 'float'){
        if (t < u.appear){ n.visible = false; continue; }
        u.fade = Math.min(1, u.fade + dt/1.1);
        const x = u.nx * halfW(u.z), y = u.ny * halfH(u.z) - ho*viewH*.07;
        n.position.set(x + Math.sin(t*.35 + u.ph)*.12, y + Math.sin(t*.5 + u.ph)*.14, u.z + Math.sin(t*.3 + u.ph)*.2);
        n.rotation.set(u.r[0] + Math.sin(t*.4 + u.ph)*.12, u.r[1] + Math.sin(t*.33 + u.ph)*.18, u.r[2] + t*.03);
        U.uBlur.value.set(0, 0); U.uBurn.value = 0;
        if (released){ u.wait -= dt; if (u.wait <= 0){ u.p.copy(n.position); dropFrom(n, false); } }
      }
      if (b > .985 || (YS.pivot || 0) > 0){ n.visible = false; if (u.st === 'fall') u.st = 'gone'; continue; }
      if (u.st === 'fall'){
        const ft = now/1000 - u.t0, ph = ft*u.w + u.ph2, hz = halfH(u.z);
        const term = u.term * hz * .5 * (.7 + .6*Math.abs(Math.sin(ph))) * (1 + push);
        u.v.y += (-term - u.v.y) * Math.min(1, dt*1.8);
        const vx = Math.cos(ph) * u.sway * u.w * (.8 + .4*Math.sin(ph*.37 + u.ph));   // the sway, with a slow wobble so no two swings match
        u.v.x += (vx - u.v.x) * Math.min(1, dt*4);
        u.p.x += u.v.x*dt; u.p.y += u.v.y*dt;
        u.rot.x += u.spin[0]*dt*(1 + push*.5); u.rot.y += u.spin[1]*dt;
        n.position.copy(u.p);
        n.rotation.set(u.rot.x, u.rot.y, u.rot.z*.4 + Math.sin(ph)*u.tilt);
        // the burn: once the leak starts, each falling bill catches fire at its own moment and burns away as it keeps falling
        if (b > .03 && u.burnAt < 0) u.burnAt = now/1000 + R(.4, 1.8);
        const tb = u.burnAt > 0 ? clamp((now/1000 - u.burnAt) / u.burnDur, 0, 1.08) : 0;
        u.burn = Math.max(tb, smooth(.55, .86, b)*1.08);                      // scrolling fast still burns everything before the turn
        U.uBurn.value = u.burn;
        setBlur(n, u.v.x*(1 - Math.min(u.burn*3, .7)), u.v.y*(1 - Math.min(u.burn*3, .7)), 0);   // less smear once it's on fire, so the flame reads
        if (u.burn >= 1.07){ u.st = 'gone'; n.visible = false; continue; }
        if (u.p.y < -hz - 1.4 || Math.abs(u.p.x) > halfW(u.z) + 2.5){ u.st = 'gone'; n.visible = false; continue; }
      }
      U.uOpacity.value = smooth(0, 1, u.fade);
      n.visible = true; anyNote = true;
    }

    /* friends arrive as the closing section comes in */
    const cp = YS.cta || 0; let anyFriend = false;
    for (const n of friends){
      const u = n.userData, a = ease(clamp((cp*1.35 - u.d) / .8));
      n.visible = a > .001; if (!n.visible){ u.prev = null; continue; } anyFriend = true;
      const x = u.nx*halfW(u.z), y = u.ny*halfH(u.z);
      const px = u.fx*viewW*.5*(1-a) + x*a + Math.sin(t*.35 + u.ph)*.1, py = -viewH*.95*(1-a) + y*a + Math.sin(t*.5 + u.ph)*.12 + (YS.ctaOut || 0)*halfH(u.z)*2;
      n.position.set(px, py, u.z);
      n.rotation.set(u.r[0] + (1-a)*2.4 + Math.sin(t*.4 + u.ph)*.1, u.r[1] + (1-a)*-1.8 + Math.sin(t*.33 + u.ph)*.14, u.r[2] + (1-a)*1.5 + t*.02);
      if (u.prev && dt > 0) setBlur(n, (px - u.prev[0])/dt, (py - u.prev[1])/dt, 0); else n.material.uniforms.uBlur.value.set(0, 0);
      u.prev = [px, py];
      const U = n.material.uniforms; U.uOpacity.value = smooth(0, .2, a); U.uTime.value = t + u.ph; U.uFlutter.value = 1 + vel;
    }

    if (!anyNote && !anyFriend){ renderer.setRenderTarget(null); renderer.clear(); return; }
    present(t, vel);
  }
  if (window.gsap) gsap.ticker.add(frame);
  else (function loop(){ frame(); requestAnimationFrame(loop); })();
  window.__yieldGL = { renderer, scene };
}

/* ---------------- the note itself: The Bank of Guesswork ---------------- */
function drawNote(W){
  const H = Math.round(W / 2.3);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const k = W / 2048;
  const INK = '#1c1b1a';
  let seed = 11; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;

  // paper
  const g = x.createRadialGradient(W*.5, H*.5, H*.1, W*.5, H*.5, W*.6);
  g.addColorStop(0, '#EFEEEA'); g.addColorStop(1, '#D9D7D1');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(0,0,0,.035)'; x.lineWidth = 1*k;
  for (let i=0;i<1400;i++){ const px=rnd()*W, py=rnd()*H, a=rnd()*6.28, l=(4+rnd()*14)*k; x.beginPath(); x.moveTo(px,py); x.lineTo(px+Math.cos(a)*l, py+Math.sin(a)*l); x.stroke(); }

  // frames
  x.strokeStyle = INK; x.lineWidth = 4*k; x.strokeRect(26*k, 26*k, W-52*k, H-52*k);
  x.lineWidth = 1.2*k; x.strokeRect(40*k, 40*k, W-80*k, H-80*k);
  x.strokeRect(118*k, 118*k, W-236*k, H-236*k);

  // guilloche bands
  x.save(); x.beginPath(); x.rect(40*k, 40*k, W-80*k, H-80*k); x.rect(118*k, 118*k, W-236*k, H-236*k); x.clip('evenodd');
  x.lineWidth = 1.1*k; x.strokeStyle = 'rgba(28,27,26,.42)';
  for (let j=0;j<16;j++){
    x.beginPath();
    for (let px=40*k; px<=W-40*k; px+=3*k){ const py = 79*k + 30*k*Math.sin(px*.021/k + j*.39)*Math.sin(px*.0023/k + j*.8); px===40*k ? x.moveTo(px,py) : x.lineTo(px,py); }
    x.stroke(); x.beginPath();
    for (let px=40*k; px<=W-40*k; px+=3*k){ const py = H - 79*k + 30*k*Math.sin(px*.021/k + j*.39 + 1.3)*Math.sin(px*.0023/k + j*.8); px===40*k ? x.moveTo(px,py) : x.lineTo(px,py); }
    x.stroke(); x.beginPath();
    for (let py=40*k; py<=H-40*k; py+=3*k){ const px = 79*k + 30*k*Math.sin(py*.021/k + j*.39)*Math.sin(py*.004/k + j*.8); py===40*k ? x.moveTo(px,py) : x.lineTo(px,py); }
    x.stroke(); x.beginPath();
    for (let py=40*k; py<=H-40*k; py+=3*k){ const px = W - 79*k + 30*k*Math.sin(py*.021/k + j*.39 + 2)*Math.sin(py*.004/k + j*.8); py===40*k ? x.moveTo(px,py) : x.lineTo(px,py); }
    x.stroke();
  }
  x.restore();

  // background wave field
  x.save(); x.beginPath(); x.rect(120*k, 120*k, W-240*k, H-240*k); x.clip();
  x.strokeStyle = 'rgba(28,27,26,.07)'; x.lineWidth = 1*k;
  for (let j=0;j<46;j++){ x.beginPath(); for (let px=120*k; px<W-120*k; px+=4*k){ const py = 130*k + j*14*k + 10*k*Math.sin(px*.008/k + j*.3); px===120*k ? x.moveTo(px,py) : x.lineTo(px,py);} x.stroke(); }
  x.restore();

  // rosette medallion
  const cx = 1330*k, cy = H/2, R = 250*k;
  x.fillStyle = 'rgba(239,238,234,.9)'; x.beginPath(); x.arc(cx, cy, R*1.08, 0, 6.283); x.fill();
  x.strokeStyle = 'rgba(28,27,26,.2)'; x.lineWidth = 1*k;
  for (let j=0;j<64;j++){
    x.beginPath();
    for (let a=0; a<=6.2832; a+=.012){
      const r = R*(.7 + .28*Math.sin(12*a + j*.098)*Math.cos(3*a - j*.05));
      const px = cx + r*Math.cos(a + j*.0098), py = cy + r*Math.sin(a + j*.0098);
      a===0 ? x.moveTo(px,py) : x.lineTo(px,py);
    }
    x.closePath(); x.stroke();
  }
  x.fillStyle = '#EDECE8'; x.beginPath(); x.arc(cx, cy, R*.52, 0, 6.283); x.fill();
  x.strokeStyle = INK; x.lineWidth = 2*k; x.beginPath(); x.arc(cx, cy, R*.52, 0, 6.283); x.stroke();
  x.lineWidth = 1*k; x.beginPath(); x.arc(cx, cy, R*.46, 0, 6.283); x.stroke();
  // candle in the medallion
  x.fillStyle = INK; x.fillRect(cx - 14*k, cy - 10*k, 28*k, 78*k);
  x.beginPath(); const fx = cx, fy = cy - 22*k;
  x.moveTo(fx + 5*k, fy - 56*k);
  x.bezierCurveTo(fx + 12*k, fy - 40*k, fx + 17*k, fy - 20*k, fx + 16*k, fy - 6*k);
  x.bezierCurveTo(fx + 16*k, fy + 4*k, fx + 8*k, fy + 10*k, fx, fy + 10*k);
  x.bezierCurveTo(fx - 8*k, fy + 10*k, fx - 16*k, fy + 4*k, fx - 16*k, fy - 6*k);
  x.bezierCurveTo(fx - 16*k, fy - 22*k, fx - 4*k, fy - 40*k, fx + 5*k, fy - 56*k);
  x.fill();
  // ring text
  x.font = `500 ${21*k}px "Geist Mono", monospace`; x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle';
  const ring = 'UNACCOUNTED FOR · UNACCOUNTED FOR · UNACCOUNTED FOR · ';
  for (let i=0;i<ring.length;i++){ const a = -Math.PI/2 + i/ring.length*6.2832; x.save(); x.translate(cx + Math.cos(a)*R*.6, cy + Math.sin(a)*R*.6); x.rotate(a + Math.PI/2); x.fillText(ring[i], 0, 0); x.restore(); }

  // headings
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = INK;
  try { x.letterSpacing = `${6*k}px`; } catch(e){}
  x.font = `800 ${70*k}px Archivo, "Helvetica Neue", Arial, sans-serif`;
  x.fillText('THE BANK OF GUESSWORK', 170*k, 222*k);
  x.font = `500 ${24*k}px "Geist Mono", monospace`;
  try { x.letterSpacing = `${9*k}px`; } catch(e){}
  x.fillStyle = 'rgba(28,27,26,.75)';
  x.fillText('MARKETING BUDGET · SERIES 2026', 174*k, 268*k);
  try { x.letterSpacing = '0px'; } catch(e){}

  // big value
  x.fillStyle = INK;
  x.font = `800 ${250*k}px Archivo, "Helvetica Neue", Arial, sans-serif`;
  x.fillText('100', 160*k, 560*k);
  x.font = `italic 400 ${66*k}px "Instrument Serif", Georgia, serif`;
  x.fillText('One hundred, probably.', 170*k, 650*k);

  // corner values
  x.font = `800 ${88*k}px Archivo, "Helvetica Neue", Arial, sans-serif`; x.textAlign = 'right';
  x.fillText('100', W - 160*k, 222*k);
  x.fillText('100', W - 160*k, H - 150*k);

  // serials
  x.font = `600 ${32*k}px "Geist Mono", monospace`; x.fillStyle = '#3a3836'; x.textAlign = 'left';
  x.fillText('BG 2026 0000100 Y', 1640*k - 20*k, 470*k);
  x.textAlign = 'right'; x.fillText('BG 2026 0000100 Y', 1000*k, H - 158*k);

  // signature
  x.strokeStyle = INK; x.lineWidth = 2.4*k; x.beginPath();
  let sx = 1640*k, sy = 600*k; x.moveTo(sx, sy);
  for (let i=0;i<9;i++){ x.bezierCurveTo(sx + 18*k, sy - 40*k*rnd(), sx + 26*k, sy + 30*k*rnd(), sx + 36*k, sy - 6*k); sx += 30*k; }
  x.stroke();
  x.lineWidth = 1.2*k; x.beginPath(); x.moveTo(1630*k, 624*k); x.lineTo(1900*k, 624*k); x.stroke();
  x.font = `500 ${17*k}px "Geist Mono", monospace`; x.fillStyle = '#3a3836'; x.textAlign = 'left';
  x.fillText('CHIEF GUESSING OFFICER', 1630*k, 652*k);

  // microprint
  x.font = `500 ${13*k}px "Geist Mono", monospace`; x.fillStyle = 'rgba(28,27,26,.7)';
  const mp = 'THIS NOTE IS LEGAL TENDER FOR CLICKS, IMPRESSIONS AND VIBES. NOT REDEEMABLE FOR REVENUE. ';
  let line = ''; while (x.measureText(line).width < W) line += mp;
  x.fillText(line, 124*k, H - 124*k); x.fillText(line, 124*k, 134*k);
  return c;
}
