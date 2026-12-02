# NPO法人Toppa 公式サイト(toppaonline.com)

Wixから移行した静的サイトです。Cloudflare Pages で公開します。

## しくみ
- 手書きのページ: `index.html`、`kango/`、`kounin/`、`chukou/`、`gamba/`、`about/` など(各フォルダの `index.html`)
- 記事(ブログ・合格者の声・お得情報): `content/posts/*.md`
- 給付金シミュレーターの金額: `data/kyufukin.json`(ここだけ直せば計算に反映)
- ビルド: `node tools/build.mjs` → `dist/` に公開用一式ができます
  - ヘッダー・フッター・アナリティクスを全ページに差し込み
  - 記事ページ・一覧・トップの新着欄・`sitemap.xml`・`_redirects` を自動生成
- 旧Wix URL → 新URLの転送: `tools/redirects.txt` と、各記事の `old:` 欄
- お問い合わせフォーム: `functions/api/contact.js`

## Cloudflare Pages の設定
- ビルドコマンド: `node tools/build.mjs`
- 出力ディレクトリ: `dist`
- 環境変数(フォーム用): `RESEND_API_KEY`、`CONTACT_TO`、`CONTACT_FROM`

## 記事を書く
- ブラウザから: https://app.pagescms.org にGitHubでログイン → このリポジトリ → 記事
- ファイルで: `content/posts/` に `YYYY-MM-DD-英字.md` を作る(先頭に title / date / category / slug / description)
  - category は `news`(お得情報)・`voice`(合格者の声)・`blog`(ブログ)

## 自動更新(お得情報)
`docs/auto-update.md` を参照。
