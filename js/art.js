/*
 * 軟體貓戰隊｜角色資料與場景素材
 * 五位角色一律使用「2026 年尾募款主視覺」PSD 的原始圖案（assets/characters/*.webp，
 * 由 tools/export-psd.py 匯出），不重繪。
 * 怪獸、城市、打字機、相機不在 PSD 裡，仍由本檔以 SVG 繪製。
 * 同一份程式同時給瀏覽器（window.CatArt）與 Node 匯出工具（module.exports）使用。
 */
(function (root) {
  'use strict';

  var INK = '#0F1923';     // 線條色：OCF 深藍
  var SW = 5;              // 主線寬
  var uidCounter = 0;
  function uid(p) { uidCounter += 1; return p + '-' + uidCounter; }

  // 素材路徑；需要放在其他網址時可在載入前設定 window.CAT_ASSET_BASE
  var BASE = (typeof window !== 'undefined' && window.CAT_ASSET_BASE) || 'assets/';

  // color：制服主色（取自 PSD），ink：胸章字顏色
  // cut：自拍動畫用的去背角色卡圖（assets/cutouts，tools/cutout-cards.py 產生），face／eye 同下方定義但以去背圖為準
  // gearDesc：裝備說明（選填），顯示在角色卡「裝備：」下方
  // selfieLine：寫留言時角色站在打字機旁說的話
  // face：臉部橢圓 [中心 x, 中心 y, 半徑 x, 半徑 y]，eye：眼神閃光位置；皆為原圖寬高的比例，自拍特效用
  var CATS = [
    {
      id: 'freedom', name: '網路自由貓', badge: '自', gearName: '自由宣言擴大機',
      gearDesc: '能將熱愛網路言論自由與不被監控的心情轉換成巨大能量的音波擴大機。',
      color: '#4fb0e6', ink: '#0F1923', w: 383, h: 322,
      face: [0.56, 0.25, 0.2, 0.2], eye: [0.61, 0.24],
      cut: { w: 715, h: 900, face: [0.59,0.21,0.29,0.15], eye: [0.66,0.16] },
      mission: '讓網路言論自由不受監控。',
      selfieLine: '我的任務是讓網路言論自由不受監控！',
      alt: '藍色制服的網路自由貓，瞇眼大笑，舉著自由宣言擴大機喊話'
    },
    {
      id: 'security', name: '數位安全貓', badge: '安', gearName: '數位防禦盾',
      gearDesc: '拜讀 OCF 製作的 CSO 數位安全防禦手冊之後心領神會而自製的數位防禦能量盾，能抵擋各種網路攻擊與詐騙。',
      color: '#e597bf', ink: '#0F1923', w: 570, h: 403,
      face: [0.36, 0.30, 0.16, 0.21], eye: [0.38, 0.29],
      cut: { w: 690, h: 900, face: [0.47,0.23,0.36,0.15], eye: [0.64,0.2] },
      mission: '守住資訊安全、保護個人隱私。',
      selfieLine: '我的任務是守住資訊安全、保護個人隱私！',
      alt: '粉紅色制服的灰色數位安全貓，眼神銳利，握拳擋著青色的數位防禦盾'
    },
    {
      id: 'captain', name: '開源隊長', badge: '源', gearName: '未來之星',
      gearDesc: '搜集大家的留言集氣而成的能量，匯聚成閃耀的七彩之星，象徵美好的未來能量無限。',
      color: '#e2363d', ink: '#ffffff', w: 404, h: 790,
      face: [0.45, 0.50, 0.38, 0.12], eye: [0.36, 0.50],
      // 握著未來之星的版本（tools/captain-held.py）；大戰動畫用 plainCut（空拳，星星在大絕招時才冒出來）
      cut: { w: 736, h: 918, face: [0.584,0.236,0.333,0.147], eye: [0.658,0.182], src: 'captain-star' },
      plainCut: { w: 680, h: 900 },
      mission: '讓技術自由開放，能被使用、研究和改進。',
      selfieLine: '我的任務是讓技術自由開放，能被使用、研究和改進！',
      alt: '紅色制服、戴墨鏡的開源隊長，一手握拳舉高，一手叉腰'
    },
    {
      id: 'keyboard', name: '人權鍵盤手', badge: '鍵', gearName: '數位人權鍵盤',
      gearDesc: '這個鍵盤能以每分鐘 400 字的速度快速輸入，面對各種網路霸凌與數位暴力皆能快速反擊。',
      color: '#2e9a4a', ink: '#ffffff', w: 570, h: 661,
      face: [0.45, 0.13, 0.15, 0.14], eye: [0.48, 0.105],
      cut: { w: 780, h: 900, face: [0.47,0.16,0.28,0.16], eye: [0.62,0.18] },
      mission: '守護數位人權，保障民眾權利。',
      selfieLine: '我的任務是守護數位人權，保障民眾權利！',
      alt: '綠色制服、戴眼鏡的章魚人權鍵盤手，嘟著嘴，用觸手抱著鍵盤'
    },
    {
      id: 'global', name: '國際連線貓', badge: '際', gearName: '小地球',
      gearDesc: '和未來之星相輔相成的裝備，能在運用留言集氣的能量之前，先吸收國際趨勢，確保來自各地的能量被使用在正確的地方。',
      color: '#f2a12e', ink: '#0F1923', w: 392, h: 389,
      face: [0.40, 0.28, 0.28, 0.21], eye: [0.48, 0.22],
      cut: { w: 731, h: 900, face: [0.375,0.21,0.3,0.16], eye: [0.57,0.185] },
      mission: '讓臺灣與世界交換經驗，讓我們做的事情在全球發光。',
      selfieLine: '我的任務是讓臺灣與世界交換經驗，讓我們做的事情在全球發光！',
      alt: '橘色制服的國際連線貓，開心大笑，一手托著小地球'
    }
  ];
  // 自拍道具：開源與數位人權的梗（assets/props/*.webp，由 tools/make-props.py 繪製）
  var PROPS = [
    { id: 'meat', name: '巨人肩膀上的一片肉', w: 360, h: 214 },
    { id: 'slippers', name: 'RMS 的臺灣特色拖鞋', w: 357, h: 360 },
    { id: 'kernel-book', name: 'Linus 的核心運動寶典', w: 303, h: 360 },
    { id: 'cathedral-book', name: 'Raymond 的教堂與市集書籍', w: 309, h: 360 },
    { id: 'cable', name: '奈米合金裝甲的海底纜線', w: 355, h: 225 },
    { id: 'usb', name: '切斷監控審查的 USB', w: 223, h: 360 },
    { id: 'forkmosa-bottle', name: 'Forkmosa 水壺', w: 201, h: 360 }
  ];
  var PROP_MAP = {};
  PROPS.forEach(function (p) { PROP_MAP[p.id] = p; });

  var CAT_MAP = {};
  CATS.forEach(function (c) { CAT_MAP[c.id] = c; });
  // 封閉怪獸也可以選來留言，但不露出真面目：一律用黑色迷霧＋問號表現（mysteryHTML）
  var BOSS = {
    id: 'boss', name: '封閉怪獸', badge: '？', gearName: '？？？', mystery: true,
    color: '#2a0f3d', ink: '#ffffff',
    cut: { w: 800, h: 1000, face: [0.5, 0.4, 0.3, 0.2], eye: [0.5, 0.38] },
    mission: '？？？',
    selfieLine: '我的任務是……這是秘密！',
    alt: '被黑色迷霧籠罩、看不清全貌的封閉怪獸，周圍飄著許多問號'
  };
  CAT_MAP.boss = BOSS;
  // 迷霧裡的問號：固定位置與大小，同一個畫面重複畫兩層也能完全重疊
  var MQ = [[18, 22, 22, 0], [62, 14, 30, 1.2], [80, 40, 18, 0.6], [30, 52, 40, 1.8], [56, 46, 54, 0.3], [12, 70, 20, 2.4],
            [74, 68, 26, 1.5], [44, 80, 22, 0.9], [88, 82, 16, 2.1], [38, 28, 16, 2.7], [66, 88, 18, 0.4], [22, 88, 14, 1.1]];
  function mysteryHTML(opts) {
    opts = opts || {};
    var alt = opts.decorative ? '' : (opts.alt || BOSS.alt);
    var q = MQ.map(function (m, i) {
      return '<span class="mq' + (i % 3 === 1 ? ' mq-pink' : i % 3 === 2 ? ' mq-lime' : '') + '" style="left:' + m[0] + '%;top:' + m[1] + '%;--s:' + m[2] + ';--d:' + m[3] + 's">?</span>';
    }).join('');
    return '<div class="mystery cat-art' + (opts.cls ? ' ' + opts.cls : '') + '"' +
      (opts.decorative ? ' aria-hidden="true"' : ' role="img" aria-label="' + esc(alt) + '"') + '><span class="mfog"></span>' + q + '</div>';
  }

  function st(w) { return 'stroke="' + INK + '" stroke-width="' + (w || SW) + '" stroke-linejoin="round" stroke-linecap="round"'; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

  /* ---------- 角色原圖 ---------- */
  // 大戰動畫的封閉怪獸（角色卡 06 去背並拆出鎖頭裝甲，tools/boss-locks.py 產生）
  function bossSrc(name) { return BASE + 'boss/' + name + '.webp'; }
  function cutoutSrc(id, plain) {
    var c = CAT_MAP[id];
    return BASE + 'cutouts/' + (c && c.cut && c.cut.src && !plain ? c.cut.src : id) + '.webp';
  }
  function charSrc(id) { return BASE + 'characters/' + id + '.webp'; }
  function selfieSrc(id) { return BASE + 'selfies/' + id + '.webp'; }
  // 選角卡畫像：完整角色卡圖（含編號與放射光背景），boss 為封閉怪獸
  function portraitSrc(id) { return BASE + 'cards/' + id + '.webp'; }
  // 選角卡能力值（1–5），RPG 常見的五項：生命、魔力、攻擊、防禦、速度
  var STAT_NAMES = ['HP', 'MP', 'ATK', 'DEF', 'SPD'];
  var STAT_LABELS = { HP: '生命', MP: '魔力', ATK: '攻擊', DEF: '防禦', SPD: '速度' };
  var STATS = {
    freedom: [3, 4, 5, 2, 4],   // 自由宣言擴大機喊話：攻擊型
    security: [5, 2, 2, 5, 2],  // 盾牌：坦克
    captain: [4, 3, 4, 4, 3],   // 隊長：攻守平均
    keyboard: [3, 5, 3, 3, 3],  // 鍵盤指令：法師
    global: [3, 4, 3, 2, 5]     // 連線全世界：速度型
  };
  function propSrc(id) { return BASE + 'props/' + id + '.webp'; }
  function catImg(id, opts) {
    opts = opts || {};
    var c = CAT_MAP[id];
    if (c.mystery) return mysteryHTML({ decorative: opts.decorative, alt: opts.alt });
    var alt = opts.decorative ? '' : (opts.alt || c.alt);
    // opts.cutout：改用去背角色卡圖（新版造型）
    // opts.plain：大戰動畫用的版本（開源隊長空拳）
    var dims = opts.plain && c.plainCut ? c.plainCut : c.cut;
    var src = opts.cutout ? cutoutSrc(c.id, opts.plain) : charSrc(c.id);
    var w = opts.cutout ? dims.w : c.w, h = opts.cutout ? dims.h : c.h;
    return '<img class="cat-art cat-' + c.id + '" src="' + src + '" width="' + w + '" height="' + h + '" style="--w:' + w + '" alt="' + esc(alt) + '"' +
      (opts.decorative ? ' aria-hidden="true"' : '') + ' decoding="async" draggable="false">';
  }

  /* ---------- 封閉怪獸（400 x 400） ---------- */
  function monsterSVG(opts) {
    opts = opts || {};
    var iris = uid('ir');
    var plug = function (x, y, rot) {
      return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')">' +
        '<rect x="-13" y="-10" width="26" height="22" rx="5" fill="#3a3650" ' + st(4.5) + '/>' +
        '<path d="M-6 12 v12 M6 12 v12" ' + st(5) + '/></g>';
    };
    var cable = function (d, cls) {
      return '<g class="m-cable ' + (cls || '') + '"><path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="18" stroke-linecap="round"/>' +
        '<path d="' + d + '" fill="none" stroke="#4b4566" stroke-width="10" stroke-linecap="round"/></g>';
    };
    var lock = function (x, y, s, cls) {
      return '<g class="m-lock ' + (cls || '') + '" transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' +
        '<path d="M-14 -4 V-14 A14 14 0 0 1 14 -14 V-4" fill="none" stroke="' + INK + '" stroke-width="12"/>' +
        '<path d="M-14 -4 V-14 A14 14 0 0 1 14 -14 V-4" fill="none" stroke="#a9aec8" stroke-width="6"/>' +
        '<rect x="-22" y="-6" width="44" height="36" rx="7" fill="#8d92b0" ' + st() + '/>' +
        '<rect x="-16" y="-1" width="32" height="5" rx="2" fill="#c3c7de"/>' +
        '<circle cx="0" cy="11" r="5" fill="' + INK + '"/><path d="M0 12 v10" ' + st(5) + '/></g>';
    };
    return '<svg class="monster-svg" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + (opts.alt || '封閉怪獸：黑箱身體、一顆大監控眼、鎖頭裝甲，拖著斷掉的網路線與插頭觸手') + '">' +
      // 觸手（網路線與插頭）
      '<g class="m-tentacles">' +
      cable('M120 250 Q60 260 52 310 Q46 350 20 360', 't1') + plug(18, 362, 40) +
      cable('M118 200 Q50 180 40 130 Q34 98 8 92', 't2') +
      '<path d="M6 92 l-8 -10 l10 2 l-6 -12" fill="none" stroke="#D7DCF0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      cable('M282 250 Q340 262 350 312 Q356 348 384 356', 't3') + plug(386, 358, -40) +
      cable('M284 190 Q352 170 360 120 Q364 92 392 82', 't4') +
      '<path d="M394 82 l8 -10 l-10 3 l6 -12" fill="none" stroke="#D7DCF0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</g>' +
      // 腳
      '<rect x="128" y="316" width="52" height="54" rx="12" fill="#262238" ' + st(6) + '/>' +
      '<rect x="220" y="316" width="52" height="54" rx="12" fill="#262238" ' + st(6) + '/>' +
      // 黑箱身體
      '<g class="m-body">' +
      '<path d="M108 84 L132 58 H304 L292 84Z" fill="#3b3557" ' + st(6) + '/>' +
      '<path d="M292 84 L304 58 V300 L292 328Z" fill="#14111f" ' + st(6) + '/>' +
      '<rect x="100" y="84" width="192" height="244" rx="16" fill="#221e33" ' + st(7) + '/>' +
      '<path d="M116 104 H160" stroke="#4a4466" stroke-width="5" stroke-linecap="round"/>' +
      // 通風口嘴
      '<g stroke="#4a4466" stroke-width="6" stroke-linecap="round"><path d="M150 286 H242"/><path d="M150 300 H242"/></g>' +
      // 大眼睛
      '<circle cx="196" cy="168" r="60" fill="#ffffff" ' + st(7) + '/>' +
      '<radialGradient id="' + iris + '"><stop offset="0" stop-color="#ff4f8f"/><stop offset="1" stop-color="#CE0058"/></radialGradient>' +
      '<g class="m-pupil"><circle cx="196" cy="174" r="30" fill="url(#' + iris + ')" ' + st(5) + '/>' +
      '<circle cx="196" cy="174" r="13" fill="' + INK + '"/>' +
      '<circle cx="206" cy="162" r="6" fill="#fff"/></g>' +
      '<path class="m-lid" d="M132 150 Q196 100 262 150 L262 104 H132Z" fill="#221e33" ' + st(7) + '/>' +
      '<path d="M128 124 L176 140 M264 124 L216 140" ' + st(8) + '/>' +
      // 鎖頭裝甲
      lock(112, 232, 0.95, 'l1') + lock(280, 230, 0.95, 'l2') + lock(196, 250, 0.8, 'l3') +
      '</g></svg>';
  }

  /* ---------- 城市天際線 ---------- */
  function citySVG() {
    var b = '';
    var xs = [0, 60, 104, 170, 214, 280, 330, 396, 440, 510, 560, 620, 680, 730, 800, 850, 910];
    for (var i = 0; i < xs.length; i++) {
      var w = 40 + (i * 37) % 30;
      var h = 70 + (i * 53) % 110;
      b += '<rect x="' + xs[i] + '" y="' + (240 - h) + '" width="' + w + '" height="' + h + '" fill="#242751" stroke="' + INK + '" stroke-width="4"/>';
      for (var wy = 240 - h + 12; wy < 228; wy += 18) {
        for (var wx = xs[i] + 8; wx < xs[i] + w - 8; wx += 12) {
          if ((wx * 7 + wy * 3) % 5 < 3) b += '<rect class="win" x="' + wx + '" y="' + wy + '" width="5" height="8" fill="#D7DCF0" fill-opacity="0.75"/>';
        }
      }
    }
    return '<svg class="city-svg" viewBox="0 0 960 240" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + b + '</svg>';
  }

  /* ---------- 復古打字機 ---------- */
  function typewriterSVG() {
    var keys = '';
    var rows = [[9, 66], [8, 78], [7, 90]];
    rows.forEach(function (r, ri) {
      var n = r[0];
      var start = 160 - (n - 1) * 15;
      for (var i = 0; i < n; i++) {
        keys += '<g class="tw-key"><circle cx="' + (start + i * 30) + '" cy="' + (130 + ri * 22) + '" r="10" fill="#FFFFFF" ' + st(3.5) + '/></g>';
      }
    });
    return '<svg class="typewriter-svg" viewBox="0 0 320 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="復古打字機">' +
      '<g class="tw-carriage"><rect x="22" y="14" width="276" height="34" rx="16" fill="#0F1923" ' + st() + '/>' +
      '<rect x="6" y="20" width="20" height="22" rx="6" fill="#D7DCF0" ' + st(4) + '/>' +
      '<rect x="294" y="20" width="20" height="22" rx="6" fill="#D7DCF0" ' + st(4) + '/>' +
      '<path d="M40 31 H280" stroke="#39347F" stroke-width="4"/></g>' +
      '<path d="M40 56 H280 L304 200 Q304 210 294 210 H26 Q16 210 16 200Z" fill="#6450DC" ' + st() + '/>' +
      '<path d="M40 56 H280 L286 94 H34Z" fill="#4B3BB5" ' + st(4) + '/>' +
      '<rect x="112" y="64" width="96" height="18" rx="4" fill="#0F1923"/>' +
      '<text x="160" y="77.5" text-anchor="middle" font-size="11" font-weight="700" font-family="Roboto Slab, monospace" fill="#D7DCF0">OCF-50</text>' +
      keys +
      '<rect class="tw-key" x="96" y="186" width="128" height="14" rx="7" fill="#FFFFFF" ' + st(3.5) + '/>' +
      '</svg>';
  }

  /* ---------- 拍立得相機 ---------- */
  function cameraSVG() {
    var stripes = '<rect x="104" y="22" width="30" height="132" fill="#6450DC"/><rect x="134" y="22" width="18" height="132" fill="#D7DCF0"/>';
    return '<svg class="camera-svg" viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="拍立得相機">' +
      '<rect x="14" y="22" width="272" height="150" rx="24" fill="#FFFFFF" ' + st(6) + '/>' +
      stripes +
      '<path d="M14 154 H286 V160 Q286 172 274 172 H26 Q14 172 14 160Z" fill="#0F1923" ' + st(6) + '/>' +
      '<rect x="64" y="160" width="172" height="7" rx="3" fill="#000"/>' +
      '<circle cx="150" cy="88" r="46" fill="#0F1923" ' + st(6) + '/>' +
      '<circle cx="150" cy="88" r="28" fill="#6450DC" ' + st(5) + '/>' +
      '<circle cx="140" cy="78" r="8" fill="#fff" fill-opacity="0.75"/>' +
      '<rect class="cam-flash" x="214" y="38" width="52" height="26" rx="6" fill="#D7DCF0" ' + st(5) + '/>' +
      '<circle cx="46" cy="52" r="12" fill="#CE0058" ' + st(5) + '/>' +
      '</svg>';
  }

  /* ---------- 品牌輔助圖形（OCF 品牌識別規範第 32–37 頁） ---------- */
  // 「呼應」：層層堆疊、往右下聚集的底線
  function echoSVG(color, seed) {
    var W = 400, H = 300, rows = 30, bars = '';
    var r = seed || 7;
    var rnd = function () { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    for (var i = 0; i < rows; i++) {
      var y = i * (H / rows);
      var density = i / rows;                 // 越往下越密
      var n = 1 + Math.floor(density * 5 + rnd() * 2);
      for (var k = 0; k < n; k++) {
        var len = 14 + rnd() * 46 * (0.4 + density);
        var x = W - (rnd() * (W * (0.25 + density * 0.75))) - len;
        bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + len.toFixed(1) + '" height="4" fill="' + color + '"/>';
      }
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMaxYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + bars + '</svg>';
  }
  // 「未完」：一段段往上爬升、尚未完成的底線
  function upliftSVG(color) {
    var W = 1200, H = 90, steps = 26, seg = W / steps, d = '';
    for (var i = 0; i < steps; i++) {
      var y = H - 8 - i * ((H - 16) / steps);
      d += '<rect x="' + (i * seg).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (seg - 6).toFixed(1) + '" height="4" fill="' + color + '"/>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + d + '</svg>';
  }

  var api = {
    echoSVG: echoSVG, upliftSVG: upliftSVG,
    CATS: CATS, CAT_MAP: CAT_MAP, INK: INK,
    PROPS: PROPS, PROP_MAP: PROP_MAP, propSrc: propSrc,
    catImg: catImg, charSrc: charSrc, cutoutSrc: cutoutSrc, mysteryHTML: mysteryHTML, BOSS: BOSS, bossSrc: bossSrc, selfieSrc: selfieSrc, portraitSrc: portraitSrc, STATS: STATS, STAT_NAMES: STAT_NAMES, STAT_LABELS: STAT_LABELS,
    monsterSVG: monsterSVG, citySVG: citySVG, typewriterSVG: typewriterSVG, cameraSVG: cameraSVG
  };
  root.CatArt = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
