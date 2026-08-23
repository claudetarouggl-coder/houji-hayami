"use strict";
// 法事・回忌の日付計算。
// 出典（複数の葬儀社・寺院系サイトで裏取り済み）:
//   四十九日=命日を1日目として数えた49日目（小さなお葬式 osohshiki.jp/column/article/539, はせがわ hasegawa.jp）
//     ※関西の一部では命日の前日を1日目とする「お逮夜」の慣習があり1日早くなる場合がある（本サイトは全国的な数え方を採用）
//   百箇日=命日を1日目として数えた100日目（よりそう yoriso.com/sogi/article/hoji-kazoekata）
//   年忌=命日を1回目の忌日として数え、一周忌=満1年、三回忌=満2年…と「回忌数-1年後」に営む
//     （葬儀屋さん sougiyasan.jp/faq/knowledge/2152、いい葬儀 e-sogi.com/guide/15277）
//   七回忌〜五十回忌の年数一覧（安心できる葬儀ガイド sogi.ne.jp/hyo/kaiki-hoyo.html 等で複数照合）
// これらの関数は build.js（Node）とトップページの計算機（ブラウザ）の両方から使われる。
// ブラウザ側は下記 <shared> 〜 </shared> のソースをそのまま <script> に埋め込むため、
// Node/ブラウザ双方で動く素朴な構文（Date・組み込みメソッドのみ）で書くこと。
// <shared>
function pad2(n) { return String(n).padStart(2, "0"); }
function parseYmd(s) {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}
function toUTCDate(y, m, d) { return new Date(Date.UTC(y, m - 1, d)); }
function fmtYmd(dt) { return dt.getUTCFullYear() + "-" + pad2(dt.getUTCMonth() + 1) + "-" + pad2(dt.getUTCDate()); }
function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

// 命日を1日目として数えたN日目（命日 + (N-1)日）
function addDaysCounted(dt, n) {
  const r = new Date(dt.getTime());
  r.setUTCDate(r.getUTCDate() + (n - 1));
  return r;
}

// 満N年後の祥月命日。命日が2/29でN年後がうるう年でない場合は2/28に補正する
function addYearsSameDate(dt, years) {
  const y = dt.getUTCFullYear() + years, m = dt.getUTCMonth(), d = dt.getUTCDate();
  if (m === 1 && d === 29 && !isLeap(y)) return toUTCDate(y, 3, 0); // 2月末日 = 3月0日
  return new Date(Date.UTC(y, m, d));
}

// 忌日法要（命日を1日目として数える）
const KIBINICHI = [
  { key: "shonanoka", label: "初七日", days: 7 },
  { key: "shijukunichi", label: "四十九日", days: 49 },
  { key: "hyakkanichi", label: "百箇日", days: 100 },
];
// 年忌法要（回忌数 = 満years年 + 1）
const NENKI = [
  { key: "isshuki", label: "一周忌", kaiki: 2, years: 1 },
  { key: "sankaiki", label: "三回忌", kaiki: 3, years: 2 },
  { key: "nanakaiki", label: "七回忌", kaiki: 7, years: 6 },
  { key: "jusankaiki", label: "十三回忌", kaiki: 13, years: 12 },
  { key: "jushichikaiki", label: "十七回忌", kaiki: 17, years: 16 },
  { key: "nijusankaiki", label: "二十三回忌", kaiki: 23, years: 22 },
  { key: "nijushichikaiki", label: "二十七回忌", kaiki: 27, years: 26 },
  { key: "sanjusankaiki", label: "三十三回忌", kaiki: 33, years: 32 },
  { key: "gojukkaiki", label: "五十回忌", kaiki: 50, years: 49 },
];

function calcKibinichi(deathYmd) {
  const { y, m, d } = parseYmd(deathYmd);
  const base = toUTCDate(y, m, d);
  return KIBINICHI.map(k => Object.assign({}, k, { date: fmtYmd(addDaysCounted(base, k.days)) }));
}
function calcNenki(deathYmd) {
  const { y, m, d } = parseYmd(deathYmd);
  const base = toUTCDate(y, m, d);
  return NENKI.map(n => Object.assign({}, n, { date: fmtYmd(addYearsSameDate(base, n.years)) }));
}
// </shared>

module.exports = {
  KIBINICHI, NENKI, calcKibinichi, calcNenki,
  addDaysCounted, addYearsSameDate, isLeap, toUTCDate, fmtYmd, parseYmd,
};

// 自己検証
if (require.main === module) {
  const assert = require("assert");

  // 仕様書の例: 命日2026-01-10 → 四十九日=2026-02-27、一周忌=2027-01-10、三回忌=2028-01-10
  {
    const kibi = calcKibinichi("2026-01-10");
    assert.strictEqual(kibi.find(k => k.key === "shonanoka").date, "2026-01-16");
    assert.strictEqual(kibi.find(k => k.key === "shijukunichi").date, "2026-02-27");
    assert.strictEqual(kibi.find(k => k.key === "hyakkanichi").date, "2026-04-19");
    const nenki = calcNenki("2026-01-10");
    assert.strictEqual(nenki.find(n => n.key === "isshuki").date, "2027-01-10");
    assert.strictEqual(nenki.find(n => n.key === "sankaiki").date, "2028-01-10");
    assert.strictEqual(nenki.find(n => n.key === "nanakaiki").date, "2032-01-10");
    assert.strictEqual(nenki.find(n => n.key === "gojukkaiki").date, "2075-01-10");
  }

  // 裏取りソースの実例と照合1: 小さなお葬式の例「3月4日死亡→四十九日は4月21日」
  {
    const kibi = calcKibinichi("2026-03-04");
    assert.strictEqual(kibi.find(k => k.key === "shijukunichi").date, "2026-04-21");
  }
  // 裏取りソースと照合2: よりそうの例「1月1日死亡→百箇日は4月10日ごろ」
  {
    const kibi = calcKibinichi("2026-01-01");
    assert.strictEqual(kibi.find(k => k.key === "hyakkanichi").date, "2026-04-10");
  }

  // 境界: 月末命日（1月31日、命日を1日目として数えると49日目は3月20日になる＝2月は28日しかないため）
  {
    const kibi = calcKibinichi("2026-01-31");
    assert.strictEqual(kibi.find(k => k.key === "shijukunichi").date, "2026-03-20");
    assert.strictEqual(kibi.find(k => k.key === "hyakkanichi").date, "2026-05-10");
  }

  // 境界: うるう年またぎ（2024年はうるう年）。2023-12-20死亡の四十九日は2024年2月にかかる
  {
    const kibi = calcKibinichi("2023-12-20");
    assert.strictEqual(kibi.find(k => k.key === "shijukunichi").date, "2024-02-06");
  }

  // 境界: 命日が2/29（うるう年）で、回忌の年がうるう年でない場合は2/28に補正
  {
    const nenki = calcNenki("2024-02-29");
    assert.strictEqual(nenki.find(n => n.key === "isshuki").date, "2025-02-28"); // 2025年は平年
    assert.strictEqual(nenki.find(n => n.key === "sankaiki").date, "2026-02-28"); // 2026年も平年
  }
  // 境界: 命日が2/29で、回忌の年がうるう年ならそのまま2/29
  {
    const nenki = calcNenki("2020-02-29");
    // +7回忌(6年後)=2026年（平年）→2/28、+13回忌(12年後)=2032年（うるう年）→2/29
    assert.strictEqual(nenki.find(n => n.key === "nanakaiki").date, "2026-02-28");
    assert.strictEqual(nenki.find(n => n.key === "jusankaiki").date, "2032-02-29");
  }

  // 回忌数と経過年数の関係: 回忌数 = 経過年数 + 1（数えの考え方）
  for (const n of NENKI) assert.strictEqual(n.kaiki, n.years + 1);

  console.log("houji.js self-check OK");
}
