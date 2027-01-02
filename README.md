# tamers-life-site

テイマーズライフの公式ページ（GitHub Pages）。製品紹介・プライバシーポリシー・サポート。
Official site for Tamer's Life.

- https://sny-tanaka.github.io/tamers-life-site/
- プライバシーポリシー: /privacy/ （英語 /privacy/en.html）
- 攻略データベース: /guide/（日本語だけ）
- サポート: /support/ （英語 /support/en.html）

## ローカルで確認する

トップページは通常の HTML です。Ruby や Jekyll は不要です。リポジトリのルートで次を実行します。

```sh
python3 tools/serve.py
```

http://127.0.0.1:8765/ を開きます（英語は `/en/`）。`open index.html` でも開けますが、BGM と効果音は読み込めません。

プライバシーポリシーとサポートは Markdown なので、GitHub Pages で公開するときに Jekyll が HTML に変換します。

## ファイルの役割

| ファイル | 役割 |
|---|---|
| `index.html`・`en/index.html` | トップページ（日本語・英語）。構成は同じで、手で両方を直す |
| `assets/site.css` | 見た目 |
| `assets/site.js` | ストアのリンクの切り替え・トレイラー・スクリーンショットの拡大 |
| `assets/journey.js` | アニメーションとサウンド（色が戻る演出・スクロール連動のシーン・歩く主人公と仲間・図鑑） |
| `assets/store-links.js` | ストアの URL。入れるとボタンとテキストが切り替わる |
| `assets/journey-data.js`・`assets/sprites/`・`assets/sky/`・`assets/audio/`・`assets/scenes/story/` | `tools/build-assets.py` が作る |
| `assets/fonts/core/`・`assets/fonts/core.css` | `tools/build-fonts.sh` が作る |

動きを減らす設定（prefers-reduced-motion）のブラウザと JavaScript が動かないブラウザでは、アニメーションなしの通常のページになります。

## CSS と JS を直したとき

`index.html`・`en/index.html`・`_layouts/site.html` の `?v=…` の日付を書き換えます（古いバージョンがブラウザに残ると崩れるため）。

## テキストを直したとき

```sh
bash tools/build-fonts.sh
```

サブセットフォント（サイトで使う文字だけのフォント）を作り直します。忘れても文字は欠けません。サブセットに無い文字は `assets/fonts/files/` の分割フォントから読み込まれます。

## 攻略データベースを更新するとき

`guide/` はここで直しません。ゲーム本体の `../tamers-life/comprehensive-guide/` を直して写します（手順はそのフォルダの README.md）。

## ゲームの素材を更新するとき

```sh
python3 tools/build-assets.py
```

ゲーム本体（`../tamers-life`）から空・遠景・歩行スプライト・アイコン・BGM と効果音を作り直します。ffmpeg と cwebp が必要です。

サイトに出す魔物は `tools/build-assets.py` の `MONSTERS` の 24 種だけです（体験版で野生で出会える 12 種と配合で作れる 12 種）。トップページでは 300 種すべては見せません。一覧に無い魔物の画像は出力されません。300 種を載せるのは、ネタバレの確認を出す攻略データベース（`guide/`）だけです。
