// 江原予備校サイト ビルド: node tools/build.mjs  → dist/
// 旧STUDIOサイトと同じURLでページを書き出します（例: /graduate → dist/graduate.html）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://kogenyobikou.jp';
const SUFFIX = '江原予備校-ゼロからでも合格できる-大学受験-熊本';
const DEFAULT_DESC = '熊本の大学・医療看護受験なら江原予備校へご相談ください。基礎ゼロからの国公立大学～難関私大まで個別指導。面接・小論文対策も充実。';
// 旧サイトの記事ページの説明文から「一斉×個別指導」「約90%の合格率」を外したもの
const G_DESC = '江原予備校の合格体験記ページです。' + DEFAULT_DESC;
const N_DESC = '江原予備校のお知らせページです。' + DEFAULT_DESC;

const pages = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/pages.json'), 'utf8'));
const imgMap = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/img_map.json'), 'utf8'));
const rows = fs.readFileSync(path.join(ROOT, 'content/cms.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const FIELDS = ['id', 'title', 'date', 'school', 'faculty', 'dept', 'background', 'name', 'category', 'cover', 'body'];
const posts = rows.map((r) => Object.fromEntries(FIELDS.map((k, i) => [k, r[i] || ''])));
const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const goukaku = posts.filter((p) => p.id.startsWith('g/')).map((p) => ({ ...p, slug: p.id.slice(2), url: '/goukaku/' + p.id.slice(2) })).sort(byDate);
const news = posts.filter((p) => p.id.startsWith('n/')).map((p) => ({ ...p, slug: p.id.slice(2), url: '/news/' + p.id.slice(2) })).sort(byDate);

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const dot = (d) => (d || '').replace(/-/g, '.');

// ---- 本文の書き換え（画像を自前に・自サイトの絶対URLを相対に・根拠のない割合表記を外す） ----
const CLAIMS = [
  // 先生の指示(2026-12-06): 割合の表記は外し、根拠のある実数で書く
  ['7年連続<br>年度内合格率95%超え!<br>', '直近3年間で<br>18人中17人が年度内に合格<br>'],
  ['開講以来、年度内合格率はほぼ100%', '直近3年間では18人中17人が年度内に合格'],
  ['2年連続、第一志望合格率100%！', '2024・2025年度、医療看護系の受験生全員が第一志望に合格！'],
  ['特に看護医療系大学・専門学校への合格率は90%以上です。', ''],
  ['合格率80%以上の実績で、', ''],
  ['10年連続年度内合格率90%の当校の医療看護受験部', '当校の医療看護受験部'],
];
function rewrite(html) {
  let s = html;
  for (const [from, to] of Object.entries(imgMap)) if (s.includes(from)) s = s.split(from).join(to);
  s = s.replace(/https?:\/\/(?:www\.)?kogenyobikou\.jp(\/[^"'\s)<]*)?/g, (m, p) => p || '/');
  for (const [a, b] of CLAIMS) s = s.split(a).join(b);
  return s;
}


// ---- Q&A を開閉式に（本文はHTMLのまま <details> に入れるので検索エンジンにも読まれます） ----
function topBlocks(html) {
  const out = []; let i = 0;
  const re = /<(div|p|h[1-6]|span|details|a|ul|ol|table|img|section|br)\b[^>]*>/gi;
  while (i < html.length) {
    const ws = html.slice(i).match(/^\s+/); if (ws) { i += ws[0].length; continue; }
    if (html[i] !== '<') { const j = html.indexOf('<', i); const e = j < 0 ? html.length : j; out.push(html.slice(i, e)); i = e; continue; }
    re.lastIndex = i; const m = re.exec(html);
    if (!m || m.index !== i) { const j = html.indexOf('>', i) + 1; out.push(html.slice(i, j)); i = j; continue; }
    const tag = m[1].toLowerCase();
    if (tag === 'img' || tag === 'br' || m[0].endsWith('/>')) { out.push(m[0]); i += m[0].length; continue; }
    const open = new RegExp(`<${tag}\\b`, 'gi'), close = new RegExp(`</${tag}>`, 'gi');
    let depth = 0, k = i, end = -1;
    const all = new RegExp(`<${tag}\\b[^>]*>|</${tag}>`, 'gi'); all.lastIndex = i; let t;
    while ((t = all.exec(html))) { if (t[0][1] === '/') depth--; else depth++; if (depth === 0) { end = all.lastIndex; break; } }
    if (end < 0) end = html.length;
    out.push(html.slice(i, end)); i = end;
  }
  return out;
}
const isMark = (b, L) => b.trim() === `<p>${L}</p>` ? 'p' : new RegExp(`^<div class="row"><div class="col"><p>${L}</p></div><div class="col">`).test(b.trim()) ? 'row' : '';
const rowBody = (b) => b.trim().replace(/^<div class="row"><div class="col"><p>[QA]<\/p><\/div><div class="col">/, '').replace(/<\/div><\/div>$/, '');
function accordion(html) {
  return html.replace(/(<section class="sec">\n)([\s\S]*?)(\n<\/section>)/g, (all, a, body, z) => {
    if (!/<p>Q<\/p>/.test(body)) return all;
    const bl = topBlocks(body); const res = []; let n = 0;
    for (let i = 0; i < bl.length; i++) {
      const q = isMark(bl[i], 'Q');
      if (!q) { res.push(bl[i]); continue; }
      let qhtml, j;
      if (q === 'row') { qhtml = rowBody(bl[i]); j = i + 1; } else { qhtml = bl[i + 1] || ''; j = i + 2; }
      const am = bl[j] ? isMark(bl[j], 'A') : '';
      if (!am) { res.push(bl[i]); continue; }
      const ans = [];
      if (am === 'row') { ans.push(rowBody(bl[j])); j++; } else { j++; }
      while (j < bl.length && !isMark(bl[j], 'Q') && !isMark(bl[j], 'A') && !/^<(span id|h1|h2|div class="emb|div class="row")/.test(bl[j].trim())) { ans.push(bl[j]); j++; }
      if (am === 'p' && !ans.length) { res.push(bl[i]); continue; }
      const qt = qhtml.replace(/<\/?(h[1-6]|p)>/g, ' ').replace(/<br>/g, '').trim();
      res.push(`<details class="qa-item"><summary>${qt}</summary><div>${ans.join('')}</div></details>`);
      n++; i = j - 1;
    }
    return a + res.join('\n') + z;
  });
}

// ---- 部品 ----
const NAV = [
  ['/college', '大学受験部'], ['/online', 'オンライン塾'], ['/tsushinsei', '通信制高校生'], ['/government', '公務員受験部'],
  ['/student', '中学・高校部'], ['/rebo', '高校再受験部'], ['/graduate', '高卒認定受験部'], ['/medical', '医療看護受験部'],
  ['/nursing', '看護・国試学習塾'], ['/freeschool', 'フリースクール'], ['/goukaku', '合格体験記'],
];
const SUBNAV = [['/about', '江原予備校とは？'], ['/news', 'お知らせ'], ['/qa', 'よくある質問'], ['/demand', '資料請求'], ['/contact', 'お問い合わせ']];

const HEAD_TAGS = `<meta name="google-site-verification" content="BG-_pO8OX6iNItFzRl1vYES7O_YMmn5_VitQ7o8J-Pw">
<meta name="google-site-verification" content="Eqt8h6u8wcaRPPHjilDi9Ih6h9EIGRsQyYtyJcOcvCg">
<!-- Google Tag Manager / Analytics（旧サイトと同じID） -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-K6GW742');</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-3M38ST9TE0"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-3M38ST9TE0');</script>`;

const header = () => `<a class="skip" href="#main">本文へ移動</a>
<header class="hd">
  <div class="hd-in">
    <a class="logo" href="/"><img src="/assets/logo.svg" alt="" width="36" height="36"><span><b>江原予備校</b><small>KOGEN YOBIKOU</small></span></a>
    <div class="hd-cta">
      <a class="tel" href="tel:096-382-6761">096-382-6761</a>
      <a class="btn btn-sub" href="/demand">資料請求</a>
      <a class="btn" href="/contact">お問い合わせ</a>
    </div>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="gnav"><span></span><span></span><span></span><em>メニュー</em></button>
  </div>
  <nav id="gnav" class="gnav" aria-label="メインメニュー">
    <ul>${NAV.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul>
    <ul class="sub">${SUBNAV.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul>
  </nav>
</header>`;

const footer = () => `<footer class="ft">
  <div class="ft-cta">
    <p>まずはお気軽にご相談ください。<br class="sp">お急ぎの方はお電話がおすすめです。</p>
    <div class="ft-btns"><a class="btn big" href="tel:096-382-6761">096-382-6761</a><a class="btn big btn-sub" href="/demand">資料請求</a><a class="btn big" href="/contact">お問い合わせ</a></div>
    <p class="small">受付時間：月曜～金曜 9:00～18:00</p>
  </div>
  <div class="ft-in">
    <section class="ft-brand">
      <a class="logo" href="/"><img src="/assets/logo.svg" alt="" width="36" height="36"><span><b>江原予備校</b><small>KOGEN YOBIKOU</small></span></a>
      <p>運営会社：株式会社アイラコーポレーション</p>
      <address>〒862-0950<br>熊本県熊本市中央区水前寺3丁目1-3<br>JR水前寺駅の目の前<br>TEL <a href="tel:096-382-6761">096-382-6761</a> ／ FAX 096-385-2444<br>受付 月曜～金曜 9:00～18:00</address>
    </section>
    <section><h2>学び方</h2><ul>
      <li><a href="/online">オンライン塾</a></li><li><a href="/tsushinsei">通信制高校生の方へ</a></li><li><a href="/freeschool">学習型フリースクール</a></li><li><a href="/student">中学・高校部</a></li><li><a href="/contact">ひとり親家庭の方へ</a></li></ul></section>
    <section><h2>受験・進路</h2><ul>
      <li><a href="/graduate">高卒認定受験部</a></li><li><a href="/college">大学受験部</a></li><li><a href="/medical">医療看護受験部</a></li><li><a href="/nursing">看護・国試学習塾</a></li><li><a href="/government">公務員受験部</a></li><li><a href="/rebo">高校再受験部</a></li></ul></section>
    <section><h2>江原予備校について・ご案内</h2><ul>
      <li><a href="/about">江原予備校とは？</a></li><li><a href="/news">お知らせ</a></li><li><a href="/goukaku">合格速報・合格体験記</a></li><li><a href="/qa">よくある質問</a></li><li><a href="/demand">資料請求</a></li><li><a href="/contact">お問い合わせ</a></li></ul></section>
  </div>
  <p class="copy">Copyright© 2019 KOGENYOBIKOU.</p>
</footer>`;

const ORG = {
  '@context': 'https://schema.org', '@type': ['EducationalOrganization', 'LocalBusiness'], '@id': SITE + '/#org',
  name: '江原予備校', alternateName: 'KOGEN YOBIKOU', url: SITE + '/', telephone: '+81-96-382-6761', faxNumber: '+81-96-385-2444',
  address: { '@type': 'PostalAddress', postalCode: '862-0950', addressRegion: '熊本県', addressLocality: '熊本市中央区', streetAddress: '水前寺3丁目1-3', addressCountry: 'JP' },
  openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '18:00' }],
};

function page({ url, title, description, body, noindex, crumbs, jsonld = [], ogImage, ogType = 'website' }) {
  const canonical = SITE + (url === '/' ? '/' : url);
  const ld = [...jsonld];
  if (url === '/') ld.unshift(ORG);
  if (crumbs && crumbs.length) {
    ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['/', 'ホーム'], ...crumbs].map(([u, n], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });
  }
  const bc = crumbs && crumbs.length ? `<nav class="bc" aria-label="パンくずリスト"><ol><li><a href="/">ホーム</a></li>${crumbs.map(([u, n], i) => (i === crumbs.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${u}">${esc(n)}</a></li>`)).join('')}</ol></nav>` : '';
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}<link rel="canonical" href="${canonical}">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="江原予備校">
<meta property="og:image" content="${SITE}${ogImage || '/assets/img/s/c3f10c53d1.jpg'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/style.css?v=${BUILD}">
${HEAD_TAGS}
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>
<body>
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-K6GW742" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
${header()}
${bc}
<main id="main">
${body}
</main>
${footer()}
<script src="/assets/site.js?v=${BUILD}" defer></script>
</body>
</html>
`;
}
const BUILD = Date.now().toString(36);

// ---- 一覧部品 ----
const DEPT_BY_ID = { sYKdTl8O: '大学受験部', '41Px1_n_': '大学受験部', qZuX2s8U: '高卒認定受験部', '4wMqKDTN': '高卒認定受験部', fpyLjKtF: '公務員受験部', wIxiJj3m: '医療看護受験部' };
const DEPTS = ['大学受験部', '医療看護受験部', '公務員受験部', '高卒認定受験部'];
const schoolOf = (p) => p.school || p.title;
function gCard(p) {
  return `<li class="gc" data-dept="${esc(p.dept)}" data-year="${p.date.slice(0, 4)}"><a href="${p.url}">
<span class="gc-meta">${p.dept ? `<span class="tag">${esc(p.dept)}</span>` : ''}<time datetime="${p.date}">${dot(p.date)}</time></span>
<b class="gc-school">${esc(schoolOf(p))}${p.faculty ? ` <small>${esc(p.faculty)}</small>` : ''}</b>
<span class="gc-title">${esc(p.title)}</span>${p.background ? `<span class="gc-bg">受講当時の経歴：${esc(p.background)}</span>` : ''}</a></li>`;
}
function nItem(p) {
  return `<li class="ni"><a href="${p.url}"><time datetime="${p.date}">${dot(p.date)}</time><span>${esc(p.title)}</span></a></li>`;
}
function more(list, n, cls, render, moreLink) {
  const items = list.map((p, i) => render(p).replace(/^<li /, i >= n ? '<li hidden ' : '<li ')).join('\n');
  const btn = list.length > n ? (moreLink ? `<p class="more"><a class="btn btn-line" href="${moreLink}">もっと見る</a></p>` : `<p class="more"><button class="btn btn-line" type="button" data-more="${n}">もっと見る</button></p>`) : '';
  return `<div class="list-wrap"><ul class="${cls}">\n${items}\n</ul>${btn}</div>`;
}
function cmsBlock(schema, filter, limit, loadMore, ctx) {
  const lim = Number(limit) || 3;
  if (schema === 'ZHoiiNdX') {
    if (ctx === 'news') return more(news, 20, 'nlist', nItem);
    return more(news.slice(0, lim), lim, 'nlist', nItem);
  }
  if (schema === 'mUwNoeVV') {
    let list = goukaku;
    const [fk, fv] = filter.split('=');
    if (fk === 'FnG8OG1q') list = list.filter((p) => p.category === '合格体験記');
    else if (fk && DEPT_BY_ID[fv]) list = list.filter((p) => p.dept === DEPT_BY_ID[fv]);
    if (ctx === 'goukaku' && !fk) {
      const years = [...new Set(goukaku.map((p) => p.date.slice(0, 4)))];
      return `<div class="filter" role="group" aria-label="部門でしぼりこむ"><button type="button" class="chip on" data-f="">すべて</button>${DEPTS.map((d) => `<button type="button" class="chip" data-f="${d}">${d}</button>`).join('')}</div>
<div class="filter" role="group" aria-label="年でしぼりこむ"><button type="button" class="chip on" data-y="">全年度</button>${years.map((y) => `<button type="button" class="chip" data-y="${y}">${y}年</button>`).join('')}</div>
<p class="count" aria-live="polite"></p>` + more(list, 12, 'glist filtered', gCard);
    }
    if (loadMore === '1' && list.length > lim) {
      const dept = fk && DEPT_BY_ID[fv];
      return more(list, lim, 'glist', gCard, ctx === 'goukaku' ? null : '/goukaku' + (dept ? '?b=' + encodeURIComponent(dept) : ''));
    }
    return more(list.slice(0, lim), lim, 'glist', gCard);
  }
  return '';
}

// ---- フォーム ----
const OPT = {
  dept: ['中学・高校部', '大学受験部', '高卒認定受験部', '医療看護受験部', '公務員受験部', '高校再受験部'],
  status: ['中学生', '高校生', '通信高校生', '高校卒業', '大学卒業', '社会人', '高卒認定試験希望'],
  expect: ['基礎から教えてほしい', '成績を上げたい', '学校の宿題を教えてほしい', 'わからないところを聞きたい'],
  how: ['チラシを見て', '校舎外観を見て', '卒業生や友人・知人の紹介', 'web検索', 'Instagram', 'facebook', 'その他'],
};
const F = {
  name: ['名前', 'お名前', 'text', 1], mail: ['メール', 'メールアドレス', 'email', 1], tel: ['電話番号', '電話番号', 'tel', 1],
  zip: ['郵便番号', '郵便番号', 'zip', 1], addr: ['住所', 'ご住所', 'text', 1], msg: ['お問い合わせ内容', 'お問い合わせ内容', 'textarea', 1],
};
const FORMS = {
  contact: [F.name, F.mail, F.tel, F.msg],
  demand: [F.name, ['資料が欲しい学部', '資料が欲しい学部', 'check:dept', 1], F.tel, F.zip, F.addr, F.mail, ['現在の状況', '現在の状況', 'radio:status', 1], ['学年', '学年', 'text', 0], ['志望校名', '志望校名', 'text', 0, '◯◯高校 など'], ['学部・コース名', '学部・コース名', 'text', 0, '◯◯学部 など'], ['江原に期待すること', '江原予備校に期待すること', 'check:expect', 0], ['期待すること：自由入力', '期待すること（自由入力）', 'text', 0, '基礎学力をつけたい、などご自由に入力ください。'], ['江原を知ったきっかけ', '江原予備校を知ったきっかけ', 'check:how', 0], ['お問い合わせ内容', 'お問い合わせ内容', 'textarea', 1]],
  begin_contact: [F.name, ['資料が欲しい講座', '資料が欲しい講座', 'check:kouza', 1], F.tel, F.zip, F.addr, F.mail, ['現在の状況', '現在の状況', 'radio:status6', 1], F.msg, ['無料学力診断テスト', '無料学力診断テスト', 'radio:test', 0], ['江原を知ったきっかけ', '江原予備校を知ったきっかけ', 'check:how', 0]],
  nucontact: [['対象の方のお名前', '対象の方のお名前', 'text', 1], F.mail, F.tel, ['学年', '学年', 'select:nurse', 1], ['対象の方についてお教えください。（現在の状況など）', '対象の方について（現在の状況など）', 'textarea', 1]],
  fscontact: [['対象の方のお名前', '対象の方のお名前', 'text', 1], ['保護者の方の名前', '保護者の方のお名前', 'text', 1], F.mail, F.tel, ['対象の方についてお教えください。（現在の状況など）', '対象の方について（現在の状況など）', 'textarea', 1]],
  kounin_form: [F.name, F.mail, F.msg],
  event: [F.name, F.zip, F.addr, F.tel, F.mail, F.msg],
};
Object.assign(OPT, { kouza: ['高認受験講座', '看護受験講座'], status6: OPT.status.slice(0, 6), test: ['中学英語のみ希望', '中学数学のみ希望', '英数どちらも希望'], nurse: ['看護学校・1年生（3年制）', '看護学校・2年生（3年制）', '看護学校・3年生（3年制）', '看護学校・1年生（2年制）', '看護学校・2年生（2年制）', 'その他'] });
function formHtml(id) {
  const fields = FORMS[id].map(([name, label, type, req, ph], i) => {
    const r = req ? ' required' : '';
    const badge = req ? '<span class="req">必須</span>' : '<span class="opt">任意</span>';
    const fid = `f-${id}-${i}`;
    const [kind, optKey] = type.split(':');
    if (kind === 'check' || kind === 'radio') {
      const t = kind === 'check' ? 'checkbox' : 'radio';
      return `<fieldset class="fld"><legend>${label}${badge}</legend><div class="opts">${OPT[optKey].map((o, j) => `<label><input type="${t}" name="${esc(name)}" value="${esc(o)}"${t === 'radio' && req && j === 0 ? ' required' : ''}> ${esc(o)}</label>`).join('')}</div></fieldset>`;
    }
    if (kind === 'select') return `<div class="fld"><label for="${fid}">${label}${badge}</label><select id="${fid}" name="${esc(name)}"${r}><option value="">お選びください</option>${OPT[optKey].map((o) => `<option>${esc(o)}</option>`).join('')}</select></div>`;
    if (kind === 'textarea') return `<div class="fld"><label for="${fid}">${label}${badge}</label><textarea id="${fid}" name="${esc(name)}" rows="6"${r}></textarea></div>`;
    const it = kind === 'zip' ? 'text" inputmode="numeric" autocomplete="postal-code' : kind === 'email' ? 'email" autocomplete="email' : kind === 'tel' ? 'tel" autocomplete="tel' : 'text';
    return `<div class="fld"><label for="${fid}">${label}${badge}</label><input id="${fid}" type="${it}" name="${esc(name)}"${ph ? ` placeholder="${esc(ph)}"` : kind === 'zip' ? ' placeholder="000-0000"' : ''}${r}></div>`;
  }).join('\n');
  return `<form class="form" method="post" action="/api/form">
<input type="hidden" name="_form" value="${id}">
<div class="hp" aria-hidden="true"><label>空欄のままにしてください<input name="website" tabindex="-1" autocomplete="off"></label></div>
${fields}
<div class="fld agree"><label><input type="checkbox" name="_agree" required> 入力内容をご確認のうえ、送信してください（個人情報はお問い合わせへの対応にのみ使用します）</label></div>
<p><button class="btn big" type="submit">送信する</button></p>
</form>`;
}

// ---- トップのスライド ----
const SLIDES = [
  ['s-1200x551_v-fms_webp_c343da26-a1a4-4aa7-bb6d-19f90d5fbe9b.jpg', 's-640x640_v-fs_webp_46285492-2130-40a0-b122-119c4858cdeb.jpg', '/about'],
  ['s-1200x550_v-fms_webp_2ddca448-4831-4c18-9baa-732d274778ab.png', 's-900x900_v-fs_webp_2a524652-fd21-435b-af90-bb67a7e32fd6.png', '/college'],
  ['s-2400x1101_v-frms_webp_604d10bd-79d3-409b-aff5-a6bee545ca3b.jpg', 's-1000x1000_v-fs_webp_d59f64a3-e086-477a-be18-6f2ae1f84850.jpg', '/student'],
  ['s-1200x550_v-fms_webp_3665adcb-f8b7-43f8-8f0d-b6a53049e0e1.jpg', 's-1000x1000_v-fs_webp_45f16c30-2531-4960-a0c1-39d3588809ba.jpg', '/college'],
  ['s-1200x550_v-fms_webp_8bbf1040-4a2c-49aa-90fc-d0146f185689.jpg', 's-1000x1000_v-fs_webp_cd4986c1-c75e-4d2e-81b5-684db636ffd1.jpg', '/student'],
  ['s-1200x550_v-fms_webp_70eb13ec-2323-4d65-8ae8-5dd797225b08.jpg', 's-1200x1200_v-fms_webp_46d06ce6-a9a3-4951-915a-3c98407d3bef.jpg', ''],
];
const A = 'https://storage.googleapis.com/studio-design-asset-files/projects/1YWjolEZOm/';
function slider() {
  const img = (f) => imgMap[A + f] || A + f;
  const slides = SLIDES.map(([pc, sp, u], i) => {
    const pic = `<picture><source media="(max-width: 640px)" srcset="${img(sp)}"><img src="${img(pc)}" alt="" width="1200" height="550"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></picture>`;
    return `<li class="slide${i ? '' : ' on'}" aria-roledescription="スライド" aria-label="${i + 1} / ${SLIDES.length}">${u ? `<a href="${u}">${pic}</a>` : pic}</li>`;
  }).join('');
  return `<div class="slider" aria-roledescription="カルーセル" aria-label="江原予備校のご案内">
<ul class="slides">${slides}</ul>
<button class="sl-prev" type="button" aria-label="前のスライド">‹</button><button class="sl-next" type="button" aria-label="次のスライド">›</button>
<div class="sl-dots">${SLIDES.map((_, i) => `<button type="button" aria-label="${i + 1}枚目を表示"${i ? '' : ' aria-current="true"'}></button>`).join('')}</div>
</div>`;
}

// ---- 書き出し ----
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
const out = (url, html) => {
  const file = url === '/' ? 'index.html' : url.slice(1) + '.html';
  const p = path.join(DIST, file);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, html);
};
const sitemap = [];

for (const [url, meta] of Object.entries(pages)) {
  let frag = fs.readFileSync(path.join(ROOT, 'content/pages', meta.src + '.html'), 'utf8');
  const ctx = meta.special || '';
  frag = frag.replace(/<!--cms:(\w+):([\w=-]*):(\d*):(\d)-->/g, (m, s, f, l, lm) => (s === 'posts' ? (url === '/' ? slider() : '') : cmsBlock(s, f, l, lm, ctx)));
  if (url === '/') {
    // 旧サイトのHTML埋め込みフッター（共通フッターと重複）を外し、無料相談ボタンの飛び先を用意
    frag = frag.replace(/<section class="sec">\s*<div class="emb emb-e05118">[\s\S]*?<\/section>\n?/, '');
    frag += '\n<span id="contact" class="anc"></span>';
  }
  if (meta.form) frag = frag.replace('<!--form-->', formHtml(meta.form)).replace(/<!--form-->/g, '');
  frag = accordion(rewrite(frag));
  const jsonld = [];
  {
    const qa = [];
    for (const m of frag.matchAll(/<details class="qa-item"><summary>([\s\S]*?)<\/summary><div>([\s\S]*?)<\/div><\/details>/g)) if (strip(m[1]) && strip(m[2])) qa.push({ '@type': 'Question', name: strip(m[1]), acceptedAnswer: { '@type': 'Answer', text: strip(m[2]) } });
    if (meta.faq && qa.length) jsonld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa });
  }
  out(url, page({ url, title: meta.title, description: meta.description, body: `<div class="page page-${meta.src}">\n${frag}\n</div>`, noindex: meta.noindex, crumbs: meta.crumb ? [[url, meta.crumb]] : null, jsonld }));
  if (!meta.nosite) sitemap.push(url);
}

// 合格体験記の各ページ
for (const p of goukaku) {
  const title = p.school ? `${p.school}への合格体験記\u00a0 | ${SUFFIX}` : `${p.title} | 合格体験記 | ${SUFFIX}`;
  const others = goukaku.filter((o) => o !== p && (!p.dept || o.dept === p.dept)).slice(0, 3);
  const shareUrl = encodeURIComponent(SITE + p.url);
  const body = `<article class="post">
<header class="post-hd"><p class="post-kind">合格体験記</p>
<p class="post-school">${esc(schoolOf(p))}${p.faculty ? ` <span>${esc(p.faculty)}</span>` : ''} 合格！</p>
<h1>${esc(p.title)}</h1>
<p class="post-meta"><time datetime="${p.date}">${dot(p.date)}</time>${p.dept ? `<span class="tag">${esc(p.dept)}</span>` : ''}</p>
${p.background || p.name ? `<dl class="post-info">${p.background ? `<dt>受講当時の経歴</dt><dd>${esc(p.background)}</dd>` : ''}${p.name ? `<dt>お名前</dt><dd>${esc(p.name)}</dd>` : ''}</dl>` : ''}
</header>
<div class="post-body">${rewrite(p.body)}</div>
<div class="share"><h2>この記事をシェアする</h2><a href="https://twitter.com/intent/tweet?url=${shareUrl}" target="_blank" rel="noopener">X</a><a href="https://www.facebook.com/sharer/sharer.php?u=${shareUrl}" target="_blank" rel="noopener">Facebook</a><a href="https://social-plugins.line.me/lineit/share?url=${shareUrl}" target="_blank" rel="noopener">LINE</a></div>
</article>
<section class="sec related"><h2>その他の合格体験記</h2>${more(others, 3, 'glist', gCard)}<p class="more"><a class="btn btn-line" href="/goukaku">合格体験記の一覧へ</a></p></section>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: strip(p.title), datePublished: p.date, author: { '@type': 'Organization', name: '江原予備校' }, publisher: { '@id': SITE + '/#org' }, mainEntityOfPage: SITE + p.url }];
  out(p.url, page({ url: p.url, title, description: G_DESC, body, crumbs: [['/goukaku', '合格体験記'], [p.url, strip(p.title)]], jsonld: ld, ogType: 'article' }));
  sitemap.push(p.url);
}

// お知らせの各ページ
for (const p of news) {
  const title = `${p.title}\u00a0 | ${SUFFIX}`;
  const related = news.filter((o) => o !== p).slice(0, 3);
  const shareUrl = encodeURIComponent(SITE + p.url);
  const body = `<article class="post">
<header class="post-hd"><p class="post-kind">お知らせ</p><h1>${esc(p.title)}</h1><p class="post-meta"><time datetime="${p.date}">${dot(p.date)}</time></p></header>
<div class="post-body">${rewrite(p.body)}</div>
<div class="share"><h2>この記事をシェアする</h2><a href="https://twitter.com/intent/tweet?url=${shareUrl}" target="_blank" rel="noopener">X</a><a href="https://www.facebook.com/sharer/sharer.php?u=${shareUrl}" target="_blank" rel="noopener">Facebook</a><a href="https://social-plugins.line.me/lineit/share?url=${shareUrl}" target="_blank" rel="noopener">LINE</a></div>
</article>
<section class="sec related"><h2>関連記事</h2>${more(related, 3, 'nlist', nItem)}<p class="more"><a class="btn btn-line" href="/news">お知らせの一覧へ</a></p></section>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: strip(p.title), datePublished: p.date, author: { '@type': 'Organization', name: '江原予備校' }, publisher: { '@id': SITE + '/#org' }, mainEntityOfPage: SITE + p.url }];
  out(p.url, page({ url: p.url, title, description: N_DESC, body, crumbs: [['/news', 'お知らせ'], [p.url, strip(p.title)]], jsonld: ld, ogType: 'article' }));
  sitemap.push(p.url);
}

// 404
{
  const frag = rewrite(fs.readFileSync(path.join(ROOT, 'content/pages/404.html'), 'utf8')).replace('<p>トップへ戻る</p>', '<p><a class="btn" href="/">トップへ戻る</a></p>');
  fs.writeFileSync(path.join(DIST, '404.html'), page({ url: '/404', title: `ページが見つかりません | ${SUFFIX}`, description: DEFAULT_DESC, body: `<div class="page page-404">${frag}</div>`, noindex: true }));
}

// 静的ファイル
fs.cpSync(path.join(ROOT, 'assets'), path.join(DIST, 'assets'), { recursive: true });
for (const f of ['favicon.svg']) if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
const today = new Date().toISOString().slice(0, 10);
const lastmod = Object.fromEntries([...goukaku, ...news].map((p) => [p.url, p.date]));
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((u) => `<url><loc>${SITE}${u === '/' ? '/' : u}</loc><lastmod>${lastmod[u] || today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(DIST, '_redirects'), ['/online https://online.kogenyobikou.jp/ 301', '/online/ https://online.kogenyobikou.jp/ 301', '/tsushin /tsushinsei 301'].join('\n') + '\n');
// 試験公開（*.pages.dev）では検索エンジンに載せない。本番ドメインには影響しません。
fs.writeFileSync(path.join(DIST, '_headers'), `https://:project.pages.dev/*\n  X-Robots-Tag: noindex\nhttps://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex\n/assets/*\n  Cache-Control: public, max-age=604800\n`);
console.log(`pages ${Object.keys(pages).length} + goukaku ${goukaku.length} + news ${news.length}; sitemap ${sitemap.length} URLs`);
