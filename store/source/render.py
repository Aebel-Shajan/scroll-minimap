"""Makes the Chrome Web Store images in store/. Needs: pip install playwright pillow, playwright install chromium.

Every map in a screenshot is drawn by the real extension code, run on the sample pages in pages.py.
"""
import base64, io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
import pages

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent.parent
FONT = base64.b64encode((ROOT / 'site/overpass.woff2').read_bytes()).decode()
FACE = f"@font-face{{font-family:Overpass;src:url(data:font/woff2;base64,{FONT}) format('woff2');font-weight:100 900}}"
SCRIPTS = [(ROOT / p).read_text() for p in ('site/stand-in.js', 'extension/settings.js', 'extension/content.js')]
W, H, BAND, ZOOM = 1280, 800, 150, 1.5     # the store halves screenshots, so everything is drawn large


def save(png, name, size):
    img = Image.open(io.BytesIO(png)).convert('RGB')
    assert img.size == size, (name, img.size)
    img.save(ROOT / 'store' / name)
    print(name, img.size)


def capture(browser, page_content, width, height, settings, act=None):
    """A real capture of the extension on a sample page."""
    css, body = page_content
    page = browser.new_page(viewport={'width': width, 'height': height}, device_scale_factor=2)
    page.on('pageerror', lambda e: print('page error:', e))
    # An open shadow root lets this script press the extension's buttons.
    page.add_init_script("const a=Element.prototype.attachShadow;Element.prototype.attachShadow=function(o){return a.call(this,{...o,mode:'open'})}")
    page.route('http://sample.test/**', lambda r: r.fulfill(content_type='text/html', body=f'<!doctype html><meta charset=utf-8><style>{FACE}{css}</style>{body}'))
    page.goto('http://sample.test/')
    page.evaluate('document.fonts.ready')
    shim = SCRIPTS[0].split("  for (const src of")[0] + '  return set;\n}'
    page.add_script_tag(content=f'{shim}\nstartMinimap({settings});')
    for s in SCRIPTS[1:]:
        page.add_script_tag(content=s)
    page.wait_for_timeout(1200)
    if act:
        act(page)
        page.wait_for_timeout(700)
    png = page.screenshot()
    page.close()
    return 'data:image/png;base64,' + base64.b64encode(png).decode()


def compose(browser, html, size, name):
    page = browser.new_page(viewport={'width': size[0], 'height': size[1]})
    page.set_content(f'<!doctype html><meta charset=utf-8><style>{FACE}*{{box-sizing:border-box}}body{{margin:0;overflow:hidden;font-family:Overpass}}img{{display:block}}</style>{html}')
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(300)
    save(page.screenshot(), name, size)
    page.close()


def screenshot(browser, name, headline, shots):
    imgs = ''.join(f'<img src="{s}" style="width:{100 / len(shots)}%;height:{H - BAND}px;{"border-left:6px solid #1f4429" if i else ""}">' for i, s in enumerate(shots))
    compose(browser, f'''<div style="height:{BAND}px;background:#1f4429;color:#f7faf3;display:flex;align-items:center;padding:14px 48px 0;
        font-weight:900;font-size:68px;letter-spacing:-.035em;line-height:1;white-space:nowrap">{headline}</div><div style="display:flex">{imgs}</div>''', (W, H), name)


def tile(browser, name, width, height):
    """A close-up of a page on the left and the whole page on the map. Only the map shows the bird."""
    strip = round(height * 0.44)
    tall = 300 * height / strip                             # the page is 300 units wide
    view = strip / (width - strip) * height / strip * 300   # how much of it the close-up shows
    top = tall * 0.36 - view / 2
    art = f'<rect width="300" height="{tall}" fill="#1f4429"/>'
    y, i = 34, 0
    while y < tall - 40:                                    # quiet lines of text behind the bird
        art += f'<rect x="22" y="{y}" width="{(150, 110, 180)[i % 3]}" height="15" fill="#4d8250"/>'
        art += ''.join(f'<rect x="22" y="{y + 27 + k * 12}" width="{(240, 256, 226, 140)[(k + i) % 4]}" height="4.5" fill="#35663f"/>' for k in range(4))
        y, i = y + 96, i + 1
    art += f'<path fill="#f6d33c" transform="translate(14 {tall * .03}) scale(.272 {tall * .94 / 4000})" d="{pages.SWIFT}"/>'
    s, k = width - strip, height / tall
    svg = f'''<svg width="{width}" height="{height}" style="display:block"><svg width="{s}" height="{height}" viewBox="0 {top} 300 {view}">{art}</svg>
      <svg x="{s}" width="{strip}" height="{height}" viewBox="0 0 300 {tall}">{art}</svg>
      <rect x="{s - 2}" width="4" height="{height}" fill="#12291a"/>
      <rect x="{s + 4}" y="{top * k}" width="{strip - 6}" height="{view * k}" fill="#2678ff" fill-opacity=".28" stroke="#79aeff" stroke-width="{max(3, height / 110)}"/></svg>'''
    compose(browser, svg, (width, height), name)


def main():
    w, h = round(W / ZOOM), round((H - BAND) / ZOOM)
    to_text = lambda p: p.evaluate("scrollTo(0, document.querySelector('h2').offsetTop - 30)")

    def chat_list(p):
        p.evaluate('scrollTo(0,0)')
        p.locator('.lister').click()
        p.wait_for_timeout(300)
        p.locator('.list button', has_text='which neighbourhood').click()
        p.mouse.move(100, 420)

    def headings(p):
        p.locator('.lister').click()
        p.wait_for_timeout(300)
        p.locator('.list button', has_text='Nesting').click()
        p.mouse.move(100, 420)

    with sync_playwright() as pw:
        b = pw.chromium.launch()
        screenshot(b, 'screenshot-1-map.png', 'See the whole page at once', [capture(b, pages.article(), w, h, '{width:160}')])
        screenshot(b, 'screenshot-2-headings.png', 'Jump to any heading', [capture(b, pages.article(), w, h, '{width:160}', headings)])
        screenshot(b, 'screenshot-3-chats.png', 'Find messages in a chat', [capture(b, pages.chat(), w, h, '{width:160}', chat_list)])
        screenshot(b, 'screenshot-4-tuck-away.png', 'Tuck it away with one click', [
            capture(b, pages.article(165), w // 2, h, '{width:130}', to_text), capture(b, pages.article(30), w // 2, h, '{width:130,collapsed:true}', to_text)])
        screenshot(b, 'screenshot-5-panels.png', 'Works in scrolling panels too', [capture(b, pages.app(), w, h, '{width:160}')])
        tile(b, 'promo-small.png', 440, 280)
        tile(b, 'promo-marquee.png', 1400, 560)
        b.close()


if __name__ == '__main__':
    main()
