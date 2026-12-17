import hashlib
import html
import io
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from collections import defaultdict

import imagehash
from PIL import Image, ImageFile
from warcio.archiveiterator import ArchiveIterator

ImageFile.LOAD_TRUNCATED_IMAGES = True
Image.MAX_IMAGE_PIXELS = 40_000_000

MEDIA_ROOT = r"D:\ddon-media"
ORIGINALS_DIR = os.path.join(MEDIA_ROOT, "originals")
FULL_DIR = os.path.join(MEDIA_ROOT, "public", "media", "full")
THUMB_DIR = os.path.join(MEDIA_ROOT, "public", "media", "thumb")
DATA_DIR = os.path.join(MEDIA_ROOT, "public", "data")
TMP_7Z = os.path.join(MEDIA_ROOT, ".tmp_7z")
WACZ_PATH = os.path.join(MEDIA_ROOT, ".tmp_wacz", "4gamer-ddon.wacz")
SEVENZ = r"C:\Program Files\7-Zip-Zstandard\7z.exe"

IMG_EXTS = (".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp")

# Filter out site chrome / buttons / thumbnails / charts / tiny sprites
SKIP_PATH_RE = re.compile(
    r"(/common/img/(parts|btn|nav|bg|line|ico|sp|common)|"
    r"/common/img/item/(bg|item)/|"
    r"/thumb/|/pc/img/thumb/|/s/img/thumb/|"
    r"(^|/)(btn_|nav_|header_|footer_|ico_|icon_|spacer|dot_|line_|bg_repeat|frame_|loading|spinner|ami\.gif|sns\.jpg|favicon|apple-touch|graph_)|"
    r"rubyinstaller|hatena|amazon|twitter\.com|captrophy/img/ui)",
    re.I,
)

# Source priority tiebreaker
def source_priority(source_group, rel_path):
    p = rel_path.replace("\\", "/").lower()
    if source_group == "4gamer":
        return 10 if "/tn/" not in p else 2
    if "bimg.dd-on.jp" in p:
        return 8
    if "img.dd-on.jp" in p:
        return 7
    if "www.dd-on.jp" in p:
        return 6
    if "members.dd-on.jp" in p:
        return 5
    return 3


def hamming64(a, b):
    return (a ^ b).bit_count()


def load_notice_metadata():
    aid_meta = {}
    for fn, key in [
        (r"D:\ddon-members\src\data\notices.generated.json", "ja"),
        (r"D:\ddon-members\src\data\notices.en.generated.json", "en"),
    ]:
        if not os.path.exists(fn):
            continue
        data = json.load(open(fn, encoding="utf-8"))
        for lst in data.get("catLists", {}).values():
            for row in lst:
                aid = str(row.get("aid") or "")
                if not aid:
                    continue
                cur = aid_meta.setdefault(aid, {"date": row.get("date", ""), "docId": row.get("docId"), "titleJa": "", "titleEn": ""})
                if row.get("date") and not cur["date"]:
                    cur["date"] = row["date"]
                if row.get("docId") and not cur["docId"]:
                    cur["docId"] = row["docId"]
                if key == "ja":
                    cur["titleJa"] = row.get("title", "")
                else:
                    cur["titleEn"] = row.get("title", "")

    # Also extract special microsite titles from D:\ddon-members\docs\info\special.mdx
    special_meta = {}
    for mdx_p, lang in [
        (r"D:\ddon-members\docs\info\special.mdx", "ja"),
        (r"D:\ddon-members\i18n\en\docusaurus-plugin-content-docs\current\info\special.mdx", "en"),
    ]:
        if not os.path.exists(mdx_p):
            continue
        txt = open(mdx_p, encoding="utf-8").read()
        for m in re.finditer(r'href="/ddon-members/(?:en/)?info/special/([^/"]+)/[^"]*"[^>]*>([^<]+)</a>', txt):
            slug, title = m.group(1), html.unescape(m.group(2)).strip()
            title = re.sub(r"\s*\|.*$", "", title).strip()
            cur = special_meta.setdefault(slug, {"titleJa": slug, "titleEn": slug})
            if lang == "ja":
                cur["titleJa"] = title
            else:
                cur["titleEn"] = title
    return aid_meta, special_meta


def infer_era_and_date(path_str, raw_date=""):
    p = path_str.replace("\\", "/").lower()
    if raw_date:
        m = re.match(r"(\d{4})[-/](\d{1,2})[-/]?(\d{1,2})?", raw_date)
        if m:
            y, mo = int(m.group(1)), int(m.group(2))
            if y < 2015 or (y == 2015 and mo < 8):
                return "prelaunch", raw_date
            if y == 2015 or (y == 2016 and mo <= 6):
                return "season1", raw_date
            if y == 2016 or (y == 2017 and mo <= 7):
                return "season2", raw_date
            return "season3", raw_date

    if any(k in p for k in ["/test/alpha", "/test/beta", "/starting/", "alplat"]):
        return "prelaunch", raw_date
    if any(k in p for k in ["season3", "3rd_anniversary", "high-scepter", "despair", "war_mission", "berserk", "overlord", "re-zero", "imperial-saga", "postercp2018", "vote2017"]):
        return "season3", raw_date
    if any(k in p for k in ["season2", "2nd_anniversary", "restart2_3", "p5_collabo", "shingeki", "makaimura", "s2_limited", "app_companion"]):
        return "season2", raw_date
    if any(k in p for k in ["season1", "1st_anniversary", "mh_collabo", "sf_collabo", "ddon15", "s1_", "pkg/limitededition", "/pc/img/world", "/pc/img/field", "/pc/img/system", "/pc/img/online", "/pc/img/bg-image"]):
        return "season1", raw_date
    return "undated", raw_date


def classify_item(rel_path, source_group, w, h, title_ja="", title_en=""):
    p = rel_path.replace("\\", "/").lower()
    tags = set()

    # Check collaborations
    if any(k in p for k in ["collabo", "persona", "p5_", "mh_", "sf_", "shingeki", "makaimura", "overlord", "re-zero", "imperial", "berserk"]):
        tags.add("collaborations")
    if "/test/alpha" in p or "/test/beta" in p:
        tags.add("alpha_beta")
    if "/ss/" in p or "img.dd-on.jp" in p:
        if "img.dd-on.jp/ss" in p:
            tags.add("player_gallery")
    if "/world/" in p or "/field/" in p:
        tags.add("world")
    if any(k in p for k in ["job", "chara", "npc", "pawn", "shindan", "lancer", "alchemist", "scepter", "vote2017", "postercp"]):
        tags.add("characters")
    if any(k in p for k in ["vocation", "skill", "job", "alchemist", "lancer", "scepter", "shindan"]):
        tags.add("vocations")
    if any(k in p for k in ["monster", "enemy", "dragon", "boss", "mandragora"]):
        tags.add("monsters")
    if any(k in p for k in ["bg-image", "wallpaper", "wp_", "poster", "top/main", "keyvisual", "visual", "pkg/"]):
        tags.add("wallpapers")
    if any(k in p for k in ["/shop/", "/lot", "limitededition", "pkg/", "weapon", "armor", "equip"]):
        tags.add("equipment")
    if any(k in p for k in ["campaign", "capcom-onlinegames", "netcafe", "privilege", "info/u/"]):
        tags.add("campaigns")

    # Section selection: artwork | screenshots | events
    if "img.dd-on.jp/ss" in p or "/pc/img/ss/" in p or "/s/img/ss/" in p or "/pc/img/field/" in p or "/pc/img/system/" in p or "h1g.jp" in p or "/test/alpha/" in p or "/test/beta/" in p:
        section = "screenshots"
    elif source_group in ("4gamer", "dengeki"):
        # 4gamer/dengeki: key visuals/art tend to have portrait/square/logo/package/art cues or 001/002 hero images; most numbered shots are screenshots
        combined = f"{title_ja} {title_en}".lower()
        if any(k in p for k in ["art", "illust", "visual", "logo", "pkg", "chara"]) or any(k in combined for k in ["イラスト", "パッケージ", "壁紙", "キービジュアル", "キャラクター紹介"]):
            section = "artwork"
            tags.add("wallpapers")
        else:
            section = "screenshots"
    elif any(k in p for k in ["/world/", "/bg-image/", "/pkg/", "/contents/shindan", "/starting/", "special/"]) and not any(k in p for k in ["ss_", "screen"]):
        section = "artwork"
    elif "/info/u/" in p or "/shop/" in p or "capcom-onlinegames" in p or "vote2017" in p or "netcafe" in p or "manual/" in p:
        if any(k in p for k in ["/manual/"]) and w >= 480 and h >= 270:
            section = "screenshots"
        else:
            section = "events"
    elif w >= 1200 and h >= 675:
        section = "artwork"
    else:
        section = "events"

    if not tags:
        tags.add("campaigns" if section == "events" else ("world" if section == "screenshots" else "wallpapers"))

    return section, sorted(tags)


SPECIAL_SLUG_EN = {
    "2nd_anniversary": "DDON 2nd Anniversary Festival",
    "3rd_anniversary": "DDON 3rd Anniversary Festival",
    "1st_anniversary": "DDON 1st Anniversary Festival",
    "app_companion": "Dragon's Dogma Online Adventure Notebook App",
    "despair": "2018.8.16 Advent of Despair",
    "high-scepter_ex_meeting": "High Scepter Early Hands-On Event",
    "imperial-saga_collabo": "Imperial SaGa Collaboration Part 2",
    "makaimura_collabo": "Ghosts 'n Goblins Collaboration",
    "mandragora": "Mandragora Design Contest",
    "mh_collabo": "Monster Hunter Collaboration",
    "mh_collabo2": "Monster Hunter Collaboration Part 2",
    "overlord_collabo": "Overlord Collaboration",
    "p5_collabo": "Persona 5 Collaboration",
    "posterCP2018": "3rd Anniversary Voice Actor Signed Poster Campaign",
    "re-zero_collabo": "Re:ZERO Collaboration",
    "restart2_3": "Dash to the New Continent Phindym!",
    "restart3_0": "Newcomer & Comeback Support Campaign",
    "sf_collabo": "Street Fighter Collaboration",
    "sf_collabo2": "Street Fighter Collaboration Part 2",
    "shingeki_collabo": "Attack on Titan Collaboration",
    "berserk_collabo": "Berserk Collaboration",
    "war_mission": "War Mission Special Feature",
    "season1_2": "Season 1.2 Update Preview",
    "season1_3": "Season 1.3 Update Preview",
    "season2_0": "Season 2.0 King of the Spirit Dragon",
    "season2_1": "Season 2.1 Update Preview",
    "season2_2": "Season 2.2 Spirit Lancer Preview",
    "season2_3": "Season 2.3 Update Preview",
    "season3_0": "Season 3.0 Update Preview",
    "season3_1": "Season 3.1 Update Preview",
    "season3_2": "Season 3.2 Update Preview",
    "season3_3": "Season 3.3 Update Preview",
    "season3_4": "Season 3.4 Update Preview",
}


def build_titles(source_group, rel_path, aid_meta, special_meta, fg_articles, fg_alts, raw_date):
    p = rel_path.replace("\\", "/")
    fname = os.path.splitext(os.path.basename(p))[0]
    related_url = ""
    date_out = raw_date
    t_ja = ""
    t_en = ""

    # 1. 4Gamer article match
    if source_group == "4gamer":
        m = re.search(r"/games/289/G028968/(\d{11})/", p)
        art_id = m.group(1) if m else ""
        if art_id and not date_out:
            date_out = f"{art_id[:4]}/{art_id[4:6]}/{art_id[6:8]}"
        art_title = fg_articles.get(art_id, "4Gamer: Dragon's Dogma Online Press Release")
        alt = fg_alts.get(p) or fg_alts.get(p.replace("/SS/", "/TN/")) or ""
        t_ja = f"{art_title} ({fname})" if not alt else f"{art_title} — {alt}"
        t_en = f"[4Gamer {date_out or 'Press'}] {art_title}" + (f" ({fname})" if not alt else f" — {alt}")
        if art_id:
            related_url = f"https://web.archive.org/web/*/https://www.4gamer.net/games/289/G028968/{art_id}/"
        return t_ja, t_en, date_out, related_url

    # 2. info/u/image/<aid>_...
    m_notice = re.search(r"/info/u/image/(\d+)_", p)
    if m_notice:
        aid = m_notice.group(1)
        meta = aid_meta.get(aid)
        if meta:
            date_out = meta.get("date") or date_out
            t_ja = meta.get("titleJa") or f"お知らせ画像 #{aid}"
            t_en = meta.get("titleEn") or f"Members Notice #{aid}"
            if meta.get("docId"):
                related_url = f"https://ddon-research.github.io/ddon-members/en/{meta['docId']}"
            return t_ja, t_en, date_out, related_url

    # 3. info/special/<slug>/...
    m_spec = re.search(r"/info/special/([^/]+)/", p)
    if m_spec:
        slug = m_spec.group(1)
        sm = special_meta.get(slug, {})
        t_ja = f"{sm.get('titleJa', slug)} ({fname})"
        t_en = f"{SPECIAL_SLUG_EN.get(slug, sm.get('titleEn', slug))} ({fname})"
        related_url = f"https://ddon-research.github.io/ddon-members/en/info/special/{slug}/top"
        return t_ja, t_en, date_out, related_url

    # 4. www.dd-on.jp / bimg.dd-on.jp folders
    m_www = re.search(r"/(?:www|bimg)\.dd-on\.jp/(?:pc|s)/img/([^/]+)/([^/]+)", p)
    if m_www:
        sec, sub = m_www.group(1), m_www.group(2)
        sec_map = {
            "world": ("ワールド・設定資料", "World & Lore Artwork"),
            "bg-image": ("背景・壁紙ビジュアル", "Wallpaper & Key Visual"),
            "field": ("フィールド紹介", "Fields Showcase"),
            "system": ("ゲームシステム紹介", "Game Systems"),
            "ss": ("公式スクリーンショット", "Official Screenshot"),
            "index": ("公式サイトトップ", "Official Site Top"),
            "online": ("オンライン要素", "Online Features"),
            "special": ("スペシャル企画", "Official Site Special"),
        }
        ja_lbl, en_lbl = sec_map.get(sec, (sec, sec.title()))
        t_ja = f"{ja_lbl} — {fname}"
        t_en = f"{en_lbl} — {fname}"
        return t_ja, t_en, date_out, related_url

    if "img.dd-on.jp/ss/" in p:
        t_ja = f"覚者ギャラリー投稿スクリーンショット ({fname})"
        t_en = f"Arisen Gallery Community Screenshot ({fname})"
        return t_ja, t_en, date_out, "https://ddon-research.github.io/ddon-news/en/ss/gallery"

    if "/pkg/" in p:
        t_ja = f"パッケージ・限定版ビジュアル ({fname})"
        t_en = f"Limited Edition Package Visual ({fname})"
        return t_ja, t_en, date_out, "https://ddon-research.github.io/ddon-shop/en/"

    if "/shop/" in p:
        t_ja = f"ショップ＆グッズ バナー ({fname})"
        t_en = f"Shop & Goods Visual ({fname})"
        return t_ja, t_en, date_out, "https://ddon-research.github.io/ddon-shop/en/"

    if "/manual/" in p:
        t_ja = f"プレイマニュアル解説図 ({fname})"
        t_en = f"Play Manual Illustration ({fname})"
        return t_ja, t_en, date_out, "https://ddon-research.github.io/ddon-manual/en/"

    if "netcafe.dd-on.jp" in p or "/starting/" in p:
        if "/starting/" in p:
            return f"スタートガイド ({fname})", f"Starting Guide ({fname})", date_out, "https://ddon-research.github.io/ddon-starting/en/"
        return f"公認ネットカフェ ({fname})", f"Official Net Cafe ({fname})", date_out, "https://ddon-research.github.io/ddon-netcafe/en/"

    if "capcom-onlinegames.jp" in p:
        return f"COG キャンペーンバナー ({fname})", f"COG Portal Campaign ({fname})", date_out, related_url

    if "vote2017" in p:
        return f"覚者総選挙2017 ({fname})", f"2017 Arisen General Election ({fname})", "2017/08", related_url

    if "h1g.jp" in p:
        m_ref = re.search(r"refer=([^&]+)&openfile=([^&]+)", p)
        if m_ref:
            ref = m_ref.group(1)
            fn = os.path.splitext(m_ref.group(2))[0]
            return f"H1G攻略Wiki: {ref} ({fn})", f"H1G Wiki: {ref} ({fn})", date_out, related_url
        return f"H1G攻略Wiki ({fname})", f"H1G Wiki ({fname})", date_out, related_url

    t_ja = f"{source_group}: {fname}"
    t_en = f"{source_group}: {fname}"
    return t_ja, t_en, date_out, related_url


def extract_7z_images():
    if os.path.exists(TMP_7Z):
        shutil.rmtree(TMP_7Z)
    os.makedirs(TMP_7Z, exist_ok=True)
    for arch, sub in [
        (r"D:\ddon-web-archive.7z", "web_archive"),
        (r"D:\research\wayback-recover.7z", "wayback_recover"),
    ]:
        out = os.path.join(TMP_7Z, sub)
        os.makedirs(out, exist_ok=True)
        cmd = [SEVENZ, "x", arch, f"-o{out}", "-y", "-ir!*.jpg", "-ir!*.jpeg", "-ir!*.png", "-ir!*.gif", "-ir!*.webp"]
        print("Extracting images from", arch, "...")
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)


def _decode_html_bytes(raw: bytes) -> str:
    head = raw[:2048].decode("ascii", errors="ignore")
    m = re.search(r'charset=["\']?([a-zA-Z0-9_-]+)', head, flags=re.I)
    encs = []
    if m:
        c = m.group(1).lower()
        if c in ("shift_jis", "shift-jis", "sjis", "x-sjis"):
            c = "cp932"
        elif c in ("euc_jp", "euc-jp"):
            c = "euc_jp"
        encs.append(c)
    for e in ("utf-8", "euc_jp", "cp932"):
        if e not in encs:
            encs.append(e)
    for e in encs:
        try:
            return raw.decode(e)
        except Exception:
            pass
    return raw.decode("euc_jp", errors="replace")


def parse_4gamer_wacz():
    fg_articles = {}
    fg_alts = {}
    fg_images = []
    if not os.path.exists(WACZ_PATH):
        print("WARNING: 4gamer-ddon.wacz not found at", WACZ_PATH)
        return fg_articles, fg_alts, fg_images

    print("Reading 4gamer-ddon.wacz ...")
    with zipfile.ZipFile(WACZ_PATH) as z:
        warc_names = [n for n in z.namelist() if n.endswith(".warc.gz")]
        for wname in warc_names:
            with z.open(wname) as wf:
                for rec in ArchiveIterator(wf):
                    if rec.rec_type != "response":
                        continue
                    url = rec.rec_headers.get_header("WARC-Target-URI") or ""
                    if "/games/289/G028968/" not in url:
                        continue
                    ct = (rec.http_headers.get_header("Content-Type") or "").lower()
                    if ct.startswith("text/html"):
                        raw_html = _decode_html_bytes(rec.content_stream().read())
                        m_art = re.search(r"/games/289/G028968/(\d{11})/", url)
                        if m_art:
                            art_id = m_art.group(1)
                            mt = re.search(r"<title>(.*?)</title>", raw_html, flags=re.S | re.I)
                            if mt:
                                title = html.unescape(re.sub(r"\s+", " ", mt.group(1))).strip()
                                title = re.sub(r"\s*[-－|｜]\s*4Gamer\.net.*$", "", title).strip()
                                if title and art_id not in fg_articles:
                                    fg_articles[art_id] = title
                            for mi in re.finditer(r'<img\b[^>]*>', raw_html, flags=re.I):
                                tag = mi.group(0)
                                ms = re.search(r'src="([^"]+)"', tag, flags=re.I)
                                ma = re.search(r'alt="([^"]*)"', tag, flags=re.I)
                                if ms and ma:
                                    alt = html.unescape(ma.group(1)).strip()
                                    if alt and "/games/289/G028968/" in ms.group(1):
                                        src_u = ms.group(1)
                                        if src_u.startswith("/"):
                                            src_u = "https://www.4gamer.net" + src_u
                                        fg_alts[src_u] = alt
                    elif ct.startswith("image/"):
                        clean_url = url.split("?")[0]
                        if SKIP_PATH_RE.search(clean_url):
                            continue
                        payload = rec.content_stream().read()
                        if len(payload) < 12000:
                            continue
                        ext = os.path.splitext(clean_url)[1].lower() or (".png" if "png" in ct else ".jpg")
                        fg_images.append(("4gamer", clean_url, payload, ext))
    print(f"  4Gamer articles parsed: {len(fg_articles)}, images: {len(fg_images)}")
    return fg_articles, fg_alts, fg_images


def iter_disk_candidates():
    roots = [
        ("web_archive", os.path.join(TMP_7Z, "web_archive", "ddon-web-archive", "site")),
        ("web_archive_alt", os.path.join(TMP_7Z, "web_archive", "ddon-web-archive", "alt_archives")),
        ("wayback_local", os.path.join(TMP_7Z, "wayback_recover", "wayback-recover", "local-7z")),
        ("wayback_site", os.path.join(TMP_7Z, "wayback_recover", "wayback-recover", "site")),
        ("ddon_members", r"D:\ddon-members\archive"),
        ("ddon_members_rec", r"D:\ddon-members\recovered"),
        ("ddon_manual", r"D:\ddon-manual\archive"),
        ("ddon_manual_rec", r"D:\ddon-manual\recovered"),
        ("ddon_shop", r"D:\ddon-shop\archive"),
        ("ddon_shop_rec", r"D:\ddon-shop\recovered"),
        ("ddon_news", r"D:\ddon-news\archive"),
        ("ddon_news_rec", r"D:\ddon-news\recovered"),
        ("ddon_starting", r"D:\ddon-starting\archive"),
        ("ddon_starting_rec", r"D:\ddon-starting\recovered"),
        ("ddon_netcafe", r"D:\ddon-netcafe\archive"),
        ("ddon_netcafe_rec", r"D:\ddon-netcafe\recovered"),
        ("h1g", r"\\MorphoServer\D\wget-mirrors\h1gmirror\h1g.jp\dd-on"),
        ("dengeki", r"\\MorphoServer\D\wget-mirrors\dengekionlinemirror\dengekionline.com\elem"),
    ]
    for grp, root in roots:
        if not os.path.exists(root):
            continue
        for r, _, fs in os.walk(root):
            for f in fs:
                fl = f.lower()
                if not any(fl.endswith(e) for e in IMG_EXTS):
                    continue
                if grp == "dengeki" and "ddon" not in fl:
                    continue
                fp = os.path.join(r, f)
                rel = os.path.relpath(fp, root).replace("\\", "/")
                if grp.startswith("ddon_"):
                    rel = f"{grp}/{rel}"
                if grp == "h1g":
                    rel = f"h1g.jp/dd-on/{rel}"
                if grp == "dengeki":
                    rel = f"dengekionline.com/elem/{rel}"
                if SKIP_PATH_RE.search("/" + rel):
                    continue
                try:
                    sz = os.path.getsize(fp)
                except OSError:
                    continue
                if sz < 12000:
                    continue
                with open(fp, "rb") as fd:
                    yield grp, rel, fd.read(), os.path.splitext(fl)[1]


def main():
    aid_meta, special_meta = load_notice_metadata()
    extract_7z_images()
    fg_articles, fg_alts, fg_images = parse_4gamer_wacz()

    # Exact SHA-256 pass first
    sha_seen = {}  # sha256 -> candidate record
    all_candidates = []

    def add_candidate(grp, rel, data, ext):
        sha = hashlib.sha256(data).hexdigest()
        prio = source_priority(grp, rel)
        if sha in sha_seen:
            rec = sha_seen[sha]
            rec["alt_sources"].append(f"{grp}:{rel}")
            if prio > rec["prio"]:
                rec["grp"] = grp
                rec["rel"] = rel
                rec["prio"] = prio
            return
        try:
            with Image.open(io.BytesIO(data)) as im:
                w, h = im.size
                if max(w, h) < 260 or min(w, h) < 120:
                    return
                rgb = im.convert("RGB")
                dh = int(str(imagehash.dhash(rgb, hash_size=8)), 16)
        except Exception:
            return
        rec = {
            "sha": sha,
            "grp": grp,
            "rel": rel,
            "prio": prio,
            "ext": ".jpg" if ext == ".jpeg" else ext,
            "bytes": len(data),
            "data": data,
            "w": w,
            "h": h,
            "ar": w / max(1, h),
            "dhash": dh,
            "alt_sources": [f"{grp}:{rel}"],
        }
        sha_seen[sha] = rec
        all_candidates.append(rec)

    print("Scanning disk & extracted 7z candidates ...")
    for grp, rel, data, ext in iter_disk_candidates():
        add_candidate(grp, rel, data, ext)
    print("Adding 4Gamer WACZ candidates ...")
    for grp, rel, data, ext in fg_images:
        add_candidate(grp, rel, data, ext)

    print(f"Unique SHA-256 qualifying images (>=260px & >=12KB): {len(all_candidates)}")

    # Perceptual dHash clustering via 4 x 16-bit bands for O(N) lookup
    # Sort highest quality first so the cluster representative IS the highest-quality copy!
    all_candidates.sort(
        key=lambda c: (
            c["w"] * c["h"],
            1 if c["ext"] == ".png" else 0,
            c["prio"],
            c["bytes"],
        ),
        reverse=True,
    )

    bands = [defaultdict(list) for _ in range(4)]
    winners = []
    for c in all_candidates:
        dh = c["dhash"]
        ar = c["ar"]
        matched_winner = None
        seen_idx = set()
        for b in range(4):
            key = (dh >> (b * 16)) & 0xFFFF
            for w_idx in bands[b].get(key, ()):
                if w_idx in seen_idx:
                    continue
                seen_idx.add(w_idx)
                w_rec = winners[w_idx]
                if hamming64(dh, w_rec["dhash"]) <= 3:
                    if abs(ar - w_rec["ar"]) / max(ar, w_rec["ar"]) <= 0.08:
                        matched_winner = w_rec
                        break
            if matched_winner is not None:
                break

        if matched_winner is not None:
            matched_winner["alt_sources"].extend(c["alt_sources"])
        else:
            idx = len(winners)
            winners.append(c)
            for b in range(4):
                key = (dh >> (b * 16)) & 0xFFFF
                bands[b][key].append(idx)

    print(f"After perceptual dHash dedupe: {len(winners)} unique media items")

    # Prepare clean output directories
    for d in [ORIGINALS_DIR, FULL_DIR, THUMB_DIR, DATA_DIR]:
        if os.path.exists(d):
            shutil.rmtree(d)
        os.makedirs(d, exist_ok=True)

    items_out = []
    inventory_out = []
    tot_orig = 0
    tot_full = 0
    tot_thumb = 0

    def encode_webp_set(winners_list, full_q=88, max_edge=2560):
        nonlocal tot_full, tot_thumb
        tot_full = 0
        tot_thumb = 0
        per_item_sizes = {}
        for i, c in enumerate(winners_list):
            mid = c["media_id"]
            with Image.open(io.BytesIO(c["data"])) as im:
                if im.mode not in ("RGB", "RGBA"):
                    im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
                full_im = im
                if max(im.size) > max_edge:
                    ratio = max_edge / max(im.size)
                    full_im = im.resize((max(1, int(im.width * ratio)), max(1, int(im.height * ratio))), Image.Resampling.LANCZOS)
                full_p = os.path.join(FULL_DIR, f"{mid}.webp")
                full_im.save(full_p, format="WEBP", quality=full_q, method=4)

                th_im = im
                if im.width > 440:
                    r_th = 440 / im.width
                    th_im = im.resize((440, max(1, int(im.height * r_th))), Image.Resampling.LANCZOS)
                th_p = os.path.join(THUMB_DIR, f"{mid}.webp")
                th_im.save(th_p, format="WEBP", quality=80, method=4)

                fsz = os.path.getsize(full_p)
                tsz = os.path.getsize(th_p)
                tot_full += fsz
                tot_thumb += tsz
                per_item_sizes[mid] = (fsz, tsz, full_im.width, full_im.height)
            if (i + 1) % 500 == 0:
                print(f"  Encoded WebP {i + 1}/{len(winners_list)} ...")
        return per_item_sizes

    for idx, c in enumerate(winners):
        short_id = f"m{idx + 1:04d}_{c['sha'][:8]}"
        c["media_id"] = short_id
        t_ja, t_en, raw_date, related_url = build_titles(c["grp"], c["rel"], aid_meta, special_meta, fg_articles, fg_alts, "")
        era, date_norm = infer_era_and_date(c["rel"], raw_date)
        section, tags = classify_item(c["rel"], c["grp"], c["w"], c["h"], t_ja, t_en)
        c["meta"] = (t_ja, t_en, era, date_norm, section, tags, related_url)

        sec_dir = os.path.join(ORIGINALS_DIR, section)
        os.makedirs(sec_dir, exist_ok=True)
        orig_out = os.path.join(sec_dir, f"{short_id}{c['ext']}")
        with open(orig_out, "wb") as f:
            f.write(c["data"])
        tot_orig += c["bytes"]

    print(f"Saved {len(winners)} originals ({tot_orig / (1024**2):.1f} MB). Encoding WebP ...")
    sizes = encode_webp_set(winners, full_q=88, max_edge=2560)
    total_webp_mb = (tot_full + tot_thumb) / (1024**2)
    print(f"WebP full={tot_full/(1024**2):.1f}MB, thumb={tot_thumb/(1024**2):.1f}MB, combined={total_webp_mb:.1f}MB")

    # GitHub Pages 1 GB limit check
    if total_webp_mb > 750:
        print("Combined WebP > 750 MB; re-encoding full WebP at q=80, max_edge=1920 ...")
        sizes = encode_webp_set(winners, full_q=80, max_edge=1920)
        total_webp_mb = (tot_full + tot_thumb) / (1024**2)
        print(f"Re-encoded WebP full={tot_full/(1024**2):.1f}MB, thumb={tot_thumb/(1024**2):.1f}MB, combined={total_webp_mb:.1f}MB")

    for c in winners:
        mid = c["media_id"]
        t_ja, t_en, era, date_norm, section, tags, related_url = c["meta"]
        fsz, tsz, fw, fh = sizes[mid]
        src_label = (
            "4Gamer Press" if c["grp"] == "4gamer"
            else "Lestania Notices" if "/info/u/" in c["rel"]
            else "Special Sites" if "/info/special/" in c["rel"]
            else "Official Site" if ("dd-on.jp/pc/" in c["rel"] or "dd-on.jp/s/" in c["rel"] or "dd-on.jp/pkg/" in c["rel"] or "/test/" in c["rel"] or "img.dd-on.jp" in c["rel"])
            else "Wiki & Community" if c["grp"] in ("h1g", "dengeki")
            else "DDON Web Archives"
        )
        items_out.append({
            "id": mid,
            "section": section,
            "tags": tags,
            "era": era,
            "date": date_norm,
            "titleJa": t_ja,
            "titleEn": t_en,
            "source": src_label,
            "origPath": c["rel"],
            "relatedUrl": related_url,
            "width": fw,
            "height": fh,
            "origWidth": c["w"],
            "origHeight": c["h"],
            "origFormat": c["ext"].lstrip(".").upper(),
            "origBytes": c["bytes"],
            "webpBytes": fsz,
            "thumb": f"media/thumb/{mid}.webp",
            "full": f"media/full/{mid}.webp",
        })
        inventory_out.append({
            "id": mid,
            "sha256": c["sha"],
            "section": section,
            "origFile": f"{section}/{mid}{c['ext']}",
            "origBytes": c["bytes"],
            "webpBytes": fsz,
            "sources": sorted(set(c["alt_sources"]))[:10],
        })

    # Sort newest date first, then highest resolution
    items_out.sort(key=lambda x: (x["date"] or "0000", x["width"] * x["height"]), reverse=True)

    with open(os.path.join(DATA_DIR, "media.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump({
            "stats": {
                "count": len(items_out),
                "origBytes": tot_orig,
                "webpFullBytes": tot_full,
                "webpThumbBytes": tot_thumb,
            },
            "items": items_out,
        }, f, ensure_ascii=False)

    with open(os.path.join(ORIGINALS_DIR, "inventory.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(inventory_out, f, ensure_ascii=False, indent=2)

    # Clean temp extraction folders
    for tmp in [TMP_7Z, os.path.join(MEDIA_ROOT, ".tmp_wacz")]:
        if os.path.exists(tmp):
            shutil.rmtree(tmp)
    print("Done! Cleaned .tmp_7z and .tmp_wacz.")


if __name__ == "__main__":
    main()
