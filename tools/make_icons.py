"""Render the app icons from the pony renderer itself (a pony head on a
pastel rainbow tile). Run from the repo root:  python tools/make_icons.py"""
import asyncio, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = """<!doctype html><html><body style="margin:0;background:transparent">
<script src="%s"></script>
<div id=i></div><script>
const p = Object.assign({}, US.specials.get('aurora'), {wings:'none', acc:[]});
const head = US.pony.svg(p, {view:'head', size:512, aura:false, shadow:false});
window.mk = (pad, round) => {
  const s = 512, inner = s - pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd0ec"/><stop offset=".5" stop-color="#e6d4ff"/><stop offset="1" stop-color="#c8ecff"/></linearGradient>
  <radialGradient id="gl" cx=".55" cy=".45" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
  <rect width="${s}" height="${s}" rx="${round}" fill="url(#bg)"/><circle cx="280" cy="230" r="220" fill="url(#gl)"/>
  <g fill="#fff"><path d="M70 90q0-22 22-22-22 0-22-22 0 22-22 22 22 0 22 22z"/><path d="M440 400q0-16 16-16-16 0-16-16 0 16-16 16 16 0 16 16z"/><path d="M90 420q0-10 10-10-10 0-10-10 0 10-10 10 10 0 10 10z" opacity=".8"/></g>
  ${head.replace('<svg ', `<svg x="${pad}" y="${pad}" width="${inner}" height="${inner}" `)}</svg>`;
};
</script></body></html>"""

async def main():
    out = ROOT / 'icons'
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--mute-audio'])
        pg = await b.new_page(viewport={'width': 512, 'height': 512})
        await pg.goto((ROOT / 'index.html').as_uri())  # a file:// origin, so the script tag can load
        await pg.set_content(PAGE % (ROOT / 'ponies.js').as_uri())
        svg = await pg.evaluate("mk(26, 112)")
        (out / 'icon.svg').write_text(svg, encoding='utf-8')
        for name, size, pad, rnd in [('icon-512.png', 512, 26, 112), ('icon-192.png', 192, 26, 112), ('apple-touch-icon.png', 180, 20, 0), ('icon-maskable-512.png', 512, 70, 0)]:
            s = await pg.evaluate(f"mk({pad}, {rnd})")
            await pg.set_viewport_size({'width': size, 'height': size})
            await pg.evaluate("s => { document.body.innerHTML = s; const v = document.body.firstElementChild; v.setAttribute('width', innerWidth); v.setAttribute('height', innerHeight); }", s)
            await pg.screenshot(path=str(out / name), omit_background=True)
            await pg.set_content(PAGE % (ROOT / 'ponies.js').as_uri())
        await b.close()
    print('icons written to', out)

asyncio.run(main())
