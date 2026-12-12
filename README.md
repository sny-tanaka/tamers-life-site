# tamers-life-site

テイマーズライフの公式ページ（GitHub Pages）。製品紹介・プライバシーポリシー・サポート。
Official site for Tamer's Life.

- https://sny-tanaka.github.io/tamers-life-site/
- プライバシーポリシー: /privacy/ （英語 /privacy/en.html）
- サポート: /support/ （英語 /support/en.html）

## ローカルでLPを見る

トップページは通常のHTMLです。RubyやJekyllを入れずに、リポジトリのルートで次を実行して開けます。

```sh
open index.html
```

英語ページは `open en/index.html` で開きます。プライバシーポリシーとサポートページはMarkdownのため、GitHub Pagesで公開するときは引き続きJekyllがHTMLに変換します。

## CSS と JS を直したとき

`index.html`・`en/index.html`・`_layouts/site.html` の `?v=…` の日付を書き換える（古い版がブラウザに残ると崩れるため）。
