#!/usr/bin/env python3
"""Publish an explicitly selected subset of private Are.na content as public site data.

Only run on a repository/branch intended for publishing. The output is public.
"""
import json
import os
import re
from datetime import date
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
PHOTOS = ROOT / 'images' / 'photos'   # small copies made for the journal
API = 'https://api.are.na/v3'
CHANNELS = {
    'home': 'website-home-bcopro9yvre',
    'photos': 'website-photography-tebfw1mo95i',
    'projects': 'website-projects-ptf6x2dvqsc',
    'pretty': 'belles-choses',
    'memory': 'memory-triggers-sluo8qbvjka',
}
OWNER_SLUG = 'mx-ch'
TOKEN = os.environ.get('ARENA_TOKEN')
if not TOKEN:
    raise SystemExit('Missing ARENA_TOKEN GitHub Actions secret')


def get(path):
    req = Request(API + path, headers={
        'Authorization': 'Bearer ' + TOKEN,
        'Accept': 'application/json',
        'User-Agent': 'MargauxPortfolioSync/0.1 (+https://margaux-ch.com)',
    })
    try:
        with urlopen(req, timeout=35) as res:
            return json.load(res)
    except HTTPError as err:
        # Show Are.na's own explanation instead of a bare "400 Bad Request".
        raise SystemExit(f'Are.na API error {err.code} for {path}: {err.read().decode(errors="replace")[:500]}')


def contents(slug):
    # Deliberately first page only; Are.na recommends bounded requests.
    response = get('/channels/' + quote(slug) + '/contents?per=100&sort=position_asc')
    if response.get('meta', {}).get('has_more_pages'):
        print(f'WARNING: {slug} has more than 100 items; only first page published')
    return response.get('data', [])


def all_contents(slug):
    """Every item of a channel, page by page."""
    items, page = [], 1
    while page:
        response = get(f'/channels/{quote(slug)}/contents?per=100&sort=position_asc&page={page}')
        items += response.get('data', [])
        meta = response.get('meta', {})
        page = (meta.get('next_page') or page + 1) if meta.get('has_more_pages') else None
    return items


def plain(value):
    if isinstance(value, dict):
        return value.get('plain') or value.get('markdown') or ''
    return value if isinstance(value, str) else ''


def url_from(obj):
    if isinstance(obj, str):
        return obj if obj.startswith('https://') else ''
    if isinstance(obj, dict):
        for key in ('url', 'src', 'display', 'large', 'original', 'medium', 'thumb'):
            found = url_from(obj.get(key))
            if found:
                return found
    return ''


def picture(block):
    if block.get('type') != 'Image' or block.get('state') not in ('available', None):
        return None
    img = block.get('image') or {}
    # Prefer Are.na's resized versions (fast) over the multi-megabyte original.
    medium, large, small = (img.get(k) if isinstance(img.get(k), dict) else {} for k in ('medium', 'large', 'small'))
    src = medium.get('src') or url_from(img)
    if not src:
        print('WARNING: no image URL for block', block.get('id'))
        return None
    item = {
        'src': src,
        'order': split_order(block.get('title'))[0],
        'title': clean_title(split_order(block.get('title'))[1]),
        'caption': plain(block.get('description')),
        'alt': block.get('alt_text') or '',
        'block_id': block.get('id'),
        'w': medium.get('width') or img.get('width'),
        'h': medium.get('height') or img.get('height'),
    }
    if large.get('src'):
        item['src_large'], item['w_large'] = large['src'], large.get('width')
    if small.get('src'):
        item['thumb'], item['thumb_2x'] = small['src'], small.get('src_2x')
    credit = credit_for(block)
    if credit:
        item['credit'] = credit
    return item


def split_order(title):
    """'3', '3 sea', '3. sea', '3 - sea' -> (3, 'sea'). Filenames like '12_x.jpg' are left alone."""
    m = re.match(r'^\s*(\d{1,3})(?:\s*[.):\-–—]\s*|\s+|$)(.*)$', title or '')
    return (int(m.group(1)), m.group(2).strip()) if m else (None, (title or '').strip())


def clean_title(title):
    """Keep titles that read like a name; drop filenames, hashes and truncated URLs."""
    title = (title or '').strip()
    junk = re.search(r'\.(jpe?g|png|gif|webp|heic|tiff?)\b|\.\.\.$|[0-9a-f]{12,}|^_|^\d+[_-]\d+', title, re.I)
    return '' if junk else title


# ---- Photo journal: one Are.na block = one post ----

MONTHS = {name: number for number, names in enumerate([
    'january janvier jan janv', 'february fevrier février feb fev fév', 'march mars mar', 'april avril apr avr',
    'may mai', 'june juin jun', 'july juillet jul juil', 'august aout août aug', 'september septembre sep sept',
    'october octobre oct', 'november novembre nov', 'december decembre décembre dec déc'], 1) for name in names.split()}
SEP = r'[ ._:/-]'
MINE = re.compile(r'margaux|chalan[cç]on', re.I)   # a © line with this name is not repeated on the site: it is in the footer
FAMILY = re.compile(r'^\s*(feelings?|[ée]motions?|place|lieu)\s*:\s*(.+)$', re.I)   # a tag channel named 'feeling: calm'
ARCHIVE_NAME = re.compile(r'^[A-Z]+\d+-(.+)-(\d{1,4}[A-Z]?)$', re.I)   # C003-BEY-MARS-2017-1: film, place, month, year, frame
# The place codes of the photo names, and the place shown on the site.
PLACES = {code: place for place, codes in {
    'lebanon': ['bey', 'lb', 'lbn', 'camp1', 'camp2', 'saida', 'sour', 'trb', 'thw'],
    'france': ['paris', 'lb paris', 'normandie'],
    'corsica': ['corse'],
    'sicily': ['plm', 'zng', 'tpn', 'fvg', 'lvz', 'mtm', 'msl'],
    'greece': ['ath'],
    'UAE': ['expired'],
}.items() for code in codes}


def real_date(year, month, day):
    """'2026-08-29', or '' when that day does not exist or is in the future."""
    year = int(year) + (2000 if len(str(year)) == 2 else 0)
    try:
        found = date(year, int(month), int(day))
    except ValueError:
        return ''
    return found.isoformat() if 1900 <= year and found <= date.today() else ''


def find_date(name):
    """The date written in a name: a day, a month or only a year. '' when there is none."""
    m = re.search(rf'(?<!\d)(\d{{4}}){SEP}(\d{{1,2}}){SEP}(\d{{1,2}})(?!\d)', name)      # 2026-08-29
    found = m and real_date(*m.groups())
    if not found:
        m = re.search(rf'(?<!\d)(\d{{1,2}}){SEP}(\d{{1,2}}){SEP}(\d{{4}}|\d{{2}})(?!\d)', name)   # 29/08/26
        found = m and real_date(m[3], m[2], m[1])
    if not found:
        m = re.search(rf'(?<!\w)([^\W\d_]+){SEP}+((?:19|20)\d\d)(?!\d)', name)               # mai 2015
        found = m and m[1].lower() in MONTHS and f'{m[2]}-{MONTHS[m[1].lower()]:02d}'
    if not found:
        m = re.search(r'(?<!\d)((?:19|20)\d\d)$', name)                                      # beirut, 2019
        found = m and m[1]
    return found or ''


def read_name(name):
    """The title is the photo's name exactly as Margaux wrote it, only without '.jpg' and '_web'.
    The date inside it is read to sort the posts: 'C001-LB-PARIS-MAI-2015-4.jpg' -> '2015-05', frame 4."""
    name = re.sub(r'\.(jpe?g|png|gif|webp|heic|tiff?)$', '', (name or '').strip(), flags=re.I)
    name = re.sub(r'_web$', '', name, flags=re.I)   # added by prepare.py to the compressed copies
    archive = ARCHIVE_NAME.match(name)
    day = find_date(archive[1] if archive else name)
    places = []
    if archive:   # 'SOUR-PLM-JUN-2018' -> lebanon and sicily, 'LA-ROCHELLE-MAI-2015' -> 'la rochelle'
        words = [w for w in re.split(r'[ ._-]+', archive[1].lower()) if not w.isdigit()]
        while words and words[-1] in MONTHS:   # there can be two: APR-JUN-2019
            words.pop()
        whole = ' '.join(words)
        known = [PLACES[w] for w in ([whole] if whole in PLACES else words) if w in PLACES]
        places = list(dict.fromkeys(known)) or [whole] * bool(whole)
    return {'title': name, 'date': day, 'places': places, 'frame': int(re.match(r'\d+', archive[2])[0]) if archive else 0}


def read_tag(title):
    """The column and the word of a tag channel: 'feeling: calm' -> ('feelings', 'calm'), 'sea' -> ('tags', 'sea')."""
    m = FAMILY.match(title)
    if not m:
        return 'tags', title.strip().lower()
    return 'place' if m[1].lower() in ('place', 'lieu') else 'feelings', m[2].strip().lower()


def own_copy(block):
    """Make the site's own small copy of a photo, once. Returns its address and size."""
    from PIL import Image
    from light_copy import light_copy
    target = PHOTOS / f"{int(block['id'])}.webp"
    if target.exists():
        with Image.open(target) as im:
            size = im.size
    else:
        img = block.get('image') or {}
        source = url_from(img.get('large')) or url_from(img)
        with urlopen(Request(source, headers={'User-Agent': 'MargauxPortfolioSync/0.1'}), timeout=60) as res:
            size = light_copy(res.read(), target)
    return {'src': f'./images/photos/{target.name}', 'w': size[0], 'h': size[1]}


def journal():
    """Posts of the photos channel, newest first. A channel placed inside it is a tag:
    a photo gets the tag when it is in both channels ('feeling: calm' is a feeling, 'sea' a subject). Photos only in a tag channel are NOT published."""
    items = all_contents(CHANNELS['photos'])
    tags = {}
    for child in filter(channel_item, items):
        family, word = read_tag(child.get('title') or child['slug'])
        for block in all_contents(child['slug']):
            tags.setdefault(block.get('id'), []).append((family, word))
    posts = []
    for block in items:
        photo = picture(block)
        if not photo:
            continue
        added = (block.get('connection') or {}).get('connected_at') or block.get('created_at') or ''
        name = read_name(block.get('title'))
        own = {family: sorted({w for f, w in tags.get(block['id'], []) if f == family}) for family in ('feelings', 'tags', 'place')}
        # The © line that ends a description is for Are.na. The site shows it only when it credits someone else.
        words, _, last = photo['caption'].strip().rpartition('\n')
        words, credit = (words.strip(), last.strip()) if last.strip().startswith('©') else (photo['caption'], '')
        posts.append({
            'id': block['id'],
            'title': name['title'],
            'date': name['date'] or added[:10],   # no date in the name: the day it was added
            'dated': bool(name['date']),          # the title already says the date
            'frame': name['frame'],
            'text': words,
            'feelings': own['feelings'],
            'tags': own['tags'],
            'places': own['place'] or name['places'],   # a 'place: ...' channel wins over the name
            'copyright': '' if MINE.search(credit) else credit,
            'alt': photo['alt'],
            **own_copy(block),   # never the Are.na address
        })
    # A photo removed from the channel is removed from the site too.
    keep = {f"{p['id']}.webp" for p in posts}
    for old in PHOTOS.glob('*.webp'):
        if old.name not in keep:
            old.unlink()
    posts.sort(key=lambda p: (p['date'], p['frame'], p['id']), reverse=True)
    print('photos', len(posts), 'posts')
    return posts


def credit_for(block):
    """Attribution for images added by someone other than the site owner."""
    user = block.get('user') or {}
    credit = {}
    if user.get('slug') and user['slug'] != OWNER_SLUG:
        credit['by'] = user.get('name') or user['slug']
        credit['by_url'] = 'https://www.are.na/' + quote(user['slug'])
    source = block.get('source') or {}
    if credit and source.get('url', '').startswith('https://'):
        credit['source_url'] = source['url']
        host = (source.get('provider') or {}).get('name') or ''
        credit['source'] = '.'.join(host.removeprefix('www.').split('.')[-2:])
    return credit


def channel_item(item):
    return item.get('type') == 'Channel' and bool(item.get('slug'))


def projects_in(parent, kind):
    projects = []
    for child in contents(parent):
        if not channel_item(child):
            continue
        slug = child['slug']
        gallery = [x for b in contents(slug) if (x := picture(b))]
        # Numbered blocks ("1", "2 sea"...) come first in that order; the rest keep Are.na order.
        gallery.sort(key=lambda x: (x['order'] is None, x['order'] or 0))
        if not gallery:
            print('WARNING: no images in project', slug)
        projects.append({
            'slug': slug,
            'title': child.get('title') or slug,
            'description': plain(child.get('description')),
            'cover': gallery[0] if gallery else {},
            'images': gallery,
        })
    print(kind, len(projects), 'projects')
    return projects


def main():
    photos = journal()
    projects = projects_in(CHANNELS['projects'], 'projects')
    ownership = {}
    for project in projects:
        for image in project['images']:
            ownership.setdefault(image['block_id'], project['slug'])
    home = []
    for block in contents(CHANNELS['home']):
        image = picture(block)
        if image:
            if image['block_id'] in ownership:
                image['project'] = ownership[image['block_id']]
            else:
                print('WARNING: homepage image has no linked project:', image['block_id'])
            home.append(image)
    data = {
        'home': home,
        'photos': photos,
        'videos': [],  # Waiting for a WEBSITE — VIDEOS channel
        'projects': projects,
        'pretty': [x for b in contents(CHANNELS['pretty']) if (x := picture(b))],
        'memory': [x for b in contents(CHANNELS['memory']) if (x := picture(b))],
        'about': '',
        'instagram': '',  # Set only after Instagram profile URL is confirmed
    }
    # Journal photos are the site's own small copies. The other sections still use Are.na addresses.
    # Check image permissions, CDN accessibility, and hotlink behavior before publication.
    target = ROOT / 'data' / 'content.json'
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    print('Wrote', target, 'with', len(home), 'homepage images')


if __name__ == '__main__':
    main()
