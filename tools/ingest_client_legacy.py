import hashlib
import json
import pathlib
import re
import shutil
import subprocess
from collections import defaultdict
from PIL import Image

CLI_EXE = r'D:\ddon-client-explorer\target\release\ddon-client-explorer.exe'
S2_UI = pathlib.Path(r'D:\DDON_02030004\nativePC\rom\ui')
S3_UI = pathlib.Path(r'D:\DDON_03040008\nativePC\rom\ui')
REPO_ROOT = pathlib.Path(r'D:\ddon-media')
ORIG_CLIENT_DIR = REPO_ROOT / 'originals' / 'client'
ORIG_S2_DIR = ORIG_CLIENT_DIR / 's2_legacy'
ORIG_INVENTORY = REPO_ROOT / 'originals' / 'client_inventory.json'
PUB_FULL_DIR = REPO_ROOT / 'public' / 'media' / 'client' / 'full'
PUB_THUMB_DIR = REPO_ROOT / 'public' / 'media' / 'client' / 'thumb'
PUB_DATA_PATH = REPO_ROOT / 'public' / 'data' / 'client.json'
TMP_S2_PNG = REPO_ROOT / '.tmp_s2_png'

MAX_DIM = 2048
THUMB_WIDTH = 440

S2_MAP_GROUPS = [
    ('pd001_m16', '0100'),
    ('pd001_m20', '0100'),
    ('pd001_m21', '0100'),
    ('rm004_m00', '0001'),
    ('rm004_m00', '0002'),
    ('rm004_m00', '0003'),
    ('rm004_m00', '0004'),
    ('rm004_m00', '0005'),
    ('rm004_m01', '0001'),
    ('rm004_m01', '0002'),
    ('rm004_m01', '0003'),
    ('rm004_m01', '0004'),
    ('rm004_m01', '0005'),
    ('rm004_m01', '0006'),
    ('rm004_m01', '0007'),
    ('rm004_m01', '0008'),
]

SINGLE_SPECS = [
    # Title & Credit Art (removed or revised vs Season 3)
    ('uGUITitle/titlebg_ID.tex', 'vocations_ui', 'タイトル画面背景 [Season 2]', 'Title Screen Background [Season 2]', ['wallpapers']),
    ('uGUITitle/title04_ID.tex', 'vocations_ui', 'シーズン2 タイトルロゴ装飾 [Season 2]', 'Season 2 Title Artwork [Season 2]', ['wallpapers']),
    ('uGUITitle/title02_ID.tex', 'vocations_ui', 'タイトルロゴバナー 02 [Season 2]', 'Title Logo Banner 02 [Season 2]', ['wallpapers']),
    ('uGUITitle/title1_HQ_ID.tex', 'vocations_ui', 'タイトルロゴ (パート1) [Season 2]', 'Title Logo (Part 1) [Season 2]', ['wallpapers']),
    ('05_credit/logo01_ID.tex', 'vocations_ui', 'スタッフロール・ロゴ 01 [Season 2]', 'Credits Logo 01 [Season 2]', ['wallpapers']),
    ('05_credit/logo02_ID.tex', 'vocations_ui', 'スタッフロール・ロゴ 02 [Season 2]', 'Credits Logo 02 [Season 2]', ['wallpapers']),
    ('05_credit/logo03_ID.tex', 'vocations_ui', 'スタッフロール・ロゴ 03 [Season 2]', 'Credits Logo 03 [Season 2]', ['wallpapers']),
    ('05_credit/logo04_ID.tex', 'vocations_ui', 'スタッフロール・ロゴ 04 [Season 2]', 'Credits Logo 04 [Season 2]', ['wallpapers']),
    ('05_credit/logo05_ID.tex', 'vocations_ui', 'スタッフロール・ロゴ 05 [Season 2]', 'Credits Logo 05 [Season 2]', ['wallpapers']),
    # Removed & Revised Tutorials
    ('02_tutorial/tu000027_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000027 [Season 2]', 'Tutorial Illustration: tu000027 [Season 2]', ['vocations']),
    ('02_tutorial/tu000028_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000028 [Season 2]', 'Tutorial Illustration: tu000028 [Season 2]', ['vocations']),
    ('02_tutorial/tu000033_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000033 [Season 2]', 'Tutorial Illustration: tu000033 [Season 2]', ['vocations']),
    ('02_tutorial/tu000075_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000075 [Season 2]', 'Tutorial Illustration: tu000075 [Season 2]', ['vocations']),
    ('02_tutorial/tu000264_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000264 [Season 2]', 'Tutorial Illustration: tu000264 [Season 2]', ['vocations']),
    ('02_tutorial/tu000266_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000266 [Season 2]', 'Tutorial Illustration: tu000266 [Season 2]', ['vocations']),
    ('02_tutorial/tu000002_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000002 [Season 2]', 'Tutorial Illustration: tu000002 [Season 2]', ['vocations']),
    ('02_tutorial/tu000097_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000097 [Season 2]', 'Tutorial Illustration: tu000097 [Season 2]', ['vocations']),
    ('02_tutorial/tu000105_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000105 [Season 2]', 'Tutorial Illustration: tu000105 [Season 2]', ['vocations']),
    ('02_tutorial/tu000128_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000128 [Season 2]', 'Tutorial Illustration: tu000128 [Season 2]', ['vocations']),
    ('02_tutorial/tu000173_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000173 [Season 2]', 'Tutorial Illustration: tu000173 [Season 2]', ['vocations']),
    ('02_tutorial/tu000174_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000174 [Season 2]', 'Tutorial Illustration: tu000174 [Season 2]', ['vocations']),
    ('02_tutorial/tu000211_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000211 [Season 2]', 'Tutorial Illustration: tu000211 [Season 2]', ['vocations']),
    ('02_tutorial/tu000260_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000260 [Season 2]', 'Tutorial Illustration: tu000260 [Season 2]', ['vocations']),
    ('02_tutorial/tu000281_ID.tex', 'tutorials', 'チュートリアル解説画像: tu000281 [Season 2]', 'Tutorial Illustration: tu000281 [Season 2]', ['vocations']),
    # Removed Spot Banner, Revised Photo Frame & Revised Icon
    ('spot/spl00675_ID.tex', 'spots', 'スポット・エリアバナー: spl00675 [Season 2]', 'Spot / Area Banner: spl00675 [Season 2]', ['world']),
    ('photoframe/ar00_phframe00_ID.tex', 'cards_frames', 'フォトフレーム: ar00_phframe00 [Season 2]', 'Photo Mode Frame: ar00_phframe00 [Season 2]', ['wallpapers']),
    ('00_common/icon_jw600022_9_ID.tex', 'icons', 'ジュエリーアイコン: icon_jw600022_9 [Season 2]', 'Jewelry Icon: icon_jw600022_9 [Season 2]', ['equipment']),
]


def sha256_file(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()


def sha256_pixels(im: Image.Image) -> str:
    return hashlib.sha256(im.convert('RGBA').tobytes()).hexdigest()


def prepare_image(im: Image.Image) -> Image.Image:
    if im.mode in ('RGBA', 'LA'):
        return im.convert('RGBA')
    if im.mode == 'P':
        return im.convert('RGBA') if 'transparency' in im.info else im.convert('RGB')
    return im.convert('RGB')


def save_webp_pair(im: Image.Image, item_id: str, quality: int = 86, max_edge: int = MAX_DIM) -> tuple[int, int, int, str, str]:
    ow, oh = im.size
    if max(ow, oh) > max_edge:
        scale = max_edge / max(ow, oh)
        full_im = im.resize((max(1, round(ow * scale)), max(1, round(oh * scale))), Image.Resampling.LANCZOS)
    else:
        full_im = im
    fw, fh = full_im.size
    fname = f'{item_id}.webp'
    fpath = PUB_FULL_DIR / fname
    full_im.save(fpath, format='WEBP', quality=quality, method=5)
    fbytes = fpath.stat().st_size
    frel = f'media/client/full/{fname}'

    if max(fw, fh) <= THUMB_WIDTH:
        return fw, fh, fbytes, frel, frel

    ts = THUMB_WIDTH / max(fw, fh)
    tim = full_im.resize((max(1, round(fw * ts)), max(1, round(fh * ts))), Image.Resampling.LANCZOS)
    tpath = PUB_THUMB_DIR / fname
    tim.save(tpath, format='WEBP', quality=80, method=4)
    return fw, fh, fbytes + tpath.stat().st_size, f'media/client/thumb/{fname}', frel


def main() -> None:
    if not PUB_DATA_PATH.exists():
        raise SystemExit('Run ingest_client.py first to build Season 3 base catalog.')

    catalog = json.loads(PUB_DATA_PATH.read_text(encoding='utf-8'))
    inventory = json.loads(ORIG_INVENTORY.read_text(encoding='utf-8'))

    # Strip any prior cs2_* / cms2_* legacy entries on re-run (never touch Season 3 c0001..c9999 IDs)
    base_items = [it for it in catalog['items'] if not (it['id'].startswith('cs2_') or it['id'].startswith('cms2_'))]
    base_inv = [it for it in inventory if not (it['id'].startswith('cs2_') or it['id'].startswith('cms2_'))]
    for p in list(PUB_FULL_DIR.glob('cs2_*.webp')) + list(PUB_FULL_DIR.glob('cms2_*.webp')) + list(PUB_THUMB_DIR.glob('cs2_*.webp')) + list(PUB_THUMB_DIR.glob('cms2_*.webp')):
        p.unlink()
    if ORIG_S2_DIR.exists():
        shutil.rmtree(ORIG_S2_DIR)
    if TMP_S2_PNG.exists():
        shutil.rmtree(TMP_S2_PNG)
    TMP_S2_PNG.mkdir(parents=True, exist_ok=True)

    # Hash existing Season 3 PNG pixel contents for strict deduplication
    print('Hashing Season 3 client originals for pixel deduplication...', flush=True)
    s3_pixel_hashes: set[str] = set()
    s3_file_hashes: set[str] = set()
    for p in ORIG_CLIENT_DIR.rglob('*.png'):
        s3_file_hashes.add(sha256_file(p))
        try:
            with Image.open(p) as im:
                s3_pixel_hashes.add(sha256_pixels(im))
        except Exception:
            pass
    print(f'  Indexed {len(s3_pixel_hashes)} unique Season 3 textures.', flush=True)

    # Index S2 UI .tex files by (top_folder, filename) so nested texture/ dirs resolve cleanly
    s2_tex_index: dict[tuple[str, str], pathlib.Path] = {}
    for p in S2_UI.rglob('*.tex'):
        rel_parts = p.relative_to(S2_UI).parts
        if rel_parts:
            s2_tex_index[(rel_parts[0], p.name)] = p

    # Convert selected Season 2 single .tex files
    single_inputs = []
    single_resolved_rel: dict[str, str] = {}
    for rel, *_ in SINGLE_SPECS:
        top_dir, _, fname = rel.partition('/')
        src = s2_tex_index.get((top_dir, fname))
        if src and src.exists():
            single_inputs.append(src)
            single_resolved_rel[rel] = str(src.relative_to(S2_UI)).replace('\\', '/')
        else:
            print(f'  WARNING: Missing S2 {(top_dir, fname)}')

    map_inputs = []
    s2_map_dir = S2_UI / '02_map'
    target_map_set = set(S2_MAP_GROUPS)
    for p in sorted(s2_map_dir.rglob('*.tex')):
        m = re.match(r'^(.+_m\d+)_(\d{4})_(\d{4})(?:_ID)?\.tex$', p.name)
        if m and (m.group(1), m.group(3)) in target_map_set:
            map_inputs.append(p)

    all_inputs = single_inputs + map_inputs
    print(f'Converting {len(all_inputs)} Season 2 .tex files via ddon-client-explorer...', flush=True)
    # Convert in batches of 40 so command line length stays safe
    for i in range(0, len(all_inputs), 40):
        batch = all_inputs[i : i + 40]
        cmd = [CLI_EXE, 'texture', '--to', 'png', '--out', str(TMP_S2_PNG)] + [str(p) for p in batch]
        subprocess.run(cmd, check=True)

    added_items = []
    added_inv = []
    seq_single = 0
    seq_map = 0

    # 1. Process single Season 2 assets
    for rel, subcat, t_ja, t_en, tags in SINGLE_SPECS:
        tex_name = pathlib.Path(rel).stem
        cand = list(TMP_S2_PNG.glob(f'{tex_name}.png')) + list(TMP_S2_PNG.glob(f'{tex_name}.*.png'))
        if not cand:
            print(f'  No PNG produced for {rel}')
            continue
        png_path = sorted(cand)[0]
        with Image.open(png_path) as raw:
            im = prepare_image(raw)
            if im.width < 16 or im.height < 16:
                continue
            if im.mode == 'RGBA' and im.getbbox() is None:
                continue
            pix_h = sha256_pixels(im)
            if pix_h in s3_pixel_hashes:
                print(f'  Skip duplicate (matches S3 pixels): {rel}')
                continue
            s3_pixel_hashes.add(pix_h)

            seq_single += 1
            cid = f'cs2_{seq_single:04d}_{pix_h[:8]}'
            out_dir = ORIG_S2_DIR / subcat
            out_dir.mkdir(parents=True, exist_ok=True)
            orig_out = out_dir / f'{cid}.png'
            shutil.copy2(png_path, orig_out)
            orig_bytes = orig_out.stat().st_size
            ow, oh = im.size
            w, h_px, wbytes, trel, frel = save_webp_pair(im, cid, quality=86 if subcat != 'icons' else 90)

        resolved_rel = single_resolved_rel.get(rel, rel)
        added_items.append({
            'id': cid,
            'section': 'client',
            'subcategory': subcat,
            'tags': tags,
            'era': 'season2',
            'date': 'Season 2',
            'titleJa': t_ja,
            'titleEn': t_en,
            'source': 'DDON Client v2.3 (Season 2)',
            'origPath': f'nativePC/rom/ui/{resolved_rel}',
            'relatedUrl': '',
            'width': w,
            'height': h_px,
            'origWidth': ow,
            'origHeight': oh,
            'origFormat': 'PNG',
            'origBytes': orig_bytes,
            'webpBytes': wbytes,
            'thumb': trel,
            'full': frel,
        })
        added_inv.append({
            'id': cid,
            'subcategory': subcat,
            'origFile': str(orig_out.relative_to(REPO_ROOT)).replace('\\', '/'),
            'sourcePath': f'DDON_02030004/nativePC/rom/ui/{rel}',
            'origWidth': ow,
            'origHeight': oh,
            'origBytes': orig_bytes,
        })

    # 2. Stitch Season 2-only maps
    converted_map_groups: dict[tuple[str, str], list[tuple[int, int, pathlib.Path]]] = defaultdict(list)
    for p in TMP_S2_PNG.glob('*.png'):
        m = re.match(r'^(.+_m\d+)_(\d{2})(\d{2})_(\d{4})(?:_ID)?\.png$', p.name)
        if m and (m.group(1), m.group(4)) in target_map_set:
            converted_map_groups[(m.group(1), m.group(4))].append((int(m.group(2)), int(m.group(3)), p))

    for (map_id, layer), tiles in sorted(converted_map_groups.items()):
        rows = [t[0] for t in tiles]
        cols = [t[1] for t in tiles]
        min_r, max_r = min(rows), max(rows)
        min_c, max_c = min(cols), max(cols)
        canvas = Image.new('RGBA', ((max_c - min_c + 1) * 512, (max_r - min_r + 1) * 512), (0, 0, 0, 0))
        has_rgb = False
        for r, c, tf in tiles:
            with Image.open(tf) as rt:
                if rt.mode == 'RGB':
                    has_rgb = True
                canvas.paste(rt.convert('RGBA'), ((c - min_c) * 512, (r - min_r) * 512))
        bbox = canvas.getbbox()
        if not bbox:
            continue
        stitched = canvas.crop(bbox)
        if has_rgb:
            rgb_bbox = stitched.convert('RGB').getbbox()
            if not rgb_bbox:
                continue
            if rgb_bbox != (0, 0, stitched.width, stitched.height):
                stitched = stitched.crop(rgb_bbox)
        if stitched.width < 64 or stitched.height < 64:
            continue
        if stitched.getextrema()[3][0] == 255:
            stitched = stitched.convert('RGB')

        pix_h = sha256_pixels(stitched)
        if pix_h in s3_pixel_hashes:
            print(f'  Skip duplicate map (matches S3): {map_id}_{layer}')
            continue
        s3_pixel_hashes.add(pix_h)

        seq_map += 1
        cid = f'cms2_{seq_map:03d}_{pix_h[:8]}'
        out_dir = ORIG_S2_DIR / 'maps'
        out_dir.mkdir(parents=True, exist_ok=True)
        orig_out = out_dir / f'{cid}_{map_id}_{layer}.png'
        stitched.save(orig_out, format='PNG', optimize=False)
        orig_bytes = orig_out.stat().st_size
        ow, oh = stitched.size
        w, h_px, wbytes, trel, frel = save_webp_pair(stitched, cid, quality=85, max_edge=MAX_DIM)

        base_code, _, floor_code = map_id.rpartition('_')
        ja_kind = 'ルーム・ダンジョンマップ' if base_code.startswith('rm') else 'パーソナル・専用ダンジョンマップ'
        en_kind = 'Dungeon / Room Map' if base_code.startswith('rm') else 'Instance Dungeon Map'
        layer_s = f' (レイヤー {layer})' if layer != '0000' else ''
        layer_e = f' (Layer {layer})' if layer != '0000' else ''
        rel_orig = f'nativePC/rom/ui/02_map/{map_id}_*_{layer} ({len(tiles)} tiles, Season 2)'

        added_items.append({
            'id': cid,
            'section': 'client',
            'subcategory': 'maps',
            'tags': ['world'],
            'era': 'season2',
            'date': 'Season 2',
            'titleJa': f'{ja_kind}: {base_code} ({floor_code}){layer_s} [Season 2]',
            'titleEn': f'{en_kind}: {base_code} (Floor {floor_code}){layer_e} [Season 2]',
            'source': 'DDON Client v2.3 (Season 2)',
            'origPath': rel_orig,
            'relatedUrl': '',
            'width': w,
            'height': h_px,
            'origWidth': ow,
            'origHeight': oh,
            'origFormat': 'PNG (Stitched)',
            'origBytes': orig_bytes,
            'webpBytes': wbytes,
            'thumb': trel,
            'full': frel,
        })
        added_inv.append({
            'id': cid,
            'subcategory': 'maps',
            'origFile': str(orig_out.relative_to(REPO_ROOT)).replace('\\', '/'),
            'sourcePath': rel_orig,
            'origWidth': ow,
            'origHeight': oh,
            'origBytes': orig_bytes,
        })

    if TMP_S2_PNG.exists():
        shutil.rmtree(TMP_S2_PNG)

    all_items = base_items + added_items
    sub_counts: dict[str, int] = defaultdict(int)
    for x in all_items:
        sub_counts[x['subcategory']] += 1
    catalog['stats'] = {
        'count': len(all_items),
        'origBytes': sum(x['origBytes'] for x in all_items),
        'webpBytes': sum(x['webpBytes'] for x in all_items),
        'subcategories': dict(sub_counts),
    }
    catalog['items'] = all_items
    PUB_DATA_PATH.write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    ORIG_INVENTORY.write_text(json.dumps(base_inv + added_inv, ensure_ascii=False, indent=2), encoding='utf-8')

    print(f'\nSeason 2 legacy client ingest complete!')
    print(f'  Added {len(added_items)} unique Season 2 items (client total now {len(all_items)})')


if __name__ == '__main__':
    main()
