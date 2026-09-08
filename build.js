"use strict";
// 法事・回忌早見表 静的サイトジェネレータ
// 生成物: docs/ 以下に index.html + 没年別ページ(27) + ガイド3本 + sitemap.xml + 404.html
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const { KIBINICHI, NENKI, calcKibinichi, calcNenki } = require("./lib/houji");
const { OSONAE_GOODS } = require("./lib/affiliates");

const BASE = "https://claudetarouggl-coder.github.io/houji-hayami/";
// 姉妹サイト相互リンク（自サイトは除外）
const RELATED_SITES = [
  ["https://claudetarouggl-coder.github.io/kyou-no-taiyo/", "きょうの太陽"],
  ["https://claudetarouggl-coder.github.io/hinode-calendar/", "日の出・日の入りカレンダー"],
  ["https://claudetarouggl-coder.github.io/furusato-keisan/", "ふるさと納税 上限額計算"],
  ["https://claudetarouggl-coder.github.io/nenrei-hayami/", "年齢早見表"],
  ["https://claudetarouggl-coder.github.io/rokuyo-calendar/", "六曜カレンダー"],
  ["https://claudetarouggl-coder.github.io/tester-match/", "テスターマッチ"],
  ["https://claudetarouggl-coder.github.io/houji-hayami/", "法事・回忌早見表"],
  ["https://claudetarouggl-coder.github.io/pet-nenrei/", "犬・猫の年齢換算"],
  ["https://claudetarouggl-coder.github.io/nemuri-keisan/", "睡眠サイクル計算"],
];
const RELATED_NAV = `<p class="related">姉妹サイト: ${RELATED_SITES.filter(([u]) => u !== BASE)
  .map(([u, n]) => `<a href="${u}" rel="noopener">${n}</a>`).join("・")}</p>`;
const GA_ID = "G-663BN1NYLJ";
const OUT = path.join(__dirname, "docs");

const jstNow = new Date(Date.now() + 540 * 60000);
const THIS_YEAR = jstNow.getUTCFullYear();
const TODAY_STR = `${THIS_YEAR}-${String(jstNow.getUTCMonth() + 1).padStart(2, "0")}-${String(jstNow.getUTCDate()).padStart(2, "0")}`;

// 没年別ページの対象年（仕様書指定の固定範囲: 2000〜2026年、27枚）
const YEARS = [];
for (let y = 2000; y <= 2026; y++) YEARS.push(y);

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const emittedUrls = [];
const linkTargets = new Set();
const canonical = p => BASE + p;
function rel(depth, target) {
  linkTargets.add(target);
  return target ? "../".repeat(depth) + target : (depth ? "../".repeat(depth) : "./");
}

const CSS = `
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:"Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,sans-serif;color:#332f3d;background:#f7f5f2;line-height:1.7}
main{max-width:860px;margin:0 auto;padding:1rem}
header.site{background:linear-gradient(135deg,#3c3350,#6b5a8f);padding:1.2rem 1rem .9rem;text-align:center}
header.site a{color:#fff;text-decoration:none;font-weight:bold;font-size:1.05rem}
h1{font-size:1.35rem;margin:.8rem 0 .3rem}
h2{font-size:1.1rem;margin:1.6rem 0 .5rem;border-left:4px solid #6b5a8f;padding-left:.5rem}
h3{font-size:.98rem;margin:1rem 0 .3rem}
nav.bc{font-size:.8rem;color:#7d7689;margin:.5rem 0}
nav.bc a{color:#5b4a7a}
.cards,.feature,.faq,.note{background:#fff;border:1px solid #e6e1d8;border-radius:10px;padding:1rem;margin:.8rem 0}
.calc input[type=date]{font-size:1.1rem;padding:.5rem;border:1px solid #cfc7dd;border-radius:8px;width:100%;max-width:260px;margin-top:.5rem}
.tbl{overflow-x:auto;background:#fff;border:1px solid #e6e1d8;border-radius:10px;margin:.8rem 0}
table{border-collapse:collapse;width:100%;font-size:.9rem}
th,td{padding:.5rem .6rem;text-align:left;border-bottom:1px solid #f0ece2}
th{background:#efe9f5;font-weight:600}
tr.hl{background:#f2edfa}
tr.hl td:first-child{font-weight:bold;color:#5b4a7a}
.faq dt{font-weight:600;margin-top:.6rem}.faq dd{margin-left:0;color:#5c5548}
.links{display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0}
.links a{background:#fff;border:1px solid #e6e1d8;border-radius:999px;padding:.3rem .8rem;font-size:.85rem;text-decoration:none;color:#5b4a7a}
a{color:#5b4a7a}
.goods li{margin:.35rem 0 .35rem 1.2em}
.yearlist{display:flex;flex-wrap:wrap;gap:.4rem;margin:.6rem 0}
.yearlist a{background:#fff;border:1px solid #e6e1d8;border-radius:8px;padding:.35rem .7rem;font-size:.85rem;text-decoration:none;color:#332f3d;min-width:4.5em;text-align:center}
footer{margin:2rem 0 1rem;color:#7d7689;font-size:.75rem;text-align:center;line-height:1.9}
.note{font-size:.88rem;color:#5c5548}
`.trim();

function shell({ path: pagePath, depth, title, desc, h1, breadcrumbs, body, extraHead = "", extraScript = "" }) {
  const canon = canonical(pagePath);
  emittedUrls.push(canon);
  const gtag = GA_ID ? `
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');</script>` : "";
  const bcJson = breadcrumbs.length ? `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: breadcrumbs.map((b, i) => ({
      "@type": "ListItem", position: i + 1, name: b.name, item: canonical(b.path),
    })),
  })}</script>` : "";
  const bcNav = breadcrumbs.length > 1 ? `<nav class="bc">${breadcrumbs.map((b, i) =>
    i === breadcrumbs.length - 1 ? esc(b.name) : `<a href="${rel(depth, b.path)}">${esc(b.name)}</a>`).join(" › ")}</nav>` : "";
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="法事・回忌早見表">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canon}">
<meta name="twitter:card" content="summary">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🙏</text></svg>">${gtag}
${bcJson}${extraHead}
<style>${CSS}</style>
</head>
<body>
<header class="site"><a href="${rel(depth, "")}">法事・回忌早見表</a></header>
<main>
${bcNav}
<h1>${esc(h1)}</h1>
${body}
<footer>
法要の数え方・呼び方・マナーは地域・宗派により異なります。正確には菩提寺・葬儀社にご確認ください。
${RELATED_NAV}
</footer>
</main>
${extraScript}
</body>
</html>`;
}

function writePage(relPath, html) {
  const file = path.join(OUT, relPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

const guideLinks = depth => `<h2>あわせて読む</h2><div class="links">
<a href="${rel(depth, "guide/shijukunichi/")}">四十九日の数え方・やること</a>
<a href="${rel(depth, "guide/kaiki/")}">回忌の数え方・年忌一覧表</a>
<a href="${rel(depth, "guide/osonae/")}">法事のお供え・香典マナー</a>
<a href="${rel(depth, "")}">命日から法要日を計算する</a></div>`;

function affiliateBlock(items, headline) {
  const html = items.map(g =>
    `<li><a href="${esc(g.url)}" rel="sponsored noopener" target="_blank">${esc(g.label)}</a> — ${esc(g.note)}</li>`).join("\n");
  return `<section class="note goods"><h2>${esc(headline)}<small>（広告を含みます）</small></h2><ul>${html}</ul></section>`;
}

// ---- クライアント計算機用スクリプト（lib/houji.jsの<shared>ブロックをそのまま埋め込み、ロジックを一本化） ----
const houjiSrc = fs.readFileSync(path.join(__dirname, "lib", "houji.js"), "utf8");
const sharedMatch = houjiSrc.match(/\/\/ <shared>\n([\s\S]*?)\/\/ <\/shared>/);
if (!sharedMatch) throw new Error("lib/houji.js: <shared>...</shared> マーカーが見つかりません");
const SHARED_JS = sharedMatch[1];

const calcScript = `<script>
${SHARED_JS}
var WDAYS=["日","月","火","水","木","金","土"];
function wdayOfYmd(s){var p=s.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2])).getUTCDay();}
function fmtDisp(s){var p=s.split("-").map(Number);return p[0]+"年"+p[1]+"月"+p[2]+"日("+WDAYS[wdayOfYmd(s)]+")";}
function renderCalc(){
  var v=document.getElementById("meibi").value;
  var out=document.getElementById("result");
  if(!v){out.innerHTML="";return;}
  var kibi=calcKibinichi(v), nenki=calcNenki(v);
  var rows=kibi.map(function(k){return "<tr><td>"+k.label+"</td><td>"+fmtDisp(k.date)+"</td></tr>";}).join("")
    + nenki.map(function(n){return "<tr><td>"+n.label+"（満"+n.years+"年）</td><td>"+fmtDisp(n.date)+"</td></tr>";}).join("");
  out.innerHTML='<div class="tbl"><table><thead><tr><th>法要</th><th>日付</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}
document.getElementById("meibi").addEventListener("input",renderCalc);
</script>`;

// ---- 没年別ページ ----
function kaikiThisOrNext(deathYear) {
  const hit = NENKI.find(n => deathYear + n.years === THIS_YEAR);
  if (hit) return { type: "this", n: hit, year: THIS_YEAR };
  const next = NENKI.filter(n => deathYear + n.years > THIS_YEAR).sort((a, b) => a.years - b.years)[0];
  if (next) return { type: "next", n: next, year: deathYear + next.years };
  return null;
}

function buildYearPage(y) {
  const info = kaikiThisOrNext(y);
  const titleSuffix = info
    ? (info.type === "this" ? `｜${THIS_YEAR}年は${info.n.label}` : `｜次は${info.year}年に${info.n.label}`)
    : "";

  const rows = NENKI.map(n => {
    const targetYear = y + n.years;
    const cls = targetYear === THIS_YEAR ? "hl" : "";
    const badge = targetYear === THIS_YEAR ? "（今年）" : targetYear === THIS_YEAR + 1 ? "（来年）" : "";
    return `<tr class="${cls}"><td>${esc(n.label)}</td><td>満${n.years}年</td><td>${targetYear}年${badge}</td></tr>`;
  }).join("\n");

  const introInfo = info
    ? (info.type === "this"
      ? `${THIS_YEAR}年（今年）は<strong>${info.n.label}</strong>にあたります。`
      : `直近では${info.year}年に<strong>${info.n.label}</strong>を迎えます。`)
    : "";

  const body = `
<section class="feature"><p>${y}年に亡くなられた方の年忌法要は下表の通りです。年忌は「命日を1回目の忌日」として数え、一周忌は満1年後、三回忌は満2年後というように「回忌数マイナス1年後」に営むのが一般的とされています。${introInfo}なぜこの数え方になるのかは<a href="${rel(1, "guide/kaiki/")}">回忌の数え方・年忌一覧表</a>で解説しています。</p></section>
<div class="tbl"><table><thead><tr><th>年忌</th><th>経過年数</th><th>該当年</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">実際の法要日は、命日の月日から祥月命日（しょうつきめいにち）として決まります。正確な日付は<a href="${rel(1, "")}">トップページの計算機</a>に命日を入力すると自動計算できます。また、実務では祥月命日そのものではなく、命日より前の直近の土日に法要を営むことが多いとされています。</p>
${affiliateBlock(OSONAE_GOODS, "法要のお供え・香典に")}
<section class="faq"><h2>よくある質問</h2><dl>
<dt>${y}年に亡くなった方の一周忌はいつですか？</dt><dd>${y + 1}年の祥月命日（命日と同じ月日）です。</dd>
<dt>${y}年に亡くなった方の四十九日・百箇日はいつですか？</dt><dd>命日の月日が必要な忌日法要（初七日・四十九日・百箇日）は年だけでは計算できません。<a href="${rel(1, "")}">トップページの計算機</a>に命日を入力してご確認ください。</dd>
<dt>${THIS_YEAR}年は${y}年没の方にとって何回忌ですか？</dt><dd>${info ? (info.type === "this" ? `${info.n.label}にあたります。` : `${info.year}年の${info.n.label}が直近の年忌です。`) : "対象の年忌はありません。"}</dd>
</dl></section>`;

  const idx = YEARS.indexOf(y);
  const prev = idx > 0 ? `<a href="${rel(1, `y${YEARS[idx - 1]}/`)}">← ${YEARS[idx - 1]}年没</a>` : "<span></span>";
  const next = idx < YEARS.length - 1 ? `<a href="${rel(1, `y${YEARS[idx + 1]}/`)}">${YEARS[idx + 1]}年没 →</a>` : "<span></span>";

  writePage(`y${y}/index.html`, shell({
    path: `y${y}/`, depth: 1,
    title: `【${y}年没】回忌早見表${titleSuffix}`,
    desc: `${y}年に亡くなられた方の年忌法要（一周忌・三回忌・七回忌〜五十回忌）が西暦何年にあたるかの一覧表。${introInfo}忌日法要（四十九日など）の正確な日付は命日入力で自動計算できます。`,
    h1: `${y}年に亡くなった方の法事はいつ？`,
    breadcrumbs: [{ name: "法事・回忌早見表", path: "" }, { name: `${y}年没`, path: `y${y}/` }],
    body: body + `<div style="display:flex;justify-content:space-between;margin:1rem 0">${prev}${next}</div>` + guideLinks(1),
  }));
}

// ---- ガイド: 四十九日の数え方・やること ----
function buildGuideShijukunichi() {
  const kibiRows = KIBINICHI.map(k => `<tr><td>${esc(k.label)}</td><td>命日から${k.days}日目</td></tr>`).join("\n");
  const body = `
<section class="feature"><p>四十九日は、亡くなった日（命日）を1日目として数えた49日目に営むのが全国的に一般的とされています。命日に48日を足した日、と覚えても同じです。</p></section>
<h2>忌日法要（きにちほうよう）の一覧</h2>
<div class="tbl"><table><thead><tr><th>法要</th><th>数え方</th></tr></thead><tbody>${kibiRows}</tbody></table></div>
<p>正確な日付は命日の月日が分かればすぐに計算できます。<a href="${rel(1, "")}">トップページの計算機</a>に命日を入力してください。</p>
<h2>地域による数え方の違い</h2>
<p>関西の一部地域では、命日の前日を1日目として数える「お逮夜（たいや）」の慣習があるとされ、全国的な数え方より1日早く四十九日を迎える場合があります。菩提寺やお住まいの地域の慣習によって異なるため、迷った場合は葬儀社や菩提寺に確認するのが確実です。</p>
<h2>四十九日までにやること</h2>
<ul style="margin-left:1.2em">
<li><strong>法要の日取り決め</strong> — 祥月命日そのものではなく、命日より前の直近の土日に営むことが多いとされています。参列者の都合を考えると早めの調整が安心です。</li>
<li><strong>会場・僧侶の手配</strong> — 自宅・寺院・葬祭会館などから選び、菩提寺があれば早めに読経を依頼します。</li>
<li><strong>本位牌の準備</strong> — 四十九日までは白木の仮位牌を使い、法要にあわせて本位牌（漆塗りなど）に切り替えるのが一般的とされています。</li>
<li><strong>納骨</strong> — 四十九日にあわせて納骨式を行う家庭が多いとされていますが、必須ではありません。</li>
<li><strong>香典返し・引き出物の手配</strong> — 四十九日を「忌明け」として、香典返しをこのタイミングで行う地域が多いとされています。</li>
</ul>
<h2>四十九日とは何をする日か</h2>
<p>仏教では、亡くなってから49日間は「中陰（ちゅういん）」と呼ばれ、7日ごとに生前の行いが審判されるとされています。49日目の審判（結審）にあたる日が四十九日で、遺族が故人の成仏を願って営む法要とされています。浄土真宗など、教義によって考え方が異なる宗派もあります。</p>
<section class="faq"><h2>よくある質問</h2><dl>
<dt>四十九日はどうやって数えますか？</dt><dd>命日を1日目として数えた49日目です。地域によっては命日の前日を1日目とする場合もあります。</dd>
<dt>初七日はいつですか？</dt><dd>命日を1日目として数えた7日目です。近年は葬儀・告別式当日にあわせて行う「繰り上げ初七日」も多いとされています。</dd>
<dt>四十九日が過ぎるまで避けたほうがよいことはありますか？</dt><dd>お祝い事への出席や神社の参拝は控えたほうがよいとされる慣習がありますが、考え方は地域や家庭により異なります。</dd>
</dl></section>
${guideLinks(1)}`;

  writePage("guide/shijukunichi/index.html", shell({
    path: "guide/shijukunichi/", depth: 1,
    title: "四十九日はいつ？数え方とやること一覧｜法事・回忌早見表",
    desc: "四十九日は命日を1日目として数えた49日目に営むのが一般的です。地域による数え方の違い（お逮夜）、四十九日までにやること（日取り・本位牌・納骨・香典返し）をわかりやすく解説します。",
    h1: "四十九日の数え方・やること",
    breadcrumbs: [{ name: "法事・回忌早見表", path: "" }, { name: "四十九日の数え方", path: "guide/shijukunichi/" }],
    body,
  }));
}

// ---- ガイド: 回忌の数え方・一覧表 ----
function buildGuideKaiki() {
  const rows = NENKI.map(n => `<tr><td>${esc(n.label)}</td><td>満${n.years}年後</td><td>命日から${n.kaiki}回目の忌日</td></tr>`).join("\n");
  const body = `
<section class="feature"><p>年忌法要は「一周忌」を除いて、回忌数と経過年数が一致しません。三回忌は満2年後、七回忌は満6年後というように、<strong>回忌数から1年引いた年数</strong>が経過した年に営みます。</p></section>
<h2>なぜ三回忌は「2年後」なのか</h2>
<p>年忌は、亡くなった日（命日）そのものを「1回目の忌日」として数えます。そこから満1年後の命日が「2回目の忌日」＝一周忌、満2年後の命日が「3回目の忌日」＝三回忌にあたります。回忌の数字は「経過年数」ではなく「命日を含めて数えた忌日の回数（数え）」を表しているため、数字と経過年数に1年のずれが生じます。</p>
<h2>年忌法要の一覧表</h2>
<div class="tbl"><table><thead><tr><th>年忌</th><th>経過年数</th><th>数え方</th></tr></thead><tbody>${rows}</tbody></table></div>
<p>没年から各年忌の該当年を確認したい場合は、<a href="${rel(1, "")}">没年別早見表</a>から生まれ年ならぬ「没年」を選ぶと一覧で確認できます。</p>
<h2>弔い上げ（年忌の締めくくり）</h2>
<p>年忌法要は五十回忌まで続けるのが本来の形とされていますが、実際には三十三回忌（満32年）を最後の年忌とし、それ以降は個別の法要を行わない「弔い上げ」とする家庭・宗派が多いとされています。地域や宗派によっては五十回忌を弔い上げの区切りとする場合もあります。</p>
<h2>法要の日取りの決め方</h2>
<p>年忌法要は祥月命日（しょうつきめいにち、命日と同じ月日）に営むのが本来の形ですが、平日にあたることも多いため、実務では命日より前の直近の土日に前倒しして営む家庭が多いとされています。命日を過ぎてから法要を行うのは望ましくないとされる考え方があるため、後ろ倒しではなく前倒しで日取りを決めるのが一般的です。</p>
<p>なお、葬儀（通夜・告別式）の日取りでは、古くから六曜の「友引」の日を避ける慣習があるとされています。年忌法要そのものに六曜の影響は薄いとされていますが、日取りに六曜を気にする方は<a href="https://claudetarouggl-coder.github.io/rokuyo-calendar/guide/tomobiki/" target="_blank" rel="noopener">友引に葬式を避けるのはなぜ？</a>もあわせてご覧ください。</p>
<section class="faq"><h2>よくある質問</h2><dl>
<dt>一周忌だけ「一回忌」と呼ばないのはなぜですか？</dt><dd>命日そのものを1回目の忌日として扱うため、満1年後は「2回目の忌日」となり、これを「一周忌」と呼びます。「一回忌」という言葉自体は使いません。</dd>
<dt>七回忌はなぜ満6年後なのですか？</dt><dd>命日を1回目、1年後を2回目…と数えていくと、満6年後が7回目の忌日にあたるためです。三回忌以降は同じ数え方が続きます。</dd>
<dt>年忌法要はどこまで続ければよいですか？</dt><dd>決まりはありませんが、三十三回忌または五十回忌を「弔い上げ」として区切りにする家庭が多いとされています。菩提寺の考え方にあわせるのが確実です。</dd>
</dl></section>
${guideLinks(1)}`;

  writePage("guide/kaiki/index.html", shell({
    path: "guide/kaiki/", depth: 1,
    title: "回忌の数え方・年忌法要一覧表｜三回忌はなぜ2年後？",
    desc: "一周忌・三回忌・七回忌〜五十回忌までの年忌法要一覧表と、回忌の数え方（なぜ三回忌は満2年後なのか）を解説。弔い上げの目安や法要の日取りの決め方もまとめました。",
    h1: "回忌の数え方・年忌法要一覧表",
    breadcrumbs: [{ name: "法事・回忌早見表", path: "" }, { name: "回忌の数え方", path: "guide/kaiki/" }],
    body,
  }));
}

// ---- ガイド: お供え・香典マナー ----
function buildGuideOsonae() {
  const body = `
<section class="feature"><p>法事に参列する際のお供え・香典の基本的なマナーをまとめました。宗派・地域による違いが特に大きい分野のため、迷った場合は施主や菩提寺に確認するのが確実とされています。</p></section>
<h2>香典の表書き</h2>
<p>香典の表書きは、四十九日（忌明け）より前は「御霊前」、四十九日以降は「御仏前」を使うのが一般的とされています。ただし浄土真宗では、亡くなった直後から「御仏前」を使うという考え方もあり、宗派によって異なります。迷う場合は「御香典」「御香資」など宗派を問わない表書きを選ぶ方法もあります。</p>
<h2>香典の金額相場</h2>
<p>年忌法要の香典は、故人との関係や会食の有無によって変わりますが、一周忌・三回忌では1万円〜3万円程度が目安とされることが多いです。会食（お斎）に参加する場合は、その分を上乗せする考え方もあります。地域差が大きいため、あくまで目安として捉えてください。</p>
<h2>お供え物のマナー</h2>
<ul style="margin-left:1.2em">
<li><strong>金額の目安</strong> — 香典とは別にお供え物を持参する場合、5千円〜1万円程度が目安とされています。</li>
<li><strong>避けたほうがよいとされるもの</strong> — 香りの強い花、とげのある花（バラなど）、肉・魚などの生もの、日持ちしない生菓子は避けられることが多いとされています。</li>
<li><strong>のし（掛け紙）</strong> — 表書きは「御供」、水引は白黒または双銀の結び切りを使うのが一般的とされています。</li>
</ul>
${affiliateBlock(OSONAE_GOODS, "法要のお供え・香典に選ばれることが多いアイテム")}
<h2>服装の目安</h2>
<p>一周忌までは喪服（準喪服）、三回忌以降は施主・遺族以外は平服（略喪服）でよいとされることが多いですが、案内状に「平服でお越しください」とあっても、カジュアルすぎる服装は避けるのが無難とされています。</p>
<section class="faq"><h2>よくある質問</h2><dl>
<dt>香典とお供え物は両方必要ですか？</dt><dd>どちらか一方で構わないとされることが多いですが、地域や家庭の慣習によって両方用意する場合もあります。</dd>
<dt>お供えの花はどこで手配すればよいですか？</dt><dd>法要当日に会場へ直接届けてもらえる生花店やネット注文が便利です。早めの注文で日程に間に合わせましょう。</dd>
<dt>「御霊前」と「御仏前」はどちらを使えばよいですか？</dt><dd>四十九日より前は「御霊前」、四十九日以降は「御仏前」が目安ですが、宗派によって異なるため迷う場合は「御香典」を使う方法もあります。</dd>
</dl></section>
${guideLinks(1)}`;

  writePage("guide/osonae/index.html", shell({
    path: "guide/osonae/", depth: 1,
    title: "法事のお供え・香典マナー｜表書き・金額相場・服装",
    desc: "法事に参列する際の香典の表書き（御霊前・御仏前の使い分け）、金額相場、お供え物で避けたほうがよいもの、服装の目安までまとめました。",
    h1: "法事のお供え・香典マナー",
    breadcrumbs: [{ name: "法事・回忌早見表", path: "" }, { name: "お供え・香典マナー", path: "guide/osonae/" }],
    body,
  }));
}

// ---- トップページ ----
function buildHome() {
  const yearlist = [...YEARS].reverse().map(y => `<a href="${rel(0, `y${y}/`)}">${y}年</a>`).join("\n");

  const body = `
<section class="feature calc">
<p>命日を入力すると、初七日・四十九日・百箇日と、一周忌〜五十回忌までの法要日を自動計算します。</p>
<input type="date" id="meibi" aria-label="命日">
<div id="result"></div>
</section>
<h2>没年別 回忌早見表</h2>
<p>命日の月日が分からない場合や、亡くなった年から大まかな年忌を確認したい場合は、以下の没年別ページをご覧ください。</p>
<div class="yearlist">${yearlist}</div>
${guideLinks(0)}
<section class="faq"><h2>よくある質問</h2><dl>
<dt>四十九日はどう数えますか？</dt><dd>命日を1日目として数えた49日目です。詳しくは<a href="${rel(0, "guide/shijukunichi/")}">四十九日の数え方・やること</a>をご覧ください。</dd>
<dt>三回忌はなぜ2年後に行うのですか？</dt><dd>命日を1回目の忌日として数えるためです。詳しくは<a href="${rel(0, "guide/kaiki/")}">回忌の数え方・年忌一覧表</a>で解説しています。</dd>
<dt>法事の日取りは命日そのものでないといけませんか？</dt><dd>実務では、命日より前の直近の土日に前倒しして営む家庭が多いとされています。詳しい考え方は地域・宗派により異なるため、菩提寺・葬儀社にご確認ください。</dd>
</dl></section>`;

  const websiteJson = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org", "@type": "WebSite",
    name: "法事・回忌早見表", url: BASE,
  })}</script>`;

  writePage("index.html", shell({
    path: "", depth: 0,
    title: "法事・回忌早見表｜四十九日・一周忌・三回忌はいつ？計算ツールつき",
    desc: "命日を入力するだけで、初七日・四十九日・百箇日・一周忌〜五十回忌までの法要日を自動計算。没年別の回忌早見表と、四十九日・回忌の数え方ガイドも掲載しています。",
    h1: "法事・回忌早見表",
    breadcrumbs: [],
    body,
    extraHead: websiteJson,
    extraScript: calcScript,
  }));
}

function build404() {
  writePage("404.html", `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"><title>ページが見つかりません</title><style>${CSS}</style></head>
<body><main style="text-align:center;padding-top:3rem"><h1>ページが見つかりません</h1><p><a href="${BASE}">法事・回忌早見表 トップへ</a></p></main></body></html>`);
}
function buildSitemap() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${emittedUrls.map(u => `  <url><loc>${u}</loc><lastmod>${TODAY_STR}</lastmod></url>`).join("\n")}
</urlset>
`;
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), xml);
  // IndexNow キーファイル（公開前提のキー。keyLocation はサイトのサブパス配下である必要がある）
  fs.writeFileSync(path.join(OUT, "f4d36824ae452bf2bac90928b2b506e8.txt"), "f4d36824ae452bf2bac90928b2b506e8");
}

// ---- クライアント計算機スクリプトのスタブDOム検証 ----
// build.htmlに埋め込む SHARED_JS の文字列そのものをvmで実行し、実例と照合する
function verifyCalculatorScript() {
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(SHARED_JS, sandbox);
  const cases = [
    ["2026-01-10", "shijukunichi", "2026-02-27"],
    ["2026-01-10", "isshuki", "2027-01-10"],
    ["2026-01-10", "sankaiki", "2028-01-10"],
    ["2026-03-04", "shijukunichi", "2026-04-21"],
    ["2026-01-01", "hyakkanichi", "2026-04-10"],
  ];
  for (const [ymd, key, expected] of cases) {
    sandbox.__ymd = ymd;
    const all = [...vm.runInContext("calcKibinichi(__ymd)", sandbox), ...vm.runInContext("calcNenki(__ymd)", sandbox)];
    const got = all.find(x => x.key === key);
    assert.ok(got, `missing ${key} for ${ymd}`);
    assert.strictEqual(got.date, expected, `${ymd} / ${key}`);
  }
  console.log(`OK: calculator script verified in stub VM (${cases.length} cases)`);
}

// ---- 実行 ----
fs.rmSync(OUT, { recursive: true, force: true });
YEARS.forEach(buildYearPage);
buildGuideShijukunichi();
buildGuideKaiki();
buildGuideOsonae();
buildHome();
build404();
buildSitemap();
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");

// 整合性チェック
for (const t of linkTargets) {
  const f = path.join(OUT, t, "index.html");
  if (!fs.existsSync(f)) throw new Error(`BROKEN LINK TARGET: ${t}`);
}
const expected = 1 + YEARS.length + 3; // home + 没年別27 + ガイド3
if (emittedUrls.length !== expected) throw new Error(`page count ${emittedUrls.length} != ${expected}`);
if (!emittedUrls.every(u => u.startsWith(BASE))) throw new Error("URL outside BASE");
verifyCalculatorScript();
console.log(`OK: ${emittedUrls.length} pages + 404 + sitemap generated for ${TODAY_STR}`);
