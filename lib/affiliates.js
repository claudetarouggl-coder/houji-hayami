"use strict";
// 楽天アフィリエイト（専用楽天アカウント）。検索リンクはID固定・pc=差し替えで構築（site5/site6と同じ値を使用、curl 302検証済み）
const LINK_ID = "56939e6e.b614e71e.56939e6f.e56659e4";
const UT = "eyJwYWdlIjoidXJsIiwidHlwZSI6InRleHQiLCJjb2wiOjF9";
const searchLink = keyword =>
  `https://hb.afl.rakuten.co.jp/hgc/${LINK_ID}/?pc=${encodeURIComponent(`https://search.rakuten.co.jp/search/mall/${keyword}/`)}&link_type=text&ut=${UT}`;

// 法事のお供え・香典に関連した定番アイテム
const OSONAE_GOODS = [
  { label: "お供え花（フラワーアレンジメント）", keyword: "お供え花 アレンジメント", note: "法要当日に間に合うよう早めの注文が安心です" },
  { label: "進物線香", keyword: "進物線香", note: "香りの強いものは避け、上品な香りのものが選ばれることが多いお供え物です" },
  { label: "香典袋（不祝儀袋）", keyword: "香典袋", note: "四十九日以降は「御仏前」の表書きを使うのが一般的です" },
].map(g => ({ ...g, url: searchLink(g.keyword) }));

module.exports = { OSONAE_GOODS, searchLink };
