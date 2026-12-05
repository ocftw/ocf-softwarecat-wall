/*
 * 軟體貓戰隊｜主流程
 * 選角 → 打字機留言 → 列印拍立得 → 飄上作戰牆 → 三題大哉問小遊戲 → 結果 → 大戰動畫
 * 核心流程只用原生 DOM 與 Web Animations API，GSAP 只負責大戰動畫。
 */
(function () {
  'use strict';

  var CFG = window.OCF_CONFIG || {};
  var ART = window.CatArt;
  var GOAL = CFG.GOAL || 50;
  var MSG_MAX = CFG.MESSAGE_MAX || 120;
  var NAME_MAX = CFG.NAME_MAX || 24;
  var ANON = '匿名夥伴';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var qs = new URLSearchParams(location.search);

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, reduceMotion ? Math.min(ms, 120) : ms); }); };
  var chars = function (s) { return Array.from(s || '').length; };

  /* ---------- 本機儲存（全部包 try/catch） ---------- */
  var Store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 無法儲存時略過 */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* noop */ } }
  };
  var K_MINE = 'ocf-catwall-mine-v1';
  var K_LAST = 'ocf-catwall-last-submit';
  var K_SOUND = 'ocf-catwall-sound';
  var K_DRAFT = 'ocf-catwall-draft';
  var K_POSTED = 'ocf-catwall-posted-cat'; // 這個瀏覽器送出過留言（記最後一次選的角色，給「玩小遊戲解鎖」用）
  var K_PLAYED = 'ocf-catwall-game-done';  // 這個瀏覽器玩完過小遊戲 → 大戰動畫解鎖

  var state = {
    cat: null,
    approved: [],
    mine: Store.get(K_MINE, []),
    demoCount: CFG.DEMO_COUNT == null ? 2 : CFG.DEMO_COUNT,
    protoOverride: false,
    sound: Store.get(K_SOUND, false),
    submitting: false,
    lastEntry: null,
    scene: 'select'
  };

  /* ---------- 示範留言 ---------- */
  var DEMO_LINES = [
    '謝謝 OCF 讓開源社群有個可以依靠的家！',
    '數位人權不是遙遠的事，謝謝你們一直守著。',
    '每年都去 COSCUP，今年換我捐一點回來。',
    '開放資料讓我做出第一個 side project，感謝！',
    '希望更多人知道隱私是可以被保護的。',
    '支持網路自由，從每一次分享開始。',
    '謝謝你們把技術問題翻譯成大家聽得懂的話。',
    '臺灣的開源能量，要讓世界看見！',
    '每月定期定額，小小心意持續支持。',
    '感謝 OCF 在法規討論裡替社群發聲。',
    '願開放文化在更多學校發芽。',
    '寫程式的我、讀新聞的我，都需要開放的網路。',
    '謝謝你們辦的工作坊，讓我學會保護帳號。',
    '加油！你們做的事情很重要。',
    '開源讓我找到工作，也找到夥伴。',
    '把維基百科、開放街圖都算我一份。',
    '期待更多國際交流，把臺灣經驗帶出去。',
    '公民科技需要長期陪跑的人，謝謝 OCF。',
    '有你們在，覺得網路世界沒那麼可怕。',
    '分享出去了！希望更多朋友一起加入。',
    '支持透明、支持開放、支持 OCF。',
    '從學生時期就受到社群照顧，現在換我回饋。',
    '數位韌性從每個人做起，謝謝推動。',
    '願所有好的程式碼都能被自由研究與改進。',
    '謝謝你們讓開源專案有法律與行政上的支援。'
  ];
  var DEMO_NAMES = ['阿哲', '小米', 'Yuki', '開源新手', '', 'Peggy', '貓奴工程師', '台南 Kevin', '', 'Ruby', '夜貓子', 'Ann', '阿德', '', '路過的設計師', 'CY'];

  function demoMessages(n) {
    var list = [];
    var base = Date.UTC(2026, 9, 1);
    for (var i = 0; i < n; i++) {
      var name = DEMO_NAMES[(i * 7) % DEMO_NAMES.length];
      list.push({
        id: 'demo-' + i,
        created_at: new Date(base + i * 36e5 * 17).toISOString(),
        cat_id: ART.CATS[(i * 3 + (i >> 2)) % 5].id,
        message: DEMO_LINES[(i * 11) % DEMO_LINES.length],
        display_name: name || ANON,
        prop_id: i % 3 === 0 ? '' : ART.PROPS[(i * 7 + 2) % ART.PROPS.length].id
      });
    }
    return list;
  }

  /* ---------- 資料層 ---------- */
  var Api = {
    usesEndpoint: function () { return !!CFG.ENDPOINT && !state.protoOverride; },
    list: function () {
      if (!Api.usesEndpoint()) return Promise.resolve(demoMessages(state.demoCount));
      return fetch(CFG.ENDPOINT + (CFG.ENDPOINT.indexOf('?') > -1 ? '&' : '?') + 'action=list', { method: 'GET', redirect: 'follow' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { if (!j || !j.ok || !Array.isArray(j.messages)) throw new Error('bad payload'); return j.messages.map(normalize).filter(Boolean); });
    },
    // 小遊戲結果：送出三題數字，回傳大家的平均（不含封閉怪獸）
    saveGame: function (catId, values) {
      if (!Api.usesEndpoint()) {
        // 示範模式：不送出，回傳示範用的平均
        return wait(400).then(function () { return { ok: true, count: 128, avg: [63, 74, 58], demo: true }; });
      }
      var playId = 'g' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      return fetch(CFG.ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ type: 'game', play_id: playId, cat_id: catId, values: values }),
        redirect: 'follow'
      }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { if (!j || !j.ok) throw new Error(j && j.error || 'unknown'); return j; });
    },
    submit: function (payload) {
      if ($('#proto-fail') && $('#proto-fail').checked) {
        return wait(700).then(function () { throw new Error('模擬的網路錯誤'); });
      }
      if (!Api.usesEndpoint()) {
        // 示範模式（沒設端點，或原型控制切到示範筆數）：只存在這臺裝置，不會寫進試算表
        return wait(500).then(function () { return { ok: true, id: 'local-' + Date.now().toString(36), status: 'approved' }; });
      }
      return fetch(CFG.ENDPOINT, {
        method: 'POST',
        // text/plain 可避開 CORS 預檢，Apps Script 端用 e.postData.contents 解析
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow'
      }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) { var e = new Error(j && j.error || 'unknown'); e.code = j && j.error; throw e; }
          return j;
        });
    }
  };

  function normalize(m) {
    if (!m || !ART.CAT_MAP[m.cat_id]) return null;
    return {
      id: String(m.id || ''),
      created_at: m.created_at || '',
      cat_id: m.cat_id,
      message: String(m.message || '').slice(0, 400),
      display_name: String(m.display_name || ANON).slice(0, 60),
      prop_id: ART.PROP_MAP[m.prop_id] ? m.prop_id : ''
    };
  }

  /* ---------- 每張自拍都略有不同 ----------
   * 以留言 id 當種子，決定構圖、背景、濾鏡、貼紙、相框顏色與道具位置。
   * 同一則留言在任何裝置上都長一樣；全部是 CSS 疊圖，不產生新圖片。 */
  function seededRandom(seedStr) {
    var a = hash(String(seedStr)) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var FILTERS = ['f-none', 'f-warm', 'f-cool', 'f-film', 'f-pop'];
  var BG_STYLES = ['bg-dots', 'bg-rays', 'bg-stars', 'bg-dots'];
  var STICKERS = ['spark', 'heart', 'ocf', 'spark'];
  var STICKER_SVG = {
    spark: '<svg viewBox="-50 -50 100 100"><path d="M0 -46 C6 -8 8 -6 46 0 C8 6 6 8 0 46 C-6 8 -8 6 -46 0 C-8 -6 -6 -8 0 -46Z" fill="#D7DCF0" stroke="#0F1923" stroke-width="6" stroke-linejoin="round"/></svg>',
    heart: '<svg viewBox="0 0 100 92"><path d="M50 86 C20 64 4 46 4 28 C4 14 15 4 28 4 C38 4 46 10 50 18 C54 10 62 4 72 4 C85 4 96 14 96 28 C96 46 80 64 50 86Z" fill="#CE0058" stroke="#0F1923" stroke-width="7" stroke-linejoin="round"/></svg>',
    ocf: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#6450DC" stroke="#0F1923" stroke-width="7"/><text x="50" y="61" text-anchor="middle" font-family="Roboto Slab, Georgia, serif" font-weight="700" font-size="28" fill="#fff">OCF</text></svg>'
  };
  var CORNERS = [[12, 12], [88, 12], [12, 86], [88, 86]];

  // 自拍照用去背角色卡圖，跟自拍動畫一致
  function photoStyle(entry) {
    var c = ART.CAT_MAP[entry.cat_id].cut; // 構圖以去背角色卡圖為準
    var rnd = seededRandom(entry.id + '|' + entry.cat_id);
    var pick = function (arr) { return arr[Math.floor(rnd() * arr.length)]; };
    // 構圖：臉寬約佔畫面 40–60%，臉的位置與傾斜角度各自不同
    var faceShare = 0.4 + rnd() * 0.2;
    var wPct = faceShare / (2 * c.face[2]) * 100;
    var hPct = wPct * c.h / c.w;
    var fx = 50 + (rnd() * 16 - 8), fy = 40 + (rnd() * 12 - 6);
    var st = {
      filter: pick(FILTERS), bg: pick(BG_STYLES), frame: 'pf-' + Math.floor(rnd() * 4),
      bgAngle: Math.floor(rnd() * 360), bgMix: 30 + Math.floor(rnd() * 35),
      cat: { w: wPct, left: fx - c.face[0] * wPct, top: fy - c.face[1] * hPct, rot: rnd() * 14 - 7, ox: c.face[0] * 100, oy: c.face[1] * 100 },
      snapDir: rnd() < 0.5 ? -1 : 1,
      prop: null, stickers: []
    };
    var free = CORNERS.slice();
    var p = ART.PROP_MAP[entry.prop_id];
    if (p) {
      // 道具舉在鏡頭前：放在下方左右其中一角
      var right = rnd() < 0.6;
      var maxDim = 38 + rnd() * 14; // 道具最長邊佔畫面 38–52%
      var pw = p.w >= p.h ? maxDim : maxDim * p.w / p.h;
      var pH = pw * p.h / p.w;
      st.prop = { id: p.id, w: pw, left: right ? 100 - pw - 2 + rnd() * 6 : -2 + rnd() * 6, top: 100 - pH - 1 + rnd() * 6, rot: (right ? 1 : -1) * (6 + rnd() * 14) };
      free = right ? [CORNERS[0], CORNERS[1], CORNERS[2]] : [CORNERS[0], CORNERS[1], CORNERS[3]];
    }
    var n = Math.floor(rnd() * 3); // 0–2 張小貼紙
    for (var i = 0; i < n && free.length; i++) {
      var pos = free.splice(Math.floor(rnd() * free.length), 1)[0];
      st.stickers.push({ kind: pick(STICKERS), x: pos[0], y: pos[1], size: 11 + rnd() * 6, rot: rnd() * 40 - 20 });
    }
    return st;
  }

  function photoNode(entry) {
    var c = ART.CAT_MAP[entry.cat_id];
    var p = ART.PROP_MAP[entry.prop_id];
    var st = photoStyle(entry);
    var photo = el('div', 'photo');
    photo.setAttribute('role', 'img');
    photo.setAttribute('aria-label', c.name + '的自拍照' + (p ? '，手上舉著' + p.name : ''));
    var ph = el('div', 'ph ' + st.filter + ' ' + st.bg);
    ph.style.setProperty('--cc', 'var(--c-' + c.id + ')');
    ph.style.setProperty('--bga', st.bgAngle + 'deg');
    ph.style.setProperty('--bgm', st.bgMix + '%');
    var img = function (src, cls) { var i = new Image(); i.src = src; i.alt = ''; i.decoding = 'async'; i.className = cls; return i; };
    var ci;
    if (c.mystery) {
      var tmp = document.createElement('div'); tmp.innerHTML = ART.mysteryHTML({ decorative: true, cls: 'ph-cat' });
      ci = tmp.firstChild; ci.style.aspectRatio = c.cut.w + ' / ' + c.cut.h;
    } else ci = img(ART.cutoutSrc(c.id), 'ph-cat');
    ci.style.width = st.cat.w + '%'; ci.style.left = st.cat.left + '%'; ci.style.top = st.cat.top + '%';
    ci.style.transformOrigin = st.cat.ox + '% ' + st.cat.oy + '%';
    ci.style.transform = 'rotate(' + st.cat.rot.toFixed(1) + 'deg)';
    ph.appendChild(ci);
    if (st.prop) {
      var pi = img(ART.propSrc(st.prop.id), 'ph-prop');
      pi.style.width = st.prop.w + '%'; pi.style.left = st.prop.left + '%'; pi.style.top = st.prop.top + '%';
      pi.style.transform = 'rotate(' + st.prop.rot.toFixed(1) + 'deg)';
      ph.appendChild(pi);
    }
    st.stickers.forEach(function (s) {
      var sk = el('span', 'ph-sticker');
      sk.innerHTML = STICKER_SVG[s.kind];
      sk.style.left = s.x + '%'; sk.style.top = s.y + '%'; sk.style.width = s.size + '%';
      sk.style.transform = 'translate(-50%,-50%) rotate(' + s.rot.toFixed(0) + 'deg)';
      ph.appendChild(sk);
    });
    photo.appendChild(ph);
    photo.dataset.frame = st.frame;
    return photo;
  }

  function fmtDate(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d)) d = new Date();
    return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ---------- 音效（預設關閉，使用者按下才啟用） ---------- */
  var audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; } }
    return audioCtx;
  }
  function click(kind) {
    if (!state.sound) return;
    var ctx = ensureAudio(); if (!ctx) return;
    var dur = kind === 'shutter' ? 0.18 : 0.035;
    var buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, kind === 'shutter' ? 2 : 4);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = kind === 'shutter' ? 1800 : 2600 + Math.random() * 900;
    var g = ctx.createGain(); g.gain.value = kind === 'shutter' ? 0.5 : 0.35;
    src.connect(f); f.connect(g); g.connect(ctx.destination); src.start();
  }
  function setSound(on) {
    state.sound = on; Store.set(K_SOUND, on);
    $('#sound-toggle').setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) ensureAudio();
  }

  /* ---------- 場景切換 ---------- */
  function go(scene, opts) {
    opts = opts || {};
    if (scene === 'write' && !state.cat) scene = 'select';
    state.scene = scene;
    ['select', 'write', 'wall'].forEach(function (s) { $('#scene-' + s).hidden = s !== scene; });
    if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    var h = $('#scene-' + scene + ' h1');
    if (h && !opts.noFocus) h.focus({ preventScroll: true });
    if (scene === 'wall' && !opts.noRefresh) refresh();
    if (scene === 'select') requestAnimationFrame(updateFocusedCard);
    try { history.replaceState(null, '', scene === 'select' ? location.pathname + location.search : '#' + scene); } catch (e) { /* noop */ }
  }

  /* ---------- 第一幕：選角 ---------- */
  function buildCards() {
    var wrap = $('#cards');
    var dots = $('#card-dots');
    ART.CATS.forEach(function (c, i) {
      var b = el('button', 'cat-card');
      b.type = 'button';
      b.setAttribute('role', 'listitem');
      b.dataset.cat = c.id;
      b.style.setProperty('--cc', 'var(--c-' + c.id + ')'); b.style.setProperty('--bi', c.ink);
      b.setAttribute('aria-label', '選擇' + c.name + '。裝備：' + c.gearName + '。' + (c.gearDesc ? c.gearDesc : '') + '任務：' + c.mission +
        '能力值：' + ART.STAT_NAMES.map(function (n, k) { return ART.STAT_LABELS[n] + ' ' + ((ART.STATS[c.id] || [])[k] || 0); }).join('、') + '（滿分 5）。');
      // 格鬥遊戲風格選角卡：角色卡圖、斜切名牌、能力值
      var art = el('div', 'card-art');
      var pic = new Image(); pic.src = ART.portraitSrc(c.id); pic.alt = ''; pic.className = 'cat-art fc-portrait'; pic.decoding = 'async'; pic.draggable = false;
      var sel = el('span', 'fc-select', c.selfieLine); sel.setAttribute('aria-hidden', 'true'); // 滑過時角色喊出自己的任務
      art.appendChild(pic); art.appendChild(sel);
      var nm = el('span', 'card-name fc-name');
      nm.appendChild(el('span', null, c.name));
      var meta = el('div', 'card-meta');
      var stats = el('div', 'fc-stats');
      ART.STAT_NAMES.forEach(function (label, k) {
        var v = (ART.STATS[c.id] || [])[k] || 0;
        var row = el('div', 'fc-stat');
        row.setAttribute('aria-hidden', 'true');
        var lb = el('span', 'fc-label', label); lb.title = ART.STAT_LABELS[label];
        row.appendChild(lb);
        var pips = el('span', 'fc-pips');
        for (var n = 1; n <= 5; n++) pips.appendChild(el('i', n <= v ? 'on' : ''));
        row.appendChild(pips);
        stats.appendChild(row);
      });
      meta.appendChild(stats);
      meta.appendChild(el('span', 'card-gear', '裝備：' + c.gearName));
      if (c.gearDesc) meta.appendChild(el('p', 'card-gear-desc', c.gearDesc));
      meta.appendChild(el('span', 'card-cta', '送出支持 →'));
      b.appendChild(art); b.appendChild(nm); b.appendChild(meta);
      b.addEventListener('click', function () { pickCat(c.id, b); });
      wrap.appendChild(b);
      dots.appendChild(el('i'));
    });
    // 第六張：封閉怪獸，也可以選來留言；卡面只有黑色迷霧和問號，不露出真面目
    var B = ART.BOSS;
    var boss = el('button', 'cat-card is-boss');
    boss.type = 'button';
    boss.setAttribute('role', 'listitem');
    boss.dataset.cat = 'boss';
    boss.style.setProperty('--cc', '#CE0058');
    var bossDesc = '由閉源軟硬體所打造的巨大怪獸，同時具有斷網衝擊波和實體切海底纜線的大刀、監控別人但自己不給監控的特殊腦波裝甲，我們只有集滿所有支持留言，用軟體貓戰隊來和他一戰！';
    boss.setAttribute('aria-label', '選擇最終魔王：封閉怪獸。' + bossDesc);
    var bArt = el('div', 'card-art boss-mystery');
    bArt.innerHTML = ART.mysteryHTML({ decorative: true });
    var bSel = el('span', 'fc-select', B.selfieLine); bSel.setAttribute('aria-hidden', 'true');
    bArt.appendChild(bSel);
    var bName = el('span', 'card-name fc-name'); bName.appendChild(el('span', null, '封閉怪獸'));
    var bMeta = el('div', 'card-meta');
    var bStats = el('div', 'fc-stats');
    ART.STAT_NAMES.forEach(function (label) {
      var row = el('div', 'fc-stat'); row.setAttribute('aria-hidden', 'true');
      row.appendChild(el('span', 'fc-label', label));
      row.appendChild(el('span', 'fc-unknown', '???'));
      bStats.appendChild(row);
    });
    bMeta.appendChild(bStats);
    bMeta.appendChild(el('span', 'card-gear', '最終魔王'));
    bMeta.appendChild(el('p', 'card-mission', bossDesc));
    bMeta.appendChild(el('span', 'card-cta', '送出支持 →'));
    boss.appendChild(bArt); boss.appendChild(bName); boss.appendChild(bMeta);
    boss.addEventListener('click', function () { pickCat('boss', boss); });
    wrap.appendChild(boss);
    dots.appendChild(el('i'));
    $('#hero-monster').innerHTML = ART.monsterSVG();
    $('#hero-echo').innerHTML = ART.echoSVG('#D7DCF0', 11);
    $('#hero-uplift').innerHTML = ART.upliftSVG('#FFFFFF');
    $('#hero-team').innerHTML = ART.CATS.map(function (c) { return ART.catImg(c.id, { decorative: true }); }).join('');
    wrap.addEventListener('scroll', throttle(updateFocusedCard, 80), { passive: true });
    window.addEventListener('resize', throttle(updateFocusedCard, 150));
  }

  function updateFocusedCard() {
    var wrap = $('#cards');
    var mobile = window.matchMedia('(max-width: 720px)').matches;
    var cards = $$('.cat-card', wrap);
    var dots = $$('#card-dots i');
    if (!mobile) { cards.forEach(function (c) { c.classList.remove('is-focused'); }); return; }
    var center = wrap.getBoundingClientRect().left + wrap.clientWidth / 2;
    var best = 0, bestD = Infinity;
    cards.forEach(function (c, i) {
      var r = c.getBoundingClientRect();
      var d = Math.abs(r.left + r.width / 2 - center);
      if (d < bestD) { bestD = d; best = i; }
    });
    cards.forEach(function (c, i) { c.classList.toggle('is-focused', i === best); });
    dots.forEach(function (d, i) { d.classList.toggle('on', i === best); });
  }

  function throttle(fn, ms) {
    var t = 0, timer = null;
    return function () {
      var now = Date.now();
      clearTimeout(timer);
      if (now - t > ms) { t = now; fn(); } else timer = setTimeout(function () { t = Date.now(); fn(); }, ms);
    };
  }

  function pickCat(id, card) {
    state.cat = id;
    var svg = card && $('.cat-art', card);
    var done = function () { setupWrite(); go('write'); };
    if (svg && svg.animate && !reduceMotion) {
      anim(svg, [
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(-36px) scale(1.08)', offset: 0.45 },
        { transform: 'translateY(-90px) scale(.7)', opacity: 0 }
      ], { duration: 420, easing: 'cubic-bezier(.3,.8,.5,1)' }).then(function () { svg.getAnimations().forEach(function (a) { a.cancel(); }); svg.style.transform = ''; svg.style.opacity = ''; done(); });
    } else done();
  }

  /* ---------- 第二幕：打字機 ---------- */
  /* 自拍道具選擇 */
  function selectedProp() {
    var r = document.querySelector('input[name="prop"]:checked');
    return r && ART.PROP_MAP[r.value] ? r.value : '';
  }
  function buildPropPicker() {
    var list = $('#prop-list');
    var opts = [{ id: '', name: '不加道具' }].concat(ART.PROPS);
    opts.forEach(function (p, i) {
      var id = 'prop-' + (p.id || 'none');
      var input = el('input'); input.type = 'radio'; input.name = 'prop'; input.id = id; input.value = p.id; if (i === 0) input.checked = true;
      var lab = el('label', 'prop-opt'); lab.htmlFor = id;
      var thumb = el('span', 'prop-thumb');
      if (p.id) { var im = new Image(); im.src = ART.propSrc(p.id); im.alt = ''; im.decoding = 'async'; thumb.appendChild(im); }
      else thumb.appendChild(el('span', 'prop-none', '✕'));
      thumb.setAttribute('aria-hidden', 'true');
      lab.appendChild(thumb); lab.appendChild(el('span', 'prop-name', p.name));
      list.appendChild(input); list.appendChild(lab);
      input.addEventListener('change', function () { updateStandbyProp(true); saveDraft(); });
    });
  }
  function updateStandbyProp(pop) {
    var sb = $('#standby');
    var old = $('.standby-prop', sb); if (old) old.remove();
    var pid = selectedProp();
    if (!pid) return;
    var im = new Image(); im.src = ART.propSrc(pid); im.alt = ''; im.className = 'standby-prop' + (pop ? ' pop' : '');
    im.setAttribute('aria-hidden', 'true');
    sb.appendChild(im);
  }
  function saveDraft() {
    Store.set(K_DRAFT, { message: $('#f-message').value, name: $('#f-name').value, anon: $('#f-anon').checked, prop: selectedProp() });
  }

  function setupWrite() {
    var c = ART.CAT_MAP[state.cat];
    var sb = $('#standby');
    sb.innerHTML = ART.catImg(c.id, { cutout: true, alt: c.alt + '，站在打字機旁準備自拍' });
    sb.classList.remove('enter'); void sb.offsetWidth; sb.classList.add('enter');
    var line = $('#standby-line');
    line.textContent = '';
    var strong = el('strong', null, c.name + '：');
    line.appendChild(strong);
    line.appendChild(document.createTextNode('「' + c.selfieLine + '」'));
    renderPaper(false);
    updateStandbyProp(false);
  }

  var prevLen = 0;
  function renderPaper(animate) {
    var msg = $('#f-message').value;
    var p = $('#paper-text');
    p.textContent = '';
    var arr = Array.from(msg);
    if (!arr.length) {
      p.appendChild(el('span', 'paper-placeholder', '你的支持會一個字一個字打在這裡……'));
    } else {
      var grew = animate && arr.length > prevLen;
      var stable = grew ? arr.slice(0, prevLen).join('') : msg;
      p.appendChild(document.createTextNode(stable));
      if (grew) arr.slice(prevLen).forEach(function (ch) { p.appendChild(el('span', 'k', ch)); });
    }
    p.appendChild(el('span', 'caret'));
    prevLen = arr.length;
    var anon = $('#f-anon').checked;
    var nm = $('#f-name').value.trim();
    $('#paper-sign').textContent = '— ' + (anon || !nm ? ANON : nm) + '　' + fmtDate();
  }

  function updateCounters() {
    var m = chars($('#f-message').value), n = chars($('#f-name').value);
    var cm = $('#c-message'), cn = $('#c-name');
    cm.textContent = m + '／' + MSG_MAX; cn.textContent = n + '／' + NAME_MAX;
    cm.classList.toggle('warn', m >= MSG_MAX - 10 && m <= MSG_MAX); cm.classList.toggle('over', m > MSG_MAX);
    cn.classList.toggle('over', n > NAME_MAX);
  }

  var twTimer = null;
  function onType() {
    updateCounters();
    renderPaper(true);
    var tw = $('.tw'); tw.classList.add('typing');
    clearTimeout(twTimer); twTimer = setTimeout(function () { tw.classList.remove('typing'); }, 140);
    click('key');
    saveDraft();
    if (!$('#form-error').hidden) clearError();
  }

  function showError(msg, field) {
    var e = $('#form-error'); e.textContent = msg; e.hidden = false;
    $$('#note-form [aria-invalid]').forEach(function (x) { x.removeAttribute('aria-invalid'); });
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  }
  function clearError() { $('#form-error').hidden = true; $$('#note-form [aria-invalid]').forEach(function (x) { x.removeAttribute('aria-invalid'); }); }

  function modMessage(r, field) {
    if (r.reason === 'link') return field + '不能包含網址或 email（偵測到「' + r.match + '」）。請拿掉後再送出，你寫的其他內容都還在。';
    return field + '裡有不適合公開的字詞「' + r.match + '」。請修改後再送出，你寫的其他內容都還在。';
  }

  function cooldownLeft() {
    if ($('#proto-nocool') && $('#proto-nocool').checked) return 0;
    var last = Store.get(K_LAST, 0);
    var left = Math.ceil(((last + (CFG.COOLDOWN_SECONDS || 60) * 1000) - Date.now()) / 1000);
    return left > 0 ? left : 0;
  }

  // 送出按鈕不依賴表單的 submit 事件：有些嵌入環境（例如沙箱 iframe）會擋掉表單送出，按鈕就會沒反應
  function onSubmit(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    if (state.submitting) {
      // 上一次還在處理：給回饋，並在卡住超過 20 秒時解鎖
      if (Date.now() - (state.submitStarted || 0) < 20000) { showError('正在送出你的支持，請稍候……', null); return; }
      state.submitting = false;
    }
    var msgEl = $('#f-message'), nameEl = $('#f-name');
    var message = msgEl.value.replace(/\r\n?/g, '\n').trim();
    var name = nameEl.value.trim();
    var anon = $('#f-anon').checked;
    var honeypot = $('#f-website').value;

    if (!state.cat) { go('select'); return; }
    if (!message) return showError('留言還是空白的，寫一句支持再送出吧。', msgEl);
    if (chars(message) > MSG_MAX) return showError('留言最多 ' + MSG_MAX + ' 字，目前 ' + chars(message) + ' 字，請再精簡一點。', msgEl);
    if (chars(name) > NAME_MAX) return showError('顯示名稱最多 ' + NAME_MAX + ' 字。', nameEl);
    // 禁止網址與髒話（伺服器端也會再檢查一次）
    var MOD = window.CatModeration;
    if (MOD) {
      var mm = MOD.check(message), nm = anon ? { ok: true } : MOD.check(name);
      if (!mm.ok) return showError(modMessage(mm, '留言'), msgEl);
      if (!nm.ok) return showError(modMessage(nm, '顯示名稱'), nameEl);
    }
    var left = cooldownLeft();
    if (left) return showError('剛剛才送出過一張，請等 ' + left + ' 秒後再送。', null);
    clearError();

    var propId = selectedProp();
    var payload = { cat_id: state.cat, prop_id: propId, message: message, display_name: anon ? '' : name, anonymous: anon, website: honeypot };
    var btn = $('#submit-btn');
    state.submitting = true; state.submitStarted = Date.now(); btn.disabled = true; btn.textContent = '送出中……';
    var saved = false;

    Api.submit(payload).then(function (res) {
      saved = true;
      Store.set(K_LAST, Date.now());
      var entry = {
        id: res.id || ('local-' + Date.now().toString(36)),
        created_at: new Date().toISOString(),
        cat_id: state.cat,
        message: message,
        display_name: anon || !name ? ANON : name,
        prop_id: propId,
        // 後端設成直接公開時回傳 approved：不顯示審核中，等正式清單帶回這則就從「自己的留言」移除
        approved: res.status === 'approved',
        pending: res.status !== 'approved'
      };
      if (!honeypot) { state.mine.unshift(entry); Store.set(K_MINE, state.mine.slice(0, 20)); Store.set(K_POSTED, entry.cat_id); }
      state.lastEntry = entry;
      // 留言已經送出：先清空表單，自拍動畫就算出錯也不會被當成送出失敗
      msgEl.value = ''; nameEl.value = ''; $('#f-anon').checked = false; nameEl.disabled = false;
      $('#prop-none').checked = true; updateStandbyProp(false);
      Store.del(K_DRAFT); prevLen = 0; updateCounters(); renderPaper(false);
      return runPrint(entry).catch(function (err) {
        if (window.console) console.warn('[catwall] print animation failed:', err && err.message);
        showPrintResult();
      });
    }).catch(function (err) {
      if (saved) return;
      var code = err && err.code;
      var msg = '送出失敗了，你寫的內容都還在。請檢查網路後再按一次「送出支持順便拍張自拍」。';
      if (code === 'too_long') msg = '留言或名稱超過字數上限，請精簡後再送出。';
      else if (code === 'duplicate') msg = '這段留言剛剛已經送出過了，不用重複送出。';
      else if (code === 'empty') msg = '留言還是空白的，寫一句支持再送出吧。';
      else if (code === 'blocked_link') msg = '留言或名稱不能包含網址或 email。請拿掉後再送出，你寫的內容都還在。';
      else if (code === 'blocked_word') msg = '留言或名稱裡有不適合公開的字詞。請修改後再送出，你寫的內容都還在。';
      else if (code === 'rate_limited' || code === 'busy') msg = '現在送出的人很多，請過一分鐘再按一次送出。你寫的內容都還在。';
      showError(msg, null);
      if (window.console) console.warn('[catwall] submit failed:', err && err.message);
    }).then(function () {
      state.submitting = false; btn.disabled = false; btn.textContent = '送出支持順便拍張自拍';
    });
  }

  /* ---------- 第三幕：列印拍立得 ---------- */
  function polaroidNode(entry, opts) {
    opts = opts || {};
    var c = ART.CAT_MAP[entry.cat_id];
    var ph = photoNode(entry);
    var p = el('div', 'polaroid ' + ph.dataset.frame + (opts.cls ? ' ' + opts.cls : ''));
    var cap = el('div', 'cap');
    cap.appendChild(el('p', 'cap-msg', entry.message));
    var meta = el('p', 'cap-meta');
    meta.appendChild(el('span', 'who', '— ' + entry.display_name));
    meta.appendChild(el('span', 'when', fmtDate(entry.created_at)));
    cap.appendChild(meta);
    p.appendChild(ph); p.appendChild(cap);
    return p;
  }

  var lastFocus = null;
  function applyLast(node, frames) {
    var last = frames[frames.length - 1];
    Object.keys(last).forEach(function (k) { if (k !== 'offset' && k !== 'easing') node.style[k] = last[k]; });
  }
  // 播放動畫並回傳完成的 Promise。若瀏覽器暫停動畫（背景分頁、嵌入框不可見），
  // 最多等「動畫長度＋0.6 秒」就直接跳到結尾，流程不會卡住。
  function anim(node, frames, opts) {
    if (!node) return Promise.resolve();
    if (!node.animate || reduceMotion) { applyLast(node, frames); return Promise.resolve(); }
    opts.fill = 'forwards';
    var a;
    try { a = node.animate(frames, opts); } catch (e) { applyLast(node, frames); return Promise.resolve(); }
    var limit = (opts.duration || 0) + (opts.delay || 0) + 600;
    return new Promise(function (resolve) {
      var done = false;
      var finish = function () { if (!done) { done = true; resolve(); } };
      a.finished.then(finish, finish);
      setTimeout(function () {
        if (done) return;
        try { a.finish(); } catch (e) { applyLast(node, frames); }
        finish();
      }, limit);
    });
  }

  // 自拍動畫無法播放時，直接顯示印好的拍立得與「掛上作戰牆」按鈕
  function showPrintResult() {
    var ov = $('#print-overlay');
    ov.hidden = false; ov.style.opacity = '1';
    document.body.style.overflow = 'hidden';
    var sc = $('#selfie-cat'); sc.style.opacity = '0';
    var cw = $('#camera-wrap'); cw.style.opacity = '1'; cw.style.transform = 'translateX(-50%)';
    var pol = $('#print-polaroid'); if (pol) { pol.style.transform = 'translateY(0)'; pol.classList.add('captioned'); }
    $('#print-status').textContent = '拍立得印好了！';
    $('#print-actions').hidden = false;
    $('#hang-btn').focus();
  }

  /* 自拍取景器：去背角色卡圖兩層（全身＋柔邊遮罩的頭部），頭部可單獨甩動；眼睛位置放閃光 */
  var SPARK = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><path d="M0 -48 C6 -8 8 -6 48 0 C8 6 6 8 0 48 C-6 8 -8 6 -48 0 C-8 -6 -6 -8 0 -48Z" fill="#fff" stroke="#0F1923" stroke-width="5" stroke-linejoin="round"/><circle r="7" fill="#D7DCF0"/></svg>';
  function speedLinesSVG() {
    var s = '';
    for (var i = 0; i < 36; i++) {
      var a = (i / 36) * Math.PI * 2 + (i % 3) * 0.04;
      var r1 = 0.36 + (i * 7 % 5) * 0.025, r2 = 0.75;
      s += '<line x1="' + (50 + Math.cos(a) * r1 * 100).toFixed(1) + '" y1="' + (50 + Math.sin(a) * r1 * 100).toFixed(1) +
        '" x2="' + (50 + Math.cos(a) * r2 * 100).toFixed(1) + '" y2="' + (50 + Math.sin(a) * r2 * 100).toFixed(1) +
        '" stroke-width="' + (i % 2 ? 1.2 : 2.4) + '"/>';
    }
    return '<svg class="sf-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g stroke="#fff" stroke-linecap="round">' + s + '</g></svg>';
  }

  function buildSelfieRig(cat, entry) {
    var c = cat.cut; // 臉、眼位置以去背卡圖為準
    var sc = $('#selfie-cat');
    sc.textContent = '';
    var cam = el('div', 'sf-cam');
    cam.style.setProperty('--cc', 'var(--c-' + cat.id + ')');
    var rig = el('div', 'sf-rig');
    rig.style.aspectRatio = c.w + ' / ' + c.h;
    if (c.w >= c.h) rig.style.width = '90%'; else rig.style.height = '92%';
    var zoom = el('div', 'sf-zoom');
    zoom.style.transformOrigin = (c.face[0] * 100) + '% ' + (c.face[1] * 100) + '%';
    var cutImg = function (alt) {
      if (cat.mystery) { var t = document.createElement('div'); t.innerHTML = ART.mysteryHTML(alt ? { alt: alt } : { decorative: true }); return t.firstChild; }
      var i = new Image(); i.src = ART.cutoutSrc(cat.id); i.alt = alt; i.draggable = false; return i;
    };
    zoom.appendChild(cutImg(cat.name + '對著鏡頭自拍：鏡頭推近、甩頭、眼神閃光'));
    var head = el('div', 'sf-head');
    var mask = 'radial-gradient(ellipse ' + (c.face[2] * 100) + '% ' + (c.face[3] * 100) + '% at ' + (c.face[0] * 100) + '% ' + (c.face[1] * 100) + '%, #000 74%, transparent 100%)';
    head.style.webkitMaskImage = mask; head.style.maskImage = mask;
    head.style.transformOrigin = (c.face[0] * 100) + '% ' + ((c.face[1] + c.face[3] * 0.85) * 100) + '%';
    head.appendChild(cutImg(''));
    var shine = el('span', 'sf-shine'); head.appendChild(shine);
    var glint = el('span', 'sf-glint');
    glint.innerHTML = SPARK;
    glint.style.left = (c.eye[0] * 100) + '%'; glint.style.top = (c.eye[1] * 100) + '%';
    head.appendChild(glint);
    zoom.appendChild(head);
    rig.appendChild(zoom);
    cam.appendChild(rig);
    cam.insertAdjacentHTML('beforeend', speedLinesSVG());
    var ff = el('div', 'focus-frame sf-focus'); ff.setAttribute('aria-hidden', 'true'); ff.innerHTML = '<i></i><i></i><i></i><i></i>';
    cam.appendChild(ff);
    var hud = el('div', 'sf-hud'); hud.setAttribute('aria-hidden', 'true');
    hud.innerHTML = '<span class="sf-rec">● 自拍模式</span><span class="sf-zoomlv">1.0×</span>';
    cam.appendChild(hud);
    sc.appendChild(cam);
    var propEl = null;
    if (ART.PROP_MAP[entry.prop_id]) {
      propEl = new Image(); propEl.src = ART.propSrc(entry.prop_id); propEl.alt = ''; propEl.className = 'sf-prop';
      propEl.setAttribute('aria-hidden', 'true');
      cam.insertBefore(propEl, $('.sf-lines', cam));
    }
    return { cam: cam, rig: rig, zoom: zoom, head: head, glint: glint, shine: shine, ff: ff, prop: propEl, lines: $('.sf-lines', cam), zoomLv: $('.sf-zoomlv', cam) };
  }

  // 計算推近：把臉移到取景器中央，臉寬約佔畫面 90%（至少推近 1.7 倍）
  function pushInTarget(cat, r) {
    var c = cat.cut;
    var camR = r.cam.getBoundingClientRect(), rigR = r.rig.getBoundingClientRect();
    var fx = rigR.left - camR.left + c.face[0] * rigR.width;
    var fy = rigR.top - camR.top + c.face[1] * rigR.height;
    var z = Math.max(1.7, Math.min(3.2, (camR.width * 0.9) / (2 * c.face[2] * rigR.width)));
    return { dx: camR.width / 2 - fx, dy: camR.height * 0.46 - fy, z: z };
  }

  function runPrint(entry) {
    $('#print-review').textContent = entry.pending
      ? '留言已送出，正在等待工作人員審核。通過後所有人都會在作戰牆上看到它。'
      : '留言已送出，掛上作戰牆後所有人都看得到。';
    var c = ART.CAT_MAP[entry.cat_id];
    var ov = $('#print-overlay');
    var sc = $('#selfie-cat'), cw = $('#camera-wrap'), flash = $('#flash');
    var status = $('#print-status'), actions = $('#print-actions');
    lastFocus = document.activeElement;

    // 重設
    $('#camera').innerHTML = ART.cameraSVG();
    var holder = $('#print-polaroid');
    var pol = polaroidNode(entry, { cls: 'polaroid-print' });
    pol.id = 'print-polaroid';
    holder.replaceWith(pol);
    [sc, cw, flash, pol].forEach(function (n) { n.getAnimations && n.getAnimations().forEach(function (a) { a.cancel(); }); n.removeAttribute('style'); });
    actions.hidden = true;
    ov.hidden = false;
    document.body.style.overflow = 'hidden';
    var r = buildSelfieRig(c, entry);
    var look = photoStyle(entry); // 甩頭方向也依每張照片不同
    var d = look.snapDir;
    var ff = r.ff, T = null;
    var zoomTo = function (k) { return 'translate(' + T.dx + 'px,' + T.dy + 'px) scale(' + (T.z * k) + ')'; };
    status.textContent = c.name + '舉起手機，準備自拍……';

    return anim(ov, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 })
      .then(function () {
        return anim(r.cam, [{ opacity: 0, transform: 'scale(.85) rotate(-4deg)' }, { opacity: 1, transform: 'scale(1) rotate(0)' }], { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)' });
      })
      .then(function () { return wait(200); })
      .then(function () {
        // 1. 鏡頭推近到臉
        status.textContent = '鏡頭推近……';
        T = pushInTarget(c, r);
        r.zoomLv.textContent = T.z.toFixed(1) + '×';
        return anim(r.zoom, [
          { transform: 'translate(0,0) scale(1)' },
          { transform: zoomTo(1.06), offset: 0.78 },
          { transform: zoomTo(1) }
        ], { duration: 780, easing: 'cubic-bezier(.6,0,.3,1)' });
      })
      .then(function () {
        // 2. 突然甩頭
        var pp = ART.PROP_MAP[entry.prop_id];
        status.textContent = pp ? c.name + '甩頭，舉起' + pp.name + '！' : c.name + '甩頭！';
        if (r.prop) anim(r.prop, [{ opacity: 0, transform: 'translateY(60%) rotate(' + (-25 * d) + 'deg) scale(.6)' }, { opacity: 1, transform: 'translateY(-6%) rotate(' + (8 * d) + 'deg) scale(1.08)', offset: 0.6 }, { opacity: 1, transform: 'translateY(0) rotate(' + (12 * d) + 'deg) scale(1)' }], { duration: 520, easing: 'cubic-bezier(.3,1.5,.5,1)' });
        anim(r.zoom, [{ transform: zoomTo(1) }, { transform: 'translate(' + (T.dx + 6) + 'px,' + T.dy + 'px) scale(' + T.z + ')', offset: 0.3 }, { transform: zoomTo(1) }], { duration: 300 });
        return anim(r.head, [
          { transform: 'rotate(0deg)', filter: 'blur(0)' },
          { transform: 'rotate(' + (-9 * d) + 'deg)', filter: 'blur(2px)', offset: 0.22 },
          { transform: 'rotate(' + (5 * d) + 'deg)', filter: 'blur(0)', offset: 0.5 },
          { transform: 'rotate(' + (-2 * d) + 'deg)', offset: 0.75 },
          { transform: 'rotate(0deg)' }
        ], { duration: 560, easing: 'ease-out' });
      })
      .then(function () {
        // 3. 眼神閃光＋光澤掃過
        status.textContent = '眼神發光 ✦';
        click('key');
        r.glint.style.width = (64 / T.z) + 'px'; // 推近後畫面上約 64px
        anim(r.shine, [{ transform: 'translateX(-130%) skewX(-20deg)', opacity: 1 }, { transform: 'translateX(130%) skewX(-20deg)', opacity: 1 }], { duration: 480, easing: 'ease-in-out' });
        return anim(r.glint, [
          { transform: 'translate(-50%,-50%) scale(0) rotate(0deg)', opacity: 1 },
          { transform: 'translate(-50%,-50%) scale(1.25) rotate(60deg)', opacity: 1, offset: 0.4 },
          { transform: 'translate(-50%,-50%) scale(.9) rotate(110deg)', opacity: 1, offset: 0.7 },
          { transform: 'translate(-50%,-50%) scale(0) rotate(180deg)', opacity: 0 }
        ], { duration: 700, easing: 'ease-out' });
      })
      .then(function () {
        // 4. 集中線＋再推一下，對焦
        status.textContent = '對焦……';
        anim(r.lines, [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 0.9, transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
        anim(r.zoom, [{ transform: zoomTo(1) }, { transform: zoomTo(1.12) }], { duration: 220, easing: 'cubic-bezier(.2,1.6,.4,1)' });
        return anim(ff, [{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(.92)', offset: 0.7 }, { opacity: 1, transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
      })
      .then(function () { return wait(160); })
      .then(function () {
        click('shutter');
        status.textContent = '喀嚓！';
        anim(flash, [{ opacity: 0 }, { opacity: 0.95, offset: 0.15 }, { opacity: 0 }], { duration: 380 });
        anim(ff, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
        return wait(260);
      })
      .then(function () {
        anim(sc, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.6) translateY(-40px)' }], { duration: 300, easing: 'ease-in' });
        return anim(cw, [{ opacity: 0, transform: 'translateX(-50%) translateY(20px) scale(.9)' }, { opacity: 1, transform: 'translateX(-50%) translateY(0) scale(1)' }], { duration: 300, easing: 'cubic-bezier(.3,1.4,.5,1)' });
      })
      .then(function () {
        status.textContent = '拍立得慢慢吐出來了……';
        var photo = $('.photo', pol); photo.classList.add('develop');
        return anim(pol, [{ transform: 'translateY(-101%)' }, { transform: 'translateY(-40%)', offset: 0.5 }, { transform: 'translateY(0)' }], { duration: 1250, easing: 'cubic-bezier(.4,.1,.4,1)' });
      })
      .then(function () { return wait(500); })
      .then(function () {
        pol.classList.add('captioned');
        status.textContent = '顯影完成！';
        actions.hidden = false;
        anim(actions, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 300 });
        $('#hang-btn').focus();
      });
  }

  /* ---------- 第四幕：飄上作戰牆 ---------- */
  function hangOnWall() {
    var entry = state.lastEntry;
    var ov = $('#print-overlay');
    var src = $('#print-polaroid');
    $('#hang-btn').disabled = true;
    // 先把作戰牆畫好，新照片放在第一格但先隱藏
    go('wall', { noFocus: true, noRefresh: true });
    renderWall({ landingId: entry && entry.id });
    var target = entry && $('.wall-item[data-id="' + cssEsc(entry.id) + '"]');
    if (!target || !src || reduceMotion || !src.animate) {
      finishLanding(target, ov);
      return;
    }
    target.scrollIntoView({ block: 'center', behavior: 'instant' in window ? 'instant' : 'auto' });
    var s = src.getBoundingClientRect();
    var tPol = $('.polaroid', target);
    var t = tPol.getBoundingClientRect();
    var clone = src.cloneNode(true);
    clone.removeAttribute('id');
    clone.classList.add('flying');
    clone.style.left = s.left + 'px'; clone.style.top = s.top + 'px'; clone.style.width = s.width + 'px';
    clone.style.transform = 'none';
    clone.style.padding = getComputedStyle(src).padding; // fixed 定位時 % padding 會改以視窗計算
    $$('.develop', clone).forEach(function (n) { n.classList.remove('develop'); });
    document.body.appendChild(clone);
    var rot = parseFloat(getComputedStyle(target).getPropertyValue('--rot')) || 0;
    var sc = t.width / s.width;
    var dx = t.left - s.left, dy = t.top - s.top;
    anim(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 250 });
    anim(clone, [
      { transform: 'translate(0,0) rotate(0deg) scale(1)' },
      { transform: 'translate(0,-20px) rotate(-8deg) scale(1.03)', offset: 0.18 },
      { transform: 'translate(' + (dx * 0.55) + 'px,' + (dy * 0.45 - 60) + 'px) rotate(10deg) scale(' + ((1 + sc) / 2) + ')', offset: 0.6 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + rot + 'deg) scale(' + sc + ')' }
    ], { duration: 1300, easing: 'cubic-bezier(.45,.05,.35,1)' }).then(function () {
      clone.remove();
      finishLanding(target, ov);
    });
  }

  // 大戰動畫（小遊戲結束後、或作戰牆上的按鈕）
  function openBattle() {
    if (window.Battle) window.Battle.open({ count: state.approved.length, messages: state.approved.slice(-24), onClose: function () { $('#battle-btn').focus(); }, onJoin: function () { go('select'); } });
  }
  // 照片掛上作戰牆後，開始三題大哉問小遊戲；玩完看結果，再接大戰動畫
  function startGame(entry) {
    if (!window.CatGame || !entry) return;
    window.CatGame.open({
      cat: entry.cat_id, onDone: openBattle, onSkip: function () { $('#wall-title').focus(); },
      onFinish: function () { Store.set(K_PLAYED, true); renderWall(); },
      submitResult: function (values) { return Api.saveGame(entry.cat_id, values); }
    });
  }

  function finishLanding(target, ov) {
    ov.hidden = true; ov.removeAttribute('style'); document.body.style.overflow = '';
    $('#hang-btn').disabled = false;
    if (target) {
      target.classList.remove('landing');
      target.classList.add('pin-drop');
      setTimeout(function () { target.classList.remove('pin-drop'); }, 600);
      target.focus({ preventScroll: true });
    } else $('#wall-title').focus();
    // 背景更新一次正式資料
    refresh({ keepLanding: true });
    var entry = state.lastEntry;
    setTimeout(function () { startGame(entry); }, reduceMotion ? 200 : 1100);
  }
  function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'); }

  /* ---------- 第五幕：作戰牆 ---------- */
  var refreshSeq = 0;
  function refresh(opts) {
    opts = opts || {};
    $('#load-error').hidden = true;
    // 每次讀取編號；較早送出的請求晚回來時直接丟掉（例如原型控制切換示範筆數時，正式清單才剛回來）
    var seq = ++refreshSeq;
    return Api.list().then(function (list) {
      if (seq !== refreshSeq) return;
      state.approved = list;
      // 已核准的自己的留言就不必再顯示為審核中
      var ids = {}; list.forEach(function (m) { ids[m.id] = 1; });
      var before = state.mine.length;
      state.mine = state.mine.filter(function (m) { return !ids[m.id]; });
      if (state.mine.length !== before) Store.set(K_MINE, state.mine);
      renderWall();
    }).catch(function (err) {
      if (seq !== refreshSeq) return;
      if (window.console) console.warn('[catwall] load failed:', err && err.message);
      var le = $('#load-error'); le.textContent = '暫時讀不到作戰牆的最新留言，畫面先顯示目前已載入的內容。稍後重新整理頁面再試一次。'; le.hidden = false;
      renderWall();
    });
  }

  function renderWall(opts) {
    opts = opts || {};
    var count = state.approved.length;
    var pending = state.mine.filter(function (m) { return !m.approved; }).length;
    var grid = $('#board-grid');
    grid.textContent = '';
    var all = state.mine.map(function (m) { return Object.assign({}, m, { pending: !m.approved }); }).concat(state.approved.slice().reverse());
    all.forEach(function (m, i) {
      var h = hash(m.id + m.cat_id);
      var item = el('button', 'wall-item' + (m.pending ? ' is-pending' : ''));
      item.type = 'button';
      item.dataset.id = m.id;
      item.dataset.cat = m.cat_id;
      var c = ART.CAT_MAP[m.cat_id];
      item.style.setProperty('--rot', ((h % 15) - 7) + 'deg');
      item.style.setProperty('--dx', (((h >> 4) % 13) - 6) + 'px');
      item.style.setProperty('--dy', (((h >> 8) % 11) - 5) + 'px');
      item.setAttribute('aria-label', c.name + '的拍立得，' + m.display_name + '寫道：' + m.message + (m.pending ? '（審核中）' : '') + '。按下檢視完整留言');
      var pin = el('span', 'pin'); pin.style.setProperty('--pc', 'var(--c-' + c.id + ')'); pin.setAttribute('aria-hidden', 'true');
      item.appendChild(pin);
      var pol = polaroidNode(m);
      pol.setAttribute('aria-hidden', 'true');
      item.appendChild(pol);
      if (m.pending) { var tg = el('span', 'tag-pending', '審核中'); tg.setAttribute('aria-hidden', 'true'); item.appendChild(tg); }
      if (opts.landingId && m.id === opts.landingId) item.classList.add('landing');
      item.addEventListener('click', function () { openDialog(m); });
      grid.appendChild(item);
    });
    $('#board-empty').hidden = all.length > 0;

    // 人數（作戰牆不再有 50 張的目標與進度條）
    $('#wall-count').textContent = count;
    $('#nav-count').textContent = count;
    $('#hero-count').textContent = count;
    // 大戰動畫：留言並玩完小遊戲才解鎖；留過言但略過小遊戲的人，按鈕改成重玩小遊戲
    var bb = $('#battle-btn'), bt = $('#battle-btn-text');
    var bs = battleState();
    bb.disabled = bs === 'locked';
    bt.textContent = bs === 'open' ? '播放大戰動畫' : bs === 'game' ? '玩小遊戲解鎖大戰動畫' : '留言並完成小遊戲後解鎖大戰動畫';
    var pn = $('#pending-note');
    if (pending) {
      pn.hidden = false;
      pn.textContent = '你有 ' + pending + ' 個留言正在審核中（虛線框、條紋進度），通過後才會計入進度並公開給所有人。';
    } else pn.hidden = true;
  }

  function battleState() {
    if (Store.get(K_PLAYED, false)) return 'open';
    return postedCat() ? 'game' : 'locked';
  }
  // 這次改版前就留過言的人沒有 K_POSTED，改用還在審核中的自己的留言
  function postedCat() {
    var c = Store.get(K_POSTED, null) || (state.mine[0] && state.mine[0].cat_id);
    return c && ART.CAT_MAP[c] ? c : null;
  }
  function onBattleBtn() {
    var bs = battleState();
    if (bs === 'open') openBattle();
    else if (bs === 'game') startGame({ cat_id: postedCat() });
  }

  /* ---------- 對話框 ---------- */
  var dlgReturn = null;
  function openDialog(m) {
    var c = ART.CAT_MAP[m.cat_id];
    var d = $('#msg-dialog');
    dlgReturn = document.activeElement;
    var dp = $('#dlg-photo'); dp.textContent = ''; dp.appendChild(photoNode(m));
    $('#dlg-cat').textContent = c.name;
    $('#dlg-msg').textContent = m.message;
    $('#dlg-name').textContent = '— ' + m.display_name;
    $('#dlg-date').textContent = fmtDate(m.created_at);
    $('#dlg-pending').hidden = !m.pending;
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    $('#dlg-close').focus();
  }
  function closeDialog() {
    var d = $('#msg-dialog');
    if (typeof d.close === 'function' && d.open) d.close(); else d.removeAttribute('open');
  }

  /* ---------- 原型控制 ---------- */
  function setupProto() {
    var show = CFG.SHOW_PROTOTYPE_CONTROLS || qs.get('proto') === '1';
    if (!show) return;
    $('#proto').hidden = false;
    var mark = function () { $$('[data-demo]').forEach(function (b) { var on = (state.protoOverride || !CFG.ENDPOINT) && +b.dataset.demo === state.demoCount; b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); };
    $$('[data-demo]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.demoCount = +b.dataset.demo; state.protoOverride = true; mark();
        if (state.scene !== 'wall') go('wall'); else refresh();
      });
    });
    $('#proto-clear').addEventListener('click', function () { state.mine = []; Store.del(K_MINE); Store.del(K_LAST); Store.del(K_POSTED); Store.del(K_PLAYED); renderWall(); });
    mark();
  }

  /* ---------- 初始化 ---------- */
  function init() {
    if (!ART) return;
    buildCards();
    $('#tw-body').innerHTML = ART.typewriterSVG();
    setSound(!!state.sound);

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-go]');
      if (t) { e.preventDefault(); go(t.dataset.go); }
    });
    $('#sound-toggle').addEventListener('click', function () { setSound(!state.sound); });

    var msgEl = $('#f-message'), nameEl = $('#f-name'), anonEl = $('#f-anon');
    msgEl.addEventListener('input', onType);
    nameEl.addEventListener('input', onType);
    anonEl.addEventListener('change', function () { nameEl.disabled = anonEl.checked; onType(); });
    $('#note-form').addEventListener('submit', onSubmit);
    $('#submit-btn').addEventListener('click', onSubmit);
    msgEl.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) onSubmit(e); });
    $('#hang-btn').addEventListener('click', hangOnWall);

    buildPropPicker();
    var draft = Store.get(K_DRAFT, null);
    if (draft) {
      msgEl.value = draft.message || ''; nameEl.value = draft.name || ''; anonEl.checked = !!draft.anon; nameEl.disabled = anonEl.checked;
      if (draft.prop && ART.PROP_MAP[draft.prop]) $('#prop-' + draft.prop).checked = true;
    }
    updateCounters();

    $('#dlg-close').addEventListener('click', closeDialog);
    $('#msg-dialog').addEventListener('click', function (e) { if (e.target === this) closeDialog(); });
    $('#msg-dialog').addEventListener('close', function () { if (dlgReturn && dlgReturn.focus) dlgReturn.focus(); });

    $('#battle-btn').addEventListener('click', onBattleBtn);

    setupProto();

    var start = (location.hash || '').replace('#', '');
    if (start === 'wall') go('wall', { noFocus: true }); else { go('select', { noFocus: true }); refresh(); }
    updateFocusedCard();
  }

  window.CatWall = { go: go, refresh: refresh, state: state, photoNode: photoNode };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
