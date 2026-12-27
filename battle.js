/* ============================================================
   삼국지 : 패자의 길 — 전술 전투 (12 × 10 육각(Hex) 타일, odd-r 오프셋 · 61차)
   성벽·성문·숲·강·병량고 / 화계 / 일기토 / 포로
   · 홀수 행(y % 2 === 1)을 오른쪽으로 반 칸 민 벌집 육각 — 인접 6방향,
     거리 hexDist, 한 적을 둘러싼 최대 6부대 일제공격, 6방향 바람 화재.
   ============================================================ */
var SG3Battle = (function () {
  'use strict';

  /* 80차 — 성안 2줄(0·1행) + 성벽(2행) + 성 바깥(3~8행) 9×9 전장 · 육각 타일 확대 */
  var W = 9, H = 9;
  var WALL_Y = 2;               // 성벽 줄 (성문 4·5열)
  var GATE_COLS = [4, 5];
  var CLIMB_TURNS = 3;          // 등성(성벽 타고 오르기) 3합 소요
  var CLIMB_LOSS_PCT = 15;      // 등성 시작 시 방어군 집중포화로 현재 병력의 15% 손실
  var TURN_LIMIT = 30;
  /* 혼란 계랍 — 행뚜이 엉킨 부대는 공·방이 함께 준다 */
  var CONFUSED_POW = 0.78, CONFUSED_DEF = 0.82;
  var STRAT_RANGE = 3;          // 혼란·반란 계랍 사거리 (칸)
  /* 성벽 위 수비 — 성벽 칸(w)에 올라선 수비군이 받는 피해를 38% 줄인다.
     공격군은 성벽을 넘지 못하고 성문을 부수거나 성문 통로로만 성 안에 들어간다. */
  var WALL_GUARD = 0.62, WALL_GUARD_PCT = 38;
  /* 94차 — 성벽 방어(성의 def)는 999까지는 그대로 반영하고, 1,000~3,000 구간은 1/4만 반영해
     성문 내구도·수비 시작 사기가 3,000에서도 폭주하지 않게 잇는다(999→999 · 3,000→1,499.25).
     · 성문 내구도 380 + def × 6 : 999에서 6,374 → 3,000에서 9,374(+47%)
     · 수비 시작 사기 105 + def ÷ 12 : 999에서 188 → 3,000에서 230 */
  var DEF_LEGACY_MAX = 999;
  function defBattleEff(d) {
    d = Math.max(0, Number(d) || 0);
    return d <= DEF_LEGACY_MAX ? d : DEF_LEGACY_MAX + (d - DEF_LEGACY_MAX) / 4;
  }
  /* 치명타 — 낮은 확률로 한 번 더 크게 때린다 (무쌍 특기는 조금 더 자주) */
  var CRIT_P = 12, CRIT_UNMATCHED_P = 8, CRIT_BOOST = 0.25;

  /* ---------- 군량 · 군자금 (51차) ----------
     10합 = 1개월. 합마다 생존 병력에 비례해 조금씩, 10합마다 한 달분을 크게 먹는다.
     군량이 바닥나면 매 턴 아사 — 사기 -15, 병력 2% 이탈. */
  var MONTH_TURNS = 10;            // 10합 = 1개월
  var FOOD_TURN_K = 0.006;         // 82차 — 합마다: 병력 1,000명 당 약 6 (0.0006 → 0.006 · 군량 10배 스케일)
  var FOOD_MONTH_K = 0.12;         // 82차 — 한 달분: 병력 1,000명 당 약 120 (0.012 → 0.12 · 군량 10배 스케일)
  var STARVE_MORALE = 15;          // 군량 바닥 — 매 턴 사기 하락
  var STARVE_DESERT = 0.02;        // 군량 바닥 — 매 턴 병력 이탈 비율
  var BRIBE_GOLD = 150;            // 적장 회유(등용) 1회 군자금 — 63차 금 소비 절반 (300 → 150)
  var REVOLT_GOLD = 100;           // 반란 계략에 얹는 군자금 — 63차 (200 → 100)
  var BRIBE_BASE = 16;             // 회유 기본 성공률
  /* 53차 — 사기 독려: 선택 부대(인접 아군 포함)의 사기를 무력·지휘·매력 기반 +15~25 회복 */
  var ENCOURAGE_MIN = 15, ENCOURAGE_MAX = 25, ENCOURAGE_AURA = 0.5;

  /* ---------- 67차 전장 전술 3종 — ① 원군 · ④ 낙석/수계 · ⑥ 군량고 습격 ---------- */
  var REINF_MIN_DELAY = 2, REINF_MAX_DELAY = 3, REINF_MAX_UNITS = 2;   // 원군 도착 2~3합 뒤 · 최대 2부대
  var ROCK_DMG_MIN = 0.14, ROCK_DMG_RANGE = 0.10, ROCK_CONFUSE_P = 45;  // 낙석 — 큰 피해(14~24%) + 45% 확률 혼란
  var WATER_DMG_MIN = 0.08, WATER_DMG_RANGE = 0.08;                     // 수계 — 피해(8~16%) + 사기 저하 + 불길 진화
  var DEPOT_FOOD_CUT = 0.60, DEPOT_MORALE_DROP = 40;                    // 군량고 습격 — 군량 60% 소실 · 전 부대 사기 -40

  /* ---------- 68차 — ③ 인연 시너지 & 원수 도발 ---------- */
  var COLLAB_BONUS = 0.06;     // 인연 동료가 같은 적을 함께 칠 수 있는 자리면 +6%
  var RIVAL_MORALE_UP = 8;     // 원수 조우 — 도발한 쪽(방금 옮기거나 친 쪽) 사기 +8
  var RIVAL_MORALE_DOWN = 6;   // 맞선 원수 쪽 사기 -6
  var RIVAL_DUEL_BONUS = 6;    // 원수끼리의 일기토 — 양쪽 무력 +6

  function bondBetween(a, b) {
    return (typeof SG3Engine !== 'undefined' && SG3Engine.bondBetween) ? SG3Engine.bondBetween(a, b) : null;
  }
  function rivalBetween(a, b) {
    return (typeof SG3Engine !== 'undefined' && SG3Engine.rivalBetween) ? SG3Engine.rivalBetween(a, b) : null;
  }
  /* 같은 편에서 인연이면서 맞닿은(거리 1) 부대들 */
  function bondPartners(b, u) {
    var out = [];
    if (!b || !u || !u.alive || !u.officer) return out;
    for (var i = 0; i < b.units.length; i++) {
      var v = b.units[i];
      if (!v || v === u || !v.alive || v.side !== u.side || !v.officer) continue;
      var bd = bondBetween(u.officer, v.officer);
      if (bd && dist(u.x, u.y, v.x, v.y) <= 1) out.push({ unit: v, bond: bd });
    }
    return out;
  }
  /* 지금 이 부대에 발동 중인 인연 시너지 (없으면 {on:false}) */
  function synergyOf(b, u) {
    if (!b || !u || !u.alive || !u.officer) return { on: false };
    var adj = bondPartners(b, u);
    if (!adj.length) return { on: false };
    var best = adj[0];
    for (var i = 1; i < adj.length; i++) if ((adj[i].bond.atk || 0) > (best.bond.atk || 0)) best = adj[i];
    var names = [];
    for (var j = 0; j < adj.length; j++) if (names.indexOf(adj[j].unit.name) < 0) names.push(adj[j].unit.name);
    return {
      on: true, bond: best.bond, bondKey: best.bond.k, bondName: best.bond.n, kind: best.bond.kind,
      partners: names, atk: best.bond.atk || 0, def: best.bond.def || 0, morale: best.bond.morale || 0
    };
  }
  /* 인연 동료 중 적 t 와 맞닿은(협공 자리) 부대 */
  function collabPartner(b, u, t) {
    if (!b || !u || !t) return null;
    for (var i = 0; i < b.units.length; i++) {
      var v = b.units[i];
      if (!v || v === u || !v.alive || v.side !== u.side || !v.officer) continue;
      if (!bondBetween(u.officer, v.officer)) continue;
      if (dist(v.x, v.y, t.x, t.y) <= 1) return v;
    }
    return null;
  }
  /* 인연 시너지 발동 — 같은 편 인연 두 부대가 맞닿으면 쌍마다 1번만 알리고 사기를 올린다 */
  function activateSynergies(b, u) {
    if (!b || !u || !u.alive || !u.officer) return null;
    if (!b.synSeen) b.synSeen = {};
    var last = null;
    var partners = bondPartners(b, u);
    for (var i = 0; i < partners.length; i++) {
      var v = partners[i].unit, bd = partners[i].bond;
      var key = [u.officer, v.officer].sort().join('|');
      if (b.synSeen[key]) continue;
      b.synSeen[key] = 1;
      var up = Math.round(bd.morale || 0);
      if (up > 0) {
        u.morale = clamp(u.morale + up, 0, 120);
        v.morale = clamp(v.morale + up, 0, 120);
      }
      b.synSeq = (b.synSeq || 0) + 1;
      last = { seq: b.synSeq, a: u.name, b: v.name, bond: bd.n, kind: bd.kind, line: bd.line,
        atk: bd.atk || 0, def: bd.def || 0, morale: up, x: u.x, y: u.y };
      b.lastSynergy = last;
      b.noticeSeq = (b.noticeSeq || 0) + 1;
      b.lastNotice = { seq: b.noticeSeq, kind: 'bond',
        text: '✨ 인연 시너지 — ' + u.name + '·' + v.name + ' 「' + bd.n + '」 공격 +' + Math.round((bd.atk || 0) * 100) + '% · 방어 +' + Math.round((bd.def || 0) * 100) + '% · 사기 +' + up };
      log(b, '✨ 인연 시너지 — ' + u.name + '·' + v.name + ' 「' + bd.n + '」(' + bd.kind + ') 발동! 공격 +' +
        Math.round((bd.atk || 0) * 100) + '% · 방어 +' + Math.round((bd.def || 0) * 100) + '% · 사기 +' + up + ' — ' + bd.line);
    }
    return last;
  }
  /* 원수 조우 — 맞닿은 원수 쌍마다 1번만 대사를 외치고 사기를 흔든다 */
  function triggerRival(b, u, v) {
    if (!b || !u || !v || !u.alive || !v.alive) return null;
    if (!u.officer || !v.officer || u.side === v.side) return null;
    var rv = rivalBetween(u.officer, v.officer);
    if (!rv) return null;
    if (dist(u.x, u.y, v.x, v.y) > 1) return null;
    if (!b.rivalSeen) b.rivalSeen = {};
    var key = [u.officer, v.officer].sort().join('|');
    if (b.rivalSeen[key]) return null;
    b.rivalSeen[key] = 1;
    u.morale = clamp(u.morale + RIVAL_MORALE_UP, 0, 120);
    v.morale = clamp(v.morale - RIVAL_MORALE_DOWN, 0, 120);
    b.rivalSeq = (b.rivalSeq || 0) + 1;
    var rec = { seq: b.rivalSeq, a: u.name, b: v.name, line: rv.line, up: RIVAL_MORALE_UP, down: RIVAL_MORALE_DOWN,
      x: u.x, y: u.y };
    b.lastRival = rec;
    b.noticeSeq = (b.noticeSeq || 0) + 1;
    b.lastNotice = { seq: b.noticeSeq, kind: 'rival',
      text: '⚔ 원수 조우 — ' + u.name + ' vs ' + v.name + ' · 사기 +' + RIVAL_MORALE_UP + ' / -' + RIVAL_MORALE_DOWN };
    log(b, '⚔ 원수 조우 — ' + u.name + ' vs ' + v.name + ': ' + rv.line + ' (사기 +' + RIVAL_MORALE_UP + ' / -' + RIVAL_MORALE_DOWN + ')');
    return rec;
  }
  /* 부대 u 주변(거리 1)의 적 원수를 살핀다 */
  function rivalScanAt(b, u) {
    if (!b || !u || !u.alive || !u.officer) return null;
    var out = null;
    for (var i = 0; i < b.units.length; i++) {
      var v = b.units[i];
      if (!v || !v.alive || v.side === u.side || !v.officer) continue;
      if (dist(u.x, u.y, v.x, v.y) > 1) continue;
      var r = triggerRival(b, u, v);
      if (r && !out) out = r;
    }
    return out;
  }

  function num(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function roll(p) { return Math.random() * 100 < p; }

  function idx(x, y) { return y * W + x; }
  function cell(b, x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return null;
    return b.grid[idx(x, y)];
  }
  function unitAt(b, x, y) {
    for (var i = 0; i < b.units.length; i++) {
      var u = b.units[i];
      if (u.alive && u.x === x && u.y === y) return u;
    }
    return null;
  }
  function unitById(b, id) {
    for (var i = 0; i < b.units.length; i++) if (b.units[i].id === id) return b.units[i];
    return null;
  }
  /* ---------- 6방향 육각(Hex) 좌표계 — odd-r 오프셋 (61차) ----------
     홀수 행(y & 1)을 오른쪽으로 반 칸(0.5 * hexW) 민 벌집 육각.
     W=12, H=10 격자 데이터는 그대로 두고 인접·거리·이동을 육각 규칙으로 쓴다. */
  function neighbors(x, y) {
    var odd = (y & 1) === 1;
    var d = odd
      ? [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]]
      : [[1, 0], [-1, 0], [0, -1], [-1, -1], [-1, 1], [0, 1]];
    var out = [];
    for (var i = 0; i < 6; i++) {
      var nx = x + d[i][0], ny = y + d[i][1];
      if (nx >= 0 && ny >= 0 && nx < W && ny < H) out.push({ x: nx, y: ny });
    }
    return out;
  }
  /* 큐브 좌표로 바꿔 구하는 육각 거리 — 인접(거리 1)이면 1, 한 칸 건너면 2 */
  function hexDist(ax, ay, bx, by) {
    var aq = ax - ((ay - (ay & 1)) >> 1), ar = ay;
    var bq = bx - ((by - (by & 1)) >> 1), br = by;
    var as = -aq - ar, bs = -bq - br;
    return Math.max(Math.abs(aq - bq), Math.abs(ar - br), Math.abs(as - bs));
  }
  function dist(x1, y1, x2, y2) { return hexDist(x1, y1, x2, y2); }

  function typeOf(o) {
    if (!o) return '보병';
    if (o.weapon && TYPE[o.weapon]) return o.weapon;
    if (o.trait === '기병') return '기마';
    if (o.trait === '궁병') return '노궁';
    if (o.force >= 88) return '기마';
    if (o.force <= 64 && o.intel >= 80) return '노궁';
    return '보병';
  }

  /* 정통 턴제 전략 병과 4종 — icon 은 전장 부대 토큰에 병종 아이콘으로 찍힌다 (51차) */
  var TYPE = {
    '보병': { mp: 4, atk: 1.00, def: 1.14, range: 1, icon: '🛡️', key: null, label: '보병' },
    '기마': { mp: 8, atk: 1.20, def: 1.02, range: 1, icon: '🐎', key: 'horses', label: '기마' },
    '노궁': { mp: 3, atk: 0.86, def: 0.90, range: 2, icon: '🏹', key: 'crossbows', label: '노궁' },
    '강노': { mp: 3, atk: 1.16, def: 0.86, range: 3, icon: '🎯', key: 'heavyCrossbows', label: '강노' }
  };
  function isRanged(u) { return !!u && TYPE[u.type] && TYPE[u.type].range > 1; }

  /* ---------- 지형 8종 ----------
     p 평지 · f 숲 · h 구릉 · m 늪 · r 강 · w 성벽 · g 성문 · s 병량고
     move = 이동 비용, def = 방어 배율(1보다 작으면 그 자리에서 불리하다) */
  var TERR = {
    p: { n: '평지', move: 1, def: 1.00, fire: false, note: '진군과 돌격에 알맞은 땅' },
    f: { n: '숲', move: 2, def: 1.20, fire: true, note: '화계에 취약 · 기마 힘을 못 쓴다' },
    h: { n: '구릉', move: 2, def: 1.30, fire: false, note: '높은 땅 · 지키는 쪽이 유리' },
    m: { n: '늪', move: 3, def: 0.86, fire: false, note: '발이 빠진다 · 방어 불리 · 불놓기 불가' },
    r: { n: '강', move: 1, def: 1.00, fire: false, note: '🚢 배를 타고 건넌다 (수지 70↑ 또는 수군) — 수상에서 기동 +1 · 공방 보정' },
    w: { n: '성벽', move: 1, def: 1.00, fire: false, note: '수비군만 오른다 · 높은 곳에서 성을 지킨다 (피해 -38%)' },
    g: { n: '성문', move: 1, def: 1.00, fire: false, note: '부수기 전에는 지나갈 수 없다' },
    s: { n: '병량고', move: 1, def: 1.35, fire: false, note: '수비군 군량고 — 공격군이 습격하면 수비군 군량·사기가 급락한다' },
    q: { n: '보급 진영', move: 1, def: 1.00, fire: false, note: '공격군 보급 진영 — 수비군이 습격하면 공격군 군량·사기가 급락한다' }
  };
  function terrainOf(t) { return TERR[t] || TERR.p; }

  /* ---------- 날씨 · 바람 · 불 ----------
     전장이 열릴 때 맑음/비와 동·서·남·북 바람을 정한다.
     · 비가 오면 불이 1턴 만에 꺼지고(fire 1 → 다음 턴 진화), 맑으면 3턴 탄다(fire 3).
     · 맑은 날에는 바람이 부는 쪽 옆 칸(평지·숲·구릉)으로 불이 옮겨 붙는다.
     · 강·늪·성벽·성문에는 불이 붙지 않는다. */
  var WEATHER = {
    sun: { k: 'sun', n: '맑음', icon: '☀' },
    rain: { k: 'rain', n: '비', icon: '🌧' }
  };
  /* 61차 — 바람도 6방향 육각. 같은 줄의 동·서와, 행 홀짝에 따라 기우는 남동·남서·북동·북서 */
  var WIND = {
    '동': { n: '동' }, '남동': { n: '남동' }, '남서': { n: '남서' },
    '서': { n: '서' }, '북서': { n: '북서' }, '북동': { n: '북동' }
  };
  var WIND_LIST = ['동', '남동', '남서', '서', '북서', '북동'];
  /* (x,y) 에서 바람이 부는 쪽 이웃 육각 칸 */
  function windStep(x, y, dir) {
    var odd = (y & 1) === 1;
    switch (dir) {
      case '동': return { x: x + 1, y: y };
      case '서': return { x: x - 1, y: y };
      case '남동': return odd ? { x: x + 1, y: y + 1 } : { x: x, y: y + 1 };
      case '남서': return odd ? { x: x, y: y + 1 } : { x: x - 1, y: y + 1 };
      case '북동': return odd ? { x: x + 1, y: y - 1 } : { x: x, y: y - 1 };
      case '북서': return odd ? { x: x, y: y - 1 } : { x: x - 1, y: y - 1 };
      /* 옛 4방향 이름이 남아 있으면 가장 가까운 육각 방향으로 */
      case '남': return odd ? { x: x, y: y + 1 } : { x: x - 1, y: y + 1 };
      case '북': return odd ? { x: x, y: y - 1 } : { x: x - 1, y: y - 1 };
    }
    return { x: x + 1, y: y };
  }
  var FIRE_SUN = 3;          // 맑은 날 — 3턴 탄다
  var FIRE_RAIN = 1;         // 비 오는 날 — 1턴 만에 꺼진다
  var RAIN_P = 35;           // 전장이 열릴 때 비가 올 확률(%)
  var WX_CHANGE = 15;        // 턴마다 날씨가 뒤집힐 확률(%)
  var WIND_CHANGE = 22;      // 턴마다 풍향이 바뀔 확률(%)

  function rollWeather() {
    return { kind: roll(RAIN_P) ? 'rain' : 'sun', wind: WIND_LIST[ri(0, WIND_LIST.length - 1)] };
  }
  function isRaining(b) { return !!(b && b.weather && b.weather.kind === 'rain'); }
  function burnable(t) { return t === 'p' || t === 'f' || t === 'h'; }
  /* 전투 상단에 띄우는 한 줄 — `☀ 맑음 · 바람 동풍` / `🌧 비 · 바람 북풍` */
  function weatherText(b) {
    if (!b || !b.weather) return '';
    var w = WEATHER[b.weather.kind] || WEATHER.sun;
    return w.icon + ' ' + w.n + ' · 바람 ' + b.weather.wind + '풍';
  }
  /* 그 칸에 불을 붙인다 — 비가 오면 1턴, 맑으면 3턴 */
  function ignite(b, c) {
    if (!c || !burnable(c.t)) return 0;
    var t = isRaining(b) ? FIRE_RAIN : FIRE_SUN;
    if (!(c.fire > 0) || c.fire < t) c.fire = t;
    return c.fire;
  }

  function downgrades(t) {
    if (t === '강노') return ['강노', '노궁', '보병'];
    if (t === '노궁') return ['노궁', '보병'];
    if (t === '기마') return ['기마', '보병'];
    return ['보병'];
  }

  /* 병력을 맡길 때 도시의 무기(군마·노궁·강노)를 내어주고 부대를 만든다.
     무기가 모자라면 아래 병과로 내려간다. */
  function buildUnit(o, side, id, troops, cityState, x, y, morale) {
    var want = typeOf(o);
    var chain = downgrades(want);
    var type = '보병', res = null;
    for (var i = 0; i < chain.length; i++) {
      var t = chain[i];
      var key = TYPE[t].key;
      if (!key) { type = t; break; }
      var need = Math.ceil(troops / 100);
      if ((cityState[key] || 0) >= need) {
        cityState[key] -= need;
        type = t;
        res = { key: key, need: need, city: cityState.name };
        break;
      }
    }
    /* 훈련도 — 이제 장수마다 따로 있다(o.train). 없으면 성의 훈련도로 대신한다.
       화살 수와 부대 전투력이 모두 이 값에 걸린다. */
    var otr = (typeof o.train === 'number') ? o.train : (typeof cityState.train === 'number' ? cityState.train : 50);
    otr = clamp(otr, 0, 100);   /* 89차 N9 — 훈련도는 소수 그대로 부대에 싣는다 */
    var shots = TYPE[type].range > 1 ? Math.max(3, Math.round(otr / 8)) : 0;
    var u = {
      id: id, side: side, officer: o.name, name: o.name,
      troops: troops, startTroops: troops, maxTroops: troops,
      morale: morale, type: type, want: want, shots: shots, shotsMax: shots,
      train: otr,
      x: x, y: y, moved: false, acted: false, alive: true, confused: 0,
      force: o.force, intel: o.intel, charm: o.charm, land: o.land, water: o.water, trait: o.trait,
      /* 보물 보정 — 일기토(duel) · 화계/계략(strat) · 기동(move) · 퇴각(retreat) */
      treasures: (o.treasures || []).slice(),
      duel: o.duel || 0, strat: o.strat || 0, moveBonus: o.move || 0, retreat: o.retreat || 0
    };
    if (res) { res.unit = u; res.startTroops = troops; }
    return { unit: u, reserve: res };
  }

  /* ---------- 전장 생성 ----------
     성의 지형(산악·수상·일반)에 따라 구릉·숲·강·늪이 자연스럽게 섞이게 만든다.
     · 평지 성에도 얕은 강줄기 하나와 작은 늪이 곁들고, 수상 성은 강+늪, 산악 성은 구릉+숲+늪.
     · 성벽(y=1)·성문·병량고는 고정. 성문 앞(y=2)과 아군 진영은 반드시 걸어서 닿게 손본다. */
  function isWalk(t) { return t === 'p' || t === 'f' || t === 'h' || t === 'm' || t === 's' || t === 'q'; }
  /* 성의 지형(산악·수상·평야) — 성 상태에는 없고 지도 자료(SG3.city)에 있으니 둘 다 본다 */
  function cityTerrainOf(name) {
    try {
      if (typeof SG3 !== 'undefined' && SG3 && SG3.city) {
        var g = SG3.city(name);
        if (g && g.terrain) return g.terrain;
      }
    } catch (e) { /* 무시 */ }
    return '일반';
  }

  function makeGrid(city, seedKind) {
    var g = [];
    var kind = city.terrain || cityTerrainOf(city.name);
    var prob = {
      '산악': { h: 0.24, f: 0.34, m: 0.42, r: 0.42 },
      '수상': { h: 0.00, f: 0.20, m: 0.30, r: 0.14 },
      '평야': { h: 0.10, f: 0.28, m: 0.34, r: 0.37 },
      '일반': { h: 0.10, f: 0.28, m: 0.34, r: 0.37 }
    }[kind] || { h: 0.10, f: 0.28, m: 0.34, r: 0.37 };

    function pushCell(t) {
      var hp = t === 'g' ? Math.round(380 + defBattleEff(city.def) * 6) : 0;
      g.push({ t: t, gateHp: hp, gateMax: hp, fire: 0 });
    }

    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var t = 'p';
        if (y === WALL_Y) t = GATE_COLS.indexOf(x) >= 0 ? 'g' : 'w';
        else if (y > WALL_Y) {
          var r = Math.random();
          if (kind === '수상') {
            if (r < prob.r) t = 'r';
            else if (r < prob.f) t = 'f';
            else if (r < prob.m) t = 'm';
          } else if (kind === '산악') {
            if (r < prob.h) t = 'h';
            else if (r < prob.f) t = 'f';
            else if (r < prob.m) t = 'm';
          } else {
            if (r < prob.h) t = 'h';
            else if (r < prob.f) t = 'f';
            else if (r < prob.m) t = 'm';
            else if (r < prob.r) t = 'r';
          }
        }
        pushCell(t);
      }
    }

    /* 한 칸짜리 점이 흩어진 잡음보다, 몇 군데가 뭉친 자연스러운 결이 낫다 */
    function grow(kindChar, seeds, size) {
      for (var s = 0; s < seeds; s++) {
        var sx = ri(0, W - 1), sy = ri(WALL_Y + 1, H - 1), n = ri(2, size);
        for (var k = 0; k < n; k++) {
          if (sx < 0 || sy <= WALL_Y || sx >= W || sy >= H) break;
          g[idx(sx, sy)].t = kindChar;
          sx += ri(-1, 1); sy += ri(-1, 1);
        }
      }
    }
    if (kind === '수상') { grow('r', 2, 6); grow('m', 1, 4); grow('f', 1, 3); }
    else if (kind === '산악') { grow('h', 2, 6); grow('f', 1, 4); grow('m', 1, 3); }
    else { grow('f', 1, 4); grow('h', 1, 3); grow('m', 1, 3); grow('r', 1, 3); }

    // 80차 — 성안 2줄: 0행(뒷줄)·1행(앞줄). 병량고는 뒷줄 오른쪽 (7,0)
    g[idx(W - 2, 0)] = { t: 's', gateHp: 0, gateMax: 0, fire: 0, raided: false };
    // 성문 앞 칸은 반드시 땅 — 육각에서 성문 (4,2)·(5,2) 아래 이웃은 (3,3)·(4,3)·(5,3)
    [[3, WALL_Y + 1], [4, WALL_Y + 1], [5, WALL_Y + 1]].forEach(function (q) { var i = idx(q[0], q[1]); if (!isWalk(g[i].t)) g[i].t = 'p'; });
    // 아군이 서는 맨 아랫줄은 땅으로
    for (var yy = H - 2; yy < H; yy++) {
      for (var xx = 0; xx < W; xx++) if (!isWalk(g[idx(xx, yy)].t)) g[idx(xx, yy)].t = 'p';
    }
    // 67차 — 공격군 보급 진영(출발 후방): 맨 아랫줄 왼쪽 끝
    g[idx(0, H - 1)] = { t: 'q', gateHp: 0, gateMax: 0, fire: 0, raided: false };

    /* 걸어서 성문 앞까지 닿는지 확인하고, 끊긴 곳은 강을 메워 길을 낸다 (6방향 육각 BFS) */
    function reachFromGate() {
      var seen = {}, q = [];
      var starts = [[3, WALL_Y + 1], [4, WALL_Y + 1], [5, WALL_Y + 1]];
      starts.forEach(function (p) { seen[p[0] + ',' + p[1]] = 1; q.push({ x: p[0], y: p[1] }); });
      while (q.length) {
        var n = q.shift();
        var nb = neighbors(n.x, n.y);
        for (var d = 0; d < nb.length; d++) {
          var nx = nb[d].x, ny = nb[d].y;
          var k2 = nx + ',' + ny;
          if (seen[k2]) continue;
          if (!isWalk(cell({ grid: g }, nx, ny).t)) continue;
          seen[k2] = 1;
          q.push({ x: nx, y: ny });
        }
      }
      return seen;
    }
    var reach = reachFromGate();
    for (var pass = 0; pass < 3; pass++) {
      var bad = false;
      for (var ax = 0; ax < W; ax++) {
        for (var ay = H - 2; ay < H; ay++) {
          if (isWalk(g[idx(ax, ay)].t) && !reach[ax + ',' + ay]) {
            bad = true;
            // 제 열을 따라 위로 강을 메운다
            for (var cy = ay; cy >= WALL_Y + 1; cy--) {
              if (!isWalk(g[idx(ax, cy)].t)) g[idx(ax, cy)].t = 'p';
            }
            // 성문 쪽으로 가로질러 메운다
            var stepX = ax < GATE_COLS[0] ? 1 : (ax > GATE_COLS[GATE_COLS.length - 1] ? -1 : 0);
            var cx2 = ax;
            for (var m2 = 0; m2 < W && stepX; m2++) {
              if (cx2 >= GATE_COLS[0] && cx2 <= GATE_COLS[GATE_COLS.length - 1]) break;
              cx2 += stepX;
              if (cx2 < 0 || cx2 >= W) break;
              if (!isWalk(g[idx(cx2, WALL_Y + 1)].t)) g[idx(cx2, WALL_Y + 1)].t = 'p';
              if (!isWalk(g[idx(cx2, ay)].t)) g[idx(cx2, ay)].t = 'p';
            }
          }
        }
      }
      reach = reachFromGate();
      if (!bad) break;
    }
    return g;
  }

  /* ---------- 76차 — 매복의 독 · 내응 ----------
     공격 세력이 적 성에 심어 둔 첩자가 있으면, 전투가 시작될 때 성문을 열고 아군 부대로 합류한다.
     · "성 안의 {장수}이(가) 내응하여 성문을 열었다!" 로그
     · 성문 내구 -40% · 수비군 사기 -20 · 잠입 장수 부대가 공격군으로 합류(보병) */
  var AMBUSH_GATE_CUT = 0.40;
  var AMBUSH_MORALE_CUT = 20;
  function buildAmbushUnit(o, id, troops, x, y, morale) {
    var train = clamp(typeof o.train === 'number' ? o.train : 50, 0, 100);   /* 89차 N9 — 소수 그대로 */
    return {
      id: id, side: 'atk', officer: o.name, name: o.name,
      troops: troops, startTroops: troops, maxTroops: troops,
      morale: morale, type: '보병', want: '보병', shots: 0, shotsMax: 0,
      train: train, x: x, y: y, moved: false, acted: false, alive: true, confused: 0,
      force: o.force, intel: o.intel, charm: o.charm, land: o.land, water: o.water, trait: o.trait,
      treasures: (o.treasures || []).slice(),
      duel: o.duel || 0, strat: o.strat || 0, moveBonus: o.move || 0, retreat: o.retreat || 0,
      ambush: true
    };
  }
  function applyAmbush(b, st, to, ab, atkFid, atkMoralBuff) {
    var ao = SG3Engine.officerObj ? SG3Engine.officerObj(st, ab.officer) : null;
    var os = st.officers ? st.officers[ab.officer] : null;
    if (!ao || !os) return false;
    var troops = Math.round(SG3Engine.troopsOf ? SG3Engine.troopsOf(st, ab.officer) : (os.troops || 0));
    if (troops < 600) troops = 600;               /* 부대 없이 잠입한 첩자에게도 내응 병사 600명은 있다 */
    /* 성문 내구 -40% (남는 내구는 최소 1) */
    (b.grid || []).forEach(function (c) {
      if (c && c.t === 'g' && c.gateHp > 0) {
        c.gateHp = Math.max(1, c.gateHp - Math.round(c.gateHp * AMBUSH_GATE_CUT));
      }
    });
    /* 수비군 사기 -20 */
    b.units.forEach(function (u) {
      if (u && u.side === 'def' && u.alive) u.morale = clamp((u.morale || 0) - AMBUSH_MORALE_CUT, 15, 999);
    });
    /* 잠입 장수가 공격군 부대로 합류 — 성 안 앞줄(7,1)에서 시작 */
    var u2 = buildAmbushUnit(ao, 'AAB', troops, W - 2, 1, 112 + (atkMoralBuff || 0));
    b.units.push(u2);
    b.ambush = { officer: ab.officer, city: to.name, faction: atkFid, unitId: u2.id,
      troops: troops, gateCutPct: Math.round(AMBUSH_GATE_CUT * 100), moraleCut: AMBUSH_MORALE_CUT };
    log(b, '🕸 성 안의 ' + ab.officer + '이(가) 내응하여 성문을 열었다! 성문 내구 -' + Math.round(AMBUSH_GATE_CUT * 100) +
      '% · 수비군 사기 -' + AMBUSH_MORALE_CUT + ' · ' + ab.officer + ' 부대 ' + num(troops) + '명이 공격군에 합류');
    return true;
  }

  function create(st, opts) {
    var from = st.cities[opts.from], to = st.cities[opts.to];
    var atkFid = opts.attacker, defFid = to.owner;
    var atkNames = opts.officers.slice(0, 5);
    var defNames = SG3Engine.officersOf(st, to.name).map(function (o) { return o.name; }).slice(0, 5);
    /* 68차 — 작위(대장군 이상) 전투 시작 사기 보너스 */
    var atkMoralBuff = (SG3Engine.factionBuff ? SG3Engine.factionBuff(st, atkFid).morale : 0) || 0;
    var defMoralBuff = (defFid && SG3Engine.factionBuff ? SG3Engine.factionBuff(st, defFid).morale : 0) || 0;

    var b = {
      W: W, H: H,
      from: opts.from, to: opts.to,
      attacker: atkFid, defender: defFid,
      city: to.name,
      grid: makeGrid(to),
      units: [],
      turn: 1,
      side: 'atk',
      phase: 0,
      log: [],
      over: false,
      result: null,
      playerSide: opts.playerSide || 'atk',
      /* 날씨·풍향 — 비가 오면 불이 1턴, 맑으면 3턴 탄다 */
      weather: rollWeather(),
      /* 양 진영 군주 — 군주가 사로잡히거나 달아나면 그 전쟁은 즉시 끝난다 */
      rulers: {
        atk: (st.factions && st.factions[atkFid] && st.factions[atkFid].ruler) || null,
        def: (st.factions && st.factions[defFid] && st.factions[defFid].ruler) || null
      },
      rulerFate: null,
      duelLive: null,
      atkCity: from, defCity: to,
      startAtkTroops: from.troops,
      startDefTroops: to.troops,
      /* 79차 — 결과 요약용 시작 수치 (전투 뒤 성 수치가 바뀌므로 미리 적어 둔다) */
      cityDef0: Math.round(to.def || 0), cityTrain0: Math.round(to.train || 0), cityOrder0: Math.round(to.order || 0),
      atkLoss: 0, defLoss: 0,
      supplyTaken: false,
      fireArrow: false,
      foodScale: 10,             // 82차 — 군량 10배 스케일 배틀 표식 (복구 기록이 옛 스케일이면 ui 가 옮긴다)
      reserves: [],
      autoSide: {},         // AI 가 조종할 진영
      /* 67차 — 수상 성 전장 판정(수계) · 원군 상태 */
      cityKind: (to.terrain || cityTerrainOf(to.name)),
      reinforce: { used: false, pending: null, queue: [], arrived: false }
    };

    /* 99차 — 패스 앤 플레이: 공격측과 수비측이 둘 다 한 폰을 돌려 쓰는 사람 세력이면
       한 화면에서 공격측 차례 → 수비측 차례를 번갈아 직접 조작한다(어느 쪽도 AI 가 조종하지 않는다).
       양 진영 부대 차례가 바뀔 때마다 nextSide 가 playerSide 를 그 진영으로 맞춘다. */
    if (st && st.hotseat && st.hotseat.on && Object.prototype.toString.call(st.hotseat.factions) === '[object Array]' &&
        defFid && st.hotseat.factions.indexOf(atkFid) >= 0 && st.hotseat.factions.indexOf(defFid) >= 0) {
      b.hotseat = {
        on: true, atkFid: atkFid, defFid: defFid,
        atkP: st.hotseat.factions.indexOf(atkFid) + 1,
        defP: st.hotseat.factions.indexOf(defFid) + 1,
        atkName: (st.factions[atkFid] && st.factions[atkFid].name) || '',
        defName: (st.factions[defFid] && st.factions[defFid].name) || ''
      };
      b.playerSide = 'atk';      /* 1합은 공격측(출진한 사람) 차례부터 */
      b.uiSide = 'none';         /* 결과 창은 어느 한쪽 편이 아닌 대전 결과로 보여 준다 */
    }

    /* ---------- 지참 군자금·군량 (51차) ----------
       opts.gold/opts.food 가 오면(플레이어 출진·AI 출진 모두) 출발 성에서 미리 빼 둔다.
       오지 않는 옛 호출은 carried=false 로 두어 전투 끝 출진 비용 6,000 방식(82차 10배 스케일)을 그대로 쓴다. */
    var sup = supplyOf(b);
    if (opts.gold !== undefined || opts.food !== undefined) {
      var taken = SG3Engine.takeSortieSupply ? SG3Engine.takeSortieSupply(st, opts.from, opts.gold, opts.food)
        : { gold: 0, food: 0 };
      sup.carried = true;
      sup.atkGold = sup.atkGold0 = taken.gold;
      sup.atkFood = sup.atkFood0 = taken.food;
      sup.defGold = Math.max(0, Math.floor(to.gold || 0));
      sup.defFood = Math.max(0, Math.floor(to.food || 0));
    }

    // 공격 부대 — 장수가 맡은 병력만 이끌고 나간다
    var atkPlan = [];
    atkNames.forEach(function (n) {
      var o = SG3Engine.officerObj(st, n);
      if (!o) return;
      var t = SG3Engine.troopsOf(st, n);
      if (t > 0) atkPlan.push({ n: n, t: t });
    });
    if (!atkPlan.length) {
      /* 병력 배치가 없는 경우(AI · 옛 세이브) — 성 병력의 92%를 고루 나눠 맡긴다 */
      var fb = Math.max(600, Math.floor(from.troops * 0.92));
      var perF = Math.floor(fb / Math.max(1, atkNames.length));
      atkNames.forEach(function (n, i) {
        if (!SG3Engine.officerObj(st, n)) return;
        atkPlan.push({ n: n, t: perF + (i === 0 ? fb - perF * atkNames.length : 0) });
      });
    }
    var atkTroops = 0;
    atkPlan.forEach(function (pl) { atkTroops += pl.t; });
    b.startAtkTroops = atkTroops;
    atkPlan.forEach(function (pl, i) {
      var o = SG3Engine.officerObj(st, pl.n);
      /* 80차 — 9열 전장에 고루 펼친다: x 0·2·4·6·8, 짝/홀 번갈아 두 줄 */
      var ax = Math.round(i * (W - 1) / 4);
      if (atkNames.length <= 1) ax = 4;
      var built = buildUnit(o, 'atk', 'A' + i, pl.t, from, ax, H - 1 - (i % 2), 100 + atkMoralBuff);
      b.units.push(built.unit);
      if (built.reserve) b.reserves.push(built.reserve);
    });

    // 수비 부대 — 성에 남은 장수 병력 + 예비병력 전부가 성을 지킨다
    var defPlan = [], defAssigned = 0;
    defNames.forEach(function (n) {
      var o = SG3Engine.officerObj(st, n);
      if (!o) return;
      var t = SG3Engine.troopsOf(st, n);
      defPlan.push({ n: n, t: t });
      defAssigned += t;
    });
    /* 수비는 성의 병력 전부가 나선다 — 5부대 밖 장수의 병력도 예비로 합쳐 나눠 맡긴다 */
    var reserve = Math.max(0, Math.round(to.troops) - defAssigned);
    var defTroops = defAssigned + reserve;
    if (defTroops <= 0) defTroops = Math.max(500, Math.floor(to.troops * 0.95));
    if (defPlan.length) {
      var share = Math.floor(reserve / defPlan.length);
      defPlan.forEach(function (pl, i) {
        pl.t += share + (i === 0 ? reserve - share * defPlan.length : 0);
      });
      var defSum = 0;
      defPlan.forEach(function (pl) { defSum += pl.t; });
      if (defSum <= 0) {
        var per2 = Math.floor(defTroops / defPlan.length);
        defPlan.forEach(function (pl, i) { pl.t = per2 + (i === 0 ? defTroops - per2 * defPlan.length : 0); });
      }
    }
    b.startDefTroops = defAssigned + reserve > 0 ? defAssigned + reserve : defTroops;
    /* 수비 배치 — 성벽 위(WALL_Y행)와 성 안 2줄(0·1행)을 섞는다. 성벽 칸에 선 수비군은
       높은 곳에서 원거리·근접으로 막고 받는 피해가 38% 줄어든다. */
    var DEF_SPOTS = [[1, WALL_Y], [7, WALL_Y], [1, 0], [8, 0], [4, 0]];
    defPlan.forEach(function (pl, i) {
      var o = SG3Engine.officerObj(st, pl.n);
      var sp = DEF_SPOTS[i % DEF_SPOTS.length];
      var built2 = buildUnit(o, 'def', 'D' + i, pl.t, to, sp[0], sp[1], 105 + Math.round(defBattleEff(to.def) / 12) + defMoralBuff);
      b.units.push(built2.unit);
      if (built2.reserve) b.reserves.push(built2.reserve);
    });

    if (!defNames.length) {
      // 수비 장수 없음 — 병사만
      b.units.push({
        id: 'D0', side: 'def', officer: null, name: '수비대',
        troops: defTroops, startTroops: defTroops, maxTroops: defTroops,
        morale: 80, type: '보병', want: '보병', shots: 0, shotsMax: 0,
        train: clamp(typeof to.train === 'number' ? to.train : 50, 0, 100),   /* 89차 N9 — 소수 그대로 */
        x: 4, y: 1,
        moved: false, acted: false, alive: true,
        force: 50, intel: 50, land: 50, water: 50, trait: null
      });
    }

    /* 67차 — 본대 시작 병력 — 뒤에 합류하는 원군과 구분해 정산한다 */
    b.startMainAtk = b.startAtkTroops;
    b.startMainDef = b.startDefTroops;


    // 장비 부족으로 병과가 내려간 부대 알림
    b.units.forEach(function (u) {
      if (u.want && u.want !== u.type) {
        log(b, '⚠ ' + u.name + ' — ' + u.want + ' 장비가 모자라 ' + u.type + '(으)로 출전했다.');
      }
    });

    /* 65차 — 연산자 우선순위 수정: '⚔ ' + (장수 ? 이름 : '공격군') — 예전엔 ('⚔ ' + obj) 가 항상 참이라 이름만 찍혔다 */
    b.log.push({ t: '⚔ ' + (SG3Engine.officerObj(st, b.units[0].officer) ? b.units[0].name : '공격군') });
    log(b, opts.playerSide === 'def'
      ? to.name + '을(를) 지켜라! 적이 성 아래에 당도했다.'
      : to.name + ' 공략전! 성문을 부수고 병량고를 점령하라.');
    log(b, '공격 ' + sideName('atk') + ' ' + b.units.filter(function (u) { return u.side === 'atk'; }).length + '부대 / 수비 ' + b.units.filter(function (u) { return u.side === 'def'; }).length + '부대');
    log(b, '🌤 전장의 날씨 — ' + weatherText(b) + (isRaining(b) ? ' (불이 오래 타지 못한다)' : ' (불이 바람을 타고 번진다)'));
    if (sup.carried) {
      log(b, '🎒 지참 — 군자금 ' + num(sup.atkGold) + ' · 군량 ' + num(sup.atkFood) +
        ' (10합 = 1개월마다 병력에 비례해 군량이 준다)');
      log(b, '🏰 수비군 군량 ' + num(sup.defFood) + ' · 군자금 ' + num(sup.defGold) + ' — 성의 비축분');
    }
    /* 76차 — 매복의 독 · 내응: 공격 세력이 이 성에 심어 둔 첩자가 있으면 성문을 열고 아군 부대로 합류한다.
       (잠입 장수는 본대(atkPlan)와 따로 세어 startMainAtk·atkUnits 에는 들어가지 않는다.
        전장 안내 로그 다음에 온다) */
    var ab76 = (st.ambushes && st.ambushes[to.name]) ? st.ambushes[to.name] : null;
    if (ab76 && ab76.faction === atkFid) {
      var ao76 = st.officers ? st.officers[ab76.officer] : null;
      if (ao76 && ao76.status === 'ambush' && ao76.faction === atkFid) {
        applyAmbush(b, st, to, ab76, atkFid, atkMoralBuff);
      }
    }
    /* 68차 — 시작 배치에서 이미 맞닿은 인연 부대가 있으면 발동 */
    b.units.forEach(function (u) { if (u.alive) activateSynergies(b, u); });
    /* 79차 — 시작 평균 사기 (결과 요약의 사기 비교) */
    b.startMorale = { atk: Math.round(moraleAvg(b, 'atk')), def: Math.round(moraleAvg(b, 'def')) };
    return b;
  }

  function sideName(s) { return s === 'atk' ? '공격군' : '수비군'; }
  function log(b, text) {
    b.log.push({ t: text, turn: b.turn });
    if (b.log.length > 120) b.log.shift();
  }
  /* 79차 — 부대별 가한 피해 누적 (전투 결과 요약의 '핵심 활약 장수') */
  function noteDealt(u, dmg) {
    if (!u || !(dmg > 0)) return;
    u.dealt = (u.dealt || 0) + Math.round(dmg);
  }
  function noteTaken(u, dmg) {
    if (!u || !(dmg > 0)) return;
    u.taken = (u.taken || 0) + Math.round(dmg);
  }

  /* ---------- 지참 물자 계산 (51차) ----------
     b.supply = { carried, atkGold, atkFood, defGold, defGoldUsed, defFood, defFoodUsed }
       carried   : 출발 성에서 금·군량을 미리 뺄았는가 (옛 세입·직접 create 호출은 false)
       atkGold/F : 공격군이 지금 들고 있는 군자금·군량
       defGold/F : 수비군이 성에서 끌어 쓸 수 있는 금·군량 (다 쓴 몫은 Used 에 기록) */
  function supplyOf(b) {
    if (!b.supply) {
      b.supply = { carried: false, atkGold: 0, atkGold0: 0, atkFood: 0, atkFood0: 0,
        defGold: 0, defGoldUsed: 0, defFood: 0, defFoodUsed: 0 };
    }
    return b.supply;
  }
  function goldOf(b, side) {
    var s = supplyOf(b);
    if (side === 'def') return Math.max(0, (s.defGold || 0) - (s.defGoldUsed || 0));
    return Math.max(0, Math.round(s.atkGold || 0));
  }
  function foodOf(b, side) {
    var s = supplyOf(b);
    if (side === 'def') return Math.max(0, (s.defFood || 0) - (s.defFoodUsed || 0));
    return Math.max(0, Math.round(s.atkFood || 0));
  }
  function spendGoldSide(b, side, n) {
    var s = supplyOf(b);
    var cost = Math.max(0, Math.round(Number(n) || 0));
    if (side === 'def') { s.defGoldUsed = Math.min(s.defGold || 0, (s.defGoldUsed || 0) + cost); return cost; }
    s.atkGold = Math.max(0, (s.atkGold || 0) - cost);
    return cost;
  }

  /* ---------- 이동 ---------- */
  function mpOf(u, b) {
    var base = TYPE[u.type].mp;
    if (u.trait === '기병' && u.type === '기마') base += 1;
    if (u.trait === '신속') base += 1;
    base += (u.moveBonus || 0);        // 적토마 — 기동 보정
    if (b && onShip(b, u)) base += SHIP_MP_BONUS;   // 84차 — 전선을 탄 부대는 기동 +1
    return base;
  }
  function costOf(b, u, x, y) {
    var c = cell(b, x, y);
    if (!c) return 999;
    /* 성벽 — 수비군만 올라 수비한다. 공격군은 성문을 부수거나 성문 통로로만 들어간다 */
    if (c.t === 'w') return u.side === 'def' ? 1 : 999;
    if (c.t === 'g') return c.gateHp > 0 ? 999 : 1;
    /* 84차 — 강·수상 타일: 배를 탈 수 있는 부대(수군 특기 또는 수지 70↑)는 전선으로 건넌다 */
    if (c.t === 'r') return canSail(u) ? 1 : 999;
    if (c.t === 'm') return u.type === '기마' ? 4 : 3;      // 늪 — 발이 빠져 느리다
    return terrainOf(c.t).move;
  }

  function reachable(b, u) {
    var out = [];
    var mp = mpOf(u, b);
    var seen = {};
    var q = [{ x: u.x, y: u.y, cost: 0 }];
    seen[u.x + ',' + u.y] = 0;
    while (q.length) {
      var n = q.shift();
      var nb = neighbors(n.x, n.y);
      for (var i = 0; i < nb.length; i++) {
        var nx = nb[i].x, ny = nb[i].y;
        var oc = unitAt(b, nx, ny);
        if (oc && oc.side !== u.side) continue;     // 적은 통과 불가
        var c = costOf(b, u, nx, ny);
        if (c > 900) continue;
        var nc = n.cost + c;
        if (nc > mp) continue;
        var k = nx + ',' + ny;
        if (seen[k] !== undefined && seen[k] <= nc) continue;
        seen[k] = nc;
        q.push({ x: nx, y: ny, cost: nc });
        if (!unitAt(b, nx, ny)) out.push({ x: nx, y: ny });
      }
    }
    return out;
  }

  /* ---------- 이동 ----------
     이동은 두 단계다.
       · beginMove()  : 규칙을 확인하고 최단 경로(BFS)를 잡는다 (아직 자리를 옮기지 않는다)
       · stepMove()   : 경로를 한 칸씩 적용한다 — UI 가 75ms 간격으로 불러 애니메이션을 만든다
       · moveUnit()   : 예전처럼 한 번에 끝내는 동기 이동 (AI 동기 진행·자동전투·테스트)
     경로는 값이 싼 칸을 먼저 보는 BFS(사실상 다익스트라)로 구해 늪·숲을 돌아간다. */
  function pathTo(b, u, x, y) {
    if (!u || !u.alive) return null;
    if (x === u.x && y === u.y) return [];
    var mp = mpOf(u, b);
    var best = {}, prev = {}, q = [{ x: u.x, y: u.y, cost: 0 }];
    best[u.x + ',' + u.y] = 0;
    var guard = 0;
    while (q.length && guard++ < 3000) {
      q.sort(function (a, c) { return a.cost - c.cost; });
      var n = q.shift();
      if (n.x === x && n.y === y) break;
      var nb = neighbors(n.x, n.y);
      for (var i = 0; i < nb.length; i++) {
        var nx = nb[i].x, ny = nb[i].y;
        var oc = unitAt(b, nx, ny);
        if (oc) {
          if (oc.side !== u.side) continue;          // 적은 지나갈 수도, 목적지로 삼을 수도 없다
          if (nx === x && ny === y) continue;        // 아군이 서 있는 칸은 목적지가 될 수 없다
        }
        var c = costOf(b, u, nx, ny);
        if (c > 900) continue;
        var nc = n.cost + c;
        if (nc > mp) continue;
        var k = nx + ',' + ny;
        if (best[k] !== undefined && best[k] <= nc) continue;
        best[k] = nc; prev[k] = { x: n.x, y: n.y };
        q.push({ x: nx, y: ny, cost: nc });
      }
    }
    if (best[x + ',' + y] === undefined) return null;
    var path = [], cx = x, cy = y, g2 = 0;
    while (!(cx === u.x && cy === u.y) && g2++ < 400) {
      path.unshift({ x: cx, y: cy });
      var p = prev[cx + ',' + cy];
      if (!p) return null;
      cx = p.x; cy = p.y;
    }
    return path;
  }

  function beginMove(b, u, x, y) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (b.side !== u.side) return { ok: false, msg: '아직 우리 차례가 아니다.' };
    if (u.moved) return { ok: false, msg: u.climb ? '성벽을 오르는 중이다 (등반 ' + u.climb.stage + '/' + u.climb.total + ').' : '이미 이동했다.' };
    if (u._path && u._path.length) return { ok: false, msg: '아직 움직이는 중이다.' };
    if (!cell(b, x, y)) return { ok: false, msg: '전장 밖이다.' };
    if (unitAt(b, x, y)) return { ok: false, msg: '그 칸에는 이미 부대가 있다.' };
    var path = pathTo(b, u, x, y);
    if (!path || !path.length) return { ok: false, msg: '그곳으로는 이동할 수 없다.' };
    u._path = path.slice();
    return { ok: true, path: path, steps: path.length };
  }

  /* 한 칸 적용 — 남은 칸이 없으면 이동을 마감한다 */
  function stepMove(b, u) {
    if (!u) return { done: true, steps: 0 };
    if (!u._path || !u._path.length) { finishMove(b, u); return { done: true, steps: 0, x: u.x, y: u.y }; }
    var p = u._path.shift();
    u.x = p.x; u.y = p.y;
    var left = u._path.length;
    var done = left === 0;
    if (done) finishMove(b, u);
    return { x: p.x, y: p.y, done: done, left: left };
  }

  function finishMove(b, u) {
    if (!u) return;
    u._path = null;
    u._moving = false;
    if (u.moved) return;
    u.moved = true;
    // 67차 — 적 군량고(수비군 's' · 공격군 'q')에 올라서면 그 자리에서 습격한다 (1회)
    var c = cell(b, u.x, u.y);
    var own = depotOwnerOf(c);
    if (own && own !== u.side && !c.raided) {
      raidDepot(b, u, u.x, u.y, { auto: true });
      ensureEnd(b);      // 사기가 빠져 궤주한 부대까지 챙긴다
    }
    /* 68차 — 이동을 마친 자리에서 인연 시너지 · 원수 도발을 살핀다 */
    if (u.alive) {
      activateSynergies(b, u);
      if (u.alive) rivalScanAt(b, u);
    }
  }

  function moveUnit(b, u, x, y) {
    var r = beginMove(b, u, x, y);
    if (!r.ok) return r;
    var guard = 0;
    while (u._path && u._path.length && guard++ < 64) stepMove(b, u);
    return { ok: true, path: r.path, steps: r.steps };
  }

  /* ---------- 전투 ---------- */
  function terrainDef(b, u) {
    var c = cell(b, u.x, u.y);
    if (!c) return 1;
    return terrainOf(c.t).def;
  }

  /* ---------- 성벽 위 수비 ----------
     성벽 칸(w)에 올라선 수비군은 높은 곳에서 적을 내려다본다 — 받는 피해 38% 경감.
     공격군은 성벽에 오를 수 없으므로(성문 통로·부순 성문 제외) 성문 앞에서 성벽 위 수비군을
     근접/원거리로 치거나 성문을 부숴야 한다. */
  function onWall(b, u) {
    if (!u) return false;
    var c = cell(b, u.x, u.y);
    return !!c && c.t === 'w' && u.side === 'def';
  }
  function wallGuard(b, u) {
    return onWall(b, u) ? WALL_GUARD : 1;
  }
  function wallText(b, u) {
    return onWall(b, u) ? '🛡️ 성벽 위 · 받는 피해 -' + WALL_GUARD_PCT + '%' : '';
  }
  /* ---------- 80차 — 성벽 타고 오르기(등성) ----------
     성문이 아직 부서지지 않았어도 성벽 바로 바깥 칸에 붙은 공격군 부대가 성벽을 탄다.
     · 3합 소요: 1합째 명령과 함께 성 위 방어군의 집중포화로 병력 15% 손실, 등반 1/3(행동 종료)
     · 2합째 등반 2/3 (행동 종료) · 3합째 등반 3/3 으로 성벽 위 도착(행동 종료)
     · 그다음 합(4합째)부터 성벽 위에서 공격하거나 성안 2줄로 내려와 포위전을 펼친다. */
  function onWallTile(b, u) {
    if (!u) return false;
    var c = cell(b, u.x, u.y);
    return !!c && c.t === 'w';
  }
  function climbTargets(b, u) {
    var out = [];
    if (!b || !u || !u.alive || u.side !== 'atk' || u.climb) return out;
    if (onWallTile(b, u)) return out;              // 이미 성벽 위
    if (!isOutsideRow(u.y)) return out;            // 성벽 바깥에서만 오른다
    var nb = neighbors(u.x, u.y);
    for (var i = 0; i < nb.length; i++) {
      var c = cell(b, nb[i].x, nb[i].y);
      if (!c || c.t !== 'w') continue;
      if (unitAt(b, nb[i].x, nb[i].y)) continue;   // 부대가 서 있는 성벽 칸은 오를 수 없다
      out.push({ x: nb[i].x, y: nb[i].y });
    }
    return out;
  }
  function climbTargetAt(b, u, x, y) {
    var list = climbTargets(b, u);
    for (var i = 0; i < list.length; i++) if (list[i].x === x && list[i].y === y) return list[i];
    return null;
  }
  function climbReady(b, u) {
    if (!b || b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (b.side !== u.side) return { ok: false, msg: '아직 우리 차례가 아니다.' };
    if (u.side !== 'atk') return { ok: false, msg: '성벽 등반은 공격군만 할 수 있다.' };
    if (u.climb) return { ok: false, msg: u.name + ' 부대는 이미 성벽을 오르는 중이다 (등반 ' + u.climb.stage + '/' + u.climb.total + ').' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    if (onWallTile(b, u)) return { ok: false, msg: '이미 성벽 위에 있다.' };
    if (!isOutsideRow(u.y)) return { ok: false, msg: '성벽 바로 바깥 칸에 붙어야 오를 수 있다.' };
    return { ok: true };
  }
  function climb(b, u, x, y) {
    var chk = climbReady(b, u);
    if (!chk.ok) return chk;
    var list = climbTargets(b, u);
    if (!list.length) return { ok: false, msg: '오를 수 있는 빈 성벽 칸이 없다 (성벽 바로 옆에 붙어라).' };
    var to = null;
    if (x !== undefined && x !== null) {
      to = climbTargetAt(b, u, x, y);
      if (!to) {
        var tc = cell(b, x, y);
        if (tc && tc.t === 'w' && unitAt(b, x, y)) return { ok: false, msg: '그 성벽 칸은 적이 지키고 있다 — 빈 성벽 칸을 고르라.' };
        return { ok: false, msg: '바로 옆에 붙은 빈 성벽 칸만 오를 수 있다.' };
      }
    } else {
      /* 가장 가까운(성문 쪽) 빈 성벽 칸을 고른다 */
      var mid = (GATE_COLS[0] + GATE_COLS[GATE_COLS.length - 1]) / 2;
      to = list.slice().sort(function (a, c) { return Math.abs(a.x - mid) - Math.abs(c.x - mid); })[0];
    }
    var loss = Math.max(1, Math.round(u.troops * CLIMB_LOSS_PCT / 100));
    u.troops = Math.max(0, u.troops - loss);
    noteTaken(u, loss);
    u.climb = { total: CLIMB_TURNS, stage: 1, to: { x: to.x, y: to.y } };
    u.acted = true; u.moved = true;
    b.climbSeq = (b.climbSeq || 0) + 1;
    b.lastClimb = { seq: b.climbSeq, kind: 'start', atk: u.name, officer: u.officer, x: u.x, y: u.y,
      toX: to.x, toY: to.y, loss: loss, stage: 1, total: CLIMB_TURNS };
    log(b, '🪜 ' + u.name + '이(가) 성벽을 타고 오른다! 등반 1/' + CLIMB_TURNS + ' — 성 위 방어군의 집중포화로 ' +
      num(loss) + '명 사상 (남은 병력 ' + num(u.troops) + ')');
    checkRout(b);
    if (!u.alive) u.climb = null;
    checkOver(b);
    return { ok: true, loss: loss, stage: 1, total: CLIMB_TURNS, remain: Math.round(u.troops), to: to,
      climb: u.climb || null };
  }
  /* 자기 차례가 돌아오면 등반을 한 단계 진행 — 마지막 단계에서 성벽 위로 올라선다 */
  function advanceClimb(b, u) {
    if (!u || !u.climb || !u.alive) { if (u) u.climb = null; return false; }
    var cl = u.climb;
    var stage = Math.min(cl.total, cl.stage + 1);
    if (stage < cl.total) {
      cl.stage = stage;
      b.climbSeq = (b.climbSeq || 0) + 1;
      b.lastClimb = { seq: b.climbSeq, kind: 'progress', atk: u.name, officer: u.officer, x: u.x, y: u.y,
        toX: cl.to.x, toY: cl.to.y, stage: stage, total: cl.total, loss: 0 };
      log(b, '🪜 ' + u.name + ' 부대 등반 ' + stage + '/' + cl.total + ' — 성벽을 오르는 중');
      return true;
    }
    /* 3/3 — 성벽 위 도착. 자리가 막혔으면 빈 성벽 칸으로 비껴 올라간다 */
    var dest = { x: cl.to.x, y: cl.to.y };
    var dc = cell(b, dest.x, dest.y);
    if (!dc || dc.t !== 'w' || unitAt(b, dest.x, dest.y)) {
      var cands = [];
      neighbors(cl.to.x, cl.to.y).forEach(function (p) {
        var cc = cell(b, p.x, p.y);
        if (cc && cc.t === 'w' && !unitAt(b, p.x, p.y)) cands.push(p);
      });
      neighbors(u.x, u.y).forEach(function (p) {
        var cc = cell(b, p.x, p.y);
        if (cc && cc.t === 'w' && !unitAt(b, p.x, p.y) && !cands.some(function (q) { return q.x === p.x && q.y === p.y; })) cands.push(p);
      });
      if (!cands.length) {
        u.climb = null;
        b.climbSeq = (b.climbSeq || 0) + 1;
        b.lastClimb = { seq: b.climbSeq, kind: 'fail', atk: u.name, officer: u.officer, x: u.x, y: u.y, stage: cl.stage, total: cl.total };
        log(b, '🪜 ' + u.name + ' 부대 등반 실패 — 성벽 위 자리가 막혀 내려왔다. 이번 합은 행동을 마쳤다.');
        return true;
      }
      dest = cands[0];
    }
    u.x = dest.x; u.y = dest.y;
    u.climb = null;
    b.climbSeq = (b.climbSeq || 0) + 1;
    b.lastClimb = { seq: b.climbSeq, kind: 'arrive', atk: u.name, officer: u.officer, x: u.x, y: u.y,
      toX: dest.x, toY: dest.y, stage: cl.total, total: cl.total };
    log(b, '🪜 ' + u.name + '이(가) 성벽 위에 올랐다! 등반 ' + cl.total + '/' + cl.total +
      ' — 이번 합은 행동을 마쳤다 (다음 합부터 성벽 위에서 공격·성안 진입)');
    return true;
  }
  /* 치명타 — 무쌍·용맹한 장수가 조금 더 자주 터뜨린다 */
  function critChance(u) {
    if (!u) return CRIT_P;
    return CRIT_P + (u.trait === '무쌍' ? CRIT_UNMATCHED_P : (u.trait === '용맹' ? 4 : 0));
  }
  /* 화면에 띄우는 공격 결과 한 건 — UI 가 이 값을 읽어 큰 결과 창을 그린다 */
  function noteStrike(b, o) {
    b.atkSeq = (b.atkSeq || 0) + 1;
    o.seq = b.atkSeq;
    b.lastAtk = o;
    return o;
  }

  function typeBonus(a, d) {
    if (a === '기마' && (d === '노궁' || d === '강노')) return 1.25;
    if ((a === '노궁' || a === '강노') && d === '보병') return 1.25;
    if (a === '보병' && d === '기마') return 1.25;
    return 1;
  }

  /* 훈련도 배율 — 50이 기준(×1.0). 100이면 ×1.2, 0이면 ×0.8.
     같은 병력·같은 장수라도 조련된 부대가 더 세게 싸운다. */
  function trainFactor(u) {
    var t = (u && typeof u.train === 'number') ? u.train : 50;
    return 0.8 + clamp(t, 0, 100) / 250;
  }

  function powerOf(b, u, t) {
    var tp = TYPE[u.type];
    var p = u.troops * (0.55 + u.morale / 160) * (1 + u.force / 130) * tp.atk * trainFactor(u);
    if (u.confused > 0) p *= CONFUSED_POW;      // 혼란 — 진을 못 가눠 공격이 약해진다
    if (u.trait === '무쌍') p *= 1.15;
    if (u.trait === '용맹') p *= 1.08;
    if (u.trait === '통솔') p *= 1.05;
    var c = cell(b, u.x, u.y);
    if (c && c.t === 'f' && u.type === '기마') p *= 0.85;
    if (c && c.t === 'm') p *= u.type === '기마' ? 0.78 : 0.9;   // 늪에서는 아무도 힘을 못 쓴다
    /* 84차 — 수전: 배 위(강·수상 타일)에서는 공격 +10% · 수지 보정 · 수군 특기 +15% */
    if (c && c.t === 'r') {
      p *= SHIP_ATK * (1 + Math.min(0.2, (u.water || 0) * SHIP_WATER_K));
      if (u.trait === '수군') p *= SHIP_TRAIT_ATK;
    }
    if (t) {
      var tcShip = cell(b, t.x, t.y);
      if (tcShip && tcShip.t === 'r' && !(c && c.t === 'r') && !isRanged(u) && dist(u.x, u.y, t.x, t.y) <= 1) {
        p *= SHIP_LAND_ATTACK_PENALTY;      // 배 없는 근접 부대는 수상의 배를 치기 어렵다
      }
    }
    /* 68차 — 인연 시너지(인접) + 협공 보너스 */
    var sy = synergyOf(b, u);
    if (sy.on) {
      p *= 1 + (sy.atk || 0);
      if (t && collabPartner(b, u, t)) p *= 1 + COLLAB_BONUS;
    }
    return p;
  }
  function defPowerOf(b, u) {
    var tp = TYPE[u.type];
    var p = u.troops * (0.55 + u.morale / 160) * (1 + u.land / 150) * tp.def * trainFactor(u);
    if (u.confused > 0) p *= CONFUSED_DEF;      // 혼란 — 방어도 흔들린다
    if (u.trait === '견성' && u.side === 'def') p *= 1.15;
    /* 84차 — 수전: 배 위에서는 방어 +15% · 수지 보정 · 수군 특기 +12% */
    var sc = cell(b, u.x, u.y);
    if (sc && sc.t === 'r') {
      p *= SHIP_DEF * (1 + Math.min(0.2, (u.water || 0) * SHIP_WATER_K));
      if (u.trait === '수군') p *= SHIP_TRAIT_DEF;
    }
    /* 68차 — 인연 시너지(인접) 방어 보너스 */
    var sy = synergyOf(b, u);
    if (sy.on) p *= 1 + (sy.def || 0);
    return p;
  }

  function rangeOf(u) {
    var r = TYPE[u.type].range;
    if (u.trait === '궁병') r += 1;
    return r;
  }

  function isInsideRow(y) { return y >= 0 && y < WALL_Y; }
  function isOutsideRow(y) { return y > WALL_Y; }
  function wallBlocks(u, t) {
    // 성 안(0·1행)과 성 밖(3행~) 사이는 성벽이 활을 막는다 (성벽 위 2행은 막지 않는다)
    return (isInsideRow(u.y) && isOutsideRow(t.y)) || (isInsideRow(t.y) && isOutsideRow(u.y));
  }
  function canAttack(b, u, t) {
    if (!u || !t || t.side === u.side) return false;
    var d = dist(u.x, u.y, t.x, t.y);
    if (d > rangeOf(u)) return false;
    if (d > 1 && wallBlocks(u, t)) return false;
    return true;
  }

  function attack(b, u, t) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive || !t || !t.alive) return { ok: false, msg: '부대가 없다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    if (!canAttack(b, u, t)) return { ok: false, msg: '사거리 밖이다.' };
    var dd = dist(u.x, u.y, t.x, t.y);
    var arrow = dd > 1;
    if (arrow) {
      var use = b.fireArrow ? 2 : 1;              // 불화살은 화살을 2배 쓴다
      if ((u.shots || 0) < use) {
        return { ok: false, msg: '화살이 다 떨어졌다. 근접해 공격하라.' };
      }
      u.shots -= use;
    }
    var synA = synergyOf(b, u);
    var colA = synA.on ? collabPartner(b, u, t) : null;
    /* 84차 — 불화살은 배(전선)에 옮겨 붙어 더 크게 탄다 */
    var fireShip = !!(arrow && b.fireArrow && onShip(b, t));
    var av = powerOf(b, u, t) * typeBonus(u.type, t.type) * (0.85 + Math.random() * 0.3) * (arrow && b.fireArrow ? 1.2 : 1) *
      (fireShip ? SHIP_ARROW_FIRE_BONUS : 1);
    var dv = defPowerOf(b, t) * typeBonus(t.type, u.type) * (0.85 + Math.random() * 0.3) * terrainDef(b, t);
    var k = av / (av + dv);
    var crit = roll(critChance(u));
    var wg = wallGuard(b, t);
    var raw = t.troops * (0.03 + 0.11 * k) * (crit ? 1 + CRIT_BOOST : 1);
    var dmg = Math.round(raw * wg);
    var mdmg = moraleLoss(b, t, 4 + 14 * k);
    var tBefore = t.troops, uBefore = u.troops;
    t.troops = Math.max(0, t.troops - dmg);
    t.morale = clamp(t.morale - mdmg, 0, 120);
    noteDealt(u, dmg); noteTaken(t, dmg);
    log(b, (arrow ? (b.fireArrow ? '🔥🏹 불화살' : '🏹 원거리') : '⚔') + ' ' + u.name + ' → ' + t.name + ' : ' + dmg + '명 사상, 사기 -' + mdmg +
      (crit ? ' · 치명타!' : '') + (wg < 1 ? ' (성벽 방어)' : '') +
      (synA.on ? ' · ✨ 인연 ' + synA.bondName + (colA ? ' 협공 +' + Math.round(COLLAB_BONUS * 100) + '%' : '') : ''));
    /* 68차 — 원수와 맞닿았으면 도발 대사·사기 변동 */
    if (t.troops > 0) rivalScanAt(b, u);
    // 불화살 — 숲에 불이 붙는다
    var lit = 0;
    if (arrow && b.fireArrow) {
      var tc = cell(b, t.x, t.y);
      if (fireShip && tc) {
        /* 84차 — 전선에 불화살이 꽂혀 배가 탄다 */
        tc.fire = Math.max(tc.fire || 0, isRaining(b) ? 1 : 2);
        lit = tc.fire;
        t.morale = clamp(t.morale - moraleLoss(b, t, ri(8, 14)), 0, 120);
        log(b, '🔥 ' + t.name + '의 전선에 불이 옮겨 붙었다! (배 위 · ' + (isRaining(b) ? '비 — 1턴' : '맑음 — 2턴') + ')');
      } else if (tc && (tc.t === 'f' || tc.fire > 0)) {
        lit = ignite(b, tc);
        t.morale = clamp(t.morale - moraleLoss(b, t, ri(6, 12)), 0, 120);
        log(b, '🔥 ' + t.name + ' 부대에 불이 붙었다! (' + (isRaining(b) ? '비 — 1턴' : '맑음 — 3턴') + ')');
      }
    }
    // 반격 (근접에서만)
    var counter = 0;
    if (!arrow && t.troops > 0 && !isRanged(t)) {
      var av2 = defPowerOf(b, t) * 0.45 * (0.8 + Math.random() * 0.4);
      var dv2 = powerOf(b, u) * (0.8 + Math.random() * 0.4) * terrainDef(b, u);
      var k2 = av2 / (av2 + dv2);
      counter = Math.round(u.troops * (0.015 + 0.06 * k2));
      u.troops = Math.max(0, u.troops - counter);
      u.morale = clamp(u.morale - moraleLoss(b, u, 2 + 6 * k2), 0, 120);
      log(b, '↩ ' + t.name + '의 반격 : ' + u.name + ' ' + counter + '명 사상');
    }
    u.acted = true;
    /* 화면 연출용 — 어느 칸에 칼이 부딪혔는지 UI 가 읽어 간다
       55차: 맞은 칸(x,y) 위에 적 사망 숫자, 때린 칸(ax,ay) 위에 반격/반동 사망 숫자를 띄우도록
       양쪽 좌표와 진영을 함께 남긴다. 불화살은 'firearrow' 로 구분한다. */
    b.lastHit = { x: t.x, y: t.y, kind: arrow ? (b.fireArrow ? 'firearrow' : 'arrow') : 'hit', dmg: dmg, counter: counter,
      ax: u.x, ay: u.y, atkSide: u.side, defSide: t.side };
    b.hitSeq = (b.hitSeq || 0) + 1;
    noteStrike(b, {
      kind: arrow ? (b.fireArrow ? 'firearrow' : 'arrow') : 'attack',
      atk: u.name, atkOfficer: u.officer, atkSide: u.side, atkType: u.type,
      def: t.name, defOfficer: t.officer, defSide: t.side, defType: t.type,
      dmg: dmg, counter: counter, crit: crit,
      wall: wg < 1, wallPct: wg < 1 ? WALL_GUARD_PCT : 0,
      defBefore: tBefore, defLeft: Math.round(t.troops), atkBefore: uBefore, atkLeft: Math.round(u.troops),
      defMorale: Math.round(t.morale), defMoraleDelta: -mdmg, killed: !t.alive, fire: lit,
      arrow: arrow, dist: dd,
      synergy: synA.on ? synA.bondName : null, collab: !!colA
    });
    // 성문 공격이면 성문 내구도
    checkRout(b);
    checkOver(b);
    return { ok: true, dmg: dmg, counter: counter, target: t, arrow: arrow, fire: lit, crit: crit, wall: wg < 1, strike: b.lastAtk,
      synergy: synA.on ? synA.bondName : null, collab: !!colA };
  }

  /* ---------- 돌격 (突擊) ----------
     맞닿은(거리 1) 적에게 온몸으로 부딪치는 고위험·고화력 명령.
     · 피해가 일반 공격의 약 1.4~1.5배 (0.045 + 0.17k vs 0.03 + 0.11k)
     · 대신 반동이 크다 — 적의 반격에 더해 돌격한 아군도 크게 다친다
     · 사기 타격도 더 크다 (6 + 20k vs 4 + 14k)
     원거리 사격(활)으로는 쓸 수 없고, 반드시 인접해야 한다. */
  function canCharge(b, u, t) {
    if (!u || !t || t.side === u.side) return false;
    if (!t.alive) return false;
    return dist(u.x, u.y, t.x, t.y) <= 1;
  }

  function charge(b, u, t) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive || !t || !t.alive) return { ok: false, msg: '부대가 없다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    if (!canCharge(b, u, t)) return { ok: false, msg: '돌격은 맞닿은 적에게만 할 수 있다.' };
    var synC = synergyOf(b, u);
    var colC = synC.on ? collabPartner(b, u, t) : null;
    var av = powerOf(b, u, t) * typeBonus(u.type, t.type) * (0.85 + Math.random() * 0.3) * 1.05;
    /* 84차 — 수전 돌격 상성: 배 위에서의 돌격 +10% · 배 없는 부대가 배를 미는 돌격은 -15% */
    if (onShip(b, u)) av *= SHIP_CHARGE_BONUS;
    else if (onShip(b, t)) av *= SHIP_LAND_CHARGE_PENALTY;
    var dv = defPowerOf(b, t) * typeBonus(t.type, u.type) * (0.85 + Math.random() * 0.3) * terrainDef(b, t);
    var k = av / (av + dv);
    var crit = roll(critChance(u));
    var wg = wallGuard(b, t);
    var dmg = Math.round(t.troops * (0.045 + 0.17 * k) * (crit ? 1 + CRIT_BOOST : 1) * wg);
    var mdmg = moraleLoss(b, t, 6 + 20 * k);
    var tBefore = t.troops, uBefore = u.troops;
    t.troops = Math.max(0, t.troops - dmg);
    t.morale = clamp(t.morale - mdmg, 0, 120);
    noteDealt(u, dmg); noteTaken(t, dmg);
    log(b, '💥 돌격! ' + u.name + ' → ' + t.name + ' : ' + dmg + '명 사상, 사기 -' + mdmg +
      (crit ? ' · 치명타!' : '') + (wg < 1 ? ' (성벽 방어)' : '') +
      (synC.on ? ' · ✨ 인연 ' + synC.bondName + (colC ? ' 협공 +' + Math.round(COLLAB_BONUS * 100) + '%' : '') : ''));
    if (t.troops > 0) rivalScanAt(b, u);
    /* 반동 — 돌격한 쪽도 크게 다친다 (적이 살아 있으면 반격 + 돌격 반동) */
    var counter = 0;
    if (t.troops > 0) {
      var av2 = defPowerOf(b, t) * 0.6 * (0.8 + Math.random() * 0.4);
      var dv2 = powerOf(b, u) * (0.8 + Math.random() * 0.4) * terrainDef(b, u);
      var k2 = av2 / (av2 + dv2);
      counter = Math.round(u.troops * (0.03 + 0.10 * k2));
      u.troops = Math.max(0, u.troops - counter);
      u.morale = clamp(u.morale - moraleLoss(b, u, 4 + 9 * k2), 0, 120);
      log(b, '↩ 돌격의 반동 — ' + t.name + '의 맞불에 ' + u.name + ' ' + counter + '명 사상');
    }
    u.acted = true;
    b.lastHit = { x: t.x, y: t.y, kind: 'charge', dmg: dmg, counter: counter,
      ax: u.x, ay: u.y, atkSide: u.side, defSide: t.side };
    b.hitSeq = (b.hitSeq || 0) + 1;
    noteStrike(b, {
      kind: 'charge',
      atk: u.name, atkOfficer: u.officer, atkSide: u.side, atkType: u.type,
      def: t.name, defOfficer: t.officer, defSide: t.side, defType: t.type,
      dmg: dmg, counter: counter, crit: crit,
      wall: wg < 1, wallPct: wg < 1 ? WALL_GUARD_PCT : 0,
      defBefore: tBefore, defLeft: Math.round(t.troops), atkBefore: uBefore, atkLeft: Math.round(u.troops),
      defMorale: Math.round(t.morale), defMoraleDelta: -mdmg, killed: !t.alive, fire: 0,
      arrow: false, dist: 1,
      synergy: synC.on ? synC.bondName : null, collab: !!colC
    });
    checkRout(b);
    checkOver(b);
    return { ok: true, dmg: dmg, counter: counter, target: t, arrow: false, fire: 0, charge: true, crit: crit, wall: wg < 1, strike: b.lastAtk,
      synergy: synC.on ? synC.bondName : null, collab: !!colC };
  }

  /* ---------- 84차 — ⑤ 수전(배) 강화 ----------
     강·수상 타일(r)에서 부대는 전선(배)을 탄다.
     · 수지 70↑ 또는 수군 특기면 배로 강을 건넌다 (이전 수지 80 → 70).
     · 수상(배 위)에서는 기동 +1 · 공격 +10% · 방어 +15%, 수지가 높을수록 전투력이 오른다(최대 +20%).
     · 수군 특기는 수상에서 추가 보너스.
     · 화공(화계·불화살)·수계는 배를 탄 적에게 +25% 피해(불화살은 배에 불이 붙어 사기 추가 하락).
     · 배 없는 근접 부대가 수상의 배를 칠 때는 -22%, 배를 향한 돌격은 반동이 커진다. */
  var SHIP_MIN_WATER = 70;            // 배를 타고 수상로를 다닐 수 있는 최소 수지
  var SHIP_MP_BONUS = 1;              // 수상(전선)에서 기동 +1
  var SHIP_ATK = 1.10, SHIP_DEF = 1.15;
  var SHIP_WATER_K = 0.002;           // 수지 100 → +20%
  var SHIP_TRAIT_ATK = 1.15, SHIP_TRAIT_DEF = 1.12;
  var SHIP_FIRE_BONUS = 1.25, SHIP_ARROW_FIRE_BONUS = 1.20, SHIP_WATER_BONUS = 1.25;
  var SHIP_LAND_ATTACK_PENALTY = 0.78; // 배 없는 근접 부대가 수상의 배를 칠 때
  var SHIP_LAND_CHARGE_PENALTY = 0.85; // 배 없는 부대의 돌격은 배를 밀어내기 어렵다
  var SHIP_CHARGE_BONUS = 1.10;        // 배를 몰아 하는 돌격
  function canSail(u) { return !!u && (u.trait === '수군' || (u.water || 0) >= SHIP_MIN_WATER); }
  function onShip(b, u) {
    if (!b || !u || !u.alive) return false;
    var c = cell(b, u.x, u.y);
    return !!c && c.t === 'r';
  }

  /* ---------- 53차 — 사기 독려 (鼓勵) ----------
     한 부대가 행동 1턴을 써서 부하들을 북돋운다. 사기는 무력·지휘·매력에 따라 +15~25 (최대 100),
     육각 6방향으로 인접한 아군 부대도 절반(최소 5) 함께 오른다. */
  function encourageGain(u) {
    if (!u) return ENCOURAGE_MIN;
    var lead = ((u.force || 0) + (u.intel || 0)) / 2 + (u.trait === '통솔' ? 8 : 0);
    /* 무력·지휘·매력이 60 근처면 +15, 200 이상이면 +25 — 그 사이를 비례해 오른다 */
    var ratio = clamp((lead + (u.charm || 0) - 60) / 148, 0, 1);
    return ENCOURAGE_MIN + Math.round(ratio * (ENCOURAGE_MAX - ENCOURAGE_MIN));
  }
  function encourage(b, u) {
    if (!b || b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '부대가 없다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    var gain = encourageGain(u);
    var before = u.morale;
    u.morale = Math.max(u.morale, Math.min(100, Math.round(u.morale) + gain));
    var delta = Math.round(u.morale - before);
    var units = [{ name: u.name, side: u.side, x: u.x, y: u.y, amount: delta, morale: Math.round(u.morale), main: true }];
    /* 육각 6방향으로 인접(거리 1)한 아군도 함께 북돋는다 — 절반(최소 5) */
    b.units.forEach(function (v) {
      if (v === u || !v.alive || v.side !== u.side) return;
      if (dist(u.x, u.y, v.x, v.y) > 1) return;
      var vb = v.morale;
      var vg = Math.max(5, Math.round(gain * ENCOURAGE_AURA));
      v.morale = Math.max(v.morale, Math.min(100, Math.round(v.morale) + vg));
      var vd = Math.round(v.morale - vb);
      if (vd > 0) units.push({ name: v.name, side: v.side, x: v.x, y: v.y, amount: vd, morale: Math.round(v.morale), main: false });
    });
    u.acted = true;
    b.encourageSeq = (b.encourageSeq || 0) + 1;
    b.lastEncourage = { seq: b.encourageSeq, x: u.x, y: u.y, name: u.name, gain: delta, morale: Math.round(u.morale), units: units };
    log(b, '📣 사기 독려 — ' + u.name + '이(가) 부대를 북돋운다. 사기 +' + delta + ' (현재 ' + Math.round(u.morale) + ')' +
      (units.length > 1 ? ' · 인접 ' + (units.length - 1) + '부대도 사기 +' + units[1].amount : ''));
    return { ok: true, gain: delta, morale: Math.round(u.morale), units: units, target: u };
  }

  function allOut(b) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (b.side !== b.playerSide) return { ok: false, msg: '우리 차례가 아니다.' };
    var n = 0, dmg = 0, back = 0, strikes = [], hits = [];
    var usedOn = {};            /* 한 적 부대에 가담한 아군 수 — 육각은 둘러싼 최대 6부대 */
    b.units.filter(function (u) { return u.side === b.side && u.alive && !u.acted; }).forEach(function (u) {
      var targets = b.units.filter(function (v) {
        return v.alive && v.side !== u.side && canAttack(b, u, v) && (usedOn[v.id] || 0) < 6;
      });
      if (!targets.length) return;
      /* 한 적을 둘러싼 아군이 많은 쪽부터 — 6부대 포위 일제공격. 같으면 병력 적은 쪽 */
      targets.sort(function (a, c) {
        function around(v) {
          var k = 0;
          b.units.forEach(function (w) {
            if (w.alive && w.side === u.side && !w.acted && dist(w.x, w.y, v.x, v.y) === 1) k++;
          });
          return k;
        }
        var d = around(c) - around(a);
        if (d) return d;
        return a.troops - c.troops;
      });
      var tg = targets[0];
      var hx = tg.x, hy = tg.y, hn = tg.name;
      var r = attack(b, u, tg);
      if (r && r.ok) {
        usedOn[tg.id] = (usedOn[tg.id] || 0) + 1;
        n++;
        dmg += r.dmg || 0; back += r.counter || 0;
        if (r.strike) strikes.push(r.strike);
        /* 칼 교차 연출 자리 — 가담한 부대마다 교전 상대 칸을 하나씩 기록한다 */
        /* 55차: 일제공격도 부대마다 적·아군 사망 숫자를 띄우도록 피해·반동·공격 칸을 함께 남긴다 */
        hits.push({ x: hx, y: hy, atk: u.name, def: hn, atkX: u.x, atkY: u.y,
          dmg: r.dmg || 0, counter: r.counter || 0, atkSide: u.side, defSide: tg.side });
      }
    });
    if (n) {
      noteStrike(b, {
        kind: 'allout', atk: '', atkSide: b.side, def: '', defSide: b.side === 'atk' ? 'def' : 'atk',
        dmg: dmg, counter: back, count: n, crit: false, wall: false, wallPct: 0, arrow: false, dist: 0,
        strikes: strikes, hits: hits, defMorale: 0, defMoraleDelta: 0, defLeft: troopsLeft(b, b.side === 'atk' ? 'def' : 'atk'),
        atkLeft: troopsLeft(b, b.side), defBefore: 0, atkBefore: 0, killed: false, fire: 0
      });
    }
    return { ok: true, count: n, dmg: dmg, counter: back, hits: hits, strike: n ? b.lastAtk : null };
  }

  function attackGate(b, u) {
    if (b.over) return { ok: false };
    if (u.side !== 'atk') return { ok: false, msg: '성문은 공격군만 부술 수 있다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    // 인접한 성문 찾기 (육각 6방향)
    var nb = neighbors(u.x, u.y);
    var found = null;
    for (var i = 0; i < nb.length; i++) {
      var c = cell(b, nb[i].x, nb[i].y);
      if (c && c.t === 'g' && c.gateHp > 0) found = { c: c, x: nb[i].x, y: nb[i].y };
    }
    if (!found) return { ok: false, msg: '성문 옆에 서야 부술 수 있다.' };
    var dmg = Math.round(u.troops * 0.055 * (1 + u.force / 200) * (u.trait === '무쌍' ? 1.2 : 1));
    found.c.gateHp = Math.max(0, found.c.gateHp - dmg);
    u.acted = true;
    log(b, '🔨 ' + u.name + '이(가) 성문을 부순다! 내구도 -' + dmg + ' (남은 ' + found.c.gateHp + ')');
    if (found.c.gateHp <= 0) log(b, '💥 성문이 무너졌다!');
    noteStrike(b, {
      kind: 'gate', atk: u.name, atkOfficer: u.officer, atkSide: u.side, atkType: u.type,
      def: '성문', defOfficer: null, defSide: 'def', defType: '',
      dmg: 0, counter: 0, crit: false, wall: false, wallPct: 0, arrow: false, dist: 1,
      gateDmg: dmg, gateHp: found.c.gateHp, gateMax: found.c.gateMax || 0, gateBroken: found.c.gateHp <= 0,
      defBefore: 0, defLeft: 0, atkBefore: u.troops, atkLeft: Math.round(u.troops),
      defMorale: 0, defMoraleDelta: 0, killed: false, fire: 0
    });
    return { ok: true, dmg: dmg, gateHp: found.c.gateHp, gateBroken: found.c.gateHp <= 0, strike: b.lastAtk };
  }

  /* ---------- 화계 성공률 ----------
     시전자 지력과 대상 장수 지력의 차이가 핵심이다 (지력 10 차이 ≈ 9%).
     화계 특기 +20, 보물 계랍 보정, 비가 오면 −18. 지형은 불이 붙는지(숲)를 정하고,
     성공률은 사람의 지력과 날씨가 정한다. */
  function fireChance(b, u, x, y) {
    if (!u) return 0;
    var t = unitAt(b, x, y);
    var tInt = t && typeof t.intel === 'number' ? t.intel : 60;
    var ch = 40 + Math.round((u.intel - tInt) * 0.9) + (u.trait === '화계' ? 20 : 0) +
      (u.strat || 0);
    if (isRaining(b)) ch -= 18;
    if (t && t.trait === '모략') ch -= 5;
    /* 84차 — 수전: 배를 탄 적에게는 불이 잘 붙는다(성공률 +10) */
    if (t && onShip(b, t)) ch += 10;
    return clamp(Math.round(ch), 10, 95);
  }

  /* ---------- 화계 ---------- */
  function fireAttack(b, u, x, y) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    var c = cell(b, x, y);
    if (!c) return { ok: false, msg: '전장 밖이다.' };
    var t = unitAt(b, x, y);
    var tcell = t ? cell(b, t.x, t.y) : c;
    /* 84차 — 수전: 숲이 아니어도 배(전선)를 탄 적에게는 화계가 통한다 */
    var shipTarget = !!(t && onShip(b, t));
    var okTerrain = (c.t === 'f') || (tcell && tcell.t === 'f') || shipTarget;
    if (!okTerrain) {
      return { ok: false, msg: c.t === 'm' || (tcell && tcell.t === 'm') ? '늪에는 불이 붙지 않는다.' : '불을 지르려면 숲이거나 적이 탄 배여야 한다.' };
    }
    if (dist(u.x, u.y, x, y) > 3) return { ok: false, msg: '너무 멀다 (3칸 이내).' };
    if (t && t.side === u.side) return { ok: false, msg: '아군에게는 불을 놓지 않는다.' };
    var ch = fireChance(b, u, x, y);
    u.acted = true;
    if (!roll(ch)) {
      log(b, '🔥 ' + u.name + '의 화계는 실패했다. ' + (t ? t.name + ' 부대가 불길을 피했다' : '불이 붙지 않았다') +
        ' (지력 ' + u.intel + ' vs ' + (t ? t.intel : '—') + ' · 성공률 ' + ch + '%)');
      return { ok: true, success: false, chance: ch, target: t ? t.name : null };
    }
    var targets = [];
    if (t) targets.push(t);
    b.units.forEach(function (v) {
      if (v.side !== u.side && v.alive && dist(x, y, v.x, v.y) <= 1 && cell(b, v.x, v.y).t === 'f') targets.push(v);
    });
    var uniq = [];
    targets.forEach(function (v) { if (uniq.indexOf(v) < 0) uniq.push(v); });
    var total = 0;
    uniq.forEach(function (v) {
      var shipV = onShip(b, v);
      var dmg = Math.round(v.troops * (0.10 + Math.random() * 0.08) * (shipV ? SHIP_FIRE_BONUS : 1));
      v.troops = Math.max(0, v.troops - dmg);
      v.morale = clamp(v.morale - moraleLoss(b, v, ri(shipV ? 22 : 18, shipV ? 34 : 30)), 0, 120);
      total += dmg;
      log(b, '🔥 화계! ' + v.name + ' 부대 ' + dmg + '명 소사, 사기 격감!' + (shipV ? ' (전선이 불탔다)' : ''));
      if (shipV) { var vc = cell(b, v.x, v.y); if (vc) vc.fire = Math.max(vc.fire || 0, isRaining(b) ? 1 : 2); }
    });
    noteDealt(u, total);
    ignite(b, c);
    checkRout(b);
    checkOver(b);
    return { ok: true, success: true, chance: ch, dmg: total, fire: c.fire, weather: b.weather ? b.weather.kind : 'sun', wind: b.weather ? b.weather.wind : '동' };
  }

  /* ---------- 혼란 계랍 ----------
     시전자 지력이 높을수록, 대상 지력이 낮을수록 잘 듣는다.
     성공하면 1~2턴 행동 불가 + 사기 저하 + 공·방 22/18% 저하 (부대 위에 惑 표시). */
  function confuseChance(b, u, t) {
    if (!u || !t) return 0;
    var ch = 30 + Math.round((u.intel - t.intel) * 1.1) + (u.trait === '모략' ? 18 : 0) +
      (u.strat || 0);
    if (t.trait === '통솔') ch -= 10;
    return clamp(Math.round(ch), 5, 92);
  }
  function confuse(b, u, x, y) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    var t = unitAt(b, x, y);
    if (!t || !t.alive) return { ok: false, msg: '혼란에 빠뜨릴 적 부대를 탭하라.' };
    if (t.side === u.side) return { ok: false, msg: '아군에게는 계략을 쓰지 않는다.' };
    if (dist(u.x, u.y, x, y) > STRAT_RANGE) return { ok: false, msg: '너무 멀다 (' + STRAT_RANGE + '칸 이내).' };
    if (t.confused > 0) return { ok: false, msg: t.name + ' 부대는 이미 혼란에 빠져 있다.' };
    var ch = confuseChance(b, u, t);
    u.acted = true;
    if (!roll(ch)) {
      log(b, '☯ ' + u.name + '의 혼란 계략은 실패했다 — ' + t.name + '이(가) 진을 다잡았다. (성공률 ' + ch + '%)');
      return { ok: true, success: false, chance: ch, target: t.name };
    }
    var turns = ri(1, 2);
    t.confused = turns;
    t.morale = clamp(t.morale - moraleLoss(b, t, ri(8, 18)), 0, 120);
    log(b, '☯ 혼란! ' + t.name + ' 부대가 ' + turns + '턴간 진을 못 가눈다. (지력 ' + u.intel + ' vs ' + t.intel +
      ' · 성공률 ' + ch + '%)');
    b.stratSeq = (b.stratSeq || 0) + 1;
    b.lastStrat = { kind: 'confuse', officer: t.name, turns: turns, x: t.x, y: t.y, seq: b.stratSeq };
    checkRout(b);
    return { ok: true, success: true, chance: ch, turns: turns, target: t.name };
  }

  /* ---------- 반란 계랍 ----------
     적장의 충성이 낮을수록 잘 듣는다 (충성 70 이하부터 유력).
     군주 부대에는 통하지 않는다. 성공하면 그 부대가 우리 편으로 돌아서거나(편입)
     진영이 와해되어 전장을 뜼다(이탈). */
  function revoltChance(u, t, loyal, goldBonus) {
    var ch = Math.round((85 - loyal) * 0.95) + Math.round((u.intel - 60) * 0.5) +
      Math.round(((u.charm || 60) - 60) * 0.5) + (u.trait === '모략' ? 10 : 0) +
      Math.round((u.strat || 0) / 2) + Math.round(goldBonus || 0);
    return clamp(Math.round(ch), 3, goldBonus ? 97 : 90);
  }
  function loyaltyOf(st, name) {
    var o = st && st.officers ? st.officers[name] : null;
    return o && typeof o.loyalty === 'number' ? o.loyalty : 60;
  }
  function revolt(b, u, x, y, st, opts) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    var t = unitAt(b, x, y);
    if (!t || !t.alive) return { ok: false, msg: '반란을 부추길 적 부대를 탭하라.' };
    if (t.side === u.side) return { ok: false, msg: '아군에게는 반란을 부추기지 않는다.' };
    if (dist(u.x, u.y, x, y) > STRAT_RANGE) return { ok: false, msg: '너무 멀다 (' + STRAT_RANGE + '칸 이내).' };
    if (b.rulers && b.rulers[t.side] && b.rulers[t.side] === t.officer) {
      return { ok: false, msg: '군주 부대에는 반란을 일으킬 수 없다.' };
    }
    /* 군자금을 얹어 꾸미기 — 금 100 이면 성공률 +12.5 (지참한 군자금에서 나간다) */
    var spend = 0, goldBonus = 0;
    if (opts && opts.gold > 0) {
      var want = Math.max(0, Math.round(opts.gold));
      if (goldOf(b, u.side) < want) return { ok: false, msg: '군자금이 모자란다 (필요 ' + num(want) + '금 · 남은 ' + num(goldOf(b, u.side)) + ')' };
      spend = spendGoldSide(b, u.side, want);
      goldBonus = spend / 8;         // 100금 → +12.5, 150금 → +19
    }
    var loy = loyaltyOf(st, t.officer);
    var ch = revoltChance(u, t, loy, goldBonus);
    u.acted = true;
    if (!roll(ch)) {
      log(b, '⚑ ' + u.name + '의 반란 꾸밈은 실패했다 — ' + t.name + '이(가) 부하를 다잡았다. (충성 ' + loy +
        ' · 성공률 ' + ch + '%)' + (spend ? ' · 군자금 ' + num(spend) + '금을 썼다' : ''));
      return { ok: true, success: false, chance: ch, target: t.name, loyalty: loy, gold: spend, goldLeft: goldOf(b, u.side) };
    }
    var oldSide = t.side;
    var turncoat = loy < 45 || roll(55);
    if (turncoat) {
      t.side = u.side;
      t.originSide = oldSide;
      t.turned = true;
      t.morale = 70;
      t.acted = true;
      t.moved = true;
      t.confused = 0;
      log(b, '⚑ 반란 성공! ' + t.name + ' 부대가 창을 돌려 우리 편이 되었다! (충성 ' + loy + ' · 성공률 ' + ch + '%)');
    } else {
      t.alive = false;
      t.troops = 0;
      t.morale = 0;
      log(b, '⚑ 반란 성공! ' + t.name + ' 부대의 진영이 와해되어 전장을 떠났다! (충성 ' + loy + ' · 성공률 ' + ch + '%)');
    }
    b.stratSeq = (b.stratSeq || 0) + 1;
    b.lastStrat = {
      kind: 'revolt', officer: t.name, mode: turncoat ? 'turn' : 'flee',
      x: t.x, y: t.y, seq: b.stratSeq, chance: ch, loyalty: loy, gold: spend
    };
    checkRout(b);
    checkOver(b);
    return { ok: true, success: true, mode: turncoat ? 'turn' : 'flee', chance: ch, target: t.name, loyalty: loy, gold: spend, goldLeft: goldOf(b, u.side) };
  }

  /* ---------- 적장 회유 (등용) — 군자금으로 적 부대를 통째로 사들인다 (51차) ----------
     군자금 150 을 먼저 내야 한다(성공하든 실패하든 나간다).
     성공하면 그 부대가 우리 편으로 돌아서고, 이긴 뒤 그 장수가 우리 휘하로 들어온다. */
  function bribeChance(u, t, loyal, gold) {
    var ch = BRIBE_BASE + Math.round(((u.charm || 60) - 60) * 0.6) +
      Math.round(((u.intel || 60) - 60) * 0.25) + (u.trait === '설전' ? 15 : 0) +
      (u.trait === '모략' ? 6 : 0) + Math.round((70 - loyal) * 0.8) +
      Math.round((gold || 0) / 10);          // 150금 → +15
    return clamp(Math.round(ch), 5, 95);
  }
  function bribe(b, u, x, y, st, opts) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    var t = unitAt(b, x, y);
    if (!t || !t.alive) return { ok: false, msg: '회유할 적 부대를 탭하라.' };
    if (t.side === u.side) return { ok: false, msg: '아군에게는 회유를 쓰지 않는다.' };
    if (dist(u.x, u.y, x, y) > STRAT_RANGE) return { ok: false, msg: '너무 멀다 (' + STRAT_RANGE + '칸 이내).' };
    if (b.rulers && b.rulers[t.side] && b.rulers[t.side] === t.officer) {
      return { ok: false, msg: '군주는 회유할 수 없다.' };
    }
    var cost = Math.max(0, Math.round((opts && opts.gold !== undefined) ? opts.gold : BRIBE_GOLD));
    var have = goldOf(b, u.side);
    if (!supplyOf(b).carried) return { ok: false, msg: '지참한 군자금이 없다 — 출진할 때 군자금을 챙겨야 한다.' };
    if (have < cost) return { ok: false, msg: '군자금이 모자란다 (필요 ' + num(cost) + '금 · 남은 ' + num(have) + ')' };
    spendGoldSide(b, u.side, cost);
    var loy = loyaltyOf(st, t.officer);
    var ch = bribeChance(u, t, loy, cost);
    u.acted = true;
    if (!roll(ch)) {
      log(b, '💰 ' + u.name + '의 회유는 실패했다 — ' + t.name + '이(가) 금 ' + num(cost) +
        '을 걷어차 버렸다. (충성 ' + loy + ' · 성공률 ' + ch + '%)');
      return { ok: true, success: false, chance: ch, target: t.name, loyalty: loy, cost: cost, goldLeft: goldOf(b, u.side) };
    }
    var oldSide = t.side;
    t.side = u.side;
    t.originSide = oldSide;
    t.turned = true;
    t.bribed = true;
    t.morale = 78;
    t.acted = true;
    t.moved = true;
    t.confused = 0;
    log(b, '💰 회유 성공! ' + t.name + ' 부대가 금 ' + num(cost) + '에 마음이 돌아 우리 편이 되었다! (충성 ' + loy +
      ' · 성공률 ' + ch + '%)');
    b.stratSeq = (b.stratSeq || 0) + 1;
    b.lastStrat = { kind: 'bribe', officer: t.name, x: t.x, y: t.y, seq: b.stratSeq, chance: ch, loyalty: loy, cost: cost };
    checkRout(b);
    checkOver(b);
    return { ok: true, success: true, chance: ch, target: t.name, loyalty: loy, cost: cost, goldLeft: goldOf(b, u.side) };
  }

  /* ---------- 일기토 — 최대 10합 ----------
     무력(무쌍 특기 + 보물의 일기토 보정)으로 체력 게이지를 정하고 한 합씩 겨룬다.
     · 매 합 실효 무력이 높은 쪽이 더 많이 벌지만, 회심의 일격(약한 쪽에 더 자주)이 터지면 뒤집힌다.
     · 한쪽 게이지가 0이 되면 즉시 결착(패배 부대 사기·병력 손실), 10합을 버티면 남은 비율로 우세를 가린다.
     UI 는 duelBegin → duelRound × N → duelResolve 순으로 불러 한 합씩 보여 준다.
     duel() 은 같은 일을 한 번에 끝내는 동기 판(AI·자동전투·테스트). */
  var DUEL_ROUNDS = 10;
  var DUEL_BASE = 0.048, DUEL_SLOPE = 0.095, DUEL_ESCAL = 0.040;
  var DUEL_CRIT = 1.9, DUEL_CRIT_BASE = 9, DUEL_CRIT_MAX = 22, DUEL_CRIT_GAP = 0.7;
  var DUEL_DRAW = 0.04;

  function duelForce(u) {
    return (u.force || 0) + (u.duel || 0) + (u.trait === '무쌍' ? 6 : 0);
  }
  function duelMaxHp(force) { return 80 + Math.round(force * 0.6); }

  /* ============================================================
     일기토 말풍선 대사 (60차)
     · 네임드 72명은 SG3.DUEL_LINES 의 시그니처(무기·보물·명대사)를 쓰고,
       나머지 400여 명은 성향(군주·맹장·지장·장수) 변주 풀에 이름·보물·특기를 섞는다.
     · {n} 이름 · {nida} 장비다/황충이다 · {j} 이/가 · {jg} 은/는 · {o} 을/를
       {b} 지닌 보물 · {w} 무기 이름
     · ui.js 가 ds.say[side] = {t: 대사, k: 종류} 를 초상화 옆 말풍선(.duelbubble)에 띄운다.
     ============================================================ */
  var JOSA = { j: ['가', '이'], jg: ['는', '은'], o: ['를', '을'] };
  /* 받침으로 끝나는 이름인가 — 장비(없음) / 황충(있음) */
  function endsWithJong(word) {
    var s = String(word || '');
    if (!s) return true;
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return true;
    return ((c - 0xAC00) % 28) !== 0;
  }
  function duelJosa(name, key) {
    var pair = JOSA[key] || ['', ''];
    return endsWithJong(name) ? pair[1] : pair[0];
  }
  /* 무기 이름 — 지닌 무기 보물이 있으면 그것, 없으면 특기로 */
  var WEAPON_WORD = {
    '방천화극': '창', '장팔사모': '창', '청룡언월도': '언월도', '의천검': '검', '청강검': '검',
    '자웅일대검': '검', '고정도': '칼', '칠성보도': '칼'
  };
  var TRAIT_WEAPON = {
    '궁병': '활', '수군': '칼', '기병': '창', '무쌍': '창', '통솔': '검',
    '견성': '창', '신속': '검', '용맹': '창'
  };
  function duelWeapon(u) {
    var tre = (u && u.treasures) || [];
    for (var i = 0; i < tre.length; i++) if (WEAPON_WORD[tre[i]]) return WEAPON_WORD[tre[i]];
    return TRAIT_WEAPON[u && u.trait] || '창';
  }
  /* 성향 — 군주 · 맹장 · 지장(문관) · 장수 */
  function duelRole(u, b) {
    if (!u) return '장수';
    if (b && b.rulers && (b.rulers.atk === u.name || b.rulers.def === u.name)) return '군주';
    var f = u.force || 0, it = u.intel || 0;
    if (u.trait === '무쌍' || f >= it + 12) return '맹장';
    if (it >= f + 12) return '지장';
    return '장수';
  }
  function duelFirstTreasure(u) {
    var tre = (u && u.treasures) || [];
    for (var i = 0; i < tre.length; i++) {
      var t = SG3.treasure ? SG3.treasure(tre[i]) : null;
      if (t) return t;
    }
    return null;
  }
  function duelProfile(u, b) {
    var t = duelFirstTreasure(u);
    return {
      name: (u && u.name) || '',
      role: duelRole(u, b),
      w: duelWeapon(u),
      b: t ? t.id : '',
      bkind: t ? t.kind : '',
      trait: (u && u.trait) || '',
      force: (u && u.force) || 0,
      intel: (u && u.intel) || 0
    };
  }
  /* 자리표시자를 장수에 맞게 채운다 */
  function duelFill(line, prof) {
    if (!line) return '';
    var nm = prof.name || '';
    return String(line)
      .replace(/\{nida\}/g, nm + (endsWithJong(nm) ? '이다' : '다'))
      .replace(/\{n\}/g, nm)
      .replace(/\{j\}/g, duelJosa(nm, 'j'))
      .replace(/\{jg\}/g, duelJosa(nm, 'jg'))
      .replace(/\{o\}/g, duelJosa(nm, 'o'))
      .replace(/\{b\}/g, prof.b || '')
      .replace(/\{w\}/g, prof.w || '창');
  }
  var LINE_MOMENTS = ['open', 'hit', 'round', 'hurt', 'win', 'lose', 'draw'];

  /* 성향 프로필 하나로 순간별 대사 목록을 만든다 (모두 빈 자리 없이 채워진 문장) */
  function duelLineSetOf(prof) {
    var sig = SG3.DUEL_LINES[prof.name] || null;
    var pools = SG3.DUEL_POOLS;
    var tre = (prof.b && SG3.DUEL_TRE_POOLS[prof.bkind]) || null;
    var trait = SG3.DUEL_TRAIT_POOLS[prof.trait] || null;
    var out = {};
    LINE_MOMENTS.forEach(function (m) {
      var list = [];
      if (sig && sig[m] && sig[m].length) list = list.concat(sig[m]);
      else if (pools[m] && pools[m][prof.role]) list = list.concat(pools[m][prof.role]);
      /* 공방 대사가 비면 일격 풀에서 빌려 온다 */
      if (!list.length && m === 'round' && pools.hit && pools.hit[prof.role]) list = list.concat(pools.hit[prof.role]);
      /* 지닌 보물·특기는 개시·일격에 한 줄씩 더한다 (시그니처 장수는 그대로 둔다) */
      if (!sig && (m === 'open' || m === 'hit')) {
        if (tre) list = list.concat(tre);
        if (trait) list = list.concat(trait);
      }
      out[m] = list.map(function (s) { return duelFill(s, prof); })
        .filter(function (s) { return s && s.indexOf('{') < 0; });
    });
    return out;
  }
  function duelLineSet(u, b) {
    var prof = duelProfile(u, b);
    return { profile: prof, lines: duelLineSetOf(prof) };
  }

  /* ds 준비 — 프로필·대사 목록·말풍선 자리 (처음이면 개시 한 마디까지) */
  function duelSayInit(ds, b) {
    if (!ds) return ds;
    ds.profA = ds.profA || duelProfile(ds.a, b);
    ds.profD = ds.profD || duelProfile(ds.d, b);
    ds.lsetA = ds.lsetA || duelLineSetOf(ds.profA);
    ds.lsetD = ds.lsetD || duelLineSetOf(ds.profD);
    ds.said = ds.said || { a: [], d: [] };
    if (ds.crisisA === undefined) ds.crisisA = false;
    if (ds.crisisD === undefined) ds.crisisD = false;
    var fresh = !ds.say;
    if (fresh) ds.say = { a: { t: '', k: '' }, d: { t: '', k: '' } };
    /* 예전 저장분·직접 만든 일기토 상태도 첫 합에 양쪽 말풍선이 뜨게 */
    if (fresh) { duelSayBubble(ds, 'a', 'open'); duelSayBubble(ds, 'd', 'open'); }
    return ds;
  }
  /* 한 마디 고르기 — 방금 한 말은 피한다 */
  function duelSpeak(ds, side, moment) {
    if (!ds) return '';
    if (!ds.say) duelSayInit(ds, null);
    var set = side === 'a' ? ds.lsetA : ds.lsetD;
    var pool = (set && set[moment]) || (set && set.hit) || [];
    if (!pool.length) return '';
    var said = ds.said[side] || (ds.said[side] = []);
    ds.last = ds.last || { a: '', d: '' };
    var last = ds.last[side] || (ds.say && ds.say[side] && ds.say[side].t) || '';
    var cand = pool.filter(function (s) { return said.indexOf(s) < 0 && s !== last; });
    if (!cand.length) {
      said.length = 0;
      cand = pool.filter(function (s) { return s !== last; });
    }
    if (!cand.length) cand = pool;
    var pick = cand[Math.floor(Math.random() * cand.length)];
    ds.last[side] = pick;
    said.push(pick);
    if (said.length > 10) said.shift();
    return pick;
  }
  /* 말풍선 한 칸 바꾸기 */
  function duelSayBubble(ds, side, moment) {
    var t = duelSpeak(ds, side, moment);
    if (!t) return '';
    if (!ds.say) ds.say = { a: { t: '', k: '' }, d: { t: '', k: '' } };
    ds.say[side] = { t: t, k: moment };
    return t;
  }

  function duelBegin(b, u, t) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    if (!t || t.officer === null) return { ok: false, msg: '상대 장수가 없다.' };
    if (dist(u.x, u.y, t.x, t.y) !== 1) return { ok: false, msg: '적과 맞닿아야 일기토를 걸 수 있다.' };
    /* 68차 — 원수끼리의 일기토: 도발 대사 + 양쪽 무력 보너스 */
    var rv68 = rivalBetween(u.officer, t.officer);
    if (rv68) {
      triggerRival(b, u, t);
      log(b, '⚔ 원수 간의 일기토 — ' + u.name + ' vs ' + t.name + ' (양쪽 무력 +' + RIVAL_DUEL_BONUS + ')');
    }
    var af = duelForce(u) + (rv68 ? RIVAL_DUEL_BONUS : 0), df = duelForce(t) + (t.side === 'def' ? 2 : 0) + (rv68 ? RIVAL_DUEL_BONUS : 0);
    var maxA = duelMaxHp(af), maxD = duelMaxHp(df);
    var ds = {
      a: u, d: t, an: u.name, dn: t.name,
      af: af, df: df, maxA: maxA, maxD: maxD, hpA: maxA, hpD: maxD,
      round: 0, over: false, finished: false, winner: null, loser: null, draw: false,
      lines: [], crits: 0, result: null, rival: rv68 ? rv68.line : null
    };
    u.acted = true;
    b.duelLive = ds;
    /* 개시 한 마디 — 양측이 기선을 제압한다 (말풍선) */
    duelSayInit(ds, b);
    log(b, '🤺 일기토! ' + u.name + ' vs ' + t.name + ' — 최대 ' + DUEL_ROUNDS + '합');
    if (ds.say.a.t) log(b, '💬 ' + u.name + ' — ' + ds.say.a.t);
    if (ds.say.d.t) log(b, '💬 ' + t.name + ' — ' + ds.say.d.t);
    return { ok: true, duel: ds };
  }

  function duelRound(b, ds) {
    if (!ds) return { done: true, over: true };
    if (ds.over) return { done: true, over: true, winner: ds.winner, draw: !!ds.draw };
    duelSayInit(ds, b);
    ds.round++;
    var i = ds.round;
    var pa = (ds.af + ds.df) > 0 ? ds.af / (ds.af + ds.df) : 0.5;
    var esc = 1 + (i - 1) * DUEL_ESCAL;              // 합이 거듭될수록 타격이 무거워진다
    var dmgD = ds.maxD * (DUEL_BASE + DUEL_SLOPE * pa) * esc * (0.85 + Math.random() * 0.3);
    var dmgA = ds.maxA * (DUEL_BASE + DUEL_SLOPE * (1 - pa)) * esc * (0.85 + Math.random() * 0.3);
    /* 회심의 일격 · 빈틈 찌르기 — 무력이 낮은 쪽에 더 자주 열린다 */
    var critA = roll(Math.min(DUEL_CRIT_MAX, DUEL_CRIT_BASE + Math.max(0, ds.df - ds.af) * DUEL_CRIT_GAP));
    var critD = roll(Math.min(DUEL_CRIT_MAX, DUEL_CRIT_BASE + Math.max(0, ds.af - ds.df) * DUEL_CRIT_GAP));
    if (critA) { dmgD *= DUEL_CRIT; ds.crits++; }
    if (critD) { dmgA *= DUEL_CRIT; ds.crits++; }
    dmgD = Math.max(1, Math.round(dmgD));
    dmgA = Math.max(1, Math.round(dmgA));
    ds.hpD = Math.max(0, ds.hpD - dmgD);
    ds.hpA = Math.max(0, ds.hpA - dmgA);
    var text;
    if (critA && !critD) text = '제' + i + '합 — ' + ds.an + '의 회심의 일격! ' + ds.dn + '이(가) 크게 휘청인다';
    else if (critD && !critA) text = '제' + i + '합 — ' + ds.dn + '의 빈틈 찌르기! ' + ds.an + '이(가) 밀린다';
    else if (critA && critD) text = '제' + i + '합 — 두 장수가 동시에 회심의 일격을 터뜨렸다!';
    else if (dmgD > dmgA + 2) text = '제' + i + '합 — ' + ds.an + '이(가) 창검을 몰아붙인다';
    else if (dmgA > dmgD + 2) text = '제' + i + '합 — ' + ds.dn + '이(가) 기세를 올린다';
    else text = '제' + i + '합 — 창검이 부딪치며 팽팽하다';
    var ev = { round: i, dmgA: dmgA, dmgD: dmgD, critA: critA, critD: critD, hpA: ds.hpA, hpD: ds.hpD, text: text, done: false, over: false };
    if (ds.hpA <= 0 || ds.hpD <= 0) {
      if (ds.hpA <= 0 && ds.hpD <= 0) {
        /* 동시에 쓰러졌다 — 무력이 높은 쪽이 마지막에 버틴다 (같으면 무승부) */
        if (ds.af > ds.df) { ds.winner = ds.an; ds.loser = ds.dn; ds.hpA = 1; }
        else if (ds.df > ds.af) { ds.winner = ds.dn; ds.loser = ds.an; ds.hpD = 1; }
        else { ds.draw = true; ds.winner = null; }
        text += ' — 두 장수가 함께 쓰러졌다!';
      } else if (ds.hpD <= 0) { ds.winner = ds.an; ds.loser = ds.dn; }
      else { ds.winner = ds.dn; ds.loser = ds.an; }
      ds.over = true;
    } else if (i >= DUEL_ROUNDS) {
      var rA = ds.hpA / ds.maxA, rD = ds.hpD / ds.maxD;
      if (Math.abs(rA - rD) < DUEL_DRAW) { ds.draw = true; ds.winner = null; }
      else if (rA > rD) { ds.winner = ds.an; ds.loser = ds.dn; }
      else { ds.winner = ds.dn; ds.loser = ds.an; }
      ds.over = true;
      if (ds.draw) text += ' — ' + DUEL_ROUNDS + '합을 겨뤘으나 승부를 가리지 못했다';
      else text += ' — ' + DUEL_ROUNDS + '합, 남은 기세로 ' + ds.winner + '의 우세';
    }
    ds.lines.push(text);
    if (ds.lines.length > 12) ds.lines.shift();
    ev.text = text;
    ev.done = ds.over;
    ev.over = ds.over;
    ev.winner = ds.winner;
    ev.draw = !!ds.draw;
    /* ---------- 말풍선 — 너무 정신없지 않게 핵심 순간에만 바꾼다 ----------
       ① 회심의 일격을 낸 쪽이 한 마디 · ② 그냥 합은 홀·짝으로 번갈아 한쪽씩(2합에 한 번)
       ③ 게이지가 1/3 아래로 떨어지면 그 장수가 위기 한 마디 · ④ 결착이면 승자·패자 한 마디 */
    if (ds.over) {
      if (ds.draw) { duelSayBubble(ds, 'a', 'draw'); duelSayBubble(ds, 'd', 'draw'); }
      else {
        var aWin = ds.winner === ds.an;
        duelSayBubble(ds, aWin ? 'a' : 'd', 'win');
        duelSayBubble(ds, aWin ? 'd' : 'a', 'lose');
      }
    } else {
      if (critA && critD) { duelSayBubble(ds, 'a', 'hit'); duelSayBubble(ds, 'd', 'hit'); }
      else if (critA) { duelSayBubble(ds, 'a', 'hit'); if (ds.hpD / ds.maxD < 0.5) duelSayBubble(ds, 'd', 'hurt'); }
      else if (critD) { duelSayBubble(ds, 'd', 'hit'); if (ds.hpA / ds.maxA < 0.5) duelSayBubble(ds, 'a', 'hurt'); }
      else duelSayBubble(ds, i % 2 === 0 ? 'a' : 'd', 'round');
      if (!ds.crisisA && ds.hpA / ds.maxA < 0.34) { ds.crisisA = true; duelSayBubble(ds, 'a', 'hurt'); }
      if (!ds.crisisD && ds.hpD / ds.maxD < 0.34) { ds.crisisD = true; duelSayBubble(ds, 'd', 'hurt'); }
    }
    ev.sayA = ds.say.a.t; ev.sayD = ds.say.d.t;
    return ev;
  }

  /* 결투를 끝내고 전투에 반영한다 — 여러 번 불려도 한 번만 적용된다 */
  function duelResolve(b, ds) {
    if (!ds) return null;
    if (ds.finished) return ds.result;
    ds.finished = true;
    if (b && b.duelLive === ds) b.duelLive = null;
    var u = ds.a, t = ds.d;
    var res = {
      ok: true, rounds: ds.round, win: false, draw: !!ds.draw,
      lines: ds.lines.slice(), winner: ds.winner, loser: ds.loser,
      hpA: ds.hpA, hpD: ds.hpD, maxA: ds.maxA, maxD: ds.maxD
    };
    if (ds.draw) {
      u.morale = clamp(u.morale - 8, 0, 120);
      t.morale = clamp(t.morale - 8, 0, 120);
      log(b, '🤺 일기토 ' + ds.round + '합 — ' + ds.an + ' vs ' + ds.dn + ' 승부를 가리지 못했다.');
      b.duel = { a: ds.an, b: ds.dn, winner: '무승부', loser: null, rounds: ds.round, draw: true };
    } else {
      var win = ds.winner === ds.an;
      var winner = win ? u : t, loser = win ? t : u;
      res.win = win;
      res.loser = loser.name;
      loser.morale = clamp(loser.morale - 28, 0, 120);
      loser.troops = Math.max(0, loser.troops - Math.round(loser.troops * 0.05));
      /* 87차 — 일기토에서 군주가 패하면 그 충격으로 군주 부대가 곧장 무너진다 (기존 규칙 유지) */
      if (isRulerUnit(b, loser)) loser._duelLost = true;
      winner.troops = Math.max(0, winner.troops - Math.round(winner.troops * 0.02));
      log(b, '🏆 일기토 ' + ds.round + '합 — ' + ds.winner + ' 승리! ' + loser.name + ' 부대 사기 -28');
      /* 승자의 한 마디를 전투 기록에 남긴다 (자동전투·AI 일기토도 대사가 보이게) */
      duelSayInit(ds, b);
      var q = duelSpeak(ds, win ? 'a' : 'd', 'win');
      if (q) log(b, '💬 ' + winner.name + ' — ' + q);
      b.duel = { a: ds.an, b: ds.dn, winner: ds.winner, loser: loser.name, rounds: ds.round, quote: q || '' };
    }
    ds.result = res;
    checkRout(b);
    checkOver(b);
    return res;
  }

  function duel(b, u, t) {
    var r = duelBegin(b, u, t);
    if (!r.ok) return r;
    var ds = r.duel, guard = 0;
    while (!ds.over && guard++ < DUEL_ROUNDS + 2) duelRound(b, ds);
    return duelResolve(b, ds);
  }

  /* ---------- 87차 — 군주 부대 보호 (자동전투 군주 무모한 돌진·사기 붕괴 방지) ----------
     · 군주 부대는 사기 타격을 절반만 받는다.
     · 군주 부대는 병력이 출전 시의 40% 초과면 사기가 바닥나도 궤주하지 않고 버틴다. */
  var RULER_MORALE_TAKEN = 0.5;
  var RULER_HOLD_RATIO = 0.4;
  function isRulerUnit(b, u) {
    return !!(b && b.rulers && u && u.officer && !u.reinforce && u.side && b.rulers[u.side] === u.officer);
  }
  function moraleLoss(b, t, amount) {
    var d = Math.max(1, Math.round(amount));
    if (isRulerUnit(b, t)) d = Math.max(1, Math.round(d * RULER_MORALE_TAKEN));
    return d;
  }
  /* AI의 표적 우선순위 — 병력이 적은 적부터, 군주 부대는 뒤로 미룬다 */
  function aiTargetRank(b, v) {
    var s = v.troops || 0;
    if (isRulerUnit(b, v)) s *= 3;
    if (isRanged(v)) s *= 1.15;
    return s;
  }
  /* 군주 부대의 안전한 이동 목표 — 공격군은 아군 뒤에 머물며 적과 거리를 두고, 수비군은 성 안에 남는다 */
  function rulerSafeDest(b, u) {
    var allies = b.units.filter(function (v) { return v.alive && v.side === u.side && v !== u; });
    var foes = b.units.filter(function (v) { return v.alive && v.side !== u.side; });
    if (!foes.length) return null;
    var reach = reachable(b, u);
    if (!reach.length) return null;
    function dEnemy(p) { var m = 99; for (var i = 0; i < foes.length; i++) { var d = dist(p.x, p.y, foes[i].x, foes[i].y); if (d < m) m = d; } return m; }
    function dAlly(p) { var m = 99; for (var i = 0; i < allies.length; i++) { var d = dist(p.x, p.y, allies[i].x, allies[i].y); if (d < m) m = d; } return m; }
    var curE = dEnemy({ x: u.x, y: u.y });
    if (u.side === 'def') {
      /* 수비 군주 — 성 안(0·1행)에 남는다. 적이 가까이 오지 않았으면 자리를 지킨다 */
      var inside = reach.filter(function (p) { return p.y <= WALL_Y - 1; });
      if (!inside.length) return null;
      if (u.y <= WALL_Y - 1 && curE >= 3) return null;
      inside.sort(function (a, c) { return (dEnemy(c) - dEnemy(a)) || (dAlly(a) - dAlly(c)) || (a.y - c.y); });
      var bi = inside[0];
      if (bi.x === u.x && bi.y === u.y) return null;
      return bi;
    }
    /* 공격 군주 — 아군 본대 한 칸 뒤에 머물며, 가능하면 적과 3칸 이상 떨어진 자리를 고른다 */
    var ax = 0, ay = 0;
    if (allies.length) {
      allies.forEach(function (v) { ax += v.x; ay += v.y; });
      ax = Math.round(ax / allies.length); ay = Math.round(ay / allies.length);
    }
    var anchor = allies.length ? { x: clamp(ax, 0, W - 1), y: Math.min(H - 1, ay + 1) } : { x: 4, y: H - 2 };
    var far = reach.filter(function (p) { return dEnemy(p) >= 3; });
    var pool = far.length ? far : reach;
    pool.sort(function (a, c) {
      if (far.length) {
        var da = dist(a.x, a.y, anchor.x, anchor.y), dc = dist(c.x, c.y, anchor.x, anchor.y);
        return da - dc || dEnemy(c) - dEnemy(a) || c.y - a.y;
      }
      return (dEnemy(c) - dEnemy(a)) || (dist(a.x, a.y, anchor.x, anchor.y) - dist(c.x, c.y, anchor.x, anchor.y));
    });
    var bp = pool[0];
    if (bp.x === u.x && bp.y === u.y) return null;
    return bp;
  }

  /* ---------- 사기/전멸 처리 ---------- */
  function checkRout(b) {
    b.units.forEach(function (u) {
      if (!u.alive) return;
      if (u.troops <= 0) { u.alive = false; log(b, '☠ ' + u.name + ' 부대 전멸'); }
      else if (u.morale <= Math.max(0, 8 - 2 * (u.retreat || 0))) {
        /* 적토마·적로 — 사기가 바닥나도 주인이 버티게 해 준다 (퇴각 보정) */
        /* 87차 — 군주 부대는 다른 아군 부대가 남아 있고 병력이 넉넉하면 사기가 바닥나도 버틴다.
           (도주는 군주 부대만 외로이 남았을 때, 또는 병력이 출전 시의 40% 이하로 줄었을 때만 — 전쟁이 2턴 만에 끝나지 않는다) */
        var allyStanding = false;
        if (isRulerUnit(b, u)) {
          for (var ai = 0; ai < b.units.length; ai++) {
            var av = b.units[ai];
            if (av !== u && av.alive && av.side === u.side) { allyStanding = true; break; }
          }
        }
        if (isRulerUnit(b, u) && !u._duelLost && allyStanding && (u.startTroops ? (u.troops / u.startTroops) : 1) > RULER_HOLD_RATIO) {
          u.morale = 12;
          if (!u._rulerHeld) { u._rulerHeld = true; log(b, '⚔ ' + u.name + ' 부대가 크게 흔들렸으나 군주 곁을 지켜 버텼다. (사기 12)'); }
        } else {
          u.alive = false; log(b, '🏳 ' + u.name + ' 부대가 사기를 잃고 궤주했다.');
        }
      }
    });
    checkRulerFate(b);
  }

  /* ---------- 군주를 잃은 전쟁 ----------
     적 군주가 사로잡히거나(부대 전멸) 성을 버리고 달아나면(궤주),
     성 안에 다른 부대·병량고가 남아 있어도 그 전쟁은 즉시 끝난다.
     아군 군주가 출진해 잃은 경우도 같은 규칙으로 처리한다. */
  function checkRulerFate(b) {
    if (!b || b.rulerFate || !b.rulers) return null;
    var sides = ['atk', 'def'];
    for (var i = 0; i < sides.length; i++) {
      var s = sides[i], rn = b.rulers[s];
      if (!rn) continue;
      var ru = null;
      for (var k = 0; k < b.units.length; k++) {
        /* 원군 부대는 이 전쟁의 군주가 아니다 — 원군 장수가 군주여도 전쟁을 끝내지 않는다 */
        if (b.units[k].officer === rn && !b.units[k].reinforce) { ru = b.units[k]; break; }
      }
      if (!ru || ru.alive) continue;
      var kind = ru.troops <= 0 ? 'captured' : 'fled';
      b.rulerFate = { side: s, officer: rn, name: rn, kind: kind };
      var mine = b.playerSide && b.playerSide !== 'none' && s === b.playerSide;
      var who = (b.hotseat && b.hotseat.on) ? ((s === 'atk' ? '공격측 ' + b.hotseat.atkP + 'P · ' + b.hotseat.atkName : '수비측 ' + b.hotseat.defP + 'P · ' + b.hotseat.defName) + ' 군주')
        : ((!b.playerSide || b.playerSide === 'none') ? '군주' : ((mine ? '아군' : '적') + ' 군주'));
      log(b, '⚑ ' + who + ' ' + rn + (kind === 'captured' ? ' — 사로잡혔다!' : ' — 성을 버리고 달아났다!'));
      log(b, '⚑ 군주를 잃은 전쟁은 더 싸울 수 없다 — 전투 종료');
      return b.rulerFate;
    }
    return null;
  }

  function troopsLeft(b, side) {
    var t = 0;
    b.units.forEach(function (u) { if (u.side === side && u.alive && typeof u.troops === 'number' && isFinite(u.troops)) t += u.troops; });
    return t;
  }
  function aliveUnits(b, side) {
    var n = 0;
    b.units.forEach(function (u) { if (u.side === side && u.alive) n++; });
    return n;
  }
  /* 무너진 까닭 — 병력이 다한 전멸인지, 사기를 잃고 궤주(퇴각)했는지 */
  function defeatCause(b, side, fallback) {
    var fled = 0;
    b.units.forEach(function (u) {
      if (u.side !== side || u.alive) return;
      if ((u.troops || 0) > 0) fled++;
    });
    if (fled) return '퇴각';
    return fallback || '전멸';
  }
  function moraleAvg(b, side) {
    var s = 0, n = 0;
    b.units.forEach(function (u) { if (u.side === side && u.alive) { s += u.morale; n++; } });
    return n ? s / n : 0;
  }

  function checkOver(b) {
    if (b.over) return true;
    /* 살아있는 부대가 하나도 없으면 병력 합과 상관없이 그 진영은 무너진 것이다.
       부대가 힘을 다하는 길은 전멸·퇴각(사기)·이탈(반란)·성 밖 도주까지 여러 가지라
       부대 수를 먼저 보고, 병력 합도 함께 본다. 여기서 놓치면 전쟁 화면이 끝나지 않는다. */
    var atkN = aliveUnits(b, 'atk'), defN = aliveUnits(b, 'def');
    var atkAlive = troopsLeft(b, 'atk'), defAlive = troopsLeft(b, 'def');
    if (!atkN || !(atkAlive > 0)) { finish(b, false, '공격군 ' + defeatCause(b, 'atk')); return true; }
    if (!defN || !(defAlive > 0)) { finish(b, true, '수비군 ' + defeatCause(b, 'def')); return true; }
    /* 군주를 잡았거나 잃었으면 남은 부대와 상관없이 전쟁이 끝난다 */
    if (b.rulerFate) {
      var rf = b.rulerFate;
      var atkWins = rf.side === 'def';
      finish(b, atkWins, '군주 ' + (rf.kind === 'captured' ? '포획' : '도주') + ' — 전쟁 종료');
      return true;
    }
    if (b.supplyTaken && moraleAvg(b, 'def') < 40) { finish(b, true, '병량고 점령'); return true; }
    return false;
  }

  /* 전투가 끝나야 할 판인지 한 번에 확인한다 — 행동·턴 넘김·복구 뒤마다 부른다 */
  function ensureEnd(b) {
    if (!b) return false;
    if (b.over) return true;
    checkRout(b);
    checkOver(b);
    return !!b.over;
  }

  function finish(b, atkWins, reason) {
    if (b.over) return b.result;
    b.over = true;
    b.result = {
      ended: true,
      winner: atkWins ? 'A' : 'D',
      attackerWins: atkWins,
      reason: reason,
      atkLoss: Math.max(0, b.startAtkTroops - troopsLeft(b, 'atk')),
      defLoss: Math.max(0, b.startDefTroops - troopsLeft(b, 'def')),
      atkRemain: troopsLeft(b, 'atk'),
      defRemain: troopsLeft(b, 'def')
    };
    log(b, (atkWins ? '★★ 공격군 승리' : '★★ 수비군 승리') + ' — ' + reason);
    return b.result;
  }

  /* 퇴각 — 어느 진영이든 부를 수 있고, 수비군이 퇴각하면 공격군의 승리다 */
  function retreat(b, side) {
    if (!b || b.over) return { ok: false, msg: '이미 전투가 끝났다.' };
    var who = (side === 'atk' || side === 'def') ? side
      : (b.playerSide === 'def' ? 'def' : 'atk');
    var atkWins = who === 'def';
    finish(b, atkWins, (who === 'atk' ? '공격군' : '수비군') + ' 퇴각');
    log(b, '🏳 ' + (who === 'atk' ? '공격군이' : '수비군이') + ' 퇴각했다.');
    return { ok: true, side: who, win: atkWins };
  }

  /* ---------- 턴 넘김 / AI ---------- */
  /* ---------- 한 턴이 지날 때의 불 · 날씨 ----------
     ① 불타는 칸의 부대가 화상을 입고 ② 바람 쪽 옆 칸으로 불이 번지고
     ③ 한 턴씩 타다 꺼지고(비 오면 1턴) ④ 날씨·풍향이 바뀔 수 있다.
     + 51차 — ⑤ 군량 소모 (합마디 소량 · 10합마다 한 달분) */
  var FOOD_PER_TURN_MIN = 0;

  /* 그 진영이 군량을 다 쓴 상태인가 */
  function isStarving(b, side) {
    var s = supplyOf(b);
    if (!s.carried) return false;
    return foodOf(b, side) <= 0;
  }

  /* 아사 — 군량이 바닥난 진영은 매 턴 사기가 꾸지고 병사가 빠져나간다 */
  function starvation(b, side) {
    var gone = 0, moraleDown = 0;
    b.units.forEach(function (u) {
      if (u.side !== side || !u.alive) return;
      u.morale = clamp(u.morale - STARVE_MORALE, 0, 120);
      moraleDown = STARVE_MORALE;
      var lost = Math.round(u.troops * STARVE_DESERT);
      u.troops = Math.max(0, u.troops - lost);
      gone += lost;
    });
    if (!moraleDown) return 0;
    b.starve = { side: side, turn: b.turn, lost: gone };
    log(b, '🍚 아사 — ' + sideName(side) + ' 군량이 바닥났다! 사기 -' + STARVE_MORALE +
      ' · 병력 ' + num(gone) + '명 이탈 (남은 군량 0)');
    return gone;
  }

  /* 한 턴분 군량을 먹인다 — 합마다 소량, 10합(1개월)마다 한 달분을 정산한다 */
  function consumeSupply(b) {
    var s = supplyOf(b);
    if (!s.carried) return { atk: 0, def: 0, month: false };
    var month = (b.turn % MONTH_TURNS) === 0;
    var out = { atk: 0, def: 0, month: month };
    ['atk', 'def'].forEach(function (side) {
      var alive = troopsLeft(b, side);
      if (!alive) return;
      var eat = Math.round(alive * FOOD_TURN_K) + Math.max(FOOD_PER_TURN_MIN, 0);
      if (month) eat += Math.round(alive * FOOD_MONTH_K);
      if (eat <= 0) return;
      var left = foodOf(b, side);
      var used = Math.min(left, eat);
      if (side === 'atk') s.atkFood = Math.max(0, s.atkFood - used);
      else s.defFoodUsed = (s.defFoodUsed || 0) + used;
      out[side] = used;
      if (used < eat) { starvation(b, side); return; }
      if (month) {
        log(b, '🍚 ' + sideName(side) + ' 한 달 군량 ' + num(used) + ' 소모 — 남은 군량 ' + num(foodOf(b, side)));
      }
    });
    return out;
  }

  function advanceTurn(b) {
    var i, x, y, c, u;
    /* ① 불타는 칸에 선 부대는 화상을 입는다 (한 턴의 불길) */
    for (i = 0; i < b.grid.length; i++) {
      c = b.grid[i];
      if (!(c.fire > 0)) continue;
      x = i % W; y = Math.floor(i / W);
      u = unitAt(b, x, y);
      if (!u || !u.alive) continue;
      var dmg = Math.round(u.troops * (0.05 + Math.random() * 0.05));
      u.troops = Math.max(0, u.troops - dmg);
      u.morale = clamp(u.morale - ri(6, 12), 0, 120);
      log(b, '🔥 ' + u.name + ' 부대가 불길에 휩싸였다 — ' + dmg + '명 소사');
    }
    /* ② 한 턴씩 타고 꺼진다 — 맑은 날 3턴, 비 오는 날 1턴 만에 진화 */
    var out = 0;
    b.grid.forEach(function (cc) { if (cc.fire > 0) { cc.fire--; if (cc.fire === 0) out++; } });
    if (isRaining(b) && out) log(b, '🌧 빗줄기에 불길이 꺼졌다.');
    /* ③ 바람을 타고 옆 칸으로 번진다 (비가 오면 번지지 않는다) — 육각 6방향 바람 */
    if (!isRaining(b)) {
      var wind = b.weather.wind || '동';
      var src = [];
      for (i = 0; i < b.grid.length; i++) if (b.grid[i].fire > 0) src.push(i);
      var spread = 0;
      src.forEach(function (ix) {
        var sx = ix % W, sy = Math.floor(ix / W);
        var stp = windStep(sx, sy, wind);
        var nx = stp.x, ny = stp.y;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
        var nc = b.grid[idx(nx, ny)];
        if (!nc || nc.fire > 0 || !burnable(nc.t)) return;
        nc.fire = FIRE_SUN;
        spread++;
      });
      if (spread) log(b, '🔥 바람 ' + wind + '풍 — 불길이 옆 ' + spread + '칸으로 번졌다!');
    }
    /* ④ 날씨와 풍향이 바뀔 수 있다 */
    if (b.weather) {
      if (roll(WX_CHANGE)) {
        b.weather.kind = b.weather.kind === 'rain' ? 'sun' : 'rain';
        log(b, (WEATHER[b.weather.kind].icon) + ' 날씨가 바뀌었다 — ' + WEATHER[b.weather.kind].n);
      }
      if (roll(WIND_CHANGE)) {
        var nw = WIND_LIST[ri(0, WIND_LIST.length - 1)];
        if (nw !== b.weather.wind) {
          b.weather.wind = nw;
          log(b, '🌬 바람이 ' + nw + '풍으로 바뀌었다.');
        }
      }
    }
    /* ⑤ 군량 — 합마다 소량, 10합(1개월)마다 한 달분 */
    consumeSupply(b);
    /* ⑥ 67차 — 원군 도착 (요청한 지 2~3합이 지난 합의 시작) */
    arriveReinforcements(b);
    checkRout(b);
    checkOver(b);
  }

  function nextSide(b) {
    if (ensureEnd(b)) return;        // 이미 무너졌으면 진영을 넘기지 않는다
    /* 56차 — 진영을 넘길 때마다 AI 대기열을 비운다 (자동전투가 아군 쪽에서 다시 대기열을 잡게) */
    b._aiQueue = null; b._aiCur = null; b._aiPlan = null; b._aiIdx = 0;
    if (b.side === 'atk') { b.side = 'def'; }
    else {
      b.side = 'atk';
      b.turn++;
      advanceTurn(b);
      if (b.over) return;
    }
    /* 99차 — 사람 vs 사람 대전: 지금 차례인 진영을 사람 조작 쪽으로 맞춘다 */
    if (b.hotseat && b.hotseat.on && b.playerSide !== 'none') b.playerSide = b.side;
    b.units.forEach(function (u) {
      if (u.side !== b.side) return;
      /* 80차 — 등성 중인 부대: 자기 차례마다 등반 한 단계(2/3 → 3/3 도착). 등반 중에는 행동할 수 없다 */
      if (u.climb) {
        if (u.confused > 0) u.confused--;
        advanceClimb(b, u);
        u.moved = true; u.acted = true;
        return;
      }
      if (u.confused > 0) {
        /* 혼란 — 이번 턴은 진을 가누지 못해 아무 것도 하지 못한다 */
        u.moved = true; u.acted = true;
        u.confused--;
        log(b, '😵 ' + u.name + ' 부대는 혼란에 빠져 움직이지 못한다.' + (u.confused > 0 ? ' (남은 ' + u.confused + '턴)' : ' (이번 턴로 풀렸다)'));
      } else { u.moved = false; u.acted = false; }
    });
    if (b.turn > TURN_LIMIT) {
      var a = troopsLeft(b, 'atk'), d = troopsLeft(b, 'def');
      var gateBroken = false;
      for (var i = 0; i < b.grid.length; i++) {
        if (b.grid[i].t === 'g' && b.grid[i].gateHp <= 0) gateBroken = true;
      }
      var won = (b.supplyTaken || gateBroken) && a > d;
      finish(b, won, won ? '30턴 경과 — 성문 돌파·병력 우세' : '30턴 경과 — 공성 실패');
    }
  }

  function endPhase(b, st) {
    if (b.over) return { ok: true, over: true, events: [] };
    var events = [];
    nextSide(b);
    var guard = 0;
    while (!b.over && b.side !== b.playerSide && guard++ < 3) {
      events = events.concat(aiPhase(b, st));
      if (b.over) break;
      nextSide(b);
    }
    return { ok: true, events: events, over: b.over };
  }

  /* ---------- 진영 넘김 — UI가 한 걸음씩 부를 때 쓰는 판 ----------
     phaseBegin() : 내 진영을 끝내고 다음 진영으로 넘긴다
     phaseStep()  : AI 한 걸음(steps) — { kind:'step'|'act'|'next' , done }
     UI 는 step 마다 칸을 옮기고 75ms 쉬어 敵 이동을 눈으로 보여 준다.
     endPhase() 는 같은 일을 한 번에 끝낸다 (자동전투·AI 대 AI·테스트). */
  function phaseBegin(b, st) {
    if (b.over) return { ok: true, over: true };
    nextSide(b);
    if (!b.over && b.side !== b.playerSide) aiBegin(b, st);
    return { ok: true, over: b.over, side: b.side };
  }

  function phaseStep(b, st) {
    if (b.over) return { done: true, over: true };
    if (ensureEnd(b)) return { done: true, over: true };
    if (b.side === b.playerSide) return { done: true, over: false };
    var s = aiStep(b, st);
    if (s.kind !== 'done') return { done: false, kind: s.kind, unit: s.unit, msg: s.msg, act: s.act, x: s.x, y: s.y };
    // 이 진영 끝 → 다음 진영
    nextSide(b);
    if (b.over) return { done: true, over: true };
    if (b.side !== b.playerSide) { aiBegin(b, st); return { done: false, kind: 'next' }; }
    return { done: true, over: false };
  }

  function aiPhase(b, st) {
    var ev = [];
    aiBegin(b, st);
    var guard = 0;
    while (guard++ < 900) {
      var s = aiStep(b, st);
      if (s.kind === 'done') break;
      if (s.kind === 'act' && s.msg) ev.push(s.msg);
      if (b.over) break;
    }
    b._aiQueue = null; b._aiCur = null; b._aiPlan = null; b._aiIdx = 0;
    return ev;
  }

  /* ---------- AI 한 진영 — 계획(aiDecide)과 실행(aiCommit)을 나눈다 ----------
     나눠 두면 UI 가 이동 경로를 한 칸씩 애니메이션한 뒤에 실행할 수 있다. */
  function aiBegin(b, st) {
    b._aiQueue = b.units.filter(function (u) { return u.side === b.side && u.alive; }).map(function (u) { return u.id; });
    b._aiIdx = 0;
    b._aiCur = null;
    b._aiPlan = null;
  }

  function aiDecide(b, u, st, autoMode) {
    if (u.climb) return null;                  // 80차 — 등성 중에는 다른 행동을 하지 않는다
    var enemies = b.units.filter(function (v) { return v.alive && v.side !== u.side; });
    if (!enemies.length) return null;
    var rulerU = isRulerUnit(b, u);            /* 87차 — 군주 부대는 무모하게 돌격하지 않는다 */

    // 1) 사거리 내 적 → 공격 (궁병은 화계 우선)
    var inRange = enemies.filter(function (v) { return canAttack(b, u, v); });
    if (inRange.length) {
      var target = inRange.slice().sort(function (a, c) { return aiTargetRank(b, a) - aiTargetRank(b, c); })[0];
      if (isRanged(u) && u.intel >= 70 && cell(b, target.x, target.y).t === 'f' && roll(50)) {
        return { kind: 'fire', target: target };
      }
      /* 56차 — 플레이어 자동전투(autoMode)일 때만 맞닿은 적에게 돌격을 섞는다 (적 AI 는 그대로)
         87차 — 군주 부대는 돌격·일기토를 하지 않는다 */
      if (!rulerU && autoMode && canCharge(b, u, target) && roll(35)) {
        return { kind: 'charge', target: target };
      }
      if (!rulerU && u.force >= 85 && target.officer && dist(u.x, u.y, target.x, target.y) === 1 && roll(18)) {
        return { kind: 'duel', target: target };
      }
      return { kind: 'attack', target: target, ranged: dist(u.x, u.y, target.x, target.y) > 1 };
    }

    // 2) 성문 부수기 (공격군) — 육각 6방향으로 인접한 성문
    if (u.side === 'atk') {
      var gnb = neighbors(u.x, u.y);
      for (var i = 0; i < gnb.length; i++) {
        var c = cell(b, gnb[i].x, gnb[i].y);
        if (c && c.t === 'g' && c.gateHp > 0) return { kind: 'gate' };
      }
    }

    /* 87차 — 군주 부대 전용 이동: 아군 본대 뒤·성 안에 머물며 무리한 돌진을 피한다 */
    if (rulerU) {
      var rd = rulerSafeDest(b, u);
      if (!rd) return null;
      var rpath = pathTo(b, u, rd.x, rd.y) || [];
      if (!rpath.length) return null;
      return { kind: 'move', dest: rd, path: rpath };
    }

    // 3) 접근 이동
    var goal = null;
    if (u.side === 'atk') {
      var gateCells = [];
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
        var cc = cell(b, x, y);
        if (cc.t === 'g' && cc.gateHp > 0) gateCells.push({ x: x, y: y });
      }
      var nearest = enemies.slice().sort(function (a, c) { return dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, c.x, c.y); })[0];
      if (gateCells.length && (b.turn < 6 || !inRange.length)) {
        var gc = gateCells.sort(function (a, c) { return dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, c.x, c.y); })[0];
        /* 성문에 맞닿은 걸어갈 수 있는 육각 칸 중 가장 가까운 곳 — 성벽 칸은 제외 */
        var front = neighbors(gc.x, gc.y).filter(function (p) {
          var pc = cell(b, p.x, p.y);
          return pc && isWalk(pc.t) && !unitAt(b, p.x, p.y);
        });
        front.sort(function (a, c) { return dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, c.x, c.y); });
        goal = front.length ? front[0] : { x: gc.x, y: gc.y + 1 };
      } else {
        goal = nearest;
      }
    } else {
      var atkNearest = enemies.slice().sort(function (a, c) { return dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, c.x, c.y); })[0];
      goal = atkNearest;
      /* 성벽 위 수비 — 성 안에 선 수비군은 적이 다가오면 옆 성벽 칸으로 올라간다 */
      var spot = wallSpotFor(b, u);
      if (spot) goal = spot;
      // 수비 궁병은 성 안에 남는다 (성벽에 오를 곳이 없을 때)
      else if (isRanged(u) && u.x > 0 && u.y < WALL_Y) goal = null;
    }
    if (!goal) return null;

    var reach = reachable(b, u);
    if (!reach.length) return null;
    var best = null, bestD = dist(u.x, u.y, goal.x, goal.y);
    reach.forEach(function (p) {
      var d = dist(p.x, p.y, goal.x, goal.y);
      if (d < bestD) { bestD = d; best = p; }
    });
    if (!best) return null;
    return { kind: 'move', dest: { x: best.x, y: best.y }, path: pathTo(b, u, best.x, best.y) || [] };
  }

  /* 성벽에 오를 만한 옆 칸 — 수비군만 쓴다. 적이 4칸 안으로 다가왔을 때만 오른다 */
  function wallSpotFor(b, u) {
    if (!u || u.side !== 'def' || onWall(b, u) || u.climb) return null;
    if (u.y > WALL_Y || u.y < 0) return null;
    var near = false;
    b.units.forEach(function (v) {
      if (v.alive && v.side !== u.side && dist(u.x, u.y, v.x, v.y) <= 4) near = true;
    });
    if (!near) return null;
    var wnb = neighbors(u.x, u.y);
    for (var i = 0; i < wnb.length; i++) {
      var nx = wnb[i].x, ny = wnb[i].y;
      if (ny !== WALL_Y) continue;            // 성벽 줄만
      var wc = cell(b, nx, ny);
      if (!wc || wc.t !== 'w') continue;
      if (unitAt(b, nx, ny)) continue;
      return { x: nx, y: ny };
    }
    return null;
  }

  /* 계획을 실행한다. move 는 자리를 옮기고(이미 옮겨 뒀으면 마감만) 이동 후 사거리 안이면 친다. */
  function aiCommit(b, u, d, st) {
    if (!d) return null;
    if (d.kind === 'fire') { fireAttack(b, u, d.target.x, d.target.y); return '🔥 ' + u.name + '의 화계'; }
    if (d.kind === 'duel') { duel(b, u, d.target); return '🤺 ' + u.name + '의 일기토'; }
    if (d.kind === 'charge') { charge(b, u, d.target); return '💥 ' + u.name + '이(가) ' + d.target.name + '에게 돌격'; }
    if (d.kind === 'attack') {
      attack(b, u, d.target);
      return (d.ranged ? '🏹 ' : '⚔ ') + u.name + '이(가) ' + d.target.name + '을(를) 공격';
    }
    if (d.kind === 'gate') { attackGate(b, u); return '🔨 ' + u.name + '이(가) 성문을 공격'; }
    if (d.kind === 'move') {
      if (u.x !== d.dest.x || u.y !== d.dest.y) {
        var mv = moveUnit(b, u, d.dest.x, d.dest.y);
        if (!mv.ok) return null;
      } else {
        finishMove(b, u);
      }
      var after = b.units.filter(function (v) { return v.alive && v.side !== u.side && canAttack(b, u, v); });
      if (after.length) {
        var t2 = after.slice().sort(function (a, c) { return aiTargetRank(b, a) - aiTargetRank(b, c); })[0];
        attack(b, u, t2);
        return '⚔ ' + u.name + '이(가) 이동 후 ' + t2.name + '을(를) 공격';
      }
      return '→ ' + u.name + ' 이동';
    }
    return null;
  }

  /* 한 걸음 — { kind:'step', unit, x, y } | { kind:'act', unit, msg, act } | { kind:'done' }
     56차 — autoMode 를 주면 플레이어 자동전투용 전술(돌격 포함)을 쓴다 */
  function aiStep(b, st, autoMode) {
    if (b.over) return { kind: 'done', over: true };
    if (ensureEnd(b)) return { kind: 'done', over: true };
    if (!b._aiQueue) aiBegin(b, st);

    var cur = b._aiCur ? unitById(b, b._aiCur) : null;
    if (cur && cur._path && cur._path.length) {
      var s = stepMove(b, cur);
      return { kind: 'step', unit: cur, x: s.x, y: s.y, done: s.done };
    }

    if (!cur) {
      while (b._aiIdx < b._aiQueue.length) {
        var u = unitById(b, b._aiQueue[b._aiIdx++]);
        if (!u || !u.alive) continue;
        var d = aiDecide(b, u, st, autoMode);
        if (!d) continue;
        if (d.kind === 'move') {
          var mv = beginMove(b, u, d.dest.x, d.dest.y);
          if (!mv.ok || !mv.path.length) continue;
          b._aiCur = u.id; b._aiPlan = d;
          var s2 = stepMove(b, u);
          return { kind: 'step', unit: u, x: s2.x, y: s2.y, done: s2.done };
        }
        b._aiCur = u.id; b._aiPlan = d;
        return { kind: 'act', unit: u, msg: aiCommit(b, u, d, st), act: d.kind };
      }
      return { kind: 'done' };
    }

    // 이동은 끝났고 할 일이 남은 부대 — 이동 후 공격까지
    var plan = b._aiPlan;
    b._aiCur = null; b._aiPlan = null;
    return { kind: 'act', unit: cur, msg: aiCommit(b, cur, plan, st), act: plan ? plan.kind : null };
  }

  /* ---------- 56차 — 플레이어 자동전투 ----------
     전투 화면의 [⚡ 자동전투] 가 AUTO_STEP_MS 간격으로 autoStep() 을 불러
     아군 부대도 적 AI 와 같은 전술로 한 걸음씩(한 칸 이동 / 한 부대 행동) 싸우게 한다.
     autoStep 은 아군 차례일 때만 움직이고, 다 쳤으면 { kind:'done' } 을 돌려준다. */
  function autoBegin(b, st) {
    if (!b || b.over) return;
    /* 이미 행동한 부대는 건넌다 — 수동으로 치다가 자동전투로 돌아와도 겹치지 않는다 */
    b._aiQueue = b.units.filter(function (u) { return u.side === b.side && u.alive && !u.acted; }).map(function (u) { return u.id; });
    b._aiIdx = 0; b._aiCur = null; b._aiPlan = null;
  }
  function autoEnd(b) {
    if (!b) return;
    /* 걷다 만 경로가 있으면 마저 걷게 다듬어 수동 조작으로 깔끔히 돌아간다 */
    if (b._aiCur) {
      var u = unitById(b, b._aiCur);
      if (u && u._path && u._path.length) {
        var guard = 0;
        while (u._path && u._path.length && guard++ < 64) stepMove(b, u);
      }
    }
    b._aiQueue = null; b._aiCur = null; b._aiPlan = null; b._aiIdx = 0;
  }
  function autoStep(b, st) {
    if (!b || b.over) return { kind: 'done', over: true };
    if (ensureEnd(b)) return { kind: 'done', over: true };
    if (b.side !== b.playerSide) return { kind: 'done' };
    if (!b._aiQueue) autoBegin(b, st);
    var s = aiStep(b, st, true);
    if (s.kind === 'done') { b._aiQueue = null; b._aiCur = null; b._aiPlan = null; b._aiIdx = 0; }
    return s;
  }

  /* ============================================================
     67차 — 전장 전술 3종 (① 원군 · ④ 낙석/수계 · ⑥ 군량고 습격)
     ============================================================ */

  /* ---------- ⑥ 군량고 · 보급 진영 ----------
     · 수비군 군량고 's' (성 안 (9,0)) · 공격군 보급 진영 'q' (출발 후방 (0,H-1))
     · 적 군량고·보급 진영에 올라서거나(finishMove) 옆에서 [습격]하면 1회 불태운다:
       적 군량 60% 소실 + 적 전 부대 사기 -40. 습격당한 칸은 raided 로 남는다. */
  function depotOwnerOf(c) {
    if (!c) return null;
    if (c.t === 's') return 'def';
    if (c.t === 'q') return 'atk';
    return null;
  }
  function depotAt(b, owner) {
    for (var i = 0; i < b.grid.length; i++) {
      if (depotOwnerOf(b.grid[i]) === owner) return { x: i % W, y: Math.floor(i / W), c: b.grid[i] };
    }
    return null;
  }
  function raidDepot(b, u, x, y, opts) {
    opts = opts || {};
    if (!b || b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (!opts.auto && b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (!opts.auto && u.acted) return { ok: false, msg: '이미 행동했다.' };
    var c = cell(b, x, y);
    var owner = depotOwnerOf(c);
    if (!owner) return { ok: false, msg: '습격할 군량고나 보급 진영이 아니다.' };
    if (owner === u.side) return { ok: false, msg: '아군 보급 진영은 습격할 수 없다.' };
    if (c.raided) return { ok: false, msg: '이미 습격해 불탄 곳이다.' };
    if (dist(u.x, u.y, x, y) > 1) return { ok: false, msg: '군량고 옆에 붙어야 습격할 수 있다.' };
    u.acted = true;
    c.raided = true;
    var s = supplyOf(b);
    var before = foodOf(b, owner);
    var cut = Math.round(before * DEPOT_FOOD_CUT);
    if (owner === 'def') s.defFoodUsed = Math.min(s.defFood || 0, (s.defFoodUsed || 0) + cut);
    else s.atkFood = Math.max(0, (s.atkFood || 0) - cut);
    var left = foodOf(b, owner);
    var drop = DEPOT_MORALE_DROP;
    b.units.forEach(function (v) { if (v.side === owner && v.alive) v.morale = clamp(v.morale - drop, 0, 120); });
    if (owner === 'def') b.supplyTaken = true;
    var title = owner === 'def' ? '수비군 군량고' : '공격군 보급 진영';
    log(b, '🔥 군량고 습격! ' + u.name + '이(가) ' + title + '을(를) 불태웠다 — ' + sideName(owner) + ' 군량 ' +
      num(before) + ' → ' + num(left) + ' (-' + num(cut) + '), 전 부대 사기 -' + drop);
    b.raidSeq = (b.raidSeq || 0) + 1;
    b.lastRaid = { seq: b.raidSeq, victim: owner, by: u.name, x: x, y: y, before: before, cut: cut, left: left, moraleDrop: drop };
    b.noticeSeq = (b.noticeSeq || 0) + 1;
    b.lastNotice = { seq: b.noticeSeq, kind: 'raid',
      text: '🔥 ' + u.name + ' — ' + title + ' 습격! ' + sideName(owner) + ' 군량 -' + num(cut) + ' · 사기 -' + drop };
    checkRout(b);
    checkOver(b);
    return { ok: true, owner: owner, victim: owner, target: title, x: x, y: y,
      foodBefore: before, foodCut: cut, foodLeft: left, moraleDrop: drop };
  }

  /* ---------- ④ 전장 특수 계략 — 낙석 · 수계 ----------
     지력 기반 성공률(시전자 지력 − 대상 지력) · 모략 특기 · 보물 계략 보정(strat) */
  function isHighGround(t) { return t === 'h' || t === 'w'; }
  function rockfallEligible(b, x, y) {
    var c = cell(b, x, y);
    if (!c) return false;
    if (isHighGround(c.t)) return true;
    var nb = neighbors(x, y);
    for (var i = 0; i < nb.length; i++) {
      var nc = cell(b, nb[i].x, nb[i].y);
      if (nc && isHighGround(nc.t)) return true;
    }
    return false;
  }
  function rockfallChance(b, u, t) {
    if (!u || !t) return 0;
    var ch = 32 + Math.round(((u.intel || 0) - (t.intel || 60)) * 0.8) + (u.trait === '모략' ? 16 : 0) + (u.strat || 0);
    if (t.trait === '통솔') ch -= 8;
    return clamp(Math.round(ch), 10, 95);
  }
  function rockfall(b, u, x, y) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    var t = unitAt(b, x, y);
    if (!t || !t.alive) return { ok: false, msg: '낙석을 떨어뜨릴 적 부대를 탭하라.' };
    if (t.side === u.side) return { ok: false, msg: '아군에게는 낙석을 떨어뜨리지 않는다.' };
    if (dist(u.x, u.y, x, y) > STRAT_RANGE) return { ok: false, msg: '너무 멀다 (' + STRAT_RANGE + '칸 이내).' };
    if (!rockfallEligible(b, x, y)) {
      return { ok: false, msg: '낙석은 구릉·성벽 등 고지대 위나 그 옆의 적에게만 떨어진다.' };
    }
    var ch = rockfallChance(b, u, t);
    u.acted = true;
    if (!roll(ch)) {
      log(b, '🪨 ' + u.name + '의 낙석이 빗나갔다 — ' + t.name + ' 부대가 굴러오는 돌을 피했다. (성공률 ' + ch + '%)');
      return { ok: true, success: false, chance: ch, target: t.name };
    }
    var dmg = Math.round(t.troops * (ROCK_DMG_MIN + Math.random() * ROCK_DMG_RANGE));
    var mdmg = ri(12, 22);
    t.troops = Math.max(0, t.troops - dmg);
    t.morale = clamp(t.morale - mdmg, 0, 120);
    noteDealt(u, dmg); noteTaken(t, dmg);
    var turns = 0;
    if (t.troops > 0 && roll(ROCK_CONFUSE_P)) {
      turns = ri(1, 2);
      t.confused = Math.max(t.confused || 0, turns);
    }
    log(b, '🪨 낙석! ' + u.name + '이(가) 굴린 바위가 ' + t.name + ' 부대를 덮쳤다 — ' + num(dmg) + '명 사상, 사기 -' + mdmg +
      (turns ? ' · 혼란 ' + turns + '턴' : '') + ' (성공률 ' + ch + '%)');
    b.stratSeq = (b.stratSeq || 0) + 1;
    b.lastStrat = { kind: 'rockfall', officer: t.name, x: t.x, y: t.y, seq: b.stratSeq, chance: ch, dmg: dmg, turns: turns, morale: mdmg };
    b.noticeSeq = (b.noticeSeq || 0) + 1;
    b.lastNotice = { seq: b.noticeSeq, kind: 'strat',
      text: '🪨 낙석! ' + t.name + ' 부대 — ' + num(dmg) + '명 사상' + (turns ? ' · 혼란 ' + turns + '턴' : '') };
    checkRout(b);
    checkOver(b);
    return { ok: true, success: true, chance: ch, dmg: dmg, morale: mdmg, confused: turns, target: t.name, x: t.x, y: t.y };
  }

  function isWaterTerrain(t) { return t === 'r' || t === 'm'; }
  function waterEligible(b, x, y) {
    if (!b) return false;
    if (isRaining(b)) return true;
    if (b.cityKind === '수상') return true;
    var c = cell(b, x, y);
    if (!c) return false;
    if (isWaterTerrain(c.t)) return true;
    var nb = neighbors(x, y);
    for (var i = 0; i < nb.length; i++) {
      var nc = cell(b, nb[i].x, nb[i].y);
      if (nc && isWaterTerrain(nc.t)) return true;
    }
    return false;
  }
  function waterChance(b, u, t) {
    if (!u || !t) return 0;
    var ch = 30 + Math.round(((u.intel || 0) - (t.intel || 60)) * 0.8) + (u.trait === '모략' ? 16 : 0) + (u.strat || 0);
    if (isRaining(b)) ch += 12;
    if (t.trait === '통솔') ch -= 8;
    /* 84차 — 수전: 배를 탄 적은 물길에 휩쓸리기 쉽다(성공률 +10) */
    if (onShip(b, t)) ch += 10;
    return clamp(Math.round(ch), 10, 95);
  }
  function waterAttack(b, u, x, y) {
    if (b.over) return { ok: false, msg: '전투가 끝났다.' };
    if (!u || !u.alive) return { ok: false, msg: '이 부대는 이미 궤주했다.' };
    if (b.side !== u.side) return { ok: false, msg: '우리 차례가 아니다.' };
    if (u.acted) return { ok: false, msg: '이미 행동했다.' };
    var t = unitAt(b, x, y);
    if (!t || !t.alive) return { ok: false, msg: '수계로 휩쓸 적 부대를 탭하라.' };
    if (t.side === u.side) return { ok: false, msg: '아군에게는 수계를 쓰지 않는다.' };
    if (dist(u.x, u.y, x, y) > STRAT_RANGE) return { ok: false, msg: '너무 멀다 (' + STRAT_RANGE + '칸 이내).' };
    if (!waterEligible(b, x, y)) {
      return { ok: false, msg: '수계는 강·늪 옆이거나, 비가 오거나, 수상 성 전장일 때만 통한다.' };
    }
    var ch = waterChance(b, u, t);
    u.acted = true;
    if (!roll(ch)) {
      log(b, '💧 ' + u.name + '의 수계가 막혔다 — ' + t.name + ' 부대가 물길을 피했다. (성공률 ' + ch + '%)');
      return { ok: true, success: false, chance: ch, target: t.name };
    }
    var shipW = onShip(b, t);
    var dmg = Math.round(t.troops * (WATER_DMG_MIN + Math.random() * WATER_DMG_RANGE) * (shipW ? SHIP_WATER_BONUS : 1));
    var mdmg = ri(14, 24);
    t.troops = Math.max(0, t.troops - dmg);
    t.morale = clamp(t.morale - mdmg, 0, 120);
    noteDealt(u, dmg); noteTaken(t, dmg);
    var tc = cell(b, t.x, t.y);
    var ext = 0;
    if (tc && tc.fire > 0) { ext = tc.fire; tc.fire = 0; }
    log(b, '💧 수계! ' + u.name + '이(가) 물길을 터뜨려 ' + t.name + ' 부대를 휩쓸었다 — ' + num(dmg) + '명 사상, 사기 -' + mdmg +
      (shipW ? ' · 전선이 물살에 휩쓸렸다' : '') + (ext ? ' · 불길이 꺼졌다' : '') + ' (성공률 ' + ch + '%)');
    b.stratSeq = (b.stratSeq || 0) + 1;
    b.lastStrat = { kind: 'water', officer: t.name, x: t.x, y: t.y, seq: b.stratSeq, chance: ch, dmg: dmg, turns: 0, morale: mdmg, extinguished: ext };
    b.noticeSeq = (b.noticeSeq || 0) + 1;
    b.lastNotice = { seq: b.noticeSeq, kind: 'strat',
      text: '💧 수계! ' + t.name + ' 부대 — ' + num(dmg) + '명 사상' + (ext ? ' · 불길 진화' : '') };
    checkRout(b);
    checkOver(b);
    return { ok: true, success: true, chance: ch, dmg: dmg, morale: mdmg, extinguished: ext, target: t.name, x: t.x, y: t.y };
  }

  /* ---------- ① 원군 (지원군) ----------
     플레이어가 전투 중 1회, 전장 성과 인접한 아군 성이나 동맹 성에 원군을 요청한다.
     출진 가능한 장수(병력 보유) 1~2명이 2~3합 뒤 전장 외곽(공격군은 아랫줄, 수비군은 윗줄)에 합류한다.
     원군 부대는 u.reinforce 로 표시하고, 전투 뒤 제 성으로 복귀한다(본대 정산과 분리). */
  function reinforceCandidates(st, b, side) {
    var out = [];
    if (!st || !st.cities || !b || !b.to) return out;
    var myFid = side === 'def' ? b.defender : b.attacker;
    if (!myFid || !SG3Engine.isAdj) return out;
    var skip = {};
    skip[b.to] = 1;                       // 지금 싸우는 성
    if (side === 'atk' && b.from) skip[b.from] = 1; // 이미 주력이 출진한 성 — 중복 출진 방지
    var inBattle = {};
    (b.units || []).forEach(function (u) { if (u.officer) inBattle[u.officer] = 1; });
    Object.keys(st.cities).forEach(function (cn) {
      if (skip[cn]) return;
      var c = st.cities[cn];
      if (!c || !c.owner) return;
      var own = c.owner === myFid;
      var ally = !own && SG3Engine.isAlly && SG3Engine.isAlly(st, myFid, c.owner);
      if (!own && !ally) return;
      if (!SG3Engine.isAdj(cn, b.to)) return;
      var offs = SG3Engine.officersOf(st, cn).filter(function (o) {
        return o.faction === c.owner && !inBattle[o.name] && (o.troops || 0) > 0;
      }).sort(function (a, c2) { return (c2.troops || 0) - (a.troops || 0); }).slice(0, REINF_MAX_UNITS);
      if (!offs.length) return;
      var sum = 0;
      offs.forEach(function (o) { sum += Math.round(o.troops || 0); });
      out.push({ city: cn, owner: c.owner, ally: ally, officers: offs.map(function (o) { return o.name; }), troops: sum });
    });
    out.sort(function (a, c3) { return c3.troops - a.troops; });
    return out;
  }
  function requestReinforce(b, st, pick, sideOverride) {
    if (!b || b.over) return { ok: false, msg: '전투가 끝났다.' };
    /* 79차 — 전투 전(출진·방어 경보)에 미리 원군을 부를 때는 지휘 진영을 직접 넘긴다.
       (자동전투는 양쪽 다 AI(playerSide 'none')로 돌기 때문에 playerSide 로는 진영을 알 수 없다) */
    var side = (sideOverride === 'atk' || sideOverride === 'def') ? sideOverride
      : (b.playerSide === 'atk' || b.playerSide === 'def') ? b.playerSide : null;
    if (!side) return { ok: false, msg: '지휘할 진영이 없다.' };
    if (b.reinforce && b.reinforce.used) return { ok: false, msg: '이 전투에서는 이미 원군을 요청했다.' };
    var cands = reinforceCandidates(st, b, side);
    if (!cands.length) return { ok: false, msg: '원군을 청할 인접 아군·동맹 성이 없다 (출진할 장수와 병력 필요).' };
    var pickCity = null;
    if (typeof pick === 'string') pickCity = pick;
    else if (pick && pick.city) pickCity = pick.city;
    var pickIdx = 0;
    if (pickCity) {
      pickIdx = -1;
      for (var ci = 0; ci < cands.length; ci++) if (cands[ci].city === pickCity) { pickIdx = ci; break; }
      if (pickIdx < 0) return { ok: false, msg: pickCity + '에서는 원군을 보낼 수 없다 (인접·출진 가능 장수 확인).' };
    }
    var cand = cands[pickIdx];
    var pick = cand;
    var src = st.cities[pick.city];
    var built = [];
    pick.officers.forEach(function (n, i) {
      var o = SG3Engine.officerObj(st, n);
      if (!o) return;
      var t = Math.round(SG3Engine.troopsOf(st, n));
      if (t <= 0) return;
      var bu = buildUnit(o, side, (side === 'atk' ? 'RA' : 'RD') + i, t, src, 0, 0, 100);
      bu.unit.reinforce = true;
      bu.unit.homeCity = pick.city;
      bu.unit.homeFid = pick.owner;
      bu.unit.allyReinforce = !!pick.ally;
      built.push(bu.unit);
      if (bu.reserve) b.reserves.push(bu.reserve);
    });
    if (!built.length) return { ok: false, msg: '원군으로 보낼 장수가 없다.' };
    var delay = ri(REINF_MIN_DELAY, REINF_MAX_DELAY);
    var arriveTurn = b.turn + delay;
    if (!b.reinforce) b.reinforce = { used: false, pending: null, queue: [], arrived: false };
    b.reinforce.used = true;
    b.reinforce.pending = {
      side: side, from: pick.city, fid: pick.owner, ally: !!pick.ally,
      names: built.map(function (u) { return u.officer; }), arriveTurn: arriveTurn, delay: delay
    };
    b.reinforce.queue = built;
    log(b, '📣 원군 요청 — ' + pick.city + (pick.ally ? ' (동맹군)' : '') + '의 ' + b.reinforce.pending.names.join('·') +
      ' 부대가 달려온다. ' + delay + '합 뒤 도착 예정.');
    b.noticeSeq = (b.noticeSeq || 0) + 1;
    b.lastNotice = { seq: b.noticeSeq, kind: 'reinforce',
      text: '📣 원군 요청 — ' + pick.city + (pick.ally ? '(동맹)' : '') + ' ' + b.reinforce.pending.names.join('·') + ' · ' + delay + '합 뒤 도착' };
    return { ok: true, from: pick.city, ally: !!pick.ally, owner: pick.owner, side: side,
      names: b.reinforce.pending.names, arriveTurn: arriveTurn, delay: delay };
  }
  function outerSpots(b, side, n) {
    var out = [];
    var rows = side === 'atk' ? [H - 1, H - 2] : [0, 1];
    var r, x, y, c;
    for (r = 0; r < rows.length && out.length < n; r++) {
      y = rows[r];
      for (x = 0; x < W && out.length < n; x++) {
        c = cell(b, x, y);
        if (!c || !isWalk(c.t)) continue;
        if (c.t === 's' || c.t === 'q') continue;     // 군량고·보급 진영 칸은 피한다
        if (unitAt(b, x, y)) continue;
        out.push({ x: x, y: y });
      }
    }
    if (out.length < n) {
      for (y = WALL_Y + 1; y < H && out.length < n; y++) {
        for (x = 0; x < W && out.length < n; x++) {
          c = cell(b, x, y);
          if (!c || c.t !== 'p' || unitAt(b, x, y)) continue;
          out.push({ x: x, y: y });
        }
      }
    }
    return out;
  }
  function arriveReinforcements(b) {
    var r = b && b.reinforce;
    if (!r || !r.pending || !r.queue || !r.queue.length) return 0;
    if (b.turn < r.pending.arriveTurn) return 0;
    var side = r.pending.side;
    var from = r.pending.from;
    var ally = r.pending.ally;
    var spots = outerSpots(b, side, r.queue.length);
    var arrived = [];
    r.queue.forEach(function (u, i) {
      var sp = spots[i];
      if (!sp) return;
      u.x = sp.x; u.y = sp.y; u.moved = false; u.acted = false; u.alive = true;
      u._path = null;
      b.units.push(u);
      if (side === 'atk') b.startAtkTroops += u.startTroops; else b.startDefTroops += u.startTroops;
      arrived.push(u);
    });
    if (!arrived.length) return 0;
    var names = arrived.map(function (u) { return u.name; });
    log(b, '🚩 원군 도착! ' + from + (ally ? ' (동맹군)' : '') + '의 ' + names.join('·') + ' 부대 ' + arrived.length +
      '부대가 전장 외곽에 합류했다.');
    r.arrived = true;
    r.arrivedNames = names;
    r.arrivedFrom = from; r.arrivedAlly = ally;
    r.pending = null;
    r.queue = [];
    b.noticeSeq = (b.noticeSeq || 0) + 1;
    b.lastNotice = { seq: b.noticeSeq, kind: 'reinforce',
      text: '🚩 원군 도착! ' + from + ' ' + names.join('·') + ' 부대 ' + arrived.length + '부대 합류' };
    return arrived.length;
  }
  function settleReinforcements(st, b) {
    var list = b.units.filter(function (u) { return u.reinforce && u.officer; });
    if (!list.length) return [];
    var byCity = {};
    list.forEach(function (u) {
      var o = st.officers ? st.officers[u.officer] : null;
      if (!o) return;
      var home = u.homeCity && st.cities ? st.cities[u.homeCity] : null;
      var remain = u.alive ? Math.max(0, Math.round(u.troops || 0)) : 0;
      var lost = Math.max(0, Math.round((u.startTroops || 0) - remain));
      if (!home) { o.troops = remain; return; }
      if (home.officers.indexOf(o.name) < 0) home.officers.push(o.name);
      o.city = home.name;
      o.troops = remain;
      home.troops = Math.max(0, Math.round(home.troops || 0) - lost);
      var w = Math.round(lost * (SG3Engine.WOUNDED_RATE || 0.3));
      if (w > 0) { if (SG3Engine.addWounded) SG3Engine.addWounded(home, w); else home.wounded = Math.max(0, Math.round(home.wounded || 0)) + w; }   /* 81차 — 정액법 원금 갱신 */
      if (!byCity[home.name]) byCity[home.name] = { city: home.name, names: [], lost: 0, wounded: 0, ally: !!u.allyReinforce };
      byCity[home.name].names.push(o.name);
      byCity[home.name].lost += lost;
      byCity[home.name].wounded += w;
    });
    var info = [];
    Object.keys(byCity).forEach(function (cn) {
      var r = byCity[cn];
      SG3Engine.addLog(st, '🚩 원군 복귀 — ' + cn + '의 ' + r.names.join('·') + ' 부대가 돌아왔다' +
        (r.lost ? ' (손실 ' + r.lost.toLocaleString() + '명' + (r.wounded ? ' · 부상병 ' + r.wounded.toLocaleString() + '명' : '') + ')' : ''));
      info.push(r);
    });
    return info;
  }

  /* ---------- 76차 — 매복의 독 · 내응 전투 후 정산 ----------
     잠입 장수 부대는 본대 정산(mainAtk)에서 빠져 있으므로 여기서 따로 처리한다.
     · 이기면: 함락한 성에 남아 정규 장수로 복귀(잔존 병력·부상병을 그 성에 넣는다)
     · 지면: 본래 성(home, 없으면 우리 첫 성)으로 돌아간다
     · 어느 쪽이든 st.ambushes[성] 는 지운다 */
  function settleAmbush(st, b, out) {
    var A = st.ambushes;
    if (!A || !A[b.to]) return null;
    var ab = A[b.to];
    if (ab.faction !== b.attacker) return null;
    delete A[b.to];
    var u = null;
    (b.units || []).forEach(function (x) { if (!u && x.ambush && x.officer) u = x; });
    var o = st.officers ? st.officers[(u && u.officer) || ab.officer] : null;
    if (!o) return null;
    var remain = u ? (u.alive ? Math.max(0, Math.round(u.troops || 0)) : 0) : Math.max(0, Math.round(o.troops || 0));
    var lost = u ? Math.max(0, Math.round((u.startTroops || 0) - remain)) : 0;
    var w = Math.round(lost * (SG3Engine.WOUNDED_RATE || 0.3));
    var win = !!(out && out.attackerWins);
    var target = null;
    if (win) target = st.cities[b.to];
    else {
      target = (ab.home && st.cities[ab.home] && st.cities[ab.home].owner === ab.faction) ? st.cities[ab.home] : null;
      if (!target) { var cs = SG3Engine.citiesOf(st, ab.faction); target = cs.length ? cs[0] : null; }
    }
    o.status = 'active';
    o.troops = remain;
    if (target) {
      o.city = target.name;
      if (target.officers.indexOf(o.name) < 0) target.officers.push(o.name);
      target.troops = Math.max(0, Math.round(target.troops || 0)) + remain;
      if (w > 0) { if (SG3Engine.addWounded) SG3Engine.addWounded(target, w); else target.wounded = Math.max(0, Math.round(target.wounded || 0)) + w; }   /* 81차 — 정액법 원금 갱신 */
    } else {
      o.faction = null; o.status = 'free'; o.found = true; o.loyalty = 40; o.troops = 0;
    }
    var info = { officer: o.name, city: b.to, home: ab.home, win: win, remain: remain, lost: lost, wounded: w };
    if (win && target) {
      SG3Engine.addLog(st, '🕸 내응 — ' + o.name + '이(가) ' + b.to + ' 성 안에서 정규 부대로 복귀했다' +
        (lost ? ' (손실 ' + lost.toLocaleString() + '명)' : ''));
    } else if (target) {
      SG3Engine.addLog(st, '🕸 내응 — ' + o.name + '이(가) ' + target.name + '(으)로 돌아왔다' +
        (lost ? ' (손실 ' + lost.toLocaleString() + '명)' : ''));
    }
    return info;
  }

  /* ---------- 결과 → 엔진 반영 ---------- */
  function troopsLeftOf(list) {
    var t = 0;
    list.forEach(function (u) { if (u.alive && typeof u.troops === 'number' && isFinite(u.troops)) t += u.troops; });
    return t;
  }
  /* 병력 손실 100명당 무기 1점이 실제로 소모되고, 남은 무기는 성으로 돌아간다 */
  function settleWeapons(st, b) {
    if (!b.reserves || !b.reserves.length) return;
    b.reserves.forEach(function (r) {
      var u = r.unit;
      if (!u) return;
      var end = u.alive ? u.troops : 0;
      var lost = Math.max(0, Math.ceil((r.startTroops - end) / 100));
      var back = Math.max(0, r.need - lost);
      var c = st.cities[r.city];
      if (c && back > 0) c[r.key] = (c[r.key] || 0) + back;
    });
  }

  function toEngine(st, b) {
    var r = b.result || finish(b, false, '무승부');
    settleWeapons(st, b);
    /* 67차 — 원군 부대는 본대 정산(applyBattleResult)에서 빼고 따로 정산한다.
       본대의 손실·잔존 병력·장수 이동만 출발 성(from)/지키던 성(to)에 반영되고,
       원군은 제 성(homeCity)으로 돌아가 손실과 부상병을 그 성에 남긴다. */
    var mainAtk = b.units.filter(function (u) { return u.side === 'atk' && !u.reinforce && !u.ambush; });
    var mainDef = b.units.filter(function (u) { return u.side === 'def' && !u.reinforce; });
    var atkStartMain = (typeof b.startMainAtk === 'number') ? b.startMainAtk : b.startAtkTroops;
    var defStartMain = (typeof b.startMainDef === 'number') ? b.startMainDef : b.startDefTroops;
    var atkMainRemain = troopsLeftOf(mainAtk);
    var defMainRemain = troopsLeftOf(mainDef);
    var res = {
      from: b.from, to: b.to,
      attacker: b.attacker, defender: b.defender,
      attackerWins: r.attackerWins,
      atkLoss: Math.max(0, Math.round(atkStartMain - atkMainRemain)),
      defLoss: Math.max(0, Math.round(defStartMain - defMainRemain)),
      atkRemain: Math.round(atkMainRemain),
      officers: mainAtk.map(function (u) { return u.officer; }).filter(Boolean),
      defOfficers: mainDef.map(function (u) { return u.officer; }).filter(Boolean),
      atkUnits: mainAtk.map(function (u) {
        return { officer: u.officer, troops: u.alive ? Math.round(u.troops) : 0, startTroops: u.startTroops };
      }),
      defUnits: mainDef.map(function (u) {
        return { officer: u.officer, troops: u.alive ? Math.round(u.troops) : 0, startTroops: u.startTroops };
      }),
      defectors: b.units.filter(function (u) { return u.turned && !u.reinforce; }).map(function (u) { return u.officer; }).filter(Boolean),
      reason: r.reason,
      rulerFate: b.rulerFate || null,
      /* 78차 — 세력 연대기: 일기토 승리 · 전투 규모 */
      duel: b.duel || null,
      atkStart: Math.round(atkStartMain),
      defStart: Math.round(defStartMain),
      /* 지참 물자 정산 (51차) */
      supply: b.supply ? {
        carried: !!b.supply.carried,
        atkGold: Math.max(0, Math.round(b.supply.atkGold || 0)),
        atkFood: Math.max(0, Math.round(b.supply.atkFood || 0)),
        atkGold0: Math.round(b.supply.atkGold0 || 0),
        atkFood0: Math.round(b.supply.atkFood0 || 0),
        defGoldUsed: Math.max(0, Math.round(b.supply.defGoldUsed || 0)),
        defFoodUsed: Math.max(0, Math.round(b.supply.defFoodUsed || 0))
      } : null
    };
    var out = SG3Engine.applyBattleResult(st, res);
    var rinfo = settleReinforcements(st, b);
    if (rinfo && rinfo.length) {
      out.reinforce = rinfo;
      /* 원군이 돌아간 성에도 부상병이 남았다는 것을 알린다 */
      rinfo.forEach(function (ri) {
        if (ri.lost > 0) {
          SG3Engine.addLog(st, '🩹 ' + ri.city + ' 부상병 ' + ri.wounded.toLocaleString() + '명 — 원군 손실 ' +
            ri.lost.toLocaleString() + '명의 ' + Math.round((SG3Engine.WOUNDED_RATE || 0.3) * 100) + '%');
        }
      });
    }
    /* 76차 — 매복의 독 · 내응: 잠입 장수 부대의 전후 정산 */
    var ainfo = settleAmbush(st, b, out);
    if (ainfo) out.ambush = ainfo;
    return out;
  }

  /* ---------- 79차 — 전투 결과 요약 보고서 ----------
     결과 모달이 승패 요인 · 양측 병력 비교 · 핵심 활약 장수 · 일기토 · 포로를
     실제 전투 데이터에서 그대로 그릴 수 있도록 한 덩어리로 돌려준다. */
  function gateState(b) {
    var broken = false, hp = 0, max = 0;
    (b.grid || []).forEach(function (c) {
      if (!c || c.t !== 'g') return;
      hp += Math.max(0, c.gateHp || 0);
      max += Math.max(0, c.gateMax || 0);
      if ((c.gateHp || 0) <= 0) broken = true;
    });
    return { broken: broken, hp: Math.round(hp), max: Math.round(max) };
  }
  function unitsOfSide(b, side, opt) {
    return b.units.filter(function (u) {
      if (u.side !== side) return false;
      if (opt && opt.main && u.reinforce) return false;
      return true;
    });
  }
  function avgForceOf(list) {
    var s = 0, n = 0;
    list.forEach(function (u) { if (u.officer) { s += (u.force || 0); n++; } });
    return n ? Math.round(s / n) : 0;
  }
  function avgMoraleOf(list) {
    var s = 0, n = 0;
    list.forEach(function (u) { if (u.alive) { s += (u.morale || 0); n++; } });
    return n ? s / n : 0;
  }
  function num79(n) { return Math.round(Number(n) || 0).toLocaleString(); }
  function battleReport(st, b, out) {
    out = out || {};
    var units = (b && b.units) || [];
    var r = b.result || { attackerWins: false, reason: '판정 불가' };
    var winAtk = !!r.attackerWins;
    var atkAll = unitsOfSide({ units: units }, 'atk');
    var defAll = unitsOfSide({ units: units }, 'def');
    var atkMain = unitsOfSide({ units: units }, 'atk', { main: true }).filter(function (u) { return !u.ambush; });
    var defMain = unitsOfSide({ units: units }, 'def', { main: true });
    var reinf = units.filter(function (u) { return u.reinforce && u.officer; });
    var atkStartMain = Number((typeof b.startMainAtk === 'number') ? b.startMainAtk : b.startAtkTroops) || 0;
    var defStartMain = Number((typeof b.startMainDef === 'number') ? b.startMainDef : b.startDefTroops) || 0;
    var atk = { start: 0, remain: 0, loss: 0, morale: 0, startMorale: 0, food: null, force: 0, units: 0 };
    var def = { start: 0, remain: 0, loss: 0, morale: 0, startMorale: 0, food: null, force: 0, units: 0 };
    var atkR = { start: 0, remain: 0 }, defR = { start: 0, remain: 0 };
    reinf.forEach(function (u) {
      var st0 = Math.round(u.startTroops || 0), rm = u.alive ? Math.round(u.troops || 0) : 0;
      if (u.side === 'atk') { atkR.start += st0; atkR.remain += rm; }
      else { defR.start += st0; defR.remain += rm; }
    });
    atk.start = Math.round(atkStartMain) + atkR.start;
    atk.remain = Math.round(troopsLeftOf(atkMain)) + atkR.remain;
    atk.loss = Math.max(0, atk.start - atk.remain);
    def.start = Math.round(defStartMain) + defR.start;
    def.remain = Math.round(troopsLeftOf(defMain)) + defR.remain;
    def.loss = Math.max(0, def.start - def.remain);
    atk.morale = Math.round(avgMoraleOf(atkAll));
    def.morale = Math.round(avgMoraleOf(defAll));
    atk.startMorale = (b.startMorale && b.startMorale.atk) || 0;
    def.startMorale = (b.startMorale && b.startMorale.def) || 0;
    atk.force = avgForceOf(unitsOfSide({ units: units }, 'atk'));
    def.force = avgForceOf(unitsOfSide({ units: units }, 'def'));
    atk.units = unitsOfSide({ units: units }, 'atk').filter(function (u) { return u.officer; }).length;
    def.units = unitsOfSide({ units: units }, 'def').filter(function (u) { return u.officer; }).length;
    var sup = b.supply || null;
    if (sup && sup.carried) {
      atk.food = Math.max(0, Math.round(sup.atkFood || 0));
      def.food = Math.max(0, Math.round((sup.defFood || 0) - (sup.defFoodUsed || 0)));
    }
    var fn = function (fid) { return (st && st.factions && st.factions[fid] && st.factions[fid].name) || ''; };
    var atkName = fn(b.attacker) || '공격군';
    var defName = fn(b.defender) || '수비군';
    var winner = winAtk ? atk : def, loser = winAtk ? def : atk;
    var wName = winAtk ? atkName : defName, lName = winAtk ? defName : atkName;
    var gate = gateState(b);
    var factors = [];
    var reason = String(r.reason || '');
    if (reason.indexOf('전멸') >= 0 || reason.indexOf('퇴각') >= 0) {
      factors.push('🏳 ' + (lName) + '군 ' + reason.replace(/^(공격군|수비군)\s*/, '') + ' — 전선이 무너져 승부가 기울었다');
    } else if (reason.indexOf('병량고') >= 0) {
      factors.push('🔥 수비군 병량고 점령 — 군량을 뺏긴 수비군의 사기가 붕괴했다');
    } else if (reason.indexOf('군주') >= 0) {
      var rfP = b.rulerFate || {};
      factors.push('👑 ' + (rfP.officer || '군주') + (rfP.kind === 'captured' ? ' 사로잡힘' : ' 도주') + ' — 군주를 잃은 전쟁이 끝났다');
    } else if (reason.indexOf('30턴') >= 0) {
      if (reason.indexOf('성문 돌파') >= 0) factors.push('⏳ 30합 제한 — 성문을 돌파하고 병력 우세로 승리를 잡았다');
      else factors.push('⏳ 30합 공성 제한 — 성문을 부수거나 병량고를 점령하지 못해 공격군이 물러났다');
    }
    if (b.cityDef0 > 0) {
      if (!winAtk) factors.push('🏯 성벽 방어 ' + b.cityDef0 + ' — 성벽 위 수비 부대가 받는 피해 ' + WALL_GUARD_PCT + '% 경감');
      else if (gate.broken) factors.push('🏯 성벽 방어 ' + b.cityDef0 + '을 뚫고 성문을 부쉈다');
    }
    if (gate.max > 0) {
      if (gate.broken && winAtk) factors.push('💥 성문 붕괴 — 공격군이 성 안으로 밀고 들어갔다');
      else if (!gate.broken && !winAtk) factors.push('🚪 성문 사수 — 성문 내구 ' + num79(gate.hp) + '을 남기고 버텼다');
    }
    if (b.starve && b.starve.side) {
      var svName = b.starve.side === 'atk' ? atkName : defName;
      factors.push('🍚 군량 소진 — ' + svName + '군의 군량이 바닥나 매 합 사기 -' + STARVE_MORALE + '·병력 이탈');
    }
    if (loser.morale < 45 || (winner.morale - loser.morale) >= 12) {
      factors.push('📣 사기 — ' + wName + '군 ' + winner.morale + ' vs ' + lName + '군 ' + loser.morale +
        (loser.morale < 45 ? ' (궤주 직전)' : ' (사기 우위)'));
    }
    if (Math.abs(winner.force - loser.force) >= 8) {
      factors.push('⚔ 무력 — ' + wName + '군 평균 무력 ' + winner.force + ' vs ' + lName + '군 ' + loser.force);
    }
    if (winner.start > 0 && loser.start > 0) {
      if (winner.start >= loser.start) {
        factors.push('🎖 병력 우위 — 시작 병력 ' + wName + '군 ' + num79(winner.start) + ' vs ' + lName + '군 ' + num79(loser.start));
      } else {
        factors.push('🎖 열세를 뒤집었다 — 시작 병력 ' + wName + '군 ' + num79(winner.start) + ' vs ' + lName + '군 ' + num79(loser.start));
      }
    }
    if (reinf.length) {
      var rf = b.reinforce && b.reinforce.pending ? b.reinforce.pending : null;
      var rfrom = rf ? rf.from : (reinf[0].homeCity || '');
      var rnames = reinf.map(function (u) { return u.name; }).filter(Boolean);
      if (b.reinforce && b.reinforce.arrived) {
        factors.push('🚩 원군 합류 — ' + rfrom + '의 ' + rnames.join('·') + ' 부대 ' + reinf.length + '부대가 달려와 전세를 도왔다');
      } else {
        factors.push('📣 원군 요청 — ' + rfrom + '의 ' + rnames.join('·') + ' 부대가 도착하기 전에 전투가 끝났다');
      }
    }
    if (b.duel && !b.duel.draw && b.duel.winner) {
      factors.push('🗡 일기토 — ' + b.duel.winner + '이(가) ' + (b.duel.loser || '적장') + '를 꺾었다 (' + (b.duel.rounds || 0) + '합)');
    }
    if (b.ambush) {
      factors.push('🕸 내응 — ' + b.ambush.officer + '이(가) 성문을 열었다 (성문 -' + b.ambush.gateCutPct + '% · 수비 사기 -' + b.ambush.moraleCut + ')');
    }
    if (out.prisoners && out.prisoners.length) {
      factors.push('⛓ 포로 ' + out.prisoners.length + '명 — ' + out.prisoners.join('·'));
    }
    var officers = units.filter(function (u) { return u.officer; }).map(function (u) {
      return { name: u.name, officer: u.officer, side: u.side, dealt: Math.round(u.dealt || 0),
        remain: u.alive ? Math.round(u.troops || 0) : 0, startTroops: Math.round(u.startTroops || 0),
        alive: !!u.alive, reinforce: !!u.reinforce, type: u.type };
    }).sort(function (a, c) {
      if (c.dealt !== a.dealt) return c.dealt - a.dealt;
      return c.remain - a.remain;
    });
    var top = officers.filter(function (o) { return o.dealt > 0; }).slice(0, 4);
    if (top.length < 3) {
      officers.forEach(function (o) { if (top.length < 3 && top.indexOf(o) < 0 && (o.remain > 0 || o.dealt > 0)) top.push(o); });
    }
    return {
      from: b.from, to: b.to, city: b.to,
      attacker: b.attacker, defender: b.defender, atkName: atkName, defName: defName,
      attackerWins: winAtk, reason: reason, turn: b.turn,
      playerSide: b.uiSide || b.playerSide || 'none',
      atk: atk, def: def,
      reinforce: {
        requested: !!(b.reinforce && b.reinforce.used), arrived: !!(b.reinforce && b.reinforce.arrived),
        from: (b.reinforce && b.reinforce.arrived && b.reinforce.arrivedFrom) || (reinf[0] && reinf[0].homeCity) || '',
        names: reinf.map(function (u) { return u.name; }).filter(Boolean),
        start: atkR.start + defR.start, remain: atkR.remain + defR.remain,
        loss: Math.max(0, (atkR.start + defR.start) - (atkR.remain + defR.remain)),
        ally: !!(reinf[0] && reinf[0].allyReinforce),
        info: out.reinforce || null
      },
      factors: factors, officers: top,
      duel: b.duel || null, ambush: out.ambush || null,
      prisoners: (out.prisoners || []).slice(),
      wounded: out.wounded || null,
      gate: gate, cityDef: b.cityDef0 || 0,
      rulerFate: b.rulerFate || null,
      supply: sup ? { carried: !!sup.carried, atkGold: Math.max(0, Math.round(sup.atkGold || 0)), atkFood: atk.food == null ? 0 : atk.food,
        defFoodUsed: Math.max(0, Math.round(sup.defFoodUsed || 0)) } : null
    };
  }

  /* ---------- 상태 요약 (UI용) ---------- */
  function summary(b) {
    return {
      turn: b.turn,
      side: b.side,
      over: b.over,
      ended: !!b.over,
      winner: b.result ? b.result.winner : null,
      result: b.result,
      atk: { troops: troopsLeft(b, 'atk'), morale: Math.round(moraleAvg(b, 'atk')), units: b.units.filter(function (u) { return u.side === 'atk'; }).length },
      def: { troops: troopsLeft(b, 'def'), morale: Math.round(moraleAvg(b, 'def')), units: b.units.filter(function (u) { return u.side === 'def'; }).length }
    };
  }

  return {
    create: create,
    W: W, H: H,
    /* 61차 — 6방향 육각 좌표계 */
    neighbors: neighbors,
    hexDist: hexDist,
    dist: dist,
    windStep: windStep,
    WIND_LIST: WIND_LIST,
    cell: function (b, x, y) { return cell(b, x, y); },
    unitAt: function (b, x, y) { return unitAt(b, x, y); },
    unitById: unitById,
    reachable: reachable,
    pathTo: pathTo,
    beginMove: beginMove,
    stepMove: stepMove,
    finishMove: finishMove,
    moveUnit: moveUnit,
    attack: attack,
    charge: charge,
    canCharge: canCharge,
    trainFactor: trainFactor,
    attackGate: attackGate,
    allOut: allOut,
    typeBonus: typeBonus,
    fireAttack: fireAttack,
    fireChance: fireChance,
    confuse: confuse,
    confuseChance: confuseChance,
    revolt: revolt,
    revoltChance: revoltChance,
    bribe: bribe,
    bribeChance: bribeChance,
    encourage: encourage,
    encourageGain: encourageGain,
    ENCOURAGE_MIN: ENCOURAGE_MIN,
    ENCOURAGE_MAX: ENCOURAGE_MAX,
    BRIBE_GOLD: BRIBE_GOLD,
    REVOLT_GOLD: REVOLT_GOLD,
    MONTH_TURNS: MONTH_TURNS,
    FOOD_MONTH_K: FOOD_MONTH_K,
    FOOD_TURN_K: FOOD_TURN_K,
    STARVE_MORALE: STARVE_MORALE,
    consumeSupply: consumeSupply,
    supplyOf: supplyOf,
    goldOf: goldOf,
    foodOf: foodOf,
    isStarving: isStarving,
    STRAT_RANGE: STRAT_RANGE,
    CONFUSED_POW: CONFUSED_POW,
    CONFUSED_DEF: CONFUSED_DEF,
    duel: duel,
    duelBegin: duelBegin,
    duelRound: duelRound,
    duelResolve: duelResolve,
    duelForce: duelForce,
    duelMaxHp: duelMaxHp,
    duelLineSet: duelLineSet,
    duelProfile: duelProfile,
    duelSpeak: duelSpeak,
    duelRole: duelRole,
    duelWeapon: duelWeapon,
    duelJosa: duelJosa,
    duelSayInit: duelSayInit,
    DUEL_ROUNDS: DUEL_ROUNDS,
    weatherText: weatherText,
    isRaining: isRaining,
    burnable: burnable,
    ignite: ignite,
    rollWeather: rollWeather,
    advanceTurn: advanceTurn,
    checkRulerFate: checkRulerFate,
    WEATHER: WEATHER,
    WIND: WIND,
    endPhase: endPhase,
    phaseBegin: phaseBegin,
    phaseStep: phaseStep,
    aiDecide: aiDecide,
    isRulerUnit: isRulerUnit,
    moraleLoss: moraleLoss,
    aiTargetRank: aiTargetRank,
    rulerSafeDest: rulerSafeDest,
    RULER_MORALE_TAKEN: RULER_MORALE_TAKEN,
    RULER_HOLD_RATIO: RULER_HOLD_RATIO,
    aiCommit: aiCommit,
    aiStep: aiStep,
    /* 56차 — 플레이어 자동전투 (전투 화면 ⚡ 자동전투) */
    autoBegin: autoBegin,
    autoStep: autoStep,
    autoEnd: autoEnd,
    retreat: retreat,
    rout: checkRout,
    checkOver: checkOver,
    ensureEnd: ensureEnd,
    aliveUnits: aliveUnits,
    onWall: onWall,
    /* 84차 — ⑤ 수전(배) */
    SHIP_MIN_WATER: SHIP_MIN_WATER,
    SHIP_MP_BONUS: SHIP_MP_BONUS,
    SHIP_ATK: SHIP_ATK,
    SHIP_DEF: SHIP_DEF,
    SHIP_FIRE_BONUS: SHIP_FIRE_BONUS,
    SHIP_WATER_BONUS: SHIP_WATER_BONUS,
    canSail: canSail,
    onShip: onShip,
    wallGuard: wallGuard,
    wallText: wallText,
    /* 80차 — 성안 2줄 · 등성(성벽 타고 오르기) */
    WALL_Y: WALL_Y,
    GATE_COLS: GATE_COLS,
    CLIMB_TURNS: CLIMB_TURNS,
    CLIMB_LOSS_PCT: CLIMB_LOSS_PCT,
    onWallTile: onWallTile,
    climbTargets: climbTargets,
    climbTargetAt: climbTargetAt,
    climbReady: climbReady,
    climb: climb,
    advanceClimb: advanceClimb,
    WALL_GUARD_PCT: WALL_GUARD_PCT,
    CRIT_BOOST: CRIT_BOOST,
    toEngine: toEngine,
    summary: summary,
    battleReport: battleReport,
    gateState: gateState,
    troopsLeft: troopsLeft,
    rangeOf: rangeOf,
    mpOf: mpOf,
    isRanged: isRanged,
    settleWeapons: settleWeapons,
    TERR: TERR,
    terrainOf: terrainOf,
    costOf: costOf,
    TYPE: TYPE,
    /* 67차 — 원군 · 낙석/수계 · 군량고 습격 */
    reqReinforce: requestReinforce,
    requestReinforce: requestReinforce,
    reinforceCandidates: reinforceCandidates,
    arriveReinforcements: arriveReinforcements,
    rockfall: rockfall,
    rockfallChance: rockfallChance,
    rockfallEligible: rockfallEligible,
    waterAttack: waterAttack,
    waterChance: waterChance,
    waterEligible: waterEligible,
    raidDepot: raidDepot,
    depotOwnerOf: depotOwnerOf,
    depotAt: depotAt,
    DEPOT_FOOD_CUT: DEPOT_FOOD_CUT,
    DEPOT_MORALE_DROP: DEPOT_MORALE_DROP,
    REINF_MIN_DELAY: REINF_MIN_DELAY,
    REINF_MAX_DELAY: REINF_MAX_DELAY,
    /* 68차 — 인연 시너지 · 원수 도발 */
    synergyOf: synergyOf,
    activateSynergies: activateSynergies,
    bondPartners: bondPartners,
    collabPartner: collabPartner,
    triggerRival: triggerRival,
    rivalScanAt: rivalScanAt,
    COLLAB_BONUS: COLLAB_BONUS,
    RIVAL_MORALE_UP: RIVAL_MORALE_UP,
    RIVAL_MORALE_DOWN: RIVAL_MORALE_DOWN,
    RIVAL_DUEL_BONUS: RIVAL_DUEL_BONUS,
    /* 94차 — 성벽 방어 3,000 스케일(검증용 공개) */
    defBattleEff: defBattleEff,
    DEF_LEGACY_MAX: DEF_LEGACY_MAX
  };
})();
