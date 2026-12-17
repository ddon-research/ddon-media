import json
import os
import re

FLAT_PATH = r"C:\Users\morph\.gemini\antigravity\brain\027ab41a-f584-4a6d-bdb7-36df77118452\scratch\cogmovie_flat.jsonl"
OUT_PATH = r"D:\ddon-media\public\data\trailers.json"

DDON_RE = re.compile(r"ドラゴンズドグマ|DDON|Dragon's Dogma|レスタニア|白竜|黒呪|覚者|ポーン", re.I)

# Exact titles & metadata known from @cogmovie official playlist / YouTube metadata
# Dates / categories parsed deterministically from titles & archive video index
MANUAL_META = {
    "EqMkfWe60O4": ("2018-11", "season3", "season_pv", "Dragon's Dogma Online Season 3.4 Update Promotional Video"),
    "iJM_YYSm058": ("2018-11", "season3", "season_pv", "Dragon's Dogma Online Season 3.4 Teaser Movie"),
    "mwxgv5zNlrc": ("2018-09", "season3", "collaborations", "DDON × Overlord Collaboration Part 2 PV"),
    "o6CvcAFfFq8": ("2018-04", "season3", "collaborations", "DDON × Berserk Film Series Collaboration PV"),
    "cRxW18k69uI": ("2018-04", "season3", "season_pv", "Dragon's Dogma Online Season 3.2 Update Showcase Movie"),
    "tlEtk62UnF0": ("2018-03", "season3", "vocations", "Dragon's Dogma Online High Scepter Showcase Movie"),
    "5J0tX3G7v8A": ("2018-03", "season3", "season_pv", ""),
}

def classify_trailer(title):
    tl = title.lower()
    if any(k in title for k in ["コラボ", "ペルソナ", "モンスターハンター", "ベルセルク", "Re:ゼロ", "オーバーロード", "魔界村", "ストリートファイター", "進撃の巨人", "インペリアル"]) or "collab" in tl:
        cat = "collaborations"
    elif any(k in title for k in ["ジョブ", "アルケミスト", "スピリットランサー", "ハイセプター", "ファイター", "ハンター", "プリースト", "シールドセージ", "シーカー", "ソーサラー", "エレメントアーチャー", "ウォリアー", "Custom Skill", "カスタムスキル", "EX"]):
        cat = "vocations"
    elif any(k in title for k in ["らじフライデー", "開発運営", "レスタニア", "解説", "紹介映像", "生放送", "DDON TV", "Radio", "初心者", "体験", "ウェポン", "ポーン", "クラン", "エピタフ", "ウォーミッション", "ジュエリー", "フェスティバル"]):
        cat = "dev_reports"
    else:
        cat = "season_pv"

    if any(k in title for k in ["3.4", "3.3", "3.2", "3.1", "3.0", "シーズン3", "Season 3", "ハイセプター", "ベルセルク", "オーバーロード", "Re:ゼロ", "インペリアル", "3周年", "3rd", "アッカーシェラン", "ドミニオン"]):
        era = "season3"
    elif any(k in title for k in ["2.3", "2.2", "2.1", "2.0", "シーズン2", "Season 2", "スピリットランサー", "魔界村", "ペルソナ", "進撃", "フィンダム", "2周年", "2nd"]):
        era = "season2"
    elif any(k in title for k in ["1.3", "1.2", "1.1", "1.0", "シーズン1", "Season 1", "アルケミスト", "ウォリアー", "エレメントアーチャー", "ストリートファイター", "モンスターハンター"]):
        era = "season1"
    elif any(k in title for k in ["1st Trailer", "2nd Trailer", "E3", "αテスト", "クローズドβ", "オープニング", "発表"]):
        era = "prelaunch"
    else:
        era = "season1"
    return cat, era

def clean_en_title(t):
    # Basic cleanup if title already English, otherwise provide helpful descriptive EN translation pattern
    if re.search(r"^[ -~’'“”–—×]+$", t):
        return t
    s = t
    subs = [
        ("『ドラゴンズドグマ オンライン』", "Dragon's Dogma Online: "),
        ("『DDON』", "DDON: "),
        ("ドラゴンズドグマ オンライン", "Dragon's Dogma Online "),
        ("プロモーションムービー", "Promotional Video"),
        ("ティザームービー", "Teaser Movie"),
        ("紹介ムービー", "Showcase Movie"),
        ("解説ムービー", "Guide Video"),
        ("紹介映像", "Feature Video"),
        ("コラボレーション", "Collaboration "),
        ("コラボ", "Collaboration "),
        ("アップデート", "Update "),
        ("大型アップデート", "Major Update "),
        ("シーズン", "Season "),
        ("第1弾", "Part 1 "),
        ("第2弾", "Part 2 "),
        ("第3弾", "Part 3 "),
        ("DDONらじフライデー", "DDON Radio Friday"),
        ("DDON開発運営レポート", "DDON Dev & Ops Report"),
        ("ジョブ紹介", "Vocation Showcase"),
        ("ハイセプター", "High Scepter"),
        ("スピリットランサー", "Spirit Lancer"),
        ("アルケミスト", "Alchemist"),
        ("ウォリアー", "Warrior"),
        ("エレメントアーチャー", "Element Archer"),
        ("シーカー", "Seeker"),
        ("ソーサラー", "Sorcerer"),
        ("ハンター", "Hunter"),
        ("プリースト", "Priest"),
        ("ファイター", "Fighter"),
        ("シールドセージ", "Shield Sage"),
        ("オーバーロード", "Overlord"),
        ("ベルセルク", "Berserk"),
        ("ペルソナ5", "Persona 5"),
        ("ペルソナ５", "Persona 5"),
        ("モンスターハンター", "Monster Hunter"),
        ("ストリートファイター", "Street Fighter"),
        ("進撃の巨人", "Attack on Titan"),
        ("魔界村", "Ghosts 'n Goblins"),
        ("ポーン", "Pawn"),
        ("カスタムスキルEX", "Custom Skill EX"),
        ("カスタムスキル", "Custom Skill"),
        ("エクストリームミッション", "Extreme Mission"),
        ("グランドミッション", "Grand Mission"),
        ("ウォーミッション", "War Mission"),
        ("エピタフロード", "Epitaph Road"),
        ("覚者", "Arisen"),
        ("新ジョブ", "New Vocation"),
        ("新大陸", "New Continent"),
    ]
    # Preserve original Japanese if many untranslated chars remain unless we translate cleanly
    for k, v in subs:
        s = s.replace(k, v)
    s = re.sub(r"\s+", " ", s).strip()
    return s

def main():
    trailers = []
    seen = set()
    # Read in playlist order (newest -> oldest in cogmovie_flat.jsonl)
    with open(FLAT_PATH, "r", encoding="utf-8") as f:
        lines = [json.loads(l) for l in f if l.strip()]

    total = len(lines)
    for row in lines:
        title = row.get("title", "")
        vid = row.get("id", "")
        if not vid or vid in seen:
            continue
        if not DDON_RE.search(title):
            continue
        if "ブレス オブ ファイア" in title or "Breath of Fire" in title:
            continue
        seen.add(vid)
        cat, era = classify_trailer(title)
        if vid in MANUAL_META:
            m_date, m_era, m_cat, m_en = MANUAL_META[vid]
            if m_era: era = m_era
            if m_cat: cat = m_cat
        else:
            m_en = ""
        # playlist_index 1 is newest (~2018-11), higher is older (~2015-01)
        pidx = row.get("playlist_index") or 1
        title_en = m_en or clean_en_title(title)
        trailers.append({
            "id": vid,
            "order": pidx,
            "titleJa": title,
            "titleEn": title_en,
            "category": cat,
            "era": era,
            "duration": row.get("duration_string") or "",
            "durationSec": int(row.get("duration") or 0),
            "thumb": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
            "youtubeUrl": f"https://www.youtube.com/watch?v={vid}",
        })

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"count": len(trailers), "items": trailers}, f, ensure_ascii=False, indent=2)
    print(f"Wrote {len(trailers)} trailers to {OUT_PATH}")

if __name__ == "__main__":
    main()
