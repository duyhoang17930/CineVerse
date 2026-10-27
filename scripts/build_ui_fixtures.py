"""Build safe, local presentation data from all supplied HTML references."""
import hashlib
import base64
import json
import re
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit
from bs4 import BeautifulSoup, NavigableString, Tag
from extract_reference_assets import decode_data_url

ROOT = Path(__file__).resolve().parents[1]
manifest = json.loads((ROOT / 'src/data/asset-manifest.json').read_text(encoding='utf-8'))
hashes = {hashlib.sha256((ROOT / 'public' / a['path'].lstrip('/')).read_bytes()).hexdigest(): a['path'] for a in manifest['assets']}

def slug(value):
    value = value.replace('đ', 'd').replace('Đ', 'D')
    value = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode().lower()
    return re.sub('[^a-z0-9]+', '-', value).strip('-')

index = {}
for asset in sorted(manifest['assets'], key=lambda a: a['bytes'], reverse=True):
    for alt in asset['alts']:
        index.setdefault(slug(alt), []).append(asset['path'])
(ROOT / 'src/data/asset-index.json').write_text(json.dumps(index, ensure_ascii=False), encoding='utf-8')

def image_path(node):
    decoded = decode_data_url(node.get('src', ''))
    return hashes.get(hashlib.sha256(decoded[1]).hexdigest()) if decoded else None

# Offline content import only. Layout, state, and controls are authored React components.
# Store semantic editorial blocks, never a DOM tree or copied HTML markup.
def nodes(node):
    result = []
    for child in node.children:
        if isinstance(child, NavigableString):
            text = str(child).strip()
            if text: result.append({'kind': 'paragraph', 'text': text})
        elif isinstance(child, Tag):
            if child.name in {'script', 'style', 'iframe', 'input', 'textarea', 'button'}: continue
            text = child.get_text(' ', strip=True)
            if child.name == 'img':
                path = image_path(child)
                if path: result.append({'kind': 'image', 'src': path, 'alt': child.get('alt', '')})
            elif child.name in ['h1','h2','h3','h4','h5','h6']:
                result.append({'kind':'heading','level':min(4,max(2,int(child.name[1]))),'text':text})
            elif child.name == 'table':
                rows=[]
                for row in child.find_all('tr'):
                    cells=[]
                    for cell in row.find_all(['td','th'],recursive=False):
                        cells.append({'text':cell.get_text(' ',strip=True),'header':cell.name=='th','colSpan':int(cell.get('colspan',1)),'rowSpan':int(cell.get('rowspan',1))})
                    if cells: rows.append(cells)
                result.append({'kind':'table','rows':rows})
            elif child.name in ['ul','ol']:
                result.append({'kind':'list','ordered':child.name=='ol','items':[li.get_text(' ',strip=True) for li in child.find_all('li',recursive=False)]})
            elif child.name in ['p','blockquote']:
                if text: result.append({'kind':'quote' if child.name=='blockquote' else 'paragraph','text':text})
                for img in child.find_all('img'):
                    path=image_path(img)
                    if path: result.append({'kind':'image','src':path,'alt':img.get('alt','')})
            else:
                result.extend(nodes(child))
    return result

pages = {}
for i, path in enumerate(sorted((ROOT / 'requirements/ui_html').glob('*.html'))):
    soup = BeautifulSoup(path.read_text(encoding='utf-8'), 'html.parser')
    media = []
    seen = set()
    for img in soup.find_all('img'):
        local = image_path(img)
        if not local and re.search(r' - \d+$', img.get('alt', '')):
            local = ''  # Preserve the numbered slot when the capture contains only a placeholder.
        media_key = (local, img.get('alt', ''))
        if local is not None and media_key not in seen:
            media.append({'alt': img.get('alt', ''), 'src': local})
            seen.add(media_key)
    docs = [nodes(n) for n in soup.select('.content__data__full')]
    cards = []
    for item in soup.select('.post__item'):
        img = item.find('img')
        link = item.find('a', href=True)
        heading = item.find(re.compile('^h[1-6]$'))
        text = item.get_text(' ', strip=True)
        title = heading.get_text(' ', strip=True) if heading else img.get('alt', '') if img else ''
        likes = re.search(r'Thích\s*([\d.,]+)', text)
        cards.append({'title': title, 'image': image_path(img) if img else None, 'path': urlsplit(link['href']).path if link else '', 'text': text, 'likes': int(re.sub(r'\D', '', likes.group(1))) if likes else 0})
    if i in [6,8,35,44]:
        for item in soup.select('[class*="Card_card__wrapper"]'):
            heading = item.find('h3')
            if not heading: continue
            title = heading.get_text(' ', strip=True)
            imgs = [img for img in item.find_all('img') if img.get('alt') != 'Logo Buy Ticket']
            cards.append({'title': title, 'image': image_path(imgs[-1]) if imgs else None, 'path': '/movies/' + slug(title), 'text': item.get_text(' ',strip=True), 'likes':0})
    products = []
    if i in range(14,19):
        for img in soup.find_all('img'):
            title = img.get('alt', '')
            if not title or title in ['Xem chi tiết', 'cart']: continue
            parent = img
            for _ in range(6):
                parent = parent.parent
                if not parent: break
                price = re.search(r'([\d.]+)\s*₫', parent.get_text(' ', strip=True))
                if price:
                    products.append({'slug': slug(title), 'title': title, 'image': image_path(img), 'price': int(price.group(1).replace('.', ''))})
                    break
    faq = []
    if i == 20:
        for content in soup.select('.accordion__desc'):
            parent = content.parent.parent
            question = parent.get_text(' ', strip=True).replace(content.get_text(' ',strip=True), '').strip()
            faq.append({'question': question, 'body': nodes(content)})
    lines = soup.get_text('\n', strip=True).splitlines()
    description, benefits, venues = '', [], []
    if i in range(27,33):
        if 'Mô tả' in lines:
            start = lines.index('Mô tả') + 1
            end = lines.index('Tiện ích', start) if 'Tiện ích' in lines[start:] else lines.index('Đặt vé ngay',start)
            description = '\n'.join(lines[start:end])
            if 'Tiện ích' in lines:
                start = lines.index('Tiện ích') + 1
                end = lines.index('Đặt vé ngay',start)
                benefits = lines[start:end]
        for j,line in enumerate(lines[:-1]):
            if line.startswith('Galaxy ') and lines[j+1].startswith('Tầng') and not any(v['name']==line for v in venues):
                venues.append({'name':line, 'address':lines[j+1]})
    sections = {}
    if i in [23,24,25,48]:
        for heading in soup.find_all('h2')[:6]:
            container = heading.parent
            if i != 48 or heading.get_text(strip=True) == 'H\u00ecnh trong phim': container = container.parent
            sections[heading.get_text(' ',strip=True)] = nodes(container)
    pages[str(i)] = {'media': media, 'documents': docs, 'cards': cards, 'products': products, 'faq': faq, 'description': description, 'benefits': benefits, 'venues': venues, 'sections': sections}
(ROOT / 'src/data/reference-ui.json').write_text(json.dumps(pages, ensure_ascii=False), encoding='utf-8')
print('Built presentation fixtures for', len(pages), 'snapshots.')

raw = next((ROOT / 'requirements/ui_html').glob('*.html')).read_text(encoding='utf-8')
faces = []
font_dir = ROOT / 'public/assets/fonts'
font_dir.mkdir(parents=True, exist_ok=True)
for face in re.findall(r'@font-face\s*\{[^}]+\}', raw):
    if 'Nunito Sans' not in face: continue
    match = re.search(r'data:font/([^;,]+);base64,([A-Za-z0-9+/=]+)', face)
    if not match: continue
    blob = base64.b64decode(match.group(2))
    filename = hashlib.sha256(blob).hexdigest()[:16] + '.' + match.group(1)
    (font_dir / filename).write_bytes(blob)
    faces.append(face.replace(match.group(0), '/assets/fonts/' + filename).replace('}', ';font-display:swap;}'))
(ROOT / 'src/fonts.css').write_text('\n'.join(faces), encoding='utf-8')
