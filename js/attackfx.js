/* ============================================================
   서클 배틀 - 기본 공격 그림 · 맞는 효과 (attackfx.js)
   ------------------------------------------------------------
   교실 피드백: 공격 효과와 타격감 업그레이드
     drawShot   날아가는 탄 — 캐릭터마다 다른 모양
       블래스터 플라스마탄 · 메딕 십자 회복탄 · 스피더 바늘 · 프로스트 회전하는 얼음 결정
       봄버 불붙은 폭탄 · 레인저 저격 예광탄 · 가디언 금빛 충격파
     drawImpact 맞은 자리 효과 (kind 'impact', text = 캐릭터 id) — 캐릭터마다 다른 터짐
   모든 기기가 그림만 함 (판정과 상관없음)
   ============================================================ */

const AttackFx = (function () {
  const TAU = Math.PI * 2;
  let H = null;
  let lite = false;
  function init(helpers) { H = helpers; }
  function setLite(on) { lite = !!on; }
  const ha = (hex, a) => H.hexAlpha(hex, a);

  function radial(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, ha(col, a));
    g.addColorStop(1, ha(col, 0));
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }

  // =========================================================
  //  날아가는 탄
  // =========================================================
  /** @returns 그렸으면 true (아니면 render.js 기본 모양) */
  function drawShot(c, b, team) {
    if (b.fromTurret) return false;
    const f = SHOT[b.charId];
    if (!f) return false;
    f(c, b, team, CHARACTERS[b.charId].accent);
    return true;
  }

  const SHOT = {
    // 블래스터: 길쭉한 플라스마 덩어리 + 빛 + 뒤로 흩어지는 불티
    blaster(c, b, team, acc) {
      const a = b.angle, s = b.size;
      if (!lite) radial(c, b.x, b.y, s * 3.2, acc, 0.45);
      for (let i = 1; i <= (lite ? 2 : 4); i++) {
        const back = i * 0.28 + ((b.traveled * 7 + i) % 1) * 0.12;
        const side = Math.sin(b.traveled * 11 + i * 2) * s * 0.6;
        c.fillStyle = ha(i % 2 ? '#ffd0db' : acc, 0.8 - i * 0.15);
        c.beginPath(); c.arc(b.x - b.dirX * back - b.dirY * side, b.y - b.dirY * back + b.dirX * side, s * (0.42 - i * 0.06), 0, TAU); c.fill();
      }
      c.save(); c.translate(b.x, b.y); c.rotate(a);
      c.fillStyle = team.color;
      c.beginPath(); c.ellipse(-s * 0.3, 0, s * 1.9, s * 1.05, 0, 0, TAU); c.fill();
      c.fillStyle = acc;
      c.beginPath(); c.ellipse(-s * 0.2, 0, s * 1.5, s * 0.78, 0, 0, TAU); c.fill();
      c.fillStyle = '#fff4f7';
      c.beginPath(); c.ellipse(s * 0.1, 0, s * 0.85, s * 0.42, 0, 0, TAU); c.fill();
      c.restore();
    },
    // 메딕: 초록 빛 구슬 안에 + 표시, 반짝이 꼬리
    medic(c, b, team, acc) {
      const s = b.size;
      if (!lite) radial(c, b.x, b.y, s * 2.8, acc, 0.4);
      for (let i = 1; i <= 3; i++) {
        const back = i * 0.3;
        c.fillStyle = ha('#d2ffec', 0.7 - i * 0.18);
        c.beginPath(); c.arc(b.x - b.dirX * back, b.y - b.dirY * back, s * (0.5 - i * 0.1), 0, TAU); c.fill();
      }
      c.fillStyle = team.color;
      c.beginPath(); c.arc(b.x, b.y, s * 1.15, 0, TAU); c.fill();
      c.fillStyle = acc;
      c.beginPath(); c.arc(b.x, b.y, s * 0.9, 0, TAU); c.fill();
      c.save(); c.translate(b.x, b.y); c.rotate(b.traveled * 3);
      c.fillStyle = '#ffffff';
      const w = s * 0.28, l = s * 0.62;
      c.fillRect(-w / 2, -l, w, l * 2); c.fillRect(-l, -w / 2, l * 2, w);
      c.restore();
    },
    // 스피더: 길고 가는 바늘 + 속도선
    speeder(c, b, team, acc) {
      const s = b.size, L = 1.5;
      const tx = b.x - b.dirX * L, ty = b.y - b.dirY * L;
      const g = c.createLinearGradient(tx, ty, b.x, b.y);
      g.addColorStop(0, ha(acc, 0));
      g.addColorStop(1, ha(acc, 0.95));
      c.strokeStyle = g;
      c.lineCap = 'round';
      c.lineWidth = s * 1.3;
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(b.x, b.y); c.stroke();
      c.strokeStyle = '#ffffff';
      c.lineWidth = s * 0.45;
      c.beginPath(); c.moveTo(b.x - b.dirX * 0.6, b.y - b.dirY * 0.6); c.lineTo(b.x + b.dirX * s, b.y + b.dirY * s); c.stroke();
      if (!lite) {
        c.strokeStyle = ha('#ffffff', 0.5);
        c.lineWidth = 0.03;
        [-1, 1].forEach((k) => {
          const ox = -b.dirY * k * s * 1.6, oy = b.dirX * k * s * 1.6;
          c.beginPath(); c.moveTo(b.x + ox - b.dirX * 0.9, b.y + oy - b.dirY * 0.9); c.lineTo(b.x + ox - b.dirX * 0.3, b.y + oy - b.dirY * 0.3); c.stroke();
        });
      }
    },
    // 프로스트: 빙글 도는 얼음 결정 + 눈송이 꼬리
    frost(c, b, team, acc) {
      const s = b.size * 1.25;
      if (!lite) radial(c, b.x, b.y, s * 2.4, '#bfefff', 0.4);
      for (let i = 1; i <= (lite ? 2 : 4); i++) {
        const back = i * 0.26;
        const side = Math.sin(b.traveled * 9 + i * 1.7) * 0.12;
        c.fillStyle = ha('#ffffff', 0.75 - i * 0.15);
        c.beginPath(); c.arc(b.x - b.dirX * back - b.dirY * side, b.y - b.dirY * back + b.dirX * side, 0.05, 0, TAU); c.fill();
      }
      c.save(); c.translate(b.x, b.y); c.rotate(b.traveled * 6);
      c.beginPath(); c.moveTo(0, -s * 1.3); c.lineTo(s * 0.65, 0); c.lineTo(0, s * 1.3); c.lineTo(-s * 0.65, 0); c.closePath();
      c.fillStyle = team.color; c.fill();
      c.beginPath(); c.moveTo(0, -s * 1.05); c.lineTo(s * 0.48, 0); c.lineTo(0, s * 1.05); c.lineTo(-s * 0.48, 0); c.closePath();
      c.fillStyle = acc; c.fill();
      c.beginPath(); c.moveTo(0, -s * 0.9); c.lineTo(s * 0.22, -s * 0.1); c.lineTo(0, 0); c.closePath();
      c.fillStyle = '#ffffff'; c.fill();
      c.restore();
    },
    // 봄버: 검은 폭탄 + 빙글 도는 심지 불꽃
    bomber(c, b, team) {
      const s = b.size;
      c.fillStyle = 'rgba(0, 0, 0, 0.25)';
      c.beginPath(); c.ellipse(b.x, b.y + s * 1.4, s * 0.9, s * 0.35, 0, 0, TAU); c.fill();
      c.fillStyle = team.color;
      c.beginPath(); c.arc(b.x, b.y, s * 1.15, 0, TAU); c.fill();
      c.fillStyle = '#3b3666';
      c.beginPath(); c.arc(b.x, b.y, s * 0.95, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.6)';
      c.beginPath(); c.arc(b.x - s * 0.35, b.y - s * 0.35, s * 0.25, 0, TAU); c.fill();
      const a = b.traveled * 8;
      const fx = b.x + Math.cos(a) * s * 1.1, fy = b.y + Math.sin(a) * s * 1.1;
      radial(c, fx, fy, s * 1.1, '#ffcf4a', 0.9);
      c.fillStyle = '#fff6c0';
      c.beginPath(); c.arc(fx, fy, s * 0.28, 0, TAU); c.fill();
    },
    // 레인저: 아주 빠른 예광탄 (긴 빛줄)
    ranger(c, b, team, acc) {
      const L = Math.min(2.6, 0.4 + b.traveled);
      const tx = b.x - b.dirX * L, ty = b.y - b.dirY * L;
      const g = c.createLinearGradient(tx, ty, b.x, b.y);
      g.addColorStop(0, ha(acc, 0));
      g.addColorStop(1, ha(acc, 0.9));
      c.strokeStyle = g;
      c.lineCap = 'round';
      c.lineWidth = b.size * 1.6;
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(b.x, b.y); c.stroke();
      c.strokeStyle = '#ffffff';
      c.lineWidth = b.size * 0.55;
      c.beginPath(); c.moveTo(b.x - b.dirX * L * 0.5, b.y - b.dirY * L * 0.5); c.lineTo(b.x, b.y); c.stroke();
      if (!lite) radial(c, b.x, b.y, b.size * 2.5, acc, 0.6);
    },
  };

  // 가디언 충격파: 두꺼운 금빛 호 2겹 + 앞으로 튀는 먼지
  // 메딕 치유 스프레이: 부채꼴로 퍼지는 초록 안개 + 반짝이는 십자 물방울
  function drawSpray(c, b, team) {
    const half = b.spread / 2, acc = CHARACTERS.medic.accent;
    const k = Math.min(1, b.traveled / b.range);
    const R = b.traveled;
    c.save();
    c.globalAlpha *= 1 - k * 0.65;
    // 안개 부채꼴 (가운데가 진하고 끝으로 갈수록 옅음)
    const g = c.createRadialGradient(b.originX, b.originY, 0.2, b.originX, b.originY, Math.max(0.5, R));
    g.addColorStop(0, ha('#eafff2', 0.05));
    g.addColorStop(0.6, ha(acc, 0.22));
    g.addColorStop(1, ha(acc, 0.42));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(b.originX, b.originY);
    c.arc(b.originX, b.originY, Math.max(0.3, R), b.angle - half, b.angle + half);
    c.closePath();
    c.fill();
    // 앞쪽 물결 테두리
    c.strokeStyle = ha('#d8ffe6', 0.8);
    c.lineWidth = 0.08;
    c.lineCap = 'round';
    c.beginPath(); c.arc(b.originX, b.originY, Math.max(0.3, R), b.angle - half * 0.95, b.angle + half * 0.95); c.stroke();
    // 물방울 알갱이 (일부는 + 모양)
    const n = lite ? 7 : 14;
    for (let i = 0; i < n; i++) {
      const f = ((i * 0.618) % 1);
      const a = b.angle - half + f * half * 2;
      const r = R * (0.45 + ((i * 0.37 + R * 0.9) % 1) * 0.55);
      const x = b.originX + Math.cos(a) * r, y = b.originY + Math.sin(a) * r;
      if (i % 4 === 0) {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 0.05;
        c.beginPath(); c.moveTo(x - 0.1, y); c.lineTo(x + 0.1, y); c.moveTo(x, y - 0.1); c.lineTo(x, y + 0.1); c.stroke();
      } else {
        c.fillStyle = i % 2 ? ha(acc, 0.9) : ha('#c9fff0', 0.9);
        c.beginPath(); c.arc(x, y, 0.05 + (i % 3) * 0.025, 0, TAU); c.fill();
      }
    }
    c.restore();
    return true;
  }

  function drawWave(c, b, team) {
    if (b.charId === 'medic') return drawSpray(c, b, team);
    if (b.charId !== 'guardian') return false;
    const half = b.spread / 2, acc = CHARACTERS.guardian.accent;
    const k = Math.min(1, b.traveled / b.range);
    c.save();
    c.lineCap = 'round';
    c.globalAlpha *= 1 - k * 0.5;
    // 바깥 빛
    c.strokeStyle = ha(acc, 0.25);
    c.lineWidth = b.size * 3;
    c.beginPath(); c.arc(b.originX, b.originY, b.traveled, b.angle - half, b.angle + half); c.stroke();
    c.strokeStyle = acc;
    c.lineWidth = b.size * 1.3;
    c.stroke();
    c.strokeStyle = '#fff6d0';
    c.lineWidth = b.size * 0.45;
    c.stroke();
    // 뒤따르는 두 번째 물결
    if (b.traveled > 0.6) {
      c.strokeStyle = ha(team.color, 0.6);
      c.lineWidth = b.size * 0.6;
      c.beginPath(); c.arc(b.originX, b.originY, b.traveled - 0.5, b.angle - half * 0.85, b.angle + half * 0.85); c.stroke();
    }
    if (!lite) {
      c.fillStyle = ha('#fff2b0', 0.85);
      for (let i = 0; i < 5; i++) {
        const a = b.angle - half + (i + 0.5) / 5 * half * 2;
        const r = b.traveled + 0.15 + ((b.traveled * 3 + i) % 1) * 0.3;
        c.beginPath(); c.arc(b.originX + Math.cos(a) * r, b.originY + Math.sin(a) * r, 0.06, 0, TAU); c.fill();
      }
    }
    c.restore();
    return true;
  }

  // 엔지니어 포탄: 연기 꼬리 + 빛나는 심지 (render.js drawShell 이 부름)
  function shellTrail(c, b, z) {
    if (lite) return;
    for (let i = 1; i <= 4; i++) {
      const t = Math.max(0, b.traveled - i * 0.45);
      const tt = b.range > 0 ? t / b.range : 0;
      const H = 1.0 + b.range * 0.12;
      const zz = 4 * H * tt * (1 - tt);
      const x = b.originX + b.dirX * t, y = b.originY + b.dirY * t - zz;
      c.fillStyle = 'rgba(220, 215, 240,' + (0.4 - i * 0.08) + ')';
      c.beginPath(); c.arc(x, y, 0.12 + i * 0.07, 0, TAU); c.fill();
    }
    radial(c, b.x, b.y - z, b.size * 2.4, '#ffb347', 0.5);
  }

  // =========================================================
  //  맞은 자리 효과 (kind: 'impact', text: 캐릭터 id, angle: 날아온 방향)
  // =========================================================
  function drawImpact(c, e) {
    const k = Math.min(1, e.age / e.life);
    const id = e.text;
    const acc = CHARACTERS[id] ? CHARACTERS[id].accent : '#ffffff';
    const a = e.angle || 0;
    const f = IMPACT[id] || IMPACT.blaster;
    c.save();
    c.globalAlpha = 1 - k;
    c.lineCap = 'round';
    f(c, e, k, acc, a);
    c.restore();
    return true;
  }

  function burstLines(c, x, y, n, r0, r1, w, col, rot) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const an = (rot || 0) + i * TAU / n;
      c.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0);
      c.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1);
    }
    c.stroke();
  }

  const IMPACT = {
    // 블래스터: 분홍 플라스마가 펑 — 꽉 찬 빛 + 가시 8개 + 고리
    blaster(c, e, k, acc) {
      radial(c, e.x, e.y, 0.5 + k * 0.9, '#ffffff', 0.9 * (1 - k));
      c.fillStyle = ha(acc, 0.55);
      c.beginPath(); c.arc(e.x, e.y, 0.25 + k * 0.7, 0, TAU); c.fill();
      burstLines(c, e.x, e.y, 8, 0.3 + k * 0.6, 0.6 + k * 1.1, 0.1 * (1 - k) + 0.03, acc, 0.3);
      c.strokeStyle = '#ffd0db';
      c.lineWidth = 0.06;
      c.beginPath(); c.arc(e.x, e.y, 0.4 + k * 1.2, 0, TAU); c.stroke();
    },
    // 가디언: 금빛 충격 고리 2개 + 날아온 쪽으로 밀리는 빛줄
    guardian(c, e, k, acc, a) {
      c.strokeStyle = acc;
      c.lineWidth = 0.14 * (1 - k) + 0.03;
      c.beginPath(); c.arc(e.x, e.y, 0.3 + k * 1.1, 0, TAU); c.stroke();
      c.strokeStyle = '#fff6d0';
      c.lineWidth = 0.06;
      c.beginPath(); c.arc(e.x, e.y, 0.15 + k * 0.7, 0, TAU); c.stroke();
      c.strokeStyle = ha(acc, 0.9);
      c.lineWidth = 0.08;
      c.beginPath();
      for (let i = -2; i <= 2; i++) {
        const an = a + i * 0.3;
        const d0 = 0.3 + k * 0.5, d1 = d0 + 0.5;
        c.moveTo(e.x + Math.cos(an) * d0, e.y + Math.sin(an) * d0);
        c.lineTo(e.x + Math.cos(an) * d1, e.y + Math.sin(an) * d1);
      }
      c.stroke();
    },
    // 메딕: 초록 + 들이 사방으로 톡톡
    medic(c, e, k, acc) {
      c.strokeStyle = ha(acc, 0.8);
      c.lineWidth = 0.06;
      c.beginPath(); c.arc(e.x, e.y, 0.2 + k * 0.8, 0, TAU); c.stroke();
      c.fillStyle = acc;
      for (let i = 0; i < 5; i++) {
        const an = i * TAU / 5 + 0.4, d = 0.25 + k * 0.9;
        const x = e.x + Math.cos(an) * d, y = e.y + Math.sin(an) * d - k * 0.3;
        const s = 0.1 * (1 - k * 0.5);
        c.fillRect(x - s * 0.35, y - s, s * 0.7, s * 2);
        c.fillRect(x - s, y - s * 0.35, s * 2, s * 0.7);
      }
    },
    // 스피더: 빠른 X자 베기 자국 2줄
    speeder(c, e, k, acc, a) {
      const L = 0.5 + k * 0.6;
      [0.6, -0.6].forEach((t, i) => {
        const an = a + Math.PI / 2 + t;
        c.strokeStyle = i ? '#ffffff' : acc;
        c.lineWidth = 0.1 * (1 - k) + 0.02;
        c.beginPath();
        c.moveTo(e.x - Math.cos(an) * L, e.y - Math.sin(an) * L);
        c.lineTo(e.x + Math.cos(an) * L, e.y + Math.sin(an) * L);
        c.stroke();
      });
      burstLines(c, e.x, e.y, 6, 0.2 + k * 0.5, 0.35 + k * 0.8, 0.04, ha(acc, 0.8), a);
    },
    // 엔지니어: 주황 폭발 연기 + 튀는 쇳조각
    engineer(c, e, k, acc) {
      radial(c, e.x, e.y, 0.6 + k * 1.2, '#ffb347', 0.85 * (1 - k));
      c.fillStyle = 'rgba(200, 190, 230,' + 0.5 * (1 - k) + ')';
      for (let i = 0; i < 5; i++) {
        const an = i * TAU / 5 + 0.2, d = 0.3 + k * 0.7;
        c.beginPath(); c.arc(e.x + Math.cos(an) * d, e.y + Math.sin(an) * d - k * 0.4, 0.22 + k * 0.2, 0, TAU); c.fill();
      }
      c.fillStyle = acc;
      for (let i = 0; i < 6; i++) {
        const an = i * TAU / 6 + 0.5, d = 0.2 + k * 1.4;
        c.save(); c.translate(e.x + Math.cos(an) * d, e.y + Math.sin(an) * d + k * k * 0.6); c.rotate(k * 8 + i);
        c.fillRect(-0.06, -0.06, 0.12, 0.12);
        c.restore();
      }
    },
    // 프로스트: 얼음 조각이 깨져 흩어짐 + 눈송이
    frost(c, e, k, acc) {
      for (let i = 0; i < 7; i++) {
        const an = i * TAU / 7 + 0.3, d = 0.15 + k * 1.0;
        c.save(); c.translate(e.x + Math.cos(an) * d, e.y + Math.sin(an) * d + k * k * 0.4); c.rotate(an + k * 5);
        c.beginPath(); c.moveTo(0, -0.16); c.lineTo(0.08, 0.08); c.lineTo(-0.08, 0.08); c.closePath();
        c.fillStyle = i % 2 ? '#ffffff' : acc; c.fill();
        c.restore();
      }
      c.strokeStyle = '#ffffff';
      c.lineWidth = 0.05;
      const s = 0.35 * (1 - k * 0.5);
      c.beginPath();
      for (let i = 0; i < 3; i++) {
        const an = i * Math.PI / 3 + k;
        c.moveTo(e.x - Math.cos(an) * s, e.y - Math.sin(an) * s); c.lineTo(e.x + Math.cos(an) * s, e.y + Math.sin(an) * s);
      }
      c.stroke();
    },
    // 매그넷: 사방으로 튀는 지그재그 번개
    magnet(c, e, k, acc) {
      radial(c, e.x, e.y, 0.5 + k * 0.6, '#7ef6ff', 0.7 * (1 - k));
      c.lineJoin = 'round';
      for (let i = 0; i < 5; i++) {
        const an = i * TAU / 5 + (e.age * 20 | 0) * 0.3;
        const r1 = 0.4 + k * 0.8;
        c.strokeStyle = i % 2 ? '#d8fbff' : acc;
        c.lineWidth = 0.05;
        c.beginPath();
        c.moveTo(e.x, e.y);
        for (let j = 1; j <= 3; j++) {
          const d = r1 * j / 3, jit = (j % 2 ? 0.14 : -0.14);
          c.lineTo(e.x + Math.cos(an) * d - Math.sin(an) * jit, e.y + Math.sin(an) * d + Math.cos(an) * jit);
        }
        c.stroke();
      }
    },
    // 봄버: 작은 불꽃 (큰 폭발은 미니 폭탄 burst 가)
    bomber(c, e, k) {
      radial(c, e.x, e.y, 0.5 + k * 0.7, '#ffcf4a', 0.9 * (1 - k));
      burstLines(c, e.x, e.y, 6, 0.2 + k * 0.4, 0.4 + k * 0.8, 0.06, '#ff7a3d', 0.2);
    },
    // 레인저: 몸을 꿰뚫는 듯한 청록 빛줄 + 날카로운 고리
    ranger(c, e, k, acc, a) {
      const L = 0.6 + k * 1.6;
      c.strokeStyle = acc;
      c.lineWidth = 0.12 * (1 - k) + 0.02;
      c.beginPath(); c.moveTo(e.x - Math.cos(a) * 0.3, e.y - Math.sin(a) * 0.3); c.lineTo(e.x + Math.cos(a) * L, e.y + Math.sin(a) * L); c.stroke();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 0.04;
      c.stroke();
      c.strokeStyle = ha(acc, 0.9);
      c.lineWidth = 0.05;
      c.beginPath(); c.ellipse(e.x, e.y, 0.2 + k * 0.5, 0.45 + k * 0.9, a, 0, TAU); c.stroke();
    },
  };

  return { init, setLite, drawShot, drawWave, shellTrail, drawImpact };
})();
