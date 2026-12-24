/* ============================================================
   서클 배틀 - 기지 파괴 모드 (base.js)
   ------------------------------------------------------------
   「롤(LoL)」처럼 상대 기지를 부수는 모드 — 기지전 맵(lanes, 112m × 60m)에서만
     - 팀마다 타워 3개(위·가운데·아래 길) + 기지 앞 코어. 상대 코어를 부수면 승리
       코어는 그 팀 타워를 1개 이상 부숴야 피해를 받음 (그 전에는 「보호」)
     - 미니언: 25초마다 길마다 3마리씩 나와 길을 따라 걸어감. 가까운 상대(미니언 → 캐릭터 → 타워)를 공격
     - 타워·코어: 사거리 안의 상대를 자동 공격 (미니언을 먼저 노림 → 미니언과 함께 밀면 안전)
     - 성장: 터미널 대신 경험치(XP)로 레벨 1~10
         미니언·상대를 쓰러뜨리거나 타워를 부수면 (터미널·미션 없음)
         레벨 2 → 고유 스킬 LEVEL 1 · 레벨 4 → 스킬 LEVEL 2(궁극기 해금) · 레벨 6 → 스킬 LEVEL 3 MAX
         레벨마다 최대 체력 +6% · 주는 피해 +5%
   판정(피해·경험치·미니언 움직임)은 혼자·교사 기기에서만. 학생 기기는 받은 모습을 그림
   타워·미니언은 다른 코드(탄·스킬·궁극기)에서 "맞힐 수 있는 상대"(pseudo)로 함께 다룸
   ============================================================ */

const BaseMode = (function () {
  const B = CONFIG.BASE;
  const TAU = Math.PI * 2;
  const LANES = ['top', 'mid', 'bot'];
  let S = null;        // 지금 경기의 기지전 상태 (state.base 와 같은 물체) — 없으면 기지 파괴 모드가 아님
  let H = null;        // 그리기 도우미 { text, roundRect, hexAlpha }

  function initDraw(helpers) { H = helpers; }
  function on() { return !!S; }

  // ---------------- 경기 시작 ----------------
  function start(state) {
    if (state.settings.mode !== 'base') { S = null; state.base = null; return; }
    S = state.base = {
      structs: GameMap.structures.map(makeStruct),
      minions: [],
      waveT: B.FIRST_WAVE_SEC,
      nextId: 1,
    };
    state.targetScore = 6; // 점수 = 부순 상대 타워·억제기 수 (점수판 막대)
    state.players.forEach(initPlayer);
  }
  function stop() { S = null; }

  function makeStruct(s) {
    const C = CFG(s.kind);
    return { pseudo: 'struct', id: 'st-' + s.id, team: s.team, kind: s.kind, lane: s.lane, x: s.x, y: s.y,
      radius: C.r, hp: C.hp, maxHp: C.hp, alive: true, cd: 1, fireT: 9, tx: s.x, ty: s.y, hitFlash: 0, vx: 0, vy: 0, stats: {} };
  }

  function CFG(kind) { return kind === 'core' ? B.CORE : kind === 'inhib' ? B.INHIB : B.TOWER; }

  function initPlayer(p) {
    p.lvl = 1;
    p.xp = 0;
    p.skillLevel = 0;
    applyLevel(p, false);
    p.hp = p.maxHp;
  }

  // 레벨 → 최대 체력·피해·스킬 레벨
  function applyLevel(p, keepRatio) {
    const lv = p.lvl || 1;
    const before = p.maxHp || 0;
    p.hpMult = 1 + B.HP_PER_LV * (lv - 1);
    p.dmgMult = 1 + B.DMG_PER_LV * (lv - 1);
    p.maxHp = Math.round(CHARACTERS[p.charId].hp * p.hpMult);
    if (keepRatio && p.alive && before > 0) p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - before)); // 늘어난 만큼 체력도
    p.skillLevel = B.SKILL_AT.filter((at) => lv >= at).length;
    // 레벨 7~15 특전 (쌓임)
    p.skillPlus = 0; p.lvSpeed = 1; p.lvReload = 1; p.costMult = 1; p.ultMult = 1; p.regen = 0; p.skillEnh = 0;
    Object.keys(B.PERKS || {}).forEach((k) => {
      if (lv < Number(k)) return;
      const pk = B.PERKS[k];
      if (pk.skill) { p.skillPlus = Math.round((p.skillPlus + pk.skill) * 10) / 10; p.skillEnh++; }
      if (pk.speed) p.lvSpeed *= pk.speed;
      if (pk.reload) p.lvReload *= pk.reload;
      if (pk.cost) p.costMult *= pk.cost;
      if (pk.ult) p.ultMult *= pk.ult;
      if (pk.regen) p.regen += pk.regen;
    });
  }

  // ---------------- 경험치 (혼자·교사 기기) ----------------
  let onLevelHook = null; // (p, lvl, skillUp) → game.js 알림·효과
  function setLevelHook(fn) { onLevelHook = fn; }
  function addXp(p, amount) {
    if (!S || !p || p.pseudo || !(amount > 0)) return;
    p.xp = (p.xp || 0) + amount;
    while ((p.lvl || 1) < B.LEVEL_MAX && p.xp >= B.XP_NEED[p.lvl]) {
      const skillBefore = p.skillLevel | 0;
      p.lvl = (p.lvl || 1) + 1;
      applyLevel(p, true);
      if (onLevelHook) onLevelHook(p, p.lvl, (p.skillLevel | 0) > skillBefore ? p.skillLevel : 0);
    }
  }
  /** 다음 레벨까지 (0~1) — HUD */
  function xpProgress(p) {
    const lv = p.lvl || 1;
    if (lv >= B.LEVEL_MAX) return 1;
    const a = B.XP_NEED[lv - 1], b = B.XP_NEED[lv];
    return Math.max(0, Math.min(1, ((p.xp || 0) - a) / (b - a)));
  }

  // 상대 캐릭터를 쓰러뜨림 → 쓰러뜨린 사람 + 4초 안에 함께 맞힌 우리 팀
  function onKnockout(target, owner, players, time) {
    if (!S || !target || target.pseudo) return;
    if (owner && !owner.pseudo && owner.team !== target.team) addXp(owner, B.XP.KNOCKOUT);
    const by = target.baseHitBy || {};
    players.forEach((p) => {
      if (p === owner || p.team === target.team || by[p.id] === undefined) return;
      if (time - by[p.id] <= 4) addXp(p, B.XP.ASSIST);
    });
    target.baseHitBy = {};
  }
  function noteHit(target, owner, time) {
    if (target && !target.pseudo) target.calmT = 0; // 맞으면 자연 회복 멈춤 (타워·미니언에게 맞아도)
    if (owner && !owner.pseudo) owner.calmT = 0;    // 때려도 멈춤
    if (!S || !target || target.pseudo || !owner || owner.pseudo) return;
    (target.baseHitBy || (target.baseHitBy = {}))[owner.id] = time;
  }

  // ---------------- 맞힐 수 있는 상대 (탄·스킬·궁극기용) ----------------
  function targets() {
    if (!S) return [];
    return S.structs.filter((s) => s.alive).concat(S.minions.filter((m) => m.alive));
  }
  function find(id) {
    if (!S || typeof id !== 'string') return null;
    return S.structs.find((s) => s.id === id) || S.minions.find((m) => m.id === id) || null;
  }
  // 코어: 그 팀 억제기를 하나라도 부숴야 / 억제기: 같은 길 타워를 부숴야
  function coreOpen(team) { return !!S && S.structs.some((s) => s.team === team && s.kind === 'inhib' && !s.alive); }
  function inhibOpen(s) { return !!S && S.structs.some((o) => o.team === s.team && o.kind === 'tower' && o.lane === s.lane && !o.alive); }
  function vulnerable(s) {
    if (s.pseudo !== 'struct') return true;
    if (s.kind === 'core') return coreOpen(s.team);
    if (s.kind === 'inhib') return inhibOpen(s);
    return true;
  }

  // 타워·코어 둘레에서 밀어냄 (collision.js resolveCircle 이 부름) — 모든 기기
  function pushOut(e) {
    if (!S || e.pseudo === 'struct') return false;
    let hit = false;
    for (const s of S.structs) {
      if (!s.alive) continue;
      const dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy), R = s.radius + (e.radius || 0.5);
      if (d >= R) continue;
      const ux = d > 1e-6 ? dx / d : 1, uy = d > 1e-6 ? dy / d : 0;
      e.x = s.x + ux * R; e.y = s.y + uy * R;
      const into = (e.vx || 0) * ux + (e.vy || 0) * uy;
      if (into < 0) { e.vx -= into * ux; e.vy -= into * uy; }
      hit = true;
    }
    return hit;
  }

  /**
   * 캐릭터(또는 스킬)가 타워·미니언에 피해 (game.js applyDamage 가 부름)
   * @param h { effect(e), uiAll(fn, ...args), endGame(team, reason), players, time, score }
   * @returns 실제로 피해를 줬는지
   */
  function damage(t, dmg, owner, hx, hy, color, src, h) {
    if (!S || !t.alive) return false;
    // 교실 피드백: 궁극기(엔지니어 드론·블래스터 노바 탄 포함)는 타워·억제기·코어에 피해 없음
    if (t.pseudo === 'struct' && (src === 'ult' || src === 'drone')) {
      if (!t.ultMsgT || h.time - t.ultMsgT > 1.2) {
        t.ultMsgT = h.time;
        h.effect({ kind: 'dmg', x: t.x, y: t.y - 3, text: '궁극기는 건물에 안 통해요', color: '#9ee8ff', life: 0.9 });
      }
      return false;
    }
    if (!vulnerable(t)) {
      h.effect({ kind: 'spark', x: hx, y: hy, color: '#ffffff', life: 0.25 });
      if (!t.shieldMsgT || h.time - t.shieldMsgT > 1.2) {
        t.shieldMsgT = h.time;
        h.effect({ kind: 'dmg', x: t.x, y: t.y - 3, text: t.kind === 'core' ? '보호 · 억제기를 먼저!' : '보호 · 이 길 타워를 먼저!', color: '#9ee8ff', life: 0.9 });
      }
      return false;
    }
    if (owner && !owner.pseudo) {
      if (owner.dmgMult) dmg *= owner.dmgMult;
      if (t.pseudo === 'struct') dmg *= B.STRUCT_DMG_MULT;
    }
    dmg = Math.max(1, Math.round(dmg));
    const actual = Math.min(dmg, t.hp);
    t.hp -= actual;
    t.hitFlash = 0.15;
    if (owner && !owner.pseudo) {
      h.effect({ kind: 'spark', x: hx, y: hy, color, life: 0.25 });
      h.effect({ kind: 'dmg', x: t.x + (Math.random() - 0.5) * 0.6, y: t.y - t.radius - (t.pseudo === 'struct' ? 2.6 : 1.1),
        text: '-' + actual, color: src === 'ult' ? '#ffd84d' : '#e8ecff', life: 0.7 });
      owner.stats.hits++;
      owner.stats.damage += actual;
      if (t.pseudo === 'minion') t.lastBy = owner.id;
      // 궁극기 게이지: 미니언·타워에 준 피해는 반만 (농사로만 궁극기가 차지 않게)
      Ultimate.onDamage(owner, t, actual * 0.5, src || null, h.time);
    }
    if (t.hp <= 0) die(t, owner, h);
    return true;
  }

  function die(t, owner, h) {
    t.alive = false;
    t.hp = 0;
    const foe = t.team === 'SOLAR' ? 'LUNAR' : 'SOLAR';
    if (t.pseudo === 'minion') {
      h.effect({ kind: 'recharge', x: t.x, y: t.y, color: CONFIG.TEAMS[t.team].color, life: 0.5 });
      const killer = owner && !owner.pseudo ? owner : null;
      if (killer) {
        addXp(killer, B.XP.MINION);
        killer.stats.minions = (killer.stats.minions || 0) + 1;
        h.effect({ kind: 'dmg', x: t.x, y: t.y - 1.6, text: '+' + B.XP.MINION + ' XP', color: '#c6ff4a', life: 0.8, pid: killer.id });
      }
      h.players.forEach((p) => {
        if (p === killer || !p.alive || p.team !== foe) return;
        if (Math.hypot(p.x - t.x, p.y - t.y) <= 9) addXp(p, B.XP.MINION_NEAR);
      });
      return;
    }
    // 타워·코어
    h.effect({ kind: 'blast', x: t.x, y: t.y, r: t.radius + 2.5, color: CONFIG.TEAMS[t.team].color, life: 1.0, lv: 3 });
    h.effect({ kind: 'debris', x: t.x, y: t.y, color: CONFIG.TEAMS[t.team].color, life: 1.0 });
    if (t.kind === 'core') {
      h.uiAll('showToast', CONFIG.TEAMS[foe].name + '팀이 코어를 부쉈어요!', CONFIG.TEAMS[t.team].name + ' 기지 파괴', CONFIG.TEAMS[foe].color, 3500);
      h.endGame(foe, 'core');
      return;
    }
    h.score[foe] = (h.score[foe] || 0) + 1;
    if (owner && !owner.pseudo) owner.stats.towers = (owner.stats.towers || 0) + 1;
    h.players.forEach((p) => { if (p.team === foe) addXp(p, B.XP.TOWER); });
    const laneName = { top: '위', mid: '가운데', bot: '아래' }[t.lane] || '';
    if (t.kind === 'inhib') {
      h.uiAll('showToast', CONFIG.TEAMS[foe].name + '팀이 ' + laneName + ' 억제기를 부쉈어요!',
        CONFIG.TEAMS[t.team].name + ' 코어가 이제 공격받을 수 있어요 · ' + laneName + ' 길에 ' + CONFIG.TEAMS[foe].name + '팀 슈퍼 미니언 등장', CONFIG.TEAMS[foe].color, 3600);
    } else {
      h.uiAll('showToast', CONFIG.TEAMS[foe].name + '팀이 ' + laneName + ' 타워를 부쉈어요!',
        laneName + ' 억제기를 공격할 수 있어요 · ' + CONFIG.TEAMS[foe].name + '팀 모두 +' + B.XP.TOWER + ' XP', CONFIG.TEAMS[foe].color, 3200);
    }
  }

  // ---------------- 매 프레임 (혼자·교사 기기) ----------------
  /**
   * @param h { damagePlayer(p, dmg, color), effect, uiAll, endGame, players, time, score, hidden(o, team) }
   */
  function update(state, dt, h) {
    if (!S) return;
    // 1) 살아 있으면 조금씩 경험치 (교실 피드백: 지금은 0 — 쓰러뜨려야 오름)
    if (B.XP.PER_SEC > 0) state.players.forEach((p) => { if (p.alive) addXp(p, B.XP.PER_SEC * dt); });
    // 레벨 15 전설: 체력 회복
    state.players.forEach((p) => { if (p.alive && p.regen > 0 && p.hp < p.maxHp) Player.heal(p, p.regen * dt); });
    // 자연 회복: 공격하지 않고 맞지도 않은 채 CALM_SEC초가 지나면 1초에 최대 체력의 CALM_REGEN_PCT씩 참
    state.players.forEach((p) => {
      if (!p.alive) { p.calmT = 0; return; }
      p.calmT = (p.calmT || 0) + dt;
      if (p.calmT >= B.CALM_SEC && p.hp < p.maxHp && !p.inCapQ) {
        Player.heal(p, p.maxHp * B.CALM_REGEN_PCT * dt);
        p.calmFx = (p.calmFx || 0) + dt;
        if (p.calmFx >= 1.2) { p.calmFx = 0; if (h.effect) h.effect({ kind: 'healPulse', x: p.x, y: p.y, color: '#6dffa8', life: 0.6, pid: p.id }); }
      }
    });
    // 2) 미니언 무리
    S.waveT -= dt;
    if (S.waveT <= 0) {
      S.waveT = B.WAVE_SEC;
      spawnWave();
    }
    // 3) 미니언
    S.minions.forEach((m) => { if (m.alive) updateMinion(m, state, dt, h); });
    separate();
    S.minions = S.minions.filter((m) => m.alive || (m.goneT = (m.goneT || 0) + dt) < 0.3);
    S.minions = S.minions.filter((m) => m.alive);
    // 4) 타워·코어
    S.structs.forEach((s) => {
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
      if (s.alive) updateStruct(s, state, dt, h);
    });
  }

  function pathFor(team, lane) {
    const pts = GameMap.lanePaths[lane];
    return team === 'SOLAR' ? pts : pts.map(([x, y]) => [GameMap.width - x, y]);
  }

  function spawnWave() {
    ['SOLAR', 'LUNAR'].forEach((team) => {
      LANES.forEach((lane) => {
        const path = pathFor(team, lane);
        const [x0, y0] = path[0], [x1, y1] = path[1];
        // 상대 억제기를 부순 길이면 슈퍼 미니언
        const sup = S.structs.some((o) => o.team !== team && o.kind === 'inhib' && o.lane === lane && !o.alive);
        const hp = Math.round(B.MINION.hp * (sup ? B.SUPER.hp : 1));
        const d = Math.hypot(x1 - x0, y1 - y0) || 1;
        for (let i = 0; i < B.WAVE_SIZE; i++) {
          const n = S.nextId++;
          S.minions.push({ pseudo: 'minion', id: 'mn-' + n, n, team, lane, path, wp: 1,
            x: x0 - (x1 - x0) / d * i * 1.3 + (i % 2 ? 0.4 : -0.4), y: y0 - (y1 - y0) / d * i * 1.3,
            vx: 0, vy: 0, radius: sup ? B.SUPER.r : B.MINION.r, hp, maxHp: hp, alive: true, sup,
            cd: 0.3 + Math.random() * 0.5, fireT: 9, aim: 0, tgt: null, stats: {} });
        }
      });
    });
  }

  // 사거리 안 상대 고르기: 미니언 → 캐릭터 → 타워·코어
  function pickTarget(me, range, state, h, structFirst) {
    let best = null, bestD = Infinity, bestP = 9;
    const consider = (o, prio) => {
      if (!o.alive || o.team === me.team || o.inCapQ) return;
      const d = Math.hypot(o.x - me.x, o.y - me.y) - (o.radius || 0.7);
      if (d > range) return;
      if (prio > bestP || (prio === bestP && d >= bestD)) return;
      if (Collision.lineBlocked(me.x, me.y, o.x, o.y)) return;
      best = o; bestD = d; bestP = prio;
    };
    S.minions.forEach((o) => consider(o, 0));
    // 엔지니어 터렛도 미니언처럼 노림 (교실 피드백: 터렛이 타워·미니언에게 안 맞았음)
    (state.areas || []).forEach((a) => {
      if (a.kind !== 'turret' || a.dead || a.team === me.team) return;
      consider(turretTarget(a), 0);
    });
    state.players.forEach((o) => { if (!(h.hidden && h.hidden(o, me.team))) consider(o, structFirst ? 0 : 1); });
    S.structs.forEach((o) => { if (vulnerable(o)) consider(o, 2); }); // 아직 보호 중인 억제기·코어는 노리지 않음
    return best;
  }

  // 터렛을 노릴 때 쓰는 껍데기 (alive 는 터렛이 부서지면 false)
  function turretTarget(a) {
    return { turret: a, id: a.id, team: a.team, x: a.x, y: a.y, radius: CONFIG.SKILL_FX.TURRET_BODY, get alive() { return !a.dead; } };
  }

  // 미니언 밀어내기·끌어당기기 (블래스터 폭발·매그넷·가디언 돌진 등) — T초 동안 미끄러짐
  function knock(m, dx, dy, T) {
    if (!m || !m.alive) return;
    const t = T > 0 ? T : 0.25;
    m.kb = { vx: dx / t, vy: dy / t, t };
  }

  function updateMinion(m, state, dt, h) {
    const M = B.MINION;
    m.fireT += dt;
    const slow = typeof m.slowFactor === 'number' ? m.slowFactor : 1;
    m.slowFactor = 1; // 스킬이 매 프레임 다시 정함
    m.slowNow = slow; // 그림·주고받기용
    if (m.kb) { // 밀려나는 중: 걷지도 쏘지도 않음
      const s = Math.min(dt, m.kb.t);
      m.x += m.kb.vx * s; m.y += m.kb.vy * s;
      m.kb.t -= dt;
      if (m.kb.t <= 0) m.kb = null;
      m.vx = m.vy = 0;
      Collision.resolveCircle(m);
      return;
    }
    // 기절(가디언 돌진)·얼음(프로스트)·꽁꽁(매그넷 MAX): 못 움직이고 못 쏨
    if (m.stunT > 0 || m.frozenT > 0 || slow <= 0.01) return;
    m.cd -= dt * slow; // 느려지면 공격도 느려짐
    // 지금 노리는 상대가 아직 괜찮으면 그대로, 아니면 다시 고름
    let t = m.tgt;
    if (!t || !t.alive || Math.hypot(t.x - m.x, t.y - m.y) - (t.radius || 0.7) > M.aggro + 1) t = null;
    if (!t || (m.retarget = (m.retarget || 0) - dt) <= 0) {
      m.retarget = 0.5;
      t = pickTarget(m, M.aggro, state, h, false);
    }
    m.tgt = t;
    let gx, gy;
    if (t) {
      const d = Math.hypot(t.x - m.x, t.y - m.y) - (t.radius || 0.7);
      m.aim = Math.atan2(t.y - m.y, t.x - m.x);
      if (d <= M.range) {
        if (m.cd <= 0) {
          m.cd = M.interval;
          m.fireT = 0;
          m.tx = t.x; m.ty = t.y;
          const mul = m.sup ? B.SUPER.damage : 1;
          if (t.turret) {
            if (h.damageTurret) h.damageTurret(t.turret.id, Math.round(M.dmgStruct * 1.5 * mul), t.x, t.y, CONFIG.TEAMS[m.team].color);
          } else if (t.pseudo) {
            if (vulnerable(t)) hitPseudo(t, Math.round((t.pseudo === 'struct' ? M.dmgStruct : M.damage) * mul), h);
          } else {
            h.damagePlayer(t, Math.round(M.damage * mul), CONFIG.TEAMS[m.team].color);
          }
        }
        return;
      }
      gx = t.x; gy = t.y;
    } else {
      // 길 따라 걷기
      while (m.wp < m.path.length - 1 && Math.hypot(m.path[m.wp][0] - m.x, m.path[m.wp][1] - m.y) < 0.8) m.wp++;
      gx = m.path[m.wp][0]; gy = m.path[m.wp][1];
      m.aim = Math.atan2(gy - m.y, gx - m.x);
    }
    const dx = gx - m.x, dy = gy - m.y, d = Math.hypot(dx, dy);
    if (d < 0.05) return;
    const step = Math.min(d, M.speed * slow * dt);
    m.x += dx / d * step;
    m.y += dy / d * step;
    m.vx = m.vy = 0;
    Collision.resolveCircle(m);
  }

  // 미니언끼리 너무 겹치지 않게 살짝 밀어냄
  function separate() {
    const list = S.minions;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), R = a.radius + b.radius;
        if (d >= R || d < 1e-6) continue;
        const push = (R - d) / 2;
        a.x -= dx / d * push; a.y -= dy / d * push;
        b.x += dx / d * push; b.y += dy / d * push;
      }
    }
  }

  // 미니언·타워가 미니언·타워를 공격 (경험치 없음)
  function hitPseudo(t, dmg, h) {
    t.hp -= dmg;
    t.hitFlash = 0.12;
    if (t.hp <= 0) die(t, null, h);
  }

  function updateStruct(s, state, dt, h) {
    if (s.kind === 'inhib') return; // 억제기는 공격하지 않음
    const C = CFG(s.kind);
    s.cd -= dt;
    s.fireT += dt;
    let t = s.tgt;
    if (!t || !t.alive || t.inCapQ || Math.hypot(t.x - s.x, t.y - s.y) - (t.radius || 0.7) > C.range) t = null;
    if (!t) t = pickTarget(s, C.range, state, h, false);
    // 타워·코어는 타워를 노리지 않음
    if (t && t.pseudo === 'struct') t = null;
    s.tgt = t;
    if (!t || s.cd > 0) return;
    s.cd = C.interval;
    s.fireT = 0;
    s.tx = t.x; s.ty = t.y;
    if (t.turret) { if (h.damageTurret) h.damageTurret(t.turret.id, C.dmgMinion, t.x, t.y, CONFIG.TEAMS[s.team].color); }
    else if (t.pseudo) hitPseudo(t, C.dmgMinion, h);
    else h.damagePlayer(t, C.dmgPlayer, CONFIG.TEAMS[s.team].color);
  }

  // ---------------- 시간이 끝났을 때 ----------------
  //   부순 타워가 많은 팀 → 남은 기지 체력(%)이 많은 팀 → 무승부
  function timeWinner(score) {
    if (score.SOLAR !== score.LUNAR) return { team: score.SOLAR > score.LUNAR ? 'SOLAR' : 'LUNAR', reason: 'baseTowers' };
    const left = (team) => S.structs.filter((s) => s.team === team).reduce((sum, s) => sum + s.hp / s.maxHp, 0);
    const a = left('SOLAR'), b = left('LUNAR');
    if (Math.abs(a - b) > 0.001) return { team: a > b ? 'SOLAR' : 'LUNAR', reason: 'baseHp' };
    return { team: null, reason: 'baseDraw' };
  }

  // ---------------- 봇 (빈자리 채우기) ----------------
  // 길을 하나 맡아서 우리 미니언 맨 앞을 따라가고, 미니언이 없으면 우리 타워 앞에서 기다림. 체력이 낮으면 기지로
  function botGoal(p, state) {
    if (!S) return null;
    const lane = LANES[(p.slot | 0) % 3];
    const home = GameMap.spawns[p.team];
    if (p.hp < p.maxHp * 0.3) return { x: home.x + home.w / 2, y: home.y + home.h / 2 };
    const dir = p.team === 'SOLAR' ? 1 : -1;
    let front = null, best = -1;
    S.minions.forEach((m) => {
      if (!m.alive || m.team !== p.team || m.lane !== lane) return;
      const prog = m.wp * 1000 - Math.hypot(m.path[m.wp][0] - m.x, m.path[m.wp][1] - m.y);
      if (prog > best) { best = prog; front = m; }
    });
    if (front) return { x: front.x - dir * 2, y: front.y + ((p.slot | 0) % 2 ? 1.2 : -1.2) };
    const own = S.structs.find((s) => s.team === p.team && s.lane === lane && s.kind === 'tower' && s.alive) ||
      S.structs.find((s) => s.team === p.team && s.lane === lane && s.alive) ||
      S.structs.find((s) => s.team === p.team && s.kind === 'core');
    return { x: own.x + dir * 3, y: own.y + ((p.slot | 0) % 2 ? 1.5 : -1.5) };
  }

  // ---------------- 주고받기 (sync.js) ----------------
  const r1 = (v) => Math.round(v * 10) / 10;
  function encode() {
    if (!S) return null;
    return {
      s: S.structs.map((s) => [Math.round(s.hp), s.alive ? 1 : 0, r1(s.tx), r1(s.ty), s.fireT < 0.35 ? 1 : 0]),
      m: S.minions.filter((m) => m.alive).map((m) => [m.n, m.team === 'SOLAR' ? 1 : 2, r1(m.x), r1(m.y),
        Math.round(m.hp), Math.round(m.aim * 100) / 100, m.fireT < 0.3 ? 1 : 0, r1(m.tx || m.x), r1(m.ty || m.y), LANES.indexOf(m.lane), m.sup ? 1 : 0,
        m.stunT > 0 || m.frozenT > 0 || m.slowNow <= 0.01 ? 2 : m.slowNow < 1 ? 1 : 0]), // 상태: 1 느림 · 2 멈춤
      w: r1(S.waveT),
    };
  }
  function decode(state, v) {
    if (!S || !v) return;
    (Net.toArray(v.s) || []).forEach((d, i) => {
      const s = S.structs[i];
      if (!s || !d) return;
      if (d[0] < s.hp) s.hitFlash = 0.15;
      s.hp = d[0]; s.alive = !!d[1]; s.tx = d[2]; s.ty = d[3];
      if (d[4] && s.fireT > 0.35) s.fireT = 0;
    });
    const old = {};
    S.minions.forEach((m) => { old[m.n] = m; });
    S.minions = (Net.toArray(v.m) || []).filter(Boolean).map((d) => {
      const m = old[d[0]] || { pseudo: 'minion', id: 'mn-' + d[0], n: d[0], x: d[2], y: d[3], radius: B.MINION.r,
        maxHp: B.MINION.hp, alive: true, fireT: 9, vx: 0, vy: 0, stats: {} };
      m.team = d[1] === 1 ? 'SOLAR' : 'LUNAR';
      m.netX = d[2]; m.netY = d[3];
      if (d[4] < m.hp) m.hitFlash = 0.12;
      m.hp = d[4]; m.aim = d[5];
      if (d[6] && m.fireT > 0.3) m.fireT = 0;
      m.tx = d[7]; m.ty = d[8];
      m.lane = LANES[d[9]] || 'mid';
      m.sup = !!d[10];
      m.fx = d[11] || 0;
      if (m.sup) { m.radius = B.SUPER.r; m.maxHp = Math.round(B.MINION.hp * B.SUPER.hp); }
      m.alive = true;
      return m;
    });
    S.waveT = v.w || 0;
  }
  // 학생 기기: 받은 자리로 부드럽게
  function clientTick(dt) {
    if (!S) return;
    const k = 1 - Math.exp(-dt * 10);
    S.minions.forEach((m) => {
      if (m.netX !== undefined) { m.x += (m.netX - m.x) * k; m.y += (m.netY - m.y) * k; }
      m.fireT += dt;
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
    });
    S.structs.forEach((s) => {
      s.fireT += dt;
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
    });
  }

  // =========================================================
  //  그리기 (모든 기기)
  // =========================================================
  // 바닥: 타워·코어 받침 + 상대 타워 사거리(가까이 가면 빨간 원)
  function drawUnder(c, me, time) {
    if (!S) return;
    S.structs.forEach((s) => {
      const team = CONFIG.TEAMS[s.team];
      const C = CFG(s.kind);
      // 받침
      c.fillStyle = 'rgba(10, 12, 34, 0.55)';
      c.beginPath(); c.arc(s.x, s.y, s.radius + 0.9, 0, TAU); c.fill();
      c.strokeStyle = H.hexAlpha(team.color, s.alive ? 0.6 : 0.2);
      c.lineWidth = 0.1;
      c.beginPath(); c.arc(s.x, s.y, s.radius + 0.9, 0, TAU); c.stroke();
      if (!s.alive) return;
      if (s.kind === 'inhib') return; // 억제기는 공격하지 않으므로 사거리 없음
      // 상대 타워 사거리 (내가 가까이 가면)
      const near = me && me.alive && me.team !== s.team && Math.hypot(me.x - s.x, me.y - s.y) < C.range + 4;
      const mine = me && me.team === s.team;
      if (near || (!me && s.tgt)) {
        c.save();
        c.setLineDash([0.5, 0.35]);
        c.lineDashOffset = -time;
        c.strokeStyle = s.tgt && me && s.tgt === me ? 'rgba(255, 70, 90, 0.95)' : 'rgba(255, 90, 110, 0.6)';
        c.lineWidth = 0.12;
        c.beginPath(); c.arc(s.x, s.y, C.range, 0, TAU); c.stroke();
        c.fillStyle = 'rgba(255, 60, 90, 0.05)';
        c.fill();
        c.restore();
      } else if (mine) {
        c.save();
        c.strokeStyle = H.hexAlpha(team.color, 0.12);
        c.lineWidth = 0.06;
        c.beginPath(); c.arc(s.x, s.y, C.range, 0, TAU); c.stroke();
        c.restore();
      }
    });
  }

  // 타워·코어 + 미니언 (캐릭터와 같은 층)
  function drawUnits(c, time, onScreen, vr) {
    if (!S) return;
    S.minions.forEach((m) => { if (!vr || onScreen(vr, m.x, m.y, 1)) drawMinion(c, m, time); });
    S.structs.forEach((s) => { if (!vr || onScreen(vr, s.x, s.y, 4)) drawStruct(c, s, time); });
    // 공격 빛줄기 (위에)
    S.structs.forEach((s) => {
      if (!s.alive || s.fireT > 0.25) return;
      const k = 1 - s.fireT / 0.25;
      const top = s.kind === 'core' ? 3.2 : 3.0;
      c.save();
      c.strokeStyle = H.hexAlpha(CONFIG.TEAMS[s.team].color, 0.9 * k);
      c.lineWidth = 0.22 * k + 0.05;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(s.x, s.y - top); c.lineTo(s.tx, s.ty - 0.4); c.stroke();
      c.strokeStyle = 'rgba(255, 255, 255,' + 0.8 * k + ')';
      c.lineWidth = 0.07;
      c.stroke();
      c.fillStyle = 'rgba(255, 255, 255,' + 0.7 * k + ')';
      c.beginPath(); c.arc(s.tx, s.ty - 0.4, 0.35 * k + 0.1, 0, TAU); c.fill();
      c.restore();
    });
  }

  function drawStruct(c, s, time) {
    const team = CONFIG.TEAMS[s.team];
    const col = team.color;
    c.save();
    if (!s.alive) {
      // 부서진 잔해
      c.fillStyle = '#2a2f5a';
      [[-0.6, 0.2, 0.5], [0.5, 0.1, 0.45], [0, -0.3, 0.55], [0.2, 0.5, 0.35]].forEach(([dx, dy, r]) => {
        c.beginPath(); c.arc(s.x + dx * s.radius, s.y + dy * s.radius, r, 0, TAU); c.fill();
      });
      c.restore();
      return;
    }
    const core = s.kind === 'core';
    if (s.kind === 'inhib') { drawInhib(c, s, time); c.restore(); return; }
    const shielded = core && !coreOpen(s.team);
    const h = core ? 3.0 : 2.8;
    const w = core ? s.radius * 1.5 : s.radius * 1.15;
    // 그림자
    c.fillStyle = 'rgba(0, 0, 0, 0.35)';
    c.beginPath(); c.ellipse(s.x + 0.3, s.y + 0.35, s.radius * 1.05, s.radius * 0.55, 0, 0, TAU); c.fill();
    // 기둥 몸
    const g = c.createLinearGradient(s.x - w, 0, s.x + w, 0);
    g.addColorStop(0, '#2b3170');
    g.addColorStop(0.5, '#4a54a8');
    g.addColorStop(1, '#232860');
    c.fillStyle = g;
    c.strokeStyle = '#1a1433';
    c.lineWidth = 0.12;
    c.beginPath();
    c.moveTo(s.x - w, s.y);
    c.lineTo(s.x - w * 0.7, s.y - h);
    c.lineTo(s.x + w * 0.7, s.y - h);
    c.lineTo(s.x + w, s.y);
    c.quadraticCurveTo(s.x, s.y + w * 0.5, s.x - w, s.y);
    c.closePath();
    c.fill(); c.stroke();
    // 팀 색 띠
    c.fillStyle = H.hexAlpha(col, 0.9);
    c.fillRect(s.x - w * 0.82, s.y - h * 0.45, w * 1.64, 0.22);
    // 꼭대기 에너지 수정 (코어는 큰 구)
    const pulse = 0.5 + 0.5 * Math.sin(time * 3 + s.x);
    const cy = s.y - h - (core ? 0.9 : 0.6);
    const R = core ? 1.0 : 0.6;
    const gl = c.createRadialGradient(s.x, cy, 0, s.x, cy, R * 2.4);
    gl.addColorStop(0, H.hexAlpha(col, 0.55 + 0.25 * pulse));
    gl.addColorStop(1, H.hexAlpha(col, 0));
    c.fillStyle = gl;
    c.beginPath(); c.arc(s.x, cy, R * 2.4, 0, TAU); c.fill();
    c.fillStyle = col;
    c.strokeStyle = '#1a1433';
    c.lineWidth = 0.1;
    c.beginPath();
    if (core) c.arc(s.x, cy, R, 0, TAU);
    else { c.moveTo(s.x, cy - R * 1.3); c.lineTo(s.x + R * 0.75, cy); c.lineTo(s.x, cy + R * 1.1); c.lineTo(s.x - R * 0.75, cy); c.closePath(); }
    c.fill(); c.stroke();
    c.fillStyle = 'rgba(255, 255, 255, 0.75)';
    c.beginPath(); c.arc(s.x - R * 0.3, cy - R * 0.35, R * 0.22, 0, TAU); c.fill();
    if (s.hitFlash > 0) {
      c.fillStyle = 'rgba(255, 255, 255,' + s.hitFlash * 3 + ')';
      c.beginPath(); c.arc(s.x, cy, R * 1.2, 0, TAU); c.fill();
    }
    // 코어 보호막 (타워가 다 살아 있으면)
    if (shielded) {
      c.strokeStyle = 'rgba(158, 232, 255,' + (0.45 + 0.3 * pulse) + ')';
      c.lineWidth = 0.12;
      c.setLineDash([0.4, 0.25]);
      c.lineDashOffset = time;
      c.beginPath(); c.arc(s.x, s.y - h * 0.5, s.radius + 1.6, 0, TAU); c.stroke();
      c.setLineDash([]);
    }
    // 체력 막대
    const bw = core ? 4 : 3, by = cy - R - 0.9;
    c.fillStyle = 'rgba(10, 10, 30, 0.8)';
    H.roundRect(c, s.x - bw / 2 - 0.06, by - 0.06, bw + 0.12, 0.42, 0.12); c.fill();
    c.fillStyle = col;
    H.roundRect(c, s.x - bw / 2, by, bw * Math.max(0, s.hp / s.maxHp), 0.3, 0.1); c.fill();
    H.text(c, core ? (shielded ? '코어 (보호)' : '코어') : '타워', s.x, by - 0.45, 0.45, '#ffffff', 'bold');
    c.restore();
  }

  // 억제기: 낮은 받침 위에 떠서 도는 육각 수정 (같은 길 타워가 살아 있으면 보호막)
  function drawInhib(c, s, time) {
    const col = CONFIG.TEAMS[s.team].color;
    const open = inhibOpen(s);
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.5 + s.y);
    c.fillStyle = 'rgba(0, 0, 0, 0.35)';
    c.beginPath(); c.ellipse(s.x + 0.2, s.y + 0.3, s.radius * 1.1, s.radius * 0.5, 0, 0, TAU); c.fill();
    // 받침 (낮은 원기둥)
    c.fillStyle = '#2b3170';
    c.strokeStyle = '#1a1433';
    c.lineWidth = 0.1;
    c.beginPath(); c.ellipse(s.x, s.y - 0.2, s.radius * 1.1, s.radius * 0.5, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#4a54a8';
    c.beginPath(); c.ellipse(s.x, s.y - 0.45, s.radius * 0.95, s.radius * 0.42, 0, 0, TAU); c.fill(); c.stroke();
    // 떠 있는 육각 수정
    const cy = s.y - 1.7 - 0.15 * Math.sin(time * 2 + s.x);
    const R = 0.75;
    const gl = c.createRadialGradient(s.x, cy, 0, s.x, cy, R * 2.6);
    gl.addColorStop(0, H.hexAlpha(col, 0.5 + 0.3 * pulse));
    gl.addColorStop(1, H.hexAlpha(col, 0));
    c.fillStyle = gl;
    c.beginPath(); c.arc(s.x, cy, R * 2.6, 0, TAU); c.fill();
    c.save(); c.translate(s.x, cy); c.rotate(time * 0.8);
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; if (i) c.lineTo(Math.cos(a) * R, Math.sin(a) * R * 1.2); else c.moveTo(Math.cos(a) * R, Math.sin(a) * R * 1.2); }
    c.closePath();
    c.fillStyle = col; c.fill();
    c.strokeStyle = '#1a1433'; c.lineWidth = 0.09; c.stroke();
    c.fillStyle = 'rgba(255, 255, 255, 0.7)';
    c.beginPath(); c.moveTo(0, -R * 1.1); c.lineTo(R * 0.4, -R * 0.2); c.lineTo(0, 0); c.closePath(); c.fill();
    c.restore();
    if (s.hitFlash > 0) {
      c.fillStyle = 'rgba(255, 255, 255,' + s.hitFlash * 3 + ')';
      c.beginPath(); c.arc(s.x, cy, R * 1.2, 0, TAU); c.fill();
    }
    // 보호막 (같은 길 타워가 살아 있으면)
    if (!open) {
      c.strokeStyle = 'rgba(158, 232, 255,' + (0.45 + 0.3 * pulse) + ')';
      c.lineWidth = 0.1;
      c.setLineDash([0.35, 0.22]);
      c.lineDashOffset = time;
      c.beginPath(); c.arc(s.x, s.y - 1.1, s.radius + 1.0, 0, TAU); c.stroke();
      c.setLineDash([]);
    }
    const bw = 2.6, by = cy - R * 1.2 - 0.8;
    c.fillStyle = 'rgba(10, 10, 30, 0.8)';
    H.roundRect(c, s.x - bw / 2 - 0.06, by - 0.06, bw + 0.12, 0.38, 0.12); c.fill();
    c.fillStyle = col;
    H.roundRect(c, s.x - bw / 2, by, bw * Math.max(0, s.hp / s.maxHp), 0.26, 0.1); c.fill();
    H.text(c, open ? '억제기' : '억제기 (보호)', s.x, by - 0.42, 0.42, '#ffffff', 'bold');
  }

  function drawMinion(c, m, time) {
    const col = CONFIG.TEAMS[m.team].color;
    const bob = Math.sin(time * 9 + m.n) * 0.05;
    c.save();
    if (m.sup) { // 슈퍼 미니언: 크게 + 금빛 왕관
      c.translate(m.x, m.y); c.scale(1.35, 1.35); c.translate(-m.x, -m.y);
      c.fillStyle = '#ffd84d';
      c.strokeStyle = '#1a1433';
      c.lineWidth = 0.05;
      c.beginPath();
      c.moveTo(m.x - 0.28, m.y - 0.58 + bob); c.lineTo(m.x - 0.3, m.y - 0.86 + bob); c.lineTo(m.x - 0.12, m.y - 0.7 + bob);
      c.lineTo(m.x, m.y - 0.92 + bob); c.lineTo(m.x + 0.12, m.y - 0.7 + bob); c.lineTo(m.x + 0.3, m.y - 0.86 + bob); c.lineTo(m.x + 0.28, m.y - 0.58 + bob);
      c.closePath(); c.fill(); c.stroke();
    }
    c.fillStyle = 'rgba(0, 0, 0, 0.3)';
    c.beginPath(); c.ellipse(m.x, m.y + 0.38, 0.42, 0.16, 0, 0, TAU); c.fill();
    // 몸 (작은 동그란 로봇)
    const g = c.createRadialGradient(m.x - 0.15, m.y - 0.35 + bob, 0.05, m.x, m.y - 0.2 + bob, 0.55);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, col);
    g.addColorStop(1, H.hexAlpha(col, 0.75));
    c.fillStyle = m.hitFlash > 0 ? '#ffffff' : g;
    c.strokeStyle = '#1a1433';
    c.lineWidth = 0.08;
    c.beginPath(); c.arc(m.x, m.y - 0.2 + bob, 0.45, 0, TAU); c.fill(); c.stroke();
    // 바이저 + 눈 (바라보는 쪽)
    const fx = Math.cos(m.aim || 0) >= 0 ? 1 : -1;
    c.fillStyle = '#1a1433';
    H.roundRect(c, m.x - 0.28 + fx * 0.06, m.y - 0.36 + bob, 0.56, 0.2, 0.1); c.fill();
    c.fillStyle = '#9dfff0';
    c.beginPath(); c.arc(m.x - 0.1 + fx * 0.12, m.y - 0.26 + bob, 0.05, 0, TAU); c.arc(m.x + 0.1 + fx * 0.12, m.y - 0.26 + bob, 0.05, 0, TAU); c.fill();
    // 안테나
    c.strokeStyle = '#1a1433';
    c.lineWidth = 0.05;
    c.beginPath(); c.moveTo(m.x, m.y - 0.64 + bob); c.lineTo(m.x, m.y - 0.82 + bob); c.stroke();
    c.fillStyle = col;
    c.beginPath(); c.arc(m.x, m.y - 0.86 + bob, 0.07, 0, TAU); c.fill();
    // 느려짐(파란 고리) · 멈춤(얼음 덩어리) 표시 — 스킬이 먹힌 것을 볼 수 있게
    const fxs = m.fx !== undefined ? m.fx : (m.stunT > 0 || m.frozenT > 0 || m.slowNow <= 0.01 ? 2 : m.slowNow < 1 ? 1 : 0);
    if (fxs === 2) {
      c.fillStyle = 'rgba(170, 230, 255, 0.45)';
      c.strokeStyle = 'rgba(230, 250, 255, 0.9)';
      c.lineWidth = 0.05;
      H.roundRect(c, m.x - 0.55, m.y - 0.8, 1.1, 1.15, 0.15); c.fill(); c.stroke();
    } else if (fxs === 1) {
      c.strokeStyle = 'rgba(140, 220, 255, 0.85)';
      c.lineWidth = 0.07;
      c.setLineDash([0.15, 0.1]);
      c.beginPath(); c.ellipse(m.x, m.y + 0.3, 0.6, 0.24, 0, 0, TAU); c.stroke();
      c.setLineDash([]);
    }
    // 쏘는 빛
    if (m.fireT < 0.15 && m.tx !== undefined) {
      const k = 1 - m.fireT / 0.15;
      c.strokeStyle = H.hexAlpha(col, 0.9 * k);
      c.lineWidth = 0.08;
      c.beginPath(); c.moveTo(m.x, m.y - 0.25); c.lineTo(m.tx, m.ty - 0.3); c.stroke();
    }
    // 체력 (줄었을 때만)
    if (m.hp < m.maxHp) {
      c.fillStyle = 'rgba(10, 10, 30, 0.8)';
      c.fillRect(m.x - 0.45, m.y - 1.12, 0.9, 0.14);
      c.fillStyle = col;
      c.fillRect(m.x - 0.45, m.y - 1.12, 0.9 * Math.max(0, m.hp / m.maxHp), 0.14);
    }
    c.restore();
  }

  // 미니맵: 타워·코어(네모), 미니언(작은 점)
  function drawMinimap(c) {
    if (!S) return;
    S.minions.forEach((m) => {
      c.fillStyle = H.hexAlpha(CONFIG.TEAMS[m.team].color, 0.85);
      c.fillRect(m.x - 0.5, m.y - 0.5, 1, 1);
    });
    S.structs.forEach((s) => {
      const r = s.kind === 'core' ? 2.2 : s.kind === 'inhib' ? 1.2 : 1.6;
      c.fillStyle = s.alive ? CONFIG.TEAMS[s.team].color : 'rgba(120, 120, 150, 0.6)';
      c.fillRect(s.x - r, s.y - r, r * 2, r * 2);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 0.4;
      if (s.alive) c.strokeRect(s.x - r, s.y - r, r * 2, r * 2);
    });
  }

  return {
    initDraw, on, start, stop, initPlayer, applyLevel, addXp, xpProgress, setLevelHook, onKnockout, noteHit,
    targets, find, coreOpen, pushOut, damage, update, timeWinner, botGoal, knock,
    encode, decode, clientTick, drawUnder, drawUnits, drawMinimap,
    state: () => S,
  };
})();
