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

ALLOWED = {'p', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'br', 'blockquote'}
def nodes(node):
    result = []
    for child in node.children:
        if isinstance(child, NavigableString):
            text = str(child)
            if text.strip(): result.append(text)
        elif isinstance(child, Tag):
            if child.name in {'script', 'style', 'iframe', 'input', 'textarea'}: continue
            if child.name == 'img':
                path = image_path(child)
                if path: result.append({'tag': 'img', 'src': path, 'alt': child.get('alt', '')})
            elif child.name in ALLOWED:
                result.append({'tag': child.name, 'children': nodes(child)})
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
        if local and local not in seen:
            media.append({'alt': img.get('alt', ''), 'src': local})
            seen.add(local)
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
            parent = content.parent
            question = parent.get_text(' ', strip=True).replace(content.get_text(' ',strip=True), '').strip()
            faq.append({'question': question, 'body': nodes(content)})
    pages[str(i)] = {'media': media, 'documents': docs, 'cards': cards, 'products': products, 'faq': faq}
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
