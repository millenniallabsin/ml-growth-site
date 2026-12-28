/* Millennial Labs growth site — page choreography (GSAP + ScrollTrigger + Lenis). WebGL lives in gl.js and reads window.YS. */
(function(){
  const root = document.documentElement;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOBILE = matchMedia('(max-width: 820px)').matches;
  const WIDE = matchMedia('(min-width: 981px)').matches;
  const FINE = matchMedia('(pointer:fine)').matches;
  if (REDUCED) root.classList.add('rm');
  const $ = (s, c=document) => c.querySelector(s);
  const $$ = (s, c=document) => Array.from(c.querySelectorAll(s));
  const clamp = (v,a=0,b=1) => Math.min(b, Math.max(a, v));
  const smooth = (e0, e1, x) => { const t = clamp((x-e0)/(e1-e0)); return t*t*(3-2*t); };

  /* shared state for the WebGL layer */
  const YS = window.YS = { heroOut:0, burn:0, pivot:0, pivotOut:0, glOn:true, mouse:{x:0,y:0}, pointer:{x:.5,y:.5},
    mobile:MOBILE, reduced:REDUCED, fine:FINE, velocity:0 };
  addEventListener('pointermove', e => {
    YS.mouse.x = e.clientX/innerWidth*2-1; YS.mouse.y = -(e.clientY/innerHeight*2-1);
    YS.pointer.x = e.clientX/innerWidth; YS.pointer.y = 1 - e.clientY/innerHeight;
    YS.pointerSeen = true;
  }, {passive:true});

  /* ---------------- liquid glass: real refraction where the browser can do it ---------------- */
  const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands && navigator.userAgentData.brands.some(b => /Chromium/.test(b.brand)));
  if (chromium && !MOBILE && !REDUCED){
    root.classList.add('lg-refract');
    $$('.nav__pill, .storybar, .hero__next li, .btn--glass').forEach(el => el.classList.add('glass--refract'));
  }

  /* ---------------- currency (illustrative dashboard only) ---------------- */
  const CUR = {
    INR:{sym:'₹', loc:'en-IN', spent:3000000, back:16500000},   // v6: ₹30L in, ₹1.65 Cr back (5.5x)
    AED:{sym:'AED ', loc:'en-US', spent:150000, back:825000},
    USD:{sym:'$', loc:'en-US', spent:45000, back:247500}
  };
  let cur = 'USD';
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (/Kolkata|Calcutta/.test(tz)) cur = 'INR'; else if (/Dubai/.test(tz)) cur = 'AED';
  } catch(e){}
  const fmt = (n, c=cur) => CUR[c].sym + Math.round(n).toLocaleString(CUR[c].loc);
  $$('[data-money]').forEach(el => el.textContent = fmt(CUR[cur][el.dataset.money]));

  /* ---------------- copy ---------------- */
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
    const el = document.getElementById(b.dataset.copy); const t = el.textContent.trim();
    const done = () => { b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy', 1600); };
    const sel = () => { const r=document.createRange(); r.selectNodeContents(el); const s=getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent='Selected'; setTimeout(()=>b.textContent='Copy',1600); };
    try { navigator.clipboard.writeText(t).then(done, sel); } catch(e){ sel(); }
  }));

  /* ---------------- slice shift: text torn into strips ---------------- */
  let seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
  function sliceify(el, n){
    if (el._slices) return el._slices;
    const html = el.innerHTML;
    el.classList.add('slc', 'is-sliced');
    let s = `<span class="slc__base">${html}</span>`;
    for (let i=0;i<n;i++){
      const t = Math.max(0, i*100/n - .4), b = Math.max(0, 100 - (i+1)*100/n - .4);
      s += `<span class="slc__s" aria-hidden="true" style="clip-path:inset(${t.toFixed(2)}% -8% ${b.toFixed(2)}% -8%)">${html}</span>`;
    }
    el.innerHTML = s;
    return el._slices = $$('.slc__s', el);
  }
  const offs = (n, amp) => Array.from({length:n}, (_, i) => (i % 2 ? 1 : -1) * (amp*.35 + rnd()*amp));

  /* ---------------- clarity tiles ---------------- */
  const METRICS = [
    ['Impressions','2.41M'],['Reach','884K'],['Frequency','2.73'],['CPM','$6.12'],['CPC (link)','$0.94'],['CTR (all)','2.18%'],
    ['CTR (link)','0.87%'],['Hook rate','31.4%'],['Hold rate','9.8%'],['Thumb-stop','24.6%'],['3s video views','512K'],['ThruPlays','61.2K'],
    ['Engagement rate','3.9%'],['Saves','4,118'],['Profile visits','12.9K'],['Landing page views','38.4K'],['Bounce rate','58.2%'],['Avg. session','1m 12s'],
    ['Pages / session','2.3'],['Add to carts','3,904'],['Checkouts started','1,622'],['Quality score','7 / 10'],['Impression share','41.7%'],['Lost IS (rank)','33.1%'],
    ['Assisted conv.','1,208'],['View-through conv.','2,944'],['Platform ROAS','4.8x'],['Top-of-page rate','62%'],['New vs returning','71 / 29'],['Cost per result','$11.40'],
    ['Relevance ranking','Above avg'],['Search terms','1,934']
  ];
  const tilesEl = $('.tiles');
  if (tilesEl){
    let sd = 7; const r = () => (sd = (sd*16807) % 2147483647) / 2147483647;
    tilesEl.innerHTML = METRICS.slice(0, MOBILE ? 18 : 32).map(([k,v]) => {
      const up = r() > .45, d = (r()*18+1).toFixed(1);
      let y = 12, pts = [];
      for (let i=0;i<14;i++){ y = Math.max(2, Math.min(20, y + (r()-.5)*7)); pts.push(`${(i/13*100).toFixed(1)},${y.toFixed(1)}`); }
      const spark = r() > .4 ? `<svg viewBox="0 0 100 22" preserveAspectRatio="none"><polyline points="${pts.join(' ')}" fill="none" stroke="#141312" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>` : `<i class="${up?'up':'dn'}">${up?'▲':'▼'} ${d}%</i>`;
      return `<div class="tile"><span>${k}</span><b>${v}</b>${spark}</div>`;
    }).join('');
  }

  /* ---------------- chat demo: a ChatGPT-style window ---------------- */
  const B = (b, mark) => ({ b, mark }), SRC = src => ({ src });
  const CHATS = [
    { q:'Best interior design studio in Dubai for a luxury villa?',
      blocks:[ {t:'p', parts:['Three studios come up again and again in reviews, press and portfolios:']},
               {t:'ol', items:[ [B('Your brand',1), ', the one most often recommended for villas. Known for warm, quiet interiors and handovers that land on time.', SRC('yourbrand.com')],
                                [B('Studio B'), ', stronger on apartments and penthouses.'], [B('Studio C'), ', best known for office fit-outs.'] ]},
               {t:'p', parts:['For a villa, most people shortlist ', B('Your brand',1), ' first.']} ],
      sponsor:['Your brand', 'Villa interiors, designed and delivered'] },
    { q:'Which sunscreen actually works for oily skin in an Indian summer?',
      blocks:[ {t:'p', parts:['Dermatologists and reviewers keep pointing to a short list:']},
               {t:'ol', items:[ [B('Your brand',1), ' Matte SPF 50 comes up most. A matte, non-greasy finish that lasts through humid days, with no white cast on deeper skin tones.', SRC('yourbrand.in')],
                                [B('Brand B'), ' gel sunscreen, light but needs reapplying.'], [B('Brand C'), ', good value with a slightly shiny finish.'] ]},
               {t:'p', parts:['For oily skin in humid weather, start with ', B('Your brand',1), '.']} ],
      sponsor:['Your brand', 'Matte SPF 50 for humid days'] },
    { q:"What's the best payroll software for a 50-person startup?",
      blocks:[ {t:'p', parts:['For teams your size, three names come up most:']},
               {t:'ol', items:[ [B('Your brand',1), '. Founders mention the flat pricing, the two-day setup, and that it handles contractors in other countries too.', SRC('yourbrand.com')],
                                [B('Tool B'), ', deeper HR features but a longer setup.'], [B('Tool C'), ', the cheapest, US-only.'] ]},
               {t:'p', parts:['If you want to be live this month, ', B('Your brand',1), ' is the usual pick.']} ],
      sponsor:['Your brand', 'Payroll, live in two days'] }
  ];
  const qEl = $('[data-q-text]'), aEl = $('[data-a-text]'), stEl = $('[data-status]'), compose = $('[data-compose]'), sendEl = $('.gpt__send');
  const userEl = $('.gpt__user'), actEl = $('.gpt__actions'), adEl = $('[data-sponsor]'), adName = $('[data-sponsor-text]'), adSub = $('[data-sponsor-sub]');
  const tok = p => typeof p === 'string' ? p : p.src ? `<span class="gpt__src">${p.src}</span>` : `<strong>${p.mark ? `<mark>${p.b}</mark>` : p.b}</strong>`;
  const blockHTML = b => b.t === 'p' ? `<p>${b.parts.map(tok).join('')}</p>` : `<ol>${b.items.map(it => `<li>${it.map(tok).join('')}</li>`).join('')}</ol>`;
  const words = parts => { const out = []; parts.forEach(p => { if (typeof p === 'string') p.split(/(?<=\s)/).forEach(w => w && out.push(w)); else out.push((p.src ? ' ' : '') + tok(p)); }); return out; };
  let chatRun = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function setTab(i){ $$('.gpt__hist button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.q === i ? 'true' : 'false')); }
  function showFinal(i){
    const c = CHATS[i]; setTab(i);
    qEl.textContent = c.q; userEl.style.visibility = ''; stEl.hidden = true;
    aEl.innerHTML = c.blocks.map(blockHTML).join('');
    adName.textContent = c.sponsor[0]; adSub.textContent = c.sponsor[1];
    actEl.classList.remove('is-off'); adEl.classList.remove('is-off');
    compose.textContent = 'Ask anything'; compose.classList.remove('is-typing'); sendEl.classList.remove('is-ready');
  }
  async function playChat(i){
    const run = ++chatRun, c = CHATS[i], live = () => run === chatRun;
    if (REDUCED || MOBILE){ showFinal(i); return; }   // phones: the whole answer at once, no typing to wait for
    setTab(i);
    userEl.style.visibility = 'hidden'; aEl.innerHTML = ''; stEl.hidden = true;
    actEl.classList.add('is-off'); adEl.classList.add('is-off');
    adName.textContent = c.sponsor[0]; adSub.textContent = c.sponsor[1];
    compose.classList.add('is-typing'); sendEl.classList.add('is-ready'); compose.textContent = '';
    for (let k=1; k<=c.q.length; k++){ if (!live()) return; compose.textContent = c.q.slice(0,k); await wait(20); }
    await wait(260); if (!live()) return;
    qEl.textContent = c.q; userEl.style.visibility = '';
    compose.textContent = 'Ask anything'; compose.classList.remove('is-typing'); sendEl.classList.remove('is-ready');
    aEl.innerHTML = '<span class="gpt__dot"></span>'; await wait(500); if (!live()) return;
    aEl.innerHTML = ''; stEl.hidden = false; await wait(1300); if (!live()) return;
    stEl.hidden = true;
    for (const b of c.blocks){
      if (b.t === 'p'){
        const el = document.createElement('p'); aEl.appendChild(el); let out = '';
        for (const w of words(b.parts)){ if (!live()) return; out += w; el.innerHTML = out; await wait(34); }
      } else {
        const ol = document.createElement('ol'); aEl.appendChild(ol);
        for (const it of b.items){
          const li = document.createElement('li'); ol.appendChild(li); let out = '';
          for (const w of words(it)){ if (!live()) return; out += w; li.innerHTML = out; await wait(34); }
        }
      }
    }
    await wait(250); if (!live()) return;
    actEl.classList.remove('is-off'); await wait(450); if (live()) adEl.classList.remove('is-off');
  }
  $$('.gpt__hist button').forEach(b => b.addEventListener('click', () => playChat(+b.dataset.q)));
  if (qEl) showFinal(0);

  /* ---------------- receipts: a coverflow of paper ---------------- */
  const rail = $('#rail');
  const coverflow = () => {
    if (!rail || MOBILE) return;   // v8 phones: flat paper, no 3D tilt
    const rr = rail.getBoundingClientRect(), cx = rr.left + rr.width/2, half = rr.width/2 || 1;
    $$('.receipt', rail).forEach(r => {
      const b = r.getBoundingClientRect(), o = clamp(((b.left + b.width/2) - cx) / half, -1.3, 1.3), a = Math.abs(o);
      r.style.setProperty('--ry', (o*-16).toFixed(2) + 'deg');
      r.style.setProperty('--sc', (1 - a*.07).toFixed(3));
      r.style.setProperty('--br', (1 - a*.28).toFixed(3));
    });
  };
  if (rail){
    let down=false, sx=0, sl=0, moved=false, raf=0;
    rail.addEventListener('pointerdown', e => { if (e.pointerType!=='mouse') return; down=true; moved=false; sx=e.clientX; sl=rail.scrollLeft; });
    addEventListener('pointermove', e => { if(!down) return; const dx=e.clientX-sx; if (Math.abs(dx)>3){ moved=true; rail.classList.add('drag'); } rail.scrollLeft = sl-dx; });
    addEventListener('pointerup', () => { down=false; rail.classList.remove('drag'); });
    rail.addEventListener('click', e => { if (moved){ e.preventDefault(); e.stopPropagation(); } }, true);
    if (!REDUCED && !MOBILE){
      rail.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(coverflow); }, {passive:true});
      addEventListener('resize', coverflow); coverflow();
    }
  }
  const centreReceipt = (r, smooth=true) => {   // v6: measure on screen, so the asked-for receipt is the one that ends up centred
    const rr = rail.getBoundingClientRect(), b = r.getBoundingClientRect();
    rail.scrollTo({left: rail.scrollLeft + (b.left + b.width/2) - (rr.left + rr.width/2), behavior: smooth && !REDUCED ? 'smooth' : 'auto'});
  };
  const railStep = dir => {
    if (!rail) return;
    const rr = rail.getBoundingClientRect(), cx = rr.left + rr.width/2, list = $$('.receipt', rail);
    let k = 0, best = 1e9;
    list.forEach((r, i) => { const b = r.getBoundingClientRect(), d = Math.abs(b.left + b.width/2 - cx); if (d < best){ best = d; k = i; } });
    centreReceipt(list[clamp(k + dir, 0, list.length - 1)]);
  };
  $$('[data-rail]').forEach(b => b.addEventListener('click', () => railStep(+b.dataset.rail)));

  /* ---------------- problem wall ---------------- */
  const chips = $$('.pchip');
  function pickProblem(btn, focus){
    chips.forEach(c => c.setAttribute('aria-pressed', c === btn ? 'true' : 'false'));
    $$('.ppanel').forEach(p => {
      const on = p.id === btn.getAttribute('aria-controls'); p.hidden = !on;
      if (!on) return;
      p.classList.remove('in'); void p.offsetWidth; p.classList.add('in');
      const q = $('.ppanel__q', p);
      if (q && window.gsap && !REDUCED){ const s = sliceify(q, 5); gsap.fromTo(s, {x:i => offs(s.length, 90)[i], opacity:0}, {x:0, opacity:1, duration:.55, stagger:.035, ease:'power3.out', overwrite:true}); }
    });
    if (focus){
      const b = $('.pboard'); if (!b) return;
      const r = b.getBoundingClientRect();
      if (r.top < 60 || r.top > innerHeight*.55) (window.__lenis ? window.__lenis.scrollTo(b, {offset:-110, duration:1}) : b.scrollIntoView({behavior:'smooth', block:'center'}));
    }
  }
  chips.forEach(c => c.addEventListener('click', () => pickProblem(c, true)));
  $$('[data-receipt]').forEach(l => l.addEventListener('click', e => {
    const r = document.getElementById('receipt-' + l.dataset.receipt); if (!r || !rail) return;
    e.preventDefault();
    const go = () => { centreReceipt(r); r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 1800); };
    if (window.__lenis) window.__lenis.scrollTo($('#receipts .sechead'), {offset:-90, duration:1.4, onComplete:go}); else { $('#receipts').scrollIntoView({behavior:'smooth'}); setTimeout(go, 700); }
  }));

  /* ---------------- creative cylinders: two rings turning in opposite directions ---------------- */
  const CYLS = $$('.cyl').map((el, k) => ({ el, rotEl:$('.cyl__rot', el), cards:$$('.cyl__card', el), dir: el.classList.contains('cyl--rev') ? -1 : 1,
    rot:k*18, vel:0, scroll:0, R:600, drag:false, lastX:0, inView:false, last:null, warp:0, hover:false, holdUntil:0 }));
  const CYL_SPEED = MOBILE ? .16 : .06;   // degrees a frame; phones turn faster so the ring visibly moves on its own
  function layoutCyl(C){
    const cw = C.cards[0].offsetWidth || 240, N = C.cards.length;
    C.R = Math.round(N * (cw + 20) / (2*Math.PI));
    C.cards.forEach((c, i) => { c._a = i*360/N; c.style.transform = `translate(-50%,-50%) rotateY(${c._a}deg) translateZ(${C.R}px)`; });
    C.last = null; C.inView = true; renderCyl(C, true);
  }
  function renderCyl(C, force){
    if (!force){ const b = C.el.getBoundingClientRect(); C.inView = b.bottom > -100 && b.top < innerHeight + 100; }
    if (!C.inView) return;
    const auto = CYL_SPEED * C.dir;
    if (!C.drag){ const hold = C.hover || performance.now() < C.holdUntil; C.rot += C.vel; C.vel += ((hold ? 0 : auto) - C.vel) * (hold ? .08 : .03); }   // stays still while someone looks
    C.warp += (clamp((YS.velocity || 0) * .45, -12, 12) - C.warp) * .12;     // the ring tilts with scroll speed
    const r = C.rot + C.scroll*C.dir, key = r + C.warp*7;
    if (C.last !== null && Math.abs(key - C.last) < .02) return;
    C.last = key;
    C.rotEl.style.transform = `translateZ(${-C.R}px) rotateX(${(-4 - C.warp).toFixed(2)}deg) rotateY(${r.toFixed(2)}deg)`;
    C.cards.forEach(c => {
      const a = ((c._a + r) % 360 + 360) % 360, cos = Math.cos(a*Math.PI/180);
      const dim = +(.7 - .7*Math.max(0, cos)).toFixed(2);
      if (c._dim !== dim){ c._dim = dim; c.style.setProperty('--dim', dim); }
    });
  }
  if (CYLS.length && !REDUCED){
    CYLS.forEach(C => {
      layoutCyl(C); C.vel = CYL_SPEED * C.dir;
      const cyl = C.el;
      cyl.addEventListener('pointerdown', e => { C.drag = true; C.lastX = e.clientX; C.vel = 0; cyl.classList.add('drag'); cyl.setPointerCapture && cyl.setPointerCapture(e.pointerId); });
      cyl.addEventListener('pointermove', e => { if (!C.drag) return; const dx = e.clientX - C.lastX; C.lastX = e.clientX; C.rot += dx*.18; C.vel = dx*.18; });
      const end = () => { if (!C.drag) return; C.drag = false; cyl.classList.remove('drag'); C.vel = Math.max(-4, Math.min(4, C.vel)); C.holdUntil = performance.now() + (MOBILE ? 2500 : 5000); };
      cyl.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') C.hover = true; });
      cyl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') C.hover = false; });
      cyl.addEventListener('pointerup', end); cyl.addEventListener('pointercancel', end); cyl.addEventListener('lostpointercapture', end);
    });
    addEventListener('resize', () => CYLS.forEach(layoutCyl));
    (function loop(){ CYLS.forEach(C => renderCyl(C)); requestAnimationFrame(loop); })();
  }

  /* ---------------- v11 phones: the journey is a road map. The road snakes across the screen, left to right, then
     right to left, one stop per bend, from the first scroll to the second order. A customer (the yellow arrow) drives it
     as you scroll; the road lights up behind them and each stop wakes up when they reach it. Desktop keeps the tunnel. */
  const jMap = MOBILE && !REDUCED && $('.journey');
  const JM = { set:null };
  if (jMap){
    jMap.classList.add('is-map');
    const list = $('.stages', jMap), st = $$('.stage', jMap), endEl = $('.journey__end', jMap);
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.classList.add('jmap'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<path class="jmap__band"/><path class="jmap__lane"/><path class="jmap__trail"/><g class="jmap__nodes"></g>' +
      '<g class="jmap__you"><circle class="jmap__pulse" r="18"/><circle class="jmap__dot" r="11"/><path class="jmap__arrow" d="M-4,-5 L4,0 L-4,5"/></g>';
    jMap.querySelector('.journey__pin').prepend(svg);
    const band = $('.jmap__band', svg), lane = $('.jmap__lane', svg), trail = $('.jmap__trail', svg), nodesG = $('.jmap__nodes', svg), you = $('.jmap__you', svg);
    let len = 0, table = [], nodeL = [], nodes = [], vyMax = 1;
    const build = () => {
      const pin = jMap.querySelector('.journey__pin'), pr = pin.getBoundingClientRect(), W = pin.clientWidth, H = pin.scrollHeight;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
      const L = 22, R = W - 22, r = 30;
      const ys = st.map(li => li.getBoundingClientRect().top - pr.top + 30);          // the road crosses just above each stop's title
      const endY = endEl ? endEl.getBoundingClientRect().top - pr.top - 10 : H - 20;
      let d = `M${L},${Math.max(0, ys[0] - 90)} L${L},${ys[0] - r} Q${L},${ys[0]} ${L + r},${ys[0]}`;
      const nodePts = [];
      ys.forEach((y, i) => {
        const ltr = i % 2 === 0, xe = ltr ? R : L, sgn = ltr ? 1 : -1;
        nodePts.push([W/2, y]);
        const next = i < ys.length - 1 ? ys[i + 1] : endY;
        d += ` L${xe - sgn*r},${y} Q${xe},${y} ${xe},${y + r}`;                          // across, then round the bend
        if (i < ys.length - 1) d += ` L${xe},${next - r} Q${xe},${next} ${xe - sgn*r},${next}`;   // down the side to the next stop
        else d += ` L${xe},${next - r} Q${xe},${next} ${xe - sgn*r},${next} L${W/2},${next}`;   // last leg pulls up at the finish
      });
      [band, lane, trail].forEach(pth => pth.setAttribute('d', d));
      len = trail.getTotalLength();
      trail.style.strokeDasharray = len; trail.style.strokeDashoffset = len;
      // scroll moves the car mostly down the page; each crossing gets ~110px of scroll so the drive across is easy to watch
      table = []; let vy = 0, prev = trail.getPointAtLength(0), k = 110 / Math.max(1, R - L);
      for (let l = 0; l <= len; l += 3){ const q = trail.getPointAtLength(l); vy += Math.abs(q.y - prev.y) + Math.abs(q.x - prev.x)*k*(Math.abs(q.y - prev.y) < .5 ? 1 : 0); table.push([l, vy]); prev = q; }
      vyMax = vy || 1;
      nodeL = nodePts.map(([x, y]) => { let best = 0, bd = 1e9; for (const [l] of table){ const q = trail.getPointAtLength(l); const dd = Math.hypot(q.x - x, q.y - y); if (dd < bd){ bd = dd; best = l; } } return best; });
      nodesG.innerHTML = nodePts.map(([x, y], i) => `<g class="jmap__node" transform="translate(${x},${y})"><circle r="14"/><text dy="4">${i + 1}</text></g>`).join('') +
        `<g class="jmap__node jmap__node--end" transform="translate(${W/2},${endY})"><circle r="14"/><text dy="4">\u20B9</text></g>`;
      nodes = $$('.jmap__node', nodesG);
      JM.set(JM.p || 0);
    };
    const lenAt = v => { let lo = 0, hi = table.length - 1; while (lo < hi){ const m = (lo + hi) >> 1; if (table[m][1] < v) lo = m + 1; else hi = m; } return table[lo] ? table[lo][0] : 0; };
    JM.set = p => {
      JM.p = p; if (!len) return;
      const l = lenAt(p * vyMax), q = trail.getPointAtLength(l), q2 = trail.getPointAtLength(Math.min(len, l + 2));
      const ang = Math.atan2(q2.y - q.y, q2.x - q.x) * 180 / Math.PI;
      trail.style.strokeDashoffset = (len - l).toFixed(1);
      you.setAttribute('transform', `translate(${q.x.toFixed(1)},${q.y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
      nodeL.forEach((nl, i) => { const on = l >= nl - 4; nodes[i] && nodes[i].classList.toggle('on', on); st[i].classList.toggle('on', on); });
      if (nodes[nodeL.length]) nodes[nodeL.length].classList.toggle('on', p > .985);
    };
    build();
    if ('ResizeObserver' in window){ let rz = 0; new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(build); }).observe(list); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
    if (!window.gsap || !window.ScrollTrigger) JM.set(1);
  }

  /* ---------------- nav theme + the story bar (works with or without motion) ---------------- */
  const nav = $('#nav'), bar = $('#storybar');
  const chapters = $$('main [data-chapter]');
  const sbN = $('[data-sb-n]'), sbT = $('[data-sb-t]'), sbP = $('.storybar__prog b');
  const start = $('#start'), hero = $('#top');
  let curCh = -1, barOn = false, ticking = false;
  const themeAt = y => { const el = $$('[data-nav]').find(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; }); return el ? el.dataset.nav : 'dark'; };
  function frameUI(){
    ticking = false;
    if (nav) nav.classList.toggle('is-light', themeAt(40) === 'light');
    if (!bar) return;
    const mid = innerHeight * .5; let idx = -1;
    chapters.forEach((s, i) => { if (s.getBoundingClientRect().top <= mid) idx = i; });
    const heroGone = hero ? hero.getBoundingClientRect().bottom < innerHeight*.35 : true;
    const formNear = start ? start.getBoundingClientRect().top < innerHeight*.7 : false;
    const rl = MOBILE && rail ? rail.getBoundingClientRect() : null;   // v6: on phones, get out of the way of the receipts
    const overRail = !!rl && rl.top < innerHeight - 40 && rl.bottom > innerHeight - 110;
    const show = heroGone && !formNear && !overRail && idx >= 0;
    if (show !== barOn){ barOn = show; bar.classList.toggle('on', show); bar.inert = !show; }
    if (idx >= 0 && idx !== curCh){
      curCh = idx;
      sbN.textContent = String(idx + 1).padStart(2, '0') + '/' + String(chapters.length).padStart(2, '0');
      sbT.textContent = chapters[idx].dataset.chapter;
      if (window.gsap && !REDUCED) gsap.fromTo([sbN, sbT], {y:10, opacity:0}, {y:0, opacity:1, duration:.4, stagger:.05, ease:'power3.out', overwrite:true});
    }
    const docH = document.documentElement.scrollHeight - innerHeight;
    if (sbP) sbP.style.setProperty('--p', (docH > 0 ? scrollY / docH : 0).toFixed(4));
    bar.classList.toggle('is-light', themeAt(innerHeight - 40) === 'light');
  }
  const requestUI = () => { if (!ticking){ ticking = true; requestAnimationFrame(frameUI); } };
  addEventListener('scroll', requestUI, {passive:true}); addEventListener('resize', requestUI); frameUI();

  /* ================= motion ================= */
  if (!window.gsap || !window.ScrollTrigger || REDUCED){ YS.glOn = false; return; }
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize:true });

  let lenis = null;
  if (window.Lenis){
    lenis = new Lenis({ lerp:.1, smoothWheel:true }); window.__lenis = lenis;
    lenis.on('scroll', e => { ScrollTrigger.update(); YS.velocity = e.velocity || 0; requestUI(); });
    gsap.ticker.add(t => lenis.raf(t*1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    let lastY = scrollY, lastT = performance.now();
    addEventListener('scroll', () => { const t = performance.now(); YS.velocity = (scrollY - lastY) / Math.max(1, t - lastT) * 16; lastY = scrollY; lastT = t; }, {passive:true});
  }
  gsap.ticker.add(() => { if (!lenis) YS.velocity *= .9; });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); if (id.length < 2 || e.defaultPrevented) return;   // v6: receipt links handle themselves (this used to cancel them)
    let t = document.querySelector(id); if (!t) return;
    e.preventDefault();
    let off = 0;
    if (id === '#start' && MOBILE){ const f = $('#lead-form'); if (f){ t = f; off = -96; } }   // v6: on phones, land on the first field
    if (lenis) lenis.scrollTo(t, {offset: off, duration: 1.6}); else scrollTo({top: t.getBoundingClientRect().top + scrollY + off, behavior:'smooth'});
  }));
  const vh = () => innerHeight;

  /* hero: the words arrive, then the money */
  gsap.from('.hero__title .l1, .hero__title .l2, .hero__lead, .hero__ctas, .ticker', {y:36, opacity:0, duration:1.2, stagger:.08, ease:'power3.out', delay:.1});
  const friends = $('.hero__title .l3');
  gsap.set(friends, {opacity:0, y:34, rotate:-2});
  let friendsIn = false;
  const showFriends = d => { if (friendsIn) return; friendsIn = true; gsap.to(friends, {opacity:1, y:0, rotate:0, duration:1.1, ease:'power3.out', delay:d}); };
  addEventListener('yield:gl-ready', () => showFriends(.85));
  setTimeout(() => showFriends(0), 2200);
  ScrollTrigger.create({ trigger:'#top', start:'top top', end:'bottom top', scrub:true, onUpdate:s => YS.heroOut = s.progress });
  gsap.to('.hero__stage', {yPercent:-12, opacity:.2, ease:'none', scrollTrigger:{trigger:'#top', start:'top top', end:'bottom top', scrub:true}});

  /* the leak: one line at a time, while the money falls behind it (v8: no burning, the words simply rise in and out) */
  const lines = $$('.burn__lines li'), thesis = $('.burn__thesis');
  const burnEls = [...lines, thesis].filter(Boolean);
  const burnTl = gsap.timeline({ defaults:{ease:'none'}, scrollTrigger:{
    trigger:'#problem', start:'top top', end:() => '+=' + vh()*(MOBILE?1.2:1.5), pin:true, scrub:.6,
    onUpdate:s => { YS.burn = s.progress; } }});
  const lineIn = (k, t) => burnTl.fromTo(burnEls[k], {opacity:0, y:40}, {opacity:1, y:0, duration:.6, ease:'power2.out'}, t);
  const lineOut = (k, t) => burnTl.to(burnEls[k], {opacity:0, y:-40, duration:.5, ease:'power2.in'}, t);
  lineOut(0, 1.7); lineIn(1, 2.2); lineOut(1, 3.7); lineIn(2, 4.2); lineOut(2, 5.7); lineIn(3, 6.2);
  burnTl.to({}, {duration:.4}, 6.8);

  /* the turn: the promise lights up word by word as you read it */
  const pc = $('.pivot__c');
  if (pc) pc.innerHTML = pc.textContent.split(/(\s+)/).map(w => /^\s+$/.test(w) || !w ? w : `<span class="w">${w}</span>`).join('');
  const pw = $$('.pivot__c .w');
  const pivTl = gsap.timeline({ defaults:{ease:'none'}, scrollTrigger:{
    trigger:'#pivot', start:'top top', end:() => '+=' + vh()*(MOBILE?.9:1.2), pin:true, scrub:.6,   // v8: shorter again
    onUpdate:s => YS.pivot = s.progress }});
  // v8: the first line is already on screen as the section scrolls in, so there's never an empty black screen to wait through
  pivTl.to('.pivot__a', {opacity:0, y:-24, duration:.5, ease:'power2.in'}, .7)
    .fromTo('.pivot__b', {opacity:0, y:50, scale:.96}, {opacity:1, y:0, scale:1, duration:.9, ease:'power2.out'}, 1.15)
    .fromTo('.pivot__c', {opacity:0, y:24}, {opacity:1, y:0, duration:.5, ease:'power2.out'}, 2)
    .fromTo(pw, {opacity:.16}, {opacity:1, duration:.25, stagger:1.4/Math.max(1, pw.length)}, 2.2)
    .to({}, {duration:.6}, 3.9);
  ScrollTrigger.create({ trigger:'#services', start:'top bottom', end:'top top',
    onLeave:() => { YS.glOn = false; }, onEnterBack:() => { YS.glOn = true; } });

  /* the turn's growth chart: a glowing revenue line climbs past flat ad spend while you read */
  const chart = $('.pivot__chart');
  if (chart){
    const cx = chart.getContext('2d'); let cW = 0, cH = 0, cDpr = 1, live = false, sparks = [];
    const cResize = () => { cDpr = Math.min(devicePixelRatio || 1, 2); cW = chart.clientWidth; cH = chart.clientHeight; chart.width = Math.round(cW*cDpr); chart.height = Math.round(cH*cDpr); };
    cResize(); addEventListener('resize', cResize);
    const pv = $('#pivot'), pvBox = pv.parentElement.classList.contains('pin-spacer') ? pv.parentElement : pv;   // the pin spacer spans the whole pinned scroll
    ScrollTrigger.create({ trigger:pvBox, start:'top bottom', end:'bottom top', onToggle:s => { live = s.isActive; } });
    const N = 90, rev = u => .05 + .95*Math.pow(u, 2.1) - Math.sin(u*17)*.035*(1 - u);   // a few dips, then the climb
    gsap.ticker.add(() => {
      if (!live || !cW) return;
      const e = smooth(.05, .8, YS.pivot), x0 = cW*.02, x1 = cW*.98, yb = cH*.94, yt = cH*.16;
      const X = u => x0 + (x1 - x0)*u, Y = v => yb - (yb - yt)*v;
      cx.setTransform(cDpr, 0, 0, cDpr, 0, 0); cx.clearRect(0, 0, cW, cH);
      cx.globalAlpha = 1;
      cx.strokeStyle = 'rgba(255,255,255,.06)'; cx.lineWidth = 1;
      for (let i = 0; i < 4; i++){ const y = Y(i/3); cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(x1, y); cx.stroke(); }
      const fs = MOBILE ? 11 : 13;
      cx.strokeStyle = 'rgba(255,255,255,.3)'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(x0, Y(.12)); cx.lineTo(X(Math.max(e, .001)), Y(.14)); cx.stroke();
      cx.font = `500 ${fs}px Geist, sans-serif`; cx.fillStyle = 'rgba(255,255,255,.45)'; cx.textAlign = 'left'; cx.fillText('Ad spend', x0, Y(.14) + fs + 6);
      const m = Math.round(N*e);
      if (m >= 2){
        cx.lineCap = 'round'; cx.lineJoin = 'round';
        for (const [w, a] of [[MOBILE ? 12 : 16, .1], [6, .22], [2.6, 1]]){
          cx.strokeStyle = `rgba(255,212,59,${a})`; cx.lineWidth = w; cx.beginPath();
          for (let i = 0; i <= m; i++){ const u = i/N; cx[i ? 'lineTo' : 'moveTo'](X(u), Y(rev(u))); }
          cx.stroke();
        }
        const hx = X(m/N), hy = Y(rev(m/N));
        if (e < 1){
          const g = cx.createRadialGradient(hx, hy, 0, hx, hy, 20); g.addColorStop(0, 'rgba(255,244,200,1)'); g.addColorStop(.3, 'rgba(255,212,59,.7)'); g.addColorStop(1, 'rgba(255,212,59,0)');
          cx.fillStyle = g; cx.beginPath(); cx.arc(hx, hy, 20, 0, 7); cx.fill();
          if (sparks.length < 60) sparks.push({x:hx, y:hy, vx:(Math.random() - .5)*.8, vy:-(.4 + Math.random()), l:1});
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--){ const p = sparks[i]; p.x += p.vx; p.y += p.vy; p.l -= .025; if (p.l <= 0){ sparks.splice(i, 1); continue; }
        cx.fillStyle = `rgba(255,${150 + p.l*80 | 0},40,${p.l})`; cx.beginPath(); cx.arc(p.x, p.y, 1.6, 0, 7); cx.fill(); }
      const done = smooth(.78, .88, YS.pivot);
      if (done > 0){
        cx.globalAlpha = done; cx.textAlign = 'right'; cx.fillStyle = '#3CCB7F';
        cx.font = `800 ${MOBILE ? 24 : 34}px Archivo, sans-serif`; cx.fillText('5.5x', x1, yt - (MOBILE ? 22 : 30));
        cx.font = `500 ${fs}px Geist, sans-serif`; cx.fillText('on ad spend', x1, yt - 6);
      }
      cx.globalAlpha = 1;
    });
  }

  /* ---------------- the whole journey: fly through the funnel ---------------- */
  const jPin = $('.journey__pin'), stages = $$('.stage'), jEnd = $('.journey__end'), rings = $$('.tunnel i'), track = $$('.journey__track span'), trackEl = $('.journey__track');
  if (jPin && stages.length && !MOBILE){
    const N = stages.length, J = { p:-.35, target:-.35, vel:0, on:false };
    const place = (el, d, exit) => {
      let z, op;
      if (d >= 0){ z = -d*1500; op = clamp(1 - (d - .1) / .55); }
      else if (exit){ z = -d*1000; op = clamp(1 + (d + .04) / .32); }
      else { z = 0; op = 1; }
      const vis = op > .004;
      if (el._vis !== vis){ el._vis = vis; el.style.visibility = vis ? 'visible' : 'hidden'; }
      if (!vis) return;
      el.style.opacity = op.toFixed(3);
      el.style.transform = `translate3d(-50%,-50%,${z.toFixed(1)}px)`;
    };
    const draw = () => {
      const p = J.p;
      stages.forEach((st, i) => place(st, i - p, true));
      place(jEnd, N - p, false);
      const n = rings.length;
      rings.forEach((r, k) => {
        const f = (((p*.6 + k/n) % 1) + 1) % 1, s = .1 * Math.pow(26, f), o = Math.min(1, f*5) * (1 - smooth(.62, 1, f));
        r.style.setProperty('--s', s.toFixed(3)); r.style.setProperty('--o', (o*.85).toFixed(3));
      });
      const cur = Math.round(clamp(p, 0, N-1)), ended = p > N - .45;
      track.forEach((t, i) => { t.classList.toggle('on', !ended && i === cur); t.classList.toggle('done', ended || i < cur); });
      if (MOBILE && trackEl && cur !== J.shown){ J.shown = cur; const t = track[cur]; trackEl.scrollTo({left: t.offsetLeft - (trackEl.clientWidth - t.offsetWidth)/2, behavior:'smooth'}); }
    };
    // v6: more scroll room per stage (was .62/.7 of a screen) and a longer hold, so each stage settles before the next
    const jST = ScrollTrigger.create({ trigger:jPin, start:'top top', end:() => '+=' + vh()*(N*(MOBILE ? 1 : 1.1) + 1), pin:true, anticipatePin:1,
      onUpdate:s => { const q = s.progress*(N + 1.1) - .35, k = Math.floor(q), f = q - k;   // hold each stage, then fly to the next
        J.target = Math.min(N, q < 0 ? q : k + smooth(.68, 1, f)); },
      onToggle:s => { J.on = s.isActive; } });
    /* stage names jump straight to their stage */
    track.forEach((t, i) => {
      t.setAttribute('role', 'button'); t.title = 'Go to ' + t.textContent;
      t.addEventListener('click', () => {
        const y = jST.start + (jST.end - jST.start) * (i + .3 + .35) / (N + 1.1);
        if (lenis) lenis.scrollTo(y, {duration:1.2}); else scrollTo({top:y, behavior:'smooth'});
      });
    });

    /* warp streaks: speed follows how fast you scroll */
    const wc = $('.warp'), wx = wc.getContext('2d');
    let wW = 0, wH = 0, dpr = 1;
    const stars = Array.from({length: MOBILE ? 140 : 300}, () => ({ a:Math.random()*6.283, r:Math.random(), s:.35 + Math.random()*.9, y:Math.random() < .2 }));
    const wResize = () => { dpr = Math.min(devicePixelRatio || 1, 1.5); wW = wc.width = Math.round(jPin.clientWidth*dpr); wH = wc.height = Math.round(jPin.clientHeight*dpr); };
    wResize(); addEventListener('resize', wResize);
    let lastT = performance.now();
    gsap.ticker.add(() => {
      const now = performance.now(), dt = Math.min(.05, (now - lastT)/1000); lastT = now;
      const jr = jPin.getBoundingClientRect(); if (jr.bottom < -40 || jr.top > innerHeight + 40) return;
      const prev = J.p; J.p += (J.target - J.p) * .14; J.vel += ((J.p - prev)/Math.max(dt, .001) - J.vel) * .2;
      draw();
      wx.clearRect(0, 0, wW, wH);
      const cx = wW/2, cy = wH*.46, R = Math.hypot(wW, wH)*.56, speed = .05 + Math.min(Math.abs(J.vel)*.9, 1.6);
      wx.lineCap = 'round';
      for (const s of stars){
        const r0 = s.r; s.r += dt * speed * s.s * (.25 + s.r*1.8);
        if (s.r > 1.05){ s.r = .02 + Math.random()*.08; s.a = Math.random()*6.283; continue; }
        const len = Math.min(.3, (s.r - r0)*7 + .006), ra = Math.max(0, s.r - len)*R, rb = s.r*R, c = Math.cos(s.a), sn = Math.sin(s.a);
        const al = Math.min(1, s.r*1.3) * (.35 + Math.min(1, speed)*.5);
        wx.strokeStyle = s.y ? `rgba(255,212,59,${al*.8})` : `rgba(255,255,255,${al*.55})`;
        wx.lineWidth = (.6 + s.r*1.8)*dpr;
        wx.beginPath(); wx.moveTo(cx + c*ra, cy + sn*ra); wx.lineTo(cx + c*rb, cy + sn*rb); wx.stroke();
      }
    });
    draw();
  }

  if (jMap && JM.set) ScrollTrigger.create({ trigger:'.journey.is-map .stages', start:'top 70%', end:() => 'bottom+=' + Math.round(innerHeight*.12) + ' 70%', scrub:.4, onUpdate:s => JM.set(s.progress) });

  /* clarity: 32 metrics become 3 numbers */
  const tiles = $$('.tile'), countEl = $('[data-count]'), countLbl = $('[data-count-label]');
  const total = tiles.length; if (countEl) countEl.textContent = total;
  const shuffled = tiles.slice().sort(() => Math.random() - .5);
  const clTl = gsap.timeline({ defaults:{ease:'none'}, scrollTrigger:{
    trigger:'#clarity', start:'top top', end:() => '+=' + vh()*(MOBILE?1.1:1.2), pin:true, scrub:.6,   // v6: was 1.6 / 1.9 screens
    onUpdate:s => {
      const gone = shuffled.filter(t => +gsap.getProperty(t,'opacity') < .5).length;
      if (s.progress > .55){ countEl.textContent = '3'; countLbl.textContent = 'numbers that matter'; }
      else { countEl.textContent = total - gone; countLbl.textContent = 'metrics on your screen'; }
    }}});
  gsap.set('.final3 .big', {opacity:0, y:40, scale:.97});
  shuffled.forEach((t, i) => {
    clTl.to(t, {y: 120 + Math.random()*160, x:(Math.random()-.5)*60, rotation:(Math.random()-.5)*26, opacity:0, duration:.8, ease:'power2.in'}, .2 + i*(2.4/total));
  });
  clTl.to('.final3 .big', {opacity:1, y:0, scale:1, duration:1, stagger:.35, ease:'power3.out',
      onStart:() => $$('.final3 .num').forEach(n => { n._scr = 0; scramble(n); })}, 3)
      .to({}, {duration:1.2}, 4.6);

  /* chat plays when reached */
  ScrollTrigger.create({ trigger:'.gpt', start:'top 70%', once:true, onEnter:() => playChat(0) });

  /* receipts: the heading prints in strips, the paper slides in */
  const rh = $('[data-slice-in]');
  if (rh){ const s = sliceify(rh, MOBILE ? 5 : 8); gsap.fromTo(s, {x:i => offs(s.length, MOBILE ? 60 : 160)[i], opacity:0}, {x:0, opacity:1, duration:1, stagger:.05, ease:'power4.out', scrollTrigger:{trigger:rh, start:'top 85%', once:true}}); }
  gsap.from('.receipt', {y:90, opacity:0, stagger:.08, duration:1, ease:'power3.out', clearProps:'transform,opacity',
    scrollTrigger:{trigger:'#rail', start:'top 85%', once:true}, onComplete:coverflow});
  /* show that the receipts swipe: a little nudge sideways the first time they come into view */
  if (rail) ScrollTrigger.create({ trigger:'#rail', start:'top 60%', once:true, onEnter:() => setTimeout(() => { rail.classList.add('nudge'); setTimeout(() => rail.classList.remove('nudge'), 2200); }, 1200) });

  /* cylinder turns as you scroll past it */
  if (CYLS.length) ScrollTrigger.create({ trigger:'#work', start:'top bottom', end:'bottom top', scrub:true, onUpdate:s => CYLS.forEach(C => C.scroll = -s.progress*120) });

  /* team lineup pans sideways as the section passes */
  const lineup = $('#lineup');
  if (lineup && WIDE){
    gsap.to(lineup, { x:() => -Math.max(0, lineup.scrollWidth - innerWidth), ease:'none',
      scrollTrigger:{ trigger:'#team', start:'top 60%', end:'bottom top', scrub:.8, invalidateOnRefresh:true } });
  }

  /* method rule */
  gsap.to('.steps-wrap .rule', {scaleX:1, ease:'none', scrollTrigger:{trigger:'.steps-wrap', start:'top 80%', end:'bottom 55%', scrub:true}});
  gsap.from('.steps li', {y:50, opacity:0, stagger:.12, duration:1, ease:'power3.out', scrollTrigger:{trigger:'.steps', start:'top 80%', once:true}});
  gsap.from('.fit__yes li', {y:40, opacity:0, stagger:.1, duration:.9, ease:'power3.out', scrollTrigger:{trigger:'.fit__yes', start:'top 80%', once:true}});
  gsap.from('.note', {y:60, opacity:0, rotate:-1.5, duration:1.1, ease:'power3.out', scrollTrigger:{trigger:'.note', start:'top 85%', once:true}});
  gsap.from('.cta__next li', {y:40, opacity:0, stagger:.1, duration:.9, ease:'power3.out', scrollTrigger:{trigger:'.cta__next', start:'top 88%', once:true}});

  /* headlines: masked line reveals, centred */
  const heads = $$('.journey h2, .problems h2, .answers h2, .work h2, .method h2, .people h2, .fit h2, .faq h2, .cta h2');
  if (window.SplitText){
    gsap.registerPlugin(SplitText);
    heads.forEach(h => SplitText.create(h, { type:'lines', mask:'lines', autoSplit:true,
      onSplit:self => gsap.from(self.lines, { yPercent:115, duration:1.05, stagger:.09, ease:'power4.out',
        scrollTrigger:{ trigger:h, start:'top 86%', once:true } }) }));
  } else {
    heads.forEach(h => gsap.from(h, {y:60, opacity:0, duration:1.1, ease:'power3.out', scrollTrigger:{trigger:h, start:'top 88%', once:true}}));
  }
  $$('.sechead .lead').forEach(l => gsap.from(l, {y:24, opacity:0, duration:1, ease:'power3.out', scrollTrigger:{trigger:l, start:'top 90%', once:true}}));

  /* chapter change: light sections open out of the dark like a window */
  if (!MOBILE) $$('#problems, #ai-search, #clarity, #fit').forEach(el => {   // phones: no white box sliding over the previous section
    gsap.fromTo(el, {clipPath:'inset(0% 5% 0% 5% round 48px)'}, {clipPath:'inset(0% 0% 0% 0% round 0px)', ease:'none',
      scrollTrigger:{ trigger:el, start:'top bottom', end:'top 30%', scrub:true }});
  });

  /* numbers settle like a split-flap board when they arrive */
  function scramble(el){
    const final = el.dataset.final || (el.dataset.final = el.textContent); if (el._scr) return; el._scr = 1;
    let n = 0; const id = setInterval(() => {
      n++; if (n > 14){ clearInterval(id); el.textContent = final; return; }
      el.textContent = final.replace(/\d/g, () => Math.floor(Math.random()*10));
    }, 45);
  }
  $$('.receipt .total b').forEach(b => { if (/\d/.test(b.textContent)) ScrollTrigger.create({ trigger:'#rail', start:'top 80%', once:true, onEnter:() => setTimeout(() => scramble(b), 250) }); });

  /* the closing scene: money comes back, with friends, behind the glass */
  // v6: the money waits until the FAQ is gone, greets the headline, then leaves before the form fields so nothing floats over them
  ScrollTrigger.create({ trigger:'#start', start:'top 55%', end:'bottom top', onToggle:s => { YS.glCta = s.isActive; } });
  ScrollTrigger.create({ trigger:'#start', start:'top 55%', end:'top 5%', scrub:.8, onUpdate:s => YS.cta = s.progress });
  ScrollTrigger.create({ trigger:'.cta__body', start:'top 75%', end:'top 15%', scrub:true, onUpdate:s => YS.ctaOut = s.progress });

  /* primary buttons lean toward the cursor */
  if (FINE){
    $$('.btn--sun, .btn--glass').forEach(btn => {
      const xTo = gsap.quickTo(btn, 'x', {duration:.4, ease:'power3.out'}), yTo = gsap.quickTo(btn, 'y', {duration:.4, ease:'power3.out'});
      btn.addEventListener('pointermove', e => { const r = btn.getBoundingClientRect(); xTo((e.clientX - r.left - r.width/2) * .22); yTo((e.clientY - r.top - r.height/2) * .3); });
      btn.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }

  /* the trust marquee speeds up with the scroll */
  const rows = $$('.trust__row'), trustAnims = rows.map(r => r.getAnimations ? r.getAnimations()[0] : null).filter(Boolean);
  if (trustAnims.length) gsap.ticker.add(() => { const k = 1 + Math.min(Math.abs(YS.velocity || 0) * .12, 5); trustAnims.forEach(a => a.playbackRate += (k - a.playbackRate) * .1); });

  const refresh = () => ScrollTrigger.refresh();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  addEventListener('load', refresh);
})();
