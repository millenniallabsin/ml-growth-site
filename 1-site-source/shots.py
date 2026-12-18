"""Section screenshots: python3 shots.py d|m [tag]  -> /tmp/claude-0/s_{tag}_NN.png"""
import asyncio, os, sys
os.makedirs('/tmp/claude-0', exist_ok=True)
from playwright.async_api import async_playwright
sys.path.insert(0, '.')
from e2e import forward
SHOTS = [('#top',0,1.2),('#top',.5,0),('#problem',.3,0),('#problem',1.25,0),('#problem',2.2,0),('#pivot',.4,0),('#pivot',1.9,0),
         ('#services',0,0),('.journey__pin',0,0),('.journey__pin',.72,0),('.journey__pin',2.1,0),('.journey__pin',4.3,0),('.journey__pin',5.6,0),('.journey__pin',6.1,0),
         ('#problems',0,0),('#problems',.55,0),('#ai-search',0,0),('#ai-search',.7,5),('#receipts',0,0),('#receipts',.6,0),('#work',.2,0),('#clarity',1.6,0),
         ('#how-we-work',0,0),('#how-we-work',.8,0),('#team',0,0),('#team',.8,0),('#fit',0,0),('#fit',.8,0),('#faq',0,0),('#start',0,0),('#start',.8,0),('#start',1.6,0),('footer',0,0)]
async def main(w, h, mobile, tag):
    async with async_playwright() as p:
        proxy = os.environ.get('HTTPS_PROXY')
        b = await p.chromium.launch(args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'], proxy={'server': proxy} if proxy else None)
        ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile, ignore_https_errors=True, timezone_id='Asia/Kolkata', device_scale_factor=1)
        pg = await ctx.new_page(); await pg.route('https://yield.test/**', forward)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('console:' + m.text) if m.type in ('error','warning') else None)
        await pg.goto('https://yield.test/', wait_until='networkidle'); await pg.wait_for_timeout(3000)
        only = set(int(x) for x in sys.argv[3].split(',')) if len(sys.argv) > 3 else None
        for i, (s, extra, wait) in enumerate(SHOTS):
            if only is not None and i not in only: continue
            y = await pg.evaluate(f"(() => {{ const e = document.querySelector('{s}'); const sp = e.closest('.pin-spacer'); return (sp || e).getBoundingClientRect().top + scrollY; }})()")
            await pg.evaluate(f"window.__lenis ? window.__lenis.scrollTo({y} + innerHeight*{extra}, {{immediate:true}}) : scrollTo(0, {y} + innerHeight*{extra})")
            await pg.wait_for_timeout(int(1300 + wait*1000))
            await pg.screenshot(path=f'/tmp/claude-0/s_{tag}_{i:02d}.png')
        print(tag, 'errors', errs[:8])
        await b.close()
mode = sys.argv[1]; tag = sys.argv[2] if len(sys.argv) > 2 else mode
asyncio.run(main(*((1440,900,False) if mode=='d' else (1280,720,False) if mode=='s' else (390,844,True)), tag))
