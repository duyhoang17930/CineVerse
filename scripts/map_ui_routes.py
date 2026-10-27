import json
from pathlib import Path
from urllib.parse import urlsplit
ROOT = Path(__file__).resolve().parents[1]
rows = json.loads((ROOT / 'plans/reference_inventory.json').read_text(encoding='utf-8'))
routes = [
 '/reviews','/legal/privacy','/payment/momo','/people/actors','/people/directors','/movies/library','/','/search?q=khongtimthay','/movies/imax','/ticket-prices/u22','/feedback',
 '/membership/rules','/membership/benefits','/membership/guide','/cinetag/movie-verse','/cinetag/fan-wibu','/cinetag/inner-child','/cinetag/yolo','/cinetag/he-da-sac','/services','/support','/people/directors/james-wan','/promotions','/cinemas/nguyen-du','/cinemas/cinex-thiso-mall-sala','/cinemas/aeon-mall-thanh-khe','/promotions/mua-1-tang-1-bap-nuoc','/special-cinemas','/amenities/parc-mall','/amenities/boulevard-lounge','/amenities/cine-de-play','/amenities/cinemunch-eatery','/amenities/didim-playground','/movies/monthly','/movies/monthly/phim-hay-thang-10','/movies/coming-soon','/legal/operation','/legal/operation','/blog/shang-chi-chau-a','/legal/terms','/blog','/people/actors/tran-thanh','/careers','/about','/movies/now-showing','/reviews/an-mang-karaoke-review',
 '/booking?stage=empty','/booking?stage=location&city=Đà Nẵng','/movies/cua-lai-vo-bau','/movies/an-mang-karaoke','/booking?stage=session&city=Đà Nẵng&movie=an-mang-karaoke','/booking?step=seats','/booking?step=concessions','/booking?step=payment','/booking?step=payment&confirm=1'
]
assert len(routes) == len(rows) == 55
entries = [{'id': i, 'file': row['file'], 'sourcePath': urlsplit(row['url']).path.rstrip('/') or '/', 'route': route, 'title': row['headings'][0] if row['headings'] else row['title']} for i,(row,route) in enumerate(zip(rows,routes))]
(ROOT / 'src/data/snapshot-routes.json').write_text(json.dumps(entries,ensure_ascii=False,indent=2),encoding='utf-8')
table = '# UI snapshot coverage\n\nEach supplied HTML has an explicit route. `/reference/<id>` opens its captured UI state with local fixtures. Original paths are accepted as aliases.\n\n| ID | Source HTML | Implemented route |\n|---|---|---|\n'
table += '\n'.join(f"| {r['id']} | {r['file']} | `{r['route']}` |" for r in entries)
table += '\n\nPayment, account, cart, and feedback actions use local preview state. No microservice endpoint or payment confirmation is fabricated.\n'
(ROOT / 'plans/ui_coverage.md').write_text(table,encoding='utf-8')
