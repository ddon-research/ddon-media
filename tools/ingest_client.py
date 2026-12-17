import hashlib
import json
import pathlib
import re
import shutil
from collections import defaultdict
from PIL import Image

UI_ROOT = pathlib.Path(r'D:\DDON_03040008\nativePC\rom\ui')
REPO_ROOT = pathlib.Path(r'D:\ddon-media')
ORIG_CLIENT_DIR = REPO_ROOT / 'originals' / 'client'
ORIG_INVENTORY = REPO_ROOT / 'originals' / 'client_inventory.json'
PUB_FULL_DIR = REPO_ROOT / 'public' / 'media' / 'client' / 'full'
PUB_THUMB_DIR = REPO_ROOT / 'public' / 'media' / 'client' / 'thumb'
PUB_DATA_PATH = REPO_ROOT / 'public' / 'data' / 'client.json'

MAX_DIM = 2048
THUMB_WIDTH = 440

JOB_NAMES = {
    '01': ('ファイター', 'Fighter'),
    '02': ('ハンター', 'Hunter'),
    '03': ('プリースト', 'Priest'),
    '04': ('シールドセージ', 'Shield Sage'),
    '05': ('シーカー', 'Seeker'),
    '06': ('ソーサラー', 'Sorcerer'),
    '07': ('エレメントアーチャー', 'Element Archer'),
    '08': ('ウォーリアー', 'Warrior'),
    '09': ('アルケミスト', 'Alchemist'),
    '10': ('スピリットランサー', 'Spirit Lancer'),
    '11': ('ハイセプター', 'High Scepter'),
}

ICON_GROUPS = [
    ('icon_wp', '武器アイコン', 'Weapon Icon', 'equipment'),
    ('icon_wb', 'サブ武器アイコン', 'Sub-Weapon Icon', 'equipment'),
    ('icon_wl', 'サブ武器アイコン', 'Sub-Weapon Icon', 'equipment'),
    ('icon_ah', '頭防具アイコン', 'Head Armor Icon', 'equipment'),
    ('icon_ab', '胴アーマーアイコン', 'Body Armor Icon', 'equipment'),
    ('icon_aa', '腕防具アイコン', 'Arm Armor Icon', 'equipment'),
    ('icon_al', '脚防具アイコン', 'Leg Armor Icon', 'equipment'),
    ('icon_ao', '胴ウェアアイコン', 'Overwear Icon', 'equipment'),
    ('icon_kg', '脚ウェアアイコン', 'Leg Wear Icon', 'equipment'),
    ('icon_jw', 'ジュエリーアイコン', 'Jewelry Icon', 'equipment'),
    ('icon_ac', 'アクセサリーアイコン', 'Accessory Icon', 'equipment'),
    ('icon_item', 'アイテムアイコン', 'Item Icon', 'equipment'),
    ('icon_sp', '特殊アイコン', 'Special Icon', 'vocations'),
    ('icon_lt', 'クラフト・その他アイコン', 'Craft & Misc Icon', 'equipment'),
    ('icon_dragonskill', '竜力スキルアイコン', 'Dragon Ability Icon', 'vocations'),
    ('pspskill_', 'ポーンSPスキルアイコン', 'Pawn SP Skill Icon', 'vocations'),
    ('evidence_', '証拠・クエストアイコン', 'Evidence Icon', 'campaigns'),
    ('ability_', 'アビリティアイコン', 'Augment Icon', 'vocations'),
    ('skill_', 'スキルアイコン', 'Skill Icon', 'vocations'),
    ('myroom_icon_', 'マイルームアイコン', 'My Room Icon', 'equipment'),
    ('cardback_icon_', 'カードデザインアイコン', 'Card Back Icon', 'wallpapers'),
]

SPECIAL_UI_TITLES = {
    'titlebg_s3_ID.png': ('シーズン3 タイトル画面背景', 'Season 3 Title Screen Background'),
    'title0_HQ_ID.png': ('タイトルロゴ (パート0)', 'Title Logo (Part 0)'),
    'title1_HQ_ID.png': ('タイトルロゴ (パート1)', 'Title Logo (Part 1)'),
    'title2_HQ_ID.png': ('タイトルロゴ (パート2)', 'Title Logo (Part 2)'),
    'title04_s3_ID.png': ('シーズン3 タイトル演出', 'Season 3 Title Artwork'),
    'title01_ID.png': ('タイトルロゴバナー 01', 'Title Logo Banner 01'),
    'title02_ID.png': ('タイトルロゴバナー 02', 'Title Logo Banner 02'),
    'title03_ID.png': ('タイトルロゴバナー 03', 'Title Logo Banner 03'),
    'eventviewer_bg_ID.png': ('イベントビューアー背景', 'Event Viewer Background'),
    'COG_logo_ID.png': ('Capcom Online Games ロゴ', 'Capcom Online Games Logo'),
    'capcom_NOMIP.png': ('CAPCOM ロゴ', 'CAPCOM Logo'),
    'MTfw_NOMIP.png': ('MT Framework ロゴ', 'MT Framework Logo'),
    'orb00_ID.png': ('覚者の自室・ドグマオーブ 00', 'Dogma Orb Graphic 00'),
    'orb01_ID.png': ('ドグマオーブ 01', 'Dogma Orb Graphic 01'),
    'orb02_ID.png': ('ドグマオーブ 02', 'Dogma Orb Graphic 02'),
    'orb03_ID.png': ('ドグマオーブ 03', 'Dogma Orb Graphic 03'),
    'orb04_ID.png': ('ドグマオーブ 04', 'Dogma Orb Graphic 04'),
    'orb05_ID.png': ('ジョブオーブツリー背景', 'Vocation Orb Tree Backdrop'),
    'clan_emblembase00_ID.png': ('クランエンブレムベース 00', 'Clan Emblem Base 00'),
    'clan_emblembase01_ID.png': ('クランエンブレムベース 01', 'Clan Emblem Base 01'),
    'logo00_ID.png': ('スタッフロール・タイトルロゴ 00', 'Credits Title Logo 00'),
    'logo01_ID.png': ('スタッフロール・ロゴ 01', 'Credits Logo 01'),
    'logo02_ID.png': ('スタッフロール・ロゴ 02', 'Credits Logo 02'),
    'logo03_ID.png': ('スタッフロール・ロゴ 03', 'Credits Logo 03'),
    'logo04_ID.png': ('スタッフロール・ロゴ 04', 'Credits Logo 04'),
    'logo05_ID.png': ('スタッフロール・ロゴ 05', 'Credits Logo 05'),
    'field003_map_ID.png': ('レスタニア新聞 エリアマップ (field003)', 'Lestania Newspaper Area Map (field003)'),
    'field004_map_ID.png': ('レスタニア新聞 エリアマップ (field004)', 'Lestania Newspaper Area Map (field004)'),
    'field005_map_ID.png': ('レスタニア新聞 エリアマップ (field005)', 'Lestania Newspaper Area Map (field005)'),
    'map_ID.png': ('レスタニア新聞 ワールドマップ装飾', 'Lestania Newspaper Map UI'),
    'news_banner00_ID.png': ('レスタニア新聞 バナー装飾', 'Lestania Newspaper Banner UI'),
}


def sha256_file(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()


def clean_stem(name: str) -> str:
    s = pathlib.Path(name).stem
    s = re.sub(r'(_win|_AM_NOMIP|_NOMIP|_HQ|_jpn|_ID)+$', '', s)
    s = re.sub(r'_ID$', '', s)
    return s


def prepare_image(im: Image.Image) -> Image.Image:
    if im.mode in ('RGBA', 'LA'):
        return im.convert('RGBA')
    if im.mode == 'P':
        return im.convert('RGBA') if 'transparency' in im.info else im.convert('RGB')
    return im.convert('RGB')


def save_webp_pair(
    im: Image.Image,
    item_id: str,
    full_quality: int = 86,
    max_edge: int = MAX_DIM,
) -> tuple[int, int, int, str, str]:
    """Encode full WebP and thumbnail WebP (reusing full for <=440px assets). Returns (w, h, total_webp_bytes, thumb_rel, full_rel)."""
    orig_w, orig_h = im.size
    if max(orig_w, orig_h) > max_edge:
        scale = max_edge / max(orig_w, orig_h)
        target_size = (max(1, round(orig_w * scale)), max(1, round(orig_h * scale)))
        full_im = im.resize(target_size, Image.Resampling.LANCZOS)
    else:
        full_im = im

    full_w, full_h = full_im.size
    full_name = f'{item_id}.webp'
    full_path = PUB_FULL_DIR / full_name
    full_im.save(full_path, format='WEBP', quality=full_quality, method=5)
    full_bytes = full_path.stat().st_size
    full_rel = f'media/client/full/{full_name}'

    if max(full_w, full_h) <= THUMB_WIDTH:
        return full_w, full_h, full_bytes, full_rel, full_rel

    t_scale = THUMB_WIDTH / max(full_w, full_h)
    t_size = (max(1, round(full_w * t_scale)), max(1, round(full_h * t_scale)))
    thumb_im = full_im.resize(t_size, Image.Resampling.LANCZOS)
    thumb_path = PUB_THUMB_DIR / full_name
    thumb_im.save(thumb_path, format='WEBP', quality=80, method=4)
    thumb_bytes = thumb_path.stat().st_size
    thumb_rel = f'media/client/thumb/{full_name}'
    return full_w, full_h, full_bytes + thumb_bytes, thumb_rel, full_rel


def main() -> None:
    if not UI_ROOT.exists():
        raise SystemExit(f'Missing client UI folder: {UI_ROOT}')

    for d in (ORIG_CLIENT_DIR, PUB_FULL_DIR, PUB_THUMB_DIR):
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True, exist_ok=True)
    PUB_DATA_PATH.parent.mkdir(parents=True, exist_ok=True)

    items = []
    inventory = []
    seq = 0
    seen_hashes: dict[str, str] = {}

    def next_id(prefix: str = 'c') -> str:
        nonlocal seq
        seq += 1
        return f'{prefix}{seq:04d}'

    def add_single_file(
        src: pathlib.Path,
        subcategory: str,
        title_ja: str,
        title_en: str,
        tags: list[str],
        crop_black: bool = False,
        quality: int = 86,
        dedupe: bool = True,
    ) -> None:
        if dedupe:
            h = sha256_file(src)
            if h in seen_hashes:
                return
            seen_hashes[h] = src.name

        with Image.open(src) as raw:
            im = prepare_image(raw)
            if crop_black:
                bbox = im.convert('RGB').getbbox() if im.mode == 'RGB' else im.getbbox()
                if not bbox:
                    return
                if bbox != (0, 0, im.width, im.height):
                    im = im.crop(bbox)
            if im.width < 16 or im.height < 16:
                return
            # Check empty fully-transparent image
            if im.mode == 'RGBA' and im.getbbox() is None:
                return

            cid = f'{next_id()}_{sha256_file(src)[:8]}'
            sub_dir = ORIG_CLIENT_DIR / subcategory
            sub_dir.mkdir(parents=True, exist_ok=True)
            orig_out = sub_dir / f'{cid}.png'
            if crop_black:
                im.save(orig_out, format='PNG', optimize=False)
            else:
                shutil.copy2(src, orig_out)

            orig_bytes = orig_out.stat().st_size
            orig_w, orig_h = im.size
            w, h_px, webp_bytes, thumb_rel, full_rel = save_webp_pair(im, cid, full_quality=quality)

        rel_orig = str(src.relative_to(pathlib.Path(r'D:\DDON_03040008'))).replace('\\', '/')
        items.append({
            'id': cid,
            'section': 'client',
            'subcategory': subcategory,
            'tags': tags,
            'era': 'season3',
            'date': '',
            'titleJa': title_ja,
            'titleEn': title_en,
            'source': 'DDON Client v3.4',
            'origPath': rel_orig,
            'relatedUrl': '',
            'width': w,
            'height': h_px,
            'origWidth': orig_w,
            'origHeight': orig_h,
            'origFormat': 'PNG',
            'origBytes': orig_bytes,
            'webpBytes': webp_bytes,
            'thumb': thumb_rel,
            'full': full_rel,
        })
        inventory.append({
            'id': cid,
            'subcategory': subcategory,
            'origFile': str(orig_out.relative_to(REPO_ROOT)).replace('\\', '/'),
            'sourcePath': rel_orig,
            'origWidth': orig_w,
            'origHeight': orig_h,
            'origBytes': orig_bytes,
        })

    # 1. Loading Screens
    print('1/9 Processing loading screens...')
    loading_files = sorted((UI_ROOT / '04_loading_png').glob('*.png'))
    extra_load = UI_ROOT / 'uGUILoading_png' / 'pic00_win_ID.png'
    if extra_load.exists():
        loading_files.append(extra_load)
    for f in loading_files:
        stem = clean_stem(f.name)
        add_single_file(
            f,
            'loading',
            f'ローディング画面: {stem}',
            f'Loading Screen: {stem}',
            ['wallpapers'],
            crop_black=True,
            quality=86,
        )

    # 2. World & Dungeon Maps (stitched from 512x512 tiles)
    print('2/9 Stitching and processing maps...')
    map_groups: dict[tuple[str, str], list[tuple[int, int, pathlib.Path]]] = defaultdict(list)
    for f in sorted((UI_ROOT / '02_map_png').glob('*.png')):
        m = re.match(r'^(.+_m\d+)_(\d{2})(\d{2})_(\d{4})(?:_ID)?\.png$', f.name)
        if m:
            map_groups[(m.group(1), m.group(4))].append((int(m.group(2)), int(m.group(3)), f))

    for (map_id, layer), tiles in sorted(map_groups.items()):
        rows = [t[0] for t in tiles]
        cols = [t[1] for t in tiles]
        min_r, max_r = min(rows), max(rows)
        min_c, max_c = min(cols), max(cols)
        tile_w, tile_h = 512, 512
        canvas = Image.new('RGBA', ((max_c - min_c + 1) * tile_w, (max_r - min_r + 1) * tile_h), (0, 0, 0, 0))
        has_rgb = False
        for r, c, tf in tiles:
            with Image.open(tf) as raw_tile:
                if raw_tile.mode == 'RGB':
                    has_rgb = True
                tile = raw_tile.convert('RGBA')
                canvas.paste(tile, ((c - min_c) * tile_w, (r - min_r) * tile_h))

        bbox = canvas.getbbox()
        if not bbox:
            continue
        stitched = canvas.crop(bbox)
        # For purely opaque RGB field/room maps, also trim solid pure-black border margins if any
        if has_rgb:
            rgb_bbox = stitched.convert('RGB').getbbox()
            if not rgb_bbox:
                continue
            if rgb_bbox != (0, 0, stitched.width, stitched.height):
                stitched = stitched.crop(rgb_bbox)

        if stitched.width < 64 or stitched.height < 64:
            continue

        # Convert to RGB if fully opaque to save disk space & WebP size
        extrema = stitched.getextrema()
        if extrema[3][0] == 255:
            stitched = stitched.convert('RGB')

        base_code, _, floor_code = map_id.rpartition('_')
        if base_code.startswith('sfield'):
            ja_kind, en_kind = 'サブフィールドマップ', 'Sub-Field Map'
        elif base_code.startswith('field'):
            ja_kind, en_kind = 'フィールドマップ', 'Field Map'
        elif base_code.startswith('lb'):
            ja_kind, en_kind = 'ロビー・拠点マップ', 'Lobby & Town Map'
        elif base_code.startswith('rm'):
            ja_kind, en_kind = 'ルーム・ダンジョンマップ', 'Dungeon / Room Map'
        elif base_code.startswith('pd'):
            ja_kind, en_kind = 'パーソナル・専用ダンジョンマップ', 'Instance Dungeon Map'
        else:
            ja_kind, en_kind = 'エリアマップ', 'Area Map'

        layer_suffix_ja = f' (レイヤー {layer})' if layer != '0000' else ''
        layer_suffix_en = f' (Layer {layer})' if layer != '0000' else ''
        title_ja = f'{ja_kind}: {base_code} ({floor_code}){layer_suffix_ja}'
        title_en = f'{en_kind}: {base_code} (Floor {floor_code}){layer_suffix_en}'

        sub_dir = ORIG_CLIENT_DIR / 'maps'
        sub_dir.mkdir(parents=True, exist_ok=True)
        cid_prefix = next_id('cm')
        h_hex = hashlib.sha256(f'{map_id}_{layer}_{len(tiles)}'.encode()).hexdigest()[:8]
        cid = f'{cid_prefix}_{h_hex}'
        orig_out = sub_dir / f'{cid}_{map_id}_{layer}.png'
        stitched.save(orig_out, format='PNG', optimize=False)
        orig_bytes = orig_out.stat().st_size
        orig_w, orig_h = stitched.size
        w, h_px, webp_bytes, thumb_rel, full_rel = save_webp_pair(stitched, cid, full_quality=85, max_edge=MAX_DIM)

        rel_orig = f'nativePC/rom/ui/02_map_png/{map_id}_*_{layer} ({len(tiles)} tiles)'
        items.append({
            'id': cid,
            'section': 'client',
            'subcategory': 'maps',
            'tags': ['world'],
            'era': 'season3',
            'date': '',
            'titleJa': title_ja,
            'titleEn': title_en,
            'source': 'DDON Client v3.4',
            'origPath': rel_orig,
            'relatedUrl': '',
            'width': w,
            'height': h_px,
            'origWidth': orig_w,
            'origHeight': orig_h,
            'origFormat': 'PNG (Stitched)',
            'origBytes': orig_bytes,
            'webpBytes': webp_bytes,
            'thumb': thumb_rel,
            'full': full_rel,
        })
        inventory.append({
            'id': cid,
            'subcategory': 'maps',
            'origFile': str(orig_out.relative_to(REPO_ROOT)).replace('\\', '/'),
            'sourcePath': rel_orig,
            'origWidth': orig_w,
            'origHeight': orig_h,
            'origBytes': orig_bytes,
        })

    # 3. In-Game News & Event Banners
    print('3/9 Processing in-game news banners...')
    news_files = sorted((UI_ROOT / 'news_png').glob('*.png'))
    news_files += sorted((UI_ROOT / 'uGUIBoxGachaInfo_png').glob('gacha_bannar_*.png'))
    for f in news_files:
        stem = clean_stem(f.name)
        add_single_file(
            f,
            'news',
            f'ゲーム内お知らせバナー: {stem}',
            f'In-Game News Banner: {stem}',
            ['campaigns'],
            quality=86,
        )

    # 4. Tutorials
    print('4/9 Processing tutorial illustrations...')
    for f in sorted((UI_ROOT / '02_tutorial_png').glob('*.png')):
        stem = clean_stem(f.name)
        add_single_file(
            f,
            'tutorials',
            f'チュートリアル解説画像: {stem}',
            f'Tutorial Illustration: {stem}',
            ['vocations'],
            quality=86,
        )

    # 5. Area & Spot Banners
    print('5/9 Processing area & spot banners...')
    for f in sorted((UI_ROOT / 'spot_png').glob('*.png')):
        stem = clean_stem(f.name)
        add_single_file(
            f,
            'spots',
            f'スポット・エリアバナー: {stem}',
            f'Spot / Area Banner: {stem}',
            ['world'],
            quality=86,
        )

    # 6. Quests & Story Banners
    print('6/9 Processing quest & royal banners...')
    for f in sorted((UI_ROOT / 'quest_png').glob('*.png')):
        stem = clean_stem(f.name)
        add_single_file(
            f,
            'quests',
            f'クエスト・エクストリームバナー: {stem}',
            f'Quest Banner: {stem}',
            ['campaigns'],
            quality=86,
        )
    for f in sorted((UI_ROOT / 'royal_png').glob('*.png')):
        stem = clean_stem(f.name)
        add_single_file(
            f,
            'quests',
            f'パーソナルクエスト・王宮画像: {stem}',
            f'Personal Quest / Royal Banner: {stem}',
            ['characters'],
            quality=86,
        )

    # 7. Arisen Cards & Photo Frames
    print('7/9 Processing Arisen card backs & photo frames...')
    for f in sorted((UI_ROOT / 'cardback_png').glob('*.png')):
        stem = clean_stem(f.name)
        add_single_file(
            f,
            'cards_frames',
            f'覚者カード背景: {stem}',
            f'Arisen Card Back: {stem}',
            ['wallpapers'],
            quality=88,
        )
    for f in sorted((UI_ROOT / 'photoframe_png').glob('ar00_phframe*.png')):
        stem = clean_stem(f.name)
        add_single_file(
            f,
            'cards_frames',
            f'スクリーンショット用フォトフレーム: {stem}',
            f'Photo Mode Frame: {stem}',
            ['wallpapers'],
            quality=86,
        )

    # 8. Vocations, Emblems & Title Art
    print('8/9 Processing vocation art, emblems & title UI...')
    for f in sorted((UI_ROOT / 'job_png').glob('job_*.png')):
        m = re.search(r'job_(\d{2})', f.name)
        j_ja, j_en = JOB_NAMES.get(m.group(1), (clean_stem(f.name), clean_stem(f.name))) if m else (clean_stem(f.name), clean_stem(f.name))
        add_single_file(
            f,
            'vocations_ui',
            f'ジョブポートレート: {j_ja}',
            f'Vocation Portrait: {j_en}',
            ['vocations'],
            quality=88,
        )

    for f in sorted((UI_ROOT / '00_common_png').glob('emblem*.png')):
        stem = clean_stem(f.name)
        add_single_file(
            f,
            'vocations_ui',
            f'エンブレム画像: {stem}',
            f'Emblem Graphic: {stem}',
            ['vocations'],
            quality=90,
        )

    ui_curated_paths = [
        (UI_ROOT / '05_credit_png', '*.png', ['wallpapers']),
        (UI_ROOT / 'uGUITitle_png', '*.png', ['wallpapers']),
        (UI_ROOT / 'uGUIEventViewerBG_png', '*.png', ['wallpapers']),
        (UI_ROOT / 'uGUICapLogo_png', '*.png', ['wallpapers']),
        (UI_ROOT / 'uGUIDogmaOrb_png', 'orb*.png', ['vocations']),
        (UI_ROOT / 'uGUIJobOrbTree_png', 'orb*.png', ['vocations']),
        (UI_ROOT / 'uGUIClanEmblem_png', 'clan_emblembase*.png', ['wallpapers']),
        (UI_ROOT / 'uGUINewspaper_png', 'area*_AM_NOMIP.png', ['world']),
        (UI_ROOT / 'uGUINewspaper_png', '*map_ID.png', ['world']),
        (UI_ROOT / 'uGUINewspaper_png', 'news_banner00_ID.png', ['campaigns']),
    ]
    for folder, pat, tags in ui_curated_paths:
        if not folder.exists():
            continue
        for f in sorted(folder.glob(pat)):
            if f.name in ('effect_ID.png', 'menu01_ID.png') or f.name.startswith('ddo_font'):
                continue
            ja_en = SPECIAL_UI_TITLES.get(f.name)
            if ja_en:
                t_ja, t_en = ja_en
            else:
                stem = clean_stem(f.name)
                t_ja = f'ゲームUIアート: {stem}'
                t_en = f'Game UI Artwork: {stem}'
            add_single_file(f, 'vocations_ui', t_ja, t_en, tags, quality=88)

    # 9. Equipment, Item & Skill Icons
    print('9/9 Processing equipment, item & skill icons...')
    icon_sources = []
    for pat in ('icon_*', 'pspskill_*', 'evidence_*'):
        icon_sources.extend(sorted((UI_ROOT / '00_common_png').glob(f'{pat}.png')))
    for extra_dir in ('ability_png', 'skill_png', 'myroom_icon_png', 'cardback_icon_png'):
        icon_sources.extend(sorted((UI_ROOT / extra_dir).glob('*.png')))

    for f in icon_sources:
        stem = clean_stem(f.name)
        ja_lbl, en_lbl, tag = 'ゲーム内アイコン', 'In-Game Icon', 'equipment'
        for pref, j_l, e_l, t_l in ICON_GROUPS:
            if f.name.startswith(pref):
                ja_lbl, en_lbl, tag = j_l, e_l, t_l
                break
        add_single_file(
            f,
            'icons',
            f'{ja_lbl}: {stem}',
            f'{en_lbl}: {stem}',
            [tag],
            quality=90,
        )

    orig_total = sum(x['origBytes'] for x in items)
    webp_total = sum(x['webpBytes'] for x in items)
    sub_counts: dict[str, int] = defaultdict(int)
    for x in items:
        sub_counts[x['subcategory']] += 1

    catalog = {
        'stats': {
            'count': len(items),
            'origBytes': orig_total,
            'webpBytes': webp_total,
            'subcategories': dict(sub_counts),
        },
        'items': items,
    }
    PUB_DATA_PATH.write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    ORIG_INVENTORY.write_text(json.dumps(inventory, ensure_ascii=False, indent=2), encoding='utf-8')

    print(f'\nClient ingest complete!')
    print(f'  Total client items: {len(items)}')
    print(f'  Breakdown: {dict(sub_counts)}')
    print(f'  Originals: {orig_total / 1048576:.1f} MB -> WebP (full+thumb): {webp_total / 1048576:.1f} MB')
    print(f'  client.json size: {PUB_DATA_PATH.stat().st_size / 1048576:.2f} MB')


if __name__ == '__main__':
    main()
