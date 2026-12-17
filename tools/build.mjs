// Toppa サイトのビルド。依存パッケージなし(Node 18+)。
// 使い方: node tools/build.mjs  → dist/ に公開用ファイル一式を出力
// - ルートの静的ファイル(HTML/CSS/JS/画像)をそのままコピー
// - content/posts/*.md からブログ・合格者の声・お得情報の記事ページと一覧を生成
// - sitemap.xml と _redirects(旧Wix URL→新URL)を生成
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'dist');
const SITE = 'https://www.toppaonline.com';
const SKIP = new Set(['dist', 'tools', 'content', '_previews', 'node_modules', '.git', '.github', 'README.md', 'docs', '.pages.yml', 'package.json', 'functions']);

const CATS = {
  blog:  { dir: 'blog',  name: 'ブログ',          lead: 'Toppa・江原予備校からのお知らせや、勉強・受験に役立つ情報をお届けします。' },
  voice: { dir: 'voice', name: '合格者の声',      lead: '基礎ゼロから合格をつかんだ生徒さんたちの記録です。' },
  news:  { dir: 'news',  name: 'お得情報・お知らせ', lead: 'ひとり親家庭が使える給付金・助成制度、看護学校の募集、高認の日程など、知っておくと得する情報をいち早くお知らせします。' },
};

// ---------- 小さなMarkdown変換(見出し・段落・箇条書き・太字・リンク・HTMLコメント) ----------
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${u}"${/^https?:/.test(u) ? ' rel="noopener"' : ''}>${t}</a>`);
}
function md(src) {
  // 管理画面(Pages CMS)で書いた記事はHTMLで保存されるので、そのまま使う
  if (/^\s*<(p|h[1-6]|ul|ol|div|figure|blockquote)[\s>]/m.test(src)) return src;
  const out = []; let list = null; let para = [];
  const flushP = () => { if (para.length) { out.push('<p>' + inline(para.join('')) + '</p>'); para = []; } };
  const flushL = () => { if (list) { out.push(`<${list.t}>` + list.items.map(i => '<li>' + inline(i) + '</li>').join('') + `</${list.t}>`); list = null; } };
  for (const raw of src.split('\n')) {
    const line = raw.trimEnd();
    if (/^<!--.*-->$/.test(line.trim())) { flushP(); flushL(); out.push(line.trim()); continue; }
    let m;
    if (!line.trim()) { flushP(); flushL(); continue; }
    if ((m = line.match(/^(#{2,4})\s+(.*)/))) { flushP(); flushL(); const n = m[1].length; out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if ((m = line.match(/^\s*[-*]\s+(.*)/))) { flushP(); if (!list || list.t !== 'ul') { flushL(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = line.match(/^\s*\d+\.\s+(.*)/))) { flushP(); if (!list || list.t !== 'ol') { flushL(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    flushL(); para.push(line.trim());
  }
  flushP(); flushL();
  return out.join('\n');
}
function parse(file) {
  const txt = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = txt.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('frontmatter がありません: ' + file);
  const meta = {};
  for (const l of m[1].split('\n')) { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  for (const k of ['title', 'date', 'category', 'slug']) if (!meta[k]) throw new Error(`${k} がありません: ${file}`);
  if (!CATS[meta.category]) throw new Error('category は blog / voice / news のどれか: ' + file);
  if (meta.draft === 'true') return null;
  meta.body = md(m[2]);
  meta.url = `/${CATS[meta.category].dir}/${meta.slug}/`;
  return meta;
}

// ---------- 共通パーツ ----------
const header = `<header>
  <div class="head">
    <a class="logo" href="/"><b>Toppa</b><span>ひとり親学習支援 NPO法人トッパ</span></a>
    <div class="head-cta">
      <a class="btn btn-tel" href="tel:0963826761">📞 096-382-6761</a>
      <a class="btn btn-line" href="https://lin.ee/PuUnLlX" rel="noopener">LINEで無料相談</a>
    </div>
  </div>
  <nav class="gnav" aria-label="メインメニュー">
    <ul>
      <li><a href="/kango/">看護学校受験</a></li>
      <li><a href="/kounin/">高卒認定</a></li>
      <li><a href="/chukou/">中学・高校生</a></li>
      <li><a href="/koumuin/">公務員</a></li>
      <li><a href="/gamba/">GAMBAシステム</a></li>
      <li><a href="/kango/kyufukin/">給付金シミュレーター</a></li>
      <li><a href="/news/">お得情報</a></li>
      <li><a href="/voice/">合格者の声</a></li>
      <li><a href="/blog/">ブログ</a></li>
      <li><a href="/about/">Toppaについて</a></li>
    </ul>
  </nav>
</header>`;
const footer = `<footer>
  <div class="wrap">
    <ul>
      <li><a href="/kango/">看護学校受験</a></li>
      <li><a href="/kounin/">高卒認定</a></li>
      <li><a href="/chukou/">中学・高校生</a></li>
      <li><a href="/koumuin/">公務員</a></li>
      <li><a href="/gamba/">GAMBAシステム</a></li>
      <li><a href="/hitorioya/">ひとり親家庭の支援制度</a></li>
      <li><a href="/kango/kyufukin/">給付金シミュレーター</a></li>
      <li><a href="/soudan/">相談窓口の一覧</a></li>
      <li><a href="/news/">お得情報</a></li>
      <li><a href="/voice/">合格者の声</a></li>
      <li><a href="/blog/">ブログ</a></li>
      <li><a href="/about/">Toppaについて・事業報告</a></li>
      <li><a href="https://kouninbegin.com/">高卒認定の通信講座(kouninbegin.com)</a></li>
      <li><a href="https://kogenyobikou.jp/">江原予備校</a></li>
    </ul>
    <p>NPO法人Toppa(事業所)〒862-0950 熊本県熊本市中央区水前寺3丁目1-3 善康ビル「江原予備校」内 TEL 096-382-6761 / FAX 096-385-2444</p>
    <p>© NPO法人Toppa(運営:江原予備校)</p>
  </div>
</footer>

<div class="sp-bar">
  <a class="btn btn-tel" href="tel:0963826761">📞 電話する</a>
  <a class="btn btn-line" href="https://lin.ee/PuUnLlX" rel="noopener">LINEで相談</a>
</div>
<script src="/assets/site.js" defer></script>`;
const GA = fs.readFileSync(path.join(ROOT, 'tools', 'ga.html'), 'utf8').trim();

function page({ title, description, canonical, body, jsonld = '', crumbs = [] }) {
  const crumbHtml = crumbs.length ? `<div class="wrap crumb"><a href="/">ホーム</a> › ${crumbs.map(([t, u]) => u ? `<a href="${u}">${esc(t)}</a>` : esc(t)).join(' › ')}</div>` : '';
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description || '')}">
<link rel="canonical" href="${SITE}${canonical}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description || '')}">
<meta property="og:url" content="${SITE}${canonical}">
<meta property="og:image" content="${SITE}/assets/img/ogp.png">
<meta property="og:locale" content="ja_JP">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/style.css">
${jsonld}${GA}
</head>
<body>

${header}

<main>
${crumbHtml}
${body}
</main>

${footer}
</body>
</html>
`;
}
const fmtDate = d => d.replace(/-/g, '.');

// ---------- ビルド ----------
fs.rmSync(OUT, { recursive: true, force: true });
function copy(src, dst) {
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (src === ROOT && (SKIP.has(e.name) || e.name.startsWith('.'))) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copy(s, d); }
    else if (e.name.endsWith('.html')) {
      // 手書きページにもアナリティクスタグを差し込む
      let html = fs.readFileSync(s, 'utf8');
      // ヘッダー・フッターを共通版に統一(メニュー変更は build.mjs の header/footer を直すだけ)
      html = html.replace('<!--HEADER-->', header).replace(/<header>[\s\S]*?<\/header>/, header)
                 .replace('<!--FOOTER-->', footer).replace(/<footer>[\s\S]*?<script src="\/assets\/site\.js" defer><\/script>/, footer);
      if (!html.includes('og:image')) html = html.replace('</head>', `<meta property="og:image" content="${SITE}/assets/img/ogp.png">\n</head>`);
      if (!html.includes('rel="icon"')) html = html.replace('</head>', '<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n</head>');
      if (!html.includes('googletagmanager')) html = html.replace('</head>', GA + '\n</head>');
      fs.writeFileSync(d, html);
    } else fs.copyFileSync(s, d);
  }
}
fs.mkdirSync(OUT, { recursive: true });
copy(ROOT, OUT);

const postDir = path.join(ROOT, 'content', 'posts');
const posts = fs.readdirSync(postDir).filter(f => f.endsWith('.md')).map(f => parse(path.join(postDir, f))).filter(Boolean)
  .sort((a, b) => b.date.localeCompare(a.date));

const write = (url, html) => { const f = path.join(OUT, url, 'index.html'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };
const card = p => `<a href="${p.url}"><time datetime="${p.date}">${fmtDate(p.date)}</time><span class="cat cat-${p.category}">${CATS[p.category].name}</span>${esc(p.title)}</a>`;

for (const p of posts) {
  const cat = CATS[p.category];
  const related = posts.filter(q => q !== p && q.category === p.category).slice(0, 3);
  const jsonld = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': p.category === 'news' ? 'NewsArticle' : 'BlogPosting',
    headline: p.title, datePublished: p.date, dateModified: p.updated || p.date, description: p.description,
    mainEntityOfPage: SITE + p.url, author: { '@type': 'Organization', name: 'NPO法人Toppa' },
    publisher: { '@type': 'Organization', name: 'NPO法人Toppa', url: SITE + '/' },
  })}</script>\n`;
  write(p.url, page({
    title: `${p.title}｜${cat.name}｜NPO法人Toppa`, description: p.description, canonical: p.url, jsonld,
    crumbs: [[cat.name, `/${cat.dir}/`], [p.title]],
    body: `<article class="post">
  <div class="wrap post-wrap">
    <p class="post-meta"><span class="cat cat-${p.category}">${cat.name}</span><time datetime="${p.date}">${fmtDate(p.date)}</time>${p.updated ? `<span>(${fmtDate(p.updated)} 更新)</span>` : ''}</p>
    <h1>${esc(p.title)}</h1>
    <div class="post-body">
${p.body}
    </div>
    ${p.category === 'news' ? '<p class="src">※制度の内容・金額は記事公開時点の情報です。最新の情報はお住まいの自治体の窓口でご確認ください。</p>' : ''}
    <div class="cta-box" style="margin-top:40px"><p style="margin:0 0 8px;font-weight:700;font-size:18px">勉強・進学・給付金のこと、まずはお気軽にご相談ください</p><a class="btn btn-line" href="https://lin.ee/PuUnLlX" rel="noopener" style="background:#fff;color:var(--green)">LINEで無料相談</a><a class="btn" href="tel:0963826761" style="background:#fff;color:var(--red)">📞 096-382-6761</a></div>
    ${related.length ? `<h2 style="margin-top:48px">${cat.name}の他の記事</h2><div class="posts">${related.map(card).join('')}</div>` : ''}
    <p style="margin-top:24px"><a href="/${cat.dir}/" style="font-weight:700">← ${cat.name}一覧へ</a></p>
  </div>
</article>`,
  }));
}

for (const [key, cat] of Object.entries(CATS)) {
  const list = key === 'blog' ? posts : posts.filter(p => p.category === key); // ブログ一覧は全記事
  write(`/${cat.dir}/`, page({
    title: `${cat.name}｜NPO法人Toppa`, description: cat.lead, canonical: `/${cat.dir}/`, crumbs: [[cat.name]],
    body: `<div class="page-hero page-hero-${key}"><div class="wrap"><span class="label">${cat.name}</span><h1>${cat.name}</h1><p>${cat.lead}</p></div></div>
<section><div class="wrap" style="max-width:820px">
  ${key === 'blog' ? `<p class="cat-filter"><a href="/news/">お得情報</a><a href="/voice/">合格者の声</a></p>` : ''}
  ${list.length ? `<div class="posts">${list.map(card).join('')}</div>` : '<p class="lead">記事を準備中です。</p>'}
</div></section>`,
  }));
}

// トップページの「お知らせ」欄を最新記事で差し替え
const idx = path.join(OUT, 'index.html');
let home = fs.readFileSync(idx, 'utf8');
home = home.replace(/<!-- POSTS:START -->[\s\S]*?<!-- POSTS:END -->/, `<!-- POSTS:START --><div class="posts">${posts.slice(0, 5).map(card).join('')}</div><!-- POSTS:END -->`);
fs.writeFileSync(idx, home);

// sitemap.xml
const urls = [];
const pageMod = {};
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === 'index.html') {
      const html = fs.readFileSync(p, 'utf8');
      if (/noindex/.test(html)) continue;
      const mt = html.match(/article:modified_time" content="([\d-]+)"/);
      if (mt) pageMod['/' + path.relative(OUT, path.dirname(p)).split(path.sep).join('/') + '/'] = mt[1];
      urls.push('/' + path.relative(OUT, path.dirname(p)).split(path.sep).join('/') + (dir === OUT ? '' : '/'));
    }
  }
})(OUT);
const lastmod = { ...pageMod, ...Object.fromEntries(posts.map(p => [p.url, p.updated || p.date])) };
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => u.replace(/\/+$/, '/')).sort().map(u => `  <url><loc>${SITE}${encodeURI(u)}</loc>${lastmod[u] ? `<lastmod>${lastmod[u]}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);

// _redirects: 固定の対応表 + 記事の old: から生成。日本語URLは「そのまま」と「%エンコード」の両方を書く
const fixed = fs.readFileSync(path.join(ROOT, 'tools', 'redirects.txt'), 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#'));
const lines = [];
const add = (from, to) => {
  for (const f of new Set([from, encodeURI(from)])) lines.push(`${f} ${to} 301`);
};
for (const l of fixed) { const [f, t] = l.trim().split(/\s+/); add(f, t); }
for (const p of posts) if (p.old) add(p.old, p.url);
lines.push('/post/* /blog/ 301'); // 対応表にない旧記事URLはブログ一覧へ
fs.writeFileSync(path.join(OUT, '_redirects'), lines.join('\n') + '\n');

console.log(`OK: 記事 ${posts.length} 件 / sitemap ${urls.length} URL / リダイレクト ${lines.length} 行 → dist/`);
