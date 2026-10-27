"""Inventory every saved UI, excluding embedded assets and executable content."""
import json
import re
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
rows = []
for path in sorted((ROOT / 'requirements/ui_html').glob('*.html')):
    raw = path.read_text(encoding='utf-8')
    soup = BeautifulSoup(raw, 'html.parser')
    canonical = soup.find('link', rel='canonical')
    url = re.search(r'url:\s*(\S+)', raw[:2000])
    title = soup.title.get_text(' ', strip=True) if soup.title else path.stem
    for node in soup(['script', 'style', 'svg', 'noscript', 'textarea']):
        node.decompose()
    main = soup.find('main') or soup.body or soup
    text = main.get_text('\n', strip=True)
    text = re.sub(r'[A-Za-z0-9_-]{150,}', '', text)
    text = text.replace('Nguyễn Duy Hoàng', 'Thành viên CineVerse')
    original_url = canonical.get('href') if canonical else url.group(1) if url else ''
    parts = urlsplit(original_url)
    row = {
        'file': path.name,
        'title': title,
        'url': urlunsplit((parts.scheme, parts.netloc, parts.path, '', '')),
        'headings': [n.get_text(' ', strip=True) for n in main.find_all(re.compile('^h[1-6]$'))],
        'text': text,
        'images': [n.get('alt', '') for n in main.find_all('img')],
        'controls': [{'tag': n.name, 'text': n.get_text(' ', strip=True)[:180], 'placeholder': n.get('placeholder', ''), 'type': n.get('type', '')} for n in main.find_all(['button', 'input', 'select', 'textarea'])],
    }
    rows.append(row)
output = ROOT / 'plans/reference_inventory.json'
output.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf-8')
for i, row in enumerate(rows):
    print(json.dumps({'index': i, 'file': row['file'], 'url': row['url'], 'headings': row['headings'][:12], 'textLength': len(row['text'])}, ensure_ascii=True))
