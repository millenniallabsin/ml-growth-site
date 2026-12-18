"""Brand bitmaps for the site: favicons, app icons, the logo PNG used in structured data, and the share image.
Reads the vector paths from logo/ml.json. Run from the project root: python3 brand/make.py"""
import asyncio, os, json
from playwright.async_api import async_playwright
S = json.load(open('logo/ml.json'))
SUN = '#FFD43B'

def mark(fill, w):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="54 266 892 468" style="width:{w}px;display:block">'
            f'<path fill="{fill}" fill-rule="evenodd" d="{S["EM"]}"/></svg>')

def lockup(fg, h):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S["W"]} {S["H"]}" style="height:{h}px;display:block">'
            f'<path transform="translate(-54 -266)" fill="{fg}" fill-rule="evenodd" d="{S["EM"]}"/>'
            f'<path transform="{S["tw"]}" fill="{fg}" d="{S["WM"]}"/></svg>')

FONTS = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900'
         '&family=Geist:wght@300..700&family=Geist+Mono:wght@400..600&family=Instrument+Serif:ital@0;1&display=swap">')
sq = lambda n, w: (n, n, f'<body style="margin:0;background:#000;display:grid;place-items:center;height:{n}px">{mark("#fff", w)}</body>')
pages = {
    'apple-touch-icon.png': sq(180, 150),
    'icon-512.png': sq(512, 420),
    'favicon-32.png': sq(32, 30),
    'ml-mark.png': (1024, 1024, f'<body style="margin:0;background:transparent;display:grid;place-items:center;height:1024px">{mark("#fff", 940)}</body>'),
    'ml-logo.png': (1200, 420, f'<body style="margin:0;background:#fff;display:grid;place-items:center;height:420px">{lockup("#000", 150)}</body>'),
    'og.png': (1200, 630, f'''{FONTS}<body style="margin:0;background:#000;color:#fff;height:630px;width:1200px;overflow:hidden;position:relative;font-family:Geist,sans-serif">
  <div style="position:absolute;inset:auto -10% -45% -10%;height:80%;background:radial-gradient(50% 60% at 30% 100%, rgba(255,212,59,.16), transparent 70%)"></div>
  <div style="position:absolute;left:72px;top:64px">{lockup("#fff", 46)}</div>
  <div style="position:absolute;left:72px;bottom:120px;font:800 104px/0.9 Archivo;font-variation-settings:'wdth' 112;letter-spacing:-.035em">Money should<br>come back <span style="font:italic 400 112px/0.8 'Instrument Serif';letter-spacing:-.02em;color:{SUN}">with friends.</span></div>
  <div style="position:absolute;left:72px;bottom:58px;font:500 18px 'Geist Mono';letter-spacing:.06em;color:#8F8A85">PAID ADS · SEO · AEO · GEO · WEBSITES</div>
 </body>'''),
}

async def main():
    async with async_playwright() as p:
        proxy = os.environ.get('HTTPS_PROXY')
        b = await p.chromium.launch(proxy={'server': proxy} if proxy else None)
        for name, (w, h, html) in pages.items():
            pg = await b.new_page(viewport={'width': w, 'height': h}, ignore_https_errors=True)
            await pg.set_content('<!doctype html><html><head><meta charset="utf-8"></head>' + html + '</html>', wait_until='networkidle')
            await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(400)
            await pg.screenshot(path='brand/' + name, omit_background=(name == 'ml-mark.png'))
            await pg.close()
        await b.close()
asyncio.run(main())
