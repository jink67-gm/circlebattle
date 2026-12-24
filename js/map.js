/* ============================================================
   서클 배틀 - 맵 데이터 (map.js)
   ------------------------------------------------------------
   맵의 모든 위치와 크기는 미터(m) 단위입니다. (0, 0)은 왼쪽 위 모서리, x는 오른쪽, y는 아래쪽.
   새 STEP 2: 경기장 76m × 48m (예전 48m × 30m의 약 1.6배)
     - SOLAR는 왼쪽, LUNAR는 오른쪽에서 시작 (가로 화면·교실 TV에서 앞이 넓게 보이게)
     - 점령지역은 두 팀과 거리가 같도록 가운데 세로선(x = 38) 위에
         A 위쪽 레인 (반지름 3m, +1점) / B 가운데 핵심 (반지름 5m, +2점) / C 아래쪽 레인 (반지름 4m, +1점)
       존 사이 간격 6~7m (예전 1~2m)
     - 위·가운데·아래 3개 레인 + 맵 위·아래 가장자리 우회로 + 레인 사이 좁은 통로 + B 주변 넓은 교전 공간
     - 에너지 터미널 3종류
         뒤쪽 모서리(안전·멂, 우리 팀만)  /  가운데 공용(A·B·C 사이, 양 팀 모두 · 빠르지만 위험)
     - 부쉬(수풀): 점령지역 접근로·우회로·측면 길·장애물 뒤·터미널 주변 (존과 터미널은 덮지 않음)
   맵은 왼쪽 위 1/4만 적고, 좌우·위아래로 뒤집어 복사합니다. (두 팀이 완전히 공평)

   맵 3개 (GameMap.use(id) 로 경기 시작 때 바꿈 — 모든 기기가 같은 설정으로 같은 맵)
     arena  기본 경기장 (위 설명) — 점령 모드
     fort   요새 (84m × 50m) — 두 팀이 성 안에서 시작 · 넓은 들판 · 기둥으로 둘러싼 B 광장 · 위·아래 망루 A·C (점령 모드)
     lanes  기지전 맵 (112m × 60m) — 기지 파괴 모드 전용: 위·가운데·아래 3개 길, 정글, 타워 3개 + 코어
   ============================================================ */

const GameMap = (function () {
  // ---------------- 공통 도우미 ----------------
  function helpers(W, H) {
    const mirX = (r) => ({ ...r, x: W - r.x - r.w });
    const mirY = (r) => ({ ...r, y: H - r.y - r.h });
    return {
      mirX, mirY,
      quad: (list) => list.concat(list.map(mirX), list.map(mirY), list.map((r) => mirX(mirY(r)))), // 왼쪽 위 1/4 → 네 곳
      row: (list) => list.concat(list.map(mirX)),   // 왼쪽 → 좌우
      col: (list) => list.concat(list.map(mirY)),   // 위쪽 → 위아래
    };
  }
  const TERMINAL_SIZE = 1.4;     // 터미널 한 변 (m)
  const TERMINAL_USE_RANGE = 2;  // 이 거리 안에 오면 [수학 미션] 버튼이 나타남 (STEP 11)

  // =========================================================
  //  1) arena — 기본 경기장 (76m × 48m)
  // =========================================================
  function arena() {
    const W = 76, H = 48;
    const { quad, row } = helpers(W, H);
    // 수정 STEP 3과 같은 반지름(3·5·4m) → 문제은행의 "반지름 3m" 문제가 그대로 맞음
    const zones = [
      { id: 'A', x: W / 2, y: 9,  r: 3, points: 1 },   // 위쪽 레인
      { id: 'B', x: W / 2, y: 24, r: 5, points: 2 },   // 가운데 핵심 (교전이 가장 많이 일어나는 곳, 연장전)
      { id: 'C', x: W / 2, y: 39, r: 4, points: 1 },   // 아래쪽 레인
    ];
    const spawns = {
      SOLAR: { x: 0,     y: 18, w: 6, h: 12 },
      LUNAR: { x: W - 6, y: 18, w: 6, h: 12 },
    };
    // 벽 (레인 구분·우회로)
    const walls = quad([
      { x: 12, y: 15.2, w: 9, h: 0.8 },    // 위 레인 / 가운데 레인 사이 벽 (앞쪽 끝과 사이는 좁은 통로)
      { x: 25, y: 15.2, w: 5, h: 0.8 },
      { x: 16, y: 4.2,  w: 10, h: 0.8 },   // 맵 가장자리 우회로를 나누는 벽
      { x: 31.5, y: 17.5, w: 0.8, h: 3 },  // B 옆 방벽 (B 싸움의 엄폐물)
    ]);
    const crates = quad([
      { x: 30,   y: 8.3,  w: 1.4, h: 1.4 },   // A 앞 상자
      { x: 20.5, y: 8.6,  w: 1.2, h: 1.2 },   // 위 레인 상자
      { x: 22,   y: 19.5, w: 1.6, h: 1.6 },   // 가운데 레인 상자
      { x: 9.5,  y: 9.5,  w: 1.2, h: 1.2 },   // 뒤쪽 터미널 앞 상자
    ]).concat(row([
      { x: 29,   y: 23.2, w: 1.6, h: 1.6 },   // B 정면 상자
    ]));
    const pillars = row([
      { x: 12, y: 21.5, w: 1.4, h: 5 },       // 시작 지역 앞 기둥 (B로 곧장 가는 길을 막음)
    ]);
    // 부쉬 (수풀): 들어가면 상대 팀 화면에서 보이지 않음. 벽처럼 막지는 않음 (걸어서·탄이 지나감)
    const bushes = quad([
      { x: 27,   y: 1,    w: 5,   h: 3 },     // 가장자리 우회로 끝 → A 옆으로 나오는 길
      { x: 24.5, y: 18,   w: 4,   h: 3.5 },   // B로 들어가는 측면 길
      { x: 14,   y: 6,    w: 4.5, h: 3 },     // 위 레인 상자 뒤
      { x: 1.5,  y: 9.5,  w: 4,   h: 3.5 },   // 뒤쪽 터미널 가는 길
    ]);
    // 수학 터미널: (x, y)는 터미널의 중심. side: 쓸 수 있는 팀 (null = 두 팀 모두)
    const terminals = [
      { id: 'T1', side: 'SOLAR', x: 7,      y: 5,      kind: 'back' },    // 뒤쪽 모서리: 안전하지만 존까지 멂
      { id: 'T2', side: 'SOLAR', x: 7,      y: H - 5,  kind: 'back' },
      { id: 'T3', side: 'LUNAR', x: W - 7,  y: 5,      kind: 'back' },
      { id: 'T4', side: 'LUNAR', x: W - 7,  y: H - 5,  kind: 'back' },
      { id: 'T5', side: null,    x: W / 2,  y: 15.6,   kind: 'center' },  // 가운데 공용: A와 B 사이 (빠르지만 위험)
      { id: 'T6', side: null,    x: W / 2,  y: H - 15.6, kind: 'center' },//            B와 C 사이
    ];
    return { id: 'arena', name: '에너지 경기장', width: W, height: H, zones, spawns, walls, crates, pillars, bushes, terminals, deco: null };
  }

  // =========================================================
  //  2) fort — 요새 (84m × 50m, 점령 모드) — 교실 피드백: 기본 경기장과 너무 같아 완전히 새로 만듦
  //    · 두 팀이 각자 「성」 안에서 시작: 성벽에 문 3개 (앞문 · 위 옆문 · 아래 옆문) — 뒤쪽 터미널은 성 안 (안전)
  //    · 가운데는 레인 벽 없이 넓은 들판 + 흩어진 상자 → 어디로든 돌아갈 수 있음
  //    · B존(가운데)은 기둥 8개가 둥글게 둘러싼 「광장」 — 기둥 사이로 들락날락
  //    · A존(위)·C존(아래)은 맵 가장자리의 작은 「망루」: 양옆이 막혀 앞뒤로만 드나듦
  //    · 공용 터미널: 망루와 광장 사이 (가운데 세로선)
  // =========================================================
  function fort() {
    const W = 84, H = 50;
    const { quad, row } = helpers(W, H);
    const cx = W / 2, cy = H / 2;
    const zones = [
      { id: 'A', x: cx, y: 6.5, r: 3, points: 1 },     // 위 망루
      { id: 'B', x: cx, y: cy,  r: 5, points: 2 },     // 가운데 광장
      { id: 'C', x: cx, y: H - 6.5, r: 4, points: 1 }, // 아래 망루
    ];
    const spawns = {
      SOLAR: { x: 0,     y: 20, w: 6, h: 10 },
      LUNAR: { x: W - 6, y: 20, w: 6, h: 10 },
    };
    const walls = quad([
      { x: 12,   y: 11,   w: 0.8, h: 10 },   // 성 앞벽 (가운데 앞문 8m: y 21~29)
      { x: 0,    y: 11,   w: 5,   h: 0.8 },  // 성 윗벽 (옆문 x 5~8.5)
      { x: 8.5,  y: 11,   w: 4.3, h: 0.8 },
      { x: cx - 5.6, y: 1.5, w: 0.8, h: 7 }, // 망루 옆벽 (A는 위·아래로만 드나듦)
      { x: 24,   y: 7,    w: 6,   h: 0.8 },  // 들판 위쪽 가림벽
    ]);
    const crates = quad([
      { x: 17,   y: 15.5, w: 1.6, h: 1.6 },  // 성 앞 들판 (발전기 모양)
      { x: 21,   y: 19,   w: 1.4, h: 1.4 },
      { x: 18.5, y: 4,    w: 1.4, h: 1.4 },
      { x: 28,   y: 13,   w: 1.4, h: 1.4 },
      { x: cx - 4.4, y: 12.2, w: 1.2, h: 1.2 }, // 망루 앞 상자
    ]).concat(row([
      { x: 16,   y: 24.2, w: 1.6, h: 1.6 },  // 앞문 정면 엄폐 상자
    ]));
    // 광장 기둥 8개 (B 가운데에서 약 8m) — 위·아래·왼쪽·오른쪽은 비워 둠
    const ring = [];
    [150, 120].forEach((deg) => {
      const a = deg * Math.PI / 180;
      ring.push({ x: cx + Math.cos(a) * 8.2 - 0.7, y: cy - Math.sin(a) * 8.2 - 0.7, w: 1.4, h: 1.4 });
    });
    const pillars = quad(ring).concat(row([
      { x: 31,   y: cy - 1.2, w: 1.4, h: 2.4 }, // 광장 서쪽 입구 앞 기둥
    ]));
    const bushes = quad([
      { x: 13.5, y: 1.5,  w: 4.5, h: 3 },    // 성 위 옆문 → 위쪽 길
      { x: 26,   y: 16.5, w: 4,   h: 3.5 },  // 광장으로 가는 들판
      { x: cx - 9, y: 2,  w: 3,   h: 4 },    // 망루 옆
    ]).concat(row([
      { x: 13.4, y: 22.5, w: 2.4, h: 5 },    // 앞문 바로 밖
    ]));
    const terminals = [
      { id: 'T1', side: 'SOLAR', x: 4,     y: 15,     kind: 'back' },   // 성 안 (안전)
      { id: 'T2', side: 'SOLAR', x: 4,     y: H - 15, kind: 'back' },
      { id: 'T3', side: 'LUNAR', x: W - 4, y: 15,     kind: 'back' },
      { id: 'T4', side: 'LUNAR', x: W - 4, y: H - 15, kind: 'back' },
      { id: 'T5', side: null,    x: cx,    y: 13.5,   kind: 'center' }, // 망루와 광장 사이
      { id: 'T6', side: null,    x: cx,    y: H - 13.5, kind: 'center' },
    ];
    const mX = (pts) => pts.map(([x, y]) => [W - x, y]);
    const mY = (pts) => pts.map(([x, y]) => [x, H - y]);
    const q = (lines) => lines.concat(lines.map(mX), lines.map(mY), lines.map((l) => mX(mY(l))));
    const deco = {
      conduits: q([
        [[4, 15.9], [4, 19], [6.5, 19]],                       // 성 안 터미널 → 시작 지역
        [[6.75, 11.8], [6.75, 9], [cx - 6, 9]],                // 위 옆문 → 망루
        [[12.8, 23], [26, 23], [26, 25], [30.4, 25]],      // 앞문 → 광장
      ]),
      corridors: [],
      laneMarks: [['A', cx - 8, 10], ['B', 22, cy], ['C', cx - 8, H - 10]],
      arrows: [[20, 25.5], [cx - 7.5, 9.6]],
      vents: [[2, 3], [9, 16], [22, 10], [33, 4]],
      court: 1,
      courtR: 9.4,
    };
    return { id: 'fort', name: '요새', width: W, height: H, zones, spawns, walls, crates, pillars, bushes, terminals, deco };
  }

  // =========================================================
  //  3) lanes — 기지전 맵 (112m × 60m, 기지 파괴 모드)
  //    양 팀 기지는 왼쪽·오른쪽 가운데. 위(TOP)·가운데(MID)·아래(BOT) 3개 길로 미니언이 걸어감
  //    길마다 우리 타워 1개 + 기지 앞 코어. 길 사이는 정글(벽·부쉬·공용 터미널)
  // =========================================================
  function lanes() {
    const W = 112, H = 60;
    const { quad, row, col } = helpers(W, H);
    const spawns = {
      SOLAR: { x: 0,     y: 25, w: 5, h: 10 },
      LUNAR: { x: W - 5, y: 25, w: 5, h: 10 },
    };
    const walls = quad([
      { x: 22,   y: 13.5, w: 10,  h: 0.8 },   // 위 길 아래쪽 정글 입구 벽
      { x: 22,   y: 13.5, w: 0.8, h: 6 },
      { x: 36,   y: 13.5, w: 8,   h: 0.8 },
      { x: 48,   y: 12,   w: 0.8, h: 7 },     // 가운데 강가 앞 세로벽
      { x: 27,   y: 23.5, w: 11,  h: 0.8 },   // 가운데 길 위쪽 벽 (정글과 가운데 길 사이)
      { x: 42,   y: 23.5, w: 8,   h: 0.8 },
      { x: 7,    y: 13,   w: 0.8, h: 8 },     // 기지 옆 벽 (기지 뒤로 돌아 들어오기 어렵게)
    ]);
    const crates = quad([
      { x: 26,   y: 4.4,  w: 1.4, h: 1.4 },   // 위 길 엄폐 상자
      { x: 42,   y: 9.4,  w: 1.2, h: 1.2 },
      { x: 38,   y: 18,   w: 1.6, h: 1.6 },   // 정글 상자
      { x: 22,   y: 27,   w: 1.4, h: 1.4 },   // 가운데 길 옆 상자
    ]);
    const pillars = col([
      { x: 55.3, y: 16, w: 1.4, h: 4 },       // 강 가운데 기둥 (위·아래)
    ]);
    const bushes = quad([
      { x: 30,   y: 15.5, w: 4.5, h: 3 },     // 정글 안
      { x: 41,   y: 20,   w: 5,   h: 2.6 },   // 가운데 길 옆 정글 끝
      { x: 50.5, y: 3.5,  w: 4.5, h: 2.6 },   // 위 길 강가
      { x: 18,   y: 19.5, w: 3,   h: 4 },     // 기지 앞 옆길
    ]).concat(col([
      { x: 53.5, y: 27.4, w: 5, h: 1.6 },     // 가운데 강 (위)
    ]));
    // 교실 피드백: 기지 파괴 모드는 터미널(미션) 없이 — 미니언·상대를 쓰러뜨려 레벨 업
    const terminals = [];
    // 타워·코어 (기지 파괴 모드) — lane: 지키는 길
    const structures = [
      { id: 'S1', team: 'SOLAR', kind: 'tower', lane: 'top', x: 30, y: 8 },
      { id: 'S2', team: 'SOLAR', kind: 'tower', lane: 'mid', x: 33, y: 30 },
      { id: 'S3', team: 'SOLAR', kind: 'tower', lane: 'bot', x: 30, y: H - 8 },
      { id: 'S4', team: 'SOLAR', kind: 'core',  lane: null,  x: 10, y: 30 },
      // 억제기: 길마다 기지 가까이 하나 — 그 길 타워를 부숴야 공격 가능, 억제기를 하나라도 부숴야 코어 공격 가능
      { id: 'S5', team: 'SOLAR', kind: 'inhib', lane: 'top', x: 15.6, y: 19 },
      { id: 'S6', team: 'SOLAR', kind: 'inhib', lane: 'mid', x: 20, y: 30 },
      { id: 'S7', team: 'SOLAR', kind: 'inhib', lane: 'bot', x: 15.6, y: H - 19 },
      { id: 'L1', team: 'LUNAR', kind: 'tower', lane: 'top', x: W - 30, y: 8 },
      { id: 'L2', team: 'LUNAR', kind: 'tower', lane: 'mid', x: W - 33, y: 30 },
      { id: 'L3', team: 'LUNAR', kind: 'tower', lane: 'bot', x: W - 30, y: H - 8 },
      { id: 'L4', team: 'LUNAR', kind: 'core',  lane: null,  x: W - 10, y: 30 },
      { id: 'L5', team: 'LUNAR', kind: 'inhib', lane: 'top', x: W - 15.6, y: 19 },
      { id: 'L6', team: 'LUNAR', kind: 'inhib', lane: 'mid', x: W - 20, y: 30 },
      { id: 'L7', team: 'LUNAR', kind: 'inhib', lane: 'bot', x: W - 15.6, y: H - 19 },
    ];
    // 미니언이 걷는 길 (SOLAR 쪽에서 출발 · LUNAR 는 좌우를 뒤집어 거꾸로)
    const lanePaths = {
      top: [[13, 27], [16, 8], [W - 16, 8], [W - 13, 27], [W - 10, 30]],
      mid: [[13, 30], [W - 10, 30]],
      bot: [[13, 33], [16, H - 8], [W - 16, H - 8], [W - 13, H - 33], [W - 10, 30]],
    };
    const mX = (pts) => pts.map(([x, y]) => [W - x, y]);
    const deco = {
      conduits: [
        [[13, 27], [16, 8], [W - 16, 8], [W - 13, 27]],
        [[13, 30], [W - 13, 30]],
        [[13, 33], [16, H - 8], [W - 16, H - 8], [W - 13, H - 33]],
      ],
      corridors: [],
      laneMarks: [['TOP', 22, 6], ['MID', 22, 32.2], ['BOT', 22, H - 6]],
      arrows: [[40, 8], [44, 30], [40, H - 8]],
      vents: [[4, 4], [20, 40], [33, 2], [12, 48]],
      court: null,
      river: true, // 가운데 강 (x = W/2 세로 띠)
    };
    return { id: 'lanes', name: '기지전 맵', width: W, height: H, zones: [], spawns, walls, crates, pillars, bushes, terminals,
      structures, lanePaths, deco };
  }

  const MAPS = { arena: arena(), fort: fort(), lanes: lanes() };
  const MAP_NAMES = { arena: '에너지 경기장', fort: '요새' }; // 점령 모드에서 고를 수 있는 맵

  const G = {
    TERMINAL_SIZE, TERMINAL_USE_RANGE, MAPS, MAP_NAMES,
    // 이 점이 들어 있는 부쉬 (없으면 null)
    bushAt(x, y) {
      for (const b of G.bushes) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
      }
      return null;
    },
    /** 경기에 쓸 맵 바꾸기 (경기 시작 때) — 바뀌었으면 true */
    use(id) {
      const m = MAPS[id] || MAPS.arena;
      if (G.id === m.id) return false;
      G.id = m.id;
      G.name = m.name;
      G.width = m.width;
      G.height = m.height;
      G.zones = m.zones.map((z) => ({ ...z, area: circleArea(z.r) }));
      G.spawns = m.spawns;
      G.walls = m.walls;
      G.crates = m.crates;
      G.pillars = m.pillars;
      G.bushes = m.bushes.map((b, i) => ({ ...b, id: 'K' + (i + 1) }));
      G.terminals = m.terminals;
      G.deco = m.deco || null;
      G.structures = m.structures || [];
      G.lanePaths = m.lanePaths || null;
      // 캐릭터와 발사체가 통과할 수 없는 모든 사각형 (터미널도 단단한 물체)
      G.solids = [].concat(m.walls, m.crates, m.pillars).concat(m.terminals.map((t) => ({
        x: t.x - TERMINAL_SIZE / 2, y: t.y - TERMINAL_SIZE / 2, w: TERMINAL_SIZE, h: TERMINAL_SIZE,
      })));
      // 맵에 맞춰 만들어 둔 것들 다시 (길 찾기·경기장 그림·부쉬 그림·미니맵)
      if (typeof Nav !== 'undefined' && Nav.reset) Nav.reset();
      if (typeof ArenaArt !== 'undefined' && ArenaArt.reset) ArenaArt.reset();
      if (typeof Renderer !== 'undefined' && Renderer.mapChanged) Renderer.mapChanged();
      return true;
    },
  };
  G.use('arena');
  return G;
})();
