# 江原予備校サイト（kogenyobikou.jp）

旧STUDIOサイトを静的HTMLに移したものです。URLは旧サイトとまったく同じです。

- ビルド: `node tools/build.mjs` → `dist/`（依存パッケージなし）
- Cloudflare Pages の設定: ルートディレクトリ `kogen` / ビルドコマンド `node tools/build.mjs` / 出力 `dist`
- 固定ページ: `content/pages.json`（URL・タイトル・説明文）＋ `content/pages/*.html`（本文）
- 合格体験記・お知らせ: `content/cms.jsonl`（1行1記事: id, タイトル, 日付, 学校, 学部, 部門, 経歴, 名前, 区分, 画像, 本文HTML）
- フォーム送信: `functions/api/form.js`（環境変数 RESEND_API_KEY / CONTACT_TO / CONTACT_FROM）
- *.pages.dev では `_headers` により検索エンジンに載りません（本番ドメインは影響なし）。
