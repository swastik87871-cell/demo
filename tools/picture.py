"""Takes a picture of my GitHub profile for the front page, github.png. Run by .github/workflows/refresh.yml, or by hand: python tools/picture.py"""
import html, os, pathlib, re, shutil, subprocess, sys, tempfile, urllib.request
USER = 'swastik87871-cell'; HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BROWSERS = ['google-chrome', 'chromium', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Google\Chrome\Application\chrome.exe']
# Only my projects and the calendar: no sign-in bar, no buttons, no README, and not the two repos that only hold web pages
STYLE = '''<style>body{background:#0d1117!important;zoom:1.16}header,footer,.UnderlineNav,x-banner,form,dialog,button,.Button,a.btn,.profile-readme,.contribution-activity,[itemprop=social],.border-top.clearfix,.js-profile-timeline-year-list,main>.border-bottom,main>div:has(>.container-xl .UnderlineNav),li:has(>.pinned-item-list-item a:is([href$="/demo"],[href$="/swastik87871-cell/swastik87871-cell"])){display:none!important}main{padding-top:34px}.js-profile-editable-replace{padding-top:44px}.graph-before-activity-overview{zoom:.755}</style>'''


def get(path, **head):
    ask = urllib.request.Request('https://github.com' + path, headers={'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) portfolio-refresh', 'Accept': 'text/html', **head})
    for left in (2, 1, 0):
        try:
            with urllib.request.urlopen(ask, timeout=15) as r: return r.read().decode()
        except OSError:
            if not left: raise


page = get('/' + USER)
later = re.search(r'itemprop="name">\s*([^<]*?)\s*<', page)[1].split()[1:]   # my first name is enough
inside = re.search(r'<include-fragment[^>]*src="([^"]*tab=contributions[^"]*)"', page)
if inside:   # the calendar comes from a second address
    part = get(html.unescape(inside[1]), **{'X-Requested-With': 'XMLHttpRequest'})
    page = re.sub(r'<include-fragment[^>]*tab=contributions.*?</include-fragment>', lambda m: part, page, count=1, flags=re.S)
page = re.sub(r'<script\b.*?</script>', '', page, flags=re.S)
for word in later: page = re.sub(re.escape(html.escape(word)), '', page, flags=re.I)
page = re.sub(r'<head>', '<head><base href="https://github.com/">', page, count=1)
page = re.sub(r'data-color-mode="\w+"', 'data-color-mode="dark"', page, count=1).replace('</head>', STYLE + '</head>', 1)
assert not any(w.lower() in page.lower() for w in later), 'the full name is still on the page'
browser = next((b for b in map(shutil.which, BROWSERS) if b), None) or sys.exit('No browser found')
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
    here = pathlib.Path(t); (here / 'page.html').write_text(page, encoding='utf-8'); shot = here / 'shot.png'
    subprocess.run([browser, '--headless=new', '--disable-gpu', '--no-sandbox' if os.name != 'nt' else '--no-first-run', '--hide-scrollbars', f'--user-data-dir={here / "profile"}', '--window-size=1200,720', '--virtual-time-budget=9000', f'--screenshot={shot}', (here / 'page.html').as_uri()], check=True, timeout=90, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    size = shot.stat().st_size; assert size > 20000, 'the picture is empty'
    shutil.copyfile(shot, os.path.join(HERE, 'github.png'))
print('picture taken,', size // 1024, 'KB')
