/*
 * 軟體貓戰隊｜50 人解鎖大戰動畫
 * GSAP Timeline，只動 transform / opacity。
 * 沒有 GSAP 或使用者偏好減少動態時，改用淡入的靜態分鏡並直接顯示勝利畫面。
 */
(function () {
  'use strict';
  var ART = window.CatArt;
  var CFG = window.OCF_CONFIG || {};
  var root, tl = null, opts = {}, returnFocus = null, keyHandler = null;

  function $(s) { return root.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  function reduced() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  // 對白：每句都放在說話的角色旁邊（對話框的尾巴指向說話者）
  var CAPTIONS = {
    alarm: '封閉怪獸：哇哈哈！這座城市的網路，統統歸我監控！',
    freedom: '網路自由貓：自由宣言擴大機衝擊波，讓訊息穿透封鎖！',
    security: '數位安全貓：盾牌展開，擋下監控光線！',
    keyboard: '人權鍵盤手：字母連發，打掉鎖頭裝甲！',
    global: '國際連線貓：世界各地的支援訊號正在集結！',
    finale: '開源隊長：集結大家的留言，大絕招——未來之星！',
    defeat: '封閉怪獸：可惡……我還會再回來的！'
  };
  // 集氣時沒有真實留言可用（例如示範模式資料不足）就用這些
  var FALLBACK_NOTES = ['加油！', '謝謝 OCF', '守住開放', '開源萬歲', '一起努力', '支持數位人權', '網路自由', '隱私很重要'];

  // 封閉怪獸：身體＋三塊可拆的鎖頭裝甲（位置為身體圖的比例：左、上、右、下）
  var LOCKS = {
    lockL: [0.2243, 0.3856, 0.3629, 0.5633],
    lockR: [0.6192, 0.3978, 0.7634, 0.58],
    lockC: [0.3883, 0.5233, 0.5881, 0.7578]
  };
  var BOSS_EYE = [0.49, 0.40];
  function bossHTML() {
    var locks = Object.keys(LOCKS).map(function (k) {
      var b = LOCKS[k];
      return '<img class="m-lock" src="' + ART.bossSrc(k) + '" alt="" draggable="false" style="left:' + (b[0] * 100) + '%;top:' + (b[1] * 100) + '%;width:' + ((b[2] - b[0]) * 100) + '%;height:' + ((b[3] - b[1]) * 100) + '%">';
    }).join('');
    return '<div class="boss" role="img" aria-label="封閉怪獸：獨眼黑箱機器人，頭戴皇冠，身上掛著三塊鎖頭裝甲，拖著斷掉的網路線">' +
      '<img class="boss-base" src="' + ART.bossSrc('boss-base') + '" alt="" draggable="false">' + locks +
      '<span class="m-glare" style="left:' + (BOSS_EYE[0] * 100) + '%;top:' + (BOSS_EYE[1] * 100) + '%"></span></div>';
  }
  // 人權鍵盤手的攻擊：一堆字母鍵帽飛向怪獸
  var LETTERS = 'ASDFJKL{}<>/QWERTY01HTMLCSS'.split('');
  function letterHTML(ch) { return ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch; }

  function victoryHTML() {
    return '<div class="b-victory" role="group" aria-label="勝利畫面">' +
      '<div class="v-team" aria-hidden="true">' + ART.CATS.map(function (c) { return ART.catImg(c.id, { decorative: true, cutout: true, plain: true }); }).join('') + '</div>' +
      '<h2 tabindex="-1">謝謝你和軟體貓<br>一起守住開放<span class="cursor" aria-hidden="true">_</span></h2>' +
      '<div class="v-actions">' +
      '<button type="button" class="btn btn-primary" data-act="replay">再看一次</button>' +
      '<button type="button" class="btn btn-ghost" data-act="close">回到作戰牆</button>' +
      '<button type="button" class="btn btn-battle" data-act="join">加入戰隊</button>' +
      '</div></div>';
  }

  function build(useTimeline) {
    var cats = ART.CATS.map(function (c) {
      return '<div class="b-cat" data-cat="' + c.id + '" style="--w:' + (c.plainCut || c.cut).w + '">' + ART.catImg(c.id, { alt: c.name, cutout: true, plain: true }) + '</div>';
    }).join('');
    var signals = '';
    for (var s = 0; s < 8; s++) signals += '<div class="fx fx-signal"></div>';

    root.innerHTML =
      '<div class="b-stage">' +
      (useTimeline ?
        '<div class="b-city">' + ART.citySVG() + '</div><div class="b-ground"></div>' +
        '<div class="b-alarm"></div>' +
        '<div class="b-monster">' + bossHTML() + '</div>' +
        cats +
        '<div class="fx fx-wave"></div><div class="fx fx-wave"></div><div class="fx fx-wave"></div>' +
        '<div class="fx fx-ray"></div>' +
        '<div class="fx fx-shield"></div>' +
        LETTERS.map(function (ch) { return '<span class="fx fx-letter" aria-hidden="true">' + letterHTML(ch) + '</span>'; }).join('') +
        signals +
        // 開源隊長的大絕招：未來之星（首頁橫幅裡那顆彩色星星，拖著三道殘影）
        '<img class="fx fx-star fx-star-trail" src="' + ART.propSrc('future-star') + '" alt="" aria-hidden="true">' +
        '<img class="fx fx-star fx-star-trail" src="' + ART.propSrc('future-star') + '" alt="" aria-hidden="true">' +
        '<img class="fx fx-star fx-star-trail" src="' + ART.propSrc('future-star') + '" alt="" aria-hidden="true">' +
        '<img class="fx fx-star" src="' + ART.propSrc('future-star') + '" alt="" aria-hidden="true">' +
        '<p class="fx fx-charge" aria-hidden="true">集氣 <b>0</b></p>' +
        '<div class="fx fx-poof"></div>' +
        '<div class="fx fx-flash"></div>' +
        Object.keys(CAPTIONS).map(function (k) { return '<p class="b-caption" data-k="' + k + '" aria-hidden="true">' + CAPTIONS[k] + '</p>'; }).join('') +
        '<p class="b-live sr-only" aria-live="polite"></p>'
        : storyHTML()) +
      victoryHTML() +
      '</div>' +
      '<div class="b-controls">' +
      (useTimeline ? '<button type="button" data-act="pause" aria-pressed="false">暫停</button><button type="button" data-act="replay">重播</button>' : '') +
      '<button type="button" data-act="close" aria-label="關閉動畫">關閉 ✕</button>' +
      '</div>';
  }

  function storyHTML() {
    var c = function (id) { return ART.catImg(id, { decorative: true, cutout: true, plain: true }); };
    var panels = [
      ['封閉怪獸逼近城市，警報響起。', bossHTML()],
      ['軟體貓輪番上場：自由貓喊話、安全貓舉盾。', c('freedom') + c('security')],
      ['鍵盤手丟出一堆字母打掉鎖頭裝甲，連線貓召集世界的支援。', c('keyboard') + c('global')],
      ['開源隊長集結大家的留言集氣，丟出未來之星大絕招，怪獸縮小逃走。', c('captain')]
    ];
    return '<div class="b-story">' + panels.map(function (p, i) {
      return '<figure><div class="panel-art">' + p[1] + '</div><figcaption>' + (i + 1) + '．' + p[0] + '</figcaption></figure>';
    }).join('') + '</div>';
  }

  function onAction(e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.dataset.act;
    if (act === 'close') close();
    else if (act === 'replay') replay();
    else if (act === 'pause') togglePause(b);
    else if (act === 'join') { var j = opts.onJoin; close(true); if (j) j(); }
  }

  function togglePause(b) {
    if (!tl) return;
    var p = !tl.paused();
    tl.paused(p);
    b.setAttribute('aria-pressed', p ? 'true' : 'false');
    b.textContent = p ? '繼續' : '暫停';
  }

  function replay() {
    var v = $('.b-victory');
    if (tl) {
      var pb = $('[data-act="pause"]'); if (pb) { pb.textContent = '暫停'; pb.setAttribute('aria-pressed', 'false'); }
      tl.restart();
    } else {
      startStory();
    }
    if (v && tl) { v.style.visibility = 'hidden'; }
  }

  function setCaption(key) {
    var live = $('.b-live');
    if (live) live.textContent = CAPTIONS[key] || '';
  }

  function buildTimeline() {
    var g = window.gsap;
    var W = window.innerWidth, H = window.innerHeight;
    var k = Math.max(0.45, Math.min(1, W / 1100)); // 手機縮短移動距離
    var mobile = W <= 720;
    var monster = $('.b-monster');
    var cats = {}; $$('.b-cat').forEach(function (n) { cats[n.dataset.cat] = n; });
    var catList = $$('.b-cat');
    var cap = $('.b-caption');
    var locks = Array.prototype.slice.call(monster.querySelectorAll('.m-lock'));
    var glare = monster.querySelector('.m-glare');
    var letters = $$('.fx-letter');
    // 字母的起點（鍵盤手手上的鍵盤）與落點（三塊鎖頭裝甲），以怪獸進場後的位置計算
    var kr = cats.keyboard.getBoundingClientRect();
    var kx = kr.left + kr.width * 0.5, ky = kr.top + kr.height * 0.42;
    var mr = monster.getBoundingClientRect();
    // 星星從開源隊長舉高的拳頭上方出現，飛向怪獸胸口
    var cr = cats.captain.getBoundingClientRect();
    var sx0 = cr.left + cr.width * 0.25, sy0 = cr.top - cr.height * 0.7 - 20; // 隊長此時放大 1.25 倍，星星要在放大後的拳頭上方
    var sx1 = mr.left + mr.width * 0.49, sy1 = mr.top + mr.height * 0.55;
    var lockPts = Object.keys(LOCKS).map(function (key) {
      var b = LOCKS[key];
      return { x: mr.left + mr.width * (b[0] + b[2]) / 2, y: mr.top + mr.height * (b[1] + b[3]) / 2, w: mr.width * (b[2] - b[0]) };
    });
    var signals = $$('.fx-signal');
    var gc = cats.global.getBoundingClientRect();
    var gx = gc.left + gc.width / 2, gy = gc.top + gc.height * 0.3;

    g.set(catList, { opacity: 0 });
    g.set($$('.b-caption').concat($$('.fx')), { opacity: 0 });
    g.set($('.b-victory'), { autoAlpha: 0 });
    g.set(monster, { x: 380 * k, scale: 0.85, opacity: 1 });
    g.set(locks, { transformOrigin: '50% 50%' });

    // 對話框放在說話者頭上，尾巴指向說話者；超出畫面時往內縮
    var placeBubble = function (key, ax, ay) {
      var el = root.querySelector('.b-caption[data-k="' + key + '"]');
      if (!el) return;
      var w = el.offsetWidth, h = el.offsetHeight;
      var left = Math.max(10, Math.min(W - w - 10, ax - w / 2));
      var top = Math.max(64, ay - h - 18);
      el.style.left = left + 'px'; el.style.top = top + 'px';
      el.style.setProperty('--tx', Math.max(22, Math.min(w - 22, ax - left)) + 'px');
    };
    var headOf = function (id) {
      var r = cats[id].getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.04 };
    };
    ['freedom', 'security', 'keyboard', 'global'].forEach(function (id) { var p = headOf(id); placeBubble(id, p.x, p.y); });
    // 隊長放大 1.25 倍、拳頭上方有星星，對話框放在頭的右上方
    placeBubble('finale', cr.left + cr.width * 0.75, cr.top - cr.height * 0.3 - 20);
    placeBubble('alarm', mr.left + mr.width * 0.3, mr.top + mr.height * 0.3);
    placeBubble('defeat', mr.left + mr.width * 0.3, mr.top + mr.height * 0.3);

    // 集氣：作戰牆上的留言化成紙條，從四面八方飛進星星（純文字，不解析 HTML）
    var stage = $('.b-stage');
    var msgs = (opts.messages || []).map(function (m) { return String(m.message || '').trim(); }).filter(Boolean);
    if (msgs.length < 8) msgs = msgs.concat(FALLBACK_NOTES);
    msgs = msgs.slice(0, 24);
    var notes = msgs.map(function (text, i) {
      var n = document.createElement('span');
      n.className = 'fx fx-note';
      n.setAttribute('aria-hidden', 'true');
      n.style.setProperty('--nc', 'var(--c-' + ART.CATS[i % ART.CATS.length].id + ')');
      n.textContent = Array.from(text).length > 12 ? Array.from(text).slice(0, 12).join('') + '…' : text;
      stage.appendChild(n);
      return n;
    });
    g.set(notes, { opacity: 0 });
    var charge = $('.fx-charge'), chargeNum = charge.querySelector('b');
    var total = Math.max(opts.count || 0, CFG.GOAL || 50);

    var t = g.timeline({ defaults: { ease: 'power2.out' }, onComplete: function () { var h = $('.b-victory h2'); if (h) h.focus(); } });

    // 每段字幕是獨立元素，倒轉或跳段時都能正確顯示；螢幕閱讀器則透過 aria-live 區塊朗讀
    var prevCap = null;
    var capIn = function (key, at) {
      var el = root.querySelector('.b-caption[data-k="' + key + '"]');
      if (prevCap) t.to(prevCap, { opacity: 0, duration: 0.15 }, at);
      t.fromTo(el, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.25, immediateRender: false, onStart: setCaption, onStartParams: [key] }, at);
      prevCap = el;
    };
    cap = $$('.b-caption');

    // 1. 怪獸逼近、警報（戰隊還沒出場）
    t.addLabel('alarm', 0);
    capIn('alarm', 'alarm+=0.4');
    t.to(monster, { x: 0, scale: 1, duration: 1.8, ease: 'power1.inOut' }, 'alarm');
    t.to(monster, { y: -14, duration: 0.18, yoyo: true, repeat: 7, ease: 'sine.inOut' }, 'alarm');
    t.fromTo('.b-alarm', { opacity: 0 }, { opacity: 1, duration: 0.3, yoyo: true, repeat: 5, ease: 'none' }, 'alarm+=0.1');
    t.fromTo(glare, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1.2, duration: 0.3, yoyo: true, repeat: 3, ease: 'sine.inOut', immediateRender: false }, 'alarm+=0.4');
    t.to(monster, { rotation: -3, duration: 0.4, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 'alarm');

    // 戰隊輪番上場：每位成員進場後馬上出招，之後留在場上
    var from = {
      freedom: { x: -W * 0.5 * k, y: 0, rotation: -20 },
      security: { x: 0, y: H * 0.6, rotation: 0 },
      captain: { x: 0, y: -H * 0.9, rotation: 10 },
      keyboard: { x: -W * 0.35 * k, y: H * 0.5, rotation: -10 },
      global: { x: W * 0.2 * k, y: -H * 0.8, rotation: 20 }
    };
    var enter = function (id, at) {
      t.fromTo(cats[id], Object.assign({ opacity: 0, scale: 0.6 }, from[id]),
        { opacity: 1, x: 0, y: 0, rotation: 0, scale: 1, duration: 0.6, ease: 'back.out(1.6)', immediateRender: false }, at);
    };

    // 2. 網路自由貓：自由宣言擴大機衝擊波
    t.addLabel('freedom', 2.4);
    enter('freedom', 'freedom');
    capIn('freedom', 'freedom+=0.45');
    t.fromTo(cats.freedom, { y: 0 }, { y: -30, duration: 0.2, yoyo: true, repeat: 1, immediateRender: false }, 'freedom+=0.6');
    $$('.fx-wave').forEach(function (w, i) {
      t.fromTo(w, { opacity: 1, scale: 0.3, x: 0 }, { opacity: 0, scale: 3.2, x: W * 0.45 * k, duration: 0.9, ease: 'power1.out', immediateRender: false }, 'freedom+=' + (0.75 + i * 0.18));
    });
    t.to(monster, { x: 30 * k, rotation: 4, duration: 0.15, yoyo: true, repeat: 3, ease: 'power1.inOut' }, 'freedom+=1.2');

    // 3. 數位安全貓：舉盾擋下光線
    t.addLabel('security', 4.4);
    enter('security', 'security');
    capIn('security', 'security+=0.45');
    t.fromTo(cats.security, { x: 0, scale: 1 }, { x: 40 * k, scale: 1.1, duration: 0.3, immediateRender: false }, 'security+=0.6');
    t.fromTo('.fx-shield', { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)', immediateRender: false }, 'security+=0.7');
    t.fromTo('.fx-ray', { opacity: 1, scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: 'power3.in', immediateRender: false }, 'security+=0.9');
    t.to('.fx-shield', { scale: 1.08, duration: 0.08, yoyo: true, repeat: 3 }, 'security+=1.3');
    t.to('.fx-ray', { opacity: 0, scaleX: 0.2, duration: 0.25 }, 'security+=1.55');
    t.to('.fx-shield', { opacity: 0, duration: 0.3 }, 'security+=1.75');
    t.to(cats.security, { x: 0, scale: 1, duration: 0.3 }, 'security+=1.75');

    // 4. 人權鍵盤手：字母連發打掉鎖頭裝甲
    t.addLabel('keyboard', 6.5);
    enter('keyboard', 'keyboard');
    capIn('keyboard', 'keyboard+=0.45');
    var K0 = 0.6; // 進場後才開始丟字母
    t.fromTo(cats.keyboard, { y: 0 }, { y: -12, duration: 0.1, yoyo: true, repeat: 7, immediateRender: false }, 'keyboard+=' + K0);
    letters.forEach(function (el, i) {
      var p = lockPts[i % lockPts.length];
      var tx = p.x + (((i * 37) % 11) / 10 - 0.5) * p.w * 0.6, ty = p.y + (((i * 53) % 9) / 8 - 0.5) * p.w * 0.5;
      var at = 'keyboard+=' + (K0 + 0.1 + i * 0.04).toFixed(2);
      var spin = (i % 2 ? 1 : -1) * (180 + (i * 29) % 160);
      t.set(el, { opacity: 1, x: kx, y: ky, xPercent: -50, yPercent: -50, scale: 0.4, rotation: 0 }, at);
      t.to(el, { x: tx, rotation: spin, scale: 1, duration: 0.45, ease: 'none' }, at);
      t.to(el, { y: ty, duration: 0.45, ease: 'back.in(2.2)' }, at);
      t.to(el, { opacity: 0, scale: 1.8, duration: 0.12 }, 'keyboard+=' + (K0 + 0.55 + i * 0.04).toFixed(2));
    });
    // 被字母打中：裝甲抖動後掉落
    locks.forEach(function (l, i) {
      t.to(l, { x: 6, duration: 0.05, yoyo: true, repeat: 5 }, 'keyboard+=' + (K0 + 0.55 + i * 0.08));
      t.to(l, { y: mr.height * 0.6, rotation: i % 2 ? 50 : -50, opacity: 0, duration: 0.6, ease: 'power2.in' }, 'keyboard+=' + (K0 + 1.0 + i * 0.15));
    });

    // 5. 國際連線貓：召集世界訊號
    t.addLabel('global', 9.1);
    enter('global', 'global');
    capIn('global', 'global+=0.45');
    t.fromTo(cats.global, { y: 0, scale: 1 }, { y: -24, scale: 1.08, duration: 0.3, yoyo: true, repeat: 1, immediateRender: false }, 'global+=0.6');
    signals.forEach(function (s, i) {
      var ang = (i / signals.length) * Math.PI * 2;
      var sx = W / 2 + Math.cos(ang) * W * 0.6, sy = H / 2 + Math.sin(ang) * H * 0.6;
      t.fromTo(s, { opacity: 1, x: sx, y: sy, scale: 1.2 }, { x: gx - 9, y: gy - 9, scale: 0.4, duration: 0.8, ease: 'power2.in', immediateRender: false }, 'global+=' + (0.6 + 0.05 * i));
      t.to(s, { opacity: 0, duration: 0.1 }, 'global+=' + (1.4 + 0.05 * i));
    });

    // 6. 開源隊長最後登場：集結所有留言集氣，丟出未來之星
    t.addLabel('finale', 11.0);
    enter('captain', 'finale');
    capIn('finale', 'finale+=0.45');
    var others = catList.filter(function (n) { return n !== cats.captain; });
    t.fromTo(others, { y: 0 }, { y: -10, duration: 0.15, yoyo: true, repeat: 1, stagger: 0.05, immediateRender: false }, 'finale+=0.6');
    t.fromTo(cats.captain, { scale: 1, y: 0 }, { scale: 1.25, y: -20, duration: 0.35, ease: 'back.out(2)', immediateRender: false }, 'finale+=0.6');
    var star = $('.fx-star:not(.fx-star-trail)');
    var trails = $$('.fx-star-trail');
    var allStars = trails.concat([star]);
    t.set(allStars, { x: sx0, y: sy0, xPercent: -50, yPercent: -50, scale: 0, rotation: -90, opacity: 0 }, 'finale');
    t.to(star, { opacity: 1, scale: 1, rotation: 270, duration: 0.45, ease: 'back.out(2.2)' }, 'finale+=0.8');
    // 留言紙條從畫面外飛進星星，星星越集越大、計數往上跳
    var C0 = 1.1, CD = 1.6; // 集氣開始時間與長度
    var starW = star.getBoundingClientRect().width || 150;
    t.set(charge, { x: sx0, y: sy0 - starW * 0.95, xPercent: -50, yPercent: -50, opacity: 1, scale: 1 }, 'finale+=' + C0);
    var cnt = { n: 0 };
    t.to(cnt, { n: total, duration: CD + 0.3, ease: 'power1.in', onUpdate: function () { chargeNum.textContent = Math.round(cnt.n); } }, 'finale+=' + C0);
    var stepGap = notes.length > 1 ? CD / notes.length : 0;
    notes.forEach(function (n, i) {
      var ang = (i * 2.399) % (Math.PI * 2); // 黃金角，分散在四周
      var R = Math.max(W, H) * 0.5;
      var at = 'finale+=' + (C0 + i * stepGap).toFixed(2);
      t.set(n, { opacity: 1, x: sx0 + Math.cos(ang) * R, y: sy0 + Math.sin(ang) * R, xPercent: -50, yPercent: -50, scale: 1.25, rotation: (i % 2 ? 1 : -1) * 12 }, at);
      t.to(n, { x: sx0, y: sy0, scale: 0.3, rotation: (i % 2 ? -1 : 1) * 200, duration: 0.6, ease: 'power2.in' }, at);
      t.to(n, { opacity: 0, duration: 0.08 }, 'finale+=' + (C0 + i * stepGap + 0.55).toFixed(2));
    });
    t.to(star, { scale: 1.6, rotation: 630, duration: CD + 0.3, ease: 'power1.in' }, 'finale+=' + C0);
    t.to(charge, { scale: 1.3, duration: 0.12, yoyo: true, repeat: 1 }, 'finale+=' + (C0 + CD + 0.3));
    // 丟出去：本體與殘影依序飛向怪獸
    var T0 = C0 + CD + 0.55;
    t.to(charge, { opacity: 0, duration: 0.2 }, 'finale+=' + T0);
    allStars.slice().reverse().forEach(function (el, i) {
      var at = 'finale+=' + (T0 + i * 0.05).toFixed(2);
      if (el !== star) t.set(el, { opacity: 0.45 - i * 0.1, scale: 1.6, rotation: 630 }, at);
      t.to(el, { x: sx1, rotation: 1350, scale: 2.2, duration: 0.45, ease: 'power2.in' }, at);
      t.to(el, { y: sy1, duration: 0.45, ease: 'back.in(1.6)' }, at);
    });
    // 命中：閃光、星星炸開
    var HIT = T0 + 0.45;
    t.fromTo('.fx-flash', { opacity: 0 }, { opacity: 0.9, duration: 0.08, yoyo: true, repeat: 1, immediateRender: false }, 'finale+=' + HIT);
    t.to(allStars, { scale: 3.6, opacity: 0, duration: 0.3, ease: 'power2.out' }, 'finale+=' + (HIT + 0.05));
    t.to(monster, { x: 40 * k, rotation: 8, duration: 0.1, yoyo: true, repeat: 3 }, 'finale+=' + (HIT + 0.03));

    // 9. 怪獸縮小逃走
    t.addLabel('defeat', 15.0);
    capIn('defeat', 'defeat');
    t.to(cats.captain, { scale: 1, y: 0, duration: 0.3 }, 'defeat');
    t.to(monster, { scale: 0.25, rotation: 25, duration: 0.7, ease: 'back.in(1.4)' }, 'defeat');
    t.fromTo('.fx-poof', { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1.4, duration: 0.3 }, 'defeat+=0.6');
    t.to(monster, { x: W * 0.6, y: -H * 0.4, opacity: 0, duration: 0.6, ease: 'power2.in' }, 'defeat+=0.7');
    t.to('.fx-poof', { opacity: 0, duration: 0.4 }, 'defeat+=0.9');

    // 10. 勝利畫面
    t.addLabel('victory', 16.3);
    t.to(cap, { opacity: 0, duration: 0.2 }, 'victory');
    t.to(catList, { y: -40, duration: 0.25, yoyo: true, repeat: 1, stagger: 0.06, ease: 'power1.out' }, 'victory');
    t.to($('.b-victory'), { autoAlpha: 1, duration: 0.5 }, 'victory+=0.4');
    t.from($$('.v-team svg'), { y: 40, opacity: 0, stagger: 0.07, duration: 0.4, ease: 'back.out(2)' }, 'victory+=0.5');
    if (mobile) t.timeScale(1.05);
    return t;
  }

  function startStory() {
    var figs = $$('.b-story figure');
    figs.forEach(function (f) { f.classList.remove('on'); });
    figs.forEach(function (f, i) { setTimeout(function () { f.classList.add('on'); }, 80 + i * 250); });
    var h = $('.b-victory h2'); if (h) h.focus({ preventScroll: true });
    root.scrollTop = 0;
  }

  function open(o) {
    opts = o || {};
    root = document.getElementById('battle');
    returnFocus = document.activeElement;
    var useTl = !!window.gsap && !reduced();
    build(useTl);
    root.hidden = false;
    document.body.style.overflow = 'hidden';
    root.addEventListener('click', onAction);
    keyHandler = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', keyHandler);
    if (useTl) {
      tl = buildTimeline();
      var pb = $('[data-act="pause"]'); if (pb) pb.focus();
    } else {
      tl = null;
      root.classList.add('story-mode');
      startStory();
    }
  }

  function close(silent) {
    if (!root || root.hidden) return;
    if (tl) { tl.kill(); tl = null; }
    root.hidden = true;
    root.innerHTML = '';
    root.removeAttribute('style');
    root.classList.remove('story-mode');
    root.removeEventListener('click', onAction);
    document.removeEventListener('keydown', keyHandler);
    document.body.style.overflow = '';
    if (!silent && opts.onClose) opts.onClose();
    else if (!silent && returnFocus && returnFocus.focus) returnFocus.focus();
  }

  window.Battle = { open: open, close: close, get timeline() { return tl; } };
})();
