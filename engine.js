/* ============================================================
   삼국지 : 패자의 길 — 엔진
   월별 턴 진행 · 내정 · 인사 · 외교/계략 · AI 세력 · 세이브
   ============================================================ */
var SG3Engine = (function () {
  'use strict';

  /* 63차 — 전반적인 금 소비를 **절반(50%)** 으로 낮췄다.
     (훈련·수색·임명·설득 등 이미 무료인 명령은 그대로 0)
     금액을 화면에 적는 곳은 모두 이 C 값을 쓰므로 버튼·도움말·툴팁이 함께 움직인다. */
  var C = {
    GOLD_DEV: 50,            // 내정(개간·상업·치수·보수) 기본 — 보통 1회분 (63차 100 → 50)
    GOLD_CREW: 25,           // 내정에 함께 투입하는 보조 장수 1명당 추가 금 (50 → 25)
    GOLD_PATROL: 25,         // 63차 — 순찰 기본 금 (50 → 25). 쌀(병량)은 그대로 든다
    GOLD_PATROL_CREW: 13,    // 순찰 보조 1명당 추가 금 (25 → 13, 반올림)
    CREW_MAX: 3,             // 내정(개간·상업·치수·순찰·보수)에 함께 투입할 수 있는 장수 수
    GOLD_RECRUIT: 75,        // 징병 (150 → 75)
    FOOD_RECRUIT: 125,       // 92차 — 징병 군량 1/4 (82차 500 → 125)
    GOLD_TRAIN: 0,           // 훈련은 금·군량이 들지 않는다 (명령력 1 만 쓴다)
    FOOD_TRAIN: 0,
    GOLD_SEARCH: 0,          // 인재 수색도 무료 (명령력 1 만 쓴다)
    GOLD_RECRUIT_OFF: 0,     // 설득 등용은 무료 — 금은 '금 제공' 방식에서만 쓴다
    GOLD_HIRE_GOLD: 75,      // 등용 — 금 제공 (+성공률) (150 → 75)
    GOLD_REWARD: 50,         // 포상 — 금 50 (100 → 50)
    GOLD_APPOINT: 0,         // 임명(태수·참모)은 무료
    GOLD_PLOT: 100,          // 이간·유언비어 (200 → 100)
    GOLD_ALLY: 250,          // 동맹 (500 → 250)
    FOOD_SORTIE: 6000,       // 82차 — 군량 10배 스케일업 (600 → 6,000)
    /* 출진 지참 물자 (51차) — 성의 금·군량 중 전쟁에 가져가는 몫 */
    SORTIE_FOOD_BASE: 3000,     // 82차 — 출진 기본 군량 (300 → 3,000 · 1개월분 바닥)
    SORTIE_MONTHS: 3,           // 권장 지참 개월 (병력 1,000명 당 한 달 FOOD_PER_MONTH)
    FOOD_PER_MONTH: 100,        // 92차 — 병력 1,000명이 한 달에 먹는 군량 (120 → 100)
    SORTIE_GOLD_SUGGEST: 150,   // 권장 군자금 — 65차 (100 → 150): 회유 1회분(BRIBE_GOLD 150)과 맞춘다
    BRIBE_GOLD: 150,            // 전장 회유(등용) 1회에 드는 군자금 (300 → 150)
    REVOLT_GOLD: 100,           // 반란 계략에 얹는 군자금 (200 → 100)
    MAX_UNITS: 5,
    WEAPON_PER: 100,         // 병사 100명당 무기 1점
    /* 94차 — 도시 내정 상한: 토지·상업·방어 3,000 · 치수 1,000(기존 유지) · 민충 100(비율 지표) */
    DEV_MAX: 3000,           // 토지·상업·방어 공통 상한
    LAND_MAX: 3000,          // 토지(개간) 상한
    COMM_MAX: 3000,          // 상업 상한
    DEF_MAX: 3000,           // 성벽 방어(보수) 상한 — 성문 내구도·방어 배율이 함께 올라간다
    FLOOD_MAX: 1000,         // 치수 상한 — 94차 사용자 확정: 치수는 1,000까지 (재해 곡선 0~1000 유지)
    ORDER_MAX: 100,          // 민충 상한 — 비율 지표
    TRAIN_DEFAULT: 50,       // 장수 훈련도 기본값 (옛 세이브·정보 없는 장수)
    RECRUIT_TRAIN: 25,       // 갓 징병된 병사의 훈련도 — 예비병력 훈련도를 희석한다
    GOLD_SCOUT: 50,          // 밀정 파견 — 타국 성 하나를 6개월간 엿본다 (100 → 50)
    SPY_MONTHS: 6,           // 밀정 시야 유지 개월
    JOINT_MONTHS: 6,         // 공동 공격 약속 유지 개월
    GOLD_INSTIGATE: 250,     // 53차 — 이간전(구호탄랑) — 두 타국 군주를 이간질해 전쟁을 붙인다 (500 → 250)
    INSTIGATE_MONTHS: 3,     // 이간전으로 붙은 두 세력이 서로를 우선 공격하는 기간 (턴)
    GOLD_AMBUSH: 100,        // 76차 — 매복의 독 · 내응: 장수 1명이 적 성에 거짓 항복해 잠입한다
    AMBUSH_MONTHS: 6,        // 내응 첩자가 성 안에서 기다릴 수 있는 기간 (턴) — 지나면 스스로 돌아온다
    /* 84차 — 외교 확장: 정전(휴전)과 항복 권고 */
    GOLD_TRUCE: 150,         // 정전 청하기 — 사신 + 금 150
    TRUCE_MONTHS: 12,        // 정전 기본 기간 (12개월)
    SURRENDER_RATIO: 4       // 항복 권고 — 국력이 상대의 4배 이상이어야 청할 수 있다
  };
  /* 84차 — 장수 수명·자연사 */
  var LIFESPAN_MIN = 60, LIFESPAN_MAX = 80;     // 기본 수명 분포 60~80세
  var LIFESPAN_NOTABLE_BONUS = 4;               // 명장(능력치 90↑)은 +4년 더 산다
  var LIFESPAN_WARN_MONTHS = 2;                 // 사망 1~2개월 전 건강 악화 예고
  /* 84차 — 내부 반란(태수 독립·배반) */
  var GOV_REBEL_LOYAL = 45;                     // 태수 충성이 이 이하이면 반란 위험
  var GOV_WARN_LOYAL = 55;                      // 이 이하면 '불온한 기운' 사전 경고
  var GOV_REBEL_BASE = 18;                      // 반란 월 확률 기본(%) — 충성이 낮을수록 커진다
  var GOV_DEFECT_PCT = 55;                      // 반란 시 인접 적 세력에 성을 바치는 확률(%)
  /* ============================================================
     76차 — 난이도 (하·초급 / 중·보통 / 상·고급)
     · st.difficulty = 'easy' | 'normal' | 'hard' (옛 세이브는 'normal' 폴백)
     · 하: 플레이어 내정·징병 금·군량 0.8배 · 내정 성장 +20% · 등용/외교 +10%
           AI 초기 병력 0.85배 · 공격 확률 완화
     · 중: 기존 기본 밸런스 1.0배
     · 상: 플레이어 비용 1.15배 · 등용/외교 −8% · AI 초기 병력·금·군량 1.25배 · 적극 출진
     ============================================================ */
  var DIFFICULTIES = [
    { k: 'easy', n: '하', sub: '초급', label: '하 (초급)',
      desc: '내정·징병 금·군량 0.8배 · 내정 성장 +20% · 등용·외교 +10% · 적군 병력 0.85배에 소극적' },
    { k: 'normal', n: '중', sub: '보통', label: '중 (보통)',
      desc: '기본 밸런스 1.0배 — 표준 삼국지 난이도' },
    { k: 'hard', n: '상', sub: '고급', label: '상 (고급)',
      desc: '내정·징병 비용 1.15배 · 등용·외교 −8% · 적군 병력·금·군량 1.25배에 적극 출진' }
  ];
  /* 83차 — 난이도별 첫 침공 유예(개월)와 한 달 플레이어 대상 최대 침공 횟수
     · 하(초급): 12개월 유예 · 한 달 최대 1회 침공
     · 중(보통): 6개월 유예 · 최대 2회
     · 상(고급): 3개월 유예 · 최대 2회 */
  var DIFF_MODS = {
    easy:   { k: 'easy',   n: '하', sub: '초급', label: '하 (초급)', costMul: 0.8,  devGain: 1.2, diploBonus: 10, aiTroops: 0.85, aiGoldFood: 1.0,  aiAttack: -18, aiNeed: 1.0,  aiMinTroops: 6000, aiFill: 0.60, aiInvadeAfter: 12, aiMaxPlayerAttacks: 1 },
    normal: { k: 'normal', n: '중', sub: '보통', label: '중 (보통)', costMul: 1.0,  devGain: 1.0, diploBonus: 0,  aiTroops: 1.0,  aiGoldFood: 1.0,  aiAttack: 0,   aiNeed: 1.0,  aiMinTroops: 5000, aiFill: 0.75, aiInvadeAfter: 6,  aiMaxPlayerAttacks: 2 },
    hard:   { k: 'hard',   n: '상', sub: '고급', label: '상 (고급)', costMul: 1.15, devGain: 1.0, diploBonus: -8, aiTroops: 1.25, aiGoldFood: 1.25, aiAttack: 22,  aiNeed: 0.75, aiMinTroops: 3500, aiFill: 0.90, aiInvadeAfter: 3,  aiMaxPlayerAttacks: 2 }
  };
  /* 83차 — 첫 침공 유예가 끝났는가. st.turn 은 1부터 시작하는 이번 달 순번이다
     (turn 1 = 게임 첫 달 · turn 12 = 12번째 달). 유예 N개월이면 turn > N 부터 침공한다. */
  function aiInvadeAfterMonths(st) { return diffMods(st).aiInvadeAfter || 0; }
  function aiCanInvadePlayer(st) {
    var after = aiInvadeAfterMonths(st);
    if (after <= 0) return true;
    return (Number(st.turn) || 1) > after;
  }
  function aiMaxPlayerAttacks(st) {
    var dm = diffMods(st);
    return dm.aiMaxPlayerAttacks || 2;
  }
  /* 83차 — AI 세력의 월 행동 횟수: 성 4개마다 +1 (최소 1 · 최대 5) */
  var AI_ACTION_CITY_STEP = 4;
  var AI_ACTION_MAX = 5;
  function aiActionCount(cityCount) {
    var n = Number(cityCount) || 0;
    if (n <= 0) return 0;
    return Math.max(1, Math.min(AI_ACTION_MAX, 1 + Math.floor(n / AI_ACTION_CITY_STEP)));
  }
  function difficultyOf(st) {
    var k = st && st.difficulty;
    return DIFF_MODS[k] ? k : 'normal';
  }
  function diffMods(st) { return DIFF_MODS[difficultyOf(st)]; }
  function difficultyLabel(st) { return diffMods(st).label; }
  /* 76차 — 플레이어 비용·성장 난이도 보정 (내정·징병에만 건다) */
  function playerCost(st, gold) {
    var g = Number(gold) || 0;
    if (g <= 0) return 0;
    return Math.max(1, Math.round(g * diffMods(st).costMul));
  }
  function playerFoodCost(st, food) {
    var f = Number(food) || 0;
    if (f <= 0) return 0;
    return Math.max(1, Math.round(f * diffMods(st).costMul));
  }
  function playerDevGain(st, gain) {
    var g = Number(gain) || 0;
    if (g <= 0) return 0;
    return Math.max(1, Math.round(g * diffMods(st).devGain));
  }
  /* 63차 — 내정 금 투입 3단계 (개간·상업·치수·순찰·보수)
     고른 금액에 **비례해** 그 내정의 상승폭이 커진다 (소 0.5배 · 보통 1배 · 집중 2배).
     · p.level = 'small' | 'normal' | 'big'
       — 화면(내정 모달)의 기본 선택은 부담 없는 **소**(DEV_DEFAULT_LEVEL).
       — level 을 아예 안 넘기는 옛 호출·AI·위임은 예전과 같은 1회분(normal)로 동작한다. */
  var DEV_DEFAULT_LEVEL = 'small';
  var DEV_LEVELS = [
    { k: 'small', n: '소', f: 0.5, tip: '절반만 투입 · 상승폭 절반' },
    { k: 'normal', n: '보통', f: 1, tip: '기본 투입 · 기본 상승폭' },
    { k: 'big', n: '집중', f: 2, tip: '두 배 투입 · 상승폭 두 배' }
  ];
  /* 53차 — 부상병: 전투 손실의 30%가 성에 부상병으로 남고,
     매달 정산 때 민충·태수 정치력에 비례해(기본 30%, 최소 50명) 실제 병력으로 돌아온다 */
  var WOUNDED_RATE = 0.30;
  var WOUNDED_HEAL_BASE = 0.30;
  var WOUNDED_HEAL_MIN = 50;
  /* 등용 3종 — 방식별 성공률 보너스 (%) */
  var HIRE_GOLD_BONUS = 30;      // 금 150 제공
  var HIRE_TREASURE_BONUS = 45;  // 보물 증정 (성공하면 그 장수 것이 된다)

  // 명령력을 쓰지 않는 조직/거래/정책 행동
  var FREE_ACTIONS = {
    transport: 1, equip: 1, assign: 1, tax: 1,
    giftTreasure: 1, recallTreasure: 1,
    office: 1,                 // 68차 — 관직 수여/해임 (무료, 명령력 소모 없음)
    buyFood: 1, sellFood: 1, buyHorse: 1, buyCrossbow: 1, buyHeavy: 1
  };

  /* ---------- 세율 ----------
     나라 기본 세율(faction.taxRate) + 성 개별 세율(city.taxRate, null이면 나라 따름)
     세율이 높으면 1월 금·7월 쌀 수입이 비례해 늘고, 매달 민충이 떨어진다. */
  var TAX_STEPS = [30, 50, 75, 100];
  var TAX_LABEL = { 30: '낮음', 50: '보통', 75: '높음', 100: '가혹' };
  var TAX_DEFAULT = 50;
  var HARVEST_GOLD_MONTH = 1;      // 금(상업) 수확
  var HARVEST_FOOD_MONTH = 7;      // 92차 — 쌀(군량) 수확 (10월 → 7월 진입 시 입금) · 금은 1월 진입 시
  var HARVEST_GOLD_K = 2.6;        // 81차 — 금 수확 계수 (상업 기반) · 0.85 → 2.6 (약 3배, 평원 541·50% 기준 ~500금대)
  var HARVEST_FOOD_K = 132;        // 93차 — 쌀 수확 계수 (농지 기반) · 82차 44 → 92차 88 → 93차 132 (82차 대비 3배)

  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function roll(p) { return Math.random() * 100 < p; }
  /* 숫자에 천 단위 쉽표 — 조언·안내 문구용 */
  function fmtNum(n) {
    if (n === undefined || n === null) return '-';
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function round2(v) { return Math.round(v * 100) / 100; }
  function round3(v) { return Math.round(v * 1000) / 1000; }

  /* ---------- 상인 시세 ----------
     82차 — 군량 10배 스케일업: 쌀 단가는 1석당 금의 1/10.
     93차 — 금 1당 군량 교환비 3배(시세 3배 인하): 1,000석당 매입 37~87금.
     소수 셋째 자리(round3)로 1,000석당 정수가격(37~87금)을 그대로 표현한다. */
  var FOOD_PRICE_LOT = 1000;             // 상인 시세 표시·매매 버튼 단위 (1,000석)
  var FOOD_PRICE_BUY_MIN = 0.037, FOOD_PRICE_BUY_MAX = 0.087;   // 1석당 금 (1,000석당 37~87금)
  function rollPrices() {
    var fb = round3(FOOD_PRICE_BUY_MIN + Math.random() * (FOOD_PRICE_BUY_MAX - FOOD_PRICE_BUY_MIN));
    return {
      foodBuy: fb,
      foodSell: round3(fb * (0.58 + Math.random() * 0.14)),
      horse: ri(25, 45),
      crossbow: ri(25, 45),
      heavy: ri(60, 95)
    };
  }
  /* 82차 — 상인 시세는 1,000석당 금으로 보여 준다 (1석 단가 × 1,000) */
  function foodPricePerLot(u) { return Math.round((Number(u) || 0) * FOOD_PRICE_LOT); }
  function driftPrice(c) {
    if (!c.mk) { c.mk = rollPrices(); return c.mk; }
    var m = c.mk;
    var fb = clamp(round3(m.foodBuy + (Math.random() * 0.024 - 0.012)), FOOD_PRICE_BUY_MIN, FOOD_PRICE_BUY_MAX);
    m.foodBuy = fb;
    m.foodSell = round3(fb * (0.58 + Math.random() * 0.14));
    m.horse = clamp(m.horse + ri(-5, 5), 25, 45);
    m.crossbow = clamp(m.crossbow + ri(-5, 5), 25, 45);
    m.heavy = clamp(m.heavy + ri(-7, 7), 60, 95);
    return m;
  }
  function pricesOf(c) { if (!c.mk) c.mk = rollPrices(); return c.mk; }

  /* ============================================================
     보물 (명물)
     st.treasures[보물id] = { holder: 장수이름|null, vault: 세력id|null }
       · holder 가 있으면 그 장수가 지니고 있다 (능력치·전투 보정이 붙는다)
       · vault 가 있으면 세력 보물고에 있다 (수여·보물 증정에 쓴다)
       · 둘 다 없으면 아직 세상에 나오지 않았다 — 수색·순찰로 발견한다
     st.officers[n].treasures / .tb 와 st.factions[fid].treasures 는 같은 사실의 사본이다.
     ============================================================ */
  /* 80차 — 보물 희소성 강화: 수색 13% → 6%, 순찰은 그 절반(3%) */
  var TRE_SEARCH_PCT = 6;          // 수색으로 미발견 보물을 찾을 확률 (%)
  var TRE_PATROL_PCT = Math.max(2, Math.floor(TRE_SEARCH_PCT / 2));   // 순찰 중 발견될 확률 (%)
  var GIFT_LOYAL_MIN = 20;         // 보물 수여 — 충성 상승
  var GIFT_LOYAL_MAX = 25;
  var RECALL_LOYAL = 12;           // 보물 회수 — 충성 하락
  var TRE_STAT_KEYS = ['force', 'intel', 'pol', 'charm', 'land', 'water'];
  /* 보물이 주는 보정 종류 — 능력치 6 · 전투·내정 보정 9 */
  var TRE_BONUS_KEYS = ['force', 'intel', 'pol', 'charm', 'land', 'water',
    'duel', 'strat', 'move', 'retreat', 'recruit', 'diplo', 'order', 'patrol', 'pop'];

  function treDef(id) { return (SG3.TREASURES && SG3.TREASURES[id]) || null; }
  function treIds() { return (SG3.TREASURE_LIST || []).map(function (t) { return t.id; }); }
  function treasureState(st, id) {
    if (!st.treasures || typeof st.treasures !== 'object') st.treasures = {};
    if (!st.treasures[id]) st.treasures[id] = { holder: null, vault: null };
    return st.treasures[id];
  }
  /* 장수가 지닌 보물 id 목록 (정의된 순서) */
  function treasuresOf(st, name) {
    if (!st || !st.treasures || !name) return [];
    var out = [];
    (SG3.TREASURE_LIST || []).forEach(function (t) {
      var s = st.treasures[t.id];
      if (s && s.holder === name) out.push(t.id);
    });
    return out;
  }
  /* 세력 보물고 (아직 아무도 지니지 않은 보물) */
  function vaultOf(st, fid) {
    if (!st || !st.treasures) return [];
    if (!fid) fid = st.playerFaction;
    var out = [];
    (SG3.TREASURE_LIST || []).forEach(function (t) {
      var s = st.treasures[t.id];
      if (s && s.vault === fid) out.push(t.id);
    });
    return out;
  }
  /* 미발견 보물 id 목록 */
  function unfoundTreasures(st) {
    var out = [];
    (SG3.TREASURE_LIST || []).forEach(function (t) {
      var s = st && st.treasures ? st.treasures[t.id] : null;
      if (!s || (!s.holder && !s.vault)) out.push(t.id);
    });
    return out;
  }
  /* 보물이 주는 보정 합계 — 0인 항목은 넣지 않는다(세이브를 가볍게) */
  function treasureBonus(st, name) {
    var b = {};
    treasuresOf(st, name).forEach(function (id) {
      var t = treDef(id);
      if (!t) return;
      TRE_BONUS_KEYS.forEach(function (k) { if (t[k]) b[k] = (b[k] || 0) + t[k]; });
    });
    return b;
  }
  /* 사본(officer.treasures·.tb, faction.treasures)을 보물 상태에 맞춰 다시 맞춘다 */
  function syncTreasureCaches(st) {
    if (!st) return;
    Object.keys(st.officers || {}).forEach(function (n) {
      var o = st.officers[n];
      if (!o) return;
      o.treasures = treasuresOf(st, n);
      o.tb = treasureBonus(st, n);
    });
    Object.keys(st.factions || {}).forEach(function (fid) {
      st.factions[fid].treasures = vaultOf(st, fid);
    });
  }
  /* 보물의 주인을 바꿈 — {holder:장수} / {vault:세력} / {} 미발견 */
  function setTreasure(st, id, opts) {
    var s = treasureState(st, id);
    s.holder = (opts && opts.holder) || null;
    s.vault = (opts && opts.vault) || null;
    syncTreasureCaches(st);
    return s;
  }
  /* 장수의 실제 능력치 — 기본값 + 보유 보물 보정 */
  function baseStatOf(name, key) {
    var o = SG3.OFF[name];
    return o && typeof o[key] === 'number' ? o[key] : 0;
  }
  function effStat(st, o, key) {
    var name = typeof o === 'string' ? o : (o && o.name);
    if (!name) return 0;
    var base = baseStatOf(name, key);
    if (!st) return base;
    var os = st.officers ? st.officers[name] : null;
    var tb = os && os.tb ? os.tb : null;
    if (!tb) {
      if (!st.treasures) return base;
      tb = treasureBonus(st, name);
    }
    if (tb && tb[key]) base += tb[key];
    return base;
  }
  /* 새 게임·옛 세이브 — 역사적 소유자에게 보물을 배정하고 나머지는 미발견으로 둔다 */
  function initTreasures(st) {
    if (!st) return 0;
    if (!st.treasures || typeof st.treasures !== 'object') st.treasures = {};
    var given = 0;
    (SG3.TREASURE_LIST || []).forEach(function (t) {
      var cur = st.treasures[t.id];
      if (cur && (cur.holder || cur.vault)) return;        // 이미 누군가 지니고 있다
      var pick = null;
      if (!t.fromYear || (st.year || 190) >= t.fromYear) {
        (t.owners || []).forEach(function (nm) {
          if (pick) return;
          var o = st.officers ? st.officers[nm] : null;
          if (!o) return;
          if (o.status === 'dead' || o.status === 'prisoner') return;
          pick = nm;
        });
      }
      st.treasures[t.id] = { holder: pick, vault: null };
      if (pick) given++;
    });
    syncTreasureCaches(st);
    return given;
  }
  /* 수색·순찰로 미발견 보물 하나를 찾는다 — 찾으면 우리 보물고로 */
  function findTreasure(st, pct, fid) {
    if (!st) return null;
    if (!fid) fid = st.playerFaction;
    var pool = unfoundTreasures(st);
    if (!pool.length) return null;
    if (!roll(pct === undefined ? TRE_SEARCH_PCT : pct)) return null;
    var id = pool[ri(0, pool.length - 1)];
    setTreasure(st, id, { vault: fid });
    return id;
  }
  /* 보물고 → 아군 장수에게 수여 (무료, 충성 +20~25) */
  function grantTreasure(st, id, officerName) {
    var t = treDef(id);
    if (!t) return fail('그런 보물이 없다.');
    var s = treasureState(st, id);
    if (s.vault !== st.playerFaction) return fail(id + '은(는) 우리 보물고에 없다.');
    var o = st.officers[officerName];
    if (!o || o.status !== 'active' || o.faction !== st.playerFaction) return fail('우리 장수에게만 내릴 수 있다.');
    if (s.holder === officerName) return fail(officerName + '이(가) 이미 지니고 있다.');
    var inc = ri(GIFT_LOYAL_MIN, GIFT_LOYAL_MAX);
    setTreasure(st, id, { holder: officerName });
    o.loyalty = clamp(o.loyalty + inc, 0, 100);
    return {
      ok: true, action: 'giftTreasure', officer: officerName, treasure: id, loyalty: inc,
      msg: '💎 ' + officerName + '에게 ' + id + '을(를) 내렸다 — ' + t.effects + ' · 충성 +' + inc + ' (현재 ' + o.loyalty + ')'
    };
  }
  /* 장수가 지닌 보물을 보물고로 회수 (무료, 충성 -12) */
  function recallTreasure(st, id, officerName) {
    var t = treDef(id);
    if (!t) return fail('그런 보물이 없다.');
    var s = treasureState(st, id);
    if (s.holder !== officerName) return fail(officerName + '이(가) ' + id + '을(를) 지니고 있지 않다.');
    var o = st.officers[officerName];
    if (!o) return fail('장수 정보가 없다.');
    setTreasure(st, id, { vault: st.playerFaction });
    o.loyalty = clamp(o.loyalty - RECALL_LOYAL, 0, 100);
    return {
      ok: true, action: 'recallTreasure', officer: officerName, treasure: id, loyalty: -RECALL_LOYAL,
      msg: '💎 ' + officerName + '에게서 ' + id + '을(를) 회수했다 — 충성 -' + RECALL_LOYAL + ' (현재 ' + o.loyalty + ')'
    };
  }
  /* 보물 도감 — 보물별 현재 상태(보유자·보물고·미발견) */
  function treasureDoc(st) {
    var out = [];
    (SG3.TREASURE_LIST || []).forEach(function (t) {
      var s = st && st.treasures ? treasureState(st, t.id) : { holder: null, vault: null };
      var rec = { id: t.id, kind: t.kind, icon: t.icon, effects: t.effects, desc: t.desc, status: 'unfound', holder: null, faction: null, factionName: '', city: null, ours: false };
      if (s.holder) {
        var o = st.officers[s.holder] || {};
        var f = o.faction ? st.factions[o.faction] : null;
        rec.status = 'holder';
        rec.holder = s.holder;
        rec.faction = o.faction || null;
        rec.factionName = f ? f.name : '재야';
        rec.city = o.city || null;
        rec.ours = o.faction === st.playerFaction;
      } else if (s.vault) {
        var fv = st.factions[s.vault];
        rec.status = 'vault';
        rec.faction = s.vault;
        rec.factionName = fv ? fv.name : '?';
        rec.ours = s.vault === st.playerFaction;
      }
      out.push(rec);
    });
    return out;
  }

  /* ---------- 세율 계산 ---------- */
  function taxLabel(rate) {
    var best = TAX_STEPS[0], bd = 999;
    TAX_STEPS.forEach(function (x) { var d = Math.abs(x - rate); if (d < bd) { bd = d; best = x; } });
    return TAX_LABEL[best];
  }
  /* 나라(세력) 기본 세율 */
  function factionRateOf(st, fid) {
    var f = st && st.factions ? st.factions[fid || st.playerFaction] : null;
    return (f && typeof f.taxRate === 'number') ? f.taxRate : TAX_DEFAULT;
  }
  /* 성의 실효 세율 — 성 개별 설정이 없으면 나라 세율 */
  function taxRateOf(st, cityName) {
    var c = st && st.cities ? st.cities[cityName] : null;
    if (!c) return TAX_DEFAULT;
    if (typeof c.taxRate === 'number' && c.taxRate > 0) return c.taxRate;
    return factionRateOf(st, c.owner);
  }
  /* 수입 배수 — 50%가 1.0, 100%가 2.0 */
  function taxFactor(rate) { return clamp(rate === undefined ? TAX_DEFAULT : rate, 10, 150) / 50; }
  /* 세율에 따른 매달 민충 변화의 평균값 (50% = 0) */
  function taxOrderDelta(rate) {
    return Math.round((TAX_DEFAULT - clamp(rate === undefined ? TAX_DEFAULT : rate, 10, 150)) / 20 * 2);
  }
  /* 실제 적용되는 민충 변화 — 낮은 세율은 +2~3, 높은 세율은 -2~3, 가혹은 -5~6 */
  function taxOrderRoll(rate) {
    var d = taxOrderDelta(rate);
    if (d > 0) return d + ri(0, 1);
    if (d < 0) return d - ri(0, 1);
    return 0;
  }
  /* 세율을 바꾸면 1월 금·7월 쌀 수입과 민충이 어떻게 되는지 미리 보기 */
  function taxPreview(st, cityName, rate) {
    var c = st.cities[cityName];
    if (!c) return null;
    var r = (rate === undefined || rate === null) ? taxRateOf(st, cityName) : rate;
    var tf = taxFactor(r), o = c.order / 100;
    var pf = popFactor(cityPop(c));
    return {
      rate: r,
      label: taxLabel(r),
      pop: cityPop(c),
      popFactor: Math.round(pf * 100) / 100,
      gold: Math.round(c.comm * o * HARVEST_GOLD_K * tf * pf),     // 1월 금 수확
      food: Math.round(c.land * o * HARVEST_FOOD_K * tf * pf),     // 7월 쌀 수확
      monthly: Math.round(c.comm * o / 16 * tf * pf),              // 매달 기본 금수입
      order: taxOrderDelta(r)
    };
  }
  function setTax(st, opts) {
    opts = opts || {};
    var rate = Math.round(opts.rate);
    if (!(rate > 0) || rate > 100) return fail('세율은 1~100 사이로 정해야 한다.');
    if (opts.scope === 'city') {
      var c = st.cities[opts.city];
      if (!c) return fail('성을 골라라.');
      if (c.owner !== st.playerFaction) return fail('우리 성이 아니다.');
      if (opts.inherit) {
        c.taxRate = null;
        return { ok: true, msg: c.name + ' — 성 개별 세율을 지우고 나라 세율(' + taxRateOf(st, c.name) + '%)을 따른다.', action: 'tax' };
      }
      c.taxRate = rate;
      return { ok: true, msg: c.name + ' 세율 ' + rate + '%(' + taxLabel(rate) + ') — 이 성에만 적용된다.', action: 'tax' };
    }
    var f = st.factions[st.playerFaction];
    if (!f) return fail('세력 정보가 없다.');
    f.taxRate = rate;
    return { ok: true, msg: f.name + ' 나라 세율을 ' + rate + '%(' + taxLabel(rate) + ')로 정했다. 성 개별 설정이 없는 성에 적용된다.', action: 'tax' };
  }

  /* ---------- 도시 기본값 ---------- */
  function basePop(land, comm) { return 30000 + land * 40 + comm * 20; }

  /* ---------- 인구 ----------
     성의 인구는 ①세금(1월 금·7월 쌀) ②징병량·최대 병력 ③순찰(민충)의 쌀 소모에 영향을 준다.
     대도시는 세수가 많고 병사를 많이 뽑을 수 있지만, 백성을 달래는 데 쌀이 더 든다. */
  var POP_REF = 200000;                 // 세금 계수 기준 인구
  var POP_TAX_MIN = 0.65, POP_TAX_MAX = 1.55;
  var POP_DRAFT_REF = 160000;           // 징병 계수 기준 인구
  var POP_DRAFT_MIN = 20000;            // 이보다 적으면 징병 불가
  function popOf(c) { return c && typeof c.pop === 'number' && c.pop > 0 ? Math.round(c.pop) : 0; }
  /* 인구 → 세금 계수 (인구 20만 = 1.0, 0.65~1.55배) */
  function popFactor(pop) { return clamp((pop || 0) / POP_REF, POP_TAX_MIN, POP_TAX_MAX); }
  /* 세이브에 pop 이 없을 때(옛 세이브) 쓸 값 — 토지·상업으로 추정 */
  function cityPop(c) { return popOf(c) || basePop((c && c.land) || 400, (c && c.comm) || 400); }
  /* 순찰(민충 상승)에 드는 쌀 — 인구 10만당 1,500석, 최소 500석 (82차 — 군량 10배 스케일업) */
  function patrolFood(c) { return Math.max(500, Math.round(cityPop(c) / 1000 * 15)); }
  /* 인구 자연 증감 — 민충이 높고 평화로우면 늘고, 재해·민란 뒤에는 준다
     popBonus(%) — 청낭서 같은 보물을 지닌 태수가 있으면 성장이 그만큼 빨라진다 */
  function growPop(c, popBonus) {
    var p = popOf(c) || cityPop(c);
    if (!(p > 0)) return;
    var g;
    if (c.recentDisaster > 0) g = -ri(2, 6) / 1000;          // 재해 직후 — 유민이 흩어진다
    else if (c.order >= 70) g = ri(20, 50) / 10000;          // 0.2~0.5%
    else if (c.order >= 55) g = ri(5, 20) / 10000;           // 0.05~0.2%
    else if (c.order < 30) g = -ri(2, 6) / 10000;            // 민심 이반 — 조금씩 줄어든다
    else g = 0;
    if (g === 0) return;
    if (popBonus > 0 && g > 0) g = g * (1 + popBonus / 100);
    c.pop = Math.max(5000, Math.round(p * (1 + g)));
  }
  /* 성 태수가 지닌 보물의 인구 성장 보정 (%) */
  function popGrowBonus(st, c) {
    if (!st || !c || !c.gov) return 0;
    var g = st.officers ? st.officers[c.gov] : null;
    var tb = g && g.tb ? g.tb : null;
    return tb && tb.pop ? tb.pop : 0;
  }
  /* 최대 병력 — 토지 규모와 인구(20%) 중 작은 쪽.
     인구 13만 미만의 작은 성은 인구가 병력의 한계가 되고, 그보다 큰 성은 토지 규모가 한계다. */
  function maxTroops(c) {
    var byLand = 18000 + c.land * 12;
    var pop = popOf(c);
    if (!pop) return byLand;
    return Math.max(8000, Math.min(byLand, Math.round(pop * 0.2)));
  }
  function cityGold(c) { return Math.round(c.comm * 2.0); }
  function cityFood(c) { return Math.round(c.land * 42); }   // 82차 — 초기 군량 10배 (land × 4.2 → land × 42)

  /* ============================================================
     78차 — 세력 연대기 (천하통일까지의 역사)
     humanFactions(st)가 걸어온 주요 사건을 st.chronicle 에 구조화해 남긴다.
     각 항목: { fid, ym, y, m, kind, text, imp }
       kind — 'start' | 'capture' | 'battle' | 'recruit' | 'title' | 'emperor' | 'ally' | 'unify'
     옛 세이브는 chronicle: [] 로 이관한다. 최대 CHRONICLE_MAX(40)건,
     넘치면 중요도(imp)가 낮은 항목부터 덜어 낸다(거병·통일은 지우지 않는다).
     ============================================================ */
  var CHRONICLE_MAX = 40;
  var CHRON_NOTABLE = 90;        // 유명 장수 기준 — 무력·지력·정치·매력 중 하나라도 90 이상
  function josa(name, withJong, withoutJong) {
    var s = String(name === undefined || name === null ? '' : name).replace(/\s+$/, '');
    if (!s) return withJong;
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return withJong;
    return ((c - 0xAC00) % 28) ? withJong : withoutJong;
  }
  function chronList(st) {
    if (!st) return [];
    if (Object.prototype.toString.call(st.chronicle) !== '[object Array]') st.chronicle = [];
    return st.chronicle;
  }
  function chronYm(st) { return st.year + '년 ' + st.month + '월'; }
  function pruneChronicle(st) {
    var list = chronList(st);
    while (list.length > CHRONICLE_MAX) {
      var idx = -1, low = 1e9;
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (!e || e.kind === 'start' || e.kind === 'unify') continue;
        var imp = typeof e.imp === 'number' ? e.imp : 3;
        if (imp <= low) { low = imp; idx = i; }   /* 같은 중요도면 나중 항목부터 덜어 낸다 — 이야기의 처음(거병·초기 점령)을 남긴다 */
      }
      if (idx < 0) break;
      list.splice(idx, 1);
    }
  }
  function chronAdd(st, fid, kind, text, imp) {
    if (!st || !fid || !st.factions || !st.factions[fid] || !text) return null;
    var list = chronList(st);
    /* 같은 달 · 같은 세력 · 같은 내용의 중복은 남기지 않는다 */
    for (var i = list.length - 1; i >= 0; i--) {
      var e = list[i];
      if (!e) continue;
      if (e.y !== st.year || e.m !== st.month) break;
      if (e.fid === fid && e.kind === kind && e.text === text) return null;
    }
    var rec = { fid: fid, ym: chronYm(st), y: st.year, m: st.month, kind: kind, text: String(text),
      imp: (typeof imp === 'number' ? imp : 3) };
    list.push(rec);
    pruneChronicle(st);
    return rec;
  }
  function notableOfficer(name) {
    var b = SG3.OFF[name];
    if (!b) return false;
    return (b.force || 0) >= CHRON_NOTABLE || (b.intel || 0) >= CHRON_NOTABLE ||
      (b.pol || 0) >= CHRON_NOTABLE || (b.charm || 0) >= CHRON_NOTABLE;
  }
  function chronStartText(st, fid) {
    var sc = SG3.scenario(st.scenario) || {};
    var f = st.factions[fid] || {};
    return (sc.title || (st.startYear + '년')) + ' — ' + (f.ruler || '') + '군, ' + (f.capital || '') +
      '에서 천하를 향한 깃발을 올리다';
  }
  /* 거병 기록 — 아직 없으면 넣는다(멀티플레이에서 사람 군주 전원에게 한 번씩) */
  function chronAddStart(st, fid) {
    if (!st || !fid || !st.factions || !st.factions[fid]) return null;
    var list = chronList(st);
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].fid === fid && list[i].kind === 'start') return list[i];
    var sy = (typeof st.startYear === 'number') ? st.startYear : st.year;
    var sm = (typeof st.startMonth === 'number') ? st.startMonth : 1;
    var rec = { fid: fid, ym: sy + '년 ' + sm + '월', y: sy, m: sm, kind: 'start',
      text: chronStartText(st, fid), imp: 10 };
    list.push(rec);
    pruneChronicle(st);
    return rec;
  }
  function ensureChronicleStart(st) {
    if (!st || !st.factions) return;
    humanFactions(st).forEach(function (fid) { chronAddStart(st, fid); });
  }
  /* 세력 연대기 — fid 를 주면 그 세력 것만, 없으면 전체. 연월 순(같은 달은 기록 순) */
  function chronicleOf(st, fid) {
    var list = chronList(st).slice();
    if (fid) list = list.filter(function (e) { return e && e.fid === fid; });
    var arr = list.map(function (e, i) { return { e: e, i: i }; });
    arr.sort(function (a, b) {
      var ka = (a.e.y || 0) * 12 + (a.e.m || 0), kb = (b.e.y || 0) * 12 + (b.e.m || 0);
      return ka !== kb ? ka - kb : a.i - b.i;
    });
    return arr.map(function (x) { return x.e; });
  }
  /* 천하통일 — 이긴 세력에 통일 기록, 멀티플레이 동료 인간 군주에게는 공동 통일 기록 */
  function chronUnify(st, winnerFid, lastCity) {
    var wf = st.factions[winnerFid] || {};
    var n = citiesOf(st, winnerFid).length;
    chronAdd(st, winnerFid, 'unify', (lastCity || '마지막 성') + ' 함락 — ' + n + '성 천하통일 달성!', 10);
    /* 패스 앤 플레이(한 폰 대전)는 서로 맞붙는 상대라 공동 통일 기록을 남기지 않는다 */
    if (!hotseatOn(st)) {
      humanFactions(st).forEach(function (fid) {
        if (fid === winnerFid || !st.factions[fid]) return;
        chronAdd(st, fid, 'unify', '공동 천하통일 — ' + (wf.name || '') + '군(' + (wf.ruler || '') + ')과 함께 천하를 평정하다', 10);
      });
    }
  }

  /* ---------- 게임 생성 ---------- */
  function newGame(scenarioId, factionId, difficulty, hotseatFactions) {
    var sc = SG3.scenario(scenarioId);
    /* 99차 — 패스 앤 플레이: 2~4개 세력(순서 = 1P·2P·3P·4P)을 사람이 번갈아 조종한다 */
    var hsList = null;
    if (Object.prototype.toString.call(hotseatFactions) === '[object Array]') {
      var seenHs = {};
      hsList = [];
      hotseatFactions.forEach(function (fid) {
        if (hsList.length >= 4 || seenHs[fid]) return;
        var okF = sc.factions.some(function (f) { return f.id === fid; });
        if (!okF) return;
        seenHs[fid] = 1; hsList.push(fid);
      });
      if (hsList.length < 2) hsList = null;
    }
    if (hsList) factionId = hsList[0];
    var st = {
      v: 1,
      scenario: scenarioId,
      startYear: sc.year,          // 이 게임이 시작된 해 — 재야 인물 등장 판정의 기준
      startMonth: sc.month,        // 시작 달 — 명예의 전당 '소요 개월' 계산
      year: sc.year,
      month: sc.month,
      turn: 1,
      playerFaction: factionId,
      hotseat: hsList ? { on: true, factions: hsList.slice(), idx: 0, names: {} } : null,
      phase: 'player',
      factions: {},
      cities: {},
      officers: {},
      log: [],
      allies: {},
      relations: {},        // 세력쌍별 호감도(+)/적대심(−) — -100 ~ +100
      spies: {},            // 밀정 시야 — 성 이름 → 시야가 끝나는 턴
      hotseatSpies: {},     // 99차 — 패스 앤 플레이: 사람 세력별 밀정 시야 { 세력: { 성: 턴 } }
      instigated: {},       // 53차 — 이간전으로 불을 붙인 세력쌍 → 기한 턴
      ambushes: {},         // 76차 — 매복의 독 · 내응: 적 성 이름 → { officer, faction, home, until, since }
      difficulty: (DIFF_MODS[difficulty] ? difficulty : 'normal'),   // 76차 — easy | normal | hard
      pendingBattles: [],
      pendingRevolts: [],
      pendingEnd: false,
      commandLeft: 0,
      stats: { battles: 0, wins: 0, recruited: 0, captured: 0 },
      chronicle: [],         // 78차 — 세력 연대기 (거병 → 천하통일)
      ended: null,
      gloryRecorded: false,
      notices: [],
      eventsDone: {},        // 겪은 역사 이벤트 (peach·diaochan·straw)
      pendingEvents: [],     // 아직 보여 주지 않은 역사 이벤트
      stratBonus: 0,         // 계략 성공률 보너스 (삼고초려)
      saveFoodScale: 10,     // 82차 — 군량 10배 스케일업 세이브 표식 (옛 세이브는 migrate 에서 한 번만 ×10)
      saveFoodPriceScale: 3, // 93차 — 군량 시세 3배 인하 세이브 표식 (옛 세이브는 migrate 에서 한 번만 ÷3)
      /* 68차 — ② 헌제 옹립 · 세력 작위 · 관직 */
      emperorCity: (SG3.EMPEROR_BY_SCENARIO && SG3.EMPEROR_BY_SCENARIO[sc.id]) || null,
      emperorFaction: null,
      offices: {},
      pendingTitle: null,
      pendingEmperor: null,
      /* 84차 — 수명(자연사) · 정전 · 태수 반란 알림 */
      lifespan: lifespanPref(), // 설정에서 끄면 장수 수명(자연사를 쓰지 않는다 (기본 켜짐)
      truces: {},              // 정전 — 세력쌍 → 끝나는 턴
      pendingDeaths: [],       // 이번 달 세상을 떠난 장수 알림
      pendingRebellions: []    // 이번 달 일어난 태수 독립·배반 알림
    };

    sc.factions.forEach(function (f) {
      st.factions[f.id] = {
        id: f.id, name: f.name, color: f.color, ruler: f.ruler,
        alive: true, ai: hsList ? hsList.indexOf(f.id) < 0 : f.id !== factionId, capital: f.cities[0],
        trust: 60, taxRate: TAX_DEFAULT,
        title: 0,              // 68차 — 세력 작위 순번 (0 자사 → 5 황제)
        strategist: null,      // 72차 — 나라의 군사(軍師), 세력당 1명
        generals: []           // 72차 — 장군(將軍), 조건을 갖춘 자 여러 명
      };
    });

    SG3.CITIES.forEach(function (c) {
      st.cities[c.name] = {
        name: c.name, owner: null, officers: [], gov: null, advisor: null,   // 63차 — 임명한 참모
        land: c.land, comm: c.comm, flood: c.flood, def: c.def,
        order: c.order, pop: c.pop, troops: 6000 + Math.round(c.land * 9),
        train: ri(40, 60), gold: cityGold(c), food: cityFood(c),
        wounded: 0,          // 53차 — 부상병: 매달 정산 때 일부가 병력으로 회복
        woundedBase: 0,      // 81차 — 정액법 원금: 최초 발생 부상병 수 (회복은 이 원금 기준 고정량)
        taxRate: null, recentDraft: 0, recentDisaster: 0, lastDisaster: null, revoltLock: 0,
        delegate: 'direct', delegateTarget: null,
        horses: Math.max(10, Math.round(c.land / 14)),
        crossbows: Math.max(8, Math.round(c.comm / 20)),
        heavyCrossbows: Math.max(3, Math.round(c.comm / 55)),
        mk: rollPrices()
      };
    });

    /* 시나리오별 성 사정 — 시대에 따라 황폐하거나 번성한 성 (없으면 기본값 그대로) */
    if (sc.cityMods) {
      Object.keys(sc.cityMods).forEach(function (cn) {
        var m = sc.cityMods[cn], c = st.cities[cn];
        if (!c || !m) return;
        Object.keys(m).forEach(function (k) {
          if (typeof c[k] === 'number' && typeof m[k] === 'number') c[k] = m[k];
        });
        /* 바뀐 토지·상업에 맞춰 초기 금·군량·무기를 다시 잡는다 */
        c.gold = cityGold(c);
        c.food = cityFood(c);
        c.horses = Math.max(10, Math.round(c.land / 14));
        c.crossbows = Math.max(8, Math.round(c.comm / 20));
        c.heavyCrossbows = Math.max(3, Math.round(c.comm / 55));
      });
    }

    /* 90차 — 가상 시나리오 규칙: 어린 나이 허용 · 제외 장수 · 지정 충성/성/군사/우호 */
    var scAllowYoung = sc.allowYoung || [];
    var scExclude = sc.excludeOfficers || [];
    var scIgnoreAge = !!sc.ignoreAge;
    sc.factions.forEach(function (f) {
      f.cities.forEach(function (cn) {
        st.cities[cn].owner = f.id;
        st.cities[cn].troops = 6000 + Math.round(st.cities[cn].land * 11) + 2000;
      });
      var cityList = f.cities.slice();
      var cap = f.cities[0];
      f.officers.forEach(function (on, i) {
        var o = SG3.OFF[on];
        if (!o) return;
        if (scExclude.indexOf(on) >= 0) return;     // 90차 — 가상 시나리오 제외 장수
        if (!scIgnoreAge && st.year - o.birth < 15 && scAllowYoung.indexOf(on) < 0) return;   // 아직 어리다
        var cn2 = i === 0 ? cap : cityList[i % cityList.length];
        st.officers[on] = {
          name: on, faction: f.id, city: cn2,
          loyalty: on === f.ruler ? 100 : clamp(82 + Math.floor(o.charm / 8), 60, 100),
          status: 'active', acted: false, weapon: null, troops: 0,
          train: st.cities[cn2].train          // 소속 성의 훈련도로 시작한다
        };
        if (sc.officerLoyalty && typeof sc.officerLoyalty[on] === 'number') st.officers[on].loyalty = sc.officerLoyalty[on];
        st.cities[cn2].officers.push(on);
      });
      if (sc.factionTrust && typeof sc.factionTrust[f.id] === 'number') st.factions[f.id].trust = sc.factionTrust[f.id];
    });

    (sc.free || []).forEach(function (fr) {
      var o = SG3.OFF[fr.name];
      if (!o) return;
      if (scExclude.indexOf(fr.name) >= 0) return;
      if (!scIgnoreAge && st.year - o.birth < 15 && scAllowYoung.indexOf(fr.name) < 0) return;
      if (st.officers[fr.name]) return;
      st.officers[fr.name] = {
        name: fr.name, faction: null, city: fr.city,
        loyalty: 50, status: 'free', acted: false, found: false, weapon: null, troops: 0,
        train: st.cities[fr.city].train
      };
      st.cities[fr.city].officers.push(fr.name);
    });

    /* 90차 — 가상 시나리오: 특정 장수를 지정한 성으로 옮긴다 (예: 제갈량=한중, 관우=허창) */
    if (sc.officerCity) {
      Object.keys(sc.officerCity).forEach(function (on) {
        var o = st.officers[on], to = st.cities[sc.officerCity[on]];
        if (!o || !to || o.status !== 'active') return;
        if (o.faction && to.owner !== o.faction) return;
        var prev = st.cities[o.city];
        if (prev && prev !== to) prev.officers = prev.officers.filter(function (x) { return x !== on; });
        o.city = to.name;
        if (to.officers.indexOf(on) < 0) to.officers.push(on);
      });
    }
    /* 90차 — 가상 시나리오: 시작부터 임명된 군사(軍師) (예: id 7·11 제갈량) */
    if (sc.strategistByFaction) {
      Object.keys(sc.strategistByFaction).forEach(function (fid) {
        var sn = sc.strategistByFaction[fid];
        if (st.factions[fid] && st.officers[sn] && st.officers[sn].faction === fid && st.officers[sn].status === 'active') {
          st.factions[fid].strategist = sn;
        }
      });
    }

    /* 사용자가 만든 신무장 — 고른 성에 재야(또는 우리 세력 장수)로 세운다 */
    var addedCustom = applyCustoms(st);
    if (addedCustom > 0) {
      addLog(st, '✦ 신무장 ' + addedCustom + '명이 천하에 나섰다(만든 장수).');
    }

    /* 76차 — 난이도 보정: AI 세력의 초기 병력·금·군량 (장수 병력 배분 전에 성 병력만 조정)
       하 = 0.85배 · 중 = 1.0배 · 상 = 1.25배, 금·군량은 상 난이도에서만 1.25배 */
    var dm0 = DIFF_MODS[st.difficulty] || DIFF_MODS.normal;
    if (dm0.aiTroops !== 1 || dm0.aiGoldFood !== 1) {
      Object.keys(st.cities).forEach(function (cn) {
        var cc = st.cities[cn];
        if (!cc.owner || (hsList ? hsList.indexOf(cc.owner) >= 0 : cc.owner === factionId)) return;
        if (dm0.aiTroops !== 1) cc.troops = Math.max(0, Math.round(cc.troops * dm0.aiTroops));
        if (dm0.aiGoldFood !== 1) {
          cc.gold = Math.round(cc.gold * dm0.aiGoldFood);
          cc.food = Math.round(cc.food * dm0.aiGoldFood);
        }
      });
    }

    // 태수 임명 — 모든 성에 태수를 두고, 플레이어는 뒤에 '임명'으로 바꿀 수 있다
    autoGovernors(st);

    /* 보물 — 역사적 소유자에게 배정하고, 이 시나리오에 없는 보물은 미발견으로 둔다 */
    initTreasures(st);

    // 각 성의 병력을 장수들에게 맡긴다 (예비 20%는 성에 남긴다)
    SG3.CITIES.forEach(function (c) { autoAssignCity(st, st.cities[c.name], 0.8); });

    /* 68차 — 헌제 소재 성을 처음부터 가진 세력이 헌제를 옹립하고 있다 */
    if (st.emperorCity && st.cities[st.emperorCity] && st.cities[st.emperorCity].owner) {
      st.emperorFaction = st.cities[st.emperorCity].owner;
    }
    /* 68차 — 시작 시점에 이미 조건을 채운 세력의 작위 (보통 190·194는 자사) */
    Object.keys(st.factions).forEach(function (fid) {
      if (st.factions[fid].alive) st.factions[fid].title = eligibleTitleRank(st, fid);
    });

    st.commandLeft = commandPoints(st);
    if (hsList) {
      /* 99차 — 패스 앤 플레이: 사람 군주별 표시 이름(1P · 조조군 …) */
      st.hotseat.factions.forEach(function (fid, i) {
        st.hotseat.names[fid] = (i + 1) + 'P · ' + (st.factions[fid].name || '') + '군';
      });
      addLog(st, sc.year + '년 ' + sc.month + '월 — ' + sc.title + '. ' +
        hsList.map(function (fid) { return st.factions[fid].name + '군'; }).join(' · ') +
        '의 군주들이 한 폰을 돌려 쓰며 천하에 나아간다.');
    } else {
      addLog(st, sc.year + '년 ' + sc.month + '월 — ' + sc.title + '. ' + st.factions[factionId].name + '의 군주가 되어 천하에 나아간다.');
    }
    /* 시작하자마자 일어나는 역사 이벤트 (190년 도원결의 등) */
    tickHistoryEvents(st);
    /* 78차 — 세력 연대기: 거병 (패스 앤 플레이는 사람 군주 전원) */
    if (hsList) ensureChronicleStart(st); else chronAddStart(st, factionId);
    /* 90차 — 가상 시나리오 도입 연대기 기록 */
    if (sc.chronicleIntro) {
      var introFids = hsList ? hsList : [factionId];
      introFids.forEach(function (ifd) { chronAdd(st, ifd, 'virtual', sc.chronicleIntro, 9); });
      addLog(st, '📜 ' + sc.chronicleIntro);
    }
    /* 84차 — 장수마다 수명(자연사 시점)을 정해 둔다 (결정론적 — 이름 해시 기반) */
    ensureOfficerLifeAll(st, true);
    return st;
  }

  /* ---------- 조회 ---------- */
  function citiesOf(st, fid) {
    var out = [];
    SG3.CITIES.forEach(function (c) {
      var cc = st.cities[c.name];
      if (cc.owner === fid) out.push(cc);
    });
    return out;
  }
  function officersOf(st, cityName) {
    var out = [];
    var c = st.cities[cityName];
    if (!c) return out;
    c.officers.forEach(function (on) {
      var o = st.officers[on];
      if (o && o.status === 'active') out.push(o);
    });
    return out;
  }
  /* 72차 — 세력 전체의 현역 장수 (직위 임명 자격자 계산용) */
  function factionOfficers(st, fid) {
    var out = [];
    Object.keys(st.officers || {}).forEach(function (n) {
      var o = st.officers[n];
      if (o && o.status === 'active' && o.faction === fid) out.push(o);
    });
    return out;
  }
  /* ---------- 70차 — 행동 가능 장수 ----------
     이번 달 아직 행동하지 않은 우리 세력의 현역 장수.
     74차 — 명령력(행정력 한도)이 없어졌으므로 이 수가 곧 이번 달 남은 행동 수다.
       · playableOfficersOf(st, cityName) — 그 성에서 이번 달 아직 행동할 수 있는 장수 목록
       · factionPlayableCount(st) — 보유한 모든 성을 합친 행동 가능 장수 수 */
  function playableOfficersOf(st, cityName) {
    var out = [];
    var c = st && st.cities ? st.cities[cityName] : null;
    if (!c) return out;
    c.officers.forEach(function (on) {
      var o = st.officers[on];
      if (o && o.status === 'active' && o.faction === st.playerFaction && !o.acted) out.push(o);
    });
    return out;
  }
  function factionPlayableCount(st) {
    if (!st) return 0;
    var n = 0;
    citiesOf(st, st.playerFaction).forEach(function (c) {
      n += playableOfficersOf(st, c.name).length;
    });
    return n;
  }
  function troopsOf(st, name) {
    var o = st.officers[name];
    return (o && typeof o.troops === 'number') ? Math.max(0, Math.round(o.troops)) : 0;
  }
  /* 성 안 장수들이 맡은 병력 합계 (성이 가진 장수 전부) */
  function assignedOf(st, cityName) {
    var c = st.cities[cityName];
    if (!c) return 0;
    var t = 0;
    c.officers.forEach(function (on) {
      var o = st.officers[on];
      if (o && o.status === 'active' && o.faction === c.owner) t += troopsOf(st, on);
    });
    return Math.round(t);
  }
  /* 아직 장수에게 맡기지 않은 예비병력 */
  function reserveOf(st, cityName) {
    var c = st.cities[cityName];
    if (!c) return 0;
    return Math.max(0, Math.round(c.troops) - assignedOf(st, cityName));
  }
  /* 92차 — 도시의 '표시용' 훈련도: 배정 병력 + 예비병력 훈련도를 병력 수로 가중평균.
     · city.train(예비병력 훈련도)과 장수별 o.train(부대 훈련도)을 병력 수로 가중 평균한다.
     · city.train 자체는 건드리지 않는다(징병·배정 희석 등 내부 계산은 종전대로 city.train).
     · 병력이 하나도 없으면 null — UI 에서는 '—' 로 보여 준다. */
  function cityTrainAvg(st, cityName) {
    var c = st && st.cities ? st.cities[cityName] : null;
    if (!c) return null;
    var rsv = Math.max(0, Math.round(reserveOf(st, cityName)));
    var num = rsv * (typeof c.train === 'number' ? c.train : 0), den = rsv;
    officersOf(st, cityName).forEach(function (o) {
      if (c.owner && o.faction !== c.owner) return;
      var tr = troopsOf(st, o.name);
      if (tr <= 0) return;
      num += tr * trainOf(st, o.name);
      den += tr;
    });
    if (den <= 0) return null;
    return Math.round(num / den);
  }
  /* ---------- 훈련도 (장수별 + 성 예비병력) ----------
     · o.train  — 그 장수가 맡은 병사들의 훈련도 (전투력·화살 수에 바로 걸린다)
     · c.train  — 성에 남은 예비병력의 훈련도
     · 징병하면 새로 뽑힌 병사(훈련 25)가 예비에 섞여 c.train 이 희석되고,
       병력을 장수에게 맡기거나 거둘 때는 병력 수로 가중 평균해 두 훈련도가 어긋나지 않게 한다. */
  function trainOf(st, name) {
    var o = st && st.officers ? st.officers[name] : null;
    /* 89차 N9 — 훈련도는 소수(부동소수점) 그대로 보관한다. 화면 표시에서만 반올림한다. */
    if (o && typeof o.train === 'number' && isFinite(o.train)) return clamp(o.train, 0, 100);
    if (o && o.city && st.cities && st.cities[o.city] && typeof st.cities[o.city].train === 'number') {
      return clamp(st.cities[o.city].train, 0, 100);
    }
    return C.TRAIN_DEFAULT;
  }
  /* 병력 n1(훈련 t1) + n2(훈련 t2) 를 섞었을 때의 훈련도 — 병력 수로 가중 평균
     89차 N9 — 반올림하지 않고 소수 그대로 돌려준다(반복 분할·병합의 반올림 오차 누적 방지). */
  function blendTrain(t1, n1, t2, n2) {
    var a = Math.max(0, Number(n1) || 0), b = Math.max(0, Number(n2) || 0);
    if (a + b <= 0) return clamp(Number(t1) || 0, 0, 100);
    var v = (clamp(Number(t1) || 0, 0, 100) * a + clamp(Number(t2) || 0, 0, 100) * b) / (a + b);
    return clamp(v, 0, 100);
  }
  function setTrain(st, name, v) {
    var o = st && st.officers ? st.officers[name] : null;
    if (!o) return null;
    o.train = clamp(Number(v) || 0, 0, 100);
    return o.train;
  }
  /* o.train 이 없는 장수(옛 세이브·새로 합류한 장수)를 소속 성의 훈련도로 채운다 */
  function seedTrain(st, cityName) {
    if (!st || !st.officers) return 0;
    var n = 0, names = cityName ? Object.keys(st.officers).filter(function (k) {
      return st.officers[k] && st.officers[k].city === cityName;
    }) : Object.keys(st.officers);
    names.forEach(function (k) {
      var o = st.officers[k];
      if (!o || typeof o.train === 'number') return;
      o.train = trainOf(st, k);
      n++;
    });
    return n;
  }
  /* 장수 병력 합계가 성 병력을 넘지 않게 맞춘다 */
  function normalizeCity(st, c) {
    if (!c) return;
    var sum = 0, list = [];
    c.officers.forEach(function (on) {
      var o = st.officers[on];
      if (o && o.status === 'active' && o.faction === c.owner && o.troops > 0) { list.push(o); sum += o.troops; }
    });
    var cap = Math.max(0, Math.round(c.troops));
    if (sum <= cap || !sum) return;
    var k = cap / sum, acc = 0;
    list.forEach(function (o, i) {
      var t = i === list.length - 1 ? cap - acc : Math.floor(o.troops * k);
      o.troops = Math.max(0, t);
      acc += t;
    });
  }
  /* ---------- 장수 소속 성 명단 정리 ----------
     전투·퇴각·등용·군주 교체가 겹치면 성의 officers 명단과 장수의 city 가
     어긋날 수 있다(명단에만 남거나, 명단에서 빠지거나). 장수의 city 를 기준으로
     명단을 다시 맞추고, 비활성(포로·재야·사망) 장수의 병력을 0으로 만든다.
     기존 순서는 그대로 두고 빠진 사람만 뒤에 붙인다. */
  function syncOfficerCities(st) {
    if (!st || !st.cities || !st.officers) return 0;
    var fixed = 0;
    var byCity = {};
    Object.keys(st.officers).forEach(function (on) {
      var o = st.officers[on];
      if (!o || !o.city || !st.cities[o.city]) return;
      if (o.status === 'dead' || o.status === 'prisoner' || o.status === 'executed' || o.status === 'ambush') return;
      if (!byCity[o.city]) byCity[o.city] = [];
      byCity[o.city].push(on);
    });
    Object.keys(st.cities).forEach(function (cn) {
      var c = st.cities[cn];
      var want = byCity[cn] || [];
      var cur = c.officers || [];
      var list = [];
      cur.forEach(function (n) { if (want.indexOf(n) >= 0 && list.indexOf(n) < 0) list.push(n); });
      want.forEach(function (n) { if (list.indexOf(n) < 0) list.push(n); });
      var same = list.length === cur.length;
      if (same) {
        for (var i = 0; i < cur.length; i++) { if (cur[i] !== list[i]) { same = false; break; } }
      }
      if (!same) { c.officers = list; fixed++; }
    });
    Object.keys(st.officers).forEach(function (on) {
      var o = st.officers[on];
      /* 76차 — 잠입(ambush) 장수는 자기 부대를 지니고 성 안에서 기다리므로 병력을 치우지 않는다 */
      if (o && o.status !== 'active' && o.status !== 'ambush' && o.troops > 0) { o.troops = 0; fixed++; }
    });
    return fixed;
  }

  /* ---------- 병력 배치와 훈련도 ----------
     병력을 한 장수에게 맡기거나 거둘 때, 옮겨 가는 병사의 훈련도가 가중 평균으로 섞인다.
     · 늘리기 : 예비병력의 훈련도(c.train)를 가져온다
     · 줄이기 : 맡았던 병사의 훈련도(o.train)가 예비로 돌아가 c.train 을 바꿔 놓는다 */
  function assignTroops(st, c, o, val) {
    if (!c || !o) return 0;
    var before = troopsOf(st, o.name);
    val = Math.max(0, Math.round(val));
    if (val === before) { o.troops = val; return val; }
    var rsvN = Math.max(0, reserveOf(st, c.name));      // 내 병력은 이미 배치된 것으로 계산된다
    var rsvT = clamp(typeof c.train === 'number' ? c.train : C.TRAIN_DEFAULT, 0, 100);   // 89차 N9 — 소수 그대로
    if (val > before) {
      /* 예비에서 데려온 병력의 훈련도가 섞인다 (남은 예비의 훈련도는 그대로) */
      var add = val - before;
      o.train = blendTrain(trainOf(st, o.name), before, rsvT, add);
    } else {
      /* 거둔 병력이 예비로 돌아가 예비 훈련도를 가중 평균한다 */
      var out = before - val;
      c.train = blendTrain(rsvT, rsvN, trainOf(st, o.name), out);
    }
    o.troops = val;
    return val;
  }

  /* 성 병력을 장수들에게 고루 맡긴다 (무관·육지가 높을수록 조금 더) */
  function autoAssignCity(st, c, ratio) {
    if (!c) return;
    var offs = [];
    c.officers.forEach(function (on) {
      var o = st.officers[on];
      if (o && o.status === 'active' && o.faction === c.owner) offs.push(o);
    });
    var total = Math.max(0, Math.round(c.troops));
    if (!offs.length || total <= 0) return;
    var give = Math.round(total * (ratio === undefined ? 0.8 : ratio));
    var wsum = 0, w = [], i;
    for (i = 0; i < offs.length; i++) {
      var ww = 0.6 + (effStat(st, offs[i].name, 'force') + effStat(st, offs[i].name, 'land')) / 130;
      w.push(ww); wsum += ww;
    }
    var acc = 0;
    for (i = 0; i < offs.length; i++) {
      var t = i === offs.length - 1 ? give - acc : Math.floor(give * w[i] / wsum);
      offs[i].troops = Math.max(0, t);
      acc += t;
    }
  }

  /* ---------- 태수 (성마다 한 명) ----------
     새 게임·성 점령·태수 공석·옛 세이브 로드 때, 성에 소속 장수가 있으면
     군주(그 성에 있으면 우선) 또는 정치·지력이 가장 높은 장수를 태수로 앉힌다.
     이미 그 성에 앉은 태수는 건드리지 않아 플레이어가 '임명'으로 바꾼 것이 유지된다. */
  function govScore(st, name) {
    return effStat(st, name, 'pol') * 2 + effStat(st, name, 'intel') + effStat(st, name, 'charm') * 0.5;
  }
  function govSeatedIn(st, c) {
    if (!c || !c.gov) return false;
    var g = st.officers[c.gov];
    if (!g) return false;
    if (g.status !== 'active') return false;
    if (g.faction !== c.owner) return false;
    return g.city === c.name;
  }
  function autoGovCity(st, c) {
    if (!c) return false;
    if (!c.owner) { if (c.gov) { c.gov = null; return true; } return false; }
    var f = st.factions[c.owner];
    if (!f) return false;
    if (govSeatedIn(st, c)) return false;
    var pick = null, best = null;
    officersOf(st, c.name).forEach(function (o) {
      if (o.faction !== c.owner) return;
      if (f.ruler === o.name) pick = o.name;              // 군주가 이 성에 있으면 우선
      var b = SG3.OFF[o.name];
      if (!b) return;
      var sc = govScore(st, o.name);
      if (!best || sc > best.sc || (sc === best.sc && o.name < best.name)) best = { name: o.name, sc: sc };
    });
    if (!pick) pick = best ? best.name : null;
    if (c.gov === pick) return false;
    c.gov = pick;
    return true;
  }
  /* 모든 성의 태수를 채운다 — 바뀐 성 수를 돌려준다
     63차 — 다 채운 뒤 마지막에 '영토 1개 → 태수는 군주' 규칙을 다시 맞춘다.
     (autoGovCity 가 군주가 그 성에 없을 때 다른 장수를 앉히므로, 규칙이 마지막에 이겨야 한다) */
  function autoGovernors(st) {
    if (!st || !st.cities) return 0;
    var n = 0;
    Object.keys(st.cities).forEach(function (cn) {
      if (autoGovCity(st, st.cities[cn])) n++;
    });
    n += enforceGovernance(st);          /* 63차 — 마지막에 영토 1개 규칙 */
    return n;
  }

  /* ---------- 태수 위임 (성 단위 자동 운영) ----------
     성이 많아지면 일일이 명령을 내리기 어렵다. 성마다 위임 방식을 정해 두면
     매달 그 성의 금·군량만 써서 태수가 알아서 일한다 (플레이어 명령력은 쓰지 않는다).
       direct   직할     — 군주가 직접 명령한다 (기본값)
       civil    내정 위주 — 치수·개간·상업·순찰
       military 군사 위주 — 징병·훈련·보수·인재 수색
       supply   보조 위주 — 목표 성으로 금·병량·예비병을 정기 수송 */
  var DELEG_MODES = ['direct', 'civil', 'military', 'supply'];
  var DELEG_LABEL = { direct: '직할', civil: '내정', military: '군사', supply: '보조' };
  var DELEG_DESC = {
    direct: '군주가 직접 명령을 내린다 (기본)',
    civil: '치수 → 개간 → 상업 → 순찰',
    military: '징병 → 훈련 → 보수 → 인재 수색',
    supply: '목표 성으로 금·병량·예비병을 정기 수송'
  };
  var DELEG_MAX_ACTS = 2;                 // 위임 성이 한 달에 처리하는 일 수
  var DELEG_REPAIR_GOLD = 50;             // 보수 비용 (군사 위임) — 63차 금 소비 절반 (100 → 50)
  /* 보조 위임 — 이만큼은 성에 남기고, 남는 것의 이 비율만 보낸다 */
  var DELEG_SUPPLY = {
    gold: 300, food: 5000, troops: 600,    // 82차 — 병량 최소 방어선 500 → 5,000 (군량 10배)
    goldRate: 0.5, foodRate: 0.5, troopRate: 0.4
  };

  function isDelegMode(m) { return DELEG_MODES.indexOf(m) >= 0; }
  /* 성의 실효 위임 방식 — 값이 이상하거나 보조인데 목표가 없으면 직할 */
  function delegOf(c) {
    if (!c || !isDelegMode(c.delegate)) return 'direct';
    if (c.delegate === 'supply' && !c.delegateTarget) return 'direct';
    return c.delegate;
  }
  function delegTargetOf(st, c) {
    if (typeof c === 'string') c = st.cities[c];
    if (!c || delegOf(c) !== 'supply') return null;
    var t = c.delegateTarget ? st.cities[c.delegateTarget] : null;
    return t ? t.name : null;
  }
  /* 배지 문구 — [직할] [위임:내정] [위임:군사] [위임:보조→안정] */
  function delegTag(st, c) {
    var m = delegOf(c);
    if (m === 'direct') return '직할';
    if (m === 'supply') return '위임:보조→' + (delegTargetOf(st, c) || '?');
    return '위임:' + DELEG_LABEL[m];
  }
  function resetDelegation(c) {
    if (!c) return false;
    var was = delegOf(c) !== 'direct' || !!c.delegateTarget;
    c.delegate = 'direct';
    c.delegateTarget = null;
    return was;
  }
  /* 성 주인이 바뀌었을 때 — 그 성의 위임과 그 성을 목표로 삼던 보조 위임을 모두 푼다 */
  function dropDelegations(st, cityName) {
    var dropped = [];
    if (!st || !st.cities) return dropped;
    Object.keys(st.cities).forEach(function (cn) {
      var c = st.cities[cn];
      if (!c) return;
      if (cn === cityName) { if (resetDelegation(c)) dropped.push(cn); return; }
      if (c.delegate === 'supply' && c.delegateTarget === cityName) {
        c.delegate = 'direct';
        c.delegateTarget = null;
        dropped.push(cn);
      }
    });
    return dropped;
  }
  /* 전선(국경) 성 — 다른 세력의 성과 맞닿은 우리 성 */
  function isFrontierCity(st, name) {
    var c = st.cities[name];
    if (!c || c.owner !== st.playerFaction) return false;
    var far = SG3.city(name);
    var out = false;
    ((far && far.adj) || []).forEach(function (n) {
      var t = st.cities[n];
      if (!t || !t.owner) return;
      if (t.owner === st.playerFaction) return;
      if (isAlly(st, st.playerFaction, t.owner)) return;
      out = true;
    });
    return out;
  }
  /* 위임 현황 목록 — 한자리에서 확인·변경 (전선 성을 먼저) */
  function delegationsOf(st) {
    var out = [];
    citiesOf(st, st.playerFaction).forEach(function (c) {
      out.push({
        name: c.name, mode: delegOf(c), label: delegTag(st, c),
        target: delegTargetOf(st, c), gov: c.gov || null,
        officers: officersOf(st, c.name).length,
        frontier: isFrontierCity(st, c.name),
        gold: Math.round(c.gold), food: Math.round(c.food), troops: Math.round(c.troops)
      });
    });
    out.sort(function (a, b) {
      if (a.frontier !== b.frontier) return a.frontier ? -1 : 1;
      return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
    });
    return out;
  }
  /* 위임 설정 — 명령력을 쓰지 않는다 */
  function setDelegation(st, cityName, mode, targetCity) {
    var c = st.cities[cityName];
    if (!c) return fail('성을 골라라.');
    if (c.owner !== st.playerFaction) return fail('우리 성에만 위임을 정할 수 있다.');
    if (!isDelegMode(mode)) return fail('위임 방식을 골라라.');
    if (mode === 'supply') {
      var t = targetCity ? st.cities[targetCity] : null;
      if (!t) return fail('수송할 목표 성을 골라라.');
      if (t.name === c.name) return fail('이 성 자신에게는 수송할 수 없다.');
      if (t.owner !== st.playerFaction) return fail('목표 성은 우리 세력의 성이어야 한다.');
      c.delegate = 'supply';
      c.delegateTarget = t.name;
      return {
        ok: true, action: 'delegate',
        msg: '📋 ' + c.name + ' — 태수에게 보조를 맡겼다. 매달 ' + t.name + '(으)로 금·병량·예비병을 보낸다.'
      };
    }
    c.delegate = mode;
    c.delegateTarget = null;
    return {
      ok: true, action: 'delegate',
      msg: mode === 'direct'
        ? '📋 ' + c.name + ' — 직할로 되돌렸다. 군주가 직접 명령한다.'
        : '📋 ' + c.name + ' — 태수에게 ' + DELEG_LABEL[mode] + ' 위주로 맡겼다. 매달 성 자금으로 알아서 일한다.'
    };
  }

  /* 위임 성이 일할 장수 — 태수를 우선하고, 없으면 그 성에서 가장 알맞은 장수 */
  function delegOfficer(st, c, mode) {
    var best = null, bs = -1;
    officersOf(st, c.name).forEach(function (o) {
      if (o.faction !== c.owner) return;
      var b = SG3.OFF[o.name];
      if (!b) return;
      var sc;
      if (mode === 'military') sc = effStat(st, o.name, 'force') + effStat(st, o.name, 'land') + effStat(st, o.name, 'pol') * 0.3;
      else if (mode === 'supply') sc = effStat(st, o.name, 'pol') + effStat(st, o.name, 'charm') * 0.5;
      else sc = govScore(st, o.name);
      if (c.gov === o.name) sc += 1000;                       // 태수가 있으면 태수가 한다
      if (sc > bs || (sc === bs && best && o.name < best)) { bs = sc; best = o.name; }
    });
    return best ? officerObj(st, best) : null;
  }

  /* 내정 위임 — 성 자금으로 치수 → 개간 → 상업 → 순찰 (월 1~2건) */
  function delegCivil(st, c, off) {
    var acts = [];
    var plan = [];
    if (SG3.isRiver(c.name) && c.flood < 900) plan.push('flood');
    if (c.land < C.LAND_MAX) plan.push('land');          /* 94차 — 위임 개간 상한 3,000 */
    if (c.comm < C.COMM_MAX) plan.push('comm');          /* 94차 — 위임 상업 상한 3,000 */
    if (c.order < 90) plan.push('patrol');
    for (var i = 0; i < plan.length && acts.length < DELEG_MAX_ACTS; i++) {
      var k = plan[i], a = null;
      if (k === 'patrol') {
        var pf = patrolFood(c);
        if (c.gold < C.GOLD_PATROL || c.food <= 0) continue;
        c.gold -= C.GOLD_PATROL;
        var spent = pf, ratio = 1;
        if (c.food < pf) { spent = Math.floor(c.food); ratio = pf > 0 ? spent / pf : 0; c.food = 0; }
        else c.food -= pf;
        var rp = Math.max(1, Math.round((2 + Math.floor((off.charm + off.pol) / 70)) * ratio));
        c.order = clamp(c.order + rp, 0, 100);
        c.def = clamp(c.def + 1, 0, C.DEF_MAX);
        a = { k: 'patrol', d: '민충 +' + rp + ' (쌀 ' + spent + '석)' };
      } else {
        if (c.gold < C.GOLD_DEV) continue;
        c.gold -= C.GOLD_DEV;
        var bonus = off.trait === '내정' ? 1 : 0;
        if (k === 'flood') {
          var rf = 1 + Math.floor((off.pol + off.intel) / 150) + bonus;
          c.flood = clamp(c.flood + rf, 0, C.FLOOD_MAX);
          c.def = clamp(c.def + 1, 0, C.DEF_MAX);
          a = { k: 'flood', d: '치수 +' + rf + ' (치수 ' + c.flood + ')' };
        } else if (k === 'land') {
          var rl = 1 + Math.floor((off.pol + off.land) / 130) + bonus;
          c.land = clamp(c.land + rl, 0, C.LAND_MAX);
          a = { k: 'land', d: '개간 +' + rl + ' (토지 ' + c.land + ')' };
        } else {
          var rc = 1 + Math.floor((off.pol + off.intel) / 140) + bonus;
          c.comm = clamp(c.comm + rc, 0, C.COMM_MAX);
          a = { k: 'comm', d: '상업 +' + rc + ' (상업 ' + c.comm + ')' };
        }
      }
      if (a) acts.push(a);
    }
    return acts;
  }

  /* 군사 위임 — 징병 → 훈련 → 보수 → 인재 수색 (월 1~2건) */
  function delegMilitary(st, c, off) {
    var acts = [];
    /* 징병 — 민충 60 이상, 금·병량이 있고 병력 한계에 닿지 않았을 때 */
    if (c.order >= 60 && c.gold >= C.GOLD_RECRUIT && c.food >= C.FOOD_RECRUIT) { /* 65차: C.GOLD_RECRUIT 75 */
      var cap = maxTroops(c), ppl = cityPop(c);
      if (ppl >= POP_DRAFT_MIN && c.troops < cap) {
        var popR = clamp(ppl / POP_DRAFT_REF, 0.55, 1.5);
        var r = Math.floor((900 + off.pol * 16 + off.charm * 8) * (c.order / 100) *
          (0.8 + Math.random() * 0.5) * popR);
        r = Math.min(r, cap - c.troops, Math.max(0, ppl - 15000));
        if (r > 0) {
          c.gold -= C.GOLD_RECRUIT;
          c.food = Math.max(0, c.food - C.FOOD_RECRUIT);
          var rsvAI = reserveOf(st, c.name);
          c.pop = ppl - r;
          c.troops += r;
          c.order = clamp(c.order - 2, 0, 100);
          c.train = blendTrain(c.train, rsvAI, C.RECRUIT_TRAIN, r);
          c.recentDraft = 3;
          acts.push({ k: 'recruit', d: '징병 ' + r + '명 (병력 ' + c.troops + ')' });
        }
      }
    }
    if (acts.length < DELEG_MAX_ACTS && c.train < 95) {
      var rt = 3 + Math.floor((off.force + off.land) / 90);
      c.train = clamp(c.train + rt, 0, 100);
      if (off.name) setTrain(st, off.name, trainOf(st, off.name) + rt);   // 태수 부대도 함께 조련된다
      acts.push({ k: 'train', d: '훈련 +' + rt + ' (예비 훈련 ' + Math.round(c.train) + ' · ' + off.name + ' ' + Math.round(trainOf(st, off.name)) + ')' });
    }
    if (acts.length < DELEG_MAX_ACTS && c.def < 95 && c.gold >= DELEG_REPAIR_GOLD) {
      c.gold -= DELEG_REPAIR_GOLD;
      c.def = clamp(c.def + 2, 0, C.DEF_MAX);
      acts.push({ k: 'repair', d: '보수 방어 +2 (방어 ' + c.def + ')' });
    }
    if (acts.length < DELEG_MAX_ACTS) {
      var found = null;
      c.officers.forEach(function (on) {
        var o = st.officers[on];
        if (!found && o && o.status === 'free' && !o.found) found = on;
      });
      if (found) {
        st.officers[found].found = true;
        acts.push({ k: 'search', d: '수색 — 재야 ' + found + ' 발견' });
        notice(st, c.name + ' 수색 — 재야 인재 ' + found + ' 발견');
      }
    }
    return acts;
  }

  /* 보조 위임 — 최소 방어선을 남긴 여유분의 절반(병력 40%)을 목표 성으로 */
  function delegSupply(st, c) {
    var t = c.delegateTarget ? st.cities[c.delegateTarget] : null;
    if (!t || t.owner !== st.playerFaction || t.name === c.name) return [];
    var g = Math.floor(Math.max(0, Math.floor(c.gold) - DELEG_SUPPLY.gold) * DELEG_SUPPLY.goldRate);
    var f = Math.floor(Math.max(0, Math.floor(c.food) - DELEG_SUPPLY.food) * DELEG_SUPPLY.foodRate);
    var tr = Math.floor(Math.max(0, reserveOf(st, c.name) - DELEG_SUPPLY.troops) * DELEG_SUPPLY.troopRate);
    if (g <= 0 && f <= 0 && tr <= 0) return [];
    c.gold = Math.max(0, c.gold - g);
    c.food = Math.max(0, c.food - f);
    t.gold += g;
    t.food += f;
    if (tr > 0) {
      c.troops = Math.max(0, c.troops - tr);
      t.troops += tr;
    }
    return [{ k: 'supply', d: '금 ' + fmtNum(g) + ' · 병량 ' + fmtNum(f) + (tr > 0 ? ' · 병력 ' + fmtNum(tr) : '') + ' → ' + t.name, gold: g, food: f, troops: tr }];
  }

  function delegNames(list, n) {
    var names = list.map(function (e) { return e.city; });
    if (names.length <= n) return names.join('·');
    return names.slice(0, n).join('·') + ' 외 ' + (names.length - n) + '성';
  }
  /* 월간 위임 보고 한 줄 */
  function delegSummary(rep) {
    var parts = [];
    ['civil', 'military', 'supply'].forEach(function (m) {
      var es = (rep.entries || []).filter(function (e) { return e.mode === m; });
      if (!es.length) return;
      if (m === 'supply') {
        var g = 0, f = 0, t = 0;
        es.forEach(function (e) {
          e.acts.forEach(function (a) { g += a.gold || 0; f += a.food || 0; t += a.troops || 0; });
        });
        var tg = [];
        es.forEach(function (e) { if (e.target && tg.indexOf(e.target) < 0) tg.push(e.target); });
        parts.push('보조 ' + es.length + '성→' + tg.slice(0, 2).join('·') + (tg.length > 2 ? ' 외 ' + (tg.length - 2) : '') +
          '(금 ' + fmtNum(g) + '·병량 ' + fmtNum(f) + (t > 0 ? '·병력 ' + fmtNum(t) : '') + ')');
      } else {
        var n = 0;
        es.forEach(function (e) { n += e.acts.length; });
        parts.push(DELEG_LABEL[m] + ' ' + delegNames(es, 3) + '(' + n + '건)');
      }
    });
    return '📋 위임 보고 — ' + parts.join(' · ');
  }

  /* 월초 자동 실행 — completeMonth()에서 플레이어 턴이 끝날 때 한 번 */
  function runDelegations(st) {
    var rep = {
      year: st ? st.year : null, month: st ? st.month : null,
      entries: [], cleared: [], counts: { civil: 0, military: 0, supply: 0 },
      sent: { gold: 0, food: 0, troops: 0 }
    };
    if (!st || st.ended || !st.cities || !st.factions[st.playerFaction]) return rep;
    /* 77차 — 멀티플레이: 사람이 맡은 모든 세력의 위임을 실행한다 (솔로는 playerFaction 하나) */
    humanFactions(st).forEach(function (fid) {
      if (!st.factions[fid] || !st.factions[fid].alive) return;
      citiesOf(st, fid).forEach(function (c) {
        var mode = delegOf(c);
        if (mode === 'direct') {
          if (c.delegate !== 'direct' || c.delegateTarget) resetDelegation(c);
          return;
        }
        if (mode === 'supply') {
          var oldT = c.delegateTarget;
          var t = oldT ? st.cities[oldT] : null;
          if (!t || t.owner !== fid || t.name === c.name) {
            resetDelegation(c);
            rep.cleared.push({ city: c.name, target: oldT || null });
            addLog(st, '📋 ' + c.name + ' 위임 해제 — 목표 성 ' + (oldT || '—') + '이(가) 우리 손을 떠나 직할로 돌아갔다.');
            notice(st, c.name + ' 위임 해제 — ' + (oldT || '목표 성') + '을(를) 잃었다');
            return;
          }
        }
        var off = delegOfficer(st, c, mode);
        if (!off) return;                        // 태수도 행동할 장수도 없으면 아무 일도 못 한다
        var acts = mode === 'civil' ? delegCivil(st, c, off)
          : (mode === 'military' ? delegMilitary(st, c, off) : delegSupply(st, c));
        if (!acts.length) return;
        normalizeCity(st, c);                    // 병력을 보냈으면 장수 몫도 맞춘다
        rep.entries.push({
          city: c.name, mode: mode, officer: off.name,
          target: c.delegateTarget || null, acts: acts
        });
        rep.counts[mode] = (rep.counts[mode] || 0) + 1;
        if (mode === 'supply') {
          acts.forEach(function (a) {
            rep.sent.gold += a.gold || 0;
            rep.sent.food += a.food || 0;
            rep.sent.troops += a.troops || 0;
          });
        }
      });
    });
    if (rep.entries.length) addLog(st, delegSummary(rep));
    st.delegationReport = rep;
    return rep;
  }

  function officerObj(st, name) {
    var o = st.officers[name];
    if (!o) return null;
    var base = SG3.OFF[name];
    var tb = o.tb || treasureBonus(st, name);
    var tre = (o.treasures || treasuresOf(st, name)).slice();
    var obj = {
      name: name,
      force: base.force + (tb.force || 0), intel: base.intel + (tb.intel || 0),
      pol: base.pol + (tb.pol || 0), charm: base.charm + (tb.charm || 0),
      land: base.land + (tb.land || 0), water: base.water + (tb.water || 0),
      /* 보물 보정을 빼고 본 원래 능력치 — 화면에 '무력 95(+5)' 로 보여 줄 때 쓴다 */
      baseForce: base.force, baseIntel: base.intel, basePol: base.pol,
      baseCharm: base.charm, baseLand: base.land, baseWater: base.water,
      tb: tb, treasures: tre,
      duel: tb.duel || 0, strat: tb.strat || 0, move: tb.move || 0, retreat: tb.retreat || 0,
      recruit: tb.recruit || 0, diplo: tb.diplo || 0, orderBonus: tb.order || 0,
      patrolBonus: tb.patrol || 0, popGrow: tb.pop || 0,
      birth: base.birth, trait: base.trait,
      faction: o.faction, city: o.city, loyalty: o.loyalty,
      status: o.status, acted: o.acted, weapon: o.weapon || null,
      train: trainOf(st, name),
      /* 68차 — 관직과 최대 병력 상한 (기본 12,000 + 관직 증원) */
      office: (officeOf(st, name) || {}).n || null,
      officeKey: (officeOf(st, name) || {}).k || null,
      cap: officerCap(st, name),
      age: st.year - base.birth
    };
    return obj;
  }
  function rulerOf(st, fid) {
    var f = st.factions[fid];
    if (!f) return null;
    return officerObj(st, f.ruler) || { name: f.ruler, charm: 70, pol: 60, force: 60, intel: 60 };
  }
  function commandPoints(st) {
    /* 74차 — 정통 턴제 전략 방식: 행정력 한도 없이 우리 세력의 현역 장수 전원이
       한 달에 한 번씩 행동한다(1명당 월 1회). commandPoints 는 화면·호환용
       '우리 세력 전체 현역 장수 수'를 돌려준다(최소 1). */
    var n = factionOfficers(st, st.playerFaction).length;
    return Math.max(1, n);
  }
  function aliveFactions(st) {
    var out = [];
    Object.keys(st.factions).forEach(function (k) {
      if (st.factions[k].alive) out.push(st.factions[k]);
    });
    return out;
  }
  /* 77차 — 멀티플레이(같이하기): 사람이 직접 조종하는 세력 목록.
     솔로(또는 옛 세이브)는 언제나 [playerFaction] 하나뿐이라 예전 동작과 똑같다.
     각 기기는 자기 st.playerFaction 을 자기 세력으로 두고 엔진을 쓰고,
     방장(Host)만 AI 턴·월말 처리를 한다 — 그때 '사람 세력'을 AI 에서 빼야 한다. */
  function humanFactions(st) {
    if (st && st.mp && st.mp.on && st.mp.players) {
      var out = [], seen = {};
      var pids = (st.mp.order && st.mp.order.length) ? st.mp.order : Object.keys(st.mp.players);
      pids.forEach(function (pid) {
        var p = st.mp.players[pid];
        if (p && p.fid && !seen[p.fid]) { seen[p.fid] = 1; out.push(p.fid); }
      });
      if (out.length) return out;
    }
    /* 99차 — 패스 앤 플레이(한 폰 2~4인): 한 폰을 돌려 쓰는 사람 세력 전부.
       살아 있는 세력만 돌려주고(탈락한 사람 세력은 AI 턴·알림·연대기에서 빠진다),
       아직 세력이 만들어지기 전(생성 도중)이나 전멸 직후에는 원래 목록을 그대로 돌려준다. */
    if (hotseatOn(st)) {
      var hsOut = [];
      st.hotseat.factions.forEach(function (fid) {
        if (st.factions && st.factions[fid] && st.factions[fid].alive) hsOut.push(fid);
      });
      if (hsOut.length) return hsOut;
      return st.hotseat.factions.slice();
    }
    return (st && st.playerFaction) ? [st.playerFaction] : [];
  }
  function isHumanFaction(st, fid) {
    return !!fid && humanFactions(st).indexOf(fid) >= 0;
  }
  /* ============================================================
     99차 — 패스 앤 플레이(핫시트 · 한 폰 2~4인)
     · st.hotseat = { on, factions:[1P,2P,...], idx, names }
     · st.playerFaction 은 언제나 '지금 폰을 들고 있는 사람'의 세력이라
       명령·시야·밀정 안개·연대기·패배 판정이 기존 구조 그대로 그 사람 기준으로 돈다.
     · 모든 사람 세력이 한 달을 마치면 그때만 기존 endTurn(AI 턴·월말 결산)을 돌린다.
     ============================================================ */
  function hotseatOn(st) {
    return !!(st && st.hotseat && st.hotseat.on && Object.prototype.toString.call(st.hotseat.factions) === '[object Array]' && st.hotseat.factions.length >= 2);
  }
  function isHotseatFaction(st, fid) {
    return !!(hotseatOn(st) && fid && st.hotseat.factions.indexOf(fid) >= 0);
  }
  function hotseatPlayers(st) {
    if (!hotseatOn(st)) return [];
    return st.hotseat.factions.map(function (fid, i) {
      var f = st.factions[fid] || {};
      return { fid: fid, pnum: i + 1, name: f.name || '', ruler: f.ruler || '', color: f.color || '#d6a24a',
        label: (i + 1) + 'P · ' + (f.name || '') + '군',
        alive: !!(f.alive && citiesOf(st, fid).length > 0) };
    });
  }
  function hotseatAlive(st) {
    if (!hotseatOn(st)) return [];
    var out = [];
    st.hotseat.factions.forEach(function (fid) {
      var f = st.factions[fid];
      if (f && f.alive && citiesOf(st, fid).length > 0) out.push(fid);
    });
    return out;
  }
  function hotseatCurrentIdx(st) {
    if (!hotseatOn(st)) return -1;
    var n = st.hotseat.factions.length;
    var idx = st.hotseat.idx;
    if (typeof idx !== 'number' || idx < 0 || idx >= n) {
      idx = st.hotseat.factions.indexOf(st.playerFaction);
      if (idx < 0) idx = 0;
    }
    st.hotseat.idx = idx;
    return idx;
  }
  /* 현재 차례 플레이어를 생존한 사람 세력으로 맞춘다 (저장본·탈락 뒤 복구용) */
  function hotseatSync(st) {
    if (!hotseatOn(st)) return null;
    var alive = hotseatAlive(st);
    if (!alive.length) return st.playerFaction;
    var order = st.hotseat.factions;
    var idx = hotseatCurrentIdx(st);
    if (alive.indexOf(order[idx]) < 0) {
      var cur = order.indexOf(st.playerFaction);
      if (alive.indexOf(st.playerFaction) >= 0) idx = cur;
      else {
        idx = -1;
        for (var i = cur + 1; i < order.length; i++) { if (alive.indexOf(order[i]) >= 0) { idx = i; break; } }
        if (idx < 0) for (var j = 0; j < order.length; j++) { if (alive.indexOf(order[j]) >= 0) { idx = j; break; } }
      }
      st.hotseat.idx = idx;
    }
    st.playerFaction = order[st.hotseat.idx];
    return st.playerFaction;
  }
  /* 이번 달 첫 차례로 되돌린다 (달 넘김 뒤·월말 결산 직전) */
  function hotseatFirstPlayer(st) {
    if (!hotseatOn(st)) return null;
    var alive = hotseatAlive(st);
    var order = st.hotseat.factions;
    var pick = alive.length ? order.indexOf(alive[0]) : 0;
    st.hotseat.idx = pick >= 0 ? pick : 0;
    st.playerFaction = order[st.hotseat.idx];
    st.commandLeft = commandPoints(st);
    return st.playerFaction;
  }
  /* 지금 차례가 이번 달 마지막 사람 세력인가 */
  function hotseatIsLast(st) {
    if (!hotseatOn(st)) return true;
    var alive = hotseatAlive(st);
    if (!alive.length) return true;
    return alive[alive.length - 1] === st.playerFaction;
  }
  /* 턴 넘기기 — 다음 생존 사람 세력에게 차례를 넘긴다(월은 그대로).
     이미 이번 달 마지막이면 wrapped:true 와 함께 endTurn(AI 턴·월말 결산)을 실행한다. */
  function hotseatAdvance(st) {
    if (!hotseatOn(st)) return { ok: false, msg: '패스 앤 플레이가 아니다.' };
    if (st.ended) return { ok: false, msg: '게임이 끝났다.' };
    var alive = hotseatAlive(st);
    if (!alive.length) return { ok: false, msg: '남은 사람 세력이 없다.' };
    var order = st.hotseat.factions;
    var cur = order.indexOf(st.playerFaction);
    if (cur < 0) cur = hotseatCurrentIdx(st);
    var nextIdx = -1;
    for (var i = cur + 1; i < order.length; i++) { if (alive.indexOf(order[i]) >= 0) { nextIdx = i; break; } }
    if (nextIdx < 0) {
      /* 모든 생존 사람 세력이 이번 달 차례를 마쳤다 → AI 턴 + 월말 결산 */
      var r = endTurn(st);
      if (!r.ok) return r;
      return { ok: true, wrapped: true, r: r, fid: st.playerFaction, idx: hotseatCurrentIdx(st) };
    }
    st.hotseat.idx = nextIdx;
    st.playerFaction = order[nextIdx];
    st.notices = [];            /* 앞사람의 개인 알림을 다음 사람에게 넘기지 않는다 */
    st.commandLeft = commandPoints(st);
    return { ok: true, wrapped: false, fid: st.playerFaction, idx: nextIdx };
  }
  /* 패스 앤 플레이 전용 저장 칸 — 싱글 슬롯·자동저장·같이하기 저장과 완전히 분리 */
  var HOTSEAT_KEY = 'samgukji3_hotseat_save';
  var HOTSEAT_META_KEY = 'samgukji3_hotseat_meta';
  function hotseatMetaOf(st) {
    var players = hotseatPlayers(st);
    var cur = null;
    players.forEach(function (p) { if (p.fid === st.playerFaction) cur = p; });
    var sc = SG3.scenario(st.scenario);
    return {
      savedAt: new Date().toISOString(), title: sc ? sc.title : '',
      year: st.year, month: st.month, turn: st.turn,
      count: st.hotseat.factions.length, players: players,
      current: cur ? cur.label : '', currentFid: st.playerFaction, idx: hotseatCurrentIdx(st)
    };
  }
  function hotseatSave(st) {
    if (!hotseatOn(st)) return false;
    var meta = hotseatMetaOf(st);
    if (!writeKey(HOTSEAT_KEY, JSON.stringify(st))) return false;
    writeKey(HOTSEAT_META_KEY, JSON.stringify(meta));
    return true;
  }
  function hotseatSaveInfo() {
    var raw = readKey(HOTSEAT_KEY);
    if (!raw) return { exists: false, meta: null };
    var meta = null;
    var mraw = readKey(HOTSEAT_META_KEY);
    if (mraw) { try { meta = JSON.parse(mraw); } catch (e) { meta = null; } }
    if (!meta) {
      var s = parseRaw(raw);
      if (!s || !hotseatOn(s)) return { exists: false, meta: null };
      meta = hotseatMetaOf(s);
      meta.savedAt = null; meta.derived = 1;
    }
    return { exists: true, meta: meta };
  }
  function hotseatLoad() {
    var raw = readKey(HOTSEAT_KEY);
    if (!raw) return null;
    var s = parseRaw(raw);
    if (!s) return null;
    s = migrate(s);
    if (!hotseatOn(s)) return null;
    hotseatSync(s);
    return s;
  }
  function hotseatDelete() {
    dropKey(HOTSEAT_KEY);
    dropKey(HOTSEAT_META_KEY);
    return !readKey(HOTSEAT_KEY);
  }
  function power(st, fid) {
    var t = 0;
    /* 방어 효과는 300까지만 세력 전투력에 반영 — 보수로 3,000까지 쌓아도 힘 계산은 폭주하지 않는다 */
    citiesOf(st, fid).forEach(function (c) { t += c.troops + Math.min(c.def || 0, 300) * 20; });
    return t;
  }
  function allyKey(a, b) { return a < b ? a + ':' + b : b + ':' + a; }
  function isAlly(st, a, b) {
    var k = allyKey(a, b);
    return st.allies[k] && st.allies[k] > st.turn;
  }
  function setAlly(st, a, b, turns) {
    st.allies[allyKey(a, b)] = st.turn + turns;
  }
  function relation(st, a, b) {
    if (isAlly(st, a, b)) return '동맹';
    return relLabel(relOf(st, a, b));
  }

  /* ---------- 세력 관계 — 호감도(+) / 적대심(−) ----------
     st.relations['세력A:세력B'] = -100(원한) ~ +100(맹우).
     값이 없으면 두 세력의 trust(기본 60)에서 뽑아 쓰고, setRel 이 두 trust 도 함께 맞춘다.
     선물·원조·공동 공격은 올리고, 선전포고·동맹 파기·공격은 내린다. 외교 창이 이 값을 보여 준다. */
  function relKey(a, b) { return allyKey(a, b); }
  function relState(st) {
    if (!st.relations || typeof st.relations !== 'object') st.relations = {};
    return st.relations;
  }
  function relOf(st, a, b) {
    if (!st || !a || !b) return 0;
    if (a === b) return 100;
    var rl = relState(st), k = relKey(a, b);
    if (typeof rl[k] === 'number') return rl[k];
    var fa = st.factions ? st.factions[a] : null, fb = st.factions ? st.factions[b] : null;
    var ta = fa && typeof fa.trust === 'number' ? fa.trust : 60;
    var tb = fb && typeof fb.trust === 'number' ? fb.trust : 60;
    return clamp(Math.round((ta + tb) / 2) - 50, -100, 100);
  }
  function setRel(st, a, b, v) {
    if (!st || !a || !b || a === b) return relOf(st, a, b);
    var val = clamp(Math.round(v), -100, 100);
    relState(st)[relKey(a, b)] = val;
    /* 옛 코드·AI 가 읽는 trust 도 같은 방향으로 맞춰 둔다 (50 = 중립) */
    [a, b].forEach(function (fid) {
      var f = st.factions ? st.factions[fid] : null;
      if (f) f.trust = clamp(50 + Math.round(val / 2), 0, 100);
    });
    return val;
  }
  function relAdd(st, a, b, d) { return setRel(st, a, b, relOf(st, a, b) + d); }
  function relLabel(v) {
    if (v >= 70) return '맹우';
    if (v >= 40) return '우호';
    if (v >= 15) return '친선';
    if (v > -15) return '중립';
    if (v > -40) return '경계';
    if (v > -70) return '적대';
    return '원한';
  }

  /* ---------- 53차 — 이간전(구호탄랑) · 부상병 ---------- */
  function instigateState(st) {
    if (!st.instigated || typeof st.instigated !== 'object') st.instigated = {};
    return st.instigated;
  }
  /* 이간전으로 불을 붙인 세력쌍 — 기한이 남아 있으면 그 기한 턴, 아니면 0 */
  function instigateUntil(st, a, b) {
    if (!st || !st.instigated || !a || !b || a === b) return 0;
    var u = st.instigated[relKey(a, b)];
    return (typeof u === 'number' && u > st.turn) ? u : 0;
  }
  /* 두 세력이 국경을 맞대고 있는가 — 한쪽 성의 이웃 성을 다른 쪽이 가지고 있으면 참 */
  function factionsBorder(st, a, b) {
    if (!st || !st.cities || !a || !b || a === b) return false;
    var ca = citiesOf(st, a);
    for (var i = 0; i < ca.length; i++) {
      var meta = SG3.city(ca[i].name);
      var adj = (meta && meta.adj) || [];
      for (var j = 0; j < adj.length; j++) {
        var t = st.cities[adj[j]];
        if (t && t.owner === b) return true;
      }
    }
    return false;
  }
  /* 이간전 성공률 (%) — 지력·매력 기반, 두 군주가 똑똑할수록 들통나기 쉽다 */
  function instigateChance(st, officerName, fa, fb) {
    var off = officerObj(st, officerName);
    if (!off || !st.factions || !st.factions[fa] || !st.factions[fb]) return 0;
    var ra = rulerOf(st, fa), rb = rulerOf(st, fb);
    var ia = ra ? effStat(st, ra.name, 'intel') : 50;
    var ib = rb ? effStat(st, rb.name, 'intel') : 50;
    var ch = 25 + Math.floor(off.intel * 0.4) + Math.floor(off.charm * 0.25) +
      (off.trait === '모략' ? 20 : 0) + (st.stratBonus || 0) - Math.floor((ia + ib) / 12);
    return clamp(ch, 8, 92);
  }
  /* 성의 부상병 회복률 — 기본 30% + 민충·태수 정치력 비례 (15% ~ 60%) */
  function woundedHealRate(st, c) {
    if (!c) return 0;
    var gov = (c.gov && st && st.officers && st.officers[c.gov]) ? effStat(st, c.gov, 'pol') : 50;
    var rate = WOUNDED_HEAL_BASE + ((c.order || 0) - 50) / 500 + (gov - 50) / 1000;
    return clamp(rate, 0.15, 0.60);
  }
  /* ============================================================
     81차 — 부상병 정액법
     · 정률법(매달 남은 부상병 × 회복률)에서는 부상병이 줄수록 회복량도 줄어 달마다 달라졌다.
     · 이제 **최초 발생 부상병 원금(c.woundedBase)** 기준의 고정량을 매달 회복한다.
       heal = min(c.wounded, max(50, round(원금 × 회복률)))
     · 전투로 부상병이 새로 생기면 원금 = 그 시점의 총 부상병(남은 부상병 + 신규).
     · c.wounded 가 0이 되면 c.woundedBase 도 0으로 초기화한다.
     · 옛 세이브는 migrate 에서 c.woundedBase = c.wounded 로 채운다.
     ============================================================ */
  function woundedBaseOf(c) {
    if (!c) return 0;
    var w = Math.max(0, Math.round(c.wounded || 0));
    if (w <= 0) return 0;
    var b = c.woundedBase;
    if (typeof b !== 'number' || !isFinite(b) || b <= 0) return w;
    return Math.round(b);
  }
  /* 부상병 추가 — 새 원금은 이 시점의 총 부상병(남은 부상병 + 신규) */
  function addWounded(c, added) {
    if (!c) return 0;
    var add = Math.round(Number(added) || 0);
    if (add <= 0) {
      if (c.woundedBase === undefined) c.woundedBase = Math.max(0, Math.round(c.wounded || 0));
      return Math.max(0, Math.round(c.wounded || 0));
    }
    var cur = Math.max(0, Math.round(c.wounded || 0));
    c.wounded = cur + add;
    c.woundedBase = c.wounded;       // 원금 갱신 — 남은 부상병 + 신규
    return c.wounded;
  }
  /* 98차 — 부상병을 다른 성으로 내보낼 때(이동·수송 100% 동반):
     남은 부상병에는 원금(woundedBase)을 비례해서 남기고, 남은 부상병이 0이면 원금도 0으로 초기화한다.
     (81차 정액법 — 원금은 '최초 발생 부상병'이므로 옮긴 몫만큼 줄어야 남은 성의 회복량이 어긋나지 않는다) */
  function takeWoundedOut(c, mw) {
    if (!c) return 0;
    var w = Math.max(0, Math.round(c.wounded || 0));
    var n = clamp(Math.floor(Number(mw) || 0), 0, w);
    if (n <= 0) return 0;
    var b = woundedBaseOf(c);
    var left = w - n;
    c.wounded = left;
    if (left <= 0) {
      c.wounded = 0;
      c.woundedBase = 0;
    } else {
      var nb = Math.round(b * (left / w));
      c.woundedBase = Math.max(left, Math.min(b, nb));
    }
    return n;
  }
  /* 이번 달 회복량 — 원금 기준 정액 (최소 50명, 남은 부상병을 넘지 않는다) */
  function woundedHealAmount(st, c) {
    if (!c) return 0;
    var w = Math.max(0, Math.round(c.wounded || 0));
    if (w <= 0) return 0;
    var rate = woundedHealRate(st, c);
    var base = woundedBaseOf(c);
    return Math.min(w, Math.max(WOUNDED_HEAL_MIN, Math.round(base * rate)));
  }
  /* 매월 정산 — 성에 주둔한 부상병이 원금 기준 정액(최소 50명)으로 실제 병력(예비병력)에 돌아온다 */
  function healWounded(st) {
    var out = { healed: 0, cities: [] };
    if (!st || !st.cities) return out;
    Object.keys(st.cities).forEach(function (cn) {
      var c = st.cities[cn];
      if (!c || !c.owner) return;
      var w = Math.max(0, Math.round(c.wounded || 0));
      if (w <= 0) { if (c.wounded) c.wounded = 0; c.woundedBase = 0; return; }
      var heal = woundedHealAmount(st, c);
      if (heal <= 0) return;
      c.wounded = w - heal;
      if (c.wounded <= 0) { c.wounded = 0; c.woundedBase = 0; }   // 다 나으면 원금 초기화
      c.troops = Math.max(0, Math.round(c.troops || 0)) + heal;   // 예비병력으로 합류
      out.healed += heal;
      out.cities.push({ name: cn, healed: heal, left: c.wounded, owner: c.owner });
      var line = '🩹 ' + cn + ' 부상병 ' + heal.toLocaleString() + '명이 회복해 병력으로 돌아왔다 (남은 부상병 ' +
        c.wounded.toLocaleString() + ')';
      addLog(st, line);
      if (c.owner === st.playerFaction) notice(st, line);
    });
    return out;
  }

  /* ---------- 밀정 · 첩보 — 타국 성의 사정을 6개월간 엿본다 ----------
     아군 성은 언제나 다 보이고, 타국 성은 밀정에 성공한 뒤 SPY_MONTHS(6)개월만 보인다.
     st.spies[성] = 시야가 끝나는 턴. 그 뒤로는 다시 ??? 로 가려진다. */
  function spyState(st) {
    if (!st.spies || typeof st.spies !== 'object') st.spies = {};
    return st.spies;
  }
  function spyUntil(st, cityName) {
    /* 99차 — 패스 앤 플레이: 밀정 시야는 사람마다 따로다 (1P가 살핀 정보는 2P 차례에 보이지 않는다) */
    if (hotseatOn(st)) {
      var hm = (st.hotseatSpies && st.hotseatSpies[st.playerFaction]) ? st.hotseatSpies[st.playerFaction] : null;
      return (hm && typeof hm[cityName] === 'number') ? hm[cityName] : 0;
    }
    return (st.spies && typeof st.spies[cityName] === 'number') ? st.spies[cityName] : 0;
  }
  function spyVisible(st, cityName) {
    var c = st && st.cities ? st.cities[cityName] : null;
    if (!c) return false;
    if (c.owner === st.playerFaction) return true;
    return spyUntil(st, cityName) > st.turn;
  }
  function spyMonthsLeft(st, cityName) {
    var u = spyUntil(st, cityName);
    return u > st.turn ? u - st.turn : 0;
  }
  function scoutChance(st, cityName, officerName, targetCity) {
    var off = officerObj(st, officerName);
    var tc = st.cities ? st.cities[targetCity] : null;
    if (!off || !tc || !tc.owner || tc.owner === st.playerFaction) return 0;
    var gov = tc.gov ? effStat(st, tc.gov, 'intel') : 50;
    var ch = 45 + Math.floor(off.intel / 3) + (off.trait === '모략' ? 15 : 0) +
      (off.trait === '신속' ? 5 : 0) + Math.floor((off.strat || 0) / 2) - Math.floor(gov / 6);
    return clamp(ch, 10, 95);
  }
  /* ---------- 76차 — 매복의 독 · 내응 (모략) ----------
     우리 장수 1명이 자기 부대를 이끌고 적 성에 거짓 항복해 잠입한다(st.officers[name].status = 'ambush').
     · 성공하면 st.ambushes[적 성] 에 등록된다. 6개월(AMBUSH_MONTHS) 안에 우리가 그 성을 공격하면
       전투 시작 때 "성 안의 {장수}이(가) 내응하여 성문을 열었다!" — 성문 내구 -40%, 적 사기 -20,
       잠입 장수가 공격군 부대로 전장에 합류한다 (전투 후 승리하면 함락 성에, 패하면 본래 성으로 복귀).
     · 그 성이 다른 세력에 넘어가거나 기한이 지나면 첩자는 본래 성으로 돌아온다. */
  function ambushState(st) {
    if (!st.ambushes || typeof st.ambushes !== 'object') st.ambushes = {};
    return st.ambushes;
  }
  function ambushOf(st, cityName) {
    var a = st && st.ambushes ? st.ambushes[cityName] : null;
    if (!(a && typeof a === 'object')) return null;
    /* 99차 — 패스 앤 플레이: 내응 첩자 정보는 심은 사람에게만 보인다 */
    if (hotseatOn(st) && a.faction !== st.playerFaction) return null;
    return a;
  }
  /* 내응 성공률 (%) — 지력·매력·모략 특기, 대상 성 태수의 지력이 높을수록 들통나기 쉽다 */
  function ambushChance(st, officerName, targetCity) {
    var off = officerObj(st, officerName);
    var tc = st.cities ? st.cities[targetCity] : null;
    if (!off || !tc || !tc.owner || tc.owner === st.playerFaction) return 0;
    var gov = tc.gov ? effStat(st, tc.gov, 'intel') : 50;
    var ch = 35 + Math.floor(off.intel / 3) + Math.floor(off.charm / 5) + (off.trait === '모략' ? 20 : 0) +
      (st.stratBonus || 0) - Math.floor(gov / 6);
    return clamp(ch, 10, 95);
  }
  /* 잠입 장수를 풀어 본래 성(없으면 우리의 첫 성)으로 돌려보낸다 — 첩자 부대는 그대로 데리고 온다 */
  function releaseAmbush(st, cityName, why) {
    var A = ambushState(st);
    var ab = A[cityName];
    if (!ab) return null;
    delete A[cityName];
    var o = st.officers ? st.officers[ab.officer] : null;
    if (o && o.status === 'ambush') {
      var home = ab.home && st.cities[ab.home] && st.cities[ab.home].owner === ab.faction ? st.cities[ab.home] : null;
      if (!home) {
        var cs = citiesOf(st, ab.faction);
        home = cs.length ? cs[0] : null;
      }
      if (home) {
        o.status = 'active';
        o.city = home.name;
        o.troops = Math.max(0, Math.round(o.troops || 0));
        home.troops = Math.max(0, Math.round(home.troops || 0)) + o.troops;
        if (home.officers.indexOf(o.name) < 0) home.officers.push(o.name);
        addLog(st, '🕸 매복의 독 — ' + o.name + '이(가) ' + home.name + '(으)로 돌아왔다' + (why ? ' (' + why + ')' : ''));
        if (ab.faction === st.playerFaction) notice(st, '🕸 매복의 독 — ' + o.name + '이(가) ' + home.name + '(으)로 돌아왔다' + (why ? ' — ' + why : ''));
      } else {
        o.status = 'free'; o.faction = null; o.found = true; o.loyalty = 40; o.troops = 0;
      }
    }
    return ab;
  }
  /* 매달 정산 — 기한이 지났거나 성의 주인이 바뀐 내응 첩자를 풀어 준다 */
  function tickAmbushes(st) {
    var A = ambushState(st);
    Object.keys(A).forEach(function (cn) {
      var ab = A[cn], c = st.cities ? st.cities[cn] : null;
      if (!ab || !c) { delete A[cn]; return; }
      var o = st.officers ? st.officers[ab.officer] : null;
      if (!o || o.status !== 'ambush' || o.faction !== ab.faction) { delete A[cn]; return; }
      if (ab.until && st.turn > ab.until) { releaseAmbush(st, cn, '기한 ' + C.AMBUSH_MONTHS + '개월이 지나'); return; }
      if (!c.owner || c.owner === ab.faction) { releaseAmbush(st, cn, '그 성이 이미 우리 땅이 되어'); return; }
      if (ab.ownerAt && c.owner !== ab.ownerAt) { releaseAmbush(st, cn, '그 성이 다른 세력에 넘어가'); return; }
    });
  }
  function addLog(st, text) {
    st.log.push({ y: st.year, m: st.month, t: text });
    if (st.log.length > 200) st.log.shift();
  }
  function notice(st, text) { st.notices.push(text); }

  /* ---------- 명령 실행 ---------- */
  // action: devLand | devComm | devFlood | fortify | patrol | recruit | train | transport |
  //         search | hire | reward | move | appoint | plot | rumor | ally | break | declare |
  //         equip | buyFood | sellFood | buyHorse | buyCrossbow | buyHeavy
  /* 성에서 장수가 하는 명령 — 여러 명을 함께 투입할 수 있다 */
  var CITY_ACTIONS = ['devLand', 'devComm', 'devFlood', 'fortify', 'patrol', 'recruit', 'train', 'search'];
  /* 최대 3명까지 함께 투입하는 내정 — 주 담당 100% + 보조 50%씩 */
  var CREW_ACTIONS = ['devLand', 'devComm', 'devFlood', 'fortify', 'patrol'];
  /* p.officers(배열) 또는 p.officer(하나) → 중복 없는 이름 배열 */
  function crewNames(p) {
    var arr = [];
    if (p && p.officers && p.officers.length) arr = p.officers.slice();
    else if (p && p.officer) arr = [p.officer];
    var out = [];
    arr.forEach(function (n) { if (n && out.indexOf(n) < 0) out.push(n); });
    return out;
  }
  function crewMaxOf(action) { return CREW_ACTIONS.indexOf(action) >= 0 ? C.CREW_MAX : 99; }
  /* ============================================================
     63차 — 내정 금 투입 3단계 (소 · 보통 · 집중)
     · 비용 = (기본 금 + 보조 장수 추가금) × 단계 배율
     · 상승폭 = (여러 장수의 힘을 모은 값) × 같은 배율   ← 금을 두 배 내면 효과도 두 배
     화면(pickCrew)이 버튼에 적는 금액과 실제 차감액이 어긋나지 않도록
     비용·상승폭 계산은 모두 아래 함수들만 쓴다.
     ============================================================ */
  function devLevelByKey(k) {
    for (var i = 0; i < DEV_LEVELS.length; i++) if (DEV_LEVELS[i].k === k) return DEV_LEVELS[i];
    return DEV_LEVELS[1];                        // 모르는 값 → 보통
  }
  function devLevelOf(p) {
    var k = p && (p.level || p.invest);
    return devLevelByKey(k === undefined || k === null ? 'normal' : k);
  }
  /* 내정 한 번의 기본(보통) 금액 — 보조 장수 1명당 추가금 포함 */
  function devBaseCost(action, nCrew) {
    var extra = Math.max(0, (Math.max(1, Math.round(nCrew || 1))) - 1);
    if (action === 'patrol') return C.GOLD_PATROL + C.GOLD_PATROL_CREW * extra;
    return C.GOLD_DEV + C.GOLD_CREW * extra;
  }
  function devGoldCost(action, nCrew, levelKey) {
    var lv = devLevelByKey(levelKey === undefined || levelKey === null ? 'normal' : levelKey);
    return Math.max(1, Math.round(devBaseCost(action, nCrew) * lv.f));
  }
  /* 내정별 상승폭 식 — 장수 하나를 넣으면 그 장수가 낼 몫 (소수 그대로 · 최종 합산·배율 뒤에 한 번만 반올림)
     92차 — 큰 수로 나눠 Math.floor 하던 계단식(합 0~129 가 모두 +1 …)을 능력치에 비례하는 연속식으로 바꿨다.
       · 개간(정치+육지) 합 70 → 2.0 · 110 → 3.3 · 150 → 4.7 · 190 → 6.0 (내정 특성 +1.0)
       · 상업/치수(정치+지력) 합 70 → 1.9 · 130 → 3.8 · 190 → 5.7 (내정 특성 +1.0)
       · 보수(정치+육지) 합 70 → 2.0 · 130 → 4.0 · 190 → 6.0 (내정·견성 특성 +1.0)
       · 순찰(매력+정치) 합 70 → 2.6 · 130 → 4.7 · 190 → 6.9 (+ 관직·특성 보너스) */
  var DEV_GAIN = {
    devLand: function (o) { var s = (o.pol || 0) + (o.land || 0); return 1 + Math.max(0, s - 40) / 30 + (o.trait === '내정' ? 1 : 0); },
    devComm: function (o) { var s = (o.pol || 0) + (o.intel || 0); return 1 + Math.max(0, s - 40) / 32 + (o.trait === '내정' ? 1 : 0); },
    devFlood: function (o) { var s = (o.pol || 0) + (o.intel || 0); return 1 + Math.max(0, s - 40) / 32 + (o.trait === '내정' ? 1 : 0); },
    fortify: function (o) { var s = (o.pol || 0) + (o.land || 0); return 1 + Math.max(0, s - 40) / 30 + ((o.trait === '내정' || o.trait === '견성') ? 1 : 0); },
    patrol: function (o) { var s = (o.charm || 0) + (o.pol || 0); return 1.5 + Math.max(0, s - 40) / 28 + (o.orderBonus || 0) + (o.patrolBonus || 0); }
  };
  /* 여러 장수(첫 사람 100% · 보조 50%씩) × 단계 배율 → 오를 수치 */
  function devGainAt(st, crew, action, levelKey, nCrew) {
    var fn = DEV_GAIN[action];
    if (!fn) return 0;
    var names = crew && crew.length ? crew.slice() : [];
    if (!names.length && nCrew) {                // 아직 아무도 안 골랐을 때 미리보기용
      var n = Math.max(1, Math.round(nCrew));
      for (var i = 0; i < n; i++) names.push(null);
    }
    if (!names.length) return 0;
    var base = crewGainRaw(st, names, fn);
    var lv = devLevelByKey(levelKey === undefined || levelKey === null ? 'normal' : levelKey);
    /* 76차 — 난이도 '하'는 내정 성장치 +20% (diffMods.devGain)
       92차 — 소수 합산값에 단계 배율·난이도 배율까지 곱한 뒤 여기서 한 번만 반올림한다 (최소 1) */
    return Math.max(1, Math.round(base * lv.f * diffMods(st).devGain));
  }
  /* 화면(pickCrew)이 쓰는 한 묶음 — 금·쌀·오를 수치·막힌 이유 */
  function devPlan(st, cityName, action, crew, levelKey) {
    var c = st.cities[cityName] || {};
    var lv = devLevelByKey(levelKey === undefined || levelKey === null ? DEV_DEFAULT_LEVEL : levelKey);
    var n = (crew && crew.length) ? crew.length : 1;
    var statKey = action === 'devLand' ? 'land' : (action === 'devComm' ? 'comm' :
      (action === 'devFlood' ? 'flood' : (action === 'fortify' ? 'def' : 'order')));
    var plan = {
      level: lv.k, label: lv.n, mult: lv.f, tip: lv.tip,
      gold: playerCost(st, devGoldCost(action, n, lv.k)),
      baseGold: devBaseCost(action, n),
      gain: devGainAt(st, crew, action, lv.k),
      stat: statKey,
      def: (action === 'devFlood' || action === 'patrol') ? 1 : 0,
      food: action === 'patrol' ? playerFoodCost(st, patrolFood(c)) : 0
    };
    if (action === 'fortify' && (c.def || 0) >= C.DEF_MAX) plan.blocked = '성벽이 이미 견고하다 (방어 ' + c.def + ' / 최대 ' + fmtNum(C.DEF_MAX) + ')';
    /* 94차 — 토지·상업·치수도 상한에 닿으면 금만 나가고 오르지 않는다 */
    if (action === 'devLand' && (c.land || 0) >= C.LAND_MAX) plan.blocked = '토지가 이미 최대다 (토지 ' + c.land + ' / 최대 ' + fmtNum(C.LAND_MAX) + ')';
    if (action === 'devComm' && (c.comm || 0) >= C.COMM_MAX) plan.blocked = '상업이 이미 최대다 (상업 ' + c.comm + ' / 최대 ' + fmtNum(C.COMM_MAX) + ')';
    if (action === 'devFlood' && (c.flood || 0) >= C.FLOOD_MAX) plan.blocked = '치수가 이미 최대다 (치수 ' + c.flood + ' / 최대 ' + fmtNum(C.FLOOD_MAX) + ')';
    return plan;
  }
  /* 92차 — 훈련 상승폭 (무력+육지): 합 70 → 2.7 · 130 → 5.1 · 190 → 7.5 — perform·조언 모달이 같은 식을 쓴다 */
  function TRAIN_GAIN(o) { var ts = ((o && o.force) || 0) + ((o && o.land) || 0); return 1.5 + Math.max(0, ts - 40) / 25; }
  /* 94차 — 합동 조련 보조: 예비병력 0명일 때 병력 0명 장수가 보조로 함께 조련하면
     병력 있는 부대의 훈련 상승폭을 더한다 — 보조 1명당 TRAIN_GAIN × 0.3 (최소 1), 여럿이어도 합계 최대 +2 */
  function trainHelperBonus(st, crew) {
    var n = 0;
    (crew || []).forEach(function (name) {
      if (troopsOf(st, name) > 0) return;
      var ho = officerObj(st, name) || SG3.OFF[name] || {};
      n += Math.max(1, Math.round(TRAIN_GAIN(ho) * 0.3));
    });
    return Math.min(2, n);
  }
  /* 여러 장수의 힘을 모은 상승폭(소수 그대로) — 첫 사람 100%, 보조는 50%씩 더한다
     92차 — 능력치 비례식이 소수라서 여기서 잘라내지 않고, 배율을 다 곱한 뒤 부르는 쪽에서 한 번만 반올림한다 */
  function crewGainRaw(st, crew, fn) {
    var total = 0;
    crew.forEach(function (n, i) {
      var g = fn(officerObj(st, n) || SG3.OFF[n] || {});
      total += (i === 0 ? g : g * 0.5);
    });
    return total;
  }
  function crewGain(st, crew, fn) {
    return Math.max(1, Math.round(crewGainRaw(st, crew, fn)));
  }
  /* ---------- 71차 — 명령 전후 수치 변화 (중앙 결과 팝업 · 수치 반짝임용) ----------
     perform 이 시작할 때 성의 주요 수치를 재 두고, 끝날 때 달라진 것만 chg 배열로 돌려준다.
       [{ k:'상업', f:'comm', b:600, a:602, d:2 }, ...]  b=전 a=후 d=변화량
     충성은 대상 장수(p.target)가 있는 인사 명령(포상·임명·관직)에서만 잰다. */
  var CHG_FIELDS = [['land', '토지'], ['comm', '상업'], ['flood', '치수'], ['def', '방어'], ['order', '민충'],
    ['troops', '병력'], ['reserve', '예비'], ['train', '훈련'], ['pop', '인구'], ['gold', '금'], ['food', '병량']];
  var CHG_LOYALTY_ACTS = ['reward', 'appoint', 'appointAdvisor', 'appointGeneral', 'appointStrategist', 'office'];
  /* ---------- 71차 — 금 포상 실행자: 그 성에 있는 군주(우선) 또는 태수 ----------
     포상은 사자를 따로 고르지 않는다. 포상 대상이 있는 성에 주둔한 **군주**가 있으면 군주가,
     아니면 그 성의 **태수**가 직접 금을 내려 충성을 올린다. 앞사람이 이번 달 이미 행동했으면
     다음 후보(태수)가 맡고, 둘 다 already acted 면 blocked:'acted', 후보가 아예 없으면 'none'.
     돌려주는 값: { name, role:'군주'|'태수', charm, gain, acted, blocked, candidates } */
  function rewardExecutor(st, cityName) {
    var city = st && st.cities ? st.cities[cityName] : null;
    var fac = st && st.factions ? st.factions[st.playerFaction] : null;
    if (!city || !fac) return null;
    var list = [];
    var add = function (name, role) {
      if (!name) return;
      var o = st.officers[name];
      if (!o || o.status !== 'active' || o.faction !== st.playerFaction) return;
      if (o.city !== cityName) return;
      if (list.some(function (x) { return x.name === name; })) return;
      var charm = effStat(st, name, 'charm');
      list.push({ name: name, role: role, charm: charm,
        gain: 6 + Math.floor(charm / 12), acted: !!o.acted });
    };
    add(fac.ruler, '군주');
    add(city.gov, '태수');
    var pick = null;
    for (var i = 0; i < list.length; i++) { if (!list[i].acted) { pick = list[i]; break; } }
    var head = pick || list[0] || null;
    return {
      name: head ? head.name : null,
      role: head ? head.role : null,
      charm: head ? head.charm : 0,
      gain: head ? head.gain : 0,
      acted: !pick && list.length > 0,
      blocked: pick ? null : (list.length ? 'acted' : 'none'),
      candidates: list
    };
  }
  /* ---------- 75차 — 임명 실행자: 시킨 장수를 따로 고르지 않고 그 성의 군주(우선) 또는 태수가 직접 임명한다 ----------
     71차 포상(rewardExecutor)과 같은 원칙. · 돌려주는 값은 rewardExecutor 와 같은 모양이다. */
  function appointExecutor(st, cityName) {
    var ex = rewardExecutor(st, cityName);
    return ex;
  }
  /* 임명을 실제로 내릴 수 있는 장수인지 확인한다 — 이 성에 있는 **군주 또는 태수**만.
     · p.officer 가 있으면 그 장수가 정말 이 성의 군주·태수인지 검증한다 (일반 장수는 거부).
     · p.officer 가 없으면 포상처럼 군주 → 태수 순으로 아직 행동하지 않은 사람을 자동으로 고른다.
     · 대상자 본인이 군주/태수인 경우(예: 군주가 직접 다스리기, 태수가 다른 장수를 임명)도 그대로 허용한다. */
  function appointActorCheck(st, city, p) {
    if (!city) return { ok: false, msg: '성을 골라라.' };
    var fac = st.factions ? st.factions[st.playerFaction] : null;
    var given = crewNames(p)[0] || null;
    var list = [];
    var add = function (name, role) {
      if (!name) return;
      if (list.some(function (x) { return x.name === name; })) return;
      var o = st.officers[name];
      if (!o || o.status !== 'active' || o.faction !== st.playerFaction || o.city !== city.name) return;
      list.push({ name: name, role: role, acted: !!o.acted });
    };
    add(fac ? fac.ruler : null, '군주');
    add(city.gov, '태수');
    if (given) {
      var hit = null;
      list.forEach(function (x) { if (x.name === given) hit = x; });
      if (!hit) {
        var g = st.officers[given];
        if (!g || g.status !== 'active' || g.faction !== st.playerFaction || g.city !== city.name) {
          return { ok: false, msg: '이 성의 장수 중 군주나 태수만 임명을 내릴 수 있다.' };
        }
        return { ok: false, msg: given + '은(는) 군주도 태수도 아니다 — 임명은 그 성의 군주나 태수만 할 수 있다.' };
      }
      if (hit.acted) return { ok: false, msg: hit.name + '은(는) 이번 달 이미 일했다. 임명은 군주나 태수만 할 수 있다.' };
      return { ok: true, name: hit.name, role: hit.role };
    }
    var pick = null;
    for (var i = 0; i < list.length; i++) { if (!list[i].acted) { pick = list[i]; break; } }
    if (!pick) {
      if (list.length) return { ok: false, msg: list[0].name + '은(는) 이번 달 이미 일했다. 임명은 군주나 태수만 할 수 있다.' };
      return { ok: false, msg: '이 성에는 임명을 내릴 군주나 태수가 없다.' };
    }
    return { ok: true, name: pick.name, role: pick.role };
  }
  function cityChgSnap(st, city) {
    if (!city) return null;
    return { land: city.land, comm: city.comm, flood: city.flood, def: city.def, order: city.order,
      troops: city.troops, reserve: reserveOf(st, city.name), train: city.train,
      pop: cityPop(city), gold: city.gold, food: city.food };
  }
  function cityChgDiff(before, st, city) {
    var out = [];
    if (!before || !city) return out;
    var now = cityChgSnap(st, city);
    CHG_FIELDS.forEach(function (f) {
      var b = before[f[0]], a = now[f[0]];
      if (typeof b !== 'number' || typeof a !== 'number') return;
      b = Math.round(b); a = Math.round(a);
      if (a !== b) out.push({ k: f[1], f: f[0], b: b, a: a, d: a - b });
    });
    return out;
  }

  /* 80차 — 자가 복구: 전투·민란 대응이 모두 끝났고 진행 중인 전장도 없는데
     phase 가 'battle'/'revolt' 로 남아 모든 명령이 막히는 일을 되돌린다. */
  function recoverPhase(st) {
    if (!st) return false;
    if (st.phase === 'player') return false;
    if (st.phase !== 'battle' && st.phase !== 'revolt') return false;
    var pb = st.pendingBattles || [], pr = st.pendingRevolts || [];
    if (pb.length || pr.length) return false;
    if (st.liveBattle) return false;          // 전장 화면·민란 창이 실제로 떠 있는 중
    st.phase = 'player';
    return true;
  }
  function perform(st, action, p) {
    p = p || {};
    if (st.ended) return fail('이미 천하가 평정되었다.');
    if (st.phase !== 'player') recoverPhase(st);
    if (st.phase !== 'player') return fail('전투나 민란 대응이 진행 중이다.');
    /* 77차 — 멀티플레이: 내 턴을 마쳤거나 다른 군주가 전투 중이면 명령을 잠근다 */
    if (st.mpLocal && st.mpLocal.blocked) return fail(st.mpLocal.why || '지금은 명령을 낼 수 없다 — 잠시 기다려 주세요.');
    var city = p.city ? st.cities[p.city] : null;
    if (city && city.owner !== st.playerFaction) return fail('우리 성이 아니다.');
    var crew = crewNames(p);
    var offName = crew.length ? crew[0] : p.officer;
    var off = offName ? officerObj(st, offName) : null;

    if (city && CITY_ACTIONS.indexOf(action) >= 0) {
      if (!crew.length) return fail('이 성에 있는 장수를 골라야 한다.');
      if (crew.length > crewMaxOf(action)) return fail('함께 투입할 수 있는 장수는 ' + crewMaxOf(action) + '명까지다.');
      for (var ci = 0; ci < crew.length; ci++) {
        var co = officerObj(st, crew[ci]);
        if (!co || co.city !== city.name || co.faction !== st.playerFaction) return fail('이 성에 있는 장수를 골라야 한다.');
        if (co.acted) return fail(co.name + '은(는) 이번 달 이미 일했다.');
      }
      off = officerObj(st, crew[0]);
    }
    /* 74차 — 행정력 한도(명령력) 폐지: 장수마다 한 달에 한 번(acted)
       만 보면 된다. 아직 안 행동한 장수가 있으면 언제든 명령할 수 있고,
       이미 행동한 장수는 그 달에 다시 쓸 수 없다. */
    if (crew.length && action !== 'reward' && !FREE_ACTIONS[action]) {
      for (var ai = 0; ai < crew.length; ai++) {
        var ao = st.officers[crew[ai]];
        if (ao && ao.acted) return fail(ao.name + '은(는) 이번 달 이미 일했다.');
      }
    }

    var r, msg, cost = 0;
    var detail = null;                 /* 52차 — 결과 창(삽화 + 오른 수치)에 넘길 변화량 */
    var chgBefore = city ? cityChgSnap(st, city) : null;      /* 71차 — 명령 전 수치 */
    var chgTgt = (p && p.target && st.officers && st.officers[p.target]) ? p.target : null;
    var chgLoy = (chgTgt && typeof st.officers[chgTgt].loyalty === 'number') ? st.officers[chgTgt].loyalty : null;
    var crewLabel = crew.join('·');
    var extra = Math.max(0, crew.length - 1);    // 보조 장수 수
    var lv = devLevelOf(p);                      /* 63차 — 내정 금 투입 단계 (소·보통·집중) */
    var lvTag = lv.k === 'normal' ? '' : ' · ' + lv.n + '(' + Math.round(lv.f * 100) + '%)';

    switch (action) {
      case 'devLand':
        if (city.land >= C.LAND_MAX) return fail('토지가 이미 최대다 (토지 ' + city.land + ' / 최대 ' + fmtNum(C.LAND_MAX) + ').');
        cost = devGoldCost('devLand', crew.length, lv.k);
        cost = playerCost(st, cost);           /* 76차 — 난이도 보정 (하 0.8배 · 상 1.15배) */
        if (!pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        r = devGainAt(st, crew, 'devLand', lv.k);
        city.land = clamp(city.land + r, 0, C.LAND_MAX);
        msg = city.name + ' 개간 — ' + crewLabel + '의 지휘로 토지 +' + r + ' (현재 ' + city.land + ')' +
          (extra ? ' · ' + (extra + 1) + '명 투입(보조 50%씩)' : '') + lvTag + ' · 금 ' + cost;
        break;
      case 'devComm':
        if (city.comm >= C.COMM_MAX) return fail('상업이 이미 최대다 (상업 ' + city.comm + ' / 최대 ' + fmtNum(C.COMM_MAX) + ').');
        cost = devGoldCost('devComm', crew.length, lv.k);
        cost = playerCost(st, cost);
        if (!pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        r = devGainAt(st, crew, 'devComm', lv.k);
        city.comm = clamp(city.comm + r, 0, C.COMM_MAX);
        msg = city.name + ' 상업 — ' + crewLabel + '의 상술로 상업 +' + r + ' (현재 ' + city.comm + ')' +
          (extra ? ' · ' + (extra + 1) + '명 투입(보조 50%씩)' : '') + lvTag + ' · 금 ' + cost;
        break;
      case 'devFlood':
        if (city.flood >= C.FLOOD_MAX) return fail('치수가 이미 최대다 (치수 ' + city.flood + ' / 최대 ' + fmtNum(C.FLOOD_MAX) + ').');
        cost = devGoldCost('devFlood', crew.length, lv.k);
        cost = playerCost(st, cost);
        if (!pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        r = devGainAt(st, crew, 'devFlood', lv.k);
        city.flood = clamp(city.flood + r, 0, C.FLOOD_MAX);
        city.def = clamp(city.def + 1, 0, C.DEF_MAX);
        msg = city.name + ' 치수 — ' + crewLabel + '의 공사로 치수 +' + r + ', 방어 +1 (현재 ' + city.flood + ')' +
          (extra ? ' · ' + (extra + 1) + '명 투입(보조 50%씩)' : '') + lvTag + ' · 금 ' + cost;
        break;
      case 'fortify': {
        /* 보수 — 성벽을 쌓아 방어(c.def)를 올리는 토목 내정. 치수와 짝을 이룬다 */
        if (city.def >= C.DEF_MAX) return fail('성벽이 이미 견고하다 (방어 ' + city.def + ' / 최대 ' + fmtNum(C.DEF_MAX) + ').');
        cost = devGoldCost('fortify', crew.length, lv.k);
        cost = playerCost(st, cost);
        if (!pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        r = devGainAt(st, crew, 'fortify', lv.k);
        var defBefore = city.def;
        city.def = clamp(city.def + r, 0, C.DEF_MAX);
        msg = city.name + ' 보수 — ' + crewLabel + '이(가) 성벽을 쌓아 방어 +' + (city.def - defBefore) +
          ' (현재 ' + city.def + ' / ' + fmtNum(C.DEF_MAX) + ')' + (extra ? ' · ' + (extra + 1) + '명 투입(보조 50%씩)' : '') +
          lvTag + ' · 금 ' + cost;
        break;
      }
      case 'patrol': {
        cost = devGoldCost('patrol', crew.length, lv.k);
        cost = playerCost(st, cost);
        var pFood = playerFoodCost(st, patrolFood(city));          // 인구가 많을수록 백성에게 나눠 줄 쌀이 더 든다 (금 단계와 별개 · 76차 난이도 보정)
        if (!pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        r = devGainAt(st, crew, 'patrol', lv.k);
        var ratio = 1, spent = pFood;
        if (city.food < pFood) {               // 쌀이 모자라면 있는 만큼만 풀고 효과도 줄어든다
          spent = Math.max(0, Math.floor(city.food));
          ratio = pFood > 0 ? spent / pFood : 0;
          city.food = 0;
          r = Math.max(1, Math.round(r * ratio));
        } else {
          city.food = Math.max(0, city.food - pFood);
        }
        city.order = clamp(city.order + r, 0, 100);
        city.def = clamp(city.def + 1, 0, C.DEF_MAX);
        msg = city.name + ' 순찰 — ' + crewLabel + '이(가) 쌀 ' + spent.toLocaleString() + '석을 풀어 백성을 위로했다. 민충 +' + r +
              ' (현재 ' + city.order + ')' + (ratio < 1 ? ' — 병량이 모자라 나눠 줄 쌀이 부족했다 (필요 ' + pFood + '석)' : '') +
              (extra ? ' · ' + (extra + 1) + '명 투입(보조 50%씩)' : '') + lvTag + ' · 금 ' + cost;
        /* 순찰 중 백성의 이야기로 보물을 찾기도 한다 (확률은 수색보다 낮다) */
        var treP = findTreasure(st, TRE_PATROL_PCT, st.playerFaction);
        if (treP) {
          msg += ' 💎 순찰 중 백성이 알려 준 보물 ' + treP + '을(를) 얻었다! (' + treDef(treP).effects + ')';
          notice(st, '💎 보물 발견: ' + treP + ' (' + city.name + ')');
        }
        break;
      }
      case 'recruit': {
        cost = playerCost(st, C.GOLD_RECRUIT);   /* 76차 — 난이도 보정 (하 0.8배 · 상 1.15배) */
        var cap = maxTroops(city);
        var ppl = cityPop(city);
        if (ppl < POP_DRAFT_MIN) return fail('백성이 너무 적어(인구 ' + ppl.toLocaleString() + ') 징병할 수 없다.');
        if (city.troops >= cap) return fail('더 이상 징병할 수 없다(한계 ' + cap + ').');
        /* 52차 — 결과 창에 보여 줄 '전 → 후' 를 미리 잡아 둔다 (금·군량은 내기 전 값) */
        var rcB = { troops: city.troops, reserve: reserveOf(st, city.name), train: city.train,
          order: city.order, pop: cityPop(city), gold: city.gold, food: city.food };
        if (!pay(st, cost, playerFoodCost(st, C.FOOD_RECRUIT))) return fail('금이나 병량이 부족하다.');
        var popR = clamp(ppl / POP_DRAFT_REF, 0.55, 1.5);      // 인구가 많은 성은 한 번에 더 많이 모인다
        r = Math.floor((900 + off.pol * 16 + off.charm * 8) * (city.order / 100) * (0.8 + Math.random() * 0.5) * popR);
        r = Math.min(r, cap - city.troops, Math.max(0, ppl - 15000));   // 백성 1.5만은 남긴다
        if (r <= 0) return fail('백성이 너무 적어 더 징병할 수 없다.');
        city.pop = ppl - r;        // 백성이 병사가 되면 도시 인구가 그만큼 줄어든다
        var rsvDraft = reserveOf(st, city.name);   // 징병 전 예비병력
        city.troops += r;
        city.order = clamp(city.order - 2, 0, 100);
        /* 새로 뽑힌 병사는 훈련이 덜 되었다 — 예비병력 훈련도가 병력 수로 가중 평균되어 희석된다 */
        city.train = blendTrain(city.train, rsvDraft, C.RECRUIT_TRAIN, r);
        city.recentDraft = 3;      // 징병 직후 — 민란이 일어나기 쉬워진다
        msg = city.name + ' 징병 — ' + off.name + '이(가) ' + r.toLocaleString() + '명을 모았다. 인구 ' + city.pop.toLocaleString() +
              ' · 예비병력 ' + reserveOf(st, city.name).toLocaleString() + '명 (병력 ' + city.troops.toLocaleString() + ')';
        detail = { kind: 'recruit', officer: off.name, added: r, city: city.name,
          troops: [rcB.troops, city.troops], reserve: [rcB.reserve, reserveOf(st, city.name)],
          train: [rcB.train, city.train], order: [rcB.order, city.order],
          pop: [rcB.pop, cityPop(city)], gold: [rcB.gold, city.gold], food: [rcB.food, city.food] };
        break;
      }
      case 'train': {
        /* 훈련 — 고른 장수 모두가 한 번에 조련한다. 금·군량은 들지 않고 명령력 1만 쓴다.
           · 병력을 맡은 장수(1명 이상)의 부대 훈련도(o.train)가 오르고
           · 성에 예비병력(reserveOf)이 남아 있으면 예비병력 훈련도(c.train)도 함께 오른다
           92차 — 훈련할 병력이 있는 쪽만 오른다:
             · 배정 병력이 0명인 장수는 부대 훈련도(o.train)를 건드리지 않는다 (예비병력이 있을 때만 '예비병 조련 참여')
             · 예비병력이 0명이면 c.train 은 그대로 (detail.noReserve = true)
             · 예비병력도 0명이고 고른 장수들의 배정 병력도 전원 0명이면 거절 — 행동·상태 변화 0
           94차 — 예비병력 0명 + 병력 있는 장수와 병력 0명 장수가 함께하면, 병력 0명 장수는 '합동 조련 보조'로
             병력 있는 장수들의 훈련 상승폭을 +1~2 (trainHelperBonus, 합계 최대 +2) 더 높인다. 본인 o.train 은 그대로 */
        cost = 0;
        var rsv0 = reserveOf(st, city.name);
        var anyTr = false;
        crew.forEach(function (n) { if (troopsOf(st, n) > 0) anyTr = true; });
        if (rsv0 <= 0 && !anyTr) return fail('훈련할 병력(예비병력·배정 병력)이 없다.');
        /* 92차 — 훈련 상승폭도 능력치(무력+육지)에 비례하는 연속식 (TRAIN_GAIN · 조언 모달과 같은 식) */
        var gainOf = TRAIN_GAIN;
        r = crewGain(st, crew, gainOf);          // 예비병력 상승폭 (종전과 같은 식)
        var trBefore = city.train;
        var hasReserve = rsv0 > 0;
        var noTrN = 0;
        crew.forEach(function (n) { if (troopsOf(st, n) <= 0) noTrN++; });
        /* 94차 — 합동 조련 보조 (예비병력 0명 · 병력 있는 장수 있음 · 병력 0명 보조 있음) */
        var joint = (!hasReserve && anyTr && noTrN > 0);
        var support = joint ? trainHelperBonus(st, crew) : 0;
        if (hasReserve) city.train = clamp(city.train + r, 0, 100);
        var oUp = [], oUpTxt = [];
        crew.forEach(function (n, i) {
          var oo = officerObj(st, n) || {};
          var tr = troopsOf(st, n);              // 이 장수에게 배정된 병력
          if (tr <= 0) {
            /* 92차 — 배정 병력 0명: 부대 훈련도는 그대로, 예비병력이 있으면 예비병 조련 참여로만 기록
               94차 — 예비병력 0명 + 병력 있는 장수가 함께면 합동 조련 보조로 참여 */
            var bSame = trainOf(st, n);
            oUp.push({ name: n, before: bSame, after: bSame, gain: 0, lead: i === 0, troops: 0, noTroops: true, assist: joint, support: support });
            oUpTxt.push(n + (joint ? '(합동 조련 보조)' : (hasReserve ? '(예비병 조련 참여)' : '(훈련할 병력 없음)')));
            return;
          }
          var g = Math.max(1, Math.round(gainOf(oo) * (i > 0 ? 0.5 : 1))) + support;   // 보조는 50% · 한 번만 반올림 (92차) + 합동 조련 보조 (94차)
          var b0 = trainOf(st, n);
          var b1 = setTrain(st, n, b0 + g);
          oUp.push({ name: n, before: b0, after: b1, gain: b1 - b0, lead: i === 0, troops: tr, noTroops: false, support: support });
          oUpTxt.push(n + ' ' + Math.round(b0) + '→' + Math.round(b1) + (support ? '(+' + support + ' 합동 조련)' : ''));
        });
        msg = city.name + ' 훈련 — ' + crewLabel + '의 조련으로 장수 부대 훈련도 ' + oUpTxt.join(' · ') +
          (hasReserve ? ', 예비병력 훈련도 +' + Math.round(city.train - trBefore) + ' (현재 ' + Math.round(city.train) + ')'
                      : ', 예비병력 없음') +
          (joint ? ' · 합동 조련 보조 +' + support : '') +
          (crew.length > 1 ? ' · ' + crew.length + '명 일괄 훈련' : '');
        detail = { kind: 'train', city: city.name, officers: oUp,
          train: [trBefore, city.train], trainGain: city.train - trBefore, noReserve: !hasReserve,
          joint: joint, support: support };
        break;
      }
      case 'transport': {
        var to = st.cities[p.to];
        if (!to) return fail('수송할 성을 골라라.');
        if (!isAdj(city.name, to.name)) return fail('인접한 성으로만 수송할 수 있다.');
        if (to.owner !== st.playerFaction) return fail('아군 성으로만 수송할 수 있다.');
        var g = Math.max(0, Math.floor(p.gold || 0));
        var f = Math.max(0, Math.floor(p.food || 0));
        var tr = Math.max(0, Math.floor(p.troops || 0));
        /* 98차 — 부상병 100% 동반 수송: 0 ~ 성 부상병 범위로 자른다 */
        var mw = clamp(Math.floor(Number(p.wounded) || 0), 0, Math.max(0, Math.floor(city.wounded || 0)));
        /* 89차 N8 — 금·군량·병력·부상병이 모두 0이면 수송을 거절한다 (98차: 부상병만 단독 수송 허용) */
        if (g + f + tr + mw <= 0) return fail('보낼 금·군량·병력·부상병을 하나 이상 정하라.');
        if (g > city.gold || f > city.food) return fail('가진 것보다 많이 보낼 수 없다.');
        if (tr > reserveOf(st, city.name)) return fail('예비병력보다 많은 병력을 보낼 수 없다. (예비 ' + reserveOf(st, city.name).toLocaleString() + ')');
        city.gold -= g; city.food -= f;
        to.gold += g; to.food += f;
        if (tr > 0) {
          var toRsv = reserveOf(st, to.name);
          city.troops = Math.max(0, city.troops - tr);
          to.troops += tr;
          /* 옮겨 간 예비병의 훈련도가 받는 성 예비 훈련도에 섞인다 */
          to.train = blendTrain(to.train, toRsv, city.train, tr);
        }
        if (mw > 0) {
          takeWoundedOut(city, mw);        /* 출발 성: 부상병 차감 + 원금 비례 축소(0이면 원금 0) */
          addWounded(to, mw);               /* 도착 성: 부상병 추가 + 새 원금(남은+신규) */
        }
        msg = city.name + ' → ' + to.name + ' 수송 — 금 ' + g + ', 병량 ' + f + (tr > 0 ? ', 병력 ' + tr.toLocaleString() + '명' : '') +
          (mw > 0 ? ', 부상병 ' + mw.toLocaleString() + '명' : '');
        break;
      }
      case 'search': {
        cost = 0;                       // 수색도 무료 — 명령력만 쓴다
        var found = null;
        city.officers.forEach(function (on) {
          var o = st.officers[on];
          if (o && o.status === 'free' && !o.found) found = on;
        });
        if (found) {
          st.officers[found].found = true;
          msg = city.name + ' 수색 — ' + off.name + '이(가) 재야의 인재 ' + found + '을(를) 찾아냈다! 등용을 시도해 보자.';
          notice(st, '재야 인재 발견: ' + found + ' (' + city.name + ')');
        } else if (roll(25)) {
          var gg = ri(100, 300);
          city.gold += gg;
          msg = city.name + ' 수색 — 인재는 없었으나 금 ' + gg + '을(를) 얻었다.';
        } else {
          msg = city.name + ' 수색 — ' + off.name + '이(가) 인재를 찾지 못했다.';
        }
        /* 수색 중 미발견 보물을 찾을 수도 있다 */
        var treFound = findTreasure(st, TRE_SEARCH_PCT, st.playerFaction);
        if (treFound) {
          msg += ' 💎 숨겨진 보물 ' + treFound + '을(를) 찾아냈다! (' + treDef(treFound).effects + ') — 우리 보물고에 들었다.';
          notice(st, '💎 보물 발견: ' + treFound + ' (' + city.name + ')');
        }
        break;
      }
      case 'hire': {
        /* 등용 3종 — 설득(무료) / 금 제공(금 150) / 보물 증정(보물고의 보물 하나) */
        if (!off) return fail('등용 사자로 나설 장수를 골라라.');
        var target = p.target;
        var to2 = st.officers[target];
        if (!to2) return fail('등용할 인재를 골라라.');
        /* 이 성의 재야 인재 + 도로로 이어진 타국 성의 장수(빼내오기) */
        var tgtFree = (to2.status === 'free' && to2.city === city.name);
        var tgtForeign = (to2.status === 'active' && to2.faction && to2.faction !== st.playerFaction &&
          to2.city && isAdj(city.name, to2.city));
        if (!tgtFree && !tgtForeign) {
          return fail('이 성의 재야 인재이거나, 도로로 이어진 타국 성의 장수만 등용할 수 있다.');
        }
        if (tgtForeign && st.factions[to2.faction] && st.factions[to2.faction].ruler === target) {
          return fail('군주는 빼내올 수 없다.');
        }
        /* 87차 — 미정찰 성의 장수는 등용할 수 없다 (밀정 성공 후 6개월 공개) */
        if (tgtForeign && !spyVisible(st, to2.city)) {
          return fail(to2.city + '의 장수 정보가 없다 — 모략 → 밀정으로 성 내 장수를 먼저 파악하라.');
        }
        /* 84차 — ④ 의리·원수: 살아 있는 의리 동료·원수 관계 세력의 장수는 빼내오지 못한다 */
        var hireRef = hireRefusalFor(st, target, st.playerFaction);
        if (hireRef) {
          /* 96차 — 거절 안내문: 대사(line)가 없는 거절(가상 시나리오 flag 등)일 때 “undefined”가 붙지 않게 */
          var hireRefLine = (hireRef.line && String(hireRef.line).trim()) ? ' “' + hireRef.line + '”' : '';
          return fail(target + ' 등용에 실패했다 — ' + hireRef.why + hireRefLine);
        }
        var tgtCityName = to2.city;
        var tgtFid = to2.faction;
        var method = p.method === 'gold' ? 'gold' : (p.method === 'treasure' ? 'treasure' : 'persuade');
        var giftId = null;
        if (method === 'treasure') {
          giftId = p.treasure;
          if (!treDef(giftId)) return fail('내줄 보물을 골라라.');
          if (treasureState(st, giftId).vault !== st.playerFaction) return fail(giftId + '은(는) 우리 보물고에 없다.');
        }
        cost = method === 'gold' ? C.GOLD_HIRE_GOLD : 0;
        if (cost > 0 && !pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        var chance = hireChance(st, city.name, off.name, target, method, giftId);
        /* 68차 — 설전 3합 승리 보정: 크게 오르거나(대승) 즉시 성사된다 */
        var dbt = debateFromParam('hire', p.debate);
        if (dbt) {
          if (dbt.instant) chance = 100;
          else chance = clamp(chance + dbt.chance, 5, 95);
        }
        var how = method === 'gold' ? '금 ' + C.GOLD_HIRE_GOLD : (method === 'treasure' ? giftId : '설득');
        if (dbt) how += ' · 설전 ' + dbt.grade + (dbt.instant ? ' 즉시 성사' : ' ' + (dbt.chance >= 0 ? '+' : '') + dbt.chance + '%');
        if (roll(chance)) {
          var old = st.officers[target].city;
          var oldCityObj = st.cities[old];
          var oldRsvBefore = oldCityObj ? reserveOf(st, old) : 0;
          var oTrainOld = trainOf(st, target);
          /* 95차 — 적장 등용 성공 시 귀순 비율은 충성·인망을 바꾸기 전 값으로 계산한다 */
          var defect = null;
          if (tgtForeign) {
            var oldTr = Math.max(0, Math.round(to2.troops || 0));
            if (oldTr > 0) {
              var dRatio = defectTroopRatio(st, to2, tgtFid, st.playerFaction);
              var follow = Math.min(oldTr, Math.max(0, Math.round(oldTr * dRatio)));
              var stay = oldTr - follow;
              defect = { ratio: dRatio, percent: Math.round(dRatio * 100), oldTroops: oldTr, follow: follow, stay: stay, oldCity: old };
            }
          }
          var hbl = bondJoinLoyalty(st, target, st.playerFaction);
          st.officers[target].faction = st.playerFaction;
          st.officers[target].status = 'active';
          st.officers[target].loyalty = clamp(70 + Math.floor(off.charm / 10) + (method === 'treasure' ? 5 : 0) + hbl.bonus, 20, 100);
          st.officers[target].troops = 0;
          st.officers[target].city = city.name;          // 타국 성에서 빨아온 장수도 이 성으로 온다
          // 같은 도시의 다른 세력 목록에서 제거
          st.cities[old].officers = st.cities[old].officers.filter(function (x) { return x !== target; });
          if (city.officers.indexOf(target) < 0) city.officers.push(target);
          if (giftId) setTreasure(st, giftId, { holder: target });      // 증정한 보물은 그 장수 것이다
          st.stats.recruited++;
          if (tgtForeign) {
            /* 95차 — 따라온 병력(follow)만 새 성으로 · 나머지(stay)는 옛 성 예비병력으로 (총병력 불변)
               · 옛 성 총병력에서 follow 만 빼고, 새 성 총병력에 follow 를 더한다
               · 옛 성에 남은 stay 는 예비병력이 되므로 옛 성 예비 훈련도를 가중 블렌드
               · 장수의 o.train 은 그대로 승계 — 따라온 병력의 훈련도 */
            if (defect) {
              var dFollow = defect.follow, dStay = defect.stay;
              if (oldCityObj) {
                oldCityObj.troops = Math.max(0, Math.round(oldCityObj.troops || 0) - dFollow);
                if (dStay > 0) oldCityObj.train = blendTrain(oldCityObj.train, oldRsvBefore, oTrainOld, dStay);
              }
              st.officers[target].troops = dFollow;
              city.troops = Math.round(city.troops || 0) + dFollow;
              detail = { kind: 'hire', defect: defect };
            }
            /* 타국 성에서 빼내왔다 — 그 나라와의 사이가 나빠진다 */
            relAdd(st, st.playerFaction, tgtFid || old, -12);
            st.officers[target].loyalty = clamp(st.officers[target].loyalty - 10, 30, 100);
            msg = '등용 성공(' + how + ') — ' + tgtCityName + '의 장수 ' + target + '을(를) 빼내왔다! ' +
              st.factions[st.playerFaction].name + '의 휘하로 들어왔다. (충성 ' + st.officers[target].loyalty + ')' +
              (giftId ? ' · ' + giftId + ' 증정' : '') +
              (defect ? (defect.follow > 0
                ? ' · 휘하 병력 ' + fmtNum(defect.follow) + '명(' + defect.percent + '%)도 함께 귀순했다 · 나머지 ' + fmtNum(defect.stay) + '명은 옛 성 예비병력으로 남았다'
                : ' · 휘하 병력은 옛 주군을 떠나지 않았다(옛 성 예비병력 ' + fmtNum(defect.stay) + '명)') : '');
            notice(st, '⚑ ' + tgtCityName + '의 ' + target + '을(를) 등용했다!');
          } else {
            msg = '등용 성공(' + how + ') — ' + target + '이(가) ' + st.factions[st.playerFaction].name + '의 휘하로 들어왔다! (충성 ' + st.officers[target].loyalty + ')' +
              (hbl.bonus ? ' · ✦ 인연 ' + hbl.why + ' — 충성 +' + hbl.bonus : '') +
              (giftId ? ' · ' + giftId + ' 증정' : '');
            notice(st, target + ' 등용 성공!');
          }
          /* 78차 — 세력 연대기: 유명 장수 합류 */
          if (notableOfficer(target)) {
            chronAdd(st, st.playerFaction, 'recruit', '명장 ' + target + josa(target, '이', '가') + ' 합류 — ' +
              (tgtForeign ? tgtCityName + '의 적장을 데려오다' : '재야의 인재를 맞아들이다'), 4);
          }
        } else {
          msg = '등용 실패(' + how + ') — ' + target + '은(는) 고개를 저었다.' +
            (tgtForeign ? ' ' + tgtCityName + '의 경비가 더 삼엄해졌다.' : '') +
            (giftId ? ' ' + giftId + '은(는) 보물고로 돌려받았다.' : '') +
            (dbt ? ' (성공률 ' + chance + '%)' : '');
          if (tgtForeign) {
            /* 실패하면 오히려 그 장수의 충성이 올라가고 우리와의 사이도 나빠진다 */
            st.officers[target].loyalty = clamp(st.officers[target].loyalty + 4, 0, 100);
            relAdd(st, st.playerFaction, tgtFid, -4);
          }
        }
        break;
      }
      case 'reward': {
        /* 71차 — 포상은 사자를 따로 고르지 않고, 대상이 있는 이 성의 군주(우선) 또는 태수가 직접 수여한다.
           실행자(군주·태수)의 매력만큼 충성이 오르고, 실행자는 이번 달 행동을 마친다. */
        cost = C.GOLD_REWARD;
        var t3 = p.target;
        if (!t3 || st.officers[t3] === undefined) return fail('포상할 장수를 골라라.');
        /* 65차 — 아군 소속 생존(활동 중) 장수에게만 포상할 수 있다 (적장·재야·포로·사망 거부) */
        var rw = st.officers[t3];
        if (rw.status !== 'active' || rw.faction !== st.playerFaction) return fail('아군으로 있는 장수에게만 포상할 수 있다.');
        var rwCityName = city ? city.name : rw.city;
        var rwCity = st.cities[rwCityName];
        if (!rwCity) return fail('포상할 성을 찾을 수 없다.');
        if (rw.city !== rwCityName) return fail(t3 + '은(는) ' + rwCityName + '에 없다.');
        var rwEx = rewardExecutor(st, rwCityName);
        if (!rwEx || !rwEx.name) return fail('이 성에는 포상을 전할 군주나 태수가 없다.');
        if (rwEx.blocked === 'acted') return fail(rwEx.name + '은(는) 이번 달 이미 일했다. 포상은 군주나 태수만 할 수 있다.');
        if (rwEx.name === t3) return fail('군주·태수 자신에게는 금 포상을 할 수 없다.');
        if (!pay(st, cost, 0)) return fail('금이 부족하다.');
        offName = rwEx.name;                 /* 결과 카드·결과 팝업에 띄울 실행 장수 */
        off = officerObj(st, offName);
        var inc = 6 + Math.floor(off.charm / 12);
        rw.loyalty = clamp(rw.loyalty + inc, 0, 100);
        st.officers[offName].acted = true;   /* 포상을 전한 군주·태수는 이번 달 행동을 마친다 */
        msg = '포상 — ' + offName + '(' + rwEx.role + ')이(가) ' + t3 + '에게 금 ' + cost + '을(를) 내려 충성이 +' + inc +
          ' (현재 ' + rw.loyalty + ') · ' + rwEx.role + ' ' + offName + ' 행동 완료';
        break;
      }
      /* ---------- 보물 수여 · 회수 (포상 창 — 명령력·금 모두 들지 않는다) ---------- */
      case 'giftTreasure': {
        r = grantTreasure(st, p.treasure, p.target);
        if (!r.ok) return r;
        msg = r.msg;
        break;
      }
      case 'recallTreasure': {
        r = recallTreasure(st, p.treasure, p.target);
        if (!r.ok) return r;
        msg = r.msg;
        break;
      }
      case 'move': {
        /* 51차 — 장수 여러 명 + 금·군량미 동반 이동 (명령 1회)
           p.officers 배열(여럿) 또는 p.officer 하나, 옛 호출은 p.target 도 받는다.
           98차 — 부상병 100% 동반 이동 + 아군 활동 장수가 0명이 되는 성은 공백지(owner=null)로 전환 */
        var dest = st.cities[p.to];
        if (!dest) return fail('아군 성을 골라라.');
        var moving = crewNames(p);
        if (!moving.length && p.target) moving = [p.target];
        moving = moving.filter(function (n, i) { return !!n && moving.indexOf(n) === i; });
        if (!moving.length) return fail('이 성의 장수를 골라라.');
        for (var mi = 0; mi < moving.length; mi++) {
          var mo = st.officers[moving[mi]];
          if (!mo || mo.city !== city.name) return fail(moving[mi] + '은(는) 이 성에 없다.');
          if (mo.faction !== st.playerFaction) return fail(moving[mi] + '은(는) 우리 장수가 아니다.');
          if (mo.status !== 'active') return fail(moving[mi] + '은(는) 지금 옮길 수 없는 장수다.');
        }
        /* 98차 — 이동 뒤 이 성에 남는 아군 활동 장수가 0명인가.
           재야(free)·포로(prisoner)가 성 명단에 남아 있어도 아군 활동(active) 장수가 없으면 공백지다. */
        var activeHere = officersOf(st, city.name).filter(function (o) { return o.faction === st.playerFaction; });
        var activeStay = activeHere.filter(function (o) { return moving.indexOf(o.name) < 0; });
        var becomesEmpty = activeStay.length === 0;
        if (becomesEmpty && citiesOf(st, st.playerFaction).length <= 1) {
          return fail('마지막 영토는 비울 수 없다 — 이 성을 지킬 장수가 필요하다.');
        }
        if (dest.owner !== st.playerFaction) return fail('아군 성을 골라라.');
        if (!isAdj(city.name, dest.name)) return fail('인접한 성으로만 이동할 수 있다.');
        var carry = 0;
        moving.forEach(function (n) { carry += troopsOf(st, n); });
        /* 금·군량미 — 성 보유량까지만, 음수는 0 */
        var mg = clamp(Math.floor(Number(p.gold) || 0), 0, Math.max(0, Math.floor(city.gold)));
        var mf = clamp(Math.floor(Number(p.food) || 0), 0, Math.max(0, Math.floor(city.food)));
        /* 98차 — 부상병 100% 동반 이동: 0 ~ 성 부상병 범위 */
        var mw = clamp(Math.floor(Number(p.wounded) || 0), 0, Math.max(0, Math.floor(city.wounded || 0)));
        moving.forEach(function (n) {
          st.cities[city.name].officers = city.officers.filter(function (x) { return x !== n; });
          if (dest.officers.indexOf(n) < 0) dest.officers.push(n);
          st.officers[n].city = dest.name;
        });
        if (carry > 0) {
          city.troops = Math.max(0, city.troops - carry);
          dest.troops += carry;
        }
        if (mg > 0) { city.gold = Math.max(0, city.gold - mg); dest.gold += mg; }
        if (mf > 0) { city.food = Math.max(0, city.food - mf); dest.food += mf; }
        if (mw > 0) {
          takeWoundedOut(city, mw);          /* 출발 성: 부상병 차감 + 원금 비례 축소(0이면 원금 0) */
          addWounded(dest, mw);               /* 도착 성: 부상병 추가 + 새 원금(남은+신규) */
        }
        var mvLabel = moving.length > 1 ? moving[0] + ' 외 ' + (moving.length - 1) + '명' : moving[0];
        msg = '이동 — ' + mvLabel + '이(가) ' + city.name + '에서 ' + dest.name + '(으)로 향했다.' +
          (moving.length > 1 ? ' (장수 ' + moving.length + '명)' : '') +
          (carry > 0 ? ' (병력 ' + carry.toLocaleString() + '명 함께)' : '') +
          (mw > 0 ? ' (부상병 ' + mw.toLocaleString() + '명 함께)' : '') +
          (mg > 0 || mf > 0 ? ' (금 ' + mg + ' · 군량 ' + mf + ')' : '');
        if (becomesEmpty) {
          /* 98차 — 빈 성 공백지 전환: 포로 석방 · 남은 예비병/부상병 해산 · 금·군량은 땅에 남긴다 */
          var freedPrisoners = [];
          Object.keys(st.officers).forEach(function (on) {
            var po = st.officers[on];
            if (!po || po.status !== 'prisoner' || po.prisonCity !== city.name) return;
            collect(st, on, true);           /* status='free', faction=null, 이 성의 재야로 */
            freedPrisoners.push(on);
          });
          var disbandTroops = Math.max(0, Math.round(city.troops || 0));
          var disbandWounded = Math.max(0, Math.round(city.wounded || 0));
          city.troops = 0;
          city.wounded = 0;
          city.woundedBase = 0;
          city.owner = null;
          city.gov = null;
          city.advisor = null;
          dropDelegations(st, city.name);
          if (st.ambushes && st.ambushes[city.name]) {
            releaseAmbush(st, city.name, '그 성이 주인 없는 땅이 되어');
          }
          var emptyTail = (disbandTroops > 0 ? ' 남은 예비병 ' + disbandTroops.toLocaleString() + '명 해산.' : '') +
            (disbandWounded > 0 ? ' 부상병 ' + disbandWounded.toLocaleString() + '명 해산.' : '') +
            (freedPrisoners.length ? ' 붙잡아 둔 포로 ' + freedPrisoners.length + '명 석방(' + freedPrisoners.join('·') + ').' : '');
          addLog(st, '🏳 ' + city.name + ' — 아군 장수가 모두 떠나 주인 없는 땅(공백지)이 되었다.' + emptyTail);
          notice(st, '🏳 ' + city.name + '이(가) 주인 없는 땅(공백지)이 되었다' +
            (freedPrisoners.length ? ' — 포로 ' + freedPrisoners.length + '명이 풀려났다' : '') + '.');
          chronAdd(st, st.playerFaction, 'battle', city.name + ' — 장수들이 모두 떠나 주인 없는 땅(공백지)이 되다', 3);
          msg += ' · ' + city.name + '은(는) 주인 없는 땅(공백지)이 되었다' +
            (freedPrisoners.length ? ' (포로 ' + freedPrisoners.length + '명 석방)' : '') + '.';
        }
        break;
      }
      case 'appoint': {
        /* 63차 — 태수 임명
           · 영토 1개 → 군주 고정 (임명 자체를 받지 않는다)
           · 영토 여러 개 → 군주가 주둔한 치소도 다른 장수로 바꿀 수 있고,
             군주를 골라 '군주 직접 통치'로 되돌릴 수도 있다. */
        var ap = p.target;
        var apF = st.factions[st.playerFaction];
        var apRule = govRule(st, city.name);
        if (apRule.locked) return fail(apRule.note);
        /* 75차 — 임명은 그 성의 군주 또는 태수만 내린다 (사자 선택 없음) */
        var apAct = appointActorCheck(st, city, p);
        if (!apAct.ok) return fail(apAct.msg);
        if (crew.indexOf(apAct.name) < 0) crew.push(apAct.name);
        if (!ap || st.officers[ap] === undefined || st.officers[ap].city !== city.name) return fail('이 성의 장수를 골라라.');
        if (st.officers[ap].faction !== st.playerFaction) return fail('우리 장수가 아니다.');
        cost = C.GOLD_APPOINT;
        if (cost > 0 && !pay(st, cost, 0)) return fail('금이 부족하다.');
        if (apF && apF.ruler === ap) {
          city.gov = ap;
          city.order = clamp(city.order + 4, 0, 100);
          msg = '임명 — ' + apAct.role + ' ' + apAct.name + '이(가) 군주 ' + ap + '을(를) ' + city.name + '의 치소로 삼아 직접 다스린다. 민충 +4 (무료)';
          break;
        }
        city.gov = ap;
        city.order = clamp(city.order + 4, 0, 100);
        st.officers[ap].loyalty = clamp(st.officers[ap].loyalty + 8, 0, 100);
        msg = '임명 — ' + apAct.role + ' ' + apAct.name + '이(가) ' + ap + '을(를) ' + city.name + '의 태수로 삼았다. 민충 +4, 충성 +8 (무료)';
        break;
      }
      /* 63차 — 참모 임명: 이 성의 우리 장수(군주 제외) 중 지력 75 이상을 참모로 앉힌다 */
      case 'appointAdvisor': {
        var ad = p.target;
        var adF = st.factions[st.playerFaction];
        var adAct = appointActorCheck(st, city, p);
        if (!adAct.ok) return fail(adAct.msg);
        if (crew.indexOf(adAct.name) < 0) crew.push(adAct.name);
        if (!ad || st.officers[ad] === undefined || st.officers[ad].city !== city.name) return fail('이 성의 장수를 골라라.');
        if (st.officers[ad].faction !== st.playerFaction) return fail('우리 장수가 아니다.');
        if (adF && adF.ruler === ad) return fail('군주는 참모가 될 수 없다.');
        var adIntel = effStat(st, ad, 'intel');
        if (adIntel < ADVISOR_INTEL) {
          return fail('참모는 지력 ' + ADVISOR_INTEL + ' 이상이어야 한다. (' + ad + ' 지력 ' + adIntel + ')');
        }
        cost = 0;
        city.advisor = ad;
        st.officers[ad].loyalty = clamp((st.officers[ad].loyalty || 50) + 5, 0, 100);
        msg = '임명 — ' + adAct.role + ' ' + adAct.name + '이(가) ' + ad + '을(를) ' + city.name + '의 참모로 삼았다. 충성 +5 (지력 ' + adIntel + ' · 최대 병력 상한 ' + fmtNum(officerCap(st, ad)) + ' · 무료)';
        break;
      }
      /* 72차 — 장군 임명: 무력 80 이상 또는 무력+지력 155 이상(군주 제외), 여러 명 임명 가능 */
      case 'appointGeneral': {
        var gT = p.target, gf = st.factions[st.playerFaction];
        var gAct = appointActorCheck(st, city, p);
        if (!gAct.ok) return fail(gAct.msg);
        if (crew.indexOf(gAct.name) < 0) crew.push(gAct.name);
        var go = gT ? st.officers[gT] : null;
        if (!go || go.status !== 'active' || go.faction !== st.playerFaction) return fail('우리 세력의 현역 장수를 골라라.');
        if (gf && gf.ruler === gT) return fail('군주는 장군이 될 수 없다.');
        if (!generalEligible(st, gT)) {
          return fail('장군은 무력 ' + GENERAL_FORCE_MIN + ' 이상 또는 무력+지력 ' + GENERAL_SUM_MIN + ' 이상이어야 한다. (' +
            gT + ' 무력 ' + effStat(st, gT, 'force') + ' · 지력 ' + effStat(st, gT, 'intel') + ')');
        }
        if (!Array.isArray(gf.generals)) gf.generals = [];
        if (gf.generals.indexOf(gT) >= 0) return fail(gT + '은(는) 이미 장군이다.');
        gf.generals.push(gT);
        var gloy0 = go.loyalty;
        go.loyalty = clamp((go.loyalty || 50) + 5, 0, 100);
        msg = '🎖 장군 임명 — ' + gAct.role + ' ' + gAct.name + '이(가) ' + gT + '을(를) 장군으로 삼았다. 최대 병력 상한 ' + fmtNum(officerCap(st, gT)) +
          ' (무력 ' + effStat(st, gT, 'force') + ' · 지력 ' + effStat(st, gT, 'intel') + ') · 충성 +' + (go.loyalty - gloy0) + ' (현재 ' + go.loyalty + ')';
        break;
      }
      /* 72차 — 군사 임명: 세력당 1명(기존 군사는 교체), 지력 85 이상 & 정치 70 이상(군주 제외) */
      case 'appointStrategist': {
        var sT = p.target, sf = st.factions[st.playerFaction];
        var sAct = appointActorCheck(st, city, p);
        if (!sAct.ok) return fail(sAct.msg);
        if (crew.indexOf(sAct.name) < 0) crew.push(sAct.name);
        var so = sT ? st.officers[sT] : null;
        if (!so || so.status !== 'active' || so.faction !== st.playerFaction) return fail('우리 세력의 현역 장수를 골라라.');
        if (sf && sf.ruler === sT) return fail('군주는 군사가 될 수 없다.');
        var sIntel = effStat(st, sT, 'intel'), sPol = effStat(st, sT, 'pol');
        if (sIntel < STRATEGIST_INTEL || sPol < STRATEGIST_POL) {
          return fail('군사는 지력 ' + STRATEGIST_INTEL + ' 이상 & 정치 ' + STRATEGIST_POL + ' 이상이어야 한다. (' +
            sT + ' 지력 ' + sIntel + ' · 정치 ' + sPol + ')');
        }
        var prevS = sf.strategist;
        if (prevS === sT) return fail(sT + '은(는) 이미 우리 나라의 군사다.');
        sf.strategist = sT;
        var sloy0 = so.loyalty;
        so.loyalty = clamp((so.loyalty || 50) + 5, 0, 100);
        msg = '🎖 군사 임명 — ' + sAct.role + ' ' + sAct.name + '이(가) ' + sT + '을(를) 우리 나라의 군사(軍師)로 삼았다. 최대 병력 상한 ' + fmtNum(officerCap(st, sT)) +
          ' (지력 ' + sIntel + ' · 정치 ' + sPol + ') · 충성 +' + (so.loyalty - sloy0) + ' (현재 ' + so.loyalty + ')' +
          (prevS && prevS !== sT ? ' · 이전 군사 ' + prevS + ' 교체' : '');
        break;
      }
      case 'plot': {
        cost = C.GOLD_PLOT;
        var ec = p.targetCity ? st.cities[p.targetCity] : null;
        if (!ec || ec.owner === null || ec.owner === st.playerFaction) return fail('적 성을 골라라.');
        /* 88차 — 밀정을 보내지 않은 적 성은 이간할 수 없다 (등용과 같은 밀정 안개 규칙) */
        if (!spyVisible(st, ec.name)) {
          return fail(ec.name + '의 장수 정보가 없다 — 모략 → 밀정으로 성 내 장수를 먼저 파악하라.');
        }
        /* 53차 — 이간 대상 장수를 직접 고른다(군주 제외). targetOfficerId 가 없으면 기존처럼 무작위 폴백 */
        var foeRuler = st.factions[ec.owner] ? st.factions[ec.owner].ruler : null;
        var foes = officersOf(st, ec.name).filter(function (o) { return o.name !== foeRuler; });
        if (!foes.length) return fail('그 성에는 이간할 장수가 없다 (군주 제외).');
        var victim = null;
        if (p.targetOfficerId) {
          for (var pv = 0; pv < foes.length; pv++) if (foes[pv].name === p.targetOfficerId) victim = foes[pv];
          if (!victim && p.targetOfficerId === foeRuler) return fail('군주는 이간 대상이 될 수 없다.');
          if (!victim) return fail('그 성에 없는 장수는 이간 대상이 될 수 없다.');
        }
        if (!victim) victim = foes[ri(0, foes.length - 1)];
        if (!pay(st, cost, 0)) return fail('금이 부족하다.');
        var ch = 40 + Math.floor(off.intel / 3) - Math.floor(effStat(st, victim.name, 'intel') / 4);
        if (off.trait === '모략') ch += 25;
        ch += (st.stratBonus || 0);            // 삼고초려 — 계략 성공률 보너스
        if (isAlly(st, st.playerFaction, ec.owner)) ch -= 25;
        if (roll(ch)) {
          var drop = ri(10, 25);
          st.officers[victim.name].loyalty = clamp(st.officers[victim.name].loyalty - drop, 0, 100);
          msg = '이간 — ' + victim.name + '의 충성이 ' + drop + ' 떨어졌다. (현재 ' + st.officers[victim.name].loyalty + ')';
          if (st.officers[victim.name].loyalty <= 20 && !isAlly(st, st.playerFaction, ec.owner) &&
              !hireRefusalFor(st, victim.name, st.playerFaction)) {
            if (roll(45)) {
              var oldf = ec.owner;
              st.officers[victim.name].faction = st.playerFaction;
              st.officers[victim.name].city = city.name;
              st.officers[victim.name].status = 'active';
              st.officers[victim.name].loyalty = 60;
              st.officers[victim.name].troops = 0;
              ec.officers = ec.officers.filter(function (x) { return x !== victim.name; });
              city.officers.push(victim.name);
              msg += ' 그리고 ' + victim.name + '이(가) 우리에게 투항했다!';
              if (notableOfficer(victim.name)) {
                chronAdd(st, st.playerFaction, 'recruit', '명장 ' + victim.name + josa(victim.name, '이', '가') + ' 이간에 넘어와 투항하다', 4);
              }
              checkFactionAlive(st, oldf);
            }
          }
        } else {
          msg = '이간 실패 — ' + victim.name + '은(는) 흔들리지 않았다.';
        }
        break;
      }
      case 'rumor': {
        cost = C.GOLD_PLOT;
        var rc = p.targetCity ? st.cities[p.targetCity] : null;
        if (!rc || rc.owner === null || rc.owner === st.playerFaction) return fail('적 성을 골라라.');
        if (!pay(st, cost, 0)) return fail('금이 부족하다.');
        var rc2 = 40 + Math.floor(off.intel / 3) + (off.trait === '모략' ? 20 : 0) + (st.stratBonus || 0);
        if (roll(rc2)) {
          var dd = ri(5, 14);
          rc.order = clamp(rc.order - dd, 0, 100);
          rc.train = clamp(rc.train - ri(1, 4), 0, 100);
          msg = '유언비어 — ' + rc.name + '의 민심이 흔들렸다. 민충 -' + dd + ' (현재 ' + rc.order + ')';
        } else {
          msg = '유언비어 실패 — ' + rc.name + '에서는 소문이 잦아들었다.';
        }
        break;
      }
      /* ---------- 53차 — 이간전(구호탄랑): 두 타국 군주 A·B를 이간질해 서로 싸우게 한다 ---------- */
      case 'instigate': {
        cost = C.GOLD_INSTIGATE;
        var ia = p.factionA, ib = p.factionB;
        if (!ia || !ib || ia === ib) return fail('서로 다른 두 세력을 골라라.');
        if (ia === st.playerFaction || ib === st.playerFaction) return fail('타국 군주 둘을 골라야 한다.');
        var ifa = st.factions[ia], ifb = st.factions[ib];
        if (!ifa || !ifb || !ifa.alive || !ifb.alive) return fail('살아 있는 두 세력을 골라라.');
        if (!off) return fail('이간전을 꾸밀 장수를 골라라.');
        if (!pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        var ich = instigateChance(st, off.name, ia, ib);
        var irA = ifa.ruler || '?', irB = ifb.ruler || '?';
        if (roll(ich)) {
          var prevRel = relOf(st, ia, ib);
          var wasAlly = isAlly(st, ia, ib);
          if (wasAlly) delete st.allies[allyKey(ia, ib)];        // 동맹이면 즉시 깨진다
          var newRel = Math.min(-75, prevRel - 60);              // 적대심 폭발
          setRel(st, ia, ib, newRel);
          instigateState(st)[relKey(ia, ib)] = st.turn + C.INSTIGATE_MONTHS;
          msg = '이간전 성공 — ' + ifa.name + '군(' + irA + ')과 ' + ifb.name + '군(' + irB +
            ') 사이에 불을 붙였다! 호감도 ' + prevRel + ' → ' + relOf(st, ia, ib) + ' (' + relLabel(relOf(st, ia, ib)) + ')' +
            (wasAlly ? ' · 동맹 파기!' : '') + ' · ' + C.INSTIGATE_MONTHS + '개월 안에 서로 칩니다. (성공률 ' + ich + '%)';
          notice(st, '🔥 천하의 소식 — ' + ifa.name + '과 ' + ifb.name + '이(가) 서로 칼을 겨누기 시작했다! (이간전 성공)');
          addLog(st, '🔥 천하의 소식 — ' + ifa.name + '군(' + irA + ')과 ' + ifb.name + '군(' + irB + ')이(가) 이간전에 넘어가 서로 적이 되었다.');
        } else {
          relAdd(st, st.playerFaction, ia, -12);
          relAdd(st, st.playerFaction, ib, -12);
          msg = '이간전 실패 — 밀고가 들통났다. ' + ifa.name + '과 ' + ifb.name + '이(가) 우리를 의심한다. (성공률 ' + ich + '%)';
        }
        break;
      }
      case 'ally': {
        var fid = p.faction;
        var fc = st.factions[fid];
        if (!fc || !fc.alive || fid === st.playerFaction) return fail('동맹할 세력을 골라라.');
        if (isAlly(st, st.playerFaction, fid)) return fail('이미 동맹 중이다.');
        cost = C.GOLD_ALLY;
        if (!pay(st, cost, 0)) return fail('금이 부족하다.');
        var myPow = power(st, st.playerFaction), thPow = power(st, fid);
        var ach = 45 + Math.floor(off.charm / 3) + (off.trait === '설전' ? 20 : 0) - Math.floor(thPow / (myPow + 1) * 15);
        ach += diffMods(st).diploBonus;            /* 76차 — 난이도 등용·외교 보정 */
        ach = clamp(ach, 10, 92);
        /* 68차 — 설전 3합 승리 보정 */
        var adbt = debateFromParam('ally', p.debate);
        if (adbt) {
          if (adbt.instant) ach = 100;
          else ach = clamp(ach + adbt.chance, 10, 95);
        }
        if (roll(ach)) {
          setAlly(st, st.playerFaction, fid, 24);
          fc.trust = clamp(fc.trust + 15, 0, 100);
          relAdd(st, st.playerFaction, fid, 25);
          chronAdd(st, st.playerFaction, 'ally', fc.name + josa(fc.name, '과', '와') + ' 24개월 동맹을 맺다', 4);
          msg = '동맹 성립 — ' + fc.name + '과(와) 24개월의 동맹을 맺었다. 호감도 ' + relOf(st, st.playerFaction, fid) +
            ' (' + relLabel(relOf(st, st.playerFaction, fid)) + ')' +
            (adbt ? ' · 설전 ' + adbt.grade + (adbt.instant ? ' 즉시 성사' : ' ' + (adbt.chance >= 0 ? '+' : '') + adbt.chance + '%') : '');
        } else {
          relAdd(st, st.playerFaction, fid, -3);
          msg = '동맹 결렬 — ' + fc.name + '은(는) 거절했다. (성공률 ' + ach + '%)' +
            (adbt ? ' · 설전 ' + adbt.grade : '');
        }
        break;
      }
      case 'break': {
        var bf = p.faction;
        if (!st.factions[bf] || !isAlly(st, st.playerFaction, bf)) return fail('동맹 중인 세력이 아니다.');
        delete st.allies[allyKey(st.playerFaction, bf)];
        st.factions[bf].trust = clamp(st.factions[bf].trust - 30, 0, 100);
        relAdd(st, st.playerFaction, bf, -45);
        if (st.factions[bf].jointTarget) st.factions[bf].jointTarget = null;
        msg = '동맹 파기 — ' + st.factions[bf].name + '과(와)의 동맹을 버렸다. 천하의 신의가 떨어졌다. 호감도 ' +
          relOf(st, st.playerFaction, bf) + ' (' + relLabel(relOf(st, st.playerFaction, bf)) + ')';
        break;
      }
      case 'declare': {
        var df = p.faction;
        if (!st.factions[df] || !st.factions[df].alive) return fail('세력을 골라라.');
        if (df === st.playerFaction) return fail('자기 자신에게 선전포고할 수 없다.');
        if (isAlly(st, st.playerFaction, df)) return fail('동맹국에는 선전포고할 수 없다. 먼저 파기하라.');
        st.factions[df].trust = clamp(st.factions[df].trust - 20, 0, 100);
        relAdd(st, st.playerFaction, df, -50);
        cost = 0;
        msg = st.factions[df].name + '에 선전포고했다. 이제 언제든 출진할 수 있다. 호감도 ' +
          relOf(st, st.playerFaction, df) + ' (' + relLabel(relOf(st, st.playerFaction, df)) + ')';
        break;
      }
      /* ---------- 병력 배치 (명령력 소모 없음) ---------- */
      case 'assign': {
        if (!city) return fail('성을 골라라.');
        if (!city.owner || city.owner !== st.playerFaction) return fail('우리 성이 아니다.');
        var mode = p.mode || 'set';
        var cityOffs = [];
        city.officers.forEach(function (on) {
          var oo = st.officers[on];
          if (oo && oo.status === 'active' && oo.faction === city.owner) cityOffs.push(oo);
        });
        if (!cityOffs.length) return fail('이 성에는 병력을 맡길 장수가 없다.');
        var total = Math.max(0, Math.round(city.troops));
        if (mode === 'even') {
          var per = Math.floor(total / cityOffs.length);
          var rest = total - per * cityOffs.length;
          cityOffs.forEach(function (oo, i) {
            assignTroops(st, city, oo, per + (i < rest ? 1 : 0));
          });
          msg = city.name + ' 병력 배치 — 장수 ' + cityOffs.length + '명에게 ' + total.toLocaleString() + '명을 고루 나눴다.';
        } else if (mode === 'withdraw') {
          cityOffs.forEach(function (oo) { assignTroops(st, city, oo, 0); });
          msg = city.name + ' 병력 배치 — 모든 부대의 병력을 거두었다. 예비병력 ' + total.toLocaleString() + '명.';
        } else if (mode === 'reserve') {
          var list = (p.officers && p.officers.length) ? p.officers.slice() : cityOffs.map(function (x) { return x.name; });
          var valid = [];
          list.forEach(function (n) {
            var oo = st.officers[n];
            if (oo && oo.city === city.name && oo.status === 'active' && oo.faction === city.owner) valid.push(oo);
          });
          if (!valid.length) return fail('병력을 맡길 장수를 골라라.');
          var rsv = reserveOf(st, city.name);
          if (rsv <= 0) return fail('예비병력이 없다.');
          var each = Math.floor(rsv / valid.length);
          valid.forEach(function (oo, i) {
            assignTroops(st, city, oo, Math.max(0, troopsOf(st, oo.name) + each + (i === 0 ? rsv - each * valid.length : 0)));
          });
          msg = city.name + ' 예비병력 ' + rsv.toLocaleString() + '명을 ' + valid.length + '부대에 나눠 맡겼다.';
        } else {
          var tgt = p.officer ? st.officers[p.officer] : null;
          if (!tgt || tgt.city !== city.name || tgt.status !== 'active' || tgt.faction !== city.owner) return fail('이 성의 장수를 골라라.');
          var others = assignedOf(st, city.name) - troopsOf(st, p.officer);
          var maxT = Math.max(0, total - others);
          /* 68차 — 장수별 최대 병력 상한(기본 12,000 + 관직 증원). 이미 상한을 넘어 맡고 있던 병력은 줄이지 않는다 */
          var capO = Math.max(officerCap(st, p.officer), troopsOf(st, p.officer));
          if (maxT > capO) maxT = capO;
          var val;
          if (mode === 'add') val = troopsOf(st, p.officer) + Math.floor(p.value || 0);
          else if (mode === 'max') val = maxT;
          else val = Math.floor(p.value || 0);
          val = clamp(val, 0, maxT);
          assignTroops(st, city, tgt, val);
          msg = city.name + ' 병력 배치 — ' + tgt.name + '에게 ' + val.toLocaleString() + '명. 예비 ' + reserveOf(st, city.name).toLocaleString() + '명.';
        }
        break;
      }
      /* ---------- 군사 · 병과 편제 ---------- */
      case 'equip': {
        if (!city) return fail('성을 골라라.');
        var eqName = p.target;
        var eqo = st.officers[eqName];
        var wep = p.weapon;
        if (SG3.TROOPS.indexOf(wep) < 0) return fail('병과를 골라라.');
        if (!eqo || eqo.city !== city.name || eqo.faction !== st.playerFaction) return fail('이 성의 장수를 골라라.');
        st.officers[eqName].weapon = wep === '보병' ? null : wep;
        var wdef = SG3.WEAPONS[wep];
        msg = city.name + ' 편제 — ' + eqName + ' 부대를 ' + wep + '(으)로 편성했다.' +
          (wdef ? ' (출진 시 병력 100명당 ' + wdef.label + ' 1점 소모)' : ' (무기 없이 싸우는 기본 부대)');
        break;
      }
      /* ---------- 상인 ---------- */
      case 'buyFood': {
        if (!city) return fail('성을 골라라.');
        var qf = Math.floor(Number(p.qty) || 0);
        if (qf <= 0) return fail('매입할 양을 입력하라.');
        var pf = pricesOf(city);
        /* 87차 — 소량 매입 반올림 차익 차단: 1,000석당 정수가로 환산해 매입은 올림(최소 1금) */
        var buyLot = Math.max(1, Math.round(pf.foodBuy * FOOD_PRICE_LOT));
        var cf = Math.ceil(qf * buyLot / FOOD_PRICE_LOT);
        if (cf < 1) cf = 1;
        if (city.gold < cf) return fail('이 성의 금이 부족하다. (필요 ' + cf + '금)');
        city.gold -= cf; city.food += qf;
        msg = city.name + ' 상인 — 군량 ' + qf.toLocaleString() + '석 매입, 금 ' + cf + ' 지불 (1,000석 ' + buyLot + '금)';
        break;
      }
      case 'sellFood': {
        if (!city) return fail('성을 골라라.');
        var qs = Math.floor(Number(p.qty) || 0);
        if (qs <= 0) return fail('매출할 양을 입력하라.');
        if (city.food < qs) return fail('이 성의 병량이 부족하다.');
        var ps = pricesOf(city);
        /* 87차 — 매출은 내림. 매입(올림)보다 비싸지므로 어떤 수량으로도 되팔아 금이 늘지 않는다 */
        var sellLot = Math.max(0, Math.round(ps.foodSell * FOOD_PRICE_LOT));
        var cs = Math.floor(qs * sellLot / FOOD_PRICE_LOT);
        if (cs <= 0) return fail('매출 대금이 0금이다 — 더 많이 팔아라. (1,000석 ' + sellLot + '금)');
        city.food -= qs; city.gold += cs;
        msg = city.name + ' 상인 — 군량 ' + qs.toLocaleString() + '석 매출, 금 ' + cs + ' 수입 (1,000석 ' + sellLot + '금)';
        break;
      }
      case 'buyHorse':
      case 'buyCrossbow':
      case 'buyHeavy': {
        if (!city) return fail('성을 골라라.');
        var qw = Math.floor(p.qty || 0);
        if (qw <= 0) return fail('매입할 수량을 입력하라.');
        var key = action === 'buyHorse' ? 'horses' : (action === 'buyCrossbow' ? 'crossbows' : 'heavyCrossbows');
        var label = action === 'buyHorse' ? '군마' : (action === 'buyCrossbow' ? '노궁' : '강노');
        var pr = action === 'buyHorse' ? pricesOf(city).horse : (action === 'buyCrossbow' ? pricesOf(city).crossbow : pricesOf(city).heavy);
        var cw = qw * pr;
        if (city.gold < cw) return fail('이 성의 금이 부족하다. (필요 ' + cw + '금)');
        city.gold -= cw;
        city[key] = (city[key] || 0) + qw;
        msg = city.name + ' 상인 — ' + label + ' ' + qw + '점 매입, 금 ' + cw + ' 지불 (1점 ' + pr + '금)';
        break;
      }
      /* ---------- 세율 (정책 — 명령력 소모 없음) ---------- */
      case 'tax': {
        var tr = setTax(st, {
          scope: p.scope === 'city' ? 'city' : 'faction',
          rate: p.rate,
          city: p.city || (city ? city.name : null),
          inherit: !!p.inherit
        });
        if (!tr.ok) return tr;
        msg = tr.msg;
        break;
      }
      /* ---------- 밀정 — 타국 성의 사정을 6개월간 엿본다 (모략) ---------- */
      case 'scout': {
        cost = C.GOLD_SCOUT;
        var sg = p.targetCity ? st.cities[p.targetCity] : null;
        if (!sg || !sg.owner || sg.owner === st.playerFaction) return fail('살필 타국 성을 골라라.');
        if (!off) return fail('밀정을 보낼 장수를 골라라.');
        if (!pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        var sch = scoutChance(st, city ? city.name : null, off.name, sg.name);
        if (roll(sch)) {
          if (hotseatOn(st)) {
            if (!st.hotseatSpies || typeof st.hotseatSpies !== 'object') st.hotseatSpies = {};
            var hsp = st.hotseatSpies[st.playerFaction] || (st.hotseatSpies[st.playerFaction] = {});
            hsp[sg.name] = st.turn + C.SPY_MONTHS;
          } else spyState(st)[sg.name] = st.turn + C.SPY_MONTHS;
          msg = '밀정 성공 — ' + off.name + '이(가) 보낸 첩자가 ' + sg.name + '에 잠입했다. ' + C.SPY_MONTHS +
            '개월간 병력·금·군량·장수가 드러난다. (성공률 ' + sch + '%)';
          notice(st, '🔍 밀정 성공 — ' + sg.name + '의 사정이 ' + C.SPY_MONTHS + '개월간 보인다');
        } else {
          msg = '밀정 실패 — ' + sg.name + '의 경비가 삼엄해 첩자가 돌아왔다. (성공률 ' + sch + '%)';
        }
        break;
      }
      /* ---------- 76차 — 매복의 독 · 내응: 장수 1명이 적 성에 거짓 항복해 잠입한다 ---------- */
      case 'ambush': {
        cost = C.GOLD_AMBUSH;
        var ac = p.targetCity ? st.cities[p.targetCity] : null;
        if (!ac || !ac.owner || ac.owner === st.playerFaction) return fail('적 성을 골라라.');
        if (isAlly(st, st.playerFaction, ac.owner)) return fail('동맹국의 성에는 첩자를 들일 수 없다. 먼저 동맹을 파기하라.');
        if (!off || !city) return fail('잠입시킬 장수를 골라라.');
        if (off.name === st.factions[st.playerFaction].ruler) return fail('군주는 첩자로 잠입시킬 수 없다.');
        if (off.faction !== st.playerFaction || off.status !== 'active' || off.city !== city.name) return fail('이 성에 있는 우리 장수를 골라라.');
        if (ambushOf(st, ac.name)) return fail(ac.name + '에는 이미 내응 첩자 ' + ambushOf(st, ac.name).officer + '이(가) 숨어 있다.');
        if (st.ambushes && st.ambushes[ac.name] && st.ambushes[ac.name].faction !== st.playerFaction) return fail(ac.name + '에는 이미 다른 첩자가 숨어 있다.');
        if (!pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        var ach = ambushChance(st, off.name, ac.name);
        if (roll(ach)) {
          var abTroops = Math.max(0, Math.round(troopsOf(st, off.name)));
          city.officers = city.officers.filter(function (x) { return x !== off.name; });
          city.troops = Math.max(0, Math.round(city.troops) - abTroops);
          st.officers[off.name].status = 'ambush';
          st.officers[off.name].city = ac.name;
          st.officers[off.name].ambushFrom = city.name;
          st.officers[off.name].troops = abTroops;
          ambushState(st)[ac.name] = {
            officer: off.name, faction: st.playerFaction, city: ac.name, home: city.name, ownerAt: ac.owner,
            since: st.turn, until: st.turn + C.AMBUSH_MONTHS, placed: st.year + '년 ' + st.month + '월'
          };
          msg = '매복의 독 · 내응 성공 — ' + off.name + '이(가) 부하 ' + abTroops.toLocaleString() + '명과 ' + ac.name +
            '에 거짓 항복해 잠입했다. ' + C.AMBUSH_MONTHS + '개월 안에 그 성을 공격하면 성문을 열고 내응한다. (성공률 ' + ach + '%)';
          notice(st, '🕸 매복의 독 — ' + off.name + '이(가) ' + ac.name + ' 성 안에서 내응을 기다린다 (' + abTroops.toLocaleString() + '명)');
        } else {
          if (roll(40)) {
            /* 발각되어 붙잡힘 — 적의 처분(항복/석방)을 받는다 */
            var abT2 = Math.max(0, Math.round(troopsOf(st, off.name)));
            city.officers = city.officers.filter(function (x) { return x !== off.name; });
            city.troops = Math.max(0, Math.round(city.troops) - abT2);
            var abo = st.officers[off.name];
            abo.status = 'prisoner'; abo.faction = null; abo.troops = 0;
            abo.prisonCity = ac.name; abo.hireTried = false;
            aiPrisoner(st, off.name, ac.owner);
            var abAfter = st.officers[off.name];
            if (abAfter && abAfter.faction === ac.owner) {
              msg = '매복의 독 실패 — ' + off.name + '이(가) ' + ac.name + '에서 붙잡혀 적에게 항복했다... (성공률 ' + ach + '%)';
              notice(st, '🕸 매복의 독 실패 — ' + off.name + '이(가) ' + ac.name + '에서 붙잡혀 적에게 항복했다.');
            } else {
              msg = '매복의 독 실패 — ' + off.name + '이(가) ' + ac.name + '에서 붙잡혔다가 풀려나 그곳 재야가 되었다. (성공률 ' + ach + '%)';
              notice(st, '🕸 매복의 독 실패 — ' + off.name + '이(가) 붙잡혀 ' + ac.name + '의 재야가 되었다.');
            }
          } else {
            msg = '매복의 독 실패 — ' + off.name + '의 거짓 항복이 ' + ac.name + '의 경비에 들통나 달아났다. 간신히 우리 성으로 돌아왔다. (성공률 ' + ach + '%)';
          }
        }
        break;
      }
      /* ---------- 외교 — 금·군량 선물 (호감도 상승) ---------- */
      case 'gift': {
        var gf = p.faction ? st.factions[p.faction] : null;
        if (!gf || !gf.alive || p.faction === st.playerFaction) return fail('선물할 세력을 골라라.');
        if (!off) return fail('사신으로 보낼 장수를 골라라.');
        var gkind = p.kind === 'food' ? 'food' : 'gold';
        var amt = Math.max(0, Math.floor(p.amount || 0));
        if (amt <= 0) return fail('보낼 양을 골라라.');
        cost = gkind === 'gold' ? amt : 0;
        if (!pay(st, cost, gkind === 'food' ? amt : 0)) {
          return fail(gkind === 'gold' ? '금이 부족하다. (필요 ' + fmtNum(amt) + '금)' : '병량이 부족하다. (필요 ' + fmtNum(amt) + '석)');
        }
        var gg = Math.round(amt / (gkind === 'gold' ? 80 : 2500)) + Math.floor(off.charm / 25) +
          Math.floor((off.diplo || 0) / 5);
        if (isAlly(st, st.playerFaction, p.faction)) gg = Math.round(gg * 1.3);
        /* 68차 — 설전 3합 승리 보정 (친선 호감도 추가) */
        var gdbt = debateFromParam('gift', p.debate);
        if (gdbt && gdbt.relation) gg += gdbt.relation;
        gg = clamp(gg, 1, 40);
        var rb = relOf(st, st.playerFaction, p.faction);
        var ra = relAdd(st, st.playerFaction, p.faction, gg);
        msg = gf.name + '에 ' + (gkind === 'gold' ? '금 ' + fmtNum(amt) : '군량 ' + fmtNum(amt) + '석') +
          '을(를) 보냈다 — 호감도 +' + (ra - rb) + ' (' + relLabel(ra) + ' ' + ra + ')' +
          (gdbt ? ' · 설전 ' + gdbt.grade + ' +' + gdbt.relation : '');
        break;
      }
      /* ---------- 외교 — 금·군량 원조 요청 ---------- */
      case 'aid': {
        var af = p.faction ? st.factions[p.faction] : null;
        if (!af || !af.alive || p.faction === st.playerFaction) return fail('원조를 청할 세력을 골라라.');
        if (!off) return fail('사신으로 보낼 장수를 골라라.');
        var akind = p.kind === 'food' ? 'food' : 'gold';
        var aamt = Math.max(0, Math.floor(p.amount || 0));
        if (aamt <= 0) return fail('청할 양을 골라라.');
        var arel = relOf(st, st.playerFaction, p.faction);
        var ach2 = 12 + Math.round(arel * 0.45) + Math.floor(off.charm / 4) + Math.floor(off.pol / 6) +
          Math.floor((off.diplo || 0) / 4) + (off.trait === '설전' ? 15 : 0) +
          (isAlly(st, st.playerFaction, p.faction) ? 25 : 0) -
          Math.round(aamt / (akind === 'gold' ? 150 : 5000));   // 82차 — 군량 10배 스케일 (500 → 5,000)
        ach2 += diffMods(st).diploBonus;           /* 76차 — 난이도 등용·외교 보정 */
        ach2 = clamp(ach2, 5, 92);
        if (roll(ach2)) {
          var given = 0;
          citiesOf(st, p.faction).slice().sort(function (x, y) {
            return (akind === 'gold' ? y.gold - x.gold : y.food - x.food);
          }).forEach(function (cc) {
            if (given >= aamt) return;
            var take = Math.min(akind === 'gold' ? cc.gold : cc.food, aamt - given);
            if (take <= 0) return;
            if (akind === 'gold') cc.gold -= take; else cc.food -= take;
            given += take;
          });
          var dest = (city && city.owner === st.playerFaction) ? city : citiesOf(st, st.playerFaction)[0];
          if (akind === 'gold') dest.gold += given; else dest.food += given;
          relAdd(st, st.playerFaction, p.faction, 3);
          msg = '원조 성사 — ' + af.name + '이(가) ' + (akind === 'gold' ? '금 ' : '군량 ') + fmtNum(given) +
            (akind === 'gold' ? '' : '석') + '을(를) 보내왔다. ' + dest.name + '에 들였다. (성공률 ' + ach2 + '%)';
        } else {
          var rl0 = relOf(st, st.playerFaction, p.faction);
          var rl1 = relAdd(st, st.playerFaction, p.faction, -8);
          msg = '원조 거절 — ' + af.name + '이(가) 손을 저었다. 호감도 ' + (rl1 - rl0) + ' (현재 ' + rl1 + ')' +
            ' (성공률 ' + ach2 + '%)';
        }
        break;
      }
      /* ---------- 외교 — 공동 공격 요청 (AI 목표 연동) ---------- */
      case 'joint': {
        var jf = p.faction ? st.factions[p.faction] : null;
        if (!jf || !jf.alive || p.faction === st.playerFaction) return fail('함께 싸울 세력을 골라라.');
        if (!off) return fail('사신으로 보낼 장수를 골라라.');
        var jt = p.targetCity ? st.cities[p.targetCity] : null;
        if (!jt || !jt.owner || jt.owner === st.playerFaction || jt.owner === p.faction) {
          return fail('함께 칠 적 성을 골라라.');
        }
        var jrel = relOf(st, st.playerFaction, p.faction);
        var jch = 2 + Math.round(jrel * 0.5) + Math.floor(off.charm / 4) +
          Math.floor((off.diplo || 0) / 4) + (off.trait === '설전' ? 12 : 0) +
          (isAlly(st, st.playerFaction, p.faction) ? 30 : 0);
        jch += diffMods(st).diploBonus;            /* 76차 — 난이도 등용·외교 보정 */
        jch = clamp(jch, 3, 92);
        if (roll(jch)) {
          jf.jointTarget = {
            city: jt.name, until: st.turn + C.JOINT_MONTHS, by: st.playerFaction,
            asked: st.year + '년 ' + st.month + '월'
          };
          relAdd(st, st.playerFaction, p.faction, 8);
          msg = '공동 공격 성사 — ' + jf.name + '이(가) ' + C.JOINT_MONTHS + '개월 안에 ' + jt.name +
            '을(를) 함께 치기로 했다. (성공률 ' + jch + '%)';
          notice(st, '🤝 ' + jf.name + '과(와) ' + jt.name + ' 공동 공격에 합의했다');
        } else {
          var jl0 = relOf(st, st.playerFaction, p.faction);
          var jl1 = relAdd(st, st.playerFaction, p.faction, -6);
          msg = '공동 공격 거절 — ' + jf.name + '은(는) 지금은 어렵다고 답했다. 호감도 ' + (jl1 - jl0) +
            ' (현재 ' + jl1 + ') (성공률 ' + jch + '%)';
        }
        break;
      }
      /* ---------- 84차 — ③ 외교 확장: 정전(휴전) ----------
         일정 기간(기본 12개월) 서로 치지 않는다. 금·사신 매력·설전으로 성사한다. */
      case 'truce': {
        var trf = p.faction ? st.factions[p.faction] : null;
        if (!trf || !trf.alive || p.faction === st.playerFaction) return fail('정전을 청할 세력을 골라라.');
        if (isAlly(st, st.playerFaction, p.faction)) return fail('동맹국과는 정전을 맺을 필요가 없다.');
        if (isTruce(st, st.playerFaction, p.faction)) return fail('이미 정전 중이다. (' + truceLeft(st, st.playerFaction, p.faction) + '개월 남음)');
        if (!off) return fail('사신으로 보낼 장수를 골라라.');
        cost = C.GOLD_TRUCE;
        if (!pay(st, cost, 0)) return fail('금이 부족하다. (필요 ' + cost + '금)');
        var tmonths = (p.months === 6 || p.months === 24) ? p.months : C.TRUCE_MONTHS;
        var tch = truceChance(st, off, p.faction, tmonths);
        var tdbt = debateFromParam('truce', p.debate);
        if (tdbt) {
          if (tdbt.instant) tch = 100;
          else tch = clamp(tch + tdbt.chance, 5, 95);
        }
        if (roll(tch)) {
          setTruce(st, st.playerFaction, p.faction, tmonths);
          relAdd(st, st.playerFaction, p.faction, 12);
          chronAdd(st, st.playerFaction, 'ally', trf.name + josa(trf.name, '과', '와') + ' ' + tmonths + '개월 정전을 맺다', 3);
          msg = '정전 성립 — ' + trf.name + '과(와) ' + tmonths + '개월간 서로 치지 않기로 했다. 호감도 ' +
            relOf(st, st.playerFaction, p.faction) + ' (' + relLabel(relOf(st, st.playerFaction, p.faction)) + ')' +
            (tdbt ? ' · 설전 ' + tdbt.grade + (tdbt.instant ? ' 즉시 성사' : ' ' + (tdbt.chance >= 0 ? '+' : '') + tdbt.chance + '%') : '');
          notice(st, '🕊 ' + trf.name + '과(와) ' + tmonths + '개월 정전에 합의했다');
        } else {
          relAdd(st, st.playerFaction, p.faction, -4);
          msg = '정전 결렬 — ' + trf.name + '은(는) 칼을 거뒀지 않았다. (성공률 ' + tch + '%)' +
            (tdbt ? ' · 설전 ' + tdbt.grade : '');
        }
        break;
      }
      /* ---------- 84차 — ③ 외교 확장: 항복 권고 ----------
         압도적 국력·국경 인접·사신 매력·설전 조건이 맞으면 약소·고립 세력을 흡수한다. */
      case 'surrender': {
        var srf = p.faction ? st.factions[p.faction] : null;
        if (!srf || !srf.alive || p.faction === st.playerFaction) return fail('항복을 권할 세력을 골라라.');
        var selig = surrenderEligible(st, p.faction);
        if (!selig.ok) return fail(selig.msg);
        if (!off) return fail('사신으로 보낼 장수를 골라라.');
        cost = 0;
        var sch64 = surrenderChance(st, off, p.faction);
        var sdbt = debateFromParam('surrender', p.debate);
        if (sdbt) {
          if (sdbt.instant) sch64 = 100;
          else sch64 = clamp(sch64 + sdbt.chance, 5, 95);
        }
        if (roll(sch64)) {
          var srn = srf.name, src = citiesOf(st, p.faction).length;
          var sok = absorbFaction(st, p.faction, st.playerFaction);
          if (!sok) return fail('항복 권고 대상을 흡수하지 못했다.');
          msg = '항복 권고 성사 — ' + srn + '군이 ' + src + '개 성을 들고 우리에게 항복해 흡수되었다! ' +
            '(전력 ' + fmtNum(selig.myPow) + ' vs ' + fmtNum(selig.thPow) + ' · 성공률 ' + sch64 + '%)' +
            (sdbt ? ' · 설전 ' + sdbt.grade + (sdbt.instant ? ' 즉시 성사' : ' ' + (sdbt.chance >= 0 ? '+' : '') + sdbt.chance + '%') : '');
          notice(st, '🏳 ' + srn + '군이 항복 권고를 받아들여 우리에게 흡수되었다! (성 ' + src + '개)');
          chronAdd(st, st.playerFaction, 'ally', srn + '군이 항복 권고를 받아들여 흡수되다 — 성 ' + src + '개 · 장수 합류', 5);
          try { checkFactionAlive(st, p.faction); } catch (eS) { /* 무시 */ }
        } else {
          relAdd(st, st.playerFaction, p.faction, -10);
          srf.trust = clamp((srf.trust || 60) - 5, 0, 100);
          msg = '항복 권고 거절 — ' + srf.name + '은(는) “아직 싸울 수 있다”고 답했다. 호감도 -10 (성공률 ' + sch64 + '%)' +
            (sdbt ? ' · 설전 ' + sdbt.grade : '');
        }
        break;
      }
      /* ---------- 68차 — 관직 수여/해임 (무료, 명령력 소모 없음) ---------- */
      case 'office': {
        if (!p.target) return fail('관직을 받을 장수를 골라라.');
        if (p.remove) {
          r = dismissOffice(st, p.target);
          if (!r.ok) return r;
          msg = r.msg;
        } else {
          r = grantOffice(st, p.target, p.office);
          if (!r.ok) return r;
          msg = r.msg;
        }
        break;
      }
      default:
        return fail('알 수 없는 명령이다.');
    }

    if (!FREE_ACTIONS[action]) {
      st.commandLeft--;
      crew.forEach(function (n) { if (st.officers[n]) st.officers[n].acted = true; });
    }
    /* 장수가 성을 떠났거나 새로 임명했으면 태수 자리를 다시 잡아 둔다 (인사 → 임명으로 언제든 교체)
       63차 — 영토 1개 세력의 '태수 = 군주' 규칙도 여기서 함께 맞춘다 */
    if (action === 'move' || action === 'appoint' || action === 'appointAdvisor' || action === 'ambush') autoGovernors(st);
    /* 71차 — 명령 전후 수치 변화(성 주요 수치 + 인사 명령의 대상 충성) */
    var chg = cityChgDiff(chgBefore, st, city);
    if (chgLoy !== null && chgTgt && CHG_LOYALTY_ACTS.indexOf(action) >= 0 &&
        st.officers[chgTgt] && typeof st.officers[chgTgt].loyalty === 'number') {
      var loyA = st.officers[chgTgt].loyalty;
      if (loyA !== chgLoy) chg.push({ k: '충성', f: 'loyalty', b: chgLoy, a: loyA, d: loyA - chgLoy });
    }
    addLog(st, msg);
    return { ok: true, msg: msg, state: st, action: action, officer: crew.length ? crew[0] : (offName || null),
      officers: crew, gain: r, detail: detail, chg: chg };
  }

  function fail(msg) { return { ok: false, msg: msg }; }
  /* 등용 성공률 (%) — 화면(미리보기)과 실제 판정이 같은 함수를 쓴다
     설득(무료) < 금 제공(+30) < 보물 증정(+45). 사자의 매력·정치, 대상의 지력, 특기, 전국옥새가 더해진다. */
  function hireChance(st, cityName, officerName, targetName, method, treasureId) {
    var off = officerObj(st, officerName);
    var tb = SG3.OFF[targetName];
    if (!off || !tb) return 0;
    var m = method === 'gold' ? 'gold' : (method === 'treasure' ? 'treasure' : 'persuade');
    var chance = 35 + Math.floor(off.charm / 3) + Math.floor(off.pol / 4) - Math.floor(effStat(st, targetName, 'intel') / 8);
    if (off.trait === '설전') chance += 20;
    if (off.trait === '모략') chance += 5;
    /* 타국 성의 현역 장수를 빼내올 때 — 충성이 낮을수록, 사신의 매력·정치가 높을수록 쉽다 */
    var tgt = st.officers ? st.officers[targetName] : null;
    var foreign = !!(tgt && tgt.status === 'active' && tgt.faction && tgt.faction !== st.playerFaction &&
      tgt.city && cityName && isAdj(cityName, tgt.city));
    if (foreign) {
      if (st.factions[tgt.faction] && st.factions[tgt.faction].ruler === targetName) return 0;
      var loy = typeof tgt.loyalty === 'number' ? tgt.loyalty : 60;
      chance = 20 + Math.floor(off.charm / 3) + Math.floor(off.pol / 5) -
        Math.floor(effStat(st, targetName, 'intel') / 10) + Math.round((65 - loy) * 0.7);
      if (off.trait === '설전') chance += 15;
      if (off.trait === '모략') chance += 8;
    }
    var f = st.factions[st.playerFaction];
    if (f && f.ruler === officerName) chance += 15;
    chance += (off.recruit || 0);                 // 전국옥새 — 등용 보정
    if (m === 'gold') chance += HIRE_GOLD_BONUS;
    if (m === 'treasure') chance += HIRE_TREASURE_BONUS;
    if (m === 'treasure' && treasureId) {
      var t = treDef(treasureId);                  // 진기한 보물일수록 마음이 움직인다
      if (t) chance += (t.force || 0) + (t.intel || 0) + (t.charm || 0) + (t.pol || 0);
    }
    /* 68차 — 작위·헌제 명분 보너스 */
    chance += (factionBuff(st, st.playerFaction).hire || 0);
    chance += diffMods(st).diploBonus;            // 76차 — 난이도: 하 +10 · 상 −8
    return clamp(chance, 5, 95);
  }
  /* ---------- 95차 — 적장 등용 시 휘하 병력 귀순 비율 ----------
     타국 성의 장수를 빼내오는 데 성공하면 그의 병력 중 일부가 따라온다.
       · 장수 인망(매력)이 높을수록 ↑ · 옛 군주에 대한 충성이 낮을수록 ↑
       · 옛 군주 인망이 낮을수록 ↑ · 등용한 새 군주 인망이 높을수록 ↑
     결과는 0 ~ 0.60 (최대 60%). 나머지 병력은 옛 성의 예비병력으로 남는다. */
  function defectTroopRatio(st, o, oldOwnerFid, newOwnerFid) {
    if (!st || !o) return 0;
    var base = (o.name && SG3.OFF[o.name]) || {};
    var charm = typeof base.charm === 'number' ? base.charm : 50;
    var loyalty = typeof o.loyalty === 'number' ? o.loyalty : 60;
    function lordCharm(fid) {
      var f = st.factions && fid ? st.factions[fid] : null;
      var rb = f && f.ruler ? SG3.OFF[f.ruler] : null;
      return (rb && typeof rb.charm === 'number') ? rb.charm : 50;
    }
    var oldC = lordCharm(oldOwnerFid), newC = lordCharm(newOwnerFid);
    var ratio = 0.15 + (charm - 60) / 250 + (75 - loyalty) / 160 + (newC - oldC) / 250;
    return clamp(ratio, 0, 0.60);
  }
  /* 등용 후보 — 이 성의 재야 인재 + 도로로 이어진 타국 성의 현역 장수(군주 제외) */
  function hireCandidates(st, cityName) {
    var out = [];
    var c = st.cities ? st.cities[cityName] : null;
    if (!c) return out;
    (c.officers || []).forEach(function (n) {
      var o = st.officers[n];
      if (o && o.status === 'free') out.push({ name: n, kind: 'free', city: cityName, loyalty: o.loyalty });
    });
    var info = SG3.city(cityName);
    (info ? info.adj : []).forEach(function (n) {
      var ec = st.cities[n];
      if (!ec || !ec.owner || ec.owner === st.playerFaction) return;
      if (isAlly(st, st.playerFaction, ec.owner)) return;      // 동맹국의 장수는 빼내지 않는다
      /* 87차 — 밀정을 보내지 않은 성은 장수 목록·충성·능력치를 가리고 잠금 항목만 보여 준다 */
      if (!spyVisible(st, n)) {
        out.push({ kind: 'enemyHidden', city: n, owner: ec.owner, locked: true });
        return;
      }
      (ec.officers || []).forEach(function (on) {
        var o = st.officers[on];
        if (!o || o.status !== 'active' || o.faction !== ec.owner) return;
        if (st.factions[ec.owner] && st.factions[ec.owner].ruler === on) return;
        out.push({ name: on, kind: 'enemy', city: n, loyalty: o.loyalty, owner: ec.owner });
      });
    });
    return out;
  }
  /* 88차 — 이간 후보 — 87차 등용(hireCandidates)과 같은 밀정 안개 규칙.
     밀정을 보내 정찰이 유효한 적 성(spyVisible)만 군주를 뺀 장수 정보를 돌려주고,
     미정찰 적 성은 잠금 항목 하나만 돌려준다 (이름·충성·능력치 비공개). */
  function alienateCandidates(st, cityName) {
    var out = [];
    var c = st && st.cities ? st.cities[cityName] : null;
    if (!c || !c.owner || c.owner === st.playerFaction) return out;
    if (!spyVisible(st, cityName)) {
      out.push({ kind: 'enemyHidden', city: cityName, owner: c.owner, locked: true });
      return out;
    }
    var ruler = st.factions[c.owner] ? st.factions[c.owner].ruler : null;
    (c.officers || []).forEach(function (on) {
      var o = st.officers[on];
      if (!o || o.status !== 'active' || o.faction !== c.owner) return;
      if (on === ruler) return;
      out.push({ kind: 'enemy', name: on, city: cityName, owner: c.owner, loyalty: o.loyalty });
    });
    return out;
  }
  function pay(st, gold, food) {
    var cs = citiesOf(st, st.playerFaction);
    var tg = 0, tf = 0;
    cs.forEach(function (c) { tg += c.gold; tf += c.food; });
    if (tg < gold || tf < food) return false;
    // 금은 군주 소재 성(없으면 첫 성)에서 차감, 부족하면 순차 차감
    var need = gold;
    var sorted = cs.slice().sort(function (a, b) { return b.gold - a.gold; });
    sorted.forEach(function (c) { if (need > 0) { var take = Math.min(c.gold, need); c.gold -= take; need -= take; } });
    var needF = food;
    sorted.forEach(function (c) { if (needF > 0) { var take2 = Math.min(c.food, needF); c.food -= take2; needF -= take2; } });
    return true;
  }
  function isAdj(a, b) {
    var c = SG3.city(a);
    return c && c.adj.indexOf(b) >= 0;
  }

  /* ============================================================
     출진 지참 물자 (51차) — 군자금(금) · 군량(쌀)
       · 출진할 때 성의 금·군량 중 전쟁에 가져갈 몫을 정해 미리 뺀다.
       · 전투 중 10합(1개월)마다 생존 병력에 비례해 군량이 줄고, 바닥나면 아사 패널티.
       · 군자금은 반란 계략·적장 회유(등용)에 쓰고, 이기면 남은 몫이 점령한 성에 합산된다.
     ============================================================ */
  /* 지참 권장량 — 병력 3개월치 + 기본. 성 보유량보다 많이 권하지 않는다 */
  function sortieSuggest(st, fromName, officerNames) {
    var c = st && st.cities ? st.cities[fromName] : null;
    if (!c) return { gold: 0, food: 0, maxGold: 0, maxFood: 0, troops: 0, needFood: 0 };
    var troops = 0;
    (officerNames || []).forEach(function (n) { troops += troopsOf(st, n); });
    if (troops <= 0) troops = Math.round(c.troops || 0);
    var needFood = Math.round(troops / 1000 * C.FOOD_PER_MONTH * C.SORTIE_MONTHS) + C.SORTIE_FOOD_BASE;
    var maxGold = Math.max(0, Math.floor(c.gold || 0));
    var maxFood = Math.max(0, Math.floor(c.food || 0));
    return {
      gold: Math.min(maxGold, C.SORTIE_GOLD_SUGGEST),
      food: Math.min(maxFood, needFood),
      maxGold: maxGold, maxFood: maxFood,
      troops: troops, needFood: needFood
    };
  }
  /* 지참분을 성에서 뺀다 — 실제로 뺀 값(0~보유량)을 돌려준다 */
  function takeSortieSupply(st, fromName, gold, food) {
    var c = st && st.cities ? st.cities[fromName] : null;
    if (!c) return { gold: 0, food: 0 };
    var g = clamp(Math.floor(Number(gold) || 0), 0, Math.max(0, Math.floor(c.gold || 0)));
    var f = clamp(Math.floor(Number(food) || 0), 0, Math.max(0, Math.floor(c.food || 0)));
    c.gold = Math.max(0, c.gold - g);
    c.food = Math.max(0, c.food - f);
    return { gold: g, food: f };
  }

  /* ---------- 전투 가능 여부 ---------- */
  function battlePlan(st, fromName, toName, officerNames) {
    var from = st.cities[fromName], to = st.cities[toName];
    if (!from || !to) return fail('성 정보가 없다.');
    if (from.owner !== st.playerFaction) return fail('출진할 아군 성을 골라라.');
    if (to.owner === st.playerFaction) return fail('아군 성이다.');
    if (!isAdj(fromName, toName)) return fail('인접한 성에만 출진할 수 있다.');
    if (to.owner !== null && isAlly(st, st.playerFaction, to.owner)) return fail('동맹국이다. 먼저 동맹을 파기하라.');
    if (from.food < C.FOOD_SORTIE) return fail('병량이 부족하다(' + fmtNum(C.FOOD_SORTIE) + ' 필요).');
    var offs = (officerNames && officerNames.length ? officerNames : officersOf(st, fromName).map(function (o) { return o.name; }));
    if (!offs.length) return fail('출진할 장수가 없다.');
    if (offs.length > C.MAX_UNITS) offs = offs.slice(0, C.MAX_UNITS);
    var eff = 0;
    offs.forEach(function (n) { eff += troopsOf(st, n); });
    if (eff <= 0) eff = from.troops;
    if (eff < 2000) return fail('출진할 병력이 너무 적다(2,000 이상 필요). 병력 배치에서 예비병력을 장수에게 맡겨라.');
    return { ok: true, from: fromName, to: toName, officers: offs, defender: to.owner };
  }

  function applyBattleResult(st, battle) {
    // battle: {from, to, attacker, defender, attackerWins, atkLoss, defLoss, atkUnits, defUnits, captives}
    var from = st.cities[battle.from], to = st.cities[battle.to];
    var atkFid = battle.attacker, defFid = battle.defender;
    /* 78차 — 세력 연대기용 이름·규묘 (전투 결과를 반영하기 전에 읽어 둔다) */
    var atkName0 = (st.factions && st.factions[atkFid]) ? st.factions[atkFid].name : '';
    var defName0 = (st.factions && st.factions[defFid]) ? st.factions[defFid].name : '';
    var battleScale0 = Number(battle.atkStart) || 0;
    if (!battleScale0) battleScale0 = (Number(battle.atkLoss) || 0) + (Number(battle.defLoss) || 0);
    /* 53차 — 전투 손실의 30%가 부상병으로 남는다 (공격군 → 출발 성 · 수비군 → 지키던 성) */
    var atkWounded = Math.round(Math.max(0, Number(battle.atkLoss) || 0) * WOUNDED_RATE);
    var defWounded = Math.round(Math.max(0, Number(battle.defLoss) || 0) * WOUNDED_RATE);

    from.troops = Math.max(0, from.troops - Math.round(battle.atkLoss));
    /* 지참 물자를 미리 뺀 전투(carried)는 출진 비용을 또 걷지 않는다 */
    if (!(battle.supply && battle.supply.carried)) from.food = Math.max(0, from.food - C.FOOD_SORTIE);
    to.troops = Math.max(0, to.troops - Math.round(battle.defLoss));
    /* 장수별 잔존 병력 — 부대가 잃은 만큼 그 장수의 병력이 줄어든다 */
    var atkRemainSum = 0;
    (battle.atkUnits || []).forEach(function (u) {
      if (!u.officer) return;
      var o = st.officers[u.officer];
      if (!o) return;
      var rr = Math.max(0, Math.round(u.troops || 0));
      o.troops = rr;
      atkRemainSum += rr;
    });
    var defFought = {};
    (battle.defUnits || []).forEach(function (u) {
      if (!u.officer) return;
      var o = st.officers[u.officer];
      if (o) o.troops = Math.max(0, Math.round(u.troops || 0));
      defFought[u.officer] = 1;
    });
    /* 5부대 밖에 있던 수비 장수의 병력은 이번 전투에 함께 나섰으므로 비운다 */
    to.officers.forEach(function (on) {
      var o = st.officers[on];
      if (o && o.status === 'active' && o.faction === defFid && !defFought[on]) o.troops = 0;
    });
    st.stats.battles++;
    /* 84차 — 정전 중인 세력을 치면 정전이 깨진다 */
    if (defFid && defFid !== atkFid && isTruce(st, atkFid, defFid)) {
      breakTruce(st, atkFid, defFid);
      relAdd(st, atkFid, defFid, -35);
      addLog(st, '⚔ 정전이 깨졌다 — ' + atkName0 + '군이 ' + defName0 + '군을 쳤다. 호감도 -35');
      if (isHumanFaction(st, defFid)) notice(st, '⚔ 정전이 깨졌다 — ' + atkName0 + '군이 우리를 쳤다!');
    }
    /* 공격은 두 세력의 호감도를 떨어뜨린다 — 싸울수록 원한이 쌓인다 */
    if (defFid && defFid !== atkFid) relAdd(st, atkFid, defFid, battle.attackerWins ? -22 : -14);
    /* 반란으로 돌아선 장수 — 이긴 진영에 합류한다 (공동 공격 약속은 전투가 끝나면 풀린다) */
    (battle.defectors || []).forEach(function (on) {
      var oo = st.officers[on];
      if (!oo) return;
      if (battle.attackerWins && oo.faction !== atkFid) {
        oo.faction = atkFid;
        oo.status = 'active';
        oo.loyalty = 55 + ri(0, 12);
        oo.city = to.name;
        if (to.officers.indexOf(on) < 0) to.officers.push(on);
        addLog(st, '⚑ ' + on + '이(가) 반란으로 ' + (st.factions[atkFid] ? st.factions[atkFid].name : '') + '군에 합류했다.');
        if (atkFid === st.playerFaction) notice(st, '⚑ ' + on + '이(가) 반란으로 우리 편에 합류했다!');
        /* 78차 — 세력 연대기: 유명 장수가 반란으로 합류 */
        if (isHumanFaction(st, atkFid) && notableOfficer(on)) {
          chronAdd(st, atkFid, 'recruit', '명장 ' + on + josa(on, '이', '가') + ' 반란으로 우리 편에 합류하다', 3);
        }
      }
    });
    /* 공동 공격으로 함께 친 성이면 약속을 완료로 지운다 */
    var jf0 = st.factions[atkFid];
    if (jf0 && jf0.jointTarget && jf0.jointTarget.city === to.name) {
      jf0.jointTarget = null;
      addLog(st, '· ' + (jf0.name || '') + '군이 공동 공격 약속을 지켜 ' + to.name + '을(를) 쳤다.');
    }

    var prisoners = [];
    if (battle.attackerWins) {
      st.stats.wins += atkFid === st.playerFaction ? 1 : 0;
      // 수비측 장수 처리
      var defOffs = officersOf(st, to.name).map(function (o) { return o.name; });
      var captureRoll = 45;
      defOffs.forEach(function (on) {
        /* 반란으로 돌아선 장수는 적 수비 장수로 잡지 않는다 */
        if ((battle.defectors || []).indexOf(on) >= 0) return;
        if (roll(captureRoll - (effStat(st, on, 'force') > 85 ? 15 : 0))) {
          prisoners.push(on);
        }
      });
      /* 군주를 잃고 끝난 전쟁 — 사로잡힌 군주는 반드시 포로, 달아난 군주는 잡지 못한다 */
      var rfD = battle.rulerFate;
      if (rfD && rfD.side === 'def') {
        if (rfD.kind === 'captured') {
          if (prisoners.indexOf(rfD.officer) < 0) prisoners.push(rfD.officer);
          if (atkFid === st.playerFaction) notice(st, '적 군주 ' + rfD.officer + '을(를) 사로잡아 전쟁이 끝났다!');
        } else {
          prisoners = prisoners.filter(function (x) { return x !== rfD.officer; });
          if (atkFid === st.playerFaction) notice(st, '적 군주 ' + rfD.officer + '이(가) 성을 버리고 달아났다 — ' + to.name + '을(를) 얻었다.');
        }
      }
      // 도시 이전
      to.owner = atkFid;
      dropDelegations(st, to.name);        // 빼앗긴 성의 위임과 이 성을 목표로 하던 보조 위임을 푼다
      to.gov = atkFid === st.playerFaction ? battle.officers[0] : st.factions[atkFid].ruler;
      to.order = clamp(to.order - 15, 0, 100);
      to.land = Math.max(50, Math.round(to.land * 0.94));
      to.comm = Math.max(50, Math.round(to.comm * 0.94));
      to.pop = Math.max(5000, Math.round(cityPop(to) * 0.94));   // 전란·약탈로 주민이 흩어진다
      to.def = Math.max(20, Math.round(to.def * 0.9));
      to.train = clamp(to.train - 10, 0, 100);
      // 승리측 잔존 병력 입성 — 장수들이 자기 병력을 이끌고 성에 들어간다
      var remain = Math.round(atkRemainSum > 0 ? atkRemainSum : Math.max(500, (battle.atkRemain || from.troops * 0.6)));
      from.troops = Math.max(0, from.troops - (atkRemainSum > 0 ? atkRemainSum : remain));
      to.troops = remain;
      // 항복하지 않은 수비 장수는 다른 성으로 물러난다
      to.officers.slice().forEach(function (on) {
        var oo = st.officers[on];
        if (!oo || oo.status !== 'active' || oo.faction !== defFid) return;
        if (prisoners.indexOf(on) >= 0) return;
        var dest = null;
        citiesOf(st, defFid).forEach(function (cc) {
          if (cc.name === to.name) return;
          if (!dest || (isAdj(to.name, cc.name) && !isAdj(to.name, dest.name))) dest = cc;
        });
        to.officers = to.officers.filter(function (x) { return x !== on; });
        if (dest) {
          oo.city = dest.name;
          oo.troops = 0;
          if (dest.officers.indexOf(on) < 0) dest.officers.push(on);
        } else {
          oo.faction = null; oo.status = 'free'; oo.loyalty = 40; oo.found = true; oo.troops = 0;
          /* 성에 남은 재야 — 명단에서 빠지면 수색·등용이 아예 불가능해진다 */
          if (to.officers.indexOf(on) < 0) to.officers.push(on);
        }
      });
      // 장수 이동
      battle.officers.forEach(function (on) {
        if (st.officers[on]) {
          st.officers[on].city = to.name;
          st.cities[from.name].officers = st.cities[from.name].officers.filter(function (x) { return x !== on; });
          if (to.officers.indexOf(on) < 0) to.officers.push(on);
        }
      });
      var defNameForPrison = (st.factions && st.factions[defFid] && st.factions[defFid].name) || '';
      prisoners.forEach(function (on) {
        /* 80차 — 포로 순차 처분 창에서 보여 줄 '원 소속'을 붙잡기 전에 적어 둔다 */
        if (!st.officers[on].prisonOrigin) st.officers[on].prisonOrigin = defNameForPrison || (st.factions && st.factions[st.officers[on].faction] ? st.factions[st.officers[on].faction].name : '') || '';
        st.officers[on].status = 'prisoner';
        st.officers[on].faction = null;
        st.officers[on].hireTried = false;
        st.officers[on].prisonCity = to.name;
        st.officers[on].troops = 0;
        to.officers = to.officers.filter(function (x) { return x !== on; });
      });
      addLog(st, st.factions[atkFid].name + '군이 ' + to.name + '을(를) 함락했다!');
      /* 78차 — 세력 연대기: 성 점령 / 함락 */
      if (isHumanFaction(st, atkFid)) {
        var lastOfDef = !!(defFid && citiesOf(st, defFid).length === 0);
        var capOfDef = !!(defFid && st.factions[defFid] && st.factions[defFid].capital === to.name);
        var empHere = (emperorCityOf(st) === to.name);
        chronAdd(st, atkFid, 'capture', to.name + ' 점령 (' + (defName0 ? defName0 + '군' : '무주') + ' 격파)',
          (lastOfDef || empHere) ? 6 : (capOfDef ? 5 : 2));
      }
      if (isHumanFaction(st, defFid)) {
        chronAdd(st, defFid, 'capture', to.name + ' 함락 — ' + (atkName0 || '적') + '군에게 빼앗기다', 4);
      }
      checkFactionAlive(st, defFid, to.name);
    } else {
      // 공격 실패
      prisoners = [];
      var atkOffs = battle.officers.slice();
      atkOffs.forEach(function (on) {
        if (roll(30)) prisoners.push(on);
      });
      /* 아군/적군 군주가 출진해 잃은 경우도 같은 규칙 — 사로잡히면 포로, 달아나면 살아 돌아간다 */
      var rfA = battle.rulerFate;
      if (rfA && rfA.side === 'atk') {
        if (rfA.kind === 'captured') {
          if (prisoners.indexOf(rfA.officer) < 0) prisoners.push(rfA.officer);
          if (atkFid === st.playerFaction) notice(st, '아군 군주 ' + rfA.officer + '이(가) 포로가 되었다...');
        } else {
          prisoners = prisoners.filter(function (x) { return x !== rfA.officer; });
          if (atkFid === st.playerFaction) notice(st, '군주 ' + rfA.officer + '이(가) 가까스로 달아났다.');
        }
      }
      prisoners.forEach(function (on) {
        if (!st.officers[on].prisonOrigin) st.officers[on].prisonOrigin = atkName0 || (st.factions && st.factions[st.officers[on].faction] ? st.factions[st.officers[on].faction].name : '') || '';
        st.officers[on].status = 'prisoner';
        st.officers[on].faction = null;
        st.officers[on].hireTried = false;
        st.officers[on].prisonCity = to.name;
        st.officers[on].troops = 0;
        from.officers = from.officers.filter(function (x) { return x !== on; });
      });
      to.order = clamp(to.order - 5, 0, 100);
      to.pop = Math.max(5000, Math.round(cityPop(to) * 0.99));   // 공성전으로 조금 줄어든다
      addLog(st, st.factions[defFid] ? st.factions[defFid].name + '군이 ' + from.name + '에서의 공격을 격퇴했다.' : to.name + ' 방어 성공');
      /* 78차 — 세력 연대기: 대규모 방어 승리 (적이 8,000 이상의 큰 병력으로 들이닥쳤을 때만) */
      if (isHumanFaction(st, defFid) && battleScale0 >= 8000) {
        chronAdd(st, defFid, 'battle', to.name + ' 방어 성공 — ' + (atkName0 || '적') + '군의 대공세를 격퇴하다', 4);
      }
    }
    /* 78차 — 세력 연대기: 일기토 승리 */
    var du0 = battle.duel;
    if (du0 && !du0.draw && du0.winner && du0.loser) {
      var duSide = (du0.winner === du0.a) ? 'atk' : ((du0.winner === du0.b) ? 'def' : null);
      var duFid = duSide === 'atk' ? atkFid : (duSide === 'def' ? defFid : null);
      if (duFid && isHumanFaction(st, duFid)) {
        chronAdd(st, duFid, 'battle', '일기토 — ' + du0.winner + josa(du0.winner, '이', '가') + ' ' +
          du0.loser + josa(du0.loser, '을', '를') + ' 베어내다', 4);
      }
    }
    /* ---------- 지참 군자금·군량 정산 (51차) ----------
       이기면 남은 군자금·군량은 점령한 성에 합산하고, 지면 출발 성으로 돌려보낸다.
       수비군이 방어 중 쓴 성의 금·군량은 그 성에서 덜어 낸다. */
    var supS = battle.supply;
    if (supS && supS.carried) {
      var leftG = Math.max(0, Math.round(supS.atkGold || 0));
      var leftF = Math.max(0, Math.round(supS.atkFood || 0));
      var usedG = Math.max(0, Math.round(supS.defGoldUsed || 0));
      var usedF = Math.max(0, Math.round(supS.defFoodUsed || 0));
      if (battle.attackerWins) {
        to.gold += leftG;
        to.food += leftF;
        if (leftG > 0 || leftF > 0) addLog(st, '· ' + to.name + ' 함락 — 남은 군자금 ' + leftG + '·군량 ' + leftF + '을 성에 들였다.');
      } else {
        from.gold += leftG;
        from.food += leftF;
        if (leftG > 0 || leftF > 0) addLog(st, '· ' + from.name + '(으)로 돌아온 군자금 ' + leftG + '·군량 ' + leftF + '을 거두었다.');
      }
      to.gold = Math.max(0, to.gold - usedG);
      to.food = Math.max(0, to.food - usedF);
      if (atkFid === st.playerFaction || defFid === st.playerFaction) {
        notice(st, '🎒 남은 군자금 ' + leftG + ' · 군량 ' + leftF + ' — ' +
          (battle.attackerWins ? to.name : from.name) + '에 들였다.');
      }
    }
    /* 53차 — 부상병: 전투 손실의 일부가 성에 남아 매달 정산 때 병력으로 회복된다 */
    if (atkWounded > 0) {
      addWounded(from, atkWounded);
      addLog(st, '🩹 ' + from.name + ' 부상병 ' + atkWounded.toLocaleString() + '명 — 공격군 손실 ' +
        Math.round(battle.atkLoss).toLocaleString() + '명의 ' + Math.round(WOUNDED_RATE * 100) + '%');
      if (atkFid === st.playerFaction) {
        notice(st, '🩹 ' + from.name + '에 부상병 ' + atkWounded.toLocaleString() + '명 — 매달 일부가 병력으로 회복된다');
      }
    }
    if (defWounded > 0) {
      addWounded(to, defWounded);
      addLog(st, '🩹 ' + to.name + ' 부상병 ' + defWounded.toLocaleString() + '명 — 수비군 손실 ' +
        Math.round(battle.defLoss).toLocaleString() + '명의 ' + Math.round(WOUNDED_RATE * 100) + '%');
      if (defFid === st.playerFaction) {
        notice(st, '🩹 ' + to.name + '에 부상병 ' + defWounded.toLocaleString() + '명 — 매달 일부가 병력으로 회복된다');
      }
    }
    normalizeCity(st, to);
    normalizeCity(st, from);
    syncOfficerCities(st);
    /* 성을 빼앗았거나 수비 장수가 물러났으니 태수 자리를 다시 잡는다 */
    autoGovernors(st);
    /* 68차 — 헌제 소재 성을 점령한 세력은 헌제를 옹립하고, 조건을 넘은 세력은 작위가 오른다 */
    checkEmperor(st, to.name);
    checkTitles(st);
    /* 군주를 잃은 세력은 남은 장수 중 한 사람이 자리를 잇는다 */
    ensureRuler(st, atkFid);
    if (defFid && defFid !== atkFid) ensureRuler(st, defFid);
    // AI가 이긴 전투의 포로는 AI가 처리한다 (사람 세력이 이긴 전투는 처분 창에서 사람이 정한다)
    var winnerFid = battle.attackerWins ? atkFid : defFid;
    if (winnerFid && !isHumanFaction(st, winnerFid)) {
      prisoners.forEach(function (on) { aiPrisoner(st, on, winnerFid); });
    }
    return { prisoners: prisoners, attackerWins: battle.attackerWins,
      wounded: { atk: atkWounded, def: defWounded, atkCity: from.name, defCity: to.name } };
  }

  /* ---------- 군주 자리 ----------
     군주가 포로·전사·이탈로 세력을 떠나면 남은 장수 중 가장 높은 사람이 군주를 잇는다.
     (군주를 잃은 전쟁을 즉시 끝내므로, 세력에 군주 없는 빈 자리가 생기지 않게 한다) */
  function ensureRuler(st, fid) {
    var f = fid ? st.factions[fid] : null;
    if (!f || !f.alive) return null;
    var cur = st.officers[f.ruler];
    if (cur && cur.status === 'active' && cur.faction === fid) return f.ruler;
    var best = null;
    citiesOf(st, fid).forEach(function (c) {
      (c.officers || []).forEach(function (n) {
        var o = st.officers[n];
        if (!o || o.status !== 'active' || o.faction !== fid) return;
        var b = SG3.OFF[n] || {};
        var sc = (b.charm || 0) + (b.pol || 0) + (b.intel || 0) * 0.5;
        if (!best || sc > best.sc) best = { n: n, sc: sc };
      });
    });
    if (!best) return null;
    f.ruler = best.n;
    addLog(st, '⚑ ' + f.name + '군 — ' + best.n + '이(가) 군주 자리를 이었다.');
    if (fid === st.playerFaction) notice(st, best.n + '이(가) 우리 세력의 새 군주가 되었다.');
    return best.n;
  }

  function aiPrisoner(st, name, fid) {
    var o = st.officers[name];
    if (!o) return;
    var city = o.prisonCity || (citiesOf(st, fid)[0] || {}).name;
    if (!city) { o.status = 'free'; o.faction = null; return; }
    var c = st.cities[city];
    /* 84차 — 의리·원수: 적장이 의리 동료·원수 관계 세력에는 항복하지 않는다 */
    var aiRef = hireRefusalFor(st, name, fid);
    if (aiRef) {
      o.status = 'free'; o.faction = null; o.loyalty = 40; o.found = true; o.city = city; o.hireTried = false;
      if (c && c.officers.indexOf(name) < 0) c.officers.push(name);
      addLog(st, name + '이(가) ' + (st.factions[fid] ? st.factions[fid].name : '적') + '군의 등용을 거부하고 풀려나 재야가 되었다. (' + aiRef.why + ')');
      return;
    }
    if (roll(35)) {
      o.status = 'active'; o.faction = fid; o.city = city; o.loyalty = 60; o.troops = 0;
      if (c && c.officers.indexOf(name) < 0) c.officers.push(name);
      addLog(st, name + '이(가) ' + (st.factions[fid] ? st.factions[fid].name : '적') + '군에 항복했다.');
      if (fid === st.playerFaction) notice(st, name + '이(가) 우리를 떠나 적이 되었다.');
    } else {
      o.status = 'free'; o.faction = null; o.loyalty = 40; o.found = true; o.city = city;
      if (c && c.officers.indexOf(name) < 0) c.officers.push(name);
      addLog(st, name + '이(가) 풀려나 재야가 되었다.');
    }
  }

  function checkFactionAlive(st, fid, lastCity) {
    var f = st.factions[fid];
    if (!f) return;
    if (citiesOf(st, fid).length > 0) return;
    f.alive = false;
    addLog(st, '☠ ' + f.name + ' 세력이 멸망했다.');
    notice(st, f.name + ' 세력 멸망!');
    /* 78차 — 세력 연대기: 타 세력 멸망 (살아 있는 사람 군주 전원의 연대기에 남긴다) */
    humanFactions(st).forEach(function (hf) {
      if (hf === fid) return;
      if (st.factions[hf] && st.factions[hf].alive) {
        chronAdd(st, hf, 'battle', '☠ ' + f.name + ' 세력 멸망 — ' + (f.ruler || f.name) + '군의 깃발이 쓰러지다', 3);
      }
    });
    // 남은 장수 처리
    Object.keys(st.officers).forEach(function (on) {
      if (st.officers[on].faction === fid) {
        var c = st.cities[st.officers[on].city];
        st.officers[on].faction = null;
        st.officers[on].status = 'free';
        st.officers[on].loyalty = 40;
        st.officers[on].found = true;
        st.officers[on].troops = 0;
        if (c && c.officers.indexOf(on) < 0) c.officers.push(on);
      }
    });
    /* 76차 — 멸망한 세력이 심어 둔 내응 첩자 정리 */
    if (st.ambushes) {
      Object.keys(st.ambushes).forEach(function (cn) {
        if (st.ambushes[cn] && st.ambushes[cn].faction === fid) delete st.ambushes[cn];
      });
    }
    // 천하 통일 판정
    var alive = aliveFactions(st);
    if ((st.mp && st.mp.on) || hotseatOn(st)) {
      /* 77차 — 멀티플레이 / 99차 — 패스 앤 플레이: 사람 세력 누군가가 천하를 통일하면 승리,
         사람 세력이 모두 멸망했을 때만 패배(한 사람이 망해도 다른 사람은 계속한다) */
      var hfs = humanFactions(st);
      var hAlive = hfs.filter(function (fid) { return citiesOf(st, fid).length > 0; });
      if (alive.length === 1 && isHumanFaction(st, alive[0].id)) {
        st.ended = 'win';
        addLog(st, '★★★ 천하통일! ' + alive[0].name + '이(가) 천하를 평정하셨다. ★★★');
        chronUnify(st, alive[0].id, lastCity);
        recordGlory(st);
      } else if (!hAlive.length) {
        st.ended = 'lose';
        addLog(st, '☠ 우리 세력이 멸망했다...');
      }
    } else if (alive.length === 1 && alive[0].id === st.playerFaction) {
      st.ended = 'win';
      addLog(st, '★★★ 천하통일! ' + alive[0].name + '이(가) 천하를 평정하셨다. ★★★');
      chronUnify(st, alive[0].id, lastCity);
      recordGlory(st);      // 명예의 전당에 남긴다 (같은 판은 한 번만)
    } else if (!citiesOf(st, st.playerFaction).length) {
      st.ended = 'lose';
      addLog(st, '☠ 우리 세력이 멸망했다...');
    }
  }

  /* ============================================================
     역사 이벤트 — 도원결의 · 연환계 · 관도대전 · 삼고초려 · 적벽대전 · 이릉대전
     · 판마다 한 번씩만(st.eventsDone) 일어난다. 옛 세이브는 migrate 가 채운다.
     · 조건이 맞으면 st.pendingEvents 에 쌓이고, UI 가 삽화·이야기·선택지 창으로 보여 준다.
     · 플레이어가 당사자면(sides) 선택지·보너스를 받고, 아니면 천하의 대사건으로 소식을 듣는다.
     ============================================================ */
  var HISTORY_EVENTS = [
    {
      id: 'peach',
      name: '도원결의',
      cn: '桃園結義',
      art: '도원결의',
      sides: ['유비'],
      yearMin: 190, yearMax: 192,
      subtitle: '복숭아꽃 아래에서 세 사람이 의를 맺다',
      effectTitle: '의형제의 맹세',
      newsTitle: '천하의 소식 — 유비, 관우·장비와 의를 맺다',
      story: [
        '후한 말, 천하가 흔들리자 탁군에 뜻을 품은 자들이 모였다. 짚신을 삼아 어머니를 봉양하던 유비, 고향을 떠나 떠돌던 관우, 술과 고기를 팔던 장비가 그들이었다.',
        '봄날 복숭아꽃이 흐드러진 정원에 흙단을 쌓고 향을 피웠다. 세 사람은 하늘과 땅에 고한다 — "한마음으로 힘을 합쳐 위로는 나라를 돕고 아래로는 백성을 편안케 하리라. 같은 해 같은 달 같은 날에 태어나지 못했으니, 같은 해 같은 달 같은 날에 죽기를 원한다."',
        '관우는 긴 수염을 쓰다듬으며 청룡언월도를 세웠고, 장비는 우레 같은 목소리로 맹세를 되뇌었다. 유비는 두 사람의 손을 마주 잡고 눈물을 감추지 않았다.',
        '그날부터 세 사람은 형제라 불렀다. 의로 맺은 인연은 훗날 천하를 흔들 재목의 첫 뿌리가 되었다.'
      ],
      effects: ['관우 · 장비 충성 100', '거점 훈련 +10', '거점 병력 +1,500'],
      newsEffects: ['유비 · 관우 · 장비가 한 세력으로 뭉쳤다', '훗날 촉한의 뿌리가 놓였다']
    },
    {
      id: 'diaochan',
      name: '연환계',
      cn: '連環計',
      art: '연환계',
      sides: ['동탁'],
      yearMin: 191, yearMax: 192,
      subtitle: '초선을 둘러싸고 여포와 동탁이 갈라서다',
      effectTitle: '봉의정의 달밤',
      newsTitle: '천하의 대사건 — 동탁의 몰락',
      story: [
        '장안의 사도 왕윤은 동탁의 폭정을 걱정하며 밤낮으로 앓았다. 그의 양녀 초선은 달빛 아래에서 향을 피우며 눈물을 흘렸고, 왕윤은 그 모습에서 한 가지 계략을 떠올렸다.',
        '먼저 초선을 여포에게 허락해 그 마음을 얻고, 다시 동탁에게 바쳐 아버지와 아들이 한 여자를 두고 서로를 의심하게 만드는 것 — 연환계였다.',
        '봉의정의 달밤, 초선이 여포를 보며 소매로 얼굴을 가리자 여포의 눈에 불꽃이 튀었다. 그 뒤 기둥 그늘에 서 있던 동탁의 눈에는 살기가 어렸다. 초선은 두 사람 앞에서 각각 다른 눈물을 흘렸다.',
        '그로부터 몇 달 뒤, 궁문을 나서던 동탁의 등에 여포의 방천화극이 꽂혔다. 동탁이 쓰러지자 서량군은 갈래로 찢어졌고, 천하는 다시 누구의 것도 아닌 땅이 되었다.'
      ],
      effects: ['여포 충성 100 (초선을 내줄 때)', '여포 일당 이탈 (먼저 쳐낼 때)', '여포의 반란 — 성 하나를 빼앗김'],
      newsEffects: ['여포가 성 하나를 차지해 여포군 독립', '동탁군 병력·금·민충 급감', '서량군이 갈래로 찢어졌다']
    },
    {
      id: 'guandu',
      name: '관도대전',
      cn: '官渡之戰',
      art: '관도대전',
      sides: ['조조', '원소'],
      yearMin: 199, yearMax: 200,
      subtitle: '오소의 군량 창고가 밤하늘에 타오르다',
      effectTitle: '오소의 불길',
      newsTitle: '천하의 소식 — 관도에서 원소가 무너지다',
      story: [
        '건안 5년, 조조와 원소가 관도에서 마주섰다. 원소의 군세는 조조의 몇 배였고, 군량을 실은 수레가 업에서 관도까지 끊이지 않고 이어졌다.',
        '조조의 군량은 바닥나 가는지라 허창으로 물러날까 하는 말이 돌았다. 그때 원소의 참모 허유가 밀정을 보내 왔다 — "원소의 군량은 모두 오소에 쌓여 있고, 그곳을 지키는 순우경은 술에 빠져 있습니다."',
        '조조는 밤을 타고 기병 오천을 이끌어 오소로 달려가 사방에 불을 놓았다. 마른 곡식 더미가 밤하늘을 붉게 물들이자 원소군의 진중에서도 불이 일었다. 창고를 지키던 순우경은 항복했다.',
        '그날 밤 수만 수레의 군량이 재가 되었다. 허유는 원소를 버리고 조조에게로 달아났고, 원소군은 허둥지둥 북으로 물러났다 — 천하의 무게가 하북에서 중원으로 옮겨진 밤이었다.'
      ],
      effects: ['원소군 모든 성 군량 −40% · 훈련 −6 · 민충 −5', '조조군 모든 성 군량 +25% · 훈련 +6', '허유, 원소를 버리고 조조에게 투항'],
      newsEffects: ['원소군 군량 창고 오소가 불탔다', '허유가 조조에게 투항했다', '하북의 기세가 꺾이고 중원이 일어섰다']
    },
    {
      id: 'straw',
      name: '삼고초려',
      cn: '三顧草廬',
      art: '삼고초려',
      sides: ['유비'],
      yearMin: 207, yearMax: 209,
      subtitle: '눈 덮인 초가집에서 세 번을 찾아가다',
      effectTitle: '복룡을 얻다',
      newsTitle: '천하의 소식 — 유비, 제갈량을 얻다',
      story: [
        '신야의 유비는 조조의 대군을 앞두고 군사를 얻지 못해 탄식했다. 떠나던 서서가 말했다 — "복룡과 봉추 가운데 하나를 얻으면 천하를 얻을 수 있습니다. 융중의 제갈공명이 바로 복룡입니다."',
        '유비는 관우와 장비를 데리고 눈 덮인 융중으로 향했다. 첫 번째 찾아갔을 때는 종이 없었고, 두 번째는 동생만 만났으며, 세 번째에야 초가집의 문이 열렸다.',
        '제갈량은 낮잠에서 깨어 유비를 맞았다. 유비는 세 번 절하며 천하의 형세를 물었고, 제갈량은 천하를 셋으로 나누는 융중대책을 펼쳤다 — 형주와 익주를 얻고 손권과 손잡아 조조를 도모하라는 것이었다.',
        '그날부터 제갈량은 유비의 군사가 되었다. 물고기가 물을 만났다는 말이 이때 나왔다.'
      ],
      effects: ['제갈량 합류 · 충성 100', '계략 성공률 +10 (영구)'],
      newsEffects: ['유비가 제갈량을 군사로 맞았다', '형주와 익주를 노리는 융중대책이 시작되었다']
    },
    {
      id: 'chibi',
      name: '적벽대전',
      cn: '赤壁之戰',
      art: '적벽대전',
      sides: ['조조', '손권', '유비'],
      yearMin: 208, yearMax: 209,
      subtitle: '동남풍이 조조의 함대를 삼키다',
      effectTitle: '동남풍',
      newsTitle: '천하의 대사건 — 적벽의 불길',
      story: [
        '형주를 손에 넣은 조조는 수군과 보병 이십여 만을 이끌고 장강으로 내려왔다. 항복한 형주 수군의 전선이 강을 덮자 손권의 조정에서는 항복하자는 소리가 높았다.',
        '노숙과 주유가 유비의 사신 제갈량과 손을 잡았고, 손권은 책상을 베어 결단을 내렸다 — "다시 항복을 말하는 자는 이 책상과 같으리라."',
        '적벽의 강 위에서 두 군이 마주섰다. 주유의 부장 황개가 항복하는 척 배를 몰고 조조의 함대에 불을 질렀고, 때마침 동남풍이 세차게 불었다. 쇠사슬로 이어 붙인 전선은 작은 불씨 하나에 걷잡을 수 없이 타올랐다.',
        '조조는 화광 속에서 겨우 목숨을 건져 북으로 달아났다. 강동은 지켜졌고 유비는 형주 땅에 발을 붙였다 — 천하를 셋으로 가르는 첫 획이 그 밤 강물 위에서 그어졌다.'
      ],
      effects: ['조조군 모든 성 병력 −20% · 훈련 −12 · 민충 −8', '손권 · 유비 동맹 18개월', '손권군 훈련 +8 · 거점 병력 +1,500', '유비군 훈련 +6 · 거점 병력 +1,000'],
      newsEffects: ['조조의 대군이 적벽에서 무너졌다', '손권과 유비가 손을 잡았다', '천하가 셋으로 갈라질 길이 열렸다']
    },
    {
      id: 'yiling',
      name: '이릉대전',
      cn: '夷陵之戰',
      art: '이릉대전',
      sides: ['유비', '손권'],
      yearMin: 222, yearMax: 223,
      subtitle: '칠백 리 강안이 한 줄기 불길이 되다',
      effectTitle: '칠백 리의 불길',
      newsTitle: '천하의 대사건 — 이릉의 화공',
      story: [
        '관우를 잃고 형주를 빼앗긴 유비는 황제에 올라, 오를 치려 대군을 일으켰다. 장강을 따라 수백 리에 진을 친 촉군의 기세는 하늘을 찔렀다.',
        '오의 대도독 육손은 싸우지 않고 물러나며 땅을 내주었다. 촉군의 진이 길게 늘어나 병사들이 지칠 때까지 그는 기다렸다.',
        '여름, 육손은 한밤중에 불을 들고 촉군의 진영 사십여 곳에 동시에 불을 질렀다. 마른 갈대와 목책이 바람을 타고 이어 붙자 칠백 리 강안이 한 줄기 불길이 되었다.',
        '유비는 백제성으로 겨우 몸을 피했으나 촉의 정예는 그 불에 거의 다 타 버렸다. 오는 형주를 지켰으나 삼국의 저울은 그날 밤 영영 기울었다.'
      ],
      effects: ['유비군 모든 성 병력 −20% · 훈련 −10 · 민충 −8', '손권군 훈련 +10 · 민충 +4 · 거점 병력 +1,200', '육손 충성 100'],
      newsEffects: ['육손의 화공에 촉군이 괴멸했다', '유비가 백제성으로 물러났다', '오가 형주를 굳게 지켰다']
    }
  ];
  /* 연환계 — 동탁 세력으로 플레이할 때의 세 갈래 선택 */
  var DIAO_CHOICES = [
    { key: 'soothe', label: '초선을 내주고 여포를 달랜다',
      desc: '여포 충성 100 · 동탁군 모든 성 민충 −5 · 반란 없음' },
    { key: 'purge', label: '여포 일당을 먼저 쳐낸다',
      desc: '여포·고순·성렴·위속 이탈 · 병력 −12% · 민충 −8 · 성은 지킴' },
    { key: 'rebel', label: '초선도 주지 않고 그대로 둔다',
      desc: '여포의 반란 — 성 하나를 빼앗겨 여포군 독립 · 병력·금·민충 손실' }
  ];

  /* ---------- 여포군 — 연환계로 갈라선 여포가 성 하나를 차지해 세운다 ----------
     · 동탁이 성을 둘 이상 가졌으면 수도·낙양·장안을 피해 변방 거점 하나를 넘긴다.
     · 성이 하나뿐이면 인접한 빈 성을 노리고, 그것도 없으면 성을 내주지 않고 갈라선다
       (동탁이 멸망하거나 게임이 막히지 않게 하는 안전 규칙). */
  var LVBU_MEMBERS = ['여포', '고순', '성렴', '위속'];
  var LVBU_SKIP = { '낙양': 1, '장안': 1 };          // 대도시는 여포가 노리지 않는다
  var LVBU_NAME = '여포';

  function colorTaken(st, color) {
    var c = String(color || '').toLowerCase();
    return Object.keys(st.factions).some(function (k) {
      return st.factions[k].alive && String(st.factions[k].color || '').toLowerCase() === c;
    });
  }
  /* 겹치지 않는 세력 색 — 194 시나리오의 여포 보라(#7a3f8a)부터 */
  function lvbuColor(st) {
    var pal = ['#7a3f8a', '#b23a6a', '#9a3f6a', '#8a4f2a', '#7a5a9a', '#a03f5f'];
    for (var i = 0; i < pal.length; i++) if (!colorTaken(st, pal[i])) return pal[i];
    return '#8a4f6a';
  }
  function lvbuFactionId(st) {
    var id = 'lvbu', n = 2;
    while (st.factions[id]) { id = 'lvbu' + n; n++; }
    return id;
  }
  /* 여포가 빼앗을 성 — 수도·낙양·장안은 피하고, 여포가 있는 성에서 가까운 곳 → 병력이 적은 곳 → 이름순 */
  function lvbuSeizeCity(st, fid) {
    var cities = citiesOf(st, fid);
    if (cities.length < 2) return null;              // 성이 하나뿐이면 빼앗는 순간 동탁이 멸망한다
    var cap = st.factions[fid] ? st.factions[fid].capital : null;
    var lv = st.officers['여포'];
    var home = lv && st.cities[lv.city] ? st.cities[lv.city] : null;
    var near = {};
    if (home && SG3.city(home.name)) (SG3.city(home.name).adj || []).forEach(function (n) { near[n] = 1; });
    var cand = cities.filter(function (c) { return c.name !== cap && !LVBU_SKIP[c.name]; });
    if (!cand.length) cand = cities.filter(function (c) { return c.name !== cap; });
    if (!cand.length) return null;
    cand.sort(function (a, b) {
      var na = near[a.name] ? 0 : 1, nb = near[b.name] ? 0 : 1;
      if (na !== nb) return na - nb;
      var ta = Math.round(a.troops), tb = Math.round(b.troops);
      if (ta !== tb) return ta - tb;
      return a.name < b.name ? -1 : 1;
    });
    return cand[0];
  }
  /* 동탁이 성 하나뿐일 때 — 인접한 빈 성이 있으면 그곳에서 여포군이 선다 */
  function lvbuEmptyNeighbor(st, fid) {
    var cs = citiesOf(st, fid);
    for (var i = 0; i < cs.length; i++) {
      var adj = (SG3.city(cs[i].name) || {}).adj || [];
      for (var j = 0; j < adj.length; j++) {
        var t = st.cities[adj[j]];
        if (t && (t.owner === null || t.owner === undefined)) return t;
      }
    }
    return null;
  }
  /* 성 하나를 여포군으로 넘긴다 — { id, joined, moved, city, troops } 또는 null */
  function foundLvbuFaction(st, dongId, city) {
    if (!city || !dongId || !st.factions[dongId]) return null;
    var newId = lvbuFactionId(st);
    var empty = (city.owner === null || city.owner === undefined);
    var from = empty ? dongId : city.owner;
    if (from === newId) return null;
    var oldGov = city.gov;
    st.factions[newId] = {
      id: newId, name: LVBU_NAME, color: lvbuColor(st), ruler: '여포',
      alive: true, ai: newId !== st.playerFaction, capital: city.name,
      trust: 8, taxRate: TAX_DEFAULT, spawned: st.year     // 역사 이벤트로 선 세력
    };
    /* 성을 넘긴다 — 병력·군량·금은 그대로 여포의 것이 된다 */
    city.owner = newId;
    dropDelegations(st, city.name);          // 성 주인이 바뀌면 위임은 직할로 돌아간다
    city.order = clamp(Math.round(city.order || 0) - 4, 0, 100);
    if (empty && Math.round(city.troops || 0) < 5000) city.troops = 5000;   // 빈 성에 모인 군사
    /* 성에 남아 있던 옛 주인 장수는 본거지로 물러난다 (여포 일당은 그대로) */
    var home = histHomeCity(st, from, null);
    var moved = [];
    if (!empty) {
      city.officers.slice().forEach(function (n) {
        var o = st.officers[n];
        if (!o || o.faction !== from) return;
        city.officers = city.officers.filter(function (x) { return x !== n; });
        o.troops = 0;
        if (home && home.name !== city.name) {
          o.city = home.name;
          if (home.officers.indexOf(n) < 0) home.officers.push(n);
          moved.push(n);
        }
      });
    }
    /* 여포와 측근이 이 성으로 모인다 */
    var joined = [];
    LVBU_MEMBERS.forEach(function (n) {
      var o = st.officers[n];
      if (!o || o.status !== 'active' || o.faction !== from) return;
      var prev = st.cities[o.city];
      if (prev && prev !== city) prev.officers = prev.officers.filter(function (x) { return x !== n; });
      o.faction = newId;
      o.city = city.name;
      o.loyalty = n === '여포' ? 100 : clamp(Math.max(o.loyalty || 0, 80), 60, 100);
      o.troops = 0;
      if (city.officers.indexOf(n) < 0) city.officers.push(n);
      joined.push(n);
    });
    if (joined.indexOf('여포') < 0) {            // 여포가 이미 이 자리에 없다 — 세력을 세우지 않는다
      delete st.factions[newId];
      city.owner = empty ? null : from;
      if (oldGov) city.gov = oldGov;
      return null;
    }
    city.gov = '여포';
    autoAssignCity(st, city, 0.85);
    /* 여포군은 동탁과 갈라섰다 — 우호도 바닥, 동맹도 없다 */
    st.factions[from].trust = clamp((st.factions[from].trust || 60) - 40, 0, 100);
    if (st.allies) delete st.allies[allyKey(from, newId)];
    return { id: newId, joined: joined, moved: moved, city: city.name,
      troops: Math.round(city.troops || 0) };
  }

  function histById(id) {
    for (var i = 0; i < HISTORY_EVENTS.length; i++) if (HISTORY_EVENTS[i].id === id) return HISTORY_EVENTS[i];
    return null;
  }
  function histDone(st) { if (!st.eventsDone) st.eventsDone = {}; return st.eventsDone; }

  /* 살아 있는 장수의 소속 세력 (없으면 null) */
  function activeFactionOf(st, name) {
    var o = st.officers ? st.officers[name] : null;
    if (!o || o.status !== 'active' || !o.faction) return null;
    var f = st.factions[o.faction];
    if (!f || !f.alive) return null;
    return o.faction;
  }
  /* 세력의 거점 성 — 우선 성이 우리 것이면 그것, 아니면 수도, 아니면 첫 성 */
  function histHomeCity(st, fid, prefer) {
    if (prefer && st.cities[prefer] && st.cities[prefer].owner === fid) return st.cities[prefer];
    var cap = st.factions[fid] ? st.factions[fid].capital : null;
    if (cap && st.cities[cap] && st.cities[cap].owner === fid) return st.cities[cap];
    var cs = citiesOf(st, fid);
    return cs.length ? cs[0] : null;
  }
  /* 성 병력을 비율로 줄인다 (장수 몫부터 정리) — 줄어든 병력 수를 돌려준다 */
  function cutCityTroops(st, c, ratio) {
    var before = Math.round(c.troops);
    c.troops = Math.max(0, Math.round(c.troops * (1 - ratio)));
    normalizeCity(st, c);
    return Math.max(0, before - Math.round(c.troops));
  }
  /* 장수를 세력에서 떼어 재야로 만든다 */
  function makeFree(st, names, cityName) {
    var out = [];
    names.forEach(function (n) {
      var o = st.officers[n];
      if (!o || o.status !== 'active') return;
      var cur = st.cities[o.city];
      var fid = o.faction;
      o.faction = null; o.status = 'free'; o.loyalty = 40; o.troops = 0; o.found = true;
      if (cur) cur.officers = cur.officers.filter(function (x) { return x !== n; });
      var to = cityName && st.cities[cityName] ? st.cities[cityName] : cur;
      if (to) { o.city = to.name; if (to.officers.indexOf(n) < 0) to.officers.push(n); }
      out.push(n);
    });
    return out;
  }

  /* ---------- 발동 조건 ---------- */
  function peachReady(st) {
    if (!st || st.year < 190 || st.year > 192) return false;
    var f = activeFactionOf(st, '유비');
    if (!f) return false;
    if (activeFactionOf(st, '관우') !== f) return false;
    if (activeFactionOf(st, '장비') !== f) return false;
    return true;
  }
  function diaochanReady(st) {
    if (!st || st.year < 191 || st.year > 192) return false;
    var scD = SG3.scenario(st.scenario);
    if (scD && scD.noLianhuan) return false;               // 90차 — 연환계가 없는 가상 시나리오
    var f = activeFactionOf(st, '동탁');
    if (!f) return false;
    if (activeFactionOf(st, '여포') !== f) return false;
    if (!st.officers['초선']) return false;                 // 초선이 세상에 있어야 한다
    return true;
  }
  function strawReady(st) {
    if (!st || st.year < 207 || st.year > 209) return false;
    var f = activeFactionOf(st, '유비');
    if (!f) return false;
    var z = st.officers['제갈량'];
    if (!z) return false;
    if (z.status === 'prisoner' || z.status === 'dead') return false;
    if (z.status === 'active' && z.faction === f) return false;   // 이미 등용된 뒤라면 건너뛴다
    return true;
  }
  function guanduReady(st) {
    if (!st || st.year < 199 || st.year > 200) return false;
    var a = activeFactionOf(st, '조조'), b = activeFactionOf(st, '원소');
    return !!a && !!b && a !== b;
  }
  function chibiReady(st) {
    if (!st || st.year < 208 || st.year > 209) return false;
    var a = activeFactionOf(st, '조조'), s = activeFactionOf(st, '손권'), l = activeFactionOf(st, '유비');
    if (!a || !s || !l) return false;
    return a !== s && a !== l;
  }
  function yilingReady(st) {
    if (!st || st.year < 222 || st.year > 223) return false;
    var l = activeFactionOf(st, '유비'), s = activeFactionOf(st, '손권');
    return !!l && !!s && l !== s;
  }
  function historyReady(st, id) {
    if (!st || histDone(st)[id]) return false;
    var scH = SG3.scenario(st.scenario);
    if (scH && scH.noLianhuan && id === 'diaochan') return false;   // 90차 — 연환계 차단
    if (id === 'peach') return peachReady(st);
    if (id === 'diaochan') return diaochanReady(st);
    if (id === 'guandu') return guanduReady(st);
    if (id === 'straw') return strawReady(st);
    if (id === 'chibi') return chibiReady(st);
    if (id === 'yiling') return yilingReady(st);
    return false;
  }
  /* 이 이벤트의 당사자가 플레이어인가 */
  function histContext(st, id) {
    var ev = histById(id);
    if (!ev) return { who: '', faction: null, isPlayer: false, factionName: '' };
    var sides = (ev.sides && ev.sides.length) ? ev.sides : (id === 'diaochan' ? ['동탁'] : ['유비']);
    var first = { who: sides[0] || '', faction: sides.length ? activeFactionOf(st, sides[0]) : null };
    for (var i = 0; i < sides.length; i++) {
      var fid = activeFactionOf(st, sides[i]);
      if (fid && fid === st.playerFaction) {
        return { who: sides[i], faction: fid, isPlayer: true,
          factionName: st.factions[fid] ? st.factions[fid].name : '' };
      }
    }
    return { who: first.who, faction: first.faction, isPlayer: false,
      factionName: first.faction && st.factions[first.faction] ? st.factions[first.faction].name : '' };
  }
  function historyChoices(st, id) {
    if (id !== 'diaochan') return [];
    var ctx = histContext(st, id);
    if (!ctx.isPlayer) return [];
    return DIAO_CHOICES.map(function (c) { return { key: c.key, label: c.label, desc: c.desc }; });
  }

  /* ---------- 효과 ---------- */
  function applyPeach(st, lines) {
    var fid = activeFactionOf(st, '유비');
    if (!fid) {
      /* 대기 중에 유비 세력이 무너진 경우 — 이야기만 남는다 */
      return { player: false, city: null, troops: 0, train: 0, loyalty: [],
        log: '복숭아밭의 맹세는 남았으나 유비 세력은 이미 무너졌다' };
    }
    var isPlayer = fid === st.playerFaction;
    var loy = [], c = histHomeCity(st, fid, '평원');
    ['관우', '장비'].forEach(function (n) {
      var o = st.officers[n];
      if (o && o.faction === fid) { o.loyalty = 100; loy.push(n); }
    });
    var trainUp = 0, troopsUp = 0;
    if (c) {
      trainUp = Math.min(10, Math.max(0, 100 - c.train));
      c.train = clamp(c.train + 10, 0, 100);
      c.troops = Math.round(c.troops) + 1500;
      troopsUp = 1500;
    }
    if (isPlayer) {
      if (loy.length) lines.push('· ' + loy.join(' · ') + '의 충성 100 — 한번 맺은 의는 흔들리지 않는다.');
      if (c) lines.push('· ' + c.name + ' 훈련 +' + Math.round(trainUp) + ' (현재 ' + Math.round(c.train) + ') · 병력 +' + fmtNum(troopsUp));
    }
    return { player: isPlayer, city: c ? c.name : null, troops: troopsUp, train: trainUp, loyalty: loy,
      log: '유비 · 관우 · 장비가 복숭아꽃 아래에서 의를 맺었다' +
        (isPlayer ? (c ? ' — ' + c.name + ' 훈련 +' + Math.round(trainUp) + ' · 병력 +1,500 · 관우·장비 충성 100' : '') : '') };
  }

  function applyDiaochan(st, lines, choice) {
    var fid = activeFactionOf(st, '동탁');
    var isPlayer = !!fid && fid === st.playerFaction;
    var res = { player: isPlayer, choice: choice || null, troops: 0, gold: 0, order: 0,
      left: [], faction: null, fname: '', city: null, log: '' };
    if (!fid) {
      res.log = '동탁 세력은 이미 무너져 연환계의 소식만 남았다.';
      if (isPlayer) lines.push('· 동탁 세력이 이미 없어 효과는 없다.');
      return res;
    }
    var lv = st.officers['여포'];
    if (isPlayer && choice === 'purge') {
      /* ① 선제 토벌 — 성은 내주지 않고 여포 일당을 잘라낸다 */
      res.left = makeFree(st, LVBU_MEMBERS, '낙양');
      citiesOf(st, fid).forEach(function (c) {
        c.order = clamp(c.order - 8, 0, 100);
        res.troops += cutCityTroops(st, c, 0.12);
      });
      res.order = -8;
      lines.push('· ' + (res.left.length ? res.left.join(' · ') + ' 이(가) 이탈 — 낙양의 재야로 떠났다.' : '여포는 이미 우리 곁에 없다.'));
      lines.push('· 동탁군 병력 ' + fmtNum(res.troops) + '명 손실 · 모든 성 민충 −8');
      lines.push('· 성 하나는 지켰으나, 여포라는 칼을 잃었다.');
      res.log = '여포 일당을 먼저 쳐냈다 — ' + (res.left.join('·') || '여포') +
        ' 이탈 · 병력 ' + fmtNum(res.troops) + ' 손실';
      return res;
    }
    if (isPlayer && choice !== 'rebel') {
      /* ② 초선을 내주고 여포를 달랜다 */
      if (lv) lv.loyalty = 100;
      citiesOf(st, fid).forEach(function (c) { c.order = clamp(c.order - 5, 0, 100); });
      res.order = -5;
      lines.push('· 여포 충성 100 — 초선을 받은 여포는 더없이 충성스럽다.');
      lines.push('· 동탁군 모든 성 민충 −5 — 조정과 백성의 원망이 깊어졌다.');
      res.log = '왕윤이 초선을 여포에게 내주고 동탁을 달랬다 — 여포 충성 100 · 동탁군 민충 −5';
      return res;
    }
    /* ③ 여포의 반란 — 성 하나를 빼앗아 여포군으로 독립한다 */
    var city = lvbuSeizeCity(st, fid) || lvbuEmptyNeighbor(st, fid);
    var made = city ? foundLvbuFaction(st, fid, city) : null;
    if (!made) {
      /* 성을 내줄 수 없으면(성이 하나뿐이고 빈 성도 없음) 갈라서서 재야로 — 동탁은 멀쩡하다 */
      res.left = makeFree(st, LVBU_MEMBERS, '낙양');
      citiesOf(st, fid).forEach(function (c) {
        c.order = clamp(c.order - 8, 0, 100);
        res.troops += cutCityTroops(st, c, 0.12);
      });
      res.order = -8;
      if (isPlayer) {
        lines.push('· 여포 일당이 성을 빼앗지 못하고 갈라섰다 — ' + (res.left.join(' · ') || '여포') + ' 이(가) 이탈.');
        lines.push('· 동탁군 병력 ' + fmtNum(res.troops) + '명 손실 · 모든 성 민충 −8');
      }
      res.log = '연환계로 여포가 동탁과 갈라섰다 — ' + (res.left.join('·') || '여포') +
        ' 이탈 · 병력 ' + fmtNum(res.troops) + ' 손실';
      return res;
    }
    /* 동탁의 남은 성이 흔들린다 — 병력·금·민충 */
    var restTroops = 0, restGold = 0;
    citiesOf(st, fid).forEach(function (c) {
      c.order = clamp(c.order - 6, 0, 100);
      restTroops += cutCityTroops(st, c, 0.08);
      var g = Math.round((c.gold || 0) * 0.12);
      c.gold = Math.max(0, Math.round((c.gold || 0) - g));
      restGold += g;
    });
    res.troops = restTroops; res.gold = restGold; res.order = -6;
    res.faction = made.id; res.fname = st.factions[made.id].name;
    res.city = made.city; res.left = made.joined;
    var follow = made.joined.filter(function (n) { return n !== '여포'; });
    if (isPlayer) {
      lines.push('· 여포가 ' + made.city + '을(를) 빼앗아 여포군을 세웠다 — 군주 여포, 충성 100.');
      if (follow.length) lines.push('· ' + follow.join(' · ') + '이(가) 여포를 따랐다.');
      lines.push('· 여포군 병력 ' + fmtNum(made.troops) + ' · ' + made.city + '의 금과 군량도 여포의 손에 들어갔다.');
      lines.push('· 동탁군 나머지 성 병력 ' + fmtNum(restTroops) + '명 · 금 ' + fmtNum(restGold) + ' 손실 · 모든 성 민충 −6');
      lines.push('· 여포군은 우리와 적대한다 — 언제든 ' + made.city + '을(를) 되찾을 수 있다.');
      res.log = '여포가 반란을 일으켜 ' + made.city + '을(를) 빼앗고 여포군을 세웠다 — 병력 ' +
        fmtNum(restTroops) + ' · 금 ' + fmtNum(restGold) + ' 손실';
    } else {
      lines.push('· 여포가 동탁을 베고 ' + made.city + '을(를) 차지해 여포군을 세웠다 — 군주 여포.');
      lines.push('· 동탁군 병력 ' + fmtNum(restTroops) + '명 · 금 ' + fmtNum(restGold) + ' 손실 · 모든 성 민충 −6');
      lines.push('· 서량군이 갈래로 찢어졌다 — 여포군이 천하에 나섰다.');
      res.log = '여포가 동탁을 베고 ' + made.city + '에서 여포군을 세웠다 — 동탁군 병력 ' +
        fmtNum(restTroops) + ' · 금 ' + fmtNum(restGold) + ' 손실';
    }
    return res;
  }

  /* ---------- 관도대전 — 오소의 군량 창고가 불타다 ---------- */
  function applyGuandu(st, lines) {
    var cao = activeFactionOf(st, '조조'), yuan = activeFactionOf(st, '원소');
    var pf = st.playerFaction;
    var side = (cao && pf === cao) ? '조조' : ((yuan && pf === yuan) ? '원소' : '');
    var res = { player: !!side, side: side, food: 0, gain: 0, troops: 0, defected: [], log: '' };
    if (!cao || !yuan || cao === yuan) {
      res.player = false;
      res.log = '관도의 대치는 이미 지나갔다 — 오소의 불빛만 기록에 남았다';
      return res;
    }
    /* 원소군 — 오소의 군량이 재가 되고 진중이 흔들린다 */
    var yFood = 0, yTroops = 0;
    citiesOf(st, yuan).forEach(function (c) {
      var before = Math.round(c.food || 0);
      c.food = Math.round(before * 0.6);
      yFood += before - c.food;
      c.order = clamp(c.order - 5, 0, 100);
      c.train = clamp(c.train - 6, 0, 100);
      yTroops += cutCityTroops(st, c, 0.06);
    });
    /* 조조군 — 노획한 군량과 오른 사기 */
    var cFood = 0;
    citiesOf(st, cao).forEach(function (c) {
      var add = Math.round((c.food || 0) * 0.25);
      c.food = Math.round((c.food || 0) + add);
      cFood += add;
      c.train = clamp(c.train + 6, 0, 100);
    });
    /* 허유 — 원소를 버리고 조조에게로 (그가 아직 원소 진영에 있을 때) */
    var hy = st.officers['허유'];
    if (hy && hy.status === 'active' && hy.faction === yuan) {
      var hc = st.cities[hy.city];
      if (hc) hc.officers = hc.officers.filter(function (x) { return x !== '허유'; });
      var to = histHomeCity(st, cao, null);
      hy.faction = cao; hy.status = 'active'; hy.loyalty = 75; hy.troops = 0; hy.found = true;
      if (to) { hy.city = to.name; if (to.officers.indexOf('허유') < 0) to.officers.push('허유'); }
      res.defected.push('허유');
    }
    res.food = yFood; res.gain = cFood; res.troops = yTroops;
    if (side === '조조') {
      lines.push('· 원소군의 군량 ' + fmtNum(yFood) + '석이 재가 되었다 — 오소의 창고가 통째로 탔다.');
      lines.push('· 우리 성 군량 +' + fmtNum(cFood) + '석 · 모든 성 훈련 +6 (사기가 올랐다)');
      if (res.defected.length) lines.push('· ' + res.defected.join(' · ') + '이(가) 투항해 왔다 — 충성 75.');
      lines.push('· 원소군은 병력 ' + fmtNum(yTroops) + '명을 잃고 북으로 물러났다.');
      res.log = '오소의 군량을 불태웠다 — 원소군 군량 ' + fmtNum(yFood) + '석 소실 · 우리 군량 +' +
        fmtNum(cFood) + '석' + (res.defected.length ? ' · ' + res.defected.join('·') + ' 투항' : '');
    } else if (side === '원소') {
      lines.push('· 오소의 군량 ' + fmtNum(yFood) + '석이 재가 되었다 — 군량이 절반 아래로 줄었다.');
      lines.push('· 병력 ' + fmtNum(yTroops) + '명 손실 · 모든 성 훈련 −6 · 민충 −5');
      if (res.defected.length) lines.push('· ' + res.defected.join(' · ') + '이(가) 조조에게로 달아났다 — 우리의 약점을 알고 간다.');
      lines.push('· 조조군은 우리 군량을 노획해 배를 불렸다.');
      res.log = '오소의 군량이 불탔다 — 군량 ' + fmtNum(yFood) + '석 소실 · 병력 ' + fmtNum(yTroops) +
        ' 손실' + (res.defected.length ? ' · ' + res.defected.join('·') + ' 이탈' : '');
    } else {
      res.log = '관도에서 원소군의 군량 창고 오소가 불탔다 — 원소군 군량 ' + fmtNum(yFood) + '석 소실';
    }
    return res;
  }

  /* ---------- 적벽대전 — 동남풍이 조조의 함대를 삼키다 ---------- */
  function applyChibi(st, lines) {
    var cao = activeFactionOf(st, '조조'), sun = activeFactionOf(st, '손권'), liu = activeFactionOf(st, '유비');
    var pf = st.playerFaction;
    var side = (cao && pf === cao) ? '조조' : ((sun && pf === sun) ? '손권' : ((liu && pf === liu) ? '유비' : ''));
    var res = { player: !!side, side: side, troops: 0, ally: false, sun: 0, liu: 0, log: '' };
    if (!cao || !sun || !liu || cao === sun || cao === liu) {
      res.player = false;
      res.log = '적벽의 강물은 이미 잔잔해졌다 — 세 세력이 그 자리에 없었다';
      return res;
    }
    /* 조조군 — 화공에 대군이 무너진다 */
    var lost = 0;
    citiesOf(st, cao).forEach(function (c) {
      lost += cutCityTroops(st, c, 0.2);
      c.order = clamp(c.order - 8, 0, 100);
      c.train = clamp(c.train - 12, 0, 100);
    });
    res.troops = lost;
    /* 손권과 유비 — 동맹을 맺고 기세를 올린다 */
    var allied = false;
    if (sun !== liu) { setAlly(st, sun, liu, 18); allied = true; }
    citiesOf(st, sun).forEach(function (c) {
      c.train = clamp(c.train + 8, 0, 100);
      c.order = clamp(c.order + 4, 0, 100);
    });
    citiesOf(st, liu).forEach(function (c) { c.train = clamp(c.train + 6, 0, 100); });
    var sc = histHomeCity(st, sun, null);
    if (sc) { sc.troops = Math.round(sc.troops) + 1500; res.sun = 1500; }
    var lc = histHomeCity(st, liu, null);
    if (lc) { lc.troops = Math.round(lc.troops) + 1000; res.liu = 1000; }
    res.ally = allied;
    if (side === '조조') {
      lines.push('· 화공에 병력 ' + fmtNum(lost) + '명을 잃었다 — 모든 성 병력 −20% · 훈련 −12 · 민충 −8');
      lines.push('· 쇠사슬로 이은 전선이 통째로 탔다 — 수군의 기세가 꺾였다.');
      if (allied) lines.push('· 손권과 유비가 우리를 상대로 손을 잡았다 (동맹 18개월).');
      res.log = '적벽의 화공에 조조군이 무너졌다 — 병력 ' + fmtNum(lost) + '명 손실';
    } else if (side === '손권') {
      lines.push('· 조조군 병력 ' + fmtNum(lost) + '명이 불에 탔다 — 강북의 대군이 무너졌다.');
      lines.push('· 모든 성 훈련 +8 · 민충 +4 · ' + (sc ? sc.name : '거점') + ' 병력 +1,500');
      if (allied) lines.push('· 유비와 동맹을 맺었다 (18개월) — 형주를 함께 나눈다.');
      res.log = '적벽에서 조조의 대군을 불태웠다 — 조조군 병력 ' + fmtNum(lost) +
        '명 손실' + (allied ? ' · 유비와 동맹' : '');
    } else if (side === '유비') {
      lines.push('· 조조군 병력 ' + fmtNum(lost) + '명이 불에 탔다 — 북쪽의 위협이 물러났다.');
      lines.push('· 모든 성 훈련 +6 · ' + (lc ? lc.name : '거점') + ' 병력 +1,000');
      if (allied) lines.push('· 손권과 동맹을 맺었다 (18개월) — 강동과 손을 잡았다.');
      res.log = '적벽에서 손권과 함께 조조를 막았다 — 조조군 병력 ' + fmtNum(lost) +
        '명 손실' + (allied ? ' · 손권과 동맹' : '');
    } else {
      res.log = '적벽에서 동남풍이 불어 조조의 함대가 탔다 — 조조군 병력 ' + fmtNum(lost) + '명 손실';
    }
    return res;
  }

  /* ---------- 이릉대전 — 칠백 리 강안이 한 줄기 불길이 되다 ---------- */
  function applyYiling(st, lines) {
    var liu = activeFactionOf(st, '유비'), sun = activeFactionOf(st, '손권');
    var pf = st.playerFaction;
    var side = (liu && pf === liu) ? '유비' : ((sun && pf === sun) ? '손권' : '');
    var res = { player: !!side, side: side, troops: 0, sun: 0, log: '' };
    if (!liu || !sun || liu === sun) {
      res.player = false;
      res.log = '이릉의 불길은 이미 꺼졌다 — 두 세력이 그 자리에 없었다';
      return res;
    }
    /* 촉군 — 칠백 리 연영이 불탄다 */
    var lost = 0;
    citiesOf(st, liu).forEach(function (c) {
      lost += cutCityTroops(st, c, 0.2);
      c.order = clamp(c.order - 8, 0, 100);
      c.train = clamp(c.train - 10, 0, 100);
    });
    res.troops = lost;
    /* 오군 — 형주를 지키고 기세를 올린다 */
    citiesOf(st, sun).forEach(function (c) {
      c.train = clamp(c.train + 10, 0, 100);
      c.order = clamp(c.order + 4, 0, 100);
    });
    var sc = histHomeCity(st, sun, null);
    if (sc) { sc.troops = Math.round(sc.troops) + 1200; res.sun = 1200; }
    var lu = st.officers['육손'];
    var luUp = false;
    if (lu && lu.status === 'active' && lu.faction === sun) { lu.loyalty = 100; luUp = true; }
    if (side === '유비') {
      lines.push('· 육손의 화공에 병력 ' + fmtNum(lost) + '명이 탔다 — 모든 성 병력 −20% · 훈련 −10 · 민충 −8');
      lines.push('· 칠백 리 연영이 한 줄기 불길이 되었다 — 형주를 되찾을 군세를 잃었다.');
      lines.push('· 패색이 짙어 유비는 백제성으로 물러났다.');
      res.log = '이릉에서 육손의 화공에 촉군이 무너졌다 — 병력 ' + fmtNum(lost) + '명 손실';
    } else if (side === '손권') {
      lines.push('· 육손의 화공으로 촉군 병력 ' + fmtNum(lost) + '명이 불탔다.');
      lines.push('· 모든 성 훈련 +10 · 민충 +4 · ' + (sc ? sc.name : '거점') + ' 병력 +1,200');
      if (luUp) lines.push('· 육손 충성 100 — 강동의 방패가 천하에 이름을 떨쳤다.');
      res.log = '이릉에서 육손이 촉군을 불태웠다 — 촉군 병력 ' + fmtNum(lost) +
        '명 손실' + (luUp ? ' · 육손 충성 100' : '');
    } else {
      res.log = '이릉에서 육손의 화공으로 촉군이 괴멸했다 — 병력 ' + fmtNum(lost) + '명 손실';
    }
    return res;
  }

  function applyStraw(st, lines) {
    var fid = activeFactionOf(st, '유비');
    var isPlayer = !!fid && fid === st.playerFaction;
    var z = st.officers['제갈량'];
    var res = { player: isPlayer, city: null, loyalty: 0, strat: 0, log: '' };
    if (!fid || !z) {
      res.player = false;
      res.log = '초가집의 문은 열렸으나 유비 세력은 이미 그 자리에 없었다';
      return res;
    }
    var prev = z.city ? st.cities[z.city] : null;
    if (prev && prev.officers) prev.officers = prev.officers.filter(function (x) { return x !== '제갈량'; });
    var c = histHomeCity(st, fid, null);
    z.status = 'active'; z.faction = fid; z.loyalty = 100; z.troops = 0; z.found = true;
    if (c) { z.city = c.name; if (c.officers.indexOf('제갈량') < 0) c.officers.push('제갈량'); }
    res.city = c ? c.name : null;
    res.loyalty = 100;
    /* 모략 보너스 — 계략(이간·유언비어) 성공률이 영구히 오른다 */
    var before = st.stratBonus || 0;
    st.stratBonus = Math.max(before, 10);
    res.strat = st.stratBonus - before;
    if (isPlayer) {
      lines.push('· 제갈량이 ' + (c ? c.name : '우리 진영') + '에 합류 — 충성 100');
      if (res.strat > 0) lines.push('· 계략 성공률 +' + res.strat + ' (이간 · 유언비어, 영구)');
      lines.push('· 이제 참모 조언은 제갈량의 지력 100으로 펼쳐진다.');
    }
    res.log = '유비가 삼고초려 끝에 제갈량을 맞아들였다 — 충성 100' + (res.strat > 0 ? ' · 계략 성공률 +' + res.strat : '');
    return res;
  }

  /* 이벤트 하나를 확정한다 — 효과 적용 + 겪음 표시 + 대기 목록에서 제거 */
  function resolveHistoryEvent(st, id, choice) {
    var ev = histById(id);
    if (!st || !ev) return { ok: false, msg: '없는 역사 이벤트다.' };
    if (histDone(st)[id]) {
      /* 이미 겪은 사건이 대기 목록에 남아 있으면 지운다 (다시 뜨지 않게) */
      st.pendingEvents = (st.pendingEvents || []).filter(function (x) { return x !== id; });
      return { ok: false, msg: '이미 겪은 사건이다.' };
    }
    var lines = [], r;
    if (id === 'peach') r = applyPeach(st, lines);
    else if (id === 'diaochan') r = applyDiaochan(st, lines,
      choice === 'purge' ? 'purge' : (choice === 'soothe' ? 'soothe' :
        (choice === 'rebel' ? 'rebel' : (histContext(st, id).isPlayer ? 'soothe' : 'news'))));
    else if (id === 'guandu') r = applyGuandu(st, lines);
    else if (id === 'straw') r = applyStraw(st, lines);
    else if (id === 'chibi') r = applyChibi(st, lines);
    else if (id === 'yiling') r = applyYiling(st, lines);
    else return { ok: false, msg: '없는 역사 이벤트다.' };
    histDone(st)[id] = true;
    st.pendingEvents = (st.pendingEvents || []).filter(function (x) { return x !== id; });
    addLog(st, '📜 ' + ev.cn + ' — ' + r.log);
    return { ok: true, id: id, name: ev.name, cn: ev.cn, choice: r.choice || null,
      player: !!r.player, lines: lines, log: r.log, msg: ev.name + ' — ' + r.log };
  }

  /* 조건을 살펴 새로 일어난 이벤트를 대기 목록에 넣는다 (새 게임·달 넘길 때) */
  function tickHistoryEvents(st) {
    var out = [];
    if (!st || !st.factions) return out;
    var done = histDone(st);
    var pend = st.pendingEvents || (st.pendingEvents = []);
    HISTORY_EVENTS.forEach(function (ev) {
      if (done[ev.id]) return;
      if (!historyReady(st, ev.id)) return;
      if (pend.indexOf(ev.id) < 0) pend.push(ev.id);
      out.push(ev.id);
    });
    return out;
  }
  /* 83차 — 새 게임·달 넘김에서 밀린 역사 사건은 내 세력이 당사자인 사건을 먼저 보여 준다
     (예: 동탁으로 시작하면 연환계 — histContext.isPlayer 우선). */
  function pendingHistory(st) {
    var list = (st && st.pendingEvents) ? st.pendingEvents.slice() : [];
    if (st && list.length > 1) {
      var mine = [], news = [];
      list.forEach(function (id) {
        var ctx = histContext(st, id);
        (ctx && ctx.isPlayer ? mine : news).push(id);
      });
      return mine.concat(news);
    }
    return list;
  }

  /* ---------- 자연재해 (홍수·병충해·가뭄) ----------
     홍수는 큰 강에 접한 성(강변)에 거의 몰려 일어나고,
     병충해는 평야 농업 지대에, 가뭄은 4~5월에 든다.
     치수(city.flood)가 높을수록 발생 확률·피해가 모두 크게 줄어든다. */
  function isRiverName(name) { return SG3.isRiver(name); }
  function terrainOf(name) { var c = SG3.city(name); return c ? c.terrain : '평야'; }

  /* 종류별 월 발생 확률(%) — 테스트·UI 예고에도 쓴다 */
  /* 94차 — 치수 상한은 1,000 그대로(C.FLOOD_MAX · 토지·상업·방어만 3,000으로 올림)라
     이 곡선은 93차와 완전히 같다. fl 은 0~1,000 비율 지표로만 쓴다. */
  function disasterChance(c, kind) {
    if (!c) return 0;
    var fl = clamp(c.flood || 0, 0, C.FLOOD_MAX);
    if (kind === 'flood') {
      // 강변은 흔하고(비강변은 극히 드물다), 치수는 최대 82%까지 막는다
      if (!isRiverName(c.name)) return 0.4 * (1 - 0.5 * fl / C.FLOOD_MAX);
      return 8.0 * (1 - 0.82 * fl / C.FLOOD_MAX);
    }
    if (kind === 'pest') {
      var t = terrainOf(c.name);
      var base = t === '평야' ? 3.4 : (t === '수상' ? 1.6 : 0.8);
      return base * (1 - 0.35 * fl / C.FLOOD_MAX);      // 관개로 일부 경감
    }
    if (kind === 'drought') {
      var t2 = terrainOf(c.name);
      var b2 = t2 === '평야' ? 3.6 : 1.8;
      return b2 * (1 - 0.7 * fl / C.FLOOD_MAX);         // 관개
    }
    return 0;
  }
  function disasterMonths(st, kind) {
    if (kind === 'flood') return st.month === 7 || st.month === 8;
    if (kind === 'pest') return st.month >= 6 && st.month <= 8;
    if (kind === 'drought') return st.month === 4 || st.month === 5;
    return false;
  }

  /* 한 성에 재해 하나를 적용한다. force=true 면 확률 판정을 건너뛴다(검증용).
     성공(재해 발생)하면 {kind, msg, guarded} 를, 아니면 null 을 돌려준다. */
  function runDisaster(st, cityName, kind, force) {
    var c = st.cities[cityName];
    if (!c) return null;
    if (!force && !roll(disasterChance(c, kind))) return null;
    var fl = clamp(c.flood || 0, 0, C.FLOOD_MAX);
    var msg, landLoss, commLoss, foodPct, ol, out;

    if (kind === 'flood') {
      // 치수 800 이상이면 제방이 버텨내는 방재 성공 판정
      if (fl >= 800 && roll(58)) {
        c.lastDisaster = 'flood';
        out = { kind: 'flood', guarded: true, msg: '🌊 ' + cityName + '에 큰물이 들었으나 제방(치수 ' + fl + ')이 버텨냈다 — 피해 없음' };
        return out;
      }
      var r = 1 - 0.7 * (fl / C.FLOOD_MAX);
      var rig = isRiverName(cityName) ? 1 : 0.6;
      landLoss = Math.max(1, Math.round(ri(3, 8) * r * rig));
      commLoss = Math.max(1, Math.round(ri(4, 9) * r));
      foodPct = Math.max(1, Math.round(ri(4, 9) * (0.5 + 0.5 * r)));
      ol = ri(3, 6);
      c.land = Math.max(50, c.land - landLoss);
      c.comm = Math.max(50, c.comm - commLoss);
      c.food = Math.max(0, Math.round(c.food * (1 - foodPct / 100)));
      c.order = clamp(c.order - ol, 0, 100);
      c.pop = Math.max(5000, Math.round(cityPop(c) * (1 - ri(20, 40) / 1000)));   // 물에 쓸려 나간 백성 -2~4%
      c.recentDisaster = 3;
      c.lastDisaster = 'flood';
      msg = '🌊 ' + cityName + ' 홍수 — 토지 -' + landLoss + ', 상업 -' + commLoss + ', 병량 -' + foodPct + '%, 민충 -' + ol + ', 인구 -2~4%';
      return { kind: 'flood', guarded: false, msg: msg };
    }

    if (kind === 'pest') {
      foodPct = Math.max(1, Math.round(ri(3, 7) * (1 - 0.3 * fl / C.FLOOD_MAX)));
      landLoss = Math.max(1, Math.round(ri(1, 4) * (terrainOf(cityName) === '평야' ? 1.4 : 0.8)));
      ol = ri(2, 4);
      c.food = Math.max(0, Math.round(c.food * (1 - foodPct / 100)));
      c.land = Math.max(50, c.land - landLoss);
      c.order = clamp(c.order - ol, 0, 100);
      c.pop = Math.max(5000, Math.round(cityPop(c) * (1 - ri(8, 20) / 1000)));    // 굶주린 백성 -0.8~2%
      c.recentDisaster = 3;
      c.lastDisaster = 'pest';
      msg = '🦗 ' + cityName + ' 병충해 — 메뚜기떼가 들판을 덮쳤다. 병량 -' + foodPct + '%, 토지 -' + landLoss + ', 민충 -' + ol + ', 인구 -1~2%';
      return { kind: 'pest', guarded: false, msg: msg };
    }

    if (kind === 'drought') {
      foodPct = Math.max(1, Math.round(ri(5, 10) * (1 - 0.6 * fl / C.FLOOD_MAX)));
      ol = ri(2, 4);
      c.food = Math.max(0, Math.round(c.food * (1 - foodPct / 100)));
      c.order = clamp(c.order - ol, 0, 100);
      c.pop = Math.max(5000, Math.round(cityPop(c) * (1 - ri(4, 12) / 1000)));    // 가뭄 -0.4~1.2%
      c.recentDisaster = 3;
      c.lastDisaster = 'drought';
      msg = '☀ ' + cityName + ' 가뭄 — 병량 -' + foodPct + '%, 민충 -' + ol + ', 인구 -1%';
      return { kind: 'drought', guarded: false, msg: msg };
    }
    return null;
  }

  /* ---------- 주민반란 (민란) ----------
     민충 30 이하이면 위험. 고세율·최근 징병·재해 직후가 겹치면 확률이 크게 오른다. */
  function revoltChance(st, c) {
    if (!c || c.order > 30) return 0;
    if (c.revoltLock > 0) return 0;        // 민란 직후 진정기
    var p = 2 + (30 - c.order) * 1.1;
    var rate = taxRateOf(st, c.name);
    if (rate >= 100) p += 9;
    else if (rate >= 75) p += 5;
    if (c.recentDraft > 0) p += 2 + c.recentDraft;
    if (c.recentDisaster > 0) p += 2 + c.recentDisaster * 1.5;
    return clamp(Math.round(p * 10) / 10, 0, 75);
  }
  /* 회유(금·군량 방출)에 드는 비용 — 성의 상업·토지에 비례 */
  function revoltCost(st, c) {
    return { gold: Math.round(150 + (c.comm || 0) * 0.4), food: Math.round(2000 + (c.land || 0) * 5) };   // 82차 — 회유 병량 10배 (200 + land×0.5 → 2,000 + land×5)
  }
  function canAppease(st, c) {
    var cost = revoltCost(st, c), g = 0, f = 0;
    citiesOf(st, c.owner).forEach(function (x) { g += x.gold; f += x.food; });
    return g >= cost.gold && f >= cost.food;
  }
  /* 민란 위험 요약 — UI 설명용 */
  function revoltFactors(st, c) {
    var out = [];
    var rate = taxRateOf(st, c.name);
    if (rate >= 75) out.push('고세율 ' + rate + '%');
    if (c.recentDraft > 0) out.push('최근 징병');
    if (c.recentDisaster > 0) out.push('재해 직후');
    if (c.order <= 15) out.push('민심 이반');
    return out;
  }
  function payFrom(st, c, gold, food) {
    var g = Math.min(c.gold, gold); c.gold -= g; gold -= g;
    var f = Math.min(c.food, food); c.food -= f; food -= f;
    if (gold > 0 || food > 0) return pay(st, gold, food);
    return true;
  }

  /* 매달 민란 판정 — 플레이어 성은 대응을 기다려 pendingRevolts 에 모으고,
     AI 성은 그 자리에서 자동 진압한다. 한 달에 플레이어 성 민란은 하나까지만 일어난다. */
  function rollRevolts(st) {
    st.pendingRevolts = st.pendingRevolts || [];
    Object.keys(st.cities).forEach(function (cn) {
      var c = st.cities[cn];
      if (c.owner === null) return;
      var ch = revoltChance(st, c);
      if (ch <= 0 || !roll(ch)) return;
      if (c.owner === st.playerFaction) {
        if (st.pendingRevolts.length >= 1) return;      // 그 달은 이것으로 그친다
        if (st.pendingRevolts.indexOf(cn) < 0) st.pendingRevolts.push(cn);
        c.revoltLock = 6;
        addLog(st, '⚑ ' + cn + '에서 민란이 일어났다! (민충 ' + c.order + ', 세율 ' + taxRateOf(st, cn) + '%)');
        notice(st, '⚑ ' + cn + ' 주민 반란 — 대응을 골라야 한다.');
      } else {
        c.revoltLock = 6;
        autoSuppress(st, c);
      }
    });
    return st.pendingRevolts;
  }
  function autoSuppress(st, c) {
    var loss = Math.round(c.troops * (0.10 + Math.random() * 0.06));
    c.troops = Math.max(0, c.troops - loss);
    c.land = Math.max(50, c.land - ri(4, 9));
    c.comm = Math.max(50, c.comm - ri(4, 9));
    c.pop = Math.max(5000, Math.round(cityPop(c) * (1 - ri(20, 45) / 1000)));   // 민란으로 흩어진 백성
    c.order = clamp(c.order + 8, 0, 100);
    c.recentDisaster = 0;
    normalizeCity(st, c);
    addLog(st, '⚑ ' + c.name + ' 민란 — 진압되었다. 병력 -' + loss + ', 시설 피해, 민충 +8');
  }
  /* 플레이어의 대응 — 'force'(무력 진압) / 'appease'(금·군량 방출) */
  function resolveRevolt(st, cityName, choice) {
    var c = st.cities[cityName];
    if (!c) return fail('성 정보가 없다.');
    if (c.owner !== st.playerFaction) return fail('우리 성이 아니다.');
    var idx = (st.pendingRevolts || []).indexOf(cityName);
    if (idx < 0) return fail('그 성에는 민란이 없다.');
    st.pendingRevolts.splice(idx, 1);

    if (choice === 'appease') {
      var cost = revoltCost(st, c);
      if (!canAppease(st, c)) {
        st.pendingRevolts.push(cityName);
        return fail('금·군량이 부족하다 (필요 금 ' + cost.gold + '·병량 ' + cost.food + '). 무력으로 진압할 수밖에 없다.');
      }
      payFrom(st, c, cost.gold, cost.food);
      var tl = Math.round(c.troops * (0.01 + Math.random() * 0.02));
      c.troops = Math.max(0, c.troops - tl);
      c.land = Math.max(50, c.land - ri(0, 1));
      c.comm = Math.max(50, c.comm - ri(0, 1));
      c.pop = Math.max(5000, Math.round(cityPop(c) * (1 - ri(2, 8) / 1000)));
      var up = 18 + ri(0, 2);
      c.order = clamp(c.order + up, 0, 100);
      c.recentDisaster = 0;
      normalizeCity(st, c);
      var m1 = '⚑ ' + cityName + ' 민란 — 금 ' + cost.gold + '·병량 ' + cost.food + '을 풀어 백성을 달랬다. 민충 +' + up + ' (현재 ' + c.order + ')';
      addLog(st, m1);
      return { ok: true, msg: m1, action: 'revolt', choice: 'appease' };
    }

    // 무력 진압 — 병력 일부 손실 + 시설 피해, 민충은 소폭 회복
    var loss = Math.round(c.troops * (0.12 + Math.random() * 0.06));
    var lLand = ri(6, 12), lComm = ri(6, 12), lTrain = ri(2, 5), up2 = 8 + ri(0, 1);
    c.troops = Math.max(0, c.troops - loss);
    c.land = Math.max(50, c.land - lLand);
    c.comm = Math.max(50, c.comm - lComm);
    c.train = clamp(c.train - lTrain, 0, 100);
    c.pop = Math.max(5000, Math.round(cityPop(c) * (1 - ri(15, 40) / 1000)));
    c.order = clamp(c.order + up2, 0, 100);
    c.recentDisaster = 0;
    normalizeCity(st, c);
    var m2 = '⚑ ' + cityName + ' 민란 — 무력으로 진압했다. 병력 -' + loss.toLocaleString() + ', 토지 -' + lLand + ', 상업 -' + lComm + ', 민충 +' + up2 + ' (현재 ' + c.order + ')';
    addLog(st, m2);
    return { ok: true, msg: m2, action: 'revolt', choice: 'force' };
  }

  /* ---------- 턴 종료 / 월 진행 ---------- */
  function endTurn(st) {
    if (st.ended) return { ok: false, msg: '게임이 끝났다.' };
    if (st.phase !== 'player') recoverPhase(st);
    if (st.phase !== 'player') return { ok: false, msg: '전투가 진행 중이다.' };
    st.phase = 'ai';
    st.pendingBattles = [];
    st.pendingRevolts = [];
    st.aiBattleLog = [];              /* 95차 — 이번 달 타국 전쟁 기록 (다른 나라끼리의 전투만) */
    aiPhase(st);
    if (st.pendingBattles.length) {
      st.phase = 'battle';
      st.pendingEnd = true;
      return { ok: true, battles: st.pendingBattles.slice(), paused: true, aiBattles: st.aiBattleLog.slice() };
    }
    var fr = finishMonth(st);
    if (fr && fr.revolts && fr.revolts.length) return { ok: true, battles: [], revolts: fr.revolts, paused: true, aiBattles: st.aiBattleLog.slice() };
    return { ok: true, battles: [], paused: false, aiBattles: st.aiBattleLog.slice() };
  }

  function resumeAfterBattles(st) {
    st.phase = 'player';
    st.pendingBattles = [];
    st.pendingEnd = false;
    var fr = finishMonth(st);
    if (fr && fr.revolts && fr.revolts.length) return { ok: true, revolts: fr.revolts, paused: true, aiBattles: (st.aiBattleLog || []).slice() };
    return { ok: true, paused: false, aiBattles: (st.aiBattleLog || []).slice() };
  }

  /* 월말 처리 → (민란이 있으면 대응 대기) → 달 넘김 */
  function finishMonth(st) {
    /* 99차 — 패스 앤 플레이: 월말 결산·새 달 알림은 새 달 첫 차례 플레이어 기준으로 돌린다 */
    if (hotseatOn(st)) hotseatFirstPlayer(st);
    monthEnd(st);
    if (st.pendingRevolts && st.pendingRevolts.length) {
      st.phase = 'revolt';
      st.pendingEnd = true;
      return { ok: true, revolts: st.pendingRevolts.slice(), paused: true };
    }
    completeMonth(st);
    return { ok: true, paused: false };
  }

  /* 민란 대응을 모두 마쳤을 때 달을 넘긴다 */
  function resumeAfterRevolts(st) {
    st.pendingRevolts = [];
    st.phase = 'player';
    st.pendingEnd = false;
    completeMonth(st);
    return { ok: true, aiBattles: (st.aiBattleLog || []).slice() };
  }

  /* ---------- 연도별 재야 인물 등장 ----------
     정통 턴제 전략처럼, 게임을 시작할 때 아직 어리던(만 15세 미만) 장수가
     세월이 흘러 15세가 되면 자기 연고 성의 재야에 나타난다.
     · 시작할 때 이미 15세 이상이었는데 그 시나리오에 배치되지 않은 장수는
       '이미 세상에 나왔거나 세상을 떠난 인물'로 보고 새로 등장시키지 않는다.
       (덕분에 207년 시나리오에서 동탁·원소 같은 옛 인물이 되살아나지 않는다.)
     · 시나리오 재야 목록(free)에 성이 적혀 있으면 그 성을 먼저 쓴다(방통→양양 등).
     · st.officers에 이미 있는 장수(소속·재야·포로·처형)는 절대 다시 만들지 않는다. */
  var DEBUT_AGE = 15;

  /* 만 15세가 되는 해 */
  function debutYearOf(name) {
    var base = SG3.OFF[name];
    return base ? base.birth + DEBUT_AGE : null;
  }
  /* 이 게임이 시작된 해 (옛 세이브는 시나리오 시작 해) */
  function debutStartYear(st) {
    if (typeof st.startYear === 'number') return st.startYear;
    var sc = SG3.scenario(st.scenario);
    return sc ? sc.year : 190;
  }
  /* 등장할 성 — 시나리오 재야 목록의 성이 있으면 그곳, 없으면 연고 성 */
  function debutCityOf(st, name) {
    var sc = SG3.scenario(st.scenario);
    if (sc && sc.free) {
      for (var i = 0; i < sc.free.length; i++) {
        if (sc.free[i].name === name) return sc.free[i].city;
      }
    }
    return SG3.homeOf(name);
  }
  /* 이번 해에 새로 등장할 수 있는 장수인가 */
  function canDebut(st, name) {
    if (!SG3.OFF[name]) return false;
    if (st.officers[name]) return false;                  // 이미 소속·재야·포로·사망
    var scC = SG3.scenario(st.scenario);
    if (scC && scC.excludeOfficers && scC.excludeOfficers.indexOf(name) >= 0) return false;   // 90차 — 가상 시나리오 제외 장수(초선 등)
    var y = debutYearOf(name);
    if (y === null || st.year < y) return false;           // 아직 어리다
    if (y < debutStartYear(st)) return false;              // 시작할 때 이미 어른이었다
    return true;
  }
  /* 1월 — 15세가 된 미등장 장수를 연고 성 재야에 세운다.
     돌려주는 값: { count, cities:{성:[이름]}, playerCities:[성], names:[이름] } */
  function autoDebut(st) {
    var res = { count: 0, cities: {}, playerCities: [], names: [] };
    SG3.OFFICERS.forEach(function (base) {
      var name = base.name;
      if (!canDebut(st, name)) return;
      var cityName = debutCityOf(st, name);
      var city = cityName ? st.cities[cityName] : null;
      if (!city) return;
      st.officers[name] = {
        name: name, faction: null, city: cityName,
        loyalty: 50, status: 'free', acted: false, found: false,
        weapon: null, troops: 0,
        train: city.train
      };
      if (city.officers.indexOf(name) < 0) city.officers.push(name);
      res.count++;
      res.names.push(name);
      if (!res.cities[cityName]) res.cities[cityName] = [];
      res.cities[cityName].push(name);
      if (city.owner === st.playerFaction && res.playerCities.indexOf(cityName) < 0) res.playerCities.push(cityName);
    });
    if (res.count) {
      var pc = res.playerCities;
      var txt = '✦ 천하 각지 재야에 새 인재 ' + res.count + '명이 나타났다';
      if (pc.length) {
        txt += ' — 우리 영지 ' + pc.slice(0, 3).join('·') + (pc.length > 3 ? ' 외 ' + (pc.length - 3) + '성' : '') +
               '에도 인재가 있으니 수색으로 찾아보자.';
        notice(st, '재야 인재 등장 — ' + pc.slice(0, 2).join('·') + (pc.length > 2 ? ' 외 ' + (pc.length - 2) + '성' : '') + ' 등 우리 성을 수색해 보자');
      } else {
        txt += ' — 각지의 성을 수색해 보자.';
      }
      addLog(st, txt);
    }
    return res;
  }

  /* ============================================================
     84차 — ① 장수 수명 · 자연사 · 세대교체
     · birth(출생년) 로 나이를 먹고, 정해진 수명(60~80세 · 명장은 +4년)에 이르면 병사한다.
     · 수명·사망 시점은 이름 해시로 정하는 결정론적 값이라 난수 소비가 없다 (기존 시뮬레이션에 영향 없음).
     · 사망 1~2개월 전 '건강이 나빠졌다' 예고 → 사망 시 연대기·기록·알림 창(st.pendingDeaths).
     · 군주가 죽으면 혈연(가문·인연) → 공적·충성 높은 장수 순으로 승계, 후계자가 없으면 세력이 흩어진다.
     ============================================================ */
  function lifeEnabled(st) {
    if (st && st.lifespan === false) return false;
    var scLf = (st && st.scenario !== undefined) ? SG3.scenario(st.scenario) : null;
    if (scLf && scLf.noAgeDeath) return false;      // 90차 — 영웅집결: 자연사 없음
    return true;
  }
  function lifeHash(name) {
    var h = 7, s = String(name || '');
    for (var i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i) * 17 + 3) % 1000003;
    return h;
  }
  function lifespanYearsOf(name) {
    var h = lifeHash(name);
    var y = LIFESPAN_MIN + (h % (LIFESPAN_MAX - LIFESPAN_MIN + 1));
    if (notableOfficer(name)) y += LIFESPAN_NOTABLE_BONUS;
    return y;
  }
  function ensureOfficerLife(st, name) {
    var o = st && st.officers ? st.officers[name] : null;
    if (!o) return null;
    if (o.status === 'dead') { if (o.deathTurn === undefined) o.deathTurn = null; return o; }
    if (o.deathTurn !== undefined) return o;
    var b = SG3.OFF[name];
    if (!b || !b.birth) { o.deathTurn = null; return o; }
    var h = lifeHash(name);
    var L = lifespanYearsOf(name);
    var scL = SG3.scenario(st.scenario);
    if (scL && scL.lifespanOverride && typeof scL.lifespanOverride[name] === 'number') L += scL.lifespanOverride[name];   // 90차 — 가상 시나리오 수명 연장
    var deathYear = b.birth + L;
    var deathMonth = 1 + (h % 12);
    var sy = (typeof st.startYear === 'number') ? st.startYear : ((SG3.scenario(st.scenario) || {}).year || 190);
    var sm = (typeof st.startMonth === 'number') ? st.startMonth : 1;
    var curTurn = typeof st.turn === 'number' ? st.turn : 1;
    var dt = (deathYear - sy) * 12 + (deathMonth - sm) + 1;
    if (dt < 2) dt = 2;
    /* 이미 수명을 넘긴 장수(늦은 시나리오·옛 세이브)는 1~3년 안에 세상을 떠나게 한다 */
    if (dt <= curTurn + 1) {
      var span = (dt < 2) ? 12 : 24;
      dt = curTurn + 2 + (h % span);
      deathYear = sy + Math.floor((sm - 1 + dt - 1) / 12);
      deathMonth = ((sm - 1 + dt - 1) % 12) + 1;
    }
    o.lifespan = L;
    o.deathTurn = dt;
    o.deathYear = deathYear;
    o.deathMonth = deathMonth;
    o.warnTurn = dt - (1 + (h % LIFESPAN_WARN_MONTHS));
    if (o.warnTurn < 1) o.warnTurn = 1;
    return o;
  }
  function ensureOfficerLifeAll(st) {
    Object.keys(st.officers || {}).forEach(function (n) { ensureOfficerLife(st, n); });
  }
  function setLifespan(st, on) {
    if (st) st.lifespan = !!on;
    if (st) ensureOfficerLifeAll(st);
    try { localStorage.setItem('samgukji3_lifespan', st && st.lifespan ? '1' : '0'); } catch (e) { /* 무시 */ }
    return st ? !!st.lifespan : false;
  }
  function lifespanPref() {
    try { return localStorage.getItem('samgukji3_lifespan') !== '0'; } catch (e) { return true; }
  }
  /* 후계자 — ①혈연·인연(가문/친족/의형제/부부) ②같은 가문(성씨) ③공적·충성 높은 장수 */
  function familyKeyOf(name) {
    var s = String(name || '');
    if (s.length >= 3) return s.slice(0, 2);     // 사마의→사마 · 제갈량→제갈 · 공손찬→공손
    return s.slice(0, 1);                        // 조조→조 · 유비→유 · 손권→손
  }
  var HEIR_BOND_KINDS = ['의형제', '친족', '부부', '형제', '자매', '부자', '숙질'];
  function officerMeritScore(st, name) {
    var b = SG3.OFF[name] || {}, o = st.officers[name] || {};
    return (b.charm || 0) * 1.0 + (b.pol || 0) * 1.0 + (b.intel || 0) * 0.6 + (b.force || 0) * 0.4 + (o.loyalty || 0) * 0.4;
  }
  function pickHeir(st, fid, deadName) {
    var f = st.factions[fid];
    if (!f) return null;
    var cands = [];
    Object.keys(st.officers).forEach(function (n) {
      var o = st.officers[n];
      if (!o || n === deadName) return;
      if (o.status !== 'active' || o.faction !== fid) return;
      var bd = bondBetween(deadName, n);
      var kinBond = !!(bd && HEIR_BOND_KINDS.indexOf(bd.kind) >= 0);
      var fam = familyKeyOf(n) === familyKeyOf(deadName);
      var sc = officerMeritScore(st, n);
      if (kinBond) sc += 90;
      if (fam) sc += 100;
      cands.push({ name: n, sc: sc, kin: kinBond || fam, loyalty: o.loyalty || 0, bond: bd });
    });
    if (!cands.length) return null;
    cands.sort(function (a, b) { return b.sc - a.sc; });
    /* 혈연·가문 후보가 있으면 그중 최고를, 없으면 충성이 65 이상인 공적 최고를 고른다 */
    var kin = cands.filter(function (x) { return x.kin; });
    if (kin.length) return kin[0];
    var loyal = cands.filter(function (x) { return x.loyalty >= 65; });
    if (loyal.length) return loyal[0];
    return cands[0].loyalty >= 40 ? cands[0] : null;
  }
  function cleanOfficerPosts(st, name) {
    Object.keys(st.factions || {}).forEach(function (fid) {
      var f = st.factions[fid];
      if (!f) return;
      if (f.strategist === name) f.strategist = null;
      if (Array.isArray(f.generals)) f.generals = f.generals.filter(function (x) { return x !== name; });
    });
    Object.keys(st.cities || {}).forEach(function (cn) {
      var c = st.cities[cn];
      if (!c) return;
      if (c.gov === name) c.gov = null;
      if (c.advisor === name) c.advisor = null;
      if (Array.isArray(c.officers)) c.officers = c.officers.filter(function (x) { return x !== name; });
    });
    Object.keys(st.offices || {}).forEach(function (k) { if (st.offices[k] === name) delete st.offices[k]; });
    if (st.ambushes) {
      Object.keys(st.ambushes).forEach(function (cn) {
        if (st.ambushes[cn] && st.ambushes[cn].officer === name) delete st.ambushes[cn];
      });
    }
  }
  function successionAfterDeath(st, fid, deadName) {
    var f = st.factions[fid];
    if (!f || !f.alive) return null;
    var heir = pickHeir(st, fid, deadName);
    var fname = f.name || fid;
    if (!heir) {
      /* 후계자도 남은 장수도 없다 — 세력이 흩어지고 성은 주인 없는 땅이 된다 */
      var cs = citiesOf(st, fid);
      cs.forEach(function (c) {
        c.owner = null; c.gov = null; c.advisor = null; dropDelegations(st, c.name);
      });
      f.alive = false;
      addLog(st, '☠ ' + fname + '군 — ' + deadName + '이(가) 세상을 떠나 후계자도 없이 흩어졌다. (성 ' + cs.length + '개 무주공산)');
      notice(st, '☠ ' + fname + '군이 후계자 없이 무너졌다!');
      humanFactions(st).forEach(function (hf) {
        if (hf !== fid && st.factions[hf] && st.factions[hf].alive) {
          chronAdd(st, hf, 'battle', '☠ ' + fname + '군 멸망 — 뒤를 이을 자 없이 흩어지다', 3);
        }
      });
      st.pendingDeaths.push({ name: deadName, age: 0, factionName: fname, collapsed: true, heir: null, city: null, turn: st.turn });
      if (st.pendingDeaths.length) {
        var last = st.pendingDeaths[st.pendingDeaths.length - 1];
        last.collapsedName = fname;
      }
      /* 패배·통일 판정(플레이어 세력이면 여러 성을 잃어도 장수·군주가 없어 멸망으로 본다) */
      checkFactionAlive(st, fid);
      if ((!st.mp || !st.mp.on) && !hotseatOn(st)) {
        if (fid === st.playerFaction && citiesOf(st, fid).length === 0 && !st.ended) {
          st.ended = 'lose';
          addLog(st, '☠ 우리 세력이 멸망했다...');
        }
      }
      return null;
    }
    var h = st.officers[heir.name];
    if (!h) return null;
    f.ruler = heir.name;
    h.loyalty = 100;
    h.acted = false;
    addLog(st, '⚑ ' + fname + '군 — ' + deadName + '의 뒤를 이어 ' + heir.name + '이(가) 군주 자리에 오르다.' +
      (heir.kin ? ' (혈연·인연의 승계)' : ' (공적·충성으로 추대)'));
    if (fid === st.playerFaction) notice(st, '⚑ ' + deadName + '의 뒤를 이어 ' + heir.name + '이(가) 우리 세력의 새 군주가 되었다.');
    humanFactions(st).forEach(function (hf) {
      if (st.factions[hf] && st.factions[hf].alive) {
        chronAdd(st, hf, 'ruler', '⚑ ' + fname + '군 ' + deadName + ' 병사 — ' + heir.name + '이(가) 뒤를 이어 군주에 오르다', 5);
      }
    });
    st.pendingDeaths.push({ name: deadName, age: 0, factionName: fname, collapsed: false, heir: heir.name, heirKin: !!heir.kin, turn: st.turn });
    return heir.name;
  }
  /* 매달 달 바뀔 때 — 건강 악화 예고와 사망 처리 */
  function lifeTick(st) {
    var out = { deaths: [], warnings: [] };
    if (!st || !st.officers) return out;
    if (!lifeEnabled(st)) return out;
    ensureOfficerLifeAll(st);
    Object.keys(st.officers).forEach(function (n) {
      var o = st.officers[n];
      if (!o || o.status === 'dead') return;
      if (o.deathTurn === null || o.deathTurn === undefined) return;
      if (st.turn >= o.deathTurn) {
        var b = SG3.OFF[n] || {};
        var age = b.birth ? (st.year - b.birth) : 0;
        var fid = o.faction;
        var f = fid ? st.factions[fid] : null;
        var wasRuler = !!(f && f.alive && f.ruler === n);
        o.status = 'dead'; o.faction = null; o.troops = 0; o.acted = true; o.city = null; o.hireTried = false;
        cleanOfficerPosts(st, n);
        addLog(st, '☠ ' + n + '이(가) 병으로 세상을 떠났다. (향년 ' + age + '세' + (f ? ' · ' + f.name + '군' : '') + ')');
        out.deaths.push(n);
        if (f && f.alive) {
          var entryI = -1;
          humanFactions(st).forEach(function (hf) {
            if (st.factions[hf] && st.factions[hf].alive) {
              chronAdd(st, hf, 'death', '☠ ' + n + ' 병사 (향년 ' + age + '세' + (f ? ' · ' + f.name + '군' : '') + ')', notableOfficer(n) ? 4 : 2);
            }
          });
          if (wasRuler) {
            var heirName = successionAfterDeath(st, fid, n);
            /* successionAfterDeath 가 pendingDeaths 에 항목을 넣었다 — 나이만 채운다 */
            if (st.pendingDeaths.length) st.pendingDeaths[st.pendingDeaths.length - 1].age = age;
            void heirName;
          } else {
            st.pendingDeaths.push({ name: n, age: age, factionName: f.name, collapsed: false, heir: null, turn: st.turn });
          }
        } else {
          st.pendingDeaths.push({ name: n, age: age, factionName: f ? f.name : '', collapsed: false, heir: null, turn: st.turn });
        }
        /* 알림 — 우리 세력 장수이거나 이름난 장수 */
        if (fid === st.playerFaction) notice(st, '☠ ' + n + '이(가) 병으로 세상을 떠났다. (향년 ' + age + '세' + (wasRuler ? ' · 군주' : '') + ')');
        else if (notableOfficer(n)) notice(st, '☠ 천하의 소식 — ' + (f ? f.name + '군의 ' : '') + n + '이(가) 병사했다. (향년 ' + age + '세)');
        void entryI;
        return;
      }
      if (st.turn >= o.warnTurn && !o.warned) {
        o.warned = true;
        var b2 = SG3.OFF[n] || {};
        var age2 = b2.birth ? (st.year - b2.birth) : 0;
        addLog(st, '🩺 ' + n + '의 건강이 나빠졌다 — 병상에 눕는 기색이다. (향년 ' + age2 + '세)');
        out.warnings.push(n);
        if (o.faction && o.faction === st.playerFaction) {
          notice(st, '🩺 ' + n + '의 건강이 나빠졌다 — 곧 세상을 떠날 기색이다. (향년 ' + age2 + '세)');
        }
      }
    });
    if (st.pendingDeaths.length > 12) st.pendingDeaths = st.pendingDeaths.slice(-12);
    return out;
  }
  function popPendingDeath(st) {
    if (!st || !st.pendingDeaths || !st.pendingDeaths.length) return null;
    return st.pendingDeaths.shift();
  }

  /* ============================================================
     84차 — ③ 외교 확장: 정전(휴전)과 항복 권고
     ============================================================ */
  function truceState(st) { if (!st.truces || typeof st.truces !== 'object') st.truces = {}; return st.truces; }
  function isTruce(st, a, b) {
    if (!st || !st.truces || !a || !b || a === b) return false;
    var u = st.truces[allyKey(a, b)];
    return !!(typeof u === 'number' && u > st.turn);
  }
  function truceLeft(st, a, b) {
    if (!isTruce(st, a, b)) return 0;
    return st.truces[allyKey(a, b)] - st.turn;
  }
  function setTruce(st, a, b, months) {
    truceState(st)[allyKey(a, b)] = st.turn + (months || C.TRUCE_MONTHS);
  }
  function breakTruce(st, a, b) {
    if (st && st.truces) delete st.truces[allyKey(a, b)];
  }
  function truceChance(st, off, fid, months) {
    var f = st.factions[fid];
    if (!f) return 0;
    var myPow = power(st, st.playerFaction), thPow = power(st, fid);
    var ch = 45 + Math.floor((off.charm || 0) / 3) + (off.trait === '설전' ? 20 : 0) +
      Math.round(relOf(st, st.playerFaction, fid) * 0.15) - Math.round(thPow / (myPow + 1) * 12);
    if (months === 6) ch += 15;
    else if (months === 24) ch -= 15;
    ch += diffMods(st).diploBonus;
    return clamp(Math.round(ch), 5, 92);
  }
  /* 항복 권고 조건 — 압도적 국력(4배 이상, 고립·1성은 3배 이상) + 국경 접함 */
  function surrenderNeedRatio(st, fid) {
    var cs = citiesOf(st, fid);
    if (cs.length <= 1) return 3;
    var neighbors = {};
    cs.forEach(function (c) {
      (SG3.city(c.name).adj || []).forEach(function (n) {
        var t = st.cities[n];
        if (t && t.owner) neighbors[t.owner] = 1;
      });
    });
    if (Object.keys(neighbors).length <= 1) return 3;   // 고립 세력
    return C.SURRENDER_RATIO;
  }
  function surrenderEligible(st, fid) {
    var f = st.factions[fid];
    if (!f || !f.alive || fid === st.playerFaction) return { ok: false, msg: '항복을 권할 세력을 골라라.' };
    if (isAlly(st, st.playerFaction, fid)) return { ok: false, msg: '동맹국에는 항복 권고를 하지 않는다.' };
    if (!factionsBorder(st, st.playerFaction, fid)) return { ok: false, msg: '국경을 맞댄 세력이어야 항복 권고를 할 수 있다.' };
    var myPow = power(st, st.playerFaction), thPow = power(st, fid);
    var ratio = surrenderNeedRatio(st, fid);
    if (myPow < thPow * ratio) {
      return { ok: false, msg: '국력이 압도적이어야 한다 — 우리 전력 ' + fmtNum(myPow) + ' vs 상대 ' + fmtNum(thPow) +
        ' (필요 ' + ratio + '배 이상).', myPow: myPow, thPow: thPow, ratio: ratio };
    }
    return { ok: true, myPow: myPow, thPow: thPow, ratio: ratio };
  }
  function surrenderChance(st, off, fid) {
    var el = surrenderEligible(st, fid);
    if (!el.ok) return 0;
    var f = st.factions[fid];
    var ruler = f.ruler ? (SG3.OFF[f.ruler] || {}) : {};
    var over = el.myPow / Math.max(1, el.thPow);
    var ch = 20 + Math.floor((off.charm || 0) / 4) + Math.floor((off.pol || 0) / 6) +
      (off.trait === '설전' ? 20 : 0) + Math.min(35, Math.round((over - el.ratio) * 10)) -
      Math.floor((ruler.charm || 50) / 8);
    ch += diffMods(st).diploBonus;
    return clamp(Math.round(ch), 5, 95);
  }

  /* ============================================================
     84차 — ④ 의리·인연 포로 등용 거부 및 충성 보정
     · 원수(숙적) — 원수 관계인 자가 있는 세력에는 항복하지 않는다
     · 의리 — 의형제·친족·부부·형제·자매로 맺어진 동료가 다른 세력에서 아직 살아 있으면 그 적에게 항복하지 않는다
       (예: 유비가 살아 있는 한 관우·장비는 조조에게 잡혀도 거부)
     ============================================================ */
  var LOYAL_BOND_KINDS = ['의형제', '친족', '부부', '형제', '자매'];
  function hireRefusalFor(st, name, fid) {
    if (!st || !st.officers) return null;
    var o = st.officers[name];
    if (!o) return null;
    fid = fid || st.playerFaction;
    if (!fid || fid === o.faction) return null;
    /* 90차 — 위의 무신(noGuanYuReturn): 이 세계선의 관우는 유비에게 돌아가지 않는다 */
    var scR = SG3.scenario(st.scenario);
    if (scR && scR.noGuanYuReturn && name === '관우') {
      var rft = st.factions[fid];
      if (rft && rft.alive && rft.ruler === '유비') {
        var flagLine = '나는 이미 승상과 더불어 천하를 도모하기로 맹세했다.';
        return { kind: 'flag', bond: null, against: '유비', partner: '유비', line: flagLine,
          label: '가상 시나리오 — 위의 무신',
          why: '이 세계선의 관우는 조조의 위나라 무신으로 남는다',
          msg: name + ' 등용에 실패했다 — 이 세계선의 관우는 유비에게 돌아가지 않는다. “' + flagLine + '”' };
      }
    }
    /* ① 원수 관계 세력 — 그 세력의 군주나 장수 중 원수가 있으면 거부 */
    var rf = st.factions[fid];
    var foe = null, foeName = null;
    if (rf && rf.ruler) {
      var rr = rivalBetween(name, rf.ruler);
      if (rr) { foe = rr; foeName = rf.ruler; }
    }
    if (!foe) {
      Object.keys(st.officers).forEach(function (n) {
        if (foe) return;
        var x = st.officers[n];
        if (!x || x.status !== 'active' || x.faction !== fid) return;
        var rv = rivalBetween(name, n);
        if (rv) { foe = rv; foeName = n; }
      });
    }
    if (foe) {
      var foeLine = foe.line || '';
      return { kind: 'rival', bond: null, against: foeName, line: foeLine,
        label: '원수 — ' + foeName,
        why: '원수 ' + foeName + '이(가) 있는 세력에는 항복하지 않는다',
        msg: name + ' 등용에 실패했다 — 원수 ' + foeName + '의 세력에는 끝내 항복하지 않았다.' + (foeLine ? ' “' + foeLine + '”' : '') };
    }
    /* ② 의리 — 맺어진 동료가 다른 살아 있는 세력에 있으면 거부 */
    var refusal = null;
    bondsOf(name).forEach(function (bd) {
      if (refusal) return;
      if (LOYAL_BOND_KINDS.indexOf(bd.kind) < 0) return;
      /* 96차 — 위의 무신: 이 세계선의 관우는 유비·장비와의 의리(도원결의)를 이유로 다른 세력(특히 조조)의
         등용까지 거절하지 않는다. 유비가 군주인 세력은 위의 flag 거부가 맡는다. 다른 원수 관계는 그대로 둔다. */
      if (scR && scR.noGuanYuReturn && name === '관우' &&
          (bd.members.indexOf('유비') >= 0 || bd.members.indexOf('장비') >= 0)) return;
      bd.members.forEach(function (m) {
        if (refusal || m === name) return;
        var mo = st.officers[m];
        if (!mo || mo.status !== 'active' || !mo.faction) return;
        if (mo.faction === fid) return;
        var mf = st.factions[mo.faction];
        if (!mf || !mf.alive) return;
        var bdLine = bd.line || '';
        refusal = { kind: 'bond', bond: bd, against: m, partner: m, partnerFaction: mo.faction, line: bdLine,
          label: '의리 — ' + bd.n + '(' + m + ' 생존)',
          why: '「' + bd.n + '」' + josa(bd.n, '으로', '로') + ' 맺어진 ' + m + '이(가) 살아 있는 한 항복하지 않는다',
          msg: name + ' 등용에 실패했다 — 「' + bd.n + '」의 의리를 지켜 ' + m + josa(m, '을', '를') + ' 배신하지 않았다.' + (bdLine ? ' “' + bdLine + '”' : '') };
      });
    });
    return refusal;
  }
  /* 등용 성공 시 충성 보정 — 같은 휘하에 인연 동료가 있으면 +10, 원수가 있으면 -15 */
  function bondJoinLoyalty(st, name, fid) {
    var bonus = 0, why = null;
    bondsOf(name).forEach(function (bd) {
      bd.members.forEach(function (m) {
        if (m === name) return;
        var mo = st.officers[m];
        if (mo && mo.status === 'active' && mo.faction === fid) { bonus = 10; why = bd.n + '(' + m + ')'; }
      });
    });
    return { bonus: bonus, why: why };
  }
  function rivalJoinPenalty(st, name, fid) {
    var pen = 0, who = null;
    Object.keys(st.officers).forEach(function (n) {
      var x = st.officers[n];
      if (!x || x.status !== 'active' || x.faction !== fid) return;
      if (rivalBetween(name, n)) { pen = 15; who = n; }
    });
    return { penalty: pen, who: who };
  }
  /* 매달 충성 변동 — 같은 휘하에 인연 동료가 있으면 +1(최대 95), 원수가 있으면 -2 */
  function bondLoyaltyDelta(st, o) {
    if (!o || o.status !== 'active' || !o.faction) return 0;
    var fid = o.faction, partner = false, rival = false;
    bondsOf(o.name).forEach(function (bd) {
      bd.members.forEach(function (m) {
        if (m === o.name) return;
        var mo = st.officers[m];
        if (mo && mo.status === 'active' && mo.faction === fid) partner = true;
      });
    });
    Object.keys(st.officers).forEach(function (n) {
      if (rival) return;
      var x = st.officers[n];
      if (x && x.name !== o.name && x.status === 'active' && x.faction === fid && rivalBetween(o.name, n)) rival = true;
    });
    var d = 0;
    if (partner && (o.loyalty || 0) < 95) d += 1;
    if (rival) d -= 2;
    return d;
  }

  /* ============================================================
     84차 — ⑥ 내부 반란: 충성이 낮은 태수의 독립·배반
     · 본거지(치소)가 아닌 성의 태수 충성이 45 이하이면 달마다 확률적으로
       ① 독립해 새 세력을 세우거나 ② 인접한 적 세력에 성을 바치고 배반한다.
     · 플레이어 성은 충성 55 이하부터 '불온한 기운' 경고를 보여 주고 포상으로 달랠 수 있다.
     ============================================================ */
  function governorOf(st, cityName) {
    var c = st.cities ? st.cities[cityName] : null;
    if (!c || !c.owner || !c.gov) return null;
    var f = st.factions[c.owner];
    if (!f || !f.alive) return null;
    if (c.gov === f.ruler) return null;               // 군주는 태수 반란 대상이 아니다
    var o = st.officers[c.gov];
    if (!o || o.status !== 'active' || o.faction !== c.owner) return null;
    return o;
  }
  function govRebelChance(st, cityName) {
    var c = st.cities[cityName];
    var o = governorOf(st, cityName);
    if (!c || !o) return 0;
    var f = st.factions[c.owner];
    if (!f) return 0;
    if (citiesOf(st, c.owner).length <= 1) return 0;   // 마지막 한 성은 본거지
    if (c.name === f.capital) return 0;                // 본거지(치소) 제외
    var loy = o.loyalty || 0;
    if (loy > GOV_REBEL_LOYAL) return 0;
    var ch = GOV_REBEL_BASE + Math.round((GOV_REBEL_LOYAL - loy) * 1.6);
    if (c.order <= 30) ch += 5;
    return clamp(Math.round(ch), 5, 85);
  }
  function governorRiskCities(st, fid) {
    fid = fid || st.playerFaction;
    var out = [];
    citiesOf(st, fid).forEach(function (c) {
      var o = governorOf(st, c.name);
      if (!o) return;
      var f = st.factions[fid];
      if (citiesOf(st, fid).length <= 1 || c.name === (f && f.capital)) return;
      var loy = o.loyalty || 0;
      if (loy > GOV_WARN_LOYAL) return;
      out.push({ city: c.name, gov: o.name, loyalty: loy, danger: loy <= GOV_REBEL_LOYAL, chance: govRebelChance(st, c.name) });
    });
    return out;
  }
  function uniqueFactionId(st, base) {
    var id = base, i = 2;
    while (st.factions[id]) { id = base + i; i++; }
    return id;
  }
  function unusedFactionColor(st) {
    var pal = ['#7a3f8a', '#2f7a5a', '#8a6a2f', '#2f5a8a', '#8a2f5a', '#5a7a2f', '#4a4a8a', '#8a4a2f', '#2f8a7a', '#6a4a8a'];
    var used = {};
    Object.keys(st.factions).forEach(function (k) { if (st.factions[k]) used[st.factions[k].color] = 1; });
    for (var i = 0; i < pal.length; i++) if (!used[pal[i]]) return pal[i];
    return pal[Object.keys(st.factions).length % pal.length];
  }
  function govRebelCity(st, cityName) {
    var c = st.cities[cityName];
    var o = governorOf(st, cityName);
    if (!c || !o) return null;
    var oldFid = c.owner;
    var oldF = st.factions[oldFid];
    var gName = o.name;
    var loy = o.loyalty || 0;
    /* 배반 — 국경을 맞댄 적대 세력(동맹·정전 제외)의 성에 바친다 */
    var bestE = null, bestPow = -1;
    (SG3.city(c.name).adj || []).forEach(function (n) {
      var t = st.cities[n];
      if (!t || !t.owner || t.owner === oldFid) return;
      if (isAlly(st, oldFid, t.owner) || isTruce(st, oldFid, t.owner)) return;
      var f2 = st.factions[t.owner];
      if (!f2 || !f2.alive) return;
      var pw = power(st, t.owner);
      if (pw > bestPow) { bestPow = pw; bestE = t.owner; }
    });
    var ev = { city: cityName, governor: gName, fromFid: oldFid, fromName: oldF ? oldF.name : '', turn: st.turn };
    if (bestE && roll(GOV_DEFECT_PCT)) {
      var ef = st.factions[bestE];
      c.owner = bestE;
      c.gov = ef.ruler || gName;
      c.advisor = null;
      c.order = clamp((c.order || 0) - 6, 0, 100);
      dropDelegations(st, c.name);
      o.faction = bestE;
      o.loyalty = 60;
      o.acted = true;
      /* 성 안의 다른 장수 — 충성이 높으면 옛 세력으로 물러난다 */
      var stayF = {};
      (c.officers || []).slice().forEach(function (n) {
        var x = st.officers[n];
        if (!x || x.status !== 'active' || x.faction !== oldFid || n === gName) return;
        if ((x.loyalty || 0) >= 60 || (oldF && oldF.ruler === n)) {
          /* 87차 — 옛 세력의 군주는 충성과 무관하게 옛 땅으로 피신한다(군주가 다른 세력 장수가 되는 것 방지) */
          var dest = citiesOf(st, oldFid).filter(function (cc) { return cc.name !== cityName; })
            .sort(function (a, b) { return b.troops - a.troops; })[0];
          if (dest) {
            var tr = Math.max(0, Math.round(x.troops || 0));
            c.troops = Math.max(0, c.troops - tr);
            c.officers = c.officers.filter(function (z) { return z !== n; });
            x.city = dest.name;
            dest.troops = Math.max(0, Math.round(dest.troops || 0)) + tr;   /* 87차 — 데려간 병력을 옮긴 성 병력에도 더한다(병력 합계 정합) */
            if (dest.officers.indexOf(n) < 0) dest.officers.push(n);
          }
        } else {
          x.faction = bestE;
          stayF[n] = 1;
        }
      });
      autoGovernors(st);
      addLog(st, '🏳 배반 — ' + cityName + '의 태수 ' + gName + '이(가) 성을 들고 ' + ef.name + '군에 투항했다!');
      notifyHumanFactions(st, oldFid, 'battle', '🏳 ' + cityName + ' 태수 ' + gName + '이(가) ' + ef.name + '군에 성을 바치다', 4);
      notice(st, '🏳 ' + cityName + '의 태수 ' + gName + '이(가) ' + ef.name + '군에 성을 바치고 배반했다!');
      ev.type = 'defect'; ev.toFid = bestE; ev.toName = ef.name;
      if (ef.ruler && st.officers[ef.ruler]) {
        chronAdd(st, bestE, 'capture', cityName + ' — 태수 ' + gName + '의 배반으로 ' + ef.name + '군에 들어오다', 4);
      }
      checkFactionAlive(st, oldFid);
    } else {
      /* 독립 — 새 세력 ○○군 */
      var nfid = uniqueFactionId(st, 'rebel_' + lifeHash(gName + cityName));
      st.factions[nfid] = {
        id: nfid, name: gName + '군', color: unusedFactionColor(st), ruler: gName,
        alive: true, ai: !isHumanFaction(st, oldFid), capital: cityName,
        trust: 40, taxRate: TAX_DEFAULT, title: 0, strategist: null, generals: []
      };
      c.owner = nfid;
      c.gov = gName;
      c.advisor = null;
      c.order = clamp((c.order || 0) - 4, 0, 100);
      dropDelegations(st, c.name);
      o.faction = nfid;
      o.loyalty = 100;
      o.acted = true;
      /* 성 안의 다른 장수 — 충성이 높으면 옛 세력의 다른 성으로 물러난다 */
      (c.officers || []).slice().forEach(function (n) {
        var x = st.officers[n];
        if (!x || x.status !== 'active' || x.faction !== oldFid || n === gName) return;
        if ((x.loyalty || 0) >= 60 || (oldF && oldF.ruler === n)) {
          /* 87차 — 옛 세력의 군주는 충성과 무관하게 옛 땅으로 피신한다 */
          var dest2 = citiesOf(st, oldFid).filter(function (cc) { return cc.name !== cityName; })
            .sort(function (a, b) { return b.troops - a.troops; })[0];
          if (dest2) {
            var tr2 = Math.max(0, Math.round(x.troops || 0));
            c.troops = Math.max(0, c.troops - tr2);
            c.officers = c.officers.filter(function (z) { return z !== n; });
            x.city = dest2.name;
            dest2.troops = Math.max(0, Math.round(dest2.troops || 0)) + tr2;   /* 87차 — 데려간 병력을 옮긴 성 병력에도 더한다 */
            if (dest2.officers.indexOf(n) < 0) dest2.officers.push(n);
          }
        } else {
          x.faction = nfid;
          x.loyalty = Math.max(x.loyalty || 0, 70);
        }
      });
      autoAssignCity(st, c, 0.8);
      addLog(st, '🚩 반란 — ' + cityName + '의 태수 ' + gName + '이(가) 독립하여 ' + gName + '군을 세웠다! (성 1개)' );
      notifyHumanFactions(st, oldFid, 'battle', '🚩 ' + cityName + ' 태수 ' + gName + '이(가) 독립하여 ' + gName + '군을 세우다', 4);
      notice(st, '🚩 반란! ' + cityName + '의 태수 ' + gName + '이(가) 독립하여 ' + gName + '군을 세웠다!');
      ev.type = 'rebel'; ev.toFid = nfid; ev.toName = gName + '군';
      chronAdd(st, nfid, 'start', gName + '이(가) ' + cityName + '에서 독립하여 ' + gName + '군을 세우다', 6);
      checkFactionAlive(st, oldFid);
    }
    ev.loyalty = loy;
    ev.troops = Math.round(c.troops || 0);
    return ev;
  }
  function notifyHumanFactions(st, fid, kind, text, imp) {
    humanFactions(st).forEach(function (hf) {
      if (st.factions[hf] && st.factions[hf].alive) chronAdd(st, hf, kind, text, imp);
    });
  }
  function rollGovernorRebellions(st) {
    var out = [];
    if (!st || !st.cities) return out;
    var names = Object.keys(st.cities);
    for (var i = 0; i < names.length; i++) {
      var cn = names[i];
      var c = st.cities[cn];
      if (!c || !c.owner || !st.factions[c.owner] || !st.factions[c.owner].alive) continue;
      var ch = govRebelChance(st, cn);
      if (ch <= 0) continue;
      if (!roll(ch)) continue;
      var ev = govRebelCity(st, cn);
      if (ev) {
        out.push(ev);
        st.pendingRebellions.push(ev);
      }
    }
    if (st.pendingRebellions.length > 6) st.pendingRebellions = st.pendingRebellions.slice(-6);
    return out;
  }
  function popPendingRebellion(st) {
    if (!st || !st.pendingRebellions || !st.pendingRebellions.length) return null;
    return st.pendingRebellions.shift();
  }
  /* 플레이어 성의 '불온한 기운' 경고 — 충성 55 이하 태수가 있으면 달마다 한 번 알린다 */
  function govWarnTick(st) {
    var out = governorRiskCities(st, st.playerFaction);
    out.forEach(function (w) {
      var c = st.cities[w.city];
      if (!c) return;
      if (w.danger && !c.govWarned) {
        c.govWarned = true;
        notice(st, '⚠ 불온한 기운 — ' + w.city + ' 태수 ' + w.gov + '의 충성이 ' + w.loyalty + '. 방치하면 독립·배반한다! (인사 → 포상으로 달래라)');
      } else if (!w.danger && c.govWarned === 2) {
        c.govWarned = 2;
      }
    });
    Object.keys(st.cities).forEach(function (cn) {
      var c = st.cities[cn];
      if (!c || c.owner !== st.playerFaction) return;
      var o = governorOf(st, cn);
      var loy = o ? (o.loyalty || 0) : 100;
      if (loy > GOV_WARN_LOYAL) c.govWarned = 0;
    });
    return out;
  }

  function completeMonth(st) {
    st.phase = 'player';
    st.month++;
    st.turn++;
    if (st.month > 12) { st.month = 1; st.year++; }
    // 장수 초기화
    Object.keys(st.officers).forEach(function (on) { st.officers[on].acted = false; });
    syncOfficerCities(st);      // 성 장수 명단과 장수.city 를 맞춘다
    autoGovernors(st);          // 달이 바뀌며 태수가 빈 성을 채운다
    checkTitles(st);            // 68차 — 조건을 넘은 세력의 작위 승격 (알림·버프)
    st.commandLeft = commandPoints(st);
    /* 밀정 시야·공동 공격 약속 — 기한이 지난 것은 지운다 */
    Object.keys(st.spies || {}).forEach(function (cn) {
      if (!st.spies[cn] || st.spies[cn] <= st.turn) delete st.spies[cn];
    });
    /* 99차 — 패스 앤 플레이: 사람별 밀정 시야도 기한이 지난 것을 지운다 */
    if (st.hotseatSpies && typeof st.hotseatSpies === 'object') {
      Object.keys(st.hotseatSpies).forEach(function (fid) {
        var hm = st.hotseatSpies[fid];
        if (!hm || typeof hm !== 'object') return;
        Object.keys(hm).forEach(function (cn) {
          if (!hm[cn] || hm[cn] <= st.turn) delete hm[cn];
        });
      });
    }
    tickAmbushes(st);          /* 76차 — 기한이 지나거나 성 주인이 바뀐 내응 첩자 복귀 */
    Object.keys(st.factions || {}).forEach(function (fid) {
      var f = st.factions[fid];
      if (f && f.jointTarget && f.jointTarget.until <= st.turn) f.jointTarget = null;
    });
    /* 53차 — 이간전으로 붙은 불이 꺼진 세력쌍을 정리한다 */
    Object.keys(st.instigated || {}).forEach(function (k) {
      if (!st.instigated[k] || st.instigated[k] <= st.turn) delete st.instigated[k];
    });
    /* 84차 — 기한이 지난 정전(🕊) 정리 */
    Object.keys(st.truces || {}).forEach(function (k) {
      if (!st.truces[k] || st.truces[k] <= st.turn) delete st.truces[k];
    });
    if (hotseatOn(st)) hotseatFirstPlayer(st);
    if (st.factions[st.playerFaction] && st.factions[st.playerFaction].alive) {
      addLog(st, '── ' + st.year + '년 ' + st.month + '월 ──');
    }
    /* 태수 위임 — 성의 금·군량으로 알아서 일한다 (플레이어 명령력은 쓰지 않는다) */
    runDelegations(st);
    /* 53차 — 부상병 회복: 매달 정산 때 성에 주둔한 부상병 일부가 실제 병력(예비병력)으로 돌아온다 */
    healWounded(st);
    // 새해 — 세월이 흘러 어른이 된 인재가 연고 성의 재야에 나타난다
    if (st.month === 1) autoDebut(st);
    /* 84차 — 수명(자연사): 건강 악화 예고와 사망·군주 승계 */
    try { lifeTick(st); } catch (eLife) { /* 수명 처리 오류가 달 넘김을 막지 않는다 */ }
    /* 84차 — 충성이 낮은 태수의 독립·배반, 플레이어 성 불온한 기운 경고 */
    try { rollGovernorRebellions(st); } catch (eReb) { /* 반란 처리 오류가 달 넘김을 막지 않는다 */ }
    try { govWarnTick(st); } catch (eWarn) { /* 무시 */ }
    // 역사 이벤트 (연환계·삼고초려) — 조건이 맞으면 대기 목록에 쌓인다
    tickHistoryEvents(st);
  }

  function monthEnd(st) {
    /* 수입 — 1월에 금(상업 기반), 7월에 쌀(농지 기반)을 거두고 매달 소액의 금이 들어온다.
       세율이 높을수록 수입이 비례해 늘고, 민충이 나쁜 성은 덜 걷힌다.
       92차 — 수확은 실제 돈·쌀이 들어오는 달(다음 달 진입 시점) 기준으로 정산한다:
         12월 말 정산 → 1월 진입 금 수확 · 6월 말 정산 → 7월 진입 쌀 수확.
         (종전에는 st.month 기준이라 2월·10월에 들어왔고, 수확 안내도 없었다) */
    var hM = st.month === 12 ? 1 : st.month + 1;               /* 이번 정산이 들어가는 달 = 다음 달 */
    var hYear = st.month === 12 ? st.year + 1 : st.year;
    var harvestKind = hM === HARVEST_GOLD_MONTH ? 'gold' : (hM === HARVEST_FOOD_MONTH ? 'food' : null);
    st.harvestNotice = null;
    Object.keys(st.factions).forEach(function (fid) {
      var f = st.factions[fid];
      if (!f.alive) return;
      var cs = citiesOf(st, fid);
      var gold = 0, food = 0, rateSum = 0, hRows = [];
      /* 68차 — 작위·헌제 조정 보너스(세입 +tax%) */
      var bf = factionBuff(st, fid);
      var taxK = 1 + (bf.tax || 0);
      cs.forEach(function (c) {
        var rate = taxRateOf(st, c.name);
        var tf = taxFactor(rate);
        var o = c.order / 100;
        var pf = popFactor(cityPop(c));                            // 인구가 많은 성은 세수가 많다
        rateSum += rate;
        gold += c.comm * o / 16 * tf * pf;                         // 매달 기본 금수입
        var hRaw = 0;
        if (hM === HARVEST_GOLD_MONTH) { hRaw = c.comm * o * HARVEST_GOLD_K * tf * pf; gold += hRaw; }   // 1월 진입 — 금 수확
        if (hM === HARVEST_FOOD_MONTH) { hRaw = c.land * o * HARVEST_FOOD_K * tf * pf; food += hRaw; }    // 7월 진입 — 쌀 수확
        hRows.push({ city: c.name, raw: hRaw, rate: rate, order: Math.round(c.order),
          stat: Math.round(hM === HARVEST_GOLD_MONTH ? c.comm : c.land) });
        food -= c.troops * (C.FOOD_PER_MONTH / 1000);              // 92차 — 병력 1,000명당 한 달 C.FOOD_PER_MONTH(100)석 (종전 troops/5.5)
      });
      gold = Math.round(gold * taxK); food = Math.round(food * taxK);
      /* 68차 — 헌제 옹립 세력의 매달 외교 보너스(호감도 +diplo)
         setRel 이 신의(trust)도 함께 바꾸므로, 이번 달 값을 먼저 읽어 두고 더한다 */
      if (bf.diplo > 0) {
        var dipTargets = [];
        aliveFactions(st).forEach(function (of) {
          if (of.id === fid) return;
          dipTargets.push({ id: of.id, before: relOf(st, fid, of.id) });
        });
        dipTargets.forEach(function (t) { setRel(st, fid, t.id, t.before + bf.diplo); });
      }
      // 각 성에 분배
      if (cs.length) {
        var share = Math.floor(gold / cs.length);
        cs.forEach(function (c, i) { c.gold += share + (i === 0 ? gold - share * cs.length : 0); });
        var fshare = Math.floor(food / cs.length);
        cs.forEach(function (c) {
          c.food = Math.max(0, c.food + fshare);
        });
      }
      var avgRate = Math.round(rateSum / Math.max(1, cs.length));
      /* 92차 — 수확분 자체의 금액 (기본 세수·군량 소비와 별도). 성별 금액 합계 = 총액 이 되게 최대잉여법으로 나눈다 */
      var hTotRaw = 0;
      hRows.forEach(function (r) { hTotRaw += r.raw * taxK; });
      var hTot = Math.round(hTotRaw);
      if (fid === st.playerFaction && harvestKind && cs.length) {
        var ties = hRows.map(function (r) { var ex = r.raw * taxK; var fl = Math.floor(ex); return { r: r, amt: fl, rem: ex - fl }; });
        var usedH = 0; ties.forEach(function (t) { usedH += t.amt; });
        var leftH = hTot - usedH;
        ties.slice().sort(function (a, b) { return b.rem - a.rem; }).forEach(function (t, idx) { if (idx < leftH) t.amt += 1; });
        st.harvestNotice = { kind: harvestKind, year: hYear, month: hM, total: hTot, avgRate: avgRate,
          byCity: ties.map(function (t) { return { city: t.r.city, amount: t.amt, rate: t.r.rate, order: t.r.order, stat: t.r.stat }; }) };
      }
      if (harvestKind === 'gold') addLog(st, '💰 ' + f.name + ' — 금 수확 ' + hTot + '금 · 쌀 수확은 7월 (평균 세율 ' + avgRate + '%)');
      else if (harvestKind === 'food') addLog(st, '🌾 ' + f.name + ' — 쌀 수확 ' + hTot + '석 (평균 세율 ' + avgRate + '%)');
    });

    // 민심·세율·재해·민란
    Object.keys(st.cities).forEach(function (cn) {
      var c = st.cities[cn];
      if (c.owner === null) return;
      driftPrice(c);              // 상인 시세 변동
      var topRate = taxRateOf(st, cn);
      if (typeof c.recentDraft !== 'number' || c.recentDraft < 0) c.recentDraft = 0;
      if (typeof c.recentDisaster !== 'number' || c.recentDisaster < 0) c.recentDisaster = 0;
      if (typeof c.revoltLock !== 'number' || c.revoltLock < 0) c.revoltLock = 0;
      if (c.recentDraft > 0) c.recentDraft--;
      if (c.recentDisaster > 0) c.recentDisaster--;
      if (c.revoltLock > 0) c.revoltLock--;
      // 민심 자연 변동
      if (c.order > 70) c.order = clamp(c.order - ri(0, 2), 0, 100);
      if (c.order < 40) c.order = clamp(c.order + ri(0, 1), 0, 100);
      // 세율에 따른 민충 변동 (낮으면 오르고, 높으면 떨어진다)
      var td = taxOrderRoll(topRate);
      if (td !== 0) c.order = clamp(c.order + td, 0, 100);
      // 68차 — 작위·헌제 조정 보너스 (매달 민충 +order)
      if (c.owner) {
        var obf = factionBuff(st, c.owner);
        if (obf.order > 0) c.order = clamp(c.order + obf.order, 0, 100);
      }
      // 재해 — 홍수(7~8월)·병충해(6~8월)·가뭄(4~5월)
      ['flood', 'pest', 'drought'].forEach(function (kind) {
        if (!disasterMonths(st, kind)) return;
        var d = runDisaster(st, cn, kind);
        if (!d) return;
        addLog(st, d.msg);
        if (c.owner === st.playerFaction) notice(st, d.msg);
      });
      // 병량 부족 → 병력 이탈
      if (c.food <= 0) {
        var desert = Math.floor(c.troops * 0.06);
        c.troops = Math.max(0, c.troops - desert);
        normalizeCity(st, c);
        c.order = clamp(c.order - 4, 0, 100);
        if (desert > 0) addLog(st, '⚠ ' + c.name + ' 병량 부족 — 병사 ' + desert + '명이 탈영했다.');
      }
      // 인구 자연 증감 — 민충이 높고 평화로우면 조금씩 늘고, 재해·민란 뒤에는 줄어든다
      growPop(c, popGrowBonus(st, c));
    });

    // 주민반란 판정 — 민충 30 이하면 위험, 고세율·최근 징병·재해가 겹치면 급상승
    rollRevolts(st);

    // 충성 변동
    Object.keys(st.officers).forEach(function (on) {
      var o = st.officers[on];
      if (o.status !== 'active') return;
      var c = st.cities[o.city];
      if (!c || c.owner !== o.faction) return;
      var r = rulerOf(st, o.faction);
      var chang = 0;
      if (c.order < 45) chang -= 1;
      if (r && r.charm > 80) chang += (o.loyalty < 95 ? 1 : 0);
      /* 84차 — 인연 동료가 같은 휘하에 있으면 충성 +1(최대 95), 원수가 함께 있으면 -2 */
      var bdl = bondLoyaltyDelta(st, o);
      if (bdl) chang += bdl;
      if (o.loyalty < 100 && chang !== 0) o.loyalty = clamp(o.loyalty + chang, 0, 100);
      // 충성이 바닥나면 재야로
      if (o.loyalty <= 12 && st.factions[o.faction].ruler !== on) {
        var scG = SG3.scenario(st.scenario);
        if (scG && scG.noGuanYuReturn && on === '관우') {
          /* 90차 — 위의 무신: 관우는 끝까지 위에 남는다 */
        } else if (roll(20)) {
          o.faction = null; o.status = 'free'; o.loyalty = 40; o.found = true; o.troops = 0;
          addLog(st, '✕ ' + on + '이(가) 등을 돌려 떠났다.');
        }
      }
    });
  }

  /* ---------- AI ---------- */
  function aiPhase(st) {
    /* 77차 — 멀티플레이에서는 사람이 맡은 세력 전부를 AI 차례에서 뺀다 */
    var order = aliveFactions(st).filter(function (f) { return !isHumanFaction(st, f.id); });
    order.forEach(function (f) {
      if (!f.alive) return;
      try { aiFaction(st, f); } catch (e) { /* AI 오류는 게임을 멈추지 않는다 */ }
    });
    /* 83차 — 후반 고착 해소: 압도적 세력 앞의 약소 AI 세력이 항복 권고를 받아들여 흡수된다 */
    try { aiAbsorbWeak(st); } catch (e2) { /* 흡수 오류도 게임을 멈추지 않는다 */ }
  }

  /* 83차 — 공격 부대의 실제 병력 합계 (출진 장수 병력 합 · 없으면 성 병력의 92%)
     방어전 경보에서 '적 병력'은 출발 성 전체 병력이 아니라 이 출진 부대 병력이어야 한다. */
  function attackForceTroops(st, fromName, officerNames) {
    var from = st && st.cities ? st.cities[fromName] : null;
    if (!from) return 0;
    var names = (officerNames || []).slice(0, 5);
    var sum = 0, cnt = 0;
    names.forEach(function (n) {
      if (!officerObj(st, n)) return;
      cnt++;
      var t = troopsOf(st, n) || 0;
      if (t > 0) sum += t;
    });
    if (sum <= 0) sum = Math.max(600, Math.floor((from.troops || 0) * 0.92));
    return Math.round(sum);
  }

  /* ---------- 87차 — AI 후방 병력 집결 (교착 완화) ----------
     전선(적과 맞댄 성)의 병력이 상한에 닿을 때까지, 맞물린 후방 성의 여유 병력을 옮긴다.
     후방 성은 상한의 45%를 남겨 둔다(공격 때 증원으로 다시 쓰이게). 장수 병력 배분도 맞춘다. */
  function aiBorderEnemy(st, fid, name) {
    var meta = SG3.city(name);
    if (!meta) return false;
    var adj = meta.adj || [];
    for (var i = 0; i < adj.length; i++) {
      var t = st.cities[adj[i]];
      if (!t || !t.owner || t.owner === fid) continue;
      if (isAlly(st, fid, t.owner) || isTruce(st, fid, t.owner)) continue;
      return true;
    }
    return false;
  }
  function aiConcentrate(st, f) {
    var cs = citiesOf(st, f.id);
    if (cs.length < 2) return 0;
    var moved = 0;
    cs.forEach(function (front) {
      if (!front.owner || front.owner !== f.id) return;
      if (!aiBorderEnemy(st, f.id, front.name)) return;
      var cap = maxTroops(front);
      if (front.troops >= cap) return;
      var meta = SG3.city(front.name);
      var adj = (meta && meta.adj) || [];
      for (var i = 0; i < adj.length; i++) {
        if (front.troops >= cap) break;
        var back = st.cities[adj[i]];
        if (!back || back.owner !== f.id) continue;
        if (aiBorderEnemy(st, f.id, back.name)) continue;      // 다른 전선 성은 비우지 않는다
        var keep = Math.max(1200, Math.round(maxTroops(back) * 0.45));
        var give = Math.floor(back.troops) - keep;
        if (give <= 0) continue;
        var amt = Math.min(give, Math.floor(cap - front.troops));
        if (amt <= 0) continue;
        var beforeTot = Math.floor(back.troops);
        back.troops = Math.max(0, beforeTot - amt);
        front.troops = Math.floor(front.troops) + amt;
        var k = back.troops / Math.max(1, beforeTot);
        back.officers.forEach(function (on) {
          var oo = st.officers[on];
          if (oo && oo.status === 'active' && oo.faction === f.id) oo.troops = Math.floor((oo.troops || 0) * k);
        });
        autoAssignCity(st, front, 0.85);
        normalizeCity(st, back);
        moved += amt;
      }
    });
    return moved;
  }
  /* 공격 성 옆 아군 성이 보탤 수 있는 여유 병력 (상한의 35%는 남긴다) */
  function aiSupportOf(st, f, cityName) {
    var c = st.cities[cityName];
    if (!c) return [];
    var meta = SG3.city(cityName);
    var out = [];
    ((meta && meta.adj) || []).forEach(function (n) {
      var b = st.cities[n];
      if (!b || b.owner !== f.id || n === cityName) return;
      var keep = Math.max(800, Math.round(maxTroops(b) * 0.35));
      var spare = Math.floor(b.troops) - keep;
      if (spare > 0) out.push({ city: n, amount: spare });
    });
    return out;
  }
  /* 실제 공격 직전 — 옆 성의 여유 병력을 공격 성으로 옮겨 싣는다 (출진 성 상한의 1.6배까지) */
  function aiCallSupport(st, f, atk) {
    if (!atk || !atk.from || !st.cities[atk.from]) return 0;
    var from = st.cities[atk.from];
    if (from.owner !== f.id) return 0;
    var target = Math.round(maxTroops(from) * 1.6);
    var need = target - Math.floor(from.troops);
    if (need <= 0) return 0;
    var list = aiSupportOf(st, f, atk.from);
    var moved = 0;
    for (var i = 0; i < list.length && need > 0; i++) {
      var b = st.cities[list[i].city];
      if (!b || b.owner !== f.id) continue;
      var amt = Math.min(list[i].amount, Math.floor(b.troops) - Math.max(800, Math.round(maxTroops(b) * 0.35)), need);
      if (amt <= 0) continue;
      var beforeTot = Math.floor(b.troops);
      b.troops = Math.max(0, beforeTot - amt);
      from.troops = Math.floor(from.troops) + amt;
      var k = b.troops / Math.max(1, beforeTot);
      b.officers.forEach(function (on) {
        var oo = st.officers[on];
        if (oo && oo.status === 'active' && oo.faction === f.id) oo.troops = Math.floor((oo.troops || 0) * k);
      });
      normalizeCity(st, b);
      need -= amt; moved += amt;
    }
    if (moved > 0) autoAssignCity(st, from, 0.9);
    atk.support = moved;
    return moved;
  }
  /* ---------- 87차 — 빈 성에 장수 보내기 ----------
     점령·전사로 장수가 하나도 없는 성은 징병·내정·출진이 전부 막혀 교착의 원인이 된다.
     장수가 둘 이상 있는 성에서 한 명(군주·태수 제외)을 옮겨 빈 성을 살린다. */
  function aiFillVacant(st, f) {
    var cs = citiesOf(st, f.id);
    if (cs.length < 2) return 0;
    var vacant = [], donors = [];
    cs.forEach(function (c) {
      var act = officersOf(st, c.name).filter(function (o) { return o.faction === f.id; });
      if (!act.length) vacant.push(c);
      else if (act.length >= 2) donors.push({ c: c, act: act });
    });
    if (!vacant.length || !donors.length) return 0;
    var moved = 0;
    vacant.forEach(function (v) {
      if (officersOf(st, v.name).some(function (o) { return o.faction === f.id; })) return;
      var d = null;
      for (var i = 0; i < donors.length; i++) {
        if (officersOf(st, donors[i].c.name).filter(function (o) { return o.faction === f.id; }).length >= 2) { d = donors[i]; break; }
      }
      if (!d) return;
      var cands = officersOf(st, d.c.name).filter(function (o) { return o.faction === f.id && o.name !== f.ruler && o.name !== d.c.gov; });
      if (!cands.length) cands = officersOf(st, d.c.name).filter(function (o) { return o.faction === f.id && o.name !== f.ruler; });
      if (!cands.length) return;
      cands.sort(function (a, b) { return (b.troops || 0) - (a.troops || 0); });
      var pick = cands[0].name;
      var oo = st.officers[pick];
      if (!oo) return;
      oo.city = v.name; oo.troops = 0;
      d.c.officers = (d.c.officers || []).filter(function (x) { return x !== pick; });
      if (!v.officers) v.officers = [];
      if (v.officers.indexOf(pick) < 0) v.officers.push(pick);
      normalizeCity(st, d.c);
      autoAssignCity(st, v, 0.8);
      autoGovCity(st, v); autoGovCity(st, d.c);
      moved++;
    });
    return moved;
  }
  function aiFaction(st, f) {
    var cs = citiesOf(st, f.id);
    if (!cs.length) return;
    var ruler = rulerOf(st, f.id);
    var dm = diffMods(st);

    // 0) 세율 조정 — 민심이 무너지면 낮추고, 금이 마르면 올린다
    if (typeof f.taxRate !== 'number') f.taxRate = TAX_DEFAULT;
    if (cs.length && roll(30)) {
      var avgOrder = 0, goldSum = 0;
      cs.forEach(function (c) { avgOrder += c.order; goldSum += c.gold; });
      avgOrder = avgOrder / cs.length;
      var want = f.taxRate;
      if (avgOrder < 40) want = f.taxRate > 50 ? 50 : (avgOrder < 25 ? 30 : 50);
      else if (goldSum < 250 * cs.length && avgOrder > 62 && f.taxRate < 75) want = 75;
      if (want !== f.taxRate) f.taxRate = want;
    }

    /* 83차 — 월 행동 횟수 = 성 수에 비례 (성 4개당 +1 · 최대 5)
       대세력은 내정·징병·공세를 여러 방면에서 동시에 펼칠 수 있다. */
    var actions = aiActionCount(cs.length);

    // 1) 내정: 개발도가 낮은 성부터 차례로 (행동 횟수의 절반 남짓) — 장수 없는 성은 건너뛴다
    aiFillVacant(st, f);
    var devPool = cs.filter(function (c) { return officersOf(st, c.name).length > 0; });
    var devN = Math.min(devPool.length, Math.max(1, Math.ceil(actions / 2)));
    var devOrder = devPool.slice().sort(function (a, b) {
      /* 87차 — 민심이 낮은 성을 먼저 순찰(쌀 수확·징병이 민심에 걸려 있다) */
      var oa = (a.order < 50) ? a.order : 999, ob = (b.order < 50) ? b.order : 999;
      if (oa !== ob) return oa - ob;
      return (a.land + a.comm) - (b.land + b.comm);
    });
    for (var di = 0; di < devN; di++) {
      var dev = devOrder[di];
      var offs = officersOf(st, dev.name).map(function (o) { return officerObj(st, o.name); }).filter(Boolean);
      if (!offs.length) continue;
      var best = offs.slice().sort(function (a, b) { return (b.pol + b.charm) - (a.pol + a.charm); })[0];
      var act = (dev.land < dev.comm) ? 'devLand' : 'devComm';
      if (dev.order < 50) act = 'patrol';
      develop(st, dev, best, act);
    }
    // 2) 징병/훈련 — 87차: 병력이 모자란 성부터 채운다 (전에는 금 많은 성만 골라 다른 성이 비어 교착됐다)
    var rcPool = cs.filter(function (c) { return officersOf(st, c.name).length > 0; });
    var rcOrder = rcPool.slice().sort(function (a, b) {
      var da = Math.max(0, maxTroops(a) * diffMods(st).aiFill - a.troops);
      var db = Math.max(0, maxTroops(b) * diffMods(st).aiFill - b.troops);
      return db - da || b.gold - a.gold;
    });
    for (var ai2 = 0; ai2 < actions && rcOrder.length; ai2++) {
      var rc = rcOrder[ai2 % rcOrder.length];
      var rcOffs = officersOf(st, rc.name).map(function (o) { return officerObj(st, o.name); }).filter(Boolean);
      if (!rcOffs.length) continue;
      var bo = rcOffs.slice().sort(function (a, b) { return (b.pol + b.charm) - (a.pol + a.charm); })[0];
      if (rc.troops < maxTroops(rc) * diffMods(st).aiFill && rc.gold > 250 && rc.food > 4000) recruitAI(st, rc, bo);
      else if (rc.train < 75 && rc.gold > 120) trainAI(st, rc, bo);
    }
    // 2-2) 재야 인재 — 수색하고 등용한다 (플레이어처럼 매달 하지는 않는다)
    aiFreeTalent(st, f);
    /* 87차 — 아군 인접 성의 여유 병력을 앞세워 공격한다 (후방 병력 집결로 교착 완화) */
    try { aiConcentrate(st, f); } catch (eC) { /* 집결 오류는 건너뛴다 */ }
    // 3) 공격 판단 — 행동 횟수만큼, 서로 다른 출발 성에서 여러 방면으로 공세를 펼친다
    var atkCap = Math.min(actions, 4);
    /* 87차 — 패자는 한 달 공세를 2방면으로 줄여 다른 세력이 따라잡을 틈을 준다
       (89차 N4 — 과반(50% 초과) 패자의 추가 억제는 chooseAttack 의 공격 확률에서 건다) */
    var heg87 = aiHegemon(st);
    if (heg87 && heg87.id === f.id && atkCap > 2) atkCap = 2;
    var usedFrom = {}, usedTo = {};
    var maxPb = aiMaxPlayerAttacks(st);
    /* 84차 — 한 달에 이미 공격이 예약된 성(이미 침공한 플레이어 성 포함)에는 다른 세력이 겹쳐 달려들지 않게 한다 */
    var pbTo = {};
    (st.pendingBattles || []).forEach(function (pb0) { if (pb0 && pb0.to) pbTo[pb0.to] = 1; });
    for (var ak = 0; ak < atkCap; ak++) {
      var atk = chooseAttack(st, f, { usedFrom: usedFrom, usedTo: usedTo, skipTargets: pbTo, skipHuman: (st.pendingBattles || []).length >= maxPb });
      if (!atk) break;
      usedFrom[atk.from] = 1; usedTo[atk.to] = 1;
      pbTo[atk.to] = 1;
      var defender = st.cities[atk.to];
      if (defender.owner && isHumanFaction(st, defender.owner)) {
        if (st.pendingBattles.length < maxPb) {
          aiCallSupport(st, f, atk);
          var forceT = attackForceTroops(st, atk.from, atk.officers);
          st.pendingBattles.push({
            from: atk.from, to: atk.to, attacker: f.id, defender: defender.owner,
            officers: atk.officers, aiAttack: true,
            troops: forceT, fromTroops: Math.round(st.cities[atk.from].troops || 0)
          });
          addLog(st, '⚔ ' + f.name + '군이 ' + atk.to + '을(를) 공격해 왔다!');
        }
      } else {
        aiCallSupport(st, f, atk);
        autoBattle(st, atk, f);
      }
    }
  }

  /* ---------- AI의 재야 인재 등용 ----------
     연도가 흐르며 새로 나타난 인재를 AI도 쓴다. 다만 플레이어의 재미를 빼앗지 않도록
     한 세력이 한 달에 한 번만 움직이고, 수색·등용 모두 확률로만 시도한다.
     (평균적으로 한 세력이 1년에 1명 남짓 — 세계가 조금씩 채워지는 정도)
     AI_HIRE_ON = false 로 두면 AI는 재야 인재를 건드리지 않는다. */
  var AI_HIRE_ON = true;
  var AI_SEARCH_CHANCE = 35;      // % — 이 달에 수색을 시도할 확률
  var AI_HIRE_CHANCE = 50;        // % — 찾아낸 인재에게 등용을 시도할 확률

  function aiFreeTalent(st, f) {
    if (!AI_HIRE_ON) return;
    var cs = citiesOf(st, f.id);
    if (!cs.length) return;
    var target = null, tcity = null;
    cs.forEach(function (c) {
      if (target) return;
      c.officers.forEach(function (on) {
        var o = st.officers[on];
        if (o && o.status === 'free' && o.found) { target = on; tcity = c; }
      });
    });
    if (!target && roll(AI_SEARCH_CHANCE)) {
      var sc = null;
      cs.forEach(function (c) {
        if (sc || c.gold < C.GOLD_SEARCH) return;
        var has = false;
        c.officers.forEach(function (on) {
          var o = st.officers[on];
          if (!has && o && o.status === 'free' && !o.found) has = true;
        });
        if (has) sc = c;
      });
      if (sc) {
        sc.gold = Math.max(0, sc.gold - C.GOLD_SEARCH);
        var found = null;
        sc.officers.forEach(function (on) {
          var o = st.officers[on];
          if (!found && o && o.status === 'free' && !o.found) found = on;
        });
        if (found) { st.officers[found].found = true; target = found; tcity = sc; }
      }
    }
    if (!target || !tcity) return;
    if (!roll(AI_HIRE_CHANCE)) return;
    if (tcity.gold < C.GOLD_RECRUIT_OFF) return;
    var best = null;
    officersOf(st, tcity.name).forEach(function (o) {
      var ob = officerObj(st, o.name);           // 상태 객체에는 매력·정치가 없다
      if (ob && (!best || (ob.charm + ob.pol) > (best.charm + best.pol))) best = ob;
    });
    if (!best) return;
    tcity.gold = Math.max(0, tcity.gold - C.GOLD_RECRUIT_OFF);
    var tb = SG3.OFF[target];
    var chance = 35 + Math.floor(best.charm / 3) + Math.floor(best.pol / 4) - Math.floor(tb.intel / 8);
    if (best.trait === '설전') chance += 20;
    /* 96차 — AI 재야 인재 등용도 의리·원수 거부(hireRefusalFor)를 거친다. roll(chance) 를 먼저 불러
       난수 순서는 그대로 두고, 거부 대상이면 등용만 성사되지 않는다 (이미 낸 수색·등용 비용은 그대로). */
    if (roll(chance) && !hireRefusalFor(st, target, f.id)) {
      st.officers[target].faction = f.id;
      st.officers[target].status = 'active';
      st.officers[target].loyalty = 70 + Math.floor(best.charm / 10);
      st.officers[target].troops = 0;
      tcity.officers = tcity.officers.filter(function (x) { return x !== target; });
      tcity.officers.push(target);
      st.officers[target].city = tcity.name;
      addLog(st, '· ' + f.name + '군이 재야 인재 ' + target + '을(를) 등용했다.');
    }
  }

  function develop(st, city, off, act) {
    if (!off) return;
    if (act === 'devLand') {
      city.land = clamp(city.land + 1 + Math.floor((off.pol + off.land) / 150), 0, C.LAND_MAX);
    } else if (act === 'devComm') {
      city.comm = clamp(city.comm + 1 + Math.floor((off.pol + off.intel) / 160), 0, C.COMM_MAX);
    } else if (act === 'devFlood') {
      city.flood = clamp(city.flood + 1, 0, C.FLOOD_MAX);
    } else if (act === 'patrol') {
      var pFood = patrolFood(city);
      var pr = 1;
      if (city.food < pFood) { pr = pFood > 0 ? city.food / pFood : 0; city.food = 0; }
      else city.food -= pFood;
      city.order = clamp(city.order + Math.max(1, Math.round(3 * pr)), 0, 100);
    }
  }
  function recruitAI(st, city, off) {
    var cap = maxTroops(city);
    var pol = off && typeof off.pol === 'number' ? off.pol : 60;
    var charm = off && typeof off.charm === 'number' ? off.charm : 60;
    var ppl = cityPop(city);
    if (ppl < POP_DRAFT_MIN) return;
    var popR = clamp(ppl / POP_DRAFT_REF, 0.55, 1.5);
    var r = Math.floor((700 + pol * 12 + charm * 6) * (city.order / 100) * popR);
    if (!(r > 0)) r = 0;
    r = Math.min(r, cap - city.troops, Math.max(0, ppl - 15000));
    if (r <= 0) return;
    city.pop = ppl - r;
    city.troops += r;
    /* 65차 — 플레이어 63차 반값(GOLD_RECRUIT 75 · FOOD_RECRUIT 50)과 맞춘다 (150 → 75) */
    city.gold = Math.max(0, city.gold - C.GOLD_RECRUIT);
    city.food = Math.max(0, city.food - C.FOOD_RECRUIT);
    city.order = clamp(city.order - 1, 0, 100);
  }
  function trainAI(st, city, off) {
    city.train = clamp(city.train + 3, 0, 100);
    /* AI 성의 장사들도 자기 부대를 조련한다 */
    var names = (city.officers || []).slice(0, 3);
    names.forEach(function (n) {
      var oo = st.officers[n];
      if (oo && oo.status === 'active' && oo.faction === city.owner) setTrain(st, n, trainOf(st, n) + 2);
    });
    /* 65차 — AI 훈련 금 비용 반값 정합 (50 → 25). 플레이어 훈련은 무료(GOLD_TRAIN 0)지만
       AI 는 예전부터 금을 쓰므로 63차 반값 규칙에 맞춰 절반만 줄인다. */
    city.gold = Math.max(0, city.gold - 25);
    city.food = Math.max(0, city.food - 1000);   // 82차 — 군량 10배 스케일 (100 → 1,000)
  }

  function defFactor(city) {
    /* 성벽(방어)은 300까지는 그대로 세고, 그 위로는 완만해진다 — 보수 상한에서도
       성문이 무적인 성이 되지 않게 한다 (300 초과분은 1/4만 반영, 999에서 474.75).
       94차 — 보수 상한이 3,000으로 오른 만큼 1,000 초과분은 1/16만 반영해 완만하게 잇는다
       (1,000에서 475 · 3,000에서 600 → 성문·수비 배율 1 + eff/450 은 2.06 → 2.33, 약 +13%).
       87차 — 40년 교착의 원인이던 수비 과다 우위를 낮춰(벽·민심·훈련의 가중을 완화)
       전선에 병력을 모은 세력이 실제로 성을 빼앗을 수 있게 했다. */
    var d = city.def || 0;
    var eff = d <= 300 ? d : (d <= 1000 ? 300 + (d - 300) / 4 : 475 + (d - 1000) / 16);
    return 1 + eff / 450 + ((city.order == null ? 50 : city.order) / 700) + ((city.train == null ? 50 : city.train) / 800);
  }

  /* 83차 — opts: { usedFrom: {성:1}, usedTo: {성:1} } 이면 그 성은 이번 달에 이미 출진했거나
     공격 대상으로 삼은 것이라 건너뛴다 (대세력이 여러 방면에서 동시에 공세를 펼치게). */
  /* ---------- 87차 → 89차 — 대세력 견제 (독주 완화) ----------
     살아 있는 세력 중 성이 12개 이상이면서 2위의 1.4배를 넘는 세력을 '패자(hegemon)'로 본다.
     패자는 공격 의욕이 줄고(다른 세력이 협공·견제), 주변 세력은 패자를 노릴 때 더 적극적이다.
     89차 N4 — 후반 시나리오(207·211·221)에서 1위 세력이 일방적으로 독주하던 문제를 줄이기 위해
     · 견제를 끄는 세력 수 조건을 4개 이하 → 2개 이하로 낮춘다(세력이 3개일 때도 견제한다).
     · 1위 세력이 전체 성의 50%를 넘으면 공격 확률을 한 번 더 줄인다(share > 0.5). */
  function aiHegemon(st) {
    var alive = aliveFactions(st);
    var list = [];
    var total = 0;
    alive.forEach(function (f) {
      var n = citiesOf(st, f.id).length;
      if (n > 0) { list.push({ id: f.id, cities: n }); total += n; }
    });
    if (list.length < 2) return null;
    /* 89차 N4 — 세력이 2개 이하로 줄면 최후의 결전이다: 견제를 풀어 천하통일까지 갈 수 있게 한다 */
    if (list.length <= 2) return null;
    list.sort(function (a, b) { return b.cities - a.cities; });
    var top = list[0], second = list[1];
    /* 87차 보정 — 194년 유표(9성)처럼 처음부터 앞선 세력도 바로 견제 대상에 든다 */
    if (top.cities < 8) return null;
    if (top.cities < second.cities * 1.25) return null;
    if (total > 0 && top.cities / total < 0.18) return null;
    return { id: top.id, cities: top.cities, total: total, share: total > 0 ? top.cities / total : 0 };
  }
  function chooseAttack(st, f, opts) {
    opts = opts || {};
    var usedFrom = opts.usedFrom || null, usedTo = opts.usedTo || null;
    var cs = citiesOf(st, f.id);
    var dm = diffMods(st);                        /* 76차 — 난이도별 AI 공격 성향 */
    var heg = aiHegemon(st);                      /* 87차 — 패자 견제 */
    /* 공동 공격 약속 — 플레이어와 맺은 목표 성을 먼저 친다 */
    var jt = f.jointTarget;
    if (jt && jt.city) {
      var jc = st.cities[jt.city];
      if (!jc || !jc.owner || jc.owner === f.id || isAlly(st, f.id, jc.owner) || isTruce(st, f.id, jc.owner) || jt.until <= st.turn) {
        f.jointTarget = null;
      } else {
        var jcands = cs.filter(function (c) { return c.troops >= 4000 && isAdj(c.name, jt.city); });
        if (jcands.length) {
          var jfrom = jcands.sort(function (a, b) { return b.troops - a.troops; })[0];
          var joffs = officersOf(st, jfrom.name);
          var jneed = jc.troops * defFactor(jc) * 0.85;
          if (joffs.length && jfrom.troops > jneed * 0.8 && roll(78)) {
            addLog(st, '⚔ ' + f.name + '군이 공동 공격 약속대로 ' + jt.city + '을(를) 칩니다!');
            return { from: jfrom.name, to: jt.city, officers: joffs.slice(0, 5).map(function (o) { return o.name; }), joint: true };
          }
        }
      }
    }
    /* 53차 — 이간전에 넘어간 세력쌍: 기한 안에는 서로를 최우선으로 친다 (확률 92%) */
    var feud = null, feudScore = -1e9;
    cs.forEach(function (c) {
      if (c.troops < 1200) return;
      var foffs = officersOf(st, c.name);
      if (!foffs.length) return;
      SG3.city(c.name).adj.forEach(function (n) {
        var t = st.cities[n];
        if (!t || !t.owner || t.owner === f.id || t.owner === st.playerFaction) return;
        if (isAlly(st, f.id, t.owner)) return;
        if (isTruce(st, f.id, t.owner)) return;
        if (!instigateUntil(st, f.id, t.owner)) return;
        var need = t.troops * defFactor(t);
        var sc = c.troops - need * 0.55;        // 전력이 조금 모자라도 미러 간다
        if (sc > feudScore) {
          feudScore = sc;
          feud = { from: c.name, to: n, officers: foffs.slice(0, 5).map(function (o) { return o.name; }), feud: true };
        }
      });
    });
    if (feud && roll(92)) {
      addLog(st, '🔥 ' + f.name + '군이 이간전에 넘어가 ' + feud.to + '을(를) 칩니다!');
      return feud;
    }
    var best = null, bestScore = 0;
    /* 83차 — 첫 침공 유예: 유예 기간에는 플레이어의 성을 노리지 않는다 */
    var canInvade = aiCanInvadePlayer(st);
    cs.forEach(function (c) {
      if (c.troops < dm.aiMinTroops) return;
      if (usedFrom && usedFrom[c.name]) return;
      var offs = officersOf(st, c.name);
      if (!offs.length) return;
      SG3.city(c.name).adj.forEach(function (n) {
        var t = st.cities[n];
        if (!t || t.owner === f.id) return;
        if (t.owner && isAlly(st, f.id, t.owner)) return;
        if (t.owner && isTruce(st, f.id, t.owner)) return;
        if (usedTo && usedTo[n]) return;
        if (opts.skipTargets && opts.skipTargets[n]) return;
        if (opts.skipHuman && t.owner && isHumanFaction(st, t.owner)) return;
        if (t.owner && isHumanFaction(st, t.owner) && !canInvade) return;
        /* 87차 — 이 성 병력 + 옆 아군 성의 여유 병력(증원)으로 성벽·민심·훈련(defFactor)을
           이길 수 있는지 본다. 전에는 필요 병력이 실제 승산보다 낮아 져서도 되풀이했고,
           병력이 상한에 걸린 두 세력은 서로 칠 수 없어 40년을 멈춰 있었다. */
        var eff = c.troops;
        var supList = aiSupportOf(st, f, c.name);
        supList.forEach(function (x) { eff += x.amount * 0.85; });
        var need = t.troops * defFactor(t) * dm.aiNeed * 0.95;
        var score = eff - need;
        /* 87차 — 패자(이미 크게 앞선 세력)는 새 영토를 넓히는 데 소극적이고,
           패자를 노리는 세력은 더 적극적으로 협공한다 */
        if (heg) {
          if (f.id === heg.id) score *= (heg.share > 0.5 ? 0.35 : 0.5);   /* 89차 N4 — 과반(50% 초과) 패자는 더 소극적으로 */
          else if (t.owner === heg.id) score *= 1.5;
        }
        if (score > 0 && score > bestScore) {
          bestScore = score;
          best = { from: c.name, to: n, officers: offs.slice(0, 5).map(function (o) { return o.name; }) };
        }
      });
    });
    if (!best) return null;
    /* 76차 — 난이도: 하 −18 · 상 +22 (상은 적극 출진) */
    var chance = clamp(42 + Math.min(40, Math.floor(bestScore / 3500)) + dm.aiAttack, 5, 96);
    if (heg) {
      if (f.id === heg.id) {
        chance -= 38;
        /* 89차 N4 — 1위 세력이 전체 성의 50%를 넘으면 공격 확률을 한 번 더 줄인다 */
        if (heg.share > 0.5) chance -= 20;
      }
      else if (st.cities[best.to] && st.cities[best.to].owner === heg.id) chance += 18;
      chance = clamp(chance, 5, 96);
    }
    return roll(chance) ? best : null;
  }

  function autoBattle(st, atk, f) {
    var from = st.cities[atk.from], to = st.cities[atk.to];
    var defOffs = officersOf(st, to.name).map(function (o) { return officerObj(st, o.name); }).filter(Boolean);
    var atkOffs = atk.officers.map(function (n) { return officerObj(st, n); }).filter(Boolean);
    var avgA = 0, avgD = 0;
    atkOffs.forEach(function (o) { avgA += o.force + o.intel * 0.5; });
    defOffs.forEach(function (o) { avgD += o.force + o.intel * 0.5; });
    avgA = atkOffs.length ? avgA / atkOffs.length : 40;
    avgD = defOffs.length ? avgD / defOffs.length : 40;
    var atkPower = from.troops * (0.6 + from.train / 150) * (1 + avgA / 250) * (0.85 + Math.random() * 0.35);
    var defPower = to.troops * (0.6 + to.train / 150) * (1 + avgD / 250) * defFactor(to) * (0.85 + Math.random() * 0.35);
    var win = atkPower > defPower;
    var ratio = win ? defPower / atkPower : atkPower / defPower;
    var preFromT = from.troops, preToT = to.troops;
    from.troops = Math.round(from.troops * (win ? (0.65 + 0.3 * ratio) : (0.55 + 0.3 * ratio)));
    from.food = Math.max(0, from.food - C.FOOD_SORTIE);
    to.troops = Math.round(to.troops * (win ? (0.25 + 0.3 * ratio) : (0.7 + 0.25 * ratio)));
    var aiAtkLoss = Math.max(0, preFromT - from.troops);
    var aiDefLoss = Math.max(0, preToT - to.troops);
    var oldOwner = to.owner;
    var prisoners = [];              // 65차 — 이번 전투에서 잡은 포로 (applyBattleResult 와 같게 뒤에서 처리한다)
    if (win) {
      to.owner = f.id;
      /* 76차 — 매복의 독: 우리 첩자가 숨어 있던 성이 다른 세력에 넘어가면 정체가 드러나 돌아온다 */
      if (st.ambushes && st.ambushes[to.name] && st.ambushes[to.name].faction !== f.id) {
        releaseAmbush(st, to.name, '그 성이 ' + f.name + '군에 넘어가');
      }
      dropDelegations(st, to.name);      // 성 주인이 바뀌면 위임은 직할로 돌아간다
      to.order = clamp(to.order - 12, 0, 100);
      to.land = Math.max(50, Math.round(to.land * 0.93));
      to.comm = Math.max(50, Math.round(to.comm * 0.93));
      to.def = Math.max(20, Math.round(to.def * 0.9));
      var moved = Math.round(from.troops * 0.75);
      to.troops = Math.min(maxTroops(to), moved + Math.round(to.troops * 0.3));
      from.troops = Math.max(0, from.troops - moved);
      atk.officers.forEach(function (on) {
        if (st.officers[on]) {
          st.officers[on].city = to.name;
          st.cities[atk.from].officers = st.cities[atk.from].officers.filter(function (x) { return x !== on; });
          if (to.officers.indexOf(on) < 0) to.officers.push(on);
        }
      });
      // 포로 · 남은 수비 장수는 다른 성으로 물러난다
      defOffs.forEach(function (o) {
        if (roll(35)) {
          /* 65차 — 포로에게 잡힌 성과 등용 시도 여부를 남긴다 (없으면 고아 포로가 되어 영구 누적된다) */
          st.officers[o.name].status = 'prisoner';
          st.officers[o.name].faction = null;
          st.officers[o.name].hireTried = false;
          st.officers[o.name].prisonCity = to.name;
          st.officers[o.name].troops = 0;
          prisoners.push(o.name);
          to.officers = to.officers.filter(function (x) { return x !== o.name; });
        }
      });
      to.officers.slice().forEach(function (on) {
        var oo = st.officers[on];
        if (!oo || oo.status !== 'active' || oo.faction !== oldOwner) return;
        var dest = null;
        citiesOf(st, oldOwner).forEach(function (cc) {
          if (cc.name === to.name) return;
          if (!dest || (isAdj(to.name, cc.name) && !isAdj(to.name, dest.name))) dest = cc;
        });
        to.officers = to.officers.filter(function (x) { return x !== on; });
        if (dest) {
          oo.city = dest.name;
          oo.troops = 0;
          if (dest.officers.indexOf(on) < 0) dest.officers.push(on);
        } else {
          oo.faction = null; oo.status = 'free'; oo.loyalty = 40; oo.found = true; oo.troops = 0;
          /* 성에 남은 재야 — 명단에서 빠지면 수색·등용이 아예 불가능해진다 */
          if (to.officers.indexOf(on) < 0) to.officers.push(on);
        }
      });
      addLog(st, f.name + '군이 ' + to.name + '을(를) 함락했다.');
      normalizeCity(st, to);
      normalizeCity(st, from);
      /* 78차 — 세력 연대기: AI에게 성을 빼앗기다 */
      if (isHumanFaction(st, oldOwner)) {
        chronAdd(st, oldOwner, 'capture', to.name + ' 함락 — ' + f.name + '군에게 빼앗기다', 4);
      }
      checkFactionAlive(st, oldOwner, to.name);
    } else {
      normalizeCity(st, to);
      normalizeCity(st, from);
      addLog(st, to.name + '에서 ' + f.name + '군이 패퇴했다.');
      /* 78차 — 세력 연대기: AI의 대공세를 막아 냈다 */
      if (isHumanFaction(st, oldOwner) && preFromT >= 8000) {
        chronAdd(st, oldOwner, 'battle', to.name + ' 방어 성공 — ' + f.name + '군의 대공세를 격퇴하다', 4);
      }
    }
    /* 53차 — AI끼리의 전투에서도 손실의 30%가 부상병으로 남는다 */
    var awAI = Math.round(aiAtkLoss * WOUNDED_RATE), dwAI = Math.round(aiDefLoss * WOUNDED_RATE);
    if (awAI > 0) addWounded(from, awAI);
    if (dwAI > 0) addWounded(to, dwAI);
    /* 95차 — 타국 전쟁 연출용 기록 (플레이어가 포함되지 않은 AI vs AI 전투)
       이번 달(턴)에 일어난 AI 전투만 모은다 — endTurn 이 시작할 때 비운다. */
    if (f && f.id && f.id !== st.playerFaction) {
      if (!st.aiBattleLog) st.aiBattleLog = [];
      var defF = oldOwner ? st.factions[oldOwner] : null;
      st.aiBattleLog.push({
        from: atk.from, to: atk.to,
        atkFid: f.id, atkName: f.name, atkColor: f.color || '#d6a24a',
        defFid: oldOwner || null, defName: (defF && defF.name) || '재야',
        defColor: (defF && defF.color) || '#9a8f78',
        atkWon: !!win, captured: !!win,
        atkLoss: aiAtkLoss, defLoss: aiDefLoss
      });
    }
    syncOfficerCities(st);
    /* 65차 — applyBattleResult 와 같은 마무리:
       태수 갱신 → 양측 군주 교체(군주가 포로가 됐으면 남은 장수 중에서) → 승자 AI 가 포로를 처리(항복/석방).
       이게 빠져 있어 고아 포로 누적 · AI 군주 미교체가 생겼다. */
    autoGovernors(st);
    ensureRuler(st, f.id);
    if (oldOwner && oldOwner !== f.id) ensureRuler(st, oldOwner);
    /* 68차 — 헌제 옹립 · 작위 승격 */
    if (win) { checkEmperor(st, to.name); checkTitles(st); }
    if (win && f.id && f.id !== st.playerFaction) {
      prisoners.forEach(function (on) { aiPrisoner(st, on, f.id); });
      /* 포로였던 옛 군주가 승자에게 항복해 승자 휘하로 들어가면, 남은 장수 중에서 다시 군주를 세운다 */
      if (oldOwner && oldOwner !== f.id) ensureRuler(st, oldOwner);
    }
  }

  /* ---------- 포로 처리 ----------
     hire(등용 — 보유 보물 유지) / seize(노획 — 보물만 보물고로) /
     release(석방) / execute(처형 — 보물도 노획) */
  /* ---------- 80차 — 방어전 후퇴 (성을 내주고 인접 아군 성으로 철수) ----------
     방어 경보에서 [후퇴]를 고르고 인접 아군 성을 고르면 부르는 규칙.
     · 지키던 성의 아군 장수 전원(군주 포함)·병력·예비병력·부상병이 선택한 성으로 옮긴다.
     · 성의 금·군량은 그대로 두고 성을 적 세력에 넘긴다 (전투 없이 무혈 개성).
     · 마지막 1성은 후퇴할 수 없다. */
  function retreatFromCity(st, opts) {
    opts = opts || {};
    var city = st && st.cities ? st.cities[opts.city] : null;
    var dest = st && st.cities ? st.cities[opts.to] : null;
    if (!city || !dest) return fail('성 정보가 없다.');
    var owner = city.owner;
    if (!owner || owner !== st.playerFaction) return fail('우리 성이 아니다.');
    if (dest.owner !== owner) return fail('아군 성으로만 후퇴할 수 있다.');
    if (dest.name === city.name) return fail('같은 성이다.');
    if (!isAdj(city.name, dest.name)) return fail('인접한 아군 성으로만 후퇴할 수 있다.');
    if (citiesOf(st, owner).length <= 1) return fail('마지막 1성은 후퇴할 수 없다 — 이 성을 지켜야 한다.');
    var attacker = opts.attacker;
    if (!attacker || !st.factions[attacker] || attacker === owner) return fail('공격 세력이 없다.');
    var atkName = st.factions[attacker].name || '적';
    var oldName = st.factions[owner] ? st.factions[owner].name : '';
    /* 성 안의 아군 장수 전원 (군주 포함) */
    var movers = [];
    (city.officers || []).slice().forEach(function (n) {
      var o = st.officers[n];
      if (!o || o.status !== 'active' || o.faction !== owner || o.city !== city.name) return;
      movers.push(n);
    });
    var troops = Math.max(0, Math.round(city.troops || 0));
    var gold = Math.max(0, Math.round(city.gold || 0));
    var food = Math.max(0, Math.round(city.food || 0));
    var wounded = Math.max(0, Math.round(city.wounded || 0));
    movers.forEach(function (n) {
      var o = st.officers[n];
      city.officers = city.officers.filter(function (x) { return x !== n; });
      o.city = dest.name;
      if (dest.officers.indexOf(n) < 0) dest.officers.push(n);
    });
    if (troops > 0) dest.troops = Math.max(0, Math.round(dest.troops || 0)) + troops;
    if (wounded > 0) addWounded(dest, wounded);   /* 81차 — 합류한 부상병을 새 원금(남은+신규)으로 */
    city.troops = 0;
    city.wounded = 0;
    city.woundedBase = 0;
    /* 성을 적에게 넘긴다 — 금·군량은 그대로 적의 손에 들어간다 */
    city.owner = attacker;
    city.officers = city.officers.filter(function (n) { var o = st.officers[n]; return o && !(o.status === 'active' && o.faction === owner); });
    city.gov = st.factions[attacker].ruler || null;
    city.order = clamp(Math.round(city.order || 0) - 10, 0, 100);
    dropDelegations(st, city.name);
    if (st.ambushes && st.ambushes[city.name]) delete st.ambushes[city.name];
    autoGovernors(st);
    normalizeCity(st, dest);
    syncOfficerCities(st);
    var nName = movers.length ? movers[0] + (movers.length > 1 ? ' 외 ' + (movers.length - 1) + '명' : '') : '수비대';
    addLog(st, '🏳 ' + city.name + ' 수비군(' + nName + ')이(가) ' + dest.name + '(으)로 후퇴했다 — ' + city.name + '은(는) ' + atkName + '군에 넘어갔다.');
    addLog(st, '· ' + city.name + '에 남긴 금 ' + gold + '·군량 ' + food + '은(는) ' + atkName + '군이 차지했다.');
    if (isHumanFaction(st, owner)) {
      notice(st, '🏳 후퇴 — ' + city.name + '의 장수 ' + movers.length + '명과 병력 ' + troops.toLocaleString() + '명이 ' + dest.name + '(으)로 철수했다.');
      chronAdd(st, owner, 'battle', city.name + ' 후퇴 — ' + dest.name + '(으)로 철수하고 성을 내주다', 4);
    }
    if (isHumanFaction(st, attacker)) {
      chronAdd(st, attacker, 'capture', city.name + ' 점령 (' + (oldName ? oldName + '군' : '수비군') + ' 후퇴)', 2);
    }
    return { ok: true, city: city.name, to: dest.name, attacker: attacker, officers: movers,
      troops: troops, gold: gold, food: food, wounded: wounded,
      msg: '🏳 ' + city.name + '을(를) 버리고 ' + dest.name + '(으)로 후퇴했다 — 장수 ' + movers.length + '명 · 병력 ' + troops.toLocaleString() + '명 철수' };
  }

  /* ============================================================
     83차 — 약소 AI 세력의 항복 권고 · 흡수 (후반 고착 해소)
     · 조건: AI 세력이 성 1~2개만 가졌고, 국경을 맞댄 AI 세력이 성 수·병력에서 압도적
       (성 수 6배 이상 또는 병력 9배 이상 · 이웃 세력이 성을 2개 이상 더 가짐).
     · 한 달에 확률(1성 26% · 2성 18%)로 항복 권고가 받아들여져 그 세력의 성·장수가
       압도적 세력에 흡수된다. 플레이어 세력은 대상도, 흡수 주체도 되지 않는다.
     ============================================================ */
  var AI_ABSORB_MAX_CITIES = 2;
  var AI_ABSORB_RATIO = 6;
  var AI_ABSORB_CHANCE = 14;
  function absorbFaction(st, fromId, intoId) {
    var wf = st.factions[fromId], df = st.factions[intoId];
    if (!wf || !df || fromId === intoId) return false;
    if (!wf.alive || !df.alive) return false;
    var wcs = citiesOf(st, fromId);
    if (!wcs.length) return false;
    wcs.forEach(function (c) {
      c.owner = intoId;
      c.gov = df.ruler || null;
      c.order = clamp(Math.round((c.order || 0) + 8), 0, 100);
      dropDelegations(st, c.name);
    });
    Object.keys(st.officers).forEach(function (on) {
      var o = st.officers[on];
      if (!o) return;
      if (o.status === 'active' && o.faction === fromId) {
        o.faction = intoId;
        o.loyalty = Math.max(60, Math.min(85, o.loyalty || 60));
        o.acted = true;
      }
    });
    wf.alive = false;
    if (st.allies) Object.keys(st.allies).forEach(function (k) { if (k.indexOf(fromId) >= 0) delete st.allies[k]; });
    if (st.relations) Object.keys(st.relations).forEach(function (k) { if (k.indexOf(fromId) >= 0) delete st.relations[k]; });
    if (st.instigated) Object.keys(st.instigated).forEach(function (k) { if (k.indexOf(fromId) >= 0) delete st.instigated[k]; });
    autoGovernors(st);
    ensureRuler(st, intoId);
    addLog(st, '🏳 ' + wf.name + '군이 ' + df.name + '군의 압도적 기세에 항복 권고를 받아들여 흡수되었다 — 성 ' + wcs.length + '개 · 장수 합류');
    return true;
  }
  function aiAbsorbWeak(st) {
    var out = [];
    var cands = aliveFactions(st).filter(function (f) { return !isHumanFaction(st, f.id); });
    cands.forEach(function (wf) {
      if (!wf || !wf.alive) return;
      if (isHumanFaction(st, wf.id)) return;
      var wcs = citiesOf(st, wf.id);
      if (!wcs.length || wcs.length > AI_ABSORB_MAX_CITIES) return;
      var wTroops = 0;
      wcs.forEach(function (c) { wTroops += Math.max(0, c.troops || 0); });
      var nbr = {};
      wcs.forEach(function (c) {
        (SG3.city(c.name).adj || []).forEach(function (n) {
          var t = st.cities[n];
          if (t && t.owner && t.owner !== wf.id) nbr[t.owner] = 1;
        });
      });
      var best = null, bestCities = 0;
      Object.keys(nbr).forEach(function (nid) {
        var nf = st.factions[nid];
        if (!nf || !nf.alive || nid === wf.id) return;
        if (isHumanFaction(st, nid)) return;
        var ncs = citiesOf(st, nid);
        if (ncs.length < wcs.length + 2) return;
        var nTroops = 0;
        ncs.forEach(function (c) { nTroops += Math.max(0, c.troops || 0); });
        var cRatio = ncs.length / Math.max(1, wcs.length);
        var tRatio = nTroops / Math.max(1, wTroops);
        if (cRatio >= AI_ABSORB_RATIO || tRatio >= AI_ABSORB_RATIO * 1.5) {
          if (ncs.length > bestCities) { bestCities = ncs.length; best = nid; }
        }
      });
      if (!best) return;
      var chance = AI_ABSORB_CHANCE + (wcs.length <= 1 ? 12 : 4);
      if (!roll(chance)) return;
      if (absorbFaction(st, wf.id, best)) out.push({ from: wf.id, into: best, cities: wcs.length });
    });
    return out;
  }

  function handlePrisoner(st, name, choice) {
    var o = st.officers[name];
    if (!o || o.status !== 'prisoner') return fail('포로가 아니다.');
    var held = treasuresOf(st, name);
    if (choice === 'hire') {
      if (o.hireTried) return fail(name + '은(는) 이미 등용을 거절했다. 석방하거나 참수하라.');
      /* 84차 — ④ 의리·원수: 살아 있는 의리 동료·원수 관계 세력에는 즉시 거부한다 */
      var refusal = hireRefusalFor(st, name, st.playerFaction);
      if (refusal) {
        o.hireTried = true;
        o.refusalMsg = refusal.msg;
        addLog(st, name + ' — ' + refusal.why + ' (등용 거부)');
        return { ok: true, failed: true, refused: true, refusal: refusal, msg: refusal.msg };
      }
      var r = rulerOf(st, st.playerFaction);
      var chance = 40 + Math.floor(r.charm / 3) + Math.floor(r.pol / 5) - Math.floor(effStat(st, name, 'intel') / 6);
      if (roll(chance)) {
        var bl = bondJoinLoyalty(st, name, st.playerFaction);
        var rp = rivalJoinPenalty(st, name, st.playerFaction);
        o.status = 'active';
        o.faction = st.playerFaction;
        o.loyalty = clamp(65 + bl.bonus - rp.penalty, 20, 100);
        o.troops = 0;
        var c = o.prisonCity && st.cities[o.prisonCity] && st.cities[o.prisonCity].owner === st.playerFaction
          ? st.cities[o.prisonCity] : citiesOf(st, st.playerFaction)[0];
        o.city = c.name;
        if (c.officers.indexOf(name) < 0) c.officers.push(name);
        st.stats.captured++;
        addLog(st, name + '이(가) 항복하여 우리 휘하가 되었다!' + (bl.bonus ? ' (' + bl.why + ' 인연 — 충성 +' + bl.bonus + ')' : ''));
        /* 78차 — 세력 연대기: 포로 투항 */
        if (notableOfficer(name)) {
          chronAdd(st, st.playerFaction, 'recruit', '명장 ' + name + josa(name, '이', '가') + ' 항복하여 우리 휘하에 들다', 4);
        }
        return { ok: true, msg: name + ' 등용 성공! (충성 ' + o.loyalty + ')' +
          (bl.bonus ? ' · ✦ 인연 ' + bl.why + ' — 충성 +' + bl.bonus : '') +
          (rp.penalty ? ' · 원수 ' + rp.who + ' — 충성 -' + rp.penalty : '') +
          (held.length ? ' · 보유 보물 유지: ' + held.join('·') : '') };
      }
      /* 등용에 실패해도 바로 놓아 주지 않는다 — 석방/참수를 다시 고르게 한다 */
      o.hireTried = true;
      addLog(st, name + '이(가) 등용을 끝까지 거절했다.');
      return { ok: true, failed: true, msg: name + '이(가) 끝까지 거부했다! 석방하거나 참수하라. (등용은 1회만)' };
    }
    if (choice === 'seize') {
      if (!held.length) return fail(name + '은(는) 지닌 보물이 없다.');
      held.forEach(function (id) { setTreasure(st, id, { vault: st.playerFaction }); });
      addLog(st, name + '에게서 ' + held.join('·') + '을(를) 노획했다.');
      return { ok: true, msg: '🎁 ' + name + '에게서 ' + held.join('·') + '을(를) 노획해 보물고에 넣었다.' };
    }
    if (choice === 'execute') {
      o.status = 'dead';
      o.faction = null;
      if (held.length) held.forEach(function (id) { setTreasure(st, id, { vault: st.playerFaction }); });
      addLog(st, name + '을(를) 처형했다. 천하의 원한을 샀다.' + (held.length ? ' (' + held.join('·') + ' 노획)' : ''));
      return { ok: true, msg: name + ' 처형. 주변 세력의 신뢰가 떨어졌다.' + (held.length ? ' · ' + held.join('·') + '을(를) 노획했다.' : '') };
    }
    collect(st, name, true);
    addLog(st, name + '을(를) 석방했다.');
    return { ok: true, msg: name + '을(를) 석방했다.' + (held.length ? ' (지닌 ' + held.join('·') + '도 함께 풀려났다)' : '') };
  }
  function collect(st, name, free) {
    var o = st.officers[name];
    if (!o) return;
    o.hireTried = false;
    o.status = 'free';
    o.faction = null;
    o.loyalty = 40;
    o.found = true;
    o.troops = 0;
    var c = o.prisonCity ? st.cities[o.prisonCity] : null;
    if (!c) {
      var cs = citiesOf(st, st.playerFaction);
      if (cs.length) c = cs[0];
    }
    if (c) {
      o.city = c.name;
      if (c.officers.indexOf(name) < 0) c.officers.push(name);
    }
  }

  /* 아군이 붙잡고 있는 포로 목록 — 인사 → 포로 처리에서 쓰는 목록 */
  function prisonersOf(st, fid) {
    fid = fid || st.playerFaction;
    var out = [];
    Object.keys(st.officers || {}).forEach(function (n) {
      var o = st.officers[n];
      if (!o || o.status !== 'prisoner') return;
      var pc = o.prisonCity ? st.cities[o.prisonCity] : null;
      if (pc && pc.owner !== fid) return;        // 적이 붙잡고 있는 포로
      out.push({ name: n, prisonCity: o.prisonCity || null, treasures: treasuresOf(st, n) });
    });
    out.sort(function (a, b) {
      var A = SG3.OFF[a.name] || {}, B = SG3.OFF[b.name] || {};
      return ((B.intel || 0) + (B.pol || 0) + (B.force || 0)) - ((A.intel || 0) + (A.pol || 0) + (A.force || 0));
    });
    return out;
  }

  /* ---------- 참모 (지력 75 이상) ----------
     참모 = 성에 있는 아군 장수 중 군주 본인을 뺀 지력 75 이상의 사람.
     63차부터 인사 → 임명에서 **참모를 직접 앉힌다** (c.advisor).
       · 임명한 참모가 그 성에 있으면 그 사람이 참모다
       · 임명한 사람이 성을 떠나거나 죽으면 예전처럼 **지력 가장 높은 사람**이 저절로 맡는다
     참모가 있으면 현재 성·세력 상황을 살펴 조언을 준다 (명령력 소모 없음). */
  var ADVISOR_INTEL = 75;
  var ADVICE_NONE = '지력 75 이상의 참모가 없사오니 조언을 올릴 수 없사옵니다.';
  var ADVISOR_NONE_TITLE = '참모 자격을 갖춘 장수(지력 ' + ADVISOR_INTEL + ' 이상)가 없습니다.';

  function bestIntelOf(st, cityName, excludeRuler) {
    var c = st.cities[cityName];
    var f = c && c.owner ? st.factions[c.owner] : null;
    var best = null;
    officersOf(st, cityName).forEach(function (o) {
      if (excludeRuler && f && f.ruler === o.name) return;
      var b = SG3.OFF[o.name];
      if (!b) return;
      if (!best || b.intel > best.intel) best = { name: o.name, intel: b.intel };
    });
    return best;
  }
  /* 72차 — 이 성의 참모 이름만 (officerObj 를 만들지 않는다 → officerCap 안에서 안전하게 부를 수 있다)
     63차 규칙 그대로: 임명한 참모가 그 성에 있으면 그 사람, 없으면 지력 75↑ 중 가장 높은 사람 */
  function advisorNameOf(st, cityName) {
    var c = st.cities ? st.cities[cityName] : null;
    if (!c || !c.owner) return null;
    var f = st.factions ? st.factions[c.owner] : null;
    var n = c.advisor;
    if (n) {
      var ao = st.officers ? st.officers[n] : null;
      if (ao && ao.status === 'active' && ao.faction === c.owner && ao.city === c.name && !(f && f.ruler === n)) return n;
    }
    var best = null, bestIntel = -1;
    officersOf(st, cityName).forEach(function (o) {
      if (o.faction !== c.owner) return;
      if (f && f.ruler === o.name) return;
      var it = effStat(st, o.name, 'intel');
      if (it < ADVISOR_INTEL) return;
      if (it > bestIntel || (it === bestIntel && (best === null || o.name < best))) { bestIntel = it; best = o.name; }
    });
    return best;
  }
  /* 63차 — 참모 임명 자격자: 이 성에 있는 우리 장수(군주 제외) 중 지력 75 이상, 지력 높은 순 */
  function advisorCandidates(st, cityName) {
    var c = st.cities[cityName];
    if (!c || !c.owner) return [];
    var f = st.factions[c.owner];
    var out = [];
    officersOf(st, cityName).forEach(function (o) {
      if (o.faction !== c.owner) return;
      if (f && f.ruler === o.name) return;              // 군주 본인은 참모가 아니다
      var intel = effStat(st, o.name, 'intel');
      if (intel < ADVISOR_INTEL) return;
      out.push({ name: o.name, intel: intel });
    });
    out.sort(function (a, b) {
      if (b.intel !== a.intel) return b.intel - a.intel;
      return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
    });
    return out;
  }
  /* 임명해 둔 참모가 지금도 그 자리에 앉아 있는가 */
  function advisorAppointed(st, cityName) {
    var c = st.cities[cityName];
    if (!c) return null;
    var n = c.advisor;
    if (!n) return null;
    var o = st.officers ? st.officers[n] : null;
    if (!o || o.status !== 'active' || o.faction !== c.owner || o.city !== c.name) return null;
    if (st.factions[c.owner] && st.factions[c.owner].ruler === n) return null;
    return officerObj(st, n);
  }
  function advisorOf(st, cityName) {
    var c = st.cities[cityName];
    if (!c || !c.owner) return null;
    var picked = advisorAppointed(st, cityName);
    if (picked) return picked;                          // 63차 — 임명한 참모가 우선
    var f = st.factions[c.owner];
    var best = null;
    officersOf(st, cityName).forEach(function (o) {
      if (o.faction !== c.owner) return;
      if (f && f.ruler === o.name) return;              // 군주 본인은 참모가 아니다
      var intel = effStat(st, o.name, 'intel');
      if (intel < ADVISOR_INTEL) return;
      if (!best || intel > best.intel || (intel === best.intel && o.name < best.name)) {
        best = { name: o.name, intel: intel };
      }
    });
    return best ? officerObj(st, best.name) : null;
  }
  /* 참모 자리 표시용 이름 — 없으면 '없음 (지력 75↑)' */
  function advisorLabel(st, cityName) {
    var c = st.cities[cityName];
    if (!c || !c.owner) return '—';
    var adv = advisorOf(st, cityName);
    if (adv) return adv.name;
    return '없음 (지력 ' + ADVISOR_INTEL + '↑)';
  }

  /* ---------- 63차 — 태수 임명 규칙 ----------
     · 영토가 1개뿐인 세력 — 그 성의 태수는 **무조건 군주**다 (바꿀 수 없다)
         "영토가 하나뿐인데 다른 장수를 태수로 앉히면 나라를 누가 다스리나"
     · 영토가 여러 개 — 군주가 주둔한 성은 **치소**로, 기본은 군주가 직접 다스린다
         (다른 장수를 태수로 앉히는 것도 된다 — 그 성에 군주가 있으면 autoGov 가 건드리지 않는다) */
  function govRule(st, cityName) {
    var c = st.cities ? st.cities[cityName] : null;
    if (!c || !c.owner) return { locked: false, kind: 'none', note: '' };
    var f = st.factions[c.owner];
    if (!f) return { locked: false, kind: 'none', note: '' };
    var n = citiesOf(st, c.owner).length;
    if (n <= 1) {
      return { locked: true, kind: 'single', ruler: f.ruler,
        note: '영토가 1개일 때는 군주(' + f.ruler + ')가 직접 다스립니다 — 태수는 군주로 고정됩니다.' };
    }
    var rl = st.officers ? st.officers[f.ruler] : null;
    if (rl && rl.status === 'active' && rl.city === c.name) {
      return { locked: false, kind: 'capital', ruler: f.ruler,
        note: '군주(' + f.ruler + ')가 있는 성(치소)입니다 — 군주가 직접 다스리거나, 다른 장수를 태수로 앉힐 수 있습니다.' };
    }
    return { locked: false, kind: 'normal', ruler: f.ruler, note: '' };
  }
  /* 영토 1개 세력의 태수를 군주로 맞춘다 — 새 게임·성 점령·성을 잃은 뒤에도 규칙이 유지된다 */
  function enforceGovernance(st) {
    if (!st || !st.cities || !st.factions) return 0;
    var n = 0;
    Object.keys(st.factions).forEach(function (fid) {
      var f = st.factions[fid];
      if (!f || !f.alive) return;
      var cs = citiesOf(st, fid);
      if (cs.length !== 1) return;
      var c = cs[0];
      var rl = st.officers ? st.officers[f.ruler] : null;
      if (!rl || rl.status !== 'active' || rl.faction !== fid) return;      // 군주가 없으면 자동 임명에 맡긴다
      if (c.gov === f.ruler) return;
      c.gov = f.ruler;
      n++;
    });
    return n;
  }
  function alliesOf(st, fid) {
    var out = [];
    var al = st.allies || {};
    Object.keys(al).forEach(function (k) {
      var p = k.split(':');
      if (p.indexOf(fid) < 0) return;
      var other = p[0] === fid ? p[1] : p[0];
      var left = al[k] - st.turn;
      if (left > 0) out.push({ fid: other, months: left });
    });
    out.sort(function (a, b) { return a.months - b.months; });
    return out;
  }

  function advTalent(st, c) {
    var found = [], hidden = 0;
    (c.officers || []).forEach(function (n) {
      var o = st.officers[n];
      if (!o || o.status !== 'free' || o.faction !== null) return;
      if (o.found) found.push(n); else hidden++;
    });
    found.sort(function (a, b) {
      var A = SG3.OFF[a] || {}, B = SG3.OFF[b] || {};
      return ((B.intel || 0) + (B.pol || 0)) - ((A.intel || 0) + (A.pol || 0));
    });
    var d = '';
    if (found.length) {
      d = '이 성에 모습을 드러낸 재야의 인재가 ' + found.length + '명 있사옵니다 — ' + found.slice(0, 3).map(function (n) {
        var b = SG3.OFF[n] || {};
        return n + '(지' + (b.intel || 0) + '·정' + (b.pol || 0) + ')';
      }).join(', ') + '. 주공께서는 사자를 보내어 등용하심이 마땅하옵니다(명령력 1).';
    } else {
      d = '이 성에는 아직 이름을 드러낸 인재가 없사옵니다.';
    }
    if (hidden) d += ' 다만 아직 모습을 감춘 인재가 ' + hidden + '명 있는 듯하오니, 명령력이 남거든 수색을 보내소서 (수색은 금이 들지 아니하옵니다).';
    var pr = prisonersOf(st, st.playerFaction);
    if (pr.length) {
      d += ' 아울러 붙잡아 둔 포로 ' + pr.length + '명(' + pr.slice(0, 3).map(function (p) { return p.name; }).join(', ') +
        ')이 있사온데, 이들도 회유하여 등용할 수 있사옵니다 — 인사 → 포로 처리에서 명하소서.';
    }
    return { t: '인재 — 수색과 등용', d: d, tone: (found.length || hidden || pr.length) ? 'good' : 'info' };
  }

  function advDiplo(st, c) {
    var mine = Math.round(c.troops);
    var foes = [];
    var base = SG3.city(c.name);
    ((base && base.adj) || []).forEach(function (n) {
      var t = st.cities[n];
      if (!t || !t.owner || t.owner === st.playerFaction) return;
      if (isAlly(st, st.playerFaction, t.owner)) return;
      foes.push(t);
    });
    foes.sort(function (a, b) { return b.troops - a.troops; });
    var d = '', tone = 'info';
    if (foes.length) {
      var t0 = foes[0];
      var nm = st.factions[t0.owner] ? st.factions[t0.owner].name : '적';
      if (t0.troops > mine * 1.15) {
        tone = 'warn';
        d = '이웃 ' + nm + '의 ' + t0.name + '에 병력 ' + fmtNum(t0.troops) + '명이 있사오니, 우리 성의 ' + fmtNum(mine) +
          '명보다 많사옵니다. 주공께서는 성벽을 높이고 훈련을 올려 지키심이 맏당하옵니다. 형세가 불리하거든 동맹(금 ' + C.GOLD_ALLY + ')으로 시간을 버소서.';
      } else if (t0.troops >= mine * 0.9) {
        d = '이웃 ' + nm + '의 ' + t0.name + ' 병력이 ' + fmtNum(t0.troops) + '명이온데 우리 성의 ' + fmtNum(mine) +
          '명과 비슷하옵니다. 성벽과 훈련의 차이로 승부가 갈리오니 훈련을 올려 두소서.';
      } else {
        d = '이웃 ' + nm + '의 ' + t0.name + '은 병력이 ' + fmtNum(t0.troops) + '명뿐이라 우리 성(' + fmtNum(mine) +
          '명)보다 적사옵니다. 때를 보아 출진하심이 가하옵니다.';
      }
      if (foes.length > 1) d += ' 적과 맞닿은 성이 ' + foes.length + '곳이나 되오니 병력을 한 곳에 모으심이 낫사옵니다.';
    } else {
      d = '이 성에는 적과 맞닿은 곳이 없사옵니다.';
    }
    var al = alliesOf(st, st.playerFaction);
    if (al.length) {
      var a0 = al[0];
      var anm = st.factions[a0.fid] ? st.factions[a0.fid].name : a0.fid;
      d += ' 동맹 ' + anm + '군과의 인연이 ' + a0.months + '개월 남았사옵니다 — ' +
        (a0.months <= 3 ? '곧 끊기오니 갱신을 서두르소서.' : '지금은 유지하심이 좋사옵니다.');
    } else if (foes.length) {
      d += ' 지금은 동맹이 하나도 없사오니, 강한 이웃이 있거든 하나쯤 맺어 두소서.';
    }
    return { t: '외교 — 이웃과 동맹', d: d, tone: tone };
  }

  function advPrice(st, c) {
    var mk = pricesOf(c);
    var troops = Math.round(c.troops);
    var months = troops > 0 ? Math.floor(c.food / (troops * (C.FOOD_PER_MONTH / 1000))) : 0;
    var d = '군량 1,000석에 매입 ' + fmtNum(Math.round(mk.foodBuy * FOOD_PRICE_LOT)) + '금, 매출 ' + fmtNum(Math.round(mk.foodSell * FOOD_PRICE_LOT)) + '금이옵니다. ';
    var tone = 'info';
    var priceHigh = mk.foodBuy >= 0.068;     // 93차 — 1,000석당 68금 이상(평소 약 63금)
    var lateSummer = (st.month === 8 || st.month === 9);
    if (priceHigh) {
      tone = 'warn';
      if (lateSummer) {
        /* 95차 — 수확 직후라도 지금 시세가 비싸면 "값이 싸옵니다" 를 붙이지 않는다 (문구 모순 제거) */
        d += '평소(약 63금)보다 비싼 장이옵니다. 수확 직후지만 지금은 값이 비싼 편이오니 내려갈 때 비축하소서.';
      } else {
        d += '평소(약 63금)보다 비싼 장이옵니다. 주공께서는 지금 사지 마시고, 값이 내려갈 때(7월 수확 뒤) 비축하소서.';
      }
    } else if (mk.foodBuy <= 0.05) {   // 93차 — 1,000석당 50금 이하
      tone = 'good';
      d += '값이 싼 때이옵니다 — 여유 금이 있거든 지금 사 두심이 이롭사옵니다.';
    } else {
      d += '값은 보통이옵니다.';
    }
    d += ' 병량 ' + fmtNum(c.food) + '석은 약 ' + (months > 90 ? '90개월 이상' : months + '개월') + '치이옵니다.';
    if (st.month >= 4 && st.month <= 6) d += ' 수확(7월) 전이오니 7월까지 버틸 양은 남겨 두소서.';
    else if (st.month === HARVEST_FOOD_MONTH) d += ' 이달에 쌀 수확이 들어오옵니다.';
    else if (lateSummer && !priceHigh) d += ' 수확 직후라 값이 싸옵니다 — 비축하기에 좋사옵니다.';
    if (troops > 0 && months < 3) d += ' 병량이 3개월치에도 미치지 못하오니 매입하시거나 매출을 줄이소서.';
    return { t: '계절과 쌀 시세', d: d, tone: tone };
  }

  function advCivic(st, c) {
    var w = [];
    var rate = taxRateOf(st, c.name);
    if (c.order <= 40) w.push('민충이 ' + c.order + '까지 떨어졌으니 민란의 조짐이옵니다 — 순찰(쌀 ' + fmtNum(patrolFood(c)) + '석)이나 세율 인하로 달래소서');
    if (rate >= 75) w.push('세율이 ' + rate + '%나 되오니 매달 민충이 떨어지옵니다');
    if (c.flood < 250) w.push('치수가 ' + c.flood + '이오니 홍수·가뭄에 약하옵니다');
    /* 95차 — 훈련도는 소수로 저장되므로 표시는 정수 반올림 (77.342… → 77) */
    if (c.train < 55) w.push('훈련이 ' + Math.round(c.train) + '에 그쳐 전투력이 낮사옵니다(훈련은 이제 무료이옵니다)');
    if (c.def < 40) w.push('방어가 ' + c.def + '이오니 성문이 얇사옵니다 — 보수로 성벽을 쌓으소서');
    if (c.troops < 4000) w.push('병력이 ' + fmtNum(c.troops) + '명뿐이오니 너무 적사옵니다');
    if (c.food < 20000) w.push('병량이 ' + fmtNum(c.food) + '석뿐이온데, 다하거든 탈영하옵니다');
    if (SG3.isRiver(c.name) && st.month >= 6 && st.month <= 8 && c.flood < 800) {
      w.push('강변의 성이온데 7·8월은 홍수철이오니 치수를 800 너머로 올려 두소서');
    }
    if (!w.length) {
      return { t: '내정·군사 경보', tone: 'good',
        d: '경보 없음이옵니다 — 민충 ' + c.order + ', 치수 ' + c.flood + ', 훈련 ' + Math.round(c.train) + ', 세율 ' + rate + '%로 성은 안정되옵니다.' };
    }
    return { t: '내정·군사 경보', d: w.join(' · ') + '.', tone: 'warn' };
  }
  function advLoyalty(st, c) {
    var f = st.factions[c.owner];
    var low = [];
    officersOf(st, c.name).forEach(function (o) {
      if (!f || o.faction !== c.owner) return;
      if (f.ruler === o.name) return;
      if (o.loyalty < 65) low.push(o.name + '(' + o.loyalty + ')');
    });
    if (!low.length) return null;
    return { t: '인사 — 충성', tone: 'warn',
      d: '마음이 떠난 장수가 있사옵니다 — ' + low.slice(0, 4).join(', ') + '. 주공께서는 포상(금 ' + C.GOLD_REWARD + ')으로 충성을 붙드심이 마땅하옵니다.' };
  }

  /* 72차 — 나라의 군사(軍師)가 있으면 천하 형세를 한 줄 보탠다 */
  function advStrategist(st, c) {
    var f = st.factions ? st.factions[c.owner] : null;
    var sn = strategistNameOf(st, c.owner);
    if (!f || !sn) return null;
    var mine = power(st, c.owner);
    var others = aliveFactions(st).filter(function (a) { return a.id !== c.owner; });
    others.sort(function (a, b) { return power(st, b.id) - power(st, a.id); });
    var top = others[0] || null;
    var d;
    if (!top) {
      d = sn + ': 사방에 우리뿐이옵니다 — 천하를 손에 넣었사옵니다.';
    } else if (power(st, top.id) > mine) {
      var second = others[1];
      d = sn + ': 지금 천하에서 가장 강한 이는 ' + top.name + '군(전력 약 ' + Math.round(power(st, top.id) / 1000) + '천)이옵니다. ' +
        '우리 전력은 약 ' + Math.round(mine / 1000) + '천 — 정면으로 맞서기보다 외교(동맹·공동 공격)로 ' +
        (second ? second.name + '군과 손을 잡으시거나, ' : '') + '우리보다 약한 이웃 성을 먼저 삼키소서.';
    } else {
      var weak = null;
      others.forEach(function (a) {
        if (isAlly(st, c.owner, a.id)) return;
        if (!weak || power(st, a.id) < power(st, weak.id)) weak = a;
      });
      d = sn + ': 지금 천하에서 우리가 가장 강하옵니다(전력 약 ' + Math.round(mine / 1000) + '천). ' +
        (weak ? weak.name + '군이 가장 약하옵니다 — ' + weak.name + ' 방면을 먼저 정리하시면 천하 통일에 가깝사옵니다.' : '남은 이웃은 모두 동맹이옵니다 — 때를 기다리소서.');
    }
    return { t: '군사 ' + sn + ' — 천하 형세', tone: 'info', d: d };
  }

  /* 참모 조언 — 명령력을 쓰지 않는다. 자격 있는 참모가 없으면 ok:false */
  function advice(st, cityName) {
    var c = st.cities[cityName];
    if (!c) return { ok: false, msg: '성 정보가 없다.' };
    var adv = advisorOf(st, cityName);
    if (!adv) {
      var bi = bestIntelOf(st, cityName, true);       // 군주는 참모가 될 수 없다
      return {
        ok: false, msg: ADVICE_NONE,
        hint: bi ? bi.name + '의 지력은 ' + bi.intel + ' — 군주를 뺀 장수 중 지력 ' + ADVISOR_INTEL + ' 이상이어야 참모가 된다.'
                 : '군주를 뺀 장수가 없어 참모를 둘 수 없다.'
      };
    }
    var items = [];
    var stAdv = advStrategist(st, c);
    if (stAdv) items.push(stAdv);
    items = items.concat([advTalent(st, c), advDiplo(st, c), advPrice(st, c), advCivic(st, c)]);
    var lo = advLoyalty(st, c);
    if (lo) items.push(lo);
    return { ok: true, advisor: adv.name, intel: adv.intel, city: cityName, items: items,
      strategist: strategistNameOf(st, c.owner) };
  }

  /* ---------- 세이브 — 슬롯 1~5 (54차에 3칸 → 5칸) ----------
     칸마다 상태(SAVE_KEYS)와 요약(META_KEYS)을 따로 둔다. 아주 옛 단일 세이브
     (samgukji3_save)와, 칸 요약이 없던 시절의 슬롯 1 세이브는 그대로 살려
     슬롯 1로 잇는다(진행이 사라지지 않는다).
     3칸 시절의 키 이름(slot1~slot3)은 그대로라서 이미 저장해 둔 1~3번 판은
     손대지 않고 그 자리에 남는다 — 4·5번만 새로 생긴다.
     META_KEY 는 마지막으로 저장한 칸의 요약 — 옛 코드·테스트가 읽는 자리. */
  var SLOT_COUNT = 5;
  var SAVE_KEYS = ['samgukji3_save_slot1', 'samgukji3_save_slot2', 'samgukji3_save_slot3',
    'samgukji3_save_slot4', 'samgukji3_save_slot5'];
  var META_KEYS = ['samgukji3_meta_slot1', 'samgukji3_meta_slot2', 'samgukji3_meta_slot3',
    'samgukji3_meta_slot4', 'samgukji3_meta_slot5'];
  var SAVE_KEY = SAVE_KEYS[0];
  var SAVE_KEY2 = SAVE_KEYS[1];
  var META_KEY = 'samgukji3_meta';
  var LEGACY_SAVE_KEY = 'samgukji3_save';
  var ACTIVE_KEY = 'samgukji3_active_slot';
  /* 84차 — ⑧ 자동저장 전용 칸: 수동 슬롯 1~5와 완전히 따로 둔다.
     매달·행동 뒤 자동저장은 오직 이 키에만 쓰고, 수동 슬롯은 사용자가 [저장]을 확인했을 때만 바뀐다. */
  var AUTO_KEY = 'samgukji3_autosave';
  var AUTO_META_KEY = 'samgukji3_autosave_meta';
  var AUTO_SLOT = 0;
  var GLORY_KEY = 'samgukji3_glory';    // 명예의 전당 — 천하통일 기록
  var CUSTOM_KEY = 'samgukji3_custom';  // 신무장 — 사용자가 만든 장수
  var CUSTOM_POINT = 400;               // 신무장 6대 능력치 합계 상한

  /* ---------- 신무장 (사용자가 만든 장수) ----------
     만든 장수는 localStorage 에 남고, 새 게임을 시작할 때 고른 성에
     재야(또는 우리 세력 장수)로 세워진다. 능력치·특기는 SG3.OFF 에도 등록해
     엔진·전투·초상화가 기존 장수와 똑같이 다룬다. */
  function customs() {
    try {
      var raw = localStorage.getItem(CUSTOM_KEY);
      var a = raw ? JSON.parse(raw) : [];
      return Object.prototype.toString.call(a) === '[object Array]' ? a : [];
    } catch (e) { return []; }
  }
  function saveCustoms(list) {
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(list || [])); return true; }
    catch (e) { return false; }
  }
  function findCustom(name) {
    var list = customs();
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].name === name) return list[i];
    return null;
  }
  function customStatSum(o) {
    var ks = ['force', 'intel', 'pol', 'charm', 'land', 'water'], t = 0;
    ks.forEach(function (k) { t += clamp(numOr(o[k], 60), 1, 100); });
    return t;
  }
  function addCustom(o) {
    if (!o || !o.name) return { ok: false, msg: '이름이 없다.' };
    if (SG3.OFF[o.name]) return { ok: false, msg: '이미 삼국지에 있는 장수 이름이다.' };
    if (findCustom(o.name)) return { ok: false, msg: '이미 만든 장수다.' };
    /* 화면에서 막더라도 여기서도 합계 400 을 넘기지 못하게 한다 */
    if (customStatSum(o) > CUSTOM_POINT) return { ok: false, msg: '능력치 합계가 ' + CUSTOM_POINT + '점을 넘는다.' };
    var list = customs();
    list.push(o);
    if (!saveCustoms(list)) return { ok: false, msg: '저장하지 못했다.' };
    return { ok: true, list: list };
  }
  function removeCustom(name) {
    var list = customs().filter(function (x) { return !x || x.name !== name; });
    saveCustoms(list);
    return list;
  }
  /* SG3.OFF 에 등록 — 이름으로 능력치·출생·특기를 읽는 모든 곳이 그대로 동작한다 */
  function registerCustom(o) {
    if (!o || !o.name) return null;
    var rec = {
      name: o.name, force: clamp(numOr(o.force, 60), 1, 100), intel: clamp(numOr(o.intel, 60), 1, 100),
      pol: clamp(numOr(o.pol, 60), 1, 100), charm: clamp(numOr(o.charm, 60), 1, 100),
      land: clamp(numOr(o.land, 60), 1, 100), water: clamp(numOr(o.water, 60), 1, 100),
      birth: Math.round(numOr(o.birth, 175)), trait: o.trait || '통솔', custom: 1,
      sex: o.sex === 'f' ? 'f' : 'm',
      portraitId: o.portraitId || '', customPortraitData: o.customPortraitData || ''
    };
    SG3.OFF[o.name] = rec;
    try {
      if (o.sex === 'f' && typeof SG3Portrait !== 'undefined' && SG3Portrait.addFemale) SG3Portrait.addFemale(o.name);
      /* 85차 — 유화풍 20종 / 직접 올린 그림을 초상화 그리개에 알린다 */
      if (typeof SG3Portrait !== 'undefined' && SG3Portrait.registerCustomPortrait) SG3Portrait.registerCustomPortrait(o.name, o);
    } catch (e) { /* 무시 */ }
    return rec;
  }
  function numOr(v, d) { var n = Number(v); return isFinite(n) ? n : d; }
  /* 새 게임 상태에 만든 장수를 앉힌다 — 고른 성에 재야(또는 우리 세력)로 */
  function applyCustoms(st) {
    var list = customs();
    if (!list.length || !st) return 0;
    var n = 0;
    list.forEach(function (o) {
      if (!o || !o.name || st.officers[o.name]) return;
      var rec = registerCustom(o);
      if (!rec) return;
      var city = (o.city && st.cities[o.city]) ? o.city : null;
      if (!city) {
        var home = SG3.homeOf(o.name);
        city = (home && st.cities[home]) ? home : SG3.CITIES[0].name;
      }
      var fid = (o.mode === 'faction' && st.cities[city].owner === st.playerFaction) ? st.playerFaction : null;
      st.officers[o.name] = {
        name: o.name, faction: fid, city: city,
        loyalty: fid ? 92 : 50,
        status: fid ? 'active' : 'free',
        acted: false, found: true, weapon: null, troops: 0,
        train: st.cities[city].train,
        /* 85차 — 초상화 정보를 세이브에도 함께 남겨 다른 기기·옛 세이브에서도 같은 얼굴 */
        sex: o.sex === 'f' ? 'f' : 'm',
        portraitId: o.portraitId || '', customPortraitData: o.customPortraitData || ''
      };
      if (st.cities[city].officers.indexOf(o.name) < 0) st.cities[city].officers.push(o.name);
      n++;
    });
    return n;
  }

  /* 85차 — 세이브를 이어 열 때 만든 장수와 초상화를 다시 붙인다.
     옛 세이브(초상화 정보 없음)는 만든 장수 목록의 성별·그림으로, 그것도 없으면 성별 기본 유화 초상화로 보인다. */
  function restoreCustomsForSave(st) {
    if (!st || !st.officers) return;
    var list = customs();
    list.forEach(function (o) {
      if (o && o.name && st.officers[o.name]) registerCustom(o);
    });
    Object.keys(st.officers).forEach(function (on) {
      var o = st.officers[on];
      if (!o) return;
      if (o.portraitId || o.customPortraitData) {
        try {
          if (typeof SG3Portrait !== 'undefined' && SG3Portrait.registerCustomPortrait) SG3Portrait.registerCustomPortrait(on, o);
        } catch (e) { /* 무시 */ }
      }
    });
  }

  /* ---------- 명예의 전당 (천하통일 기록) ---------- */
  function glory() {
    try {
      var raw = localStorage.getItem(GLORY_KEY);
      var a = raw ? JSON.parse(raw) : [];
      return Object.prototype.toString.call(a) === '[object Array]' ? a : [];
    } catch (e) { return []; }
  }
  function saveGlory(list) {
    try { localStorage.setItem(GLORY_KEY, JSON.stringify(list || [])); return true; }
    catch (e) { return false; }
  }
  /* 통일한 순간 한 번만 남긴다 (같은 세이브를 다시 열어도 중복되지 않는다) */
  function recordGlory(st) {
    if (!st || st.gloryRecorded) return null;
    var f = st.factions[st.playerFaction];
    var sc = SG3.scenario(st.scenario);
    var months = (st.year - numOr(st.startYear, st.year)) * 12 + (st.month - numOr(st.startMonth, 1)) + 1;
    if (!(months > 0)) months = 1;
    var rec = {
      scenario: st.scenario,
      title: sc ? sc.title : '',
      faction: st.playerFaction,
      factionName: f ? f.name : '',
      ruler: f ? (SG3.OFF[f.ruler] ? f.ruler : f.ruler) : '',
      year: st.year, month: st.month, months: months,
      cities: citiesOf(st, st.playerFaction).length,
      officers: (function () {
        var c = 0;
        Object.keys(st.officers).forEach(function (on) {
          var o = st.officers[on];
          if (o.faction === st.playerFaction && o.status === 'active') c++;
        });
        return c;
      })(),
      at: new Date().toISOString()
    };
    /* 78차 — 명예의 전당에서도 세력 연대기를 다시 볼 수 있게 요약을 함께 남긴다 */
    rec.chronicle = chronicleOf(st, st.playerFaction).map(function (e) {
      return { ym: e.ym, kind: e.kind, text: e.text };
    });
    if (st.mp && st.mp.on && !hotseatOn(st)) {
      var hf78 = humanFactions(st);
      if (hf78.length > 1) {
        rec.joint = hf78.map(function (fid) {
          var ff = st.factions[fid] || {};
          return (ff.name || '') + '군(' + (ff.ruler || '') + ')';
        });
      }
    }
    var list = glory();
    list.push(rec);
    if (list.length > 20) list = list.slice(list.length - 20);
    saveGlory(list);
    st.gloryRecorded = true;
    return rec;
  }

  /* 이전 버전 세이브에 없는 필드(무기·시세·편제·세율·재해 카운터)를 채워 넣는다 */
  function migrate(st) {
    if (!st) return st;
    // 세율 — 없던 시절의 세이브는 50%로 보정
    var fs = st.factions || {};
    Object.keys(fs).forEach(function (fid) {
      if (typeof fs[fid].taxRate !== 'number') fs[fid].taxRate = TAX_DEFAULT;
    });
    var cs = st.cities || {};
    /* 82차 — 군량 10배 스케일업: 10배 이전 세이브는 한 번만 옮긴다.
       · 성 군량 ×10 · 상인 시세 단가 ÷10 (1,000석당 금은 그대로) · 표식 saveFoodScale = 10.
       이미 옮긴 세이브를 다시 불러도 두 번 곱하지 않는다. */
    if (st.saveFoodScale !== 10) {
      Object.keys(cs).forEach(function (cn) {
        var c82 = cs[cn];
        if (!c82) return;
        c82.food = Math.max(0, Math.round((Number(c82.food) || 0) * 10));
        if (c82.mk) {
          c82.mk.foodBuy = round2((Number(c82.mk.foodBuy) || 0) / 10);
          c82.mk.foodSell = round2((Number(c82.mk.foodSell) || 0) / 10);
        }
      });
      st.saveFoodScale = 10;
    }
    /* 93차 — 군량 시세 3배 인하: 옛 시세(1,000석당 87금 초과)는 한 번만 ÷3 하고 새 범위로 클램프.
       이미 옮긴 세이브를 다시 불러도 두 번 나누지 않는다. */
    if (st.saveFoodPriceScale !== 3) {
      Object.keys(cs).forEach(function (cn) {
        var c93 = cs[cn];
        if (!c93 || !c93.mk) return;
        var fb93 = Number(c93.mk.foodBuy) || 0;
        if (fb93 > FOOD_PRICE_BUY_MAX) {
          fb93 = clamp(round3(fb93 / 3), FOOD_PRICE_BUY_MIN, FOOD_PRICE_BUY_MAX);
          c93.mk.foodBuy = fb93;
          c93.mk.foodSell = clamp(round3((Number(c93.mk.foodSell) || 0) / 3), 0, round3(fb93 * 0.72));
        }
      });
      st.saveFoodPriceScale = 3;
    }
    Object.keys(cs).forEach(function (cn) {
      var c = cs[cn];
      // 인구 — 없던 시절의 세이브는 도시 기본 인구로 채운다
      if (!(typeof c.pop === 'number' && c.pop > 0)) {
        var bc = SG3.city(cn);
        c.pop = Math.round(bc && bc.pop ? bc.pop : basePop(c.land || 400, c.comm || 400));
      }
      if (c.taxRate === undefined) c.taxRate = null;
      if (typeof c.recentDraft !== 'number') c.recentDraft = 0;
      if (typeof c.recentDisaster !== 'number') c.recentDisaster = 0;
      if (c.lastDisaster === undefined) c.lastDisaster = null;
      if (typeof c.revoltLock !== 'number') c.revoltLock = 0;
      if (c.advisor === undefined) c.advisor = null;      // 63차 — 참모 임명 (옛 세이브는 없음)
    });
    /* 72차 — 군사 · 장군 (옛 세이브에는 없다) */
    Object.keys(fs).forEach(function (fid) {
      if (fs[fid].strategist === undefined) fs[fid].strategist = null;
      if (!Array.isArray(fs[fid].generals)) fs[fid].generals = [];
    });
    Object.keys(cs).forEach(function (cn) {
      var c = cs[cn];
      if (!c) return;
      if (typeof c.wounded !== 'number' || !isFinite(c.wounded) || c.wounded < 0) c.wounded = 0;
      /* 81차 — 옛 세이브(정률법): 원금 필드가 없으면 지금 남은 부상병을 원금으로 삼는다 */
      if (typeof c.woundedBase !== 'number' || !isFinite(c.woundedBase) || c.woundedBase < 0) c.woundedBase = c.wounded;
      if (c.wounded <= 0) c.woundedBase = 0;
      if (typeof c.horses !== 'number') c.horses = Math.max(10, Math.round((c.land || 400) / 14));
      if (typeof c.crossbows !== 'number') c.crossbows = Math.max(8, Math.round((c.comm || 400) / 20));
      if (typeof c.heavyCrossbows !== 'number') c.heavyCrossbows = Math.max(3, Math.round((c.comm || 400) / 55));
      if (!c.mk) c.mk = rollPrices();
      /* 위임 — 없던 세이브는 전부 직할. 목표 성을 잃은 보조 위임도 직할로 되돌린다 */
      if (!isDelegMode(c.delegate)) c.delegate = 'direct';
      if (c.delegateTarget === undefined) c.delegateTarget = null;
      if (c.delegate === 'supply') {
        var dt = c.delegateTarget ? cs[c.delegateTarget] : null;
        if (!dt || dt.owner !== c.owner || dt.name === c.name) { c.delegate = 'direct'; c.delegateTarget = null; }
      }
    });
    if (!st.pendingRevolts) st.pendingRevolts = [];
    /* 84차 — 수명 · 정전 · 반란 알림 필드 (옛 세이브 이관) */
    if (st.lifespan === undefined) st.lifespan = lifespanPref();
    if (!st.truces || typeof st.truces !== 'object') st.truces = {};
    if (Object.prototype.toString.call(st.pendingDeaths) !== '[object Array]') st.pendingDeaths = [];
    if (Object.prototype.toString.call(st.pendingRebellions) !== '[object Array]') st.pendingRebellions = [];
    ensureOfficerLifeAll(st);
    /* 85차 — 만든 장수(신무장) 등록 · 초상화 복원 (옛 세이브 포함) */
    restoreCustomsForSave(st);
    /* 관계·밀정 — 없던 시절의 세이브 */
    if (!st.relations || typeof st.relations !== 'object') st.relations = {};
    if (!st.spies || typeof st.spies !== 'object') st.spies = {};
    if (!st.hotseatSpies || typeof st.hotseatSpies !== 'object') st.hotseatSpies = {};
    if (!st.instigated || typeof st.instigated !== 'object') st.instigated = {};
    /* 76차 — 매복의 독(내응) · 난이도: 옛 세이브는 내응 없음 · 난이도 보통 */
    if (!st.ambushes || typeof st.ambushes !== 'object') st.ambushes = {};
    if (!DIFF_MODS[st.difficulty]) st.difficulty = 'normal';
    var os = st.officers || {};
    var hadAssign = {};
    Object.keys(os).forEach(function (on) {
      if (os[on].weapon === undefined) os[on].weapon = null;
      if (typeof os[on].troops !== 'number') os[on].troops = 0;
      else if (os[on].city && os[on].faction && os[on].troops > 0) hadAssign[os[on].city] = true;
      /* 훈련도 — 장수별(o.train)이 없던 세이브는 소속 성의 훈련도로 채운다 */
      if (typeof os[on].train !== 'number') os[on].train = trainOf(st, on);
    });
    /* 병력 배치 정보가 없는 옛 세이브 — 성 병력을 장수들에게 고루 맡긴 뒤 남은 병력은 예비로 둔다 */
    Object.keys(cs).forEach(function (cn) {
      var c = cs[cn];
      if (!hadAssign[cn]) autoAssignCity(st, c, 0.8);
      else normalizeCity(st, c);
    });
    if (!st.stats) st.stats = { battles: 0, wins: 0, recruited: 0, captured: 0 };
    if (!st.notices) st.notices = [];
    /* 재야 등장 기준 해 — 옛 세이브에는 없다. 시나리오 시작 해로 되돌려 채운다.
       (그래서 예전에 저장한 게임도 다음 1월에 그동안 자란 인재가 한꺼번에 등장한다) */
    if (typeof st.startYear !== 'number') {
      var sc0 = SG3.scenario(st.scenario);
      st.startYear = sc0 ? sc0.year : 190;
    }
    if (typeof st.startMonth !== 'number') {
      var sc1 = SG3.scenario(st.scenario);
      st.startMonth = sc1 ? sc1.month : 1;
    }
    if (st.gloryRecorded === undefined) st.gloryRecorded = false;
    /* 78차 — 세력 연대기: 옛 세이브는 빈 기록으로 이관한다 */
    if (Object.prototype.toString.call(st.chronicle) !== '[object Array]') st.chronicle = [];
    /* 역사 이벤트 — 없던 시절의 세이브는 빈 기록으로 채운다 */
    if (!st.eventsDone || typeof st.eventsDone !== 'object') st.eventsDone = {};
    if (!st.pendingEvents) st.pendingEvents = [];
    if (typeof st.stratBonus !== 'number') st.stratBonus = 0;
    if (st.delegationReport === undefined) st.delegationReport = null;
    /* 보물 — 없던 세이브는 살아 있는 역사적 소유자에게 배정하고, 아무도 없으면 미발견으로 둔다.
       이미 누군가 지닌 보물은 건드리지 않는다(이관은 몇 번을 해도 같은 결과). */
    initTreasures(st);
    /* 옛 세이브 — 태수가 비었거나 그 성을 떠난 장수가 태수로 남아 있으면 다시 앉힌다 */
    autoGovernors(st);
    /* 68차 — 헌제 옹립 · 세력 작위 · 관직 (구 세이브에도 오류 없이 채워 넣는다) */
    if (st.emperorCity === undefined) {
      var sc68 = SG3.scenario(st.scenario);
      st.emperorCity = (sc68 && SG3.EMPEROR_BY_SCENARIO[sc68.id]) || null;
    }
    if (!st.emperorCity || !cs[st.emperorCity]) st.emperorCity = st.emperorCity || null;
    if (st.emperorFaction === undefined) {
      st.emperorFaction = null;
      if (st.emperorCity && cs[st.emperorCity] && cs[st.emperorCity].owner) st.emperorFaction = cs[st.emperorCity].owner;
    }
    if (!st.offices || typeof st.offices !== 'object') st.offices = {};
    if (st.pendingTitle === undefined) st.pendingTitle = null;
    if (st.pendingEmperor === undefined) st.pendingEmperor = null;
    Object.keys(fs).forEach(function (fid) {
      if (typeof fs[fid].title !== 'number') fs[fid].title = eligibleTitleRank(st, fid);
      fs[fid].title = clamp(Math.round(fs[fid].title), 0, SG3.FACTION_TITLES.length - 1);
    });
    Object.keys(st.offices).forEach(function (k) {
      var od = officeDef(k), nm = st.offices[k], oo = os[nm];
      if (!od || !oo || oo.status !== 'active' || titleIdxOf(st, oo.faction) < od.title) { delete st.offices[k]; return; }
      if (officeOf(st, nm) && officeOf(st, nm).k !== k) delete st.offices[k];   // 한 사람에 관직 하나
    });
    return st;
  }

  /* ---------- 저장 칸 (슬롯) ---------- */
  function slotIdx(slot) {
    var n = typeof slot === 'number' ? slot : parseInt(slot, 10);
    if (!(n >= 1)) n = 1;
    if (n > SLOT_COUNT) n = SLOT_COUNT;
    return n - 1;
  }
  function readKey(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function writeKey(k, v) {
    try { localStorage.setItem(k, v); return true; } catch (e) { return false; }
  }
  function dropKey(k) {
    try { localStorage.removeItem(k); return true; } catch (e) { return false; }
  }
  function parseRaw(raw) {
    if (!raw) return null;
    try {
      var s = JSON.parse(raw);
      if (!s || !s.cities || !s.officers) return null;
      return s;
    } catch (e) { return null; }
  }
  /* 선택 화면에 보이는 요약 — 시나리오 이름 · 년/월 · 군주/세력명 · 보유 성 수 · 장수 수 · 저장 시각 */
  function metaOf(st, slot) {
    var sc = st ? SG3.scenario(st.scenario) : null;
    var f = (st && st.factions) ? st.factions[st.playerFaction] : null;
    var offs = 0, os = (st && st.officers) ? st.officers : {};
    Object.keys(os).forEach(function (on) {
      var o = os[on];
      if (o && o.faction === st.playerFaction && o.status === 'active') offs++;
    });
    return {
      v: 2,
      slot: slot,
      scenario: st ? st.scenario : null,
      title: sc ? sc.title : '',
      year: st ? st.year : null,
      month: st ? st.month : null,
      faction: st ? st.playerFaction : null,
      factionName: f ? f.name : '',
      ruler: f ? f.ruler : '',
      cities: st ? citiesOf(st, st.playerFaction).length : 0,
      officers: offs,
      turn: st ? st.turn : 0,
      savedAt: new Date().toISOString()
    };
  }
  function metaFromRaw(raw, slot) {
    var s = parseRaw(raw);
    if (!s) return null;
    var m = metaOf(s, slot);
    m.savedAt = null;          // 언제 저장했는지는 세이브 안에 없다
    m.derived = 1;
    return m;
  }
  function readMeta(i) {
    var raw = readKey(META_KEYS[i]);
    if (!raw) return null;
    try {
      var m = JSON.parse(raw);
      return (m && typeof m === 'object') ? m : null;
    } catch (e) { return null; }
  }
  function legacyMeta() {
    var raw = readKey(META_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  /* 마지막 저장 요약(옛 키)을 지금 있는 칸 중 가장 최근 것으로 맞춘다 */
  function syncLegacyMeta() {
    var best = null;
    for (var i = 0; i < SLOT_COUNT; i++) {
      var m = readMeta(i);
      if (!m) continue;
      if (!best || String(m.savedAt || '') > String(best.savedAt || '')) best = m;
    }
    if (best) writeKey(META_KEY, JSON.stringify(best));
    else dropKey(META_KEY);
  }
  /* 옛 세이브를 슬롯 1로 이관 — 이미 슬롯 1에 판이 있으면 건드리지 않는다 */
  function ensureSaves() {
    var old = readKey(LEGACY_SAVE_KEY);
    if (old) {
      if (!readKey(SAVE_KEYS[0])) {
        if (writeKey(SAVE_KEYS[0], old)) {
          var m0 = metaFromRaw(old, 1);
          if (m0) writeKey(META_KEYS[0], JSON.stringify(m0));
        }
      }
      if (readKey(SAVE_KEYS[0])) dropKey(LEGACY_SAVE_KEY);
    }
    /* 슬롯 1 판은 있는데 칸 요약이 없다(옛 버전) — 상태에서 요약을 만들고 옛 요약의 저장 시각을 살린다 */
    var raw1 = readKey(SAVE_KEYS[0]);
    if (raw1 && !readKey(META_KEYS[0])) {
      var mm = metaFromRaw(raw1, 1);
      var om = legacyMeta();
      if (mm && om && om.savedAt) mm.savedAt = om.savedAt;
      if (mm) writeKey(META_KEYS[0], JSON.stringify(mm));
    }
    if (!readKey(META_KEY)) syncLegacyMeta();
  }

  /* ---------- 자동 저장이 들어갈 칸 ---------- */
  function activeSlot() {
    var n = parseInt(readKey(ACTIVE_KEY), 10);
    return (n >= 1 && n <= SLOT_COUNT) ? n : 1;
  }
  function setActiveSlot(slot) {
    var n = slotIdx(slot) + 1;
    writeKey(ACTIVE_KEY, String(n));
    return n;
  }

  function save(st, slot) {
    if (!st) return false;
    var i = slotIdx(slot);
    var m = metaOf(st, i + 1);
    if (!writeKey(SAVE_KEYS[i], JSON.stringify(st))) return false;
    writeKey(META_KEYS[i], JSON.stringify(m));
    writeKey(META_KEY, JSON.stringify(m));   // 마지막 저장 칸 (옛 코드가 읽는 자리)
    setActiveSlot(i + 1);
    return true;
  }
  /* 84차 — 자동저장: 오직 AUTO_KEY 칸에만 쓴다 (수동 슬롯 1~5는 건드리지 않는다) */
  function autosave(st) {
    if (!st) return false;
    var m = metaOf(st, AUTO_SLOT);
    m.auto = true;
    if (!writeKey(AUTO_KEY, JSON.stringify(st))) return false;
    writeKey(AUTO_META_KEY, JSON.stringify(m));
    writeKey(META_KEY, JSON.stringify(m));   // 옛 코드·첫 화면이 읽는 마지막 저장 요약
    return true;
  }
  function autoMeta() {
    var raw = readKey(AUTO_META_KEY);
    if (raw) {
      try { var m = JSON.parse(raw); if (m && typeof m === 'object') return m; } catch (e) { /* 무시 */ }
    }
    var st = parseRaw(readKey(AUTO_KEY));
    if (!st) return null;
    var mm = metaOf(st, AUTO_SLOT);
    mm.savedAt = null;
    mm.derived = 1;
    writeKey(AUTO_META_KEY, JSON.stringify(mm));
    return mm;
  }
  function listAuto() {
    var raw = readKey(AUTO_KEY);
    var m = raw ? autoMeta() : null;
    var ok = !!(raw && m);
    return { slot: AUTO_SLOT, auto: true, exists: ok, meta: ok ? m : null, bytes: raw ? raw.length : 0 };
  }
  function loadAuto() {
    var s = parseRaw(readKey(AUTO_KEY));
    return s ? migrate(s) : null;
  }
  function deleteAuto() {
    dropKey(AUTO_KEY);
    dropKey(AUTO_META_KEY);
    var lg = legacyMeta();
    if (lg && Number(lg.slot) === AUTO_SLOT) dropKey(META_KEY);
    syncLegacyMeta();
    return !readKey(AUTO_KEY);
  }
  function load(slot) {
    var i = slotIdx(slot);
    var s = parseRaw(readKey(SAVE_KEYS[i]));
    if (!s) return null;
    return migrate(s);
  }
  /* 칸 하나의 요약 — 없으면 세이브에서 만들어 준다 */
  function slotMeta(slot) {
    var i = slotIdx(slot);
    var m = readMeta(i);
    if (m) return m;
    var raw = readKey(SAVE_KEYS[i]);
    if (!raw) return null;
    m = metaFromRaw(raw, i + 1);
    if (m) writeKey(META_KEYS[i], JSON.stringify(m));
    return m;
  }
  /* 슬롯 1~5 현황 — [{slot, exists, meta, bytes}, ...] */
  function listSaves() {
    ensureSaves();
    var out = [];
    for (var i = 0; i < SLOT_COUNT; i++) {
      var raw = readKey(SAVE_KEYS[i]);
      var m = slotMeta(i + 1);
      var ok = !!(raw && m);
      out.push({ slot: i + 1, exists: ok, meta: ok ? m : null, bytes: raw ? raw.length : 0 });
    }
    return out;
  }
  function meta(slot) {
    if (slot !== undefined && slot !== null) return slotMeta(slot);
    var lg = legacyMeta();
    if (lg) return lg;
    var saves = listSaves(), best = null;
    saves.forEach(function (s) {
      if (!s.exists) return;
      if (!best || String(s.meta.savedAt || '') > String(best.savedAt || '')) best = s.meta;
    });
    return best;
  }
  function deleteSave(slot) {
    var i = slotIdx(slot);
    dropKey(SAVE_KEYS[i]);
    dropKey(META_KEYS[i]);
    var lg = legacyMeta();
    if (lg && Number(lg.slot) === i + 1) dropKey(META_KEY);
    syncLegacyMeta();
    return !readKey(SAVE_KEYS[i]);
  }
  function clearSave(slot) { return deleteSave(slot); }

  /* 89차 N2 — 저장 파일 백업(JSON) 검사·복원. 내보내기 파일 {app,kind,version,exportedAt,meta,state} 또는
     옛 형식의 세이브 JSON 그대로도 받는다. 손상·다른 파일은 ok:false 와 사유를 돌려준다. */
  function parseBackup(text) {
    if (typeof text !== 'string' || !text.length) return { ok: false, msg: '빈 파일이다.' };
    if (text.length > 5 * 1024 * 1024) return { ok: false, msg: '파일이 너무 크다 (5MB 초과).' };
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, msg: 'JSON 파일이 아니다.' }; }
    if (!obj || typeof obj !== 'object') return { ok: false, msg: '저장 파일이 아니다.' };
    var s = obj.state || obj.save || obj;
    if (!s || typeof s !== 'object' || !s.cities || typeof s.cities !== 'object' || !s.officers || typeof s.officers !== 'object' || !s.factions || typeof s.factions !== 'object') {
      return { ok: false, msg: '삼국지 : 패자의 길 저장 파일이 아니다 (도시·장수·세력 정보가 없다).' };
    }
    if (!SG3.scenario(s.scenario)) return { ok: false, msg: '알 수 없는 시나리오 번호다: ' + s.scenario };
    if (!s.factions[s.playerFaction]) return { ok: false, msg: '플레이어 세력 정보가 없다.' };
    if (!isFinite(Number(s.year)) || !isFinite(Number(s.month)) || Number(s.year) < 180 || Number(s.year) > 400) {
      return { ok: false, msg: '연도·월 정보가 올바르지 않다.' };
    }
    var names = Object.keys(s.cities);
    if (!names.length) return { ok: false, msg: '도시가 하나도 없다.' };
    var bad = null;
    for (var i = 0; i < names.length && !bad; i++) {
      var c = s.cities[names[i]];
      if (!c || typeof c !== 'object') { bad = names[i]; break; }
      for (var k in c) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') { bad = names[i]; break; }
      }
    }
    if (bad) return { ok: false, msg: '도시 정보가 손상됐다: ' + bad };
    var mig;
    try { mig = migrate(JSON.parse(JSON.stringify(s))); } catch (e2) { return { ok: false, msg: '저장을 되살리는 중 오류가 났다: ' + e2 }; }
    if (!mig || !mig.factions || !mig.factions[mig.playerFaction]) return { ok: false, msg: '플레이어 세력이 없다.' };
    var sc = SG3.scenario(mig.scenario);
    var mm = metaOf(mig, 1);
    mm.title = sc ? sc.title : mm.title;
    mm.savedAt = (obj && obj.exportedAt) ? obj.exportedAt : new Date().toISOString();
    return { ok: true, state: mig, meta: mm };
  }

  /* ============================================================
     68차 — ② 헌제 옹립 · 세력 작위 · 관직 / ③ 인연·원수 / ⑤ 설전 3합
     ============================================================ */
  var EMPEROR_BONUS = SG3.EMPEROR_BONUS || { cmd: 1, hire: 10, tax: 0.05, order: 1, diplo: 2 };
  var OFFICER_CAP_BASE = 10000;      // 72차 — 직위 없는 일반 장수의 최대 병력 상한 (12,000 → 10,000)
  var TITLE_PROMO_ORDER = 5;         // 승격 즉시 그 세력 모든 성의 민충 +5
  var TITLE_PROMO_LOYAL = 5;         // 승격 즉시 그 세력 모든 장수의 충성 +5

  function emperorCityOf(st) {
    if (!st) return null;
    if (st.emperorCity !== undefined) return st.emperorCity;
    var sc = SG3.scenario(st.scenario);
    return (sc && SG3.EMPEROR_BY_SCENARIO && SG3.EMPEROR_BY_SCENARIO[sc.id]) || null;
  }
  function emperorInfo(st) {
    var city = emperorCityOf(st);
    var fid = st && st.emperorFaction ? st.emperorFaction : null;
    var f = fid && st.factions ? st.factions[fid] : null;
    var holder = (city && st.cities && st.cities[city]) ? st.cities[city].owner : null;
    var live = !!(city && f && f.alive);
    return {
      name: SG3.EMPEROR_NAME || '헌제',
      city: city || null,
      faction: live ? fid : null,
      factionName: live ? f.name : null,
      holder: holder || null,
      isPlayer: !!(live && fid === st.playerFaction),
      bonus: live ? EMPEROR_BONUS : null
    };
  }
  /* 성 주인이 바뀌었을 때 — 헌제 소재 성을 점령하면 그 세력이 헌제를 옹립한다 */
  function checkEmperor(st, cityName) {
    var ec = emperorCityOf(st);
    if (!ec || cityName !== ec) return null;
    var c = st.cities[ec];
    if (!c || !c.owner) return null;
    if (st.emperorFaction === c.owner) return null;
    var prev = st.emperorFaction || null;
    st.emperorFaction = c.owner;
    var f = st.factions[c.owner];
    var nm = f ? f.name : c.owner;
    addLog(st, '👑 ' + nm + '군이 ' + ec + '에서 헌제를 옹립했다 — 명분·외교·조정 보너스(명령력 +' +
      EMPEROR_BONUS.cmd + ' · 등용 +' + EMPEROR_BONUS.hire + ' · 세입 +' + Math.round(EMPEROR_BONUS.tax * 100) +
      '% · 민충 +' + EMPEROR_BONUS.order + '/월 · 호감도 +' + EMPEROR_BONUS.diplo + '/월)');
    if (c.owner === st.playerFaction) {
      notice(st, '👑 헌제를 옹립했다! — 명령력 +' + EMPEROR_BONUS.cmd + ' · 등용 +' + EMPEROR_BONUS.hire +
        '% · 세입 +' + Math.round(EMPEROR_BONUS.tax * 100) + '% · 민충 +' + EMPEROR_BONUS.order + '/월 · 호감도 +' + EMPEROR_BONUS.diplo + '/월');
      st.pendingEmperor = { city: ec, prev: prev };
    }
    /* 78차 — 세력 연대기: 헌제 옹립 */
    if (isHumanFaction(st, c.owner)) {
      chronAdd(st, c.owner, 'emperor', ec + '에서 헌제를 옹립하다 — 奉天子以令不臣', 6);
    }
    return st.emperorFaction;
  }

  /* ---------- 세력 작위 ---------- */
  function titleIdxOf(st, fid) {
    var f = st && st.factions ? st.factions[fid] : null;
    var i = f && typeof f.title === 'number' ? f.title : 0;
    return clamp(Math.round(i), 0, SG3.FACTION_TITLES.length - 1);
  }
  function factionTitle(st, fid) { return SG3.FACTION_TITLES[titleIdxOf(st, fid)]; }
  function eligibleTitleRank(st, fid) {
    var n = citiesOf(st, fid).length;
    var p = power(st, fid);
    var rank = 0;
    SG3.FACTION_TITLES.forEach(function (t, i) {
      if (n >= t.cities && p >= t.power) rank = i;
    });
    return rank;
  }
  function nextTitleInfo(st, fid) {
    var cur = titleIdxOf(st, fid);
    var nxt = cur + 1 < SG3.FACTION_TITLES.length ? SG3.FACTION_TITLES[cur + 1] : null;
    var n = citiesOf(st, fid).length, p = power(st, fid);
    return {
      cur: SG3.FACTION_TITLES[cur], next: nxt, cities: n, power: p,
      can: !!nxt && n >= nxt.cities && p >= nxt.power
    };
  }
  /* 작위 + 헌제 보너스 합산 */
  function factionBuff(st, fid) {
    var t = factionTitle(st, fid);
    var emp = (fid && st && st.emperorFaction === fid && emperorCityOf(st)) ? EMPEROR_BONUS : null;
    return {
      cmd: (t.cmd || 0) + (emp ? emp.cmd : 0),
      hire: (t.hire || 0) + (emp ? emp.hire : 0),
      tax: (t.tax || 0) + (emp ? emp.tax : 0),
      order: (t.order || 0) + (emp ? emp.order : 0),
      morale: (t.morale || 0),
      diplo: (emp ? emp.diplo : 0)
    };
  }
  /* 달이 바뀌거나 성을 빼앗을 때 — 조건을 넘은 세력을 승격시킨다 */
  function checkTitles(st) {
    var promoted = [];
    aliveFactions(st).forEach(function (f) {
      var cur = titleIdxOf(st, f.id);
      var want = eligibleTitleRank(st, f.id);
      if (want <= cur) return;
      f.title = want;
      var t = SG3.FACTION_TITLES[want];
      /* 세력 전체 즉시 버프 — 민충·충성 */
      citiesOf(st, f.id).forEach(function (c) { c.order = clamp(c.order + TITLE_PROMO_ORDER, 0, 100); });
      Object.keys(st.officers || {}).forEach(function (n) {
        var o = st.officers[n];
        if (o && o.status === 'active' && o.faction === f.id) o.loyalty = clamp(o.loyalty + TITLE_PROMO_LOYAL, 0, 100);
      });
      var msg = '🏛 ' + f.name + '군이 「' + t.n + '」(' + t.han + ')에 올랐다! — ' + t.desc +
        ' · 전 성 민충 +' + TITLE_PROMO_ORDER + ' · 전 장수 충성 +' + TITLE_PROMO_LOYAL;
      addLog(st, msg);
      promoted.push({ fid: f.id, rank: want, title: t });
      if (f.id === st.playerFaction) {
        notice(st, '🏛 세력이 「' + t.n + '」에 올랐다! — ' + t.desc);
        st.pendingTitle = { rank: want, title: t };
      }
      /* 78차 — 세력 연대기: 작위 승격 */
      if (isHumanFaction(st, f.id)) {
        chronAdd(st, f.id, 'title', '「' + t.n + '」(' + t.han + ')에 오르다 — ' + t.desc, 5);
      }
    });
    return promoted;
  }
  function popPendingTitle(st) {
    if (!st || !st.pendingTitle) return null;
    var p = st.pendingTitle;
    st.pendingTitle = null;
    return p;
  }
  function popPendingEmperor(st) {
    if (!st || !st.pendingEmperor) return null;
    var p = st.pendingEmperor;
    st.pendingEmperor = null;
    return p;
  }

  /* ---------- 관직 ---------- */
  function officeDef(k) {
    var out = null;
    (SG3.OFFICES || []).forEach(function (o) { if (o.k === k) out = o; });
    return out;
  }
  function officeState(st) {
    if (!st.offices || typeof st.offices !== 'object') st.offices = {};
    return st.offices;
  }
  function officeOf(st, name) {
    var os = officeState(st);
    var ks = Object.keys(os);
    for (var i = 0; i < ks.length; i++) if (os[ks[i]] === name) return officeDef(ks[i]);
    return null;
  }
  function officeHolder(st, k) {
    var os = officeState(st);
    return os[k] || null;
  }
  function officesUnlocked(st, fid) {
    var rank = titleIdxOf(st, fid);
    return (SG3.OFFICES || []).filter(function (o) { return o.title <= rank; });
  }
  /* 72차 — 장수 1명의 최대 병력 상한 = 직위 상한(군주 20,000 / 군사·태수 15,000 / 장군 14,000 / 참모 12,000 / 일반 10,000)
     + 68차 조정 관직의 증원(표기장군 +1,500 등). 여러 직위를 겸하면 가장 높은 직위 상한 하나만 적용한다. */
  function officerCap(st, name) {
    var o = officeOf(st, name);
    return postCap(st, name) + (o ? o.maxTroops : 0);
  }
  function grantOffice(st, name, officeKey) {
    var off = officeDef(officeKey);
    if (!off) return fail('없는 관직이다.');
    var o = st.officers ? st.officers[name] : null;
    if (!o || o.status !== 'active' || o.faction !== st.playerFaction) return fail('우리 세력의 장수만 관직에 오를 수 있다.');
    var rank = titleIdxOf(st, st.playerFaction);
    if (off.title > rank) {
      var need = SG3.FACTION_TITLES[off.title];
      return fail('작위가 낮아 ' + off.n + '을(를) 수여할 수 없다. (필요: ' + need.n + ' — 성 ' + need.cities + '개 · 전력 ' + fmtNum(need.power) + ' 이상)');
    }
    var os = officeState(st);
    var holder = os[officeKey];
    if (holder && holder !== name) return fail(off.n + '은(는) 이미 ' + holder + '이(가) 맡고 있다. 먼저 그를 해임하라.');
    if (holder === name) return fail(name + '은(는) 이미 ' + off.n + '이다.');
    var prev = officeOf(st, name);
    if (prev) delete os[prev.k];
    os[officeKey] = name;
    var loyBefore = o.loyalty;
    o.loyalty = clamp(o.loyalty + off.loyalty, 0, 100);
    var cap = officerCap(st, name);
    var msg = '🎖 ' + name + '에게 「' + off.n + '」(' + off.han + ')을(를) 수여했다 — 최대 병력 상한 ' + fmtNum(cap) +
      ' (+' + fmtNum(off.maxTroops) + ') · 충성 +' + (o.loyalty - loyBefore) + ' (현재 ' + o.loyalty + ')' +
      (prev ? ' · 이전 관직 ' + prev.n + '은(는) 내려놓았다' : '');
    return { ok: true, msg: msg, office: off, cap: cap, loyalty: o.loyalty };
  }
  function dismissOffice(st, name) {
    var prev = officeOf(st, name);
    if (!prev) return fail(name + '은(는) 관직이 없다.');
    delete officeState(st)[prev.k];
    return { ok: true, msg: '🎖 ' + name + '에게서 「' + prev.n + '」을(를) 거두었다.' };
  }

  /* ============================================================
     72차 — 임명 직위(태수 · 참모 · 장군 · 군사)와 직위별 병력 상한
     · 일반 10,000 / 참모 12,000 / 장군 14,000 / 태수 15,000 / 군사 15,000 / 군주 20,000
     · 68차 조정 관직 증원은 직위 상한에 더한다(관직이 없으면 정확히 위 수치).
     · 군사 — 세력당 1명(바꾸면 교체), 지력 85↑ & 정치 70↑ (군주 제외)
     · 장군 — 조건을 갖춘 자 여러 명, 무력 80↑ 또는 무력+지력 155↑ (군주 제외)
     ============================================================ */
  var GENERAL_FORCE_MIN = 80;
  var GENERAL_SUM_MIN = 155;
  var STRATEGIST_INTEL = 85;
  var STRATEGIST_POL = 70;
  var POST_CAP = { none: 10000, advisor: 12000, general: 14000, gov: 15000, strategist: 15000, ruler: 20000 };
  var POST_LABEL = { none: '일반 장수', advisor: '참모', general: '장군', gov: '태수', strategist: '군사', ruler: '군주' };
  function factionGenerals(st, fid) {
    var f = st && st.factions ? st.factions[fid] : null;
    return f && Array.isArray(f.generals) ? f.generals : [];
  }
  function generalEligible(st, name) {
    var o = st && st.officers ? st.officers[name] : null;
    if (!o || o.status !== 'active') return false;
    var f = st.factions ? st.factions[o.faction] : null;
    if (f && f.ruler === name) return false;
    var force = effStat(st, name, 'force'), intel = effStat(st, name, 'intel');
    return force >= GENERAL_FORCE_MIN || (force + intel) >= GENERAL_SUM_MIN;
  }
  /* 자격을 갖춘 장군 후보 — includeCurrent 면 이미 장군인 사람도 'current' 로 함께 돌려준다 */
  function generalCandidates(st, fid, includeCurrent) {
    var out = [], f = st.factions ? st.factions[fid] : null;
    var cur = factionGenerals(st, fid);
    factionOfficers(st, fid).forEach(function (o) {
      if (f && f.ruler === o.name) return;
      if (!generalEligible(st, o.name)) return;
      var isCur = cur.indexOf(o.name) >= 0;
      if (isCur && !includeCurrent) return;
      var force = effStat(st, o.name, 'force'), intel = effStat(st, o.name, 'intel');
      out.push({ name: o.name, force: force, intel: intel, sum: force + intel, current: isCur });
    });
    out.sort(function (a, b) {
      if (b.force !== a.force) return b.force - a.force;
      if (b.intel !== a.intel) return b.intel - a.intel;
      return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
    });
    return out;
  }
  /* 지금 우리 세력의 장군으로 남아 있는 사람(현역 · 같은 세력 · 군주 아님) */
  function generalsOf(st, fid) {
    var f = st.factions ? st.factions[fid] : null;
    if (!f) return [];
    var out = [];
    factionGenerals(st, fid).forEach(function (n) {
      var o = st.officers ? st.officers[n] : null;
      if (!o || o.status !== 'active' || o.faction !== fid) return;
      if (f.ruler === n) return;
      out.push(n);
    });
    return out;
  }
  function strategistNameOf(st, fid) {
    var f = st && st.factions ? st.factions[fid] : null;
    var n = f ? f.strategist : null;
    if (!n) return null;
    var o = st.officers ? st.officers[n] : null;
    if (!o || o.status !== 'active' || o.faction !== fid || f.ruler === n) return null;
    return n;
  }
  function strategistOf(st, fid) {
    var n = strategistNameOf(st, fid);
    return n ? officerObj(st, n) : null;
  }
  /* 군사 임명 자격자 — 지력 85↑ & 정치 70↑ (군주 제외, 현재 군사는 제외) */
  function strategistCandidates(st, fid) {
    var out = [], f = st.factions ? st.factions[fid] : null;
    var cur = strategistNameOf(st, fid);
    factionOfficers(st, fid).forEach(function (o) {
      if (f && f.ruler === o.name) return;
      if (o.name === cur) return;
      var intel = effStat(st, o.name, 'intel'), pol = effStat(st, o.name, 'pol');
      if (intel < STRATEGIST_INTEL || pol < STRATEGIST_POL) return;
      out.push({ name: o.name, intel: intel, pol: pol });
    });
    out.sort(function (a, b) {
      if (b.intel !== a.intel) return b.intel - a.intel;
      if (b.pol !== a.pol) return b.pol - a.pol;
      return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
    });
    return out;
  }
  /* 이 장수가 지금 가진 직위 목록 (key) — 군주가 있으면 'ruler' 하나 */
  function postsOf(st, name) {
    var out = [];
    var o = st && st.officers ? st.officers[name] : null;
    if (!o || o.status !== 'active' || !o.faction || !st.factions || !st.factions[o.faction]) return out;
    var f = st.factions[o.faction];
    if (f.ruler === name) { out.push('ruler'); return out; }
    var c = o.city && st.cities ? st.cities[o.city] : null;
    if (c && c.owner === o.faction && c.gov === name) out.push('gov');
    if (c && c.owner === o.faction && advisorNameOf(st, c.name) === name) out.push('advisor');
    if (strategistNameOf(st, o.faction) === name) out.push('strategist');
    if (factionGenerals(st, o.faction).indexOf(name) >= 0) out.push('general');
    return out;
  }
  /* 직위만의 병력 상한 (68차 관직 증원 제외) */
  function postCap(st, name) {
    var ps = postsOf(st, name), cap = OFFICER_CAP_BASE;
    ps.forEach(function (k) { if (POST_CAP[k] > cap) cap = POST_CAP[k]; });
    return cap;
  }
  function postLabels(st, name) {
    var ps = postsOf(st, name);
    if (!ps.length) return ['일반 장수'];
    return ps.map(function (k) { return POST_LABEL[k] || k; });
  }

  /* ---------- ③ 인연 · 원수 관계 조회 ---------- */
  function bondsOf(name) {
    var out = [];
    (SG3.BONDS || []).forEach(function (g) { if (g.members.indexOf(name) >= 0) out.push(g); });
    return out;
  }
  function rivalsOf(name) {
    var out = [];
    (SG3.RIVALS || []).forEach(function (r) {
      if (r.a === name) out.push({ name: r.b, line: r.line, a: r.a, b: r.b });
      else if (r.b === name) out.push({ name: r.a, line: r.line, a: r.a, b: r.b });
    });
    return out;
  }
  function bondBetween(a, b) {
    if (!a || !b || a === b) return null;
    var list = SG3.BONDS || [];
    for (var i = 0; i < list.length; i++) {
      var m = list[i].members;
      if (m.indexOf(a) >= 0 && m.indexOf(b) >= 0) return list[i];
    }
    return null;
  }
  function rivalBetween(a, b) {
    if (!a || !b || a === b) return null;
    var list = SG3.RIVALS || [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if ((r.a === a && r.b === b) || (r.a === b && r.b === a)) return r;
    }
    return null;
  }

  /* ============================================================
     ⑤ 설전(舌戰) 3합 — 대의(大義) > 위압(威壓) > 이해(利害) > 대의
     지력·매력 차이(edge)가 매 합 점수에 더해지고, 3합 합산 마진으로 승패.
     ============================================================ */
  var DEBATE_ROUNDS = 3;
  var DEBATE_CARD_KEYS = ['daeui', 'rihae', 'wiap'];
  var DEBATE_CARD_INFO = {
    daeui: { k: 'daeui', n: '대의', han: '大義', e: '⚖', beats: 'wiap',
      desc: '의로움으로 상대를 꺾는다 — 위압에 강하다' },
    rihae: { k: 'rihae', n: '이해', han: '利害', e: '💰', beats: 'daeui',
      desc: '이득과 손해를 따져 흔든다 — 대의에 강하다' },
    wiap: { k: 'wiap', n: '위압', han: '威壓', e: '🔥', beats: 'rihae',
      desc: '기세로 짓눌러 굴복시킨다 — 이해에 강하다' }
  };
  /* 승리 시 보정 — hire/ally 는 성공률(%p), gift 는 호감도. margin >= instant 면 즉시 성사 */
  var DEBATE_BONUS = {
    hire: { win: 45, draw: 15, lose: -10, instant: 18 },
    ally: { win: 35, draw: 12, lose: -10, instant: 18 },
    gift: { win: 10, draw: 4, lose: 0, instant: 0 },
    /* 84차 — 정전·항복 권고 설전 */
    truce: { win: 35, draw: 12, lose: -10, instant: 18 },
    surrender: { win: 30, draw: 10, lose: -10, instant: 18 }
  };
  function debateBeats(a, b) {
    var ia = DEBATE_CARD_INFO[a], ib = DEBATE_CARD_INFO[b];
    return !!(ia && ib && ia.beats === b);
  }
  function debateRps(a, b) {
    if (a === b) return 0;
    if (debateBeats(a, b)) return 1;
    if (debateBeats(b, a)) return -1;
    return 0;
  }
  function debateGradeOf(result, margin) {
    if (result === 'win') return margin >= 18 ? '대승' : (margin >= 10 ? '승' : '신승');
    if (result === 'lose') return margin <= -18 ? '대패' : (margin <= -10 ? '패' : '석패');
    return '무승부';
  }
  function hashName(s) {
    var h = 0;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 99991;
    return h;
  }
  function debateLineOf(name, moment, round) {
    var tbl = SG3.DEBATE_LINES || {};
    var set = tbl[name] || tbl._pool;
    var pool = (set && set[moment]) || (tbl._pool && tbl._pool[moment]) || ['…'];
    if (!pool.length) return '';
    return pool[(hashName(name) + (round || 0)) % pool.length];
  }
  function debateStart(st, opts) {
    opts = opts || {};
    var my = officerObj(st, opts.myName), foe = officerObj(st, opts.foeName);
    if (!my || !foe) return null;
    var myStat = (my.intel || 0) + (my.charm || 0);
    var foeStat = (foe.intel || 0) + (foe.charm || 0);
    var edge = clamp(Math.round((myStat - foeStat) / 20), -4, 4) +
      (my.trait === '설전' ? 2 : 0) - (foe.trait === '설전' ? 2 : 0);
    edge = clamp(edge, -6, 6);
    var ds = {
      kind: opts.kind || 'hire', myName: my.name, foeName: foe.name,
      myIntel: my.intel, myCharm: my.charm, foeIntel: foe.intel, foeCharm: foe.charm,
      myStat: myStat, foeStat: foeStat, edge: edge,
      round: 0, maxRounds: DEBATE_ROUNDS, myScore: 0, foeScore: 0, margin: 0,
      history: [], over: false, result: null, grade: null,
      myCard: null, foeCard: null, roundResult: null,
      foeLine: debateLineOf(foe.name, 'open', 0),
      cards: DEBATE_CARD_KEYS.slice()
    };
    return ds;
  }
  function debateFoeCard(ds, round) {
    var r = Math.random();
    var idx = Math.floor(r * DEBATE_CARD_KEYS.length);
    if (idx < 0) idx = 0;
    if (idx >= DEBATE_CARD_KEYS.length) idx = DEBATE_CARD_KEYS.length - 1;
    return DEBATE_CARD_KEYS[idx];
  }
  function debatePlay(ds, card) {
    if (!ds) return { ok: false, msg: '설전이 없다.' };
    if (ds.over) return { ok: false, msg: '설전이 이미 끝났다.' };
    if (!DEBATE_CARD_INFO[card]) return { ok: false, msg: '논리를 골라라.' };
    ds.round++;
    var foeCard = debateFoeCard(ds, ds.round);
    var w = debateRps(card, foeCard);
    var delta = w * 10 + ds.edge;
    if (delta > 0) ds.myScore += delta;
    else if (delta < 0) ds.foeScore += -delta;
    ds.margin = ds.myScore - ds.foeScore;
    ds.myCard = card; ds.foeCard = foeCard;
    var rr = {
      round: ds.round, myCard: card, foeCard: foeCard, w: w, delta: delta,
      myCardInfo: DEBATE_CARD_INFO[card], foeCardInfo: DEBATE_CARD_INFO[foeCard],
      myLine: debateLineOf(ds.myName, w > 0 ? 'win' : (w < 0 ? 'lose' : 'draw'), ds.round),
      foeLine: debateLineOf(ds.foeName, w > 0 ? 'lose' : (w < 0 ? 'win' : 'draw'), ds.round)
    };
    ds.history.push(rr);
    ds.roundResult = rr;
    if (ds.round >= ds.maxRounds) {
      ds.over = true;
      ds.result = ds.margin > 0 ? 'win' : (ds.margin < 0 ? 'lose' : 'draw');
      ds.grade = debateGradeOf(ds.result, ds.margin);
    }
    return { ok: true, round: rr, over: ds.over, result: ds.result || null, margin: ds.margin, grade: ds.grade || null, session: ds };
  }
  function debateBonusFor(kind, ds) {
    if (!ds || !ds.over || !ds.result) return { result: null, chance: 0, relation: 0, instant: false, grade: null, margin: 0 };
    var table = DEBATE_BONUS[kind] || DEBATE_BONUS.hire;
    var chance = ds.result === 'win' ? table.win : (ds.result === 'draw' ? table.draw : table.lose);
    var instant = ds.result === 'win' && table.instant > 0 && ds.margin >= table.instant;
    return {
      result: ds.result, grade: ds.grade || debateGradeOf(ds.result, ds.margin), margin: ds.margin,
      chance: chance, relation: kind === 'gift' ? chance : 0, instant: instant
    };
  }
  /* UI 가 perform 에 넘긴 설전 결과({result, grade, margin}) → 보정 */
  function debateFromParam(kind, d) {
    if (!d || !d.result) return null;
    if (d.result !== 'win' && d.result !== 'lose' && d.result !== 'draw') return null;
    var margin = typeof d.margin === 'number' ? d.margin : 0;
    var grade = d.grade || debateGradeOf(d.result, margin);
    var table = DEBATE_BONUS[kind] || DEBATE_BONUS.hire;
    var chance = d.result === 'win' ? table.win : (d.result === 'draw' ? table.draw : table.lose);
    return {
      result: d.result, grade: grade, margin: margin, chance: chance,
      relation: kind === 'gift' ? chance : 0,
      instant: d.result === 'win' && table.instant > 0 && margin >= table.instant
    };
  }

  /* ---------- 공개 ---------- */
  return {
    C: C,
    CITY_ACTIONS: CITY_ACTIONS,
    CREW_ACTIONS: CREW_ACTIONS,
    CREW_MAX: C.CREW_MAX,
    /* 63차 — 내정 금 투입 3단계 (소·보통·집중) */
    DEV_LEVELS: DEV_LEVELS,
    DEV_DEFAULT_LEVEL: DEV_DEFAULT_LEVEL,
    devLevelByKey: devLevelByKey,
    devLevelOf: devLevelOf,
    devBaseCost: devBaseCost,
    devGoldCost: devGoldCost,
    devGainAt: devGainAt,
    devPlan: devPlan,
    DEV_GAIN: DEV_GAIN,
    TRAIN_GAIN: TRAIN_GAIN,
    trainHelperBonus: trainHelperBonus,   /* 94차 — 합동 조련 보조 (+1~2, 합계 최대 +2) */
    crewGain: crewGain,
    /* 76차 — 난이도(하·중·상) · 매복의 독(내응) */
    DIFFICULTIES: DIFFICULTIES,
    DIFF_MODS: DIFF_MODS,
    difficultyOf: difficultyOf,
    diffMods: diffMods,
    difficultyLabel: difficultyLabel,
    playerCost: playerCost,
    playerFoodCost: playerFoodCost,
    playerDevGain: playerDevGain,
    ambushState: ambushState,
    ambushOf: ambushOf,
    ambushChance: ambushChance,
    releaseAmbush: releaseAmbush,
    tickAmbushes: tickAmbushes,
    DEF_MAX: C.DEF_MAX,
    LAND_MAX: C.LAND_MAX,
    COMM_MAX: C.COMM_MAX,
    FLOOD_MAX: C.FLOOD_MAX,
    DEV_MAX: C.DEV_MAX,
    ORDER_MAX: C.ORDER_MAX,
    newGame: newGame,
    citiesOf: citiesOf,
    officersOf: officersOf,
    playableOfficersOf: playableOfficersOf,
    factionPlayableCount: factionPlayableCount,
    troopsOf: troopsOf,
    troopsOf: troopsOf,
    trainOf: trainOf,
    setTrain: setTrain,
    blendTrain: blendTrain,
    seedTrain: seedTrain,
    assignTroops: assignTroops,
    TRAIN_DEFAULT: C.TRAIN_DEFAULT,
    RECRUIT_TRAIN: C.RECRUIT_TRAIN,
    assignedOf: assignedOf,
    reserveOf: reserveOf,
    cityTrainAvg: cityTrainAvg,
    normalizeCity: normalizeCity,
    autoAssignCity: autoAssignCity,
    officerObj: officerObj,
    rulerOf: rulerOf,
    commandPoints: commandPoints,
    aliveFactions: aliveFactions,
    humanFactions: humanFactions,
    isHumanFaction: isHumanFaction,
    power: power,
    isAlly: isAlly,
    setAlly: setAlly,
    relation: relation,
    addLog: addLog,
    perform: perform,
    rewardExecutor: rewardExecutor,
    appointExecutor: appointExecutor,
    appointActorCheck: appointActorCheck,
    hireChance: hireChance,
    defectTroopRatio: defectTroopRatio,
    battlePlan: battlePlan,
    /* 출진 지참 물자 (51차) */
    sortieSuggest: sortieSuggest,
    takeSortieSupply: takeSortieSupply,
    applyBattleResult: applyBattleResult,
    endTurn: endTurn,
    /* 99차 — 패스 앤 플레이(핫시트) */
    hotseatOn: hotseatOn,
    isHotseatFaction: isHotseatFaction,
    hotseatPlayers: hotseatPlayers,
    hotseatAlive: hotseatAlive,
    hotseatCurrentIdx: hotseatCurrentIdx,
    hotseatSync: hotseatSync,
    hotseatFirstPlayer: hotseatFirstPlayer,
    hotseatIsLast: hotseatIsLast,
    hotseatAdvance: hotseatAdvance,
    hotseatSave: hotseatSave,
    hotseatLoad: hotseatLoad,
    hotseatSaveInfo: hotseatSaveInfo,
    hotseatDelete: hotseatDelete,
    hotseatMetaOf: hotseatMetaOf,
    HOTSEAT_KEY: HOTSEAT_KEY,
    HOTSEAT_META_KEY: HOTSEAT_META_KEY,
    completeMonth: completeMonth,
    monthEnd: monthEnd,
    HARVEST_FOOD_K: HARVEST_FOOD_K,
    HARVEST_GOLD_K: HARVEST_GOLD_K,
    HARVEST_GOLD_MONTH: HARVEST_GOLD_MONTH,
    HARVEST_FOOD_MONTH: HARVEST_FOOD_MONTH,
    /* 83차 — 침공 유예 · AI 행동·흡수 · 방어전 공격 부대 병력 (검증용 공개) */
    aiInvadeAfterMonths: aiInvadeAfterMonths,
    aiCanInvadePlayer: aiCanInvadePlayer,
    aiMaxPlayerAttacks: aiMaxPlayerAttacks,
    aiActionCount: aiActionCount,
    aiHegemon: aiHegemon,
    AI_CONCENTRATE_K: 0.45,
    AI_ACTION_CITY_STEP: AI_ACTION_CITY_STEP,
    AI_ACTION_MAX: AI_ACTION_MAX,
    AI_ABSORB_MAX_CITIES: AI_ABSORB_MAX_CITIES,
    AI_ABSORB_RATIO: AI_ABSORB_RATIO,
    attackForceTroops: attackForceTroops,
    chooseAttack: chooseAttack,
    absorbFaction: absorbFaction,
    aiAbsorbWeak: aiAbsorbWeak,
    resumeAfterBattles: resumeAfterBattles,
    retreatFromCity: retreatFromCity,
    recoverPhase: recoverPhase,
    resumeAfterRevolts: resumeAfterRevolts,
    handlePrisoner: handlePrisoner,
    ensureRuler: ensureRuler,
    checkFactionAlive: checkFactionAlive,
    save: save,
    load: load,
    parseBackup: parseBackup,
    meta: meta,
    metaOf: metaOf,
    slotMeta: slotMeta,
    listSaves: listSaves,
    deleteSave: deleteSave,
    clearSave: clearSave,
    /* 84차 — 자동저장 전용 칸 */
    autosave: autosave,
    loadAuto: loadAuto,
    listAuto: listAuto,
    deleteAuto: deleteAuto,
    autoMeta: autoMeta,
    AUTO_KEY: AUTO_KEY,
    AUTO_META_KEY: AUTO_META_KEY,
    AUTO_SLOT: AUTO_SLOT,
    activeSlot: activeSlot,
    setActiveSlot: setActiveSlot,
    SLOT_COUNT: SLOT_COUNT,
    SAVE_KEYS: SAVE_KEYS,
    META_KEYS: META_KEYS,
    LEGACY_SAVE_KEY: LEGACY_SAVE_KEY,
    ACTIVE_KEY: ACTIVE_KEY,
    /* 신무장 */
    customs: customs,
    addCustom: addCustom,
    removeCustom: removeCustom,
    registerCustom: registerCustom,
    applyCustoms: applyCustoms,
    restoreCustomsForSave: restoreCustomsForSave,
    /* 명예의 전당 */
    glory: glory,
    recordGlory: recordGlory,
    GLORY_KEY: GLORY_KEY,
    /* 78차 — 세력 연대기 */
    CHRONICLE_MAX: CHRONICLE_MAX,
    CHRON_NOTABLE: CHRON_NOTABLE,
    chronicleOf: chronicleOf,
    ensureChronicleStart: ensureChronicleStart,
    notableOfficer: notableOfficer,
    CUSTOM_KEY: CUSTOM_KEY,
    maxTroops: maxTroops,
    /* 인구 */
    POP_REF: POP_REF,
    POP_DRAFT_MIN: POP_DRAFT_MIN,
    POP_DRAFT_REF: POP_DRAFT_REF,
    popOf: popOf,
    cityPop: cityPop,
    popFactor: popFactor,
    patrolFood: patrolFood,
    growPop: growPop,
    defFactor: defFactor,
    isAdj: isAdj,
    roll: roll,
    ri: ri,
    clamp: clamp,
    pricesOf: pricesOf,
    rollPrices: rollPrices,
    driftPrice: driftPrice,
    FOOD_PRICE_LOT: FOOD_PRICE_LOT,
    FOOD_PRICE_BUY_MIN: FOOD_PRICE_BUY_MIN,
    FOOD_PRICE_BUY_MAX: FOOD_PRICE_BUY_MAX,
    foodPricePerLot: foodPricePerLot,
    migrate: migrate,
    /* 세율 */
    TAX_STEPS: TAX_STEPS,
    TAX_LABEL: TAX_LABEL,
    TAX_DEFAULT: TAX_DEFAULT,
    HARVEST_GOLD_MONTH: HARVEST_GOLD_MONTH,
    HARVEST_FOOD_MONTH: HARVEST_FOOD_MONTH,
    taxLabel: taxLabel,
    factionRateOf: factionRateOf,
    taxRateOf: taxRateOf,
    taxFactor: taxFactor,
    taxOrderDelta: taxOrderDelta,
    taxOrderRoll: taxOrderRoll,
    taxPreview: taxPreview,
    setTax: setTax,
    /* 재야 등장 */
    DEBUT_AGE: DEBUT_AGE,
    syncOfficerCities: syncOfficerCities,
    debutYearOf: debutYearOf,
    debutStartYear: debutStartYear,
    debutCityOf: debutCityOf,
    canDebut: canDebut,
    autoDebut: autoDebut,
    aiFreeTalent: aiFreeTalent,
    /* 94차 — AI 내정 상한(토지·상업 3,000 · 치수 1,000) 검증용 공개 */
    develop: develop,
    /* 재해 */
    disasterChance: disasterChance,
    disasterMonths: disasterMonths,
    runDisaster: runDisaster,
    /* 민란 */
    revoltChance: revoltChance,
    revoltCost: revoltCost,
    canAppease: canAppease,
    revoltFactors: revoltFactors,
    rollRevolts: rollRevolts,
    resolveRevolt: resolveRevolt,
    /* 역사 이벤트 */
    HISTORY_EVENTS: HISTORY_EVENTS,
    histById: histById,
    histDone: histDone,
    histContext: function (st, id) { return histContext(st, id); },
    historyChoices: historyChoices,
    historyReady: historyReady,
    tickHistoryEvents: tickHistoryEvents,
    pendingHistory: pendingHistory,
    resolveHistoryEvent: resolveHistoryEvent,
    /* 태수 · 참모 · 포로 */
    autoGovernors: autoGovernors,
    /* 태수 위임 (직할 · 내정 · 군사 · 보조) */
    DELEG_MODES: DELEG_MODES,
    DELEG_LABEL: DELEG_LABEL,
    DELEG_DESC: DELEG_DESC,
    DELEG_SUPPLY: DELEG_SUPPLY,
    DELEG_MAX_ACTS: DELEG_MAX_ACTS,
    isDelegMode: isDelegMode,
    delegOf: delegOf,
    delegTargetOf: delegTargetOf,
    delegTag: delegTag,
    delegationsOf: delegationsOf,
    isFrontierCity: isFrontierCity,
    setDelegation: setDelegation,
    runDelegations: runDelegations,
    dropDelegations: dropDelegations,
    autoGovCity: autoGovCity,
    govSeatedIn: govSeatedIn,
    ADVISOR_INTEL: ADVISOR_INTEL,
    ADVICE_NONE: ADVICE_NONE,
    ADVICE_NONE_CANDS: ADVISOR_NONE_TITLE,      /* 63차 — '참모 자격을 갖춘 장수(지력 75 이상)가 없습니다.' */
    advisorOf: advisorOf,
    advisorLabel: advisorLabel,
    advisorCandidates: advisorCandidates,        /* 63차 — 참모 임명 자격자 (지력 순) */
    advisorAppointed: advisorAppointed,          /* 63차 — 임명해 둔 참모 (없으면 null) */
    govRule: govRule,                            /* 63차 — 태수 임명 규칙 (영토 1개 = 군주 고정) */
    enforceGovernance: enforceGovernance,
    bestIntelOf: bestIntelOf,
    advice: advice,
    alliesOf: alliesOf,
    /* 세력 관계 — 호감도·적대심 · 밀정 시야 · 근접 등용 */
    relOf: relOf,
    setRel: setRel,
    relAdd: relAdd,
    relLabel: relLabel,
    /* 53차 — 이간전 · 부상병 회복 */
    instigateChance: instigateChance,
    instigateUntil: instigateUntil,
    factionsBorder: factionsBorder,
    chooseAttack: chooseAttack,
    woundedHealRate: woundedHealRate,
    woundedBaseOf: woundedBaseOf,
    addWounded: addWounded,
    woundedHealAmount: woundedHealAmount,
    healWounded: healWounded,
    WOUNDED_RATE: WOUNDED_RATE,
    WOUNDED_HEAL_MIN: WOUNDED_HEAL_MIN,
    spyUntil: spyUntil,
    spyVisible: spyVisible,
    spyMonthsLeft: spyMonthsLeft,
    scoutChance: scoutChance,
    hireCandidates: hireCandidates,
    alienateCandidates: alienateCandidates,
    prisonersOf: prisonersOf,
    /* 보물 (명물) */
    HIRE_GOLD_BONUS: HIRE_GOLD_BONUS,
    HIRE_TREASURE_BONUS: HIRE_TREASURE_BONUS,
    TRE_SEARCH_PCT: TRE_SEARCH_PCT,
    TRE_PATROL_PCT: TRE_PATROL_PCT,
    GIFT_LOYAL_MIN: GIFT_LOYAL_MIN,
    GIFT_LOYAL_MAX: GIFT_LOYAL_MAX,
    RECALL_LOYAL: RECALL_LOYAL,
    treDef: treDef,
    treasuresOf: treasuresOf,
    vaultOf: vaultOf,
    unfoundTreasures: unfoundTreasures,
    treasureState: treasureState,
    treasureBonus: treasureBonus,
    effStat: effStat,
    setTreasure: setTreasure,
    initTreasures: initTreasures,
    syncTreasureCaches: syncTreasureCaches,
    findTreasure: findTreasure,
    grantTreasure: grantTreasure,
    recallTreasure: recallTreasure,
    treasureDoc: treasureDoc,
    popGrowBonus: popGrowBonus,
    COSTS: C,
    FREE_ACTIONS: FREE_ACTIONS,
    /* 68차 — 헌제 옹립 · 세력 작위 · 관직 · 인연/원수 · 설전 */
    EMPEROR_BONUS: EMPEROR_BONUS,
    OFFICER_CAP_BASE: OFFICER_CAP_BASE,
    TITLE_PROMO_ORDER: TITLE_PROMO_ORDER,
    TITLE_PROMO_LOYAL: TITLE_PROMO_LOYAL,
    emperorCityOf: emperorCityOf,
    emperorInfo: emperorInfo,
    checkEmperor: checkEmperor,
    titleIdxOf: titleIdxOf,
    factionTitle: factionTitle,
    eligibleTitleRank: eligibleTitleRank,
    nextTitleInfo: nextTitleInfo,
    factionBuff: factionBuff,
    checkTitles: checkTitles,
    popPendingTitle: popPendingTitle,
    popPendingEmperor: popPendingEmperor,
    officeDef: officeDef,
    officeOf: officeOf,
    officeHolder: officeHolder,
    officesUnlocked: officesUnlocked,
    officerCap: officerCap,
    grantOffice: grantOffice,
    dismissOffice: dismissOffice,
    /* 72차 — 임명 직위(참모 · 장군 · 태수 · 군사)와 직위별 병력 상한 */
    POST_CAP: POST_CAP,
    POST_LABEL: POST_LABEL,
    GENERAL_FORCE_MIN: GENERAL_FORCE_MIN,
    GENERAL_SUM_MIN: GENERAL_SUM_MIN,
    STRATEGIST_INTEL: STRATEGIST_INTEL,
    STRATEGIST_POL: STRATEGIST_POL,
    factionOfficers: factionOfficers,
    generalEligible: generalEligible,
    generalCandidates: generalCandidates,
    generalsOf: generalsOf,
    strategistNameOf: strategistNameOf,
    strategistOf: strategistOf,
    strategistCandidates: strategistCandidates,
    postsOf: postsOf,
    postCap: postCap,
    postLabels: postLabels,
    bondsOf: bondsOf,
    rivalsOf: rivalsOf,
    bondBetween: bondBetween,
    rivalBetween: rivalBetween,
    DEBATE_ROUNDS: DEBATE_ROUNDS,
    DEBATE_CARD_KEYS: DEBATE_CARD_KEYS,
    DEBATE_CARD_INFO: DEBATE_CARD_INFO,
    DEBATE_BONUS: DEBATE_BONUS,
    debateBeats: debateBeats,
    debateRps: debateRps,
    debateGradeOf: debateGradeOf,
    debateLineOf: debateLineOf,
    debateStart: debateStart,
    debatePlay: debatePlay,
    debateBonusFor: debateBonusFor,
    debateFromParam: debateFromParam,
    /* 84차 — 수명·사망·승계 / 정전·항복 권고 / 의리·원수 / 태수 반란 */
    LIFESPAN_MIN: LIFESPAN_MIN,
    LIFESPAN_MAX: LIFESPAN_MAX,
    LIFESPAN_NOTABLE_BONUS: LIFESPAN_NOTABLE_BONUS,
    lifeEnabled: lifeEnabled,
    lifespanYearsOf: lifespanYearsOf,
    ensureOfficerLife: ensureOfficerLife,
    lifeTick: lifeTick,
    popPendingDeath: popPendingDeath,
    pickHeir: pickHeir,
    familyKeyOf: familyKeyOf,
    setLifespan: setLifespan,
    lifespanPref: lifespanPref,
    GOLD_TRUCE: C.GOLD_TRUCE,
    TRUCE_MONTHS: C.TRUCE_MONTHS,
    SURRENDER_RATIO: C.SURRENDER_RATIO,
    isTruce: isTruce,
    setTruce: setTruce,
    breakTruce: breakTruce,
    truceState: truceState,
    truceLeft: truceLeft,
    truceChance: truceChance,
    truceUntil: function (st, a, b) { return isTruce(st, a, b) ? st.truces[allyKey(a, b)] : 0; },
    surrenderEligible: surrenderEligible,
    surrenderChance: surrenderChance,
    surrenderNeedRatio: surrenderNeedRatio,
    hireRefusalFor: hireRefusalFor,
    bondJoinLoyalty: bondJoinLoyalty,
    rivalJoinPenalty: rivalJoinPenalty,
    bondLoyaltyDelta: bondLoyaltyDelta,
    LOYAL_BOND_KINDS: LOYAL_BOND_KINDS,
    GOV_REBEL_LOYAL: GOV_REBEL_LOYAL,
    GOV_WARN_LOYAL: GOV_WARN_LOYAL,
    govRebelChance: govRebelChance,
    governorRiskCities: governorRiskCities,
    rollGovernorRebellions: rollGovernorRebellions,
    popPendingRebellion: popPendingRebellion,
    govWarnTick: govWarnTick,
    SAVE_KEY: SAVE_KEY,
    SAVE_KEY2: SAVE_KEY2,
    META_KEY: META_KEY
  };
})();
