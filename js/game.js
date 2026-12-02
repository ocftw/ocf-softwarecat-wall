/*
 * 軟體貓戰隊｜三題大哉問連打小遊戲
 * 每題 6 秒，連打 K（或按畫面上的 K 鍵）讓進度條往左邊的選項推進，每按一下 +2。
 * 三題結束後顯示全黑結果畫面，再接大戰動畫。
 */
(function () {
  'use strict';
  var ART = window.CatArt;

  var DURATION = 6;    // 每題秒數
  var STEP = 2;        // 每按一下增加的百分比
  var BOSS_PRESSES = 3; // 選封閉怪獸時：每題從 100% 開始，每按 3 下才降 1%
  // a = 進度條左端（連打推往這邊），b = 右端；result 依數值由高到低對應三種結果
  var QUESTIONS = [
    { q: '網路言論應該完全自由不受管制嗎？', a: '自由', b: '不自由',
      result: ['網路言論完全自由', '網路言論有一些規範', '網路言論受到嚴格管制'] },
    { q: '世界上應該只有開源軟體而沒有閉源嗎？', a: '開源', b: '閉源',
      result: ['所有軟體都是開源的', '開源和閉源軟體並存', '軟體幾乎都是閉源的'] },
    { q: '政府掌握的資料，應該全部開放給大家使用嗎？', a: '開放', b: '不開放',
      result: ['政府資料全部開放', '政府資料只開放一部分', '政府資料都鎖在抽屜裡'] }
  ];

  var root, opts, cat, idx, value, timer, endAt, running, values, keyHandler, returnFocus, presses;
  var reduce = function () { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  function $(s) { return root.querySelector(s); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function open(o) {
    opts = o || {};
    cat = ART.CAT_MAP[opts.cat] || ART.CATS[0];
    root = document.getElementById('game');
    returnFocus = document.activeElement;
    values = [];
    idx = -1;
    root.innerHTML = '';
    root.style.setProperty('--cc', 'var(--c-' + cat.id + ')');
    root.hidden = false;
    document.body.style.overflow = 'hidden';
    keyHandler = onKey;
    document.addEventListener('keydown', keyHandler);
    showIntro();
  }

  function close() {
    stopTimer();
    document.removeEventListener('keydown', keyHandler);
    root.hidden = true;
    root.innerHTML = '';
    document.body.style.overflow = '';
  }

  /* ---------- 開場說明 ---------- */
  function showIntro() {
    var box = el('div', 'gm-intro');
    box.appendChild(el('h2', 'gm-intro-title', '準備開戰...'));
    box.appendChild(el('p', 'gm-intro-text', '按 K 開始進行'));
    box.appendChild(el('p', 'gm-intro-text', '全程按 K'));
    var go = el('button', 'btn btn-primary btn-big gm-start', '開始');
    go.setAttribute('aria-label', '開始（也可以按鍵盤 K）');
    go.type = 'button';
    go.addEventListener('click', nextQuestion);
    box.appendChild(go);
    var skip = el('button', 'gm-skip', '略過小遊戲');
    skip.type = 'button';
    skip.addEventListener('click', function () { close(); if (opts.onSkip) opts.onSkip(); });
    root.appendChild(skip);
    var art = el('div', 'gm-intro-cat');
    art.innerHTML = ART.catImg(cat.id, { cutout: true, decorative: true });
    root.appendChild(art);
    root.appendChild(box);
    go.focus();
  }

  /* ---------- 每一題 ---------- */
  function nextQuestion() {
    idx++;
    if (idx >= QUESTIONS.length) { showResult(); return; }
    var Q = QUESTIONS[idx];
    value = cat.mystery ? 100 : 0;
    presses = 0;
    root.innerHTML = '';
    var stage = el('div', 'gm-stage');
    var hero = el('div', 'gm-hero');
    hero.innerHTML = ART.catImg(cat.id, { cutout: true, decorative: true });
    stage.appendChild(hero);

    var panel = el('div', 'gm-panel');
    var top = el('div', 'gm-top');
    top.appendChild(el('span', 'gm-step', '第 ' + (idx + 1) + '／' + QUESTIONS.length + ' 題'));
    var clock = el('span', 'gm-clock'); clock.setAttribute('aria-hidden', 'true');
    clock.appendChild(el('b', null, String(DURATION)));
    clock.appendChild(document.createTextNode(' 秒'));
    top.appendChild(clock);
    panel.appendChild(top);
    var h = el('h2', 'gm-q', Q.q); h.id = 'gm-q';
    panel.appendChild(h);

    var bar = el('div', 'gm-bar');
    bar.setAttribute('role', 'meter');
    bar.setAttribute('aria-labelledby', 'gm-q');
    bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(value));
    var track = el('div', 'gm-track');
    var fill = el('div', 'gm-fill');
    fill.style.transform = 'scaleX(' + (value / 100) + ')';
    track.appendChild(fill);
    var pct = el('span', 'gm-pct', Q.a + ' ' + value + '%');
    track.appendChild(pct);
    bar.appendChild(track);
    var ends = el('div', 'gm-ends');
    ends.appendChild(el('span', 'gm-end gm-end-a', (cat.mystery ? '' : '← ') + Q.a));
    ends.appendChild(el('span', 'gm-end gm-end-b', Q.b + (cat.mystery ? ' →' : '')));
    bar.appendChild(ends);
    panel.appendChild(bar);

    var kb = el('button', 'gm-k', 'K');
    kb.type = 'button';
    kb.setAttribute('aria-label', '推往「' + (cat.mystery ? Q.b : Q.a) + '」（也可以連打鍵盤 K）');
    kb.addEventListener('pointerdown', function (e) { e.preventDefault(); press(); });
    kb.addEventListener('click', function (e) { if (e.detail === 0) press(); }); // 鍵盤 Enter／空白鍵觸發
    panel.appendChild(kb);
    panel.appendChild(el('p', 'gm-hint', cat.mystery ? '連打 K！每 ' + BOSS_PRESSES + ' 下才推動 1%……' : '連打 K！'));
    var live = el('p', 'sr-only'); live.setAttribute('aria-live', 'polite'); live.className = 'sr-only gm-live';
    live.textContent = '第 ' + (idx + 1) + ' 題：' + Q.q + (cat.mystery ? '從「' + Q.a + '」100% 開始，連打 K 推往「' + Q.b + '」，每 ' + BOSS_PRESSES + ' 下降 1%，' : '連打 K 推往「' + Q.a + '」，') + DURATION + ' 秒。';
    panel.appendChild(live);
    stage.appendChild(panel);
    root.appendChild(stage);
    kb.focus({ preventScroll: true });

    running = true;
    endAt = Date.now() + DURATION * 1000;
    tick();
  }

  function tick() {
    var left = Math.max(0, endAt - Date.now());
    var c = $('.gm-clock b'); if (c) c.textContent = String(Math.ceil(left / 1000));
    var clock = $('.gm-clock'); if (clock) clock.classList.toggle('hurry', left <= 3000);
    if (left <= 0) { timeUp(); return; }
    timer = setTimeout(tick, 100);
  }
  function stopTimer() { clearTimeout(timer); timer = null; running = false; }

  function press() {
    if (!running) return;
    presses++;
    if (cat.mystery) { if (presses % BOSS_PRESSES === 0) value = Math.max(0, value - 1); }
    else value = Math.min(100, value + STEP);
    var Q = QUESTIONS[idx];
    var fill = $('.gm-fill'); if (fill) fill.style.transform = 'scaleX(' + (value / 100) + ')';
    var pct = $('.gm-pct'); if (pct) pct.textContent = Q.a + ' ' + value + '%';
    var bar = $('.gm-bar'); if (bar) bar.setAttribute('aria-valuenow', String(value));
    var hero = $('.gm-hero');
    if (hero && !reduce()) { hero.classList.remove('hit'); void hero.offsetWidth; hero.classList.add('hit'); }
    var kb = $('.gm-k'); if (kb) { kb.classList.remove('down'); void kb.offsetWidth; kb.classList.add('down'); }
  }

  function onKey(e) {
    if (e.key && e.key.toLowerCase() === 'k' && !e.repeat && !e.isComposing) {
      e.preventDefault();
      if (running) press();
      else { var s = root.querySelector('.gm-start'); if (s) s.click(); }
    } else if (e.key === 'Escape' && root.querySelector('.gm-result')) {
      toBattle();
    }
  }

  function timeUp() {
    stopTimer();
    values.push(value);
    var Q = QUESTIONS[idx];
    var flash = el('div', 'gm-timeup');
    flash.appendChild(el('p', 'gm-timeup-t', '時間到！'));
    flash.appendChild(el('p', 'gm-timeup-v', Q.a + ' ' + value + '%　' + Q.b + ' ' + (100 - value) + '%'));
    root.appendChild(flash);
    var live = $('.gm-live'); if (live) live.textContent = '時間到！' + Q.a + ' ' + value + '%。';
    setTimeout(nextQuestion, reduce() ? 900 : 1500);
  }

  /* ---------- 結果：全黑畫面＋字幕浮出 ---------- */
  function resultText() {
    return QUESTIONS.map(function (Q, i) {
      var v = values[i] || 0;
      return Q.result[v >= 67 ? 0 : v >= 34 ? 1 : 2];
    });
  }

  function showResult() {
    root.innerHTML = '';
    var box = el('div', 'gm-result');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', '小遊戲結果');
    // 直接列出三題結果：每題一條進度條（左邊答案 x%／右邊答案 y%）
    var res = el('div', 'gm-line gm-results');
    res.style.setProperty('--d', '0.4s');
    QUESTIONS.forEach(function (Q, k) {
      var v = values[k] || 0;
      var row = el('div', 'gm-res');
      row.setAttribute('role', 'img');
      row.setAttribute('aria-label', Q.q + Q.a + ' ' + v + '%，' + Q.b + ' ' + (100 - v) + '%');
      var lab = el('div', 'gm-res-lab');
      lab.appendChild(el('b', 'gm-res-a', Q.a + ' ' + v + '%'));
      lab.appendChild(el('span', 'gm-res-b', Q.b + ' ' + (100 - v) + '%'));
      row.appendChild(lab);
      var tr = el('div', 'gm-res-track');
      var fl = el('div', 'gm-res-fill'); fl.style.setProperty('--v', v / 100);
      tr.appendChild(fl);
      row.appendChild(tr);
      res.appendChild(row);
    });
    box.appendChild(res);
    var lines = [
      ['gm-r3', '這是你想像中的世界嗎？'],
      ['gm-r4', '是大家想像中的未來嗎？'],
      ['gm-r5', '請支持 OCF 讓更多討論發生']
    ];
    lines.forEach(function (l, i) {
      var p = el('p', 'gm-line ' + l[0], l[1]);
      p.style.setProperty('--d', (1.8 + i * 1.3) + 's');
      box.appendChild(p);
    });
    var acts = el('div', 'gm-line gm-acts');
    acts.style.setProperty('--d', (1.8 + lines.length * 1.3) + 's');
    var battle = el('button', 'btn btn-battle', '看軟體貓大戰怪獸');
    battle.type = 'button';
    battle.addEventListener('click', toBattle);
    var ocf = el('a', 'btn btn-ghost gm-ocf', '支持更多');
    ocf.href = 'https://neti.cc/0waZmWj'; ocf.target = '_blank'; ocf.rel = 'noopener';
    acts.appendChild(battle); acts.appendChild(ocf);
    box.appendChild(acts);
    root.appendChild(box);
    var live = el('p', 'sr-only'); live.setAttribute('aria-live', 'polite');
    root.appendChild(live);
    setTimeout(function () { live.textContent = QUESTIONS.map(function (Q, k) { var v = values[k] || 0; return Q.a + ' ' + v + '%，' + Q.b + ' ' + (100 - v) + '%。'; }).join('') + lines.map(function (l) { return l[1]; }).join(' '); }, 300);
    setTimeout(function () { battle.focus({ preventScroll: true }); }, reduce() ? 100 : (1.8 + lines.length * 1.3) * 1000);
  }

  function toBattle() {
    var res = { values: values.slice(), text: resultText() };
    close();
    if (opts.onDone) opts.onDone(res);
  }

  window.CatGame = { open: open, close: close, QUESTIONS: QUESTIONS };
})();
