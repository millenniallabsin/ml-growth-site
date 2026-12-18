/* Yield — WebGL layer: floating notes, the burn, the curtain note, and the thrust line.
   Reads scroll state from window.YS (written by app.js). */
import * as THREE from 'three';

const YS = window.YS || { mobile:false, reduced:false };
const canvas = document.getElementById('gl');
if (!YS.reduced && canvas) start().catch(err => { console.warn('[yield gl]', err); canvas.style.display = 'none'; });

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

  /* ---------------- shaders ---------------- */
  const NOISE = `
    float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x), mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x), u.y); }
    float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return v; }
    float field(vec2 uv, vec2 ig, float seed){
      float n = fbm(uv*vec2(2.3,1.)*1.7 + seed*13.7);
      float d = length((uv-ig)*vec2(2.3,1.)) / 2.4;
      return n*.5 + d*.5;
    }`;
  const noteVS = `
    uniform float uBurn, uTime, uSeed, uFlutter; uniform vec2 uIgnite;
    varying vec2 vUv;
    ${NOISE}
    void main(){
      vUv = uv;
      float thr = mix(-.08, 1.05, uBurn);
      float d = field(uv, uIgnite, uSeed) - thr;
      vec3 p = position;
      p.z += (sin(uv.x*3.2 + uTime*1.4 + uSeed*6.)*.045 + sin(uv.y*2.5 + uTime*1.1 + uSeed*3.)*.03) * uFlutter;
      float curl = smoothstep(.14, 0., d) * step(0., d);
      p.z += curl * .16; p.y += curl * .03;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    }`;
  const noteFS = `
    uniform sampler2D uTex, uTexB; uniform float uBurn, uTime, uSeed, uOpacity; uniform vec2 uIgnite;
    varying vec2 vUv;
    ${NOISE}
    void main(){
      vec2 uv = vUv;
      vec3 col = gl_FrontFacing ? texture2D(uTex, uv).rgb : texture2D(uTexB, vec2(1.-uv.x, uv.y)).rgb*.94;
      float thr = mix(-.08, 1.05, uBurn);
      float d = field(uv, uIgnite, uSeed) - thr;
      float aa = fwidth(d)*1.5 + .0015;
      float alpha = smoothstep(0., aa, d);
      if (alpha <= .001) discard;
      float on = smoothstep(0., .04, uBurn);
      float flick = .72 + .28*vnoise(uv*38. + uTime*4.5);
      float glow = (1. - smoothstep(0., .028, d)) * on;
      float ch = (1. - smoothstep(.02, .1, d)) * on;
      float scorch = (1. - smoothstep(.07, .22, d)) * on;
      col = mix(col, col*vec3(.8,.62,.44), scorch*.75);
      col = mix(col, vec3(.07,.045,.03), ch*.95);
      vec3 fire = mix(vec3(1.,.27,.02), vec3(1.,.84,.5), glow*glow);
      col += fire * glow * 2.3 * flick;
      float speck = step(.9, vnoise(uv*150. + uSeed*20.)) * ch * (1.-glow) * (.5+.5*sin(uTime*7. + uv.x*60.));
      col += vec3(1.,.36,.05) * speck;
      float a = alpha * uOpacity;
      gl_FragColor = vec4(col*a, a);
    }`;
  const emberVS = `
    uniform float uBurn, uTime, uSeed, uSize, uPR, uLife; uniform vec2 uIgnite;
    attribute vec2 aUv; attribute float aRnd;
    varying float vAge; varying float vRnd;
    ${NOISE}
    void main(){
      float thr = mix(-.08, 1.05, uBurn);
      float age = (thr - field(aUv, uIgnite, uSeed)) / uLife;
      vAge = age; vRnd = aRnd;
      vec4 wp = modelMatrix * vec4(position, 1.);
      float a = clamp(age, 0., 1.);
      wp.y += a*(.45 + aRnd*1.3) + a*a*.7;
      wp.x += sin(a*5. + aRnd*40. + uTime*1.7)*.12*a + (aRnd-.5)*.8*a;
      wp.z += (fract(aRnd*7.31)-.5)*.9*a;
      vec4 mv = viewMatrix * wp;
      gl_Position = projectionMatrix * mv;
      float alive = step(0., age) * step(age, 1.);
      gl_PointSize = alive * uSize * uPR * (.35 + aRnd) * (1. - a*.55) * (10. / -mv.z);
      if (alive < .5) gl_Position = vec4(2., 2., 2., 1.);
    }`;
  const emberFS = `
    uniform float uTime, uOpacity;
    varying float vAge; varying float vRnd;
    void main(){
      vec2 c = gl_PointCoord - .5; float r = length(c);
      float disc = smoothstep(.5, 0., r), core = smoothstep(.2, 0., r);
      float a = clamp(vAge, 0., 1.);
      vec3 col = mix(vec3(1.,.9,.62), vec3(1.,.38,.05), smoothstep(0., .4, a));
      col = mix(col, vec3(.6,.1,.02), smoothstep(.55, 1., a));
      float fl = .55 + .45*sin(uTime*17. + vRnd*60.);
      float al = (disc*.8 + core*.6) * (1. - smoothstep(.55, 1., a)) * fl * uOpacity;
      gl_FragColor = vec4(col*al, al*.35);
    }`;

  const NW = 2.357;
  const noteGeo = new THREE.PlaneGeometry(NW, 1, 36, 16);
  function makeNote(seed, emberCount, emberSize){
    const mat = new THREE.ShaderMaterial({
      uniforms:{ uTex:{value:tex}, uTexB:{value:texB}, uBurn:{value:0}, uTime:{value:0}, uSeed:{value:seed}, uFlutter:{value:1}, uIgnite:{value:new THREE.Vector2(0,.5)}, uOpacity:{value:1} },
      vertexShader:noteVS, fragmentShader:noteFS, transparent:true, premultipliedAlpha:true, depthWrite:false, side:THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(noteGeo, mat);
    const pos = new Float32Array(emberCount*3), uvs = new Float32Array(emberCount*2), rnd = new Float32Array(emberCount);
    for (let i=0;i<emberCount;i++){
      const u = Math.random(), v = Math.random();
      uvs[i*2] = u; uvs[i*2+1] = v; rnd[i] = Math.random();
      pos[i*3] = (u-.5)*NW; pos[i*3+1] = (v-.5); pos[i*3+2] = 0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aUv', new THREE.BufferAttribute(uvs, 2));
    g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
    const emat = new THREE.ShaderMaterial({
      uniforms:{ uBurn:mat.uniforms.uBurn, uTime:mat.uniforms.uTime, uSeed:mat.uniforms.uSeed, uIgnite:mat.uniforms.uIgnite,
        uSize:{value:emberSize}, uPR:UPR, uOpacity:{value:1}, uLife:{value:.22} },
      vertexShader:emberVS, fragmentShader:emberFS, transparent:true, premultipliedAlpha:true, depthWrite:false, blending:THREE.AdditiveBlending
    });
    const pts = new THREE.Points(g, emat); pts.frustumCulled = false; pts.renderOrder = 2;
    mesh.add(pts); mesh.renderOrder = 1;
    return mesh;
  }

  /* ---------------- floating notes ---------------- */
  const cloud = new THREE.Group(); scene.add(cloud);
  const SLOTS = YS.mobile ? [
    [-.55,.8,-1.4],[.5,.72,-.4],[.02,.94,-3.6],[-.42,.58,-4.8],[.86,.56,-2.8],[.9,.92,-4.8]
  ] : [
    [.84,.46,.2],[-.84,.34,-.3],[.97,-.18,-1.3],[-.98,-.3,-1.1],[.8,-.66,-.2],[-.78,-.7,.1],
    [.6,.94,-3.4],[-.58,.95,-3.8],[.28,.98,-6.2],[-.2,-.95,-6.4],[.02,.99,-7.4]
  ];
  const notes = [];
  const order = SLOTS.map((_,i) => i).sort(() => Math.random()-.5);
  SLOTS.forEach((s, i) => {
    const n = makeNote(Math.random()*10, YS.mobile ? 120 : 240, YS.mobile ? 26 : 30);
    const sc = (YS.mobile ? .56 : .86) * (.85 + Math.random()*.45);
    n.scale.setScalar(sc);
    const side = Math.floor(Math.random()*4), t = Math.random();
    const ig = side===0 ? [t,0] : side===1 ? [t,1] : side===2 ? [0,t] : [1,t];
    n.material.uniforms.uIgnite.value.set(ig[0], ig[1]);
    n.userData = {
      nx:s[0], ny:s[1], z:s[2], r:[(Math.random()-.5)*.9, (Math.random()-.5)*1.3, (Math.random()-.5)*1.1],
      spin:[(Math.random()-.5)*2.2, (Math.random()-.5)*2.8, (Math.random()-.5)*3.2],
      ph:Math.random()*10, start:.03 + .5*order.indexOf(i)/(SLOTS.length-1), fall:.7 + Math.random()*.6,
      delay: i === 0 ? 0 : .7 + i*.075, from:[(Math.random()<.5?-1:1)*(1.4+Math.random()), 1.2+Math.random()*.8, -6 - Math.random()*6]
    };
    cloud.add(n); notes.push(n);
  });

  /* ---------------- the payoff: money comes back with friends (CTA) ---------------- */
  const FR = YS.mobile
    ? [[.84,.84,-4],[-.9,-.72,-4.6],[.82,-.62,-3.6],[.1,.9,-5]]
    : [[-.9,.66,-1.8],[.9,.72,-1.4],[-.97,.04,-.6],[.98,-.06,-2.6],[-.86,-.62,.2],[.88,-.58,-.4],[.34,.96,-5.2],[-.36,.96,-4.8]];
  const friends = FR.map((s, i) => {
    const n = makeNote(20 + i*3.1, 1, 1);
    n.children[0].visible = false;
    n.scale.setScalar((YS.mobile ? .5 : .8) * (.85 + Math.random()*.4));
    n.userData = { nx:s[0], ny:s[1], z:s[2], ph:Math.random()*10, d:i*.06, fx:(Math.random()-.5)*1.6,
      r:[(Math.random()-.5)*.8, (Math.random()-.5)*1.2, (Math.random()-.5)*1.0] };
    n.visible = false; scene.add(n); return n;
  });

  /* ---------------- ambient embers ---------------- */
  const AMB = YS.mobile ? 70 : 170;
  const ambGeo = new THREE.BufferGeometry();
  { const p = new Float32Array(AMB*3), r = new Float32Array(AMB*3);
    for (let i=0;i<AMB;i++){ r[i*3]=Math.random(); r[i*3+1]=Math.random(); r[i*3+2]=Math.random(); }
    ambGeo.setAttribute('position', new THREE.BufferAttribute(p,3)); ambGeo.setAttribute('aR', new THREE.BufferAttribute(r,3)); }
  const ambMat = new THREE.ShaderMaterial({
    uniforms:{ uTime:{value:0}, uView:{value:new THREE.Vector2()}, uAlpha:{value:0}, uPR:UPR, uMouse:{value:new THREE.Vector2(99,99)} },
    vertexShader:`
      uniform float uTime, uPR; uniform vec2 uView, uMouse; attribute vec3 aR; varying float vA; varying float vR;
      void main(){
        float z = (aR.z-.5)*4.;
        float span = uView.y*1.3;
        float y = mod(aR.y*span + uTime*(.18 + aR.x*.35), span) - span*.5;
        float x = (aR.x-.5)*uView.x*1.15 + sin(uTime*.6 + aR.y*20.)*.25;
        vec2 d = vec2(x,y) - uMouse; float l = length(d);
        vec2 push = d / max(l,.001) * smoothstep(1.4, 0., l) * .9;
        vec3 p = vec3(x + push.x, y + push.y, z);
        vec4 mv = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mv;
        vA = smoothstep(-.5, -.3, y/span) * (1.-smoothstep(.3, .5, y/span));
        vR = aR.z;
        gl_PointSize = uPR * (10. + aR.y*18.) * (10. / -mv.z);
      }`,
    fragmentShader:`
      uniform float uTime, uAlpha; varying float vA; varying float vR;
      void main(){
        float r = length(gl_PointCoord-.5); float disc = smoothstep(.5,0.,r);
        vec3 col = mix(vec3(1.,.42,.06), vec3(1.,.8,.5), vR*.6);
        float fl = .55 + .45*sin(uTime*9. + vR*70.);
        float a = disc * vA * uAlpha * fl;
        gl_FragColor = vec4(col*a, a*.3);
      }`,
    transparent:true, premultipliedAlpha:true, depthWrite:false, blending:THREE.AdditiveBlending
  });
  const amb = new THREE.Points(ambGeo, ambMat); amb.frustumCulled = false; amb.renderOrder = 3; scene.add(amb);

  /* ---------------- thrust: embers gather into one direction ---------------- */
  const TH = YS.mobile ? 800 : 1800;
  const thGeo = new THREE.BufferGeometry();
  { const p = new Float32Array(TH*3), t = new Float32Array(TH), r = new Float32Array(TH*3);
    for (let i=0;i<TH;i++){ t[i]=Math.random(); r[i*3]=Math.random(); r[i*3+1]=Math.random(); r[i*3+2]=Math.random(); }
    thGeo.setAttribute('position', new THREE.BufferAttribute(p,3)); thGeo.setAttribute('aT', new THREE.BufferAttribute(t,1)); thGeo.setAttribute('aR', new THREE.BufferAttribute(r,3)); }
  const CURVE = `
    vec2 curve(float t){
      float x = mix(-.47, .47, t) * uView.x;
      float y = mix(-.36, .42, pow(t, uPow)) * uView.y;
      return vec2(x, y);
    }`;
  const thMat = new THREE.ShaderMaterial({
    uniforms:{ uTime:{value:0}, uView:{value:new THREE.Vector2()}, uGather:{value:0}, uReveal:{value:0}, uAlpha:{value:0}, uLift:{value:0}, uPR:UPR, uPow:{value:YS.mobile ? 3.6 : 2.4} },
    vertexShader:`
      uniform float uTime, uGather, uReveal, uLift, uPR, uPow; uniform vec2 uView;
      attribute float aT; attribute vec3 aR; varying float vHead; varying float vT; varying float vG; varying float vR; varying float vVis;
      ${CURVE}
      void main(){
        float tt = fract(aT + uTime*.05);
        float head = max(uReveal, .02);
        float isHead = step(aR.y, .1);
        float tc = mix(min(tt, head), head, isHead);
        float onCurve = mix(step(tt, head), 1., isHead);
        vec2 c = curve(tc);
        vec2 dir = normalize(curve(min(tc+.01, 1.)) - c + 1e-5);
        vec2 nrm = vec2(-dir.y, dir.x);
        float hj = fract(aR.y*37.);
        float spread = mix(.05 + .05*tc, .05 + .2*hj, isHead);
        vec2 target = c + nrm*(aR.x-.5)*spread*2. - dir*isHead*fract(aR.z*13.)*.5;
        vec3 sc = vec3((aR.x-.5)*uView.x*1.1, (fract(aR.y + uTime*.02*(.5+aR.z)) - .5)*uView.y*1.1, (aR.z-.5)*3.);
        float g = smoothstep(0., 1., clamp(uGather*1.3 - aR.z*.3, 0., 1.));
        vec3 p = mix(sc, vec3(target, (aR.z-.5)*.15), g);
        p.y += uLift;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        vHead = isHead * g; vT = tt; vG = g; vR = aR.x;
        vVis = mix(1., onCurve, g);
        gl_PointSize = uPR * mix(10., mix(6. + 4.*tc, 7. + 9.*hj, isHead), g) * (10. / -mv.z);
      }`,
    fragmentShader:`
      uniform float uTime, uAlpha; varying float vHead; varying float vT; varying float vG; varying float vR; varying float vVis;
      void main(){
        float r = length(gl_PointCoord-.5); float disc = smoothstep(.5,0.,r);
        vec3 ember = mix(vec3(1.,.38,.05), vec3(1.,.6,.15), vT);
        vec3 gold = mix(vec3(1.,.7,.12), vec3(1.,.86,.28), vT);
        vec3 trail = mix(ember, gold, vG);
        vec3 col = mix(trail, vec3(1.,.95,.66), vHead);
        float fl = .65 + .35*sin(uTime*14. + vR*80.);
        float a = disc * uAlpha * fl * vVis * mix(smoothstep(0., .05, vT), .55, vHead) * mix(.55, 1., vG);
        gl_FragColor = vec4(col*a, a*.3);
      }`,
    transparent:true, premultipliedAlpha:true, depthWrite:false, blending:THREE.AdditiveBlending
  });
  const thrust = new THREE.Points(thGeo, thMat); thrust.frustumCulled = false; thrust.renderOrder = 4; scene.add(thrust);

  // a crisp core line under the particles
  const SEG = 220;
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG*3), 3));
  const lineMat = new THREE.LineBasicMaterial({ color:0xffd43b, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false });
  const coreLine = new THREE.Line(lineGeo, lineMat); coreLine.frustumCulled = false; scene.add(coreLine);
  const POW = YS.mobile ? 3.6 : 2.4;
  function curveJS(t){ return [ (-.47 + .94*t)*viewW, (-.36 + .78*Math.pow(t, POW))*viewH ]; }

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
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  }

  /* ---------------- loop ---------------- */
  const clamp = (v,a=0,b=1) => Math.min(b, Math.max(a, v));
  const smooth = (e0, e1, x) => { const t = clamp((x-e0)/(e1-e0)); return t*t*(3-2*t); };
  const ease = t => 1 - Math.pow(1-t, 3);
  const T0 = performance.now();
  const INTRO = .15;
  dispatchEvent(new Event('yield:gl-ready'));
  let mx = 0, my = 0, hidden = false;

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
  function frame(){
    if (!YS.glOn && !YS.glCta){ if (!hidden){ canvas.style.visibility = 'hidden'; hidden = true; } return; }
    if (hidden){ canvas.style.visibility = 'visible'; hidden = false; }
    if (document.hidden) return;
    const now = performance.now(); adapt(now);
    const t = (now - T0) / 1000;
    mx += (YS.mouse.x - mx) * .05; my += (YS.mouse.y - my) * .05;
    const vel = Math.min(Math.abs(YS.velocity || 0) * .015, 1.2);

    /* floating + burning notes */
    const b = YS.burn, ho = YS.heroOut;
    cloud.rotation.y = mx * .09; cloud.rotation.x = -my * .06;
    let anyNote = false;
    for (const n of notes){
      const u = n.userData;
      const local = clamp((b - u.start) / .3, 0, 1.35);
      const x = u.nx * halfW(u.z), y0 = u.ny * halfH(u.z);
      const fall = Math.pow(b, 1.25) * viewH * .55 * u.fall;
      const ar = ease(clamp((t - INTRO - u.delay) / 1.5));
      const fx = u.from[0]*viewW*.6, fy = u.from[1]*viewH*.6, fz = u.from[2];
      n.position.set(
        (x + Math.sin(t*.35 + u.ph)*.12)*ar + fx*(1-ar),
        (y0 + Math.sin(t*.5 + u.ph)*.14 + ho*viewH*.22 - fall)*ar + fy*(1-ar),
        (u.z + Math.sin(t*.3 + u.ph)*.2)*ar + fz*(1-ar)
      );
      n.rotation.set(
        u.r[0] + Math.sin(t*.4 + u.ph)*.12 + b*u.spin[0] + (1-ar)*2.2,
        u.r[1] + Math.sin(t*.33 + u.ph)*.18 + b*u.spin[1] + (1-ar)*-1.6,
        u.r[2] + t*.03 + b*u.spin[2] + (1-ar)*1.4
      );
      n.material.uniforms.uOpacity.value = smooth(0, .18, ar);
      const U = n.material.uniforms;
      U.uBurn.value = local; U.uTime.value = t + u.ph; U.uFlutter.value = 1 + vel + local*.8;
      n.visible = local < 1.34;
      if (n.visible) anyNote = true;
    }

    /* ambient embers: after the burn, through the calculator, fading as the thrust takes over */
    ambMat.uniforms.uTime.value = t;
    ambMat.uniforms.uView.value.set(viewW, viewH);
    ambMat.uniforms.uMouse.value.set(mx*viewW*.5, my*viewH*.5);
    const ambA = smooth(.55, .9, b) * (1 - smooth(.35, .75, YS.pivot));
    ambMat.uniforms.uAlpha.value = ambA;
    amb.visible = ambA > .01;

    /* thrust */
    const p = YS.pivot, out = YS.pivotOut;
    const gather = smooth(.05, .45, p), reveal = smooth(.15, .8, p);
    const thA = smooth(0, .15, p) * (1 - smooth(.5, 1, out));
    const lift = out * viewH;
    const TU = thMat.uniforms;
    TU.uTime.value = t; TU.uView.value.set(viewW, viewH); TU.uGather.value = gather; TU.uReveal.value = reveal;
    TU.uAlpha.value = thA; TU.uLift.value = lift;
    thrust.visible = thA > .01;
    const lp = lineGeo.attributes.position.array;
    for (let i=0;i<SEG;i++){ const [x,y] = curveJS(i/(SEG-1) * reveal); lp[i*3]=x; lp[i*3+1]=y+lift; lp[i*3+2]=0; }
    lineGeo.attributes.position.needsUpdate = true;
    lineMat.opacity = smooth(.45, .75, gather) * thA * .9;
    coreLine.visible = lineMat.opacity > .01;

    /* friends arrive as the closing section comes in */
    const cp = YS.cta || 0; let anyFriend = false;
    for (const n of friends){
      const u = n.userData, a = ease(clamp((cp*1.35 - u.d) / .8));
      n.visible = a > .001; if (!n.visible) continue; anyFriend = true;
      const x = u.nx*halfW(u.z), y = u.ny*halfH(u.z);
      n.position.set(u.fx*viewW*.5*(1-a) + x*a + Math.sin(t*.35 + u.ph)*.1, -viewH*.95*(1-a) + y*a + Math.sin(t*.5 + u.ph)*.12 + (YS.ctaOut || 0)*halfH(u.z)*2, u.z);
      n.rotation.set(u.r[0] + (1-a)*2.4 + Math.sin(t*.4 + u.ph)*.1, u.r[1] + (1-a)*-1.8 + Math.sin(t*.33 + u.ph)*.14, u.r[2] + (1-a)*1.5 + t*.02);
      const U = n.material.uniforms; U.uOpacity.value = smooth(0, .2, a); U.uTime.value = t + u.ph; U.uBurn.value = 0; U.uFlutter.value = 1 + vel;
    }

    if (!anyNote && !anyFriend && !amb.visible && !thrust.visible && ho > .99 && b > .99){ renderer.clear(); return; }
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
