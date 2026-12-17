import json
import pathlib
import re
import shutil
import subprocess
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = None

SEVENZ = r'C:\Program Files\7-Zip-Zstandard\7z.exe'
BOOKS_ROOT = pathlib.Path(r'E:\Documents\Books')
REPO_ROOT = pathlib.Path(r'D:\ddon-media')
PUB_BOOKS_DIR = REPO_ROOT / 'public' / 'media' / 'books'
PUB_DATA_PATH = REPO_ROOT / 'public' / 'data' / 'books.json'
TMP_FAMITSU = REPO_ROOT / '.tmp_famitsu'

BOOK_SPECS = [
    {
        'id': 'rookies-guide',
        'titleJa': 'ドラゴンズドグマ オンライン ルーキーズガイド',
        'titleEn': "Dragon's Dogma Online Rookie's Guide",
        'subtitleJa': '電撃オンライン編集部 · スタートアップ＆ジョブ攻略ガイド',
        'subtitleEn': 'Dengeki Online · Season 1 Launch Guidebook',
        'era': 'season1',
        'date': '2015/08',
        'layout': 'single',
        'direction': 'rtl',
        'sourceDir': BOOKS_ROOT / "Dragon's Dogma Online Rookie's Guide" / 'JPEG-600dpi',
        'maxEdgeSingle': 1550,
        'maxEdgeSpread': 1550,
        'quality': 78,
        'thumbWidth': 280,
    },
    {
        'id': 'art-season-1',
        'titleJa': 'The Art of Dragon’s Dogma Online Season 1',
        'titleEn': "The Art of Dragon's Dogma Online Season 1",
        'subtitleJa': 'シーズン1 公式設定資料＆アートブック（見開きスキャン）',
        'subtitleEn': 'Official Season 1 Concept Art & Setting Material Collection (Spreads)',
        'era': 'season1',
        'date': '2016',
        'layout': 'spread',
        'direction': 'rtl',
        'sourceDir': BOOKS_ROOT / "The Art of Dragon's Dogma Online Season 1" / 'JPEG-600dpi',
        'overrideDir': BOOKS_ROOT / "The Art of Dragon's Dogma Online Season 1" / 'PNG-600dpi-v2',
        'maxEdgeSingle': 1550,
        'maxEdgeSpread': 2100,
        'quality': 80,
        'thumbWidth': 320,
    },
    {
        'id': 'art-season-2',
        'titleJa': 'ドラゴンズドグマ オンライン シーズン2 精霊竜の王国 アートブック',
        'titleEn': "The Art of Dragon's Dogma Online Season 2 — The Spirit Dragon's Kingdom",
        'subtitleJa': 'シーズン2 公式アートブック（見開きスキャン）',
        'subtitleEn': 'Official Season 2 Concept Art Collection (Spreads)',
        'era': 'season2',
        'date': '2017',
        'layout': 'spread',
        'direction': 'rtl',
        'sourceDir': BOOKS_ROOT / "The Art of Dragon's Dogma Online Season 2 - The Spirit Dragon's Kingdom -" / 'JPG-600dpi',
        'maxEdgeSingle': 1550,
        'maxEdgeSpread': 2100,
        'quality': 80,
        'thumbWidth': 320,
    },
    {
        'id': 'famitsu-1365',
        'titleJa': '週刊ファミ通 2015年2月12日号 (No.1365) DDON特集',
        'titleEn': 'Weekly Famitsu #1365 — DDON Pre-Launch Feature (Feb 12, 2015)',
        'subtitleJa': '正式発表＆初回特集号スキャン',
        'subtitleEn': 'Exclusive Reveal & World Overview Magazine Scans',
        'era': 'prelaunch',
        'date': '2015/02/12',
        'layout': 'single',
        'direction': 'rtl',
        'archive7z': BOOKS_ROOT / 'DDON Famitsu 1365 (February 12, 2015).7z',
        'maxEdgeSingle': 1600,
        'maxEdgeSpread': 1600,
        'quality': 78,
        'thumbWidth': 280,
    },
]


def page_sort_key(path: pathlib.Path) -> tuple[int, int, str]:
    name = path.stem.lower()
    if name in ('a_front', 'frontside', 'front'):
        return (0, 0, name)
    if name in ('z_back', 'backside', 'back'):
        return (3, 99999, name)
    if 'fin' in name and not re.search(r'\d+', name):
        return (2, 99998, name)
    nums = [int(n) for n in re.findall(r'\d+', name)]
    return (1, nums[0] if nums else 9999, name)


def page_label(path: pathlib.Path, idx: int) -> tuple[str, str]:
    stem = path.stem
    low = stem.lower()
    if low in ('a_front', 'frontside', 'front'):
        return ('表紙 (Front Cover)', 'Front Cover')
    if low in ('z_back', 'backside', 'back'):
        return ('裏表紙 (Back Cover)', 'Back Cover')
    m = re.match(r'^p(\d+)-(\d+|fin)$', low)
    if m:
        return (f'P.{m.group(1)}–{m.group(2)}', f'pp. {m.group(1)}–{m.group(2)}')
    m = re.match(r'^p(\d+)$', low)
    if m:
        return (f'P.{m.group(1)}', f'p. {m.group(1)}')
    m = re.search(r'_(\d+)$', low)
    if m:
        return (f'記事 P.{int(m.group(1))}', f'Page {int(m.group(1))}')
    return (f'ページ {idx + 1}', f'Page {idx + 1}')


def process_book(spec: dict) -> dict:
    book_id = spec['id']
    print(f'\n=== Processing book: {book_id} ===', flush=True)

    if 'archive7z' in spec:
        if TMP_FAMITSU.exists():
            shutil.rmtree(TMP_FAMITSU)
        TMP_FAMITSU.mkdir(parents=True, exist_ok=True)
        subprocess.run([SEVENZ, 'x', str(spec['archive7z']), f'-o{TMP_FAMITSU}', '-y'], check=True, stdout=subprocess.DEVNULL)
        src_files = [p for p in TMP_FAMITSU.rglob('*') if p.is_file() and p.suffix.lower() in ('.jpg', '.jpeg', '.png')]
    else:
        src_dir: pathlib.Path = spec['sourceDir']
        src_files = [p for p in src_dir.iterdir() if p.is_file() and p.suffix.lower() in ('.jpg', '.jpeg', '.png')]
        override_dir: pathlib.Path | None = spec.get('overrideDir')
        if override_dir and override_dir.exists():
            overrides = {p.stem.lower(): p for p in override_dir.iterdir() if p.is_file() and p.suffix.lower() in ('.png', '.jpg', '.jpeg')}
            src_files = [overrides.get(p.stem.lower(), p) for p in src_files]

    src_files.sort(key=page_sort_key)

    pages_dir = PUB_BOOKS_DIR / book_id / 'pages'
    thumbs_dir = PUB_BOOKS_DIR / book_id / 'thumbs'
    pages_dir.mkdir(parents=True, exist_ok=True)
    thumbs_dir.mkdir(parents=True, exist_ok=True)

    pages = []
    total_webp_bytes = 0
    for idx, src in enumerate(src_files):
        pid = f'p{idx + 1:03d}'
        page_out = pages_dir / f'{pid}.webp'
        thumb_out = thumbs_dir / f'{pid}.webp'

        with Image.open(src) as raw:
            im = ImageOps.exif_transpose(raw)
            if im.mode != 'RGB':
                im = im.convert('RGB')
            ow, oh = im.size
            is_spread = spec['layout'] == 'spread' and ow > oh * 1.15
            max_edge = spec['maxEdgeSpread'] if is_spread else spec['maxEdgeSingle']

            if max(ow, oh) > max_edge:
                scale = max_edge / max(ow, oh)
                im_full = im.resize((max(1, round(ow * scale)), max(1, round(oh * scale))), Image.Resampling.LANCZOS)
            else:
                im_full = im
            fw, fh = im_full.size
            im_full.save(page_out, format='WEBP', quality=spec['quality'], method=5)

            tw = spec['thumbWidth']
            t_scale = tw / max(fw, fh)
            im_thumb = im_full.resize((max(1, round(fw * t_scale)), max(1, round(fh * t_scale))), Image.Resampling.LANCZOS)
            im_thumb.save(thumb_out, format='WEBP', quality=75, method=4)

        b_sum = page_out.stat().st_size + thumb_out.stat().st_size
        total_webp_bytes += b_sum
        lbl_ja, lbl_en = page_label(src, idx)
        pages.append({
            'id': pid,
            'index': idx,
            'labelJa': lbl_ja,
            'labelEn': lbl_en,
            'width': fw,
            'height': fh,
            'isSpread': is_spread,
            'page': f'media/books/{book_id}/pages/{pid}.webp',
            'thumb': f'media/books/{book_id}/thumbs/{pid}.webp',
        })
        if (idx + 1) % 25 == 0 or idx + 1 == len(src_files):
            print(f'  {idx + 1}/{len(src_files)} pages ({total_webp_bytes / 1048576:.1f} MB WebP so far)', flush=True)

    if 'archive7z' in spec and TMP_FAMITSU.exists():
        shutil.rmtree(TMP_FAMITSU)

    return {
        'id': book_id,
        'titleJa': spec['titleJa'],
        'titleEn': spec['titleEn'],
        'subtitleJa': spec['subtitleJa'],
        'subtitleEn': spec['subtitleEn'],
        'era': spec['era'],
        'date': spec['date'],
        'layout': spec['layout'],
        'direction': spec['direction'],
        'pageCount': len(pages),
        'webpBytes': total_webp_bytes,
        'cover': pages[0]['thumb'] if pages else '',
        'pages': pages,
    }


def main() -> None:
    if PUB_BOOKS_DIR.exists():
        shutil.rmtree(PUB_BOOKS_DIR)
    PUB_BOOKS_DIR.mkdir(parents=True, exist_ok=True)
    PUB_DATA_PATH.parent.mkdir(parents=True, exist_ok=True)

    books = [process_book(spec) for spec in BOOK_SPECS]
    total_pages = sum(b['pageCount'] for b in books)
    total_bytes = sum(b['webpBytes'] for b in books)
    catalog = {
        'stats': {
            'bookCount': len(books),
            'pageCount': total_pages,
            'webpBytes': total_bytes,
        },
        'books': books,
    }
    PUB_DATA_PATH.write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'\nBooks ingest complete! {len(books)} books, {total_pages} pages, {total_bytes / 1048576:.1f} MB WebP total.')


if __name__ == '__main__':
    main()
