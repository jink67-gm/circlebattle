/* ============================================================
   서클 배틀 - 미션 모드 미니게임 (task.js)
   ------------------------------------------------------------
   교사가 [게임 모드: 미션 모드]를 고르면 에너지 터미널에서 수학 문제 대신
   10초 안팎의 간단한 미니게임을 합니다. 성공하면 수학 문제 정답과 같은 보상
   (스킬 LEVEL +1 / LEVEL 3 MAX 뒤에는 TEAM BOOST)을 받습니다.

   미니게임 4가지 (하나씩 돌아가며, 같은 것이 연달아 나오지 않게)
     order   숫자 순서대로 누르기      1 → 2 → 3 … (틀리면 처음부터는 아니고 창이 흔들림)
     catch   움직이는 에너지 잡기      톡톡 튀어 다니는 에너지 구슬을 정해진 수만큼 누르기
     timing  타이밍 맞춰 멈추기        왔다 갔다 하는 바늘이 초록 칸에 있을 때 [멈춰!]
     charge  연타 충전                 버튼을 빠르게 눌러 에너지 막대를 가득 채우기

   레벨이 오를수록 조금씩 어려워짐 (개수·속도) — 그래도 누구나 할 수 있을 만큼
   결과 모양은 수학 미션(mission.js)과 같아서 game.js 의 보상 처리를 그대로 씁니다.
     { correct, hintShown: false, wrongCount, timeSec, reward: null, question: { id, type, category: 'task', ... } }
   ============================================================ */

const Task = (function () {
  const KINDS = ['order', 'catch', 'timing', 'charge'];
  const INFO = {
    order:  { title: '숫자 순서대로 누르기', help: '1부터 차례대로 빠르게 눌러요' },
    catch:  { title: '에너지 구슬 잡기', help: '튀어 다니는 에너지 구슬을 눌러요' },
    timing: { title: '타이밍 맞추기', help: '바늘이 초록 칸에 오면 [멈춰!]' },
    charge: { title: '연타 충전', help: '버튼을 빠르게 눌러 막대를 가득!' },
  };
  const el = {};
  let cur = null;          // 지금 하는 미니게임 { kind, lv, t0, limit, ... }
  let onFinish = null, onClose = null;
  let raf = 0;
  let lastKind = null;
  let hurtTimer = null;

  function init() {
    el.panel = document.getElementById('task-panel');
    el.title = document.getElementById('task-title');
    el.count = document.getElementById('task-count');
    el.goal = document.getElementById('task-goal');
    el.help = document.getElementById('task-help');
    el.stage = document.getElementById('task-stage');
    el.fill = document.getElementById('task-timer-fill');
    el.left = document.getElementById('task-timer-text');
    el.feedback = document.getElementById('task-feedback');
    el.close = document.getElementById('task-close');
    el.close.addEventListener('click', () => close(false));
    window.addEventListener('keydown', onKey, true);
  }

  // PC 키보드: 숫자(순서) · 스페이스/엔터(멈춰·연타) · Esc 닫기
  function onKey(e) {
    if (!cur) return;
    if (typeof Settings !== 'undefined' && Settings.isOpen()) return;
    if (e.code === 'Escape') { close(false); e.preventDefault(); e.stopPropagation(); return; }
    if (cur.done) return;
    const d = e.code.match(/^(Digit|Numpad)(\d)$/);
    if (d && cur.kind !== 'order') { e.stopPropagation(); return; } // 숫자 키는 순서 게임에서만 (캐릭터 시험 키와 겹치지 않게)
    if (d && cur.kind === 'order') {
      const n = Number(d[2]);
      const b = cur.btns && cur.btns.find((x) => Number(x.dataset.n) === n && !x.disabled);
      if (b) b.click();
      e.preventDefault(); e.stopPropagation();
      return;
    }
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
      // 버튼에 초점이 있으면 브라우저가 알아서 누름(click) → 두 번 세지 않게
      if (document.activeElement && el.stage.contains(document.activeElement)) { e.stopPropagation(); return; }
      if (cur.kind === 'timing') { stopNeedle(); e.preventDefault(); e.stopPropagation(); }
      else if (cur.kind === 'charge') { pump(); e.preventDefault(); e.stopPropagation(); }
    }
    // 게임 키(WASD 등)는 막음 — 미션 중에는 움직이지 않음
    if (/^Key[A-Z]$/.test(e.code) || e.code.startsWith('Arrow')) e.stopPropagation();
  }

  function pickKind() {
    const pool = KINDS.filter((k) => k !== lastKind);
    const k = pool[Math.floor(Math.random() * pool.length)];
    lastKind = k;
    return k;
  }

  /**
   * @param info  { used, limit, goal, level, dock }
   * @param handlers { onFinish(result), onClose() }
   */
  function open(info, handlers) {
    if (cur) return;
    onFinish = handlers.onFinish;
    onClose = handlers.onClose;
    const kind = pickKind();
    const lv = Math.max(0, Math.min(3, info.level | 0));
    cur = { kind, lv, t0: performance.now(), limit: 0, wrong: 0, done: false, info };
    el.panel.hidden = false;
    el.panel.className = '';
    if (info.dock) el.panel.classList.add('dock-' + info.dock);
    el.title.textContent = 'ENERGY MISSION';
    el.count.textContent = '미션 ' + (info.used + 1) + ' / ' + info.limit;
    el.goal.textContent = info.goal || '';
    el.goal.hidden = !info.goal;
    el.help.innerHTML = '<b>' + INFO[kind].title + '</b> · ' + INFO[kind].help;
    el.feedback.textContent = '';
    el.feedback.className = '';
    el.stage.innerHTML = '';
    el.stage.className = 'ts-' + kind;
    ({ order: setupOrder, catch: setupCatch, timing: setupTiming, charge: setupCharge })[kind]();
    if (typeof AudioManager !== 'undefined') AudioManager.playSFX('mission-open');
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function elapsed() { return (performance.now() - cur.t0) / 1000; }

  function loop() {
    if (!cur) return;
    const t = elapsed();
    if (!cur.done) {
      const left = Math.max(0, cur.limit - t);
      el.fill.style.transform = 'scaleX(' + (left / cur.limit).toFixed(3) + ')';
      el.left.textContent = Math.ceil(left) + '초';
      if (cur.tick) cur.tick(t);
      if (left <= 0 && !cur.done) finish(false, '시간이 끝났어요');
    }
    raf = requestAnimationFrame(loop);
  }

  // ---------------- 1) 숫자 순서대로 ----------------
  function setupOrder() {
    const n = 5 + Math.min(3, cur.lv); // 5 · 6 · 7 · 8개
    cur.limit = 9 + cur.lv;
    cur.next = 1;
    cur.total = n;
    const nums = [];
    for (let i = 1; i <= n; i++) nums.push(i);
    shuffle(nums);
    const grid = document.createElement('div');
    grid.className = 'to-grid';
    cur.btns = nums.map((v) => {
      const b = document.createElement('button');
      b.className = 'to-btn';
      b.textContent = v;
      b.dataset.n = v;
      b.style.setProperty('--tilt', ((Math.random() - 0.5) * 14).toFixed(1) + 'deg');
      b.addEventListener('click', () => pressOrder(b));
      grid.appendChild(b);
      return b;
    });
    el.stage.appendChild(grid);
    progress('다음: ' + cur.next);
  }
  function pressOrder(b) {
    if (!cur || cur.done || b.disabled) return;
    if (Number(b.dataset.n) === cur.next) {
      b.disabled = true;
      b.classList.add('ok');
      sfx('key');
      cur.next++;
      if (cur.next > cur.total) finish(true);
      else progress('다음: ' + cur.next);
    } else {
      cur.wrong++;
      shake();
      sfx('math-wrong', 0.5);
      progress(cur.next + '번을 찾아요!');
    }
  }

  // ---------------- 2) 움직이는 에너지 구슬 잡기 ----------------
  function setupCatch() {
    cur.limit = 10;
    cur.need = 5 + Math.min(2, cur.lv);        // 5 · 6 · 7개
    cur.got = 0;
    cur.hop = Math.max(0.75, 1.15 - cur.lv * 0.12); // 구슬이 다른 곳으로 옮겨 가는 간격 (초)
    const field = document.createElement('div');
    field.className = 'tc-field';
    const orb = document.createElement('button');
    orb.className = 'tc-orb';
    orb.textContent = '⚡';
    orb.addEventListener('click', hitOrb);
    field.addEventListener('click', (e) => { if (e.target === field) missOrb(); });
    field.appendChild(orb);
    el.stage.appendChild(field);
    cur.orb = orb;
    cur.field = field;
    cur.hopAt = 0;
    moveOrb(0);
    cur.tick = (t) => { if (t >= cur.hopAt) moveOrb(t); };
    progress('0 / ' + cur.need);
  }
  function moveOrb(t) {
    cur.hopAt = t + cur.hop;
    const x = 8 + Math.random() * 74, y = 10 + Math.random() * 68;
    cur.orb.style.left = x + '%';
    cur.orb.style.top = y + '%';
    cur.orb.classList.remove('pop');
    void cur.orb.offsetWidth;
    cur.orb.classList.add('pop');
  }
  function hitOrb() {
    if (!cur || cur.done || cur.kind !== 'catch') return;
    cur.got++;
    sfx('key');
    progress(cur.got + ' / ' + cur.need);
    if (cur.got >= cur.need) { finish(true); return; }
    moveOrb(elapsed());
  }
  function missOrb() {
    if (!cur || cur.done) return;
    cur.wrong++;
  }

  // ---------------- 3) 타이밍 맞춰 멈추기 ----------------
  function setupTiming() {
    cur.limit = 12;
    cur.need = 3;                                     // 3번 성공
    cur.got = 0;
    cur.speed = 0.75 + cur.lv * 0.12;                 // 바늘 속도 (막대 길이/초)
    cur.zoneW = Math.max(0.16, 0.24 - cur.lv * 0.025); // 초록 칸 너비
    cur.pos = 0; cur.dir = 1; cur.lastT = 0;
    const bar = document.createElement('div');
    bar.className = 'tt-bar';
    const zone = document.createElement('div');
    zone.className = 'tt-zone';
    const needle = document.createElement('div');
    needle.className = 'tt-needle';
    bar.appendChild(zone);
    bar.appendChild(needle);
    const dots = document.createElement('div');
    dots.className = 'tt-dots';
    for (let i = 0; i < cur.need; i++) dots.appendChild(document.createElement('i'));
    const btn = document.createElement('button');
    btn.className = 'tt-stop';
    btn.textContent = '멈춰!';
    btn.addEventListener('click', stopNeedle);
    el.stage.appendChild(dots);
    el.stage.appendChild(bar);
    el.stage.appendChild(btn);
    cur.zone = zone; cur.needle = needle; cur.dots = dots;
    placeZone();
    cur.tick = (t) => {
      const dt = Math.min(0.05, t - cur.lastT);
      cur.lastT = t;
      if (cur.pause > t) return;
      cur.pos += cur.dir * cur.speed * dt;
      if (cur.pos > 1) { cur.pos = 2 - cur.pos; cur.dir = -1; }
      if (cur.pos < 0) { cur.pos = -cur.pos; cur.dir = 1; }
      cur.needle.style.left = (cur.pos * 100).toFixed(2) + '%';
    };
    progress('0 / ' + cur.need);
  }
  function placeZone() {
    // 바늘에서 조금 떨어진 곳에 초록 칸
    let z0;
    do { z0 = 0.05 + Math.random() * (0.9 - cur.zoneW); } while (Math.abs(z0 + cur.zoneW / 2 - cur.pos) < 0.25);
    cur.z0 = z0;
    cur.zone.style.left = (z0 * 100).toFixed(1) + '%';
    cur.zone.style.width = (cur.zoneW * 100).toFixed(1) + '%';
  }
  function stopNeedle() {
    if (!cur || cur.done || cur.kind !== 'timing') return;
    const now = performance.now();
    if (now - (cur.lastStop || 0) < 200) return; // 너무 빨리 마구 누르지 않게
    cur.lastStop = now;
    const pad = 0.025; // 바늘 두께만큼은 봐줌
    const ok = cur.pos >= cur.z0 - pad && cur.pos <= cur.z0 + cur.zoneW + pad;
    const t = elapsed();
    cur.pause = t + 0.35; // 멈춘 자리를 잠깐 보여줌
    if (ok) {
      cur.dots.children[cur.got].classList.add('on');
      cur.got++;
      sfx('key');
      progress(cur.got + ' / ' + cur.need);
      cur.needle.classList.add('hit');
      setTimeout(() => cur && cur.needle && cur.needle.classList.remove('hit'), 300);
      if (cur.got >= cur.need) { finish(true); return; }
      setTimeout(() => { if (cur && !cur.done) placeZone(); }, 350);
    } else {
      cur.wrong++;
      shake();
      sfx('math-wrong', 0.5);
    }
  }

  // ---------------- 4) 연타 충전 ----------------
  function setupCharge() {
    cur.limit = 8;
    cur.need = 18 + cur.lv * 3;   // 18 · 21 · 24 · 27번
    cur.got = 0;
    cur.drain = 1.2;              // 가만히 있으면 1초에 이만큼 빠짐 (계속 눌러야 함)
    cur.lastT = 0;
    const bar = document.createElement('div');
    bar.className = 'tg-bar';
    const fill = document.createElement('i');
    bar.appendChild(fill);
    const btn = document.createElement('button');
    btn.className = 'tg-btn';
    btn.innerHTML = '⚡<small>빠르게 눌러요!</small>';
    btn.addEventListener('click', pump);
    el.stage.appendChild(bar);
    el.stage.appendChild(btn);
    cur.fillEl = fill;
    cur.btn = btn;
    cur.tick = (t) => {
      const dt = Math.min(0.05, t - cur.lastT);
      cur.lastT = t;
      cur.got = Math.max(0, cur.got - cur.drain * dt);
      cur.fillEl.style.transform = 'scaleX(' + Math.min(1, cur.got / cur.need).toFixed(3) + ')';
    };
    progress('0%');
  }
  function pump() {
    if (!cur || cur.done || cur.kind !== 'charge') return;
    cur.got += 1;
    cur.btn.classList.remove('bump');
    void cur.btn.offsetWidth;
    cur.btn.classList.add('bump');
    if (Math.floor(cur.got) % 3 === 0) sfx('key', 0.6);
    const pct = Math.min(100, Math.round(cur.got / cur.need * 100));
    progress(pct + '%');
    cur.fillEl.style.transform = 'scaleX(' + Math.min(1, cur.got / cur.need).toFixed(3) + ')';
    if (cur.got >= cur.need) finish(true);
  }

  // ---------------- 공통 ----------------
  function progress(text) { el.feedback.textContent = text; }

  function finish(ok, why) {
    if (!cur || cur.done) return;
    cur.done = true;
    const timeSec = elapsed();
    el.panel.classList.add(ok ? 'solved' : 'failed');
    el.feedback.textContent = ok ? '미션 성공!' : (why || '아쉬워요!');
    el.feedback.className = ok ? 'ok' : 'no';
    sfx(ok ? 'math-correct' : 'math-wrong');
    const kind = cur.kind;
    const result = {
      correct: ok, hintShown: false, wrongCount: cur.wrong | 0, timeSec, reward: null, failed: ok ? null : 'timeout',
      question: { id: 'task-' + kind + '-' + Date.now().toString(36), type: 0, category: 'task', difficulty: cur.lv,
        text: INFO[kind].title, answerText: ok ? '성공' : '실패', explanation: ok ? INFO[kind].title + ' 성공!' : '다음에는 성공할 수 있어요!' },
    };
    setTimeout(() => {
      const cb = onFinish;
      hide();
      if (cb) cb(result);
    }, ok ? 650 : 900);
  }

  function shake() {
    el.panel.classList.remove('shake');
    void el.panel.offsetWidth;
    el.panel.classList.add('shake');
  }

  function sfx(name, vol) {
    if (typeof AudioManager !== 'undefined') AudioManager.playSFX(name, vol ? { vol } : undefined);
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // 닫기 (보상 없음). answered 는 Mission.close 와 모양을 맞추려고 받음
  function close() {
    if (!cur) return;
    if (cur.done) return; // 결과가 곧 나감
    const cb = onClose;
    hide();
    if (cb) cb(false);
  }

  function hide() {
    cancelAnimationFrame(raf);
    cur = null;
    onFinish = onClose = null;
    el.panel.hidden = true;
    el.panel.className = '';
    el.stage.innerHTML = '';
  }

  function isOpen() { return !!cur; }

  // 미니게임 중 공격받으면 창이 빨갛게 번쩍 (수학 미션과 같음)
  function hurt() {
    if (!cur) return;
    el.panel.classList.add('hurt');
    shake();
    clearTimeout(hurtTimer);
    hurtTimer = setTimeout(() => el.panel && el.panel.classList.remove('hurt'), 350);
  }

  return { init, open, close, isOpen, hurt, KINDS };
})();
