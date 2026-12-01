/*
 * 軟體貓戰隊｜留言內容檢查：禁止網址與髒話
 * 前端送出前先檢查，Apps Script 收到時會用同一套規則再檢查一次（apps-script/Code.gs）。
 * 修改字詞清單時，兩邊請一起改。
 */
(function (root) {
  'use strict';

  /* ---------- 網址 ---------- */
  // 常見頂級網域；只比對英文字母結尾，避免把「3.14」「v1.2」當成網址
  var TLD = 'com|net|org|edu|gov|tw|io|me|cc|co|info|xyz|top|ly|gl|app|dev|site|link|shop|biz|ai|tv|us|uk|jp|hk|cn|mo|sg|kr|tk|ml|ga|gg|to|so|pw|club|online|store|tech|news|blog|page|one|live|fun|vip|win|asia|click|lol|fyi|today|world|life|space|website|wiki|social';
  var URL_PATTERNS = [
    /h\s*t\s*t\s*p\s*s?\s*:\s*\/\s*\//i,                                        // http:// https://（含中間插空白）
    /\bwww\s*\./i,                                                              // www.
    new RegExp('[a-z0-9][a-z0-9-]*\\s*\\.\\s*(' + TLD + ')(?![a-z0-9])', 'i'),  // example.com、ocf . tw、email
    new RegExp('(點|dot|\\[\\.\\]|\\(\\.\\))\\s*(' + TLD + ')(?![a-z0-9])', 'i'), // example點com、example dot com
    /\b(bit\.ly|t\.co|reurl|lihi|tinyurl|goo\.gl|pse\.is|shorturl)\b/i           // 短網址
  ];

  /* ---------- 髒話 ---------- */
  // 比對前會先移除空白與標點，所以「白 癡」「f.u.c.k」也會被擋
  var WORDS = [
    // 中文（臺灣常見）
    '肏', '靠北', '靠杯', '靠腰', '靠夭', '哭爸', '哭夭',
    '機掰', '雞掰', '機歪', '雞歪', '機八', '雞八', '雞巴', '機巴',
    '他媽的', '她媽的', '你媽的', '妳媽的', '去你的',
    '尛', '北七', '白癡', '白痴', '智障', '腦殘', '低能兒', '弱智',
    '去死', '死全家', '王八蛋', '混蛋', '賤人', '賤貨', '婊', '人渣', '垃圾人',
    '屁眼', '屌你', '吃屎', '吃大便',
    // 注音簡寫
    'ㄍㄢˋ', 'ㄎㄅ', 'ㄐㄅ', 'ㄇㄉ'
  ];
  // 英文：以完整單字比對（fuck、fucking 會擋，scunthorpe 不會）
  var EN_WORDS = [
    'fuck', 'fck', 'phuck', 'shit', 'bitch', 'asshole', 'bastard', 'cunt', 'dickhead',
    'motherfucker', 'wtf', 'stfu', 'bullshit', 'retard', 'slut', 'whore'
  ];
  var EN_RE = new RegExp('\\b(' + EN_WORDS.join('|') + ')[a-z]*\\b', 'i');

  // 需要看前後文的字詞（比對移除標點後的文字）
  var CONTEXT_PATTERNS = [
    // 幹你／幹他……，但不擋「骨幹、樹幹、能幹、主幹」後面剛好接「你、他」
    /(?<![骨樹主能精才苦實硬蠻單軀枝根基肯巧強新老])幹(你|妳|您|他|她|拎|林|恁|伊|爆|死)/,
    // 操你／操他，但不擋「體操、做操、節操、情操」
    /(?<![體做早徒節情貞重])操(你|妳|他|她|拎)/,
    // 媽的，但不擋「媽媽的」
    /(?<!媽)媽的/,
    // 三小，但不擋「三小時、三小朋友、三小孩」
    /三小(?!時|朋友|孩|姐|姊|段|節|組|隊|題|項)/,
    // 廢物，但不擋「廢物利用、廢物回收」
    /廢物(?!利用|回收|處理|再利用)/,
    // 注音「ㄍㄢ」：後面沒有接其他注音時才算
    /ㄍㄢ(?![ㄅ-ㄩ])/
  ];

  // 單獨一個「幹」（例如「幹！」「幹 OCF」）也算髒話，但「幹部、能幹、樹幹、幹嘛」不算
  var CJK = '㐀-鿿';
  var LONE_GAN = new RegExp('(^|[^' + CJK + '])幹+(?=[^' + CJK + ']|$)');

  function nfkc(s) { s = String(s == null ? '' : s); return s.normalize ? s.normalize('NFKC') : s; }
  var STRIP = /[\s​-‏⁠﻿.\-_*·•、，,。!！?？~～'"`^|\\\/()（）\[\]【】「」『』:：;；+=#@$%&]/g;
  function squeeze(s) { return nfkc(s).toLowerCase().replace(STRIP, ''); }

  /**
   * 檢查一段文字。
   * 回傳 { ok: true } 或 { ok: false, reason: 'link' | 'word', match: '命中的片段' }
   */
  function check(text) {
    var t = nfkc(text);
    for (var i = 0; i < URL_PATTERNS.length; i++) {
      var m = t.match(URL_PATTERNS[i]);
      if (m) return { ok: false, reason: 'link', match: m[0].trim() };
    }
    if (LONE_GAN.test(t)) return { ok: false, reason: 'word', match: '幹' };
    var sq = squeeze(t);
    for (var k = 0; k < CONTEXT_PATTERNS.length; k++) {
      var c = sq.match(CONTEXT_PATTERNS[k]);
      if (c) return { ok: false, reason: 'word', match: c[0] };
    }
    // 把「f u c k」「f.u.c.k」這種拆開的單一字母接回來再比對英文
    var joined = t.toLowerCase().replace(/\b(?:[a-z][\s.\-_*]+){2,}[a-z]\b/g, function (x) { return x.replace(/[^a-z]/g, ''); });
    var e = joined.match(EN_RE);
    if (e) return { ok: false, reason: 'word', match: e[1] };
    for (var j = 0; j < WORDS.length; j++) {
      var w = squeeze(WORDS[j]);
      if (w && sq.indexOf(w) > -1) return { ok: false, reason: 'word', match: WORDS[j] };
    }
    return { ok: true };
  }

  var api = { check: check, WORDS: WORDS, EN_WORDS: EN_WORDS, URL_PATTERNS: URL_PATTERNS, CONTEXT_PATTERNS: CONTEXT_PATTERNS };
  root.CatModeration = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
