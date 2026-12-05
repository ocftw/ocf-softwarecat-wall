/**
 * 軟體貓戰隊｜OCF 支持留言板 — Google Apps Script 後端
 *
 * 公開網頁 → POST 到這個 Web App → 寫入 Google Sheets
 *   AUTO_APPROVE = true：直接 approved，馬上公開；看到垃圾留言時把 status 改成 rejected 就會撤下
 *   AUTO_APPROVE = false：先 pending，管理者把 status 改成 approved 才公開
 * 網頁 GET 只取得 approved 留言
 * 小遊戲結果 → POST type=game → 寫入 game 工作表（不需審核，只有數字）→ GET action=stats 取得大家的平均
 *
 * 部署：擴充功能 → Apps Script → 貼上本檔 → 執行 setup() 一次
 *      → 部署 → 新增部署作業 → 類型「網頁應用程式」
 *      → 執行身分「我」、存取權「所有人」→ 複製 /exec 網址到 js/config.js 的 ENDPOINT
 */

var SHEET_NAME = 'messages';
var HEADERS = ['id', 'created_at', 'cat_id', 'message', 'display_name', 'anonymous', 'status', 'approved_at', 'prop_id'];
var COL = { id: 1, created_at: 2, cat_id: 3, message: 4, display_name: 5, anonymous: 6, status: 7, approved_at: 8, prop_id: 9 };
var CAT_IDS = ['freedom', 'security', 'captain', 'keyboard', 'global', 'boss']; // boss：封閉怪獸，也可以選來留言
var PROP_IDS = ['meat', 'slippers', 'kernel-book', 'cathedral-book', 'cable', 'usb', 'forkmosa-bottle']; // 自拍道具，空字串代表不加
var STATUSES = ['pending', 'approved', 'rejected'];
var AUTO_APPROVE = true;          // true：留言送出就直接公開（不先審核）；要恢復先審後公開就改成 false 再重新部署
var MESSAGE_MAX = 120;
var NAME_MAX = 24;
var ANON_NAME = '匿名夥伴';
var LIST_CACHE_KEY = 'approved_list_v1';
var LIST_CACHE_SECONDS = 60;      // 公開清單快取秒數
var DUPLICATE_WINDOW_SECONDS = 600; // 同一段留言 10 分鐘內只收一次
var GLOBAL_RATE_PER_MINUTE = 30;  // 全站每分鐘投稿上限，避免灌爆

// 小遊戲結果統計：只記三題的數字，不記任何個資；封閉怪獸的紀錄會存下來，但不算進平均
var GAME_SHEET = 'game';
var GAME_HEADERS = ['id', 'created_at', 'cat_id', 'q1', 'q2', 'q3'];
var GAME_RATE_PER_MINUTE = 120;   // 全站每分鐘最多收幾場遊戲結果
var GAME_DUP_SECONDS = 21600;     // 同一場（play_id）6 小時內只收一次
var GAME_STATS_KEY = 'game_stats_v1'; // Script Properties：{ n: 場數, s: [三題總和] }

/* ---------- 初始化試算表（手動執行一次） ---------- */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#ffd23f');
  sh.setFrozenRows(1);
  // 所有欄位都存成純文字，避免被當成公式或自動轉格式
  sh.getRange(2, 1, sh.getMaxRows() - 1, HEADERS.length).setNumberFormat('@');
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(false).build();
  sh.getRange(2, COL.status, sh.getMaxRows() - 1, 1).setDataValidation(rule);
  sh.setColumnWidth(COL.message, 420);
  // 依狀態上色
  var range = sh.getRange(2, 1, sh.getMaxRows() - 1, HEADERS.length);
  var rules = [
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="approved"').setBackground('#d9f7ef').setRanges([range]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="rejected"').setBackground('#f2f2f2').setFontColor('#999999').setRanges([range]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="pending"').setBackground('#fff4d6').setRanges([range]).build()
  ];
  sh.setConditionalFormatRules(rules);
  gameSheet_();
}

/* ---------- GET：公開的已核准留言 ---------- */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'list';
  if (action === 'stats') return json_(gameStats_());
  if (action === 'config') return json_({ ok: true, auto_approve: AUTO_APPROVE });
  if (action !== 'list') return json_({ ok: false, error: 'unknown_action' });
  var cache = CacheService.getScriptCache();
  var cached = cache.get(LIST_CACHE_KEY);
  if (cached) return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
  var body = JSON.stringify(buildPublicList_());
  if (body.length < 95000) cache.put(LIST_CACHE_KEY, body, LIST_CACHE_SECONDS);
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

function buildPublicList_() {
  var sh = sheet_();
  var last = sh.getLastRow();
  var messages = [];
  if (last >= 2) {
    var rows = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
    rows.forEach(function (r) {
      if (String(r[COL.status - 1]).trim() !== 'approved') return;
      var anon = String(r[COL.anonymous - 1]).toUpperCase() === 'TRUE';
      var name = String(r[COL.display_name - 1] || '').trim();
      // 只回傳公開欄位：不回傳 status、approved_at 或其他欄位
      messages.push({
        id: String(r[COL.id - 1]),
        created_at: toIso_(r[COL.created_at - 1]),
        cat_id: String(r[COL.cat_id - 1]),
        message: stripFormulaGuard_(String(r[COL.message - 1])),
        display_name: anon || !name ? ANON_NAME : stripFormulaGuard_(name),
        prop_id: PROP_IDS.indexOf(String(r[COL.prop_id - 1] || '')) > -1 ? String(r[COL.prop_id - 1]) : '',
        _sort: toIso_(r[COL.approved_at - 1]) || toIso_(r[COL.created_at - 1])
      });
    });
  }
  messages.sort(function (a, b) { return a._sort < b._sort ? -1 : a._sort > b._sort ? 1 : 0; });
  messages.forEach(function (m) { delete m._sort; });
  if (messages.length > 500) messages = messages.slice(messages.length - 500);
  return { ok: true, count: messages.length, messages: messages };
}

/* ---------- POST：新留言（AUTO_APPROVE 決定直接公開或先 pending） ---------- */
function doPost(e) {
  var data;
  try {
    data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'bad_json' });
  }

  if (data.type === 'game') return saveGame_(data);

  // 垃圾留言陷阱：有填就假裝成功，但不寫入
  if (data.website) return json_({ ok: true, id: Utilities.getUuid(), status: 'pending' });

  var catId = String(data.cat_id || '');
  if (CAT_IDS.indexOf(catId) === -1) return json_({ ok: false, error: 'bad_cat' });

  var propId = String(data.prop_id || '');
  if (propId && PROP_IDS.indexOf(propId) === -1) return json_({ ok: false, error: 'bad_prop' });

  var message = clean_(data.message);
  var anonymous = data.anonymous === true || data.anonymous === 'true';
  var name = anonymous ? '' : clean_(data.display_name).replace(/\n/g, ' ');

  if (!message) return json_({ ok: false, error: 'empty' });
  if (charLen_(message) > MESSAGE_MAX || charLen_(name) > NAME_MAX) return json_({ ok: false, error: 'too_long' });

  // 禁止網址與髒話（規則與前端 js/moderation.js 相同）
  var mm = CatModeration.check(message), nm = CatModeration.check(name);
  if (!mm.ok || !nm.ok) {
    var reason = !mm.ok ? mm.reason : nm.reason;
    return json_({ ok: false, error: reason === 'link' ? 'blocked_link' : 'blocked_word' });
  }

  var cache = CacheService.getScriptCache();
  var dupKey = 'dup_' + digest_(catId + '|' + message);
  if (cache.get(dupKey)) return json_({ ok: false, error: 'duplicate' });

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }
  try {
    // 全站速率限制
    var minuteKey = 'rate_' + Math.floor(Date.now() / 60000);
    var n = Number(cache.get(minuteKey) || 0);
    if (n >= GLOBAL_RATE_PER_MINUTE) return json_({ ok: false, error: 'rate_limited' });
    cache.put(minuteKey, String(n + 1), 120);

    var id = Utilities.getUuid();
    var now = new Date().toISOString();
    var status = AUTO_APPROVE ? 'approved' : 'pending';
    sheet_().appendRow([
      id,
      now,
      catId,
      formulaGuard_(message),
      formulaGuard_(name),
      anonymous ? 'TRUE' : 'FALSE',
      status,
      AUTO_APPROVE ? now : '',
      propId
    ]);
    SpreadsheetApp.flush();
    cache.put(dupKey, '1', DUPLICATE_WINDOW_SECONDS);
    if (AUTO_APPROVE) cache.remove(LIST_CACHE_KEY); // 讓新留言馬上出現在公開清單
    return json_({ ok: true, id: id, status: status });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- 小遊戲結果 ---------- */
function gameSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(GAME_SHEET);
  if (!sh) {
    sh = ss.insertSheet(GAME_SHEET);
    sh.getRange(1, 1, 1, GAME_HEADERS.length).setValues([GAME_HEADERS]).setFontWeight('bold').setBackground('#d7dcf0');
    sh.setFrozenRows(1);
  }
  return sh;
}

// 大家的平均（不含封閉怪獸）。沒有任何紀錄時 avg 為 null
function gameStats_() {
  var raw = PropertiesService.getScriptProperties().getProperty(GAME_STATS_KEY);
  var st = raw ? JSON.parse(raw) : { n: 0, s: [0, 0, 0] };
  return { ok: true, count: st.n, avg: st.n ? st.s.map(function (x) { return Math.round(x / st.n); }) : null };
}

function saveGame_(data) {
  var playId = String(data.play_id || '');
  if (!/^[A-Za-z0-9-]{8,64}$/.test(playId)) return json_({ ok: false, error: 'bad_play' });
  var catId = String(data.cat_id || '');
  if (CAT_IDS.indexOf(catId) === -1) return json_({ ok: false, error: 'bad_cat' });
  var vals = data.values;
  if (!Array.isArray(vals) || vals.length !== 3) return json_({ ok: false, error: 'bad_values' });
  for (var i = 0; i < 3; i++) {
    if (typeof vals[i] !== 'number' || vals[i] % 1 !== 0 || vals[i] < 0 || vals[i] > 100) return json_({ ok: false, error: 'bad_values' });
  }
  var cache = CacheService.getScriptCache();
  var dupKey = 'game_' + playId;
  if (cache.get(dupKey)) return json_(gameStats_());

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }
  try {
    var minuteKey = 'grate_' + Math.floor(Date.now() / 60000);
    var n = Number(cache.get(minuteKey) || 0);
    if (n >= GAME_RATE_PER_MINUTE) return json_({ ok: false, error: 'rate_limited' });
    cache.put(minuteKey, String(n + 1), 120);

    gameSheet_().appendRow([playId, new Date().toISOString(), catId, vals[0], vals[1], vals[2]]);
    if (catId !== 'boss') {
      var props = PropertiesService.getScriptProperties();
      var raw = props.getProperty(GAME_STATS_KEY);
      var st = raw ? JSON.parse(raw) : { n: 0, s: [0, 0, 0] };
      st.n += 1;
      for (var k = 0; k < 3; k++) st.s[k] += vals[k];
      props.setProperty(GAME_STATS_KEY, JSON.stringify(st));
    }
    cache.put(dupKey, '1', GAME_DUP_SECONDS);
    return json_(gameStats_());
  } finally {
    lock.releaseLock();
  }
}

// 手動執行：依 game 工作表重新計算平均（例如手動刪掉幾列灌票資料之後）
function recomputeGameStats() {
  var sh = gameSheet_();
  var last = sh.getLastRow();
  var st = { n: 0, s: [0, 0, 0] };
  if (last >= 2) {
    sh.getRange(2, 1, last - 1, GAME_HEADERS.length).getValues().forEach(function (r) {
      if (String(r[2]) === 'boss') return;
      var v = [Number(r[3]), Number(r[4]), Number(r[5])];
      if (v.some(function (x) { return !(x >= 0 && x <= 100); })) return;
      st.n += 1;
      for (var k = 0; k < 3; k++) st.s[k] += v[k];
    });
  }
  PropertiesService.getScriptProperties().setProperty(GAME_STATS_KEY, JSON.stringify(st));
  return st;
}

/* ---------- 管理者把 status 改成 approved 時自動記錄時間 ---------- */
function onEdit(e) {
  try {
    var range = e.range;
    var sh = range.getSheet();
    if (sh.getName() !== SHEET_NAME || range.getColumn() > COL.status || range.getLastColumn() < COL.status) return;
    for (var r = range.getRow(); r <= range.getLastRow(); r++) {
      if (r < 2) continue;
      var status = String(sh.getRange(r, COL.status).getValue()).trim();
      var approvedCell = sh.getRange(r, COL.approved_at);
      if (status === 'approved' && !approvedCell.getValue()) approvedCell.setValue(new Date().toISOString());
      if (status !== 'approved' && approvedCell.getValue()) approvedCell.setValue('');
    }
    CacheService.getScriptCache().remove(LIST_CACHE_KEY);
  } catch (err) {
    // 簡易觸發條件失敗時不影響編輯；清單快取最多 60 秒後也會自動更新
  }
}

/* ===== MODERATION START（由 tools/sync-gs.js 從 js/moderation.js 產生，請勿直接修改） ===== */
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
/* ===== MODERATION END ===== */

/* ---------- 工具 ---------- */
function sheet_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sh) { setup(); sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME); }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 去掉控制字元、統一換行、去頭尾空白
function clean_(s) {
  return String(s == null ? '' : s)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// 以 Unicode 字元計算長度（emoji 算 1 字）
function charLen_(s) { return Array.from ? Array.from(s).length : s.length; }

// 防止 Google Sheets 公式注入：以 = + - @ 或 Tab 開頭的內容前面加上單引號，存成純文字
function formulaGuard_(s) {
  return /^[=+\-@\t＝＋－＠]/.test(s) ? "'" + s : s;
}
// 讀回時若單引號被保留成內容，移除它
function stripFormulaGuard_(s) {
  return /^'[=+\-@\t＝＋－＠]/.test(s) ? s.slice(1) : s;
}

function toIso_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return v.toISOString();
  return String(v);
}

function digest_(s) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return bytes.slice(0, 12).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/* ---------- 測試：在編輯器中執行，確認寫入與讀取 ---------- */
function testInsert_() {
  var res = doPost({ postData: { contents: JSON.stringify({ cat_id: 'captain', prop_id: 'usb', message: '=1+1 測試公式注入', display_name: '@測試', anonymous: false }) } });
  Logger.log(res.getContent());
  Logger.log(doGet({ parameter: { action: 'list' } }).getContent());
}
