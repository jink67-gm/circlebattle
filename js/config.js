/* ============================================================
   서클 배틀 - 설정 파일 (config.js)
   ------------------------------------------------------------
   PIN, 원주율, 점수·시간·에너지·점령 같은 게임 규칙 숫자는 이 파일에서 관리합니다.
   (캐릭터 능력치는 characters.js, 문제는 questions.js 에 있습니다)
   ============================================================ */

const CONFIG = {
  // 게임 제목
  TITLE: '서클배틀',

  // 교사용 PIN (GitHub Pages에서는 누구나 이 파일을 볼 수 있으니 가벼운 잠금으로만 생각하세요)
  TEACHER_PIN: '5813',

  // 원주율: 지금 경기에서 쓰는 값 (수정 STEP 3)
  //   선생님이 방을 만들 때 3.14 또는 3을 고르면, 경기가 시작될 때 이 값이 바뀌고
  //   그 경기의 모든 문제·정답·존 넓이·특수기 비용이 같은 원주율로 계산됩니다. (game.js applyPi)
  //   처음 값(혼자 연습)은 ROOM_DEFAULTS.pi 와 같습니다.
  PI: 3.14,

  // ---------------- 맵 ----------------
  // 게임 속 모든 크기는 미터(m) 단위입니다. 화면에 그릴 때만 픽셀로 바꿉니다.
  // 새 STEP 2: 경기장을 약 1.6배로 (48m × 30m → 76m × 48m). 위·가운데·아래 3개 레인과 우회로, 부쉬
  MAP: {
    WIDTH: 76,   // 가로 76m
    HEIGHT: 48,  // 세로 48m
  },

  // ---------------- 새 STEP 2: 캐릭터 추적 카메라 ----------------
  // 기기마다 자기 캐릭터를 따라감 (선생님 관전 TV는 경기장 전체)
  CAMERA: {
    VIEW_H: 22,        // 화면 세로에 보이는 길이 (m) — 사거리(최대 10m)와 스킬 범위가 화면 안에 들어오게
    VIEW_W_MAX: 40,    // 아주 넓은 화면(휴대폰 가로)에서 보이는 가로 길이 최대 (m)
    LOOK_AHEAD: 2.5,   // 상대 쪽(앞)을 조금 더 보여 줌 (m)
    FOLLOW: 9,         // 따라가는 빠르기 (클수록 딱 붙음). 9 → 0.1초 만에 약 60% 따라감
    SNAP_DIST: 12,     // 이만큼 멀어지면(재등장 등) 부드럽게 가지 않고 바로 옮김 (m)
    EDGE: 0.6,         // 경기장 밖은 테두리만 살짝 보이게 (m)
  },

  // ---------------- 새 STEP 2: 부쉬(수풀) ----------------
  // 상대가 부쉬 안에 있으면 보이지 않음 (우리 팀은 계속 보임)
  BUSH: {
    REVEAL_ATTACK_SEC: 1.2, // 부쉬 안에서 쏘거나 스킬을 쓰면 이만큼 드러남
    REVEAL_HIT_SEC: 0.9,    // 부쉬 안에서 맞으면 이만큼 드러남
    NEAR_REVEAL_M: 2.5,     // 바로 옆(2.5m 안)까지 다가온 상대에게는 보임 (코앞에서 안 보이는 일이 없게)
    SENSOR_REVEAL_SEC: 0.6, // 새 STEP 3: 엔지니어 LEVEL 3 터렛 원 안에 있으면 부쉬 안이어도 드러남 (나가면 곧 다시 숨음)
  },

  // ---------------- 새 STEP 3: 스킬 효과 ----------------
  SKILL_FX: {
    KNOCK_SEC: 0.25,        // 블래스터 밀어내기: 이 시간 동안 미끄러지듯 밀려남 (벽에는 막힘)
    DASH_MULT: 1.25,        // 스피더 LEVEL 3: 순간이동 뒤 이동속도 배율
    TURRET_BODY: 0.55,      // 엔지니어 터렛 몸체 반지름 (m) — 상대 탄이 여기에 맞으면 터렛 체력이 줄어듦
    AMBUSH_SEC: 2,          // 새 STEP 4: 스피더 기습 — 순간이동 뒤 이 시간 안에 쏘는 첫 탄은
    AMBUSH_MULT: 1.5,       //            피해가 이 배수 (12 → 18)
  },

  // ---------------- 팀 ----------------
  TEAMS: {
    SOLAR: { id: 'SOLAR', name: 'SOLAR', color: '#ffb23e', glow: '#ff7a3d' },
    LUNAR: { id: 'LUNAR', name: 'LUNAR', color: '#46d2ff', glow: '#8f7dff' },
  },

  // ---------------- 교사 역할 ----------------
  // PLAY     : 교사도 한 팀에 들어가 함께 플레이합니다. (교사 기기가 호스트 역할도 계속 합니다)
  // SPECTATE : 교사는 플레이하지 않고 전체 경기를 관전합니다. (TV 화면에 띄우기 좋습니다)
  TEACHER_ROLES: {
    PLAY: 'play',
    SPECTATE: 'spectate',
  },

  // ---------------- 교사가 방을 만들 때의 기본 설정 ----------------
  ROOM_DEFAULTS: {
    mode: 'math',                 // 게임 모드: 'math' 수학 모드(문제 풀기) / 'mission' 미션 모드(문제 없이 미니게임)
                                  //           'base' 기지 파괴 모드 (기지전 맵 · 타워·코어·미니언 · 경험치로 레벨 업)
    map: 'arena',                 // 점령 모드의 맵: 'arena' 에너지 경기장 / 'fort' 요새 (기지 파괴 모드는 기지전 맵)
    gameMinutes: 8,               // 5 / 8 / 10
    targetScore: 30,              // 20 / 30 / 40
    difficulty: 'normal',         // 'easy' / 'normal' / 'hard'
    pi: 3.14,                     // 원주율 3.14 또는 3 (수정 STEP 3) — 한 경기 안에서는 같은 값
    capSeconds: 30,               // 수정 STEP 6: 점령 문제 제한 시간 30 / 45 / 60초 (기본 30초)
    missionLimit: 5,              // 한 학생이 한 게임에서 풀 수 있는 최대 미션 수
    teamSize: 5,                  // 한 팀 최대 인원 (2~5)
    allowDuplicateCharacters: true,
    specialsEnabled: true,
    respawnSeconds: 5,
    teacherRole: 'spectate',      // 'play' 또는 'spectate'
    vsBots: false,                // true: 학생 vs 봇 — 사람은 모두 태양 팀, 달 팀은 같은 인원의 봇 (최대 10 대 10)
    fillWithBots: true,           // 팀 크기만큼 모자란 자리를 봇으로 채움 (5 대 5면 양 팀 모두 5명이 될 때까지)
    botLevel: 'normal',           // 봇 실력 'easy' / 'normal' / 'hard'
  },

  // 교사 설정 화면에서 고를 수 있는 값들
  ROOM_OPTIONS: {
    mode: ['math', 'mission', 'base'],
    map: ['arena', 'fort'],
    gameMinutes: [5, 8, 10, 12],
    baseMinutes: [10, 15, 20],   // 기지 파괴 모드의 게임 시간 (맵이 크고 타워·억제기·코어를 부숴야 해서 더 길게)
    targetScore: [20, 30, 40],
    difficulty: ['easy', 'normal', 'hard'],
    botLevel: ['easy', 'normal', 'hard'],
    vsBots: [false, true],
    pi: [3.14, 3],
    capSeconds: [30, 45, 60],
    missionLimit: [3, 4, 5, 6],
    teamSize: [2, 3, 4, 5],
    respawnSeconds: [3, 5, 7],
    baseRespawn: [6, 8, 10],     // 기지 파괴 모드의 재등장 시간 (기본) — 레벨이 오를수록 조금씩 더 길어짐
  },

  // ---------------- 체력과 재등장 ----------------
  // 재등장까지 걸리는 시간은 ROOM_DEFAULTS.respawnSeconds (교사 설정)
  RESPAWN: {
    PROTECT_SEC: 1.5,   // 다시 나타난 직후 잠깐 맞지 않는 보호 시간 (시작 지역 앞에서 계속 당하지 않게)
  },

  // ---------------- 에너지(⚡)와 특수기 ----------------
  // 수정 STEP 4: 특수기(스킬)는 에너지 터미널 문제를 맞혀 LEVEL 1이 되어야 쓸 수 있고,
  //   한 번 쓸 때 캐릭터마다 정해진 에너지가 듭니다. (characters.js 의 cost, levels)
  // 봇 실력 (교사 설정 「봇 실력」) — 쉬움은 예전 봇과 비슷, 어려움은 쫓아가고 피하고 스킬·궁극기까지 씀
  //   react: 한 발 쏜 뒤 다음 발까지 생각하는 시간 [최소, 최대] 초 · aimErr: 조준 흔들림(라디안)
  //   lead: 1이면 상대가 갈 곳을 미리 보고 쏨, 0이면 0.25초 전 자리 · chase: 사거리 밖 몇 m까지 쫓아감
  //   strafe: 싸우면서 옆으로 움직이기 · dodge: 날아오는 탄 피하기 · retreat: 체력이 이 비율 아래면 물러남
  //   skill/ult: 스킬·궁극기를 쓰는지 · focus: 체력 적은 상대부터 · think: 다음 스킬 생각까지 [최소, 최대] 초
  BOT: {
    easy:   { react: [0.9, 1.6], aimErr: 0.75, lead: 0,   chase: 0, strafe: 0,   dodge: 0,   retreat: 0,    skill: false, ult: false, focus: false, think: [6, 9] },
    normal: { react: [0.45, 0.9], aimErr: 0.35, lead: 0.5, chase: 3, strafe: 0.6, dodge: 0.3, retreat: 0.25, skill: true,  ult: true,  focus: false, think: [3, 5] },
    hard:   { react: [0.15, 0.35], aimErr: 0.1, lead: 1,   chase: 6, strafe: 1,   dodge: 0.8, retreat: 0.35, skill: true,  ult: true,  focus: true,  think: [1.2, 2.2] },
  },

  ENERGY: {
    START: 0,           // 경기 시작 때 에너지
    MAX: 60,
    ON_HIT: 3,          // 적중할 때
    PER_SEC_IN_ZONE: 1, // 에너지 존 안에 있을 때 초당
    ON_RESPAWN: 10,     // 재등장할 때
    MISSION_CORRECT: 20,            // 수학 미션: 힌트 없이 정답 (+ 스킬 LEVEL 1 올라감)
    MISSION_CORRECT_AFTER_HINT: 12, // 수학 미션: 힌트를 보고 정답 (+ 스킬 LEVEL 1 올라감)
    MISSION_REVEALED: 5,            // 수학 미션: 정답과 풀이를 봄 (참여 보상)
  },

  // ---------------- 에너지 존 점령 ----------------
  // 점령 게이지는 존의 넓이(㎡)만큼 채워야 완료됩니다.
  //   A존 28.26㎡ / C존 50.24㎡ / B존(가운데) 78.5㎡  → 넓은 존일수록 오래 걸림
  CAPTURE: {
    // 존 안의 인원수에 따른 초당 점령량(㎡/초) (4명 이상은 마지막 값)
    RATE_BY_COUNT: [0, 3, 4.5, 5.5, 6],
    SCORE_INTERVAL_SEC: 15,     // 점령한 존이 점수를 주는 간격
    DRIFT_PER_SEC: 2,           // 아무도 없을 때 게이지가 제자리로 돌아가는 속도(㎡/초)
                                //  - 주인 없는 존: 0으로 / 점령된 존: 가득으로
    OVERTIME_SEC: 90,           // 동점일 때 연장전 시간 (수정 STEP 6: 60 → 90초. 가운데 존도 버티기·점령 문제부터 다시라서 60초로는 거의 무승부)
    OVERTIME_ZONE: 'B',         // 새 STEP 2: 연장전은 가운데 핵심 존(B)에서

    // 수정 STEP 2: 점령은 "버티기 → 점령 문제 → 활성화 → 게이지" 순서
    //   존에 들어가 PREP_SEC 동안 버티면 [점령 문제 풀기]가 열리고,
    //   정답이면 우리 팀 전체가 그 존을 점령할 수 있게(활성화) 됩니다.
    PREP_SEC: 3,                // 점령 준비: 존 안에서 버텨야 하는 시간 (밖으로 나가면 처음부터)
    QUESTION_SEC: 30,           // 점령 문제 제한 시간 (푸는 동안만 무적) — 수정 STEP 6: 경기마다 교사 설정 capSeconds 로 바뀜
    RETRY_SEC: 5,               // 점령 도전 실패·포기 후 다시 도전까지
    QUESTION_GRACE_SEC: 3,      // 교사 기기가 학생 기기의 30초를 기다려 주는 여유 (인터넷 지연)
  },

  // ---------------- 수학 터미널 (STEP 11) ----------------
  // 수정 STEP 4: 에너지 터미널 = 스킬 성장. 정답마다 스킬 LEVEL +1 (최대 3).
  //   문제를 푸는 동안 무적이 아님 → 공격을 그대로 받음 (팀원이 지켜 주는 전략)
  //   문제 중 체력이 0이 되면 도전 취소(보상 없음) → 재등장 뒤 다시 터미널로
  MISSION: {
    COOLDOWN_SEC: 20,       // 미션 하나를 끝낸 뒤 다음 미션까지 기다리는 시간 (개인별)
    OWN_SIDE_ONLY: true,    // 우리 팀 쪽 터미널만 사용 가능

    SHIELD_HP: 40,          // (예전 STEP 13 개인 보호막 — 지금은 쓰지 않음, 그림 계산용으로만 남김)
    // 새 STEP 4: 넓어진 경기장에서 터미널에 다녀오는 시간만큼 손해 보지 않도록 — 정답이면 체력 가득 + 잠깐 빨리 달려 돌아감
    //   (시험 경기에서 문제를 많이 푼 팀이 오히려 지는 일이 많았음 → 수학 문제를 푸는 것이 늘 이득이 되게)
    CORRECT_FULL_HEAL: true,
    CORRECT_SPRINT_SEC: 4,  // 이 시간 동안 이동속도 ×1.25 (스피더 MAX 가속과 같은 값)
    // 오답 뒤 다시 도전까지 기다리는 시간 (점령 문제는 이 동안 무적이 풀림, 터미널 문제는 원래 무적 없음)
    RETRY_WAIT_SEC: 5,
  },

  // ---------------- 수정 STEP 5: TEAM BOOST ----------------
  // 스킬이 LEVEL 3 MAX인 학생이 에너지 터미널 문제를 맞히면, 개인 강화 대신 우리 팀 전체에 작은 도움 하나.
  // (선생님이 특수기를 "사용 안 함"으로 하면 첫 정답부터 TEAM BOOST)
  // 정답을 맞힌 학생이 4가지 중 하나를 고름. 6초 안에 안 고르면 지금 팀에 가장 필요한 것(추천)이 자동으로.
  TEAM_BOOST: {
    COOLDOWN_SEC: 30,       // 개인 쿨타임: TEAM BOOST 뒤 다음 터미널 문제까지 (계속 문제만 풀어 버프를 쌓지 못하게)
    SAME_TYPE_SEC: 20,      // 같은 종류는 팀 전체에서 이 시간 안에 다시 고를 수 없음 (중첩 방지)
    AUTO_PICK_SEC: 6,
    HEAL_PCT: 0.12,         // TEAM HEAL: 최대 체력의 12% 회복
    AMMO: 1,                // TEAM AMMO: 탄약 1발 (캐릭터 최대 탄약까지)
    SPEED_MULT: 1.1,        // TEAM SPEED: 이동속도 10% 빠르게
    SPEED_SEC: 5,           //   5초 (이미 켜져 있으면 겹치지 않고 시간만 새로)
    CHARGE: 8,              // TEAM CHARGE: 스킬 에너지 ⚡ +8
    TYPES: [
      { id: 'heal',   label: 'TEAM HEAL',   desc: '팀 전체 체력 +12%' },
      { id: 'ammo',   label: 'TEAM AMMO',   desc: '팀 전체 탄약 +1' },
      { id: 'speed',  label: 'TEAM SPEED',  desc: '팀 전체 5초 동안 10% 빠르게' },
      { id: 'charge', label: 'TEAM CHARGE', desc: '팀 전체 스킬 에너지 ⚡+8' },
    ],
  },

  // ---------------- 기지 파괴 모드 (base.js) ----------------
  // 상대 코어를 부수면 승리. 순서: 길의 타워 → 그 길 억제기 → 코어 (억제기를 하나라도 부숴야 코어가 피해를 받음)
  //   억제기를 부순 길에서는 우리 팀 미니언이 「슈퍼 미니언」(체력·공격 SUPER 배)으로 나옴
  // 시간이 끝나면: 부순 타워가 많은 팀 → 같으면 남은 기지 체력(타워+코어 %)이 많은 팀 → 그래도 같으면 무승부
  BASE: {
    TOWER:  { hp: 520,  r: 1.3, range: 7.5, interval: 1.1, dmgPlayer: 16, dmgMinion: 30 },
    INHIB:  { hp: 380,  r: 1.2, range: 0,   interval: 9,   dmgPlayer: 0,  dmgMinion: 0 }, // 억제기: 공격하지 않음
    CORE:   { hp: 900,  r: 2.0, range: 8,   interval: 1.0, dmgPlayer: 22, dmgMinion: 40 },
    // 교실 피드백: 기본 공격으로 타워·코어 깨기가 너무 어려움 → 0.8 → 1.5배, 체력도 줄임 (타워 650→520 · 억제기 500→380 · 코어 1200→900)
    CALM_SEC: 4,           // 공격하지 않고 맞지도 않은 채 4초가 지나면
    CALM_REGEN_PCT: 0.04,  //   1초에 최대 체력의 4%씩 자연 회복 (100 → 약 25초면 가득)
    COOLDOWN_MULT: 1.15,   // 탄약 제한 없음: 공격 쿨타임 = 충전 시간 ÷ √탄약 수 × 1.15 (메딕 0.45초 · 스피더 0.41초 연사 / 블래스터 0.96초 · 레인저 1.2초)
    STRUCT_DMG_MULT: 1.5,  // 캐릭터가 타워·억제기·코어에 주는 피해 배수 (궁극기는 이 값의 절반)
    // 미니언: 길을 따라 걸어가며 가까운 상대(미니언 → 캐릭터 → 타워 순)를 공격
    MINION: { hp: 70, speed: 3.0, r: 0.45, range: 3.4, aggro: 6, interval: 1.1, damage: 7, dmgStruct: 10 },
    WAVE_SEC: 25,          // 미니언 무리가 나오는 간격 (초)
    FIRST_WAVE_SEC: 6,     // 경기 시작 뒤 첫 무리
    WAVE_SIZE: 3,          // 한 길에 한 번에 나오는 미니언 수
    SUPER: { hp: 1.8, damage: 1.6, r: 0.6 }, // 상대 억제기를 부순 길의 우리 미니언
    // 경험치(XP)와 레벨 (최대 10) — 터미널 대신 경험치로 성장
    //   레벨 2 → 고유 스킬 LEVEL 1 · 레벨 4 → 스킬 LEVEL 2(궁극기 해금) · 레벨 6 → 스킬 LEVEL 3 MAX
    //   레벨마다 최대 체력 +6% · 주는 피해 +5%
    // 교실 피드백: 스킬 LEVEL 3 MAX(캐릭터 레벨 6) 뒤에도 계속 성장 → 최대 레벨 15, 레벨마다 특전(PERKS)
    MINUTES: 15,           // 기지 파괴 모드 기본 게임 시간 (분) — 교사 설정 10 / 15 / 20분
    RESPAWN: 8,            // 기지 파괴 모드 기본 재등장 시간 (초) — 교사 설정 6 / 8 / 10초
    RESPAWN_PER_LV: 0.5,   // 캐릭터 레벨 1 오를 때마다 재등장 +0.5초 (레벨 15 = +7초) — 쓰러뜨린 쪽이 밀 시간
    LEVEL_MAX: 15,
    XP_NEED: [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080, 1300, 1540, 1800, 2080, 2380], // 레벨 n 이 되는 데 필요한 누적 경험치 (n = 1~15)
    // 레벨 7~15 특전 (앞 레벨 것은 그대로 쌓임)
    //   skill: 스킬 범위 +m (강화 단계) · speed: 이동속도 배수 · reload: 탄약 충전 배수 · cost: 스킬 에너지 배수
    //   ult: 궁극기 게이지가 차는 배수 · regen: 1초에 체력 회복
    PERKS: {
      7:  { name: '스킬 강화 1', skill: 0.3 },
      8:  { name: '이동속도 +6%', speed: 1.06 },
      9:  { name: '스킬 강화 2', skill: 0.3 },
      10: { name: '탄약 충전 +15%', reload: 1.15 },
      11: { name: '스킬 강화 3', skill: 0.3 },
      12: { name: '스킬 에너지 -25%', cost: 0.75 },
      13: { name: '스킬 강화 4', skill: 0.3 },
      14: { name: '궁극기 게이지 +40%', ult: 1.4 },
      15: { name: '전설: 1초에 체력 +2', regen: 2 },
    },
    SKILL_AT: [2, 4, 6],   // 스킬 LEVEL 1·2·3 이 되는 캐릭터 레벨
    HP_PER_LV: 0.06,
    DMG_PER_LV: 0.05,
    // 교실 피드백: 미션(터미널) 없이 — 미니언이나 상대를 쓰러뜨려야 경험치 (가만히 있으면 안 오름)
    XP: {
      PER_SEC: 0,          // 살아 있기만 해서는 경험치 없음
      MINION: 15,          // 미니언 쓰러뜨림 (마지막 한 방)
      MINION_NEAR: 6,      // 가까이(9m) 있던 우리 팀
      KNOCKOUT: 50,        // 상대 캐릭터 쓰러뜨림
      ASSIST: 20,          // 4초 안에 함께 맞힌 우리 팀
      TOWER: 60,           // 타워를 부수면 우리 팀 모두
      TERMINAL: 0,         // (기지 파괴 모드에는 터미널이 없음)
      TERMINAL_TRY: 0,
    },
  },

  // ---------------- 궁극기 (ultimate.js) ----------------
  // 에너지 터미널 LEVEL 2 에서 해금 → 게이지 0~100%. 캐릭터 역할에 맞는 "실제로 일어난" 행동으로만 참
  //   (가득 찬 친구를 회복하거나, 아무도 없는 곳에 쏘는 것은 0 — 실제 피해·회복·둔화만 셈)
  //   100% → ULTIMATE READY! (버튼이 빛남, 소리는 그 순간 한 번) → 쓰면 0%
  //   궁극기를 쓰는 동안(효과가 남아 있는 동안)은 게이지가 차지 않음
  ULTIMATE: {
    MAX: 100,
    CHARGE: {
      blaster:  { damage: 0.55 },                         // 상대에게 준 실제 피해 1 → 0.55%  (약 180 피해로 가득)
      guardian: { taken: 0.45, protect: 0.5, zone: 0.8 }, // 받은 피해 1 → 0.45% · 보호막이 막은 피해 1 → 0.5% · 점령지역 지키기 1초 → 0.8%
      medic:    { heal: 0.75 },                           // 친구를 실제로 회복시킨 양 1 → 0.75% (나 자신·가득 찬 친구는 0)
      speeder:  { hit: 3.5, capture: 0.5, assist: 6 },    // 명중 1번 → 3.5% · 점령 게이지 1㎡ → 0.5% · 상대를 쓰러뜨리는 데 함께함 → 6%
      engineer: { device: 0.8, defend: 0.5 },             // 터렛이 준 실제 피해 1 → 0.8% · 터렛 원 안의 상대 1명·1초 → 0.5% (최대 2명)
      frost:    { slow: 2.2 },                            // 상대 1명을 1초 동안 실제로 느리게 함 → 2.2%
      magnet:   { pull: 2.4, damage: 0.3 },               // 상대를 실제로 끌어당긴 거리 1m → 2.4% · 준 피해 1 → 0.3%
      bomber:   { damage: 0.4 },                          // 기본 공격·지뢰로 준 실제 피해 1 → 0.4% (지뢰 한 방이 커서 조금 낮게)
      ranger:   { damage: 0.5, mark: 1.2 },               // 준 피해 1 → 0.5% · 레이더로 상대 1명을 1초 찾아냄 → 1.2%
    },
    // 교실 피드백: 게이지가 너무 천천히 참 → 위 비율 전체에 곱하는 값 + 가만히 있어도 조금씩 참
    CHARGE_MULT: 1.6,      // 역할 행동으로 차는 양 × 1.6
    PASSIVE_PER_SEC: 0.35, // 살아 있으면 1초에 0.35%씩 저절로 (역할 행동 없이도 약 5분이면 가득)
    ASSIST_SEC: 4,         // 스피더: 쓰러지기 전 이 시간 안에 맞혔으면 "함께함"
    MAX_ULT_DAMAGE_PCT: 0.6, // 궁극기 한 번의 피해는 상대 최대 체력의 60%까지 (즉사 불가)
  },

  // 빠른 시험용 설정: 주소 끝에 ?quick=1 을 붙이면 적용 (1분, 목표 10점, 5초마다 점수, 미션 쿨다운 10초)
  QUICK_TEST: { gameMinutes: 1, targetScore: 10, scoreInterval: 5, missionCooldown: 10 },

  // STEP 17: 소리 (audio.js)
  SOUND: {
    // 처음 음량 (0~1). 기기마다 바꾼 값은 그 기기에 기억됩니다. (localStorage: circleBattle_masterVolume …)
    //   배경음은 작게(30%) → 총소리·정답 소리·궁극기 소리를 덮지 않게
    DEFAULT_VOLUME: { master: 1.0, bgm: 0.3, sfx: 0.7 },
    OUTPUT_GAIN: 1.6,      // 전체 소리 키움 (태블릿 스피커용). 너무 크면 줄이기
    // 소리 파일이 있는 폴더 (assets/audio/bgm/이름.mp3, assets/audio/sfx/이름.mp3)
    //   파일을 바꾸고 싶으면 같은 이름으로 덮어쓰기만 하면 됩니다. 없거나 못 불러오면:
    //   효과음 → 브라우저가 직접 만든 짧은 소리로 대신 / 배경음 → 조용히 (게임은 그대로)
    BGM_DIR: 'assets/audio/bgm/',
    SFX_DIR: 'assets/audio/sfx/',
    EXT: '.mp3',
    BGM_DUCK: 0.65,        // 수학 문제 창이 열리면 배경음을 이만큼으로 (30% → 약 20%)
    BGM_FADE_SEC: 0.8,     // 배경음이 바뀔 때 부드럽게 넘어가는 시간
    DANGER_SEC: 30,        // 남은 시간이 이만큼이면 battle → danger 로 자연스럽게
    WARN_SEC: 60,          // 이때 작은 경고음 한 번
    COUNT_SEC: 10,         // 마지막 10초는 1초마다 째깍
    // 예전 방식(STEP 17)의 파일 지정도 그대로 쓸 수 있음 — 예) correct: 'sounds/correct.mp3'
    FILES: {},
  },

  // ---------------- 멀티플레이 (STEP 16) ----------------
  // Firebase 프로젝트 설정 (Firebase 콘솔 → 프로젝트 설정 → 내 앱에서 복사한 값)
  // ※ apiKey는 비밀번호가 아니라 "어느 프로젝트인지" 알려 주는 값이라 공개되어도 괜찮습니다.
  //   대신 Realtime Database 규칙에서 circleBattle 경로만 읽고 쓸 수 있게 해 두세요. (README 참고)
  FIREBASE: {
    apiKey: 'AIzaSyA1uJwPj_1tCBJD8I5_CNBoIi_BKFRl8t0',
    authDomain: 'amongus-re.firebaseapp.com',
    databaseURL: 'https://amongus-re-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'amongus-re',
    storageBucket: 'amongus-re.firebasestorage.app',
    messagingSenderId: '278604527639',
    appId: '1:278604527639:web:b3d64320fbb2480c56c452',
  },
  NET: {
    ROOT: 'circleBattle',     // 데이터베이스 안에서 이 게임이 쓰는 폴더 (다른 게임 데이터와 섞이지 않게)
    SNAPSHOT_HZ: 8,           // 교사 기기가 경기 상황을 보내는 횟수 (초당) · 10 → 8 (5는 렉이 느껴져서 올림. 그래도 끊기면 10으로)
    INPUT_HZ: 12,             // 학생 기기가 내 위치를 보내는 횟수 (초당)
    EVENT_KEEP_SEC: 1.2,      // 효과·알림을 몇 초 동안 반복해서 보내 줄지 (중간에 한 번 놓쳐도 받게)
    CONNECT_TIMEOUT_SEC: 8,   // 방 만들기·참가를 기다리는 최대 시간
    ROOM_STALE_HOURS: 3,      // 이보다 오래된 방 번호는 새 방에 다시 쓸 수 있음
    AWAY_SEC: 6,              // STEP 18: 학생 기기 소식이 이만큼 없으면 "자리 비움" (캐릭터가 잠시 쉼)
  },
};

/* ------------------------------------------------------------
   원의 넓이 계산 도우미
   자바스크립트는 4 × 4 × 3.14 를 50.24000000000001 처럼 계산하기 때문에
   소수 둘째 자리에서 반올림해 교과서와 같은 값을 만듭니다.
   ------------------------------------------------------------ */
function circleArea(radius) {
  return Math.round(radius * radius * CONFIG.PI * 100) / 100;
}

// 수정 STEP 3: "원주율은 3.14로 계산하세요." / "원주율은 3으로 계산하세요."
// 끝 숫자 읽기에 받침이 있으면 '으로' (영·삼·육), 없거나 ㄹ 받침이면 '로' (일·이·사·오·칠·팔·구)
function piWithParticle(pi) {
  const last = String(pi).slice(-1);
  return pi + ('036'.indexOf(last) !== -1 ? '으로' : '로');
}
function piNoteText(pi) {
  return '※ 원주율은 ' + piWithParticle(pi === undefined ? CONFIG.PI : pi) + ' 계산하세요.';
}


/* ------------------------------------------------------------
   두 원의 넓이 비교 (STEP 10)
   반지름 a → b 일 때, 넓이 비 = (a×a) : (b×b)
   예) 2 → 4 : 4 : 16 = 1 : 4 → "4배"
       3 → 4 : 9 : 16         → "약 1.8배"
       4 → 2 : 16 : 4 = 4 : 1 → "1/4배"
   ------------------------------------------------------------ */
function compareCircles(a, b) {
  const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y));
  const sa = a * a, sb = b * b;
  const g = gcd(sa, sb);
  const left = sa / g, right = sb / g;
  let times;
  const exact = sb / sa;
  if (left === 1) times = right + '배';                       // 1 : 4 → 4배
  else if (right === 1) times = '1/' + left + '배';           // 4 : 1 → 1/4배
  else if (Number.isInteger(exact * 100)) times = exact + '배'; // 4 : 9 → 2.25배 (딱 나누어떨어짐)
  else times = '약 ' + (Math.round(exact * 10) / 10) + '배';  // 9 : 16 → 약 1.8배
  return {
    radiusRatio: b / a,
    areaA: circleArea(a),
    areaB: circleArea(b),
    ratioText: left + ' : ' + right,  // 가장 간단한 넓이 비
    squareText: sa + ' : ' + sb,      // 반지름×반지름 끼리의 비
    times,
  };
}
