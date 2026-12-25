#!/usr/bin/env python3
"""サブセットフォント（assets/fonts/core/）と、それを読み込む CSS（assets/fonts/core.css）を作る。

直接は呼ばず tools/build-fonts.sh から使う（ツールと元のフォントをそろえてから呼ぶ）。

    python3 tools/build-fonts.py <サイトのルート> <元のフォント（TTF）のフォルダ>

ページのテキストを直したら作り直す。作り直さなくても文字は欠けない
（サブセットに無い文字はフォールバック用の分割フォント assets/fonts/fonts.css から読み込まれる。リクエストが少し増えるだけ）。
"""
import json
import sys
from html.parser import HTMLParser
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

SITE = Path(sys.argv[1]).resolve()
SOURCES = Path(sys.argv[2]).resolve()

# 文字を集めるファイル。ページのテキストと、スクリプトが差し込むテキスト（魔物の名前など）。
TEXT_FILES = [
    "index.html",
    "en/index.html",
    "assets/site.css",
    "assets/site.js",
    "assets/journey.js",
    "assets/journey-data.js",
    "assets/store-links.js",
]
# 筆のフォント（Yuji Syuku）は 1 文字が重いので、見出しなど筆のフォントで表示する箇所の文字だけを入れる。
# site.css で font に var(--display) を指定している箇所と合わせる。ここから漏れた文字は分割フォントから読み込まれる
# （見た目は同じで、リクエストが少し増えるだけ）。
HTML_FILES = ["index.html", "en/index.html"]
DISPLAY_TAGS = {"h1", "h2", "h3", "strong"}
DISPLAY_CLASSES = {
    "header-name", "trailer-play-text", "story-line", "band-kanji", "season-seal", "season-word",
    "dex-count", "dex-name", "day-seal", "platforms-lede", "tate-mark",
}
DISPLAY_EXTRA = "？?春夏秋冬夜朝昼0123456789"  # 図鑑の「？」と番号・道のマーク・手順の番号
# (CSS の font-family, 太さ, 元のフォント, 出力するファイル, 筆のフォントか)
# 名前は分割フォント（fonts.css の Yuji Syuku・Zen Maru Gothic）と変えてある。site.css の font-family で
# こちらを先に、分割フォントを後ろに並べる。
FACES = [
    ("Yuji Syuku Core", 400, "YujiSyuku-Regular.ttf", "yuji-syuku.woff2", True),
    ("Zen Maru Gothic Core", 400, "ZenMaruGothic-Regular.ttf", "zen-maru-400.woff2", False),
    ("Zen Maru Gothic Core", 700, "ZenMaruGothic-Bold.ttf", "zen-maru-700.woff2", False),
]
ASCII = set(range(0x20, 0x7F))


def used_codepoints():
    codepoints = set(ASCII)
    for name in TEXT_FILES:
        for character in (SITE / name).read_text(encoding="utf-8"):
            if ord(character) >= 0x20:
                codepoints.add(ord(character))
    return codepoints


class DisplayText(HTMLParser):
    """筆のフォントで表示される要素の中の文字と、その要素の data-live-text（あとから差し替わるテキスト）を集める。"""

    VOID = {"img", "br", "source", "input", "meta", "link", "wbr", "hr"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []  # 開いている要素ごとに「筆のフォントの中か」
        self.text = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        classes = set((attributes.get("class") or "").split())
        inside = (self.stack[-1] if self.stack else False) or tag in DISPLAY_TAGS or bool(classes & DISPLAY_CLASSES)
        if inside:
            self.text.append(attributes.get("data-live-text") or "")
        if tag not in self.VOID:
            self.stack.append(inside)

    def handle_endtag(self, tag):
        if tag not in self.VOID and self.stack:
            self.stack.pop()

    def handle_data(self, data):
        if self.stack and self.stack[-1]:
            self.text.append(data)


def display_codepoints():
    parser = DisplayText()
    for name in HTML_FILES:
        parser.feed((SITE / name).read_text(encoding="utf-8"))
    text = "".join(parser.text) + DISPLAY_EXTRA
    # 図鑑に出す魔物の名前（journey-data.js の中の JSON）
    script = (SITE / "assets/journey-data.js").read_text(encoding="utf-8")
    data = json.loads(script[script.index("Object.freeze(") + len("Object.freeze("):script.rindex(")")])
    text += "".join(monster["ja"] + monster["en"] for monster in data["monsters"])
    return ASCII | {ord(character) for character in text if ord(character) >= 0x20}


def unicode_range(codepoints):
    parts = []
    ordered = sorted(codepoints)
    start = previous = ordered[0]
    for codepoint in ordered[1:] + [None]:
        if codepoint is not None and codepoint == previous + 1:
            previous = codepoint
            continue
        parts.append(f"U+{start:X}" if start == previous else f"U+{start:X}-{previous:X}")
        if codepoint is not None:
            start = previous = codepoint
    return ", ".join(parts)


def main():
    wanted = used_codepoints()
    display = display_codepoints()
    out = SITE / "assets/fonts/core"
    out.mkdir(parents=True, exist_ok=True)
    rules = [
        "/* tools/build-fonts.sh が作る。手で直さない。",
        "   サブセットフォント（サイトで使う文字だけ。元は Yuji Syuku・Zen Maru Gothic。SIL OFL 1.1。同じフォルダの OFL.txt）。",
        "   ここに無い文字は site.css の font-family で次に並ぶ分割フォント（fonts.css）から読み込まれる。 */",
    ]
    for family, weight, source, target, brush in FACES:
        options = subset.Options()
        options.flavor = "woff2"
        options.layout_features = ["*"]  # 縦書き用の字形（vert）や文字詰めを残す
        options.hinting = False
        options.desubroutinize = True
        options.notdef_outline = True
        options.name_IDs = [1, 2, 3, 4, 6, 13, 14]  # フォント名とライセンスの表記は残す
        font = TTFont(SOURCES / source)
        present = (display if brush else wanted) & set(font.getBestCmap())
        subsetter = subset.Subsetter(options)
        subsetter.populate(unicodes=sorted(present))
        subsetter.subset(font)
        subset.save_font(font, str(out / target), options)
        size = (out / target).stat().st_size
        print(f"{target}: {len(present)} 文字・{size / 1024:.0f}KB")
        rules.append(
            "@font-face {\n"
            f"  font-family: \"{family}\";\n"
            "  font-style: normal;\n"
            f"  font-weight: {weight};\n"
            "  font-display: swap;\n"
            f"  src: url(core/{target}) format(\"woff2\");\n"
            f"  unicode-range: {unicode_range(present)};\n"
            "}"
        )
    (SITE / "assets/fonts/core.css").write_text("\n".join(rules) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
