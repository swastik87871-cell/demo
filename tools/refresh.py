"""Renews github.json, the saved copy behind github.html. Run by .github/workflows/refresh.yml, or by hand: python tools/refresh.py"""
import datetime, json, os, urllib.error, urllib.request
USER = 'swastik87871-cell'; HIDE = {USER, USER + '.github.io', 'demo'}; HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPEN = {'forge-os': 'demo/live/forge/'}   # the others are at their own name


def ask(path):
    head = {'Accept': 'application/vnd.github+json', 'User-Agent': 'portfolio-refresh'}
    if os.environ.get('GITHUB_TOKEN'): head['Authorization'] = 'Bearer ' + os.environ['GITHUB_TOKEN']
    try:
        with urllib.request.urlopen(urllib.request.Request('https://api.github.com/' + path, headers=head), timeout=30) as r: return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 409: return []   # a new repo with nothing in it yet
        raise


repos, commits, days = [], [], {}
for r in ask(f'users/{USER}/repos?per_page=100&sort=pushed'):
    if r['fork'] or r['private'] or r['name'] in HIDE: continue
    n = r['name']; site = f'https://{USER}.github.io/'
    repos.append({'name': n, 'about': r['description'] or '', 'lang': r['language'], 'pushed': r['pushed_at'], 'made': r['created_at'], 'stars': r['stargazers_count'], 'url': r['html_url'],
                  'open': site + OPEN[n] if n in OPEN else r['homepage'] or (site + n + '/' if r['has_pages'] else '')})
    for c in ask(f'repos/{USER}/{n}/commits?per_page=100'):   # titles and dates only, never names or email addresses
        at = c['commit']['committer']['date']; commits.append({'repo': n, 'title': c['commit']['message'].split('\n')[0], 'at': at, 'url': c['html_url']})
        d = (datetime.datetime.fromisoformat(at.replace('Z', '+00:00')) + datetime.timedelta(hours=5, minutes=30)).date().isoformat(); days[d] = days.get(d, 0) + 1   # days in India
commits.sort(key=lambda c: c['at'], reverse=True)
me = ask(f'users/{USER}')   # kept only so that a new bio or photo brings a new picture. Never the name: it can hold my second name
with urllib.request.urlopen(me['avatar_url'], timeout=30) as r: photo = r.headers['Last-Modified']
path = os.path.join(HERE, 'github.json'); new = {'me': {'bio': me['bio'], 'location': me['location'], 'photo': photo}, 'repos': repos, 'commits': commits[:40], 'days': dict(sorted(days.items()))}
try: old = json.load(open(path, encoding='utf-8'))
except (OSError, ValueError): old = {}
stamp = datetime.datetime.now(datetime.timezone.utc); age = (stamp - datetime.datetime.fromisoformat(old['saved'].replace('Z', '+00:00'))).days if old.get('saved') else 99
if {k: old.get(k) for k in new} == new and age < 20: print('nothing new')   # every 20 days it saves anyway, so GitHub keeps the timer on
else:
    with open(path, 'w', encoding='utf-8', newline='\n') as f: json.dump({'saved': stamp.strftime('%Y-%m-%dT%H:%M:%SZ'), **new}, f, ensure_ascii=False, indent=1)
    print('saved', len(repos), 'projects,', sum(days.values()), 'commits')
