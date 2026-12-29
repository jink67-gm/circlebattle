/* ============================================================
   서클 배틀 - 교사용 화면 (teacher.js)
   ------------------------------------------------------------
   STEP 15
   [교사용] → PIN 입력 → 설정 → [방 만들기] → 교사용 대기방

   - PIN은 config.js 의 CONFIG.TEACHER_PIN 한 곳에서만 바꿉니다.
     (GitHub Pages에서는 누구나 파일을 볼 수 있으니 가벼운 잠금으로만 생각하세요)
   - 마지막으로 고른 설정은 이 기기에 기억해 두었다가 다음에 그대로 보여줍니다.
   ============================================================ */

const Teacher = (function () {
  const el = {};
  let pin = '';
  let onDone = null;         // 설정을 마쳤을 때 부를 함수 (settings)
  let settings = null;       // 고르는 중인 설정
  const STORE_KEY = 'circleBattle.teacherSettings';

  // 설정 화면에 보일 항목 (순서대로)
  const MODE_NAME = { math: '수학 모드', mission: '미션 모드 (문제 없이)', base: '기지 파괴' };
  const FIELDS = [
    { key: 'mode', label: '게임 모드', text: (v) => MODE_NAME[v],
      hint: '수학·미션: 점령지역 점수 대결 / 기지 파괴: 큰 맵에서 타워를 부수고 상대 코어 파괴 (경험치로 레벨 업)' },
    { key: 'map', label: '맵', text: (v) => GameMap.MAP_NAMES[v], hideIn: ['base'], hint: '에너지 경기장: 긴 벽·우회로 / 요새: B존을 둘러싼 성벽과 문 4개' },
    { key: 'gameMinutes', label: '게임 시간', text: (v) => v + '분' },
    { key: 'targetScore', hideIn: ['base'], label: '목표 점수', text: (v) => v + '점' },
    { key: 'difficulty', mathOnly: true, label: '문제 난이도', text: (v) => ({ easy: '쉬움', normal: '보통', hard: '어려움' }[v]) },
    { key: 'pi', mathOnly: true, label: '원주율', text: (v) => String(v), hint: '이번 경기의 모든 문제와 정답을 이 원주율로 계산해요' }, // 수정 STEP 3
    { key: 'capSeconds', mathOnly: true, hideIn: ['base'], label: '점령 문제 시간', text: (v) => v + '초', // 수정 STEP 6
      hint: '학습 결과에 "시간 초과"가 많으면 늘려 주세요' },
    { key: 'missionLimit', hideIn: ['base'], label: '터미널 미션 수', text: (v) => v + '번', hint: '한 학생이 한 경기에서 할 수 있는 최대 터미널 미션 수' },
    { key: 'teamSize', label: '팀 크기', text: (v) => v + ' 대 ' + v, hint: '한 팀 최대 인원 (넘치는 학생은 관전)', showIf: (s) => !s.vsBots },
    { key: 'allowDuplicateCharacters', label: '같은 캐릭터', text: (v) => (v ? '여러 명 가능' : '팀마다 한 명'), options: [true, false] },
    { key: 'specialsEnabled', label: '특수기', text: (v) => (v ? '사용' : '사용 안 함'), options: [true, false] },
    { key: 'respawnSeconds', label: '재등장 시간', text: (v) => v + '초', hint: '기지 파괴: 레벨 1마다 +' + CONFIG.BASE.RESPAWN_PER_LV + '초' },
    { key: 'teacherRole', label: '선생님', text: (v) => (v === 'play' ? '함께 참가' : '관전 (TV 화면)'), options: ['spectate', 'play'] },
    { key: 'vsBots', label: '팀 구성', text: (v) => (v ? '학생 vs 봇' : '학생끼리 두 팀'), options: [false, true],
      hint: '학생 vs 봇: 학생(과 참가한 선생님)이 모두 한 팀, 상대 팀은 같은 인원의 봇' },
    { key: 'fillWithBots', label: '빈자리 채우기', showIf: (s) => !s.vsBots, text: (v) => (v ? '팀 크기까지 봇으로' : '채우지 않음'), options: [true, false],
      hint: '예: 5 대 5인데 학생이 3명·4명이면 양 팀이 5명이 될 때까지 봇을 넣어요' },
    { key: 'botLevel', label: '봇 실력', text: (v) => ({ easy: '쉬움', normal: '보통', hard: '어려움' }[v]), showIf: (s) => s.fillWithBots || s.vsBots,
      hint: '쉬움: 느리고 잘 못 맞힘 · 보통: 쫓아오고 스킬 사용 · 어려움: 피하고 몰아치고 궁극기까지' },
  ];

  function init() {
    el.screen = document.getElementById('teacher-screen');
    el.pinPanel = document.getElementById('pin-panel');
    el.setPanel = document.getElementById('settings-panel');
    el.pinDots = document.getElementById('pin-dots');
    el.pinMsg = document.getElementById('pin-msg');
    el.fields = document.getElementById('settings-fields');
    el.createBtn = document.getElementById('btn-create-room');

    document.querySelectorAll('.pk').forEach((b) => b.addEventListener('click', () => pinKey(b.dataset.k)));
    document.getElementById('btn-pin-back').addEventListener('click', cancel);
    document.getElementById('btn-settings-back').addEventListener('click', cancel);
    el.createBtn.addEventListener('click', done);
    // PC 키보드로도 PIN 입력
    window.addEventListener('keydown', (e) => {
      if (!GameState.is(STATES.TEACHER_LOGIN) || el.pinPanel.hidden) return;
      const d = e.code.match(/^(Digit|Numpad)(\d)$/);
      if (d) pinKey(d[2]);
      else if (e.code === 'Backspace') pinKey('back');
      else if (e.code === 'Escape') cancel();
    });
  }

  // ---------------- PIN ----------------
  let onCancel = null;
  /**
   * @param opts { current, done(settings), cancel(), skipPin, buttonText }
   *   current  : 지금 설정 (설정 바꾸기일 때)
   *   skipPin  : 이미 PIN을 넣었으면 true (방 안에서 설정 바꾸기)
   */
  function open(opts) {
    onDone = opts.done;
    onCancel = opts.cancel;
    settings = { ...(opts.current || loadSettings()) };
    el.createBtn.textContent = opts.buttonText || '방 만들기';
    GameState.change(STATES.TEACHER_LOGIN);
    if (opts.skipPin) showSettings();
    else showPin();
  }

  function showPin() {
    pin = '';
    el.pinMsg.textContent = '';
    el.pinPanel.hidden = false;
    el.setPanel.hidden = true;
    renderPin();
  }

  function renderPin() {
    el.pinDots.innerHTML = '';
    for (let i = 0; i < CONFIG.TEACHER_PIN.length; i++) {
      const d = document.createElement('span');
      d.className = 'pin-dot' + (i < pin.length ? ' on' : '');
      el.pinDots.appendChild(d);
    }
  }

  function pinKey(k) {
    if (el.pinPanel.hidden) return;
    if (k === 'back') pin = pin.slice(0, -1);
    else if (pin.length < CONFIG.TEACHER_PIN.length) pin += k;
    renderPin();
    if (pin.length === CONFIG.TEACHER_PIN.length) {
      if (pin === CONFIG.TEACHER_PIN) {
        setTimeout(showSettings, 150);
      } else {
        el.pinMsg.textContent = 'PIN이 맞지 않아요. 다시 입력해 주세요.';
        el.pinPanel.classList.remove('shake');
        void el.pinPanel.offsetWidth;
        el.pinPanel.classList.add('shake');
        pin = '';
        setTimeout(renderPin, 250);
      }
    }
  }

  // ---------------- 설정 ----------------
  function optionsFor(f, s) {
    // 게임 시간: 기지 파괴 모드는 더 긴 시간 (10 / 15 / 20분)
    if (f.key === 'gameMinutes' && s && s.mode === 'base') return CONFIG.ROOM_OPTIONS.baseMinutes;
    if (f.key === 'gameMinutes' && !s) return CONFIG.ROOM_OPTIONS.gameMinutes.concat(CONFIG.ROOM_OPTIONS.baseMinutes);
    // 재등장 시간: 기지 파괴 모드는 더 김 (6 / 8 / 10초 + 레벨마다 조금씩)
    if (f.key === 'respawnSeconds' && s && s.mode === 'base') return CONFIG.ROOM_OPTIONS.baseRespawn;
    if (f.key === 'respawnSeconds' && !s) return CONFIG.ROOM_OPTIONS.respawnSeconds.concat(CONFIG.ROOM_OPTIONS.baseRespawn);
    return f.options || CONFIG.ROOM_OPTIONS[f.key];
  }

  function showSettings() {
    el.pinPanel.hidden = true;
    el.setPanel.hidden = false;
    renderSettings();
  }

  function renderSettings() {
    el.fields.innerHTML = '';
    // 저장해 둔 시간이 지금 모드에 없으면 그 모드의 기본 시간으로
    if (optionsFor({ key: 'gameMinutes' }, settings).indexOf(settings.gameMinutes) === -1) {
      settings.gameMinutes = settings.mode === 'base' ? CONFIG.BASE.MINUTES : CONFIG.ROOM_DEFAULTS.gameMinutes;
    }
    if (optionsFor({ key: 'respawnSeconds' }, settings).indexOf(settings.respawnSeconds) === -1) {
      settings.respawnSeconds = settings.mode === 'base' ? CONFIG.BASE.RESPAWN : CONFIG.ROOM_DEFAULTS.respawnSeconds;
    }
    FIELDS.forEach((f) => {
      if (!fieldShown(f, settings)) return; // 모드에 맞지 않는 설정은 숨김
      const row = document.createElement('div');
      row.className = 'set-row';
      row.innerHTML = '<div class="set-label">' + f.label + (f.hint ? '<small>' + f.hint + '</small>' : '') + '</div>';
      const seg = document.createElement('div');
      seg.className = 'seg';
      optionsFor(f, settings).forEach((v) => {
        const b = document.createElement('button');
        b.className = 'seg-btn' + (settings[f.key] === v ? ' on' : '');
        b.textContent = f.text(v);
        b.dataset.key = f.key;
        b.addEventListener('click', () => {
          settings[f.key] = v;
          // 모드를 바꾸면 게임 시간도 그 모드에 맞게 (기지 파괴 15분 / 점령 8분)
          if (f.key === 'mode') {
            const ok = optionsFor({ key: 'gameMinutes' }, settings);
            if (ok.indexOf(settings.gameMinutes) === -1) settings.gameMinutes = v === 'base' ? CONFIG.BASE.MINUTES : CONFIG.ROOM_DEFAULTS.gameMinutes;
          }
          renderSettings();
        });
        seg.appendChild(b);
      });
      row.appendChild(seg);
      el.fields.appendChild(row);
    });
  }

  // 이 모드에서 보일 설정인지 (미션 모드·미니게임 터미널에는 문제 설정이 필요 없음)
  function fieldShown(f, s) {
    if (f.onlyIn && f.onlyIn.indexOf(s.mode) === -1) return false;
    if (f.hideIn && f.hideIn.indexOf(s.mode) !== -1) return false;
    if (f.mathOnly && (s.mode === 'mission' || s.mode === 'base')) return false;
    if (f.showIf && !f.showIf(s)) return false;
    return true;
  }

  function done() {
    saveSettings(settings);
    const cb = onDone;
    onDone = onCancel = null;
    if (cb) cb({ ...settings });
  }

  function cancel() {
    const cb = onCancel;
    onDone = onCancel = null;
    if (cb) cb();
  }

  // ---------------- 설정 기억 (이 기기) ----------------
  function loadSettings() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { saved = null; }
    const s = { ...CONFIG.ROOM_DEFAULTS };
    if (saved) {
      FIELDS.forEach((f) => {
        if (optionsFor(f).indexOf(saved[f.key]) !== -1) s[f.key] = saved[f.key];
      });
    }
    return s;
  }
  function saveSettings(s) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) { /* 무시 */ }
  }

  function botText(s) {
    if (s.vsBots) return '봇 실력 ' + ({ easy: '쉬움', normal: '보통', hard: '어려움' }[s.botLevel] || '보통');
    return s.fillWithBots ? '빈자리 봇 (' + ({ easy: '쉬움', normal: '보통', hard: '어려움' }[s.botLevel] || '보통') + ')' : '봇 없음';
  }

  // 설정 한 줄 요약 (교사용 대기방)
  function summary(s) {
    const diff = { easy: '쉬움', normal: '보통', hard: '어려움' }[s.difficulty];
    if (s.mode === 'base') {
      return [
        '기지 파괴',
        s.gameMinutes + '분',
        '미니언·상대를 쓰러뜨려 레벨 업',
        (s.vsBots ? '학생 vs 봇' : s.teamSize + ' 대 ' + s.teamSize),
        s.allowDuplicateCharacters ? '같은 캐릭터 여러 명' : '같은 캐릭터 팀마다 한 명',
        s.specialsEnabled ? '특수기 사용' : '특수기 없음',
        '재등장 ' + s.respawnSeconds + '초+레벨',
        s.teacherRole === 'play' ? '선생님 참가' : '선생님 관전',
        botText(s),
      ].join(' · ');
    }
    if (s.mode === 'mission') {
      return [
        '미션 모드 (문제 없이)',
        (GameMap.MAP_NAMES[s.map] || GameMap.MAP_NAMES.arena),
        s.gameMinutes + '분',
        '목표 ' + s.targetScore + '점',
        '터미널 미션 ' + s.missionLimit + '번',
        (s.vsBots ? '학생 vs 봇' : s.teamSize + ' 대 ' + s.teamSize),
        s.allowDuplicateCharacters ? '같은 캐릭터 여러 명' : '같은 캐릭터 팀마다 한 명',
        s.specialsEnabled ? '특수기 사용' : '특수기 없음',
        '재등장 ' + s.respawnSeconds + '초',
        s.teacherRole === 'play' ? '선생님 참가' : '선생님 관전',
        botText(s),
      ].join(' · ');
    }
    return [
      '수학 모드',
      (GameMap.MAP_NAMES[s.map] || GameMap.MAP_NAMES.arena),
      s.gameMinutes + '분',
      '목표 ' + s.targetScore + '점',
      '난이도 ' + diff,
      '원주율 ' + (s.pi || CONFIG.ROOM_DEFAULTS.pi),
      '점령 문제 ' + (s.capSeconds || CONFIG.ROOM_DEFAULTS.capSeconds) + '초',
      '터미널 미션 ' + s.missionLimit + '문제',
      (s.vsBots ? '학생 vs 봇' : s.teamSize + ' 대 ' + s.teamSize),
      s.allowDuplicateCharacters ? '같은 캐릭터 여러 명' : '같은 캐릭터 팀마다 한 명',
      s.specialsEnabled ? '특수기 사용' : '특수기 없음',
      '재등장 ' + s.respawnSeconds + '초',
      s.teacherRole === 'play' ? '선생님 참가' : '선생님 관전',
      botText(s),
    ].join(' · ');
  }

  return { init, open, summary, FIELDS };
})();
