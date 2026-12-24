/* ============================================================
   서클 배틀 - 환경설정 (settings.js)
   ------------------------------------------------------------
   STEP 18: 게임 화면의 ⚙ 버튼 (PC는 Esc 키)
     [소리·화면]  전체 음량 · 배경음 · 효과음 · 배경음 켜기/끄기 · 효과음 켜기/끄기 · 소리 끄기 · 전체화면
               (사운드 개선: 시작 화면·대기방의 [🔊 소리] 버튼으로도 열림 — 소리 설정만)
     [조작 설명]  태블릿/PC 조작, 내 캐릭터, 게임 규칙 요약
     [대기방으로 나가기]
       - 혼자 연습 : 경기를 멈추고 대기방으로
       - 학생 기기 : 내 캐릭터는 잠시 쉬고, 대기방의 [경기로 돌아가기]로 다시 들어옴
       - 교사 기기 : 경기 끝내기 → 모든 학생이 대기방으로
       실수로 나가지 않게 두 번 눌러야 나감

   혼자 연습 중에는 설정 창을 여는 동안 경기가 멈춥니다.
   여러 명이 하는 경기는 멈출 수 없으므로 계속 진행됩니다. (내 캐릭터는 제자리)
   ============================================================ */

const Settings = (function () {
  const el = {};
  let openNow = false;
  let inputWas = false;       // 열기 전에 조작이 켜져 있었는지
  let exitArmed = false;
  let exitTimer = null;
  let tab = 'sound';
  let menuMode = false;       // 시작 화면·대기방에서 연 소리 설정

  function init() {
    el.overlay = document.getElementById('settings-overlay');
    document.body.appendChild(el.overlay); // 사운드 개선: 시작 화면·대기방에서도 보이게 (경기 화면 밖으로)
    el.status = document.getElementById('sb-status');
    el.exit = document.getElementById('btn-exit-match');
    el.exitNote = document.getElementById('sb-exit-note');
    el.help = document.getElementById('sb-help');
    el.mute = document.getElementById('btn-mute');
    el.fs = document.getElementById('btn-fullscreen');
    el.fsNote = document.getElementById('fs-note');

    document.getElementById('btn-settings').addEventListener('click', () => (openNow ? close() : open()));
    document.getElementById('btn-settings-close').addEventListener('click', () => close());
    document.getElementById('btn-settings-resume').addEventListener('click', () => close());
    // 바깥 어두운 곳을 누르면 닫힘
    el.overlay.addEventListener('pointerdown', (e) => { if (e.target === el.overlay) close(); });
    document.querySelectorAll('.sb-tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

    // 음량 막대
    document.querySelectorAll('.vol-range').forEach((r) => {
      r.addEventListener('input', () => {
        AudioManager.setVolume(r.dataset.kind, Number(r.value) / 100);
        showVolume(r);
      });
      // 효과음·전체는 손을 뗄 때 들어 보기
      r.addEventListener('change', () => { if (r.dataset.kind !== 'bgm') AudioManager.playSFX('math-correct'); });
    });
    el.mute.addEventListener('click', () => { AudioManager.setMuted(!AudioManager.isMuted()); refreshSound(); });
    // 배경음·효과음 따로 켜기/끄기 (이 기기에 기억 — 새로 접속해도 그대로)
    el.bgmTg = document.getElementById('btn-bgm-toggle');
    el.sfxTg = document.getElementById('btn-sfx-toggle');
    el.bgmTg.addEventListener('click', () => { AudioManager.setBGMMuted(!AudioManager.settings().bgmMuted); refreshSound(); });
    el.sfxTg.addEventListener('click', () => {
      const off = !AudioManager.settings().sfxMuted;
      AudioManager.setSFXMuted(off);
      refreshSound();
      if (!off) AudioManager.playSFX('ui-click');
    });
    // 시작 화면·대기방의 [🔊 소리] 버튼
    ['btn-sound-menu', 'btn-sound-lobby'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', openMenu);
    });
    el.fs.addEventListener('click', toggleFullscreen);
    // STEP 20: 화질
    el.qNote = document.getElementById('q-note');
    document.querySelectorAll('.q-btn').forEach((b) => b.addEventListener('click', () => {
      Renderer.setQuality(b.dataset.q);
      refreshQuality();
    }));
    ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, refreshFullscreen));
    el.exit.addEventListener('click', onExit);

    // Esc: 설정 열기/닫기 (특수기 조준 중이거나 수학 미션 중이면 그쪽이 먼저)
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape' || e.repeat) return;
      const t = e.target;
      if (t && t.tagName === 'INPUT' && t.type !== 'range') return;
      if (openNow) {
        close();
        e.stopImmediatePropagation(); // 미션 창까지 닫히지 않게
        return;
      }
      if (!inGameScreen() || GameState.is(STATES.MATH_MISSION) || Input.getSpecialAim() || Input.getUltAim()) return;
      open();
      e.stopImmediatePropagation();
    }, true);
  }

  function inGameScreen() {
    return GameState.is(STATES.PLAYING) || GameState.is(STATES.COUNTDOWN) || GameState.is(STATES.RESULT) ||
      GameState.is(STATES.MATH_MISSION);
  }

  // ---------------- 열기 / 닫기 ----------------
  // 시작 화면·대기방: 소리 설정만 보여 줌 (경기와 상관없음)
  function openMenu() {
    if (openNow) return;
    if (inGameScreen()) { open(); return; }
    openNow = true;
    menuMode = true;
    document.body.classList.add('settings-menu');
    document.getElementById('btn-settings-resume').textContent = '닫기';
    el.status.textContent = '';
    el.status.className = '';
    refreshSound();
    refreshFullscreen();
    showTab('sound');
    el.overlay.hidden = false;
    document.body.classList.add('settings-open');
  }

  function open() {
    if (openNow || !inGameScreen()) return;
    openNow = true;
    menuMode = false;
    document.body.classList.remove('settings-menu');
    document.getElementById('btn-settings-resume').textContent = '계속하기';
    const s = Game.state;
    inputWas = Input.isEnabled();
    Input.setEnabled(false);
    // 혼자 연습은 멈춤
    const live = s.phase === 'playing' || s.phase === 'overtime' || s.phase === 'countdown';
    s.paused = s.mode === 'practice' && live;
    el.status.textContent = s.paused ? '일시정지' : (live && s.netRole ? '경기는 계속 진행 중이에요' : '');
    el.status.className = s.paused ? 'paused' : 'live';
    disarmExit();
    refreshSound();
    refreshFullscreen();
    refreshQuality();
    buildHelp();
    showTab(tab);
    el.overlay.hidden = false;
    document.body.classList.add('settings-open');
  }

  /** @param force 경기가 끝나거나 멈춰서 닫을 때 (조작을 다시 켜지 않음) */
  function close(force) {
    if (!openNow) return;
    openNow = false;
    el.overlay.hidden = true;
    document.body.classList.remove('settings-open');
    document.body.classList.remove('settings-menu');
    disarmExit();
    if (menuMode) { menuMode = false; return; } // 시작 화면·대기방: 경기 조작은 그대로
    const s = Game.state;
    s.paused = false;
    if (!force && inputWas && GameState.is(STATES.PLAYING)) Input.setEnabled(true);
  }

  function showTab(name) {
    tab = name;
    document.querySelectorAll('.sb-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    document.querySelectorAll('.sb-page').forEach((p) => { p.hidden = p.dataset.page !== name; });
  }

  // ---------------- 소리 ----------------
  function showVolume(r) {
    r.parentElement.querySelector('.vol-num').textContent = r.value;
    r.style.setProperty('--pct', r.value + '%');
  }

  function refreshSound() {
    const v = AudioManager.volumes();
    document.querySelectorAll('.vol-range').forEach((r) => {
      r.value = Math.round(v[r.dataset.kind] * 100);
      showVolume(r);
    });
    const m = AudioManager.isMuted();
    el.mute.textContent = m ? '🔇 소리 켜기' : '🔊 소리 끄기';
    el.mute.classList.toggle('on', m);
    document.getElementById('sb-sound-rows').classList.toggle('muted', m);
    const st = AudioManager.settings();
    el.bgmTg.textContent = st.bgmMuted ? '🎵 배경음 꺼짐' : '🎵 배경음 켜짐';
    el.sfxTg.textContent = st.sfxMuted ? '🔕 효과음 꺼짐' : '🔔 효과음 켜짐';
    el.bgmTg.classList.toggle('off', st.bgmMuted);
    el.sfxTg.classList.toggle('off', st.sfxMuted);
    el.bgmTg.setAttribute('aria-pressed', String(!st.bgmMuted));
    el.sfxTg.setAttribute('aria-pressed', String(!st.sfxMuted));
    document.querySelector('.vol-range[data-kind="bgm"]').parentElement.classList.toggle('off', st.bgmMuted);
    document.querySelector('.vol-range[data-kind="sfx"]').parentElement.classList.toggle('off', st.sfxMuted);
  }

  // ---------------- STEP 20: 화질 ----------------
  function refreshQuality() {
    const q = Renderer.getQuality();
    document.querySelectorAll('.q-btn').forEach((b) => b.classList.toggle('on', b.dataset.q === q));
    const scale = Math.round(Renderer.scale() * 100) / 100;
    const text = { auto: '버벅이면 저절로 낮춰요', high: '또렷하지만 오래된 태블릿에서는 느릴 수 있어요', fast: '오래된 태블릿·크롬북에서 부드럽게' }[q];
    el.qNote.textContent = text + ' · 지금 ' + scale + '배로 그리는 중';
  }

  // ---------------- 전체화면 ----------------
  function fsElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  function fsSupported() {
    const d = document.documentElement;
    return !!(d.requestFullscreen || d.webkitRequestFullscreen);
  }

  function toggleFullscreen() {
    if (!fsSupported()) return;
    if (fsElement()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      return;
    }
    const d = document.documentElement;
    const req = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen();
    // 안드로이드 태블릿: 전체화면이면 가로로 고정 (안 되는 기기는 그냥 넘어감)
    Promise.resolve(req).then(() => {
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    }).catch(() => {});
  }

  function refreshFullscreen() {
    const standalone = window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (!fsSupported()) {
      el.fs.disabled = true;
      el.fs.textContent = '⛶ 전체화면';
      el.fsNote.textContent = standalone ? '이미 전체 화면으로 실행 중이에요.'
        : '이 기기는 전체화면을 지원하지 않아요. 공유 버튼 → [홈 화면에 추가]로 열면 전체 화면처럼 쓸 수 있어요.';
      return;
    }
    el.fs.disabled = false;
    const on = !!fsElement();
    el.fs.textContent = on ? '⛶ 전체화면 끄기' : '⛶ 전체화면';
    el.fs.classList.toggle('on', on);
    el.fsNote.textContent = on ? '' : '화면 위아래의 주소창이 사라져 경기장이 더 크게 보여요.';
    setTimeout(Renderer.resize, 150);
  }

  // ---------------- 나가기 ----------------
  function exitInfo() {
    const s = Game.state;
    if (s.phase === 'ended') return { label: '대기방으로', confirm: false, note: '' };
    if (s.netRole === 'host') {
      return { label: '경기 끝내기', confirm: true, again: '정말 끝낼까요? 한 번 더',
        note: '경기가 결과 없이 끝나고, 모든 학생 화면이 대기방으로 돌아가요.' };
    }
    if (s.netRole === 'client' && s.viewMode === 'play') {
      return { label: '대기방으로 나가기', confirm: true, again: '정말 나갈까요? 한 번 더',
        note: '내 캐릭터는 잠시 쉬어요. 대기방의 [경기로 돌아가기]로 다시 들어올 수 있어요.' };
    }
    if (s.mode === 'practice') {
      return { label: '대기방으로 나가기', confirm: true, again: '정말 나갈까요? 한 번 더', note: '연습 경기를 끝내요.' };
    }
    return { label: '대기방으로 나가기', confirm: false, note: '' };
  }

  function disarmExit() {
    exitArmed = false;
    clearTimeout(exitTimer);
    const info = exitInfo();
    el.exit.textContent = info.label;
    el.exit.classList.remove('armed');
    el.exitNote.textContent = info.note;
  }

  function onExit() {
    const info = exitInfo();
    if (info.confirm && !exitArmed) {
      exitArmed = true;
      el.exit.textContent = info.again;
      el.exit.classList.add('armed');
      exitTimer = setTimeout(disarmExit, 2500);
      return;
    }
    const s = Game.state;
    const leavingAsStudent = s.netRole === 'client' && s.viewMode === 'play' && s.phase !== 'ended';
    close(true);
    if (leavingAsStudent) Sync.leaveMatch(); // 교사 기기에 "잠시 쉼"을 알림
    Game.backToLobby();
  }

  // ---------------- 조작 설명 ----------------
  function buildHelp() {
    const s = Game.state;
    const touch = document.body.classList.contains('touch-mode');
    const specials = s.settings.specialsEnabled;
    const mm = s.settings.mode === 'mission'; // 미션 모드 (문제 없이)
    const tabletRows = [
      ['이동', '왼쪽 조이스틱 (화면 왼쪽 아래를 누르고 끌기)'],
      ['공격', '오른쪽 조이스틱을 끌어 조준 → 떼면 발사<br>톡 누르면 가까운 상대에게 자동 조준<br>가운데로 되돌려 떼면 취소'],
      specials && ['특수기', '[특수기] 버튼을 누른 채 끌어서 원을 놓을 곳 정하기 → 떼면 사용'],
      specials && ['궁극기', 'LEVEL 2 부터 [궁극기] 버튼 · 게이지 100%면 빛남 → 톡 누르면 바로 사용, 누른 채 끌면 방향 조준 (가운데로 되돌려 떼면 취소)'],
      mm ? ['점령', '점령지역에서 3초 버티면 바로 점령 활성화'] : ['점령 문제', '점령지역에서 3초 버티면 [점령 문제 풀기] 버튼'],
      mm ? ['에너지 미션', '우리 팀 에너지 터미널 가까이 가면 [에너지 미션] 버튼 · 미니게임 성공이면 스킬 LEVEL UP']
        : ['수학 미션', '우리 팀 에너지 터미널 가까이 가면 [수학 미션] 버튼 · 정답이면 스킬 LEVEL UP'],
    ].filter(Boolean);
    const pcRows = [
      ['이동', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 또는 방향키'],
      ['공격', '마우스로 조준 → 왼쪽 클릭 (또는 <kbd>Space</kbd>)'],
      specials && ['특수기', '<kbd>E</kbd> 또는 오른쪽 버튼을 누르고 있다가 떼기 · <kbd>Esc</kbd> 취소'],
      specials && ['궁극기', '<kbd>Q</kbd> 누르고 있으면 범위 미리보기 · 마우스로 방향 → 떼면 사용 (<kbd>Esc</kbd> 취소)'],
      mm ? ['점령', '점령지역에서 3초 버티면 바로 점령 활성화'] : ['점령 문제', '점령지역에서 3초 버틴 뒤 <kbd>F</kbd>'],
      mm ? ['에너지 미션', '터미널 가까이에서 <kbd>F</kbd> · 미니게임(마우스·숫자키·<kbd>Space</kbd>) 성공이면 스킬 LEVEL UP']
        : ['수학 미션', '터미널 가까이에서 <kbd>F</kbd> · 정답이면 스킬 LEVEL UP'],
      ['그 밖에', '<kbd>M</kbd> 소리 끄기 · <kbd>Esc</kbd> 환경설정'],
    ].filter(Boolean);
    const table = (rows) => rows.map(([k, v]) => '<div class="hr"><b>' + k + '</b><span>' + v + '</span></div>').join('');
    const tabletBox = '<div class="help-box' + (touch ? ' mine' : '') + '"><h3>태블릿' + (touch ? ' <small>지금 기기</small>' : '') + '</h3>' + table(tabletRows) + '</div>';
    const pcBox = '<div class="help-box' + (!touch ? ' mine' : '') + '"><h3>PC' + (!touch ? ' <small>지금 기기</small>' : '') + '</h3>' + table(pcRows) + '</div>';

    // 내 캐릭터
    let mine = '';
    const me = s.localPlayer;
    if (me) {
      const ch = CHARACTERS[me.charId];
      const sp = ch.special;
      mine = '<div class="help-box wide"><h3>내 캐릭터 · ' + ch.name + ' <small>' + ch.role + '</small></h3>' +
        '<div class="hr"><b>기본 공격</b><span>' + ch.attack.name + ' · 사거리 ' + ch.attack.range + 'm · 충전 ' + ch.attack.reloadSec + '초</span></div>' +
        (specials ? '<div class="hr"><b>특수기</b><span>' + sp.name + ' — ' + sp.desc + '</span></div>' : '') +
        (specials ? '<div class="hr"><b>궁극기</b><span>' + ch.ultimate.name + ' — ' + ch.ultimate.desc + '<br>게이지: ' + ultChargeText(me.charId) + '</span></div>' : '') +
        (ch.passive ? '<div class="hr"><b>특성</b><span>' + ch.passive.name + ' — ' + (ch.passive.desc || '둘레 ' + ch.passive.r + 'm 안 친구들이 1초에 ' + ch.passive.healPerSec + '씩 회복 (스킬 잠금이어도)') + '</span></div>' : '') + '</div>';
    }

    // 규칙 요약 (지금 경기 설정 값으로)
    const zones = s.zones.map((z) => z.id + '존 반지름 ' + z.r + 'm · +' + z.points + '점').join('<br>');
    const E = CONFIG.ENERGY;
    const C = CONFIG.CAPTURE;
    const bm = s.settings.mode === 'base';
    const BB = CONFIG.BASE;
    const baseRules = '<div class="help-box wide"><h3>규칙 한눈에 <small>기지 파괴</small></h3>' +
      '<div class="hr"><b>승리</b><span>상대 <em>코어</em>를 부수면 승리 · 순서: 길의 <em>타워</em> → 그 길 <em>억제기</em> → <em>코어</em><br>' +
        '억제기를 하나라도 부숴야 코어를 공격할 수 있고, 억제기를 부순 길에는 우리 팀 <em>슈퍼 미니언</em>(크고 강함)이 나와요<br>' +
        '시간이 끝나면: 타워·억제기를 더 많이 부순 팀 → 같으면 남은 기지 체력이 많은 팀</span></div>' +
      '<div class="hr"><b>기본 공격</b><span>탄약 제한 없음 · 공격 쿨타임만 (탄약이 많던 메딕·스피더는 빠르게 연사, 블래스터·레인저는 한 발씩 세게)</span></div>' +
      '<div class="hr"><b>궁극기</b><span>상대 캐릭터·미니언에게만 · 타워·억제기·코어에는 피해 없음</span></div>' +
      '<div class="hr"><b>미니언</b><span>밀어내기·끌어당기기·느려짐·기절·얼음이 모두 먹힘</span></div>' +
      '<div class="hr"><b>자연 회복</b><span>공격하지 않고 맞지도 않은 채 ' + BB.CALM_SEC + '초가 지나면 1초에 체력의 ' + Math.round(BB.CALM_REGEN_PCT * 100) + '%씩 참</span></div>' +
      '<div class="hr"><b>재등장</b><span>' + s.settings.respawnSeconds + '초 + 캐릭터 레벨 1마다 ' + BB.RESPAWN_PER_LV + '초 (레벨이 높을수록 쓰러지면 오래 쉼)</span></div>' +
      '<div class="hr"><b>길과 미니언</b><span>위·가운데·아래 3개 길. ' + BB.WAVE_SEC + '초마다 길마다 미니언 ' + BB.WAVE_SIZE +
        '마리가 나와 상대 기지로 걸어가요 · 타워는 <em>미니언을 먼저</em> 공격 → 미니언과 함께 밀면 안전</span></div>' +
      '<div class="hr"><b>레벨 (경험치)</b><span>미션 없이 <em>쓰러뜨려서</em> 성장: 미니언 +' + BB.XP.MINION + '(가까이 있던 우리 팀 +' + BB.XP.MINION_NEAR + ') · 상대 캐릭터 +' + BB.XP.KNOCKOUT +
        '(함께 맞힘 +' + BB.XP.ASSIST + ') · 타워 부수기 팀 모두 +' + BB.XP.TOWER + '<br>' +
        '레벨 ' + BB.SKILL_AT[0] + ' 고유 스킬 · 레벨 ' + BB.SKILL_AT[1] + ' 궁극기 · 레벨 ' + BB.SKILL_AT[2] + ' 스킬 MAX · 레벨마다 체력 +' +
        Math.round(BB.HP_PER_LV * 100) + '% 피해 +' + Math.round(BB.DMG_PER_LV * 100) + '% (최대 ' + BB.LEVEL_MAX + ')<br>' +
        '레벨 7부터 특전: ' + Object.keys(BB.PERKS).map((k) => 'Lv' + k + ' ' + BB.PERKS[k].name).join(' · ') + '</span></div>' +
      '</div>';
    if (bm) { el.help.innerHTML = '<div class="help-grid">' + (touch ? tabletBox + pcBox : pcBox + tabletBox) + '</div>' + mine + baseRules; return; }
    const rules = '<div class="help-box wide"><h3>규칙 한눈에' + (mm ? ' <small>미션 모드 (문제 없이)</small>' : '') + '</h3>' +
      (mm ? '<div class="hr"><b>미션 모드</b><span>수학 문제가 없어요. 점령지역은 <em>' + C.PREP_SEC + '초 버티면 바로 활성화</em> → 팀원이 존에 머물면 게이지가 차서 점령 · 점령한 존은 ' +
        s.scoreInterval + '초마다 점수<br>에너지 터미널에서는 <em>간단한 미니게임</em>(숫자 순서·구슬 잡기·타이밍·연타 충전) — 성공하면 수학 문제 정답과 같은 보상<br>' + zones + '</span></div>' : '') +
      (mm ? '' : '<div class="hr"><b>점령</b><span>존에서 <em>' + C.PREP_SEC + '초 버티기</em> → <em>점령 문제</em> 정답 → 우리 팀 <em>점령 활성화</em>' +
        ' → 팀원이 존에 머물면 게이지(원의 넓이만큼)가 차서 점령. 점령한 존은 ' + s.scoreInterval + '초마다 점수 (상대가 존 안에 있으면 점수 멈춤)<br>' +
        '점령 문제는 ' + C.QUESTION_SEC + '초 안에 · 푸는 동안만 무적(움직이기·공격·특수기 불가) · 세 번 틀리면 ' +
        C.RETRY_SEC + '초 뒤 다시<br>' + zones + '</span></div>' +
      // PNG 캐릭터 적용: 오답 뒤 5초 기다리기
      '<div class="hr"><b>틀렸을 때</b><span>답이 틀리면 <em>' + CONFIG.MISSION.RETRY_WAIT_SEC + '초 뒤</em> 다시 도전 · ' +
        '점령 문제는 그 ' + CONFIG.MISSION.RETRY_WAIT_SEC + '초 동안 <em>무적이 풀려요</em> (터미널 문제는 원래 무적 없음)</span></div>') +
      // PNG 캐릭터 적용: 캐릭터마다 탄약 수·한 발 피해가 다름
      (me ? '<div class="hr"><b>내 기본 공격</b><span>' + CHARACTERS[me.charId].attack.name + ' · 탄약 <em>' + ammoMaxOf(me.charId) + '발</em> · 한 발 ' +
        CHARACTERS[me.charId].attack.damage + ' · 한 발 충전 ' + CHARACTERS[me.charId].attack.reloadSec + '초</span></div>' : '') +
      '<div class="hr"><b>에너지 ⚡</b><span>명중 +' + E.ON_HIT + ' · 존 안 1초에 +' + E.PER_SEC_IN_ZONE + ' · 재등장 +' + E.ON_RESPAWN +
        (mm ? ' · 에너지 미션 성공 +' : ' · 수학 미션 정답 +') + E.MISSION_CORRECT + ' (최대 ' + E.MAX + ')</span></div>' +
      // 수정 STEP 4: 스킬 성장
      (specials ? '<div class="hr"><b>스킬 성장</b><span>처음에는 <em>잠금</em> → 에너지 터미널 ' + (mm ? '미션을 성공할' : '문제를 맞힐') + ' 때마다 ' +
        '<em>LEVEL 1</em>(고유 스킬 해금) → <em>LEVEL 2</em>(궁극기 해금) → <em>LEVEL 3 MAX</em>(스킬·궁극기 강화). 터미널 ' + (mm ? '미션' : '문제를 푸는') + ' 동안은 무적이 아니에요!' +
        (me ? '<br>' + [1, 2, 3].map((lv) => 'LEVEL ' + lv + ': ' + Skills.describe(me.charId, lv)).join('<br>') +
          '<br>한 번 쓰는 데 ' + Skills.costOf(me) + '⚡' : '') + '</span></div>' : '') +
      // 수정 STEP 5: MAX 뒤에는 TEAM BOOST
      '<div class="hr"><b>TEAM BOOST</b><span>' + (specials ? '스킬 LEVEL 3 MAX 뒤에' : '') + (mm ? ' 터미널 미션을 성공하면' : ' 터미널 문제를 맞히면') + ' 우리 팀 전체에 도움 하나: ' +
        CONFIG.TEAM_BOOST.TYPES.filter((b) => b.id !== 'charge' || specials).map((b) => b.label + '(' + b.desc.replace('팀 전체 ', '') + ')').join(' · ') +
        '<br>TEAM BOOST 뒤 ' + CONFIG.TEAM_BOOST.COOLDOWN_SEC + '초 쉬기 · 같은 종류는 팀에서 ' + CONFIG.TEAM_BOOST.SAME_TYPE_SEC + '초 안에 다시 못 씀</span></div>' +
      (mm ? '' : '<div class="hr"><b>원주율</b><span>이번 경기는 <em>' + CONFIG.PI + '</em> — 모든 문제를 이 원주율로 계산해요</span></div>') +
      // 새 STEP 2: 경기장 · 부쉬 · 미니맵
      '<div class="hr"><b>경기장</b><span>화면은 내 캐릭터를 따라가요. 오른쪽 위 <em>미니맵</em>에서 존 주인과 우리 팀 위치를 봐요<br>' +
        'A존 위쪽 · <em>B존 가운데(+2점)</em> · C존 아래쪽. 에너지 터미널: 뒤쪽 모서리(안전) · 가운데 <em>공용</em>(두 팀 모두, 위험)</span></div>' +
      '<div class="hr"><b>부쉬</b><span>수풀 안에 들어가면 <em>상대에게 보이지 않아요</em> (우리 팀에게는 보임)<br>' +
        '부쉬 안에서 쏘거나 스킬을 쓰면 ' + CONFIG.BUSH.REVEAL_ATTACK_SEC + '초, 맞으면 ' + CONFIG.BUSH.REVEAL_HIT_SEC +
        '초 동안 드러나요 (스피더 순간이동은 제외) · 같은 부쉬 안이나 ' + CONFIG.BUSH.NEAR_REVEAL_M + 'm 안까지 다가오면 보여요 · 범위 스킬은 부쉬 안에도 그대로 · 엔지니어 LEVEL 3 터렛 원 안이면 보여요</span></div>' +
      '<div class="hr"><b>승리</b><span>' + s.targetScore + '점을 먼저 얻거나, ' + s.settings.gameMinutes +
        '분이 끝났을 때 점수가 높은 팀 (같으면 ' + CONFIG.CAPTURE.OVERTIME_SEC +
        '초 연장전: ' + CONFIG.CAPTURE.OVERTIME_ZONE + '존을 먼저 점령한 팀, 시간이 끝나면 그 존 게이지를 채우던 팀)</span></div>' +
      '</div>';

    el.help.innerHTML = '<div class="help-grid">' + (touch ? tabletBox + pcBox : pcBox + tabletBox) + '</div>' + mine + rules;
  }

  // 궁극기 게이지가 차는 행동 (캐릭터 역할마다)
  function ultChargeText(charId) {
    return {
      blaster: '상대에게 실제로 준 피해',
      guardian: '받은 피해 · 에너지 방벽으로 막아 준 피해 · 점령지역 지키기',
      medic: '친구를 실제로 회복시킨 양 (가득 찬 친구는 안 참)',
      speeder: '명중 · 점령 게이지 채우기 · 상대를 함께 쓰러뜨리기',
      engineer: '터렛이 준 피해 · 터렛 원 안에 들어온 상대',
      frost: '상대를 실제로 느리게 만든 시간',
      magnet: '상대를 실제로 끌어당긴 거리 · 준 피해',
      bomber: '기본 공격·지뢰로 준 실제 피해',
      ranger: '준 실제 피해 · 레이더로 찾아낸 상대',
    }[charId] || '';
  }

  return { init, open, openMenu, close, isOpen: () => openNow };
})();
