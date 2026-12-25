#!/usr/bin/env python3
"""ゲーム本体の素材から、公式サイト用の画像と音声を作る。

使い方（リポジトリのルートで）:
    python3 tools/build-assets.py            # ゲーム本体は ../tamers-life にあるものとして読む
    python3 tools/build-assets.py /path/to/tamers-life

必要なツール: ffmpeg・cwebp（どちらも Homebrew で入る）。Python は標準ライブラリだけ。

作るもの:
    assets/sky/                空（6 枚）と遠景のドット絵（山並み・森・雲）
    assets/scenes/story/       灰色の村が色づくシーンの背景（スクリーンショットを軽くしたもの。日本語・英語）
    assets/sprites/walk.webp   主人公と魔物の歩行スプライト（東向き・西向きの行を縦に並べたシート）
    assets/sprites/icons.webp  図鑑のタイル用のアイコン（64×64 を並べたシート）
    assets/audio/              BGM と効果音（AAC）
    assets/journey-data.js     上のスプライトと音声の位置やサイズ（journey.js が読む。手で直さない）

サイトに出す魔物は下の MONSTERS の一覧だけ。一覧に無い魔物の画像は 1 枚も出力しない
（300 種すべては公開しない方針。出すのは体験版で手に入る種族まで）。
"""
import csv
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
GAME = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else SITE.parent / "tamers-life"

# サイトに出す魔物（図鑑番号）。wild: 体験版で野生で出会える（最初から見せる）。
# bred: 体験版の配合で作れる（図鑑の「？」を押すと見つかる）。入れ替えるときはここだけ直す。
MONSTERS = [
    ("001", "wild"), ("021", "wild"), ("003", "wild"), ("005", "wild"),
    ("009", "wild"), ("007", "wild"), ("011", "wild"), ("023", "wild"),
    ("025", "wild"), ("027", "wild"), ("029", "wild"), ("031", "wild"),
    ("041", "bred"), ("055", "bred"), ("061", "bred"), ("075", "bred"),
    ("081", "bred"), ("093", "bred"), ("143", "bred"), ("153", "bred"),
    ("161", "bred"), ("173", "bred"), ("181", "bred"), ("183", "bred"),
]
HERO_FOLDER = "主人公/つえ"  # キービジュアルと同じ、つえを持つ主人公

# walk.png の行の並び（characters.json の dirs と同じ）。使うのは東と西だけ。
ROW_WEST, ROW_EAST = 2, 6
SHEET_WIDTH = 1152  # いちばん幅のある行（主人公 144×8）

# 色づくシーンの背景にするスクリーンショット（サイトの assets/scenes にある原寸）と出力する幅
STORY_SCENES = {"gray": "06_gray-village.webp", "spring": "01_spring-village.webp"}
STORY_WIDTH = 1600

SKIES = ["gray", "spring", "summer", "autumn", "winter", "night"]
FAR_SEASONS = ["spring", "summer", "autumn", "winter", "night"]
SKY_SIZE = (2064, 512)

# BGM: イントロ ＋ ループ部分 ＋ ループ部分の先頭 LOOP_TAIL 秒 を 1 本にする。
# ループする区間をイントロの終わりから LOOP_SHIFT 秒うしろへずらしてあるので、
# デコーダが先頭に無音を足しても（AAC の仕様）つなぎ目がずれない。
BGM = ("main_theme_intro.ogg", "main_theme.ogg")
LOOP_TAIL = 2.0
LOOP_SHIFT = 0.5
SFX = {
    "bell": ("Assets/Resources/Sfx/bell.wav", "96k"),
    "friend": ("Assets/Resources/Sfx/recruit.wav", "96k"),
    "season": ("Assets/Resources/Music/jingle_season_restored.ogg", "112k"),
}


def run(*args):
    subprocess.run([str(a) for a in args], check=True)


def need(tool):
    if shutil.which(tool) is None:
        sys.exit(f"{tool} が見つかりません。brew install {'webp' if tool == 'cwebp' else tool} で入れてください。")


def probe_seconds(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=sample_rate,duration_ts", "-of", "csv=p=0", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout.strip().split(",")
    return int(out[1]) / int(out[0])


def load_characters():
    data = json.loads((GAME / "Assets/Resources/Characters/characters.json").read_text(encoding="utf-8"))
    return data["characters"]


def load_english_names():
    names = {}
    with (GAME / "Assets/Text/en/名前.csv").open(encoding="utf-8", newline="") as file:
        for row in csv.reader(file):
            if row and row[0].startswith("monster_"):
                names[row[0][len("monster_"):]] = row[1]
    return names


def build_skies():
    out = SITE / "assets/sky"
    out.mkdir(parents=True, exist_ok=True)
    src = GAME / "art/backdrop_遠景"
    for name in SKIES:
        run("cwebp", "-quiet", "-q", "78", "-m", "6", "-resize", *SKY_SIZE, src / f"sky_{name}.png", "-o", out / f"sky-{name}.webp")
    for season in FAR_SEASONS:
        for layer in ("hills", "forest"):
            run("cwebp", "-quiet", "-lossless", "-z", "9", src / f"far_{layer}_{season}.png", "-o", out / f"{layer}-{season}.webp")
    for cloud in "abc":
        run("cwebp", "-quiet", "-lossless", "-z", "9", src / f"cloud_{cloud}.png", "-o", out / f"cloud-{cloud}.webp")


def build_story(tmp):
    out = SITE / "assets/scenes/story"
    out.mkdir(parents=True, exist_ok=True)
    for language, folder in (("ja", "assets/scenes"), ("en", "assets/scenes/en")):
        for name, source in STORY_SCENES.items():
            png = tmp / f"story-{language}-{name}.png"
            run("ffmpeg", "-v", "error", "-y", "-i", SITE / folder / source, png)
            run("cwebp", "-quiet", "-q", "74", "-m", "6", "-resize", STORY_WIDTH, "0", png, "-o", out / f"{name}-{language}.webp")


def build_sprites(tmp, characters, english):
    out = SITE / "assets/sprites"
    out.mkdir(parents=True, exist_ok=True)
    by_number = {c["folder"][:3]: c for c in characters if c.get("kind") == "monster"}
    hero = next(c for c in characters if c.get("kind") == "hero" and c["folder"] == HERO_FOLDER)

    strips = []  # (walk.png, cell, cols, row)
    y = 0

    def add(character):
        nonlocal y
        entry = {"cell": character["cell"], "cols": character["cols"], "ms": character["ms"], "stop": character["stop"]}
        walk = GAME / "Assets/Resources/Characters" / character["key"] / "walk.png"
        for side, row in (("e", ROW_EAST), ("w", ROW_WEST)):
            strips.append((walk, character["cell"], character["cols"], row))
            entry[side] = {"y": y, "foot": character["foot"][row]}
            y += character["cell"]
        return entry

    data = {"hero": add(hero), "monsters": []}
    icon_inputs = []
    for index, (number, kind) in enumerate(MONSTERS):
        character = by_number[number]
        entry = {"id": number, "ja": character["folder"][4:], "en": english[number], "kind": kind, "icon": index}
        entry.update(add(character))
        data["monsters"].append(entry)
        icon_inputs.append(GAME / "Assets/Resources/MonsterIcons" / f"monster_{number}.png")
    data["sheet"] = {"w": SHEET_WIDTH, "h": y}

    # 歩行スプライト: 行を切り出し、幅をそろえて縦に並べる。
    command = ["ffmpeg", "-v", "error", "-y"]
    filters = []
    for i, (walk, cell, cols, row) in enumerate(strips):
        command += ["-i", walk]
        filters.append(
            f"[{i}:v]format=rgba,crop={cell * cols}:{cell}:0:{cell * row},"
            f"pad={SHEET_WIDTH}:{cell}:0:0:color=black@0[s{i}]"
        )
    filters.append("".join(f"[s{i}]" for i in range(len(strips))) + f"vstack=inputs={len(strips)}[out]")
    sheet_png = tmp / "walk.png"
    run(*command, "-filter_complex", ";".join(filters), "-map", "[out]", "-frames:v", "1", sheet_png)
    run("cwebp", "-quiet", "-lossless", "-z", "9", sheet_png, "-o", out / "walk.webp")

    # アイコン: 8 列に並べる。
    icon_cols = 8
    icon_rows = -(-len(icon_inputs) // icon_cols)
    command = ["ffmpeg", "-v", "error", "-y"]
    for path in icon_inputs:
        command += ["-i", path]
    icon_filter = "".join(f"[{i}:v]" for i in range(len(icon_inputs)))
    icon_filter += f"concat=n={len(icon_inputs)}:v=1:a=0,format=rgba,tile={icon_cols}x{icon_rows}:color=black@0[out]"
    icons_png = tmp / "icons.png"
    run(*command, "-filter_complex", icon_filter, "-map", "[out]", "-frames:v", "1", icons_png)
    run("cwebp", "-quiet", "-lossless", "-z", "9", icons_png, "-o", out / "icons.webp")
    data["icons"] = {"size": 64, "cols": icon_cols, "rows": icon_rows}
    return data


def build_audio():
    out = SITE / "assets/audio"
    out.mkdir(parents=True, exist_ok=True)
    music = GAME / "Assets/Resources/Music"
    intro, loop = music / BGM[0], music / BGM[1]
    run(
        "ffmpeg", "-v", "error", "-y", "-i", intro, "-i", loop, "-filter_complex",
        f"[1:a]asplit=2[body][again];[again]atrim=0:{LOOP_TAIL},asetpts=PTS-STARTPTS[tail];"
        "[0:a][body][tail]concat=n=3:v=0:a=1[out]",
        "-map", "[out]", "-c:a", "aac_at", "-b:a", "128k", "-movflags", "+faststart", out / "bgm-main.m4a",
    )
    for name, (source, bitrate) in SFX.items():
        run("ffmpeg", "-v", "error", "-y", "-i", GAME / source, "-c:a", "aac_at", "-b:a", bitrate, "-movflags", "+faststart", out / f"sfx-{name}.m4a")
    intro_seconds = probe_seconds(intro)
    loop_seconds = probe_seconds(loop)
    return {
        "bgm": {
            "file": "bgm-main.m4a",
            "loopStart": round(intro_seconds + LOOP_SHIFT, 6),
            "loopEnd": round(intro_seconds + LOOP_SHIFT + loop_seconds, 6),
        },
        "sfx": {name: f"sfx-{name}.m4a" for name in SFX},
    }


def main():
    for tool in ("ffmpeg", "ffprobe", "cwebp"):
        need(tool)
    if not (GAME / "Assets/Resources/Characters/characters.json").exists():
        sys.exit(f"ゲーム本体が見つかりません: {GAME}")
    with tempfile.TemporaryDirectory() as directory:
        tmp = Path(directory)
        build_skies()
        build_story(tmp)
        data = build_sprites(tmp, load_characters(), load_english_names())
        data["audio"] = build_audio()
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    (SITE / "assets/journey-data.js").write_text(
        "/* tools/build-assets.py が作る。手で直さない（直すならスクリプトを直して作り直す）。 */\n"
        f"window.TAMERS_JOURNEY_DATA = Object.freeze({body});\n",
        encoding="utf-8",
    )
    print(f"魔物 {len(data['monsters'])} 種・歩行スプライト {data['sheet']['w']}×{data['sheet']['h']}")


if __name__ == "__main__":
    main()
