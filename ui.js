/* ============================================================
   삼국지 : 패자의 길 — UI
   ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var st = null;
  var selCity = null;
  var lastOwnCity = null;        /* 70차 — 가장 최근에 보고/명령한 우리 성 (🎯 현재 성 복귀용) */
  var tab = 'dev';
  var pDetail = false;           /* 97차 — 세로 패널 [세부 정보 ▾] 펼침 상태(기본 접힘) */
  var view = { cx: 640, cy: 420, zoom: 1.7 };
  var battle = null;
  var bsel = null;
  var bmode = 'move';
  var bgold = false;             /* 반란에 군자금을 얹는 토글 (51차) */
  var noticeShownSeq = 0;        /* 67차 — 상단 알림 띠(원군·습격·계략) 표시 기록 */
  var stratShownSeq = 0;         /* 67차 — 낙석·수계 칸 연출 표시 기록 */
  var pendingQueue = [];
  var fromAIQueue = false;
  var closingBattle = false;
  var noticesShown = 0;
  var lastRes = null;
  var pickAct = null;            /* 지금 장수를 고르는 명령 — 핵심 능력치 표시에 쓴다 (51차) */
  var pickSort = 'stat';         /* 59차 — 장수 선택 목록의 정렬: 'stat' 능력치순 / 'troops' 병력 보유 우선 */
  var lastMarch = null;          /* 방금 일어난 이동·수송 — 지도 길목 연출에 쓴다 (51차) */
  var MOVEFX_MS = 900;           /* 지도 이동 아이콘이 길을 따라 가는 시간 (0.9초) */
  var fxSeq = 0;

  /* ── 전투 연출 ──
     이동은 목적지까지 최단 경로를 한 칸씩(75ms) 밞으며 효과음을 울린다.
     animLater() 는 타이머가 실제로 도는 환경에서만 지연시키고, 테스트 스텁처럼
     setTimeout 이 아무것도 하지 않는 환경에서는 곱바로 이어서 실행한다(예전과 같은 동기 동작). */
  var ANIM_STEP_MS = 75;
  var ANIM_TURN_MS = 180;
  var animating = false;
  var animTimed = false;
  try {
    if (typeof setTimeout === 'function') setTimeout(function () { animTimed = true; }, 0);
  } catch (e) { /* 무시 */ }

  function animLater(fn, ms) {
    if (!animTimed) { fn(); return 0; }
    try { return setTimeout(fn, ms === undefined ? ANIM_STEP_MS : ms); } catch (e) { fn(); return 0; }
  }
  /* 효과음 — 100차: 소리 모드일 때만 재생 · 📳 진동 모드에서는 같은 순간에 햅틱 진동이 울린다 */
  function sfx(kind, n) {
    try { if (SG3BGM && SG3BGM.sfx) SG3BGM.sfx(kind, n); } catch (e) { /* 무시 */ }
    /* 100차 — 📳 진동 모드: 전투 충돌·타격 [35] · 승리/패배/함락 [70,40,110] · 일반 [15] */
    try { if (SG3BGM && SG3BGM.vibrateForSfx) SG3BGM.vibrateForSfx(kind, n); } catch (e) { /* 무시 */ }
  }
  /* 100차 — 창이 열릴 때의 공통 효과음/진동 (모달·가림막·타국 전쟁 결과 창).
     sound=창 열림 효과음 · vibrate=가벼운 진동([15]) 또는 전쟁 결과(함락 [70,40,110] / 방어 [35]) · mute=없음 */
  function modalSfx(kind, strong) {
    try { if (SG3BGM && SG3BGM.modalSfx) return SG3BGM.modalSfx(kind, strong); } catch (e) { /* 무시 */ }
    return false;
  }
  /* ── 화면 모드 ──
     wide : 가로 좌우 분할 (지도 + 상태·명령 패널)
     rot  : 세로 고정 웹뷰에서 화면을 90° 돌려 가로로 쓰는 모드
     wcat : 가로 패널에서 고른 명령 카테고리 (null 이면 2×4 격자) */
  var wide = false;
  var rot = false;
  var wcat = null;
  var TERRPOLY = null;

  var FCOL = {};

  /* ── 저장 칸 ──
     저장은 슬롯 1~5 다섯 칸. activeSlot 은 지금 플레이 중인 칸으로,
     월 진행·명령 뒤의 자동 저장이 이 칸으로 들어간다. */
  var activeSlot = 1;
  var dgEdit = null;          // 위임 창에서 지금 편집 중인 성
  var dgPend = false;         // '보조 위주'를 눌렀는데 목표 성을 아직 고르지 않음
  try { activeSlot = SG3Engine.activeSlot(); } catch (e) { activeSlot = 1; }
  var slotPending = null;      // 덮어쓰기·삭제 두 번 누르기 대기 중인 칸

  function fmt(n) {
    if (n === undefined || n === null) return '-';
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  /* 89차 N9 — 훈련도는 소수로 저장하고 화면에는 정수로만 보여 준다 */
  function trDisp(v) {
    if (v === undefined || v === null) return '-';
    return (typeof v === 'number' && isFinite(v)) ? Math.round(v) : v;
  }
  /* 92차 — 성의 '표시용' 훈련도: 배정 병력+예비병력 가중평균 (병력이 없으면 '—') */
  function cityTrainTxt(cityName) {
    var v = null;
    try { v = SG3Engine.cityTrainAvg(st, cityName); } catch (e) { v = null; }
    return (v === null || v === undefined) ? '—' : String(v);
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  /* 전장 칸처럼 좁은 곳에 쓰는 병력 표기 — 1,953 → 2.0천, 15,700 → 1.6만 */
  function kfmt(n) {
    n = Math.round(n || 0);
    if (n >= 10000) return (Math.round(n / 1000) / 10).toFixed(1) + '만';
    if (n >= 1000) {
      var t = Math.round(n / 100) / 10;
      return (t >= 10 ? '1.0만' : t.toFixed(1) + '천');
    }
    return String(n);
  }
  /* 인구 — 좁은 칸에서도 안 깨지게 (18.5만 / 9,800) */
  function fmtPop(n) {
    n = Math.round(n || 0);
    if (n >= 10000) {
      var v = n / 10000;
      return (v >= 100 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, '')) + '만';
    }
    return fmt(n);
  }
  /* 최근 재해 이름 — 삽화(병충해·홍수·가뭄)를 가진 재해인지도 함께 본다 */
  var DIS_LAB = { pest: '병충해', flood: '홍수', drought: '가뭄' };
  function disName(kind) { return DIS_LAB[kind] || '재해'; }
  function isArtDisaster(kind) { return !!DIS_LAB[kind]; }

  /* ---------- 인물화 · 삽화 ---------- */
  var ART_LABEL = {
    land: '개간', comm: '상업', flood: '치수', patrol: '순찰', recruit: '징병', train: '훈련',
    reward: '포상', search: '수색', hire: '등용', appoint: '임명', ally: '외교', plot: '적중작적 · 이간',
    rumor: '위서의심 · 유언비어', ambush: '매복의 독 · 내응', move: '이동', transport: '수송', equip: '병과 편제', sortie: '출진',
    trade: '상인', win: '승전', lose: '패전', duel: '일기토', turn: '월 진행',
    tax: '세율', revolt: '민란', pest: '병충해', drought: '가뭄'
  };
  /* 96차 — 시대 초월 시나리오(ignoreAge: 영웅집결)에서는 나이를 매기지 않는다 */
  function ignoreAgeAt(s0) {
    var sc = (s0 && s0.scenario != null && SG3.scenario) ? SG3.scenario(s0.scenario) : null;
    return !!(sc && sc.ignoreAge);
  }
  /* 96차 — 장수 나이 표기: 음수 나이(만 -14세)나 시대 초월 시나리오면 '시대 초월' */
  function ageLabel(s0, o0) {
    if (!o0 || typeof o0.age !== 'number' || !isFinite(o0.age) || o0.age < 0 || ignoreAgeAt(s0)) return '시대 초월';
    return '만 ' + o0.age + '세';
  }
  /* 장수 얼굴 — st가 있으면 나이를 반영한다 */
  function por(name, cls) {
    var o = SG3.OFF[name];
    var age = (st && o) ? Math.max(0, st.year - o.birth) : null;
    /* 목록용 작은 얼굴은 간략 묘사로 그려 화면을 가볍게 한다 */
    var px = cls === 'lg' ? 92 : (cls === 'md' ? 48 : (cls === 'xs' ? 24 : 32));
    return '<span class="porimg ' + (cls || 'sm') + '">' + SG3Portrait.portrait(name, { age: age, size: px }) + '</span>';
  }
  function artBar(key) {
    return '<div class="artbar">' + SG3Portrait.art(key) + '</div>';
  }
  function toast(msg, type) {
    var d = document.createElement('div');
    d.className = 'toastmsg';
    if (type === 'warn') d.style.borderColor = '#a8321f';
    d.textContent = msg;
    $('toast').appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3400);
  }
  /* ============================================================
     83차 M3 — 초반 안내 문구(토스트)는 한 번에 하나만, 겹치지 않게
     · 한 번에 하나씩 차례대로 띄우고, 앞의 안내가 사라진 뒤에 다음 것을 띄운다.
     · 모달·방어전·내정 창이 열려 있으면 숨기고, 창이 닫히면 이어서 보여 준다.
     · 첫 플레이에서 한 번 성을 확인(선택)하거나 달을 넘기면 다시 가리지 않는다.
     ============================================================ */
  var GUIDE_KEY = 'samgukji3_guide_done';
  var guideDone = false;
  try { guideDone = localStorage.getItem(GUIDE_KEY) === '1'; } catch (e) { guideDone = false; }
  var guideQueue = [], guideEl = null, guideTimer = 0, guideRetry = 0;
  var GUIDE_MS = 3200, GUIDE_GAP_MS = 420;
  function clearGuideTimers() {
    if (guideTimer) { try { clearTimeout(guideTimer); } catch (e) { /* 무시 */ } guideTimer = 0; }
    if (guideRetry) { try { clearTimeout(guideRetry); } catch (e) { /* 무시 */ } guideRetry = 0; }
  }
  function hideGuideToast() {
    clearGuideTimers();
    if (guideEl && guideEl.parentNode) guideEl.parentNode.removeChild(guideEl);
    guideEl = null;
  }
  function markGuideDone() {
    if (guideDone) return;
    guideDone = true;
    guideQueue = [];
    hideGuideToast();
    try { localStorage.setItem(GUIDE_KEY, '1'); } catch (e) { /* 무시 */ }
  }
  function guideBlocked() {
    if (battle && !battle.over) return true;
    var mw = $('modalwrap');
    if (mw && mw.classList && !mw.classList.contains('hidden')) return true;
    /* 89차 N6 — 군사의 조언 카드가 떠 있으면 안내 문구를 잠시 보류이고, 카드가 닫힌 뒤에 보여 준다 */
    var ag = $('advguide');
    if (ag && ag.classList && !ag.classList.contains('hidden')) return true;
    return false;
  }
  function showGuideNext() {
    if (guideDone || guideEl) return;
    if (guideBlocked() || !st) return;
    if (!guideQueue.length) return;
    var msg = guideQueue.shift();
    guideEl = document.createElement('div');
    guideEl.className = 'toastmsg guide';
    guideEl.textContent = msg;
    $('toast').appendChild(guideEl);
    guideTimer = setTimeout(function () {
      guideTimer = 0;
      if (guideEl && guideEl.parentNode) guideEl.parentNode.removeChild(guideEl);
      guideEl = null;
      if (guideQueue.length && !guideDone) {
        guideRetry = setTimeout(function () { guideRetry = 0; showGuideNext(); }, GUIDE_GAP_MS);
      }
    }, GUIDE_MS);
  }
  function queueGuides(list) {
    hideGuideToast();
    guideQueue = (guideDone ? [] : (list || []).slice());
    if (!guideQueue.length) return;
    guideRetry = setTimeout(function () { guideRetry = 0; showGuideNext(); }, GUIDE_GAP_MS - 20);
  }
  function resumeGuideAfterModal() {
    if (guideDone || !guideQueue.length || guideEl) return;
    guideRetry = setTimeout(function () { guideRetry = 0; showGuideNext(); }, 300);
  }
  var modalDismiss = null;
  /* 79차 — 전투 결과 요약 창은 [확인]을 누르기 전까지 닫히지 않는다.
     배경 클릭·X 버튼(dismissModal)을 막고, [확인] 버튼(closeModal)으로만 닫힌다. */
  var modalLocked = false;
  var lastBattleReport = null;   /* 79차 — 마지막 전투 결과 요약 보고서 (자동전투는 battle 객체가 없다) */

  /* ============================================================
     84차 — ② 첫 플레이 안내: 군사의 조언
     · 시나리오를 처음 시작할 때, 내정·인사를 해 볼 때, 달을 넘길 때, 첫 출전 때
       참모(군사)가 단계별로 핵심 조작을 알려 주는 간결한 조언 카드.
     · [다음 ▶] · [다시 보지 않기] · [✕] — 한 번 본 뒤에는 저장되어 방해하지 않는다.
     · [다음 보지 않기] 를 눌렀어도 도움말(?·메뉴)에서 언제든 처음부터 다시 볼 수 있다.
     ============================================================ */
  var ADV_KEY = 'samgukji3_advisor_guide';
  var advCache = null;
  var ADV_STEPS = [
    { t: '거병 — 천하에 나서다',
      x: '주공, 천하에 나서셨도다. 먼저 지도에서 우리 성을 누르시오. 그러면 아래에 명령 창이 열리고 성의 병력·금·군량과 이번 달 움직일 수 있는 장수가 보이옵니다.' },
    { t: '내정 — 성의 살림',
      x: '[내정]에서 개간·상업·치수·순찰로 성을 키우시오. 금은 소·보통·집중 3단계로 골라 쓰고, [인사]의 수색은 금이 들지 않으니 재야 인재부터 찾으소서.' },
    { t: '인사 · 군사 — 사람과 군',
      x: '장수는 한 명당 한 달에 한 번 행동하옵니다. [군사]에서 징병·훈련으로 군을 기르고, [인사]의 임명으로 태수·참모를 앉히며, 포상으로 충성을 달래시오. 충성이 낮은 태수는 등을 돌리니 주의하시오.' },
    { t: '달 넘김 — 수확과 세대교체',
      x: '할 일을 마쳤으면 [다음 달로 ▶]를 누르시오. 1월에는 금, 7월에는 쌀이 들어오고, 해가 바뀌면 15세가 된 인재가 재야에 나타나옵니다. 장수도 나이를 먹어 수명을 다하면 세상을 떠나오니 뒤를 이을 자를 챙기시오.' },
    { t: '외교 · 출진 — 천하로',
      x: '[외교]로 동맹·정전을 맺으면 등 뒤가 든든하옵니다. 국경의 적 성은 [군사] → 출진으로 치시오. 첫 출전에 나서시면 전장에서 다시 뵙겠나이다.' },
    { t: '전장 — 첫 전투',
      x: '부대를 탭해 고르고 금빛 칸으로 이동, 적을 탭해 치시오. 명령은 ⚔️ 전투·공성 · 🔥 계략·지형 · 🚩 책략·지원 세 갈래로 나뉘어 있소. 강에서는 🚢 배를 타고 수전을 벌이고, 다 쓰면 [이번 진영 종료]를 누르시오.' }
  ];
  function advLoad() {
    if (advCache) return advCache;
    var d = { step: 0, done: false, battle: false, hidden: false };
    try {
      var raw = localStorage.getItem(ADV_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          d.step = Math.max(0, Math.min(ADV_STEPS.length - 1, o.step | 0));
          d.done = !!o.done; d.battle = !!o.battle; d.hidden = !!o.hidden;
        }
      }
    } catch (e) { /* 무시 */ }
    advCache = d;
    return d;
  }
  function advSave() {
    try { localStorage.setItem(ADV_KEY, JSON.stringify(advLoad())); } catch (e) { /* 무시 */ }
  }
  function advSpeaker() {
    if (!st) return { name: null, title: '군사' };
    var own = function (n) { return !!(n && st.cities[n] && st.cities[n].owner === st.playerFaction); };
    var cn = own(selCity) ? selCity : null;
    if (!cn) {
      var cs = SG3Engine.citiesOf(st, st.playerFaction);
      if (cs.length) cn = cs[0].name;
    }
    var a = cn ? SG3Engine.advisorOf(st, cn) : null;
    if (a) return { name: a.name, title: '참모' };
    var f = st.factions[st.playerFaction];
    return { name: f ? f.ruler : null, title: '군사' };
  }
  function hideAdvisorGuide() {
    var el = $('advguide');
    if (el) {
      var wasVis = el.classList && !el.classList.contains('hidden');
      el.classList.add('hidden'); el.innerHTML = '';
      /* 89차 N6 — 조언 카드가 닫히면 잠시 숨어 있던 첫 안내 문구를 이어서 보여 준다 */
      if (wasVis) resumeGuideAfterModal();
    }
  }
  function advInBattle() {
    return !!(battle && !battle.over && $('battle') && !$('battle').classList.contains('hidden'));
  }
  function renderAdvisorGuide() {
    var el = $('advguide');
    if (!el) return;
    var d = advLoad();
    if (!st || d.done) { hideAdvisorGuide(); return; }
    /* 84차 — 전장에서는 카드를 띄우지 않는다(전투 격자 터치를 가리지 않게) — 출진 화면 안내 + 첫 진입 토스트로 대신한다 */
    if (advInBattle()) { hideAdvisorGuide(); return; }
    var idx = Math.max(0, Math.min(ADV_STEPS.length - 2, d.step));
    var stepN = idx + 1;
    if (d.hidden) { hideAdvisorGuide(); return; }
    var sp = advSpeaker();
    var s = ADV_STEPS[idx];
    var isLast = idx >= ADV_STEPS.length - 2;
    el.innerHTML = '<div class="ag-por">' + (sp.name ? por(sp.name, 'md') : '') + '</div>' +
      '<div class="ag-body">' +
        '<div class="ag-ttl">🧭 군사의 조언 · ' + esc(s.t) + ' <span class="ag-step">' + stepN + ' / ' + ADV_STEPS.length + '</span></div>' +
        '<div class="ag-tx">' + (sp.name ? '<b>' + esc(sp.name) + '</b>(' + esc(sp.title) + ') — ' : '') + esc(s.x) + '</div>' +
        '<div class="ag-btns">' +
          '<button class="primary" data-ag="next">' + (isLast ? '알겠소' : '다음 ▶') + '</button>' +
          '<button class="off" data-ag="never">다시 보지 않기</button>' +
          '<button class="off" data-ag="hide">✕ 닫기</button>' +
        '</div>' +
      '</div>';
    el.classList.remove('hidden');
    Array.prototype.forEach.call(el.querySelectorAll('[data-ag]'), function (bt) {
      bt.onclick = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        var act = bt.getAttribute('data-ag');
        var dd = advLoad();
        if (act === 'never') {
          dd.done = true; dd.hidden = true; advSave(); hideAdvisorGuide();
          toast('군사의 조언을 다시 보지 않는다 — 도움말·메뉴에서 언제든 다시 볼 수 있다.');
          return;
        }
        if (act === 'hide') {
          if (advInBattle()) dd.battle = true; else dd.hidden = true;
          advSave(); hideAdvisorGuide();
          return;
        }
        if (act === 'next') {
          if (advInBattle()) { dd.battle = true; dd.step = ADV_STEPS.length - 1; dd.hidden = true; }
          else if (dd.step < ADV_STEPS.length - 2) { dd.step++; }
          else { dd.step = ADV_STEPS.length - 1; dd.hidden = true; }
          advSave();
          if (advInBattle()) hideAdvisorGuide(); else renderAdvisorGuide();
        }
      };
    });
  }
  /* 진행에 따른 단계 이동 — 처음 여는 순간에만 보여 주고, 한 번 본 단계는 다시 띄우지 않는다 */
  function advTrigger(kind) {
    var d = advLoad();
    if (d.done) return;
    var changed = false;
    if (kind === 'newgame') {
      if (d.step === 0 && !d.hidden) { d.hidden = false; changed = true; }
    } else if (kind === 'select') {
      if (d.step < 1) { d.step = 1; d.hidden = false; changed = true; }
      else if (d.hidden && d.step === 1) { /* 이미 본 단계 — 다시 띄우지 않는다 */ }
    } else if (kind === 'action') {
      if (d.step <= 1) { d.step = 2; d.hidden = false; changed = true; }
      else if (d.step === 3) { d.step = 4; d.hidden = false; changed = true; }
      else if (d.hidden && d.step === 2) { d.hidden = false; changed = true; }
    } else if (kind === 'turn') {
      if (d.step < 3) { d.step = 3; d.hidden = false; changed = true; }
    } else if (kind === 'battle') {
      if (!d.battle) {
        d.battle = true; advSave();
        var bsp = advSpeaker();
        toast('🧭 군사의 조언 — ' + (bsp.name ? bsp.name + ': ' : '') + '부대를 탭해 고르고 금빛 칸으로 이동, 적을 탭해 치시오. 명령은 ⚔️ 전투·공성 / 🔥 계략·지형 / 🚩 책략·지원 세 갈래이옵니다.');
        hideAdvisorGuide();
      }
      return;
    }
    if (changed) { advSave(); renderAdvisorGuide(); }
  }
  /* 84차 — 출진·방어 경보 창 맨 위에 싣는 군사의 전투 조언 (전투 첫 진입 전 한 번) */
  function advBattleNoteHtml() {
    if (!st) return '';
    var d = advLoad();
    if (d.done || d.battle) return '';
    var sp = advSpeaker();
    var s = ADV_STEPS[ADV_STEPS.length - 1];
    return '<div class="advnote" id="adv-battle-note" style="margin:4px 0 6px;padding:5px 7px;border-radius:8px;border:1px solid rgba(201,162,75,.5);background:rgba(201,162,75,.08);font-size:10.5px;line-height:1.5;color:#e2d7bd">' +
      '<b style="color:#f0d48a">🧭 군사의 조언 — ' + esc(s.t) + '</b><br>' + (sp.name ? '<b>' + esc(sp.name) + '</b> — ' : '') + esc(s.x) + '</div>';
  }
  function advisorGuideReset() {
    advCache = { step: 0, done: false, battle: false, hidden: false };
    advSave();
    renderAdvisorGuide();
    return advLoad();
  }

  /* ============================================================
     81차 — 명령 모달 공통 2단(가로) / 2단계(세로) 레이아웃
     · msplitHtml(왼쪽, 오른쪽, { step }) → <div class="msplit" data-step="1|2">
         왼쪽(.mleft#m-left)  : 삽화(콤팩트) + 성 수치·안내 + 옵션 선택
         오른쪽(.mright#m-right): 장수/대상 목록 (정렬 토글 + 체크박스/카드)
     · 가로(html.is-wide — 844×390 · 90° 회전 · 1280×800 PC)에서는 좌·우 두 칸이 나란히,
       각각 따로 스크롤된다 (index.html 의 html.is-wide .msplit ...).
     · 세로(390×844)에서 data-step 이 있으면 그 단계의 칸만 보인다.
       step 1 = 옵션 선택(다음 ▶) → step 2 = 장수 목록(◀ 이전).
     · data-step 이 없으면(옵션이 없는 단순 장수 선택) 세로에서는 지금처럼 한 줄로 쌓인다.
     ============================================================ */
  function isWideLayout() {
    try { return document.documentElement.classList.contains('is-wide'); } catch (e) { return !!wide; }
  }
  function msplitHtml(left, right, opts) {
    opts = opts || {};
    var cls = 'msplit' + (opts.cls ? ' ' + opts.cls : '');
    var step = (opts.step === 1 || opts.step === 2) ? ' data-step="' + opts.step + '"' : '';
    return '<div class="' + cls + '"' + step + '>' +
      '<div class="mleft" id="m-left">' + left + '</div>' +
      '<div class="mright" id="m-right">' + right + '</div></div>';
  }
  /* 왼쪽 칸에 놓는 현재 성 수치 칩 — 가로 2단일 때만 보인다(.wideonly: 세로에서는 숨김) */
  function cmdCityChipsHtml(pc) {
    var cn = pc || selCity;
    var c = (st && st.cities) ? st.cities[cn] : null;
    if (!c) return '';
    var items = [
      ['💰 금', fmt(c.gold)], ['🍚 병량', fmt(c.food)], ['🛡 병력', fmt(c.troops)],
      ['예비', SG3Engine.reserveOf ? fmt(SG3Engine.reserveOf(st, cn)) : '0']
    ];
    if ((c.wounded || 0) > 0) items.push(['🩹 부상병', fmt(c.wounded)]);
    return '<div class="mstat wideonly">' + items.map(function (it) {
      return '<span><i>' + it[0] + '</i><b>' + it[1] + '</b></span>';
    }).join('') + '</div>';
  }

  var modalSeq = 0;                     /* 87차 — 버튼 안에서 다른 창을 열었으면 바깥 창의 자동 닫기를 건너뛴다 */
  function openModal(title, bodyHtml, footBtns, center, onDismiss) {
    dismissActionPop(true);            /* 71차 — 결과 팝업이 떠 있으면 큰 창과 겹치지 않게 먼저 닫는다 */
    modalSeq++;
    modalLocked = false;
    $('m-title').textContent = title;
    $('m-body').innerHTML = bodyHtml;
    /* 81차 — 2단/2단계 모달 표식 (CSS 가 #modal.wide2col · #m-body.has-split · #modal[data-step] 를 본다) */
    var isSplit = /class="msplit\b/.test(bodyHtml);
    try {
      $('m-body').classList.toggle('has-split', isSplit);
      var mEl = $('modal');
      if (mEl && mEl.classList) {
        mEl.classList.toggle('wide2col', isSplit);
        var sm = /class="msplit[^"]*"[^>]*data-step="([12])"/.exec(bodyHtml);
        mEl.setAttribute('data-step', sm ? sm[1] : '0');
      }
    } catch (e) { /* 무시 */ }
    var f = $('m-foot');
    f.innerHTML = '';
    (footBtns || [{ label: '닫기' }]).forEach(function (b) {
      var el = document.createElement('button');
      el.className = 'btn ' + (b.cls || '');
      el.textContent = b.label;
      el.onclick = function () {
        var seq0 = modalSeq;
        if (b.onClick) b.onClick();
        /* 87차 — onClick 안에서 결과 창 같은 새 창을 열었으면(퇴각→전투 결과) 바깥 창이 그것을 닫아 버리지 않게 한다 */
        if (b.close !== false && modalSeq === seq0) closeModal();
      };
      f.appendChild(el);
    });
    modalDismiss = typeof onDismiss === 'function' ? onDismiss : null;
    $('modalwrap').classList.remove('hidden');
    $('modalwrap').classList.toggle('center', !!center);
    modalSfx('open');                 /* 100차 — 모든 창이 뜰 때 짧은 열림 효과음 (진동 모드면 가벼운 진동) */
    hideGuideToast();                 /* 83차 M3 — 창이 열리면 안내 문구를 숨긴다 */
    syncRotScroll();
    setTimeout(syncRotScroll, 120);
  }
  function closeModal() {
    modalLocked = false;
    $('modalwrap').classList.add('hidden');
    modalDismiss = null;
    syncRotScroll();
    resumeGuideAfterModal();          /* 83차 M3 — 창을 닫으면 안내를 이어서 */
  }
  /* X 버튼·바깥 누르기 → 어떤 창이든 무조건 닫힌다 (잠긴 창은 예외) */
  function dismissModal() {
    if (modalLocked) return;
    var d = modalDismiss;
    modalDismiss = null;
    $('modalwrap').classList.add('hidden');
    syncRotScroll();
    if (d) d();
    resumeGuideAfterModal();
  }
  function isModalOpen() { return !$('modalwrap').classList.contains('hidden'); }
  function isModalLocked() { return !!modalLocked; }

  /* ---------- 소리 모드 토글 (100차 — 🔊 소리 → 📳 진동 → 🔇 무음 3단계 순환) ---------- */
  function soundModeLabel(m) {
    return m === 'vibrate' ? '진동' : (m === 'mute' ? '무음' : '소리');
  }
  function updateBgmBtn() {
    var m = (SG3BGM && SG3BGM.mode) ? SG3BGM.mode() : (SG3BGM.isOn() ? 'sound' : 'mute');
    var ic = SG3BGM.icon();
    var tip = '소리 모드: ' + ic + ' ' + soundModeLabel(m) + ' — 누르면 소리 → 진동 → 무음';
    var btn = $('bgm');
    if (btn) {
      btn.textContent = ic;
      btn.title = tip;
      btn.setAttribute('data-soundmode', m);
    }
    var q = $('qb-bgm');
    if (q) { q.textContent = ic; q.title = tip; q.setAttribute('data-soundmode', m); }
    var gs = $('st-bgm');
    if (gs) { gs.textContent = ic; gs.title = tip; gs.setAttribute('data-soundmode', m); }
  }
  /* 100차 — 상단 소리 버튼: 🔊 소리 → 📳 진동 → 🔇 무음 → 🔊 순환. localStorage samgukji3_sound_mode 에 저장 */
  function cycleSoundMode() {
    if (!SG3BGM || !SG3BGM.cycleMode) return 'sound';
    var m = SG3BGM.cycleMode();
    updateBgmBtn();
    if (m === 'vibrate') toast('📳 진동 모드 — 소리 끔 · 전투·창 열림에 진동');
    else if (m === 'mute') toast('🔇 무음 모드 — 소리·진동 모두 끔');
    else toast('🔊 소리 모드 — 배경음·효과음 ON');
    return m;
  }
  function bgmInit() {
    var btn = $('bgm');
    if (btn) {
      btn.onclick = function () { cycleSoundMode(); };
    }
    updateBgmBtn();
    /* 안드로이드 웹뷰는 사용자 제스처 전에는 AudioContext 를 suspended 로 잡아 둔다.
       예전에는 첫 제스처에서 리스너를 지워 버려서, 잠금이 다시 걸리면(전투 테마 전환 등)
       아무 소리도 나지 않았다. 지금은 제스처(누름·뗌·클릭)마다 잠금 해제를 다시 시도한다. */
    var kick = function () {
      try { SG3BGM.unlock(); } catch (e) { /* 무시 */ }
    };
    try {
      document.addEventListener('pointerdown', kick);
      document.addEventListener('touchstart', kick);
      document.addEventListener('touchend', kick);
      document.addEventListener('mousedown', kick);
      document.addEventListener('click', kick);
    } catch (e) { /* 무시 */ }
    /* 앱을 가리면 소리를 멈추고, 돌아오면 이어서 튼다 — 가려지는 순간에 이탈 복구도 기록한다 */
    try {
      document.addEventListener('visibilitychange', function () {
        saveResume();
        if (!SG3BGM.isOn() || !SG3BGM.isSupported()) return;
        if (document.hidden) SG3BGM.stop(); else SG3BGM.start();
      });
    } catch (e) { /* 무시 */ }
    /* 앱을 닫거나 다른 앱으로 넘어가는 순간 — 지도·전투 어디서 나가도 1시간 안에 돌아올 수 있게 */
    try {
      if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('pagehide', function () { saveResume(); });
        window.addEventListener('beforeunload', function () { saveResume(); });
      }
    } catch (e) { /* 무시 */ }
  }

  /* 상황에 맞춰 BGM 테마를 바꾼다 — title·map·battle·duel·victory·crisis
     map(전략맵)은 계절마다 선율이 다르다 — 지금 달로 봄·여름·가을·겨울을 고른다.
     50차: 지도·내정(map)은 오케스트라 mp3 트랙 — 플레이어 보유 성 수(<=3 small / >=4 grand)를 넘겨 준다. */
  function bgmTheme(t) {
    try {
      if (t === 'map') {
        SG3BGM.setSeason(st ? st.month : 1);
        try {
          var n = (st && st.playerFaction && SG3Engine && SG3Engine.citiesOf) ? SG3Engine.citiesOf(st, st.playerFaction).length : 1;
          if (SG3BGM.setCities) SG3BGM.setCities(n);
        } catch (e2) { /* 무시 */ }
        SG3BGM.setTheme('map');
        return;
      }
      SG3BGM.setTheme(t);
    } catch (e) { /* 무시 */ }
  }

  /* ---------- 이탈 복구 (게임 중 어디서 나가도 1시간 안에 그 자리로) ----------
     samgukji3_resume = { slot, selCity, battle, ts }
     · 게임에 들어와 있는 동안 상태가 바뀔 때마다(성 선택·명령·전투 한 수·달 넘김)
       그리고 앱이 가려지거나 닫힐 때(visibilitychange·pagehide·beforeunload) 갱신한다.
     · 앱을 다시 열었을 때 ts 로부터 1시간이 지나지 않았으면 첫 화면을 건너뛰고
       전투 중이었으면 그 전투 화면, 아니면 그 슬롯·그 성 화면으로 바로 돌아간다.
     · [종료] 버튼으로 나갈 때만 이 기록을 지운다 — 그때는 첫 화면부터 시작한다. */
  var RESUME_KEY = 'samgukji3_resume';
  var RESUME_MS = 3600 * 1000;
  var resumeWrites = 0;

  function storage() {
    try { return (typeof localStorage !== 'undefined' && localStorage) ? localStorage : null; } catch (e) { return null; }
  }
  function saveResume() {
    if (!st) return false;
    /* 77차 — 같이하기(멀티플레이)에서는 솔로 이탈 복구 기록을 쓰지 않는다(방 채널이 이어하기를 맡는다) */
    if (st.mp && st.mp.on) return false;
    /* 99차 — 패스 앤 플레이도 솔로 이탈 복구 기록을 쓰지 않는다 (전용 저장 칸 samgukji3_hotseat_save 로 이어하기) */
    if (isHotseat()) return false;
    var ls = storage();
    if (!ls) return false;
    try {
      var rec = {
        v: 1,
        slot: activeSlot || 1,
        selCity: selCity || null,
        battle: (battle && !battle.over && !battle._applied) ? battle : null,
        ts: Date.now()
      };
      ls.setItem(RESUME_KEY, JSON.stringify(rec));
      resumeWrites++;
      return true;
    } catch (e) { return false; }
  }
  function readResume() {
    var ls = storage();
    if (!ls) return null;
    try {
      var raw = ls.getItem(RESUME_KEY);
      if (!raw) return null;
      var r = JSON.parse(raw);
      if (!r || typeof r.ts !== 'number') return null;
      return r;
    } catch (e) { return null; }
  }
  function dropResume() {
    var ls = storage();
    if (!ls) return false;
    try { ls.removeItem(RESUME_KEY); return true; } catch (e) { return false; }
  }
  function ageOfResume(nowMs) {
    var r = readResume();
    if (!r) return null;
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    return now - r.ts;
  }
  /* 복구한 전투 상태 정리 — 애니메이션 도중에 저장된 경로는 끝난 것으로 본다.
     적 차례 도중에 나갔다 왔으면 남은 적 차례를 조용히 끝내 판을 내 차례로 돌려준다. */
  function normalizeBattle(b) {
    b._aiQueue = null; b._aiCur = null; b._aiPlan = null; b._aiIdx = 0;
    (b.units || []).forEach(function (u) {
      if (u._path && u._path.length) { u._path = null; u.moved = true; }
      else u._path = null;
    });
    if (st && !b.over && b.playerSide && b.side !== b.playerSide) {
      var guard = 0;
      while (guard++ < 800 && !b.over) {
        var s = SG3Battle.phaseStep(b, st);
        if (s.done) break;
      }
    }
    return b;
  }
  /* 전투 화면 띄우기 — 시작과 복구가 같은 길을 쓴다 */
  function openBattleScreen(b) {
    battle = b;
    if (st) st.liveBattle = true;  /* 80차 — 전장 화면이 떠 있는 동안 */
    clearStrikeTimer();          // 새 전투 — 앞 전투의 결과 창 타이머를 물려받지 않는다
    autoClearTimer(); autoBattle = false; autoTicks = 0;   // 56차 — 새 전투는 수동부터
    if (SG3Battle.autoEnd) SG3Battle.autoEnd(b);
    bsel = null;
    bmode = 'move';
    bgold = false;
    animating = false;
    bgmTheme('battle');
    $('battle').classList.remove('hidden');
    if (document.documentElement && document.documentElement.classList) document.documentElement.classList.add('inbattle');
    $('bt-title').textContent = b.from + ' → ' + b.to + ' 공략전';
    renderBattle();
    blogRender();
    fitBattleLater();
    hideStrikeBanner();
    strikeShownSeq = 0;          // 새 전투 — 결과 창 기록을 처음부터
    bannerShownSeq = 0;
    noticeShownSeq = b.lastNotice ? b.lastNotice.seq : 0;
    stratShownSeq = b.lastStrat ? b.lastStrat.seq : 0;
    clashShownSeq = 0;           // 55차 — 칼·사망 숫자 연출 기록도 새로
    dmgShownSeq = 0;
    fxLive.length = 0;
    cheerShownSeq = 0;           // 53차 — 사기 독려 배지 기록도 새로
    /* 이미 결판이 난 전투(복구 도중·적 차례 정리 중 끝난 판)는 결과 창부터 띄운다.
       결과 창이 없으면 전투 화면에 갇혀 아무 것도 할 수 없다. */
    if (b.over) { showBattleResult(); return; }
    /* 84차 — 군사의 조언: 첫 전투 안내 (전투 화면 위 카드) */
    advTrigger('battle');
    if (advInBattle()) renderAdvisorGuide();
    /* 적(수비군) 차례로 열렸으면 그 차례를 바로 진행한다 — 화면이 ‘적의 차례’에서 멈춰 보이지 않게 */
    if (b.side !== b.playerSide) aiDrive();
  }
  /* 앱 시작 시 자동 복구 — 'battle' | 'map' | 'none' | 'expired' | 'lost' */
  function autoResume(nowMs) {
    var r = readResume();
    if (!r) return 'none';
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    if (!(now - r.ts < RESUME_MS)) { dropResume(); return 'expired'; }
    var s = null;
    try {
      /* 84차 — 이탈 복구는 자동저장 전용 칸(현재 진행)에서 먼저 읽는다 — 옛 기록은 슬롯으로 되돌아간다 */
      s = SG3Engine.loadAuto ? SG3Engine.loadAuto() : null;
      if (!s) s = SG3Engine.load(r.slot || 1);
    } catch (e) { s = null; }
    if (!s) { dropResume(); return 'lost'; }
    if (isModalOpen()) closeModal();
    st = s;
    activeSlot = (r.slot >= 1 && r.slot <= SG3Engine.SLOT_COUNT) ? r.slot : 1;
    try { SG3Engine.setActiveSlot(activeSlot); } catch (e) { /* 무시 */ }
    var revolts = (st.pendingRevolts || []).slice();
    if (st.phase !== 'player' && !revolts.length) { st.phase = 'player'; st.pendingBattles = st.pendingBattles || []; }
    beginGame();
    /* 고르고 있던 성까지 그대로 */
    if (r.selCity && st.cities[r.selCity]) {
      selCity = r.selCity;
      rememberOwnCity(r.selCity);
      renderMap();
      renderPanel();
    }
    var mode = 'map';
    if (r.battle && r.battle.units && r.battle.grid && !r.battle.over) {
      var rb82 = normalizeBattle(r.battle);
      /* 82차 — 군량 10배 스케일업 이전의 복구 기록이면 전투 군량을 한 번만 10배로 */
      if (rb82.supply && rb82.foodScale !== 10) {
        ['atkFood', 'atkFood0', 'defFood', 'defFoodUsed'].forEach(function (k) {
          if (typeof rb82.supply[k] === 'number') rb82.supply[k] = Math.round(rb82.supply[k] * 10);
        });
        rb82.foodScale = 10;
      }
      openBattleScreen(rb82);
      mode = 'battle';
    }
    saveResume();
    return mode;
  }

  /* ---------- 시작 화면 ---------- */
  function factionStats(sc, f) {
    var cityTroops = 0, cityCount = f.cities.length;
    f.cities.forEach(function (cn) {
      var c = SG3.city(cn);
      cityTroops += 6000 + c.land * 11 + 2000;
    });
    return { cities: cityCount, officers: f.officers.length, troops: cityTroops };
  }
  /* ---------- 시작 화면 ----------
     menu    : 청룡·백호 배경 위 5단 메뉴 (새로하기·불러오기·역사 갤러리·명예의 전당·신무장 생성)
     newgame : 56차 — 1단계 시나리오 선택(newGameStep 1) → 2단계 군주(세력) 선택(newGameStep 2)
     custom  : 신무장 생성 */
  var startScreen = 'menu';
  var newGameStep = 1;      /* 56차 — 새로하기 2단계 흐름: 1 = 시나리오 선택, 2 = 군주 선택 */
  var scTab = 'history';    /* 90차 — 시나리오 선택 탭: history(역사, 기본) | virtual(가상) */
  var mpEndedShown = null;  /* 77차 — 같이하기: 게임 종료(통일·멸망) 안내를 한 번만 */
  var gal = { tab: 'por', grp: '전체' };
  var cdraft = null;
  var CSTAT = [
    { k: 'force', n: '무력' }, { k: 'intel', n: '지력' }, { k: 'pol', n: '정치' },
    { k: 'charm', n: '매력' }, { k: 'land', n: '육지' }, { k: 'water', n: '수지' }
  ];
  var CPOINT = 400;      // 신무장 6대 능력치 합계 상한 (기본 60×6 = 360 + 40점 여유)

  function newDraft() {
    return { name: '', birth: 175, sex: 'm', trait: '통솔',
      force: 60, intel: 60, pol: 60, charm: 60, land: 60, water: 60,
      city: '허창', mode: 'faction',
      /* 85차 — 고른 유화 초상화(custom_m1~10 · custom_f1~10) 또는 직접 올린 그림('upload') */
      porId: 'custom_m1', uploadData: null };
  }
  function draftTotal(d) {
    var t = 0;
    CSTAT.forEach(function (s) { t += (Number(d[s.k]) || 0); });
    return t;
  }
  /* 한 능력치가 지금 올릴 수 있는 최대치 — 나머지 능력치 합을 뺀 만큼(최소 20, 최대 100) */
  function statCap(d, k) {
    var o = 0;
    CSTAT.forEach(function (s) { if (s.k !== k) o += (Number(d[s.k]) || 0); });
    return Math.max(20, Math.min(100, CPOINT - o));
  }
  /* 상단 바 — 좌: 🔄 가로 (하위 화면은 ← 이전) / 우: 환영 배지 + 🔊 */
  function startTop(back) {
    var left = back
      ? '<button class="stb" id="st-back">' + (typeof back === 'string' ? back : '← 이전') + '</button>'
      : (isPcDesktop()
        ? '<span class="stb pclock">🖥 가로 고정</span>'
        : (isLandscapeScreen()
          ? '<span class="stb pclock">📱 가로 화면</span>'
          : '<button class="stb" id="st-rot">🔄 ' + (rot ? '세로' : '가로') + '</button>'));
    return '<div class="stbar">' + left + '<span class="sp"></span>' +
      '<span class="wel"><i>主</i>주공, 환영합니다.</span>' +
      '<button class="stb" id="st-bgm">' + SG3BGM.icon() + '</button></div>';
  }
  function wireStartTop() {
    var b = $('st-back');
    if (b) b.onclick = function () {
      /* 77차 — 같이하기 화면의 ← 이전은 방을 나가고 첫 화면으로 */
      if (startScreen === 'multi') { if (window.SG3MP) SG3MP.leave(); startScreen = 'menu'; renderStart(); return; }
      /* 99차 — 패스 앤 플레이: 군주 선택 단계의 ← 이전은 시나리오 선택으로 */
      if (startScreen === 'hotseat') {
        if (hsSetup && hsSetup.step === 'players') { hsSetup.step = 'scenario'; renderStart(); return; }
        startScreen = 'menu'; renderStart(); return;
      }
      /* 56차 — 새로하기 2단계(군주 선택)의 ← 이전은 시나리오 선택으로 돌아간다 */
      if (startScreen === 'newgame' && newGameStep === 2) { newGameStep = 1; renderStart(); return; }
      startScreen = 'menu'; renderStart();
    };
    var r = $('st-rot');
    if (r) r.onclick = function () { toggleRot(); renderStart(); };
    var g = $('st-bgm');
    if (g) g.onclick = function () { bgmToggle(); renderStart(); };
  }
  function factionNameOf(sc, fid) {
    var out = '';
    if (sc) sc.factions.forEach(function (f) { if (f.id === fid) out = f.name; });
    return out;
  }
  /* ── 저장 칸 공통 (슬롯 1~5) ── */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function savedAtText(iso) {
    if (!iso) return '저장 시각 모름';
    var d = new Date(iso);
    if (!d || isNaN(d.getTime())) return '저장 시각 모름';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function slotTitle(m) {
    return String((m && m.title) || '삼국지 : 패자의 길').replace(/^\d+년 · /, '');
  }
  function slotFaction(m) {
    if (!m) return '';
    var f = m.factionName ? m.factionName + '군' : '';
    if (m.ruler && m.ruler !== m.factionName) f += (f ? ' · ' : '') + m.ruler;
    return f;
  }
  /* 저장된 칸 중 가장 최근 것 (없으면 null) */
  function latestSave(list) {
    var saves = list || SG3Engine.listSaves();
    var best = null;
    saves.forEach(function (s) {
      if (!s.exists) return;
      if (!best || String(s.meta.savedAt || '') > String(best.meta.savedAt || '')) best = s;
    });
    return best;
  }
  /* 84차 — 자동저장 칸 + 수동 슬롯 1~5 중 가장 최근 저장 (이어하기용) */
  function autoRec() {
    try { return SG3Engine.listAuto ? SG3Engine.listAuto() : { slot: 0, auto: true, exists: false, meta: null, bytes: 0 }; }
    catch (e) { return { slot: 0, auto: true, exists: false, meta: null, bytes: 0 }; }
  }
  function latestAny() {
    var best = latestSave();
    var a = autoRec();
    if (a.exists && (!best || String(a.meta.savedAt || '') > String(best.meta.savedAt || ''))) best = a;
    return best;
  }
  function anySaveCount() {
    var n = SG3Engine.listSaves().filter(function (s) { return s.exists; }).length;
    if (autoRec().exists) n++;
    return n;
  }
  /* 칸이 모두 찼을 때 — 가장 오래 전에 저장한 칸 (새 판이 실수로 최근 판을 지우지 않게) */
  function oldestSlot(saves) {
    var best = null;
    saves.forEach(function (s) {
      if (!s.exists) return;
      if (!best || String(s.meta.savedAt || '') < String(best.meta.savedAt || '')) best = s;
    });
    return best ? best.slot : 1;
  }
  /* 칸 하나의 카드 — ctx: 'start'·'load'(이어하기) / 'save'(저장)
     84차 — slot 0 은 자동저장 전용 칸 (수동 슬롯과 따로 보여 준다) */
  function slotCardHtml(s, ctx) {
    var isAuto = s.slot === 0 || s.auto === true;
    var no = isAuto ? '<div class="sl-no auto" title="자동저장">🔄</div>' : '<div class="sl-no">' + s.slot + '</div>';
    var cls0 = 'slotcard' + (isAuto ? ' autoslot' : '');
    if (!s.exists) {
      if (isAuto) {
        return '<div class="' + cls0 + ' empty" data-slot="0">' + no +
          '<div class="sl-main"><div class="sl-t">🔄 자동저장</div><div class="sl-d">아직 자동 저장된 판이 없습니다 — 게임을 시작하면 매달 여기에 저장됩니다</div></div></div>';
      }
      return '<div class="' + cls0 + ' empty" data-slot="' + s.slot + '">' + no +
        '<div class="sl-main"><div class="sl-t">빈 칸</div><div class="sl-d">' +
        (ctx === 'save' ? '지금 진행을 여기에 저장' : '저장된 판이 없습니다') + '</div></div></div>';
    }
    var m = s.meta || {};
    var h = '<div class="' + cls0 + (st && !isAuto && s.slot === activeSlot ? ' now' : '') + '" data-slot="' + (isAuto ? '0' : s.slot) + '">';
    h += no;
    h += '<div class="sl-main">';
    h += '<div class="sl-t">' + (isAuto ? '<span class="sl-auto-tag">🔄 자동저장</span> · ' : '') + esc(slotTitle(m)) + '</div>';
    h += '<div class="sl-f">' + esc(slotFaction(m)) + (m.year ? ' · ' + m.year + '년 ' + m.month + '월' : '') + '</div>';
    h += '<div class="sl-d">성 ' + (m.cities || 0) + ' · 장수 ' + (m.officers || 0) + '</div>';
    h += '<div class="sl-w">' + esc(savedAtText(m.savedAt)) + ' 저장</div>';
    h += '</div>';
    h += '<div class="sl-act">' + (ctx === 'save'
      ? '<span class="sl-over">덮어쓰기</span>'
      : '<span class="sl-go-mark">▶</span>') + '</div>';
    if (ctx !== 'save' && !isAuto) h += '<button class="sl-del" data-del="' + s.slot + '">삭제</button>';
    h += '</div>';
    return h;
  }
  /* 카드·삭제 버튼에 손짓을 걸어 준다 */
  function wireSlotCards(host, ctx) {
    if (!host) return;
    Array.prototype.forEach.call(host.querySelectorAll('[data-slot]'), function (card) {
      card.onclick = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        slotTap(parseInt(card.getAttribute('data-slot'), 10), ctx, card);
      };
    });
    Array.prototype.forEach.call(host.querySelectorAll('[data-del]'), function (b) {
      b.onclick = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        slotDeleteTap(parseInt(b.getAttribute('data-del'), 10), b, ctx);
      };
    });
  }
  function slotTap(slot, ctx, card) {
    if (ctx === 'save') {
      /* 74차 — 슬롯을 누르면 바로 저장하지 않고 확인 창을 띄운다(빈 칸·덮어쓰기 모두) */
      if (slot === 0) return;
      slotPending = null;
      askSaveSlot(slot);
      return;
    }
    if (!loadSlot(slot)) toast(slot === 0 ? '아직 자동 저장된 판이 없다.' : slot + '번 칸은 비어 있다.');
  }
  /* 74차 — 저장 확인 창 — 누른 칸이 빈 칸인지·기존 판인지 보여 주고 [취소]/[저장]을 묻는다 */
  function askSaveSlot(slot) {
    var s = SG3Engine.listSaves()[slot - 1];
    var exists = !!(s && s.exists);
    var m = (s && s.meta) || {};
    var cur = st ? (st.year + '년 ' + st.month + '월 · ' + esc(st.factions[st.playerFaction].name) + '군') : '-';
    var h = '<div class="slconfirm">';
    h += '<div class="sc-ic">' + (exists ? '💾' : '📄') + '</div>';
    h += '<div class="sc-t">슬롯 ' + slot + (exists ? '에 저장된 판이 있습니다' : '는 빈 칸입니다') + '</div>';
    h += '<div class="sc-box">';
    if (exists) {
      h += '<div class="sc-row"><span class="sc-k">저장된 판</span><span class="sc-v">' +
        esc(slotTitle(m)) + (m.year ? ' · ' + m.year + '년 ' + m.month + '월' : '') + ' · ' + esc(slotFaction(m)) + '</span></div>';
    }
    h += '<div class="sc-row"><span class="sc-k">지금 진행</span><span class="sc-v now">' + cur + '</span></div>';
    h += '</div>';
    h += '<div class="sc-q">' + (exists
      ? '현재 진행으로 덮어써서 저장하시겠습니까?'
      : '슬롯 ' + slot + '에 현재 진행을 저장하시겠습니까?') + '</div>';
    h += '</div>';
    openModal(exists ? '덮어쓰기 확인' : '저장 확인', h, [
      { label: '취소', close: false, onClick: function () { showSlotPicker('save'); } },
      { label: exists ? '저장하기' : '저장', cls: 'primary', onClick: function () { saveToSlot(slot); } }
    ], true);
  }
  function slotDeleteTap(slot, btn, ctx) {
    if (slotPending !== slot) {
      slotPending = slot;
      if (btn) {
        btn.textContent = '한 번 더';
        if (btn.classList) btn.classList.add('warn');
      }
      toast('슬롯 ' + slot + '의 저장을 지우려면 한 번 더 누르세요.');
      setTimeout(function () { if (slotPending === slot) slotPending = null; }, 5000);
      return;
    }
    slotPending = null;
    if (slot === 0) { SG3Engine.deleteAuto(); toast('자동 저장을 지웠다.'); }
    else { SG3Engine.deleteSave(slot); toast('슬롯 ' + slot + '을 지웠다.'); }
    if (ctx === 'start') renderStart();
    else showSlotPicker(ctx);
  }

  /* ── 게임 안 — 저장·불러오기 칸 선택 창 ── */
  function showSlotPicker(mode) {
    var saves = SG3Engine.listSaves();
    var a = autoRec();
    var h = '<div class="slotpick">';
    h += '<div class="sl-hint">' + (mode === 'save'
      ? '지금 진행을 <b>수동 슬롯 1~5</b>에 저장합니다. 수동 슬롯은 이렇게 직접 저장할 때만 바뀍니다. 매달 자동 저장은 맨 위 <b>🔄 자동저장</b> 칸에 따로 들어갑니다.'
      : '이어할 시점을 고르세요. 맨 위 <b>🔄 자동저장</b>은 매달 자동으로 저장된 최신 시점이고, 그 아래 <b>수동 슬롯 1~5</b>는 직접 저장한 판입니다. 지금 진행은 저장하지 않으면 사라집니다.') + '</div>';
    if (mode !== 'save') {
      h += '<div class="autoslot-wrap">' + slotCardHtml(a, mode) + '</div>';
      h += '<div class="sl-sep">수동 슬롯 1~5</div>';
    }
    h += '<div class="slotgrid">';
    saves.forEach(function (s) { h += slotCardHtml(s, mode); });
    h += '</div>';
    /* 89차 N2 — 저장 백업(내보내기 · 불러오기) */
    h += '<div class="bkpbar"><button class="btn mini gold" id="bkp-export">⬇ 저장 파일 내보내기</button>' +
      '<button class="btn mini" id="bkp-import">⬆ 저장 파일 불러오기</button></div></div>';
    openModal(mode === 'save' ? '저장 — 수동 슬롯 선택' : '불러오기 — 자동저장 · 수동 슬롯 선택', h, [{ label: '닫기' }], true);
    slotPending = null;
    wireSlotCards($('m-body'), mode);
    var bkpE = $('bkp-export');
    if (bkpE) bkpE.onclick = function () { exportSaveFile(st); };
    var bkpI = $('bkp-import');
    if (bkpI) bkpI.onclick = function () { pickBackupFile(); };
  }
  function saveToSlot(slot) {
    if (!st) { toast('진행 중인 판이 없다.'); return; }
    activeSlot = slot;
    SG3Engine.setActiveSlot(slot);
    if (!SG3Engine.save(st, slot)) { toast('저장 실패'); return; }
    if (isModalOpen()) closeModal();
    toast('슬롯 ' + slot + '에 저장했다.');
    renderTop();
  }

  /* ============================================================
     89차 N2 — 저장 백업(내보내기 · 불러오기) + 저장소 지속 요청
     · 내보내기: 지금 진행을 JSON 파일로 내려받는다.
     · 불러오기: JSON 파일을 검사해 지금 진행·자동저장 칸으로 복원한다(수동 슬롯은 그대로).
     · navigator.storage.persist(): 지원하는 브라우저에서 조용히 한 번 요청한다.
     ============================================================ */
  var persistAsked = false;
  function askPersistStorage() {
    if (persistAsked) return;
    persistAsked = true;
    try {
      if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
        var p = navigator.storage.persist();
        if (p && typeof p.catch === 'function') p.catch(function () { /* 무시 */ });
      }
    } catch (e) { /* 무시 */ }
  }
  function backupPayload(state, meta) {
    var f = (state && state.factions && state.factions[state.playerFaction]) || {};
    var sc = (typeof SG3 !== 'undefined' && SG3.scenario) ? SG3.scenario(state && state.scenario) : null;
    var m = meta || {};
    return {
      app: 'samgukji-paeja', kind: 'save-backup', version: 1,
      exportedAt: new Date().toISOString(),
      meta: {
        title: m.title || (sc ? sc.title : ''),
        year: (m.year !== undefined && m.year !== null) ? m.year : (state && state.year),
        month: (m.month !== undefined && m.month !== null) ? m.month : (state && state.month),
        factionName: m.factionName || f.name || '',
        ruler: m.ruler || f.ruler || '',
        turn: (m.turn !== undefined && m.turn !== null) ? m.turn : (state && state.turn)
      },
      state: state
    };
  }
  function backupFileName(state) {
    var y = (state && state.year) ? state.year : 'save';
    var mo = (state && state.month) ? pad2(state.month) : '00';
    var f = (state && state.factions && state.factions[state.playerFaction] && state.factions[state.playerFaction].name) || 'game';
    return 'samgukji-' + y + mo + '-' + String(f).replace(/[^0-9A-Za-z가-힣-]/g, '') + '.json';
  }
  function exportSaveFile(state, meta) {
    if (!state) { toast('내보낼 진행이 없다.'); return false; }
    try {
      var text = JSON.stringify(backupPayload(state, meta));
      var name = backupFileName(state);
      var blob = new Blob([text], { type: 'application/json' });
      var url = (typeof URL !== 'undefined' && URL.createObjectURL) ? URL.createObjectURL(blob) : null;
      if (!url) { toast('이 환경에서는 파일 내보내기를 지원하지 않는다.'); return false; }
      var a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try {
          if (a.parentNode) a.parentNode.removeChild(a);
          if (url && URL.revokeObjectURL) URL.revokeObjectURL(url);
        } catch (e) { /* 무시 */ }
      }, 1500);
      toast('저장 파일을 내보냈다 — ' + name);
      return true;
    } catch (e) { toast('저장 파일 내보내기 실패'); return false; }
  }
  function pickBackupFile() {
    try {
      var inp = document.getElementById('backup-file');
      if (!inp) {
        inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.json,application/json';
        inp.id = 'backup-file'; inp.style.display = 'none';
        document.body.appendChild(inp);
        inp.addEventListener('change', function () {
          var f = inp.files && inp.files[0];
          inp.value = '';
          if (!f) return;
          var rd = new FileReader();
          rd.onload = function () { askImportBackupText(String(rd.result || '')); };
          rd.onerror = function () { toast('파일을 읽지 못했다.'); };
          rd.readAsText(f);
        });
      }
      inp.click();
    } catch (e) { toast('파일 선택을 열지 못했다.'); }
  }
  function askImportBackupText(text) {
    var r = (SG3Engine.parseBackup ? SG3Engine.parseBackup(text) : { ok: false, msg: '지원하지 않는 저장 형식이다.' });
    if (!r.ok) { toast(r.msg || '저장 파일이 올바르지 않다.', 'warn'); return; }
    var m = r.meta || {};
    var cur = st ? (st.year + '년 ' + st.month + '월 · ' + esc(st.factions[st.playerFaction].name) + '군') : '없음 (시작 화면)';
    var h = '<div class="slconfirm"><div class="sc-ic">📥</div>' +
      '<div class="sc-t">저장 파일을 불러옵니다</div><div class="sc-box">' +
      '<div class="sc-row"><span class="sc-k">파일 내용</span><span class="sc-v">' + esc(slotTitle(m)) + (m.year ? ' · ' + m.year + '년 ' + m.month + '월' : '') + ' · ' + esc(slotFaction(m)) + ' · 성 ' + (m.cities || 0) + ' · 장수 ' + (m.officers || 0) + '</span></div>' +
      '<div class="sc-row"><span class="sc-k">지금 진행</span><span class="sc-v now">' + cur + '</span></div></div>' +
      '<div class="sc-q">불러오면 지금 진행과 <b>🔄 자동저장</b> 칸이 이 파일의 시점으로 바뀝니다.<br>수동 슬롯 1~5는 그대로 남습니다. 계속할까요?</div></div>';
    openModal('저장 파일 불러오기', h, [
      { label: '취소' },
      { label: '불러오기', cls: 'primary', onClick: function () { applyImportedBackup(r.state); } }
    ], true);
  }
  function applyImportedBackup(state) {
    if (!state) { toast('불러올 저장이 없다.'); return false; }
    var revolts = (state.pendingRevolts || []).slice();
    if (state.phase !== 'player' && !revolts.length) { state.phase = 'player'; state.pendingBattles = state.pendingBattles || []; }
    try { SG3Engine.autosave(state); } catch (e) { /* 무시 */ }
    if (isModalOpen()) closeModal();
    st = state;
    beginGame();
    toast('저장 파일에서 불러왔다 — ' + st.year + '년 ' + st.month + '월');
    if (revolts.length) showRevolts(revolts); else afterLoadChain();
    return true;
  }

  /* ============================================================
     99차 — 패스 앤 플레이 설정 화면
     흐름: ① 시나리오(역사 6 + 가상 6) → ② 인원(2~4인) · 난이도 · 1P→2P→(3P→4P) 군주 선택 → 1P 가림막 → 게임
     ============================================================ */
  var hsSetup = null;
  function newHotseatSetup() {
    return { step: 'scenario', tab: 'history', scenario: null, difficulty: 'normal', count: 2, picks: [] };
  }
  function openHotseatSetup() {
    hsSetup = newHotseatSetup();
    startScreen = 'hotseat';
    renderStart();
  }
  function hsScenarioCardHtml(s) {
    var offs = 0;
    s.factions.forEach(function (f) { offs += f.officers.length; });
    var isV = !!s.isVirtual;
    var badge = scPackBadge(s);
    return '<button class="scard pick' + (isV ? ' ifcard' : '') + '" data-hsc-sc="' + s.id + '">' +
      (badge ? '<span class="ifb">' + badge + '</span>' : '') +
      '<div class="y">' + esc(scYearLabel(s)) + '</div>' +
      '<div class="ti">' + esc(s.title.replace(/^\d+년 · /, '')) + '</div>' +
      '<div class="ds">' + esc(s.desc) + '</div>' +
      '<div class="sn">세력 ' + s.factions.length + ' · 장수 ' + offs + ' · 성 ' + SG3.CITIES.length + '</div>' +
      '<div class="go">이 시나리오로 ▸</div></button>';
  }
  function renderStartHotseat() {
    var el = $('start');
    if (!hsSetup) hsSetup = newHotseatSetup();
    if (hsSetup.step === 'players' && hsSetup.scenario === null) hsSetup.step = 'scenario';
    if (hsSetup.step === 'players') { renderHotseatPlayers(el); return; }
    var hist = SG3.SCENARIOS.filter(function (s) { return !s.isVirtual; });
    var virt = SG3.SCENARIOS.filter(function (s) { return !!s.isVirtual; });
    if (hsSetup.tab === 'virtual' && !virt.length) hsSetup.tab = 'history';
    var isV = hsSetup.tab === 'virtual';
    var list = isV ? virt : hist;
    var h = startTop('← 이전');
    h += '<div class="stpage s1 hs1" data-hsttab-cur="' + hsSetup.tab + '">';
    h += '<div class="brand sm"><div class="cn">🔥 한 폰 2~4인</div><div class="en">PASS &amp; PLAY · SCENARIO</div>' +
      '<div class="sub">시대를 고르세요 — 다음 화면에서 인원·난이도·군주 차례를 정합니다</div></div>';
    h += '<div class="sctabs" role="tablist" aria-label="시나리오 구분">' +
      '<button type="button" class="sctab' + (isV ? '' : ' on') + '" data-hsttab="history" role="tab" aria-selected="' + (isV ? 'false' : 'true') + '">역사 <span class="n">(' + hist.length + ')</span></button>' +
      '<button type="button" class="sctab' + (isV ? ' on' : '') + '" data-hsttab="virtual" role="tab" aria-selected="' + (isV ? 'true' : 'false') + '">가상 <span class="n">(' + virt.length + ')</span></button>' +
      '</div>';
    h += '<div class="secline"><span class="l"></span><span class="t">' + (isV ? '가상 시나리오' : '역사 시나리오') + ' (' + list.length + '종)</span><span class="l"></span></div>';
    h += '<div class="sgrid">';
    list.forEach(function (s) { h += hsScenarioCardHtml(s); });
    h += '</div>';
    h += '<div class="s1foot">시나리오를 누르면 인원·군주 선택으로 넘어갑니다<br>한 폰을 돌려 쓰며 2~4명이 번갈아 두고, 나머지 세력은 AI가 맡습니다</div>';
    h += '</div>';
    el.innerHTML = h;
    wireStartTop();
    Array.prototype.forEach.call(el.querySelectorAll('[data-hsttab]'), function (t) {
      t.onclick = function () {
        var tab = t.getAttribute('data-hsttab');
        if (tab === hsSetup.tab) return;
        hsSetup.tab = tab;
        renderStart();
      };
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-hsc-sc]'), function (c) {
      c.onclick = function () {
        hsSetup.scenario = parseInt(c.getAttribute('data-hsc-sc'), 10);
        hsSetup.step = 'players';
        hsSetup.picks = [];
        hsSetup.count = 2;
        renderStart();
      };
    });
  }
  function renderHotseatPlayers(el) {
    var sc = SG3.scenario(hsSetup.scenario) || SG3.SCENARIOS[0];
    if (!SG3Engine.DIFF_MODS[hsSetup.difficulty]) hsSetup.difficulty = 'normal';
    var maxC = Math.min(4, sc.factions.length);
    if (hsSetup.count > maxC) hsSetup.count = maxC;
    if (hsSetup.count < 2) hsSetup.count = 2;
    if (hsSetup.picks.length > hsSetup.count) hsSetup.picks = hsSetup.picks.slice(0, hsSetup.count);
    /* 고른 세력이 시나리오에 없으면 걷어낸다 */
    hsSetup.picks = hsSetup.picks.filter(function (fid) { return sc.factions.some(function (f) { return f.id === fid; }); });
    var picks = hsSetup.picks;
    var need = hsSetup.count - picks.length;
    var curN = picks.length + 1;
    var h = startTop('← 이전');
    h += '<div class="stpage hs2">';
    h += '<div class="brand sm"><div class="cn">🔥 한 폰 2~4인</div><div class="en">PASS &amp; PLAY · PLAYERS</div>' +
      '<div class="sub">' + esc(scYearLabel(sc)) + ' · ' + esc(sc.title.replace(/^\d+년 · /, '')) + '<br>' +
      '한 폰을 돌려 쓰며 번갈아 두는 패스 앤 플레이 — 나머지 세력은 AI</div></div>';
    h += '<div class="hs-setup">';
    h += '<div class="hs-sec">① 인원 — 한 폰을 같이 쓰는 사람 수</div><div class="hs-countrow">';
    for (var c = 2; c <= maxC; c++) {
      h += '<button type="button" class="hs-countb' + (hsSetup.count === c ? ' on' : '') + '" data-hscount="' + c + '">' + c + '인</button>';
    }
    h += '</div>';
    h += '<div class="hs-sec">② 난이도 — AI 세력의 강도</div><div class="hs-diffrow">';
    (SG3Engine.DIFFICULTIES || []).forEach(function (d) {
      h += '<button type="button" class="hs-diffb' + (hsSetup.difficulty === d.k ? ' on' : '') + '" data-hsdiff="' + d.k + '"><b>' + esc(d.n) + '</b><span>' + esc(d.sub) + '</span></button>';
    });
    h += '</div><div class="hs-difftip">' + esc((rulerDiffInfo(hsSetup.difficulty) || {}).desc || '') + '</div>';
    h += '<div class="hs-sec">③ 군주 선택 — 1P → ' + hsSetup.count + 'P 순서</div>';
    h += '<div class="hs-picks">';
    picks.forEach(function (fid, i) {
      var f = sc.factions.filter(function (x) { return x.id === fid; })[0] || { name: fid, color: '#888', ruler: '' };
      h += '<span class="hs-pickchip"><i style="background:' + esc(f.color) + '"></i>' + (i + 1) + 'P · ' + esc(f.name) + '군 <em>' + esc(f.ruler) + '</em></span>';
    });
    if (picks.length) h += '<button type="button" class="hs-reset" id="hs-reset">다시 고르기</button>';
    h += '</div>';
    if (need > 0) h += '<div class="hs-now">▶ <b>' + curN + 'P</b> 군주를 고르세요 — ' + need + '명 남음</div>';
    else h += '<div class="hs-now ready">✓ ' + hsSetup.count + '인 모두 골랐습니다 — 아래 [시작]을 누르세요</div>';
    h += '<div class="hs-grid">';
    sc.factions.forEach(function (f) {
      var pi = picks.indexOf(f.id);
      h += '<button type="button" class="hs-fcard' + (pi >= 0 ? ' picked' : '') + '" data-hsf="' + f.id + '"' +
        (pi >= 0 ? ' disabled aria-disabled="true"' : '') + '>' +
        '<span class="hsf-face">' + por(f.ruler, 'lg') + '</span>' +
        '<span class="hsf-nm">' + esc(f.ruler) + '</span>' +
        '<span class="hsf-sub"><i style="background:' + esc(f.color) + '"></i>' + esc(f.name) + '군</span>' +
        (pi >= 0 ? '<span class="hs-pickbadge">선택됨 · ' + (pi + 1) + 'P</span>' : '') +
        '</button>';
    });
    h += '</div>';
    h += '</div>';
    var canStart = need <= 0;
    h += '<button class="startbtn hs-startbtn' + (canStart ? '' : ' off') + '" id="hs-start"' + (canStart ? '' : ' disabled') + '>' +
      (canStart ? ('▶ ' + hsSetup.count + '인 시작 — ' + picks.map(function (fid, i) {
        var f = sc.factions.filter(function (x) { return x.id === fid; })[0] || {};
        return (i + 1) + 'P ' + (f.name || '') + '군';
      }).join(' · ')) : (curN + 'P 군주를 고르세요 (' + need + '명 남음)')) + '</button>';
    h += '<div class="r2foot">삼국지 : 패자의 길 — 패스 앤 플레이 · 인원과 군주 순서·현재 차례는 전용 저장 칸에 이어집니다</div>';
    h += '</div>';
    el.innerHTML = h;
    wireStartTop();
    Array.prototype.forEach.call(el.querySelectorAll('[data-hscount]'), function (b) {
      b.onclick = function () {
        var c = parseInt(b.getAttribute('data-hscount'), 10);
        if (!(c >= 2 && c <= maxC) || c === hsSetup.count) return;
        hsSetup.count = c;
        if (hsSetup.picks.length > c) hsSetup.picks = hsSetup.picks.slice(0, c);
        renderStart();
      };
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-hsdiff]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-hsdiff');
        if (!SG3Engine.DIFF_MODS[k] || hsSetup.difficulty === k) return;
        hsSetup.difficulty = k;
        renderStart();
      };
    });
    var rs = $('hs-reset');
    if (rs) rs.onclick = function () { hsSetup.picks = []; renderStart(); };
    Array.prototype.forEach.call(el.querySelectorAll('[data-hsf]'), function (b) {
      b.onclick = function () {
        var fid = b.getAttribute('data-hsf');
        if (hsSetup.picks.indexOf(fid) >= 0) { toast('이미 고른 세력이다 — 선택됨 표시를 보고 다른 세력을 고르세요.'); return; }
        if (hsSetup.picks.length >= hsSetup.count) return;
        hsSetup.picks.push(fid);
        renderStart();
      };
    });
    var sb = $('hs-start');
    if (sb) sb.onclick = function () {
      if (hsSetup.picks.length < hsSetup.count) { toast(curN + 'P 군주를 아직 고르지 않았다.'); return; }
      startHotseatGame();
    };
  }
  function startHotseatGame() {
    if (!hsSetup) return;
    var sc = SG3.scenario(hsSetup.scenario);
    if (!sc) return;
    var picks = hsSetup.picks.slice(0, hsSetup.count);
    if (picks.length < 2) return;
    st = SG3Engine.newGame(hsSetup.scenario, picks[0], hsSetup.difficulty, picks);
    if (!isHotseat()) { toast('패스 앤 플레이를 시작하지 못했다.'); return; }
    beginGame();
    try { advNewGame(); } catch (e) { /* 무시 */ }
    saveGame(true);
    showHotseatCurtain(st.playerFaction, { first: true, after: function () { try { showPendingEvents(); } catch (e) { /* 무시 */ } } });
  }

  function renderStart() {
    var el = $('start');
    if (!el) return;
    el.classList.remove('hidden');
    bgmTheme('title');
    if (startScreen === 'newgame') {
      if (newGameStep === 2) renderStartRuler();
      else renderStartNewGame();
    }
    else if (startScreen === 'hotseat') renderStartHotseat();
    else if (startScreen === 'multi' && window.SG3MP) { SG3MP.renderStart(el, UI.mp); }
    else if (startScreen === 'custom') renderStartCustom();
    else if (startScreen === 'slots') renderStartSlots();
    else renderStartMenu();
    /* 91차 — 회전 모드에서 #start 는 스크롤하지 않는 스테이지(고정·90° 회전)가 되고 스크롤은 안쪽 .stin 이 맡는다.
       (안드로이드 Chrome 이 '고정 + 90° 회전 + 스스로 스크롤 상자'인 요소의 내용을 돌리기 전 좌표계의 화면 폭에서
        잘라 시작 화면 오른쪽 절반이 잘리던 문제의 근본 수정 — index.html html[data-rot="1"] #start 참고) */
    var inner = document.createElement('div');
    inner.className = 'stin'; inner.id = 'stin';
    while (el.firstChild) inner.appendChild(el.firstChild);
    el.appendChild(inner);
    /* 넘치는 화면이면 ▲▼ — 그리기 직후와 한 박자 뒤(글꼴·그림 반영) 두 번 맞춘다 */
    syncRotScroll();
    setTimeout(syncRotScroll, 120);
  }

  /* ── 첫 화면 — 5단 중앙 메뉴 ── */
  function renderStartMenu() {
    var el = $('start');
    slotPending = null;
    var saves = SG3Engine.listSaves();
    var best = latestAny();
    var n = anySaveCount();
    var h = startTop(null);
    h += '<div class="menuwrap">';
    h += '<div class="stbrand"><div class="cn">삼국지 : 패자의 길</div>' +
      '<div class="en">SAMGUKJI · PATH OF THE CONQUEROR</div>' +
      '<div class="sub">정통 턴제 전략 · 46성 600명 천하통일</div></div>';
    h += '<div class="menu">';
    h += '<button class="mbtn" id="sm-new">새로하기</button>';
    h += '<button class="mpbtn" id="sm-multi"><span>🤝 같이하기 <em>2~4인 · 방 코드</em></span></button>';
    h += '<button class="mpbtn hsbtn" id="sm-hotseat"><span>🔥 한 폰 2~4인 <em>패스 앤 플레이</em></span></button>';
    h += '<button class="mbtn' + (n ? '' : ' off') + '" id="sm-load">불러오기</button>';
    h += '<button class="mbtn" id="sm-gal">역사 갤러리</button>';
    h += '<button class="mbtn" id="sm-glory">명예의 전당</button>';
    h += '<button class="mbtn green" id="sm-custom">신무장 생성</button>';
    h += '</div>';
    var hsInfo0 = (SG3Engine.hotseatSaveInfo ? SG3Engine.hotseatSaveInfo() : { exists: false, meta: null });
    if (hsInfo0.exists && hsInfo0.meta) {
      var hm0 = hsInfo0.meta;
      h += '<button class="savelink hscont" id="btn-hotseat-continue">🔥 이어하기 (패스 앤 플레이) — ' + esc(hm0.title || '') +
        (hm0.year ? ' · ' + hm0.year + '년 ' + hm0.month + '월' : '') +
        (hm0.current ? ' · 차례 ' + esc(hm0.current) : '') + '</button>';
    }
    if (best) {
      h += '<button class="savelink" id="btn-continue">이어하기 — ' + (best.slot === 0 ? '🔄 자동저장' : '슬롯 ' + best.slot) + ' · ' +
        best.meta.year + '년 ' + best.meta.month + '월 · ' + esc(slotFaction(best.meta)) +
        (n > 1 ? ' 외 ' + (n - 1) + '칸' : '') + '</button>';
    }
    h += '<div class="stfoot">성 ' + SG3.CITIES.length + ' · 장수 ' + SG3.OFFICERS.length + ' · 시나리오 ' +
      SG3.SCENARIOS.length + '종<br>매달 🔄 자동저장 + 직접 저장하는 수동 슬롯 5개</div>';
    h += '</div>';
    el.innerHTML = h;
    wireStartTop();
    $('sm-new').onclick = function () { startScreen = 'newgame'; newGameStep = 1; renderStart(); };
    var smm = $('sm-multi');
    if (smm) smm.onclick = function () { startScreen = 'multi'; renderStart(); };
    var smh = $('sm-hotseat');
    if (smh) smh.onclick = function () { openHotseatSetup(); };
    var hsc0 = $('btn-hotseat-continue');
    if (hsc0) hsc0.onclick = function () { loadHotseatSave(); };
    $('sm-load').onclick = function () {
      if (!n) { toast('저장된 진행이 없습니다. 새로하기로 시작하세요.'); return; }
      startScreen = 'slots';
      renderStart();
    };
    $('sm-gal').onclick = function () { openGallery(); };
    $('sm-glory').onclick = function () { openGlory(); };
    $('sm-custom').onclick = function () {
      if (!cdraft) cdraft = newDraft();
      startScreen = 'custom';
      renderStart();
    };
    var bc = $('btn-continue');
    if (bc) bc.onclick = function () { startScreen = 'slots'; renderStart(); };
  }

  /* ── 불러오기 — 🔄 자동저장 + 수동 슬롯 1~5 ── */
  function renderStartSlots() {
    var el = $('start');
    slotPending = null;
    var saves = SG3Engine.listSaves();
    var a = autoRec();
    var n = saves.filter(function (s) { return s.exists; }).length;
    var h = startTop('← 이전');
    h += '<div class="stpage slots">';
    h += '<div class="brand sm"><div class="cn">저장된 판</div><div class="en">CONTINUE · AUTO + SLOT 1 2 3 4 5</div></div>';
    h += '<div class="secline"><span class="l"></span><span class="t">🔄 자동저장</span><span class="l"></span></div>';
    h += '<div class="autoslot-wrap">' + slotCardHtml(a, 'start') + '</div>';
    h += '<div class="secline"><span class="l"></span><span class="t">수동 슬롯 1~5 — 직접 저장한 판</span><span class="l"></span></div>';
    h += '<div class="slotgrid">';
    saves.forEach(function (s) { h += slotCardHtml(s, 'start'); });
    h += '</div>';
    var bestS = latestAny();
    h += '<div class="bkpbar"><button class="btn mini" id="bkp-import-start">⬆ 저장 파일 불러오기</button>' +
      (bestS ? '<button class="btn mini gold" id="bkp-export-start">⬇ 최근 저장 내보내기</button>' : '') + '</div>';
    h += '<div class="slotfoot">' + (n || a.exists
      ? '자동저장 ' + (a.exists ? '있음' : '없음') + ' · 수동 슬롯 ' + n + '칸에 판이 있습니다 — 누르면 그 시점부터 이어집니다 · <b>삭제</b>는 두 번 눌러야 지워집니다'
      : '저장된 판이 없습니다 — 새로하기로 시작하세요') + '</div>';
    h += '</div>';
    el.innerHTML = h;
    wireStartTop();
    wireSlotCards(el, 'start');
    /* 89차 N2 — 저장 파일 불러오기 · 최근 저장 내보내기 */
    var bkpIs = $('bkp-import-start');
    if (bkpIs) bkpIs.onclick = function () { pickBackupFile(); };
    var bkpEs = $('bkp-export-start');
    if (bkpEs) bkpEs.onclick = function () {
      var b0 = latestAny();
      if (!b0) { toast('내보낼 저장이 없다.'); return; }
      var s0 = (b0.slot === 0) ? SG3Engine.loadAuto() : SG3Engine.load(b0.slot);
      if (!s0) { toast('저장을 읽지 못했다.'); return; }
      exportSaveFile(s0, b0.meta || null);
    };
  }

  /* ── 새로하기 1단계 — 시나리오 선택 (56차: 시나리오·군주 2단계 분리) ──
     시나리오 목록만 깔끔히 보여 주고, 카드를 누르면 2단계 군주 선택으로 넘어간다.
     90차 — 역사 (6) / 가상 (6) 탭. 기본 탭은 역사. 가상 카드에는 IF · Vol.1 / IF · Vol.2 배지. */
  function scYearLabel(s) { return (s.yearLabel || (s.year + '년')) + ' ' + s.month + '월'; }
  function scPackBadge(s) {
    if (!s.isVirtual) return '';
    if (s.packId === 'if_vol1') return 'IF · Vol.1';
    if (s.packId === 'if_vol2') return 'IF · Vol.2';
    return 'IF';
  }
  function scCardHtml(s) {
    var offs = 0;
    s.factions.forEach(function (f) { offs += f.officers.length; });
    var isV = !!s.isVirtual;
    var badge = scPackBadge(s);
    return '<button class="scard pick' + (isV ? ' ifcard' : '') + '" data-sc="' + s.id + '">' +
      (badge ? '<span class="ifb">' + badge + '</span>' : '') +
      '<div class="y">' + esc(scYearLabel(s)) + '</div>' +
      '<div class="ti">' + esc(s.title.replace(/^\d+년 · /, '')) + '</div>' +
      '<div class="ds">' + esc(s.desc) + '</div>' +
      '<div class="sn">세력 ' + s.factions.length + ' · 장수 ' + offs + ' · 성 ' + SG3.CITIES.length + '</div>' +
      '<div class="go">군주 고르기 ▸</div></button>';
  }
  function renderStartNewGame() {
    var el = $('start');
    var hist = SG3.SCENARIOS.filter(function (s) { return !s.isVirtual; });
    var virt = SG3.SCENARIOS.filter(function (s) { return !!s.isVirtual; });
    if (scTab === 'virtual' && !virt.length) scTab = 'history';
    var isV = scTab === 'virtual';
    var list = isV ? virt : hist;
    var h = startTop('← 이전');
    h += '<div class="stpage s1" data-sctab-cur="' + scTab + '">';
    h += '<div class="brand sm"><div class="cn">삼국지 : 패자의 길</div><div class="en">SCENARIO · STEP 1 / 2</div>' +
      '<div class="sub">' + (isV ? '가상 시나리오 — 역사와 다른 세계선에서 군주를 고릅니다' : '시대를 고르세요 — 다음 화면에서 그 시대의 군주를 고릅니다') + '</div></div>';
    h += '<div class="sctabs" role="tablist" aria-label="시나리오 구분">' +
      '<button type="button" class="sctab' + (isV ? '' : ' on') + '" data-sctab="history" role="tab" aria-selected="' + (isV ? 'false' : 'true') + '">역사 <span class="n">(' + hist.length + ')</span></button>' +
      '<button type="button" class="sctab' + (isV ? ' on' : '') + '" data-sctab="virtual" role="tab" aria-selected="' + (isV ? 'true' : 'false') + '">가상 <span class="n">(' + virt.length + ')</span></button>' +
      '</div>';
    h += '<div class="secline"><span class="l"></span><span class="t">' + (isV ? '가상 시나리오' : '역사 시나리오') + ' (' + list.length + '종)</span><span class="l"></span></div>';
    h += '<div class="sgrid">';
    list.forEach(function (s) { h += scCardHtml(s); });
    h += '</div>';
    h += '<div class="s1foot">시나리오를 누르면 2단계 · 군주 선택으로 넘어갑니다<br>' +
      '삼국지 : 패자의 길 — 정통 턴제 전략 시뮬레이션 · 모든 수치는 게임 밸런스를 위한 창작값입니다</div>';
    h += '</div>';
    el.innerHTML = h;
    wireStartTop();
    Array.prototype.forEach.call(el.querySelectorAll('.sctab'), function (t) {
      t.onclick = function () {
        var tab = t.getAttribute('data-sctab');
        if (tab === scTab) return;
        scTab = tab;
        renderStart();
      };
    });
    Array.prototype.forEach.call(el.querySelectorAll('.scard'), function (c) {
      c.onclick = function () {
        UI.tmpScenario = parseInt(c.getAttribute('data-sc'), 10);
        var s2 = SG3.scenario(UI.tmpScenario);
        UI.tmpFaction = s2.factions[0].id;
        newGameStep = 2;      /* 56차 — 군주 선택 화면으로 */
        renderStart();
      };
    });
  }

  /* ── 새로하기 2단계 — 군주(세력) 선택 (56차 → 76차 개편) ──
     76차: 고전 금테 창 안에
       · 미니 천하 지도 — SG3_TERRITORY 46성 영토 폴리곤 재활용. 시나리오 모든 세력의 영토를 세력 색으로 칠하고
         현재 고른 군주의 점령지(성·영토)는 금빛 테두리·밝기·깃발로 강조한다
       · 군주 초상화 카드 그리드(por 초상화 + 깃발/세력색 + 이름 + 성 수·장수 수) — 누르면 지도·요약이 즉시 갱신
       · 난이도 선택  하(초급) / 중(보통) / 상(고급)
     세로(390×844)는 위(미니 지도+요약) / 아래(초상화 그리드),
     가로·PC(844×390, 1280×800)는 좌(미니 지도) / 우(초상화 그리드). */
  var RULER_MAP_VB = '118 62 864 916';
  function rulerOwnerMap(sc) {
    var own = {};
    (sc.factions || []).forEach(function (f) {
      (f.cities || []).forEach(function (cn) { own[cn] = f; });
    });
    return own;
  }
  function rulerDiffOf(fs) {
    var t = fs.cities >= 15 ? '쉬움' : (fs.cities >= 5 ? '보통' : (fs.cities >= 2 ? '어려움' : '지옥'));
    var c = fs.cities >= 15 ? '#7fc79a' : (fs.cities >= 5 ? '#d8c27a' : (fs.cities >= 2 ? '#e0a070' : '#e07a6a'));
    return { t: t, c: c };
  }
  function rulerFlagSvg(p, color, big) {
    var k = big ? 1 : 0.72;
    return '<g class="r2flag' + (big ? ' big' : '') + '" transform="translate(' + p.x + ',' + p.y + ')">' +
      '<line x1="0" y1="8" x2="0" y2="' + (-46 * k) + '" stroke="#ffe9a8" stroke-width="' + (4 * k) + '"/>' +
      '<path d="M0 ' + (-46 * k) + ' L' + (40 * k) + ' ' + (-35 * k) + ' L0 ' + (-24 * k) + ' Z" fill="' + color +
      '" stroke="#ffe9a8" stroke-width="' + (3 * k) + '"/>' +
      '<circle cx="0" cy="8" r="' + (8 * k) + '" fill="#ffe9a8" stroke="#3a2a10" stroke-width="2"/></g>';
  }
  function rulerMiniMapHtml(sc, selFid) {
    var terr = (typeof SG3_TERRITORY !== 'undefined' && SG3_TERRITORY) ? SG3_TERRITORY : null;
    var own = rulerOwnerMap(sc);
    var sel = null;
    (sc.factions || []).forEach(function (f) { if (f.id === selFid) sel = f; });
    var h = '<svg class="r2map" viewBox="' + RULER_MAP_VB + '" preserveAspectRatio="xMidYMid meet" aria-label="천하 지도">';
    h += '<rect x="100" y="40" width="900" height="960" fill="#0e2b45"/>';
    h += '<image href="map_terrain.webp" xlink:href="map_terrain.webp" x="0" y="0" width="1000" height="1000" preserveAspectRatio="none" opacity="0.50"/>';
    /* 먼저 고르지 않은 세력 영토 → 고른 군주 영토를 맨 위에(금빛 테두리·밝게) */
    var names = terr ? Object.keys(terr) : [];
    names.forEach(function (cn) {
      var t = terr[cn], f = own[cn];
      if (!t || !t.d || (f && sel && f.id === sel.id)) return;
      var fill = f ? f.color : '#9a9078';
      h += '<path class="r2terr' + (f ? '' : ' empty') + '" d="' + t.d + '" fill="' + fill + '" fill-opacity="' +
        (f ? '0.62' : '0.26') + '" stroke="rgba(10,14,20,.55)" stroke-width="1.4"/>';
    });
    if (sel) {
      (sel.cities || []).forEach(function (cn) {
        var t = terr ? terr[cn] : null;
        if (!t || !t.d) return;
        h += '<path class="r2terr on" d="' + t.d + '" fill="' + sel.color + '" fill-opacity="0.94" stroke="#ffe9a8" stroke-width="5.5" stroke-linejoin="round"/>';
      });
    }
    /* 성 표시 — 고른 군주의 성은 깃발, 나머지는 작은 점 */
    var allCities = (typeof SG3.CITIES !== 'undefined' && SG3.CITIES) ? SG3.CITIES : [];
    allCities.forEach(function (c) {
      var cn = c.name || c;
      var p = SG3.city(cn);
      if (!p || typeof p.x !== 'number') return;
      var f = own[cn];
      var isSel = !!(f && sel && f.id === sel.id);
      if (!isSel) {
        h += '<circle class="r2cd" cx="' + p.x + '" cy="' + p.y + '" r="5" fill="' + (f ? '#0b0f16' : '#2a3038') + '" fill-opacity="0.62"/>';
      }
    });
    if (sel) {
      (sel.cities || []).forEach(function (cn, i) {
        var p = SG3.city(cn);
        if (!p || typeof p.x !== 'number') return;
        h += rulerFlagSvg(p, sel.color, cn === sel.cities[0] || i === 0);
      });
    }
    h += '</svg>';
    return h;
  }
  function rulerTopOfficers(f) {
    var arr = (f.officers || []).map(function (n) {
      var o = SG3.OFF[n];
      if (!o) return null;
      return { n: n, s: (o.force || 0) + (o.intel || 0) + (o.pol || 0) + (o.charm || 0) };
    }).filter(Boolean);
    arr.sort(function (a, b) { return b.s - a.s; });
    return arr.slice(0, 4).map(function (x) { return x.n; });
  }
  function rulerSummaryHtml(sc, f) {
    if (!f) return '';
    var fs = factionStats(sc, f);
    var dd = rulerDiffOf(fs);
    var tops = rulerTopOfficers(f);
    var h = '<div class="r2s-head"><span class="r2sflag" style="background:' + f.color + '"></span>' +
      '<b class="r2s-fn">' + esc(f.name) + '군</b><span class="r2s-ruler">군주 ' + esc(f.ruler) + '</span>' +
      '<span class="fdiff" style="color:' + dd.c + '">' + dd.t + '</span></div>';
    h += '<div class="r2s-row"><span>영지 <b>' + fs.cities + '</b>성</span><span>장수 <b>' + fs.officers + '</b>명</span>' +
      '<span>병력 <b>' + fmt(fs.troops) + '</b></span></div>';
    h += '<div class="r2s-tops"><i class="r2s-lbl">핵심 장수</i>';
    tops.forEach(function (nm) {
      h += '<span class="r2s-top">' + por(nm, 'xs') + '<em>' + esc(nm) + '</em></span>';
    });
    h += '</div>';
    return h;
  }
  function rulerDiffInfo(k) {
    var out = null;
    (SG3Engine.DIFFICULTIES || []).forEach(function (d) { if (d.k === k) out = d; });
    return out || (SG3Engine.DIFF_MODS.normal || null);
  }
  function rulerDiffHtml(cur) {
    var info = rulerDiffInfo(cur) || { k: 'normal', n: '중', sub: '보통', desc: '' };
    var h = '<div class="r2diffhd"><b>난이도</b><span>하늘을 반으로 가르는 한 판</span></div><div class="r2diffrow">';
    (SG3Engine.DIFFICULTIES || []).forEach(function (d) {
      h += '<button type="button" class="r2diffb' + (cur === d.k ? ' on' : '') + '" data-diff="' + d.k + '">' +
        '<b>' + d.n + '</b><span>' + d.sub + '</span></button>';
    });
    h += '</div><div class="r2difftip" id="r2-difftip">' + esc(info.desc || '') + '</div>';
    return h;
  }
  function updateRulerPick(sc) {
    var el = $('start');
    if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('.fcard[data-f]'), function (c) {
      if (c.getAttribute('data-f') === UI.tmpFaction) c.classList.add('on');
      else c.classList.remove('on');
    });
    var selF = sc.factions.filter(function (f) { return f.id === UI.tmpFaction; })[0] || sc.factions[0];
    var mb = $('r2-mapbox');
    if (mb) mb.innerHTML = rulerMiniMapHtml(sc, UI.tmpFaction);
    var sm = $('r2-sum');
    if (sm) sm.innerHTML = rulerSummaryHtml(sc, selF);
    var sb = $('btn-startgame');
    if (sb) sb.textContent = selF.name + '(으)로 천하에 나선다';
  }
  function updateRulerDiff() {
    var el = $('start');
    if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('[data-diff]'), function (b) {
      if (b.getAttribute('data-diff') === UI.tmpDifficulty) b.classList.add('on');
      else b.classList.remove('on');
    });
    var tip = $('r2-difftip');
    var info = rulerDiffInfo(UI.tmpDifficulty);
    if (tip && info) tip.textContent = info.desc || '';
  }
  function renderStartRuler() {
    var el = $('start');
    var sc = SG3.scenario(UI.tmpScenario) || SG3.SCENARIOS[0];
    var hasF = sc.factions.some(function (f) { return f.id === UI.tmpFaction; });
    if (!hasF) UI.tmpFaction = sc.factions[0].id;
    if (!SG3Engine.DIFF_MODS[UI.tmpDifficulty]) UI.tmpDifficulty = 'normal';
    var offs = 0;
    sc.factions.forEach(function (f) { offs += f.officers.length; });
    var selF = sc.factions.filter(function (f) { return f.id === UI.tmpFaction; })[0] || sc.factions[0];
    var h = startTop('← 이전');
    h += '<div class="stpage ruler r2page">';
    h += '<div class="rhead r2head">';
    h += '<div class="rtop"><button class="rback" id="btn-back-scn">← 시나리오 다시 고르기</button>' +
      '<span class="rstep">STEP 2 / 2 · 군주 선택</span></div>';
    h += '<div class="rr">' + esc(scYearLabel(sc)) + '</div>';
    h += '<div class="rti">' + esc(sc.title.replace(/^\d+년 · /, '')) + '</div>';
    h += '<div class="rsum">세력 ' + sc.factions.length + ' · 장수 ' + offs + ' · 성 ' + SG3.CITIES.length + ' — 군주를 고르세요</div>';
    h += '</div>';
    h += '<div class="r2body">';
    h += '<div class="r2left">';
    h += '<div class="r2mapbox gframe" id="r2-mapbox">' + rulerMiniMapHtml(sc, UI.tmpFaction) + '</div>';
    h += '<div class="r2side">';
    h += '<div class="r2sum" id="r2-sum">' + rulerSummaryHtml(sc, selF) + '</div>';
    h += '<div class="r2diff" id="r2-diff">' + rulerDiffHtml(UI.tmpDifficulty) + '</div>';
    h += '</div>';
    h += '</div>';
    h += '<div class="r2right"><div class="fgrid r2grid" id="r2-grid">';
    sc.factions.forEach(function (f) {
      var fs = factionStats(sc, f);
      var dd = rulerDiffOf(fs);
      h += '<button type="button" class="fcard r2card' + (UI.tmpFaction === f.id ? ' on' : '') + '" data-f="' + f.id + '">' +
        '<span class="r2cardface">' + por(f.ruler, 'lg') +
          '<span class="r2cardflag" style="background:' + f.color + '"></span></span>' +
        '<span class="r2cardname">' + esc(f.ruler) + '</span>' +
        '<span class="r2cardsub"><i style="background:' + f.color + '"></i>' + esc(f.name) + '군</span>' +
        '<span class="fd r2cardst">성 ' + fs.cities + ' · 장수 ' + fs.officers + '</span>' +
        '<span class="fdiff" style="color:' + dd.c + '">' + dd.t + '</span>' +
        '</button>';
    });
    h += '</div></div>';
    h += '</div>';
    h += '<button class="startbtn" id="btn-startgame">' + esc(selF.name) + '(으)로 천하에 나선다</button>';
    var made = SG3Engine.customs();
    if (made.length) {
      h += '<div style="margin-top:8px;padding:7px 10px;border-radius:9px;border:1px solid rgba(201,162,75,.24);' +
        'background:rgba(201,162,75,.07);font-size:10.5px;color:#cbbd9a;line-height:1.6">✦ 만든 신무장 ' + made.length +
        '명 — ' + made.map(function (o) { return esc(o.name); }).join('·') + ' 이(가) 이번 판에 함께 나선다.</div>';
    }
    h += '<div class="r2foot">' +
      '삼국지 : 패자의 길 — 정통 턴제 전략 시뮬레이션 · 모든 수치는 게임 밸런스를 위한 창작값입니다<br>진행 상황은 이 기기에 자동 저장됩니다</div>';
    h += '</div>';
    el.innerHTML = h;
    wireStartTop();
    $('btn-back-scn').onclick = function () { newGameStep = 1; renderStart(); };
    Array.prototype.forEach.call(el.querySelectorAll('.fcard[data-f]'), function (c) {
      c.onclick = function () {
        var fid = c.getAttribute('data-f');
        if (UI.tmpFaction === fid) return;
        UI.tmpFaction = fid;
        updateRulerPick(sc);
      };
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-diff]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-diff');
        if (!SG3Engine.DIFF_MODS[k]) return;
        UI.tmpDifficulty = k;
        updateRulerDiff();
      };
    });
    $('btn-startgame').onclick = function () {
      /* 84차 — 새 판은 🔄 자동저장 칸에만 들어간다: 수동 슬롯 1~5는 사용자가 직접 저장할 때까지 그대로 남는다 */
      st = SG3Engine.newGame(UI.tmpScenario, UI.tmpFaction, UI.tmpDifficulty);
      beginGame();
      advNewGame();
      showPendingEvents();
    };
  }

  /* ── 신무장 생성 ── */
  function renderStartCustom() {
    var el = $('start');
    if (!cdraft) cdraft = newDraft();
    var d = cdraft;
    normalizePor(d);
    var list = SG3Engine.customs();
    var total = draftTotal(d);
    var h = startTop('← 이전');
    h += '<div class="stpage">';
    h += '<div class="brand sm"><div class="cn">신무장 생성</div><div class="en">CREATE OFFICER</div></div>';
    h += '<div class="cfbody">';
    h += '<div class="face"><div class="porimg lg" id="cf-face">' + SG3Portrait.draftPortrait(d.porId, d.porId === 'upload' ? d.uploadData : '', { size: 92 }) + '</div></div>';
    h += '<div class="form">';
    h += '<div class="cfrow"><span class="lb">이름</span><input class="cftext" id="cf-name" type="text" maxlength="8" value="' + esc(d.name) + '" placeholder="예: 조운"></div>';
    h += '<div class="cfrow"><span class="lb">출생</span><input class="cfnum" id="cf-birth" type="number" value="' + d.birth + '">' +
      '<span style="font-size:10.5px;color:#9a917d">년생 · 만 15세부터 등장</span></div>';
    h += '<div class="cfrow"><span class="lb">성별</span>' + chipHtml('data-sex', [{ v: 'm', t: '남' }, { v: 'f', t: '여' }], d.sex) + '</div>';
    h += '</div></div>';
    /* 85차 — 성별에 맞는 유화풍 초상화 10종 썸네일 + 직접 그림 업로드 */
    h += '<div class="cfsec" id="cf-porsec">' + porSecTitle(d) + '</div>';
    h += '<div id="cf-porbox">' + porSectionHtml(d) + '</div>';
    h += '<div class="cfsec">특기</div><div class="cfchips">';
    Object.keys(SG3.TRAITS).forEach(function (k) {
      h += '<button class="cfchip' + (d.trait === k ? ' on' : '') + '" data-trait="' + esc(k) + '">' + esc(k) + '</button>';
    });
    h += '</div>';
    h += '<div class="cfsec">6대 능력치 — 합계 ' + CPOINT + '점까지</div>';
    CSTAT.forEach(function (s) {
      h += '<div class="cfrow"><span class="lb">' + s.n + '</span>' +
        '<input type="range" id="cf-' + s.k + '" data-k="' + s.k + '" min="20" max="100" value="' + d[s.k] + '">' +
        '<span class="val" id="cfv-' + s.k + '">' + d[s.k] + '</span></div>';
    });
    h += '<div class="cftotal' + (total > CPOINT ? ' over' : '') + '" id="cf-total">사용 ' + total + ' / ' + CPOINT +
      (total > CPOINT ? ' — ' + (total - CPOINT) + '점 초과' : ' · 남은 ' + (CPOINT - total) + '점') + '</div>';
    h += '<div class="cfsec">나타날 곳</div>';
    h += '<div class="cfrow"><span class="lb">시작 성</span><select class="cfsel" id="cf-city">' +
      SG3.CITIES.map(function (c) { return '<option value="' + esc(c.name) + '"' + (d.city === c.name ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') +
      '</select></div>';
    h += '<div class="cfrow"><span class="lb">소속</span>' + chipHtml('data-mode', [{ v: 'faction', t: '내 세력 소속' }, { v: 'free', t: '재야로 등장' }], d.mode) + '</div>';
    h += '<div class="cfrow" style="gap:6px;flex-wrap:wrap;margin-top:10px">' +
      '<button class="btn primary" id="cf-save" style="flex:1;padding:11px">이 장수로 만들기</button>' +
      '<button class="btn" id="cf-dice" style="flex:0 0 auto;padding:11px 12px">🎲 주사위</button>' +
      '<button class="btn" id="cf-even" style="flex:0 0 auto;padding:11px 12px">균등</button></div>';
    h += '<div class="cfsec">만든 장수 ' + list.length + '명</div>';
    if (!list.length) {
      h += '<div class="empty" style="padding:10px 0">아직 만든 장수가 없습니다.<br>이름과 능력치를 정해 나만의 장수를 세워 보세요.</div>';
    } else {
      h += '<div class="cflist">';
      list.forEach(function (o) {
        h += '<div class="cfitem">' + por(o.name, 'sm') +
          '<div class="grow"><div class="nm">' + esc(o.name) + ' <span style="font-size:10px;color:#9a917d">' + o.birth + '년생 · ' + esc(o.trait || '') + '</span></div>' +
          '<div class="sub">무' + o.force + ' 지' + o.intel + ' 정' + o.pol + ' 매' + o.charm + ' 육' + o.land + ' 수' + o.water +
          ' · ' + esc(o.city || '') + ' · ' + (o.mode === 'faction' ? '소속' : '재야') + '</div></div>' +
          '<button class="del" data-del="' + esc(o.name) + '">삭제</button></div>';
      });
      h += '</div>';
    }
    h += '<div style="text-align:center;font-size:10.5px;color:#8b8574;margin-top:14px;line-height:1.6">' +
      '만든 장수는 새로하기로 판을 열 때 고른 성에 나타납니다<br>고른 유화 초상화(또는 올린 그림)가 성·목록·전투·일기토 모든 화면에 그려집니다</div>';
    h += '</div>';
    el.innerHTML = h;
    wireStartTop();
    wireCustom();
  }
  function chipHtml(attr, items, cur) {
    var h = '<span class="cfchips">';
    items.forEach(function (it) {
      h += '<button class="cfchip' + (cur === it.v ? ' on' : '') + '" ' + attr + '="' + esc(it.v) + '">' + esc(it.t) + '</button>';
    });
    return h + '</span>';
  }
  function markChips(attr, val, root) {
    var els = (root || document).querySelectorAll('[' + attr + ']');
    Array.prototype.forEach.call(els, function (b) {
      if (b.getAttribute(attr) === val) b.classList.add('on'); else b.classList.remove('on');
    });
  }
  function readDraft() {
    if (!cdraft) cdraft = newDraft();
    var n = $('cf-name');
    if (n && typeof n.value === 'string' && n.value !== '') cdraft.name = n.value.replace(/^\s+|\s+$/g, '');
    var b = $('cf-birth');
    if (b && b.value) { var bv = parseInt(b.value, 10); if (!isNaN(bv)) cdraft.birth = Math.max(140, Math.min(200, bv)); }
    var c = $('cf-city');
    if (c && c.value) cdraft.city = c.value;
    return cdraft;
  }
  function updateDraftNumbers() {
    CSTAT.forEach(function (s) {
      var v = $('cfv-' + s.k);
      if (v) v.textContent = String(cdraft[s.k]);
    });
    var t = draftTotal(cdraft);
    var el = $('cf-total');
    if (el) {
      el.textContent = '사용 ' + t + ' / ' + CPOINT + (t > CPOINT ? ' — ' + (t - CPOINT) + '점 초과'
        : (t === CPOINT ? ' · 남은 0점 — 상한' : ' · 남은 ' + (CPOINT - t) + '점'));
      if (t > CPOINT) el.classList.add('over'); else el.classList.remove('over');
    }
  }
  /* 상한에 닿았을 때 손잡이·숫자를 잠깐 물들여 알린다 */
  function flashCap(inp, k) {
    var v = $('cfv-' + k);
    if (v) { v.classList.add('cap'); setTimeout(function () { if (v) v.classList.remove('cap'); }, 420); }
    if (inp) { inp.classList.add('cap'); setTimeout(function () { if (inp) inp.classList.remove('cap'); }, 420); }
  }
  function updateDraftFace() {
    var f = $('cf-face');
    if (!f) return;
    f.innerHTML = SG3Portrait.draftPortrait(cdraft.porId, cdraft.porId === 'upload' ? cdraft.uploadData : '', { size: 92 });
  }
  /* ---------- 85차 — 신무장 초상화 고르기 (성별 10종 · 내 그림 업로드) ---------- */
  function normalizePor(d) {
    if (!d) return;
    if (d.porId === 'upload' && d.uploadData && /^data:image\//.test(String(d.uploadData))) return;
    var want = d.sex === 'f' ? 'f' : 'm';
    if (!SG3Portrait.isGalleryId(d.porId) || String(d.porId).charAt(7) !== want) {
      d.porId = SG3Portrait.customDefault(want);
    }
  }
  function porSecTitle(d) {
    return '초상화 — ' + (d.sex === 'f' ? '여성' : '남성') + ' 유화풍 10종 중 선택 <span class="cfporhint">또는 내 그림 업로드</span>';
  }
  function porSectionHtml(d) {
    var ids = SG3Portrait.customGallery(d.sex);
    var h = '<div class="cfporgrid" id="cf-porgrid">';
    ids.forEach(function (id, i) {
      h += '<button type="button" class="cfpor' + (d.porId === id ? ' on' : '') + '" data-porid="' + id +
        '" aria-label="초상화 ' + (i + 1) + '번">' + SG3Portrait.galleryThumb(id) + '</button>';
    });
    h += '</div><div class="cfporup">';
    h += '<button type="button" class="cfupbtn" id="cf-upload-btn">📁 내 그림 업로드</button>';
    h += '<input type="file" id="cf-file" accept="image/*" style="display:none">';
    if (d.uploadData) {
      h += '<button type="button" class="cfupthumb' + (d.porId === 'upload' ? ' on' : '') + '" data-porid="upload" aria-label="내가 올린 그림">' +
        SG3Portrait.draftPortrait('upload', d.uploadData) + '</button>';
      h += '<button type="button" class="cfupdel" id="cf-upload-del">올린 그림 빼기</button>';
    } else {
      h += '<span class="cfuphint">폰·PC의 사진을 4:5 초상화로 잘라 넣습니다</span>';
    }
    h += '</div>';
    return h;
  }
  function wirePor() {
    var el = $('start');
    Array.prototype.forEach.call(el.querySelectorAll('[data-porid]'), function (x) {
      x.onclick = function () {
        if (!cdraft) return;
        var id = x.getAttribute('data-porid');
        if (id === 'upload') { if (!cdraft.uploadData) return; cdraft.porId = 'upload'; }
        else cdraft.porId = id;
        refreshPorUI();
      };
    });
    var ub = $('cf-upload-btn'), fi = $('cf-file');
    if (ub && fi) ub.onclick = function () { try { fi.click(); } catch (e) { /* 무시 */ } };
    if (fi) fi.onchange = function () {
      var f = fi.files && fi.files[0];
      if (!f) return;
      SG3Portrait.prepareUpload(f, function (err, data) {
        if (err) { toast(err); return; }
        cdraft.porId = 'upload'; cdraft.uploadData = data;
        refreshPorUI();
        toast('내 그림을 초상화로 넣었습니다.');
      });
    };
    var del = $('cf-upload-del');
    if (del) del.onclick = function () {
      if (!cdraft) return;
      cdraft.uploadData = null;
      if (cdraft.porId === 'upload') cdraft.porId = SG3Portrait.customDefault(cdraft.sex);
      refreshPorUI();
    };
  }
  function refreshPorUI() {
    if (!cdraft) return;
    normalizePor(cdraft);
    var sec = $('cf-porsec'), box = $('cf-porbox');
    if (sec) sec.innerHTML = porSecTitle(cdraft);
    if (box) box.innerHTML = porSectionHtml(cdraft);
    wirePor();
    updateDraftFace();
  }
  function customProblem(d) {
    if (!d.name) return '이름을 입력하세요.';
    if (d.name.length > 8) return '이름은 8자까지입니다.';
    if (d.name.indexOf('|') >= 0) return '이름에 | 는 쓸 수 없습니다.';
    /* 만든 이름을 먼저 본다 — 만든 장수는 SG3.OFF 에도 등록되기 때문 */
    var made = SG3Engine.customs();
    for (var i = 0; i < made.length; i++) if (made[i].name === d.name) return '이미 만든 장수 이름입니다.';
    if (SG3.OFF[d.name]) return '이미 삼국지에 있는 장수 이름입니다.';
    var t = draftTotal(d);
    if (t > CPOINT) return '능력치 합계가 ' + t + '점 — ' + CPOINT + '점을 넘습니다. 능력치를 줄이세요.';
    if (d.birth > 190) return '출생 연도가 너무 늦습니다(190년 이하).';
    return '';
  }
  function wireCustom() {
    var el = $('start');
    var n = $('cf-name');
    if (n) n.oninput = function () { cdraft.name = n.value; updateDraftFace(); };
    var b = $('cf-birth');
    if (b) b.oninput = function () {
      var v = parseInt(b.value, 10);
      if (!isNaN(v)) { cdraft.birth = Math.max(140, Math.min(200, v)); updateDraftFace(); }
    };
    var c = $('cf-city');
    if (c) c.onchange = function () { if (c.value) cdraft.city = c.value; };
    Array.prototype.forEach.call(el.querySelectorAll('[data-sex]'), function (x) {
      x.onclick = function () {
        var ns = x.getAttribute('data-sex');
        if (cdraft.sex !== ns) {
          cdraft.sex = ns;
          /* 성별을 바꾸면 그 성별의 기본 유화 초상화로 — 올린 그림은 그대로 둔다 */
          if (cdraft.porId !== 'upload') cdraft.porId = SG3Portrait.customDefault(ns);
        }
        markChips('data-sex', cdraft.sex, el);
        refreshPorUI();
      };
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-mode]'), function (x) {
      x.onclick = function () { cdraft.mode = x.getAttribute('data-mode'); markChips('data-mode', cdraft.mode, el); };
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-trait]'), function (x) {
      x.onclick = function () { cdraft.trait = x.getAttribute('data-trait'); markChips('data-trait', cdraft.trait, el); };
    });
    CSTAT.forEach(function (s) {
      var inp = $('cf-' + s.k);
      if (!inp) return;
      inp.oninput = function () {
        var v = parseInt(inp.value, 10);
        if (isNaN(v)) v = 60;
        v = Math.max(20, Math.min(100, v));
        /* 합계 400 상한 — 나머지 능력치 합을 뺀 만큼까지만 올라가고 거기서 멈춘다 */
        var cap = statCap(cdraft, s.k);
        if (v > cap) { v = cap; flashCap(inp, s.k); }
        cdraft[s.k] = v;
        if (String(inp.value) !== String(v)) inp.value = v;
        updateDraftNumbers();
      };
    });
    var dice = $('cf-dice');
    if (dice) dice.onclick = function () {
      /* 40~80 사이에서 굴리고, 합계가 상한을 넘지 않게 맞춘다 */
      var keys = CSTAT.map(function (s) { return s.k; });
      var left = CPOINT;
      keys.forEach(function (k, i) {
        var rest = keys.length - i - 1;
        var lo = Math.max(20, left - rest * 100), hi = Math.min(100, left - rest * 20);
        var v = Math.round(30 + Math.random() * 60);
        v = Math.max(lo, Math.min(hi, v));
        cdraft[k] = v; left -= v;
      });
      renderStart();
    };
    var even = $('cf-even');
    if (even) even.onclick = function () {
      var v = Math.min(100, Math.floor(CPOINT / CSTAT.length));
      CSTAT.forEach(function (s) { cdraft[s.k] = v; });
      renderStart();
    };
    var save = $('cf-save');
    if (save) save.onclick = function () {
      var d = readDraft();
      normalizePor(d);
      var msg = customProblem(d);
      if (msg) { toast(msg); return; }
      var r = SG3Engine.addCustom({
        name: d.name, birth: d.birth, sex: d.sex, trait: d.trait,
        force: d.force, intel: d.intel, pol: d.pol, charm: d.charm,
        land: d.land, water: d.water, city: d.city, mode: d.mode,
        portraitId: d.porId === 'upload' ? '' : d.porId,
        customPortraitData: d.porId === 'upload' ? (d.uploadData || '') : '',
        at: new Date().toISOString()
      });
      if (!r.ok) { toast(r.msg); return; }
      var made = d.name, cityN = d.city, modeN = d.mode;
      SG3Engine.registerCustom({
        name: d.name, sex: d.sex, trait: d.trait, birth: d.birth,
        force: d.force, intel: d.intel, pol: d.pol, charm: d.charm, land: d.land, water: d.water,
        portraitId: d.porId === 'upload' ? '' : d.porId,
        customPortraitData: d.porId === 'upload' ? (d.uploadData || '') : ''
      });      // 초상화·능력치를 바로 볼 수 있게 등록
      cdraft = newDraft();
      cdraft.city = cityN; cdraft.mode = modeN;
      cdraft.sex = d.sex;
      cdraft.porId = d.porId === 'upload' ? SG3Portrait.customDefault(d.sex) : d.porId;
      renderStart();
      toast(made + ' — 신무장을 만들었습니다. ' + cityN + '에 ' + (modeN === 'faction' ? '우리 세력 장수로' : '재야로') + ' 나타납니다.');
    };
    Array.prototype.forEach.call(el.querySelectorAll('[data-del]'), function (x) {
      x.onclick = function () {
        var nm = x.getAttribute('data-del');
        if (!x.classList.contains('armed')) {
          x.classList.add('armed');
          x.textContent = '정말 삭제?';
          return;
        }
        SG3Engine.removeCustom(nm);
        renderStart();
        toast(nm + ' — 만든 장수를 지웠습니다.');
      };
    });
    wirePor();
  }

  /* ── 역사 갤러리 ── */
  var ART_DESC = {
    '개간': '황무지를 일궈 토지를 늘린다. 정치가 높은 장수가 크게 늘린다.',
    '상업': '저자를 열어 상업을 키운다. 이듬해 1월 금 수입이 늘어난다.',
    '치수': '제방과 보를 손본다. 홍수·가뭄·병충해의 피해를 줄인다.',
    '순찰': '성 안을 돌며 민심을 다독인다. 민충이 오르고 민란 위험이 줄어든다.',
    '징병': '백성을 불러 병사를 모은다. 금·군량을 쓰고 민충이 조금 떨어진다.',
    '훈련': '부대를 조련해 훈련도를 올린다. 전투력과 화살 수가 늘어난다.',
    '포상': '군주가 장수에게 검과 비단을 내린다. 충성과 사기가 오른다.',
    '수색': '성과 마을을 뒤져 재야 인재를 찾아낸다.',
    '등용': '예를 갖춰 인재를 맞아들인다. 매력·설전이 높으면 성공률이 오른다.',
    '이동': '장수와 병력을 이끌고 이웃 성으로 옮긴다.',
    '수송': '금·군량·무기를 다른 성으로 보낸다.',
    '출진': '부대를 편성해 적성으로 나아간다. 이 화면에서 격자 전투가 시작된다.',
    '일기토': '적 장수와 맞붙는 결투. 무력과 특기가 승부를 가른다.',
    '승전': '성을 함락하고 깃발을 세운다.',
    '패배': '성을 잃고 패주한다. 다시 일어설 때까지가 싸움이다.',
    '유언비어': '적 성에 소문을 퍼뜨려 민충과 충성을 흔든다.',
    '민란': '민심이 돌아서 백성이 봉기한다. 진압과 회유 가운데 고른다.',
    '동맹': '이웃 세력과 손을 잡는다. 설전이 높으면 성공률이 오른다.',
    '월진행': '한 달이 흐른다. 수확·재해·AI 세력의 움직임이 이어진다.',
    '병충해': '메뚜기떼가 들판을 덮친다. 병량과 토지가 준다.',
    '도원결의': '유비·관우·장비가 복숭아꽃 아래에서 의형제를 맺는다. 관우·장비 충성 100, 거점 훈련 +10, 병력 +1,500.',
    '연환계': '초선을 둘러싼 왕윤의 연환계. 여포와 동탁이 갈라서고, 여포가 성 하나를 빼았아 여포군으로 나선다.',
    '삼고초려': '유비가 세 번 찾아가 제갈량을 얻는다. 제갈량 합류(충성 100)와 계략 성공률 +10.',
    '관도대전': '조조가 오소의 군량 창고를 불태운다. 원소군 군량 대손실, 허유 투항, 조조군 군량·사기 상승.',
    '적벽대전': '동남풍과 황개의 화공에 조조의 함대가 탄다. 조조군 병력·사기 타각, 손권·유비 동맹 18개월.',
    '이릉대전': '육손의 화공에 유비의 칠백 리 연영이 탄다. 유비군 병력 대손실, 육손 충성 100.',
  };
  function galleryFaction(name) {
    var sc = SG3.SCENARIOS[0];
    var f = '재야';
    if (sc) sc.factions.forEach(function (x) { if (x.officers.indexOf(name) >= 0) f = x.name; });
    return f;
  }
  function openGallery() {
    openModal('역사 갤러리', '', [{ label: '닫기' }], true);
    renderGallery();
  }
  function renderGallery() {
    var body = $('m-body');
    if (!body) return;
    var pr = SG3Portrait.sprites || {};
    var arts = SG3Portrait.imageArts || {};
    var pnames = Object.keys(pr), anames = Object.keys(arts);
    var hists = SG3Engine.HISTORY_EVENTS || [];
    var h = '<div class="gal-tabs">' +
      '<button class="gal-tab' + (gal.tab === 'por' ? ' on' : '') + '" data-gtab="por">명장 초상화 ' + pnames.length + '</button>' +
      '<button class="gal-tab' + (gal.tab === 'art' ? ' on' : '') + '" data-gtab="art">사건·전투 삽화 ' + anames.length + '</button>' +
      '<button class="gal-tab' + (gal.tab === 'hist' ? ' on' : '') + '" data-gtab="hist">역사 이벤트 ' + hists.length + '</button></div>';
    if (gal.tab === 'por') {
      var byG = {}, order = [];
      pnames.forEach(function (n) {
        var g = galleryFaction(n);
        if (!byG[g]) { byG[g] = []; order.push(g); }
        byG[g].push(n);
      });
      var chips = ['전체'];
      var sc = SG3.SCENARIOS[0];
      if (sc) sc.factions.forEach(function (f) { if (byG[f.name] && chips.indexOf(f.name) < 0) chips.push(f.name); });
      if (byG['재야']) chips.push('재야');
      if (chips.indexOf(gal.grp) < 0) gal.grp = '전체';
      h += '<div class="gal-chips">';
      chips.forEach(function (g) {
        h += '<button class="gal-chip' + (gal.grp === g ? ' on' : '') + '" data-ggrp="' + esc(g) + '">' + esc(g) +
          (g === '전체' ? ' ' + pnames.length : ' ' + (byG[g] ? byG[g].length : 0)) + '</button>';
      });
      h += '</div>';
      var show = gal.grp === '전체' ? pnames.slice() : (byG[gal.grp] || []);
      h += '<div class="gal-grid">';
      show.forEach(function (n) {
        var o = SG3.OFF[n] || {};
        h += '<button class="gal-card" data-gpor="' + esc(n) + '">' + por(n, 'gal') +
          '<div class="nm">' + esc(n) + '</div>' +
          '<div class="st">무' + (o.force || 0) + ' 지' + (o.intel || 0) + ' 정' + (o.pol || 0) + '</div></button>';
      });
      h += '</div>';
      h += '<div style="font-size:10px;color:#8b8574;text-align:center;padding:9px 0 2px;line-height:1.6">' +
        '이름을 누르면 능력치와 설명을 봅니다 · 나머지 장수는 이름으로 그린 초상화로 게임 안에 나옵니다</div>';
    } else if (gal.tab === 'art') {
      h += '<div class="gal-arts">';
      anames.forEach(function (k) {
        h += '<button class="gal-art" data-gart="' + esc(k) + '">' +
          '<img src="' + arts[k] + '" alt="" onerror="SG3Portrait.artFb(this)"><div class="nm">' + esc(k) + '</div></button>';
      });
      h += '</div>';
    } else {
      /* 역사 이벤트 — 겪은 이야기를 다시 본다 */
      h += '<div class="gal-arts">';
      hists.forEach(function (ev) {
        var done = !!(st && st.eventsDone && st.eventsDone[ev.id]);
        var src = arts[ev.art] || '';
        h += '<button class="gal-art" data-gev="' + esc(ev.id) + '">' +
          (src ? '<img src="' + src + '" alt="" onerror="SG3Portrait.artFb(this)">' : SG3Portrait.art(ev.art)) +
          '<div class="nm">' + esc(ev.name) + (done ? '<span class="histbadge">겪음</span>' : '') + '</div></button>';
      });
      h += '</div>';
      h += '<div style="font-size:10px;color:#8b8574;text-align:center;padding:9px 0 2px;line-height:1.6">' +
        '이야기를 누르면 삽화와 전문을 다시 봅니다' + (st ? ' · 이 판에서 겪은 사건에는 <b>겪음</b> 표시' : '') + '</div>';
    }
    body.innerHTML = h;
    Array.prototype.forEach.call(body.querySelectorAll('[data-gtab]'), function (b) {
      b.onclick = function () { gal.tab = b.getAttribute('data-gtab'); renderGallery(); };
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-ggrp]'), function (b) {
      b.onclick = function () { gal.grp = b.getAttribute('data-ggrp'); renderGallery(); };
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-gpor]'), function (b) {
      b.onclick = function () { showGalleryOfficer(b.getAttribute('data-gpor')); };
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-gart]'), function (b) {
      b.onclick = function () { showGalleryArt(b.getAttribute('data-gart')); };
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-gev]'), function (b) {
      b.onclick = function () { showHistoryStory(b.getAttribute('data-gev')); };
    });
  }
  function statLine(o) {
    return CSTAT.map(function (s) {
      return '<span class="nt"><i>' + s.n + '</i><b>' + (o[s.k] === undefined ? 0 : o[s.k]) + '</b></span>';
    }).join('');
  }
  function showGalleryOfficer(name) {
    var o = SG3.OFF[name] || { name: name };
    var isF = (SG3Portrait.females() || []).indexOf(name) >= 0;
    var role = isF ? '여성' : (o.force >= 85 ? '무장' : (o.intel >= 85 ? '모사' : (o.pol >= 85 ? '문관' : '장수')));
    var tr = SG3.TRAITS[o.trait];
    var h = '<div class="gardet">' +
      '<div class="face">' + por(name, 'lg') + '</div>' +
      '<div class="in"><div class="nm">' + esc(name) + '</div>' +
      '<div class="role">' + role + ' · ' + o.birth + '년생 · 특기 ' + esc(o.trait || '-') + '</div>' +
      '<div class="statnums">' + statLine(o) + '</div></div></div>';
    h += '<div class="desc" style="font-size:11.5px;color:#cbbd9a;line-height:1.65">' +
      (tr ? '<b style="color:#f0d48a">' + esc(o.trait) + '</b> — ' + esc(tr.desc) + '<br>' : '') +
      '무력 ' + (o.force || 0) + ' · 지력 ' + (o.intel || 0) + ' · 정치 ' + (o.pol || 0) +
      ' · 매력 ' + (o.charm || 0) + ' · 육지 ' + (o.land || 0) + ' · 수지 ' + (o.water || 0) + ' — ' +
      (o.force >= 90 ? '천하에 이름난 맹장' : (o.intel >= 90 ? '한 시대를 짊어진 지략가' : (o.pol >= 85 ? '나라를 다스리는 재상감' : '한 시대를 살아간 장수'))) + '.</div>';
    openModal(name, h, [{ label: '← 갤러리', close: false, onClick: function () { openGallery(); } }, { label: '닫기' }], true);
  }
  function showGalleryArt(key) {
    var arts = SG3Portrait.imageArts || {};
    var h = '<div class="garbig"><img src="' + (arts[key] || '') + '" alt="" onerror="SG3Portrait.artFb(this)"></div>';
    h += '<div class="gardesc">' + esc(ART_DESC[key] || '삼국지 : 패자의 길의 한 장면.') + '</div>';
    openModal(key, h, [{ label: '← 갤러리', close: false, onClick: function () { openGallery(); } }, { label: '닫기' }], true);
  }

  /* ── 명예의 전당 ── */
  function openGlory() {
    var list = SG3Engine.glory();
    var h = '';
    if (!list.length) {
      h = '<div class="empty">아직 천하를 통일한 기록이 없습니다.<br>천하를 평정하면 이곳에 이름과 연월이 남습니다.</div>';
    } else {
      var rev = list.slice().reverse();
      var best = list[0];
      list.forEach(function (r) { if (r.months && (!best.months || r.months < best.months)) best = r; });
      h += '<div class="gloryhd">천하통일 ' + list.length + '회</div>';
      h += '<div class="glorybest">최단 통일 — ' + esc(best.ruler || '') + ' · ' + esc(best.factionName || '') +
        ' · ' + (best.months || 0) + '개월 (' + best.year + '년 ' + best.month + '월)</div>';
      rev.forEach(function (r, i) {
        var glen = (r.chronicle && r.chronicle.length) ? r.chronicle.length : 0;
        h += '<div class="gloryrow"><div class="rk">' + (i + 1) + '</div><div style="flex:1;min-width:0">' +
          '<div class="nm">' + esc(r.ruler || '') + ' · ' + esc(r.factionName || '') + '</div>' +
          '<div class="sub">' + esc(String(r.title || '').replace(/^\d+년 · /, '')) + ' — ' + r.year + '년 ' + r.month +
          '월 통일 · ' + r.months + '개월 · 성 ' + (r.cities || 0) + ' · 장수 ' + (r.officers || 0) + '</div>' +
          (r.joint && r.joint.length ? '<div class="gjoint">🤝 공동 통일 — ' + esc(r.joint.join(' · ')) + '</div>' : '') +
          (glen ? '<button class="btn mini gold gchron" data-gchron="' + i + '">📜 연대기 ' + glen + '장 보기</button>' : '') +
          '</div></div>';
      });
    }
    openModal('명예의 전당', h, [{ label: '닫기' }], true);
    /* 78차 — 세력 연대기 요약도 명예의 전당에서 다시 본다 */
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-gchron]'), function (b) {
      b.onclick = function () {
        var idx = parseInt(b.getAttribute('data-gchron'), 10);
        var rec = list.length ? list.slice().reverse()[idx] : null;
        if (rec) showGloryChronicle(rec);
      };
    });
  }
  function showGloryChronicle(rec) {
    var h = '<div class="sub" style="margin-bottom:8px;font-size:11px;color:#cbbd9a;line-height:1.6">' +
      esc(rec.ruler || '') + ' · ' + esc(rec.factionName || '') + ' — ' + rec.year + '년 ' + rec.month + '월 통일 · ' + rec.months + '개월' +
      (rec.joint && rec.joint.length ? '<br>🤝 공동 통일 — ' + esc(rec.joint.join(' · ')) : '') + '</div>' +
      '<div class="endchron" id="glory-chron">' + chronListHtml(rec.chronicle || []) + '</div>';
    openModal('📜 세력 연대기 — ' + (rec.factionName || ''), h, [
      { label: '← 명예의 전당', close: false, onClick: function () { openGlory(); } },
      { label: '닫기' }
    ], true);
  }


  /* 저장 칸 하나를 불러와 그 시점부터 다시 시작한다 (slot 0 = 🔄 자동저장) */
  function loadSlot(slot) {
    var isAuto = slot === 0 || slot === 'auto' || slot === '0';
    var s = isAuto ? SG3Engine.loadAuto() : SG3Engine.load(slot);
    if (!s) return false;
    if (isModalOpen()) closeModal();
    st = s;
    if (!isAuto) { activeSlot = slot; SG3Engine.setActiveSlot(slot); }
    var revolts = (st.pendingRevolts || []).slice();
    if (st.phase !== 'player' && !revolts.length) { st.phase = 'player'; st.pendingBattles = st.pendingBattles || []; }
    beginGame();
    toast(isAuto ? '🔄 자동저장에서 이어서 시작합니다.' : '슬롯 ' + slot + '에서 이어서 시작합니다.');
    /* 민란 대응 도중에 앱을 닫은 경우 — 이어할 때 대응부터 받는다 */
    if (revolts.length) showRevolts(revolts);
    else afterLoadChain();      /* 84차 — 병사·반란 알림 → 역사 이벤트 */
    return true;
  }
  /* 칸을 고르지 않고 이어하기 — 자동저장·수동 슬롯 중 가장 최근 것으로 */
  function tryContinue(slot) {
    if (slot) return loadSlot(slot);
    var best = latestAny();
    if (!best) { toast('저장된 게임이 없다.'); return false; }
    return loadSlot(best.slot);
  }

  function beginGame() {
    armBackGuard();                   /* 89차 N1 — 게임 중 뒤로가기 보호 센티널 */
    askPersistStorage();              /* 89차 N2 — 지원하는 브라우저에서 저장소 지속을 조용히 한 번 요청 */
    mpEndedShown = null;
    var hscEl = $('hs-curtain'); if (hscEl) hscEl.classList.add('hidden');
    hsCurtain = null; hsPendingAfterCurtain = null;
    /* 78차 — 세력 연대기: 사람 군주(fid)마다 거병 기록이 없으면 넣는다 (멀티플레이 포함) */
    if (st && SG3Engine.ensureChronicleStart) SG3Engine.ensureChronicleStart(st);
    $('start').classList.add('hidden');
    $('topbar').classList.remove('hidden');
    $('panel').classList.remove('hidden');
    $('footbar').classList.remove('hidden');
    bgmTheme('map');
    FCOL = {};
    Object.keys(st.factions).forEach(function (k) { FCOL[k] = st.factions[k].color; });
    terrFxReset();                    /* 100차 — 새 판·불러오기: 영토 전환 기록 초기화(전체가 한꺼번에 번쩍이지 않게) */
    var cs = SG3Engine.citiesOf(st, st.playerFaction);
    if (cs.length) {
      var cap = st.factions[st.playerFaction].capital;
      var c = st.cities[cap] && st.cities[cap].owner === st.playerFaction ? st.cities[cap] : cs[0];
      selCity = c.name;
      lastOwnCity = c.name;
      var p = SG3.city(c.name);
      if (wide) { view.cx = 565; view.cy = 512; view.zoom = 0.92; }
      else { view.cx = p.x; view.cy = p.y; view.zoom = 2.1; }
    }
    noticesShown = st.log.length;
    renderAll();
    renderLegend();
    renderRegions();
    saveGame(true);
    /* 83차 M3 — 첫 플레이 안내는 한 번에 하나씩, 확인/진행 후에는 다시 가리지 않는다 */
    if (!guideDone) {
      setTimeout(function () {
        queueGuides(['지도의 성을 눌러 명령을 내리세요.', '명령을 다 쓰면 아래 [다음 달로 ▶] 를 누릅니다.']);
      }, 400);
    }
    /* 84차 — 군사의 조언 카드 (끝냈거나 닫은 단계면 스스로 숨는다) */
    renderAdvisorGuide();
  }
  /* 84차 — 새 판 시작: 군사의 조언을 처음(1단계)부터 */
  function advNewGame() {
    var cur = advLoad();
    if (cur.done) { hideAdvisorGuide(); return; }
    advCache = { step: 0, done: false, battle: false, hidden: false };
    advSave();
    renderAdvisorGuide();
  }

  /* ---------- 남은 행동 / 전체 장수 배지 (52차 → 74차) ----------
     세로 상단바 · 도시 헤더 · 가로 두루마리 · 가로 상태창이 같은 수치를 함께 본다.
     74차 — 행정력 한도가 없어졌다: 남은 수 = 이번 달 아직 행동하지 않은 현역 장수,
     전체 수 = 우리 세력 전체 현역 장수. 모두 행동하면 붉게 바뀌어 '이번 달은 끝' 임을 알린다. */
  function cmdLeftOf() { return st ? SG3Engine.factionPlayableCount(st) : 0; }
  function cmdMaxOf() { return st ? SG3Engine.commandPoints(st) : 0; }
  /* 70차 — 세력 전체 · 성 하나의 행동 가능 장수 (이번 달 아직 행동하지 않은 현역 장수) */
  function playableAll() { return cmdLeftOf(); }
  function playableHere(cityName) {
    return (st && cityName) ? SG3Engine.playableOfficersOf(st, cityName).length : 0;
  }
  /* 이번 달 행동 가능 장수가 하나도 없는가 */
  function noPlayable() { return !!st && playableAll() <= 0; }
  /* 83차 M4 — 세로·가로·PC 모든 모드에서 월 진행 버튼 이름을 [다음 달로 ▶]로 통일 */
  function monthBtnLabel() { return '[다음 달로 ▶]'; }
  /* 83차 H2 — 「다음 달로 ▶」 연타 잠금(1초)과 잔여 행동 확인 창 */
  var TURN_CONFIRM_KEY = 'samgukji3_turn_confirm';
  var TURN_LOCK_MS = 1000;
  var turnConfirmOn = true;
  try { if (localStorage.getItem(TURN_CONFIRM_KEY) === '0') turnConfirmOn = false; } catch (e) { turnConfirmOn = true; }
  var turnLockUntil = 0;
  function turnConfirmEnabled() { return turnConfirmOn; }
  function setTurnConfirm(on) {
    turnConfirmOn = !!on;
    try { localStorage.setItem(TURN_CONFIRM_KEY, turnConfirmOn ? '1' : '0'); } catch (e) { /* 무시 */ }
    return turnConfirmOn;
  }
  function turnLocked() { return Date.now() < turnLockUntil; }
  function resetTurnLock() { turnLockUntil = 0; }
  /* 74차 — 점은 최대 12개까지. 장수가 아주 많으면 남은 비율대로 켜진 점을 보여 주고 숫자는 정확히 N / M */
  function cmdDots(left, maxN) {
    var n = Math.min(maxN, 12);
    if (n <= 0) return '';
    var on = Math.min(n, Math.max(0, left));
    if (maxN > 12) on = left <= 0 ? 0 : (left >= maxN ? n : Math.max(1, Math.round(left / maxN * n)));
    var h = '';
    for (var i = 0; i < n; i++) h += '<s' + (i < on ? ' class="on"' : '') + '></s>';
    return h;
  }
  /* 70차 — 성 정보 상단의 '행동 가능 N/M명' 줄. 이 성을 다 썼는데 다른 성에 장수가 남았는지 함께 알린다 */
  function actLineHtml(cityName, extraCls) {
    if (!st) return '';
    var ready = playableHere(cityName);
    var tot = SG3Engine.officersOf(st, cityName).filter(function (o) { return o.faction === st.playerFaction; }).length;
    var fac = playableAll();
    var h = '<div class="actline' + (extraCls ? ' ' + extraCls : '') + (ready <= 0 ? ' zero' : '') + '"' +
      ' title="이번 달 아직 행동하지 않은 우리 장수 수 / 이 성의 우리 장수 수">' +
      '이번 달 행동 가능 <b>' + ready + '</b>/' + tot + '명';
    if (fac > ready) h += '<span class="oth"> · 다른 성에 ' + (fac - ready) + '명 남음</span>';
    else if (ready <= 0) h += '<span class="oth"> · 모든 장수 행동 완료</span>';
    return h + '</div>';
  }
  function renderCmdBadges() {
    if (!st) return;
    var left = cmdLeftOf(), maxN = cmdMaxOf(), leftZero = left <= 0;
    var noAct = noPlayable();
    /* 74차 — 남은 행동 가능 장수 / 전체 현역 장수. 모두 행동했으면 0 / M · 모두 빈 점 */
    if (noAct) left = 0;
    var zero = leftZero || noAct;
    var tb = $('tb-cmd'); if (tb) tb.textContent = left;
    var tx = $('tb-cmdmax'); if (tx) tx.textContent = '/' + maxN;
    var tw = $('tb-cmdbadge');
    if (tw) {
      tw.classList.toggle('zero', zero);
      tw.classList.toggle('noact', noAct);
      tw.title = noAct
        ? '이번 달 행동 가능 장수 없음 — 모든 장수 행동 완료. [다음 달로 ▶]으로 달을 넘기세요'
        : '이번 달 남은 행동 가능 장수 ' + left + ' / 전체 ' + maxN + '명';
    }
    /* 상단바 배지 아래 한 줄 — 행동 가능 장수가 없을 때만 보인다 */
    var tn = $('tb-cmdzero');
    if (tn) {
      tn.classList.toggle('hidden', !noAct);
      if (noAct) {
        tn.textContent = '모든 장수 행동 완료 · 달 넘기기';
        tn.title = '이번 달 행동 가능 장수 없음 (모든 장수 행동 완료) — [다음 달로 ▶]으로 달을 넘기세요';
      }
    }
    var sw = $('sb-cmdwrap');
    var sb = $('sb-cmd'); if (sb) sb.textContent = '행동 ' + left + '/' + maxN;
    if (sb && noAct) sb.textContent = '행동 0/' + maxN + ' · 모든 장수 행동 완료';
    if (sw) {
      sw.classList.toggle('zero', zero);
      sw.classList.toggle('noact', noAct);
      sw.title = noAct
        ? '이번 달 행동 가능 장수 없음 (모든 장수 행동 완료) — [다음 달로 ▶]으로 달을 넘기세요'
        : '이번 달 남은 행동 가능 장수 ' + left + ' / 전체 ' + maxN + '명';
    }
    /* 도시 헤더 배지 — 우리 성을 보고 있을 때만 */
    var pc = $('p-cmd');
    if (pc) {
      var mine = !!(selCity && st.cities[selCity] && st.cities[selCity].owner === st.playerFaction);
      pc.classList.toggle('hidden', !mine);
      pc.innerHTML = '⚡ ' + left + '<i>/' + maxN + '</i>';
      pc.classList.toggle('zero', zero);
      pc.classList.toggle('noact', noAct);
      pc.title = noAct
        ? '이번 달 행동 가능 장수 없음 (모든 장수 행동 완료)'
        : '이번 달 남은 행동 가능 장수 ' + left + ' / 전체 ' + maxN + '명';
    }
    /* 86차 — 상단 고정 📋 위임 배지 (세로 성 바 · 가로 상단 띠)
       우리 성을 보고 있으면 그 성의 위임 상태(직할/내정/군사/보조→목표)를, 다른 성을 보고 있으면
       누르자마자 우리 성의 위임 창이 열리도록 「📋 전체 성 위임」으로 바꿔 보여 준다. */
    var pd = $('p-deleg');
    if (pd) {
      var dc = selCity && st.cities ? st.cities[selCity] : null;
      var dOwn = !!(dc && dc.owner === st.playerFaction);
      if (dOwn) {
        var dm = SG3Engine.delegOf(dc);
        pd.className = 'pdeleg ' + dm;
        pd.innerHTML = '<span class="ic">📋</span><span class="lb">위임</span><b>' + esc(delegBadgeTxt(dc)) + '</b><span class="arrow">›</span>';
        pd.title = '태수 위임 — ' + SG3Engine.delegTag(st, dc) + ' · 누르면 이 성과 우리 성 전체의 위임 현황을 연다';
      } else {
        pd.className = 'pdeleg total';
        pd.innerHTML = '<span class="ic">📋</span><span class="lb">전체 성 위임</span><span class="arrow">›</span>';
        pd.title = '우리 성 전체 위임 현황 — 누르면 우리 성 기준으로 위임 창을 연다';
      }
    }
    /* 하단 [다음 달로 ▶] — 행동 가능 장수가 없으면 눈에 띄게 (83차 M4: 모든 모드 이름 통일) */
    var tbtn = $('turnbtn');
    if (tbtn) {
      tbtn.classList.toggle('noact', noAct);
      tbtn.classList.toggle('zero', zero);
      tbtn.title = noAct
        ? '이번 달 행동 가능 장수 없음 (모든 장수 행동 완료) — 눌러서 달을 넘긴다'
        : '';
    }
  }

  /* ---------- 상단 ---------- */
  function renderTop() {
    $('tb-ym').textContent = st.year + '년 ' + st.month + '월';
    $('tb-fn').textContent = st.factions[st.playerFaction].name + '군';
    var gold = 0, food = 0;
    SG3Engine.citiesOf(st, st.playerFaction).forEach(function (c) { gold += c.gold; food += c.food; });
    $('tb-gold').textContent = fmt(gold);
    $('tb-food').textContent = fmt(food);
    $('tb-cities').textContent = SG3Engine.citiesOf(st, st.playerFaction).length;
    /* 68차 — 상단 배지: 세력 작위 · 헌제 옹립 */
    var ttEl = $('tb-title');
    if (ttEl) {
      var ttl = SG3Engine.factionTitle(st, st.playerFaction);
      ttEl.textContent = ttl.n;
      ttEl.title = '세력 정보 — 「' + ttl.n + '」(' + ttl.han + ') ' + ttl.desc;
    }
    var teEl = $('tb-emp');
    if (teEl) {
      var emp0 = SG3Engine.emperorInfo(st);
      if (!emp0.city) { teEl.classList.add('hidden'); }
      else {
        teEl.classList.remove('hidden');
        if (emp0.isPlayer) {
          teEl.textContent = '👑 헌제';
          teEl.className = 'ttag emp';
          teEl.title = emp0.city + ' — 우리가 헌제를 옹립했다 (등용·세입·민충·호감도 보너스)';
        } else if (emp0.factionName) {
          teEl.textContent = '👑 ' + emp0.factionName;
          teEl.className = 'ttag emp foe';
          teEl.title = emp0.city + ' — ' + emp0.factionName + '군이 헌제를 옹립했다';
        } else {
          teEl.textContent = '👑 헌제';
          teEl.className = 'ttag emp foe';
          teEl.title = emp0.city + ' — 헌제가 머문다';
        }
      }
    }
    renderCmdBadges();          /* 52차 — 남은 명령 / 최대 명령 배지 (상단바 · 도시 헤더 · 두루마리) */
    /* 76차 — 난이도 배지: 상단바 초급·보통·고급, 가로 두루마리 '난이도 하·중·상' */
    var dmod = SG3Engine.diffMods(st), dlab = SG3Engine.difficultyLabel(st);
    var dInfo = rulerDiffInfo(dmod.k);
    var tdEl = $('tb-diff');
    if (tdEl) {
      tdEl.textContent = dmod.sub;
      tdEl.className = 'ttag diff ' + dmod.k;
      tdEl.title = '난이도 ' + dlab + (dInfo && dInfo.desc ? ' — ' + dInfo.desc : '');
    }
    var sdEl = $('sb-diff');
    if (sdEl) {
      sdEl.textContent = '난이도 ' + dmod.n;
      sdEl.title = '난이도 ' + dlab + (dInfo && dInfo.desc ? ' — ' + dInfo.desc : '');
      sdEl.className = 'bdg diffbdg ' + dmod.k;
    }
    /* 두루마리 날짜 배너 (가로 좌우분할) */
    var rd = $('sb-rd'), mon = $('sb-mon'), tx = $('sb-tax');
    if (rd) rd.textContent = st.year + '년 ' + seasonOf(st.month);
    if (mon) mon.textContent = st.month + '월';
    if (tx) tx.textContent = '세율 ' + SG3Engine.factionRateOf(st, st.playerFaction) + '%';
    /* 99차 — 패스 앤 플레이: 상단바·하단바에 현재 차례 플레이어 표시 + [턴 넘기기]/[다음 달로] 라벨 */
    syncHotseatBars();
  }

  /* ---------- 지도 ---------- */
  function mapViewBox() {
    var el = $('mapwrap');
    var r = el.getBoundingClientRect();
    var aspect = r.width > 0 ? r.height / r.width : 1.3;
    var w = 1000 / view.zoom;
    var h = w * aspect;
    return (view.cx - w / 2) + ' ' + (view.cy - h / 2) + ' ' + w + ' ' + h;
  }
  function applyView() {
    $('map').setAttribute('viewBox', mapViewBox());
  }
  function renderLegend() {
    var counts = {};
    Object.keys(st.factions).forEach(function (k) { counts[k] = 0; });
    Object.keys(st.cities).forEach(function (n) {
      var o = st.cities[n].owner;
      if (o) counts[o] = (counts[o] || 0) + 1;
    });
    var arr = Object.keys(st.factions).filter(function (k) { return counts[k] > 0; })
      .sort(function (a, b) { return counts[b] - counts[a]; });
    var h = '';
    arr.slice(0, 9).forEach(function (k) {
      h += '<span class="lg"><i class="dot" style="background:' + st.factions[k].color + '"></i>' + esc(st.factions[k].name) + ' ' + counts[k] + '</span>';
    });
    if (arr.length > 9) h += '<span class="lg">+' + (arr.length - 9) + '</span>';
    $('legend').innerHTML = h;
  }
  var REGIONS = [
    { n: '전체', x: 500, y: 480, z: 1 },
    { n: '북방', x: 720, y: 270, z: 2.1 },
    { n: '중원', x: 640, y: 400, z: 2.2 },
    { n: '서량', x: 420, y: 380, z: 2.2 },
    { n: '서촉', x: 420, y: 540, z: 2.0 },
    { n: '형주', x: 600, y: 520, z: 2.2 },
    { n: '강동', x: 760, y: 510, z: 2.2 },
    { n: '남중', x: 500, y: 700, z: 1.8 }
  ];
  function renderRegions() {
    var h = '';
    REGIONS.forEach(function (r) {
      h += '<button data-r="' + r.n + '">' + r.n + '</button>';
    });
    $('regions').innerHTML = h;
    Array.prototype.forEach.call($('regions').querySelectorAll('button'), function (b) {
      b.onclick = function () {
        var r = REGIONS.filter(function (x) { return x.n === b.getAttribute('data-r'); })[0];
        view.cx = r.x; view.cy = r.y; view.zoom = r.z;
        applyView();
        Array.prototype.forEach.call($('regions').querySelectorAll('button'), function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      };
    });
  }

  /* ---------- 화면 모드 · 레이아웃 ---------- */
  var ROT_KEY = 'samgukji3_rot';
  var lastViewportLand = null;      /* 83차 H1 — 직전 화면의 실제 가로/세로 (방향 전환 감지) */
  function viewportSize() {
    var w = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 390;
    var h = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 844;
    return { w: w, h: h };
  }
  /* 83차 H1 — 실제 화면이 가로인가 (폰을 눕혔거나 가로 웹뷰인 화면) */
  function isLandscapeScreen() {
    var v = viewportSize();
    return v.w > v.h;
  }
  /* 가로 화면(또는 640px 이상)이면 좌우 분할 — 회전 모드에서는 무조건 가로 */
  /* ---------- PC(데스크톱) 판별 (52차) ----------
     PC 에서는 90° 회전이 의미가 없고 마우스·키보드로 보는 넓은 화면이라, 가로모드에 고정한다.
       · innerWidth 900px 이상 · innerHeight 600px 이상 — 보통의 PC 브라우저 창
       · 또는 정밀 포인터(pointer: fine) + 넓은 가로 화면 — 데스크톱 브라우저가 좁게 뜼 경우
     폰(세로·가로)은 둘 다 해당되지 않아 예전처럼 🔄 가로/세로를 쓴다. */
  function isPcDesktop() {
    var v = viewportSize();
    if (v.w < 900) return false;
    if (v.h >= 600) return true;
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        var fine = window.matchMedia('(pointer: fine)');
        var hov = window.matchMedia('(hover: hover)');
        if (fine && fine.matches && (!hov || hov.matches) && v.w > v.h) return true;
      }
    } catch (e) { /* matchMedia 가 없는 환경은 폰으로 본다 */ }
    return false;
  }
  function computeWide() {
    if (isPcDesktop()) return true;       /* PC 는 언제나 가로 고정 */
    if (rot) return true;
    var v = viewportSize();
    return (v.w > v.h && v.h >= 240) || v.w >= 640;
  }
  function moveFootbar(toPanel) {
    var fb = $('footbar'), panel = $('panel'), app = $('app');
    if (!fb || !panel || !app) return;
    if (toPanel) {
      if (fb.parentNode !== panel) panel.appendChild(fb);
    } else if (fb.parentNode !== app) {
      app.appendChild(fb);
    }
  }
  function applyLayout() {
    var pc = isPcDesktop();
    var vp = viewportSize();
    var realLand = vp.w > vp.h;
    /* 83차 H1 — 실제 화면이 가로면 90° 회전 설정을 무시하고 회전 상태를 푼다 */
    if (realLand && rot) {
      rot = false;
      try { localStorage.setItem(ROT_KEY, '0'); } catch (e) { /* 무시 */ }
    }
    if (pc && rot) rot = false;            /* PC 에서는 세로 회전을 쓰지 않는다 */
    lastViewportLand = realLand;
    wide = computeWide();
    var html = document.documentElement; 
    vp = viewportSize();
    if (html && html.classList) {
      html.classList.toggle('is-wide', wide);
      html.setAttribute('data-rot', rot ? '1' : '0');
      html.setAttribute('data-pc', pc ? '1' : '0');
      /* 78차 — 90도 CSS 회전 가로 모드 표식(body.ls-rot) — 회전 전용 CSS가 함께 걸린다 */
      if (document.body && document.body.classList) document.body.classList.toggle('ls-rot', !!rot);
    }
    var app = $('app');
    if (app) {
      if (rot) {
        /* 세로 화면을 90° 돌린다 — 폭·높이를 화면에 맞춰 바꿔 꽉 찬 가로가 되게 */
        app.style.width = vp.h + 'px';
        app.style.height = vp.w + 'px';
      } else {
        app.style.width = '';
        app.style.height = '';
      }
    }
    /* 시작 화면도 같은 크기로 돌린다 (CSS 변수를 못 쓰는 환경 대비 인라인으로도) */
    var stEl = $('start');
    if (stEl && stEl.style) {
      stEl.style.width = rot ? vp.h + 'px' : '';
      stEl.style.height = rot ? vp.w + 'px' : '';
    }
    if (html && html.style && typeof html.style.setProperty === 'function') {
      html.style.setProperty('--rw', vp.h + 'px');
      html.style.setProperty('--rh', vp.w + 'px');
    }
    moveFootbar(wide);
    var tb = $('turnbtn');
    if (st && st.hotseat && st.hotseat.on) syncHotseatBars();
    else {
      if (tb && !(st && st.mp && st.mp.on && window.SG3MP)) tb.textContent = '다음 달로 ▶';
      if (st && st.mp && st.mp.on && window.SG3MP) SG3MP.updateBar();
    }
    updateNextCity();
    var hideRotBtn = pc || realLand;        /* 83차 H1 — 실제 가로에서는 🔄 회전 버튼을 숨긴다 */
    var rb = $('rotbtn');
    if (rb) { rb.textContent = rot ? '🔄 세로' : '🔄 가로'; rb.style.display = hideRotBtn ? 'none' : ''; }
    var qr = $('qb-rot');
    if (qr) {
      if (rot) qr.classList.add('on'); else qr.classList.remove('on');
      qr.style.display = hideRotBtn ? 'none' : '';
    }
    /* 회전 모드면 넘치는 상자에 ▲▼ 버튼을 붙인다 */
    syncRotScroll();
    /* 전투 중이면 바뀐 화면 크기에 맞춰 전장 격자를 다시 맞춘다 */
    if (battle) fitBattleLater();
  }
  function toggleRot() {
    /* PC 는 가로모드 전용 — 회전 자체를 받지 않는다 (버튼도 숨겨 두었다) */
    if (isPcDesktop()) { toast('PC 화면은 가로 모드로 고정된다.'); return; }
    /* 83차 H1 — 실제 화면이 가로면 90° 회전은 필요 없다 */
    if (isLandscapeScreen()) { toast('가로 화면에서는 회전 버튼을 쓸 수 없다.'); return; }
    rot = !rot;
    try { localStorage.setItem(ROT_KEY, rot ? '1' : '0'); } catch (e) { /* 무시 */ }
    applyLayout();
    if (st) { renderPanel(); applyView(); }
    toast(rot ? '가로 회전 — 좌우 분할로 본다. 한 번 더 누르면 세로.' : (wide ? '가로 화면' : '세로 화면'));
  }
  function initRot() {
    try { rot = localStorage.getItem(ROT_KEY) === '1'; } catch (e) { rot = false; }
    if (isPcDesktop()) rot = false;        /* PC 는 저장된 회전값과 상관없이 가로 고정 */
    if (isLandscapeScreen()) rot = false;  /* 83차 H1 — 실제 가로 화면이면 회전 설정을 무시 */
    applyLayout();
  }
  function seasonOf(m) { return m <= 3 ? '봄' : (m <= 6 ? '여름' : (m <= 9 ? '가을' : '겨울')); }

  /* ---------- 영토 폴리곤 ---------- */
  function terrOf(name) {
    if (typeof SG3_TERRITORY === 'undefined' || !SG3_TERRITORY) return null;
    return SG3_TERRITORY[name] || null;
  }
  /* 영토 46개 — 세력 색 **반투명 틴트**로 덮어 지형(산·강·평원)이 비쳐 보이게 한다.
     지형색은 map_terrain.webp 가 들고 있으므로 여기서는 엷게만 물들인다. */
  function terrHtml() {
    if (typeof SG3_TERRITORY === 'undefined' || !SG3_TERRITORY) return '';
    var h = '';
    Object.keys(st.cities).forEach(function (n) {
      var t = SG3_TERRITORY[n];
      if (!t || !t.d) return;
      var c = st.cities[n];
      var cls = 'terr-zone tap';
      if (!c.owner) cls += ' empty';
      else if (c.owner === st.playerFaction) cls += ' own';
      if (selCity === n) cls += ' sel';
      var fill = c.owner ? (FCOL[c.owner] || '#7a6a4a') : '#c3b190';
      h += '<path class="' + cls + '" data-tz="' + esc(n) + '" d="' + t.d + '" fill="' + fill + '"/>';
    });
    return h;
  }
  /* 국경선 — 먹색 밑선 위에 세력 색을 밝게 올려 지형 위에서도 또렷하게 */
  function lighten(hex, k) {
    var s = String(hex || '#7a6a4a').replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var r = parseInt(s.substr(0, 2), 16), g = parseInt(s.substr(2, 2), 16), b = parseInt(s.substr(4, 2), 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return hex || '#7a6a4a';
    r = Math.min(255, Math.round(r + (255 - r) * k));
    g = Math.min(255, Math.round(g + (255 - g) * k));
    b = Math.min(255, Math.round(b + (255 - b) * k));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function terrBorderHtml() {
    if (typeof SG3_TERRITORY === 'undefined' || !SG3_TERRITORY) return '';
    var h = '';
    Object.keys(st.cities).forEach(function (n) {
      var t = SG3_TERRITORY[n];
      if (!t || !t.d) return;
      var c = st.cities[n];
      var cls = 'terr-border';
      if (!c.owner) cls += ' empty';
      else if (c.owner === st.playerFaction) cls += ' own';
      var col = c.owner ? lighten(FCOL[c.owner] || '#7a6a4a', 0.30) : '#4a4030';
      h += '<path class="terr-border casing" d="' + t.d + '"/>';
      h += '<path class="' + cls + ' line" data-tz="' + esc(n) + '" d="' + t.d + '" stroke="' + col + '"/>';
    });
    return h;
  }
  /* ============================================================
     100차 — 지도 영토 색 부드러운 전환 애니메이션
     · 성의 주인이 바뀌면(아군 함락 · 타국 전쟁) 영토 색이 이전 세력 색 → 새 세력 색으로
       TERR_ANIM_MS(1.2초) 동안 크로스페이드되고, 성 노드에서 펄스 링이 퍼진다.
     · renderMap 이 지도 DOM 을 다시 그릴 때마다 TERR_LAST(마지막으로 그린 색)와 견줘 바뀐 성을 찾아낸다.
     · 타국 전쟁은 연출 동안 TERR_HOLD 로 옛 세력 색을 잡아 두고, 결과 창이 뜰 때 그 성을 새 색으로 animate 한다.
     · 테스트·디버깅용: UI.terrFx.state(name) · data-terranim="hold|running|done" 속성
     ============================================================ */
  var TERR_ANIM_MS = 1200;
  var TERR_COLOR_EMPTY = '#c3b190';
  var TERR_FX = {};          /* name → { state:'running'|'done', from, to, t0, ms, timer } */
  var TERR_HOLD = {};        /* name → 옛 세력 색 (타국 전쟁 결과 창을 기다리는 동안 잡아 둔 색) */
  var TERR_LAST = {};        /* name → 마지막으로 지도에 그린 fill */
  var TERR_READY = false;    /* 첫 renderMap 뒤부터 소유주 변화를 감지한다 */

  function terrFillOf(name) {
    var c = (st && st.cities) ? st.cities[name] : null;
    if (!c) return null;
    return c.owner ? (FCOL[c.owner] || '#7a6a4a') : TERR_COLOR_EMPTY;
  }
  function terrBorderColor(fill) {
    return (fill === TERR_COLOR_EMPTY) ? '#4a4030' : lighten(fill, 0.30);
  }
  function terrPathEl(name) {
    return document.querySelector('#terra path[data-tz="' + name + '"]');
  }
  function terrBorderEl(name) {
    return document.querySelector('#terrb path.line[data-tz="' + name + '"]');
  }
  function terrFxReset() {
    Object.keys(TERR_FX).forEach(function (n) {
      var f = TERR_FX[n];
      if (f && f.timer) { try { clearTimeout(f.timer); } catch (e) { /* 무시 */ } }
    });
    TERR_FX = {}; TERR_HOLD = {}; TERR_LAST = {}; TERR_READY = false;
    var g = $('terrfx');
    if (g) g.innerHTML = '';
  }
  /* 영토 path·국경선의 색을 맞춘다 — animate 면 fromFill 에서 toFill 로 transition 을 건다 */
  function terrFxPaint(name, fromFill, toFill, state, animate, ms) {
    var el = terrPathEl(name), bd = terrBorderEl(name);
    if (el) {
      try {
        el.style.transition = 'none';
        el.style.fill = fromFill;
        el.setAttribute('fill', fromFill);
        el.setAttribute('data-terranim', state);
        el.setAttribute('data-tanim-from', fromFill);
        el.setAttribute('data-tanim-to', toFill || fromFill);
        if (animate && toFill && toFill !== fromFill) {
          void el.getBoundingClientRect();          /* 강제 리플로 — transition 시작점 고정 */
          el.style.transition = 'fill ' + ((ms || TERR_ANIM_MS) / 1000) + 's ease-in-out';
          el.style.fill = toFill;
        }
      } catch (e) { /* 무시 */ }
    }
    if (bd) {
      try {
        bd.style.transition = 'none';
        bd.style.stroke = terrBorderColor(fromFill);
        bd.setAttribute('stroke', terrBorderColor(fromFill));
        bd.setAttribute('data-terranim', state);
        if (animate && toFill && toFill !== fromFill) {
          void bd.getBoundingClientRect();
          bd.style.transition = 'stroke ' + ((ms || TERR_ANIM_MS) / 1000) + 's ease-in-out';
          bd.style.stroke = terrBorderColor(toFill);
        }
      } catch (e) { /* 무시 */ }
    }
  }
  function terrFxLayer() {
    var svg = $('map');
    if (!svg) return null;
    var g = $('terrfx');
    if (!g) {
      g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('id', 'terrfx');
      svg.appendChild(g);
    }
    return g;
  }
  /* 성 노드에서 퍼지는 펄스 링 두 겹 */
  function terrPulse(name, color) {
    var p = SG3.city(name);
    var g = terrFxLayer();
    if (!p || !g) return false;
    var ns = 'http://www.w3.org/2000/svg';
    for (var k = 0; k < 2; k++) {
      (function (k2) {
        var c = document.createElementNS(ns, 'circle');
        c.setAttribute('class', 'terr-ring' + (k2 ? ' r2' : ''));
        c.setAttribute('cx', p.x);
        c.setAttribute('cy', p.y);
        c.setAttribute('r', 16);
        c.setAttribute('stroke', color || '#ffe08a');
        c.setAttribute('fill', 'none');
        c.setAttribute('data-terrring', name);
        if (k2) c.style.animationDelay = '0.28s';
        g.appendChild(c);
        try {
          setTimeout(function () { if (c && c.parentNode) c.parentNode.removeChild(c); }, 2000);
        } catch (e) { /* 무시 */ }
      })(k);
    }
    return true;
  }
  function terrFxStart(name, fromFill, toFill, ms) {
    ms = ms || TERR_ANIM_MS;
    if (!toFill) toFill = fromFill;
    var prev = TERR_FX[name];
    if (prev && prev.timer) { try { clearTimeout(prev.timer); } catch (e) { /* 무시 */ } }
    var rec = { state: 'running', from: fromFill, to: toFill, t0: Date.now(), ms: ms, timer: 0 };
    TERR_FX[name] = rec;
    TERR_LAST[name] = toFill;
    if (fromFill === toFill) {
      rec.state = 'done';
      var el0 = terrPathEl(name);
      if (el0) { el0.style.transition = 'none'; el0.style.fill = ''; el0.setAttribute('fill', toFill); el0.setAttribute('data-terranim', 'done'); el0.setAttribute('data-tanim-from', fromFill); el0.setAttribute('data-tanim-to', toFill); }
      var bd0 = terrBorderEl(name);
      if (bd0) { bd0.style.transition = 'none'; bd0.style.stroke = ''; bd0.setAttribute('stroke', terrBorderColor(toFill)); bd0.setAttribute('data-terranim', 'done'); }
      return rec;
    }
    terrFxPaint(name, fromFill, toFill, 'running', true, ms);
    terrPulse(name, toFill);
    rec.timer = setTimeout(function () { terrFxDone(name, rec); }, ms + 40);
    return rec;
  }
  function terrFxDone(name, rec) {
    if (!rec || TERR_FX[name] !== rec) return;
    rec.timer = 0;
    rec.state = 'done';
    var el = terrPathEl(name), bd = terrBorderEl(name);
    if (el) {
      try { el.style.transition = 'none'; el.style.fill = ''; el.setAttribute('fill', rec.to); el.setAttribute('data-terranim', 'done'); } catch (e) { /* 무시 */ }
    }
    if (bd) {
      try { bd.style.transition = 'none'; bd.style.stroke = ''; bd.setAttribute('stroke', terrBorderColor(rec.to)); bd.setAttribute('data-terranim', 'done'); } catch (e) { /* 무시 */ }
    }
  }
  /* 타국 전쟁: 함락될 성을 옛 세력 색으로 잡아 둔다(목록을 뒤에서부터 칠해 가장 이른 옛 색이 남는다) */
  function terrHoldFor(list) {
    if (!list || !list.length) return 0;
    var i, b;
    for (i = list.length - 1; i >= 0; i--) {
      b = list[i];
      if (!b || !b.captured || !b.to) continue;
      TERR_HOLD[b.to] = b.defColor || '#9a8f78';
    }
    Object.keys(TERR_HOLD).forEach(function (name) {
      TERR_LAST[name] = TERR_HOLD[name];
      terrFxPaint(name, TERR_HOLD[name], TERR_HOLD[name], 'hold', false, 0);
    });
    return Object.keys(TERR_HOLD).length;
  }
  /* 잡아 둔 옛 색을 풀고 실제 새 주인 색으로 되돌린다(건너뛰기·연출 종료) */
  function terrReleaseHolds() {
    Object.keys(TERR_HOLD).forEach(function (name) {
      delete TERR_HOLD[name];
      var cur = terrFillOf(name);
      if (cur === null) return;
      var el = terrPathEl(name), bd = terrBorderEl(name);
      if (el) {
        el.style.transition = 'none'; el.style.fill = '';
        el.setAttribute('fill', cur);
        el.removeAttribute('data-terranim'); el.removeAttribute('data-tanim-from'); el.removeAttribute('data-tanim-to');
      }
      if (bd) {
        bd.style.transition = 'none'; bd.style.stroke = '';
        bd.setAttribute('stroke', terrBorderColor(cur));
        bd.removeAttribute('data-terranim');
      }
      TERR_LAST[name] = cur;
    });
  }
  /* renderMap 이 #terra·#terrb 를 새로 그린 직후 — 전환 중/대기 중인 색을 다시 얹고, 소유주가 바뀐 성을 찾아 전환을 시작한다 */
  function terrFxAfterRender() {
    if (typeof st === 'undefined' || !st || !st.cities) return;
    /* 1) 지도 DOM 이 새로 그려졌으니 진행 중이던 전환은 최종 색으로 마무리 */
    Object.keys(TERR_FX).forEach(function (n) {
      var f = TERR_FX[n];
      if (f && f.state === 'running') {
        if (f.timer) { try { clearTimeout(f.timer); } catch (e) { /* 무시 */ } }
        f.state = 'done'; f.timer = 0;
        var el = terrPathEl(n);
        if (el) { el.style.fill = ''; el.style.transition = 'none'; el.setAttribute('fill', f.to); el.setAttribute('data-terranim', 'done'); el.setAttribute('data-tanim-from', f.from); el.setAttribute('data-tanim-to', f.to); }
        var bd = terrBorderEl(n);
        if (bd) { bd.style.stroke = ''; bd.style.transition = 'none'; bd.setAttribute('stroke', terrBorderColor(f.to)); bd.setAttribute('data-terranim', 'done'); }
        TERR_LAST[n] = f.to;
      }
    });
    /* 2) 타국 전쟁이 잡아 둔 옛 색(hold)을 새 DOM 에 다시 칠한다 */
    Object.keys(TERR_HOLD).forEach(function (n) {
      var el = terrPathEl(n), bd = terrBorderEl(n);
      if (el) {
        el.style.transition = 'none'; el.style.fill = TERR_HOLD[n];
        el.setAttribute('fill', TERR_HOLD[n]); el.setAttribute('data-terranim', 'hold');
      }
      if (bd) {
        bd.style.transition = 'none'; bd.style.stroke = terrBorderColor(TERR_HOLD[n]);
        bd.setAttribute('stroke', terrBorderColor(TERR_HOLD[n])); bd.setAttribute('data-terranim', 'hold');
      }
      TERR_LAST[n] = TERR_HOLD[n];
    });
    /* 3) 소유주가 바뀐 성 — 이전 색 → 새 색 천천히 전환.
       단 이번 달 타국 전쟁 기록(st.aiBattleLog)에 함락으로 남은 성은 곧 결과 창 연출이 보여 주므로
       지금은 옛 세력 색으로 잡아 두기만 한다(결과 창이 뜰 때 번지게). */
    var pendLog = (aiWarEnabled() && st.aiBattleLog && st.aiBattleLog.length) ? st.aiBattleLog : null;
    Object.keys(st.cities).forEach(function (n) {
      var cur = terrFillOf(n);
      if (cur === null || TERR_HOLD[n]) return;
      var prev = TERR_LAST[n];
      if (pendLog && TERR_READY && prev !== undefined && prev !== cur) {
        var holdFrom = null;
        for (var li = 0; li < pendLog.length; li++) {
          var lb = pendLog[li];
          if (lb && lb.captured && lb.to === n) { holdFrom = lb.defColor || '#9a8f78'; break; }
        }
        if (holdFrom) {
          TERR_HOLD[n] = holdFrom;
          TERR_LAST[n] = holdFrom;
          terrFxPaint(n, holdFrom, holdFrom, 'hold', false, 0);
          return;
        }
      }
      if (TERR_READY && prev !== undefined && prev !== cur) {
        terrFxStart(n, prev, cur, TERR_ANIM_MS);
        return;
      }
      TERR_LAST[n] = cur;
    });
    TERR_READY = true;
  }
  /* 지도 탭 → 영토 안이면 그 성 (성 핀에서 먼 곳을 눌렀을 때) */
  function terrPolys() {
    if (TERRPOLY) return TERRPOLY;
    TERRPOLY = {};
    if (typeof SG3_TERRITORY === 'undefined' || !SG3_TERRITORY) return TERRPOLY;
    Object.keys(SG3_TERRITORY).forEach(function (n) {
      var d = SG3_TERRITORY[n].d;
      if (!d) return;
      var loops = [], cur = null;
      d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, function (m, cmd, x, y) {
        if (cmd === 'M' || !cur) { cur = []; loops.push(cur); }
        cur.push([parseFloat(x), parseFloat(y)]);
        return m;
      });
      TERRPOLY[n] = loops;
    });
    return TERRPOLY;
  }
  function terrHit(x, y) {
    var P = terrPolys();
    var hit = null;
    Object.keys(P).forEach(function (n) {
      if (hit) return;
      var inside = false;
      P[n].forEach(function (loop) {
        for (var i = 0, j = loop.length - 1; i < loop.length; j = i++) {
          var xi = loop[i][0], yi = loop[i][1], xj = loop[j][0], yj = loop[j][1];
          if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
        }
      });
      if (inside) hit = n;
    });
    return hit;
  }
  /* 이름표가 겹치지 않게 — 영토 무게중심에서 살짝 밀어 배치 (되도록 영토 안에) */
  function inTerr(name, x, y) {
    var P = terrPolys();
    if (!P[name]) return true;
    var inside = false;
    P[name].forEach(function (loop) {
      for (var i = 0, j = loop.length - 1; i < loop.length; j = i++) {
        var xi = loop[i][0], yi = loop[i][1], xj = loop[j][0], yj = loop[j][1];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
      }
    });
    return inside;
  }
  function labelSpots(fs0, sp0Badge) {
    var out = {};
    var boxes = [];
    /* 성끼리 가까울수록 이름표를 작게 — 중원처럼 빽빽한 곳도 겹치지 않게 */
    var near = {};
    var all = Object.keys(st.cities);
    all.forEach(function (n) {
      var p = SG3.city(n);
      var bd = 1e9;
      all.forEach(function (m) {
        if (m === n) return;
        var q = SG3.city(m);
        var d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < bd) bd = d;
      });
      near[n] = bd;
    });
    var order = all.map(function (n) { return { n: n, t: terrOf(n) }; })
      .sort(function (a, b) { return ((b.t ? b.t.area : 0) - (a.t ? a.t.area : 0)); });
    order.forEach(function (o) {
      var p = SG3.city(o.n);
      if (!p) return;
      var fs = Math.max(12, Math.min(fs0, near[o.n] * 0.34));
      var ax = o.t ? o.t.cx : p.x;
      var ay = o.t ? o.t.cy : p.y;
      var w = o.n.length * fs * 1.02 + 5;
      var hgt = fs * (sp0Badge ? 1.85 : 1.5);
      /* 86차 — 위임 중인 우리 성은 이름표 아래 위임 태그(내정·군사·보조→성)만큼 자리를 더 잡는다 */
      var dcl = st.cities[o.n];
      if (dcl && dcl.owner === st.playerFaction && SG3Engine.delegOf(dcl) !== 'direct') {
        hgt = fs * (sp0Badge ? 2.86 : 2.16);
        var dtxt0 = mapDelegTxt(o.n);
        var df0 = Math.max(9.5, fs * 0.5);
        var tw0 = dtxt0.length * df0 * 1.04 + df0 * 1.3;
        if (tw0 > w) w = tw0;
      }
      var cand = [];
      var dyy = [0, 0.75, -0.75, 1.5, -1.5, 2.25, -2.25];
      var dxx = [0, -0.5, 0.5, -1.0, 1.0];
      for (var a = 0; a < dyy.length; a++) {
        for (var b = 0; b < dxx.length; b++) {
          if (a > 0 && dxx[b] === 0 && (a % 2 === 0)) continue;
          cand.push([dxx[b] * w, dyy[a] * hgt]);
        }
      }
      /* 영토 안에 들면서 다른 이름표와 가장 적게 겹치는 자리를 고른다 */
      var pick = cand[0], bestScore = 1e18;
      for (var i = 0; i < cand.length; i++) {
        var px2 = ax + cand[i][0], py2 = ay + cand[i][1];
        var inT = inTerr(o.n, px2, py2);
        var bx = px2 - w / 2;
        var by = py2 - fs * 0.62;
        var ov = 0;
        for (var k = 0; k < boxes.length; k++) {
          var b = boxes[k];
          var ox = Math.min(bx + w, b[0] + b[2]) - Math.max(bx, b[0]);
          var oy = Math.min(by + hgt, b[1] + b[3]) - Math.max(by, b[1]);
          if (ox > 0 && oy > 0) ov += ox * oy;
        }
        /* 성 핀(반지름 13) 위에 글자가 깔리지 않게 — 핀 근처는 감점 */
        var pd = Math.hypot(px2 - p.x, py2 - p.y);
        var score = ov + (inT ? 0 : 4000) + (pd < 17 ? 600 : 0);
        if (score < bestScore) { bestScore = score; pick = cand[i]; }
        if (bestScore === 0) break;
      }
      boxes.push([ax + pick[0] - w / 2, ay + pick[1] - fs * 0.62, w, hgt]);
      out[o.n] = { x: ax + pick[0], y: ay + pick[1], fs: fs };
    });
    return out;
  }

  /* ---------- 지도 길목 이동 연출 (51차) ----------
     출발 성 좌표에서 도착 성 좌표까지 그려진 도로(곡선)를 그대로 따라
     이동=🐎(말 탄 장수) · 수송=📦(물자 수레) 아이콘이 0.9초 동안 미끄러지듯 지나간다. */
  function roadGeom(a, b) {
    /* a·b 순서가 바뀌어도 같은 곡선이 나오게 이름순으로 고정한다 —
       지도에 그린 도로와 mapMarchFx 연출이 어느 방향("A→B"든 "B→A"든)에서도 같은 선을 따라간다. */
    if (a > b) { var sw = a; a = b; b = sw; }
    var A = SG3.city(a), B = SG3.city(b);
    if (!A || !B) return null;
    var key = a + '|' + b;
    var hs = 0, i;
    for (i = 0; i < key.length; i++) hs = (hs * 31 + key.charCodeAt(i)) % 997;
    var dx = B.x - A.x, dy = B.y - A.y;
    var bow = ((hs % 7) - 3) * 0.05;
    var qx = Math.round((A.x + B.x) / 2 - dy * bow);
    var qy = Math.round((A.y + B.y) / 2 + dx * bow);
    return {
      x1: A.x, y1: A.y, qx: qx, qy: qy, x2: B.x, y2: B.y,
      d: 'M' + A.x + ',' + A.y + ' Q' + qx + ',' + qy + ' ' + B.x + ',' + B.y
    };
  }
  function mapMarchFx(from, to, kind) {
    var fx = $('mapfx');
    var g = roadGeom(from, to);
    if (!fx || !g) return false;
    var isMove = kind !== 'transport';
    var icon = isMove ? '🐎' : '📦';
    var label = isMove ? '이동' : '수송';
    var id = 'mfx' + (++fxSeq);
    fx.innerHTML =
      '<path class="mfx-road" d="' + g.d + '"/>' +
      '<g class="mfx-ico ' + (isMove ? 'mv' : 'tr') + '" id="' + id + '">' +
        '<circle class="mfx-halo" r="12"/>' +
        '<text class="mfx-em" y="5">' + icon + '</text>' +
        '<text class="mfx-lb" y="-16">' + label + '</text>' +
      '</g>';
    var el = $(id);
    if (!el) return false;
    var STEPS = 30;
    var at = function (t) {
      var mt = 1 - t;
      return {
        x: mt * mt * g.x1 + 2 * mt * t * g.qx + t * t * g.x2,
        y: mt * mt * g.y1 + 2 * mt * t * g.qy + t * t * g.y2
      };
    };
    var place = function (t) {
      var p = at(t);
      el.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')');
    };
    place(0);
    var i = 0;
    var tick = function () {
      i++;
      var t = i / STEPS;
      place(t > 1 ? 1 : t);
      if (i < STEPS) { setTimeout(tick, Math.round(MOVEFX_MS / STEPS)); return; }
      setTimeout(function () { if (fx && el && el.parentNode === fx) fx.innerHTML = ''; }, 280);
    };
    setTimeout(tick, Math.round(MOVEFX_MS / STEPS));
    return true;
  }

  /* ============================================================
     95차 — 타국 전쟁 연출 (AI vs AI)
     턴이 넘어갈 때 다른 나라끼리 싸운 기록(st.aiBattleLog)을 지도 위에서
     차례대로 보여 준다 — 진군 화살표·말 탄 장군(기병) 돌격 · 교전 불꽃 · 승패 배너.
     · ☰ 메뉴 「⚔️ 타국 전쟁 연출 — 켜짐/끔」 (localStorage samgukji3_ai_war_anim, 기본 켜짐)
     · 102차 — 자동 넘김 없음(수동): 기병 도착·충돌 뒤 배너에 머문다.
       [계속 ▶]/[결과 보기 ▶] 또는 배너 몸통 탭 → 다음 전투/결과 창 · [닫기] → 즉시 종료(aiWarEndAll)
     · 최대 8건까지 재생, 나머지는 마지막에 요약 1줄(요약도 [계속 ▶]·[닫기]로 넘김)
     ============================================================ */
  var AIWAR_KEY = 'samgukji3_ai_war_anim';
  var AIWAR_MS = 1850;            /* 101차 — 기병 이동 1.25초 + 도착 충돌 감상 0.6초. 102차부터 자동 넘김에는 쓰지 않는다(수동 넘김) */
  var AIWAR_MOVE_MS = 1250;       /* 101차 — 기병이 출발 성 → 도착 성까지 달리는 시간 */
  var AIWAR_MAX = 8;
  var aiWarOn = true;
  try { if (localStorage.getItem(AIWAR_KEY) === '0') aiWarOn = false; } catch (e) { aiWarOn = true; }
  function aiWarEnabled() { return aiWarOn; }
  function setAiWar(on) {
    aiWarOn = !!on;
    try { localStorage.setItem(AIWAR_KEY, aiWarOn ? '1' : '0'); } catch (e) { /* 무시 */ }
    if (!aiWarOn && (aiWarState || aiWarResState)) aiWarEndAll();
    if (!aiWarOn) { terrReleaseHolds(); aiWarCine(false); }
    return aiWarOn;
  }
  /* 100차 — 타국 전쟁 연출·결과 창이 뜨는 동안 세로 화면에서는 지도를 화면 가득 크게 보여 준다(명령 패널·하단 바 잠시 숨김) */
  function aiWarCine(on) {
    var app = $('app');
    if (app && app.classList) app.classList.toggle('aiwar-cine', !!on);
    if (st) { try { applyView(); } catch (e) { /* 무시 — 지도 크기가 바뀌었으니 viewBox 를 새 크기에 맞춘다 */ } }
  }
  var aiWarState = null;
  var aiWarViewSaved = null;
  var aiWarSeq = 0;
  /* 101차 — 말 탄 장군(기병) 이동 애니메이션: requestAnimationFrame ID·상태.
     aiWarNext·aiWarStop·aiWarFinish·aiWarClearDom 어디서 끝나도 반드시 취소해 누수·중복 이동·잔상을 막는다. */
  var aiWarRaf = 0;               /* 진행 중인 프레임 예약 ID */
  var aiWarRafKind = 0;           /* 1 = requestAnimationFrame · 2 = setTimeout 폴백 */
  var aiWarAnim = null;           /* 지금 달리고 있는 기병 애니메이션 상태 */
  function aiWarCancelAnim() {
    if (aiWarRaf) {
      try { if (aiWarRafKind === 2) clearTimeout(aiWarRaf); else cancelAnimationFrame(aiWarRaf); } catch (e) { /* 무시 */ }
      aiWarRaf = 0; aiWarRafKind = 0;
    }
    aiWarAnim = null;
  }
  function aiWarSchedule(fn) {
    if (typeof requestAnimationFrame === 'function') { aiWarRafKind = 1; aiWarRaf = requestAnimationFrame(fn); }
    else { aiWarRafKind = 2; aiWarRaf = setTimeout(function () { fn(Date.now()); }, 16); }
  }

  function aiWarLayer() {
    var svg = $('map');
    if (!svg) return null;
    var g = $('aiwarfx');
    if (!g) {
      g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('id', 'aiwarfx');
      svg.appendChild(g);
    }
    return g;
  }
  function aiWarBannerEl() {
    var wrap = $('mapwrap');
    if (!wrap) return null;
    var b = $('aiwarban');
    if (!b) {
      b = document.createElement('div');
      b.id = 'aiwarban';
      b.className = 'hidden';
      b.setAttribute('role', 'status');
      wrap.appendChild(b);
    }
    return b;
  }
  function aiWarLabel(b) {
    if (!b) return '';
    var an = b.atkName || '적', dn = b.defName || '재야';
    return (b.captured ? '🔥 ' : '⚔️ ') + an + '군(' + b.from + ') → ' + dn + '군(' + b.to + ') · ' +
      (b.captured ? an + ' 함락!' : dn + ' 승');
  }
  /* 현재 viewBox(지도 좌표) — mapViewBox 와 같은 계산 */
  function aiWarBox() {
    var el = $('mapwrap');
    var r = el ? el.getBoundingClientRect() : { width: 390, height: 390 };
    var aspect = r.width > 0 ? r.height / r.width : 1;
    var w = 1000 / view.zoom, h = w * aspect;
    return { w: w, h: h, aspect: aspect, x0: view.cx - w / 2, x1: view.cx + w / 2, y0: view.cy - h / 2, y1: view.cy + h / 2,
      pw: Math.max(1, r.width), ph: Math.max(1, r.height) };
  }
  /* 두 성이 모두 화면(viewBox) 밖이거나 아래쪽 승패 배너에 가리면, 두 성이 배너 위로 들어오도록 잠시 시점을 옮긴다
     (연출이 끝나면 aiWarRestoreView 가 원래 시점으로 되돌린다) */
  function aiWarFitView(b, reservePx) {
    var A = SG3.city(b.from), B = SG3.city(b.to);
    if (!A || !B) return;
    var vb = aiWarBox();
    var pad = Math.max(46, Math.min(vb.w, vb.h) * 0.10);
    /* 100차 — reservePx(기본 66px=승패 배너) · 결과 창이 뜰 때는 결과 카드가 가리는 높이를 넘겨 준다 */
    var rpx = (typeof reservePx === 'number' && isFinite(reservePx) && reservePx > 0) ? reservePx : 66;
    var banU = vb.h * (rpx / vb.ph);           /* 아래쪽 배너/결과 창이 가리지 않을 여유 — 지도 단위 */
    var inside = function (p) { return p.x >= vb.x0 + pad && p.x <= vb.x1 - pad && p.y >= vb.y0 + pad && p.y <= vb.y1 - pad - banU; };
    if (inside(A) && inside(B)) return;
    var x0 = Math.min(A.x, B.x), x1 = Math.max(A.x, B.x);
    var y0 = Math.min(A.y, B.y), y1 = Math.max(A.y, B.y);
    var f = Math.min(0.62, (rpx + 2) / vb.ph); /* viewBox 높이에서 아래 배너/결과 창이 차지하는 비율 */
    var needW = (x1 - x0) + pad * 2;
    var needH = ((y1 - y0) + pad) / Math.max(0.2, 1 - f);   /* viewBox 높이(지도 단위) 하한 — 아래 배너 여유 포함 */
    var w = Math.max(vb.w, needW, needH / vb.aspect);
    w = Math.min(w, 1500);
    var h = w * vb.aspect;
    view.cx = Math.max(0, Math.min(1000, (x0 + x1) / 2));
    view.cy = Math.max(-100, Math.min(1100, (y0 - pad + y1 + h * f) / 2));
    view.zoom = Math.max(0.6, Math.min(view.zoom, 1000 / w));
    applyView();
  }
  function aiWarRestoreView() {
    if (!aiWarViewSaved) return;
    view.cx = aiWarViewSaved.cx; view.cy = aiWarViewSaved.cy; view.zoom = aiWarViewSaved.zoom;
    aiWarViewSaved = null;
    applyView();
  }
  /* 곡선(2차 베지어) 길이 — dash 그리기 애니메이션용 */
  function aiWarPathLen(x1, y1, qx, qy, x2, y2) {
    var len = 0, px = x1, py = y1;
    for (var i = 1; i <= 24; i++) {
      var t = i / 24, mt = 1 - t;
      var x = mt * mt * x1 + 2 * mt * t * qx + t * t * x2;
      var y = mt * mt * y1 + 2 * mt * t * qy + t * t * y2;
      len += Math.sqrt((x - px) * (x - px) + (y - py) * (y - py));
      px = x; py = y;
    }
    return len;
  }
  /* ============================================================
     101차 — 말 탄 장군(기병) 진군 연출 (인라인 SVG · 외부 이미지 없음)
     · 2차 베지어 곡선(roadGeom)을 따라 requestAnimationFrame 으로 약 1.25초 이동
     · 말 실루엣(네 다리·꼬리·갈기·안장) + 장군(투구·깃털·망토·창) + 공격 세력 색 안장·망토·깃발
     · 밝은 테두리(halo)로 어떤 영토 색 위에서도 또렷하게, 도착하면 교전 불꽃·충돌 링(.aw-clash.hit)이 터진다
     · 오른쪽으로 가면 정방향, 왼쪽으로 가면 기병 몸체만 수평 반전(scale(-1,1)) — 세력 뱃지 글씨는 뒤집지 않는다
     · 달리는 동안 상하 바운스·기울기, 말발굽 뒤로 흙먼지가 피어올라 옅어진다
     ============================================================ */
  var AIWAR_RIDER_H = 45;         /* 기병 설계 높이 — 발굽 바닥(y=0)에서 깃대 꼭대기까지 */
  var AIWAR_PUFF_T = [0.06, 0.20, 0.34, 0.48, 0.62, 0.76, 0.89];   /* 흙먼지가 피어오르는 진행 시점 */
  var AIWAR_PUFF_N = 7;
  var AIWAR_PUFF_LIFE = 0.30;
  /* 말 실루엣 — 발굽 바닥 y=0, 말이 오른쪽(+x)을 향한다 (설계 좌표) */
  var AIWAR_SIL_FILL =
    '<path d="M -14,-17 C -14.5,-21 -9,-23.5 -2,-23.5 L 4,-23.5 C 9,-23.5 12.5,-21 12.5,-17 C 12.5,-13.5 9,-11.5 4,-11.5 L -5,-11.5 C -10,-11.5 -13.5,-13.5 -14,-17 Z"/>' +
    '<path d="M 3,-23 C 5,-27 8,-30 10.5,-34 L 13,-38 L 17.5,-38 L 22,-34 L 26.5,-31 L 25.5,-27.5 L 21,-27.5 L 19.5,-31 L 16.5,-32.5 L 13,-27.5 C 12,-25 12,-22 13,-19 Z"/>' +
    '<path d="M 13,-38 L 12.5,-42.5 L 16.5,-39.5 Z"/>' +
    '<path d="M 11.5,-35 L 7.5,-37.5 L 9.5,-33 L 5,-34.5 L 7.5,-30 L 3,-31.5 L 6,-27 L 2,-28 L 5.5,-24 L 2.5,-23 L 7.5,-22 Z"/>' +
    '<path d="M -13,-19 C -18,-23 -23,-25.5 -29,-23.5 C -25,-21 -21,-20 -16.5,-15.5 Z"/>';
  var AIWAR_SIL_LEGS =
    '<path d="M 8,-14 L 15,-10 L 22,-6.5" fill="none"/>' +
    '<path d="M 6.5,-13 L 12,-7 L 16,-1.5" fill="none"/>' +
    '<path d="M -8.5,-14 L -15.5,-10 L -23,-7.5" fill="none"/>' +
    '<path d="M -7.5,-13 L -13.5,-7.5 L -18,-1.5" fill="none"/>';
  var AIWAR_SIL_RIDER =
    '<path d="M -4.2,-21 L -4.2,-30 Q 0,-32.6 4.2,-30 L 4.2,-21 Z"/>' +
    '<circle cx="1.5" cy="-34.5" r="3.2"/>' +
    '<path d="M 1.5,-39 Q 0.4,-43.6 -4,-43.2" fill="none" stroke="#d6452a" stroke-width="2" stroke-linecap="round"/>';
  var AIWAR_SIL_RLINES =
    '<path d="M 3,-29.5 L 9,-27.5" fill="none"/>' +
    '<path d="M 1,-20 L 19.5,-41.5" fill="none"/>' +
    '<path d="M -7,-20 L -7,-45.5" fill="none"/>';
  /* 뱃지 문구 — 공격 세력 이름('조조군' · '유비군' … 재야는 '재야') */
  function aiWarAtkBadge(b) {
    var f = (b && b.atkFid && st && st.factions) ? st.factions[b.atkFid] : null;
    var nm = (f && f.name) ? f.name : ((b && b.atkName) || '적');
    return nm === '재야' ? '재야' : nm + '군';
  }
  /* 기병 SVG 마크업 — 몸체(반전 가능)와 세력 뱃지(반전 없음)를 분리한다.
     S = 지도 단위/설계 단위(몸체) · Sb = 뱃지 배율 · by = 뱃지 아래 기준선(y) */
  function aiWarRiderSvg(col, dir, S, Sb, by, badgeTxt) {
    var sgn = (dir === 'left') ? -1 : 1;
    var halo = '<g fill="#ffe8b0" stroke="#ffe8b0" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' +
      AIWAR_SIL_FILL + AIWAR_SIL_RIDER + '<g fill="none" stroke-width="5.2">' + AIWAR_SIL_LEGS + AIWAR_SIL_RLINES + '</g></g>';
    var art =
      '<g fill="#1b130b" stroke="#1b130b" stroke-width="1.2" stroke-linejoin="round">' + AIWAR_SIL_FILL + '</g>' +
      '<g fill="none" stroke="#1b130b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">' + AIWAR_SIL_LEGS + '</g>' +
      '<g fill="#0f0a05">' +
        '<path d="M 21.2,-8.4 L 24.8,-6.8 L 23.6,-4 L 20,-5.8 Z"/><path d="M 14.8,-2.6 L 18.4,-1.6 L 17.8,1.4 L 13.8,0.2 Z"/>' +
        '<path d="M -23.2,-9.4 L -25.6,-6.2 L -22.2,-5.6 L -21,-8.6 Z"/><path d="M -19.2,-1.6 L -17,1.8 L -20.8,2.4 L -21.6,-0.8 Z"/></g>' +
      '<path class="aw-saddle" d="M -6,-22.4 Q 0,-25 6,-22.4 L 6,-14.4 Q 0,-12.2 -6,-14.4 Z" fill="' + col + '" stroke="#120c06" stroke-width="0.9"/>' +
      '<path d="M -5.6,-17.8 Q 0,-19.4 5.6,-17.8" fill="none" stroke="#ffe9a8" stroke-width="1.1"/>' +
      '<path d="M -4.2,-21 L -4.2,-30 Q 0,-32.6 4.2,-30 L 4.2,-21 Z" fill="#3d2e19" stroke="#0f0a05" stroke-width="0.8"/>' +
      '<path d="M -2.8,-26.5 L 2.8,-26.5 L 2.8,-22.4 L -2.8,-22.4 Z" fill="#c9a24d" stroke="#0f0a05" stroke-width="0.5"/>' +
      '<path class="aw-cape" d="M -3.4,-30.6 C -9.5,-31.8 -14.5,-29.8 -18,-25.2 C -12.5,-27.3 -8,-27.3 -4.2,-25.2 Z" fill="' + col + '" stroke="#120c06" stroke-width="0.7"/>' +
      '<circle cx="1.5" cy="-34.5" r="3.2" fill="#e6c193" stroke="#120c06" stroke-width="0.7"/>' +
      '<path d="M -2.4,-34.2 Q 1.5,-41 5.4,-34.2 Z" fill="#e8bf55" stroke="#120c06" stroke-width="0.7"/>' +
      '<path d="M -2.6,-34 L 5.6,-34" stroke="#120c06" stroke-width="0.9"/>' +
      '<path d="M 1.4,-39.4 Q 0.4,-43.8 -4,-43.4" fill="none" stroke="#d6452a" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M 3,-29.5 L 9,-27.5" fill="none" stroke="#3d2e19" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M 1,-20 L 19.5,-41.5" fill="none" stroke="#6b4a26" stroke-width="1.7" stroke-linecap="round"/>' +
      '<path d="M 18.6,-40.6 L 26,-48 L 23.4,-39.4 L 20,-37.6 Z" fill="#e9eef5" stroke="#120c06" stroke-width="0.6" stroke-linejoin="round"/>' +
      '<path d="M -7,-20 L -7,-45.5" fill="none" stroke="#5a3f22" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path class="aw-flag" d="M -7,-45.5 L -20.5,-42.2 L -7,-37.6 Z" fill="' + col + '" stroke="#120c06" stroke-width="0.8" stroke-linejoin="round"/>' +
      '<circle cx="-7" cy="-46.8" r="1.4" fill="#f0c85a" stroke="#120c06" stroke-width="0.5"/>';
    return '<g class="aw-rider" data-awrider="1" data-awdir="' + dir + '" data-awt="0" transform="translate(0,0) rotate(0)">' +
      '<ellipse class="aw-rshadow" cx="0" cy="1.2" rx="' + (15 * S).toFixed(2) + '" ry="' + (3.2 * S).toFixed(2) + '"/>' +
      '<g class="aw-rider-body" transform="scale(' + (S * sgn).toFixed(4) + ',' + S.toFixed(4) + ')">' + halo + art + '</g>' +
      '<g class="aw-badge-g" data-awbadge="1" transform="translate(0,' + by.toFixed(2) + ') scale(' + Sb.toFixed(4) + ')">' +
        '<rect class="aw-badge-bg" x="-24" y="-17" width="48" height="17" rx="8.5" fill="rgba(16,11,5,.93)" stroke="' + col + '" stroke-width="1.7"/>' +
        '<text class="aw-badge-txt" x="0" y="-4.7" font-size="11" text-anchor="middle">' + esc(badgeTxt) + '</text>' +
      '</g></g>';
  }
  /* 부드러운 출발 → 가속 → 도착 정지 (smoothstep) */
  function aiWarEase(u) { return u * u * (3 - 2 * u); }
  /* 2차 베지어 곡선 위의 점 */
  function aiWarCurve(a, t) {
    var mt = 1 - t;
    return { x: mt * mt * a.x1 + 2 * mt * t * a.qx + t * t * a.x2,
             y: mt * mt * a.y1 + 2 * mt * t * a.qy + t * t * a.y2 };
  }
  /* t(0~1) 시점의 기병 자세 — 곡선 위치 + 상하 바운스·기울기, 궤적선(dashoffset), 흙먼지 */
  function aiWarApply(a, t) {
    if (!a || !a.rider) return;
    var p = aiWarCurve(a, t);
    var ph = t * Math.PI * 8;                        /* 이동 동안 4번의 큰 걸음 */
    var bounce = -Math.abs(Math.sin(ph)) * (a.S * 2.4);
    var pitch = Math.sin(ph + 0.6) * 3.4 * (a.dir === 'left' ? -1 : 1);
    a.rider.setAttribute('transform', 'translate(' + p.x.toFixed(2) + ',' + (p.y + bounce).toFixed(2) + ') rotate(' + pitch.toFixed(2) + ')');
    a.rider.setAttribute('data-awt', t.toFixed(3));
    if (a.main) { try { a.main.style.strokeDashoffset = (a.len * (1 - t)).toFixed(1); } catch (eM) { /* 무시 */ } }
    if (a.puffs && a.puffs.length) {
      for (var i = 0; i < a.puffs.length; i++) {
        var c = a.puffs[i];
        var te = AIWAR_PUFF_T[i] !== undefined ? AIWAR_PUFF_T[i] : 1.1;
        var age = t - te;
        if (age < 0 || age > AIWAR_PUFF_LIFE) { c.setAttribute('opacity', '0'); continue; }
        var q = aiWarCurve(a, te);
        var k = age / AIWAR_PUFF_LIFE;
        var side = (i % 2 ? 1 : -1) * a.S * (1.1 + k * 2.2);
        c.setAttribute('cx', (q.x + side).toFixed(2));
        c.setAttribute('cy', (q.y - a.S * (1.2 + k * 3.4)).toFixed(2));
        c.setAttribute('r', (a.S * (1.6 + k * 5.2)).toFixed(2));
        c.setAttribute('opacity', (0.78 * (1 - k) * (1 - k)).toFixed(3));
      }
    }
  }
  function aiWarFrame(now) {
    var a = aiWarAnim;
    if (!a) return;
    if (!a.t0) a.t0 = now;
    var u = (now - a.t0) / AIWAR_MOVE_MS;
    if (!(u > 0)) u = 0;                             /* NaN·음수 방어 */
    if (u >= 1) { aiWarRaf = 0; aiWarRafKind = 0; aiWarArrive(a); return; }
    aiWarApply(a, aiWarEase(u));
    aiWarSchedule(aiWarFrame);
  }
  /* 도착(t=1) — 궤적 완성·기병 정지 + 도착 성의 교전 불꽃/충돌 링이 터진다(+ 진동 모드면 짧은 타격 진동 [35]) */
  function aiWarArrive(a) {
    if (!a || a.arrived) return;
    a.arrived = true;
    aiWarApply(a, 1);
    var cl = a.clash;
    if (cl && cl.classList) cl.classList.add('hit');
    try { sfx('clash'); } catch (e) { /* 무시 — 소리·진동·무음 모드는 sfx 가 알아서 거른다 */ }
  }
  function aiWarDraw(b) {
    aiWarCancelAnim();
    var layer = aiWarLayer();
    if (!layer) return null;
    var A = SG3.city(b.from), B = SG3.city(b.to);
    if (!A || !B) { layer.innerHTML = ''; return null; }
    var g = roadGeom(b.from, b.to);
    if (!g) { layer.innerHTML = ''; return null; }
    /* 도로 곡선(roadGeom)은 이름순 고정 — 공격 성 → 방어 성 방향으로 뒤집어 화살표를 뻗는다 */
    var rev = b.from > b.to;
    var x1 = rev ? g.x2 : g.x1, y1 = rev ? g.y2 : g.y1;
    var x2 = rev ? g.x1 : g.x2, y2 = rev ? g.y1 : g.y2;
    var qx = g.qx, qy = g.qy;
    var col = b.atkColor || '#d6a24a';
    var d = 'M' + x1 + ',' + y1 + ' Q' + qx + ',' + qy + ' ' + x2 + ',' + y2;
    var len = Math.max(1, aiWarPathLen(x1, y1, qx, qy, x2, y2));
    /* 화살촉 방향 — 곡선 끝(t=0.97) → 도착점 */
    var tT = 0.97, mtT = 1 - tT;
    var bx = mtT * mtT * x1 + 2 * mtT * tT * qx + tT * tT * x2;
    var by = mtT * mtT * y1 + 2 * mtT * tT * qy + tT * tT * y2;
    var ang = Math.atan2(y2 - by, x2 - bx) * 180 / Math.PI;
    var head = '<polygon class="aw-head" data-awhead="1" points="0,0 -15,-6.4 -15,6.4" fill="' + col + '" ' +
      'transform="translate(' + x2.toFixed(1) + ',' + y2.toFixed(1) + ') rotate(' + ang.toFixed(1) + ')\"/>';
    layer.setAttribute('data-aiw', '1');
    layer.setAttribute('data-from', b.from);
    layer.setAttribute('data-to', b.to);
    layer.setAttribute('data-aiw-head', ang.toFixed(1));
    /* 101차 — 기병·뱃지 크기를 화면 px 기준으로 맞춘다(세로·가로·줌 어디서도 읽히게, 긴 경로일수록 조금 크게) */
    var vb = aiWarBox();
    var pxu = vb.pw / Math.max(1, vb.w);             /* 화면 1px 당 지도 단위 */
    var dir = (x2 >= x1) ? 'right' : 'left';
    var bodyPx = Math.max(23, Math.min(32, len * pxu * 0.55));
    var S = bodyPx / pxu / AIWAR_RIDER_H;            /* 지도 단위 / 설계 단위 */
    var Sb = 10.5 / pxu / 11;                        /* 뱃지 글자 약 10.5px(화면) — 설계 글자 크기 11 */
    var badgeTxt = aiWarAtkBadge(b);
    var dust = '';
    for (var di = 0; di < AIWAR_PUFF_N; di++) dust += '<circle class="aw-dust-c" cx="0" cy="0" r="0" opacity="0"/>';
    layer.innerHTML =
      '<path class="aw-arr-glow" data-awpath="glow" stroke="' + col + '" d="' + d + '"/>' +
      '<path class="aw-arr-casing" d="' + d + '"/>' +
      '<path class="aw-arr" data-awpath="main" stroke="' + col + '" d="' + d + '" ' +
        'style="stroke-dasharray:' + len.toFixed(1) + ';stroke-dashoffset:' + len.toFixed(1) + '"/>' +
      head +
      '<circle class="aw-from" cx="' + x1.toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="15"/>' +
      '<g class="aw-dustg" data-awdust="1">' + dust + '</g>' +
      aiWarRiderSvg(col, dir, S, Sb, -(AIWAR_RIDER_H * S + 4 / pxu), badgeTxt) +
      '<g class="aw-clash" data-awclash="1" transform="translate(' + x2.toFixed(1) + ',' + y2.toFixed(1) + ')">' +
        '<circle class="aw-burst" r="13"/><circle class="aw-ring" r="17"/><circle class="aw-ring r2" r="17"/>' +
        '<text class="aw-flame" y="7">' + (b.captured ? '🔥' : '⚔️') + '</text>' +
      '</g>';
    /* 세력 뱃지 알약 너비 — 글자 실제 길이에 맞춘다 */
    var bg = layer.querySelector('.aw-badge-bg');
    var bt = layer.querySelector('.aw-badge-txt');
    if (bg && bt) {
      var tw = 0;
      try { if (bt.getComputedTextLength) tw = bt.getComputedTextLength(); } catch (eTw) { tw = 0; }
      if (!(tw > 0)) tw = badgeTxt.length * 11;
      var bw = Math.max(28, tw + 14);
      bg.setAttribute('x', (-bw / 2).toFixed(2));
      bg.setAttribute('width', bw.toFixed(2));
    }
    var main = layer.querySelector('[data-awpath="main"]');
    if (main) { try { main.style.transition = 'none'; main.style.strokeDashoffset = len.toFixed(1); } catch (eM) { /* 무시 */ } }
    var anim = {
      x1: x1, y1: y1, qx: qx, qy: qy, x2: x2, y2: y2, dir: dir, S: S, len: len,
      main: main, rider: layer.querySelector('[data-awrider="1"]'), clash: layer.querySelector('[data-awclash="1"]'),
      head: layer.querySelector('[data-awhead]'), puffs: layer.querySelectorAll('.aw-dust-c'),
      t0: 0, arrived: false
    };
    aiWarAnim = anim;
    aiWarApply(anim, 0);
    aiWarSchedule(aiWarFrame);
    return layer;
  }
  /* 102차 — 배너 공통 골격: 윗줄 설명·카운터 / 아랫줄 [닫기] · [계속 ▶](마지막이면 [결과 보기 ▶]) */
  function aiWarBannerHtml(txt, counter, nextTxt) {
    return '<div class="awb-row"><span class="awb-txt">' + txt + '</span>' +
      (counter ? '<span class="awb-n">' + counter + '</span>' : '') + '</div>' +
      '<div class="awb-btns">' +
        '<button type="button" class="awb-btn awb-skip" data-aiskip="1">닫기</button>' +
        '<button type="button" class="awb-btn awb-next" data-awbnext="1">' + nextTxt + '</button>' +
      '</div>';
  }
  function aiWarBannerWire(el, onNext) {
    el.onclick = function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (typeof onNext === 'function') onNext();
    };
    var sk = el.querySelector('.awb-skip');
    if (sk) sk.onclick = function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      aiWarEndAll();
    };
    var nx = el.querySelector('.awb-next');
    if (nx) nx.onclick = function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (typeof onNext === 'function') onNext();
    };
  }
  function aiWarBannerShow(b, n, total) {
    var el = aiWarBannerEl();
    if (!el) return;
    var s = aiWarState;
    /* 마지막 전투(요약이 남지 않았을 때)는 다음이 결과 창이라 [결과 보기 ▶] 로 표시한다 */
    var last = !!(s && n >= s.list.length && !(s.overflow > 0 && !s.summary));
    el.className = 'show' + (b && b.captured ? ' cap' : '');
    el.setAttribute('data-aiwban', '1');
    el.setAttribute('data-cur', b.from + '>' + b.to);
    el.innerHTML = aiWarBannerHtml(esc(aiWarLabel(b)), n + '/' + total, last ? '결과 보기 ▶' : '계속 ▶');
    aiWarBannerWire(el, aiWarNext);
  }
  function aiWarSummaryShow(rest) {
    var el = aiWarBannerEl();
    if (!el) return;
    el.className = 'show sum';
    el.removeAttribute('data-cur');
    el.innerHTML = aiWarBannerHtml('⚔️ 그 밖에 다른 나라 전쟁 ' + rest + '건 더', '', '계속 ▶');
    /* [계속 ▶]·몸통 탭 → 결과 창 단계로 · [닫기] → 즉시 종료 */
    aiWarBannerWire(el, function () { if (aiWarState) aiWarStep(); });
  }
  function aiWarClearDom() {
    aiWarCancelAnim();
    var g = $('aiwarfx');
    if (g) { g.innerHTML = ''; g.removeAttribute('data-from'); g.removeAttribute('data-to'); g.removeAttribute('data-aiw'); g.removeAttribute('data-aiw-head'); }
    var b = $('aiwarban');
    if (b) { b.className = 'hidden'; b.innerHTML = ''; b.removeAttribute('data-cur'); }
    var wrap = $('mapwrap');
    if (wrap && wrap.classList) wrap.classList.remove('aiwar-on');
  }
  function aiWarPlay(list, done) {
    if (aiWarState || aiWarResState) aiWarStop(true);
    aiWarClearDom();
    var arr = (list || []).filter(function (x) { return x && x.from && x.to && SG3.city(x.from) && SG3.city(x.to); });
    if (!aiWarEnabled() || !arr.length) { terrReleaseHolds(); aiWarCine(false); if (typeof done === 'function') done(); return false; }
    var wrap = $('mapwrap');
    if (wrap && wrap.classList) wrap.classList.add('aiwar-on');
    aiWarCine(true);
    if (!aiWarViewSaved) aiWarViewSaved = { cx: view.cx, cy: view.cy, zoom: view.zoom };
    aiWarState = { list: arr.slice(0, AIWAR_MAX), total: arr.length, overflow: Math.max(0, arr.length - AIWAR_MAX),
      idx: 0, timer: null, done: typeof done === 'function' ? done : null, summary: false, seq: ++aiWarSeq };
    /* 100차 — 함락될 성의 영토는 연출 동안 옛 세력 색으로 잡아 둔다(결과 창이 뜰 때 새 색으로 천천히 번지게) */
    terrHoldFor(aiWarState.list);
    aiWarStep();
    return true;
  }
  function aiWarStep() {
    var s = aiWarState;
    if (!s) return;
    if (s.idx >= s.list.length) {
      if (s.overflow > 0 && !s.summary) {
        s.summary = true;
        aiWarCancelAnim();
        var layer = aiWarLayer();
        if (layer) layer.innerHTML = '';
        aiWarSummaryShow(s.overflow);
        /* 102차 — 요약 배너도 자동으로 사라지지 않는다: [계속 ▶] → 결과 창 · [닫기] → 즉시 종료 */
        return;
      }
      aiWarFinish();
      return;
    }
    var b = s.list[s.idx];
    /* 102차 — 자동 넘김 없음(수동): 기병이 도착해도 배너에 머물며 [계속 ▶]/[결과 보기 ▶]·[닫기] 탭을 기다린다 */
    aiWarBannerShow(b, s.idx + 1, s.list.length);
    /* 배너 높이(윗줄 설명 + 아랫줄 버튼)만큼 지도 아래쪽을 비워 성 마커가 배너에 가리지 않게 한다 */
    var reservePx = 92;
    var banEl = $('aiwarban');
    if (banEl) {
      var banH = 0;
      try { banH = banEl.offsetHeight || 0; } catch (eBh1) { banH = 0; }      /* 회전 스테이지(transform)와 무관한 레이아웃 높이 */
      if (!(banH > 0)) { try { banH = banEl.getBoundingClientRect().height; } catch (eBh2) { banH = 0; } }
      if (banH > 0) reservePx = Math.max(80, Math.min(120, Math.round(banH) + 14));
    }
    aiWarFitView(b, reservePx);
    aiWarDraw(b);
  }
  function aiWarNext() {          /* 배너 [계속 ▶]/[결과 보기 ▶]·몸통 탭 — 다음 건(마지막이면 결과 창)으로 즉시 */
    var s = aiWarState;
    if (!s) return false;
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    aiWarCancelAnim();            /* 101차 — 달리던 기병 예약 프레임 취소 */
    s.idx++;
    aiWarStep();
    return true;
  }
  function aiWarEndAll() {        /* 건너뛰기 — 연출(과 결과 창) 즉시 종료 */
    if (aiWarState) { aiWarFinish(true); return true; }
    if (aiWarResState) { aiWarResFinish(); return true; }
    return false;
  }
  function aiWarFinish(skipRes) {
    var s = aiWarState;
    if (!s) return;
    var cb = s.done;
    var list = s.list;
    aiWarState = null;
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    aiWarCancelAnim();
    aiWarClearDom();
    /* 100차 — 건너뛰기가 아니면 연출 직후 결과 창 단계로 (그동안 지도 UI 숨김·시점 저장은 유지) */
    if (!skipRes && aiWarResPlay(list, cb)) return;
    aiWarCine(false);
    aiWarRestoreView();
    terrReleaseHolds();
    if (typeof cb === 'function') cb();
  }
  function aiWarStop(silent) {    /* 새 연출·재시작 때 이전 것 정리 */
    var s = aiWarState;
    var r = aiWarResState;
    aiWarCancelAnim();
    if (s) {
      if (s.timer) { clearTimeout(s.timer); s.timer = null; }
      aiWarState = null;
      aiWarClearDom();
      aiWarRestoreView();
      if (!silent && typeof s.done === 'function') s.done();
    }
    if (r) {
      if (r.timer) { clearTimeout(r.timer); r.timer = null; }
      aiWarResState = null;
      var el = $('aiwarres');
      if (el) { el.className = 'hidden'; el.innerHTML = ''; el.style.bottom = ''; el.onclick = null; el.removeAttribute('data-awr-idx'); el.removeAttribute('data-awr-total'); }
      var wrap = $('mapwrap');
      if (wrap && wrap.classList) wrap.classList.remove('aiwar-on');
      if (!silent && typeof r.done === 'function') r.done();
    }
    if (s || r) { aiWarCine(false); terrReleaseHolds(); }
  }
  /* st.aiBattleLog 를 한 번만 소비해 연출을 재생한다 (중복 재생 방지) */
  function aiWarFromState(next) {
    var cb = typeof next === 'function' ? next : function () {};
    if (!st) { cb(); return false; }
    var list = (st.aiBattleLog || []).slice();
    st.aiBattleLog = [];
    if (list.length) { try { saveGame(true); } catch (eSv) { /* 무시 — 소비한 기록을 저장본에도 비운다 */ } }
    if (!list.length) { cb(); return false; }
    if (!aiWarEnabled()) { cb(); return false; }
    return aiWarPlay(list, cb);
  }

  /* ============================================================
     100차 — 타국 전쟁 결과 창 (AI vs AI)
     · 95차 지도 연출(화살표·불꽃·배너)이 끝나면 이번 달 타국 전쟁을 한 건씩 결과 창으로 보여 준다.
     · 표시: 출발 성 → 목표 성 · 공격 군주/수비 군주(세력 색 뱃지) · 결과(함락 (승리) / 방어 성공 (격퇴))
     · 103차 — 큰 글씨 결과 문구에 승리 세력명을 세력 색으로 강조(🔥 유언군 함락 (승리) / 🛡 사섭군 방어 성공 (격퇴)),
       설명줄 조사를 받침에 맞게(교지를 / 평원을)
       ※ 세부 병력 손실 숫자는 보여 주지 않는다.
     · 102차 — 자동 넘김 없음(수동): 진행 바·타이머 제거. 여러 건 남았으면 [모두 건너뛰기] + [계속 · 다음 ▶],
       마지막 건이면 [확인 · 닫기] 를 눌러야 넘어간다(창 바깥 탭으로는 넘어가지 않는다).
     · 창이 떠 있는 동안 지도에서는 함락된 성의 영토 색이 옛 색 → 새 색으로 천천히 바뀐다(TERR_ANIM_MS).
     · z-index 84 — 모달(85)·토스트(90)·패스 앤 플레이 가림막(92)보다 아래.
     ============================================================ */
  var aiWarResState = null;
  function aiWarResEl() {
    var el = $('aiwarres');
    if (!el) {
      el = document.createElement('div');
      el.id = 'aiwarres';
      el.className = 'hidden';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', '타국 전쟁 결과');
      if (document.body) document.body.appendChild(el);
    }
    return el;
  }
  function hexRgba(hex, a) {
    var s = String(hex || '#d6a24a').replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var r = parseInt(s.substr(0, 2), 16), g = parseInt(s.substr(2, 2), 16), b = parseInt(s.substr(4, 2), 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return 'rgba(214,162,74,' + a + ')';
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  /* 103차 — 받침 여부에 따라 자연스러운 한국어 조사를 고른다 ('교지을(를)' → '교지를', '평원을') */
  function josaOf(word, withJong, withoutJong) {
    var s = String(word === undefined || word === null ? '' : word).replace(/\s+$/, '');
    if (!s) return withJong;
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return withJong;
    return ((c - 0xAC00) % 28) ? withJong : withoutJong;
  }
  /* 한쪽 진영 정보 — 세력 이름·색 뱃지·군주 이름 (기록이 오래돼도 안전하게 지금 세력 정보를 우선) */
  function aiWarSideInfo(b, side) {
    var isAtk = side === 'atk';
    var fid = isAtk ? b.atkFid : b.defFid;
    var f = (fid && st && st.factions) ? st.factions[fid] : null;
    var nm = (f && f.name) ? f.name : ((isAtk ? b.atkName : b.defName) || (isAtk ? '적' : '재야'));
    var color = (f && f.color) ? f.color : ((isAtk ? b.atkColor : b.defColor) || (isAtk ? '#d6a24a' : '#9a8f78'));
    var ruler = (f && f.ruler) ? f.ruler : '';
    return { fid: fid || null, name: nm, badge: (nm === '재야' ? nm : nm + '군'), color: color, ruler: ruler,
      role: isAtk ? '공격' : '수비', city: isAtk ? b.from : b.to };
  }
  function aiWarResCardHtml(b, idx, total) {
    var A = aiWarSideInfo(b, 'atk'), D = aiWarSideInfo(b, 'def');
    var cap = !!b.captured;
    var ra = (A.ruler ? '군주 ' + A.ruler : (A.badge === '재야' ? '재야 세력' : '군주 미상'));
    var rd = (D.ruler ? '군주 ' + D.ruler : (D.badge === '재야' ? '재야 세력' : '군주 미상'));
    /* 103차 — 승리 세력(함락=공격 세력 · 격퇴=수비 세력) 이름을 결과 큰 글씨에 세력 색으로 강조 */
    var W = cap ? A : D;
    var winHtml = '<span class="awr-win" data-awr-win="1" style="color:' + lighten(W.color, 0.35) + '">' + esc(W.badge) + '</span>';
    var sub = cap ? (A.badge + josaOf(A.badge, '이', '가') + ' ' + D.badge + '의 ' + b.to + josaOf(b.to, '을', '를') + ' 함락했다')
                  : (D.badge + josaOf(D.badge, '이', '가') + ' ' + b.to + '에서 ' + A.badge + '의 침공을 격퇴했다');
    /* 102차 — 수동 넘김: 남은 건이 있으면 [모두 건너뛰기] + [계속 · 다음 ▶], 마지막 건이면 [확인 · 닫기] 하나 */
    var last = (idx + 1) >= total;
    var btns = last
      ? '<button type="button" class="awr-btn primary full" data-awr-next="1" data-awr-close="1">확인 · 닫기</button>'
      : '<button type="button" class="awr-btn skip" data-awr-skip="1">모두 건너뛰기</button>' +
        '<button type="button" class="awr-btn primary" data-awr-next="1">계속 · 다음 ▶</button>';
    return '<div class="awr-card' + (cap ? ' cap' : ' rep') + '" data-awr-card="1" data-awr-result="' + (cap ? 'captured' : 'defended') + '">' +
      '<div class="awr-top"><span class="awr-kicker">⚔ 타국 전쟁 결과</span>' +
        '<span class="awr-count" data-awr-count="1">' + (idx + 1) + ' / ' + total + '</span></div>' +
      '<div class="awr-route"><span class="awr-city" data-awr-from="1">' + esc(b.from) + '</span>' +
        '<span class="awr-arrow" aria-hidden="true">➜</span>' +
        '<span class="awr-city to" data-awr-to="1">' + esc(b.to) + '</span></div>' +
      '<div class="awr-sides">' +
        '<div class="awr-f atk" data-awr-atk="1">' +
          '<span class="awr-badge" style="border-color:' + esc(A.color) + ';color:' + esc(A.color) + ';background:' + hexRgba(A.color, 0.22) + '">' + esc(A.badge) + '</span>' +
          '<span class="awr-ruler">' + esc(ra) + '</span>' +
          '<span class="awr-role">' + A.role + '</span></div>' +
        '<span class="awr-vs" aria-hidden="true">VS</span>' +
        '<div class="awr-f def" data-awr-def="1">' +
          '<span class="awr-badge" style="border-color:' + esc(D.color) + ';color:' + esc(D.color) + ';background:' + hexRgba(D.color, 0.22) + '">' + esc(D.badge) + '</span>' +
          '<span class="awr-ruler">' + esc(rd) + '</span>' +
          '<span class="awr-role">' + D.role + '</span></div>' +
      '</div>' +
      '<div class="awr-verdict" data-awr-verdict="1">' + (cap ? '🔥 ' + winHtml + ' 함락 (승리)' : '🛡 ' + winHtml + ' 방어 성공 (격퇴)') + '</div>' +
      '<div class="awr-sub" data-awr-sub="1">' + esc(sub) + '</div>' +
      '<div class="awr-btns">' + btns + '</div></div>';
  }
  function aiWarResShow(b, idx, total) {
    var el = aiWarResEl();
    if (!el) return false;
    el.innerHTML = aiWarResCardHtml(b, idx, total);
    el.className = 'show';
    el.setAttribute('data-awr-idx', String(idx + 1));
    el.setAttribute('data-awr-total', String(total));
    try { clearToasts(); } catch (eCt) { /* 무시 — 결과 창 위에 토스트가 겹치지 않게 */ }
    /* 세로: 명령 패널 높이만큼 비워 결과 창이 지도 아래쪽에 뜨게 한다(지도·영토 변화가 가려지지 않게) */
    try {
      var pb = 0;
      if (!isWideLayout()) {
        var pn = $('panel'), pr = pn ? pn.getBoundingClientRect() : null;
        if (pr && pr.height > 0 && pr.top > 40) pb = Math.max(0, Math.round(window.innerHeight - pr.top));
      }
      el.style.bottom = pb ? (pb + 'px') : '';
    } catch (e) { /* 무시 */ }
    /* 결과 창이 가리는 높이만큼 지도 시점을 위로 올려 두 성과 영토 색 변화가 보이게 맞춘다 */
    try {
      var mw = $('mapwrap'), mr = mw ? mw.getBoundingClientRect() : null;
      var cr = el.querySelector('.awr-card'), crr = cr ? cr.getBoundingClientRect() : null;
      var reserve = 66;
      if (mr && crr && !isWideLayout()) reserve = Math.max(66, Math.round(mr.bottom - crr.top + 8));
      aiWarFitView(b, reserve);
    } catch (e2) { /* 무시 */ }
    var wrap = $('mapwrap');
    if (wrap && wrap.classList) wrap.classList.add('aiwar-on');
    var nx = el.querySelector('[data-awr-next]');
    if (nx) nx.onclick = function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); aiWarResNext(); };
    var sk = el.querySelector('[data-awr-skip]');
    if (sk) sk.onclick = function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); aiWarResSkip(); };
    /* 102차 — 버튼을 눌러야만 넘어간다(창 바깥 아무 곳이나 탭해도 넘어가던 동작 제거) */
    el.onclick = null;
    return true;
  }
  function aiWarResPlay(list, done) {
    if (!list || !list.length) return false;
    if (aiWarResState && aiWarResState.timer) { try { clearTimeout(aiWarResState.timer); } catch (e0) { /* 무시 */ } }
    if (!aiWarViewSaved) aiWarViewSaved = { cx: view.cx, cy: view.cy, zoom: view.zoom };
    aiWarResState = { list: list.slice(), idx: 0, timer: 0, done: typeof done === 'function' ? done : null };
    aiWarResStep();
    return true;
  }
  function aiWarResStep() {
    var s = aiWarResState;
    if (!s) return;
    if (s.timer) { clearTimeout(s.timer); s.timer = 0; }
    if (s.idx >= s.list.length) { aiWarResFinish(); return; }
    var b = s.list[s.idx];
    aiWarResShow(b, s.idx, s.list.length);
    /* 함락이면 지도 영토 색이 옛 색 → 새 색으로 천천히 번지고 성 주위에 펄스 링이 퍼진다 */
    if (b && b.captured && b.to) {
      var fromFill = (TERR_HOLD[b.to] !== undefined) ? TERR_HOLD[b.to] : (TERR_LAST[b.to] || b.defColor || '#9a8f78');
      delete TERR_HOLD[b.to];
      var toFill = b.atkColor || terrFillOf(b.to) || '#d6a24a';
      terrFxStart(b.to, fromFill, toFill, TERR_ANIM_MS);
    }
    /* 창 열림 효과음/진동 — 함락은 묵직한 패턴, 방어는 짧은 패턴 */
    modalSfx('war', !!(b && b.captured));
    /* 102차 — 자동 넘김 타이머 없음: [계속 · 다음 ▶]·[모두 건너뛰기]·[확인 · 닫기]를 눌러야 넘어간다 */
  }
  function aiWarResNext() {
    var s = aiWarResState;
    if (!s) return false;
    if (s.timer) { clearTimeout(s.timer); s.timer = 0; }
    s.idx++;
    aiWarResStep();
    return true;
  }
  function aiWarResSkip() {
    if (!aiWarResState) return false;
    aiWarResFinish();
    return true;
  }
  function aiWarResFinish() {
    var s = aiWarResState;
    if (!s) return;
    if (s.timer) { clearTimeout(s.timer); s.timer = 0; }
    aiWarResState = null;
    var el = $('aiwarres');
    if (el) { el.className = 'hidden'; el.innerHTML = ''; el.style.bottom = ''; el.onclick = null; el.removeAttribute('data-awr-idx'); el.removeAttribute('data-awr-total'); }
    terrReleaseHolds();
    aiWarCine(false);
    var wrap = $('mapwrap');
    if (wrap && wrap.classList) wrap.classList.remove('aiwar-on');
    aiWarRestoreView();
    if (typeof s.done === 'function') s.done();
  }

  function renderMap() {
    var g = $('mapin');
    var h = '';
    /* ── 영토 46성 (지형 위·강 아래 레이어) ── */
    var tg = $('terra');
    if (tg) tg.innerHTML = terrHtml();
    var tb = $('terrb');
    if (tb) tb.innerHTML = terrBorderHtml();
    terrFxAfterRender();              /* 100차 — 소유주가 바뀐 성은 이전 색 → 새 색 천천히 전환 (타국 전쟁은 hold 유지) */
    var done = {};
    SG3.CITIES.forEach(function (c) {
      c.adj.forEach(function (n) {
        var key = c.name < n ? c.name + '|' + n : n + '|' + c.name;
        if (done[key]) return;
        done[key] = 1;
        var t = SG3.city(n);
        if (!t) return;
        var sea = c.terrain === '수상' && t.terrain === '수상';
        if (sea) {
          /* 수로(수상↔수상) — 육로와 같은 곡선(roadGeom) 위에 어두운 테두리 + 청록 안쪽 + 밝은 점선.
             지형 텍스처·영토 색 위에 묻히지 않도록 육로보다 조금 굵게(테두리 6.2·안쪽 3.2) 그린다.
             같은 곡선을 지도 이동 연출 mapMarchFx 가 그대로 따라간다. */
          var sg = roadGeom(c.name, n);
          if (!sg) return;
          h += '<path class="road-sea-glow" d="' + sg.d + '"/>';
          h += '<path class="road-sea-casing" d="' + sg.d + '"/>';
          h += '<path class="road-sea-inner" d="' + sg.d + '"/>';
          h += '<path class="road-sea-core" d="' + sg.d + '"/>';
          return;
        }
        /* 진짜 길처럼 : 완만한 곡선 + 바깥 먹선 + 안쪽 황토 + 가운데 점선
           (같은 곡선을 지도 이동 연출 mapMarchFx 가 그대로 따라간다) */
        var gm = roadGeom(c.name, n);
        if (!gm) return;
        var major = (c.land + t.land) > 1320 ? ' big' : '';
        h += '<path class="road-casing" d="' + gm.d + '"/>';
        h += '<path class="road-inner' + major + '" d="' + gm.d + '"/>';
        h += '<path class="road-dash" d="' + gm.d + '"/>';
      });
    });
    // 이름표 겹침 방지 배치 — 영토 무게중심 기준
    var fs = Math.max(9, Math.min(19, 19 / Math.pow(view.zoom, 0.42)));
    var spots = labelSpots(fs, fs >= 12.5);

    var hLbl = '';
    var hPin = '';
    var hSelPin = '';
    Object.keys(st.cities).forEach(function (n) {
      var c = st.cities[n];
      var p = SG3.city(n);
      if (!p) return;
      var col = c.owner ? (FCOL[c.owner] || '#7a6a4a') : '#b8a684';
      var sel = selCity === n ? ' sel' : '';
      var star = c.owner === st.playerFaction && n === st.factions[st.playerFaction].ruler;
      /* 52차 → 74차 — 아군 성은 '여기서 아직 행동할 장수가 있는지' 를 핀에 바로 표시한다.
         ⚡ = 이번 달 행동할 장수가 있다 / 흐린 점선 테 = 이 성엔 행동할 장수 없음 */
      var own = c.owner === st.playerFaction;
      var canCmd = false;
      if (own) {
        canCmd = SG3Engine.playableOfficersOf(st, n).length > 0;
      }
      /* 86차 — 위임 중인 우리 성은 핀 테두리 색으로도 구분(내정=녹 · 군사=주홍 · 보조=청) */
      var dgm = own ? SG3Engine.delegOf(c) : 'direct';
      var dvCls = dgm !== 'direct' ? ' dv-' + dgm : '';
      var pinCls = 'city' + sel + (own ? (canCmd ? ' cancmd' : ' nocmd') : '');
      if (dvCls) pinCls += dvCls;
      var sp = spots[n] || { x: p.x, y: p.y - 20, fs: fs };
      hLbl += '<text class="nm" x="' + sp.x.toFixed(1) + '" y="' + sp.y.toFixed(1) +
        '" font-size="' + sp.fs.toFixed(1) + '">' + esc(n) + '</text>';
      /* 70차 — 성 이름 아래 병력 숫자는 아군 성이거나 밀정 시야가 있는 타국 성만 보인다.
         밀정 없이 들여다보는 타국 성은 병력 숫자를 아예 그리지 않는다(지도만 보고 적 병력을 알 수 없게). */
      var showTroops = own || SG3Engine.spyVisible(st, n);
      var trShown = sp.fs >= 12.5 && showTroops;
      if (sp.fs >= 12.5 && showTroops) {
        hLbl += '<text class="tb" x="' + sp.x.toFixed(1) + '" y="' + (sp.y + sp.fs * 0.86).toFixed(1) +
          '" font-size="' + Math.max(7.5, sp.fs * 0.42).toFixed(1) + '">' + fmt(c.troops) + '</text>';
      }
      /* 86차 — 지도 위 우리 성 이름표에 작은 위임 태그(내정·군사·보조→목표). 직할은 기본 생략 */
      if (dgm !== 'direct') {
        var dgt = mapDelegTxt(n);
        var df = Math.max(9.5, sp.fs * 0.5);
        var dh = df * 1.55;
        var dtw = dgt.length * df * 1.04 + df * 1.3;
        var dcy = sp.y + sp.fs * (trShown ? 1.0 : 0.25) + dh / 2;
        hLbl += '<g class="mapdg ' + dgm + '" data-dg="' + esc(n) + '" transform="translate(' + sp.x.toFixed(1) + ',' + dcy.toFixed(1) + ')">' +
          '<rect x="' + (-dtw / 2).toFixed(1) + '" y="' + (-dh / 2).toFixed(1) + '" width="' + dtw.toFixed(1) + '" height="' + dh.toFixed(1) + '" rx="' + (dh / 2).toFixed(1) + '"/>' +
          '<text y="' + (df * 0.36).toFixed(1) + '" font-size="' + df.toFixed(1) + '">' + esc(dgt) + '</text></g>';
      }
      /* 현재 명령을 내리는 성은 지형 텍스처 위에서도 확 띄게 — 금빛 파동 링·깃발·화살표 (51차) */
      var curMark = sel
        ? '<circle class="halo" r="21"/>' +
          '<circle class="pulse" r="13"/><circle class="pulse p2" r="13"/>' +
          '<circle class="ring2" r="11"/>' +
          '<text class="curflag" x="15" y="-8" font-size="16">⚑</text>' +
          '<text class="curdart" y="31" font-size="12">▲</text>'
        : '';
      var pin = '<g class="' + pinCls + '" data-c="' + n + '" transform="translate(' + p.x + ',' + p.y + ')">' +
        curMark +
        (canCmd ? '<text class="cmdok" x="' + (sel ? -14 : 14) + '" y="-10">⚡</text>' : '') +
        '<circle class="ring" r="13"/>' +
        '<circle class="pin" r="7.4" fill="' + col + '"/>' +
        '<circle class="pindot" r="2.3"/>' +
        (star ? '<text class="star" y="-15" font-size="13">★</text>' : '') +
        '</g>';
      if (sel) hSelPin = pin; else hPin += pin;
    });
    /* 고른 성은 맨 위에 그린다 — 다른 성 핀에 가리지 않게 */
    g.innerHTML = h + hLbl + hPin + hSelPin;
    applyView();
  }

  /* 팬/줌 */
  var suppressClick = false;
  (function initPanZoom() {
    var svg = $('map');
    var pointers = {};
    var start = null;
    var moved = false;
    var pinchDist = 0;

    /* 화면 좌표 → 지도 좌표. 회전 모드에서는 화면을 90° 돌렸으므로 좌표를 되돌려 쓴다
         (회전: 콘텐츠 +x → 화면 +y, 콘텐츠 +y → 화면 -x) */
    function localPoint(clientX, clientY, r) {
      if (!rot) return { x: clientX - r.left, y: clientY - r.top, w: r.width, h: r.height };
      return { x: clientY - r.top, y: r.width - (clientX - r.left), w: r.width, h: r.height };
    }
    function toMap(clientX, clientY) {
      var r = svg.getBoundingClientRect();
      var vb = mapViewBox().split(' ').map(Number);
      var lp = localPoint(clientX, clientY, r);
      return {
        x: vb[0] + lp.x / (r.width || 1) * vb[2],
        y: vb[1] + lp.y / (r.height || 1) * vb[3]
      };
    }
    svg.addEventListener('pointerdown', function (e) {
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      moved = false;
      var keys = Object.keys(pointers);
      if (keys.length === 1) {
        start = { cx: view.cx, cy: view.cy, x: e.clientX, y: e.clientY, map: toMap(e.clientX, e.clientY) };
      } else if (keys.length === 2) {
        var a = pointers[keys[0]], b = pointers[keys[1]];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
      try { svg.setPointerCapture(e.pointerId); } catch (err) {}
    });
    svg.addEventListener('pointermove', function (e) {
      if (!pointers[e.pointerId]) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var keys = Object.keys(pointers);
      var r = svg.getBoundingClientRect();
      var vb = mapViewBox().split(' ').map(Number);
      if (keys.length === 2) {
        var a = pointers[keys[0]], b = pointers[keys[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) {
          var ratio = d / pinchDist;
          view.zoom = Math.max(0.85, Math.min(6, view.zoom * ratio));
          pinchDist = d;
          moved = true;
          applyView();
        }
        return;
      }
      if (!start) return;
      var sdx = e.clientX - start.x, sdy = e.clientY - start.y;
      /* 회전 모드: 화면 이동량을 콘텐츠 이동량으로 바꾼다 (dx=sy, dy=-sx) */
      var dx = rot ? sdy : sdx, dy = rot ? -sdx : sdy;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (moved) {
        view.cx = start.cx - dx * (vb[2] / r.width);
        view.cy = start.cy - dy * (vb[3] / r.height);
        view.cx = Math.max(-100, Math.min(1100, view.cx));
        view.cy = Math.max(-100, Math.min(1100, view.cy));
        applyView();
      }
    });
    function up(e) {
      delete pointers[e.pointerId];
      var wasMoved = moved;
      if (moved) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 60); }
      start = null;
      if (Object.keys(pointers).length < 2) pinchDist = 0;
      if (!wasMoved && Object.keys(pointers).length === 0 && st) {
        var mp = toMap(e.clientX, e.clientY);
        var best = null, bd = 1e9;
        SG3.CITIES.forEach(function (c) {
          var d = Math.hypot(c.x - mp.x, c.y - mp.y);
          if (d < bd) { bd = d; best = c; }
        });
        var limit = 32;
        if (best && bd < limit) { sfx('click'); selectCity(best.name); }
        else {
          /* 성 핀에서 멀면 영토를 눌렀는지 본다 — 영토 안이면 그 성을 고른다 */
          var tz = terrHit(mp.x, mp.y);
          if (tz) { sfx('click'); selectCity(tz); }
        }
      }
    }
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', function (e) {
      e.preventDefault();
      view.zoom = Math.max(0.85, Math.min(6, view.zoom * (e.deltaY < 0 ? 1.12 : 0.89)));
      applyView();
    }, { passive: false });
  })();

  $('zin').onclick = function () { view.zoom = Math.min(6, view.zoom * 1.35); applyView(); };
  $('zout').onclick = function () { view.zoom = Math.max(0.85, view.zoom / 1.35); applyView(); };
  $('zreset').onclick = function () { view.zoom = 1; view.cx = 500; view.cy = 480; applyView(); };
  /* 🎯 현재 성 — 적 성을 구경하고 있어도 마지막으로 명령하던 아군 성으로 돌아가 그 성을 고른다(명령 패널 복원) */
  function focusCurCity() {
    if (!st) return;
    var ownOf = function (n) { return !!(n && st.cities[n] && st.cities[n].owner === st.playerFaction); };
    var target = ownOf(selCity) ? selCity : null;
    if (!target && ownOf(lastOwnCity)) target = lastOwnCity;
    if (!target) {
      var cap = st.factions[st.playerFaction].capital;
      if (ownOf(cap)) target = cap;
      else {
        var cs = SG3Engine.citiesOf(st, st.playerFaction);
        target = cs.length ? cs[0].name : null;
      }
    }
    if (!target) { toast('아군 성이 없다.'); return; }
    var p = SG3.city(target);
    if (!p) return;
    view.cx = p.x; view.cy = p.y;
    if (view.zoom < 2.1) view.zoom = 2.1;
    applyView();
    var cameBack = selCity !== target;
    if (cameBack) selectCity(target);        /* 적 성을 보고 있었다면 그 아군 성을 선택해 명령 패널을 연다 */
    else {
      /* 79차 — 세로 화면에서 하단 패널(명령창)을 닫아 둔 뒤 🎯 현재 성을 누르면
         이미 그 성이 선택되어 있어도 명령 패널을 함께 열어 준다. 가로/PC 에서도 그대로 보인다. */
      $('panel').classList.remove('hidden');
      renderPanel();
      updateNextCity();
    }
    var el = $('mapin').querySelector('.city.sel');
    if (el) {
      el.setAttribute('class', 'city sel flash');
      setTimeout(function () { if (el) el.setAttribute('class', 'city sel'); }, 900);
    }
    toast(cameBack ? (target + '(으)로 돌아왔다.') : (target + '(으)로 화면을 옮겼다.'));
  }
  $('zcur').onclick = focusCurCity;

  /* ---------- 지도 위 빠른 아이콘 바 · 가로/세로 전환 ---------- */
  function bgmToggle() {
    /* 100차 — 시작 화면·가로 빠른 아이콘 바의 소리 버튼도 같은 3단계 순환 */
    return cycleSoundMode();
  }
  function wireQuickbar() {
    var qc = $('qb-cur'), qo = $('qb-off'), qb = $('qb-bgm'), qh = $('qb-help'), qr = $('qb-rot'), rb = $('rotbtn');
    if (qc) qc.onclick = focusCurCity;
    if (qo) qo.onclick = function () { showOfficerList(); };
    if (qb) qb.onclick = bgmToggle;
    if (qh) qh.onclick = showHelp;
    if (qr) qr.onclick = toggleRot;
    if (rb) rb.onclick = toggleRot;
  }

  /* 70차 — 우리 성을 고를 때마다 '마지막 아군 성'으로 기억한다 (적 성을 골라도 바뀌지 않는다) */
  function rememberOwnCity(name) {
    if (st && name && st.cities[name] && st.cities[name].owner === st.playerFaction) lastOwnCity = name;
  }
  function selectCity(name) {
    selCity = name;
    rememberOwnCity(name);
    markGuideDone();        /* 83차 M3 — 첫 성을 눌러 확인하면 초반 안내는 끝 */
    tab = 'dev';
    wcat = null;
    $('panel').classList.remove('hidden');
    renderMap();
    renderPanel();
    updateNextCity();
    saveResume();          // 고르던 성까지 기억 — 앱을 나갔다 와도 그 성에서 이어진다
    advTrigger('select');  /* 84차 — 군사의 조언: 성의 살림 단계 */
  }

  /* ---------- 다음 성(영토) — 보유한 성을 차례로 돌며 본다 ---------- */
  function myCityNames() {
    if (!st) return [];
    var arr = SG3Engine.citiesOf(st, st.playerFaction).map(function (c) { return c.name; });
    arr.sort(function (a, b) {
      var A = SG3.city(a), B = SG3.city(b);
      return ((A ? A.idx : 0) - (B ? B.idx : 0));
    });
    return arr;
  }
  /* 버튼 상태 — 성이 하나면 숨긴다 */
  function updateNextCity() {
    var b = $('nextcity');
    if (!b) return;
    var n = myCityNames().length;
    b.style.display = n >= 2 ? '' : 'none';
    /* 52차 — 성을 넘길 때마다 남은 행동을 버튼에 작게 붙여 바로 보이게 */
    var cl = cmdLeftOf(), cmx = cmdMaxOf();
    var noAct = noPlayable();
    b.textContent = '다음 성 ▸' + (n >= 2 ? ' (' + n + ')' : '') + (st ? ' ⚡' + cl + '/' + cmx : '');
    if (st && noAct) {
      /* 70차 — 행동 가능 장수가 없으면 붉게 + 안내 */
      b.textContent = '다음 성 ▸' + (n >= 2 ? ' (' + n + ')' : '') + (wide ? ' 완료' : ' · 장수 완료');
      b.title = '보유한 성을 차례로 돌아본다 (성 ' + n + '개) · 이번 달 행동 가능 장수 없음 (모든 장수 행동 완료) — ' +
        monthBtnLabel() + '으로 달을 넘기세요';
    } else {
      b.title = '보유한 성을 차례로 돌아본다 (성 ' + n + '개) · 이번 달 남은 행동 가능 장수 ' + cl + '/' + cmx;
    }
    b.classList.toggle('zero', !!st && cl <= 0);
    b.classList.toggle('noact', !!st && noAct);
  }
  function nextCity() {
    var arr = myCityNames();
    if (arr.length < 2) { toast('보유한 성이 하나뿐이다.'); return; }
    var i = arr.indexOf(selCity);
    var n = arr[(i + 1) % arr.length];
    selectCity(n);
    var p = SG3.city(n);
    if (p) { view.cx = p.x; view.cy = p.y; if (view.zoom < 1.7) view.zoom = 1.7; applyView(); }
    toast('다음 성 — ' + n + ' (' + ((i + 1) % arr.length + 1) + '/' + arr.length + ')');
  }

  /* ---------- 패널 ---------- */
  /* ---------- 타국 성 정보 — 밀정 시야가 없으면 ??? ----------
     아군 성은 언제나 전부 보이고, 타국 성은 밀정에 성공한 6개월만 보인다. */
  function fogOf(name) {
    var c = st && st.cities ? st.cities[name] : null;
    if (!c) return { own: false, hidden: true, months: 0 };
    var own = c.owner === st.playerFaction;
    var vis = SG3Engine.spyVisible(st, name);
    return { own: own, hidden: !vis, months: SG3Engine.spyMonthsLeft(st, name) };
  }
  function fogVal(v, fog) { return fog.hidden ? '???' : v; }
  function fogNote(fog) {
    if (fog.hidden) {
      return '<div class="fogline">🔍 밀정의 눈이 없다 — 병력·금·군량·장수가 <b>???</b> ' +
        '<button class="dglink" data-act="scout">밀정 파견 ›</button></div>';
    }
    if (fog.months > 0) return '<div class="fogline on">🔍 밀정 시야 — <b>' + fog.months + '개월</b> 남음</div>';
    return '';
  }

  function renderPanel() {
    if (!selCity || !st) { syncRotScroll(); return; }
    var c = st.cities[selCity];
    var p = SG3.city(selCity);
    if (!c || !p) { syncRotScroll(); return; }
    renderCmdBadges();          /* 52차 — 성을 바꿔도 헤더의 명령 배지가 바로 맞춰진다 */
    if (wide) { renderWidePanel(); syncRotScroll(); return; }
    var owner = c.owner ? st.factions[c.owner] : null;
    $('p-title').innerHTML = esc(selCity) + (c.owner === st.playerFaction && st.factions[st.playerFaction].ruler === c.gov ? ' <span style="font-size:12px;color:#c9a24b">치소</span>' : '');
    var ow = $('p-owner');
    ow.textContent = owner ? owner.name : '무소속';
    ow.style.borderColor = owner ? owner.color : '#555';
    ow.style.color = owner ? '#f0e6cd' : '#999';

    var mk = SG3Engine.pricesOf(c);
    var fog = fogOf(selCity);
    var html = '';
    if (lastRes && lastRes.city === selCity && c.owner === st.playerFaction) html += resCard(lastRes);
    var reserve = c.owner === st.playerFaction ? SG3Engine.reserveOf(st, selCity) : 0;
    /* 97차 — 세로 가독성 개편: 핵심 6지표(병력·금·군량·행동력·훈련·민충)를 한 줄 스트립(.p97keys)에 크게 두고,
       나머지 수치(예비·방어·인구·토지·상업·치수·부상병)와 무기·태수·세율 상세는 [세부 정보 ▾] 접기/펼치기로 나눠
       명령 탭과 버튼이 첫 화면에 바로 보이게 한다. (가로 모드는 아래 renderWidePanel 이 따로 그린다) */
    var actN = c.owner === st.playerFaction ? (noPlayable() ? 0 : playableAll()) + '/' + cmdMaxOf() : '—';
    var trTxt = fog.hidden ? '배정 병력+예비병력 가중평균' : '병력 가중평균(배정 병력+예비병력) · 예비 ' + fmt(reserve) + '명 · 예비 훈련도 ' + trDisp(c.train);
    html += '<div class="p97keys" data-act="cityDetail" title="도시 정보 크게 보기">' +
      stat('병력', fogVal(fmt(c.troops), fog)) + stat('금', fogVal(fmt(c.gold), fog)) +
      stat('군량', fogVal(fmt(c.food), fog)) + stat('행동력', actN) +
      stat('훈련', fogVal(cityTrainTxt(selCity), fog), trTxt) + stat('민충', fogVal(c.order, fog)) +
      '</div>';
    /* 53차 — 부상병: 전투 손실의 30%가 성에 남아 매달 일부가 병력으로 회복된다 */
    var wnd = Math.max(0, Math.round(c.wounded || 0));
    var wndRate = c.owner === st.playerFaction ? SG3Engine.woundedHealRate(st, c) : 0;
    var detailHtml = '<div class="stats p97sub">' +
      stat('예비', c.owner === st.playerFaction ? fmt(reserve) : '—') + stat('방어', fogVal(c.def, fog)) +
      stat('인구', fogVal(fmtPop(SG3Engine.cityPop(c)), fog)) +
      stat('토지', fogVal(c.land, fog)) + stat('상업', fogVal(c.comm, fog)) + stat('치수', fogVal(c.flood, fog)) +
      stat('부상병', fogVal(fmt(wnd), fog)) +
      stat('월 회복', c.owner === st.playerFaction && wnd > 0 ? Math.round(wndRate * 100) + '%' : '—') +
      '</div>';
    if (c.owner === st.playerFaction && wnd > 0) {
      /* 81차 — 부상병 정액법: 최초 발생 부상병 원금 기준 고정량을 매달 회복한다 */
      var wndHeal = SG3Engine.woundedHealAmount ? SG3Engine.woundedHealAmount(st, c) : Math.min(wnd, Math.max(SG3Engine.WOUNDED_HEAL_MIN, Math.round(wnd * wndRate)));
      var wndBase = SG3Engine.woundedBaseOf ? SG3Engine.woundedBaseOf(c) : wnd;
      detailHtml += '<div class="woundrow">🩹 부상병 <b>' + fmt(wnd) + '</b> — 매달 민충·태수 정치력에 비례해 원금 <b>' + fmt(wndBase) + '</b>의 약 <span class="wrate">' +
        Math.round(wndRate * 100) + '%</span>(최소 ' + fmt(SG3Engine.WOUNDED_HEAL_MIN) + '명), 곧 <b>' + fmt(wndHeal) + '명</b>이 예비병력으로 회복된다</div>';
    }
    detailHtml += '<div class="wline">' +
      '<span class="tap" data-cdc="horses">🐎 군마 <b>' + fogVal(fmt(c.horses), fog) + '</b><i>' + mk.horse + '금</i></span>' +
      '<span class="tap" data-cdc="crossbows">🏹 노궁 <b>' + fogVal(fmt(c.crossbows), fog) + '</b><i>' + mk.crossbow + '금</i></span>' +
      '<span class="tap" data-cdc="heavyCrossbows">🎯 강노 <b>' + fogVal(fmt(c.heavyCrossbows), fog) + '</b><i>' + mk.heavy + '금</i></span>' +
      '<span>👤 태수 <b>' + (fog.hidden ? '???' : (c.gov && c.owner === st.playerFaction && SG3.OFF[c.gov] ? esc(c.gov) : '—')) + '</b></span>' +
      (SG3.isRiver(selCity) ? '<span class="riv">🌊 강변</span>' : '') +
      '</div>';
    if (!fog.own) html += fogNote(fog);
    /* 84차 — 불온한 기운: 충성이 낮은 태수 경고 (플레이어 성) */
    if (c.owner === st.playerFaction) html += govWarnHtml(selCity);

    /* 최근 재해 — 병충해·홍수·가뭄은 삽화를 함께 보여 준다 */
    if (c.owner === st.playerFaction && c.recentDisaster > 0 && isArtDisaster(c.lastDisaster)) {
      html += '<div class="diswarn">' + SG3Portrait.art(c.lastDisaster) +
        '<span>최근 ' + disName(c.lastDisaster) + ' 피해 — 치수·순찰로 회복하라.</span></div>';
    }

    /* 세율 칩 + [세부 정보 ▾] 토글 — 한 줄(.p97chips)에 나란히 */
    var trate = c.owner === st.playerFaction ? SG3Engine.taxRateOf(st, selCity) : 0;
    var tpv = c.owner === st.playerFaction ? SG3Engine.taxPreview(st, selCity) : null;
    html += '<div class="p97chips">';
    if (c.owner === st.playerFaction) {
      html += '<button class="taxline p97tax" data-act="tax" title="세율 — 나라 전체 / 이 성">' +
        '<span class="lb">세율</span><b>' + trate + '%</b>' +
        '<span class="tg ' + (trate >= 75 ? 'hot' : (trate <= 30 ? 'low' : '')) + '">' + SG3Engine.taxLabel(trate) + '</span>' +
        '<span class="arrow">›</span></button>';
    }
    html += '<button class="p97more' + (pDetail ? ' on' : '') + '" id="p97more" aria-expanded="' + (pDetail ? 'true' : 'false') + '">' +
      '<span>세부 정보</span><span class="ar">' + (pDetail ? '▴' : '▾') + '</span></button>';
    html += '</div>';

    if (c.owner === st.playerFaction) {
      if (c.order <= 30) {
        html += '<div class="revwarn">⚑ 민충 ' + c.order + ' — 민란 위험. 순찰·세율 인하로 민심을 달래라.</div>';
      }
      /* 70차 — 성 정보 상단: 이번 달 행동 가능 N/M명 (다른 성에 남은 장수도 함께) */
      html += actLineHtml(selCity);
    }
    if (pDetail) {
      html += '<div class="p97more-box">' + detailHtml;
      if (c.owner === st.playerFaction) {
        html += '<div class="p97taxsub"><span class="k">세율 </span>' + (c.taxRate === null || c.taxRate === undefined ? '나라 따름' : '성 개별') +
          ' · 1월 금 ' + fmt(tpv.gold) + ' · 7월 쌀 ' + fmt(tpv.food) +
          ' · 인구 ' + fmtPop(tpv.pop) + '×' + tpv.popFactor +
          ' · 민충 ' + (tpv.order > 0 ? '+' : (tpv.order < 0 ? '' : '±')) + tpv.order + '/달</div>';
      }
      html += '</div>';
    }

    if (c.owner === st.playerFaction) {
      /* 가로 패널과 똑같은 8개 명령 구분 — 세로는 4×2 격자(.tabs.cats) */
      html += '<div class="tabs cats">' + CMDCATS.map(function (w) { return tabBtn(w.k, w.n, w.e); }).join('') + '</div>';
      var noCmd = playableHere(selCity) <= 0;
      var noActN = noPlayable();
      if (noCmd && noActN) html += '<div class="cmdzero-note">이번 달 행동 가능 장수 없음 — 모든 장수 행동 완료 · [다음 달로 ▶] 로 달을 넘기세요</div>';
      else if (noCmd) html += '<div class="empty" style="padding:6px 0;color:#d8a06a">이 성의 장수는 모두 행동을 마쳤다 — 다른 성에 ' + playableAll() + '명 남아 있다.</div>';
      if (tab === 'shop') {
        html += '<div class="mkline">군량 1,000석 <b>매입 ' + fmt(SG3Engine.foodPricePerLot(mk.foodBuy)) + '</b> · <b>매출 ' + fmt(SG3Engine.foodPricePerLot(mk.foodSell)) + '</b>금' +
          '<span>시세는 매달 변한다</span></div>';
      }
      html += '<div class="cmds' + (tab === 'dip' ? ' dipcmds' : '') + '">' + catCmds(tab, c, mk) + '</div>';
      html += '<div class="ctip">' + catTip(tab, c) + '</div>';
      if (tab === 'plot') html += '<div class="schsec">☯ 모략 설명 — 누르기 전에 확인</div>' + schemeInfoHtml();
      html += '<div class="officers">';
      SG3Engine.officersOf(st, selCity).forEach(function (o) {
        var ot = SG3Engine.troopsOf(st, o.name);
        html += '<button class="officer' + (o.acted ? ' acted' : '') + '" data-off="' + esc(o.name) + '">' +
          por(o.name, 'xs') + esc(o.name) +
          (o.treasures && o.treasures.length ? '<span class="tredot">💎</span>' : '') +
          (o.faction === st.playerFaction ? '<span class="tp">' + (ot > 0 ? fmt(ot) : "미배치") + '</span>' : '') +
          loyaltyTag(o) + '</button>';
      });
      if (!SG3Engine.officersOf(st, selCity).length) html += '<div class="empty">이 성에 장수가 없다</div>';
      html += '</div>';
    } else {
      if (!fog.hidden) {
        html += '<div class="officers">';
        SG3Engine.officersOf(st, selCity).forEach(function (o) {
          html += '<button class="officer" data-off="' + esc(o.name) + '">' + por(o.name, 'xs') + esc(o.name) +
            (o.treasures && o.treasures.length ? '<span class="tredot">💎</span>' : '') + loyaltyTag(o) + '</button>';
        });
        if (!SG3Engine.officersOf(st, selCity).length) html += '<div class="empty">정보 없음</div>';
        html += '</div>';
      } else {
        html += '<div class="empty fogbox">🔍 이 성의 장수·병력은 <b>???</b> — 모략 → 밀정으로 장수를 보내면 ' +
          SG3Engine.COSTS.SPY_MONTHS + '개월간 드러난다.</div>';
      }
    }
    $('p-body').innerHTML = html;

    var p97m = $('p97more');
    if (p97m) p97m.onclick = function () { pDetail = !pDetail; renderPanel(); };
    Array.prototype.forEach.call($('p-body').querySelectorAll('.tabs button'), function (b) {
      b.onclick = function () { tab = b.getAttribute('data-tab'); renderPanel(); };
    });
    Array.prototype.forEach.call($('p-body').querySelectorAll('.officer'), function (b) {
      b.onclick = function () { showOfficer(b.getAttribute('data-off')); };
    });
    Array.prototype.forEach.call($('p-body').querySelectorAll('[data-cdc]'), function (b) {
      b.onclick = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        cityCellAct(b.getAttribute('data-cdc'));
      };
    });
    Array.prototype.forEach.call($('p-body').querySelectorAll('[data-act]'), function (b) {
      b.onclick = function () { doCmd(b.getAttribute('data-act')); };
    });
    Array.prototype.forEach.call($('p-body').querySelectorAll('.cmd[data-cmd]'), function (b) {
      b.onclick = function () { doCmd(b.getAttribute('data-cmd')); };
    });
    syncRotScroll();
  }
  function stat(k, v, tip) {
    return '<div class="stat" data-k="' + esc(k) + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><div class="k">' + k + '</div><div class="v">' + v + '</div></div>';
  }
  /* 84차 — 불온한 기운: 태수 충성이 55 이하면 경고, 45 이하면 반란 위험 */
  function govWarnHtml(cn) {
    if (!st || !SG3Engine.governorRiskCities) return '';
    var risks = SG3Engine.governorRiskCities(st, st.playerFaction);
    var hit = null;
    risks.forEach(function (r) { if (r.city === cn) hit = r; });
    if (!hit) return '';
    return '<div class="govwarn" data-govwarn="' + esc(hit.city) + '">' +
      (hit.danger ? '⚠ 불온한 기운' : '💭 불안한 기색') + ' — 태수 <b>' + esc(hit.gov) + '</b> 충성 <b>' + hit.loyalty + '</b>' +
      (hit.danger ? ' · 독립·배반 위험 (' + hit.chance + '%/월) — 인사 → 포상으로 달래라.' : ' — 45 이하로 떨어지면 등을 돌린다.') + '</div>';
  }
  /* 83차 — 세로·가로 모두 한눈에 보이는 핵심 수치 6칸: 병력·금·군량·행동력·훈련·민충 */
  function keyStatsHtml(c, fog, isOwn) {
    var q = function (v) { return fog.hidden ? '???' : v; };
    var act = isOwn ? (noPlayable() ? 0 : playableAll()) + '/' + cmdMaxOf() : '—';
    var trTip = fog.hidden ? '배정 병력+예비병력 가중평균' :
      ('병력 가중평균(배정 병력+예비병력) · 예비 ' + fmt(SG3Engine.reserveOf(st, c.name)) + '명 · 예비 훈련도 ' + trDisp(c.train));
    var items = [
      ['병력', q(fmt(c.troops))],
      ['금', q(fmt(c.gold))],
      ['군량', q(fmt(c.food))],
      ['행동력', act],
      ['훈련', q(cityTrainTxt(c.name)), trTip],
      ['민충', q(c.order)]
    ];
    return '<div class="keystrip" data-act="cityDetail" title="도시 정보 크게 보기">' + items.map(function (it) {
      return '<span class="ks" data-ks="' + it[0] + '"' + (it[2] ? ' title="' + esc(it[2]) + '"' : '') + '><i>' + it[0] + '</i><b>' + it[1] + '</b></span>';
    }).join('') + '</div>';
  }

  /* ============================================================
     가로 좌우 분할 — 우측 상태창 + 명령 2×4 격자
     ============================================================ */
  /* 명령 8분류 — 가로 패널과 세로 패널이 **같은 목록·같은 명령**을 쓴다 */
  var CMDCATS = [
    { k: 'dev', n: '내정', e: '🌾' }, { k: 'mil', n: '군사', e: '⚔' },
    { k: 'hr', n: '인사', e: '👤' }, { k: 'move', n: '이동', e: '🐎' },
    { k: 'dip', n: '외교', e: '🤝' }, { k: 'plot', n: '모략', e: '☯' },
    { k: 'shop', n: '상인', e: '💰' }, { k: 'info', n: '정보', e: '📜' }
  ];
  var WCATS = CMDCATS;
  function catName(k) {
    var n = '';
    CMDCATS.forEach(function (w) { if (w.k === k) n = w.n; });
    return n || '명령';
  }
  /* 참모 자격 — 성에 있는 아군 장수 중 군주를 뺀 지력 75 이상 */
  function advisorNow() { return SG3Engine.advisorOf(st, selCity); }
  function isRuler(o) {
    if (!o || !o.faction || !st.factions[o.faction]) return false;
    return st.factions[o.faction].ruler === o.name;
  }
  /* 군주는 충성도 숫자를 쓰지 않는다 */
  function loyaltyTag(o) {
    if (isRuler(o)) return '<span class="lo lord">군주</span>';
    return '<span class="lo">' + o.loyalty + '</span>';
  }
  function wrow(k, v, cls) {
    return '<div class="wrow ' + (cls || '') + '"><span class="k">' + k + '</span><span class="v">' + esc(v) + '</span></div>';
  }
  function wnum(k, v, key, tip) {
    return '<div class="wnum' + (key ? ' tap' : '') + '" data-k="' + esc(k) + '"' + (key ? ' data-cdc="' + key + '" title="' + esc(tip || '누르면 관련 명령으로') + '"' : (tip ? ' title="' + esc(tip) + '"' : '')) +
      '><span class="k">' + k + '</span><span class="v">' + v + '</span></div>';
  }
  function wbtn(cmdKind, key, label, cost, cls) {
    return '<button class="cmd wbtn ' + (cls || '') + '" data-' + cmdKind + '="' + key + '">' + label +
      (cost ? '<span class="c">' + cost + '</span>' : '') + '</button>';
  }
  /* 카테고리 → 세부 명령 — 가로·세로 공용 (브리프의 8분류) */
  function catCmds(cat, c, mk) {
    var pr = SG3Engine.prisonersOf(st, st.playerFaction);
    if (cat === 'dev') {
      /* 63차 — 내정은 금을 3단계(소·보통·집중)로 골라 낸다. 버튼에는 그 범위를 적는다 */
      var dS = SG3Engine.playerCost(st, SG3Engine.devGoldCost('devLand', 1, 'small')), dB = SG3Engine.playerCost(st, SG3Engine.devGoldCost('devLand', 1, 'big'));
      var pS = SG3Engine.playerCost(st, SG3Engine.devGoldCost('patrol', 1, 'small')), pB = SG3Engine.playerCost(st, SG3Engine.devGoldCost('patrol', 1, 'big'));
      /* 86차 — 내정을 맡기려고 들어온 길에 바로 보이게 내정 탭 맨 위에도 위임 설정 (인사 탭의 위임 설정은 그대로 둔다) */
      return wbtn('act', 'delegate', '📋 위임 설정', delegShort(c), 'full dgc') +
        wbtn('cmd', 'devLand', '개간', '금 ' + dS + '~' + dB + ' · 3단계') + wbtn('cmd', 'devComm', '상업', '금 ' + dS + '~' + dB + ' · 3단계') +
        wbtn('cmd', 'devFlood', '치수', '금 ' + dS + '~' + dB + ' · 3단계') +
        wbtn('cmd', 'fortify', '보수', '금 ' + dS + '~' + dB + ' · 성벽') +
        wbtn('cmd', 'patrol', '순찰', '금 ' + pS + '~' + pB + '·량 ' + fmt(SG3Engine.playerFoodCost(st, SG3Engine.patrolFood(c)))) +
        wbtn('act', 'tax', '세율', '이 성 ' + SG3Engine.taxRateOf(st, selCity) + '%', 'full');
    }
    if (cat === 'mil') {
      /* 65차 — 라벨 금액은 상수에서 (92차 징병 금 75 · 군량 125석 — FOOD_RECRUIT 500→125) */
      return wbtn('cmd', 'recruit', '징병', '금' + SG3Engine.playerCost(st, SG3Engine.COSTS.GOLD_RECRUIT) + '·량' + SG3Engine.playerFoodCost(st, SG3Engine.COSTS.FOOD_RECRUIT)) + wbtn('cmd', 'train', '훈련', '무료 · 다중') +
        wbtn('act', 'sortie', '출진', '인접 적성', 'primary') +
        wbtn('act', 'assign', '병력 배치', '장수별', 'gold full') + wbtn('act', 'equip', '병과 편제', '무기 배분', 'gold full');
    }
    if (cat === 'hr') {
      var h = wbtn('cmd', 'search', '수색', '무료 · 명령 1') + wbtn('cmd', 'hire', '등용', '설득 · 금 · 보물') +
        wbtn('cmd', 'reward', '포상', '금 ' + SG3Engine.COSTS.GOLD_REWARD + ' · 보물') +
        wbtn('cmd', 'appoint', '임명', '무료 · 참모/태수') +
        wbtn('act', 'office', '🎖 관직 수여', '작위 해금 · 무료', 'gold');
      h += wbtn('act', 'delegate', '📋 위임 설정', delegShort(c), 'full dgc');
      if (pr.length) h += wbtn('act', 'prisoners', '포로 처리', pr.length + '명 남음', 'full dang');
      return h;
    }
    if (cat === 'move') {
      return wbtn('cmd', 'move', '이동', '장수 여럿 + 금·군량') +
        wbtn('act', 'transport', '수송', '금·병량·병력') +
        wbtn('act', 'focus', '현재 성으로', '지도 중심');
    }
    if (cat === 'dip') {
      /* 54차 — 외교는 세부 명령이 먼저다. 누르면 바로 동맹·선물·원조·공동공격·파기·선전포고가 뜨고,
         그중 하나를 고른 뒤 대상 군주를 고른다(군주 → 세부명령 순서가 아니다). */
      return dipCmdListHtml();
    }
    if (cat === 'plot') {
      /* 76차 — 모략 5종: 사자성어 + 쉬운 뜻으로 명칭 통일 */
      return wbtn('cmd', 'ambush', '🕸 매복의 독 · 내응', '금 ' + SG3Engine.COSTS.GOLD_AMBUSH + ' · 잠입') +
        wbtn('cmd', 'plot', '적중작적 · 이간', '금 ' + SG3Engine.COSTS.GOLD_PLOT) +
        wbtn('cmd', 'rumor', '위서의심 · 유언비어', '금 ' + SG3Engine.COSTS.GOLD_PLOT) +
        wbtn('cmd', 'scout', '세작 파견 · 밀정', '금 ' + SG3Engine.COSTS.GOLD_SCOUT + ' · 6개월') +
        wbtn('cmd', 'instigate', '🔥 구호탄랑 · 이간전', '금 ' + SG3Engine.COSTS.GOLD_INSTIGATE + ' · 두 군주', 'full');
    }
    if (cat === 'info') {
      return wbtn('act', 'advice', '💬 참모 조언', '무료') +
        wbtn('act', 'cityDetail', '도시 정보', '모든 수치') +
        wbtn('act', 'officers', '장수 목록', '우리 세력 전원') +
        wbtn('act', 'treasureDex', '💎 보물 도감', '전체 현황', 'gold') +
        wbtn('act', 'enemy', '적 성 정보', '인접부터') +
        wbtn('act', 'log', '기록', '최근 사건') + wbtn('act', 'help', '도움말', '규칙');
    }
    /* 상인 */
    /* 상인 — 82차 군량 10배 스케일에 맞춰 쌀 시세는 1,000석당 금으로 보여 준다 */
    return wbtn('cmd', 'buyFood', '군량 매입', '1,000석 ' + fmt(SG3Engine.foodPricePerLot(mk.foodBuy)) + '금') +
      wbtn('cmd', 'sellFood', '군량 매출', '1,000석 ' + fmt(SG3Engine.foodPricePerLot(mk.foodSell)) + '금') +
      wbtn('cmd', 'buyHorse', '군마 매입', '1점 ' + mk.horse + '금') +
      wbtn('cmd', 'buyCrossbow', '노궁 매입', '1점 ' + mk.crossbow + '금') +
      wbtn('cmd', 'buyHeavy', '강노 매입', '1점 ' + mk.heavy + '금');
  }
  /* 카테고리별 한 줄 안내 */
  function catTip(cat, c) {
    if (cat === 'move') return '장수를 여럿 체크해 인접한 아군 성으로 한 번에 옮긴다(병력 동행). 금·군량미도 함께 실을 수 있고, 예비병력만 보낼 때는 수송을 쓴다.';
    if (cat === 'dip') return '세부 명령을 먼저 고르고, 그다음에 <b>대상 군주</b>를 고른다 — 호감도(-100~+100)·동맹/적대·거리를 보고 정하라. 선물·원조·공동 공격은 사신의 매력·정치가 성패를 가른다. [관계 현황]에서 세력별 호감도를 한눈에 볼 수 있다.';
    if (cat === 'shop') return '병사 100명당 군마·노궁·강노 1점으로 부대를 편성한다. 거래는 명령을 쓰지 않는다.';
    if (cat === 'info') return '참모 조언은 지력 75 이상의 참모가 있을 때 들을 수 있다(무료). 도시 정보는 항목을 눌러 관련 명령으로 바로 갈 수 있다.';
    if (cat === 'hr') return '수색·훈련은 금이 들지 않고, 맡은 장수 1명이 이번 달 행동을 쓴다. <b>임명</b>을 누르면 <b>[참모 임명]·[태수 임명]·[장군 임명]·[군사 임명]</b> 네 버튼이 함께 뜨다(영토가 1개면 태수는 군주 고정 · 장군·군사는 세력 전체에서 고른다). 직위별 병력 상한 — 일반 10,000 · 참모 12,000 · 장군 14,000 · 태수 15,000 · 군사 15,000 · 군주 20,000. 등용은 이 성의 재야 인재뿐 아니라 <b>도로로 이어진 타국 성의 장수</b>도 충성·매력으로 빼내올 수 있다(설득·금·보물 · 💬 설전 도전). <b>관직 수여</b>는 세력 작위로 해금되는 조정 관직을 맡겨 직위 상한에 병력 증원과 충성을 더한다. 포상 창에서는 금 포상과 보물 수여·회수를 함께 할 수 있다.';
    if (cat === 'plot') return '모략 5종 — <b>매복의 독·내응 · 적중작적·이간 · 위서의심·유언비어 · 구호탄랑·이간전 · 세작 파견·밀정</b>. 누르기 전에 아래 <b>설명 칸</b>에서 무엇을 하는지·성공 조건·소모 비용을 확인하라. 모두 명령 1을 쓴다.';
    if (cat === 'mil') return '징병은 금·병량을 쓰고 민충을 떨어뜨린다. 훈련은 무료이며 여러 장수를 한 번에 조련할 수 있다 — 병력이 없는 장수는 예비병력이 있으면 예비병 조련에 참여하고, 예비병력이 없어도 병력 있는 장수와 함께하면 합동 조련 보조로 부대 훈련도를 높인다.';
    return '개간·상업·치수·보수·순찰로 성을 키운다(토지·상업·방어 최대 ' + fmt(SG3Engine.DEV_MAX) + ' · 치수 최대 ' + fmt(SG3Engine.FLOOD_MAX) + '). 내정에는 최대 3명을 함께 투입할 수 있다(첫 사람 100%·보조 50%). 세율은 나라 전체와 이 성만 따로 정할 수 있다.';
  }
  /* ---------- 53차 — 모략 설명 칸 (무엇을 · 성공 조건 · 소모 비용) ----------
     모략 메뉴를 열면 네 가지 모략의 설명 카드를 한눈에 보여 주고,
     각 모략을 누르면 이어지는 선택 창에도 그 모략의 설명 칸을 맨 위에 붙인다. */
  var SCHEME_INFO = {
    ambush: {
      t: '매복의 독 · 내응', e: '🕸', cost: '금 ' + SG3Engine.COSTS.GOLD_AMBUSH + ' · 명령 1',
      d: '우리 장수 1명이 자기 부대를 이끌고 적 성에 거짓 항복해 잠입한다. ' + SG3Engine.C.AMBUSH_MONTHS +
        '개월 안에 그 성에 출진하면 “성 안의 장수가 내응하여 성문을 열었다!” — 성문 내구 -40%, 적 사기 -20, 잠입 장수가 공격군 부대로 합류한다. ' +
        '그 성이 다른 세력에 넘어가거나 기한이 지나면 본래 성으로 돌아온다. 실패 시 40% 확률로 붙잡혀 적의 처분(항복/석방)을 받고, 아니면 달아나 돌아온다.',
      c: '성공률 = 35 + 지력÷3 + 매력÷5 (+모략 특기 +20 · 삼고초려 보너스 − 대상 성 태수 지력÷6) · 군주는 잠입 불가'
    },
    plot: {
      t: '적중작적 · 이간', e: '☯', cost: '금 ' + SG3Engine.COSTS.GOLD_PLOT + ' · 명령 1',
      d: '적 성의 장수 한 명(군주 제외)을 골라 충성을 깎는다. 충성이 20 이하로 떨어지면 45% 확률로 그 장수가 우리에게 투항한다. 밀정을 보내 정찰한 적 성만 장수 정보가 공개된다.',
      c: '성공률 = 40 + 아군 지력÷3 − 대상 지력÷4 (+모략 특기 +25 · 삼고초려 보너스 · 동맹 상대 −25)'
    },
    rumor: {
      t: '위서의심 · 유언비어', e: '🗣', cost: '금 ' + SG3Engine.COSTS.GOLD_PLOT + ' · 명령 1',
      d: '적 성에 소문을 퍼뜨려 민충(최대 −14)과 훈련도(최대 −3)를 떨어뜨린다.',
      c: '성공률 = 40 + 아군 지력÷3 (+모략 특기 +20 · 삼고초려 보너스)'
    },
    scout: {
      t: '세작 파견 · 밀정', e: '🔍', cost: '금 ' + SG3Engine.COSTS.GOLD_SCOUT + ' · 명령 1',
      d: '타국 성 하나의 병력·금·군량·장수를 6개월간 드러낸다. 밀정 시야가 없으면 적 성 정보는 ??? 로 가려진다.',
      c: '성공률 = 45 + 아군 지력÷3 − 대상 성 태수 지력÷6 (+모략 +15 · 신속 +5 · 보물 계략÷2)'
    },
    instigate: {
      t: '구호탄랑 · 이간전', e: '🔥', cost: '금 ' + SG3Engine.COSTS.GOLD_INSTIGATE + ' · 명령 1',
      d: '서로 국경을 맞댄 두 타국 군주 A·B를 이간질해 적대감을 폭발시키고 실제로 전쟁을 일으키게 한다. 동맹 중이면 즉시 깨진다. 성공하면 몇 달간 두 세력이 서로를 최우선으로 친다.',
      c: '성공률 = 25 + 지력×0.4 + 매력×0.25 (+모략 특기 +20 · 삼고초려 보너스 − 두 군주 지력 합÷12)'
    }
  };
  function schemeCardHtml(key, on) {
    var s = SCHEME_INFO[key];
    if (!s) return '';
    return '<div class="schcard' + (on ? ' on' : '') + '" data-sch="' + key + '">' +
      '<div class="schhd"><span>' + s.e + '</span><span>' + esc(s.t) + '</span><span class="schcost">' + esc(s.cost) + '</span></div>' +
      '<div class="schd">' + esc(s.d) + '</div>' +
      '<div class="schc"><b>성공 조건</b> ' + esc(s.c) + '</div></div>';
  }
  function schemeInfoHtml(key) {
    if (key) return '<div class="schemeinfo one">' + schemeCardHtml(key, true) + '</div>';
    return '<div class="schemeinfo">' + ['ambush', 'plot', 'rumor', 'instigate', 'scout'].map(function (k) {
      return schemeCardHtml(k, false);
    }).join('') + '</div>';
  }
  /* ---------- 태수 위임 ---------- */
  /* 버튼·배지에 쓰는 짧은 문구 — 직할 / 내정 위임 / 군사 위임 / 보조 → 성 */
  function delegShort(c) {
    var m = SG3Engine.delegOf(c);
    if (m === 'direct') return '직할';
    if (m === 'supply') return '보조 → ' + (SG3Engine.delegTargetOf(st, c) || '?');
    return SG3Engine.DELEG_LABEL[m] + ' 위임';
  }
  /* 86차 — 상단 위임 배지 문구(짧게): 직할 / 내정 / 군사 / 보조→목표성 */
  function delegBadgeTxt(c) {
    var m = SG3Engine.delegOf(c);
    if (m === 'direct') return '직할';
    if (m === 'supply') return '보조→' + (SG3Engine.delegTargetOf(st, c) || '?');
    return SG3Engine.DELEG_LABEL[m];
  }
  /* 86차 — 지도 위임 태그 문구: 내정 / 군사 / 보조→목표성 (직할은 표시하지 않는다) */
  function mapDelegTxt(n) {
    var c = st && st.cities ? st.cities[n] : null;
    if (!c) return '';
    var m = SG3Engine.delegOf(c);
    if (m === 'direct') return '';
    if (m === 'supply') return '보조→' + (SG3Engine.delegTargetOf(st, c) || '?');
    return SG3Engine.DELEG_LABEL[m];
  }
  /* 86차 — 어느 화면에서 위임 창을 열어도 편집할 성: 지금 고른 우리 성 → 마지막 우리 성 → 치소 → 첫 보유 성 */
  function ownCityForDeleg() {
    if (!st || !st.cities) return null;
    var mine = function (n) { return !!(n && st.cities[n] && st.cities[n].owner === st.playerFaction); };
    if (mine(selCity)) return selCity;
    if (mine(lastOwnCity)) return lastOwnCity;
    var f = st.factions[st.playerFaction];
    if (f && mine(f.capital)) return f.capital;
    var cs = SG3Engine.citiesOf(st, st.playerFaction);
    return cs.length ? cs[0].name : null;
  }
  function showDelegationFromAnywhere() {
    if (!st) return;
    var cn = ownCityForDeleg();
    if (!cn) { toast('내정할 우리 성이 없다.'); return; }
    showDelegation(cn);
  }
  function dgTagHtml(c) {
    var m = SG3Engine.delegOf(c);
    return '<span class="dgtag ' + m + '">' + esc(SG3Engine.delegTag(st, c)) + '</span>';
  }
  /* 위임 설정 창 — 이 성의 방식을 고르고, 우리 성 전체 현황을 한자루에서 바꿘다 */
  function showDelegation(cityName) {
    if (!st) return;
    var name = cityName || ownCityForDeleg();
    if (!name) { toast('우리 성이 없다.'); return; }
    var c = st.cities[name];
    if (!c || c.owner !== st.playerFaction) { toast('우리 성에서만 위임을 정할 수 있다.'); return; }
    if (dgEdit !== name) dgPend = false;
    dgEdit = name;
    var mode = SG3Engine.delegOf(c);
    var tgt = SG3Engine.delegTargetOf(st, name);
    var list = SG3Engine.delegationsOf(st);
    var h = '';
    h += '<div class="dghead"><div class="grow"><div class="nm">' + esc(name) +
      ' <span class="tag">태수 ' + esc(c.gov || '공석') + '</span>' +
      (SG3Engine.isFrontierCity(st, name) ? ' <span class="tag hot">⚔ 전선</span>' : '') + '</div>' +
      '<div class="sub">금 ' + fmt(c.gold) + ' · 병량 ' + fmt(c.food) + ' · 병력 ' + fmt(c.troops) +
      ' · 장수 ' + SG3Engine.officersOf(st, name).length + '명</div></div>' +
      dgTagHtml(c) + '</div>';
    h += '<div class="sub" style="line-height:1.6;margin-bottom:8px">위임한 성은 매달 <b>그 성의 금·군량</b>만 써서 태수와 장수가 알아서 일한다. ' +
      '<b>군주는 행동을 쓰지 않고</b>, 위임 중에도 직접 명령을 내릴 수 있다.</div>';
    h += '<div class="secline2">위임 방식</div><div class="dgm">';
    SG3Engine.DELEG_MODES.forEach(function (m) {
      var lab = m === 'direct' ? '직할' : SG3Engine.DELEG_LABEL[m] + ' 위주';
      var on = (mode === m) || (m === 'supply' && dgPend);
      h += '<button class="dgmb' + (on ? ' on' : '') + '" data-dm="' + m + '"><b>' + lab + '</b></button>';
    });
    h += '</div>';
    h += '<div class="dgdsc">' + SG3Engine.DELEG_DESC[dgPend ? 'supply' : mode] +
      (mode === 'supply' ? ' — 아래에서 목표 성을 고르면 바뀌다' : '') + '</div>';
    h += '<div class="secline2">보조 목표 성 ' + (mode === 'supply' || dgPend ? '— 어느 성으로 보낼까' : '(보조 위주일 때)') + '</div>';
    h += '<div class="dgtgts' + (dgPend || mode === 'supply' ? ' want' : '') + '">';
    list.forEach(function (x) {
      if (x.name === name) return;
      h += '<button class="dgt' + (tgt === x.name ? ' on' : '') + '" data-dt="' + esc(x.name) + '">' +
        (x.frontier ? '⚔ ' : '') + esc(x.name) +
        (x.frontier ? '<span class="tg">전선</span>' : '') + '</button>';
    });
    h += '</div>';
    h += '<div class="sub" style="font-size:10.5px;color:#8d8676;line-height:1.5">보조 위주는 최소 방어선(금 ' + fmt(SG3Engine.DELEG_SUPPLY.gold) + ' · 병량 ' + fmt(SG3Engine.DELEG_SUPPLY.food) + ' · 예비병 ' + fmt(SG3Engine.DELEG_SUPPLY.troops) + ')을 남기고 ' +
      '금·병량 여유분의 50%, 병력 여유분의 40%를 매달 보낸다. 목표 성을 잃으면 자동으로 직할로 돌아간다.</div>';
    h += '<div class="secline2">우리 성 위임 현황 (' + list.length + '성)</div><div class="dgl">';
    list.forEach(function (x) {
      h += '<button class="dgrow' + (x.name === name ? ' on' : '') + (x.mode === 'direct' ? '' : ' w') + '" data-dc="' + esc(x.name) + '">' +
        '<span class="nm">' + esc(x.name) + (x.frontier ? ' ⚔' : '') + '</span>' +
        '<span class="gv">' + esc(x.gov || '공석') + '</span>' +
        '<span class="dgtag ' + x.mode + '">' + esc(x.label) + '</span></button>';
    });
    h += '</div>';
    h += '<div class="sub" style="font-size:10.5px;color:#8d8676;margin-top:6px">성 이름을 누르면 그 성을 위에서 바꿀 수 있다. 설정은 행동을 쓰지 않고 바로 저장된다.</div>';
    var rep = st.delegationReport;
    if (rep && rep.entries && rep.entries.length) {
      h += '<div class="secline2">지난달 위임 보고 — ' + rep.year + '년 ' + rep.month + '월</div><div class="dgr">';
      rep.entries.forEach(function (e) {
        h += '<div class="dgrrow"><span class="nm">' + esc(e.city) + '</span><span class="ac">' +
          esc(e.acts.map(function (a) { return a.d; }).join(' · ')) + '</span></div>';
      });
      (rep.cleared || []).forEach(function (x) {
        h += '<div class="dgrrow warn"><span class="nm">' + esc(x.city) + '</span><span class="ac">위임 해제 — ' +
          esc(x.target || '목표 성') + '을(를) 잃었다</span></div>';
      });
      h += '</div>';
    }
    openModal('📋 태수 위임 — ' + name, h, [{ label: '닫기' }]);
    var again = function () { showDelegation(dgEdit); };
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-dm]'), function (b) {
      b.onclick = function () {
        var m = b.getAttribute('data-dm');
        if (m === 'supply' && !SG3Engine.delegTargetOf(st, st.cities[dgEdit])) {
          dgPend = true;
          toast('아래에서 목표 성을 고르면 보조 위주로 맡긴다.');
          again();
          return;
        }
        var r = SG3Engine.setDelegation(st, dgEdit, m);
        toast(r.msg, r.ok ? null : 'warn');
        if (!r.ok) return;
        dgPend = false;
        lastRes = null;
        renderAll();
        saveGame(true);
        again();
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-dt]'), function (b) {
      b.onclick = function () {
        var r = SG3Engine.setDelegation(st, dgEdit, 'supply', b.getAttribute('data-dt'));
        toast(r.msg, r.ok ? null : 'warn');
        if (!r.ok) return;
        dgPend = false;
        lastRes = null;
        renderAll();
        saveGame(true);
        again();
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-dc]'), function (b) {
      b.onclick = function () {
        dgEdit = b.getAttribute('data-dc');
        dgPend = false;
        showDelegation(dgEdit);
      };
    });
  }

  function renderWidePanel() {    var c = st.cities[selCity];
    var owner = c.owner ? st.factions[c.owner] : null;
    var isOwn = c.owner === st.playerFaction;
    var fog = fogOf(selCity);
    var q = function (v) { return fogVal(v, fog); };
    /* 참모 = 군주를 뺀 아군 장수 중 지력 75 이상의 가장 지력 높은 사람 */
    var adv = isOwn ? advisorNow() : null;
    var advTxt = isOwn ? (adv ? adv.name : '없음 (지력 ' + SG3Engine.ADVISOR_INTEL + '↑)') : '—';
    var porName = (c.gov && SG3.OFF[c.gov]) ? c.gov : (owner ? owner.ruler : null);
    var mk = SG3Engine.pricesOf(c);

    var h = '';
    /* 상태창을 누르면 도시의 모든 수치를 크게 보여 주는 창이 열린다 */
    h += '<div class="wstat" data-act="cityDetail" title="도시 정보 크게 보기">' +
      '<span class="wflag" style="background:' + (owner ? owner.color : '#6a5a3a') + '"></span>' +
      '<div class="wpor">' + (porName ? por(porName, 'lg') : '') + '</div>' +
      '<div class="wrows">' +
      wrow('도시', selCity, '') +
      wrow('군주', owner ? owner.ruler : '—', 'k2') +
      wrow('태수', fog.hidden ? '???' : (c.gov || '—'), 'k3') +
      (isOwn
        ? '<div class="wrow k5 dgc" data-act="delegate" title="태수 위임 설정">' +
          '<span class="k">위임</span><span class="v">' + esc(SG3Engine.delegTag(st, c)) + '</span><span class="ic">📋</span></div>'
        : wrow('위임', '—', 'k5')) +
      (isOwn
        ? '<div class="wrow k4 adv" data-act="advice" title="참모 조언 — 상황을 살펴본다">' +
          '<span class="k">참모</span><span class="v">' + esc(advTxt) + '</span><span class="ic">💬</span></div>'
        : wrow('참모', fog.hidden ? '???' : advTxt, 'k4')) +
      '</div>' +
      '<span class="wtap">🔍</span>' +
      '<button class="wmenu" data-act="menu" title="메뉴">☰</button>' +
      '</div>';
    /* 89차 N5 — 844×390 가로에서 금·병력·민충이 두 줄(.wnums + .keystrip)로 겹쳐 보이고
       명령 버튼을 아래로 밀던 문제: 한 줄(.wnums 6칸: 인구·금·쌀·병력·훈련·민충)로 통합한다.
       (장수 수는 아래 장수 칩과 도시 정보 창에, 행동력은 바로 아래 행동 바에 보인다.) */
    h += '<div class="wnums" data-act="cityDetail" title="도시 정보 크게 보기">' +
      wnum('인구', q(fmtPop(SG3Engine.cityPop(c))), 'pop') +
      wnum('금', q(fmt(c.gold)), isOwn ? 'gold' : null) + wnum('쌀', q(fmt(c.food)), isOwn ? 'food' : null) +
      wnum('병력', q(fmt(c.troops)), isOwn ? 'troops' : null) + wnum('훈련', q(cityTrainTxt(selCity)), isOwn ? 'train' : null,
        fog.hidden ? '배정 병력+예비병력 가중평균' : '병력 가중평균(배정 병력+예비병력) · 예비 ' + fmt(SG3Engine.reserveOf(st, selCity)) + '명 · 예비 훈련도 ' + trDisp(c.train)) +
      wnum('민충', q(c.order), isOwn ? 'order' : null) + '</div>';
    if (isOwn) h += govWarnHtml(selCity);   /* 84차 — 불온한 기운 경고 */
    /* 52차 → 74차 — 이번 달 남은 행동 가능 장수 / 전체 현역 장수 : 굵은 배지 + 점(남은 비율, 최대 12개) */
    if (isOwn) {
      var cl = cmdLeftOf(), cmx = cmdMaxOf(), noActW = noPlayable();
      var shownW = noActW ? 0 : cl;
      h += '<div class="wcmdbar' + (noActW ? ' zero noact' : '') + '" title="' +
        (noActW ? '이번 달 행동 가능 장수 없음 (모든 장수 행동 완료) — [다음 달로 ▶]으로 달을 넘기세요'
                : '이번 달 남은 행동 가능 장수 ' + shownW + ' / 전체 ' + cmx + '명') + '">' +
        '<span class="lbl">⚡ 행동</span><b>' + shownW + '</b><i>/' + cmx + '</i>' +
        '<span class="dots">' + cmdDots(shownW, cmx) + '</span>' +
        (noActW
          ? '<span class="warn wfull">이번 달 행동 가능 장수 없음 — 모든 장수 행동 완료 · [다음 달로 ▶]으로 달 넘기기</span>'
          : '') + '</div>';
      /* 70차 — 이번 달 행동 가능 N/M명 (다른 성에 남은 장수도 함께) */
      h += actLineHtml(selCity, 'wactline');
    }
    var wndW = Math.max(0, Math.round(c.wounded || 0));
    if (!fog.hidden && wndW > 0) {
      var wndAmtW = (isOwn && SG3Engine.woundedHealAmount) ? SG3Engine.woundedHealAmount(st, c) : 0;
      h += '<div class="woundedbar">🩹 부상병 <b>' + fmt(wndW) + '</b>' +
        (isOwn ? ' — 매달 ' + fmt(wndAmtW) + '명씩 예비병력으로 회복 (원금 기준 약 ' +
          Math.round(SG3Engine.woundedHealRate(st, c) * 100) + '% · 최소 ' +
          fmt(SG3Engine.WOUNDED_HEAL_MIN) + '명)' : '') + '</div>';
    }

    if (isOwn) {
      if (!wcat) {
        h += '<div class="wcmdh"><span class="orn"></span><span class="t">명 령</span><span class="orn"></span></div>';
        h += '<div class="wgrid">';
        WCATS.forEach(function (w) {
          h += '<button class="wcat" data-cat="' + w.k + '">' + w.e + ' ' + w.n + '</button>';
        });
        h += '</div>';
        if (c.order <= 30) {
          h += '<div class="revwarn" style="margin:0 9px 8px">⚑ 민충 ' + c.order + ' — 민란 위험. 순찰·세율 인하로 민심을 달래라.</div>';
        }
      } else {
        var catLabel = catName(wcat);
        h += '<div class="wcmdh"><button class="back" data-act="back">← 명령</button>' +
          '<span class="orn"></span><span class="t">' + catLabel + '</span><span class="orn"></span></div>';
        h += '<div class="cmds wsub' + (wcat === 'dip' ? ' dipcmds' : '') + '">' + catCmds(wcat, c, mk) + '</div>';
        h += '<div class="wtip">' + catTip(wcat, c) + '</div>';
        if (wcat === 'plot') h += '<div style="padding:0 9px"><div class="schsec">☯ 모략 설명 — 누르기 전에 확인</div>' + schemeInfoHtml() + '</div>';
        if (c.recentDisaster > 0 && isArtDisaster(c.lastDisaster)) {
          h += '<div class="diswarn" style="margin:0 9px 8px">' + SG3Portrait.art(c.lastDisaster) +
            '<span>최근 ' + disName(c.lastDisaster) + ' 피해 — 치수·순찰로 회복하라.</span></div>';
        }
      }
      if (noPlayable()) {
        h += '<div class="cmdzero-note" style="margin:0 9px 8px">이번 달 행동 가능 장수 없음 — 모든 장수 행동 완료. 아래 [다음 달로 ▶]으로 달을 넘기세요.</div>';
      } else if (playableHere(selCity) <= 0) {
        h += '<div class="wtip" style="color:#d8a06a">이 성의 장수는 모두 행동을 마쳤다 — 다른 성에 ' + playableAll() + '명 남아 있다.</div>';
      }
    } else {
      h += '<div class="wtip">아직 우리 성이 아니다 (소유 ' + (owner ? owner.name : '무소속') +
        '). 출진으로 빼앗아야 명령을 내릴 수 있다.</div>';
      h += fogNote(fog);
    }

    if (lastRes && lastRes.city === selCity && isOwn) h += '<div style="padding:0 9px">' + resCard(lastRes) + '</div>';

    /* 이 성의 장수 */
    if (!fog.hidden) {
      h += '<div class="officers" style="padding:0 9px 8px">';
      SG3Engine.officersOf(st, selCity).forEach(function (o) {
        var ot = SG3Engine.troopsOf(st, o.name);
        h += '<button class="officer' + (o.acted ? ' acted' : '') + '" data-off="' + esc(o.name) + '">' +
          por(o.name, 'xs') + esc(o.name) +
          (isOwn ? '<span class="tp">' + (ot > 0 ? fmt(ot) : '미배치') + '</span>' : '') +
          loyaltyTag(o) + '</button>';
      });
      if (!SG3Engine.officersOf(st, selCity).length) h += '<div class="empty">이 성에 장수가 없다</div>';
      h += '</div>';
    } else {
      h += '<div class="empty fogbox" style="margin:0 9px 8px">🔍 장수·병력이 <b>???</b> — 모략 → 밀정으로 보내면 ' +
        SG3Engine.COSTS.SPY_MONTHS + '개월간 보인다.</div>';
    }

    $('p-body').innerHTML = h;
    Array.prototype.forEach.call($('p-body').querySelectorAll('.wcat'), function (b) {
      b.onclick = function () { wcat = b.getAttribute('data-cat'); renderPanel(); };
    });
    Array.prototype.forEach.call($('p-body').querySelectorAll('[data-act]'), function (b) {
      b.onclick = function (ev) {
        /* 상태창 안의 버튼(☰·💬)을 누를 때 바깥 상태창 클릭(도시 정보)까지 열리지 않게 막는다 */
        if (ev && ev.stopPropagation) ev.stopPropagation();
        wideAct(b.getAttribute('data-act'));
      };
    });
    Array.prototype.forEach.call($('p-body').querySelectorAll('[data-cdc]'), function (b) {
      b.onclick = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        cityCellAct(b.getAttribute('data-cdc'));
      };
    });
    Array.prototype.forEach.call($('p-body').querySelectorAll('.cmd[data-cmd]'), function (b) {
      b.onclick = function () { doCmd(b.getAttribute('data-cmd')); };
    });
    Array.prototype.forEach.call($('p-body').querySelectorAll('.officer'), function (b) {
      b.onclick = function () { showOfficer(b.getAttribute('data-off')); };
    });
    syncRotScroll();
  }
  /* 가로 패널 전용 동작 */
  function wideAct(act) {
    if (act === 'back') { wcat = null; renderPanel(); return; }
    if (act === 'menu') { showMenu(); return; }
    if (act === 'focus') { focusCurCity(); return; }
    if (act === 'log') { showLog(); return; }
    if (act === 'help') { showHelp(); return; }
    if (act === 'enemy') {
      listEnemyCities('적 성 정보', function (n) { selectCity(n); view.zoom = Math.max(view.zoom, 2.0); applyView(); });
      return;
    }
    doCmd(act);
  }
  /* 명령 결과 카드 — 삽화 + 지휘한 장수 얼굴 + 결과 */
  /* 큰 연출 창 — 삽화 + 한자 한 자 + 결과 한 줄. [계속]을 누르면 바로 닫힌다 */
  function flashEvent(title, artKey, big, line, sfxKind) {
    if (sfxKind) sfx(sfxKind);
    var h = '<div class="artbar flashart">' + SG3Portrait.art(artKey) + '</div>' +
      '<div class="flashbig">' + big + '</div>' +
      '<div class="flashline">' + esc(line) + '</div>';
    openModal(title, h, [{ label: '계속', cls: 'primary' }], true);
  }

  /* ============================================================
     71차 — 손맛 대개편 : 중앙 결과 팝업 · 변동 수치 반짝임 · 월 진행 리듬
     ============================================================ */
  var ACTIONPOP_MS = 3000;        /* 80차 — 중앙 결과 팝업이 머무는 시간 (3초 · [× 닫기]로 일찍 닫기) */
  var ACTIONPOP_OUT_MS = 280;     /* 부드럽게 사라지는 꼬리 */
  var MONTHBANNER_MS = 1450;      /* 달 넘김 배너가 머무는 시간 */
  var STATFLASH_MS = 1100;        /* 변동 수치 반짝임 길이 */
  var actionPopTimer = null, actionPopOutTimer = null, actionPopCur = null;
  var monthBannerTimer = null, monthBefore = null, monthFxLast = null;

  /* 명령 이름 — 결과 팝업 제목 (삽화 키와 1:1이 아닌 보수·참모 임명 등도 정확히) */
  var ACT_NAME = {
    devLand: '개간', devComm: '상업', devFlood: '치수', fortify: '보수', patrol: '순찰',
    recruit: '징병', train: '훈련', search: '수색', hire: '등용', reward: '포상',
    appoint: '태수 임명', appointAdvisor: '참모 임명', appointGeneral: '장군 임명', appointStrategist: '군사 임명', office: '관직 수여',
    ally: '동맹', break: '동맹 파기', declare: '선전포고', plot: '적중작적 · 이간', rumor: '위서의심 · 유언비어',
    ambush: '매복의 독 · 내응', instigate: '구호탄랑 · 이간전', move: '이동', transport: '수송', equip: '병과 편제', assign: '병력 배치',
    scout: '세작 파견 · 밀정', gift: '선물', aid: '원조 요청', joint: '공동 공격', tax: '세율',
    buyFood: '군량 매입', sellFood: '군량 매출', buyHorse: '군마 매입', buyCrossbow: '노궁 매입',
    buyHeavy: '강노 매입', trade: '상인', sortie: '출진'
  };
  function shortResMsg(msg) {
    var s = String(msg || '');
    if (s.length <= 86) return s;
    return s.slice(0, 85) + '…';
  }
  function dismissActionPop(instant) {
    var el = $('actionpop');
    if (actionPopTimer) { clearTimeout(actionPopTimer); actionPopTimer = null; }
    if (actionPopOutTimer) { clearTimeout(actionPopOutTimer); actionPopOutTimer = null; }
    if (!el || el.classList.contains('hidden')) { actionPopCur = null; return false; }
    el.classList.remove('out');
    if (instant) {
      el.classList.add('hidden'); el.classList.remove('show');
    } else {
      el.classList.add('out');
      actionPopOutTimer = setTimeout(function () {
        el.classList.add('hidden'); el.classList.remove('out', 'show');
        actionPopOutTimer = null;
      }, ACTIONPOP_OUT_MS);
    }
    actionPopCur = null;
    return true;
  }
  /* 명령 실행 직후 화면 중앙에 3초 떠오르는 결과 팝업 — 삽화·실행 장수 초상·성/명령명·핵심 수치 변화 · [× 닫기] */
  function showActionPop(r) {
    if (!r || !r.ok) return false;
    var el = $('actionpop');
    if (!el) return false;
    /* 자기만의 결과 창(trainRecruitWin)이 중앙에 크게 뜨는 징병·훈련은 겹치지 않게 건너뛴다 */
    if (r.action === 'recruit' || r.action === 'train') return false;
    if (actionPopTimer) { clearTimeout(actionPopTimer); actionPopTimer = null; }
    if (actionPopOutTimer) { clearTimeout(actionPopOutTimer); actionPopOutTimer = null; }
    var key = SG3Portrait.artOf(r.action || '');
    var cmd = ACT_NAME[r.action || ''] || ART_LABEL[key] || '명령';
    var chg = (r.chg || []).slice();
    /* 그 명령의 핵심 수치 — 순찰=민충, 포상=충성처럼 먼저 보여 줄 항목 */
    var MAIN_KEY = { devLand: '토지', devComm: '상업', devFlood: '치수', fortify: '방어', patrol: '민충',
      recruit: '병력', train: '훈련', reward: '충성', appoint: '충성', appointAdvisor: '충성', appointGeneral: '충성', appointStrategist: '충성', office: '충성' };
    var main = null;
    var mk = MAIN_KEY[r.action || ''];
    if (mk) { for (var mi = 0; mi < chg.length; mi++) { if (chg[mi].k === mk && chg[mi].d > 0) { main = chg[mi]; break; } } }
    if (!main) { for (var i = 0; i < chg.length; i++) { if (chg[i].d > 0) { main = chg[i]; break; } } }
    var rest = chg.filter(function (x) { return x !== main; });
    var off = (r.officer && SG3.OFF[r.officer]) ? r.officer : null;
    var city = lastRes ? lastRes.city : selCity;
    var h = '<div class="apcard" id="actionpop-card">' +
      '<div class="apart">' + SG3Portrait.art(key) + '</div>' +
      '<div class="apbody">' +
        '<div class="aphead"><span class="apcmd">' + esc(cmd) + '</span>' +
          '<span class="apcity">' + esc(city || '') + '</span>' +
          '<span class="apdate">' + esc(ymNow()) + '</span>' +
          (off ? '<span class="apwho">' + por(off, 'sm') + '<b>' + esc(off) + '</b></span>' : '') + '</div>' +
        (main
          ? '<div class="apmain"><span class="apk">' + esc(main.k) + '</span>' +
              '<span class="apd ' + (main.d > 0 ? 'up' : 'dn') + '">' + (main.d > 0 ? '+' : '') + fmt(main.d) + '</span>' +
              '<span class="appair">(현재 ' + fmt(main.a) + ')</span></div>'
          : '<div class="apmain plain"><span class="apd">' + esc(cmd) + '</span></div>') +
        (rest.length
          ? '<div class="apchips">' + rest.map(function (x) {
              return '<span class="apchip ' + (x.d > 0 ? 'up' : 'dn') + '">' + esc(x.k) + ' ' +
                (x.d > 0 ? '+' : '') + fmt(x.d) + '</span>';
            }).join('') + '</div>'
          : '') +
        '<div class="apnote">' + resMsgHtml(r, true) + '</div>' +
      '</div>' +
      '<button class="apclose" id="actionpop-close" type="button" aria-label="결과 팝업 닫기">× 닫기</button>' +
      '<span class="apbar"></span></div>';
    el.innerHTML = h;
    el.classList.remove('hidden', 'out');
    el.classList.add('show');
    modalSfx('open');                 /* 100차 — 결과 팝업이 뜰 때 창 열림 효과음 */
    el.onclick = function () { dismissActionPop(true); };
    var apClose = $('actionpop-close');
    if (apClose) apClose.onclick = function (ev) {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      dismissActionPop(true);
    };
    actionPopCur = { act: r.action || '', city: city || '', cmd: cmd, chg: chg, main: main, officer: off,
      ms: ACTIONPOP_MS, text: el.textContent };
    actionPopTimer = setTimeout(function () {
      actionPopTimer = null;
      el.classList.add('out');
      actionPopOutTimer = setTimeout(function () {
        actionPopOutTimer = null;
        el.classList.add('hidden'); el.classList.remove('out', 'show');
      }, ACTIONPOP_OUT_MS);
    }, ACTIONPOP_MS);
    return true;
  }
  /* 변동 수치 반짝임 — 방금 오르거나 내린 항목(성 정보·가로 상태창·상단바 금/쌀)에 .stat-flash */
  function flashStatEl(el, dn) {
    if (!el || !el.classList) return;
    el.classList.remove('stat-flash', 'up', 'dn');
    try { if (typeof el.offsetWidth === 'number') { var _w = el.offsetWidth; } } catch (e) { /* 무시 */ }
    el.classList.add('stat-flash');
    el.classList.add(dn ? 'dn' : 'up');
    try {
      setTimeout(function () { el.classList.remove('stat-flash', 'up', 'dn'); }, STATFLASH_MS);
    } catch (e) { /* 무시 */ }
  }
  function flashStatChg(chg) {
    if (!chg || !chg.length) return 0;
    var alias = { '병량': '쌀' };
    var n = 0;
    var list = Array.prototype.slice.call(document.querySelectorAll('#p-body .stat'))
      .concat(Array.prototype.slice.call(document.querySelectorAll('#p-body .wnum')));
    Array.prototype.forEach.call(list, function (el) {
      var k = el.getAttribute('data-k');
      if (!k) return;
      var hit = null;
      for (var i = 0; i < chg.length; i++) {
        var c = chg[i];
        if (c.k === k || alias[c.k] === k) { hit = c; break; }
      }
      if (!hit) return;
      flashStatEl(el, hit.d < 0);
      n++;
    });
    /* 상단바 — 우리 영토 전체 합계 금·쌀 */
    var hitG = null, hitF = null;
    chg.forEach(function (c) { if (c.k === '금') hitG = c; if (c.k === '병량') hitF = c; });
    if (hitG) { flashStatEl($('tb-gold'), hitG.d < 0); n++; }
    if (hitF) { flashStatEl($('tb-food'), hitF.d < 0); n++; }
    return n;
  }
  /* 달 넘김 피드백 — 상단 날짜/계절 배지 강조 + 짧은 전환 배너 + 월초 수입 효과음 */
  function factionGF() {
    var g = 0, f = 0;
    if (st) SG3Engine.citiesOf(st, st.playerFaction).forEach(function (c) { g += c.gold; f += c.food; });
    return { gold: Math.round(g), food: Math.round(f) };
  }
  function monthFeedback() {
    var before = monthBefore;
    monthBefore = null;
    if (!st) return;
    var after = factionGF();
    var dg = before ? after.gold - before.gold : 0;
    var df = before ? after.food - before.food : 0;
    /* 상단 날짜/계절 배지 강조 (세로 상단바 · 가로 두루마리) */
    var els = [$('tb-ym')];
    var ban = document.querySelector ? document.querySelector('#scrollban .bx') : null;
    if (ban) els.push(ban);
    els.forEach(function (el) {
      if (!el || !el.classList) return;
      el.classList.remove('month-flash');
      try { if (typeof el.offsetWidth === 'number') { var _w = el.offsetWidth; } } catch (e) { /* 무시 */ }
      el.classList.add('month-flash');
      try { setTimeout(function () { el.classList.remove('month-flash'); }, 1250); } catch (e) { /* 무시 */ }
    });
    /* 짧은 전환 배너 — 연월·계절·월초 수입 */
    var b = $('monthbanner');
    if (b) {
      var inc = '';
      if (dg > 0) inc += '<span class="mbi coin">💰 금 +' + fmt(dg) + '</span>';
      if (df > 0) inc += '<span class="mbi rice">🌾 쌀 +' + fmt(df) + '</span>';
      if (!inc) inc = '<span class="mbi none">월초 정산</span>';
      b.innerHTML = '<div class="mbcard"><span class="mbdate">' + st.year + '년 ' + st.month + '월</span>' +
        '<span class="mbseason">' + seasonOf(st.month) + '</span>' + inc + '</div>';
      b.classList.remove('hidden', 'out');
      b.classList.add('show');
      if (monthBannerTimer) { clearTimeout(monthBannerTimer); monthBannerTimer = null; }
      monthBannerTimer = setTimeout(function () {
        monthBannerTimer = null;
        b.classList.add('hidden'); b.classList.remove('show');
      }, MONTHBANNER_MS);
    }
    /* 월초 수입 효과음 — 쌀 수확 / 금 짤랑 / 변동 없으면 잔잔한 종 */
    if (df > 0) sfx('harvest');
    if (dg > 0) sfx('coin');
    if (!(dg > 0) && !(df > 0)) sfx('turn');
    monthFxLast = { year: st.year, month: st.month, gold: dg, food: df, season: seasonOf(st.month) };
  }

  /* 포로 한 줄 — 등용에 실패한 포로는 등용 버튼만 잠그고 석방/참수를 다시 고르게 한다 */
  function prisonerRow(p, opt) {
    var b = SG3.OFF[p] || {};
    var tre = SG3Engine.treasuresOf(st, p);
    var tried = !!(st.officers[p] && st.officers[p].hireTried);
    /* 84차 — 의리·원수: 등용 거부 대상 안내 */
    var ref = (SG3Engine.hireRefusalFor ? SG3Engine.hireRefusalFor(st, p, st.playerFaction) : null);
    var refNote = '';
    if (ref) refNote = '⚠ ' + esc(ref.why) + ((ref.line && String(ref.line).trim()) ? ' — “' + esc(ref.line) + '”' : '');
    var failMsg = tried ? ((st.officers[p] && st.officers[p].refusalMsg) ? st.officers[p].refusalMsg : '✖ 등용에 실패했다! 석방하거나 참수하라.') : '';
    var h = '<div class="row prow" style="width:100%;flex-wrap:wrap" data-prow="' + esc(p) + '">' + por(p, 'sm') +
      '<div class="grow"><div class="nm">' + esc(p) + treIcons(tre) + (ref ? ' <span class="tag hot">의리 거부</span>' : '') + '</div>' +
      '<div class="sub">무' + (b.force || 0) + ' 지' + (b.intel || 0) + ' 정' + (b.pol || 0) +
      (opt && opt.city ? ' · ' + esc(opt.city) : '') + (tre.length ? ' · 💎 ' + esc(tre.join('·')) : '') + '</div>' +
      (tre.length && opt && opt.note ? '<div class="sub treline">💎 ' + esc(tre.join('·')) + ' — 등용하면 유지, 처형·노획하면 우리 보물고로</div>' : '') +
      (refNote ? '<div class="sub pmsg" style="color:#ffc9a6">' + refNote + '</div>' : '') +
      '<div class="sub pmsg">' + esc(failMsg) + '</div></div>' +
      '<button class="btn mini" data-pr="hire" data-pname="' + esc(p) + '"' + (tried ? ' disabled' : '') + '>' + (tried ? '등용 실패' : '등용') + '</button>' +
      (tre.length ? '<button class="btn mini gold" data-pr="seize" data-pname="' + esc(p) + '">노획</button>' : '') +
      '<button class="btn mini" data-pr="release" data-pname="' + esc(p) + '">석방</button>' +
      '<button class="btn mini danger" data-pr="execute" data-pname="' + esc(p) + '">처형</button></div>';
    return h;
  }

  /* 포로 처리 결과 창 — 등용·석방·참수마다 그 상황의 삽화를 결과 모달에 띄운다 (50차) */
  var PRISONER_ART = { hire: '포로등용', release: '포로석방', execute: '포로참수' };
  var PRISONER_TITLE = { hire: '포로 등용', release: '포로 석방', execute: '포로 참수' };
  function prisonerOutcome(kind, p, msg, after) {
    var key = PRISONER_ART[kind];
    if (!key) return false;
    var h = '<div class="artbar flashart">' + SG3Portrait.art(key) + '</div>' +
      '<div class="row" style="align-items:center;gap:8px;justify-content:center;margin:2px 0 4px">' + por(p, 'md') +
      '<div class="nm" style="font-family:var(--f-title);color:#f0d48a">' + esc(p) + '</div></div>' +
      '<div class="flashline">' + esc(msg) + '</div>';
    var back = function () { if (after) after(); };
    openModal(PRISONER_TITLE[kind] || '포로 처리', h, [{
      label: '계속', cls: 'primary', close: false, onClick: function () { closeModal(); back(); }
    }], true, back);
    return true;
  }

  /* 포로 버튼 처리 — 등용 실패면 바로 석방하지 않고 그 자리에서 다시 고르게 한다 */
  function wirePrisonerRow(bt, after) {
    bt.onclick = function () {
      var kind = bt.getAttribute('data-pr');
      var p = bt.getAttribute('data-pname');
      var r = SG3Engine.handlePrisoner(st, p, kind);
      toast(r.msg, r.ok ? null : 'warn');
      if (!r.ok) return;
      renderAll();
      saveGame(true);
      /* 등용 실패는 삽화 없이 목록을 다시 그려 재선택을 보여 준다 */
      if (kind === 'hire' && r.failed) { if (after) after(); return; }
      if (PRISONER_ART[kind]) { prisonerOutcome(kind, p, r.msg, after); return; }
      if (after) after();          /* 노획 등 — 목록을 다시 그려 보여 준다 */
    };
  }

  /* ---------- 80차 — 전쟁 승리 후 포로 1명씩 순차 처분 창 ----------
     전투 결과 요약 창의 [확인] 뒤에 포로 한 명당 금테 모달 창이 차례로 뜬다.
     초상화 · 이름 · 원 소속 · 무력/지력/정치/매력/충성도 · 진행(포로 1 / N) · [등용][석방][처형].
     선택하면 처리 결과를 짧게 보여 주고 자동으로(약 1.1초) 다음 포로 창으로 넘어간다.
     마지막 포로까지 끝나면 원래 다음 큐(작위 승격·헌제 옹립·턴 넘김 등)로 이어진다. */
  var captiveQ = null;
  var captiveTimer = 0;
  var CAPTIVE_NEXT_MS = 1100;
  function clearCaptiveTimer() {
    if (captiveTimer) { try { clearTimeout(captiveTimer); } catch (e) { /* 무시 */ } captiveTimer = 0; }
  }
  function captiveQueueState() {
    if (!captiveQ) return null;
    return { idx: captiveQ.idx, total: captiveQ.list.length, name: captiveQ.list[captiveQ.idx] || null };
  }
  function prisonerOrigin(p) {
    var o = (st && st.officers) ? st.officers[p] : null;
    if (!o) return '';
    if (o.prisonOrigin) return o.prisonOrigin;
    if (o.faction && st.factions && st.factions[o.faction]) return st.factions[o.faction].name;
    return '';
  }
  function captiveQueueFrom(res, win) {
    if (!win || !res || !res.prisoners || !res.prisoners.length) return [];
    return res.prisoners.filter(function (p) { return st.officers && st.officers[p] && st.officers[p].status === 'prisoner'; });
  }
  function prisonerSummaryHtml(p, i, n) {
    var b = SG3.OFF[p] || {};
    var tre = SG3Engine.treasuresOf(st, p);
    var org = prisonerOrigin(p);
    return '<div class="capsum" data-capsum="' + esc(p) + '">' +
      '<span class="capno">' + (i + 1) + ' / ' + n + '</span>' + por(p, 'sm') +
      '<div class="grow"><div class="nm">' + esc(p) + treIcons(tre) + '</div>' +
      '<div class="sub">' + (org ? '원 소속 ' + esc(org) + '군' : '원 소속 알 수 없음') + ' · 무' + (b.force || 0) + ' 지' + (b.intel || 0) +
      ' 정' + (b.pol || 0) + ' 매' + (b.charm || 0) + '</div></div></div>';
  }
  function captiveStatsHtml(p) {
    var b = SG3.OFF[p] || {};
    var o = st.officers[p] || {};
    var loy = (typeof o.loyalty === 'number') ? Math.round(o.loyalty) : 0;
    return '<div class="capstats">' +
      '<div class="capst"><span>무력</span><b>' + (b.force || 0) + '</b></div>' +
      '<div class="capst"><span>지력</span><b>' + (b.intel || 0) + '</b></div>' +
      '<div class="capst"><span>정치</span><b>' + (b.pol || 0) + '</b></div>' +
      '<div class="capst"><span>매력</span><b>' + (b.charm || 0) + '</b></div>' +
      '<div class="capst loy"><span>충성도</span><b>' + loy + '</b></div>' +
      '</div>';
  }
  function captiveModalHtml(p, idx, total, note) {
    var b = SG3.OFF[p] || {}, o = st.officers[p] || {};
    var tre = SG3Engine.treasuresOf(st, p);
    var tried = !!o.hireTried;
    var org = prisonerOrigin(p);
    var tr = (SG3.TRAITS && b.trait && SG3.TRAITS[b.trait]) ? SG3.TRAITS[b.trait] : null;
    /* 84차 — 의리·원수 포로 등용 거부 안내 */
    var ref = (SG3Engine.hireRefusalFor ? SG3Engine.hireRefusalFor(st, p, st.playerFaction) : null);
    var defNote;
    if (tried) defNote = '✖ ' + (o.refusalMsg || '등용에 실패했다! 석방하거나 처형하라.');
    else if (ref) defNote = '⚠ ' + ref.why + ((ref.line && String(ref.line).trim()) ? ' — “' + ref.line + '”' : '') + ' (등용 불가) · 석방하거나 처형하라.';
    else defNote = '등용은 한 번뿐 — 거절하면 석방하거나 처형해야 한다.';
    return '<div class="capcard">' +
      '<div class="capbanner"><span class="capq">⛓ 포로 ' + (idx + 1) + ' / ' + total + '</span>' +
      '<span class="caporg">' + (org ? '원 소속 · ' + esc(org) + '군' : '원 소속 · 알 수 없음') + '</span></div>' +
      '<div class="capmain">' + por(p, 'lg') +
      '<div class="capinfo"><div class="capname">' + esc(p) + (ref ? ' <span class="tag hot">의리 거부</span>' : '') + '</div>' +
      '<div class="sub">' + (org ? esc(org) + '군 장수' : '장수') + (tr ? ' · ' + tr.icon + ' ' + esc(tr.name) : '') + '</div>' +
      (tre.length ? '<div class="sub capter">💎 ' + esc(tre.join('·')) + ' — 등용하면 유지, 처형하면 노획</div>' : '') +
      '</div></div>' +
      captiveStatsHtml(p) +
      '<div class="capnote' + (tried ? ' fail' : (ref ? ' warn' : '')) + '">' +
      esc(note || defNote) + '</div>' +
      '<div class="capacts">' +
      '<button class="btn capact hire" data-pr="hire" data-pname="' + esc(p) + '"' + (tried ? ' disabled' : '') + '>' + (tried ? '등용 실패' : '등용') + '</button>' +
      '<button class="btn capact" data-pr="release" data-pname="' + esc(p) + '">석방</button>' +
      '<button class="btn capact danger" data-pr="execute" data-pname="' + esc(p) + '">처형</button>' +
      '</div></div>';
  }
  function startCaptiveQueue(list, onDone) {
    clearCaptiveTimer();
    captiveQ = { list: (list || []).slice(), idx: 0, onDone: onDone || null };
    showCaptiveAt();
  }
  function captiveNext() {
    if (!captiveQ) return;
    clearCaptiveTimer();
    captiveQ.idx++;
    showCaptiveAt();
  }
  function showCaptiveAt(note) {
    var q = captiveQ;
    if (!q) return;
    while (q.idx < q.list.length) {
      var pn = q.list[q.idx], po = st.officers ? st.officers[pn] : null;
      if (po && po.status === 'prisoner') break;
      q.idx++;
    }
    if (q.idx >= q.list.length) {
      var done = q.onDone;
      captiveQ = null;
      clearCaptiveTimer();
      modalLocked = false;
      if (isModalOpen()) closeModal();   /* 마지막 포로 결과 창을 닫고 다음 큐로 */
      if (done) done();
      return;
    }
    var p = q.list[q.idx];
    var h = captiveModalHtml(p, q.idx, q.list.length, note);
    openModal('포로 처분 (' + (q.idx + 1) + ' / ' + q.list.length + ')', h, [], true);
    modalLocked = true;          // 반드시 등용·석방·처형 중 하나를 골라야 다음으로 간다 (X·배경 무시)
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-pr]'), function (bt) {
      bt.onclick = function () { chooseCaptive(bt.getAttribute('data-pr')); };
    });
  }
  function chooseCaptive(kind) {
    var q = captiveQ;
    if (!q) return;
    var p = q.list[q.idx], o = st.officers ? st.officers[p] : null;
    if (!o || o.status !== 'prisoner') { captiveNext(); return; }
    var r = SG3Engine.handlePrisoner(st, p, kind);
    toast(r.msg || '', r.ok ? null : 'warn');
    if (!r.ok) return;
    renderAll();
    saveGame(true);
    /* 등용 거절 — 같은 포로 창에서 등용만 잠그고 석방·처형을 다시 고르게 한다 */
    if (kind === 'hire' && r.failed) { showCaptiveAt(r.msg); return; }
    /* 처리 결과를 짧게 보여 주고 자동으로 다음 포로 창으로 넘어간다 */
    var key = PRISONER_ART[kind] || null;
    var last = q.idx + 1 >= q.list.length;
    var hh = (key ? '<div class="artbar flashart">' + SG3Portrait.art(key) + '</div>' : '') +
      '<div class="row" style="align-items:center;gap:8px;justify-content:center;margin:2px 0 4px">' + por(p, 'md') +
      '<div class="nm" style="font-family:var(--f-title);color:#f0d48a">' + esc(p) + '</div></div>' +
      '<div class="flashline">' + esc(r.msg || '') + '</div>' +
      '<div class="capauto">' + (last ? '잠시 뒤 결과를 마치고 다음으로 넘어갑니다…' : '잠시 뒤 다음 포로 처분으로 넘어갑니다…') + '</div>';
    openModal(PRISONER_TITLE[kind] || '포로 처리', hh, [{
      label: last ? '계속' : '다음 포로 ▸', cls: 'primary', close: false,
      onClick: function () { captiveNext(); }
    }], true);
    modalLocked = true;
    clearCaptiveTimer();
    try { captiveTimer = setTimeout(function () { captiveTimer = 0; captiveNext(); }, CAPTIVE_NEXT_MS); } catch (e) { captiveTimer = 0; }
  }

  /* ---------- 훈련 · 징병 결과 창 (52차) ----------
     명령을 실행하면 그 장면 삽화(art_drill / art_recruit)와 함께 **오른 수치를 전 → 후 로 크게** 띄운다.
     수치는 엔진이 `detail` 로 넘겨 준다(훈련=부대·예비 훈련도, 징병=모인 병력·병력·예비·훈련도·인구·민충).
     [계속]이나 바깥을 누르면 닫히고 지도로 돌아간다 — 자동 진행(테스트)을 막지 않는다. */
  function trPair(before, after, unit, maxv) {
    /* 89차 N9 — 화면 표시는 반올림한 정수로 */
    var bv0 = trDisp(before), bv1 = trDisp(after);
    if (typeof bv0 !== 'number' || typeof bv1 !== 'number') { bv0 = Number(bv0) || 0; bv1 = Number(bv1) || 0; }
    var up = bv1 - bv0;
    var top = Math.max(1, maxv || 0, bv0, bv1);
    var b0 = Math.max(0, Math.min(100, (bv0 / top) * 100));
    var b1 = Math.max(0, Math.min(100, (bv1 / top) * 100));
    return '<span class="trpair"><s>' + fmt(bv0) + '</s><i>→</i><b>' + fmt(bv1) + '</b>' +
      (unit ? '<u>' + unit + '</u>' : '') +
      '<em class="' + (up > 0 ? 'up' : (up < 0 ? 'dn' : 'eq')) + '">' +
      (up > 0 ? '+' : '') + fmt(up) + '</em></span>' +
      '<span class="trbar"><i style="width:' + b0.toFixed(1) + '%"></i>' +
      '<s style="left:' + b0.toFixed(1) + '%;width:' + Math.max(0, b1 - b0).toFixed(1) + '%"></s></span>';
  }
  function trRow(label, before, after, unit, maxv) {
    return '<div class="trrow"><span class="lbl">' + esc(label) + '</span>' + trPair(before, after, unit, maxv) + '</div>';
  }
  function trainRecruitWin(r) {
    var d = r && r.detail;
    if (!d || (d.kind !== 'train' && d.kind !== 'recruit')) return false;
    var isTrain = d.kind === 'train';
    var h = '<div class="artbar flashart">' + SG3Portrait.art(isTrain ? '훈련' : '징병') + '</div>';
    h += '<div class="trhd">' + (isTrain ? '조련 완료' : '징병 완료') + ' <span class="trdate">' + esc(ymNow()) + '</span></div>';
    h += '<div class="trgrid">';
    if (isTrain) {
      var crewN = (d.officers || []).length;
      if (crewN > 1) {
        var names = d.officers.map(function (o) { return o.name; });
        h += '<div class="trsub">' + esc(names[0]) + ' 외 ' + (crewN - 1) + '명 일괄 조련</div>';
      }
      /* 92차 — 예비병력이 0명이면 예비병력 훈련도 막대 대신 '예비병력 없음' 한 줄로 */
      if (d.noReserve) {
        h += '<div class="trrow sub notroop" data-noreserve="1"><span class="lbl">예비병력 없음</span><span class="trno">예비병력이 없어 예비병 훈련도는 오르지 않는다</span></div>';
      } else {
        h += trRow('예비병력 훈련도', d.train[0], d.train[1], '', 100);
      }
      (d.officers || []).forEach(function (o) {
        /* 92차 — 배정 병력이 0명인 장수는 부대 훈련도 막대 대신 한 줄 라벨로 (예비병력도 없으면 '훈련할 병력 없음') */
        var noTr = !!(o.noTroops || o.troops === 0);
        h += '<div class="trrow of">' + por(o.name, 'xs') +
          '<span class="lbl">' + esc(o.name) + (o.lead ? ' <i class="lead">주 담당</i>' : ' <i>보조</i>') + '</span></div>' +
          (noTr
            ? ((d.joint && (o.assist || d.support > 0))
              ? '<div class="trrow sub notroop" data-notroop="1" data-assist="1"><span class="lbl">합동 조련 보조</span><span class="trno">배정 병력 0명 · 병력 있는 부대 훈련 +' + (d.support || 1) + ' 지원</span></div>'
              : (d.noReserve
                ? '<div class="trrow sub notroop" data-notroop="1"><span class="lbl">훈련할 병력 없음</span><span class="trno">배정 병력 0명 · 예비병력도 없다</span></div>'
                : '<div class="trrow sub notroop" data-notroop="1"><span class="lbl">예비병 조련 참여</span><span class="trno">병력 0명 · 부대 훈련도 그대로</span></div>'))
            : '<div class="trrow sub"><span class="lbl">부대 훈련도</span>' + trPair(o.before, o.after, '', 100) + '</div>');
      });
    } else {
      h += '<div class="trbig">+' + fmt(d.added) + '<i>명</i></div>';
      h += '<div class="trsub">' + esc(d.officer || '') + ' — ' + esc(d.city || selCity) + '에서 모집</div>';
      h += trRow('병력', d.troops[0], d.troops[1], '명');
      h += trRow('예비병력', d.reserve[0], d.reserve[1], '명');
      h += trRow('훈련도', d.train[0], d.train[1], '', 100);
      h += trRow('민충', d.order[0], d.order[1], '', 100);
      h += trRow('인구', d.pop[0], d.pop[1], '명');
      if (d.gold && d.gold[0] !== d.gold[1]) h += trRow('금', d.gold[0], d.gold[1], '');
      if (d.food && d.food[0] !== d.food[1]) h += trRow('군량', d.food[0], d.food[1], '석');
    }
    h += '</div>';
    var left = st ? playableAll() : 0;
    var maxN = st ? SG3Engine.commandPoints(st) : 0;
    h += '<div class="trnote">' + '명령 1 소모 · ' + (isTrain ? '금·군량 없음' : '금 ' + fmt(SG3Engine.playerCost(st, SG3Engine.COSTS.GOLD_RECRUIT)) + ' · 군량 ' + fmt(SG3Engine.playerFoodCost(st, SG3Engine.COSTS.FOOD_RECRUIT))) +
      ' · <b>남은 행동 ' + left + '/' + maxN + '</b></div>';
    openModal(isTrain ? '훈련 결과' : '징병 결과', h, [{ label: '계속', cls: 'primary' }], true);
    return true;
  }

  /* 87차 — 결과·사건 카드에 현재 연월을 일관되게 붙인다 */
  function ymNow() { return st ? (st.year + '년 ' + st.month + '월') : ''; }
  function resCard(r) {
    var key = SG3Portrait.artOf(r.act);
    return '<div class="rescard" id="rescard">' +
      '<div class="resart">' + SG3Portrait.art(key) + '</div>' +
      (r.officer && SG3.OFF[r.officer] ? '<div class="respor">' + por(r.officer, 'md') + '</div>' : '') +
      '<div class="restxt"><div class="hd">' + (ART_LABEL[key] || '명령 결과') + ' · 결과' +
      ' <span class="resdate">' + esc(ymNow()) + '</span></div>' + resMsgHtml(r) + '</div>' +
      '</div>';
  }
  /* ---------- 71차 — 결과 문구를 읽기 좋게 구조화 (engine r.msg 문자열은 그대로 두고 UI 에서만 줄/칩으로) ----------
     · 훈련: detail 을 써서 제목 줄(복양 훈련 · 4명 일괄) + 장수별 칩(악진 훈련도 +4 · 현재 56) + 예비병력 칩
     · '52→54' 같은 이전→이후 표기는 UI 에서 '+2 (현재 54)' 로 바꿔 증가량을 먼저 보여 준다
     · 그 외: "성 명령 — 본문 · 세부 · 세부" → 제목 줄 + ' · '/', ' 마다 한 줄씩 */
  function resTidyText(s) {
    return String(s || '').replace(/([\d,]+)\s*(?:→|->)\s*([\d,]+)/g, function (m, a, b) {
      var x = parseInt(a.replace(/,/g, ''), 10), y = parseInt(b.replace(/,/g, ''), 10);
      if (isNaN(x) || isNaN(y)) return m;
      var d = y - x;
      return (d > 0 ? '+' : '') + d + ' (현재 ' + b + ')';
    });
  }
  function resMsgParts(msg) {
    var s = resTidyText(msg);
    var dash = s.indexOf(' — ');
    var head = dash > 0 ? s.slice(0, dash) : '';
    var body = dash > 0 ? s.slice(dash + 3) : s;
    var out = [];
    body.split(' · ').forEach(function (seg) {
      seg = seg.trim();
      if (!seg) return;
      if (seg.length > 34 && seg.indexOf(', ') >= 0) {
        seg.split(', ').forEach(function (p) { p = p.trim(); if (p) out.push(p); });
      } else out.push(seg);
    });
    return { head: head, segs: out };
  }
  function trainResHtml(r) {
    var d = r && r.detail;
    if (!d || d.kind !== 'train') return '';
    var offs = d.officers || [];
    var h = '<div class="rs-head">' + esc((d.city || '') + ' 훈련') +
      (offs.length > 1 ? ' · ' + offs.length + '명 일괄' : '') + '</div><div class="rs-grid">';
    offs.forEach(function (o) {
      /* 92차 — 병력 0명 장수는 예비병 조련 참여(예비병력도 없으면 훈련할 병력 없음) · 94차 합동 조련 보조 */
      if (o.noTroops || o.troops === 0) {
        h += '<span class="rs-chip notroop" data-notroop="1"' + (d.joint ? ' data-assist="1"' : '') + '><b>' + esc(o.name) + '</b> ' +
          (d.joint ? '합동 조련 보조' : (d.noReserve ? '훈련할 병력 없음' : '예비병 조련 참여')) + '</span>';
        return;
      }
      h += '<span class="rs-chip' + (o.lead ? ' lead' : '') + '"><b>' + esc(o.name) + '</b> 훈련도 <em>+' + Math.round(o.gain) +
        '</em> · 현재 ' + Math.round(o.after) + '</span>';
    });
    if (d.joint && d.support > 0) h += '<span class="rs-chip res" data-assist="1"><b>합동 조련 보조</b> 부대 훈련 +' + d.support + ' 지원</span>';
    if (d.noReserve) h += '<span class="rs-chip notroop" data-noreserve="1"><b>예비병력</b> 없음</span>';
    if (d.train && d.train[0] !== d.train[1]) {
      var dg = Math.round(d.train[1]) - Math.round(d.train[0]);
      h += '<span class="rs-chip res"><b>예비병력</b> <em>' + (dg > 0 ? '+' : '') + dg + '</em> · 현재 ' + Math.round(d.train[1]) + '</span>';
    }
    h += '</div>';
    return h;
  }
  function resMsgHtml(r, compact) {
    if (!r) return '';
    if (r.detail && r.detail.kind === 'train') return trainResHtml(r);
    var parts = resMsgParts(r.msg);
    var h = '';
    if (parts.head && !compact) h += '<div class="rs-head">' + esc(parts.head) + '</div>';
    if (parts.segs.length) {
      h += '<div class="rs-segs">' + parts.segs.map(function (s) {
        return '<div class="rs-seg">' + esc(s) + '</div>';
      }).join('') + '</div>';
    }
    return h;
  }
  /* 57차 — 명령 실행 중 장수 목록에서는 6대 능력치 전체(statNums)·성 상태(cityLine)를 걷어냈다.
     능력치는 그 명령에 쓰는 것만 배지로, 나머지는 병력·훈련도 같은 상태값만(stateLine).
     6대 능력치 전체는 장수 목록 표(.otbl)·장수 상세(.stbars)·갤러리에서 본다. */
  /* ---------- 명령별 핵심 능력치 (51차 → 57차 정리) ----------
     장수를 고를 때 그 명령이 engine.js 에서 **실제로 쓰는 능력치만** 이름 옆에 붙이고,
     무관한 능력치는 감춘다(전체 6대 능력치는 장수 목록·장수 상세에서 본다).
       내정  개간·보수 = 정치+육지 / 상업·치수 = 정치+지력 / 순찰 = 매력+정치
       군사  징병 = 정치×2+매력 / 훈련 = 무력+육지 / 출진 = 무력+지력(×0.5)
       인사  수색 = 지력 / 등용 사자 = 매력+정치 / 포상 사자 = 매력 / 태수 임명 = 정치
       모략  이간·유언비어·밀정 = 지력 / 이간전 = 지력+매력
       외교  동맹·선물·공동공격 = 매력 / 금·군량 요청 = 매력+정치
       이동·수송·편제·병력 배치 = 능력치 무관 (병력·훈련도만 본다) */
  var KEYSTATS = {
    devLand: ['pol', 'land'], fortify: ['pol', 'land'],
    devComm: ['pol', 'intel'], devFlood: ['pol', 'intel'],
    patrol: ['charm', 'pol'],
    recruit: ['pol', 'charm'], train: ['force', 'land'], sortie: ['force', 'intel'],
    search: ['intel'], hire: ['charm', 'pol'], reward: ['charm'],
    appoint: ['pol'], appointTgt: ['pol'],
    /* 63차 — 참모 임명 — 자격도 효과도 지력 하나 */
    appointAdvisor: ['intel'], advTgt: ['intel'],
    appointGeneral: [], appointStrategist: [],
    plot: ['intel'], plotTgt: ['intel'], rumor: ['intel'], scout: ['intel'],
    instigate: ['intel', 'charm'], ambush: ['intel', 'charm'],
    ally: ['charm'], gift: ['charm'], joint: ['charm'], aid: ['charm', 'pol'],
    dip_ally: ['charm'], dip_gift: ['charm'], dip_joint: ['charm'], dip_aid: ['charm', 'pol'],
    hireTgt: ['intel'], rewardTgt: [],
    /* 능력치가 관여하지 않는 명령 — 배지를 붙이지 않는다 */
    move: [], transport: [], equip: [], assign: [],
    break: [], declare: [], dip_break: [], dip_declare: [], tax: []
  };
  var KEYSTAT_NAME = {
    force: '무력', intel: '지력', pol: '정치', charm: '매력', land: '육지', water: '수지'
  };
  /* 같은 능력치라도 수식에서 차지하는 몫이 다르다 — 목록 정렬은 그 몫으로 (징병 정치 2 : 매력 1 …) */
  var KEYSTAT_W = {
    recruit: { pol: 2, charm: 1 }, sortie: { force: 2, intel: 1 }, instigate: { intel: 2, charm: 1 },
    ambush: { intel: 2, charm: 1 }
  };
  function keyStatVal(k, o) { return (o && o[k]) ? o[k] : 0; }
  /* 이름 옆에 붙는 능력치 배지 — 키 목록이 없으면 빈 문자열 */
  function statTagsFor(keys, o) {
    if (!keys || !keys.length || !o) return '';
    return '<span class="keystats">' + keys.map(function (k) {
      var v = keyStatVal(k, o);
      var hot = v >= 85 ? ' hi' : (v < 50 ? ' low' : '');
      return '<span class="kst' + hot + '"><i>' + KEYSTAT_NAME[k] + '</i><b>' + v + '</b></span>';
    }).join('') + '</span>';
  }
  function keyStatTags(act, o) { return statTagsFor(KEYSTATS[act], o); }
  /* 그 명령에 쓸 능력치가 높은 장수부터 — 수식의 몫(KEYSTAT_W)까지 반영해 더한 값으로 줄 세운다 */
  function keyStatScore(act, o) {
    var keys = KEYSTATS[act];
    if (!keys || !o) return 0;
    var w = KEYSTAT_W[act] || {};
    var s = 0;
    keys.forEach(function (k) { s += (w[k] || 1) * keyStatVal(k, o); });
    return s;
  }
  function sortByKeyStat(act, list) {
    var keys = KEYSTATS[act];
    if (!keys || !keys.length) return list;
    return list.slice().sort(function (a, b) {
      var d = keyStatScore(act, b) - keyStatScore(act, a);
      if (d) return d;
      var t = troopOf(b) - troopOf(a);      /* 59차 — 같은 점수면 병력이 많은 장수가 앞 */
      if (t) return t;
      return String(a.name) < String(b.name) ? -1 : (String(a.name) > String(b.name) ? 1 : 0);
    });
  }

  /* ---------- 59차 — 장수 선택 창의 정렬 체크 ----------
     기본 '능력치순' = 그 명령의 핵심 능력치가 높은 장수부터 (같으면 병력 많은 순).
     '병력 보유 우선'을 켜면 **병력을 맡은 장수를 맨 위로 모으고**, 그 안에서 다시
     핵심 능력치(같으면 병력) 내림차순으로 줄 세운다. 체크 상태는 판이 이어지는 동안 기억한다. */
  function troopOf(o) { return o ? SG3Engine.troopsOf(st, o.name) : 0; }
  function nameCmp(a, b) {
    var an = String(a.name), bn = String(b.name);
    return an < bn ? -1 : (an > bn ? 1 : 0);
  }
  function troopFirst(act, list) {
    return list.slice().sort(function (a, b) {
      var ta = troopOf(a) > 0 ? 1 : 0, tb = troopOf(b) > 0 ? 1 : 0;
      if (ta !== tb) return tb - ta;                     /* 병력을 맡은 장수가 먼저 */
      var d = keyStatScore(act, b) - keyStatScore(act, a);
      if (d) return d;
      var t = troopOf(b) - troopOf(a);
      if (t) return t;
      return nameCmp(a, b);
    });
  }
  /* 목록 위의 정렬 체크 줄 — 두 상태를 ☑/☐ 로 함께 보여 주고, 오른쪽에 병력 보유 인원 */
  function sortBarHtml(act, list) {
    var all = list || [], troops = 0;
    all.forEach(function (o) { if (troopOf(o) > 0) troops++; });
    var statOn = pickSort !== 'troops';
    return '<div class="sortbar" data-sortbar="' + esc(act || '') + '">' +
      '<button class="sortchk' + (statOn ? ' on' : '') + '" data-sortset="stat">' +
        '<span class="cb">' + (statOn ? '☑' : '☐') + '</span>능력치순</button>' +
      '<button class="sortchk' + (statOn ? '' : ' on') + '" data-sortset="troops">' +
        '<span class="cb">' + (statOn ? '☐' : '☑') + '</span>병력 보유 우선</button>' +
      '<span class="sortinfo">병력 ' + troops + '/' + all.length + '명</span></div>';
  }
  /* 체크를 누르면 목록을 그 자리에서 다시 그린다 (고른 체크 상태는 draw 안의 sel 이 들고 있다) */
  function wireSortBar(redraw) {
    var host = $('m-body');
    if (!host) return;
    Array.prototype.forEach.call(host.querySelectorAll('[data-sortset]'), function (b) {
      b.onclick = function () {
        var v = b.getAttribute('data-sortset');
        if (v === pickSort) return;
        pickSort = v;
        sfx('step');
        if (typeof redraw === 'function') redraw();
      };
    });
  }
  /* 명령에 꼭 필요한 상태값만 — 병력·훈련도·병과·충성·재야 (능력치가 아니다) */
  var TROOP_ACTS = ['sortie', 'equip', 'ambush'];
  var TRAIN_ACTS = ['train', 'sortie'];
  var LOYAL_ACTS = ['plotTgt', 'hireTgt', 'appointTgt', 'rewardTgt'];
  function stateLine(act, o) {
    if (!o) return '';
    var parts = [];
    if (TROOP_ACTS.indexOf(act) >= 0) {
      var t = SG3Engine.troopsOf(st, o.name);
      parts.push(t > 0 ? '<span class="tpok">병력 ' + fmt(t) + '</span>' : '<span class="tpno">병력 없음</span>');
    }
    /* 94차 — 배정 병력이 없는 장수의 훈련도는 보여 주지 않는다 (병력이 없으면 부대 훈련도가 없는 것이 맞다) */
    if (TRAIN_ACTS.indexOf(act) >= 0 && SG3Engine.troopsOf(st, o.name) > 0) parts.push('훈련도 ' + trDisp(SG3Engine.trainOf(st, o.name)));
    if (act === 'equip') parts.push(o.weapon || '보병');
    if (LOYAL_ACTS.indexOf(act) >= 0) parts.push(isRuler(o) ? '군주' : '충성 ' + o.loyalty);
    if (o.status === 'free') parts.push('재야의 인재');
    if (!parts.length) return '';
    return '<div class="stateline">' + parts.join(' · ') + '</div>';
  }
  /* 59차 — 병력 보유 우선으로 줄 세울 때는, 그 명령이 병력을 보여 주지 않는 창
     (징병·개간·모략·사신 …)에서도 어느 장수가 병력을 맡았는지 보이게 이름 옆에 작은 칩을 붙인다. */
  function troopChip(act, o) {
    if (pickSort !== 'troops' || !o) return '';
    if (TROOP_ACTS.indexOf(act) >= 0) return '';     /* 이미 상태값 줄에 병력이 있다 */
    var t = troopOf(o);
    return '<span class="tpchip' + (t > 0 ? ' on' : '') + '">' +
      (t > 0 ? '병력 ' + fmt(t) : '병력 없음') + '</span>';
  }
  /* ---------- 보물 표시 ---------- */
  function treDef(id) { return SG3.treasure(id) || null; }
  function treBadge(id) {
    var t = treDef(id);
    if (!t) return '';
    var cls = t.kind === '명마' ? 'horse' : (t.kind === '병서' ? 'book' : (t.kind === '보물' ? 'seal' : 'weap'));
    return '<span class="treb ' + cls + '">' + t.icon + ' ' + esc(id) + '</span>';
  }
  function treBadges(ids) {
    if (!ids || !ids.length) return '';
    return '<span class="trebs">' + ids.map(treBadge).join('') + '</span>';
  }
  /* 좁은 목록용 — 아이콘만 */
  function treIcons(ids) {
    if (!ids || !ids.length) return '';
    return '<span class="treico" title="' + esc(ids.join(' · ')) + '">' + ids.map(function (id) {
      var t = treDef(id);
      return t ? t.icon : '';
    }).join('') + '</span>';
  }
  function inputVal(id, dflt) {
    var el = $(id);
    if (!el) return dflt || 0;
    var v = (el.value !== undefined && el.value !== null && String(el.value) !== '') ? el.value : el.getAttribute('value');
    var n = parseInt(v, 10);
    if (isNaN(n)) return dflt || 0;
    return n;
  }
  function tabBtn(id, label, ico) {
    return '<button data-tab="' + id + '" class="' + (tab === id ? 'on' : '') + '">' + (ico ? '<i class="te" aria-hidden="true">' + ico + '</i>' : '') + label + '</button>';
  }
  function cmd(id, label, cost) {
    return '<button class="cmd" data-cmd="' + id + '">' + label + '<span class="c">' + cost + '</span></button>';
  }

  /* ---------- 열전 요약 (장수 상세 하단) ----------
     이름난 인물은 한 줄 기록을 지니고, 나머지는 출생·특기·능력치로 정한다. */
  var BIO = {
    '유비': '탁군 탁현에서 꿏을 엮어 살았으나 한실의 후예를 자처하며 인의로 인심을 모았다. 관우·장비와 도원에서 의를 맺고 제갈량을 세 번 찾아가 맞이하였다.',
    '관우': '청룡도와 붉은 얼굴의 미염공. 만인을 당할 무용으로 이름 높고 의를 중히 여겨 끝까지 형을 따랐다.',
    '장비': '창을 든 만인의 적. 목이 우레 같아 적장이 물러섰으나 술기운에 형벌을 함부로 했다.',
    '조조': '허를 받들어 천하를 호령한 난세의 영웅. 법을 엄히 하고 인재를 아꼈으며 시를 짓기를 즐겼다.',
    '여포': '적토마를 타고 방천화극을 휘두르는 천하제일의 무장. 그러나 마음에 정한 바가 없어 오래가지 못했다.',
    '제갈량': '융중의 초가에 숨어 있다가 삼고초려로 세상에 나왔다. 팔진도를 꾸며 천하 삼분의 계책을 세웠다.',
    '조운': '장판전에서 어린 주인을 품고 홀로 적진을 뚫은 상산의 용장이다.',
    '마초': '서량의 금마초. 창을 잘 다루며 무인과 겨뤄도 물러서지 않았다.',
    '황충': '백발의 노장이나 활을 당기면 백보를 뀌뚫었다.',
    '손권': '강동의 호걸. 아버지와 형의 업을 이어 받아 오를 다스렸다.',
    '주유': '강동의 미주랑. 적벽에서 화공을 꾸며 조조의 대군을 물리쳤다.',
    '사마의': '인내와 처세에 능한 모사. 오래 지키며 때를 기다려 결국 천하를 사씨의 것으로 만들었다.',
    '곽가': '젊어 죽었으나 조조의 책사 중 첫손에 꾸히는 사람이다.',
    '하후돈': '안대를 두르고도 적진을 들이받는 맹장. 조조의 쿨다리로서 성품이 검소했다.',
    '장료': '합비에서 손권의 대군을 무찔러 강동의 아이들이 이름만 들어도 울음을 그쳤다.',
    '감녕': '비단으로 머리를 묶고 방울을 달고 다니는 해적 출신의 맹장이다.',
    '태사자': '손책과 겨루다 의가 통하여 따르게 된 오의 명장이다.',
    '육손': '이릉에서 연영을 불살라 유비의 대군을 꾸었다. 겉으로는 유하여 보이나 속이 깊다.',
    '초선': '왕운의 연환계로 동탁과 여포 사이를 갈라놓은 미인이다.',
    '원소': '사세삼공의 가문에서 나와 반동탁 연합의 땀에 섰으나 결단이 더뎠다.',
    '동탁': '서량의 군벌로 낙양을 불살라 아우성을 지었다. 최후에는 여포의 수에 넘어갔다.',
    '순욱': '왕좌지재라 일컬어지며 조조가 허를 들고 천자를 받드는 계책을 올렸다.'
  };
  function bioOf(name, o) {
    if (BIO[name]) return BIO[name];
    var base = SG3.OFF[name] || {};
    var tr = SG3.TRAITS[o.trait] || {};
    var pairs = [['무력', o.force], ['지력', o.intel], ['정치', o.pol], ['매력', o.charm], ['육지', o.land], ['수지', o.water]];
    pairs.sort(function (a, b) { return b[1] - a[1]; });
    var where = o.faction ? (st.factions[o.faction] ? st.factions[o.faction].name + '군' : '한 세력') : '재야';
    var role = isRuler(o) ? '군주로서' : (o.city === selCity ? '이 성에서' : (o.city || '') + '에서');
    var s = (base.birth && !ignoreAgeAt(st) ? base.birth + '년생. ' : '') +
      (tr.name ? tr.name + '의 재능을 지녔고 ' : '') +
      pairs[0][0] + ' ' + pairs[0][1] + '·' + pairs[1][0] + ' ' + pairs[1][1] + '이 뛰어나다. ' +
      where + '에 몸담아 ' + role + ' 명을 받든다.' +
      ((o.treasures && o.treasures.length) ? ' 보물 ' + o.treasures.join(', ') + '을(를) 지녔다.' : '');
    return s;
  }
  function statBar(k, v, bonus) {
    var pc = Math.max(0, Math.min(100, v));
    return '<div class="stbar"><span class="k">' + k + '</span>' +
      '<span class="track"><i style="width:' + pc + '%"></i></span>' +
      '<b>' + v + (bonus ? '<em>+' + bonus + '</em>' : '') + '</b></div>';
  }

  function showOfficer(name) {
    var o = SG3Engine.officerObj(st, name);
    if (!o) return;
    var base = SG3.OFF[name];
    var tr = SG3.TRAITS[o.trait] || { name: o.trait, desc: '' };
    /* 직위 — 군주 / 태수 / 군사 / 장군 / 참모 (+ 68차 조정 관직) — 72차 확장 */
    var off68 = SG3Engine.officeOf(st, name);
    var pLabels = SG3Engine.postLabels(st, name);
    var post = pLabels.join(' · ');
    if (off68) post += ' · ' + off68.n + '(관직)';
    var h = '<div class="ohead">' + por(name, 'lg') +
      '<div class="grow"><div class="nm" style="font-size:20px">' + esc(name) + '</div>' +
      '<div class="osub">' + (o.faction ? st.factions[o.faction].name + '군' : (o.status === 'free' ? '재야' : o.status)) +
      ' · ' + esc(o.city || '-') + ' · ' + esc(post) + '</div>' +
      '<div class="osub">' + (ignoreAgeAt(st) ? '시대 초월' : esc(base.birth || '-') + '년생 · ' + ageLabel(st, o)) + ' · 충성 ' + (isRuler(o) ? '군주' : o.loyalty) + '</div>' +
      '<div class="otrait">' + tr.icon + ' ' + esc(tr.name) + '</div></div></div>';
    /* 6대 능력치 막대 — 보물 보정분은 숫자 옆에 (+N)으로 */
    var tb = o.tb || {};
    h += '<div class="stbars">' +
      statBar('무력', o.force, tb.force) + statBar('지력', o.intel, tb.intel) +
      statBar('정치', o.pol, tb.pol) + statBar('매력', o.charm, tb.charm) +
      statBar('육지', o.land, tb.land) + statBar('수지', o.water, tb.water) + '</div>';
    h += '<div class="osdesc">' + esc(tr.desc) + '</div>';
    var oc = st.cities[o.city] || {};
    var wt = o.weapon || '보병';
    var myT = SG3Engine.troopsOf(st, name);
    h += '<div class="stats">' + stat('편성 병과', wt) + stat('맡은 병력', fmt(myT)) +
      stat('병력 상한', fmt(SG3Engine.officerCap(st, name))) +
      stat('직위', pLabels.join(' · ')) +
      stat('관직', off68 ? off68.n + '(관직)' : '—') +
      stat('성 예비', o.faction === st.playerFaction && st.cities[o.city] ? fmt(SG3Engine.reserveOf(st, o.city)) : '-') +
      stat('훈련', myT > 0 ? (o.train === undefined ? '-' : trDisp(o.train)) : '—') +
      stat('예비 훈련', oc.train === undefined ? '-' : trDisp(oc.train)) + '</div>';
    var pCap = SG3Engine.postCap(st, name);
    var capNote = '🏷 병력 상한 ' + fmt(SG3Engine.officerCap(st, name)) + ' = 직위 ' + pLabels.join('·') + ' ' + fmt(pCap) +
      (off68 && off68.maxTroops ? ' + 조정 관직 ' + esc(off68.n) + ' ' + fmt(off68.maxTroops) : '');
    h += '<div class="sub" style="font-size:10.5px;color:#9fd0b4;margin-top:3px">' + capNote + '</div>';
    if (off68) {
      h += '<div class="sub" style="font-size:10.5px;color:#9fd0b4;margin-top:3px">🎖 조정 관직 — ' + esc(off68.n) + ' (' + esc(off68.han) + ') — 직위 상한에 병력 +' +
        fmt(off68.maxTroops) + ' · ' + esc(off68.desc) + '</div>';
    }
    h += '<div class="sub" style="font-size:11px;color:#9a917d;margin-top:4px">' +
      (wt === '보병' ? '무기 없이 싸우는 기본 부대. 성벽을 기어오를 수 있다.' : '병사 100명당 ' + SG3.WEAPONS[wt].label + ' 1점을 쓰는 부대.') + '</div>';
    h += '<div class="secline2">열전</div><div class="obiotext">' + esc(bioOf(name, o)) + '</div>';
    /* 68차 — 인연 · 원수 */
    var bd68 = SG3Engine.bondsOf(name);
    var rv68 = SG3Engine.rivalsOf(name);
    h += '<div class="secline2">인연 · 원수</div>';
    if (!bd68.length && !rv68.length) {
      h += '<div class="sub">특별한 인연이나 원한은 없다.</div>';
    } else {
      h += '<div class="bondlist">';
      bd68.forEach(function (g) {
        h += '<div class="bondrow"><span class="bk">' + esc(g.kind) + '</span><b>' + esc(g.n) + '</b> ' +
          '<span class="sub">' + esc(g.members.join('·')) + '</span>' +
          '<div class="sub">인접 시 공격 +' + Math.round(g.atk * 100) + '% · 방어 +' + Math.round(g.def * 100) + '% · 사기 +' + g.morale +
          ' — “' + esc(g.line) + '”</div></div>';
      });
      rv68.forEach(function (r) {
        h += '<div class="rivalrow"><span class="rk">원수</span><b>' + esc(r.name) + '</b>' +
          '<div class="sub">' + esc(r.line) + '</div></div>';
      });
      h += '</div>';
    }
    var tre = o.treasures || [];
    var canManage = o.faction === st.playerFaction && o.city === selCity && !isRuler(o);
    h += '<div class="secline2">보유 보물 ' + tre.length + '</div>';
    if (!tre.length) {
      h += '<div class="sub">지닌 보물이 없다.' + (canManage ? ' 포상 창에서 보물고의 보물을 내려줄 수 있다.' : '') + '</div>';
    } else {
      h += '<div class="trel">';
      tre.forEach(function (id) {
        var t = treDef(id);
        h += '<div class="trerow"><span class="ti">' + t.icon + '</span><div class="grow"><div class="nm">' + esc(id) +
          ' <span class="tag">' + esc(t.kind) + '</span></div><div class="sub">' + esc(t.effects) + '</div></div>' +
          (canManage ? '<button class="btn mini" data-take="' + esc(id) + '">회수</button>' : '') + '</div>';
      });
      h += '</div>';
    }
    var vault = (o.faction === st.playerFaction) ? SG3Engine.vaultOf(st) : [];
    if (canManage && vault.length) {
      h += '<div class="secline2">보물고에서 수여 — 무료 · 충성 +' + SG3Engine.GIFT_LOYAL_MIN + '~' + SG3Engine.GIFT_LOYAL_MAX + '</div><div class="trepick">';
      vault.forEach(function (id) {
        var t = treDef(id);
        h += '<button class="trebtn" data-give="' + esc(id) + '">' + t.icon + ' ' + esc(id) + '<i>' + esc(t.effects) + '</i></button>';
      });
      h += '</div>';
    }
    if (o.faction === st.playerFaction && o.city === selCity && o.name !== st.factions[st.playerFaction].ruler) {
      h += '<div class="cmds" style="margin-top:10px">' +
        '<button class="cmd" id="mo-reward">포상<span class="c">금 ' + SG3Engine.COSTS.GOLD_REWARD + ' · 보물</span></button>' +
        '<button class="cmd" id="mo-appoint">임명<span class="c">무료 · 참모/태수</span></button>' +
        '<button class="cmd" id="mo-office">🎖 관직<span class="c">무료 · 병력 상한↑</span></button>' +
        '<button class="cmd" id="mo-move">이동<span class="c">인접성</span></button></div>';
    }
    openModal('장수 정보 — ' + name, h, [{ label: '닫기' }], true);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-give]'), function (b) {
      b.onclick = function () {
        var r = SG3Engine.perform(st, 'giftTreasure', { city: selCity, target: name, treasure: b.getAttribute('data-give') });
        toast(r.msg, r.ok ? null : 'warn');
        if (r.ok) { renderAll(); saveGame(true); showOfficer(name); }
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-take]'), function (b) {
      var armed = false;
      b.onclick = function () {
        if (!armed) { armed = true; if (b.classList) b.classList.add('arm'); b.textContent = '정말 -' + SG3Engine.RECALL_LOYAL; return; }
        var r = SG3Engine.perform(st, 'recallTreasure', { city: selCity, target: name, treasure: b.getAttribute('data-take') });
        toast(r.msg, r.ok ? null : 'warn');
        if (r.ok) { renderAll(); saveGame(true); showOfficer(name); }
      };
    });
    if ($('mo-reward')) {
      $('mo-reward').onclick = function () {
        closeModal();
        showReward(name);
      };
      $('mo-appoint').onclick = function () {
        /* 63차 — 바로 태수로 앉히지 않고 **임명 화면**(참모·태수)을 연다 — 영토 1개면 태수가 군주 고정되는 규칙을 그 화면이 지킨다 */
        closeModal();
        showAppoint();
      };
      $('mo-move').onclick = function () { closeModal(); doCmd('move', name); };
      if ($('mo-office')) $('mo-office').onclick = function () { closeModal(); showOffice(name); };
    }
  }

  /* ---------- 장수 선택 ---------- */
  /* cityOverride — 타국 성 패널의 [밀정 파견]처럼 다른 성에서 사자를 낼 때 쓴다 */
  function pickOfficer(title, filterFn, cb, artAct, note, cityOverride, keyAct) {
    var pc = cityOverride || selCity;
    var kact = (keyAct === undefined || keyAct === null) ? pickAct : keyAct;
    /* 명령을 맡을 아군 장수(active) + 이 성에 있는 재야 인재(free)를 함께 보여 준다 */
    var base = SG3Engine.officersOf(st, pc).map(function (o) { return SG3Engine.officerObj(st, o.name); })
      .concat((st.cities[pc].officers || []).map(function (n) { return SG3Engine.officerObj(st, n); })
        .filter(function (o) { return o && o.status === 'free'; }))
      .filter(Boolean).filter(filterFn || function () { return true; });
    function draw() {
      var list = base.slice();
      list = sortByKeyStat(kact, list);      /* 57차 — 그 명령에 쓸 능력치가 높은 장수부터 */
      if (pickSort === 'troops') list = troopFirst(kact, list);   /* 59차 — 병력 보유 우선 체크 */
      /* 81차 — 왼쪽 칸: 삽화(콤팩트) + 안내 + (안내가 없으면 가로에서만) 현재 성 수치 */
      var lh = artAct ? artBar(SG3Portrait.artOf(artAct)) : '';
      if (note) lh += '<div class="sub mnote" style="margin:2px 0 7px;line-height:1.55;color:#d8c9a4">' + note + '</div>';
      if (!note) lh += cmdCityChipsHtml(pc);
      /* 오른쪽 칸: 정렬 토글 + 장수 목록 */
      var rh = sortBarHtml(kact, list);
      list.forEach(function (o) {
        var tr = SG3.TRAITS[o.trait] || { icon: '', name: '' };
        rh += '<button class="row pick" style="width:100%;text-align:left" data-p="' + esc(o.name) + '">' +
          por(o.name, 'md') +
          '<div class="grow"><div class="nm">' + esc(o.name) + ' <span class="tag">' + tr.icon + ' ' + tr.name + '</span>' + (o.acted ? ' <span class="tag">행동완료</span>' : '') + treIcons(o.treasures) + keyStatTags(kact, o) + troopChip(kact, o) + '</div>' +
          stateLine(kact, o) +
          '</div></button>';
      });
      if (!list.length) rh += '<div class="empty">해당하는 장수가 없다</div>';
      var h = msplitHtml(lh, rh, { cls: 'pick' });
      openModal(title, h, [{ label: '취소' }]);
      wireSortBar(draw);
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-p]'), function (b) {
        b.onclick = function () { closeModal(); cb(b.getAttribute('data-p')); };
      });
    }
    draw();
  }

  /* ---------- 장수 여러 명 선택 (훈련·내정 공용) ----------
     체크박스로 여럿을 고르고 [실행]. 첫 사람이 **주 담당(100%)**, 나머지는 **보조(50%씩)**.
     내정(개간·상업·치수·순찰·보수)은 최대 3명, 훈련은 성의 행동 가능 장수 전원.
     63차 — 내정 5종은 창 맨 위에서 **금 투입(B소·보통·집중)**을 고른다. 고른 금액에 비례해 상승폭도 커진다. */
  function pickCrew(act, artAct, note) {
    var c = st.cities[selCity];
    if (!c) return;
    var isDev = SG3Engine.CREW_ACTIONS.indexOf(act) >= 0;
    var maxN = isDev ? SG3Engine.CREW_MAX : 99;
    var base = SG3Engine.officersOf(st, selCity).map(function (o) { return SG3Engine.officerObj(st, o.name); }).filter(function (o) {
      return o && o.faction === st.playerFaction && !o.acted;
    });
    var list = base.slice();
    list = sortByKeyStat(act, list);      /* 57차 — 주 담당이 될 첫 장수부터 능력치 순 */
    var sel = [];
    if (list.length) sel.push(list[0].name);          // 기본으로 첫 장수를 골라 둔다
    /* 63차 — 금 투입 단계. 화면 기본은 부담 없는 '소'(브리프: 절반 가격으로 바로 누를 수 있게) */
    var lv = SG3Engine.DEV_DEFAULT_LEVEL;
    /* 81차 — 세로 모드 2단계: 1 = 금 투입 옵션(소·보통·집중), 2 = 장수 목록. 가로에서는 좌·우 2단으로 둘 다 보인다 */
    var step = 1;
    function planNow() {
      if (!isDev) return null;
      return SG3Engine.devPlan(st, selCity, act, sel.slice(), lv);
    }
    /* 상승폭을 사람이 읽는 이름으로 — 토지 +3 / 민충 +5 처럼 */
    var DEV_STAT_LABEL = { land: '토지', comm: '상업', flood: '치수', def: '방어', order: '민충' };
    function devLvHtml() {
      if (!isDev) return '';
      var h = '<div class="devlvwrap"><div class="devlvhd"><b>💰 금 투입</b>' +
        '<span>많이 넣을수록 그만큼 더 오른다</span></div><div class="devlvbar">';
      SG3Engine.DEV_LEVELS.forEach(function (L) {
        var pl = SG3Engine.devPlan(st, selCity, act, sel.slice(), L.k);
        var gainTxt = pl.gain > 0
          ? (DEV_STAT_LABEL[pl.stat] || '수치') + ' +' + pl.gain + (pl.def ? ' · 방어 +' + pl.def : '')
          : '장수를 고르라';
        h += '<button class="devlv' + (lv === L.k ? ' on' : '') + '" data-lv="' + L.k + '">' +
          '<b>' + L.n + '</b><span class="g">금 ' + fmt(pl.gold) + '</span>' +
          '<i class="e">' + gainTxt + '</i></button>';
      });
      h += '</div>';
      if (act === 'patrol') {
        var pf = SG3Engine.playerFoodCost(st, SG3Engine.patrolFood(c));
        h += '<div class="devlvnote">쌀 ' + fmt(pf) + '석도 함께 푼다 (금 단계와 별개 · 인구에 비례)' +
          (c.food < pf ? ' — 지금 병량 ' + fmt(c.food) + '석뿐이라 효과가 줄어든다' : '') + '</div>';
      }
      h += '</div>';
      return h;
    }
    function draw() {
      var list = base.slice();
      list = sortByKeyStat(act, list);      /* 57차 — 주 담당이 될 첫 장수부터 능력치 순 */
      if (pickSort === 'troops') list = troopFirst(act, list);   /* 59차 — 병력 보유 우선 체크 */
      var pl = planNow();
      /* 81차 — 왼쪽 칸: 삽화 · 안내 · 금 투입 옵션 */
      var lh = artAct ? artBar(SG3Portrait.artOf(artAct)) : '';
      if (note) lh += '<div class="sub mnote" style="margin:2px 0 7px;line-height:1.55;color:#d8c9a4">' + note + '</div>';
      lh += devLvHtml();
      if (isDev) lh += cmdCityChipsHtml(selCity);
      /* 81차 — 오른쪽 칸: 정렬 토글 · 안내 · 장수 목록 */
      var rh = sortBarHtml(act, list);
      rh += '<div class="sub minfo" style="font-size:11px;color:#9a917d;line-height:1.55;margin-bottom:6px">' +
        (isDev
          ? '체크박스로 <b>최대 ' + maxN + '명</b>까지 함께 투입한다. 첫 사람이 주 담당(100%), 나머지는 보조(50%씩)로 힘을 보탠다.'
          : '체크박스로 여러 명을 골라 <b>한 번에 조련</b>한다. 고른 장수는 모두 이번 달 행동을 마친다.') +
        ' · 금 ' + fmt(isDev ? pl.gold : 0) + (isDev ? ' (' + pl.label + ')' : '') +
        /* 87차 — 여러 장수를 고르면 그만큼(1인 1행동) 소모된다는 것을 선택 수에 맞춰 정확히 보여 준다 */
        ' · 선택 장수 <b class="crewsel">' + sel.length + '명</b> · 행동 <b class="crewap">' + sel.length + '</b> 소모' + '</div>';
      rh += '<div class="crewpick">';
      list.forEach(function (o) {
        var on = sel.indexOf(o.name) >= 0;
        var ord = sel.indexOf(o.name);
        var tr = SG3.TRAITS[o.trait] || { icon: '', name: '' };
        rh += '<button class="crewrow' + (on ? ' on' : '') + '" data-p="' + esc(o.name) + '" data-pick="' + esc(o.name) + '">' +
          '<span class="cbx">' + (on ? '☑' : '☐') + '</span>' + por(o.name, 'xs') +
          '<div class="grow"><div class="nm">' + esc(o.name) +
          (on ? ' <span class="ord">' + (ord === 0 ? '주 담당' : '보조 ' + (ord + 1)) + '</span>' : '') +
          ' <span class="tag">' + tr.icon + ' ' + tr.name + '</span>' + treIcons(o.treasures) + keyStatTags(act, o) + '</div>' +
          stateLine(act, o) + '</div>' +
          '<span class="tp">' + (SG3Engine.troopsOf(st, o.name) > 0 ? fmt(SG3Engine.troopsOf(st, o.name)) : '미배치') + '</span>' +
          '</button>';
      });
      if (!list.length) rh += '<div class="empty">이 성에 행동할 수 있는 장수가 없다</div>';
      rh += '</div>';
      var h = msplitHtml(lh, rh, { cls: 'crew', step: isDev ? step : undefined });
      /* 81차 — 발끝 버튼: 가로에서는 [전체 선택][전체 해제][취소][실행].
         세로 옵션 모달은 1단계에서 실행·다음 ▶, 2단계에서 ◀ 이전·전체 선택·전체 해제·실행만 보인다 (CSS 가 단계별로 숨김). */
      var foot = [
        { label: '◀ 이전', cls: 'only-narrow step2only', close: false, onClick: function () { step = 1; draw(); } },
        { label: '전체 선택', cls: 'step2only', close: false, onClick: function () { sel = list.map(function (o) { return o.name; }).slice(0, maxN); draw(); } },
        { label: '전체 해제', cls: 'step2only', close: false, onClick: function () { sel = []; draw(); } },
        { label: '취소' },
        { label: '실행 (' + sel.length + '명)', cls: 'primary step2only', close: false, onClick: run }
      ];
      if (isDev) foot.push({ label: '다음 ▶', cls: 'only-narrow step1only', close: false, onClick: function () { step = 2; draw(); } });
      openModal(nameOf(act) + ' — 함께 할 장수', h, foot);
      wireSortBar(draw);
      /* 63차 — 금 투입 단계 버튼 (창은 다시 그려지고, 고른 장수는 그대로 남는다) */
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-lv]'), function (b) {
        b.onclick = function () { lv = b.getAttribute('data-lv'); draw(); };
      });
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-pick]'), function (b) {
        b.onclick = function () {
          var n = b.getAttribute('data-pick');
          var i = sel.indexOf(n);
          if (i >= 0) sel.splice(i, 1);
          else if (sel.length >= maxN) { toast(isDev ? '한 명령에 ' + maxN + '명까지만 투입할 수 있다.' : '더 고를 수 없다.', 'warn'); return; }
          else sel.push(n);
          draw();
        };
      });
    }
    function run() {
      if (!sel.length) { toast('장수를 한 명 이상 골라라.', 'warn'); return; }
      var params = { city: selCity, officers: sel.slice() };
      if (isDev) params.level = lv;                    /* 63차 — 고른 금 투입 단계 */
      var goCrew = function () {
        var r = SG3Engine.perform(st, act, params);
        toast(r.msg, r.ok ? null : 'warn');
        if (!r.ok) { sfx('fail'); return; }
        closeModal();
        afterAction(r);
        /* 52차 — 훈련은 삽화와 함께 오른 훈련도를 결과 창으로 크게 보여 준다 */
        if (r.ok && act === 'train') trainRecruitWin(r);
      };
      /* 92차 — '주요'에서는 내정·훈련이 곧바로 실행되고, '전체'에서만 조언 확인 창이 뜬다 */
      advConfirm(act, { city: selCity, officers: sel.slice(), level: lv, title: shortNameOf(act) + ' — ' + sel.slice().join('·'), onCancel: draw }, goCrew);
    }
    draw();
  }

  /* ============================================================
     63차 — 인사 → 임명 (참모 임명 · 태수 임명)
     72차 — 임명 직위 확장: **[태수 · 참모 · 장군 · 군사] 네 버튼**과 직위별 최대 병력 상한
       · 일반 10,000 / 참모 12,000 / 장군 14,000 / 태수 15,000 / 군사 15,000 / 군주 20,000
       · 68차 조정 관직 증원은 직위 상한에 더해진다(공석이면 위 수치 그대로)
       · 장군 — 무력 80↑ 또는 무력+지력 155↑, 여러 명 임명 가능
       · 군사 — 지력 85↑ & 정치 70↑, 나라 전체에 1명(바꾸면 교체)
     ============================================================ */
  function apNowRow(k, v) {
    return '<div class="aprow"><span class="k">' + k + '</span><span class="v">' + esc(v) + '</span></div>';
  }
  function showAppointBlocked(title, note, hint) {
    var h = '<div class="apnone"><div class="api">🔒</div><b>' + esc(note) + '</b>' +
      (hint ? '<div class="apd">' + esc(hint) + '</div>' : '') + '</div>';
    openModal(title, h, [{ label: '닫기' }]);
  }
  function showAppoint() {
    var c = st.cities[selCity];
    if (!c) return;
    var mf = st.factions[st.playerFaction];
    var nCity = SG3Engine.citiesOf(st, st.playerFaction).length;
    var adv = SG3Engine.advisorOf(st, selCity);
    var advSet = SG3Engine.advisorAppointed(st, selCity);
    var rule = SG3Engine.govRule(st, selCity);
    var nCand = SG3Engine.advisorCandidates(st, selCity).length;
    var gens = SG3Engine.generalsOf(st, st.playerFaction);
    var nGenCand = SG3Engine.generalCandidates(st, st.playerFaction).length;
    var sName = SG3Engine.strategistNameOf(st, st.playerFaction);
    var nStrCand = SG3Engine.strategistCandidates(st, st.playerFaction).length;
    var PC = SG3Engine.POST_CAP;
    var ax = appointExecInfo();          /* 75차 — 임명 실행자(군주 우선 · 태수) 자동 결정 */
    var h = artBar('appoint');
    h += '<div class="aplead">' + esc(c.name) + ' — 누구에게 무슨 자리를 맡길까. <b>명령 1</b>을 쓴다.</div>';
    h += '<div class="aprule' + (ax.ok ? '' : ' lock') + '" id="ap-exec">' +
      (ax.ok ? '🖋 이 성의 임명은 (' + esc(ax.label) + ') — 대상을 고르면 곧바로 임명한다.' : '⚑ ' + esc(ax.why)) + '</div>';
    h += '<div class="apgrid">' +
      '<button class="apbtn" id="ap-advisor">' +
        '<span class="apem">📜</span><b>참모 임명</b>' +
        '<span class="apc">무료 · 명령 1 · 병력 상한 ' + fmt(PC.advisor) + '</span>' +
        '<i class="apd">지력 ' + SG3Engine.ADVISOR_INTEL + ' 이상 — 참모 조언을 올린다</i>' +
        '<span class="apwho">' + (adv ? esc(adv.name) + ' <em>지력 ' + adv.intel + '</em>' + (advSet ? ' · 임명' : ' · 자동') : '아직 없음') + '</span>' +
      '</button>' +
      '<button class="apbtn' + (rule.locked ? ' lock' : '') + '" id="ap-gov">' +
        '<span class="apem">' + (rule.locked ? '🔒' : '🏛') + '</span><b>태수 임명</b>' +
        '<span class="apc">무료 · 명령 1 · 병력 상한 ' + fmt(PC.gov) + (rule.locked ? ' · 군주 고정' : '') + '</span>' +
        '<i class="apd">성의 정치를 맡는다 — 부상병 회복 · 위임 내정</i>' +
        '<span class="apwho">' + (c.gov ? esc(c.gov) : '공석') + (mf && mf.ruler === c.gov ? ' <em>군주</em>' : '') + '</span>' +
      '</button>' +
      '<button class="apbtn" id="ap-general">' +
        '<span class="apem">⚔</span><b>장군 임명</b>' +
        '<span class="apc">무료 · 명령 1 · 병력 상한 ' + fmt(PC.general) + '</span>' +
        '<i class="apd">무력 ' + SG3Engine.GENERAL_FORCE_MIN + '↑ 또는 무력+지력 ' + SG3Engine.GENERAL_SUM_MIN + '↑ — 여러 명 가능</i>' +
        '<span class="apwho">' + (gens.length ? gens.length + '명 — ' + esc(gens.slice(0, 3).join('·')) + (gens.length > 3 ? ' 외' : '') : '아직 없음') + '</span>' +
      '</button>' +
      '<button class="apbtn" id="ap-strategist">' +
        '<span class="apem">🎖</span><b>군사 임명</b>' +
        '<span class="apc">무료 · 명령 1 · 병력 상한 ' + fmt(PC.strategist) + '</span>' +
        '<i class="apd">지력 ' + SG3Engine.STRATEGIST_INTEL + '↑ &amp; 정치 ' + SG3Engine.STRATEGIST_POL + '↑ — 나라에 1명</i>' +
        '<span class="apwho">' + (sName ? esc(sName) + ' <em>교체 가능</em>' : '아직 없음') + '</span>' +
      '</button>' +
      '</div>';
    if (rule.note) {
      h += '<div class="aprule' + (rule.locked ? ' lock' : '') + '">' + (rule.locked ? '🔒 ' : 'ℹ ') + esc(rule.note) + '</div>';
    }
    h += '<div class="apnow">' +
      apNowRow('참모', adv ? adv.name + ' (지력 ' + adv.intel + ')' : '없음 (지력 ' + SG3Engine.ADVISOR_INTEL + '↑)' ) +
      apNowRow('참모 자격자', nCand ? nCand + '명 (지력 ' + SG3Engine.ADVISOR_INTEL + ' 이상)' : '없음') +
      apNowRow('태수', (c.gov || '공석') + (mf && mf.ruler === c.gov ? ' · 군주' : '')) +
      apNowRow('장군', gens.length ? gens.length + '명 — ' + gens.join('·') + ' (자격자 ' + nGenCand + '명)' : '없음 (자격자 ' + nGenCand + '명)') +
      apNowRow('군사', sName ? sName + ' (나라 1명)' + (nStrCand ? ' · 교체 자격자 ' + nStrCand + '명' : '') : '없음 (자격자 ' + nStrCand + '명)') +
      apNowRow('영토', nCity + '개 성' + (nCity <= 1 ? ' — 군주가 직접 다스린다' : '')) +
      '</div>';
    h += '<div class="sub" style="font-size:10.5px;color:#9a917d;line-height:1.5;margin-top:6px">' +
      '직위별 병력 상한 — 일반 ' + fmt(PC.none) + ' · 참모 ' + fmt(PC.advisor) + ' · 장군 ' + fmt(PC.general) +
      ' · 태수 ' + fmt(PC.gov) + ' · 군사 ' + fmt(PC.strategist) + ' · 군주 ' + fmt(PC.ruler) +
      '<br>68차 조정 관직(표기장군 등)의 증원은 직위 상한에 더해진다. 여러 직위를 겸하면 가장 높은 직위 상한 하나만 적용되며, ' +
      '직위가 바뀌어 상한이 낮아져도 이미 맡은 병력은 줄지 않는다.</div>';
    openModal('👤 인사 — 임명', h, [{ label: '닫기' }]);
    if ($('ap-advisor')) $('ap-advisor').onclick = function () { pickAdvisorTarget(); };
    if ($('ap-gov')) $('ap-gov').onclick = function () {
      if (rule.locked) {
        showAppointBlocked('태수 임명', rule.note, '영토를 넓히면 다른 성에 태수를 앉힐 수 있습니다.');
        return;
      }
      /* 57차 — 태수는 성의 정치를 맡는다: 정치력만 본다. 75차 — 사자를 따로 고르지 않고 그 성의 군주·태수가 직접 임명한다 */
      pickOfficer('태수로 삼을 장수', function (o) { return o.faction === st.playerFaction; }, function (target) {
        pickPostActor(target, 'appoint', '태수 임명');
      }, null, '태수의 정치력은 성의 부상병 회복과 위임 내정에 쓰인다(병력 상한 ' + fmt(PC.gov) + '). 군주를 골라 군주가 직접 다스리게 할 수도 있다.' +
        (ax.ok ? ' · 이번 임명은 (' + ax.label + ')' : ' · ⚑ ' + ax.why), null, 'appointTgt');
    };
    if ($('ap-general')) $('ap-general').onclick = function () { pickGeneralTarget(); };
    if ($('ap-strategist')) $('ap-strategist').onclick = function () { pickStrategistTarget(); };
  }
  /* 75차 — 임명 실행자: 사자를 따로 고르지 않는다. 그 성의 군주(우선) 또는 태수가 직접 임명한다 (71차 포상과 같은 원칙) */
  function appointExecInfo() {
    var ex = SG3Engine.appointExecutor(st, selCity);
    var why = '', label = '';
    if (!ex || !ex.name) why = '이 성에는 임명을 내릴 군주나 태수가 없다.';
    else {
      label = (ex.role === '군주') ? ('군주 ' + ex.name + ' 직접 임명') : ('태수 ' + ex.name + ' 임명');
      if (ex.blocked) why = ex.role + ' ' + ex.name + '은(는) 이번 달 이미 일했다 — 임명은 군주나 태수만 할 수 있다.';
    }
    return { ex: ex || null, ok: !why, label: label, why: why, name: (ex && ex.name) || null, role: (ex && ex.role) || null };
  }
  /* 72차 — 임명은 대상 장수가 어느 성에 있든 되고, 75차 — 명령을 내릴 장수는 그 성의 군주 또는 태수가 자동으로 맡는다 */
  function pickPostActor(target, act, title) {
    var ax = appointExecInfo();
    if (!ax.ok) {
      toast(ax.why, 'warn');
      showAppointBlocked(title || '임명', ax.why, '임명은 그 성에 주둔한 군주나 태수가 이번 달에 한다. 둘 다 이미 행동했으면 다음 달에 다시 시도하라.');
      return;
    }
    /* 92차 — 실행 전 조언 확인 */
    advConfirm(act, { city: selCity, officer: ax.name, target: target, actor: ax.name, title: (title || '임명') + ' — ' + target }, function () {
      var r = SG3Engine.perform(st, act, { city: selCity, officer: ax.name, target: target });
      toast(r.msg, r.ok ? null : 'warn'); afterAction(r);
    });
  }
  /* 72차 — 장군 임명: 나라의 현역 장수(군주 제외) 중 무력 80↑ 또는 무력+지력 155↑ */
  function pickGeneralTarget() {
    var fid = st.playerFaction;
    var gens = SG3Engine.generalsOf(st, fid);
    var cands = SG3Engine.generalCandidates(st, fid);
    var cond = '무력 ' + SG3Engine.GENERAL_FORCE_MIN + ' 이상 또는 무력+지력 ' + SG3Engine.GENERAL_SUM_MIN + ' 이상';
    if (!cands.length) {
      var h = '<div class="apnone"><div class="api">⚔</div><b>' +
        esc(gens.length ? '장군 자격을 갖춘 장수는 이미 모두 장군입니다.' : '장군 자격을 갖춘 장수가 없습니다.') + '</b>' +
        '<div class="apd">장군 조건 — ' + cond + ' (군주 제외) · 병력 상한 ' + fmt(SG3Engine.POST_CAP.general) + '</div>';
       if (!gens.length) {
        var bestF = null, bestS = null;
        SG3Engine.factionOfficers(st, fid).forEach(function (o) {
          if (o.name === st.factions[fid].ruler) return;
          var f0 = SG3Engine.effStat(st, o.name, 'force'), i0 = SG3Engine.effStat(st, o.name, 'intel');
          if (!bestF || f0 > bestF.v) bestF = { n: o.name, v: f0, i: i0 };
          if (!bestS || f0 + i0 > bestS.v) bestS = { n: o.name, v: f0 + i0, f: f0, i: i0 };
        });
        if (bestF) h += '<div class="apd">가장 무력이 높은 장수는 <b>' + esc(bestF.n) + '</b>(무력 ' + bestF.v + ')' +
          (bestF.v < SG3Engine.GENERAL_FORCE_MIN ? ' — ' + (SG3Engine.GENERAL_FORCE_MIN - bestF.v) + ' 모자랍니다.' : '') + '</div>';
        if (bestS) h += '<div class="apd">무력+지력이 가장 높은 장수는 <b>' + esc(bestS.n) + '</b>(무력 ' + bestS.f + ' + 지력 ' + bestS.i + ' = ' + bestS.v + ')' +
          (bestS.v < SG3Engine.GENERAL_SUM_MIN ? ' — ' + (SG3Engine.GENERAL_SUM_MIN - bestS.v) + ' 모자랍니다.' : '') + '</div>';
        h += '<div class="apd">무력·지력을 보물이나 훈련으로 올리면 장군을 앉힐 수 있습니다.</div>';
      }
      h += '</div>';
      openModal('⚔ 장군 임명', h, [{ label: '닫기' }]);
      return;
    }
    var ax = appointExecInfo();
    var lh = '<div class="sub mnote" style="margin:2px 0 7px;line-height:1.55;color:#d8c9a4">장군 조건 — ' + cond + ' (군주 제외). <b>여러 명</b> 임명할 수 있고, 병력 상한이 <b>' +
      fmt(SG3Engine.POST_CAP.general) + '</b>이 된다. 지금 장군 ' + gens.length + '명.' +
      (ax.ok ? ' 이번 임명은 <b>(' + esc(ax.label) + ')</b>.' : ' <b style="color:#e0a070">⚑ ' + esc(ax.why) + '</b>') + '</div>';
    var rh = cands.map(function (cd) {
      return '<button class="row pick" style="width:100%;text-align:left" data-pt="general" data-p="' + esc(cd.name) + '">' + por(cd.name, 'md') +
        '<div class="grow"><div class="nm">' + esc(cd.name) +
        ' <span class="tag">무력 ' + cd.force + ' · 지력 ' + cd.intel + '</span>' +
        ' <span class="tag">무력+지력 ' + cd.sum + '</span></div>' +
        '<div class="sub">직위: ' + esc(SG3Engine.postLabels(st, cd.name).join(' · ')) + ' · 병력 상한 ' + fmt(SG3Engine.officerCap(st, cd.name)) + '</div></div></button>';
    }).join('');
    openModal('⚔ 장군 임명 — 대상 선택', msplitHtml(lh, rh, { cls: 'appoint' }), [{ label: '취소' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-pt="general"]'), function (b) {
      b.onclick = function () { var nm = b.getAttribute('data-p'); closeModal(); pickPostActor(nm, 'appointGeneral', '장군 임명'); };
    });
  }
  /* 72차 — 군사 임명: 나라 전체 1명, 지력 85↑ & 정치 70↑ (군주 제외) — 기존 군사가 있으면 교체 */
  function pickStrategistTarget() {
    var fid = st.playerFaction;
    var cur = SG3Engine.strategistNameOf(st, fid);
    var cands = SG3Engine.strategistCandidates(st, fid);
    var cond = '지력 ' + SG3Engine.STRATEGIST_INTEL + ' 이상 &amp; 정치 ' + SG3Engine.STRATEGIST_POL + ' 이상';
    if (!cands.length) {
      var h = '<div class="apnone"><div class="api">🎖</div><b>' +
        esc(cur ? '지금 군사 ' + cur + ' 외에는 군사 자격을 갖춘 장수가 없습니다.' : '군사 자격을 갖춘 장수가 없습니다.') + '</b>' +
        '<div class="apd">군사 조건 — ' + cond + ' (군주 제외) · 나라에 1명 · 병력 상한 ' + fmt(SG3Engine.POST_CAP.strategist) + '</div>';
      var bestI = null, bestP = null;
      SG3Engine.factionOfficers(st, fid).forEach(function (o) {
        if (o.name === st.factions[fid].ruler) return;
        var i0 = SG3Engine.effStat(st, o.name, 'intel'), p0 = SG3Engine.effStat(st, o.name, 'pol');
        if (!bestI || i0 > bestI.v) bestI = { n: o.name, v: i0, p: p0 };
        if (!bestP || p0 > bestP.v) bestP = { n: o.name, v: p0, i: i0 };
      });
      if (bestI) h += '<div class="apd">가장 지력이 높은 장수는 <b>' + esc(bestI.n) + '</b>(지력 ' + bestI.v + ' · 정치 ' + bestI.p + ')</div>';
      if (bestP) h += '<div class="apd">가장 정치가 높은 장수는 <b>' + esc(bestP.n) + '</b>(정치 ' + bestP.v + ' · 지력 ' + bestP.i + ')</div>';
      h += '<div class="apd">등용·수색으로 인재를 들이거나 병서·보물로 지력·정치를 올리면 군사를 앉힐 수 있습니다.</div></div>';
      openModal('🎖 군사 임명', h, [{ label: '닫기' }]);
      return;
    }
    var ax = appointExecInfo();
    var lh = '<div class="sub mnote" style="margin:2px 0 7px;line-height:1.55;color:#d8c9a4">군사 조건 — ' + cond + ' (군주 제외). 나라 전체에 <b>1명</b>이고 병력 상한이 <b>' +
      fmt(SG3Engine.POST_CAP.strategist) + '</b>이 된다. ' +
      (cur ? '다른 장수를 고르면 지금 군사 <b>' + esc(cur) + '</b>을(를) 교체한다.' : '아직 군사가 없다.') +
      (ax.ok ? ' 이번 임명은 <b>(' + esc(ax.label) + ')</b>.' : ' <b style="color:#e0a070">⚑ ' + esc(ax.why) + '</b>') + '</div>';
    var rh = cands.map(function (cd) {
      return '<button class="row pick" style="width:100%;text-align:left" data-pt="strategist" data-p="' + esc(cd.name) + '">' + por(cd.name, 'md') +
        '<div class="grow"><div class="nm">' + esc(cd.name) +
        ' <span class="tag">지력 ' + cd.intel + ' · 정치 ' + cd.pol + '</span></div>' +
        '<div class="sub">직위: ' + esc(SG3Engine.postLabels(st, cd.name).join(' · ')) + ' · 병력 상한 ' + fmt(SG3Engine.officerCap(st, cd.name)) + '</div></div></button>';
    }).join('');
    openModal('🎖 군사 임명 — 대상 선택', msplitHtml(lh, rh, { cls: 'appoint' }), [{ label: '취소' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-pt="strategist"]'), function (b) {
      b.onclick = function () { var nm = b.getAttribute('data-p'); closeModal(); pickPostActor(nm, 'appointStrategist', '군사 임명'); };
    });
  }
  /* 참모 임명 — 자격자가 있으면 고르게, 없으면 없다고 알려 준다 */
  function pickAdvisorTarget() {
    var c = st.cities[selCity];
    if (!c) return;
    var mf = st.factions[st.playerFaction];
    var cands = SG3Engine.advisorCandidates(st, selCity);
    if (!cands.length) {
      var bi = SG3Engine.bestIntelOf(st, selCity, true);
      var h = '<div class="apnone"><div class="api">☰</div><b>' + esc(SG3Engine.ADVICE_NONE_CANDS) + '</b>' +
        '<div class="apd">' + esc(c.name) + '에 군주를 뺀 우리 장수 중 지력 ' + SG3Engine.ADVISOR_INTEL + ' 이상이 없습니다.</div>' +
        (bi ? '<div class="apd">가장 지력이 높은 장수는 <b>' + esc(bi.name) + '</b>(지력 ' + bi.intel + ') — ' +
          (SG3Engine.ADVISOR_INTEL - bi.intel > 0 ? SG3Engine.ADVISOR_INTEL - bi.intel + ' 모자랍니다.' : '') + '</div>' :
          '<div class="apd">군주를 뺀 장수가 없어 참모를 둘 수 없습니다.</div>') +
        '<div class="apd">등용·수색으로 지력 높은 인재를 들어이거나, 병서 같은 보물로 지력을 올리면 참모를 앉힐 수 있습니다.</div></div>';
      openModal('📜 참모 임명', h, [{ label: '닫기' }]);
      return;
    }
    var ax = appointExecInfo();
    pickOfficer('참모로 삼을 장수', function (o) {
      return o.faction === st.playerFaction && !(mf && mf.ruler === o.name) && o.intel >= SG3Engine.ADVISOR_INTEL;
    }, function (name) {
      pickPostActor(name, 'appointAdvisor', '참모 임명');
    }, 'appoint', '참모는 이 성의 우리 장수 중 <b>지력 ' + SG3Engine.ADVISOR_INTEL + ' 이상</b>에서 고른다. 참모가 되면 충성 +5, 참모 조언을 맡고 병력 상한이 <b>' + fmt(SG3Engine.POST_CAP.advisor) + '</b>이 된다 (무료 · 명령 1).' +
      (ax.ok ? ' 이번 임명은 <b>(' + esc(ax.label) + ')</b>.' : ' <b style="color:#e0a070">⚑ ' + esc(ax.why) + '</b>'), null, 'advTgt');
  }

  /* ============================================================
     92차 — 명령 실행 전 군사·참모 조언 확인
     · ☰ 메뉴: 조언 확인 — 주요(기본) / 전체 / 끔  (localStorage: samgukji3_advisor_confirm)
     · 조언자 우선순위 — 세력의 군사(strategistOf) → 그 성의 참모(advisorOf) → 둘 다 없으면 모달 없이 바로 실행
     · 실제 성공률·병력 비교·자원을 미리 계산만 해 보여 주고(난수·공식 불변), [실행] 시 기존 실행 함수를 그대로 탄다
     · [취소] 는 상태·금·행동 변화 0
     ============================================================ */
  var ADVC_KEY = 'samgukji3_advisor_confirm';
  var ADVC_MODES = ['major', 'all', 'off'];
  var ADVC_LABEL = { major: '주요', all: '전체', off: '끔' };
  var ADVC_DESC = {
    major: '등용·수색·외교·모략·출진·징병처럼 확률과 전략이 걸린 명령 전에만 조언을 묻는다',
    all: '내정·훈련·수송·이동·포상 등 모든 실행 명령 전에 조언을 묻는다',
    off: '조언 확인 없이 예전처럼 곧바로 실행한다'
  };
  /* 주요 — 확률·전략 명령 (임명·내정·포상 등 일반 명령은 '전체'에만 포함) */
  var ADVC_MAJOR = ['recruit', 'search', 'hire', 'plot', 'rumor', 'scout', 'ambush', 'instigate',
    'ally', 'truce', 'surrender', 'break', 'declare', 'gift', 'aid', 'joint', 'sortie'];
  var advConfLast = null;

  function advConfMode() {
    try {
      var v = localStorage.getItem(ADVC_KEY);
      if (v === 'major' || v === 'all' || v === 'off') return v;
    } catch (e) { /* 무시 */ }
    return 'major';
  }
  function advConfSetMode(m) {
    if (ADVC_MODES.indexOf(m) < 0) return advConfMode();
    try { localStorage.setItem(ADVC_KEY, m); } catch (e) { /* 무시 */ }
    return m;
  }
  function advConfCycle() {
    var cur = advConfMode();
    return advConfSetMode(ADVC_MODES[(ADVC_MODES.indexOf(cur) + 1) % ADVC_MODES.length]);
  }
  function advConfEnabled(kind) {
    var m = advConfMode();
    if (m === 'off') return false;
    if (m === 'major') return ADVC_MAJOR.indexOf(kind) >= 0;
    return true;
  }
  function advConfIntOf(name) {
    try { return SG3Engine.effStat(st, name, 'intel'); } catch (e) { /* 무시 */ }
    var b = SG3.OFF[name] || {};
    return b.intel || 0;
  }
  /* 조언자 — 세력의 군사 → 그 성의 참모 → 없으면 null (모달을 띄우지 않고 바로 실행) */
  function advConfSpeaker(cityName) {
    if (!st || !st.factions) return null;
    var s = null;
    try { s = SG3Engine.strategistOf(st, st.playerFaction); } catch (e) { s = null; }
    if (s && s.name) return { name: s.name, title: '군사', post: '군사', intel: advConfIntOf(s.name) };
    var cn = null;
    var own = function (n) { return !!(n && st.cities[n] && st.cities[n].owner === st.playerFaction); };
    if (own(cityName)) cn = cityName;
    else if (own(selCity)) cn = selCity;
    if (!cn) {
      var cs = SG3Engine.citiesOf(st, st.playerFaction);
      if (cs.length) cn = cs[0].name;
    }
    var a = cn ? SG3Engine.advisorOf(st, cn) : null;
    if (a && a.name) return { name: a.name, title: '참모', post: '참모', intel: advConfIntOf(a.name), city: cn };
    return null;
  }
  function advConfHash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  /* 지력 88↑ 이면 성공률을 그대로, 83~87은 드물게(12%), 그 아래는 가끔(28%) 낙관·비관이 엇갈린다.
     같은 달·같은 명령에서는 해시가 같아 창을 다시 열어도 같은 말이 나온다. */
  function advConfAdjust(sp, kind, p, sig) {
    if (!sp || typeof p !== 'number') return p;
    if (sp.intel >= 88) return p;
    var rate = sp.intel >= 83 ? 12 : 28;
    var h = advConfHash(sp.name + '|' + kind + '|' + (sig || '') + '|' + st.year + '-' + st.month + '-' + st.turn);
    if ((h % 100) < rate) {
      var amt = 8 + ((h >>> 8) % 9);
      var dir = ((h >>> 16) & 1) ? 1 : -1;
      return Math.max(3, Math.min(97, p + dir * amt));
    }
    return p;
  }
  function advConfBand(p) { return p >= 65 ? 'good' : (p >= 35 ? 'mid' : 'bad'); }

  function advConfTitle(kind, ctx) {
    var T = {
      recruit: '징병', search: '수색', hire: '등용', plot: '이간', rumor: '유언비어', scout: '밀정', ambush: '내응',
      instigate: '이간전', ally: '동맹', truce: '정전', surrender: '항복 권고', 'break': '동맹 파기', declare: '선전포고',
      gift: '선물', aid: '원조 요청', joint: '공동 공격', sortie: '출진',
      devLand: '개간', devComm: '상업', devFlood: '치수', fortify: '보수', patrol: '순찰', train: '훈련',
      transport: '수송', move: '이동', reward: '포상', tax: '세율', equip: '병과 편제',
      buyFood: '군량 매입', sellFood: '군량 매출', buyHorse: '군마 매입', buyCrossbow: '노궁 매입', buyHeavy: '강노 매입',
      appoint: '태수 임명', appointAdvisor: '참모 임명', appointGeneral: '장군 임명', appointStrategist: '군사 임명',
      office: '관직 수여', assign: '병력 배치'
    };
    return (T[kind] || '명령') + (ctx && ctx.city ? ' — ' + ctx.city : '');
  }

  /* 조언 미리보기 한 벌 — { title, band, badge, say, facts, pct, adjPct, critical } */
  function advConfBuild(kind, ctx, sp) {
    ctx = ctx || {};
    var C = SG3Engine.C || {};
    var R = { icon: '🧭', band: 'mid', badge: '', say: '', facts: [], pct: null, critical: false,
      title: ctx.title || advConfTitle(kind, ctx) };
    var c = (ctx.city && st.cities) ? st.cities[ctx.city] : null;
    var fGold = 0, fFood = 0;
    try {
      SG3Engine.citiesOf(st, st.playerFaction).forEach(function (x) { fGold += x.gold; fFood += x.food; });
    } catch (e) { /* 무시 */ }
    var fname = function (fid) { var f = st.factions[fid]; return f ? f.name : '그 세력'; };
    var off = ctx.officer ? (SG3Engine.officerObj(st, ctx.officer) || {}) : null;
    var db = ctx.debate || null;
    var adjDeb = function (p) {
      if (!db) return p;
      if (db.instant) return 100;
      if (typeof db.chance === 'number') return Math.max(5, Math.min(95, p + db.chance));
      return p;
    };
    var crit = [];
    switch (kind) {
      case 'recruit': {
        var o = off || {};
        var cost = SG3Engine.playerCost(st, C.GOLD_RECRUIT);
        var fcost = SG3Engine.playerFoodCost(st, C.FOOD_RECRUIT);
        var cap = SG3Engine.maxTroops(c);
        var ppl = SG3Engine.cityPop(c);
        var popR = Math.max(0.55, Math.min(1.5, ppl / SG3Engine.POP_DRAFT_REF));
        var base = (900 + (o.pol || 0) * 16 + (o.charm || 0) * 8) * (c.order / 100) * popR;
        var lo = Math.max(0, Math.round(base * 0.8)), hi = Math.max(0, Math.round(base * 1.3));
        var room = Math.max(0, cap - c.troops);
        if (ppl < SG3Engine.POP_DRAFT_MIN) crit.push('백성이 너무 적어(인구 ' + fmtPop(ppl) + ') 징병할 수 없사옵니다.');
        if (room <= 0) crit.push('병력이 이미 한계(' + fmt(cap) + ')에 닿아 더 징병할 수 없사옵니다.');
        if (fGold < cost || fFood < fcost) crit.push('금·군량이 모자라 이뤄지지 않으리이다 (필요 금 ' + fmt(cost) + '·군량 ' + fmt(fcost) + ').');
        R.say = '주공, ' + esc(String(ctx.officer || '')) + '에게 징병을 맡기시면 대략 ' + fmt(lo) + '~' + fmt(hi) + '명을 모으리이다' +
          ' (병력 한계까지 ' + fmt(room) + '명 여유). 금 ' + fmt(cost) + '·군량 ' + fmt(fcost) + '이 들고 민충이 2 내리오며, 새로 뽑힌 병사만큼 훈련도가 희석되옵니다.';
        if (c.order < 40) R.facts.push('민충이 ' + c.order + '으로 낮사옵니다 — 징병 직후에는 민란이 일어나기 쉬우니 순찰을 함께 권하옵니다.');
        if (typeof c.recentDraft === 'number' && c.recentDraft > 0) R.facts.push('최근 징병으로 백성의 마음이 서운해하옵니다(민란 위험).');
        if (!crit.length) {
          R.band = c.order >= 60 ? 'good' : (c.order >= 40 ? 'mid' : 'bad');
          R.badge = c.order >= 60 ? '병력 증강 충분' : (c.order >= 40 ? '무난' : '민심 주의');
        }
        break;
      }
      case 'search': {
        var found = null;
        (c.officers || []).forEach(function (on) {
          var oo = st.officers[on];
          if (!found && oo && oo.status === 'free' && !oo.found) found = on;
        });
        var unf = [];
        try { unf = SG3Engine.unfoundTreasures(st) || []; } catch (e) { unf = []; }
        if (found) {
          R.band = 'good'; R.badge = '인재 발견';
          R.say = '주공, 이 성에 재야의 인재 <b>' + esc(found) + '</b>이(가) 숨어 있사옵니다 — 수색하면 반드시 찾아내리이다. 금과 병량은 들지 않고 명령 1만 쓰옵니다.';
        } else {
          R.band = unf.length ? 'mid' : 'bad'; R.badge = unf.length ? '기대 작음' : '이득 적음';
          R.say = '주공, 이 성에는 아직 드러나지 않은 인재가 없어 보이옵니다. 다만 수색하면 간혹 금(십중 이삼)을 얻거나, 아직 세상에 숨은 보물' +
            (unf.length ? ' ' + unf.length + '점' : '') + '을 발견할 수 있사옵니다(백에 육). 금은 들지 않소이다.';
        }
        break;
      }
      case 'hire': {
        var tgt = ctx.target;
        var tgo = st.officers[tgt] || {};
        var method = ctx.method === 'gold' ? 'gold' : (ctx.method === 'treasure' ? 'treasure' : 'persuade');
        var mtext = method === 'gold' ? ('금 ' + fmt(C.GOLD_HIRE_GOLD) + ' 제공') : (method === 'treasure' ? ('보물 ' + esc(String(ctx.treasure || '')) + ' 증정') : '설득');
        var ch = 0;
        try { ch = SG3Engine.hireChance(st, ctx.city, ctx.officer, tgt, method, method === 'treasure' ? ctx.treasure : null); } catch (e) { ch = 0; }
        if (method === 'gold' && fGold < C.GOLD_HIRE_GOLD) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(C.GOLD_HIRE_GOLD) + '금).');
        if (method === 'treasure' && !ctx.treasure) crit.push('증정할 보물이 없사옵니다.');
        var foreign = !!(tgo.status === 'active' && tgo.faction && tgo.faction !== st.playerFaction);
        R.facts.push(foreign
          ? '적장의 충성이 ' + tgo.loyalty + '이니 마음이 흔들리기 쉬우옵니다 — 빼내오면 그 나라와의 사이가 나빠지고(호감도 −12), 실패하면 그 장수의 충성이 4 오르옵니다.'
          : '상대의 지력이 ' + advConfIntOf(tgt) + '이(가) 높을수록 고개를 세게 젓사옵니다.');
        R.pct = crit.length ? 0 : adjDeb(ch);
        R.say = function (pp) {
          return '주공, ' + esc(tgt) + '을(를) ' + mtext + '으로 청하시면 성공 가망이 약 ' + pp + '% 되옵니다. 사신 ' + esc(String(ctx.officer || '')) +
            '의 매력 ' + (off ? (off.charm || 0) : 0) + '·정치 ' + (off ? (off.pol || 0) : 0) + '이(가) 말발을 받치옵니다.';
        };
        /* 95차 — 적장이 휘하 병력을 거느렸으면 예상 귀순 병력 비율을 알려 준다 */
        if (foreign && Math.round(tgo.troops || 0) > 0) {
          var dRatio = 0;
          try { dRatio = SG3Engine.defectTroopRatio(st, tgo, tgo.faction, st.playerFaction); } catch (eDR) { dRatio = 0; }
          var dPct = Math.round(dRatio * 100);
          R.facts.push('휘하 병력 ' + fmt(tgo.troops) + '명 — 등용에 성공하면 귀순 예상 약 ' + dPct + '%(약 ' + fmt(Math.round(tgo.troops * dRatio)) +
            '명)가 함께 오고, 나머지는 옛 성 예비병력으로 남습니다.');
        }
        break;
      }
      case 'plot': {
        var ec = ctx.targetCity ? st.cities[ctx.targetCity] : null;
        var v = ctx.targetOfficerId ? SG3Engine.officerObj(st, ctx.targetOfficerId) : null;
        if (fGold < C.GOLD_PLOT) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(C.GOLD_PLOT) + '금).');
        if (!v) crit.push('이간할 장수를 알 수 없사옵니다.');
        var chp = 40 + Math.floor((off ? off.intel || 0 : 0) / 3) - (v ? Math.floor(advConfIntOf(v.name) / 4) : 0) +
          (off && off.trait === '모략' ? 25 : 0) + (st.stratBonus || 0);
        var allied = !!(ec && ec.owner && SG3Engine.isAlly(st, st.playerFaction, ec.owner));
        if (allied) chp -= 25;
        chp = Math.max(5, Math.min(95, chp));
        R.pct = crit.length ? 0 : chp;
        if (allied) R.facts.push('동맹국이라 성공률이 25% 깎이옵니다.');
        R.say = function (pp) {
          var s = '주공, ' + esc(v ? v.name : '그 장수') + '의 충성을 흔드시면 성공 가망이 약 ' + pp + '% 되옵니다';
          if (v) s += ' (지금 충성 ' + v.loyalty + ', 지력 ' + advConfIntOf(v.name) + ')';
          s += '. ';
          if (v && v.loyalty <= 20) s += '충성이 이미 낮아, 이루면 십중 사오로 그대로 투항해 오리이다.';
          else s += '충성을 20 이하로 떨어뜨리면 그 뒤 십중 사오로 투항하리이다. 금 ' + fmt(C.GOLD_PLOT) + '이 드옵니다.';
          return s;
        };
        break;
      }
      case 'rumor': {
        if (fGold < C.GOLD_PLOT) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(C.GOLD_PLOT) + '금).');
        var chr = 40 + Math.floor((off ? off.intel || 0 : 0) / 3) + (off && off.trait === '모략' ? 20 : 0) + (st.stratBonus || 0);
        chr = Math.max(5, Math.min(95, chr));
        R.pct = crit.length ? 0 : chr;
        R.say = function (pp) {
          return '주공, ' + esc(String(ctx.targetCity || '적 성')) + '에 소문을 퍼뜨리시면 성공 가망이 약 ' + pp + '% 되옵니다. ' +
            '이루면 민충이 14까지, 훈련이 3까지 주저앉지만 성을 얻지는 못하옵니다. 금 ' + fmt(C.GOLD_PLOT) + '이 드옵니다.';
        };
        break;
      }
      case 'scout': {
        if (fGold < C.GOLD_SCOUT) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(C.GOLD_SCOUT) + '금).');
        var chs = 0;
        try { chs = SG3Engine.scoutChance(st, ctx.city, ctx.officer, ctx.targetCity); } catch (e) { chs = 0; }
        R.pct = crit.length ? 0 : chs;
        R.say = function (pp) {
          return '주공, ' + esc(String(ctx.targetCity || '적 성')) + '에 첩자를 들이시면 성공 가망이 약 ' + pp + '% 되옵니다. ' +
            '이루면 ' + C.SPY_MONTHS + '개월간 그 성의 병력·금·군량·장수가 드러나, 그 뒤 출진과 모략이 수월해지옵니다. 금 ' + fmt(C.GOLD_SCOUT) + '이 드옵니다.';
        };
        var left = 0;
        try { left = SG3Engine.spyMonthsLeft(st, ctx.targetCity); } catch (e) { left = 0; }
        if (left > 0) R.facts.push('이미 이 성의 시야가 ' + left + '개월 남아 있사옵니다 — 서두르지 않으셔도 되옵니다.');
        break;
      }
      case 'ambush': {
        if (fGold < C.GOLD_AMBUSH) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(C.GOLD_AMBUSH) + '금).');
        try { if (SG3Engine.ambushOf(st, ctx.targetCity)) crit.push(ctx.targetCity + '에는 이미 내응 첩자가 숨어 있사옵니다.'); } catch (e) { /* 무시 */ }
        var cha = 0;
        try { cha = SG3Engine.ambushChance(st, ctx.officer, ctx.targetCity); } catch (e) { cha = 0; }
        var tr = 0;
        try { tr = SG3Engine.troopsOf(st, ctx.officer); } catch (e) { tr = 0; }
        R.pct = crit.length ? 0 : cha;
        R.say = function (pp) {
          return '주공, ' + esc(String(ctx.officer || '')) + '을(를) 이끄는 병력 ' + fmt(tr) + '명과 함께 ' + esc(String(ctx.targetCity || '적 성')) +
            '에 잠입시키시면 성공 가망이 약 ' + pp + '% 되옵니다. 이루면 ' + C.AMBUSH_MONTHS + '개월 안에 그 성을 칠 때 성문이 열리고 적의 사기가 꺾이옵니다.';
        };
        R.facts.push('다만 실패하면 십중 사는 붙잡혀 장수를 잃거나 그 성의 재야로 흩어지옵니다 — 잃어도 아쉽지 않은 장수와 병력으로 거시기를 권하옵니다.');
        break;
      }
      case 'instigate': {
        if (fGold < C.GOLD_INSTIGATE) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(C.GOLD_INSTIGATE) + '금).');
        var chi = 0;
        try { chi = SG3Engine.instigateChance(st, ctx.officer, ctx.factionA, ctx.factionB); } catch (e) { chi = 0; }
        var wasAlly = SG3Engine.isAlly(st, ctx.factionA, ctx.factionB);
        R.pct = crit.length ? 0 : chi;
        R.say = function (pp) {
          return '주공, ' + esc(fname(ctx.factionA)) + '군과 ' + esc(fname(ctx.factionB)) + '군을 이간하시면 성공 가망이 약 ' + pp + '% 되옵니다. ' +
            '이루면 두 나라가 ' + C.INSTIGATE_MONTHS + '개월 안에 서로 치옵니다' + (wasAlly ? ' — 지금 동맹 중이라 즉시 깨지옵니다' : '') + '. ' +
            '금 ' + fmt(C.GOLD_INSTIGATE) + '이 들고, 실패하면 두 나라가 모두 우리를 의심하여 호감도가 12씩 내리옵니다.';
        };
        break;
      }
      case 'ally': {
        var fidA = ctx.faction;
        var myPowA = SG3Engine.power(st, st.playerFaction), thPowA = SG3Engine.power(st, fidA);
        var pA = 45 + Math.floor((off ? off.charm || 0 : 0) / 3) + (off && off.trait === '설전' ? 20 : 0) -
          Math.floor(thPowA / (myPowA + 1) * 15) + SG3Engine.diffMods(st).diploBonus;
        pA = Math.max(10, Math.min(92, pA));
        if (fGold < C.GOLD_ALLY) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(C.GOLD_ALLY) + '금).');
        if (SG3Engine.isAlly(st, st.playerFaction, fidA)) crit.push(fname(fidA) + '과는 이미 동맹 중이옵니다.');
        R.pct = crit.length ? 0 : adjDeb(pA);
        R.say = function (pp) {
          return '주공, ' + esc(fname(fidA)) + '과 24개월 동맹을 맺으시면 성공 가망이 약 ' + pp + '% 되옵니다. 우리 전력 ' + fmt(myPowA) + ' vs 상대 ' + fmt(thPowA) +
            ' — 상대가 강할수록 사신의 말이 통하기 어렵사옵니다(사신 ' + esc(String(ctx.officer || '')) + ' 매력 ' + (off ? off.charm || 0 : 0) + '). 금 ' + fmt(C.GOLD_ALLY) + '이 들고, 실패하면 호감도가 3 내리옵니다.';
        };
        break;
      }
      case 'truce': {
        var fidT = ctx.faction;
        var chT = SG3Engine.truceChance(st, off || {}, fidT, C.TRUCE_MONTHS);
        if (fGold < C.GOLD_TRUCE) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(C.GOLD_TRUCE) + '금).');
        if (SG3Engine.isAlly(st, st.playerFaction, fidT)) crit.push(fname(fidT) + '과는 동맹국이라 정전을 맺을 필요가 없사옵니다.');
        try { if (SG3Engine.isTruce(st, st.playerFaction, fidT)) crit.push(fname(fidT) + '과는 이미 정전 중이옵니다.'); } catch (e) { /* 무시 */ }
        R.pct = crit.length ? 0 : adjDeb(chT);
        R.say = function (pp) {
          return '주공, ' + esc(fname(fidT)) + '에 ' + C.TRUCE_MONTHS + '개월 정전을 청하시면 성공 가망이 약 ' + pp + '% 되옵니다. ' +
            '호감도 ' + SG3Engine.relOf(st, st.playerFaction, fidT) + ' · 사신의 매력과 설전이 성패를 가르옵니다. 금 ' + fmt(C.GOLD_TRUCE) + '이 들고, 실패하면 호감도가 4 내리옵니다.';
        };
        break;
      }
      case 'surrender': {
        var fidS = ctx.faction;
        var el = SG3Engine.surrenderEligible(st, fidS);
        if (!el.ok) crit.push(esc(el.msg) + ' — 지금은 항복을 받아낼 수 없사옵니다.');
        var chS = el.ok ? SG3Engine.surrenderChance(st, off || {}, fidS) : 0;
        var ncs = 0;
        try { ncs = SG3Engine.citiesOf(st, fidS).length; } catch (e) { ncs = 0; }
        R.pct = crit.length ? 0 : adjDeb(chS);
        R.say = function (pp) {
          return '주공, ' + esc(fname(fidS)) + '에 항복을 권하시면 성공 가망이 약 ' + pp + '% 되옵니다. 이루면 그 나라의 성 ' + ncs +
            '개와 장수들이 통째로 우리에게 흡수되옵니다. 실패하면 호감도가 10 내리옵니다.';
        };
        if (el.ok) R.facts.push('우리 전력 ' + fmt(el.myPow) + ' vs 상대 ' + fmt(el.thPow) + ' (필요 ' + el.ratio + '배 이상).');
        break;
      }
      case 'break': {
        R.band = 'bad'; R.badge = '신의 손상';
        var relB = SG3Engine.relOf(st, st.playerFaction, ctx.faction);
        R.say = '주공, ' + esc(fname(ctx.faction)) + '과의 동맹을 끊으시면 천하의 신의가 떨어져 호감도가 크게(약 45) 내리옵니다 (지금 호감도 ' + relB + ' ' + SG3Engine.relLabel(relB) + '). ' +
          '동맹이 뒤를 든든히 받쳐 주고 있다면 다시 헤아리소서.';
        break;
      }
      case 'declare': {
        R.band = 'bad'; R.badge = '전쟁 선포';
        var relD = SG3Engine.relOf(st, st.playerFaction, ctx.faction);
        R.say = '주공, ' + esc(fname(ctx.faction)) + '에 선전포고하시면 호감도가 크게(약 50) 내리고, 이제부터 서로 칼을 들 수 있게 되옵니다 (지금 호감도 ' + relD + ' ' + SG3Engine.relLabel(relD) + '). ' +
          '이미 국경을 맞댄 상대라면 각오가 필요하옵니다.';
        break;
      }
      case 'gift': {
        var fidG = ctx.faction;
        var gkind = ctx.kind === 'food' ? 'food' : 'gold';
        var amtG = Math.max(0, Math.floor(ctx.amount || 0));
        var gg = Math.round(amtG / (gkind === 'gold' ? 80 : 2500)) + Math.floor((off ? off.charm || 0 : 0) / 25) + Math.floor((off && off.diplo ? off.diplo : 0) / 5);
        if (SG3Engine.isAlly(st, st.playerFaction, fidG)) gg = Math.round(gg * 1.3);
        gg = Math.max(1, Math.min(40, gg));
        if (db && typeof db.relation === 'number') gg = Math.max(1, Math.min(40, gg + db.relation));
        if (gkind === 'gold' && fGold < amtG) crit.push('금이 모자라 보내지 못하옵니다 (지금 ' + fmt(fGold) + '금, 보낼 금 ' + fmt(amtG) + ').');
        if (gkind === 'food' && fFood < amtG) crit.push('군량이 모자라 보내지 못하옵니다 (지금 ' + fmt(fFood) + '석, 보낼 군량 ' + fmt(amtG) + '석).');
        var relG = SG3Engine.relOf(st, st.playerFaction, fidG);
        R.band = crit.length ? 'bad' : (gg >= 12 ? 'good' : (gg >= 6 ? 'mid' : 'bad'));
        R.badge = crit.length ? '주의' : (gg >= 12 ? '호감도 상승 큼' : (gg >= 6 ? '호감도 상승 보통' : '효과 미미'));
        R.say = '주공, ' + esc(fname(fidG)) + '에 ' + esc(String(ctx.label || '')) + '을(를) 보내시면 호감도가 약 +' + gg + ' 오르리이다 (지금 ' + relG + ' ' + SG3Engine.relLabel(relG) + '). 보내신 것은 돌아오지 않사옵니다.';
        break;
      }
      case 'aid': {
        var fidQ = ctx.faction;
        var akind = ctx.kind === 'food' ? 'food' : 'gold';
        var aamt = Math.max(0, Math.floor(ctx.amount || 0));
        var arel = SG3Engine.relOf(st, st.playerFaction, fidQ);
        var chQ = 12 + Math.round(arel * 0.45) + Math.floor((off ? off.charm || 0 : 0) / 4) + Math.floor((off ? off.pol || 0 : 0) / 6) +
          Math.floor((off && off.diplo ? off.diplo : 0) / 4) + (off && off.trait === '설전' ? 15 : 0) +
          (SG3Engine.isAlly(st, st.playerFaction, fidQ) ? 25 : 0) - Math.round(aamt / (akind === 'gold' ? 150 : 5000)) +
          SG3Engine.diffMods(st).diploBonus;
        chQ = Math.max(5, Math.min(92, chQ));
        R.pct = chQ;
        R.say = function (pp) {
          return '주공, ' + esc(fname(fidQ)) + '에 ' + esc(String(ctx.label || '')) + ' 원조를 청하시면 성공 가망이 약 ' + pp + '% 되옵니다 (호감도 ' + arel + '). ' +
            '거절당하면 호감도가 8 내리오니, 사이가 얇은 상대라면 신중하소서.';
        };
        break;
      }
      case 'joint': {
        var fidJ = ctx.faction;
        var jrel = SG3Engine.relOf(st, st.playerFaction, fidJ);
        var chJ = 2 + Math.round(jrel * 0.5) + Math.floor((off ? off.charm || 0 : 0) / 4) + Math.floor((off && off.diplo ? off.diplo : 0) / 4) +
          (off && off.trait === '설전' ? 12 : 0) + (SG3Engine.isAlly(st, st.playerFaction, fidJ) ? 30 : 0) + SG3Engine.diffMods(st).diploBonus;
        chJ = Math.max(3, Math.min(92, chJ));
        R.pct = chJ;
        R.say = function (pp) {
          return '주공, ' + esc(fname(fidJ)) + '에 ' + esc(String(ctx.targetCity || '그 성')) + '을(를) 함께 치자 청하시면 성공 가망이 약 ' + pp + '% 되옵니다. ' +
            '이루면 ' + C.JOINT_MONTHS + '개월 안에 그 나라가 그 성을 먼저 치옵니다 (호감도 ' + jrel + (SG3Engine.isAlly(st, st.playerFaction, fidJ) ? ' · 동맹' : '') + '). 실패하면 호감도가 6 내리옵니다.';
        };
        break;
      }
      case 'sortie': {
        var tc = ctx.to ? st.cities[ctx.to] : null;
        var names = ctx.officers || [];
        var myT = 0;
        names.forEach(function (n) { myT += SG3Engine.troopsOf(st, n); });
        if (c && c.food < C.FOOD_SORTIE) crit.push('병량이 모자라 출진할 수 없사옵니다 (필요 ' + fmt(C.FOOD_SORTIE) + '석).');
        if (myT < 2000) crit.push('출진할 병력이 2,000 미만이옵니다 — [예비 배분]으로 병력을 맡기소서.');
        if (tc && SG3Engine.isAlly(st, st.playerFaction, tc.owner)) crit.push(fname(tc.owner) + '과는 동맹국이라 칠 수 없사옵니다 — 먼저 동맹을 파기하소서.');
        var fg = ctx.to ? fogOf(ctx.to) : { hidden: true };
        var amb = false;
        try { amb = !!(ctx.to && SG3Engine.ambushOf(st, ctx.to)); } catch (e) { amb = false; }
        if (!tc || fg.hidden) {
          R.band = 'mid'; R.badge = '정찰 필요';
          R.say = '주공, ' + esc(String(ctx.to || '적 성')) + '은 밀정의 눈이 없어 병력이 <b>???</b> 이옵니다. 아군 ' + fmt(myT) + '명을 보내시겠다니, 먼저 밀정을 보내 실정을 살피신 뒤에 치시기를 권하옵니다.';
          R.facts.push('적 병력을 모른 채 치면 뜻밖의 강군을 만날 수 있사옵니다.');
        } else {
          var df = 1;
          try { df = SG3Engine.defFactor(tc); } catch (e) { df = 1; }
          var ratio = myT / Math.max(1, tc.troops * df);
          var rr = Math.round(ratio * 10) / 10;
          if (amb) { R.band = 'good'; R.badge = '승산 높음 · 내응'; }
          else if (ratio >= 1.45) { R.band = 'good'; R.badge = '승산 높음'; }
          else if (ratio >= 0.9) { R.band = 'mid'; R.badge = '접전 예상'; }
          else { R.band = 'bad'; R.badge = '열세 — 위험'; }
          R.say = '주공, ' + esc(ctx.to) + '에는 적 병력 ' + fmt(tc.troops) + '명, 성문 ' + tc.def + '·민충 ' + tc.order + '이옵니다. ' +
            '아군 ' + fmt(myT) + '명으로 치면 성벽 보정을 얹은 수비력의 약 ' + rr + '배 — ' +
            (ratio >= 1.45 ? '밀어붙일 만하옵니다.' : (ratio >= 0.9 ? '접전이 되겠사옵니다.' : '적이 훨씬 강하옵니다. 원군이나 내응 없이는 무모하옵니다.')) +
            (amb ? ' 성 안에 내응이 숨어 있어 성문이 열리리이다.' : '');
          if (ctx.food != null) {
            var sug = SG3Engine.sortieSuggest(st, ctx.city, names);
            if (ctx.food < sug.needFood) R.facts.push('지참 군량 ' + fmt(ctx.food) + '석은 권장량(' + fmt(sug.needFood) + '석)에 못 미치옵니다 — 전장에서 군량이 바닥나면 사기가 떨어지옵니다.');
          }
        }
        break;
      }
      case 'devLand': case 'devComm': case 'devFlood': case 'fortify': case 'patrol': {
        var crew = ctx.officers || [];
        var pl = SG3Engine.devPlan(st, ctx.city, kind, crew, ctx.level || (SG3Engine.DEV_LEVELS && SG3Engine.DEV_LEVELS[0] ? SG3Engine.DEV_LEVELS[0].k : 'small'));
        var LAB = { devLand: '토지', devComm: '상업', devFlood: '치수', fortify: '방어', patrol: '민충' };
        var NAM = { devLand: '개간', devComm: '상업', devFlood: '치수', fortify: '보수', patrol: '순찰' };
        var cur = kind === 'devLand' ? c.land : (kind === 'devComm' ? c.comm : (kind === 'devFlood' ? c.flood : (kind === 'fortify' ? c.def : c.order)));
        if (pl.blocked) crit.push(esc(pl.blocked));
        if (c.gold < pl.gold) crit.push('이 성의 금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(pl.gold) + '금, 지금 ' + fmt(c.gold) + '금).');
        if (kind === 'patrol' && c.food < pl.food) crit.push('병량이 모자라 나눠 줄 쌀이 부족하옵니다 (필요 ' + fmt(pl.food) + '석, 지금 ' + fmt(c.food) + '석) — 효과가 줄어드옵니다.');
        R.say = '주공, ' + esc(ctx.city) + ' ' + NAM[kind] + '에 ' + esc(crew.join('·')) + '을(를) 넣으시면 ' + LAB[kind] + '이(가) +' + pl.gain +
          (pl.def ? ', 방어 +' + pl.def : '') + ' 오르겠사옵니다 (지금 ' + cur + ' · 금 ' + fmt(pl.gold) + (kind === 'patrol' ? '·쌀 ' + fmt(pl.food) : '') + ' · ' + esc(pl.label) + ').' +
          (crew.length > 1 ? ' 보조 장수는 힘의 절반씩만 보태옵니다.' : '');
        /* 94차 — 내정별 상한: 토지·상업·방어 3,000 · 치수 1,000 · 민충 100(비율) */
        var devCap = kind === 'devLand' ? SG3Engine.LAND_MAX : (kind === 'devComm' ? SG3Engine.COMM_MAX :
          (kind === 'devFlood' ? SG3Engine.FLOOD_MAX : (kind === 'fortify' ? SG3Engine.DEF_MAX : SG3Engine.ORDER_MAX)));
        if (kind !== 'patrol' && cur + pl.gain >= devCap) R.facts.push('이미 ' + cur + '까지 올라 거의 한계(' + fmt(devCap) + ')에 가깝사옵니다 — 다른 내정에 힘을 돌리소서.');
        R.band = crit.length ? 'bad' : (pl.gain >= 5 ? 'good' : (pl.gain >= 2 ? 'mid' : 'bad'));
        R.badge = crit.length ? '주의' : (R.band === 'good' ? '효과 큼' : (R.band === 'mid' ? '무난' : '효과 작음'));
        break;
      }
      case 'train': {
        var crewT = ctx.officers || [];
        var tot = 0;
        crewT.forEach(function (n, i) {
          var oo = SG3Engine.officerObj(st, n) || {};
          var g = SG3Engine.TRAIN_GAIN(oo);          /* 92차 — 실제 훈련 상승폭과 같은 연속식 */
          tot += i === 0 ? g : g * 0.5;
        });
        tot = Math.max(1, Math.round(tot));
        R.band = tot >= 5 ? 'good' : (tot >= 3 ? 'mid' : 'bad');
        R.badge = tot >= 5 ? '훈련 상승 큼' : (tot >= 3 ? '무난' : '상승 작음');
        var withTr = 0;
        crewT.forEach(function (n) { if (SG3Engine.troopsOf(st, n) > 0) withTr++; });
        var rsvT = 0;
        try { rsvT = SG3Engine.reserveOf(st, ctx.city); } catch (e) { rsvT = 0; }
        /* 94차 — 예비병력 0명 + 병력 0명 장수가 함께하면 합동 조련 보조(+1~2)가 병력 있는 부대에 더해진다 */
        var jointT = (rsvT <= 0 && withTr > 0 && crewT.length > withTr);
        var supT = jointT ? SG3Engine.trainHelperBonus(st, crewT) : 0;
        if (rsvT <= 0 && withTr > 0) {
          /* 병력 있는 장수들의 실제 상승폭만 따로 센다 (병력 0명 장수의 몫은 빠고, 합동 조련 보조는 더한다) */
          var totTr = 0;
          crewT.forEach(function (n, i) {
            if (SG3Engine.troopsOf(st, n) <= 0) return;
            var ooT = SG3Engine.officerObj(st, n) || {};
            var gT = SG3Engine.TRAIN_GAIN(ooT);
            totTr += i === 0 ? gT : gT * 0.5;
          });
          tot = Math.max(1, Math.round(totTr)) + supT;
          R.band = tot >= 5 ? 'good' : (tot >= 3 ? 'mid' : 'bad');
          R.badge = tot >= 5 ? '훈련 상승 큼' : (tot >= 3 ? '무난' : '상승 작음');
        }
        if (rsvT <= 0 && withTr === 0) {
          R.critical = true; R.band = 'bad'; R.badge = '훈련할 병력 없음';
          R.say = '주공, 이 성에는 <b>예비병력도 0명</b>이고 고른 장수 ' + crewT.length + '명에게 배정된 병력도 없사옵니다 — 훈련할 병력이 없어 이 명령은 이뤄지지 않으리이다. 먼저 징병하거나 [병력 배치]로 예비병력을 맡기소서.';
        } else if (rsvT <= 0) {
          R.say = '주공, 이 성에는 <b>예비병력이 없어</b> 예비병 훈련도는 오르지 않사옵니다. 병력을 맡은 ' + withTr + '명의 부대 훈련도만 +' + tot + ' 오르겠사옵니다' +
            (jointT ? ' — 병력이 없는 ' + (crewT.length - withTr) + '명은 <b>합동 조련 보조</b>로 함께 조련해 부대 훈련도에 +' + supT + '를 더하옵니다(본인 부대 훈련도는 그대로).'
                     : (crewT.length > withTr ? ' — 병력이 없는 ' + (crewT.length - withTr) + '명은 훈련할 병력이 없사옵니다.' : '.')) +
            ' 금·군량은 들지 않고, 고른 장수 ' + crewT.length + '명은 모두 이번 달 행동을 쓰옵니다.';
        } else {
          R.say = '주공, ' + esc(crewT.join('·')) + '에게 훈련을 맡기시면 예비병력 훈련도가 +' + tot + ' 오르고(지금 ' + trDisp(c.train) + ' · 예비병력 ' + fmt(rsvT) + '명), 병력을 맡은 ' + withTr + '명의 부대 훈련도가 함께 올라가옵니다.' +
            (crewT.length > withTr ? ' 병력이 없는 ' + (crewT.length - withTr) + '명은 예비병 조련에만 참여하옵니다.' : '') +
            ' 금·군량은 들지 않고, 고른 장수 ' + crewT.length + '명은 모두 이번 달 행동을 쓰옵니다.';
          var avgT = null;
          try { avgT = SG3Engine.cityTrainAvg(st, ctx.city); } catch (e) { avgT = null; }
          if (avgT !== null && Math.round(avgT) !== Math.round(c.train)) {
            R.facts.push('성 정보의 훈련 수치는 배정 병력+예비병력 가중평균 ' + avgT + '이옵니다 — 예비병력 훈련도(' + trDisp(c.train) + ')와는 다르옵니다.');
          }
        }
        if (c.train >= 95 && rsvT > 0) R.facts.push('예비병력 훈련도가 이미 ' + trDisp(c.train) + '으로 높사옵니다.');
        break;
      }
      case 'transport': {
        var tdc = st.cities[ctx.to] || {};
        var tg = Math.max(0, Math.floor(ctx.gold || 0)), tf = Math.max(0, Math.floor(ctx.food || 0)), tt = Math.max(0, Math.floor(ctx.troops || 0));
        var tw = Math.max(0, Math.floor(ctx.wounded || 0));
        var rsvT = SG3Engine.reserveOf(st, ctx.city);
        if (tg + tf + tt + tw <= 0) crit.push('보낼 금·군량·병력·부상병을 하나 이상 정하소서 — 아무것도 싣지 않으면 수송이 이뤄지지 않으리이다.');
        if (tg > c.gold || tf > c.food) crit.push('가진 것보다 많이 보낼 수 없사옵니다 (이 성 금 ' + fmt(c.gold) + '·군량 ' + fmt(c.food) + ').');
        if (tt > rsvT) crit.push('예비병력보다 많은 병력을 보낼 수 없사옵니다 (예비 ' + fmt(rsvT) + '명).');
        var leftF = Math.max(0, c.food - tf);
        R.say = '주공, ' + esc(ctx.city) + '에서 ' + esc(String(ctx.to || '')) + '로 금 ' + fmt(tg) + '·병량 ' + fmt(tf) + (tt > 0 ? '·병력 ' + fmt(tt) + '명' : '') +
          (tw > 0 ? '·부상병 ' + fmt(tw) + '명' : '') +
          '을 보내시겠사옵니까. 보내신 뒤 이 성에는 금 ' + fmt(Math.max(0, c.gold - tg)) + '·병량 ' + fmt(leftF) + '이 남고, ' + esc(String(ctx.to || '')) +
          '에는 병력 ' + fmt((tdc.troops || 0) + tt) + '·병량 ' + fmt((tdc.food || 0) + tf) + '이 되옵니다.';
        if (tw > 0) R.facts.push('부상병 ' + fmt(tw) + '명이 손실 없이 함께 옮겨지옵니다 (이 성 부상병 ' + fmt(Math.round(c.wounded || 0)) + '명 · 도착 성 부상병 ' + fmt(Math.round(tdc.wounded || 0) + tw) + '명).');
        if (leftF < 1000) R.facts.push('보내신 뒤 이 성에 남는 병량이 ' + fmt(leftF) + '석뿐이옵니다 — 살피소서.');
        R.band = crit.length ? 'bad' : (leftF < 1000 ? 'mid' : 'good');
        R.badge = crit.length ? '주의' : (leftF < 1000 ? '병량 주의' : '무난');
        break;
      }
      case 'move': {
        var crewM = ctx.officers || [];
        var stay = [];
        try {
          stay = SG3Engine.officersOf(st, ctx.city).filter(function (o) { return o.faction === st.playerFaction && crewM.indexOf(o.name) < 0; });
        } catch (e) { stay = []; }
        var twM = Math.max(0, Math.floor(ctx.wounded || 0));
        if (!crewM.length) crit.push('데려갈 장수를 골라 주소서.');
        if (!stay.length) {
          var onlyOne = false;
          try { onlyOne = SG3Engine.citiesOf(st, st.playerFaction).length <= 1; } catch (e2) { onlyOne = false; }
          crit.push(onlyOne
            ? '마지막 영토라 이 성의 장수를 모두 옮길 수 없사옵니다 — 이 성을 지켜야 하옵니다.'
            : '이 성의 장수를 모두 옮기시면 ' + esc(ctx.city || '') + '이(가) 주인 없는 땅(공백지)이 되옵니다 — 남은 예비병·부상병은 해산되옵니다.');
        }
        R.say = '주공, ' + esc(crewM.join('·')) + '을(를) ' + esc(String(ctx.to || '')) + '(으)로 옮기시면 이 성에는 ' +
          (stay.length ? esc(stay.slice(0, 5).map(function (o) { return o.name; }).join('·')) + ' 등 ' + stay.length + '명' : '아무도') + ' 남사옵니다. ' +
          ((ctx.gold || ctx.food) ? ('금 ' + fmt(ctx.gold || 0) + '·병량 ' + fmt(ctx.food || 0) + '도 함께 실리옵니다.') : '물자는 싣지 않으시옵니다.') +
          (twM > 0 ? ' 부상병 ' + fmt(twM) + '명도 손실 없이 함께 옮기옵니다.' : '');
        R.band = crit.length ? 'bad' : 'mid';
        R.badge = crit.length ? '주의' : '무난';
        break;
      }
      case 'reward': {
        var tgr = ctx.target;
        var tgoR = SG3Engine.officerObj(st, tgr) || {};
        var rw = null;
        try { rw = SG3Engine.rewardExecutor(st, ctx.city); } catch (e) { rw = null; }
        var costR = C.GOLD_REWARD;
        if (!rw || !rw.name) crit.push('이 성에는 포상을 전할 군주나 태수가 없사옵니다.');
        else if (rw.blocked === 'acted') crit.push(rw.name + '은(는) 이번 달 이미 일했사옵니다 — 포상은 군주나 태수만 할 수 있소이다.');
        else if (rw.name === tgr) crit.push('군주·태수 자신에게는 금 포상을 할 수 없사옵니다.');
        if (c.gold < costR) crit.push('금이 모자라 포상할 수 없사옵니다 (필요 ' + fmt(costR) + '금).');
        var gainR = rw && rw.gain ? rw.gain : 0;
        var loyR = typeof tgoR.loyalty === 'number' ? tgoR.loyalty : 0;
        R.say = '주공, ' + esc(tgr) + '에게 금 ' + fmt(costR) + '을 내리시면 충성이 +' + gainR + ' 올라 ' + Math.min(100, loyR + gainR) + '이 되옵니다 (지금 ' + loyR + '). ' +
          (rw && rw.name ? esc(rw.role) + ' ' + esc(rw.name) + '이(가) ' + esc(ctx.city) + '에서 직접 수여하옵니다.' : '');
        if (!crit.length) {
          R.band = loyR >= 95 ? 'bad' : (gainR >= 8 ? 'good' : 'mid');
          R.badge = loyR >= 95 ? '이미 충성 높음' : (gainR >= 8 ? '충성 상승 큼' : '무난');
        }
        break;
      }
      case 'tax': {
        var rate = ctx.rate;
        var pv = SG3Engine.taxPreview(st, ctx.city, rate);
        var er = SG3Engine.taxRateOf(st, ctx.city);
        if (pv) {
          R.say = '주공, ' + (ctx.scope === 'faction' ? '나라 전체' : esc(ctx.city)) + '의 세율을 ' + rate + '%(' + SG3Engine.taxLabel(rate) + ')로 바꾸시면 1월 금 ' + fmt(pv.gold) + '·7월 쌀 ' + fmt(pv.food) +
            ', 매달 민충 ' + (pv.order > 0 ? '+' : '') + pv.order + '이 되옵니다 (지금 ' + er + '%).';
          if (pv.order < 0) R.facts.push('세율이 높아 매달 민충이 ' + Math.abs(pv.order) + '씩 빠지옵니다 — 민충 30 이하면 민란이 일어나옵니다 (지금 민충 ' + c.order + ').');
          R.band = pv.order >= 0 ? 'good' : (c.order + pv.order * 3 > 30 ? 'mid' : 'bad');
          R.badge = pv.order >= 0 ? '민심 안정' : (c.order + pv.order * 3 > 30 ? '무난' : '민란 주의');
        } else {
          R.say = '주공, 세율을 ' + rate + '%로 바꾸시겠사옵니까.';
        }
        break;
      }
      case 'equip': {
        var wt = ctx.weapon;
        var forceT = SG3Engine.troopsOf(st, ctx.target) || c.troops;
        var need = wt === '보병' ? 0 : Math.ceil(forceT / 100);
        var have = wt === '보병' ? 0 : (wt === '기마' ? c.horses : (wt === '노궁' ? c.crossbows : c.heavyCrossbows));
        var enough = need === 0 || have >= need;
        R.say = '주공, ' + esc(String(ctx.target || '')) + '의 부대를 ' + esc(String(wt || '')) + '(으)로 편제하시겠사옵니까. ' +
          (need ? ('병력 ' + fmt(forceT) + '명에 ' + wt + ' ' + need + '점이 드는데 이 성에 ' + fmt(have) + '점이 있사옵니다. ') : '무기 없이 싸우는 기본 부대이옵니다. ');
        if (!enough) R.facts.push('장비가 모자라 실제 출진 때는 하위 병과로 싸우게 되옵니다.');
        R.band = enough ? 'good' : 'bad';
        R.badge = enough ? '편제 가능' : '장비 부족';
        break;
      }
      case 'buyFood': case 'sellFood': case 'buyHorse': case 'buyCrossbow': case 'buyHeavy': {
        var qty = Math.max(0, Math.floor(ctx.qty || 0));
        var mk = SG3Engine.pricesOf(c);
        var conv = function (v) { return (((v % 1) !== 0) ? v.toFixed(2) : String(v)); };
        var NM = { buyFood: '군량 매입', sellFood: '군량 매출', buyHorse: '군마 매입', buyCrossbow: '노궁 매입', buyHeavy: '강노 매입' };
        var amountTxt = '', goldDelta = 0, okT = qty > 0;
        if (kind === 'buyFood') {
          var bl = Math.max(1, Math.round(mk.foodBuy * SG3Engine.FOOD_PRICE_LOT));
          goldDelta = Math.max(1, Math.ceil(qty * bl / SG3Engine.FOOD_PRICE_LOT));
          amountTxt = '군량 ' + fmt(qty) + '석을 사면 금 ' + fmt(goldDelta) + '을 냅니다 (1,000석 ' + fmt(bl) + '금)';
          if (c.gold < goldDelta) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(goldDelta) + '금).');
        } else if (kind === 'sellFood') {
          var sl = Math.max(0, Math.round(mk.foodSell * SG3Engine.FOOD_PRICE_LOT));
          goldDelta = Math.floor(qty * sl / SG3Engine.FOOD_PRICE_LOT);
          amountTxt = '군량 ' + fmt(qty) + '석을 팔면 금 ' + fmt(goldDelta) + '이 들어옵니다 (1,000석 ' + fmt(sl) + '금)';
          if (c.food < qty) crit.push('병량이 모자라 팔 수 없사옵니다 (지금 ' + fmt(c.food) + '석).');
          if (goldDelta <= 0) crit.push('파는 대금이 0금이옵니다 — 더 많이 파셔야 하옵니다.');
        } else {
          var pr = kind === 'buyHorse' ? mk.horse : (kind === 'buyCrossbow' ? mk.crossbow : mk.heavy);
          goldDelta = qty * pr;
          var lbl = kind === 'buyHorse' ? '군마' : (kind === 'buyCrossbow' ? '노궁' : '강노');
          amountTxt = lbl + ' ' + fmt(qty) + '점을 사면 금 ' + fmt(goldDelta) + '을 냅니다 (1점 ' + conv(pr) + '금)';
          if (c.gold < goldDelta) crit.push('금이 모자라 이뤄지지 않으리이다 (필요 ' + fmt(goldDelta) + '금).');
        }
        if (qty <= 0) crit.push('수량을 하나 이상 정하소서.');
        R.say = '주공, ' + esc(ctx.city) + ' 상인에게서 ' + amountTxt + '. 이 성 금 ' + fmt(c.gold) + '·병량 ' + fmt(c.food) + '.';
        R.band = crit.length ? 'bad' : ((kind === 'sellFood' || kind === 'buyFood') && goldDelta > c.gold * 0.5 ? 'mid' : 'good');
        R.badge = crit.length ? '주의' : '무난';
        break;
      }
      case 'appoint': case 'appointAdvisor': case 'appointGeneral': case 'appointStrategist': {
        var tgA = ctx.target || '';
        var po = SG3Engine.officerObj(st, tgA) || {};
        var what = advConfTitle(kind, ctx).split(' — ')[0];
        var why = kind === 'appointStrategist' ? ('나라에 한 사람 — 지력 ' + (po.intel || 0) + '·정치 ' + (po.pol || 0) + '의 재주를 보아 천하의 형세를 함께 살피오리이다.')
          : (kind === 'appointAdvisor' ? ('참모는 지력 ' + (po.intel || 0) + '으로 주공의 명을 앞서 살피옵니다. 충성이 오르고 병력 상한이 늘어나옵니다.')
            : (kind === 'appointGeneral' ? ('장군은 무력 ' + (po.force || 0) + '의 용맹으로 부대를 이끌어 병력 상한이 늘어나옵니다.')
              : ('태수는 정치 ' + (po.pol || 0) + '으로 그 성의 부상병 회복과 위임 내정을 맡사옵니다.')));
        R.say = '주공, ' + esc(tgA) + '을(를) ' + esc(what.replace(' 임명', '')) + '(으)로 세우시겠사옵니까. ' + why + ' 무료이고 명령 1을 쓰옵니다.';
        R.band = 'mid'; R.badge = '무난';
        break;
      }
      case 'office': {
        var tgO = ctx.target || '';
        var oname = ctx.officeName || ctx.office || '';
        R.say = '주공, ' + esc(tgO) + '에게 관직 ' + esc(String(oname)) + '을(를) 내리시겠사옵니까. 직위 상한에 병력이 더해지고 충성이 오르옵니다. 무료이며 행동은 들지 않소이다.';
        R.band = 'mid'; R.badge = '무난';
        break;
      }
      case 'assign': {
        var md = ctx.mode;
        R.say = md === 'withdraw' ? '주공, 모든 장수의 병력을 거두어 예비병력으로 돌리시겠사옵니까. 행동은 들지 않소이다.'
          : (md === 'reserve' ? '주공, 출진할 장수들에게 예비병력을 채워 주시겠사옵니까. 행동은 들지 않소이다.'
            : (md === 'even' ? '주공, 이 성의 병력을 장수들에게 고르게 나누시겠사옵니까. 행동은 들지 않소이다.'
              : '주공, 장수 ' + esc(String(ctx.target || '')) + '에게 병력 ' + fmt(ctx.value || 0) + '명을 맡기시겠사옵니까.'));
        R.band = 'mid'; R.badge = '무난';
        break;
      }
      default: {
        R.say = '주공, ' + esc(R.title) + '을(를) 실행하시겠사옵니까.';
        R.band = 'mid'; R.badge = '무난';
        break;
      }
    }
    R.facts = crit.concat(R.facts || []);
    R.critical = crit.length > 0 || R.critical;
    if (db) {
      R.facts.push('설전 ' + esc(String(db.grade || '')) + '의 성과가 반영되었사옵니다' +
        (db.instant ? ' — 즉시 성사!' : (typeof db.chance === 'number' ? ' (' + (db.chance >= 0 ? '+' : '') + db.chance + '%)' : '')) + '.');
    }
    if (typeof R.pct === 'number') {
      var adj = R.critical ? R.pct : advConfAdjust(sp, kind, R.pct, ctx.sig || '');
      R.adjPct = adj;
      if (!R.critical) R.band = advConfBand(adj);
      if (typeof R.say === 'function') R.say = R.say(adj);
      if (!R.badge) R.badge = (R.critical || R.band === 'bad') ? '승산 낮음' : (R.band === 'good' ? '승산 높음' : '승산 보통');
      R.badge += ' · 약 ' + adj + '%';
    } else if (typeof R.say === 'function') {
      R.say = R.say();
    }
    if (R.critical) R.band = 'bad';
    if (!R.badge) R.badge = R.band === 'good' ? '이득 큼' : (R.band === 'mid' ? '무난' : '주의');
    return R;
  }

  /* 조언 확인 창 — kind: 명령 키, ctx: 실행에 쓰는 값들, go: [실행] 때 부를 기존 실행 함수 */
  function advConfirm(kind, ctx, go) {
    ctx = ctx || {};
    if (typeof go !== 'function') return false;
    if (!st || !advConfEnabled(kind)) { go(); return false; }
    var sp = advConfSpeaker(ctx.city || selCity);
    if (!sp) { go(); return false; }
    var R = advConfBuild(kind, ctx, sp);
    advConfLast = { kind: kind, speaker: sp, preview: R };
    var postCls = sp.title === '군사' ? ' strat' : '';
    var h = '<div class="advc" data-advc="' + esc(kind) + '" data-advband="' + R.band + '">' +
      '<div class="advc-top"><div class="advc-por">' + por(sp.name, 'lg') + '</div>' +
      '<div class="advc-who"><span class="advc-post' + postCls + '">[' + esc(sp.title) + ']</span>' +
      '<div class="advc-nm">' + esc(sp.name) + ' <span class="tag">지력 ' + sp.intel + '</span></div>' +
      '<span class="advc-badge ' + R.band + '" data-advbadge="' + R.band + '">' + esc(R.badge) + '</span></div></div>' +
      '<div class="advc-say" data-advsay="1">' + R.say + '</div>' +
      ((R.facts && R.facts.length) ? '<div class="advc-facts">' + R.facts.map(function (x) {
        return '<div class="advc-fact">⚑ ' + x + '</div>';
      }).join('') + '</div>' : '') +
      '<div class="advc-act">명령 <b>' + esc(R.title) + '</b> — 주공의 결단을 기다리옵니다.</div>' +
      '</div>';
    openModal('🧭 ' + sp.title + '의 조언 — ' + R.title, h, [
      { label: '취소', cls: 'off', onClick: function () { if (typeof ctx.onCancel === 'function') ctx.onCancel(); } },
      { label: '실행', cls: 'primary', onClick: function () { go(); } }
    ], false, function () { if (typeof ctx.onCancel === 'function') ctx.onCancel(); });
    return true;
  }

  /* ---------- 명령 ---------- */
  function doCmd(act, preset) {
    var c = st.cities[selCity];
    if (!c) return;
    pickAct = act;                 /* 장수 선택 목록이 이 명령의 핵심 능력치를 보여 준다 */
    if (act === 'advice') { showAdvice(); return; }
    if (act === 'cityDetail') { showCityDetail(); return; }
    if (act === 'prisoners') { showPrisoners(); return; }
    if (act === 'treasureDex') { showTreasureDex(); return; }
    if (act === 'focus') { focusCurCity(); return; }
    if (act === 'log') { showLog(); return; }
    if (act === 'help') { showHelp(); return; }
    if (act === 'enemy') {
      listEnemyCities('적 성 정보', function (n) { selectCity(n); view.zoom = Math.max(view.zoom, 2.0); applyView(); });
      return;
    }
    if (act === 'assign') { showAssign(); return; }
    if (act === 'delegate') { dgPend = false; showDelegation(); return; }
    if (act === 'tax') { showTax(); return; }
    if (act === 'equip') { showEquip(); return; }
    if (act === 'buyFood' || act === 'sellFood' || act === 'buyHorse' || act === 'buyCrossbow' || act === 'buyHeavy') {
      askTrade(act); return;
    }
    if (['devLand', 'devComm', 'devFlood', 'fortify', 'patrol'].indexOf(act) >= 0) {
      /* 63차 — 내정은 아래 '금 투입' 3단계가 비용·상승폭을 함께 보여 준다. 안내는 현재 수치만 */
      var note = '';
      if (act === 'patrol') {
        var ppl = SG3Engine.cityPop(c);
        note = '인구 ' + fmtPop(ppl) + ' — 지금 민충 <b>' + c.order + '</b>. 백성에게 쌀을 풀어 민심을 달랜다' +
               (c.food < SG3Engine.playerFoodCost(st, SG3Engine.patrolFood(c)) ? ' (지금 병량 ' + fmt(c.food) + '석뿐이라 효과가 줄어든다)' : '');
      } else if (act === 'fortify') {
        note = '성벽을 쌓아 <b>방어 ' + fmt(c.def) + '</b>를 올린다 (최대 ' + fmt(SG3Engine.DEF_MAX) + '). 방어가 높으면 적의 성문 공략이 더뎌지고 수비가 튼튼해진다.';
      } else if (act === 'devLand') {
        note = '지금 토지 <b>' + fmt(c.land) + '</b> / ' + fmt(SG3Engine.LAND_MAX) + ' — 7월 쌀 수확이 토지에 비례해 는다.';
      } else if (act === 'devComm') {
        note = '지금 상업 <b>' + fmt(c.comm) + '</b> / ' + fmt(SG3Engine.COMM_MAX) + ' — 1월 금 수확과 매달 수입이 상업에 비례한다.';
      } else if (act === 'devFlood') {
        note = '지금 치수 <b>' + fmt(c.flood) + '</b> / ' + fmt(SG3Engine.FLOOD_MAX) + ' — 홍수·가뭄·병충해를 막아 준다.';
      }
      pickCrew(act, act, note);
      return;
    }
    if (act === 'train') {
      var trRsv = SG3Engine.reserveOf(st, selCity);
      var trHead = '<b>가중평균 훈련도 ' + cityTrainTxt(selCity) + '</b> · 예비병력 <b>' + fmt(trRsv) + '명</b>' + (trRsv > 0 ? ' · 예비 훈련도 <b>' + trDisp(c.train) + '</b>' : '');
      pickCrew('train', 'train', '훈련은 <b>금·군량이 들지 않는다</b> (명령 1). 여러 명이 함께 조련하면 훈련도가 더 크게 오른다 — 지금 ' + trHead + '. <b>병력이 없는 장수</b>는 ' + (trRsv > 0 ? '부대 훈련도 없이 예비병 조련에만 참여한다.' : '예비병력이 없어도 병력 있는 장수와 함께 조련하면 <b>합동 조련 보조</b>로 부대 훈련도를 +1~2 더 올린다(본인 훈련도는 그대로 · 전원 병력 0명이면 훈련 불가).'));
      return;
    }
    if (['recruit', 'search'].indexOf(act) >= 0) {
      var note2 = '';
      pickOfficer(nameOf(act), function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
        /* 92차 — 실행 전 군사·참모 조언 확인 */
        advConfirm(act, { city: selCity, officer: name, title: shortNameOf(act) + ' — ' + selCity }, function () {
          var r = SG3Engine.perform(st, act, { city: selCity, officer: name });
          toast(r.msg);
          afterAction(r);
          /* 52차 — 징병은 삽화와 함께 모인 병력·훈련도 변화를 결과 창으로 보여 준다 */
          if (r.ok && act === 'recruit') trainRecruitWin(r);
        });
      }, act, note2);
      return;
    }
    if (act === 'hire') {
      pickHireTarget();
      return;
    }
    if (act === 'reward') {
      /* 71차 — 포상은 사자를 따로 고르지 않는다: 이 성에 주둔한 군주(우선) 또는 태수가 직접 수여한다 */
      pickOfficer('포상할 장수', function (o) { return o.faction === st.playerFaction && o.name !== st.factions[st.playerFaction].ruler; }, function (target) {
        showReward(target);
      }, null, '포상은 사자를 따로 고르지 않는다 — 이 성에 주둔한 <b>군주</b> 또는 <b>태수</b>가 직접 금을 내려 충성을 올린다.', null, 'rewardTgt');
      return;
    }
    if (act === 'move') {
      pickMove();
      return;
    }
    if (act === 'appoint') {
      showAppoint();                     /* 63차 — 참모 임명 · 태수 임명 두 버튼 */
      return;
    }
    if (act === 'office') { showOffice(); return; }          /* 68차 — 관직 수여 */
    if (act === 'faction') { showFactionInfo(); return; }    /* 68차 — 세력 정보 */
    if (act === 'transport') {
      var dests2 = SG3.city(selCity).adj.filter(function (n) { return st.cities[n].owner === st.playerFaction; });
      if (!dests2.length) { toast('인접한 아군 성이 없다.'); return; }
      var h = dests2.map(function (n) {
        return '<button class="row" style="width:100%;text-align:left" data-t="' + n + '"><div class="grow"><div class="nm">' + n + '</div><div class="sub">병력 ' + fmt(st.cities[n].troops) + '</div></div></button>';
      }).join('');
      openModal('수송 목적지', h, [{ label: '취소' }]);
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-t]'), function (b) {
        b.onclick = function () { closeModal(); askTransport(b.getAttribute('data-t')); };
      });
      return;
    }
    if (act === 'plot') {
      /* 53차 — 적 성 → 이간 대상 장수 선택(군주 제외) → 우리 계략 장수 → 실행
         88차 — 밀정을 보내 정찰한 적 성만 장수 정보 공개·선택 가능 (등용과 같은 밀정 안개) */
      var pInfo = schemeInfoHtml('plot');
      listEnemyCities('이간할 적 성', function (ec) {
        pickAlienateTarget(ec, function (target) {
          pickOfficer('계략을 꾸밀 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
            /* 92차 — 실행 전 조언 확인 */
            advConfirm('plot', { city: selCity, officer: name, targetCity: ec, targetOfficerId: target, title: '이간 — ' + ec + ' ' + target }, function () {
              var r = SG3Engine.perform(st, 'plot', { city: selCity, officer: name, targetCity: ec, targetOfficerId: target });
              toast(r.msg); afterAction(r);
            });
          }, 'plot', pInfo);
        });
      }, pInfo, { lockFog: true });
      return;
    }
    if (act === 'rumor') {
      var rInfo = schemeInfoHtml('rumor');
      listEnemyCities('유언비어를 퍼뜨릴 성', function (ec) {
        pickOfficer('계략을 꾸밀 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
          /* 92차 — 실행 전 조언 확인 */
          advConfirm('rumor', { city: selCity, officer: name, targetCity: ec, title: '유언비어 — ' + ec }, function () {
            var r = SG3Engine.perform(st, 'rumor', { city: selCity, officer: name, targetCity: ec });
            toast(r.msg); afterAction(r);
          });
        }, 'rumor', rInfo);
      }, rInfo);
      return;
    }
    if (act === 'scout') {
      /* 타국 성 패널에서 눌렀으면 사신은 우리 성에서 낸다 */
      var base = (st.cities[selCity] && st.cities[selCity].owner === st.playerFaction) ? selCity :
        (SG3Engine.citiesOf(st, st.playerFaction)[0] || {}).name;
      var scInfo = schemeInfoHtml('scout');
      listEnemyCities('밀정을 보낼 타국 성', function (ec) {
        pickOfficer('밀정을 보낼 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
          /* 92차 — 실행 전 조언 확인 */
          advConfirm('scout', { city: base, officer: name, targetCity: ec, title: '밀정 — ' + ec }, function () {
            var r = SG3Engine.perform(st, 'scout', { city: base, officer: name, targetCity: ec });
            toast(r.msg, r.ok ? null : 'warn');
            afterAction(r);
          });
        }, 'plot', scInfo, base, 'scout');
      }, scInfo);
      return;
    }
    if (act === 'instigate') {
      /* 53차 — 이간전(구호탄랑): 실행 장수 → 군주 A → 군주 B → 판정 */
      var iInfo = schemeInfoHtml('instigate');
      pickOfficer('이간전을 꾸밀 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
        pickInstigateA(name, iInfo);
      }, 'plot', iInfo, null, 'instigate');
      return;
    }
    if (act === 'ambush') {
      /* 76차 — 매복의 독 · 내응: 적 성 → 잠입시킬 우리 장수(군주 제외) → 실행 */
      var abBase = (st.cities[selCity] && st.cities[selCity].owner === st.playerFaction) ? selCity :
        (SG3Engine.citiesOf(st, st.playerFaction)[0] || {}).name;
      var abInfo = schemeInfoHtml('ambush');
      listEnemyCities('내응을 심을 적 성', function (ec) {
        pickOfficer('잠입시킬 장수', function (o) {
          return o.faction === st.playerFaction && !o.acted && o.status === 'active' &&
            o.name !== st.factions[st.playerFaction].ruler;
        }, function (name) {
          /* 92차 — 실행 전 조언 확인 */
          advConfirm('ambush', { city: abBase, officer: name, targetCity: ec, title: '내응 — ' + ec }, function () {
            var r = SG3Engine.perform(st, 'ambush', { city: abBase, officer: name, targetCity: ec });
            toast(r.msg, r.ok ? null : 'warn');
            afterAction(r);
          });
        }, 'plot', abInfo, abBase, 'ambush');
      }, abInfo);
      return;
    }
    if (act === 'diplo') { showDiplomacy(); return; }
    /* 54차 — 외교 세부 명령(동맹·선물·원조·공동공격·파기·선전포고) → 대상 군주 */
    if (act && act.indexOf('dip_') === 0) { dipTargetPick(act.slice(4)); return; }
    if (act === 'sortie') { showSortie(); return; }
    if (act === 'officers') { showOfficerList(); return; }
  }
  /* ---------- 도시 정보 — 누르면 모든 수치를 크게 보여 주는 창 ---------- */
  /* 도시 정보 항목 → 관련 명령 / 부가 정보
     토지→개간 · 상업→상업 · 치수→치수 · 방어→보수 · 훈련→훈련 · 민충→순찰
     병력→징병 · 예비병→병력 배치 · 장수→장수 목록 · 세율→세율 창 · 금·병량→상인
     인구·군마·노궁·강노는 부가 정보를 그 자리에서 알려 준다. */
  var CDC = {
    troops: { act: 'recruit', tip: '병력 — 징병으로 늘리거나 [병력 배치]로 장수에게 맡긴다. 수비는 예비병력까지 모두 나선다.' },
    reserve: { act: 'assign', tip: '예비병력 — 병력 배치에서 장수에게 나눠 맡긴다. 출진은 장수가 맡은 병력만 이끌고 나간다.' },
    train: { act: 'train', tip: '훈련 — 성의 훈련 수치는 배정 병력과 예비병력 훈련도를 병력 수로 가중평균한 값이다(병력이 없으면 —). 여러 장수를 한 번에 조련할 수 있고 금·군량이 들지 않는다(명령 1). 병력이 없는 장수는 예비병력이 있으면 예비병 조련에 참여하고, 예비병력이 없어도 병력 있는 장수와 함께하면 합동 조련 보조로 부대 훈련도를 +1~2 높인다. 전원 병력 0명 · 예비병력 0명이면 훈련할 수 없다.' },
    order: { act: 'patrol', tip: '민충 — 순찰로 백성에게 쌀을 풀어 달랜다. 30 이하면 민란이 일어난다.' },
    pop: { tip: '인구 — 세금(1월 금·7월 쌀)·징병·순찰의 바탕이다. 성의 최대 병력도 인구에 비례한다.' },
    officers: { act: 'officers', tip: '장수 목록 — 표로 정렬해 보고, 이름을 누르면 열전과 보물을 살펴본다.' },
    land: { act: 'devLand', tip: '토지 — 개간으로 올린다(최대 ' + fmt(SG3Engine.LAND_MAX) + '). 7월 쌀 수확이 토지에 비례해 늘어난다.' },
    comm: { act: 'devComm', tip: '상업 — 상업으로 올린다(최대 ' + fmt(SG3Engine.COMM_MAX) + '). 1월 금 수확과 매달 소액 수입이 상업에 비례한다.' },
    flood: { act: 'devFlood', tip: '치수 — 치수로 올린다(최대 ' + fmt(SG3Engine.FLOOD_MAX) + '). 홍수·가뭄·병충해를 막아 준다(강변 성은 특히 중요).' },
    def: { act: 'fortify', tip: '방어 — 보수로 성벽을 쌓아 올린다(최대 ' + fmt(SG3Engine.DEF_MAX) + '). 높을수록 성문이 단단하고 수비가 유리하다.' },
    gold: { act: 'buyFood', tip: '금 — 상인에서 군량·군마·노궁·강노를 사고, 군량을 팔아 금을 만든다.' },
    food: { act: 'buyFood', tip: '병량 — 상인에서 사들이거나 매출한다. 바닥나면 탈영한다.' },
    horses: { tip: '군마 — 기마 부대는 병력 100명당 1점이 든다. 1점당 병력 100명을 배치할 수 있다.' },
    crossbows: { tip: '노궁 — 노궁 부대는 병력 100명당 1점이 든다. 1점당 병력 100명을 배치할 수 있다.' },
    heavyCrossbows: { tip: '강노 — 강노 부대는 병력 100명당 1점이 든다. 1점당 병력 100명을 배치할 수 있다.' },
    tax: { act: 'tax', tip: '세율 — 나라 전체와 이 성만 따로 정할 수 있다. 높이면 수입이 늘고 민충이 떨어진다.' },
    wounded: { tip: '부상병 — 전투에서 잃은 병력의 30%가 성에 부상병으로 남는다. 매달 정산 때 최초 발생 부상병(원금)의 일부(민충·태수 정치력에 비례, 기본 30% · 최소 50명)가 정액으로 실제 병력(예비병력)에 돌아온다. 부상병이 더 생기면 그 시점의 남은 부상병+신규가 새 원금이 된다.' },
    woundedRate: { tip: '부상병 회복률 — 기본 30% + (민충−50)÷500 + (태수 정치−50)÷1000 (15%~60%). 회복량은 부상병 원금 기준 정액이며, 아무리 적어도 매달 50명은 회복한다.' }
  };
  /* 도시 정보의 한 항목을 눌렀을 때 — 우리 성이면 그 명령으로, 아니면 부가 정보만 */
  var CDC_LABEL = {
    troops: '병력', reserve: '예비병', train: '훈련', order: '민충', pop: '인구', officers: '장수',
    land: '토지', comm: '상업', flood: '치수', def: '방어', gold: '금', food: '병량',
    horses: '군마', crossbows: '노궁', heavyCrossbows: '강노', tax: '세율',
    wounded: '부상병', woundedRate: '월 회복'
  };
  function cityCellAct(key, body) {
    var m = CDC[key];
    if (!m) return;
    var c = st.cities[selCity];
    var isOwn = !!(c && c.owner === st.playerFaction);
    if (m.act && isOwn) {
      closeModal();
      doCmd(m.act);
      return;
    }
    var html = '<b>' + esc(CDC_LABEL[key] || key) + '</b> — ' + (m.tip || '') +
      (m.act && !isOwn ? ' (우리 성에서만 명령을 내릴 수 있다)' : '');
    if (body) {
      var note = body.querySelector('.cdnote');
      if (!note) {
        note = document.createElement('div');
        note.className = 'cdnote';
        body.appendChild(note);
      }
      note.innerHTML = html;
    } else {
      openModal('부가 정보 — ' + (CDC_LABEL[key] || key), '<div class="cdnote">' + html + '</div>', [{ label: '닫기' }]);
    }
    toast(m.tip || '');
  }
  function showCityDetail() {
    var c = st.cities[selCity];
    if (!c) return;
    var owner = c.owner ? st.factions[c.owner] : null;
    var isOwn = c.owner === st.playerFaction;
    var mk = SG3Engine.pricesOf(c);
    var rate = SG3Engine.taxRateOf(st, selCity);
    var adv = advisorNow();
    var advTxt = isOwn ? (adv ? adv.name + ' (지력 ' + adv.intel + ')' : '없음 — 지력 ' + SG3Engine.ADVISOR_INTEL + '↑ 필요') : '—';
    var reserve = isOwn ? SG3Engine.reserveOf(st, selCity) : 0;
    var isCap = !!(c.gov && owner && owner.ruler === c.gov);
    var fog = fogOf(selCity);
    function fv(v) { return fogVal(v, fog); }
    var h = '<div class="cdhead">' +
      '<span class="wflag" style="background:' + (owner ? owner.color : '#6a5a3a') + '"></span>' +
      '<div class="grow"><div class="nm" style="font-size:19px">' + esc(selCity) +
      (isCap ? ' <span class="tag">치소</span>' : '') + '</div>' +
      '<div class="sub">' + (owner ? esc(owner.name) + '군' : '무소속') +
      (SG3.isRiver(selCity) ? ' · 🌊 강변' : '') +
      (c.recentDisaster > 0 ? ' · 최근 ' + disName(c.lastDisaster) : '') +
      '</div></div></div>';
    /* 71차 — 같은 나라(세력) 영토가 2개 이상이면 바로 전환하는 바 — 바로 아래에 ◀ 이전 / 칩 / 다음 ▶ */
    var cdTarget = selCity;
    if (c.owner) {
      var sameCities = SG3Engine.citiesOf(st, c.owner).map(function (x) { return x.name; });
      sameCities.sort(function (a, b) {
        var A = SG3.city(a), B = SG3.city(b);
        return ((A ? A.idx : 0) - (B ? B.idx : 0));
      });
      if (sameCities.length >= 2) {
        var ci = sameCities.indexOf(cdTarget);
        if (ci < 0) ci = 0;
        var prevN = sameCities[(ci - 1 + sameCities.length) % sameCities.length];
        var nextN = sameCities[(ci + 1) % sameCities.length];
        h += '<div class="cdnav" role="group" aria-label="같은 나라 영토 전환">' +
          '<button type="button" class="cdnav-b" data-cdcity="' + esc(prevN) + '" title="이전 성 — ' + esc(prevN) + '">◀ 이전</button>' +
          '<div class="cdnav-chips">' + sameCities.map(function (n) {
            return '<button type="button" class="cdnav-chip' + (n === cdTarget ? ' on' : '') + '" data-cdcity="' + esc(n) +
              '"' + (n === cdTarget ? ' aria-current="true"' : '') + '>' + esc(n) + '</button>';
          }).join('') + '</div>' +
          '<button type="button" class="cdnav-b" data-cdcity="' + esc(nextN) + '" title="다음 성 — ' + esc(nextN) + '">다음 ▶</button>' +
          '</div>';
      }
    }
    function cell(k, v, key, tip) {
      return '<div class="cdcell tap" data-cdc="' + key + '" title="' + esc(tip || '누르면 관련 명령 / 안내') + '"><span class="k">' + k +
        '</span><span class="v">' + v + '</span></div>';
    }
    var trCellTip = fog.hidden ? '배정 병력+예비병력 가중평균' :
      ('병력 가중평균(배정 병력+예비병력) · 예비 ' + fmt(reserve) + '명 · 예비 훈련도 ' + trDisp(c.train));
    h += '<div class="cdgrid">' +
      cell('병력', fv(fmt(c.troops)), 'troops') + cell('예비병', isOwn ? fmt(reserve) : '—', 'reserve') +
      cell('훈련', fv(cityTrainTxt(selCity)), 'train', trCellTip) + cell('민충', fv(c.order), 'order') +
      cell('인구', fv(fmtPop(SG3Engine.cityPop(c))), 'pop') + cell('장수', fog.hidden ? '???' : SG3Engine.officersOf(st, selCity).length + '명', 'officers') +
      cell('토지', fv(c.land), 'land') + cell('상업', fv(c.comm), 'comm') +
      cell('치수', fv(c.flood), 'flood') + cell('방어', fv(c.def), 'def') +
      cell('금', fv(fmt(c.gold)), 'gold') + cell('병량', fv(fmt(c.food)), 'food') +
      cell('군마', fv(fmt(c.horses)), 'horses') + cell('노궁', fv(fmt(c.crossbows)), 'crossbows') +
      cell('강노', fv(fmt(c.heavyCrossbows)), 'heavyCrossbows') + cell('세율', fog.hidden ? '???' : rate + '% ' + SG3Engine.taxLabel(rate), 'tax') +
      cell('부상병', fv(fmt(c.wounded || 0)), 'wounded') +
      cell('월 회복', isOwn && (c.wounded || 0) > 0 ? fmt(SG3Engine.woundedHealAmount ? SG3Engine.woundedHealAmount(st, c) : 0) + '명' : '—', 'woundedRate') +
      '</div>';
    if (!fog.own) h += fogNote(fog);
    h += '<div class="sub" style="font-size:10.5px;color:#8d8676;margin:6px 2px 0">항목을 누르면 관련 명령으로 바로 가거나(우리 성), 그 수치의 쓰임을 알려 준다.</div>';
    h += '<div class="cdrows">' +
      '<div class="cdrow"><span class="k">군주</span><span class="v">' + esc(owner ? owner.ruler : '—') + '</span></div>' +
      '<div class="cdrow"><span class="k">태수</span><span class="v">' + (fog.hidden ? '???' : esc(c.gov || '— (공석)')) + '</span></div>' +
      '<div class="cdrow"><span class="k">참모</span><span class="v">' + (fog.hidden ? '???' : esc(advTxt)) + '</span></div>' +
      '<div class="cdrow"><span class="k">강변</span><span class="v">' + (SG3.isRiver(selCity) ? '🌊 강변 — 홍수철(7·8월)에 주의' : '아니다') + '</span></div>' +
      '<div class="cdrow"><span class="k">재해</span><span class="v">' +
        (c.recentDisaster > 0 ? '최근 ' + disName(c.lastDisaster) + ' 피해 — 치수·순찰로 회복' : '없음') + '</span></div>' +
      '<div class="cdrow"><span class="k">위임</span><span class="v">' + esc(SG3Engine.delegTag(st, c)) +
        (isOwn ? ' — 인사 → 위임 설정에서 바꿀 수 있다' : '') + '</span>' +
        (isOwn ? '<button class="dglink" data-deleg="1">변경 ›</button>' : '') + '</div>' +
      '<div class="cdrow"><span class="k">시세</span><span class="v">군량 1,000석 매입 ' + fmt(SG3Engine.foodPricePerLot(mk.foodBuy)) + '금 · 매출 ' + fmt(SG3Engine.foodPricePerLot(mk.foodSell)) + '금</span></div>' +
      '</div>';
    if (c.owner === st.playerFaction) {
      h += '<div class="sub" style="font-size:11px;color:#9a917d;margin-top:6px">태수·참모는 인사 → 임명으로 바뀔 수 있다. 참모는 군주를 뺀 지력 75 이상 장수다.</div>';
    }
    openModal('도시 정보 — ' + selCity, h, [{ label: '닫기' }]);
    /* 71차 — 같은 나라 영토 전환: 모달은 닫지 않고 그 영토의 도시 정보로 바로 바꾼다.
       아군 성이면 selectCity 로 지도·패널도 동기화, 적 성이면 기존 밀정 시야(fogOf) 정책 그대로. */
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-cdcity]'), function (b) {
      b.onclick = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        var n = b.getAttribute('data-cdcity');
        if (!n || n === selCity) return;
        sfx('click');
        selectCity(n);
        showCityDetail();
      };
    });
    var dl = $('m-body').querySelector('[data-deleg]');
    if (dl) dl.onclick = function () { dgPend = false; closeModal(); showDelegation(selCity); };
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-cdc]'), function (b) {
      b.onclick = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        cityCellAct(b.getAttribute('data-cdc'));
      };
    });
  }

  /* ---------- 참모 조언 — 행동을 쓰지 않는다 ---------- */
  function showAdvice() {
    var c = st.cities[selCity];
    if (!c) return;
    if (c.owner !== st.playerFaction) { toast('우리 성에서만 참모의 조언을 들을 수 있다.'); return; }
    var r = SG3Engine.advice(st, selCity);
    if (!r.ok) {
      var h0 = '<div class="sub" style="line-height:1.7;color:#e0c9a0">' + esc(r.msg) + '</div>';
      if (r.hint) h0 += '<div class="sub" style="font-size:11px;color:#9a917d;margin-top:6px">' + esc(r.hint) + '</div>';
      h0 += '<div class="sub" style="font-size:11px;color:#8d8676;margin-top:6px">인사 → 등용으로 지력 높은 장수를 맞아들이면 주공께 조언을 올릴 자가 생기옵니다.</div>';
      openModal('💬 참모 조언', h0, [{ label: '닫기' }]);
      return;
    }
    var h = '<div class="row" style="align-items:flex-start">' + por(r.advisor, 'lg') +
      '<div class="grow"><div class="nm" style="font-size:17px">' + esc(r.advisor) + ' <span class="tag">참모 · 지력 ' + r.intel + '</span></div>' +
      '<div class="sub">주공, ' + esc(selCity) + '의 형편을 살펴 아뢰옵니다 — 행동은 들지 않사옵니다.</div>' +
      (r.strategist ? '<div class="sub" style="font-size:11px;color:#9fd0b4;margin-top:2px">🎖 나라의 군사 ' + esc(r.strategist) + '이(가) 천하 형세를 함께 살폈습니다.</div>' : '') +
      '</div></div>';
    r.items.forEach(function (it, i) {
      h += '<div class="advitem ' + (it.tone || 'info') + '"><div class="hd">' + (i + 1) + '. ' + esc(it.t) + '</div>' +
        '<div class="d">' + esc(it.d) + '</div></div>';
    });
    openModal('💬 참모 조언 — ' + r.advisor, h, [{ label: '닫기' }]);
  }

  /* ---------- 포로 처리 — 전투 결과 창을 지나쳐도 인사에서 언제든 ---------- */
  function showPrisoners() {
    if (!st || !selCity) return;
    var list = SG3Engine.prisonersOf(st, st.playerFaction);
    var h = '<div class="sub" style="margin-bottom:8px;line-height:1.6">전투에서 잡은 포로를 여기서 처리한다 — <b>등용</b>(휘하로 · 지닌 보물 유지), <b>노획</b>(보물만 보물고로), <b>석방</b>(재야로), <b>처형</b>(보물 노획). 전투 결과 창을 지나쳤어도 언제든 처리할 수 있다.</div>';
    if (!list.length) h += '<div class="empty">남은 포로가 없다</div>';
    list.forEach(function (p) { h += prisonerRow(p.name, { city: p.prisonCity }); });
    openModal('포로 처리', h, [{ label: '닫기' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-pr]'), function (bt) {
      wirePrisonerRow(bt, function () { showPrisoners(); });
    });
  }

  /* ============================================================
     등용 3종 — 설득 / 금 제공 / 보물 증정
     ============================================================ */
  var hireTre = null;          // 보물 증정에 고른 보물

  /* ---------- 등용 후보 고르기 — 이 성의 재야 인재 + 이웃 타국 성의 장수 ---------- */
  function pickHireTarget() {
    var cands = SG3Engine.hireCandidates(st, selCity);
    if (!cands.length) {
      toast('등용할 인재가 없다. 이 성을 수색하거나, 도로로 이어진 타국 성의 장수를 노려라.', 'warn');
      return;
    }
    /* 81차 — 왼쪽: 삽화 + 안내 · 오른쪽: 등용 대상 인재 목록 */
    var lh = artBar('hire');
    lh += '<div class="sub mnote" style="margin:2px 0 8px;line-height:1.6">' +
      '설득할 대상 — 이 성에 숨은 <b>재야 인재</b>와, 도로로 이어진 <b>타국 성의 장수</b>. ' +
      '타국 장수는 <b>충성이 낮을수록</b> 마음이 움직인다(군주는 제외). <b>지력</b>이 높은 인재일수록 잘 버틴다.</div>';
    var rh = '';
    cands.forEach(function (cd) {
      if (cd.kind === 'enemyHidden') {
        /* 87차 — 밀정을 보내지 않은 적 성: 장수 이름·충성·능력치를 가리고 ??? 로 보여 준다 */
        rh += '<div class="row pick hirepick locked" data-locked="' + esc(cd.city) + '" style="width:100%;text-align:left;opacity:.72">' +
          '<div class="grow"><div class="nm">??? <span class="tag">⚔ ' + esc(cd.city) + ' 소속</span> <span class="tag">🔒 미정찰</span></div>' +
          '<div class="sub">밀정을 파견해 성 내 장수 정보를 먼저 파악해야 합니다.</div></div></div>';
        return;
      }
      var b = SG3.OFF[cd.name] || {};
      var tr = SG3.TRAITS[b.trait] || { icon: '', name: '' };
      rh += '<button class="row pick hirepick" style="width:100%;text-align:left" data-p="' + esc(cd.name) + '">' +
        por(cd.name, 'md') +
        '<div class="grow"><div class="nm">' + esc(cd.name) +
        '<span class="tag ' + (cd.kind === 'enemy' ? 'hot' : '') + '">' +
        (cd.kind === 'enemy' ? '⚔ ' + esc(cd.city) + ' 소속' : '재야') + '</span>' +
        '<span class="tag">' + tr.icon + ' ' + tr.name + '</span>' +
        (cd.kind === 'enemy' ? '<span class="tag ' + (cd.loyalty <= 50 ? 'hot' : '') + '">충성 ' + cd.loyalty + '</span>' : '') +
        statTagsFor(['intel'], b) + '</div></div></button>';
    });
    if (cands.some(function (cd) { return cd.kind === 'enemyHidden'; })) {
      lh += '<div class="sub mnote" style="margin:6px 0 0;color:#d8a06a">🔒 <b>???</b> 적 성은 모략 → 밀정으로 파견해 성 내 장수 정보를 먼저 파악해야 등용할 수 있습니다.</div>';
    }
    var h = msplitHtml(lh, rh, { cls: 'hire' });
    openModal('등용할 인재', h, [
      { label: '뒤로', close: false, onClick: function () { closeModal(); renderPanel(); } },
      { label: '취소' }
    ]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-p].hirepick'), function (b) {
      b.onclick = function () {
        var target = b.getAttribute('data-p');
        closeModal();
        pickOfficer('등용 사자로 나설 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
          hireTre = null;
          showRecruit(target, name);
        }, 'hire');
      };
    });
  }

  function showRecruit(target, envoy) {
    var o = SG3Engine.officerObj(st, target);
    if (!o) return;
    var vault = SG3Engine.vaultOf(st);
    if (hireTre && vault.indexOf(hireTre) < 0) hireTre = null;
    if (!hireTre && vault.length) hireTre = vault[0];
    var ch = {
      persuade: SG3Engine.hireChance(st, selCity, envoy, target, 'persuade'),
      gold: SG3Engine.hireChance(st, selCity, envoy, target, 'gold'),
      treasure: hireTre ? SG3Engine.hireChance(st, selCity, envoy, target, 'treasure', hireTre) : 0
    };
    var h = artBar('hire');
    var myGold = SG3Engine.citiesOf(st, st.playerFaction).reduce(function (a, c) { return a + c.gold; }, 0);
    var canGold = myGold >= SG3Engine.COSTS.GOLD_HIRE_GOLD;
    var tso = st.officers[target] || {};
    var foreign = !!(tso.status === 'active' && tso.faction && tso.faction !== st.playerFaction);
    h += '<div class="row" style="align-items:flex-start">' + por(target, 'md') +
      '<div class="grow"><div class="nm">' + esc(target) + ' <span class="tag' + (foreign ? ' hot' : '') + '">' +
      (foreign ? esc(tso.city || '') + ' 소속 · 충성 ' + tso.loyalty : '재야의 인재') + '</span></div>' +
      '<div class="sub">' + (foreign ? esc(tso.city || '') + '의 장수 — 빼내오면 그 나라와의 사이가 나빠진다' : esc(selCity) + '에 숨어 있다') +
      ' · 사자 ' + esc(envoy) + '</div>' + statTagsFor(['intel'], o) + '</div></div>';
    h += '<div class="sub" style="margin:6px 0 8px;line-height:1.6">등용 방법을 고른다. 성공률은 <b>사자의 매력·정치</b>와 ' +
      (foreign ? '<b>대상의 충성</b>·지력' : '<b>대상의 지력</b>') + '으로 정해진다.</div>';
    h += '<div class="hirem">';
    h += '<button class="hireb" data-hm="persuade"><b>설득</b><i>무료 · 말로 권한다</i><span>성공 ' + ch.persuade + '%</span></button>';
    h += '<button class="hireb' + (canGold ? '' : ' off') + '" data-hm="gold"><b>금 제공</b><i>금 ' + SG3Engine.COSTS.GOLD_HIRE_GOLD +
      (canGold ? ' · 성공률 +' + SG3Engine.HIRE_GOLD_BONUS : ' · 금이 모자란다(보유 ' + fmt(myGold) + ')') +
      '</i><span>성공 ' + ch.gold + '%</span></button>';
    h += '<button class="hireb' + (hireTre ? '' : ' off') + '" data-hm="treasure"><b>보물 증정</b><i>' +
      (hireTre ? '성공률 +' + SG3Engine.HIRE_TREASURE_BONUS + ' · 성공하면 그 장수 것' : '보물고가 비었다') +
      '</i><span>' + (hireTre ? '성공 ' + ch.treasure + '%' : '—') + '</span></button>';
    /* 68차 — 설전 도전: 바로 확률 판정 대신 3합 카드 설전 */
    h += '<button class="hireb" data-hd="debate"><b>💬 설전 도전</b><i>3합 설전 — 이기면 설득 성공률 +' +
      SG3Engine.DEBATE_BONUS.hire.win + '% · 대승이면 즉시 성사</i><span>지력·매력 승부</span></button>';
    h += '</div>';
    if (vault.length) {
      h += '<div class="secline2">증정할 보물 — 지금 ' + esc(hireTre || '고르지 않음') + '</div><div class="trepick">';
      vault.forEach(function (id) {
        var t = treDef(id);
        h += '<button class="trebtn' + (hireTre === id ? ' on' : '') + '" data-ht="' + esc(id) + '">' +
          t.icon + ' ' + esc(id) + '<i>' + esc(t.effects) + '</i></button>';
      });
      h += '</div>';
    }
    h += '<div class="sub" style="font-size:10.5px;color:#8d8676;margin-top:6px">금·보물을 내지 않은 설득은 무료다. 보물 증정이 실패하면 보물은 보물고로 돌아오고, 성공하면 대상 장수가 지닌다.</div>';
    openModal('등용 — ' + target, h, [{ label: '취소' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-ht]'), function (b) {
      b.onclick = function () { hireTre = b.getAttribute('data-ht'); showRecruit(target, envoy); };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-hm]'), function (b) {
      b.onclick = function () {
        var m = b.getAttribute('data-hm');
        if (m === 'treasure' && !hireTre) { toast('증정할 보물이 없다. 수색·순찰로 찾거나 포로에게서 노획하자.', 'warn'); return; }
        if (m === 'gold' && !canGold) { toast('금이 모자란다. (필요 ' + SG3Engine.COSTS.GOLD_HIRE_GOLD + '금)', 'warn'); return; }
        closeModal();
        var mTre = m === 'treasure' ? hireTre : null;
        /* 92차 — 실행 전 조언 확인 */
        advConfirm('hire', { city: selCity, officer: envoy, target: target, method: m, treasure: mTre, title: '등용 — ' + target }, function () {
          var r = SG3Engine.perform(st, 'hire', {
            city: selCity, officer: envoy, target: target,
            method: m, treasure: mTre
          });
          toast(r.msg, r.ok ? null : 'warn');
          if (r.ok) { hireTre = null; lastRes = null; }
          afterAction(r);
        });
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-hd]'), function (b) {
      b.onclick = function () {
        closeModal();
        startDebate({ kind: 'hire', envoy: envoy, target: target });
      };
    });
  }

  /* ============================================================
     포상 — 금 포상 + 보물 수여 / 회수
     ============================================================ */
  function showReward(target) {
    var o = SG3Engine.officerObj(st, target);
    if (!o) return;
    var tre = o.treasures || [];
    var vault = SG3Engine.vaultOf(st);
    var h = artBar('reward');
    h += '<div class="row" style="align-items:flex-start">' + por(target, 'md') +
      '<div class="grow"><div class="nm">' + esc(target) + ' <span class="tag">' + (isRuler(o) ? '군주' : '충성 ' + o.loyalty) + '</span></div>' +
      '<div class="sub">금 포상은 충성 +6~12 · 보물 수여는 충성 +' + SG3Engine.GIFT_LOYAL_MIN + '~' + SG3Engine.GIFT_LOYAL_MAX +
      ' · 회수는 충성 -' + SG3Engine.RECALL_LOYAL + '</div></div></div>';
    /* 금 포상 — 71차: 사자를 따로 고르지 않고, 이 성의 군주(우선) 또는 태수가 직접 수여한다 */
    var rwC = SG3Engine.COSTS.GOLD_REWARD;
    var rwEx = SG3Engine.rewardExecutor(st, selCity);
    var rwReady = !!(rwEx && rwEx.name && !rwEx.blocked && rwEx.name !== target);
    var rwExLbl = (rwEx && rwEx.name) ? (rwEx.role + ' ' + rwEx.name) : '';
    var rwWhy = '';
    if (!rwEx || !rwEx.name) rwWhy = '이 성에는 포상을 전할 군주나 태수가 없다.';
    else if (rwEx.blocked === 'acted') rwWhy = rwExLbl + '은(는) 이번 달 이미 일했다 — 포상은 군주나 태수만 할 수 있다.';
    else if (rwEx.name === target) rwWhy = '군주·태수 자신에게는 금 포상을 할 수 없다.';
    h += '<div class="secline2">금 포상 — 금 ' + rwC + ' · 명령 1</div>';
    h += '<button class="btn primary" style="width:100%" id="rw-gold"' + (rwReady ? '' : ' disabled') + '>' +
      '금 ' + rwC + ' 포상 (' + (rwExLbl ? rwExLbl + ' 직접 수여' : '태수/군주 직접 수여') + ')' +
      (rwReady && rwEx.gain ? ' · 충성 +' + rwEx.gain : '') + '</button>';
    if (rwReady) {
      h += '<div class="sub" style="margin-top:4px;font-size:10.5px;color:#9a917d" id="rw-gold-note">' +
        esc(rwExLbl) + '의 매력 ' + rwEx.charm + '으로 충성 +' + rwEx.gain + ' — 누르면 바로 수여한다.</div>';
    } else {
      h += '<div class="sub" style="margin-top:4px;font-size:10.5px;color:#e0a070" id="rw-gold-note">⚑ ' + esc(rwWhy) + '</div>';
    }
    /* 보물 수여 */
    h += '<div class="secline2">보물 수여 — 무료 · 충성 +' + SG3Engine.GIFT_LOYAL_MIN + '~' + SG3Engine.GIFT_LOYAL_MAX + '</div>';
    if (!vault.length) {
      h += '<div class="sub">보물고에 보물이 없다. 수색·순찰로 미발견 보물을 찾거나, 포로에게서 노획하라.</div>';
    } else {
      h += '<div class="trepick">';
      vault.forEach(function (id) {
        var t = treDef(id);
        h += '<button class="trebtn" data-give="' + esc(id) + '">' + t.icon + ' ' + esc(id) +
          '<i>' + esc(t.effects) + '</i></button>';
      });
      h += '</div>';
    }
    /* 보유 보물 */
    if (tre.length) {
      h += '<div class="secline2">보유 보물 ' + tre.length + ' — 회수하면 충성 -' + SG3Engine.RECALL_LOYAL + '</div><div class="trel">';
      tre.forEach(function (id) {
        var t = treDef(id);
        h += '<div class="trerow"><span class="ti">' + t.icon + '</span><div class="grow"><div class="nm">' + esc(id) +
          ' <span class="tag">' + esc(t.kind) + '</span></div><div class="sub">' + esc(t.effects) + '</div></div>' +
          '<button class="btn mini" data-take="' + esc(id) + '">회수</button></div>';
      });
      h += '</div>';
    } else {
      h += '<div class="secline2">보유 보물</div><div class="sub">아직 지닌 보물이 없다. 보물을 내리면 능력치와 충성이 오른다.</div>';
    }
    openModal('포상 — ' + target, h, [{ label: '닫기' }]);
    var gb = $('rw-gold');
    if (gb) {
      gb.onclick = function () {
        /* 71차 — 사자 선택 없이 곧바로 실행 → 중앙 결과 팝업 + 효과음 */
        if (!rwReady) { toast(rwWhy, 'warn'); return; }
        /* 92차 — 실행 전 조언 확인 (취소하면 포상 창으로 돌아간다) */
        advConfirm('reward', { city: selCity, target: target, title: '포상 — ' + target, onCancel: function () { showReward(target); } }, function () {
          closeModal();
          var r = SG3Engine.perform(st, 'reward', { city: selCity, target: target });
          toast(r.msg, r.ok ? null : 'warn');
          afterAction(r);
        });
      };
    }
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-give]'), function (b) {
      b.onclick = function () {
        var r = SG3Engine.perform(st, 'giftTreasure', { city: selCity, target: target, treasure: b.getAttribute('data-give') });
        toast(r.msg, r.ok ? null : 'warn');
        if (r.ok) { lastRes = null; renderAll(); saveGame(true); showReward(target); }
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-take]'), function (b) {
      var armed = false;
      b.onclick = function () {
        if (!armed) { armed = true; if (b.classList) b.classList.add('arm'); b.textContent = '정말 -' + SG3Engine.RECALL_LOYAL; return; }
        var r = SG3Engine.perform(st, 'recallTreasure', { city: selCity, target: target, treasure: b.getAttribute('data-take') });
        toast(r.msg, r.ok ? null : 'warn');
        if (r.ok) { lastRes = null; renderAll(); saveGame(true); showReward(target); }
      };
    });
  }

  /* ============================================================
     💎 보물 도감 — 전체 보물의 주인을 한눈에
     ============================================================ */
  function showTreasureDex() {
    var doc = SG3Engine.treasureDoc(st);
    var mine = 0, myVault = 0, unfound = 0, other = 0;
    doc.forEach(function (r) {
      if (r.status === 'unfound') unfound++;
      else if (r.status === 'vault' && r.ours) myVault++;
      else if (r.status === 'holder' && r.ours) mine++;
      else other++;
    });
    var vaultRows = doc.filter(function (r) { return r.status === 'vault' && r.ours; });
    /* 71차 — 맨 위: 우리 세력 보물고(창고 보관 중) 섹션을 먼저 따로 보여 준다 */
    var h = '<div class="vaultsec" id="tre-vault">' +
      '<div class="tresechd"><span class="ti">🏛</span><b>우리 보물고</b><span class="cnt">' + vaultRows.length + '종</span></div>';
    if (vaultRows.length) {
      h += '<div class="trepick">' + vaultRows.map(function (r) {
        return '<div class="trebtn vaultitem" data-vault="' + esc(r.id) + '">' + r.icon + ' ' + esc(r.id) +
          '<i>' + esc(r.effects) + '</i></div>';
      }).join('') + '</div>' +
        '<div class="sub">창고에 보관 중인 보물 — 포상 창에서 장수에게 수여할 수 있다 (수여하면 그 장수의 보물이 된다).</div>';
    } else {
      h += '<div class="sub">보물고가 비어 있다 — 수색·순찰로 미발견 보물을 찾거나 포로에게서 노획하면 여기에 들어온다.</div>';
    }
    h += '</div>';
    h += '<div class="trehead"><div class="nm">보물 ' + doc.length + '종</div>' +
      '<div class="sub">우리 장수 <b>' + mine + '</b> · 우리 보물고 <b>' + myVault + '</b> · 미발견 <b>' + unfound + '</b> · 그 외 <b>' + other + '</b></div></div>';
    h += '<div class="sub" style="margin:4px 0 8px;line-height:1.6;font-size:10.5px">보물은 지닌 장수의 능력치와 일기토·화계·기동·등용·외교·순찰을 올린다. ' +
      '<b>수색</b>(' + SG3Engine.TRE_SEARCH_PCT + '%)·<b>순찰</b>(' + SG3Engine.TRE_PATROL_PCT + '%)로 미발견 보물을 찾고, <b>포상</b> 창에서 수여·회수한다.</div>';
    var kinds = ['무기', '명마', '병서', '보물'];
    kinds.forEach(function (k) {
      var rows = doc.filter(function (r) { return r.kind === k; });
      if (!rows.length) return;
      h += '<div class="secline2">' + k + ' ' + rows.length + '</div>';
      rows.forEach(function (r) {
        var state, cls = '';
        if (r.status === 'holder') {
          state = esc(r.holder) + ' <span class="tag">' + esc(r.factionName) + (r.city ? ' · ' + esc(r.city) : '') + '</span>';
          cls = r.ours ? ' ours' : '';
        } else if (r.status === 'vault') {
          state = r.ours ? '<b>우리 보물고</b> — 포상으로 수여할 수 있다' : esc(r.factionName) + '군 보물고';
          cls = r.ours ? ' ours' : '';
        } else {
          state = '미발견 — 수색·순찰로 찾을 수 있다';
          cls = ' unf';
        }
        h += '<div class="trx' + cls + '">' +
          '<span class="ti">' + r.icon + '</span>' +
          '<div class="grow"><div class="nm">' + esc(r.id) + '</div>' +
          '<div class="ef">' + esc(r.effects) + '</div>' +
          '<div class="ow">' + state + '</div></div></div>';
      });
    });
    openModal('💎 보물 도감', h, [{ label: '닫기' }]);
  }

  function nameOf(act) {
    return {
      devLand: '개간을 지휘할 장수', devComm: '상업을 맡을 장수', devFlood: '치수를 맡을 장수',
      fortify: '보수를 맡을 장수',
      patrol: '순찰할 장수', recruit: '징병을 맡을 장수', train: '훈련을 맡을 장수', search: '수색할 장수'
    }[act] || '장수 선택';
  }
  function shortNameOf(act) {
    return {
      devLand: '개간', devComm: '상업', devFlood: '치수', fortify: '보수',
      patrol: '순찰', recruit: '징병', train: '훈련', search: '수색'
    }[act] || '장수';
  }

  /* 명령 결과에 어울리는 효과음 — 성격마다 다르게 울린다 (71차: 내정·군사·금전·등용·실패·클릭) */
  var CHANCE_ACTS = ['hire', 'plot', 'rumor', 'ally', 'search', 'scout', 'aid', 'joint'];
  var RESULT_OK_WORDS = ['성공', '성립', '성사', '찾아냈다', '투항', '돌아섰다'];
  var RESULT_FAIL_WORDS = ['실패', '결렬', '거절', '찾지 못', '돌아왔다'];
  var ACT_SFX = {
    devLand: 'work', devComm: 'work', devFlood: 'work', fortify: 'work', patrol: 'work',
    recruit: 'drum', train: 'drum',
    buyFood: 'coin', sellFood: 'coin', buyHorse: 'coin', buyCrossbow: 'coin', buyHeavy: 'coin',
    reward: 'coin', gift: 'coin',
    hire: 'fanfare', ally: 'fanfare', joint: 'fanfare', aid: 'fanfare',
    appoint: 'fanfare', appointAdvisor: 'fanfare', appointGeneral: 'fanfare', appointStrategist: 'fanfare', office: 'fanfare'
  };
  function resultSfx(r) {
    if (!r) return;
    if (!r.ok) { sfx('fail'); return; }
    var m = String(r.msg || '');
    var act = r.action || '';
    if (CHANCE_ACTS.indexOf(act) >= 0) {
      /* '(성공률 45%)' 같은 꼬리표는 판정에서 뺀다 — '성공'이라는 글자가 섞여 있다 */
      var mm = m.replace(/\(성공률[^)]*\)/g, '').replace(/\(충성[^)]*\)/g, '');
      var okW = false, failW = false;
      RESULT_OK_WORDS.forEach(function (w) { if (mm.indexOf(w) >= 0) okW = true; });
      RESULT_FAIL_WORDS.forEach(function (w) { if (mm.indexOf(w) >= 0) failW = true; });
      if (failW) { sfx('fail'); return; }
      if (act === 'search' && okW) { sfx('fanfare'); return; }   /* 재야 인재 발견 */
      if (ACT_SFX[act]) { sfx(ACT_SFX[act]); return; }           /* 등용·동맹·공동공격·원조 성공 → 밝은 팡파르 */
      sfx('ok');            // 수색에서 금만 얻은 경우 등 — 명령 자체는 이뤄졌다
      return;
    }
    sfx(ACT_SFX[act] || 'ok');
  }

  function afterAction(r) {
    if (!r || !r.ok) { resultSfx(r); renderPanel(); return; }
    lastRes = { act: r.action || '', msg: r.msg, officer: r.officer || null, city: selCity, chg: r.chg || [], detail: r.detail || null };
    renderAll();
    saveGame(true);
    resultSfx(r);
    flashStatChg(r.chg || []);      /* 71차 — 방금 변한 수치 반짝임 */
    showActionPop(r);               /* 71차 — 중앙 결과 팝업 (80차 3초 · [× 닫기] 또는 탭하면 즉시 닫힘) */
    advTrigger('action');           /* 84차 — 군사의 조언: 첫 명령 뒤 다음 단계 */
    /* 이동·수송 — 지도로 돌아온 순간 출발 성 → 도착 성 길목을 따라 아이콘이 달린다 (51차) */
    if (lastMarch) {
      var m = lastMarch;
      lastMarch = null;
      mapMarchFx(m.from, m.to, m.kind);
    }
  }

  function listEnemyCities(title, cb, info, opts) {
    var list = [];
    Object.keys(st.cities).forEach(function (n) {
      var c = st.cities[n];
      if (c.owner && c.owner !== st.playerFaction) list.push(c);
    });
    list.sort(function (a, b) { return tileDist(selCity, a.name) - tileDist(selCity, b.name); });
    /* 81차 — 안내/설명(info)이 있으면 왼쪽 안내 · 오른쪽 성 목록으로 나눈다 (예: 모략 설명 + 적 성 목록)
       88차 — opts.lockFog(이간)이면 미정찰 적 성을 ??? · 🔒 미정찰 로 표시한다 */
    var fogTagTxt = (opts && opts.lockFog) ? '??? · 🔒 미정찰' : '???';
    var rowsHtml = list.slice(0, 30).map(function (c) {
      var fg = fogOf(c.name);
      var q = function (v) { return fogVal(v, fg); };
      return '<button class="row" style="width:100%;text-align:left" data-e="' + c.name + '"><div class="grow"><div class="nm">' + c.name +
        ' <span class="tag">' + st.factions[c.owner].name + '</span>' +
        (fg.hidden ? ' <span class="tag fogtag">' + fogTagTxt + '</span>' : ' <span class="tag reltag ally">🔍 ' + fg.months + '개월</span>') +
        (SG3Engine.ambushOf(st, c.name) ? ' <span class="tag hot">🕸 내응 ' + esc(st.ambushes[c.name].officer) + '</span>' : '') +
        '</div><div class="sub">병력 ' + q(fmt(c.troops)) + ' · 민충 ' + q(c.order) + ' · 성문 ' + q(c.def) + '</div></div></button>';
    }).join('');
    var h = info ? msplitHtml(info, rowsHtml, { cls: 'enemycity' }) : rowsHtml;
    openModal(title, h, [{ label: '취소' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-e]'), function (b) {
      b.onclick = function () { closeModal(); cb(b.getAttribute('data-e')); };
    });
  }
  /* ---------- 53차 — 이간 대상 장수 선택 창 ----------
     적 성을 고른 뒤, 그 성에 있는 장수(군주 제외)의 이름·충성·능력치를 보고 누구를 이간질할지 직접 고른다.
     88차 — 밀정을 보내지 않은 적 성은 ??? · 🔒 미정찰 잠금 행만 보여 주고 선택할 수 없다. */
  function pickAlienateTarget(ec, cb) {
    var c = st.cities[ec];
    var locked = !SG3Engine.spyVisible(st, ec);
    var ruler = (c && c.owner && st.factions[c.owner]) ? st.factions[c.owner].ruler : null;
    var cands = SG3Engine.alienateCandidates(st, ec);
    var list = locked ? [] : cands.filter(function (cd) { return cd.kind === 'enemy' && cd.name; })
      .map(function (cd) { return SG3Engine.officerObj(st, cd.name); }).filter(Boolean);
    /* 57차 — 충성이 낮은(흔들리기 쉬운) 장수가 앞, 같으면 지력이 낮은 쪽 */
    list.sort(function (a, b) { return (a.loyalty - b.loyalty) || (a.intel - b.intel); });
    /* 81차 — 왼쪽: 모략 설명 · 오른쪽: 이간 대상 장수 목록 */
    var lh = schemeInfoHtml('plot');
    var rh = '';
    if (locked) {
      lh += '<div class="sub mnote" style="margin:2px 0 8px;line-height:1.55;color:#d8c9a4">' + esc(ec) +
        '은 아직 <b>정찰하지 않은 적 성</b>이다 — 밀정을 보내 성 내 장수 정보를 먼저 파악해야 한다.</div>';
      lh += '<div class="sub mnote" style="margin:6px 0 0;color:#d8a06a">🔒 <b>???</b> 적 성은 모략 → 밀정으로 파견해 성 내 장수 정보를 먼저 파악해야 이간할 수 있습니다.</div>';
      rh += '<div class="row pick plotpick locked" data-locked="' + esc(ec) + '" style="width:100%;text-align:left;opacity:.72">' +
        '<div class="grow"><div class="nm">??? <span class="tag">⚔ ' + esc(ec) + ' 소속</span> <span class="tag">🔒 미정찰</span></div>' +
        '<div class="sub">밀정을 파견해 성 내 장수 정보를 먼저 파악해야 합니다.</div></div></div>';
    } else {
      lh += '<div class="sub mnote" style="margin:2px 0 8px;line-height:1.55;color:#d8c9a4">' + esc(ec) +
        '의 장수 중 <b>누구를 이간질할지</b> 고른다 — 충성이 낮을수록, 지력이 낮을수록 잘 흔들린다. (군주 제외)</div>';
      list.forEach(function (o) {
        var tr = SG3.TRAITS[o.trait] || { icon: '', name: '' };
        rh += '<button class="row pick" style="width:100%;text-align:left" data-io="' + esc(o.name) + '">' +
          por(o.name, 'md') + '<div class="grow"><div class="nm">' + esc(o.name) +
          ' <span class="tag">' + tr.icon + ' ' + tr.name + '</span>' +
          '<span class="tag ' + (o.loyalty <= 40 ? 'hot' : '') + '">충성 ' + o.loyalty + '</span>' +
          statTagsFor(['intel'], o) + '</div></div></button>';
      });
      if (!list.length) rh += '<div class="empty">이 성에는 이간할 수 있는 장수가 없다 (군주 제외).</div>';
    }
    openModal('이간 대상 장수 — ' + ec, msplitHtml(lh, rh, { cls: 'plot' }), [{ label: '취소' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-io]'), function (b) {
      b.onclick = function () { closeModal(); cb(b.getAttribute('data-io')); };
    });
  }
  /* ---------- 53차 — 이간전(구호탄랑): 실행 장수 → 군주 A → 군주 B ---------- */
  function pickInstigateA(offName, inf) {
    var fs = SG3Engine.aliveFactions(st).filter(function (f) { return f.id !== st.playerFaction; });
    if (fs.length < 2) { toast('이간전을 걸 두 타국 세력이 없다.', 'warn'); return; }
    var lh = inf + '<div class="sub mnote" style="margin:2px 0 8px;line-height:1.55;color:#d8c9a4">① 먼저 <b>군주 A</b>를 고른다 — 이 군주가 다른 군주 B와 싸우게 된다.</div>';
    var rh = '';
    fs.forEach(function (f) {
      var cs = SG3Engine.citiesOf(st, f.id).length;
      var rel = SG3Engine.relOf(st, st.playerFaction, f.id);
      var al = SG3Engine.isAlly(st, st.playerFaction, f.id);
      rh += '<button class="row pick" style="width:100%;text-align:left" data-fa="' + esc(f.id) + '">' +
        '<span style="width:12px;height:12px;border-radius:50%;background:' + (f.color || '#888') + ';display:inline-block;flex:0 0 auto"></span>' +
        '<div class="grow"><div class="nm">' + esc(f.name) + ' — 군주 ' + esc(f.ruler || '?') + '</div>' +
        '<div class="sub">성 ' + cs + ' · 전력 ' + fmt(SG3Engine.power(st, f.id)) +
        ' · 우리와 ' + SG3Engine.relLabel(rel) + ' (' + rel + ')' + (al ? ' · 동맹' : '') + '</div></div></button>';
    });
    openModal('이간전 — 대상 군주 A', msplitHtml(lh, rh, { cls: 'plot' }), [{ label: '취소' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-fa]'), function (b) {
      b.onclick = function () {
        var fa = b.getAttribute('data-fa');
        closeModal();
        pickInstigateB(offName, fa, inf);
      };
    });
  }
  function pickInstigateB(offName, fa, inf) {
    var fA = st.factions[fa];
    if (!fA) return;
    var list = SG3Engine.aliveFactions(st).filter(function (f) { return f.id !== st.playerFaction && f.id !== fa; })
      .map(function (f) {
        var ca = SG3Engine.citiesOf(st, fa), cb = SG3Engine.citiesOf(st, f.id), md = 999;
        ca.forEach(function (x) {
          var px = SG3.city(x.name);
          cb.forEach(function (y) {
            var py = SG3.city(y.name);
            if (px && py) { var d = Math.hypot(px.x - py.x, px.y - py.y); if (d < md) md = d; }
          });
        });
        return { f: f, border: SG3Engine.factionsBorder(st, fa, f.id), dist: md };
      });
    /* 국경을 맞댄 군주를 앞에, 그다음 가까운 순 */
    list.sort(function (a, b) {
      if (a.border !== b.border) return a.border ? -1 : 1;
      return a.dist - b.dist;
    });
    var lh = inf + '<div class="sub mnote" style="margin:2px 0 8px;line-height:1.55;color:#d8c9a4">② <b>' + esc(fA.name) + '의 ' + esc(fA.ruler || '?') +
      '</b>와 맞붙게 할 <b>군주 B</b>를 고른다 — 국경을 맞댄 세력을 앞에 두었다.</div>';
    var rh = '';
    list.forEach(function (x) {
      var f = x.f;
      var rel = SG3Engine.relOf(st, fa, f.id);
      var al = SG3Engine.isAlly(st, fa, f.id);
      rh += '<button class="row pick" style="width:100%;text-align:left" data-fb="' + esc(f.id) + '">' +
        '<span style="width:12px;height:12px;border-radius:50%;background:' + (f.color || '#888') + ';display:inline-block;flex:0 0 auto"></span>' +
        '<div class="grow"><div class="nm">' + esc(f.name) + ' — 군주 ' + esc(f.ruler || '?') +
        (x.border ? ' <span class="tag hot">⚔ 국경 접함</span>' : ' <span class="tag">가까움</span>') +
        (al ? ' <span class="tag">동맹 — 즉시 파기</span>' : '') + '</div>' +
        '<div class="sub">성 ' + SG3Engine.citiesOf(st, f.id).length + ' · ' + esc(fA.name) + '와 ' +
        SG3Engine.relLabel(rel) + ' (' + rel + ')</div></div></button>';
    });
    if (!list.length) rh += '<div class="empty">맞붙게 할 다른 세력이 없다.</div>';
    openModal('이간전 — 맞붙게 할 군주 B', msplitHtml(lh, rh, { cls: 'plot' }), [
      { label: '뒤로', close: false, onClick: function () { closeModal(); pickInstigateA(offName, inf); } },
      { label: '취소' }
    ]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-fb]'), function (b) {
      b.onclick = function () {
        var fb = b.getAttribute('data-fb');
        closeModal();
        var fBname = st.factions[fb] ? st.factions[fb].name : '상대';
        /* 92차 — 실행 전 조언 확인 */
        advConfirm('instigate', { city: selCity, officer: offName, factionA: fa, factionB: fb, title: '이간전 — ' + fA.name + ' ⇄ ' + fBname }, function () {
          var r = SG3Engine.perform(st, 'instigate', { city: selCity, officer: offName, factionA: fa, factionB: fb });
          toast(r.msg, r.ok ? null : 'warn');
          afterAction(r);
          if (r.ok) {
            var good = r.msg.indexOf('이간전 성공') === 0;
            flashEvent('🔥 구호탄랑 · 이간전', 'plot', good ? '間' : '散', r.msg);
          }
        });
      };
    });
  }
  function tileDist(a, b) {
    var p = SG3.city(a), q = SG3.city(b);
    return Math.hypot(p.x - q.x, p.y - q.y);
  }

  function askTransport(dest) {
    var c = st.cities[selCity];
    var maxW = Math.max(0, Math.floor(c.wounded || 0));
    var trW = 0;                         /* 98차 — 부상병 동반 수송량 */
    var h = '<div class="row"><div class="grow"><div class="nm">' + selCity + ' → ' + dest + '</div>' +
      '<div class="sub">현재 금 ' + fmt(c.gold) + ' · 병량 ' + fmt(c.food) + ' · 부상병 ' + fmt(maxW) + '명</div></div></div>' +
      '<div style="display:flex;gap:8px;margin:12px 0">' +
      '<div style="flex:1"><div class="v98lbl">금</div>' +
      '<input id="tr-gold" type="number" inputmode="numeric" value="' + Math.floor(c.gold / 3) + '" style="width:100%;padding:9px;border-radius:8px;border:1px solid rgba(201,162,75,.3);background:#0b1018;color:#f0d48a;font-family:var(--f-num);font-size:15px"></div>' +
      '<div style="flex:1"><div class="v98lbl">병량</div>' +
      '<input id="tr-food" type="number" inputmode="numeric" value="' + Math.floor(c.food / 3) + '" style="width:100%;padding:9px;border-radius:8px;border:1px solid rgba(201,162,75,.3);background:#0b1018;color:#f0d48a;font-family:var(--f-num);font-size:15px"></div>' +
      '<div style="flex:1"><div class="v98lbl">병력 (예비 ' + fmt(SG3Engine.reserveOf(st, selCity)) + ')</div>' +
      '<input id="tr-troops" type="number" inputmode="numeric" value="0" style="width:100%;padding:9px;border-radius:8px;border:1px solid rgba(201,162,75,.3);background:#0b1018;color:#f0d48a;font-family:var(--f-num);font-size:15px"></div></div>' +
      /* 98차 — 부상병 100% 동반 수송 (손실 없이 고른 만큼 옮긴다) */
      '<div class="supbox v98wbox">' +
      '<div class="suph">🩹 부상병 동반 <i>(손실 없이 100% 함께 옮긴다)</i></div>' +
      (maxW > 0
        ? '<div class="suprow v98wrow"><span class="k">부상병</span>' +
          '<input id="tr-wounded" type="range" min="0" max="' + maxW + '" step="1" value="0">' +
          '<b id="tr-wounded-v">0</b></div>' +
          '<div class="supq"><button type="button" data-tw="0">0</button><button type="button" data-tw="0.5">절반</button>' +
          '<button type="button" data-tw="1">전체</button>' +
          '<span class="pct">이 성 부상병 ' + fmt(maxW) + '명</span></div>'
        : '<div class="supnote">이 성에 옮길 부상병이 없다 (0명).</div>') +
      '</div>';
    openModal('수송량', h, [{ label: '취소' }, {
      label: '수송', cls: 'primary', onClick: function () {
        var g = inputVal('tr-gold', 0);
        var f = inputVal('tr-food', 0);
        var tr = inputVal('tr-troops', 0);
        var wEl = $('tr-wounded');
        var tw = wEl ? Math.max(0, Math.min(maxW, inputVal('tr-wounded', trW))) : 0;
        /* 92차 — 실행 전 조언 확인 */
        advConfirm('transport', { city: selCity, to: dest, gold: g, food: f, troops: tr, wounded: tw, title: '수송 — ' + selCity + ' → ' + dest }, function () {
          closeModal();
          var r = SG3Engine.perform(st, 'transport', { city: selCity, to: dest, gold: g, food: f, troops: tr, wounded: tw });
          if (r.ok) lastMarch = { from: selCity, to: dest, kind: 'transport' };
          toast(r.msg); afterAction(r);
        });
      }
    }]);
    var twi = $('tr-wounded'), twl = $('tr-wounded-v');
    if (twi) twi.oninput = function () {
      trW = Math.max(0, Math.min(maxW, parseInt(twi.value, 10) || 0));
      if (twl) twl.textContent = fmt(trW);
    };
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-tw]'), function (b) {
      b.onclick = function () {
        trW = Math.round(maxW * parseFloat(b.getAttribute('data-tw')));
        if (twi) twi.value = trW;
        if (twl) twl.textContent = fmt(trW);
        Array.prototype.forEach.call($('m-body').querySelectorAll('[data-tw]'), function (x) {
          if (x.classList) x.classList.toggle('on', x === b);
        });
      };
    });
  }

  /* ---------- 이동 (51차) — 장수 여러 명 + 금·군량미 동반 이동 ----------
     명령 1회로 장수 여럿을 체크해 한 성에 모아 보낸다. 병력은 각 장수가 맡은 만큼 따라가고,
     출발 성의 금·군량미도 함께 실어 보낼 수 있다. (이동 → 목적지 → 물자) 3단계. */
  function pickMove(preset) {
    var c = st.cities[selCity];
    if (!c) return;
    var dests = (SG3.city(selCity).adj || []).filter(function (n) { return st.cities[n].owner === st.playerFaction; });
    if (!dests.length) { toast('인접한 아군 성이 없다.'); return; }
    var base = SG3Engine.officersOf(st, selCity).map(function (o) { return SG3Engine.officerObj(st, o.name); })
      .filter(function (o) { return o && o.faction === st.playerFaction; });
    if (!base.length) { toast('이 성에는 이동할 장수가 없다.'); return; }
    var sel = [];
    if (preset && base.some(function (o) { return o.name === preset; })) sel.push(preset);
    else if (base.length) sel.push(base[0].name);
    var dest = null;
    var amt = { gold: 0, food: 0, wounded: 0 };

    function selTroops() {
      var t = 0;
      sel.forEach(function (n) { t += SG3Engine.troopsOf(st, n); });
      return t;
    }
    /* 98차 — 이 성의 아군 활동 장수 전원을 골랐는가 = 옮기면 공백지가 되는가 */
    function allActiveSelected() {
      return base.length > 0 && base.every(function (o) { return sel.indexOf(o.name) >= 0; });
    }
    /* 98차 — 공백지로 바뀔 때 석방될 포로 수 */
    function heldPrisonerCount(cityName) {
      var n = 0;
      Object.keys(st.officers || {}).forEach(function (k) {
        var o = st.officers[k];
        if (o && o.status === 'prisoner' && o.prisonCity === cityName) n++;
      });
      return n;
    }
    /* ① 장수 여러 명 */
    function stepOfficers() {
      /* 59차 — 이동도 목록 위 정렬 체크를 쓴다 (능력치 무관 명령이라 '병력 보유 우선'이 특히 쓸모 있다) */
      var list = base.slice();
      if (pickSort === 'troops') list = troopFirst('move', list);
      var allOn = list.length > 0 && sel.length >= list.length;
      /* 81차 — 왼쪽 칸: 삽화 · 선택 도구 · 안내 · 선택 현황 / 오른쪽 칸: 정렬 토글 + 장수 목록 */
      var lh = artBar('move') +
        /* 80차 — 상단 [전체 선택] / [선택 해제] 토글 · 성을 완전히 비우는 전원 이동도 된다 */
        '<div class="picktools">' +
        '<button class="btn mini selall' + (allOn ? ' on' : '') + '" data-allpick="1">' + (allOn ? '선택 해제' : '전체 선택') + '</button>' +
        '<span class="sub">' + (allOn ? '전원 선택됨 — 이대로 옮기면 이 성은 공백지가 된다.' : '이 성의 장수를 모두 고른다 (전원을 옮기면 성이 공백지가 된다).') + '</span></div>' +
        '<div class="sub" style="margin:2px 0 8px;line-height:1.55;color:#d8c9a4">체크한 장수를 <b>한 번에</b> 옮긴다 (명령 1회). 병력은 장수마다 맡은 만큼 따라간다.</div>' +
        '<div class="supnote">선택 <b>' + sel.length + '명</b> · 병력 <b>' + fmt(selTroops()) + '명</b>' +
        (sel.length ? ' — ' + esc(sel[0]) + (sel.length > 1 ? ' 외 ' + (sel.length - 1) + '명' : '') : '') + '</div>';
      var rh = sortBarHtml('move', list);
      rh += '<div class="crewpick">';
      list.forEach(function (o) {
        var on = sel.indexOf(o.name) >= 0;
        var tr = SG3.TRAITS[o.trait] || { icon: '', name: '' };
        var ot = SG3Engine.troopsOf(st, o.name);
        rh += '<button class="crewrow' + (on ? ' on' : '') + '" data-p="' + esc(o.name) + '" data-pick="' + esc(o.name) + '">' +
          '<span class="cbx">' + (on ? '☑' : '☐') + '</span>' + por(o.name, 'xs') +
          '<div class="grow"><div class="nm">' + esc(o.name) + ' <span class="tag">' + tr.icon + ' ' + tr.name + '</span>' + treIcons(o.treasures) + '</div>' +
          stateLine('move', o) + '</div>' +
          '<span class="tp">' + (ot > 0 ? fmt(ot) : '미배치') + '</span></button>';
      });
      rh += '</div>';
      openModal('이동 — 함께 갈 장수', msplitHtml(lh, rh, { cls: 'move' }), [
        { label: '취소' },
        { label: '전체 해제', close: false, onClick: function () { sel = []; stepOfficers(); } },
        {
          label: '다음 ▸', cls: 'primary', close: false, onClick: function () {
            if (!sel.length) { toast('데려갈 장수를 골라라.'); return; }
            stepDest();
          }
        }
      ]);
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-pick]'), function (b) {
        b.onclick = function () {
          var n = b.getAttribute('data-pick');
          var i = sel.indexOf(n);
          if (i >= 0) sel.splice(i, 1); else sel.push(n);
          stepOfficers();
        };
      });
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-allpick]'), function (bt) {
        bt.onclick = function () {
          var all = list.length > 0 && sel.length >= list.length;
          sel = all ? [] : list.map(function (o) { return o.name; });
          stepOfficers();
        };
      });
      wireSortBar(stepOfficers);
    }
    /* ② 목적지 */
    function stepDest() {
      var h = '<div class="row"><div class="grow"><div class="nm">' + esc(sel[0]) +
        (sel.length > 1 ? ' 외 ' + (sel.length - 1) + '명' : '') + ' 이동</div>' +
        '<div class="sub">병력 ' + fmt(selTroops()) + '명 동행</div></div></div>';
      dests.forEach(function (n) {
        h += '<button class="row" style="width:100%;text-align:left" data-d="' + n + '"><div class="grow"><div class="nm">' + esc(n) + '</div>' +
          '<div class="sub">병력 ' + fmt(st.cities[n].troops) + ' · 금 ' + fmt(st.cities[n].gold) + ' · 군량 ' + fmt(st.cities[n].food) + '</div></div></button>';
      });
      openModal('이동 — 어느 성으로', h, [
        { label: '뒤로', close: false, onClick: function () { stepOfficers(); } }
      ]);
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-d]'), function (b) {
        b.onclick = function () { dest = b.getAttribute('data-d'); stepAmount(); };
      });
    }
    /* ③ 금·군량미·부상병 동반 */
    function stepAmount() {
      var maxG = Math.max(0, Math.floor(c.gold)), maxF = Math.max(0, Math.floor(c.food));
      var maxW = Math.max(0, Math.floor(c.wounded || 0));
      if (amt.wounded > maxW) amt.wounded = maxW;
      var h = '<div class="row"><div class="grow"><div class="nm">' + esc(sel[0]) +
        (sel.length > 1 ? ' 외 ' + (sel.length - 1) + '명' : '') + ' → ' + esc(dest) + '</div>' +
        '<div class="sub">' + selCity + ' 금 ' + fmt(maxG) + ' · 군량 ' + fmt(maxF) + ' · 부상병 ' + fmt(maxW) + '명</div></div></div>' +
        '<div class="supbox">' +
        '<div class="suph">🎒 함께 실어 보낼 물자 <i>(이동은 명령 1회)</i></div>' +
        '<div class="suprow"><span class="k">💰 금</span>' +
        '<input id="mv-gold" type="range" min="0" max="' + maxG + '" step="10" value="' + amt.gold + '">' +
        '<b id="mv-gold-v">' + fmt(amt.gold) + '</b></div>' +
        '<div class="supq"><button data-mg="0">0</button><button data-mg="0.25">25%</button>' +
        '<button data-mg="0.5">50%</button><button data-mg="1">최대</button></div>' +
        '<div class="suprow"><span class="k">🍚 군량</span>' +
        '<input id="mv-food" type="range" min="0" max="' + maxF + '" step="500" value="' + amt.food + '">' +
        '<b id="mv-food-v">' + fmt(amt.food) + '</b></div>' +
        '<div class="supq"><button data-mf="0">0</button><button data-mf="0.25">25%</button>' +
        '<button data-mf="0.5">50%</button><button data-mf="1">최대</button></div>' +
        /* 98차 — 부상병 100% 동반 이동 (손실 없이 고른 만큼 함께 옮긴다) */
        (maxW > 0
          ? '<div class="suprow v98wrow"><span class="k">🩹 부상병</span>' +
            '<input id="mv-wounded" type="range" min="0" max="' + maxW + '" step="1" value="' + amt.wounded + '">' +
            '<b id="mv-wounded-v">' + fmt(amt.wounded) + '</b></div>' +
            '<div class="supq"><button data-mw="0">0</button><button data-mw="0.5">절반</button>' +
            '<button data-mw="1">전체</button>' +
            '<span class="pct">이 성 부상병 ' + fmt(maxW) + '명 — 손실 없이 함께 옮긴다</span></div>'
          : '<div class="supnote">🩹 부상병 0명 — 함께 옮길 부상병이 없다.</div>') +
        '<div class="supnote">물자를 싣지 않고 장수·병력만 옮겨도 된다 (0).</div></div>';
      openModal('이동 — 물자', h, [
        { label: '뒤로', close: false, onClick: function () { stepDest(); } },
        {
          label: '이동!', cls: 'primary', onClick: function () {
            var gi = $('mv-gold'), fi = $('mv-food'), wi = $('mv-wounded');
            var g = gi ? Math.max(0, inputVal('mv-gold', amt.gold)) : amt.gold;
            var f = fi ? Math.max(0, inputVal('mv-food', amt.food)) : amt.food;
            var w = wi ? Math.max(0, Math.min(maxW, inputVal('mv-wounded', amt.wounded))) : amt.wounded;
            var from = selCity;
            var doMove = function () {
              /* 92차 — 실행 전 조언 확인 (취소하면 장수 고르기로 돌아간다) */
              advConfirm('move', { city: from, to: dest, officers: sel.slice(), gold: g, food: f, wounded: w, title: '이동 — ' + sel[0] + (sel.length > 1 ? ' 외 ' + (sel.length - 1) + '명' : '') + ' → ' + dest, onCancel: stepOfficers }, function () {
                closeModal();
                var r = SG3Engine.perform(st, 'move', { city: from, officers: sel.slice(), to: dest, gold: g, food: f, wounded: w });
                toast(r.msg || '', r.ok ? null : 'warn');
                if (r.ok) lastMarch = { from: from, to: dest, kind: 'move' };
                afterAction(r);
              });
            };
            /* 98차 — 전원 이동으로 이 성의 아군 활동 장수가 0명이 되면 공백지 전환 경고 확인창 */
            if (allActiveSelected()) {
              if (SG3Engine.citiesOf(st, st.playerFaction).length <= 1) {
                toast('마지막 영토는 비울 수 없다 — 이 성을 지킬 장수가 필요하다.', 'warn');
                return;
              }
              var prCnt = heldPrisonerCount(from);
              var leftRsv = Math.max(0, Math.floor(c.troops) - selTroops());
              var leftW = Math.max(0, maxW - w);
              var lostParts = [];
              if (leftRsv > 0) lostParts.push('예비병 ' + fmt(leftRsv) + '명');
              if (leftW > 0) lostParts.push('부상병 ' + fmt(leftW) + '명');
              var wl = '<div class="v98warnb" data-emptywarn="1">' +
                '<div class="v98warnt">⚠ 공백지 전환</div>' +
                '<div class="v98warnd">이 장수까지 이동하면 <b>' + esc(from) + '</b>이(가) 주인 없는 땅(공백지)이 됩니다.</div>' +
                '<ul class="v98warnl">' +
                '<li>' + (lostParts.length ? '남은 ' + lostParts.join('·') + '이(가) 해산됩니다.' : '남길 예비병·부상병이 없어 해산할 병력도 없습니다.') +
                  (maxW > 0 && leftW <= 0 ? ' 부상병 ' + fmt(maxW) + '명은 손실 없이 함께 옮겨진다.' : '') + '</li>' +
                (prCnt ? '<li>붙잡아 둔 포로 ' + prCnt + '명은(는) 풀려나 재야가 됩니다.</li>' : '') +
                '<li>성의 금·군량은 이 땅에 그대로 남습니다.</li>' +
                '</ul></div>';
              openModal('⚠ 공백지 전환 확인', wl, [
                { label: '취소', cls: 'off', close: false, onClick: function () { stepAmount(); } },
                { label: '이동한다', cls: 'primary', close: false, onClick: function () { doMove(); } }
              ], false);
              return;
            }
            doMove();
          }
        }
      ]);
      var gi2 = $('mv-gold'), fi2 = $('mv-food'), gl = $('mv-gold-v'), fl = $('mv-food-v');
      if (gi2) gi2.oninput = function () { amt.gold = Math.max(0, parseInt(gi2.value, 10) || 0); if (gl) gl.textContent = fmt(amt.gold); };
      if (fi2) fi2.oninput = function () { amt.food = Math.max(0, parseInt(fi2.value, 10) || 0); if (fl) fl.textContent = fmt(amt.food); };
      var wi2 = $('mv-wounded'), wl2 = $('mv-wounded-v');
      if (wi2) wi2.oninput = function () { amt.wounded = Math.max(0, Math.min(maxW, parseInt(wi2.value, 10) || 0)); if (wl2) wl2.textContent = fmt(amt.wounded); };
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-mg]'), function (b) {
        b.onclick = function () { amt.gold = Math.round(maxG * parseFloat(b.getAttribute('data-mg'))); stepAmount(); };
      });
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-mf]'), function (b) {
        b.onclick = function () { amt.food = Math.round(maxF * parseFloat(b.getAttribute('data-mf'))); stepAmount(); };
      });
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-mw]'), function (b) {
        b.onclick = function () { amt.wounded = Math.round(maxW * parseFloat(b.getAttribute('data-mw'))); stepAmount(); };
      });
    }
    stepOfficers();
  }

  /* ---------- 세율 ---------- */
  function showTax() {
    if (!selCity || !st || !st.cities[selCity] || st.cities[selCity].owner !== st.playerFaction) {
      toast('우리 성에서만 세율을 정할 수 있다.');
      return;
    }
    var c = st.cities[selCity];
    var fr = SG3Engine.factionRateOf(st);
    var cr = c.taxRate;
    var er = SG3Engine.taxRateOf(st, selCity);
    var h = '<div class="sub" style="margin-bottom:8px;line-height:1.6">세율이 높으면 <b>1월 금 · 7월 쌀</b> 수입이 비례해 늘지만 매달 <b>민충</b>이 떨어진다. 민충 30 이하가 되면 민란이 일어난다.</div>';
    h += '<div class="secline2">나라 세율 — 모든 성</div><div class="taxbtns">';
    SG3Engine.TAX_STEPS.forEach(function (r) {
      h += '<button class="taxbtn' + (fr === r ? ' on' : '') + '" data-fr="' + r + '">' + SG3Engine.taxLabel(r) + '<i>' + r + '%</i></button>';
    });
    h += '</div>';
    h += '<div class="secline2">' + esc(selCity) + ' 세율 — 이 성만</div><div class="taxbtns">';
    SG3Engine.TAX_STEPS.forEach(function (r) {
      h += '<button class="taxbtn' + (cr === r ? ' on' : '') + '" data-cr="' + r + '">' + SG3Engine.taxLabel(r) + '<i>' + r + '%</i></button>';
    });
    h += '<button class="taxbtn' + (cr === null || cr === undefined ? ' on' : '') + '" data-inh="1">나라 따름<i>' + fr + '%</i></button>';
    h += '</div>';
    var pv0 = SG3Engine.taxPreview(st, selCity);
    h += '<div class="taxprev"><div class="hd">' + esc(selCity) + ' 수입 예상 — 인구 ' + fmtPop(pv0.pop) + ' (계수 ×' + pv0.popFactor + ')</div>' +
      '<div class="pr hdrow"><span>세율</span><span>1월 금</span><span>7월 쌀</span><span>민충/달</span></div>';
    SG3Engine.TAX_STEPS.forEach(function (r) {
      var pv = SG3Engine.taxPreview(st, selCity, r);
      h += '<div class="pr' + (er === r ? ' on' : '') + '"><span>' + r + '%</span><span>' + fmt(pv.gold) + '</span><span>' + fmt(pv.food) + '</span><span>' + (pv.order > 0 ? '+' : '') + pv.order + '</span></div>';
    });
    h += '</div>';
    h += '<div class="sub" style="font-size:10.5px;color:#8d8676;margin-top:6px">세율 변경은 행동을 쓰지 않는다. 성 개별 세율은 나라 세율보다 우선한다.</div>';
    openModal('세율 — ' + selCity, h, [{ label: '닫기' }]);
    var applyTax = function (params) {
      /* 92차 — 실행 전 조언 확인 */
      var trRate = params.inherit ? SG3Engine.taxRateOf(st, selCity) : params.rate;
      advConfirm('tax', { city: selCity, scope: params.scope, rate: trRate, title: '세율 — ' + (params.scope === 'faction' ? '나라 전체 ' + trRate + '%' : selCity + ' ' + (params.inherit ? '(나라 따름 ' + trRate + '%)' : trRate + '%')), onCancel: showTax }, function () {
        var r = SG3Engine.perform(st, 'tax', params);
        toast(r.msg);
        if (!r.ok) return;
        lastRes = null;
        renderAll();
        saveGame(true);
        showTax();
      });
    };
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-fr]'), function (b) {
      b.onclick = function () { applyTax({ city: selCity, scope: 'faction', rate: parseInt(b.getAttribute('data-fr'), 10) }); };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-cr]'), function (b) {
      b.onclick = function () { applyTax({ city: selCity, scope: 'city', rate: parseInt(b.getAttribute('data-cr'), 10) }); };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-inh]'), function (b) {
      b.onclick = function () { applyTax({ city: selCity, scope: 'city', rate: SG3Engine.TAX_DEFAULT, inherit: true }); };
    });
  }

  /* ---------- 79차 — 원군 요청 선택 상자 (방어 경보 · 출진 화면 공용) ----------
     reinforceCandidates(st, probe, side) 로 인접 아군·동맹 성의 원군 후보를 받아,
     "📣 인접 성(…)에 원군을 요청하시겠습니까?" 안내와 함께 어느 성에서 부를지 고르게 한다. */
  function preBattleCandidates(from, to, attackerFid, defenderFid, side) {
    if (!SG3Battle.reinforceCandidates) return [];
    return SG3Battle.reinforceCandidates(st, { from: from, to: to, attacker: attackerFid, defender: defenderFid, units: [] }, side);
  }
  function reinfHtml(cands, pick) {
    if (!cands || !cands.length) return '';
    var names = cands.map(function (c) { return c.city; }).join(' · ');
    var h = '<div class="reinfbox" data-reinfbox="1">' +
      '<div class="reinfhead">📣 인접 성(<b>' + esc(names) + '</b>)에 원군을 요청하시겠습니까?</div>' +
      '<div class="reinfopts">' +
      '<button type="button" class="reinfopt' + (pick ? '' : ' on') + '" data-reinf="">원군 없음</button>';
    cands.forEach(function (c) {
      h += '<button type="button" class="reinfopt' + (pick === c.city ? ' on' : '') + '" data-reinf="' + esc(c.city) + '">' +
        '<span class="reinftop"><b>🚩 ' + esc(c.city) + '</b>' + (c.ally ? ' <span class="tag">🤝 동맹</span>' : '') + '</span>' +
        '<span class="reinfmeta">' + esc((c.officers || []).join('·')) + ' · ' + fmt(c.troops) + '명</span></button>';
    });
    h += '</div>' +
      '<div class="reinfnote">원군은 ' + SG3Battle.REINF_MIN_DELAY + '~' + SG3Battle.REINF_MAX_DELAY +
      '합 뒤 합류해 함께 싸우고, 전투가 끝나면 제 성으로 돌아간다(손실·부상병은 그 성에 남는다).</div>' +
      '<div class="reinfsel" data-reinfsel="1">' +
      (pick ? '🚩 ' + esc(pick) + '에서 원군을 보낸다 — 원군이 합류하면 전투 결과에 반영된다.' : '원군 없이 싸운다.') + '</div></div>';
    return h;
  }
  function wireReinfPicker(pickRef) {
    var mb = $('m-body');
    var box = mb ? mb.querySelector('[data-reinfbox]') : null;
    if (!box) return;
    var sel = box.querySelector('[data-reinfsel]');
    Array.prototype.forEach.call(box.querySelectorAll('.reinfopt'), function (b) {
      b.onclick = function () {
        pickRef.pick = b.getAttribute('data-reinf') || null;
        Array.prototype.forEach.call(box.querySelectorAll('.reinfopt'), function (x) {
          if (x.classList) x.classList.toggle('on', x === b);
        });
        if (sel) sel.textContent = pickRef.pick
          ? '🚩 ' + pickRef.pick + '에서 원군을 보낸다 — 원군이 합류하면 전투 결과에 반영된다.'
          : '원군 없이 싸운다.';
      };
    });
  }
  /* 개전 안내 한 줄 — 공방 상황 문구 */
  function battleCallLine(side, atkFid, defFid, to) {
    var an = (st.factions[atkFid] && st.factions[atkFid].name) || '적';
    var dn = (st.factions[defFid] && st.factions[defFid].name) || '수비';
    if (side === 'def') return '⚔️ ' + an + '군이 ' + to + '을(를) 향해 총공세를 개시했다!';
    return '⚔️ ' + an + '군이 ' + to + '을(를) 향해 총공세를 개시했다! <span class="bsub">(' + dn + '군 수비)</span>';
  }

  /* ---------- 출진 ---------- */
  function showSortie() {
    var c = st.cities[selCity];
    var dests = SG3.city(selCity).adj.filter(function (n) {
      var t = st.cities[n];
      return t.owner !== st.playerFaction;
    });
    if (!dests.length) { toast('인접한 적 성이 없다.'); return; }
    var h = artBar('sortie') + '<div class="row"><div class="grow"><div class="sub">' + selCity + ' 병력 ' + fmt(c.troops) + ' · 병량 ' + fmt(c.food) + ' (출진 비용 병량 ' + fmt(SG3Engine.C.FOOD_SORTIE) + ')</div></div></div>';
    dests.forEach(function (n) {
      var t = st.cities[n];
      var own = t.owner ? st.factions[t.owner] : null;
      var fg = fogOf(n);
      var q = function (v) { return fogVal(v, fg); };
      h += '<button class="row" style="width:100%;text-align:left" data-s="' + n + '"><div class="grow">' +
        '<div class="nm">' + n + ' ' + (own ? '<span class="tag hot">' + own.name + '</span>' : '<span class="tag">무소속</span>') +
        (fg.hidden ? ' <span class="tag fogtag">???</span>' : (fg.months > 0 ? ' <span class="tag reltag ally">🔍 ' + fg.months + '개월</span>' : '')) +
        (SG3Engine.ambushOf(st, n) ? ' <span class="tag hot">🕸 내응 ' + esc(st.ambushes[n].officer) + ' — 성문이 열린다</span>' : '') + '</div>' +
        '<div class="sub">병력 ' + q(fmt(t.troops)) + ' · 훈련 ' + q(cityTrainTxt(n)) + ' · 성문 ' + q(t.def) + ' · 민충 ' + q(t.order) + '</div></div>' +
        '<div class="statsline"><span>' + (own && SG3Engine.isAlly(st, st.playerFaction, t.owner) ? '동맹' : '출진') + '</span></div></button>';
    });
    if (dests.some(function (n) { return fogOf(n).hidden; })) {
      h += '<div class="fogline">🔍 병력이 <b>???</b> 인 성은 모략 → 밀정으로 미리 살펴보라 (6개월 공개).</div>';
    }
    openModal(selCity + '에서 출진', h, [{ label: '취소' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-s]'), function (b) {
      b.onclick = function () {
        var to = b.getAttribute('data-s');
        closeModal();
        chooseUnits(to);
      };
    });
  }

  /* ---------- 출진 부대 편성 + 군자금·군량 지참 (51차) ----------
     고전 턴제 전략처럼 "군자금을 얼마나 가지고 가겠습니까"를 묻는다.
     군자금(금)은 반란·회유에, 군량(쌀)은 전투 중 1개월(10합)마다 병력에 비레해 준다. */
  function chooseUnits(to) {
    var c = st.cities[selCity];
    var offs = SG3Engine.officersOf(st, selCity).map(function (o) { return SG3Engine.officerObj(st, o.name); }).filter(Boolean);
    if (!offs.length) { toast('출진할 장수가 없다.'); return; }
    /* 79차 — 출진/개전 화면: 인접 아군·동맹 성의 원군 후보 */
    var defFid0 = st.cities[to] ? st.cities[to].owner : null;
    var preCands = preBattleCandidates(selCity, to, st.playerFaction, defFid0, 'atk');
    var reinfPick = { pick: null };
    var picked = {};
    offs.slice(0, 5).forEach(function (o) { if (SG3Engine.troopsOf(st, o.name) > 0) picked[o.name] = true; });
    if (!Object.keys(picked).length) offs.slice(0, 5).forEach(function (o) { picked[o.name] = true; });
    /* 57차 — 목록은 그 명령에 쓰는 능력치(무력·지력) 높은 순으로 보여 준다.
       기본 5부대 선택은 예전 그대로(성 장수 순서) 둔다 — 판이 바뀌지 않게. */
    var shown = sortByKeyStat('sortie', offs);
    var sup = null;                 // { gold, food } — 직접 손대기 전에는 추천량을 따라간다
    var supTouched = false;
    /* 81차 — 세로 모드 2단계: 1 = 지참 물자·원군 옵션, 2 = 부대 편성(장수 목록). 가로에서는 좌·우 2단으로 둘 다 보인다 */
    var step = 1;
    function suggest() {
      var s = SG3Engine.sortieSuggest(st, selCity, Object.keys(picked));
      if (!supTouched) sup = { gold: s.gold, food: s.food };
      sup.maxGold = s.maxGold; sup.maxFood = s.maxFood; sup.needFood = s.needFood; sup.troops = s.troops;
      sup.gold = Math.min(sup.gold, s.maxGold);
      sup.food = Math.min(sup.food, s.maxFood);
      return sup;
    }
    function supHtml(s) {
      var pctGold = s.maxGold ? Math.round(s.gold / s.maxGold * 100) : 0;
      var pctFood = s.maxFood ? Math.round(s.food / s.maxFood * 100) : 0;
      var h = '<div class="supbox">' +
        '<div class="suph">🎒 지참 물자 — 전쟁에 가져갈 몫 <i>(성 금 ' + fmt(c.gold) + ' · 군량 ' + fmt(c.food) + ')</i></div>' +
        '<div class="suprow"><span class="k">💰 군자금</span>' +
        '<input id="sup-gold" type="range" min="0" max="' + Math.max(0, s.maxGold) + '" step="1" value="' + s.gold + '">' +
        '<b id="sup-gold-v">' + fmt(s.gold) + '</b></div>' +
        '<div class="supq" data-q="gold"><button data-qg="0">0</button><button data-qg="0.25">25%</button>' +
        '<button data-qg="0.5">50%</button><button data-qg="1">최대</button>' +
        '<span class="pct">' + pctGold + '% · 반란 +' + Math.round(SG3Engine.C.REVOLT_GOLD / 8) + ' / 회유 ' + SG3Engine.C.BRIBE_GOLD + '금</span></div>' +
        '<div class="suprow"><span class="k">🍚 군량</span>' +
        /* 87차 — 슬라이더 단위를 1석으로 맞춰 표시값·슬라이더값·실제 지참량을 정확히 일치시킨다 */
        '<input id="sup-food" type="range" min="0" max="' + Math.max(0, s.maxFood) + '" step="1" value="' + s.food + '">' +
        '<b id="sup-food-v">' + fmt(s.food) + '</b></div>' +
        '<div class="supq" data-q="food"><button data-qf="0">0</button><button data-qf="0.25">25%</button>' +
        '<button data-qf="0.5">50%</button><button data-qf="1">최대</button>' +
        '<span class="pct">' + pctFood + '% · 권장 ' + fmt(s.needFood) + '</span></div>' +
        '<div class="supnote">10합 = 1개월 — 한 달마다 생존 병력 1,000명당 군량 ' + SG3Engine.C.FOOD_PER_MONTH + '가 준다. 군량이 바닥나면 매 턴 <b>사기 -15 · 병력 이탈</b>, 이기면 남은 군자금·군량은 점령한 성에 들어간다.</div>' +
        '</div>';
      return h;
    }
    function draw() {
      var reserve = SG3Engine.reserveOf(st, selCity);
      var selTroops = 0;
      Object.keys(picked).forEach(function (n) { selTroops += SG3Engine.troopsOf(st, n); });
      var s = suggest();
      /* 81차 — 왼쪽 칸: 돌진 삽화 · 개전 안내 · 원군 선택 · 지참 물자 */
      var lh = '<div class="artbar chargebar">' + SG3Portrait.art('charge') + '</div>' +
        '<div class="battlecall">' + battleCallLine('atk', st.playerFaction, defFid0, to) + '</div>' +
        advBattleNoteHtml() +
        reinfHtml(preCands, reinfPick.pick) + supHtml(s);
      /* 81차 — 오른쪽 칸: 부대 설명 + 정렬 토글 + 장수 목록 */
      var rh = '<div class="sub" style="margin-bottom:6px">최대 5부대. 각 장수가 맡은 병력을 이끌고 나간다. ' +
        '(예비 ' + fmt(reserve) + ' · 출진 병력 <b style="color:#f0d48a">' + fmt(selTroops) + '</b>)</div>';
      /* 59차 — 목록 위 정렬 체크 (능력치순 → 병력 보유 우선) */
      var order = pickSort === 'troops' ? troopFirst('sortie', shown) : shown;
      rh += sortBarHtml('sortie', order);
      order.forEach(function (o) {
        var tr = SG3.TRAITS[o.trait] || { icon: '', name: '' };
        rh += '<button class="row pick" style="width:100%;text-align:left" data-u="' + esc(o.name) + '">' +
          por(o.name, 'md') +
          '<div class="grow"><div class="nm">' + esc(o.name) + ' <span class="tag">' + tr.icon + tr.name + '</span> <span class="tag">' + (o.weapon || '보병') + '</span>' + keyStatTags('sortie', o) + '</div>' +
          stateLine('sortie', o) +
          '</div>' +
          '<span style="font-size:16px;color:' + (picked[o.name] ? '#f0d48a' : '#555') + '">' + (picked[o.name] ? '●' : '○') + '</span></button>';
      });
      var h = msplitHtml(lh, rh, { cls: 'sortie wide-left-40', step: step });
      var footBtns = [
        { label: '◀ 이전', cls: 'only-narrow step2only', close: false, onClick: function () { step = 1; draw(); } },
        { label: '취소' }, {
        label: '예비 배분', close: false, onClick: function () {
          var names = Object.keys(picked);
          if (!names.length) { toast('부대를 편성하라.'); return; }
          var r = SG3Engine.perform(st, 'assign', { city: selCity, mode: 'reserve', officers: names });
          toast(r.msg);
          if (r.ok) { renderAll(); saveGame(true); }
          draw();
        }
      }];
      /* 79차 — 원군 후보가 있으면 [⚡ 자동전투] 선택지를 함께
         (양쪽 다 AI가 싸우고, 고른 원군이 실제 합류·정산된다. 결과는 요약 창으로) */
      if (preCands.length) {
        footBtns.push({
          label: '⚡ 자동전투', close: false, onClick: function () {
            var names = Object.keys(picked);
            if (!names.length) { toast('부대를 편성하라.'); return; }
            var tot = 0;
            names.forEach(function (n) { tot += SG3Engine.troopsOf(st, n); });
            if (tot < 2000) { toast('이끌고 갈 병력이 2,000 미만이다. [예비 배분]으로 병력을 맡겨라.'); return; }
            var gi = $('sup-gold'), fi = $('sup-food');
            var g = gi ? Math.max(0, inputVal('sup-gold', sup ? sup.gold : 0)) : (sup ? sup.gold : 0);
            var f = fi ? Math.max(0, inputVal('sup-food', sup ? sup.food : 0)) : (sup ? sup.food : 0);
            var pick = reinfPick.pick;
            /* 92차 — 출진 전 조언 확인 (취소하면 부대 편성 창으로 돌아간다) */
            advConfirm('sortie', { city: selCity, to: to, officers: names, gold: g, food: f, auto: true, title: '출진 — ' + to + ' 공략', onCancel: draw }, function () {
              closeModal();
              autoSortieBattle(selCity, to, names, { gold: g, food: f }, pick);
            });
          }
        });
      }
      footBtns.push({
        label: '출진!', cls: 'danger', onClick: function () {
          var names = Object.keys(picked);
          if (!names.length) { toast('부대를 편성하라.'); return; }
          var tot = 0;
          names.forEach(function (n) { tot += SG3Engine.troopsOf(st, n); });
          if (tot < 2000) { toast('이끌고 갈 병력이 2,000 미만이다. [예비 배분]으로 병력을 맡겨라.'); return; }
          var gi = $('sup-gold'), fi = $('sup-food');
          var g = gi ? Math.max(0, inputVal('sup-gold', sup ? sup.gold : 0)) : (sup ? sup.gold : 0);
          var f = fi ? Math.max(0, inputVal('sup-food', sup ? sup.food : 0)) : (sup ? sup.food : 0);
          /* 92차 — 출진 전 조언 확인 (취소하면 부대 편성 창으로 돌아간다) */
          advConfirm('sortie', { city: selCity, to: to, officers: names, gold: g, food: f, title: '출진 — ' + to + ' 공략', onCancel: draw }, function () {
            closeModal();
            startBattle(selCity, to, names, 'atk', st.playerFaction, false, { gold: g, food: f }, reinfPick.pick);
          });
        }
      });
      footBtns.push({ label: '다음 ▶', cls: 'only-narrow step1only', close: false, onClick: function () { step = 2; draw(); } });
      openModal(to + ' 공략 부대 편성', h, footBtns);
      wireReinfPicker(reinfPick);
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-u]'), function (b) {
        b.onclick = function () {
          var n = b.getAttribute('data-u');
          if (picked[n]) delete picked[n];
          else {
            if (Object.keys(picked).length >= 5) { toast('부대는 5개까지다.'); return; }
            picked[n] = true;
          }
          draw();
        };
      });
      wireSortBar(draw);
      wireSupInputs(draw);
    }
    function wireSupInputs(redraw) {
      var gi = $('sup-gold'), fi = $('sup-food');
      var gl = $('sup-gold-v'), fl = $('sup-food-v');
      if (gi) {
        gi.oninput = function () {
          supTouched = true;
          sup.gold = Math.max(0, Math.min(sup.maxGold, parseInt(gi.value, 10) || 0));
          if (gl) gl.textContent = fmt(sup.gold);
        };
      }
      if (fi) {
        fi.oninput = function () {
          supTouched = true;
          sup.food = Math.max(0, Math.min(sup.maxFood, parseInt(fi.value, 10) || 0));
          if (fl) fl.textContent = fmt(sup.food);
        };
      }
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-qg]'), function (b) {
        b.onclick = function () {
          supTouched = true;
          var r = parseFloat(b.getAttribute('data-qg'));
          sup.gold = Math.round(sup.maxGold * r);
          redraw();
        };
      });
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-qf]'), function (b) {
        b.onclick = function () {
          supTouched = true;
          var r = parseFloat(b.getAttribute('data-qf'));
          sup.food = Math.round(sup.maxFood * r);
          redraw();
        };
      });
    }
    draw();
  }

  /* ---------- 병력 배치 (75차 — 고전 금테 창 · 장수 카드 목록 → 장수별 자릿수 편성 창) ----------
     1단계(showAssign): 성 장수 카드 목록 — 초상·이름·직위·병과·현재/상한 게이지(74차 3구간 유지).
     2단계(showAssignOfficer): 장수 한 명의 병력을 일·십·백·천·만 자릿수 단위로 조절한다. */
  function showAssign() {
    var c = st.cities[selCity];
    var offs = SG3Engine.officersOf(st, selCity).filter(function (o) { return o.faction === st.playerFaction; });
    if (!offs.length) { toast('이 성에는 병력을 맡길 장수가 없다.'); return; }
    var total = Math.round(c.troops), reserve = SG3Engine.reserveOf(st, selCity);
    var h = '<div class="asghead"><div class="grow"><div class="nm">' + esc(selCity) + ' 병력</div>' +
      '<div class="sub">총 <b>' + fmt(total) + '</b> · 남은 예비 <b>' + fmt(reserve) + '</b></div></div>' +
      '<div class="asgb"><button class="btn" data-a="even">균등 배분</button>' +
      '<button class="btn" data-a="withdraw">전원 회수</button></div></div>';
    h += '<div class="asgnote">장수 카드를 누르면 그 장수의 병력을 자릿수(<b>일·십·백·천·만</b>) 단위로 맡길 수 있다. 게이지는 <b style="color:#c9a24b">현재 병력</b> · <b style="color:#8fd6a0">배정 가능</b> · <b style="color:#7d8496">예비 없음</b> 구간을 직위별 상한 기준으로 보여 준다. 행동은 쓰지 않는다.</div>';
    offs.forEach(function (o) {
      var t = SG3Engine.troopsOf(st, o.name);
      var cap = SG3Engine.officerCap(st, o.name);          /* 74차 — 직위별 실제 최대 병력 상한 */
      var gmax = Math.max(cap, t);                        /* 게이지 끝 — 옛 세이브로 상한을 넘겨 맡고 있으면 그 값까지 */
      var availMax = Math.min(gmax, t + reserve);         /* 실제 배치 가능한 상한 (상한·예비 중 작은 쪽) */
      var pCur = gmax > 0 ? Math.round(t / gmax * 1000) / 10 : 0;
      var pCan = gmax > 0 ? Math.round(Math.max(0, availMax - t) / gmax * 1000) / 10 : 0;
      var post = SG3Engine.postLabels(st, o.name).join('·');
      h += '<button class="asgrow asgcard" data-edit="' + esc(o.name) + '">' + por(o.name, 'sm') +
        '<div class="grow"><div class="nm">' + esc(o.name) +
        ' <span class="tag">' + (o.weapon || '보병') + '</span>' +
        ' <span class="tag post">' + esc(post) + '</span>' +
        (o.acted ? ' <span class="tag">행동완료</span>' : '') + '</div>' +
        '<div class="asgmeter" aria-hidden="true"><i class="mcur" style="width:' + pCur + '%"></i>' +
        '<i class="mcan" style="width:' + pCan + '%"></i></div>' +
        '<div class="sub">병력 <b class="asgnum">' + fmt(t) + '</b> / 상한 <b>' + fmt(cap) + '</b>' +
        (availMax > t ? ' · 배정 가능 <b class="ascan">+' + fmt(availMax - t) + '</b>' : '') +
        (t > cap ? ' <span style="color:#e0a070">(상한 초과 보유)</span>' : '') + '</div></div>' +
        '<span class="asgmore">편성 ▶</span></button>';
    });
    openModal('병력 배치 — ' + selCity, h, [{ label: '닫기' }]);
    function apply(params) {
      /* 92차 — 실행 전 조언 확인 */
      advConfirm('assign', { city: selCity, mode: params.mode, target: params.target, value: params.value, title: '병력 배치 — ' + selCity, onCancel: showAssign }, function () {
        var r = SG3Engine.perform(st, 'assign', params);
        if (r.ok) {
          renderTop(); renderMap(); renderPanel(); saveGame(true);
          toast(r.msg);
        } else toast(r.msg, 'warn');
        showAssign();
      });
    }
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-edit]'), function (b) {
      b.onclick = function () { showAssignOfficer(b.getAttribute('data-edit')); };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-a]'), function (b) {
      b.onclick = function () { apply({ city: selCity, mode: b.getAttribute('data-a') }); };
    });
  }
  /* 75차 — 2단계: 장수 한 명의 병력 편성 창 (자릿수 단위 일·십·백·천·만 조절 · 절반/최대 · 슬라이더 연동) */
  function showAssignOfficer(name) {
    var c = st.cities[selCity];
    if (!c) return;
    var o = SG3Engine.officerObj(st, name);
    if (!o || o.city !== selCity || o.faction !== st.playerFaction || o.status !== 'active') {
      toast('이 성의 장수가 아니다.'); showAssign(); return;
    }
    var t = SG3Engine.troopsOf(st, name);
    var cap = SG3Engine.officerCap(st, name);
    var gmax = Math.max(cap, t);
    var reserve = SG3Engine.reserveOf(st, selCity);
    var availMax = Math.min(gmax, t + reserve);
    var val = Math.min(t, availMax);
    var unit = 100;                                   /* 기본 단위 — 백 */
    var UNITS = [[1, '일'], [10, '십'], [100, '백'], [1000, '천'], [10000, '만']];
    var post = SG3Engine.postLabels(st, name).join('·');
    function pct(a) { return gmax > 0 ? Math.round(a / gmax * 1000) / 10 : 0; }
    var h = '<div class="asg2" data-officer="' + esc(name) + '">' +
      '<div class="asg2-who">' + por(name, 'md') +
        '<div class="grow"><div class="nm">' + esc(name) + ' <span class="tag">' + (o.weapon || '보병') + '</span>' +
        ' <span class="tag post">' + esc(post) + '</span></div>' +
        '<div class="sub">' + esc(selCity) + ' · 병력 <b class="asgnum asg2-troops">' + fmt(t) + '</b> / 상한 <b>' + fmt(cap) + '</b></div></div></div>' +
      '<div class="asg2-q">\'' + esc(name) + '\'의 병사를 몇 명으로 하겠습니까? ' +
        '<span class="asg2-rsv">(남은 예비 병력: <b class="asg2-rsvn">' + fmt(reserve) + '</b>)</span></div>' +
      '<div class="asg2-line"><div class="asg2-lbl">병사 <span class="asg2-meta">(현재 <b class="asg2-t">' + fmt(t) + '</b> / 상한 <b class="asg2-cap">' + fmt(cap) + '</b>' +
        ' · 배정 가능 최대 <b class="asg2-avmax">' + fmt(availMax) + '</b>)</span></div>' +
        '<div class="asg2-quick"><button class="abtn green" data-q="half">절반</button>' +
        '<button class="abtn blue" data-q="max">최대</button></div></div>' +
      '<div class="asg2-unitrow">' + UNITS.map(function (u) {
        return '<button class="abtn unit' + (u[0] === unit ? ' on' : '') + '" data-unit="' + u[0] + '">' + u[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="asg2-steprow"><button class="abtn minus" data-dir="-1" aria-label="줄이기">−</button>' +
        '<div class="asg2-valbox"><span class="asg2-val" id="asg2-val">' + fmt(val) + '</span>' +
        '<span class="asg2-unitnow">단위 <b>' + fmt(unit) + '</b></span></div>' +
        '<button class="abtn plus" data-dir="1" aria-label="늘리기">+</button></div>' +
      '<input type="range" class="asg2-range" data-s="' + esc(name) + '" min="0" max="' + gmax + '" step="1" value="' + val + '"' +
        ' style="background:linear-gradient(to right,#c9a24b 0%,#c9a24b ' + pct(val) + '%,rgba(143,214,160,.55) ' + pct(val) + '%,rgba(143,214,160,.55) ' + pct(availMax) + '%,rgba(120,128,148,.28) ' + pct(availMax) + '%,rgba(120,128,148,.28) 100%)">' +
      '<div class="asgmeter asg2-meter" aria-hidden="true"><i class="mcur" style="width:' + pct(val) + '%"></i>' +
        '<i class="mcan" style="width:' + pct(Math.max(0, availMax - val)) + '%"></i></div>' +
      '<div class="asg2-foot">' + (availMax <= t ? '예비 병력이 없거나 상한까지 찼다 — 줄이면 병력이 예비로 돌아간다.'
        : '올릴 수 있는 최대 ' + fmt(availMax) + '명 (예비 ' + fmt(reserve) + '명 · 상한 ' + fmt(cap) + ')') + '</div>' +
      '</div>';
    openModal('병력 편성 — ' + name, h, [
      { label: '취소', close: false, onClick: function () { showAssign(); } },
      { label: '확인', cls: 'primary', close: false, onClick: function () {
          var r = SG3Engine.perform(st, 'assign', { city: selCity, mode: 'set', officer: name, value: val });
          if (r.ok) {
            renderTop(); renderMap(); renderPanel(); saveGame(true);
            toast('병력 편성 — ' + name + ' ' + fmt(val) + '명 · 예비 ' + fmt(SG3Engine.reserveOf(st, selCity)) + '명');
          } else toast(r.msg, 'warn');
          showAssign();
        } }
    ], true);
    var body = $('m-body');
    function setVal(v) {
      v = Math.round(Number(v) || 0);
      if (v < 0) v = 0;
      if (v > availMax) v = availMax;          /* 74차 — 예비·상한 너머로 못 올라간다 */
      val = v;
      var vb = body.querySelector('.asg2-val');
      if (vb) vb.textContent = fmt(val);
      var sl = body.querySelector('.asg2-range');
      if (sl) {
        if (String(sl.value) !== String(val)) sl.value = String(val);
        var p1 = pct(val), p2 = pct(Math.max(0, availMax - val));
        var pe = Math.min(100, p1 + p2);
        sl.style.background = 'linear-gradient(to right,#c9a24b 0%,#c9a24b ' + p1 + '%,rgba(143,214,160,.55) ' + p1 + '%,rgba(143,214,160,.55) ' + pe + '%,rgba(120,128,148,.28) ' + pe + '%,rgba(120,128,148,.28) 100%)';
      }
      var bar = body.querySelector('.asg2-meter .mcur');
      if (bar) bar.style.width = pct(val) + '%';
      var can = body.querySelector('.asg2-meter .mcan');
      if (can) can.style.width = pct(Math.max(0, availMax - val)) + '%';
      var plus = body.querySelector('.asg2-steprow .plus');
      if (plus) plus.setAttribute('data-full', val >= availMax ? '1' : '0');
      var minus = body.querySelector('.asg2-steprow .minus');
      if (minus) minus.setAttribute('data-full', val <= 0 ? '1' : '0');
    }
    var sl = body.querySelector('.asg2-range');
    if (sl) {
      sl.oninput = function () {
        var v = parseInt(sl.value, 10) || 0;
        if (v > availMax) { v = availMax; sl.value = String(v); }
        setVal(v);
      };
      sl.onchange = function () { setVal(parseInt(sl.value, 10) || 0); };
    }
    var unitBtns = body.querySelectorAll('.asg2-unitrow [data-unit]');
    Array.prototype.forEach.call(unitBtns, function (b) {
      b.onclick = function () {
        unit = parseInt(b.getAttribute('data-unit'), 10) || 1;
        Array.prototype.forEach.call(unitBtns, function (x) { x.classList.toggle('on', x === b); });
        var un = body.querySelector('.asg2-unitnow b');
        if (un) un.textContent = fmt(unit);
      };
    });
    Array.prototype.forEach.call(body.querySelectorAll('.asg2-steprow [data-dir]'), function (b) {
      b.onclick = function () {
        var dir = parseInt(b.getAttribute('data-dir'), 10) || 0;
        setVal(val + dir * unit);
      };
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-q]'), function (b) {
      b.onclick = function () {
        var q = b.getAttribute('data-q');
        if (q === 'half') setVal(Math.floor(availMax / 2));
        else if (q === 'max') setVal(availMax);
      };
    });
    setVal(val);
  }

  /* ---------- 병과 편제 ---------- */
  function showEquip() {
    pickOfficer('편제할 장수', function (o) { return o.faction === st.playerFaction; }, function (name) {
      var c = st.cities[selCity];
      var o = SG3Engine.officerObj(st, name);
      var nowW = o.weapon || '보병';
      var h = '<div class="sub" style="margin-bottom:6px">' + esc(name) + ' · 현재 ' + nowW +
        ' · 맡은 병력 ' + fmt(SG3Engine.troopsOf(st, name)) + '</div>';
      h += '<div class="wline" style="margin-bottom:8px">' +
        '<span>🐎 군마 <b>' + fmt(c.horses) + '</b></span>' +
        '<span>🏹 노궁 <b>' + fmt(c.crossbows) + '</b></span>' +
        '<span>🎯 강노 <b>' + fmt(c.heavyCrossbows) + '</b></span></div>';
      var forceT = SG3Engine.troopsOf(st, name) || c.troops;
      SG3.TROOPS.forEach(function (t) {
        var need = t === '보병' ? 0 : Math.ceil(forceT / 100);
        var have = t === '보병' ? 0 : (t === '기마' ? c.horses : (t === '노궁' ? c.crossbows : c.heavyCrossbows));
        var enough = need === 0 || have >= need;
        var tp = SG3Battle.TYPE[t];
        h += '<button class="row pick" style="width:100%;text-align:left" data-w="' + t + '">' +
          '<div class="grow"><div class="nm">' + tp.icon + ' ' + t +
          (nowW === t ? ' <span class="tag" style="color:#8fd6a0">편성중</span>' : '') + '</div>' +
          '<div class="sub">사거리 ' + tp.range + ' · 이동 ' + tp.mp +
          (need ? ' · 병력 100명당 1점 (이 성 병력 기준 약 ' + need + '점 · 보유 ' + have + ')' : ' · 무기 불필요') +
          (t === '기마' ? ' · 성벽을 넘지 못한다' : (t === '보병' ? ' · 성벽을 기어오를 수 있다' : ' · 화살로 원거리 공격')) +
          (enough ? '' : ' <span style="color:#e0a070">장비 부족 → 하위 병과로 출진</span>') +
          '</div></div></button>';
      });
      openModal('병과 편제 — ' + name, h, [{ label: '취소' }]);
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-w]'), function (b) {
        b.onclick = function () {
          var eqW = b.getAttribute('data-w');
          closeModal();
          /* 92차 — 실행 전 조언 확인 */
          advConfirm('equip', { city: selCity, target: name, weapon: eqW, title: '병과 편제 — ' + name + ' ' + eqW }, function () {
            var r = SG3Engine.perform(st, 'equip', { city: selCity, target: name, weapon: eqW });
            toast(r.msg); afterAction(r);
          });
        };
      });
    }, 'equip');
  }

  /* ---------- 상인 ---------- */
  function askTrade(kind) {
    var c = st.cities[selCity];
    var mk = SG3Engine.pricesOf(c);    var conf = {
      /* 82차 — 군량 10배 스케일: 쌀은 1,000석 단위(1,000석당 금)로 보여 주고, 94차 — 기본 0석에서 누적 버튼으로 더한다 */
      buyFood: { t: '군량 매입', u: mk.foodBuy, unit: '석', gold: true, def: 0, lot: 1000 },
      sellFood: { t: '군량 매출', u: mk.foodSell, unit: '석', gold: false, def: 0, lot: 1000 },
      buyHorse: { t: '군마 매입', u: mk.horse, unit: '점', gold: true, def: 20 },
      buyCrossbow: { t: '노궁 매입', u: mk.crossbow, unit: '점', gold: true, def: 20 },
      buyHeavy: { t: '강노 매입', u: mk.heavy, unit: '점', gold: true, def: 10 }
    }[kind];
    if (!conf) return;
    var maxQ = conf.gold ? Math.floor(c.gold / conf.u) : c.food;
    /* 94차 — 쌀 매매는 0에서 시작해 프리셋 버튼(+1,000석·+5,000석…)으로 누적해 정한다.
       장비(군마·노궁·강노)는 지금처럼 기본 수량에서 시작한다. */
    var q = conf.lot ? 0 : Math.max(1, Math.min(conf.def, maxQ || 1));
    var priceTxt = conf.lot ? (fmt(SG3Engine.foodPricePerLot(conf.u)) + '금')
      : (((conf.u % 1 !== 0) ? conf.u.toFixed(2) : String(conf.u)) + '금');
    var unitLbl = conf.lot ? ('1,000' + conf.unit) : ('1' + conf.unit);
    var h = artBar('trade') + '<div class="row"><div class="grow"><div class="nm">' + esc(selCity) + ' 상인</div>' +
      '<div class="sub">' + (conf.lot ? ('쌀 ' + unitLbl + '당 ' + priceTxt) : (unitLbl + ' ' + priceTxt)) +
      ' · 이 성 금 ' + fmt(c.gold) + ' · 병량 ' + fmt(c.food) + '</div></div></div>';
    h += '<div style="display:flex;gap:8px;margin:12px 0">' +
      '<div style="flex:1"><div class="k" style="font-size:11px;color:#9a917d;margin-bottom:4px">' + conf.t + ' 수량 (' + conf.unit + ')</div>' +
      '<input id="mq" type="number" inputmode="numeric" value="' + q + '" style="width:100%;padding:9px;border-radius:8px;border:1px solid rgba(201,162,75,.3);background:#0b1018;color:#f0d48a;font-family:var(--f-num);font-size:15px"></div></div>';
    if (conf.lot) {
      /* 94차 — 쌀 1,000석 단위 누적 버튼: 누를 때마다 현재 수량에 더해진다(최대에서 막히고, 초기화는 0으로) */
      h += '<div class="supq" style="margin:2px 0 8px;flex-wrap:wrap;row-gap:4px"><button data-tq="1000">+1,000석</button><button data-tq="5000">+5,000석</button>' +
        '<button data-tq="10000">+10,000석</button><button data-tq="max">최대</button><button data-tq="reset">초기화</button></div>';
    }
    h += '<div class="sub">최대 ' + fmt(maxQ) + conf.unit + '까지 ' + (conf.gold ? '매입' : '매출') + '할 수 있다.' +
      (conf.lot ? ' · 쌀 시세는 1,000석당 금으로 표시된다.' : '') + '</div>';
    openModal(conf.t, h, [{ label: '취소' }, {
      label: conf.t.slice(-2), cls: 'primary', onClick: function () {
        var qty = inputVal('mq', 0);
        /* 92차 — 실행 전 조언 확인 */
        advConfirm(kind, { city: selCity, qty: qty, title: conf.t + ' — ' + selCity }, function () {
          closeModal();
          var r = SG3Engine.perform(st, kind, { city: selCity, qty: qty });
          toast(r.msg); afterAction(r);
        });
      }
    }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-tq]'), function (b) {
      b.onclick = function () {
        var inp = $('mq');
        if (!inp) return;
        var v = b.getAttribute('data-tq');
        var cur = Math.max(0, Math.floor(Number(inp.value) || 0));
        if (v === 'max') inp.value = String(Math.max(0, Math.floor(maxQ)));
        else if (v === 'reset') inp.value = '0';
        else inp.value = String(Math.max(0, Math.min(maxQ, cur + parseInt(v, 10))));
        sfx('click');
        try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { /* 옛 브라우저 */ }
      };
    });
  }

  /* ---------- 외교 ----------
     세력마다 **호감도(−100 ~ +100)** 를 보여 주고, 동맹·선물·원조 요청·공동 공격 요청·선전포고를
     한 자리에서 한다. 결과는 효과음(ok/fail)과 함께 외교 창을 다시 열어 바로 보여 준다. */
  function relBar(v) {
    var pos = Math.round((v + 100) / 2);
    return '<span class="relbar"><i style="left:' + pos + '%"></i></span>';
  }
  function relTag(v, ally) {
    var cls = ally ? 'ally' : (v >= 15 ? 'good' : (v <= -15 ? 'bad' : 'mid'));
    return '<span class="reltag ' + cls + '">' + (ally ? '동맹' : SG3Engine.relLabel(v)) + ' ' +
      (v > 0 ? '+' : '') + v + '</span>';
  }
  var DIP_GIFTS = [
    { kind: 'gold', amount: 300, label: '금 300' },
    { kind: 'gold', amount: 1000, label: '금 1,000' },
    { kind: 'food', amount: 10000, label: '군량 10,000석' },
    { kind: 'food', amount: 30000, label: '군량 30,000석' }
  ];
  var DIP_AIDS = [
    { kind: 'gold', amount: 300, label: '금 300' },
    { kind: 'gold', amount: 1000, label: '금 1,000' },
    { kind: 'food', amount: 10000, label: '군량 10,000석' },
    { kind: 'food', amount: 30000, label: '군량 30,000석' }
  ];
  function showDiplomacy() {
    /* 81차 — 왼쪽: 삽화 + 안내 · 오른쪽: 세력별 호감도 카드 */
    var lh = artBar('ally');
    var myP = SG3Engine.power(st, st.playerFaction);
    lh += '<div class="sub mnote" style="margin:0 0 8px;line-height:1.6">' +
      '호감도 <b>−100 ~ +100</b> — 선물·원조·공동 공격으로 올리고, 공격·선전포고·동맹 파기로 내린다. ' +
      '우리 전력 <b>' + fmt(myP) + '</b> · 명령 1을 쓴다.</div>';
    var rh = '';
    SG3Engine.aliveFactions(st).forEach(function (f) {
      if (f.id === st.playerFaction) return;
      var v = SG3Engine.relOf(st, st.playerFaction, f.id);
      var ally = SG3Engine.isAlly(st, st.playerFaction, f.id);
      var jt = f.jointTarget;
      var akey = st.playerFaction < f.id ? st.playerFaction + ':' + f.id : f.id + ':' + st.playerFaction;
      var allyLeft = ally ? Math.max(0, (st.allies[akey] || 0) - st.turn) : 0;
      rh += '<div class="dipcard">' +
        '<div class="diphead"><span class="dot" style="background:' + f.color + '"></span>' +
        '<span class="nm">' + esc(f.name) + '</span>' + relTag(v, ally) + relBar(v) + '</div>' +
        '<div class="dipsub">성 ' + SG3Engine.citiesOf(st, f.id).length + ' · 전력 ' + fmt(SG3Engine.power(st, f.id)) +
        (ally ? ' · 동맹 ' + allyLeft + '개월 남음' : '') +
        (jt && jt.city ? ' · 🤝 ' + esc(jt.city) + ' 공동 공격 약속' : '') + '</div>' +
        '<div class="dipbtns">' +
        '<button class="btn mini" data-ally="' + f.id + '">' + (ally ? '파기' : '동맹') + '</button>' +
        '<button class="btn mini" data-gift="' + f.id + '">🎁 선물</button>' +
        '<button class="btn mini" data-aid="' + f.id + '">🙏 원조</button>' +
        '<button class="btn mini" data-joint="' + f.id + '">⚔ 공동공격</button>' +
        '<button class="btn mini" data-decl="' + f.id + '">📢 선전포고</button>' +
        '</div></div>';
    });
    openModal('🤝 외교 — 호감도와 동맹', msplitHtml(lh, rh, { cls: 'diplo' }), [{ label: '닫기' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-ally]'), function (b) {
      b.onclick = function () {
        var fid = b.getAttribute('data-ally');
        var ally = SG3Engine.isAlly(st, st.playerFaction, fid);
        closeModal();
        if (ally) {
          /* 92차 — 실행 전 조언 확인 */
          advConfirm('break', { city: selCity, faction: fid, title: '동맹 파기 — ' + (st.factions[fid] ? st.factions[fid].name : '') }, function () {
            var r2 = SG3Engine.perform(st, 'break', { city: selCity, officer: null, faction: fid });
            toast(r2.msg); afterAction(r2);
          });
          return;
        }
        pickOfficer('사신으로 보낼 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
          advConfirm('ally', { city: selCity, officer: name, faction: fid, title: '동맹 — ' + (st.factions[fid] ? st.factions[fid].name : '') }, function () {
            var r = SG3Engine.perform(st, 'ally', { city: selCity, officer: name, faction: fid });
            toast(r.msg); afterAction(r);
          });
        }, 'ally', null, null, 'ally');
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-decl]'), function (b) {
      b.onclick = function () {
        var dfid = b.getAttribute('data-decl');
        closeModal();
        advConfirm('declare', { city: selCity, faction: dfid, title: '선전포고 — ' + (st.factions[dfid] ? st.factions[dfid].name : '') }, function () {
          var r = SG3Engine.perform(st, 'declare', { city: selCity, officer: null, faction: dfid });
          toast(r.msg);
          sfx('fail');
        });
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-gift]'), function (b) {
      b.onclick = function () { diplomaPick('gift', b.getAttribute('data-gift'), DIP_GIFTS); };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-aid]'), function (b) {
      b.onclick = function () { diplomaPick('aid', b.getAttribute('data-aid'), DIP_AIDS); };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-joint]'), function (b) {
      b.onclick = function () { diplomaJoint(b.getAttribute('data-joint')); };
    });
  }
  /* ---------- 54차 — 외교 세부 명령 → 대상 군주 ----------
     예전: 외교 카테고리 → [외교] → 군주 카드 안의 버튼(2중 구조)
     지금: 외교 카테고리 → 세부 명령 6종(무엇을·비용·조건) → 대상 군주 → 사신·금액 → 실행
     세부 명령마다 "무엇을 하는지 · 비용 · 성공 조건"을 카드에 붙여, 모략 설명 칸과 같은 결로 보여 준다. */
  var DIP_CMDS = [
    {
      k: 'ally', e: '🤝', t: '동맹 맺기', cost: '금 ' + SG3Engine.COSTS.GOLD_ALLY + ' · 사신',
      d: '상대와 24개월 동맹을 맺는다. 동맹국은 우리를 치지 않고, 선물 효과가 1.3배가 된다.',
      c: '성공률 10~92% = 45 + 사신 매력÷3 (+설전 특기 +20) − 상대가 강할수록 −15 · 실패하면 호감도 −3'
    },
    /* 84차 — ③ 외교 확장: 정전 · 항복 권고 */
    {
      k: 'truce', e: '🕊', t: '정전 청하기', cost: '금 ' + SG3Engine.COSTS.GOLD_TRUCE + ' · 사신',
      d: '12개월간 서로 치지 않기로 약속한다. 정전 중에는 상대 AI가 우리 성을 공격하지 않고, 깨고 치면 호감도가 크게 떨어진다.',
      c: '성공률 5~92% = 45 + 사신 매력÷3 (+설전 +20) + 호감도×0.15 − 상대 전력 비율 · 실패하면 호감도 −4 · 동맹국에는 불필요'
    },
    {
      k: 'surrender', e: '🏳', t: '항복 권고', cost: '명령 1 · 사신',
      d: '압도적 국력으로 약소·고립 세력에 항복을 권해 성·장수를 통째로 흡수한다. 국경을 맞대고 국력이 4배(1성·고립 세력은 3배) 이상이어야 청할 수 있다.',
      c: '성공률 5~95% = 20 + 매력÷4 + 정치÷6 (+설전 +20) + 국력 우위 − 상대 군주 매력÷8 · 거절되면 호감도 −10 · 상대 신의 −5'
    },
    {
      k: 'gift', e: '🎁', t: '친선 (선물)', cost: '금·군량',
      d: '금이나 군량을 보내 호감도를 올린다. 보낸 양이 많을수록, 사신의 매력·외교가 높을수록 크게 오른다.',
      c: '호감도 +1~30 = 보낸 양(금÷80 · 군량÷2,500) + 매력÷25 + 외교÷5 · 동맹국은 1.3배 · 보낸 물자는 돌아오지 않는다'
    },
    {
      k: 'aid', e: '🙏', t: '금·군량 요청 (원조)', cost: '명령 1',
      d: '상대에게 금·군량을 달라고 청한다. 받아 주면 그 물자가 우리 성으로 들어온다.',
      c: '성공률 5~92% = 12 + 호감도×0.45 + 매력÷4 + 정치÷6 (+설전 +15 · 동맹 +25) − 청한 양 · 거절되면 호감도 −8'
    },
    {
      k: 'joint', e: '⚔', t: '공동 공격 요청', cost: '명령 1',
      d: '함께 칠 성을 정해 요청한다. 받아들이면 6개월 안에 그 나라가 그 성을 먼저 친다.',
      c: '성공률 3~92% = 2 + 호감도×0.5 + 매력÷4 + 외교÷4 (+설전 +12 · 동맹 +30) · 거절되면 호감도 −6'
    },
    {
      k: 'break', e: '⛓', t: '동맹 파기', cost: '명령 1',
      d: '맺어 둔 동맹을 끊는다. 천하의 신의가 떨어지고 호감도가 크게 내린다.',
      c: '호감도 −45 · 상대 신의 −30 · 공동 공격 약속도 사라진다 · 동맹 중인 세력에만 쓸 수 있다'
    },
    {
      k: 'declare', e: '📢', t: '선전포고', cost: '무료 · 명령 1',
      d: '상대를 적으로 선포해 언제든 출진할 수 있게 한다. (금·군량은 들지 않는다)',
      c: '호감도 −50 · 상대 신의 −20 · 동맹국에는 먼저 파기해야 한다'
    }
  ];
  function dipCmdOf(k) {
    var out = null;
    DIP_CMDS.forEach(function (c) { if (c.k === k) out = c; });
    return out;
  }
  /* 세부 명령 카드 — 패널 목록과 군주 선택 창 맨 위에서 같은 모양으로 쓴다 */
  function dipCardHtml(c, on) {
    if (!c) return '';
    return '<div class="dipcard dipinfo' + (on ? ' on' : '') + '">' +
      '<div class="diphead"><span class="dipem">' + c.e + '</span><span class="nm">' + esc(c.t) + '</span>' +
      '<span class="reltag mid dipcost">' + esc(c.cost) + '</span></div>' +
      '<div class="dipsub">' + esc(c.d) + '</div>' +
      '<div class="dipcond"><b>조건·성공률</b> ' + esc(c.c) + '</div></div>';
  }
  /* 패널에 놓는 세부 명령 버튼 6개 + 관계 현황(바깥 .cmds 격자에 그대로 들어가는 조각만 돌려준다) */
  function dipCmdListHtml() {
    var h = '';
    DIP_CMDS.forEach(function (c) {
      h += '<button class="cmd dipcmd" data-act="dip_' + c.k + '">' +
        '<b>' + c.e + ' ' + esc(c.t) + '</b>' +
        '<span class="c">' + esc(c.cost) + '</span>' +
        '<span class="d">' + esc(c.d) + '</span></button>';
    });
    h += '<button class="cmd gold full" data-act="diplo">📊 관계 현황 — 세력별 호감도·동맹 한눈에</button>';
    return h;
  }
  /* 우리 성 ↔ 그 세력 성 사이 도로 단계 — 1이면 국경을 맞댔다 (2칸 이상은 도로로 몇 번 건너는지) */
  function factionHops(fid) {
    var goal = {};
    SG3Engine.citiesOf(st, fid).forEach(function (c) { goal[c.name] = 1; });
    var seen = {}, q = [], d = 0;
    SG3Engine.citiesOf(st, st.playerFaction).forEach(function (c) { if (!seen[c.name]) { seen[c.name] = 1; q.push(c.name); } });
    while (q.length && d <= 14) {
      var next = [];
      for (var i = 0; i < q.length; i++) {
        if (goal[q[i]]) return d;
        var city = SG3.city(q[i]);
        if (!city || !city.adj) continue;
        for (var j = 0; j < city.adj.length; j++) {
          var n2 = city.adj[j];
          if (seen[n2] || !st.cities[n2]) continue;
          seen[n2] = 1;
          next.push(n2);
        }
      }
      q = next;
      d++;
    }
    return 99;
  }
  function dipDistText(h) {
    if (h <= 1) return '⚔ 국경 접함';
    if (h >= 99) return '길이 멀다';
    return '도로 ' + h + '칸';
  }
  /* 세부 명령을 골랐을 때 — 그 명령을 실행할 대상 군주를 고른다 */
  function dipTargetPick(k) {
    if (!st) return;
    var cmd = dipCmdOf(k);
    if (!cmd) { showDiplomacy(); return; }
    if (!SG3Engine.aliveFactions(st).some(function (f) { return f.id !== st.playerFaction; })) {
      toast('만날 다른 세력이 없다.', 'warn');
      return;
    }
    var rows = SG3Engine.aliveFactions(st).filter(function (f) { return f.id !== st.playerFaction; })
      .map(function (f) {
        return {
          f: f, v: SG3Engine.relOf(st, st.playerFaction, f.id),
          ally: SG3Engine.isAlly(st, st.playerFaction, f.id), hops: factionHops(f.id),
          truce: SG3Engine.truceLeft ? SG3Engine.truceLeft(st, st.playerFaction, f.id) : 0,
          surr: SG3Engine.surrenderEligible ? SG3Engine.surrenderEligible(st, f.id) : null
        };
      });
    /* 가까운 세력부터 — 거리가 같으면 호감도 높은 쪽부터 */
    rows.sort(function (a, b) {
      if (a.hops !== b.hops) return a.hops - b.hops;
      return b.v - a.v;
    });
    /* 81차 — 왼쪽: 외교 명령 설명 카드 · 오른쪽: 대상 군주 목록 */
    var lh = dipCardHtml(cmd, true);
    lh += '<div class="sub dipintro mnote">' + cmd.e + ' <b>' + esc(cmd.t) + '</b> — <b>어느 군주에게</b> 할지 고르라. ' +
      '호감도·동맹/적대·거리를 보고 정한다. (명령 1)' + '</div>';
    var rh = '';
    rows.forEach(function (r) {
      var f = r.f;
      var key = st.playerFaction < f.id ? st.playerFaction + ':' + f.id : f.id + ':' + st.playerFaction;
      var allyLeft = r.ally ? Math.max(0, (st.allies[key] || 0) - st.turn) : 0;
      var jt = f.jointTarget;
      var off = (k === 'ally' && r.ally) || (k === 'break' && !r.ally) || (k === 'declare' && r.ally) ||
        (k === 'truce' && (r.ally || r.truce)) || (k === 'surrender' && r.ally);
      var dbBtn = '';
      if (((k === 'ally' && !r.ally) || k === 'gift' || (k === 'truce' && !r.ally && !r.truce) || (k === 'surrender' && !r.ally))) {
        dbBtn = '<button class="btn mini dipdb" data-dfb="' + esc(f.id) + '" title="3합 설전으로 시도">💬 설전</button>';
      }
      var surrTag = '';
      if (k === 'surrender' && r.surr && !r.surr.ok) surrTag = ' <span class="tag" style="color:#9a8f78">국력 부족</span>';
      rh += '<div class="diprowwrap">' +
        '<button class="row pick diprow' + (off ? ' off' : '') + '" data-df="' + esc(f.id) + '">' +
        '<span class="dipdot" style="background:' + f.color + '"></span>' +
        '<div class="grow"><div class="nm">' + esc(f.name) + ' <span class="tag">군주 ' + esc(f.ruler) + '</span> ' +
        relTag(r.v, r.ally) + (r.v <= -40 ? ' <span class="tag diphostile">적대</span>' : '') + (r.truce ? ' <span class="tag" style="color:#bfe4f4">🕊 정전</span>' : '') + surrTag + '</div>' +
        '<div class="sub">성 ' + SG3Engine.citiesOf(st, f.id).length + ' · 전력 ' + fmt(SG3Engine.power(st, f.id)) +
        ' · ' + dipDistText(r.hops) +
        (r.ally ? ' · 동맹 ' + allyLeft + '개월 남음' : '') +
        (r.truce ? ' · 🕊 정전 ' + r.truce + '개월 남음' : '') +
        (jt && jt.city ? ' · 🤝 ' + esc(jt.city) + ' 공동 공격 약속' : '') + '</div>' +
        relBar(r.v) + '</div><span class="sl-go-mark">›</span></button>' + dbBtn + '</div>';
    });
    openModal(cmd.e + ' ' + cmd.t + ' — 대상 군주', msplitHtml(lh, rh, { cls: 'diplo' }), [{ label: '닫기' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-dfb]'), function (b) {
      b.onclick = function () {
        var fid = b.getAttribute('data-dfb');
        var row = null;
        rows.forEach(function (r) { if (r.f.id === fid) row = r; });
        if (!row) return;
        if (k === 'gift') { closeModal(); diplomaPick('gift', fid, DIP_GIFTS, k, true); return; }
        if (k === 'ally') {
          if (row.ally) { toast(row.f.name + '과는 이미 동맹 중이다.'); return; }
          closeModal();
          pickOfficer('설전에 나설 사신', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
            startDebate({ kind: 'ally', fid: fid, envoy: name, backK: k });
          }, 'ally', esc(row.f.name) + '과 3합 설전을 벌인다 — 이기면 동맹 성공률 +' + SG3Engine.DEBATE_BONUS.ally.win + '% (대승은 즉시 성사)', null, 'dip_ally');
          return;
        }
        /* 84차 — 정전·항복 권고 설전 */
        if (k === 'truce' || k === 'surrender') {
          closeModal();
          pickOfficer('설전에 나설 사신', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
            startDebate({ kind: k, fid: fid, envoy: name, backK: k });
          }, 'ally', esc(row.f.name) + (k === 'truce' ? '과(와) 정전을 걸고 3합 설전을 벌인다' : '에 항복을 권하며 3합 설전을 벌인다') +
            ' — 이기면 성공률 +' + SG3Engine.DEBATE_BONUS[k].win + '% (대승은 즉시 성사)', null, 'dip_' + k);
        }
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-df]'), function (b) {
      b.onclick = function () {
        var fid = b.getAttribute('data-df');
        var row = null;
        rows.forEach(function (r) { if (r.f.id === fid) row = r; });
        if (!row) return;
        if (k === 'ally' && row.ally) { toast(row.f.name + '과는 이미 동맹 중이다.'); return; }
        if (k === 'break' && !row.ally) { toast(row.f.name + '과는 동맹이 아니다.', 'warn'); return; }
        if (k === 'declare' && row.ally) { toast('동맹국에는 선전포고할 수 없다 — 먼저 동맹을 파기하라.', 'warn'); return; }
        if (k === 'truce' && row.ally) { toast('동맹국과는 정전을 맺을 필요가 없다.'); return; }
        if (k === 'truce' && row.truce) { toast(row.f.name + '과(와) 이미 정전 중이다. (' + row.truce + '개월 남음)'); return; }
        closeModal();
        if (k === 'gift' || k === 'aid') { diplomaPick(k, fid, k === 'gift' ? DIP_GIFTS : DIP_AIDS, k); return; }
        if (k === 'joint') { diplomaJoint(fid, k); return; }
        if (k === 'ally') {
          pickOfficer('사신으로 보낼 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
            /* 92차 — 실행 전 조언 확인 */
            advConfirm('ally', { city: selCity, officer: name, faction: fid, title: '동맹 — ' + row.f.name }, function () {
              var r = SG3Engine.perform(st, 'ally', { city: selCity, officer: name, faction: fid });
              dipAfter(r, k);
            });
          }, 'ally', esc(row.f.name) + '에 사신을 보낸다 — 호감도 ' + row.v + ' · 사신의 <b>매력</b>이 높을수록 잘 맺어진다.', null, 'dip_ally');
          return;
        }
        /* 84차 — 정전·항복 권고: 사신(매력·정치)을 골라 청한다 */
        if (k === 'truce' || k === 'surrender') {
          var surrBlock = (k === 'surrender' && row.surr && !row.surr.ok) ? row.surr.msg : '';
          pickOfficer('사신으로 보낼 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
            /* 92차 — 실행 전 조언 확인 */
            advConfirm(k, { city: selCity, officer: name, faction: fid, title: (k === 'truce' ? '정전' : '항복 권고') + ' — ' + row.f.name }, function () {
              var r = SG3Engine.perform(st, k, { city: selCity, officer: name, faction: fid });
              dipAfter(r, k);
            });
          }, k === 'truce' ? 'ally' : 'comm',
            k === 'truce'
              ? esc(row.f.name) + '에 정전을 청한다 — 호감도 ' + row.v + ' · 사신의 <b>매력</b>과 설전이 성패를 가른다. (금 ' + SG3Engine.COSTS.GOLD_TRUCE + ')'
              : esc(row.f.name) + '에 항복을 권한다 — ' + (surrBlock ? '<b style="color:#e0a090">' + esc(surrBlock) + '</b>' : '국력 ' + fmt(row.surr ? row.surr.myPow : 0) + ' vs ' + fmt(row.surr ? row.surr.thPow : 0) + ' · 사신의 <b>매력·정치</b>가 성패를 가른다.'),
            null, 'dip_' + k);
          return;
        }
        advConfirm(k, { city: selCity, faction: fid, title: (k === 'break' ? '동맹 파기' : '선전포고') + ' — ' + row.f.name }, function () {
          var r = SG3Engine.perform(st, k, { city: selCity, officer: null, faction: fid });
          dipAfter(r, k);
        });
      };
    });
  }
  /* 외교 실행 뒤 — 결과를 알리고, 성공했으면 그 세부 명령의 군주 목록을 새 수치로 다시 연다 */
  function dipAfter(r, k) {
    toast(r.msg, r.ok ? null : 'warn');
    afterAction(r);
    if (r.ok) dipTargetPick(k);
  }

  /* 선물·원조 — 보낼 양을 고르고 사신을 정한다 (backK 를 주면 '뒤로'가 그 세부 명령의 군주 목록으로) */
  function diplomaPick(what, fid, table, backK) {
    var f = st.factions[fid];
    if (!f) return;
    var h = '<div class="sub" style="margin-bottom:8px;line-height:1.6">' +
      (what === 'gift'
        ? esc(f.name) + '에 금·군량을 보내 호감도를 올린다. 보낼 양이 많을수록, 사신의 매력이 높을수록 크게 오른다.'
        : esc(f.name) + '에 금·군량 원조를 청한다. 호감도·사신의 정치·매력이 높으면 받아 준다. 거절당하면 호감도가 조금 내린다.') + '</div>';
    h += '<div class="dipopts">';
    table.forEach(function (t, i) {
      var have = 0;
      if (what === 'gift') {
        have = SG3Engine.citiesOf(st, st.playerFaction).reduce(function (a, c) { return a + (t.kind === 'gold' ? c.gold : c.food); }, 0);
      }
      h += '<div class="dipoptwrap"><button class="dipopt' + (what === 'gift' && have < t.amount ? ' off' : '') + '" data-op="' + i + '">' +
        '<b>' + t.label + '</b>' + (what === 'gift' ? '<i>보내기</i>' : '<i>청하기</i>') + '</button>' +
        (what === 'gift' ? '<button class="btn mini dipdb" data-dbo="' + i + '" title="3합 설전 뒤 보내기">💬 설전</button>' : '') + '</div>';
    });
    h += '</div><div class="sub" style="font-size:10.5px;color:#8d8676;margin-top:6px">' +
      (what === 'gift' ? '보낸 금·군량은 다시 돌아오지 않는다.' : '상대도 우리와의 호감도를 따져 답한다.') +
      (what === 'gift' ? ' · 💬 설전으로 이기면 호감도가 더 오른다.' : '') + '</div>';
    openModal((what === 'gift' ? '🎁 선물 — ' : '🙏 원조 요청 — ') + f.name, h, [
      { label: '뒤로', close: false, onClick: function () { closeModal(); if (backK) dipTargetPick(backK); else showDiplomacy(); } },
      { label: '취소' }
    ]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-op]'), function (b) {
      b.onclick = function () {
        var t = table[parseInt(b.getAttribute('data-op'), 10)];
        closeModal();
        pickOfficer('사신으로 보낼 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
          /* 92차 — 실행 전 조언 확인 */
          advConfirm(what, { city: selCity, officer: name, faction: fid, kind: t.kind, amount: t.amount, label: t.label, title: (what === 'gift' ? '선물' : '원조 요청') + ' — ' + f.name + ' ' + t.label }, function () {
            var r = SG3Engine.perform(st, what, {
              city: selCity, officer: name, faction: fid, kind: t.kind, amount: t.amount
            });
            toast(r.msg, r.ok ? null : 'warn');
            afterAction(r);
            if (!r.ok) { sfx('fail'); return; }
            if (backK) dipTargetPick(backK); else showDiplomacy();
          });
        }, what === 'gift' ? 'ally' : 'comm', null, null, what === 'gift' ? 'gift' : 'aid');
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-dbo]'), function (b) {
      b.onclick = function () {
        var t = table[parseInt(b.getAttribute('data-dbo'), 10)];
        closeModal();
        pickOfficer('설전에 나설 사신', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
          startDebate({ kind: 'gift', fid: fid, envoy: name, gift: t, backK: backK });
        }, 'ally', esc(f.name) + '에 ' + esc(t.label) + '을(를) 보내며 3합 설전을 벌인다 — 이기면 호감도 추가 +' + SG3Engine.DEBATE_BONUS.gift.win, null, 'gift');
      };
    });
  }
  /* 공동 공격 — 함께 칠 성을 고른다 (요청 세력이 국경을 맞대기 쉬운 성을 앞에 둔다) */
  function diplomaJoint(fid, backK) {
    var f = st.factions[fid];
    if (!f) return;
    var theirCities = SG3Engine.citiesOf(st, fid);
    var list = [];
    Object.keys(st.cities).forEach(function (n) {
      var c = st.cities[n];
      if (!c.owner || c.owner === st.playerFaction || c.owner === fid) return;
      var adjT = 0;
      theirCities.forEach(function (tc) {
        if (SG3.city(tc.name) && SG3.city(tc.name).adj.indexOf(n) >= 0) adjT++;
      });
      list.push({ name: n, owner: c.owner, adj: adjT });
    });
    list.sort(function (a, b) { return b.adj - a.adj; });
    var h = '<div class="sub" style="margin-bottom:8px;line-height:1.6">' + esc(f.name) +
      '에 <b>함께 칠 성</b>을 정해 요청한다. 받아들이면 ' + SG3Engine.COSTS.JOINT_MONTHS +
      '개월 안에 그 나라가 그 성을 먼저 친다. 동맹·호감도가 높을수록 잘 받아 준다.</div>';
    h += '<div class="dipopts">';
    list.slice(0, 24).forEach(function (x) {
      var own = st.factions[x.owner];
      h += '<button class="dipopt split" data-jc="' + esc(x.name) + '"><b>' + esc(x.name) + '</b>' +
        '<i>' + (own ? esc(own.name) : '무소속') + (x.adj ? ' · ' + (own ? esc(own.name) : '') + '군과 국경' : '') + '</i></button>';
    });
    if (!list.length) h += '<div class="empty">함께 칠 만한 다른 세력의 성이 없다</div>';
    h += '</div>';
    openModal('⚔ 공동 공격 — ' + f.name, h, [
      { label: '뒤로', close: false, onClick: function () { closeModal(); if (backK) dipTargetPick(backK); else showDiplomacy(); } },
      { label: '취소' }
    ]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-jc]'), function (b) {
      b.onclick = function () {
        var target = b.getAttribute('data-jc');
        closeModal();
        pickOfficer('사신으로 보낼 장수', function (o) { return o.faction === st.playerFaction && !o.acted; }, function (name) {
          /* 92차 — 실행 전 조언 확인 */
          advConfirm('joint', { city: selCity, officer: name, faction: fid, targetCity: target, title: '공동 공격 — ' + f.name + ' ⇢ ' + target }, function () {
            var r = SG3Engine.perform(st, 'joint', { city: selCity, officer: name, faction: fid, targetCity: target });
            toast(r.msg, r.ok ? null : 'warn');
            afterAction(r);
            if (!r.ok) { sfx('fail'); return; }
            if (backK) dipTargetPick(backK); else showDiplomacy();
          });
        }, 'ally', null, null, 'joint');
      };
    });
  }

  /* ---------- 장수 목록 — 표 + 정렬 + 행을 누르면 장수 상세 ---------- */
  /* 표 정렬 상태 (열 이름, 오름/내림) */
  var offSort = { k: 'force', d: -1 };
  var otScope = 'all';      /* 71차 — 장수 목록 범위: 'all' 우리 나라 전체(기본) / 'city' 현재 영토(기준 아군 성) */
  /* 71차 — 장수 목록의 '현재 영토' 기준 성: 지금 고른 성이 우리 성이면 그 성, 아니면 마지막 아군 성·치소·첫 아군 성 */
  function otBaseCity() {
    if (!st) return '';
    var own = function (n) { return !!(n && st.cities[n] && st.cities[n].owner === st.playerFaction); };
    if (own(selCity)) return selCity;
    if (own(lastOwnCity)) return lastOwnCity;
    var fac = st.factions[st.playerFaction] || {};
    if (own(fac.capital)) return fac.capital;
    var cs = SG3Engine.citiesOf(st, st.playerFaction);
    return cs.length ? cs[0].name : '';
  }
  var OCOLS = [
    { k: 'name', n: '이름', w: 1 }, { k: 'city', n: '소속 성' },
    { k: 'force', n: '무' }, { k: 'intel', n: '지' }, { k: 'pol', n: '정' }, { k: 'charm', n: '매' },
    { k: 'land', n: '육' }, { k: 'water', n: '수' },
    { k: 'troops', n: '병력' }, { k: 'train', n: '훈련' }, { k: 'weapon', n: '병과' }, { k: 'loyalty', n: '충성' },
    { k: 'treasure', n: '보물' }, { k: 'trait', n: '특기' }, { k: 'acted', n: '행동' }
  ];
  function officerRows() {
    var arr = [];
    Object.keys(st.officers).forEach(function (n) {
      var o = st.officers[n];
      if (o.faction === st.playerFaction && o.status === 'active') {
        var b = SG3.OFF[n] || {};
        var otT = SG3Engine.troopsOf(st, n);
        arr.push({
          name: n, city: o.city || '', troops: otT, weapon: o.weapon || '보병',
          /* 94차 — 배정 병력 0명 장수의 훈련도는 '—' (병력이 없으면 부대 훈련도가 없다) */
          train: otT > 0 ? trDisp(SG3Engine.trainOf(st, n)) : '—',
          loyalty: isRuler(o) ? 999 : o.loyalty, treasure: (o.treasures || []).length,
          trait: (SG3.TRAITS[b.trait] ? SG3.TRAITS[b.trait].name : (b.trait || '')),
          acted: o.acted ? 1 : 0,
          force: b.force || 0, intel: b.intel || 0, pol: b.pol || 0,
          charm: b.charm || 0, land: b.land || 0, water: b.water || 0,
          ruler: isRuler(o) ? 1 : 0
        });
      }
    });
    return arr;
  }
  function sortOfficerRows(arr) {
    var k = offSort.k, d = offSort.d;
    arr.sort(function (a, b) {
      var av = a[k], bv = b[k];
      if (k === 'loyalty') { av = a.ruler ? 101 : a.loyalty; bv = b.ruler ? 101 : b.loyalty; }
      if (k === 'acted') { av = a.acted; bv = b.acted; }
      if (typeof av === 'string' || typeof bv === 'string') {
        av = String(av); bv = String(bv);
        return av.localeCompare(bv) * d;
      }
      if (av === bv) return String(a.name).localeCompare(String(b.name));
      return (av - bv) * d;
    });
    return arr;
  }
  function showOfficerList() {
    var allRows = officerRows();
    /* 71차 — 범위 토글: 'all' 우리 나라 전체(기본) ↔ 'city' 현재 영토(지금 고른/기준 아군 성) 장수만 */
    var baseCity = otBaseCity();
    var cityRows = allRows.filter(function (r) { return r.city === baseCity; });
    var arr = sortOfficerRows(otScope === 'city' ? cityRows : allRows);
    var f = st.factions[st.playerFaction] || {};
    var h = '<div class="othead"><div class="grow"><div class="nm">' + esc(f.name || '') + '군 장수 <b>' + arr.length + '</b>명' +
      '<span class="otscopenote">' + (otScope === 'city' ? ' · 현재 영토 ' + esc(baseCity) + '만' : ' · 우리 나라 전체') + '</span></div>' +
      '<div class="sub">열 제목을 누르면 그 열로 정렬한다 · 장수 이름을 누르면 상세(전적·보물·특기)</div></div>' +
      '<div class="otbadge">' + esc(f.ruler || '') + ' <span>군주</span></div></div>';
    h += '<div class="otscope" role="group" aria-label="장수 목록 범위">' +
      '<button type="button" class="otscope-btn' + (otScope === 'city' ? ' on' : '') + '" data-otscope="city">현재 영토 (' + esc(baseCity) + ') <i>' + cityRows.length + '</i></button>' +
      '<button type="button" class="otscope-btn' + (otScope === 'all' ? ' on' : '') + '" data-otscope="all">우리 나라 전체 <i>' + allRows.length + '</i></button></div>';
    h += '<div class="otnav" role="group" aria-label="표 좌우로 넘기기">' +
      '<button type="button" class="otnavb" data-otnav="-1" data-noscroll>◀ 왼쪽</button>' +
      '<span class="otnavh">표를 좌우로 넘겨 보세요</span>' +
      '<button type="button" class="otnavb" data-otnav="1" data-noscroll>오른쪽 ▶</button></div>';
    h += '<div class="otwrap"><table class="otbl"><thead><tr>';
    OCOLS.forEach(function (c) {
      var on = offSort.k === c.k;
      h += '<th class="' + (c.k === 'name' ? 'nmc' : '') + (c.k === 'train' ? 'otrainh' : '') + (on ? ' on' : '') + '" data-sort="' + c.k + '">' +
        esc(c.n) + (on ? (offSort.d < 0 ? ' ▼' : ' ▲') : '') + '</th>';
    });
    h += '</tr></thead><tbody>';
    arr.forEach(function (r) {
      var o = SG3Engine.officerObj(st, r.name) || {};
      h += '<tr class="otrow' + (r.acted ? ' acted' : '') + '" data-of="' + esc(r.name) + '">' +
        '<td class="nmc"><span class="otpor">' + por(r.name, 'xs') + '</span>' + esc(r.name) +
        (r.ruler ? '<span class="otrk">군주</span>' : '') + '<span class="otgo">›</span></td>' +
        '<td>' + esc(r.city) + '</td>' +
        '<td>' + r.force + '</td><td>' + r.intel + '</td><td>' + r.pol + '</td><td>' + r.charm + '</td>' +
        '<td>' + r.land + '</td><td>' + r.water + '</td>' +
        '<td>' + fmt(r.troops) + '</td>' +
        '<td class="otrain">' + r.train + '</td>' +
        '<td class="wp">' + esc(r.weapon) + '</td>' +
        '<td>' + (r.ruler ? '<span class="otlord">군주</span>' : r.loyalty) + '</td>' +
        '<td>' + (r.treasure ? treIcons(o.treasures) + r.treasure : '—') + '</td>' +
        '<td>' + esc(r.trait) + '</td>' +
        '<td>' + (r.acted ? '<span class="otdone">완료</span>' : '<span class="otwait">대기</span>') + '</td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    if (!arr.length) h += '<div class="empty">' + (otScope === 'city' ? esc(baseCity) + '에 소속된 장수가 없다' : '휘하에 장수가 없다') + '</div>';
    openModal('아군 장수 목록 — ' + arr.length + '명', h, [{ label: '닫기' }], true);
    /* 71차 — 범위 토글 버튼: 한 번 탭으로 현재 영토 ↔ 우리 나라 전체 */
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-otscope]'), function (b) {
      b.onclick = function () {
        var v = b.getAttribute('data-otscope');
        if (v === otScope) return;
        otScope = (v === 'city') ? 'city' : 'all';
        showOfficerList();
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-sort]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-sort');
        if (offSort.k === k) offSort.d = -offSort.d;
        else { offSort.k = k; offSort.d = (k === 'name' || k === 'city' || k === 'weapon' || k === 'trait') ? 1 : -1; }
        showOfficerList();
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-of]'), function (b) {
      b.onclick = function () { showOfficer(b.getAttribute('data-of')); };
    });
    bindOtNav();
  }

  /* ---------- 장수 목록 표 ◀ ▶ 좌우 스크롤 버튼 ----------
     손가락 스와이프는 피클 앱 사이드바가 먼저 가져가는 일이 있어,
     표 위에 큼지력한 두 버튼을 둔다(화면 오른쪽 가생자리를 피해 표 안쪽에 놓는다).
     · 한 번 탭 = 반 페이지 좌우 이동
     · 220ms 이상 꾹 누르면 뗄 때까지 연속 스크롤 (초당 420px) */
  var otHold = null, otHoldMuteUntil = 0;
  var OT_HOLD_DELAY = 220, OT_HOLD_TICK = 16, OT_HOLD_SPEED = 420;

  function otWrapEl() {
    var mb = $('m-body');
    if (!mb) return null;
    var list = mb.querySelectorAll('.otwrap');
    return list.length ? list[0] : null;
  }
  function otMax(el) {
    return Math.max(0, (el.scrollWidth || 0) - (el.clientWidth || 0));
  }
  /* 방향(-1 왼쪽 / +1 오른쪽)으로 px 만큼 옮긴다 — 끝에 닿으면 true */
  function otMove(el, dir, px) {
    var max = otMax(el);
    var cur = el.scrollLeft || 0;
    var next = cur + dir * px;
    var end = false;
    if (next <= 0) { next = 0; end = dir < 0; }
    else if (next >= max) { next = max; end = dir > 0; }
    try { el.scrollLeft = next; } catch (e) { /* 무시 */ }
    otSync(el);
    return end;
  }
  /* 버튼을 흐리게/밝게 — 왼쪽 끝이면 ◀, 오른쪽 끝이면 ▶ */
  function otSync(el) {
    if (!el) return;
    var max = otMax(el);
    var cur = el.scrollLeft || 0;
    var mb = $('m-body');
    if (!mb) return;
    Array.prototype.forEach.call(mb.querySelectorAll('[data-otnav]'), function (b) {
      var d = parseInt(b.getAttribute('data-otnav'), 10);
      var dead = max <= 2 || (d < 0 ? cur <= 0 : cur >= max);
      if (b.classList) b.classList.toggle('off', dead);
    });
  }
  function otTap(dir) {
    return function (e) {
      if (e && e.preventDefault) e.preventDefault();
      if (e && e.stopPropagation) e.stopPropagation();
      if (otHoldMuteUntil) { var m = otHoldMuteUntil; otHoldMuteUntil = 0; if (Date.now() < m) return; }
      var el = otWrapEl();
      if (!el) return;
      var page = Math.max(120, Math.round((el.clientWidth || 320) * 0.6));
      otMove(el, dir, page);
    };
  }
  function otHoldStop() {
    var h = otHold;
    otHold = null;
    if (!h) return;
    if (h.delay) { clearTimeout(h.delay); h.delay = 0; }
    if (h.timer) { clearInterval(h.timer); h.timer = 0; }
    if (h.btn && h.btn.classList) h.btn.classList.remove('held');
    if (h.fired) otHoldMuteUntil = Date.now() + 600;
  }
  function otHoldStart(dir, btn) {
    otHoldStop();
    var el = otWrapEl();
    if (!el || otMax(el) <= 2) return;
    var h = { dir: dir, btn: btn || null, el: el, delay: 0, timer: 0, fired: false };
    otHold = h;
    h.delay = setTimeout(function () {
      h.delay = 0;
      if (otHold !== h) return;
      h.fired = true;
      if (h.btn && h.btn.classList) h.btn.classList.add('held');
      var step = Math.max(1, Math.round(OT_HOLD_SPEED * OT_HOLD_TICK / 1000)) * dir;
      if (otMove(h.el, dir, Math.abs(step))) return;
      h.timer = setInterval(function () {
        if (otHold !== h) return;
        if (otMove(h.el, dir, Math.abs(step))) { clearInterval(h.timer); h.timer = 0; }
      }, OT_HOLD_TICK);
    }, OT_HOLD_DELAY);
  }
  var otDocBound = false;
  function bindOtNav() {
    var mb = $('m-body');
    if (!mb) return;
    Array.prototype.forEach.call(mb.querySelectorAll('[data-otnav]'), function (b) {
      var dir = parseInt(b.getAttribute('data-otnav'), 10) < 0 ? -1 : 1;
      b.onclick = otTap(dir);
      var down = function (e) { if (e && e.stopPropagation) e.stopPropagation(); otHoldStart(dir, b); };
      var up = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        if (otHold && otHold.btn === b) otHoldStop();
      };
      try {
        if (window.PointerEvent) {
          b.addEventListener('pointerdown', down, false);
          b.addEventListener('pointerup', up, false);
          b.addEventListener('pointercancel', up, false);
          b.addEventListener('pointerleave', up, false);
        } else {
          b.addEventListener('touchstart', down, { passive: true });
          b.addEventListener('touchend', up, { passive: true });
          b.addEventListener('touchcancel', up, { passive: true });
        }
      } catch (e) { /* 무시 */ }
    });
    if (!otDocBound) {
      otDocBound = true;
      var stop = function () { if (otHold) otHoldStop(); };
      try {
        if (window.PointerEvent) {
          document.addEventListener('pointerup', stop, true);
          document.addEventListener('pointercancel', stop, true);
        }
        document.addEventListener('touchend', stop, true);
        document.addEventListener('touchcancel', stop, true);
      } catch (e) { /* 무시 */ }
    }
    var w = otWrapEl();
    if (w) {
      w.onscroll = function () { otSync(w); };
      otSync(w);
    }
  }

  /* ---------- 출진 오프닝 컷인 ----------
     전쟁(아군 출진·적군 침공 방어전)이 시작되면 바로 전장으로 들어가지 않고
     지도 위에 고전 금테/나무 액자 창(art_march.webp)과
     "OO군의 OOO이 XX에 쳐들어갔다!" 안내 창을 먼저 띄운다.
     탭하거나 약 1.4초가 지나면 전장으로 — 타이머가 도는 환경이 아닌 테스트 스텁에서는 곧바로 들어간다. */
  var CUTIN_MS = 1400;
  var cutinState = null;
  function josaI(name) {
    var s = String(name || '');
    if (!s) return '';
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return s + '이';
    return s + (((c - 0xAC00) % 28) ? '이' : '가');
  }
  function cutinLine(info) {
    info = info || {};
    /* 76차 — 매복의 독 · 내응: 잠입 장수가 성문을 여는 컷인 */
    if (info.ambush) return '성 안의 ' + info.ambush + '이(가) 내응하여 성문을 열었다!';
    var fid = info.attacker || (st && st.playerFaction);
    var fname = (st && st.factions[fid]) ? st.factions[fid].name : '적';
    var lead = (info.officers && info.officers.length) ? info.officers[0] : '';
    return fname + '군의 ' + (lead ? josaI(lead) : '군이') + ' ' + info.to + '에 쳐들어갔다!';
  }
  function startCutin(info, next) {
    if (!animTimed) { next(); return false; }
    var el = $('cutin');
    if (!el) { next(); return false; }
    if (cutinState) finishCutin(false);
    var line = cutinLine(info);
    el.innerHTML = '<div class="cinbox">' +
      '<div class="cinframe"><img class="cinart" src="art_march.webp" alt="" draggable="false"></div>' +
      '<div class="cinline">' + esc(line) + '</div>' +
      '<div class="cinhint">탭하면 바로 전장으로</div></div>';
    el.classList.remove('hidden');
    modalSfx('open');                 /* 100차 — 출진 컷인 창 열림 효과음 */
    var cs = { next: next, done: false, timer: 0, line: line, info: info };
    cutinState = cs;
    el.onclick = function () { finishCutin(true); };
    try { cs.timer = setTimeout(function () { finishCutin(true); }, CUTIN_MS); } catch (e) { cs.timer = 0; }
    return true;
  }
  function finishCutin(callNext) {
    var cs = cutinState;
    if (!cs || cs.done) return false;
    cs.done = true;
    if (cs.timer) { try { clearTimeout(cs.timer); } catch (e) { /* 무시 */ } cs.timer = 0; }
    var el = $('cutin');
    if (el) { el.classList.add('hidden'); el.innerHTML = ''; el.onclick = null; }
    cutinState = null;
    if (callNext !== false && cs.next) cs.next();
    return true;
  }
  function cutinActive() { return !!(cutinState && !cutinState.done); }

  /* ---------- 56차 — 전투 중 ⚡ 자동전투 전환 ----------
     [⚡ 자동전투]를 누르면 아군 부대도 AI 전술(공격·돌격·화계·성문·이동)로
     AUTO_STEP_MS(300ms) 간격으로 한 걸음씩 싸운다. 버튼은 [⏸ 수동 복귀]로 바뀌고,
     일기토·전투 결과·포로 처리 창이 뜨거나 전투가 끝나면 타이머를 안전하게 멈춘다. */
  var AUTO_STEP_MS = 300;
  var autoBattle = false;
  var autoTimer = 0;
  var autoTicks = 0;
  function autoSyncBtn() {
    var el = $('bt-auto');
    if (!el) return;
    el.textContent = autoBattle ? '⏸ 수동 복귀' : '⚡ 자동전투';
    if (el.classList) el.classList.toggle('on', !!autoBattle);
    if (el.setAttribute) el.setAttribute('aria-pressed', autoBattle ? 'true' : 'false');
  }
  function autoClearTimer() {
    if (!autoTimer) return;
    try { clearTimeout(autoTimer); } catch (e) { /* 무시 */ }
    autoTimer = 0;
  }
  /* 자동전투를 멈춘다 — 타이머·AI 대기열을 비우고 버튼 표시를 되돌린다 */
  function autoStop(silent) {
    autoClearTimer();
    var was = autoBattle;
    autoBattle = false;
    autoTicks = 0;
    if (battle && SG3Battle.autoEnd) SG3Battle.autoEnd(battle);
    autoSyncBtn();
    if (was && !silent) toast('⏸ 수동 복귀 — 직접 부대를 조작한다.');
    return was;
  }
  function autoSchedule(ms) {
    autoClearTimer();
    if (!autoBattle) return;
    try {
      autoTimer = setTimeout(function () { autoTimer = 0; autoTick(); }, ms === undefined ? AUTO_STEP_MS : ms);
    } catch (e) { autoTimer = 0; }
  }
  function autoSfxFor(b, s) {
    if (s.act === 'fire') sfx('fire');
    else if (s.act === 'duel') sfx('duel');
    else if (s.act === 'gate') sfx('gate');
    else if (s.act === 'charge') { sfx('charge'); sfx('clash'); }
    else if (s.act === 'attack') {
      var lk = b.lastAtk && b.lastAtk.kind;
      if (lk === 'firearrow') { sfx('fire'); sfx('clash'); }
      else if (s.unit && SG3Battle.isRanged(s.unit)) sfx('arrow');
      else { sfx('attack'); sfx('clash'); }
    }
  }
  /* 자동전투 한 걸음 — 아군 차례이면 AI 전술로 한 부대(또는 한 칸)를 움직이고,
     적 차례이면 aiDrive 가 도는 동안 잠시 기다린다 */
  function autoTick() {
    var b = battle;
    if (!autoBattle) return;
    if (!b || b.over) {
      autoStop(true);
      if (b && b.over && !isModalOpen()) showBattleResult();
      return;
    }
    /* 일기토·결과·포로 창이 뜨면 자동전투를 안전하게 멈춘다 */
    if (isModalOpen() || duelState) { autoStop(true); return; }
    if (++autoTicks > 1500) { autoStop(true); return; }
    if (animating) { autoSchedule(); return; }
    if (b.side !== b.playerSide) { aiDrive(); autoSchedule(); return; }
    var s = SG3Battle.autoStep(b, st);
    if (!s || s.kind === 'done') {
      /* 내 진영 끝 → 적 진영으로 넘긴다 */
      bsel = null; bmode = 'move';
      SG3Battle.phaseBegin(b, st);
      blogRender(); renderBattle();
      saveResume();
      if (b.over) { autoStop(true); showBattleResult(); return; }
      if (b.side !== b.playerSide) aiDrive();
      autoSchedule();
      return;
    }
    if (s.kind === 'step') {
      sfx('step');
      renderBattle();
      saveResume();
      autoSchedule();
      return;
    }
    if (s.kind === 'act') {
      blogRender();
      autoSfxFor(b, s);
      renderBattle();
      if (s.act === 'attack' || s.act === 'charge') { clashSync(b); dmgSync(b); }
      if (b.lastAtk && b.lastAtk.seq !== bannerShownSeq) {
        bannerShownSeq = b.lastAtk.seq;
        strikeShownSeq = b.lastAtk.seq;      /* 같은 일격을 다시 큰 창으로 띄우지 않는다 */
        strikeBanner(b.lastAtk);
      }
      if (s.msg) { var infoEl = $('bt-info'); if (infoEl) infoEl.textContent = s.msg; }
      saveResume();
      if (b.over) { autoStop(true); showBattleResult(); return; }
      autoSchedule();
      return;
    }
    autoSchedule();
  }

  /* ---------- 전투 ---------- */
  function startBattle(from, to, officers, playerSide, attackerFid, isAI, supply, reinfPick) {
    /* 51차 — 출진할 때 정한 군자금·군량을 전장으로 가져간다.
       고르지 않은 전투(AI 출진·방어전)에는 엔젠이 비례 추천량을 잡는다. */
    /* 77차 — 같이하기: 내 턴 완료·다른 군주 전투 중이면 출진을 잠근다 */
    if (st && st.mp && st.mp.on && st.mpLocal && st.mpLocal.blocked && !isAI) { toast(st.mpLocal.why || '지금은 출진할 수 없다.'); return; }
    var sup = supply;
    if (!sup) sup = SG3Engine.sortieSuggest(st, from, officers);
    var b = SG3Battle.create(st, {
      from: from, to: to, attacker: attackerFid || st.playerFaction,
      officers: officers, playerSide: playerSide,
      gold: Math.max(0, Math.floor(Number(sup.gold) || 0)),
      food: Math.max(0, Math.floor(Number(sup.food) || 0))
    });
    /* 79차 — 출진/방어 경보에서 미리 고른 원군을 전투 시작 시점에 요청해 둔다.
       이미 2~3합 뒤에 도착하도록 예약되므로, 전투 중 [원군] 버튼은 used=true 로 잠긴다. */
    if (reinfPick) {
      var rr = SG3Battle.requestReinforce(b, st, reinfPick, playerSide);
      if (rr && rr.ok) toast('📣 ' + rr.from + '에 원군을 요청했다 — ' + rr.delay + '합 뒤 도착');
      else if (rr && rr.msg) toast(rr.msg, 'warn');
    }
    /* 77차 — 같이하기: 전투 시작 잠금 — 다른 기기에는 "⚔️ {군주} 전투 진행 중..." 배너 */
    if (st && st.mp && st.mp.on && window.SG3MP) SG3MP.onBattleStart(from, to, officers, playerSide, attackerFid);
    fromAIQueue = !!isAI;
    var go = function () {
      openBattleScreen(b);
      saveResume();          // 전투에 들어간 순간부터 복구 기록을 남긴다
    };
    /* 출진 오프닝 컷인 — 지도 위 액자 창을 탭하거나 1.4초 뒤 전장으로 */
    startCutin({ attacker: attackerFid || st.playerFaction, officers: officers, from: from, to: to, playerSide: playerSide,
      ambush: (b.ambush && b.ambush.officer) || null }, go);
  }

  /* ---------- 전장 격자 크기 맞춤 (61차 — 6방향 육각 전장) ----------
     #bgrid 의 실제 가용 넓이·높이로 pointy-top 육각 한 변(폭 hexW)을 계산해
     #grid 에 px 로 박아 넣는다. 홀수 행(y%2===1)을 오른쪽으로 반 칸(0.5*hexW) 민
     12.5칸 폭 × 10행(높이 7.75*hexH) 벌집이 모바일 세로·가로 회전·PC 어디서도
     잘리지 않고 꽉 차게 들어간다. 컨테이너 자신의 clientWidth/Height 를 쓰므로
     회전 변환(transform)에 영향받지 않는다. */
  var BGRID_PAD_W = 12, BGRID_PAD_H = 10;
  var HEX_ROW_H = 0.75;                  // 행 간격 = 0.75 * 육각 높이
  var HEX_RATIO = 2 / Math.sqrt(3);      // pointy-top 육각 높이 / 폭 ≈ 1.1547
  function fitBattleGrid() {
    if (!battle) return null;
    var wrap = $('bgrid'), g = $('grid');
    if (!wrap || !g) return null;
    var avW = 0, avH = 0;
    if (typeof wrap.clientWidth === 'number') avW = wrap.clientWidth;
    if (typeof wrap.clientHeight === 'number') avH = wrap.clientHeight;
    if ((!avW || !avH) && wrap.getBoundingClientRect) {
      var r = wrap.getBoundingClientRect();
      if (r) { avW = avW || r.width || 0; avH = avH || r.height || 0; }
    }
    var W = battle.W || 12, H = battle.H || 10;
    var availW = Math.max(36, (avW || 300) - BGRID_PAD_W);
    var availH = Math.max(36, (avH || 300) - BGRID_PAD_H);
    var cols = W + 0.5;                             // 반 칸 오프셋 포함 12.5칸
    var rowSpan = 1 + (H - 1) * HEX_ROW_H;          // 육각 높이 단위 높이 (10행 = 7.75)
    var cell = Math.floor(Math.min(availW / cols, availH / (rowSpan * HEX_RATIO)));
    if (!isFinite(cell) || cell < 6) cell = 6;
    if (cell > 120) cell = 120;
    var gw = Math.floor(cell * cols), gh = Math.floor(cell * rowSpan * HEX_RATIO);
    g.style.width = gw + 'px';
    g.style.height = gh + 'px';
    g.style.maxWidth = 'none';
    g.style.gap = '';
    g.style.gridTemplateColumns = '';
    g.style.gridTemplateRows = '';
    if (g.style.setProperty) {
      g.style.setProperty('--cs', cell + 'px');
      g.style.setProperty('--ch', (cell * HEX_RATIO) + 'px');
      g.style.setProperty('--hw', (100 / cols).toFixed(4) + '%');
      g.style.setProperty('--vh', (100 / rowSpan).toFixed(4) + '%');
    }
    g.setAttribute('data-fit', cell >= 46 ? 'lg' : (cell >= 30 ? 'md' : 'sm'));
    return { cell: cell, w: gw, h: gh, hexW: cell, hexH: Math.round(cell * HEX_RATIO * 10) / 10, cols: cols, rows: rowSpan };
  }
  /* 레이아웃이 바뀐 직후(회전 토글·리사이즈·전투 시작)에는 한 번 더 맞춘다 */
  function fitBattleLater() {
    if (!battle) return;
    fitBattleGrid();
    if (typeof window !== 'undefined' && window.requestAnimationFrame) {
      window.requestAnimationFrame(function () { fitBattleGrid(); });
    }
  }

  function renderBattle() {
    if (!battle) return;
    var b = battle;
    var sm = SG3Battle.summary(b);
    var hsb = isHotseatBattle(b);
    var btTurnEl = $('bt-turn');
    if (hsb) {
      /* 99차 — 사람 vs 사람 대전: 지금 조작 중인 진영·세력을 화면 상단에 또렷하게 */
      btTurnEl.textContent = b.turn + '합 · ' + (b.side === 'atk'
        ? ('공격측 ' + b.hotseat.atkP + 'P · ' + b.hotseat.atkName + '군')
        : ('수비측 ' + b.hotseat.defP + 'P · ' + b.hotseat.defName + '군')) + ' 차례';
      btTurnEl.classList.add('hs-turn');
      btTurnEl.setAttribute('data-side', b.side);
    } else {
      btTurnEl.textContent = b.turn + '합 · ' + (b.side === 'atk' ? '공격군' : '수비군') + ' 차례' + (b.side === b.playerSide ? ' (내 차례)' : '');
      btTurnEl.classList.remove('hs-turn');
      btTurnEl.removeAttribute('data-side');
    }
    /* 전장 상단 — ☀ 맑음 · 바람 동풍 / 🌧 비 · 바람 북풍 */
    var wxEl = $('bt-wx');
    if (wxEl) {
      wxEl.textContent = SG3Battle.weatherText(b);
      wxEl.className = 'wx' + (SG3Battle.isRaining(b) ? ' rain' : '');
    }
    /* 전투 상단 — 남은 군자금·군량 (51차) */
    var supEl = $('bt-sup');
    if (supEl) {
      if (b.supply && b.supply.carried) {
        var mySide = hsb ? b.side : (b.playerSide || 'atk');
        var mg = SG3Battle.goldOf(b, mySide), mf = SG3Battle.foodOf(b, mySide);
        supEl.textContent = '💰' + fmt(mg) + ' · 🍚' + fmt(mf);
        supEl.className = 'sup' + (mf <= 0 ? ' empty' : (mf < 300 ? ' low' : ''));
        supEl.title = (mySide === 'atk' ? '지참한' : '성에 남은') + ' 군자금 ' + fmt(mg) + ' · 군량 ' + fmt(mf) +
          (mf <= 0 ? ' — 군량이 바닥나 매 턴 아사한다' : '');
      } else {
        supEl.textContent = '';
        supEl.className = 'sup';
      }
    }
    var atkBox = $('bt-atk'), defBox = $('bt-def');
    atkBox.classList.toggle('on', b.side === 'atk');
    defBox.classList.toggle('on', b.side === 'def');
    var atkName = st.factions[b.attacker] ? st.factions[b.attacker].name : '공격';
    var defName = b.defender && st.factions[b.defender] ? st.factions[b.defender].name : '수비';
    var atkLab = hsb ? ('공격군 · ' + b.hotseat.atkP + 'P ' + atkName) : ('공격군 · ' + atkName);
    var defLab = hsb ? ('수비군 · ' + b.hotseat.defP + 'P ' + defName) : ('수비군 · ' + defName);
    atkBox.innerHTML = '<div class="k">' + atkLab + '</div><div class="v">' + fmt(sm.atk.troops) + ' <span style="font-size:10px;color:#9a917d">사기 ' + sm.atk.morale + '</span></div>';
    defBox.innerHTML = '<div class="k">' + defLab + '</div><div class="v">' + fmt(sm.def.troops) + ' <span style="font-size:10px;color:#9a917d">사기 ' + sm.def.morale + '</span></div>';

    var g = $('grid');
    var reachSet = {};
    if (bsel && !bsel.moved && !bsel.acted && b.side === b.playerSide && !b.over) {
      SG3Battle.reachable(b, bsel).forEach(function (p) { reachSet[p.x + ',' + p.y] = 1; });
    }
    /* 80차 — 등성(성벽 타고 오르기): 성벽 바로 옆 빈 성벽 칸을 사다리로 표시 */
    var climbSet = {};
    if (bsel && !bsel.climb && !bsel.acted && b.side === b.playerSide && !b.over &&
        (bmode === 'climb' || bmode === 'move') && SG3Battle.climbTargets) {
      SG3Battle.climbTargets(b, bsel).forEach(function (p) { climbSet[p.x + ',' + p.y] = 1; });
    }
    var h = '';
    var spanCols = b.W + 0.5;                       // 홀수 행 반 칸 오프셋 포함
    var spanRows = 1 + (b.H - 1) * 0.75;            // 육각 높이 1 + (H-1)*0.75
    for (var y = 0; y < b.H; y++) {
      for (var x = 0; x < b.W; x++) {
        var c = SG3Battle.cell(b, x, y);
        var cls = 'c ' + tcls(c.t) + (c.fire > 0 ? ' fire' : '') + ((c.t === 's' || c.t === 'q') && c.raided ? ' raided' : '');
        var isClimb = !!climbSet[x + ',' + y];
        if (isClimb) cls += ' climb';
        var u = SG3Battle.unitAt(b, x, y);
        var climbTag = (u && u.climb) ? ('🪜 등반 ' + u.climb.stage + '/' + u.climb.total) : '';
        /* 68차 — 인연 시너지가 발동 중인 부대의 칸은 금빛으로 빛난다 */
        var synU = (u && SG3Battle.synergyOf) ? SG3Battle.synergyOf(b, u) : { on: false };
        if (synU.on) cls += ' syn';
        var tinner = '';
        var uhtml = '';
        var ti = SG3Battle.terrainOf ? SG3Battle.terrainOf(c.t) : null;
        var tip = ti ? (ti.n + ' — 이동 ' + ti.move + ' · ' + ti.note) : '';
        if (c.t === 'g') {
          var gp = c.gateMax ? Math.max(0, Math.min(100, Math.round(c.gateHp / c.gateMax * 100))) : 0;
          tinner = '<div class="gt"><span class="gd">門</span>' +
            '<span class="gv">' + (c.gateHp > 0 ? c.gateHp : '破') + '</span>' +
            '<span class="ghp"><i style="width:' + gp + '%"></i></span></div>';
          tip = '성문 — 내구도 ' + c.gateHp + (c.gateMax ? ' / ' + c.gateMax : '') + (c.gateHp > 0 ? ' · 옆에서 부숴야 열린다' : ' · 무너져 지나갈 수 있다');
        }
        if (c.t === 'w') tinner = '';
        if (isClimb) tip = '🪜 등성 — 성벽을 타고 오른다 (3합 소요 · 병력 -15%)';
        if (c.t === 's') {
          tinner = c.raided ? '<span class="sup burnt">🔥</span>' : '<span class="sup">량</span>';
          tip = '수비군 군량고' + (c.raided ? ' — 습격당해 불탔다' : ' — 공격군이 습격하면 수비군 군량·사기가 급락한다 (습격 1회)');
        }
        if (c.t === 'q') {
          tinner = c.raided ? '<span class="sup burnt">🔥</span>' : '<span class="sup camp">보</span>';
          tip = '공격군 보급 진영' + (c.raided ? ' — 습격당해 불탔다' : ' — 수비군이 습격하면 공격군 군량·사기가 급락한다 (습격 1회)');
        }
        if (u) {
          var tk = { '보병': 'inf', '기마': 'cav', '노궁': 'bow', '강노': 'hbow' }[u.type] || 'inf';
          var onw = u.side === 'def' && c.t === 'w';      // 성벽 위 수비 — 피해 38% 경감
          var onwAtk = u.side === 'atk' && c.t === 'w';   // 80차 — 등성으로 올라선 공격군
          var climbing = !!u.climb;                       // 80차 — 등반 중
          var shipU = !!(SG3Battle.onShip && SG3Battle.onShip(b, u));   // 84차 — 전선(배) 탄 부대
          var tpDef = SG3Battle.TYPE[u.type] || { icon: '🛡️', label: '보병' };
          uhtml = '<div class="u ' + u.side + ' ty-' + tk + (onw ? ' onwall' : '') + (onwAtk ? ' onwallatk' : '') +
            (climbing ? ' climbing' : '') + (shipU ? ' onship' : '') + (bsel && bsel.id === u.id ? ' sel' : '') + '">' +
            (onw ? '<i class="wallb" title="성벽 위 — 받는 피해 -38%">🛡️</i>' : '') +
            (onwAtk ? '<i class="wallb atkwallb" title="성벽 위 공격군 — 성안으로 내려와 공격할 수 있다">🪜</i>' : '') +
            (shipU ? '<i class="shipb" title="🚢 전선 — 수상에서 기동 +' + SG3Battle.SHIP_MP_BONUS + ' · 공격 +' + Math.round(SG3Battle.SHIP_ATK * 100 - 100) + '% · 방어 +' + Math.round(SG3Battle.SHIP_DEF * 100 - 100) + '%">🚢</i>' : '') +
            (synU.on ? '<i class="synb" title="인연 시너지 — ' + esc(synU.bondName + ' (' + synU.partners.join('·') + ')') + '">✨</i>' : '') +
            /* 병종 아이콘 + 짧은 라벨 — 보병 🛡 · 기마 🐎 · 노궁 🏹 · 강노 🎯 (51차) */
            '<span class="tbadge" title="' + esc(u.type + ' 부대') + '">' + tpDef.icon + '<i>' + esc(tpDef.label || u.type) + '</i></span>' +
            '<span class="unipor">' + SG3Portrait.portrait(u.officer || u.name, { age: Math.max(0, st.year - (SG3.OFF[u.officer] ? SG3.OFF[u.officer].birth : 180)), size: 18 }) + '</span>' +
            /* 62차 — 육각 타일 3단: 병종(위) · 장군 이름(가운데 .unm) · 병력(아래 .uhp) */
            '<span class="unm">' + esc(u.name.slice(0, 2)) + (u.treasures && u.treasures.length ? '<i class="treico tb">💎</i>' : '') + '</span>' +
            (u.confused > 0 ? '<i class="conf" title="혼란 — ' + u.confused + '턴 행동 불가">惑</i>' : '') +
            '<span class="uhp"><span class="ty">' + tpDef.icon + '</span>' + kfmt(u.troops) + '</span>' +
            '<span class="ow">' + (SG3Battle.isRanged(u) ? '🏹' + u.shots + ' · ' : '') + '사기' + Math.round(u.morale) + '</span></div>';
          if (ti) tip = u.name + ' · ' + u.type + ' · 지형 ' + ti.n +
            (onw ? ' · 🛡️ 성벽 위 (받는 피해 -38%)' : '') +
            (onwAtk ? ' · 🪜 성벽 위 공격군 — 성안으로 내려와 싸운다' : '') +
            (shipU ? ' · 🚢 전선 (수상 — 기동 +' + SG3Battle.SHIP_MP_BONUS + ' · 공격 +' + Math.round(SG3Battle.SHIP_ATK * 100 - 100) + '% · 방어 +' + Math.round(SG3Battle.SHIP_DEF * 100 - 100) + '%)' : '') +
            (climbing ? ' · 🪜 등반 ' + u.climb.stage + '/' + u.climb.total + ' (3합 소요 · 등반 중 행동 불가)' : '') +
            (synU.on ? ' · ✨ 인연 ' + synU.bondName + ' (' + synU.partners.join('·') + ') 공격 +' + Math.round(synU.atk * 100) + '% · 방어 +' + Math.round(synU.def * 100) + '%' : '') +
            (u.treasures && u.treasures.length ? ' · 💎 ' + u.treasures.join('·') : '');
        }
        /* 61차 — 육각 타일: 홀수 행은 반 칸(0.5) 오른쪽으로 오프셋, 행 간격 0.75 */
        var leftPct = ((x + ((y & 1) ? 0.5 : 0)) * 100 / spanCols).toFixed(4);
        var topPct = (y * 0.75 * 100 / spanRows).toFixed(4);
        var fhtml = c.fire > 0 ? '<span class="firefx"><span class="fl">🔥</span><span class="flc">' + c.fire + '</span></span>' : '';
        h += '<div class="' + cls + '" data-x="' + x + '" data-y="' + y + '" data-t="' + c.t + '" style="left:' + leftPct + '%;top:' + topPct + '%"' +
          (tip ? ' title="' + esc(tip) + '"' : '') + '>' +
          '<div class="hx"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + tinner + fhtml + '</div>' + uhtml +
          (!u && reachSet[x + ',' + y] ? '<div class="mv"></div>' : '') +
          (isClimb && !u ? '<div class="ladder" title="🪜 등성 — 3합 소요 · 병력 -15%">🪜</div>' : '') +
          (climbTag ? '<div class="climbb" title="등반 ' + (u.climb.stage) + '/' + (u.climb.total) + ' — 이 합은 행동을 마쳤다">' + climbTag + '</div>' : '') + '</div>';
      }
    }
    g.innerHTML = h;
    Array.prototype.forEach.call(g.querySelectorAll('.c'), function (el) {
      el.onclick = function () {
        onCell(parseInt(el.getAttribute('data-x'), 10), parseInt(el.getAttribute('data-y'), 10));
      };
    });
    fxReattach();                      // 55차 — 1초짜리 칼·사망 숫자는 격자를 다시 그려도 살아 있게
    fitBattleGrid();
    updateBattleInfo();
    Array.prototype.forEach.call(document.querySelectorAll('#battle .bcmds button'), function (bt) {
      var cmd = bt.getAttribute('data-cmd');
      bt.classList.toggle('on', cmd === 'arrow' ? !!b.fireArrow : (cmd === 'gold' ? !!bgold : bmode === cmd));
      if (cmd === 'reinforce') bt.classList.toggle('used', !!(b.reinforce && b.reinforce.used));
    });
    autoSyncBtn();                     /* 56차 — ⚡ 자동전투 ↔ ⏸ 수동 복귀 버튼 표시 */
    noticeSync(b);                     /* 67차 — 원군·습격·계략 상단 알림 띠 */
  }

  function tcls(t) {
    return { p: 'plain', f: 'forest', h: 'hill', r: 'river', m: 'swamp', w: 'wall', g: 'gate', s: 'supply', q: 'camp' }[t] || 'plain';
  }

  /* ---------- ⚔️ 칼 교차 연출 (55차: 약 1초 유지) ----------
     공격·돌격이 닿은 칸 위에 두 자루의 검이 엇갈려 크게 떠올라 좌우로 흔들린 뒤 사라진다.
     renderBattle() 이 격자를 다시 그린 뒤에 부르므로 칸이 이미 새로 만들어져 있다.
     AI 차례처럼 renderBattle() 이 잇달아 불려도 칼·사망 숫자가 1초를 채우도록
     fxLive 에 살아 있는 연출을 기억해 두고 fxReattach() 가 새 칸에 다시 붙인다. */
  var CLASH_MS = 1000;        // 칼 흔들림 유지 — 약 1초
  var DMG_POP_MS = 1000;      // 사망 숫자 유지 — 1초
  var fxLive = [];
  function fxFindCell(x, y) {
    var g = $('grid');
    if (!g) return null;
    var cellEl = null;
    Array.prototype.forEach.call(g.querySelectorAll('.c'), function (el) {
      if (cellEl) return;
      if (String(el.getAttribute('data-x')) === String(x) && String(el.getAttribute('data-y')) === String(y)) cellEl = el;
    });
    return cellEl;
  }
  function fxArm(rec, ms) {
    fxLive.push(rec);
    try { if (typeof setTimeout === 'function') setTimeout(function () { fxKill(rec); }, ms); } catch (e) { /* 무시 */ }
  }
  function fxKill(rec) {
    if (!rec || rec.dead) return;
    rec.dead = true;
    var el = rec.el;
    if (el && el.parentNode) el.parentNode.removeChild(el);
    var i = fxLive.indexOf(rec);
    if (i >= 0) fxLive.splice(i, 1);
  }
  /* 격자를 다시 그린 뒤에도 살아 있는 칼·사망 숫자를 제 칸에 도로 붙인다 */
  function fxReattach() {
    if (!fxLive.length) return;
    for (var i = fxLive.length - 1; i >= 0; i--) {
      var f = fxLive[i];
      if (!f || f.dead) { fxLive.splice(i, 1); continue; }
      var c = fxFindCell(f.x, f.y);
      if (!c) continue;
      if (f.el.parentNode !== c) c.appendChild(f.el);
      if (c.classList) c.classList.add('hitfx');
    }
  }
  var SWORD_SHAPE = '<rect x="55.5" y="7" width="9" height="63" rx="4.5" fill="url(#sg3steel)" stroke="#20262c" stroke-width="1.6"/>' +
    '<path d="M55.5 8 L60 1.5 L64.5 8 Z" fill="#f2fbfd" stroke="#20262c" stroke-width="1.4"/>' +
    '<rect x="41" y="70" width="38" height="7" rx="3.5" fill="url(#sg3gold)" stroke="#5c4212" stroke-width="1.4"/>' +
    '<rect x="54" y="77" width="12" height="20" rx="6" fill="#5b3a22" stroke="#2c1b0e" stroke-width="1.2"/>' +
    '<circle cx="60" cy="101" r="7" fill="url(#sg3gold)" stroke="#5c4212" stroke-width="1.4"/>';
  function clashSvg() {
    return '<span class="cw"></span><svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="sg3steel" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0" stop-color="#ffffff"/><stop offset=".42" stop-color="#cfdde1"/>' +
      '<stop offset=".62" stop-color="#8fa4ac"/><stop offset="1" stop-color="#eef8fa"/></linearGradient>' +
      '<linearGradient id="sg3gold" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#f8e6ae"/><stop offset="1" stop-color="#a97f28"/></linearGradient></defs>' +
      '<g class="ws"><g transform="rotate(38 60 60)">' + SWORD_SHAPE + '</g>' +
      '<g transform="rotate(-38 60 60)">' + SWORD_SHAPE + '</g></g></svg>';
  }
  /* (x, y) 칸 위에 연출을 띄운다 — big 이면 돌격(더 크고 오래 흔들린다) */
  function clashAt(x, y, big) {
    var cellEl = fxFindCell(x, y);
    if (!cellEl) return null;
    var el = document.createElement('div');
    el.className = 'clashfx' + (big ? ' big' : '');
    el.innerHTML = clashSvg();
    cellEl.appendChild(el);
    if (cellEl.classList) cellEl.classList.add('hitfx');
    fxArm({ el: el, x: x, y: y, dead: false }, CLASH_MS);
    return el;
  }
  /* 전투 엔진이 마지막 타격을 기록했다면 그 칸에 연출을 띄운다 */
  var clashShownSeq = 0;
  function clashSync(b) {
    if (!b || !b.lastHit) return null;
    if (b.hitSeq === clashShownSeq) return null;
    clashShownSeq = b.hitSeq;
    if (b.lastHit.kind === 'arrow') return null;          // 보통 활은 칼이 부딪히지 않는다
    return clashAt(b.lastHit.x, b.lastHit.y, b.lastHit.kind === 'charge');
  }
  /* 일제공격 — 가담한 부대 수만큼 교전 칸마다 한꺼번에 칼 교차를 띄운다 */
  function clashAll(hits) {
    if (!hits || !hits.length) return 0;
    var n = 0;
    hits.forEach(function (h) {
      if (h && clashAt(h.x, h.y, false)) n++;
    });
    return n;
  }
  /* ---------- 💀 사망 숫자 (.dmgpop, 55차) ----------
     공격으로 맞은 부대 칸 위에 실제 손실 숫자 '-812' 를 1초 동안 띄운다.
     반격·반동으로 때린 쪽이 잃은 숫자 '-240' 은 그 부대 칸 위에 금빛(.ally)으로 띄운다. */
  function dmgPopAt(x, y, amount, ally) {
    amount = Math.round(amount || 0);
    if (!(amount > 0)) return null;
    var cellEl = fxFindCell(x, y);
    if (!cellEl) return null;
    var el = document.createElement('div');
    el.className = 'dmgpop' + (ally ? ' ally' : '');
    el.textContent = '-' + fmt(amount);
    cellEl.appendChild(el);
    if (cellEl.classList) cellEl.classList.add('hitfx');
    fxArm({ el: el, x: x, y: y, dead: false }, DMG_POP_MS);
    return el;
  }
  var dmgShownSeq = 0;
  /* 새 일격이면 마지막 공격 결과(lastAtk)에서 적·아군 손실 숫자를 읽어 칸 위에 띄운다 */
  function dmgSync(b) {
    if (!b || !b.lastAtk) return 0;
    var a = b.lastAtk;
    if (a.seq === dmgShownSeq) return 0;
    dmgShownSeq = a.seq;
    var n = 0;
    if (a.kind === 'allout') {
      (a.hits || []).forEach(function (h) {
        if (!h) return;
        if (h.dmg > 0 && dmgPopAt(h.x, h.y, h.dmg, h.defSide === b.playerSide)) n++;
        if (h.counter > 0 && h.atkX !== undefined && dmgPopAt(h.atkX, h.atkY, h.counter, h.atkSide === b.playerSide)) n++;
      });
      return n;
    }
    if (a.kind === 'gate' || a.kind === 'duel') return 0;
    var lh = b.lastHit;
    if (!lh) return 0;
    if (a.dmg > 0 && dmgPopAt(lh.x, lh.y, a.dmg, a.defSide === b.playerSide)) n++;
    if (a.counter > 0 && lh.ax !== undefined && dmgPopAt(lh.ax, lh.ay, a.counter, a.atkSide === b.playerSide)) n++;
    return n;
  }
  /* ---------- 53차 — 사기 독려 배지 (📣 +N) ----------
     독려한 부대와 인접 아군 칸 위에 사기 상승 배지가 떠올라 사라진다. */
  var cheerShownSeq = 0;
  function cheerFx(last) {
    if (!last || !last.units || !last.units.length) return 0;
    if (last.seq === cheerShownSeq) return 0;
    cheerShownSeq = last.seq;
    var g = $('grid');
    if (!g) return 0;
    var n = 0;
    last.units.forEach(function (gu) {
      var cellEl = null;
      Array.prototype.forEach.call(g.querySelectorAll('.c'), function (el) {
        if (!cellEl && String(el.getAttribute('data-x')) === String(gu.x) && String(el.getAttribute('data-y')) === String(gu.y)) cellEl = el;
      });
      if (!cellEl) return;
      var el = document.createElement('div');
      el.className = 'cheerfx';
      el.innerHTML = '<b>+' + gu.amount + '</b><i>' + (gu.main ? '📣 사기' : '사기') + '</i>';
      cellEl.appendChild(el);
      if (cellEl.classList) cellEl.classList.add('hitfx');
      var kill = function () { if (el.parentNode) el.parentNode.removeChild(el); };
      try { if (typeof setTimeout === 'function') setTimeout(kill, 980); } catch (e) { /* 무시 */ }
      n++;
    });
    return n;
  }

  /* ---------- 67차 — 낙석·수계 칸 연출 (.stratfx) ----------
     맞은 육각 칸(.c) 위에 바위가 굴러떨어지거나 물결이 솟는 연출을 1초 안팎 띄운다. */
  function stratFxAt(x, y, kind) {
    var cellEl = fxFindCell(x, y);
    if (!cellEl) return null;
    var el = document.createElement('div');
    el.className = 'stratfx ' + kind;
    el.innerHTML = kind === 'rock'
      ? '<span>🪨</span><span>🪨</span><span>⛰</span>'
      : '<span>🌊</span><span>💧</span>';
    cellEl.appendChild(el);
    if (cellEl.classList) cellEl.classList.add('hitfx');
    fxArm({ el: el, x: x, y: y, dead: false }, 900);
    return el;
  }
  function stratFxSync(b) {
    if (!b || !b.lastStrat) return null;
    var s = b.lastStrat;
    if (s.kind !== 'rockfall' && s.kind !== 'water') return null;
    if (!s.seq || s.seq === stratShownSeq) return null;
    stratShownSeq = s.seq;
    return stratFxAt(s.x, s.y, s.kind === 'rockfall' ? 'rock' : 'water');
  }

  /* ============================================================
     전투 결과 큰 창 — 공격 · 돌격 · 불화살 · 성문 · 일제공격
     · 공격자/방어자 이름·초상화, 명령 종류, 적에게 준 피해와 남은 병력,
       아군 반동(반격) 피해와 남은 병력, 치명타·성벽 방어·사기 변화를 한 판에 보여 준다.
     · 플레이어 공격은 큰 창(#bresult)을 띄우고 탭이나 [확인]으로 닫는다.
     · 창은 **1초 뒤 저절로 닫힌다**(STRIKE_AUTOCLOSE_MS) — 전투 흐름이 멈춰 보이지 않게.
       그 전에 탭·[확인]으로 닫으면 남은 타이머를 지워, 뒤따라 창을 건드리지 않게 한다.
     · AI 공격은 흐름을 막지 않도록 격자 위 한 줄 띔(#bstrike)로만 보여 준다.
     · 테스트·자동 진행은 closeBattleResult() 로 바로 닫을 수 있다.
     ============================================================ */
  var strikeShownSeq = 0;
  var bannerShownSeq = 0;
  /* ── 결과 창 1초 자동 닫힘 ──
     창이 뜰 때마다 타이머를 새로 걸고, 닫히면(탭·[확인]·자동·전투 종료) 반드시 지운다.
     옛 타이머가 남아 있으면 다음 창을 1초도 안 되어 닫아 버리므로 등록 전에도 한 번 지운다. */
  var STRIKE_AUTOCLOSE_MS = 1000;
  var strikeTimer = 0;
  function clearStrikeTimer() {
    if (!strikeTimer) return;
    try { clearTimeout(strikeTimer); } catch (e) { /* 무시 */ }
    strikeTimer = 0;
  }
  function armStrikeTimer() {
    clearStrikeTimer();
    try {
      strikeTimer = setTimeout(function () {
        strikeTimer = 0;
        closeBattleResult();          // 1초가 지나면 저절로 닫힌다
      }, STRIKE_AUTOCLOSE_MS);
    } catch (e) { strikeTimer = 0; }
  }
  var STRIKE_LABEL = {
    attack: '공격', charge: '돌격', arrow: '원거리 사격', firearrow: '불화살',
    gate: '성문 공격', allout: '일제공격'
  };
  function strikeLabel(a) { return STRIKE_LABEL[a && a.kind] || '공격'; }
  function sideLab(s) { return s === 'def' ? '수비군' : '공격군'; }

  function strikePerson(name, side, type, officer) {
    if (!name) return '<div class="brside"></div>';
    return '<div class="brside ' + (side === 'def' ? 'd' : 'a') + '">' +
      por(officer || name, 'md') +
      '<div class="bn">' + esc(name) + '</div>' +
      '<div class="bt">' + esc(type || '') + '</div></div>';
  }

  function strikeCardHtml(a) {
    var b = battle;
    var h = '<div class="brhd"><span class="bk">' + esc(strikeLabel(a)) + '</span>' +
      '<span class="bw">' + (b ? b.turn + '합 · ' : '') + sideLab(a.atkSide) + ' → ' + sideLab(a.defSide) + '</span></div>';

    /* 성문 부수기 — 성문 내구도만 줄어든다 */
    if (a.kind === 'gate') {
      h += '<div class="brrow">' + strikePerson(a.atk, a.atkSide, a.atkType, a.atkOfficer) +
        '<div class="brmid"><div class="bd">' + (a.gateBroken ? '💥' : '-' + fmt(a.gateDmg)) + '</div>' +
        '<div class="bl">' + (a.gateBroken ? '성문 돌파' : '내구도') + '</div></div>' +
        '<div class="brside d"><div class="bn">성문</div><div class="bt">' + (a.gateBroken ? '무너짐' : '남은 ' + fmt(a.gateHp)) + '</div></div></div>' +
        '<div class="brline"><span>성문 내구도</span><b>' + (a.gateBroken ? '무너져 지나갈 수 있다' : fmt(a.gateHp) + ' / ' + fmt(a.gateMax)) + '</b></div>' +
        '<div class="brline"><span>아군 남은 병력</span><b>' + fmt(a.atkLeft) + '</b></div>' +
        '<div class="brtags">' + (a.gateBroken ? '<span class="crit">성문 돌파!</span>' : '<span>아직 막혀 있다</span>') + '</div>';
      return h;
    }

    /* 일제공격 — 부대별 피해를 한 장에 모은다 */
    if (a.kind === 'allout') {
      h += '<div class="brrow"><div class="brmid" style="flex:1;min-width:0">' +
        '<div class="bd">-' + fmt(a.dmg) + '</div><div class="bl">' + (a.count || 0) + '부대 일제공격</div></div></div>';
      h += '<div class="brline"><span>적 남은 병력</span><b>' + fmt(a.defLeft) + '</b></div>';
      h += '<div class="brline"><span>아군 반동 합계</span><b class="neg">-' + fmt(a.counter) + '</b></div>';
      (a.strikes || []).forEach(function (s) {
        h += '<div class="brline"><span>' + esc(s.atk) + ' → ' + esc(s.def) + '</span>' +
          '<span><b class="neg">-' + fmt(s.dmg) + '</b> · 적 ' + fmt(s.defLeft) + '</span></div>';
      });
      return h;
    }

    /* 공격 · 돌격 · 원거리 · 불화살 */
    h += '<div class="brrow">' + strikePerson(a.atk, a.atkSide, a.atkType, a.atkOfficer) +
      '<div class="brmid"><div class="bd">-' + fmt(a.dmg) + '</div><div class="bl">적 사상</div></div>' +
      strikePerson(a.def, a.defSide, a.defType, a.defOfficer) + '</div>';
    h += '<div class="brline"><span>적 남은 병력</span><b>' + fmt(a.defLeft) +
      (a.defBefore ? ' <span style="color:#8d8574">/ ' + fmt(a.defBefore) + '</span>' : '') + '</b></div>';
    if (a.defMoraleDelta) {
      h += '<div class="brline"><span>적 사기</span><b class="neg">' + fmt(a.defMoraleDelta) + '</b><b>' + a.defMorale + '</b></div>';
    }
    h += '<div class="brline"><span>' + (a.kind === 'charge' ? '돌격 반동' : '반격 피해') + '</span>' +
      '<b class="neg">-' + fmt(a.counter) + '</b></div>';
    h += '<div class="brline"><span>아군 남은 병력</span><b>' + fmt(a.atkLeft) +
      (a.atkBefore ? ' <span style="color:#8d8574">/ ' + fmt(a.atkBefore) + '</span>' : '') + '</b></div>';
    var tags = '';
    if (a.arrow) tags += '<span>🏹 ' + (a.dist || '?') + '칸 거리</span>';
    if (a.crit) tags += '<span class="crit">치명타!</span>';
    if (a.wall) tags += '<span class="wall">🛡️ 성벽 방어 -' + (a.wallPct || 38) + '%</span>';
    if (a.fire) tags += '<span class="crit">🔥 불이 붙었다</span>';
    if (a.killed) tags += '<span class="crit">적 부대 궤주</span>';
    return h + (tags ? '<div class="brtags">' + tags + '</div>' : '');
  }

  /* 전장 교전(공격·돌격·불화살·원거리·일제공격)은 큰 창 대신
     전장 위 칼 흔들림 + 사망 숫자 + 한 줄 띠(#bstrike)로만 보여 준다 (55차) */
  function isFieldStrike(a) {
    return !!a && (a.kind === 'attack' || a.kind === 'charge' || a.kind === 'firearrow' ||
      a.kind === 'arrow' || a.kind === 'allout');
  }
  /* 새 공격 결과가 있으면 큰 창을 띄운다 — 같은 결과를 두 번 띄우지 않는다 */
  function showStrikeCard() {
    var b = battle;
    if (!b || !b.lastAtk) return false;
    var a = b.lastAtk;
    if (a.seq === strikeShownSeq) return false;
    if (isFieldStrike(a)) {
      /* 55차 — 모달이 전장을 가리지 않게: 칼·사망 숫자는 격자 위에, 결과는 한 줄 띠로 */
      strikeShownSeq = a.seq;
      clearStrikeTimer();
      strikeBanner(a);
      return false;
    }
    var el = $('bresult');
    if (!el) return false;
    strikeShownSeq = a.seq;
    clearStrikeTimer();               // 앞 창의 타이머가 이 창을 닫지 않게 먼저 지운다
    el.innerHTML = '<div class="brcard">' + strikeCardHtml(a) +
      '<div class="brfoot"><button class="btn primary" id="br-ok">확인</button></div>' +
      '<div class="brhint">⏱ 1초 뒤 저절로 닫힌다 · 탭하면 바로 닫힌다</div></div>';
    el.classList.remove('hidden');
    modalSfx('open');                 /* 100차 — 전투 결과 카드 창 열림 효과음 */
    var ok = $('br-ok');
    if (ok) ok.onclick = function () { closeBattleResult(); };
    el.onclick = function (e) {
      var t = e && e.target;
      if (t && t.id === 'br-ok') return;
      closeBattleResult();
    };
    armStrikeTimer();
    return true;
  }
  function isStrikeOpen() {
    var el = $('bresult');
    return !!el && !el.classList.contains('hidden');
  }
  /* 큰 결과 창을 닫는다 — 전투가 끝난 일격이었으면 결과 창으로 넘어간다 */
  function closeBattleResult() {
    clearStrikeTimer();               // 자동·탭·[확인] 어느 길로 닫혀도 타이머는 남기지 않는다
    var el = $('bresult');
    if (el) el.classList.add('hidden');
    if (battle && battle.over && !isModalOpen()) showBattleResult();
    return true;
  }
  /* 전투를 떠날 때 — 결과 창도 타이머도 남기지 않는다 */
  function hideStrikeCard() {
    clearStrikeTimer();
    var el = $('bresult');
    if (el) { el.classList.add('hidden'); el.innerHTML = ''; }
    strikeShownSeq = 0;
  }

  /* 전장 교전 한 줄 띠 (#bstrike) — 플레이어 공격과 AI 공격 모두 이 띠로 결과를 알린다
     55차 — 칼·사망 숫자와 같은 박자로 약 1.8초 뒤 저절로 사라져 전장을 가리지 않는다 */
  var BANNER_MS = 1800;
  var NOTICE_MS = 2600;              /* 67차 — 원군·습격·계략 알림 띠는 조금 더 오래 */
  var bannerTimer = 0;
  var BANNER_NOTICE_CLS = ['notice', 'notice-reinforce', 'notice-raid', 'notice-strat', 'notice-bond', 'notice-rival'];
  function clearBannerNoticeCls(el) {
    if (!el || !el.classList) return;
    BANNER_NOTICE_CLS.forEach(function (c) { el.classList.remove(c); });
  }
  function strikeBanner(a) {
    var el = $('bstrike');
    if (!el || !a) return false;
    var txt;
    if (a.kind === 'gate') txt = '🔨 ' + a.atk + ' → 성문 -' + fmt(a.gateDmg) + (a.gateBroken ? ' (돌파!)' : ' · 남은 ' + fmt(a.gateHp));
    else if (a.kind === 'allout') txt = '戰 일제공격 ' + (a.count || 0) + '부대 — 적 -' + fmt(a.dmg) + '명' +
      (a.counter ? ' · 반동 -' + fmt(a.counter) : '');
    else if (a.kind === 'firearrow') txt = '🔥🏹 불화살 ' + a.atk + ' → ' + a.def +
      ' : -' + fmt(a.dmg) + '명 (남은 ' + fmt(a.defLeft) + ')' + (a.dist ? ' · ' + a.dist + '칸 거리' : '') +
      (a.crit ? ' · 치명타' : '') + (a.wall ? ' · 성벽 방어' : '');
    else if (a.kind === 'charge') txt = '💥 돌격 ' + a.atk + ' → ' + a.def +
      ' : -' + fmt(a.dmg) + '명 (남은 ' + fmt(a.defLeft) + ')' + (a.counter ? ' · 반동 -' + fmt(a.counter) : '') +
      (a.crit ? ' · 치명타' : '') + (a.wall ? ' · 성벽 방어' : '');
    else txt = (a.arrow ? '🏹 ' : '⚔ ') + a.atk + ' → ' + a.def +
      ' : -' + fmt(a.dmg) + '명 (남은 ' + fmt(a.defLeft) + ')' + (a.counter ? ' · 반동 -' + fmt(a.counter) : '') +
      (a.arrow && a.dist ? ' · ' + a.dist + '칸 거리' : '') + (a.crit ? ' · 치명타' : '') + (a.wall ? ' · 성벽 방어' : '');
    clearBannerNoticeCls(el);
    el.textContent = txt;
    el.classList.remove('hidden');
    try {
      if (bannerTimer) clearTimeout(bannerTimer);
      bannerTimer = setTimeout(function () { bannerTimer = 0; hideStrikeBanner(); }, BANNER_MS);
    } catch (e) { bannerTimer = 0; }
    return true;
  }
  /* 67차 — 상단 알림 띠: 원군 요청/도착 · 군량고 습격 · 낙석/수계 결과를 같은 띠(#bstrike)에 띄운다 */
  function noticeBand(text, kind) {
    var el = $('bstrike');
    if (!el) return false;
    clearBannerNoticeCls(el);
    el.classList.add('notice');
    if (kind) el.classList.add('notice-' + kind);
    el.textContent = text;
    el.classList.remove('hidden');
    try {
      if (bannerTimer) clearTimeout(bannerTimer);
      bannerTimer = setTimeout(function () { bannerTimer = 0; hideStrikeBanner(); }, NOTICE_MS);
    } catch (e) { bannerTimer = 0; }
    return true;
  }
  function noticeSync(b) {
    if (!b || !b.lastNotice) return false;
    if (b.lastNotice.seq === noticeShownSeq) return false;
    noticeShownSeq = b.lastNotice.seq;
    return noticeBand(b.lastNotice.text, b.lastNotice.kind);
  }
  function hideStrikeBanner() {
    if (bannerTimer) { try { clearTimeout(bannerTimer); } catch (e) { /* 무시 */ } bannerTimer = 0; }
    var el = $('bstrike');
    if (el) el.classList.add('hidden');
  }

  function duelHtml(b) {    if (!b || !b.duel) return '';
    return '<div class="duelcard">' + por(b.duel.a, 'xs') +
      '<span class="dn">' + esc(b.duel.a) + '</span><span class="vs">VS</span>' +
      '<span class="dn">' + esc(b.duel.b) + '</span>' + por(b.duel.b, 'xs') +
      '<span class="vs">' + esc(b.duel.winner) + ' 승</span></div>' +
      (b.duel.quote ? '<div class="duelquote">💬 ' + esc(b.duel.winner) + ' — ' + esc(b.duel.quote) + '</div>' : '');
  }

  /* ============================================================
     일기토 — 최대 10합 연출
     좌·우로 말 탄 두 장수(초상화 + 기마·무기), 무력 기준 체력 게이지.
     · [다음 합] 한 합씩 · [자동] 0.52초 간격 · [끝까지] 한 번에
     · X·바깥을 눌러 닫아도 끝까지 겨룬 뒤 결과를 전투에 반영한다
     ============================================================ */
  var duelState = null;
  var duelAuto = false;
  var DUEL_STEP_MS = 520;

  function duelSideHtml(ds, side) {
    var a = side === 'a';
    var nm = a ? ds.an : ds.dn;
    var hp = a ? ds.hpA : ds.hpD;
    var max = a ? ds.maxA : ds.maxD;
    var force = a ? ds.af : ds.df;
    var pct = Math.max(0, Math.min(100, Math.round(hp / max * 100)));
    var win = ds.over && ds.winner === nm;
    var lose = ds.over && !ds.draw && ds.winner && ds.winner !== nm;
    var pic = '<div class="dspic"><span class="dsh">🐎</span>' + por(nm, 'lg') + '<span class="dsw">⚔</span></div>';
    var bub = duelBubbleHtml(ds, side);
    return '<div class="dsd ' + (a ? 'a' : 'd') + (win ? ' win' : '') + (lose ? ' lose' : '') + '">' +
      '<div class="dsn">' + esc(nm) + (win ? ' <b class="dwin">승</b>' : '') + '</div>' +
      /* 말풍선은 초상화 바로 옆 — 왼쪽 장수는 [말풍선][얼굴], 오른쪽 장수는 [얼굴][말풍선] */
      '<div class="dsp">' + (a ? bub + pic : pic + bub) + '</div>' +
      '<div class="dg"><i style="width:' + pct + '%"></i></div>' +
      '<div class="dhp">' + hp + ' / ' + max + ' <span>무력 ' + force + '</span></div>' +
      '</div>';
  }

  /* 초상화 옆 말풍선 — 합이 오갈 때 장수 개성에 맞게 바뀐다 (battle.js duelSpeak) */
  function duelBubbleHtml(ds, side) {
    var say = (ds && ds.say && ds.say[side]) || null;
    var t = (say && say.t) || '';
    var k = (say && say.k) || '';
    return '<div class="duelbubble ' + side + (k ? ' k-' + k : '') + (t ? '' : ' empty') + '">' +
      '<span class="dbt">' + esc(t) + '</span></div>';
  }

  function duelBody(ds) {
    var h = '<div class="artbar duelart">' + SG3Portrait.art('duel') + '</div>';
    h += '<div class="duelstage' + (ds.over ? ' fin' : '') + '">' +
      duelSideHtml(ds, 'a') +
      '<div class="dmid"><div class="dr">' + (ds.round ? '제 ' + ds.round + ' 합' : '일기토') + '</div>' +
      '<div class="dvs">VS</div><div class="dl">최대 ' + SG3Battle.DUEL_ROUNDS + '합</div></div>' +
      duelSideHtml(ds, 'd') + '</div>';
    h += '<div class="dfeed">' +
      (ds.lines.length
        ? ds.lines.slice(-2).map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('')
        : '<div>두 장수가 말을 나린히 세웠다 — 창검이 번뜩인다.</div>') + '</div>';
    if (ds.over) {
      h += '<div class="dres">' + (ds.draw ? '무승부 — 승부를 가리지 못했다' : '🏆 ' + esc(ds.winner) + ' 승리!') + '</div>';
    }
    return h;
  }

  function duelFoot(ds) {
    if (ds.over) return [{ label: '전투로 돌아간다', cls: 'primary', close: false, onClick: function () { duelFinish(); } }];
    return [
      { label: '다음 합', cls: 'primary', close: false, onClick: function () { duelNext(); } },
      { label: duelAuto ? '자동 ⏸' : '자동 ▶', close: false, onClick: function () { duelToggleAuto(); } },
      { label: '끝까지', close: false, onClick: function () { duelFast(); } }
    ];
  }

  function renderDuel() {
    var ds = duelState;
    if (!ds) return;
    openModal('일기토 — ' + ds.an + ' vs ' + ds.dn, duelBody(ds), duelFoot(ds), true, duelAbort);
  }

  function openDuel(ds) {
    duelState = ds;
    duelAuto = false;
    bgmTheme('duel');
    sfx('duel');
    renderDuel();
  }

  function duelNext() {
    var ds = duelState;
    if (!ds) return;
    if (ds.over) { renderDuel(); return; }
    var ev = SG3Battle.duelRound(battle, ds);
    sfx(ev.critA || ev.critD ? 'attack' : 'duel');
    if (ev.done) { if (!ev.draw) sfx('win'); duelAuto = false; }
    blogRender();
    renderDuel();
    if (!ev.done && duelAuto) duelSchedule();
  }

  function duelSchedule() {
    var ds = duelState;
    if (!ds || ds.over || !duelAuto) return;
    animLater(function () {
      if (duelState !== ds || !duelAuto || ds.over) return;
      duelNext();
    }, DUEL_STEP_MS);
  }

  function duelToggleAuto() {
    var ds = duelState;
    if (!ds || ds.over) return;
    duelAuto = !duelAuto;
    toast(duelAuto ? '자동 진행 — 한 합씩 겨룬다' : '자동 진행 멈춤');
    duelNext();
  }

  /* 한 번에 끝까지 — 결과 화면을 띄워 둔다 */
  function duelFast() {
    var ds = duelState;
    if (!ds) return;
    duelAuto = false;
    var guard = 0;
    while (!ds.over && guard++ < SG3Battle.DUEL_ROUNDS + 2) SG3Battle.duelRound(battle, ds);
    sfx(ds.draw ? 'duel' : 'win');
    blogRender();
    renderDuel();
  }

  /* 창을 닫으며 끝낸다 (X·바깥 누르기) — 진행을 막지 않는다 */
  function duelAbort() {
    var ds = duelState;
    if (!ds) return;
    duelAuto = false;
    var guard = 0;
    while (!ds.over && guard++ < SG3Battle.DUEL_ROUNDS + 2) SG3Battle.duelRound(battle, ds);
    duelFinish();
  }

  function duelFinish() {
    var ds = duelState;
    duelState = null;
    duelAuto = false;
    var res = ds ? SG3Battle.duelResolve(battle, ds) : null;
    closeModal();
    bsel = null;
    bmode = 'move';
    blogRender();
    if (battle && battle.over) { renderBattle(); showBattleResult(); return; }
    bgmTheme('battle');
    renderBattle();
    saveResume();
    if (res && !res.draw) toast('🤺 ' + res.winner + ' 승리! ' + (res.rounds || 0) + '합');
  }

  /* 67차 — 대기 중인 원군(합 카운트다운)을 정보줄에 붙인다 */
  function reinfHint(b) {
    if (!b || !b.reinforce || !b.reinforce.pending) return '';
    var p = b.reinforce.pending;
    var left = Math.max(0, (p.arriveTurn || b.turn) - b.turn);
    return ' <span class="reinfhint" style="color:#8fd6e8">📣 원군 ' + esc(p.from) + (p.ally ? '(동맹)' : '') + ' — ' +
      (left > 0 ? left + '합 뒤 도착' : '곧 도착') + '</span>';
  }
  function updateBattleInfo() {
    var b = battle;
    var el = $('bt-info');
    if (!b) return;
    if (b.over) { el.textContent = '전투 종료 — ' + (b.result ? b.result.reason : ''); return; }
    var extra = duelHtml(b);
    var rh = reinfHint(b);
    if (!bsel) {
      var noSel = '우리 부대를 탭해 선택하세요. (말/병/궁 = 병종)';
      if (isHotseatBattle(b)) noSel = (b.side === 'atk' ? '공격측 ' + b.hotseat.atkP + 'P · ' + b.hotseat.atkName + '군' : '수비측 ' + b.hotseat.defP + 'P · ' + b.hotseat.defName + '군') + ' — 내 부대를 탭해 선택하세요. (말/병/궁 = 병종)';
      else if (b.side !== b.playerSide) noSel = '적이 움직인다...';
      el.innerHTML = noSel + rh + extra;
      return;
    }
    var tc = SG3Battle.cell(b, bsel.x, bsel.y);
    var ti = tc && SG3Battle.terrainOf ? SG3Battle.terrainOf(tc.t) : null;
    var tline = '';
    if (ti) {
      var pct = Math.round(Math.abs(1 - ti.def) * 100);
      tline = ' · 지형 ' + ti.n + (ti.def > 1 ? ' (방어 +' + pct + '%)' : (ti.def < 1 ? ' (방어 -' + pct + '%)' : ''));
    }
    /* 성벽 위에 서 있으면 높은 곳에서 막는다는 것을 함께 보여 준다 */
    var wline = SG3Battle.wallText && SG3Battle.wallText(b, bsel) ? ' · ' + SG3Battle.wallText(b, bsel) : '';
    /* 84차 — 수전: 배(전선)를 탄 부대 표시 */
    if (SG3Battle.onShip && SG3Battle.onShip(b, bsel)) {
      wline += ' · <span style="color:#9fd8ff">🚢 전선 — 기동 +' + SG3Battle.SHIP_MP_BONUS + ' · 공격 +' + Math.round(SG3Battle.SHIP_ATK * 100 - 100) +
        '% · 방어 +' + Math.round(SG3Battle.SHIP_DEF * 100 - 100) + '%' + (bsel.trait === '수군' ? ' · 수군 특기' : '') + '</span>';
    }
    if (bsel.climb) wline += ' · <span style="color:#ffcf72">🪜 등반 ' + bsel.climb.stage + '/' + bsel.climb.total + ' — 3합 소요 · 등반 중에는 행동할 수 없다</span>';
    else if (SG3Battle.onWallTile && SG3Battle.onWallTile(b, bsel)) wline += ' · <span style="color:#ffcf72">🪜 성벽 위 — 성안으로 내려와 공격할 수 있다</span>';
    el.innerHTML = '<div class="birow">' + por(bsel.officer || bsel.name, 'xs') + '<div class="bitx">' +
      '<b style="color:#f0d48a">' + bsel.name + '</b> · ' + bsel.type + ' · 병력 ' + fmt(bsel.troops) + ' · 사기 ' + Math.round(bsel.morale) +
      ' · 무력 ' + bsel.force + ' · 지력 ' + bsel.intel + tline + wline +
      (SG3Battle.isRanged(bsel) ? ' · 화살 ' + bsel.shots + '/' + bsel.shotsMax + (b.fireArrow ? ' <span style="color:#ffb080">(불화살)</span>' : '') : '') +
      (bmode === 'fire' ? ' — <span style="color:#ffb080">불지를 숲을 탭</span>' :
        bmode === 'confuse' ? ' — <span style="color:#c9b3ff">혼란에 빠뜨릴 적을 탭 (지력 싸움 · ' + SG3Battle.STRAT_RANGE + '칸)</span>' :
        bmode === 'revolt' ? ' — <span style="color:#ffb080">반란을 부추길 적을 탭 (충성 낮을수록 · ' + SG3Battle.STRAT_RANGE + '칸)' +
          (bgold ? ' · 💰 군자금 ' + fmt(SG3Battle.REVOLT_GOLD) + ' 투입 — 성공률 +' + Math.round(SG3Battle.REVOLT_GOLD / 8) : '') + '</span>' :
          bmode === 'bribe' ? ' — <span style="color:#ffd76e">회유(등용)할 적장을 탭 (금 ' + fmt(SG3Battle.BRIBE_GOLD) +
            ' 소요 · 남은 군자금 ' + fmt(SG3Battle.goldOf(b, b.playerSide || 'atk')) + ' · ' + SG3Battle.STRAT_RANGE + '칸)</span>' :
        bmode === 'attack' ? ' — <span style="color:#ffb080">공격할 적을 탭</span>' :
          bmode === 'charge' ? ' — <span style="color:#ffb080">돌격할 맞닥은 적을 탭 (피해↑ · 반동↑)</span>' :
          bmode === 'duel' ? ' — <span style="color:#ffb080">맞닿은 적 장수를 탭</span>' :
            bmode === 'gate' ? ' — <span style="color:#ffb080">성문 옆에서 [성문] 탭</span>' :
              bmode === 'rockfall' ? ' — <span style="color:#d8c2a0">낙석을 떨어뜨릴 적을 탭 (구릉·성벽 위/옆 · ' + SG3Battle.STRAT_RANGE + '칸 · 지력)</span>' :
                bmode === 'water' ? ' — <span style="color:#9fd8ff">수계로 휩쓸 적을 탭 (강·늪 옆 · 비 · 수상 전장 · ' + SG3Battle.STRAT_RANGE + '칸 · 지력)</span>' :
                  bmode === 'raid' ? ' — <span style="color:#ffb080">습격할 적 군량고·보급 진영을 탭 (옆에 붙어야 · 1회)</span>' :
                  bmode === 'climb' ? ' — <span style="color:#ffcf72">🪜 성벽에 오를 칸을 탭 (3합 소요 · 병력 -15%)</span>' :
                    ' — 금빛 칸으로 이동, 적을 탭해 공격' +
                    ((bsel.side === 'atk' && SG3Battle.climbTargets && SG3Battle.climbTargets(b, bsel).length) ?
                      ' · <span style="color:#ffcf72">🪜 빛나는 성벽 칸을 탭하면 등성 (3합 소요 · 병력 -15%)</span>' : '')) + rh + '</div></div>' + extra;
  }

  function onCell(x, y) {
    if (!battle || battle.over) return;
    if (autoBattle) { toast('⚡ 자동전투 중이다 — [⏸ 수동 복귀]를 누르면 직접 지휘한다.'); return; }
    if (animating) { toast('부대가 움직이는 중이다.'); return; }
    var b = battle;
    var u = SG3Battle.unitAt(b, x, y);
    if (b.side !== b.playerSide) { toast('적의 차례다.'); return; }
    // 아군 부대 선택
    if (u && u.side === b.playerSide) {
      bsel = u;
      bmode = 'move';
      bgmTheme('battle');
      if (u.climb) toast('🪜 ' + u.name + ' 부대는 성벽을 오르는 중이다 (등반 ' + u.climb.stage + '/' + u.climb.total + ') — 그 합은 행동을 마친다.');
      renderBattle();
      return;
    }
    if (!bsel) { toast('먼저 우리 부대를 선택하라.'); return; }

    /* 80차 — 등성 모드: 성벽 칸을 탭하면 등반 시작 (3합 소요 · 병력 -15%) */
    if (bmode === 'climb') {
      if (doClimb(x, y)) return;
      return;
    }

    if (bmode === 'fire') {
      var fname = bsel.name;
      var r = SG3Battle.fireAttack(b, bsel, x, y);
      if (!r.ok) { toast(r.msg); blogRender(); afterBattleAction(); return; }
      sfx('fire');
      blogRender();
      if (!r.success) { sfx('fail'); toast('불이 붙지 않았다... (성공률 ' + r.chance + '%)'); }
      else if (!b.over) {
        sfx('ok');
        flashEvent('화계', 'fire', '火',
          fname + '의 화계! 적 ' + fmt(r.dmg || 0) + '명이 불길에 삼켜졌다 — ' + SG3Battle.weatherText(b) +
          (SG3Battle.isRaining(b) ? ' (비라 오래 타지 못한다)' : ' (불길이 번진다)') + ' (성공률 ' + r.chance + '%)');
      }
      afterBattleAction();
      return;
    }
    if (bmode === 'confuse') {
      var cfname = bsel.name;
      var rc = SG3Battle.confuse(b, bsel, x, y);
      if (!rc.ok) { toast(rc.msg); blogRender(); afterBattleAction(); return; }
      sfx(rc.success ? 'ok' : 'fail');
      blogRender();
      if (rc.success) {
        toast('☯ 혼란! ' + rc.target + ' 부대가 ' + rc.turns + '턴간 진을 못 가눈다. (성공률 ' + rc.chance + '%)');
        if (!b.over) {
          flashEvent('혼란', 'plot', '惑',
            cfname + '의 계략에 ' + rc.target + ' 부대가 흔들렸다 — ' + rc.turns + '턴 행동 불가 · 지력 싸움 성공률 ' + rc.chance + '%');
        }
      } else {
        toast('계략이 통하지 않았다 — ' + rc.target + '이(가) 진을 다잡았다. (성공률 ' + rc.chance + '%)');
      }
      afterBattleAction();
      return;
    }
    if (bmode === 'revolt') {
      var rvname = bsel.name;
      var rvGold = bgold ? SG3Battle.REVOLT_GOLD : 0;
      var rv = SG3Battle.revolt(b, bsel, x, y, st, rvGold ? { gold: rvGold } : null);
      if (!rv.ok) { toast(rv.msg); blogRender(); afterBattleAction(); return; }
      sfx(rv.success ? 'ok' : 'fail');
      blogRender();
      renderBattle();
      if (rv.success) {
        if (rv.mode === 'turn') {
          toast('⚑ 반란! ' + rv.target + ' 부대가 우리 편이 되었다! (충성 ' + rv.loyalty + ' · 성공률 ' + rv.chance + '%)' +
            (rv.gold ? ' · 군자금 ' + fmt(rv.gold) : ''));
          if (!b.over) {
            flashEvent('반란 — 창을 돌리다', 'revolt', '反',
              rvname + '의 꾸밈에 ' + rv.target + ' 부대가 창을 돌려 우리 편으로 돌아섰다! (충성 ' + rv.loyalty + ' · 성공률 ' + rv.chance + '%)');
          }
        } else {
          toast('⚑ 반란! ' + rv.target + ' 부대의 진영이 와해되었다! (충성 ' + rv.loyalty + ' · 성공률 ' + rv.chance + '%)');
          if (!b.over) {
            flashEvent('반란 — 진영 와해', 'revolt', '反',
              rv.target + ' 부대가 반란으로 전장을 떠났다 — 적 전력이 무너졌다. (충성 ' + rv.loyalty + ' · 성공률 ' + rv.chance + '%)');
          }
        }
      } else {
        toast('반란 꾸밈이 들통났다 — ' + rv.target + '이(가) 부하를 다잡았다. (충성 ' + rv.loyalty + ' · 성공률 ' + rv.chance + '%)' +
          (rv.gold ? ' · 군자금 ' + fmt(rv.gold) + '만 날렸다' : ''));
      }
      afterBattleAction();
      return;
    }
    if (bmode === 'bribe') {
      var brName = bsel.name;
      var br = SG3Battle.bribe(b, bsel, x, y, st, { gold: SG3Battle.BRIBE_GOLD });
      if (!br.ok) { toast(br.msg, 'warn'); blogRender(); afterBattleAction(); return; }
      sfx(br.success ? 'ok' : 'fail');
      blogRender();
      renderBattle();
      if (br.success) {
        toast('💰 회유 성공! ' + br.target + ' 부대가 금 ' + fmt(br.cost) + '에 돌아섰다! (성공률 ' + br.chance + '%)');
        if (!b.over) {
          flashEvent('회유 — 적장 등용', 'hire', '誘',
            brName + '이(가) 금 ' + fmt(br.cost) + '을 싸들고 ' + br.target + '을(를) 찾아갔다 — 충성 ' + br.loyalty +
            ' · 성공률 ' + br.chance + '% · 남은 군자금 ' + fmt(br.goldLeft));
        }
      } else {
        toast('회유 실패 — ' + br.target + '이(가) 금 ' + fmt(br.cost) + '을 걷어찼다. (성공률 ' + br.chance + '%)', 'warn');
      }
      afterBattleAction();
      return;
    }
    if (bmode === 'duel') {
      if (!u) { toast('일기토를 걸 상대가 없다.'); return; }
      var r2 = SG3Battle.duelBegin(b, bsel, u);
      if (!r2.ok) { toast(r2.msg); return; }
      bmode = 'move';
      blogRender();
      openDuel(r2.duel);
      return;
    }
    if (bmode === 'gate') {
      var r3 = SG3Battle.attackGate(b, bsel);
      if (!r3.ok) toast(r3.msg);
      else sfx('gate');
      blogRender(); afterBattleAction();
      return;
    }
    /* 67차 — 낙석 · 수계 · 군량고 습격 */
    if (bmode === 'rockfall' || bmode === 'water' || bmode === 'raid') {
      var mname = bsel.name;
      var mr = bmode === 'rockfall' ? SG3Battle.rockfall(b, bsel, x, y)
        : (bmode === 'water' ? SG3Battle.waterAttack(b, bsel, x, y) : SG3Battle.raidDepot(b, bsel, x, y));
      if (!mr.ok) { toast(mr.msg); blogRender(); afterBattleAction(); return; }
      blogRender();
      if (bmode === 'raid') {
        sfx('fire');
        flashEvent('군량고 습격', 'fire', '焚', mname + '의 습격! ' + mr.target + '이(가) 불탔다 — ' +
          sideLab(mr.owner) + ' 군량 ' + fmt(mr.foodBefore) + ' → ' + fmt(mr.foodLeft) +
          ' (-' + fmt(mr.foodCut) + ') · 적 전 부대 사기 -' + mr.moraleDrop);
        bmode = 'move';
        afterBattleAction();
        return;
      }
      var isRock = bmode === 'rockfall';
      sfx(mr.success ? (isRock ? 'rock' : 'water') : 'fail');
      if (mr.success) {
        var fl = (isRock ? mname + '의 낙석이 ' : mname + '의 수계가 ') + mr.target + ' 부대를 덮쳤다 — ' + fmt(mr.dmg) +
          '명 사상 · 사기 -' + mr.morale +
          (isRock && mr.confused ? ' · 혼란 ' + mr.confused + '턴' : '') +
          (!isRock && mr.extinguished ? ' · 불길 진화' : '') + ' (성공률 ' + mr.chance + '%)';
        flashEvent(isRock ? '낙석' : '수계', isRock ? 'battle' : 'flood', isRock ? '落' : '水', fl);
      } else {
        toast((isRock ? '낙석이 빗나갔다' : '수계가 막혔다') + ' — ' + mr.target + ' 부대가 피했다. (성공률 ' + mr.chance + '%)');
      }
      afterBattleAction();
      if (mr.success) {
        stratFxSync(b);
        if (mr.dmg > 0) dmgPopAt(x, y, mr.dmg, false);
      }
      return;
    }
    if (u && u.side !== b.playerSide) {
      var aname = bsel.name, tname = u.name;
      var isCharge = bmode === 'charge';
      var r4 = isCharge ? SG3Battle.charge(b, bsel, u) : SG3Battle.attack(b, bsel, u);
      if (!r4.ok) toast(r4.msg);
      else {
        if (isCharge) sfx('charge');
        else if (r4.arrow) {
          /* 55차 — 불화살은 불길 소리에 칼 부딪히는 소리를 겹친다 */
          sfx(b.fireArrow ? 'fire' : 'arrow');
          if (b.fireArrow) sfx('clash');
        }
        else { sfx('attack'); sfx('clash'); }        // 병사 함성 + 쇠 부딪히는 소리
        if (r4.fire > 0 && !b.over) {
          flashEvent('불화살', 'fire', '🔥', aname + '의 불화살이 ' + tname + ' 부대에 불을 질렀다!');
        } else if (isCharge && !b.over) {
          toast('💥 돌격! ' + tname + ' ' + fmt(r4.dmg) + '명 사상 · 반동 ' + fmt(r4.counter) + '명');
        }
      }
      blogRender(); afterBattleAction();
      if (r4.ok) { clashSync(b); dmgSync(b); }   // 격자를 다시 그린 뒤에 검과 사망 숫자를 띄운다
      return;
    }
    // 80차 — 이동 모드에서도 성벽 바로 옆 빈 성벽 칸을 탭하면 등성한다
    if (!u && SG3Battle.climbTargetAt && SG3Battle.climbTargetAt(b, bsel, x, y)) {
      if (doClimb(x, y)) return;
    }
    // 이동 — 최단 경로를 한 칸씩(75ms) 밟는다
    playerMove(x, y);
  }

  /* 80차 — 등성 실행: 병력 15% 손실 + 등반 1/3 시작 (그 합 행동 종료) */
  function doClimb(x, y) {
    var b = battle, u = bsel;
    if (!b || !u) return false;
    var r = SG3Battle.climb(b, u, x, y);
    if (!r.ok) { toast(r.msg); blogRender(); return false; }
    bmode = 'move';
    sfx('step');
    blogRender();
    toast('🪜 ' + u.name + ' — 성벽 등반 1/' + r.total + ' (3합 소요) · 집중포화로 ' + fmt(r.loss) + '명 사상 → ' + fmt(r.remain) + '명');
    afterBattleAction();
    if (b.lastClimb && r.loss > 0) dmgPopAt(u.x, u.y, r.loss, true);
    return true;
  }

  /* 아군 이동 — beginMove 로 경로를 잡고 한 칸마다 stepMove + 발걸음 소리 */
  function playerMove(x, y) {
    var b = battle, u = bsel;
    var r = SG3Battle.beginMove(b, u, x, y);
    if (!r.ok) { toast(r.msg); blogRender(); afterBattleAction(); return; }
    animating = true;
    var guard = 0;
    var tick = function () {
      if (!battle || battle !== b) { animating = false; return; }
      var s = SG3Battle.stepMove(b, u);
      sfx('step');
      renderBattle();
      if (!s.done && guard++ < 40) { animLater(tick); return; }
      animating = false;
      blogRender();
      afterBattleAction();
      saveResume();
    };
    tick();
  }

  function afterBattleAction() {
    renderBattle();
    saveResume();
    if (battle && battle.over) {
      /* 전투를 끝낸 일격은 전투 결과 창이 결말로 보여 준다 — 큰 결과 창을 겹쳐 띄우지 않는다 */
      if (battle.lastAtk) strikeShownSeq = battle.lastAtk.seq;
      showBattleResult();
      return;
    }
    showStrikeCard();
  }

  function blogRender() {
    if (!battle) return;
    var last = battle.log.slice(-30);
    $('blog').innerHTML = last.map(function (l) { return '<div>' + esc(l.t) + '</div>'; }).join('');
    $('blog').scrollTop = 99999;
  }

  Array.prototype.forEach.call(document.querySelectorAll('#battle .bcmds button'), function (bt) {
    bt.onclick = function () {
      if (!battle || battle.over) return;
      if (autoBattle) { toast('⚡ 자동전투 중이다 — [⏸ 수동 복귀]를 누르면 직접 지휘한다.'); return; }
      var cmd = bt.getAttribute('data-cmd');
      if (cmd === 'arrow') {
        battle.fireArrow = !battle.fireArrow;
        toast(battle.fireArrow ? '🔥 불화살 — 화살 2배 소모, 숲에 불을 놓는다' : '보통 화살');
        renderBattle();
        return;
      }
      if (cmd === 'gold') {
        /* 반란 계략에 지참 군자금을 얹는 토글 (51차) — 회유는 언제나 금이 든다 */
        bgold = !bgold;
        toast(bgold ? '💰 군자금 투입 — 반란에 금 ' + fmt(SG3Battle.REVOLT_GOLD) + '을 얹어 성공률을 크게 올린다'
          : '군자금 투입 해제');
        renderBattle();
        return;
      }
      if (cmd === 'reinforce') {
        /* 67차 — 원군 요청: 전투당 1회, 인접 아군·동맹 성에 지원을 청한다 (부대 선택 필요 없음) */
        var rq = SG3Battle.requestReinforce(battle, st);
        if (!rq.ok) { toast(rq.msg, 'warn'); return; }
        sfx('ok');
        blogRender();
        renderBattle();
        saveResume();
        toast('📣 원군 요청! ' + rq.from + (rq.ally ? ' (동맹)' : '') + '의 ' + rq.names.join('·') +
          ' 부대가 ' + rq.delay + '합 뒤 도착한다.');
        return;
      }
      if (animating) { toast('부대가 움직이는 중이다.'); return; }
      if (!bsel) { toast('부대를 먼저 선택하라.'); return; }
      if (cmd === 'climb') {
        /* 80차 — 등성: 성벽 바로 바깥에 붙은 공격 부대가 성벽 칸을 고른다 (3합 소요 · 병력 -15%) */
        var ct = SG3Battle.climbTargets ? SG3Battle.climbTargets(battle, bsel) : [];
        if (!ct.length) {
          var cr = SG3Battle.climbReady ? SG3Battle.climbReady(battle, bsel) : { ok: false, msg: '성벽 등반을 할 수 없다.' };
          toast(cr.ok ? '오를 수 있는 빈 성벽 칸이 없다 — 성벽 바로 옆에 붙어라.' : cr.msg);
          return;
        }
        bmode = 'climb';
        renderBattle();
        toast('🪜 등성 — 빛나는 성벽 칸을 탭 (3합 소요 · 병력 -15%)');
        return;
      }
      if (cmd === 'encourage') {
        /* 53차 — 사기 독려: 선택 부대(와 인접 아군)의 사기를 회복한다. 행동 1턴 소모 */
        var rec = SG3Battle.encourage(battle, bsel);
        if (!rec.ok) { toast(rec.msg); return; }
        sfx('cheer');
        toast('📣 사기 독려! ' + bsel.name + ' 부대 사기 +' + rec.gain + ' (현재 ' + rec.morale + ')' +
          (rec.units.length > 1 ? ' · 인접 ' + (rec.units.length - 1) + '부대도 회복' : ''));
        bmode = 'move';
        renderBattle();
        blogRender();
        cheerFx(battle.lastEncourage);
        saveResume();
        return;
      }
      bmode = cmd;
      bgmTheme(bmode === 'duel' ? 'duel' : 'battle');
      if (bmode === 'allout') {
        var ra = SG3Battle.allOut(battle);
        /* 일제공격 — 부대 수만큼 교전 칸마다 칼 교차 + clash(칼 소리·함성).
           승리 한자는 전쟁 최종 승리 때만: 일제공격에 큰 한자 연출(flashEvent)을 띄우지 않는다. */
        if (ra.ok && ra.count) sfx('clash', ra.count);
        toast(ra.ok ? '일제공격! ' + ra.count + '부대가 공격했다.' : ra.msg);
        blogRender();
        afterBattleAction(); bmode = 'move';
        if (ra.ok && ra.count) { clashAll(ra.hits); dmgSync(battle); }
        return;
      }
      if (bmode === 'gate') {
        var r = SG3Battle.attackGate(battle, bsel);
        if (!r.ok) toast(r.msg);
        else sfx('gate');
        blogRender(); afterBattleAction(); bmode = 'move'; return;
      }
      renderBattle();
    };
  });

  $('bt-end').onclick = function () {
    if (!battle || battle.over || animating) return;
    if (autoBattle) { toast('⚡ 자동전투 중이다 — [⏸ 수동 복귀]를 누르면 직접 지휘한다.'); return; }
    endBattlePhase();
  };
  $('bt-retreat').onclick = function () {
    if (!battle || battle.over || animating) return;
    if (autoBattle) { toast('⚡ 자동전투 중이다 — [⏸ 수동 복귀]를 누르면 직접 지휘한다.'); return; }
    openModal('퇴각', '<div class="sub">정말 퇴각하시겠습니까? 이 전투는 패배로 기록됩니다.</div>', [
      { label: '계속 싸운다' },
      {
        label: '퇴각', cls: 'danger', close: false, onClick: function () {
          /* 87차 — 먼저 확인 창을 닫고, 퇴각 결과 요약 창이 반드시 뜨게 한다 (전에는 바깥 버튼이 결과 창을 닫아 전장에 고착) */
          closeModal();
          SG3Battle.retreat(battle);
          blogRender();
          showBattleResult();
        }
      }
    ], true);
  };
  /* 56차 — ⚡ 자동전투 토글: 누르면 아군도 AI가 지휘하고, 다시 누르면 ⏸ 수동 복귀 */
  $('bt-auto').onclick = function () {
    if (!battle || battle.over) return;
    if (autoBattle) { autoStop(false); renderBattle(); return; }
    if (isModalOpen() || duelState) return;
    autoBattle = true;
    autoTicks = 0;
    bsel = null;
    bmode = 'move';
    bgold = false;
    autoSyncBtn();
    toast('⚡ 자동전투 — 아군도 AI가 지휘한다. [⏸ 수동 복귀]를 누르면 직접 조작');
    renderBattle();
    autoSchedule(0);          /* 바로 첫 걸음 */
  };

  /* 내 진영 종료 → AI 진영을 한 걸음씩 보여 준다 (이동은 칸마다, 행동 사이는 180ms) */
  function endBattlePhase() {
    if (!battle || battle.over || animating) return;
    /* 적 차례인데 화면만 넘기면 적의 한 진영을 통째로 건너뛴다 — 대신 그 차례를 진행한다 */
    if (battle.side !== battle.playerSide) { aiDrive(); return; }
    bsel = null;
    bmode = 'move';
    bgmTheme('battle');
    var r = SG3Battle.phaseBegin(battle, st);
    blogRender();
    hideStrikeBanner();
    renderBattle();
    if (battle.over) { showBattleResult(); return; }
    if (battle.side === battle.playerSide) { saveResume(); return; }
    aiDrive();
  }

  function aiDrive() {
    if (!battle || battle.over) { animating = false; return; }
    if (animating === false) animating = true;
    var b = battle;
    var guard = 0;
    /* 걸음 수 한도를 넘겼을 때 — 남은 적 차례를 한 번에 마무리해 화면이 멈춰 보이지 않게 한다 */
    var bail = function () {
      if (!battle || battle !== b) { animating = false; return; }
      var g2 = 0;
      while (!b.over && b.side !== b.playerSide && g2++ < 80) SG3Battle.phaseStep(b, st);
      animating = false;
      blogRender(); renderBattle(); saveResume();
      if (b.over) showBattleResult();
      else hideStrikeBanner();
    };
    var tick = function () {
      if (!battle || battle !== b) { animating = false; return; }
      if (b.over) {
        animating = false;
        blogRender(); renderBattle(); saveResume();
        showBattleResult();
        return;
      }
      var s = SG3Battle.phaseStep(b, st);
      if (s.done) {
        animating = false;
        hideStrikeBanner();
        blogRender(); renderBattle(); saveResume();
        if (b.over) showBattleResult();
        return;
      }
      if (s.kind === 'step') {
        sfx('step');
        renderBattle();
        if (guard++ < 200) animLater(tick);
        else bail();
        return;
      }
      if (s.kind === 'act') {
        blogRender();
        if (s.act === 'fire') sfx('fire');
        else if (s.act === 'duel') sfx('duel');
        else if (s.act === 'gate') sfx('gate');
        else if (s.act === 'attack') {
          var lk = b.lastAtk && b.lastAtk.kind;
          if (lk === 'firearrow') { sfx('fire'); sfx('clash'); }
          else if (s.unit && SG3Battle.isRanged(s.unit)) sfx('arrow');
          else { sfx('attack'); sfx('clash'); }
        }
        renderBattle();
        if (s.act === 'attack') { clashSync(b); dmgSync(b); }
        /* 적의 공격 결과는 흐름을 막지 않는 한 줄 띔로만 보여 준다 */
        if (b.lastAtk && b.lastAtk.seq !== bannerShownSeq) {
          bannerShownSeq = b.lastAtk.seq;
          strikeShownSeq = b.lastAtk.seq;      // 같은 일격을 플레이어 창으로 다시 쓰지 않는다
          strikeBanner(b.lastAtk);
        }
        if (s.msg) $('bt-info').textContent = s.msg;
        if (guard++ < 200) animLater(tick, ANIM_TURN_MS);
        else bail();
        return;
      }
      // 다음 진영
      renderBattle();
      if (guard++ < 200) animLater(tick, ANIM_TURN_MS);
      else bail();
    };
    tick();
  }

  /* ---------- 79차 — 전투 결과 요약 창 ----------
     자동전투든 직접 지휘든 전투가 끝나면 전용 요약 모달을 띄운다.
     [확인]을 누르기 전에는 절대 닫히지 않는다(모달 잠금 — 배경 클릭·X 무시).
     상단 기마 돌진 삽화 + 승패 헤더 + 상황 한 줄, 승패 요인, 양측 병력 비교 바,
     핵심 활약 장수 · 일기토 · 포로(처분 연결)를 실제 전투 데이터로 보여 준다. */
  function playerFactionLabel() {
    return (st && st.factions && st.factions[st.playerFaction] && st.factions[st.playerFaction].name) || '아군';
  }
  function reportPlayerSide(b, rep) {
    if (rep && (rep.playerSide === 'atk' || rep.playerSide === 'def')) return rep.playerSide;
    return (b && b.playerSide === 'atk') ? 'atk' : 'def';
  }
  function battleHeadline(rep, win, side) {
    if (win && side === 'def') return '🏆 ' + rep.to + ' 방어 승리!';
    if (win && side === 'atk') return '⚔️ ' + rep.to + ' 함락!';
    if (!win && side === 'atk') return '💀 패배 · 퇴각';
    return '💀 패배 · ' + rep.to + ' 함락';
  }
  function battleOutcomeLine(rep, win, side) {
    var mine = playerFactionLabel();
    if (win && side === 'def') return '🛡️ ' + mine + '군이 ' + rep.atkName + '군의 침공을 막아냈다!';
    if (win && side === 'atk') return '⚔️ ' + rep.atkName + '군이 ' + rep.to + '을(를) 함락했다!';
    if (!win && side === 'atk') return '🏳 ' + rep.atkName + '군이 ' + rep.defName + '군의 수성에 밀려 물러났다…';
    return '💥 ' + rep.atkName + '군이 ' + rep.to + '을(를) 함락했다…';
  }
  function troopBarHtml(cls, lab, d) {
    var start = Math.max(1, d.start || 0);
    var remPct = Math.max(0, Math.min(100, Math.round((d.remain || 0) / start * 100)));
    var lossPct = Math.max(0, 100 - remPct);
    var food = (d.food === null || d.food === undefined) ? '—' : fmt(d.food);
    return '<div class="bside ' + cls + '">' +
      '<div class="bsh"><span class="blab">' + lab + '</span><span class="bnum">잔여 <b>' + fmt(d.remain) + '</b> / 시작 ' + fmt(d.start) + '</span></div>' +
      '<div class="bbar"><i style="width:' + remPct + '%"></i><s style="width:' + lossPct + '%"></s></div>' +
      '<div class="bsub">피해 <b>' + fmt(d.loss) + '</b> · 사기 <b>' + d.morale + '</b>' +
      (d.startMorale ? '(시작 ' + d.startMorale + ')' : '') + ' · 군량 <b>' + food + '</b></div></div>';
  }
  function battleResultHtml(b, res, rep, win) {
    var side = reportPlayerSide(b, rep);
    var hs = isHotseatBattle(b);
    var r = b.result || { reason: rep.reason || '' };
    var h = '';
    /* 상단 — 기마 돌진 삽화 + 큰 승패 헤더 + 상황 한 줄 */
    h += '<div class="artbar chargebar">' + SG3Portrait.art('charge') + '</div>';
    h += '<div style="text-align:right;margin:-4px 0 2px"><span class="trdate">' + esc(ymNow()) + '</span></div>';
    if (hs) {
      var hsAtkLab2 = b.hotseat.atkP + 'P ' + rep.atkName + '군';
      var hsDefLab2 = b.hotseat.defP + 'P ' + rep.defName + '군';
      h += '<div class="bheadline ' + (win ? 'win' : 'lose') + '" style="color:#ffe08a">' +
        esc(win ? ('⚔️ ' + rep.atkName + '군, ' + rep.to + ' 함락!') : ('🏆 ' + rep.defName + '군, ' + rep.to + ' 수성!')) + '</div>';
      h += '<div class="boutline">' + esc(win
        ? (hsAtkLab2 + '이(가) ' + hsDefLab2 + '의 ' + rep.to + '을(를) 함락했다!')
        : (hsDefLab2 + '이(가) ' + hsAtkLab2 + '의 침공을 막아냈다!')) + '</div>';
    } else {
      h += '<div class="bheadline ' + (win ? 'win' : 'lose') + '">' + esc(battleHeadline(rep, win, side)) + '</div>';
      h += '<div class="boutline">' + esc(battleOutcomeLine(rep, win, side)) + '</div>';
    }
    h += '<div class="bsubline">' + esc(r.reason || rep.reason || '') + ' · ' + rep.turn + '합</div>';
    /* 군주를 잃고 끝난 전쟁 — 포획/도주 삽화를 결과 창 맨 위에 크게 */
    var rf = b.rulerFate;
    if (rf) {
      var rfMine = rf.side === side;
      var rfWho = hs ? (rf.side === 'atk' ? ('공격측 ' + b.hotseat.atkP + 'P · ' + b.hotseat.atkName + '군') : ('수비측 ' + b.hotseat.defP + 'P · ' + b.hotseat.defName + '군'))
        : ((rfMine ? '아군' : '적') + ' 군주');
      h += '<div class="artbar flashart">' + SG3Portrait.art('capture') + '</div>';
      h += '<div class="flashbig small">' + (rf.kind === 'captured' ? '擒' : '走') + '</div>';
      h += '<div class="flashline">' + esc(rfWho + ' ' + rf.officer +
        (rf.kind === 'captured' ? '을(를) 사로잡았다!' : '이(가) 성을 버리고 달아났다!') +
        ' — 군주를 잃은 전쟁은 여기서 끝났다.') + '</div>';
    }
    h += '<div style="text-align:center;padding:2px 0 4px">' +
      '<div style="font-family:var(--f-title);font-size:30px;color:' + ((win || hs) ? '#f0d48a' : '#c98a7a') + '">' + (win ? '勝' : '敗') + '</div>' +
      '<div class="sub">' + esc(hs ? ((win ? '공격군 승' : '수비군 승') + ' — ' + (r.reason || '')) : r.reason) + '</div></div>';
    h += '<div style="display:flex;gap:6px;justify-content:center;margin-bottom:8px">';
    b.units.forEach(function (u) {
      if (!u.alive || !u.officer) return;
      h += '<div style="text-align:center">' + por(u.officer, 'sm') +
        '<div style="font-size:9px;color:#9a917d;margin-top:2px">' + esc(u.name) + '</div></div>';
    });
    h += '</div>';
    /* 승패 요인 — 실제 전투 데이터에서 */
    if (rep.factors && rep.factors.length) {
      h += '<div class="bsec">📌 승패 요인</div><ul class="bfactors">';
      rep.factors.forEach(function (t) { h += '<li>' + esc(t) + '</li>'; });
      h += '</ul>';
    }
    /* 양측 병력 비교 바 */
    h += '<div class="bsec">⚖️ 양측 병력 비교</div>';
    h += troopBarHtml('atk', '⚔ 공격군 · ' + esc(rep.atkName), rep.atk);
    h += troopBarHtml('def', '🛡 수비군 · ' + esc(rep.defName), rep.def);
    /* 핵심 활약 장수 */
    if (rep.officers && rep.officers.length) {
      h += '<div class="bsec">⭐ 핵심 활약 장수</div><div class="bheroes">';
      rep.officers.forEach(function (o) {
        h += '<div class="bhero ' + o.side + '">' + por(o.officer || o.name, 'sm') +
          '<div class="bhinfo"><div class="nm">' + esc(o.name) +
          (o.reinforce ? ' <span class="tag">🚩 원군</span>' : '') +
          ' <span class="tag">' + (o.side === 'atk' ? '공격' : '수비') + '</span></div>' +
          '<div class="sub">가한 피해 <b>' + fmt(o.dealt) + '</b> · 잔여 ' + fmt(o.remain) + '명' + (o.alive ? '' : ' · 궤주') + '</div></div></div>';
      });
      h += '</div>';
    }
    /* 일기토 결과 */
    if (rep.duel) {
      var du = rep.duel;
      h += '<div class="bsec">🗡 일기토</div><div class="bduel">' + esc(du.a || '') + ' vs ' + esc(du.b || '') + ' — ' +
        (du.draw ? '무승부' : '승자 ' + esc(du.winner || '')) + ' (' + (du.rounds || 0) + '합)' +
        (du.quote ? ' “' + esc(du.quote) + '”' : '') + '</div>';
    }
    h += '<div class="stats">' + (hs
      ? (stat('공격군 손실', fmt(rep.atk.loss)) + stat('수비군 손실', fmt(rep.def.loss)))
      : (stat('아군 손실', fmt(side === 'atk' ? rep.atk.loss : rep.def.loss)) +
         stat('적 손실', fmt(side === 'atk' ? rep.def.loss : rep.atk.loss)))) +
      stat('잔존 공격', fmt(rep.atk.remain)) + stat('잔존 수비', fmt(rep.def.remain)) + '</div>';
    /* 53차 — 부상병: 이번 전투 손실의 30%가 성에 남아 매달 일부가 병력으로 회복된다 */
    if (res.wounded) {
      if (hs) {
        [['atk', rep.atkName + '군'], ['def', rep.defName + '군']].forEach(function (sd) {
          var wv = res.wounded[sd[0]], wc = res.wounded[sd[0] + 'City'];
          if (wv > 0) h += '<div class="supline wound">🩹 ' + esc(sd[1]) + ' 부상병 <b>' + fmt(wv) + '</b>명 — ' + esc(wc) +
            '에 남아 매달 일부가 병력으로 회복된다</div>';
        });
      } else {
        var pw = side === 'atk' ? res.wounded.atk : res.wounded.def;
        var pwCity = side === 'atk' ? res.wounded.atkCity : res.wounded.defCity;
        if (pw > 0) {
          h += '<div class="supline wound">🩹 부상병 <b>' + fmt(pw) + '</b>명 — ' + esc(pwCity) +
            '에 남아 매달 일부가 병력으로 회복된다</div>';
        }
      }
    }
    /* 지참 물자 정산 (51차) — 쓰고 남은 군자금·군량이 어디로 갔는지 */
    if (b.supply && b.supply.carried) {
      var lg = Math.max(0, Math.round(b.supply.atkGold || 0));
      var lf = Math.max(0, Math.round(b.supply.atkFood || 0));
      var where = r.attackerWins ? '점령한 ' + b.to : b.from;
      h += '<div class="supline">🎒 남은 군자금 <b>' + fmt(lg) + '</b> · 군량 <b>' + fmt(lf) +
        '</b> — ' + esc(where) + '에 들였다' +
        (b.supply.defFoodUsed ? ' · 수비군이 쓴 성 군량 ' + fmt(b.supply.defFoodUsed) : '') + '</div>';
    }
    /* 67차 — 원군은 승패와 상관없이 제 성으로 돌아간다 */
    if (res.reinforce && res.reinforce.length) {
      res.reinforce.forEach(function (ri) {
        h += '<div class="supline">🚩 원군 복귀 — <b>' + esc(ri.city) + '</b> ' + esc((ri.names || []).join('·')) +
          (ri.lost ? ' · 손실 ' + fmt(ri.lost) + '명' + (ri.wounded ? ' · 부상병 ' + fmt(ri.wounded) + '명' : '') : ' · 온전히 돌아왔다') + '</div>';
      });
    }
    /* 76차 — 매복의 독 · 내응: 잠입 장수의 전후 */
    if (res.ambush) {
      var abr = res.ambush;
      h += '<div class="supline">🕸 내응 — <b>' + esc(abr.officer) + '</b> ' +
        (abr.win ? esc(abr.city) + ' 성에서 정규 부대로 복귀' : esc(abr.home) + '(으)로 귀환') +
        (abr.lost ? ' · 손실 ' + fmt(abr.lost) + '명' + (abr.wounded ? ' · 부상병 ' + fmt(abr.wounded) + '명' : '') : ' · 온전하다') + '</div>';
    }
    if (hs ? (res.prisoners && res.prisoners.length) : (!win && res.prisoners && res.prisoners.length)) {
      h += '<div class="sub" style="margin-top:10px;color:#c98a7a">' + (hs ? '패한 쪽 장수 ' : '아군 장수 ') + res.prisoners.length + '명이 포로가 되었다.</div>';
    }
    /* 포로 — 지금도 우리가 붙잡고 있는 장수만 보여 준다 (처리한 뒤에는 목록에서 빠진다) */
    var prisoners = (hs || win) ? (res.prisoners || []).filter(function (p) {
      return st.officers && st.officers[p] && st.officers[p].status === 'prisoner';
    }) : [];
    if (prisoners.length) {
      h += '<div class="bsec">⛓ 포로 ' + prisoners.length + '명</div>';
      h += '<div class="sub" style="margin-bottom:4px">[확인]을 누르면 포로를 한 명씩 차례로 처분합니다 — 등용은 한 번뿐, 거절하면 석방하거나 처형해야 합니다.</div>';
      h += '<div class="capsums">';
      prisoners.forEach(function (p, i) { h += prisonerSummaryHtml(p, i, prisoners.length); });
      h += '</div>';
    }
    return h;
  }
  function openBattleResultModal(b, res, rep, win, onConfirm, onBeforeCaptives) {
    var h = battleResultHtml(b, res, rep, win);
    openModal('전투 결과', h, [{
      label: '확인', cls: 'primary', close: false,
      onClick: function () {
        closeModal();
        var go = function () { if (onConfirm) onConfirm(); };
        /* 80차 — 승리로 생포한 포로가 있으면 [확인] 뒤 포로 1명씩 순차 처분 창으로 */
        var q = captiveQueueFrom(res, win);
        if (onBeforeCaptives) onBeforeCaptives();
        if (q.length) startCaptiveQueue(q, go);
        else go();
      }
    }], true);
    /* 79차 — [확인] 전에는 닫히지 않는다: 배경 클릭·X 버튼 무시 */
    modalLocked = true;
  }
  function cacheResultOnBattle(b, res) {
    b._applied = true;
    b._prisoners = res.prisoners || [];
    b._wounded = res.wounded || null;
    b._reinforce = res.reinforce || null;
    b._ambush = res.ambush || null;
    b._report = SG3Battle.battleReport(st, b, res);
    lastBattleReport = b._report;
    return b._report;
  }
  function showCachedBattleResult(b, onConfirm) {
    var res = { prisoners: b._prisoners || [], wounded: b._wounded || null, reinforce: b._reinforce || null, ambush: b._ambush || null };
    var rep = b._report || SG3Battle.battleReport(st, b, res);
    var side = reportPlayerSide(b, rep);
    var win = side === 'def' ? !rep.attackerWins : rep.attackerWins;
    bgmTheme(win ? 'victory' : 'battle');
    if (!b._sfxDone) { b._sfxDone = true; sfx(win ? 'win' : 'lose'); }
    openBattleResultModal(b, res, rep, win, onConfirm);
  }

  function showBattleResult() {
    var b = battle;
    if (!b) return;
    autoStop(true);                    /* 56차 — 전투가 끝났으면(승패·퇴각·일기토 종료) 자동전투 타이머를 정리 */
    var r = b.result || { attackerWins: false, reason: '판정 불가', atkLoss: 0, defLoss: 0 };
    /* 99차 — 사람 vs 사람 대전: win = 공격측 승리 여부 (어느 한쪽 편의 승패가 아니다) */
    var win = isHotseatBattle(b) ? !!r.attackerWins : ((b.playerSide === 'atk') ? r.attackerWins : !r.attackerWins);
    bgmTheme(win ? 'victory' : 'battle');
    if (!b._sfxDone) { b._sfxDone = true; sfx(win ? 'win' : 'lose'); }
    var res = b._applied ? { prisoners: b._prisoners || [], wounded: b._wounded || null, reinforce: b._reinforce || null, ambush: b._ambush || null } : SG3Battle.toEngine(st, b);
    if (!b._applied) cacheResultOnBattle(b, res);
    var rep = b._report || SG3Battle.battleReport(st, b, res);
    /* 80차 — [확인] 뒤에는 전장 화면을 먼저 닫고(지도 위에서) 포로 순차 처분 → 그다음 큐로 */
    openBattleResultModal(b, res, rep, win, function () {
      var f = deferredBattleNext; deferredBattleNext = null;
      if (f) f(); else closeBattle();
    }, function () { closeBattle(true); });
  }

  var deferredBattleNext = null;
  function closeBattle(deferNext) {
    if (closingBattle) return deferredBattleNext;
    closingBattle = true;
    autoStop(true);                    /* 56차 — 자동전투 타이머도 함께 정리 */
    hideStrikeCard();                 // 전투가 끝나면 결과 창·타이머도 함께 정리
    $('battle').classList.add('hidden');
    if (document.documentElement && document.documentElement.classList) document.documentElement.classList.remove('inbattle');
    battle = null;
    bsel = null;
    bmode = 'move';
    bgold = false;
    animating = false;
    bgmTheme('map');
    if (st) st.liveBattle = false;     /* 80차 — 전장 화면이 닫혔다 */
    if (typeof renderAdvisorGuide === 'function') renderAdvisorGuide();   /* 84차 — 전장 카드 내리기 */
    var wasAI = fromAIQueue;
    fromAIQueue = false;
    /* 87차 — 수동 전투(퇴각 포함) 뒤에는 진행 단계를 플레이어 차례로 안전하게 돌려놓는다 */
    if (st && !wasAI && st.phase !== 'player') {
      try { SG3Engine.recoverPhase(st); } catch (eR) { /* 무시 */ }
      if (st.phase !== 'player' && !(st.pendingBattles || []).length && !(st.pendingRevolts || []).length) st.phase = 'player';
    }
    renderAll();
    /* 77차 — 같이하기: 전투 결과를 방에 반영하고 잠금을 푼다 */
    if (st && st.mp && st.mp.on && window.SG3MP) SG3MP.onBattleEnd();
    saveGame(true);
    closingBattle = false;
    var finishNext = function () {
      if (wasAI) continueQueue();
      else showPending68();      /* 68차 — 성 점령으로 작위 승격·헌제 옹립이 있었으면 알린다 */
    };
    if (deferNext) { deferredBattleNext = finishNext; return finishNext; }
    finishNext();
    return null;
  }

  /* 79차 — 출진 화면 [⚡ 자동전투]: 양쪽 다 AI가 싸우고 고른 원군이 실제 합류·정산된다.
     끝나면 전투 결과 요약 창(모달 잠금)을 띄우고, [확인] 뒤에 지도로 돌아간다. */
  function autoSortieBattle(from, to, officers, supply, reinfPick) {
    if (st && st.mp && st.mp.on && st.mpLocal && st.mpLocal.blocked) { toast(st.mpLocal.why || '지금은 출진할 수 없다.'); return; }
    var sup = supply || SG3Engine.sortieSuggest(st, from, officers);
    var b = SG3Battle.create(st, {
      from: from, to: to, attacker: st.playerFaction, officers: officers, playerSide: 'atk',
      gold: Math.max(0, Math.floor(Number(sup.gold) || 0)),
      food: Math.max(0, Math.floor(Number(sup.food) || 0))
    });
    b.uiSide = 'atk';
    if (reinfPick) {
      var rr = SG3Battle.requestReinforce(b, st, reinfPick, 'atk');
      if (rr && rr.msg && !rr.ok) toast(rr.msg, 'warn');
    }
    if (st && st.mp && st.mp.on && window.SG3MP) SG3MP.onBattleStart(from, to, officers, 'atk', st.playerFaction);
    autoPlay(b);
    var res = SG3Battle.toEngine(st, b);
    cacheResultOnBattle(b, res);
    renderAll(); saveGame(true);
    showCachedBattleResult(b, function () {
      if (st && st.mp && st.mp.on && window.SG3MP) SG3MP.onBattleEnd();
      renderAll(); saveGame(true);
      showPending68();
    });
  }

  function continueQueue() {
    /* 80차 — 방어전 후퇴 등으로 이미 내 성이 아니게 된 전투는 건넌다
       99차 — 패스 앤 플레이: AI 가 공격해 온 성이 어느 사람 세력의 성이든 그 방어전을 보여 준다 */
    if (pendingQueue.length) {
      var nxt = pendingQueue.shift();
      var nOwner = (nxt && st.cities[nxt.to]) ? st.cities[nxt.to].owner : null;
      var okOwn = !!nOwner && (isHotseat() ? SG3Engine.isHotseatFaction(st, nOwner) : nOwner === st.playerFaction);
      if (!nxt || !okOwn) { continueQueue(); return; }
      if (isHotseat() && nOwner !== st.playerFaction) {
        var nidx = st.hotseat.factions.indexOf(nOwner);
        if (nidx >= 0) { st.hotseat.idx = nidx; st.playerFaction = nOwner; }
        /* 99차 — AI가 공격한 성의 주인이 다른 사람이면 가림막으로 폰을 건네고 방어전 창을 띄운다 */
        saveGame(true);
        showHotseatCurtain(nOwner, { after: function () { beginAIBattle(nxt); } });
        return;
      }
      beginAIBattle(nxt);
      return;
    }
    var rr = SG3Engine.resumeAfterBattles(st);
    st.liveBattle = false;
    if (rr && rr.revolts && rr.revolts.length) { showRevolts(rr.revolts.slice()); return; }
    /* 80차 — 전투·민란 대응이 끝나면 반드시 플레이어 턴으로 되돌린다 */
    st.phase = 'player';
    afterTurn();
  }

  /* 80차 — 후퇴 후보: 방어 성과 도로로 이어진 우리 세력 성 (장수·병력·거리 표시용) */
  function retreatCandidates(cityName) {
    var c = st && st.cities ? st.cities[cityName] : null;
    if (!c || c.owner !== st.playerFaction) return [];
    var adj = (SG3.city(cityName) || {}).adj || [];
    var out = [];
    adj.forEach(function (n) {
      var d = st.cities[n];
      if (!d || d.owner !== st.playerFaction) return;
      var offs = SG3Engine.officersOf(st, n).filter(function (o) { return o.faction === st.playerFaction; });
      out.push({ name: n, officers: offs.map(function (o) { return o.name; }), officerCount: offs.length,
        troops: Math.round(d.troops || 0), gold: Math.round(d.gold || 0), food: Math.round(d.food || 0),
        dist: Math.round(tileDist(cityName, n)) });
    });
    out.sort(function (a, c2) { return a.dist - c2.dist || (a.name < c2.name ? -1 : (a.name > c2.name ? 1 : 0)); });
    return out;
  }
  function beginAIBattle(pb) {
    if (!pb || !st.cities[pb.to] || st.cities[pb.to].owner !== st.playerFaction) { continueQueue(); return; }
    st.liveBattle = true;
    var atkName = st.factions[pb.attacker] ? st.factions[pb.attacker].name : '적';
    var defFid = st.cities[pb.to].owner;
    var defName = (st.factions[defFid] && st.factions[defFid].name) || '수비';
    /* 79차 — 적이 쳐들어왔을 때: 인접 아군·동맹 성에 원군 후보가 있으면 원군 선택 UI */
    var cands = preBattleCandidates(pb.from, pb.to, pb.attacker, defFid, 'def');
    var reinfPick = { pick: null };
    /* 83차 M2 — '적 병력'은 출발 성 전체 병력이 아니라 실제 출진하는 공격 부대의 병력 합계
       (pb.troops · 없으면 출진 장수 병력 합). 출발 성 전체 병력은 '출발 성 병력'으로 따로 보여 준다. */
    var atkForce = (typeof pb.troops === 'number' && pb.troops > 0)
      ? Math.round(pb.troops)
      : (SG3Engine.attackForceTroops ? SG3Engine.attackForceTroops(st, pb.from, pb.officers) : Math.round(st.cities[pb.from].troops || 0));
    var fromTotal = Math.round(st.cities[pb.from].troops || 0);
    var h = '<div class="artbar chargebar">' + SG3Portrait.art('charge') + '</div>' +
      '<div class="battlecall">' + battleCallLine('def', pb.attacker, defFid, pb.to) + '</div>' +
      advBattleNoteHtml() +
      '<div style="text-align:center;padding:0 0 8px"><div style="font-family:var(--f-title);font-size:21px;color:#ffb9a0">' + esc(atkName) + '군의 공격!</div>' +
      '<div class="sub">' + esc(pb.from) + ' → <b style="color:#f0d48a">' + esc(pb.to) + '</b> · ' + esc(defName) + '군 수비</div></div>' +
      '<div class="stats">' + stat('적 병력', fmt(atkForce)) + stat('출발 성 병력', fmt(fromTotal)) +
      stat('아군 병력', fmt(st.cities[pb.to].troops)) +
      stat('성 방어', st.cities[pb.to].def) + stat('민충', st.cities[pb.to].order) + '</div>' +
      reinfHtml(cands) +
      '<div class="sub" style="font-size:10.5px;color:#8d8676;margin-top:4px">' +
      (cands.length ? '원군을 고른 뒤 [자동 전투] · [직접 지휘] · [후퇴] 중 하나를 누르세요.' : '[자동 전투]는 양쪽 다 AI가 싸우고, [직접 지휘]는 전장에서 직접 부대를 움직입니다. [후퇴]는 성을 내주고 인접 아군 성으로 철수합니다.') + '</div>' +
      '<div class="retnote" id="ret-note"></div>';
    var retUi = { note: '' };
    var showRetreatPicker = function () {
      var opts = retreatCandidates(pb.to);
      if (!opts.length) {
        /* 인접 아군 성이 없다 — 경보 창 안에 사유를 보여 준다 (버튼은 그대로) */
        var note = $('ret-note');
        var msg = (SG3Engine.citiesOf(st, st.playerFaction).length <= 1)
          ? '마지막 1성은 후퇴할 수 없습니다 — 이 성을 지켜야 합니다.'
          : '후퇴할 인접 아군 성이 없습니다.';
        if (note) { note.textContent = msg; note.className = 'retnote warn'; }
        toast(msg, 'warn');
        return;
      }
      var hh = '<div class="retpick-hd">🏳 <b>' + esc(pb.to) + '</b>을(를) 버리고 철수할 <b>인접 아군 성</b>을 고르세요.</div>' +
        '<div class="sub" style="margin:0 0 8px;line-height:1.55;color:#d3c6a4">' +
        '고른 성으로 <b>장수 전원(군주 포함)·병력·예비병력·부상병</b>이 옮겨 가고, <b>' + esc(pb.to) + '</b>은(는) ' + esc(atkName) +
        '군에 넘어갑니다. 성의 금·군량은 적의 손에 들어갑니다. 전투 없이 다음으로 넘어갑니다.</div>' +
        '<div class="retlist">';
      opts.forEach(function (o) {
        hh += '<button class="row retopt" data-retreat="' + esc(o.name) + '" style="width:100%;text-align:left">' +
          '<div class="grow"><div class="nm">' + esc(o.name) + ' <span class="tag">거리 ' + o.dist + '칸</span></div>' +
          '<div class="sub">장수 <b>' + o.officerCount + '명</b>' + (o.officers.length ? ' (' + esc(o.officers.slice(0, 4).join('·')) + (o.officers.length > 4 ? ' 외' : '') + ')' : '') +
          ' · 병력 <b>' + fmt(o.troops) + '</b> · 금 ' + fmt(o.gold) + ' · 군량 ' + fmt(o.food) + '</div></div>' +
          '<span class="retgo">후퇴 ▸</span></button>';
      });
      hh += '</div>';
      openModal('후퇴 — 인접 아군 성 선택', hh, [
        { label: '뒤로', close: false, onClick: function () { beginAIBattle(pb); } }
      ], true);
      modalLocked = true;
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-retreat]'), function (bt) {
        bt.onclick = function () {
          var dest = bt.getAttribute('data-retreat');
          var r = SG3Engine.retreatFromCity(st, { city: pb.to, to: dest, attacker: pb.attacker });
          if (!r.ok) { toast(r.msg || '후퇴할 수 없다.', 'warn'); return; }
          closeModal();
          toast(r.msg);
          bgmTheme('map');
          renderAll(); saveGame(true);
          // 80차 — 전투 없이 다음 큐로 (남은 전투·민란 → 플레이어 턴)
          fromAIQueue = true;
          continueQueue();
        };
      });
    };
    openModal('방어전', h, [
      {
        label: '자동 전투', close: false, onClick: function () {
          /* 다음 전투·민란 창이 이어서 열릴 수 있으므로 창을 먼저 닫고 진행한다 */
          $('modalwrap').classList.add('hidden');
          modalDismiss = null; modalLocked = false;
          var pick = reinfPick.pick;
          var b = SG3Battle.create(st, { from: pb.from, to: pb.to, attacker: pb.attacker, officers: pb.officers, playerSide: 'def' });
          b.uiSide = 'def';
          if (pick) SG3Battle.requestReinforce(b, st, pick, 'def');
          autoPlay(b);
          var res = SG3Battle.toEngine(st, b);
          cacheResultOnBattle(b, res);
          renderAll(); saveGame(true);
          /* 79차 — 자동전투도 전투 결과 요약 창을 띄우고 [확인] 뒤에 다음 전투·턴으로 */
          showCachedBattleResult(b, function () {
            fromAIQueue = true;
            continueQueue();
          });
        }
      },
      {
        label: '직접 지휘', cls: 'primary', close: false, onClick: function () {
          var pick = reinfPick.pick;
          closeModal();
          startBattle(pb.from, pb.to, pb.officers, 'def', pb.attacker, true, null, pick);
        }
      },
      {
        label: '후퇴', cls: 'danger', close: false, onClick: function () { showRetreatPicker(); }
      }
    ], true);
    /* 80차 — 방어 경보는 X·배경 클릭으로 닫히지 않는다 (닫히면 전투를 건너뛰고 phase 가 묶인다) */
    modalLocked = true;
    wireReinfPicker(reinfPick);
  }

  function autoPlay(b) {
    var guard = 0;
    /* 99차 — [⚡ 자동전투]는 양쪽 다 AI가 지휘하는 판이다: 사람 vs 사람 대전 표식을 꺼 둔다 */
    if (b && b.hotseat) b.hotseat.on = false;
    b.playerSide = 'none';
    while (!b.over && guard++ < 400) {
      SG3Battle.endPhase(b, st);
    }
    if (!b.over) {
      b.over = true;
      b.result = { attackerWins: SG3Battle.troopsLeft(b, 'atk') > SG3Battle.troopsLeft(b, 'def'), reason: '자동 전투 판정', atkLoss: 0, defLoss: 0, atkRemain: SG3Battle.troopsLeft(b, 'atk'), defRemain: SG3Battle.troopsLeft(b, 'def') };
    }
  }

  /* ---------- 주민반란 대응 ---------- */
  var revoltQueue = [];

  function showRevolts(list) {
    revoltQueue = (list || []).slice();
    if (st) st.liveBattle = true;
    renderAll();
    renderTop();
    nextRevolt();
  }

  function nextRevolt() {
    if (!revoltQueue.length) {
      bgmTheme('map');
      SG3Engine.resumeAfterRevolts(st);
      if (st) { st.phase = 'player'; st.liveBattle = false; }
      afterTurn();
      return;
    }
    var name = revoltQueue.shift();
    var c = st.cities[name];
    if (!c || c.owner !== st.playerFaction) { nextRevolt(); return; }
    bgmTheme('crisis');
    var rate = SG3Engine.taxRateOf(st, name);
    var cost = SG3Engine.revoltCost(st, c);
    var canA = SG3Engine.canAppease(st, c);
    var fac = SG3Engine.revoltFactors(st, c);
    var h = artBar('revolt') +
      '<div style="text-align:center;margin:4px 0 8px"><div style="font-family:var(--f-title);font-size:21px;color:#ffb9a0">民亂 — ' + esc(name) + '</div>' +
      '<div class="sub">세금과 재해에 지친 백성이 관청을 에워쌌다.</div></div>';
    h += '<div class="stats">' + stat('민충', c.order) + stat('세율', rate + '%') + stat('병력', fmt(c.troops)) + stat('훈련', cityTrainTxt(name), '병력 가중평균(배정 병력+예비병력) · 예비 훈련도 ' + trDisp(c.train)) + '</div>';
    h += '<div class="stats">' + stat('금', fmt(c.gold)) + stat('병량', fmt(c.food)) + stat('토지', c.land) + stat('상업', c.comm) + '</div>';
    if (fac.length) h += '<div class="sub" style="margin:2px 0 8px;color:#d8a06a">원인: ' + esc(fac.join(' · ')) + '</div>';
    h += '<button class="revopt" data-rv="force"><div class="nm">⚔ 무력 진압</div>' +
      '<div class="sub">병력 12~18% 손실 · 토지·상업 피해 · 훈련도 하락, 민충 +8</div></button>';
    h += '<button class="revopt' + (canA ? '' : ' off') + '" data-rv="appease"' + (canA ? '' : ' disabled') + '>' +
      '<div class="nm">🍚 금·군량 방출 (회유)</div>' +
      '<div class="sub">금 ' + fmt(cost.gold) + ' · 병량 ' + fmt(cost.food) + ' → 민충 +18, 시설 피해 거의 없음' +
      (canA ? '' : ' — <b>자원이 부족해 지금은 불가</b>') + '</div></button>';
    h += '<div class="sub" style="font-size:10.5px;color:#8d8676;margin-top:4px">창을 닫으면 무력 진압으로 처리된다.</div>';
    openModal('민란 — ' + name, h, [
      { label: '무력 진압', cls: 'danger', close: false, onClick: function () { doRevolt(name, 'force'); } }
    ], false, function () { doRevolt(name, 'force'); });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-rv]'), function (b) {
      if (b.getAttribute('data-rv') === 'appease' && !canA) return;
      b.onclick = function () { doRevolt(name, b.getAttribute('data-rv')); };
    });
  }

  function doRevolt(name, choice) {
    $('modalwrap').classList.add('hidden');
    modalDismiss = null;
    var r = SG3Engine.resolveRevolt(st, name, choice);
    toast(r.msg, r.ok ? null : 'warn');
    renderAll();
    saveGame(true);
    if (!r.ok) {
      revoltQueue.unshift(name);
    }
    nextRevolt();
  }

  /* ---------- 역사 이벤트 (삽화 + 이야기 + 선택) ---------- */
  var evQueue = [];
  var evAfter = null;

  /* 대기 중인 역사 이벤트를 차례로 보여 준다. 모두 끝나면 after() 를 부른다 */
  function showPendingEvents(after) {
    var list = SG3Engine.pendingHistory(st);
    if (!list.length) { if (after) after(); return false; }
    evQueue = list.slice();
    evAfter = typeof after === 'function' ? after : null;
    nextHistoryEvent();
    return true;
  }

  function histStoryHtml(ev) {
    return ev.story.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
  }
  function histEffectHtml(title, items) {
    if (!items || !items.length) return '';
    return '<div class="histeff"><div class="h">' + esc(title) + '</div>' +
      items.map(function (t) { return '<div>· ' + esc(t) + '</div>'; }).join('') + '</div>';
  }

  function nextHistoryEvent() {
    if (!evQueue.length) {
      var f = evAfter;
      evAfter = null;
      bgmTheme('map');
      if (f) f();
      return;
    }
    var id = evQueue.shift();
    var ev = SG3Engine.histById(id);
    if (!ev) { nextHistoryEvent(); return; }
    var ctx = SG3Engine.histContext(st, id);
    /* 89차 N7 — 도원결의는 플레이어가 유비 세력일 때만 장면(컷신 모달)으로 보여 준다.
       다른 세력으로 190년을 시작하면(예: 동탁) 유비의 도원결의는 기록(로그·토스트)으로만 남기고 넘어간다. */
    if (id === 'peach' && !ctx.isPlayer) {
      try {
        var rp = SG3Engine.resolveHistoryEvent(st, id, null);
        if (rp && rp.ok) {
          renderAll();
          saveGame(true);
          toast('📜 ' + rp.cn + ' — ' + rp.log);
        }
      } catch (e0) { /* 이벤트 해결 오류는 건너뛴다 */ }
      nextHistoryEvent();
      return;
    }
    var choices = SG3Engine.historyChoices(st, id);
    var h = '<div class="histart">' + SG3Portrait.art(ev.art) + '</div>';
    h += '<div class="histhead"><div class="cn">' + esc(ev.cn) + '</div>' +
      '<div class="nm">' + esc(ev.name) + '</div>' +
      '<div class="sub">' + esc(ev.subtitle) + '</div>' +
      '<div class="yr">' + st.year + '년 ' + st.month + '월 · ' + esc(ctx.factionName || '천하') + '</div></div>';
    h += '<div class="histstory">' + histStoryHtml(ev) + '</div>';
    h += histEffectHtml(ctx.isPlayer ? ev.effectTitle : ev.newsTitle, ctx.isPlayer ? ev.effects : ev.newsEffects);
    if (choices.length) {
      choices.forEach(function (c) {
        h += '<button class="revopt" data-ev="' + esc(c.key) + '"><div class="nm">' + esc(c.label) + '</div>' +
          '<div class="sub">' + esc(c.desc) + '</div></button>';
      });
      h += '<div class="sub" style="font-size:10.5px;color:#8d8676;margin-top:4px">창을 닫으면 첫 번째 선택으로 처리된다.</div>';
    }
    var first = choices.length ? choices[0].key : null;
    openModal(ev.cn + ' — ' + ev.name, h, [
      {
        label: choices.length ? choices[0].label : (ctx.isPlayer ? '확정' : '확인'), cls: 'primary', close: false,
        onClick: function () { doHistoryEvent(id, first); }
      }
    ], true, function () { doHistoryEvent(id, first); });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-ev]'), function (b) {
      b.onclick = function () { doHistoryEvent(id, b.getAttribute('data-ev')); };
    });
  }

  function doHistoryEvent(id, key) {
    $('modalwrap').classList.add('hidden');
    modalDismiss = null;
    var r = SG3Engine.resolveHistoryEvent(st, id, key);
    if (!r.ok) {
      toast(r.msg || '이미 겪은 사건이다.', 'warn');
      nextHistoryEvent();
      return;
    }
    renderAll();
    saveGame(true);
    if (r.player && r.lines && r.lines.length) {
      var h = '<div class="histeff"><div class="hh">' + esc(r.cn) + ' ' + esc(r.name) + ' <span class="trdate">' + esc(ymNow()) + '</span></div></div>' +
        '<div class="histres">' + r.lines.map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('') + '</div>';
      openModal('역사의 기록 · ' + ymNow(), h, [{
        label: '계속', cls: 'primary', close: false,
        onClick: function () { closeModal(); nextHistoryEvent(); }
      }], true, function () { nextHistoryEvent(); });
      return;
    }
    nextHistoryEvent();
  }

  /* 갤러리·메뉴에서 겪은 역사 이벤트를 다시 본다 */
  function showHistoryStory(id) {
    var ev = SG3Engine.histById(id);
    if (!ev) return;
    var done = !!(st && st.eventsDone && st.eventsDone[id]);
    var h = '<div class="histart">' + SG3Portrait.art(ev.art) + '</div>';
    h += '<div class="histhead"><div class="cn">' + esc(ev.cn) + '</div><div class="nm">' + esc(ev.name) + '</div>' +
      '<div class="sub">' + esc(ev.subtitle) + '</div>' +
      '<div class="yr">' + ev.yearMin + '~' + ev.yearMax + '년' +
      (done ? ' · 이 판에서 겪음' : (st ? ' · 아직 겪지 않음' : '')) + '</div></div>';
    h += '<div class="histstory">' + histStoryHtml(ev) + '</div>';
    h += histEffectHtml('게임 속 효과', ev.effects);
    openModal(ev.cn + ' — ' + ev.name, h, [
      { label: '← 갤러리', close: false, onClick: function () { openGallery(); } },
      { label: '닫기' }
    ], true);
  }
  function openHistoryList() { gal.tab = 'hist'; openGallery(); }

  /* ============================================================
     99차 — 패스 앤 플레이(핫시트 · 한 폰 2~4인) UI
     · st.hotseat.on 이면 st.playerFaction 은 '지금 폰을 든 사람'의 세력이다.
     · 차례를 넘길 때 #hs-curtain 불투명 가림막으로 앞사람 화면을 완전히 가린다.
     · 저장은 전용 칸 samgukji3_hotseat_save 에만 한다.
     ============================================================ */
  function isHotseat() { return !!(st && st.hotseat && st.hotseat.on); }
  function isHotseatBattle(b) { return !!(b && b.hotseat && b.hotseat.on); }
  var hsCurtain = null;
  var hsPendingAfterCurtain = null;
  function hsCurInfo(fid) {
    var arr = (SG3Engine.hotseatPlayers && st) ? SG3Engine.hotseatPlayers(st) : [];
    for (var i = 0; i < arr.length; i++) if (arr[i].fid === fid) return arr[i];
    return null;
  }
  function clearToasts() {
    try { var t = $('toast'); if (t) t.innerHTML = ''; } catch (e) { /* 무시 */ }
  }
  function hsCurtainVisible() {
    var el = $('hs-curtain');
    return !!(el && !el.classList.contains('hidden'));
  }
  /* 가림막 띄우기 — 뒤쪽 지도·자원·밀정 패널이 절대 비치지 않게 전체 화면을 불투명하게 덮는다 */
  function showHotseatCurtain(fid, opts) {
    opts = opts || {};
    if (!isHotseat()) return false;
    var info = hsCurInfo(fid);
    var el = $('hs-curtain');
    if (!info || !el) return false;
    hsCurtain = { fid: fid, opts: opts };
    hsPendingAfterCurtain = typeof opts.after === 'function' ? opts.after : null;
    $('hs-curtain-kicker').textContent = opts.first ? '첫 차례' : (opts.month ? '새 달 · 첫 차례' : (opts.resume ? '이어하기' : '다음 차례'));
    $('hs-curtain-who').textContent = info.label + ' 차례입니다';
    var h = '<span class="hsc-badge" style="border-color:' + esc(info.color) + ';color:' + esc(info.color) + '">' + esc(info.name) + '군</span>';
    if (info.ruler) h += '<span class="hsc-ruler">군주 ' + esc(info.ruler) + '</span>';
    $('hs-curtain-badges').innerHTML = h;
    $('hs-curtain-sub').textContent = opts.first ? '준비되면 터치하세요' : '폰을 건넨 뒤 터치하세요';
    var alive = (SG3Engine.hotseatAlive(st) || []).map(hsCurInfo).filter(Boolean);
    var ia = -1;
    alive.forEach(function (p, i) { if (p.fid === fid) ia = i; });
    var seq = ia >= 0 ? alive.slice(ia).concat(alive.slice(0, ia)) : alive;
    $('hs-curtain-seq').textContent = '차례 순서 · ' + seq.map(function (p) { return p.pnum + 'P ' + p.name; }).join(' → ');
    el.setAttribute('data-p', String(info.pnum));
    el.style.setProperty('--hsc-color', info.color);
    el.classList.remove('hidden');
    modalSfx('open');                 /* 100차 — 가림막이 뜰 때 창 열림 효과음/진동 */
    if (opts.first) clearToasts();
    return true;
  }
  /* 새 차례 플레이어의 수도로 시점·선택 성을 옮긴다 (앞사람이 보던 성·지도 시점을 넘기지 않는다) */
  function hsFocusPlayer(fid) {
    if (!st || !fid || !st.factions || !st.factions[fid]) return;
    var cs = SG3Engine.citiesOf(st, fid);
    if (!cs.length) return;
    var cap = st.factions[fid].capital;
    var c = (st.cities[cap] && st.cities[cap].owner === fid) ? st.cities[cap] : cs[0];
    selCity = c.name;
    lastOwnCity = c.name;
    var p = SG3.city(c.name);
    if (p) {
      if (wide) { view.cx = 565; view.cy = 512; view.zoom = 0.92; }
      else { view.cx = p.x; view.cy = p.y; view.zoom = 2.1; }
      if (typeof applyView === 'function') applyView();
    }
  }
  /* 가림막 내리기 — accept:true 면 새 차례 화면을 그리고 뒤에 대기하던 알림을 이어서 띄운다 */
  function hideHotseatCurtain(accept) {
    var el = $('hs-curtain');
    if (el) el.classList.add('hidden');
    if (!hsCurtain) { hsPendingAfterCurtain = null; return; }
    var c = hsCurtain;
    hsCurtain = null;
    var after = hsPendingAfterCurtain;
    hsPendingAfterCurtain = null;
    if (!accept) return;
    if (st) {
      if (isHotseat()) hsFocusPlayer(st.playerFaction);
      renderAll();
      renderLegend();
      saveGame(true);
    }
    if (c.opts.month || c.opts.resume) monthFeedback();
    if (after) after();
  }
  function hsCurtainGo() {
    if (!hsCurtain) { var el = $('hs-curtain'); if (el) el.classList.add('hidden'); return; }
    resetTurnLock();
    hideHotseatCurtain(true);
  }
  if ($('hs-curtain-go')) $('hs-curtain-go').onclick = hsCurtainGo;
  /* 상단바·하단바에 현재 차례 플레이어(1P · 조조군)와 [턴 넘기기]/[다음 달로] 라벨 */
  function hotseatTurnLabel() {
    if (!isHotseat()) return '다음 달로 ▶';
    var info = hsCurInfo(st.playerFaction);
    var pfx = info ? (info.pnum + 'P · ') : '';
    return pfx + (SG3Engine.hotseatIsLast(st) ? '다음 달로 ▶' : '턴 넘기기 ▶');
  }
  function syncHotseatBars() {
    if (!st) return;
    var on = isHotseat();
    var info = on ? hsCurInfo(st.playerFaction) : null;
    var tb = $('tb-hs');
    if (tb) {
      if (on && info) {
        tb.classList.remove('hidden');
        tb.textContent = info.label;
        tb.setAttribute('data-p', String(info.pnum));
        tb.title = '패스 앤 플레이 — 지금은 ' + info.label + ' 차례' + (SG3Engine.hotseatIsLast(st) ? ' (이번 달 마지막 차례)' : '');
      } else tb.classList.add('hidden');
    }
    var sb = $('sb-hs');
    if (sb) {
      if (on && info) { sb.classList.remove('hidden'); sb.textContent = info.label; }
      else sb.classList.add('hidden');
    }
    /* 세로 상단바에서 현재 차례 칩이 낀 만큼 난이도 태그를 잠시 숨겨 360px 에서도 넘치지 않게 (난이도는 세력 정보에 그대로) */
    var df = $('tb-diff');
    if (df) df.classList.toggle('hidden', on);
    var turn = $('turnbtn');
    if (turn) turn.textContent = on ? hotseatTurnLabel() : ((st.mp && st.mp.on && window.SG3MP) ? turn.textContent : '다음 달로 ▶');
  }
  /* 하단 [턴 넘기기]/[다음 달로] — 패스 앤 플레이 차례 넘기기 */
  function hotseatTurnButton() {
    if (!st || st.ended) return;
    if (st.phase !== 'player') return;
    if (turnLocked()) return;
    turnLockUntil = Date.now() + TURN_LOCK_MS;
    markGuideDone();
    var last = SG3Engine.hotseatIsLast(st);
    if (!last) {
      var was = st.playerFaction;
      var r = SG3Engine.hotseatAdvance(st);
      if (!r.ok) { toast(r.msg || '턴을 넘길 수 없다.'); return; }
      saveGame(true);
      showHotseatCurtain(r.fid, { from: was });
      return;
    }
    /* 이번 달 마지막 사람 세력 → 기존 달 넘김(확인 창 → AI 턴 + 월말 결산) */
    var leftN = SG3Engine.factionPlayableCount(st);
    if (leftN > 0 && turnConfirmOn) {
      var msg = '이번 달 행동 ' + leftN + '개가 남아 있습니다. 이대로 [다음 달로]를 누르면 AI 세력의 턴과 월말 결산이 돌아간 뒤 다음 달이 시작됩니다.';
      openModal('다음 달로', '<div class="sub" style="line-height:1.7">' + msg + '</div>', [
        { label: '취소', onClick: function () { resetTurnLock(); } },
        { label: '다음 달로 ▶', cls: 'primary', onClick: function () { advanceTurnNow(); } }
      ], true);
      return;
    }
    advanceTurnNow();
  }
  /* 패스 앤 플레이 전용 저장본 이어하기 */
  function loadHotseatSave() {
    var s = SG3Engine.hotseatLoad();
    if (!s) { toast('패스 앤 플레이 저장본이 없다.'); return false; }
    if (isModalOpen()) closeModal();
    if (window.SG3MP && st && st.mp && st.mp.on) { try { SG3MP.leave(); } catch (e) { /* 무시 */ } }
    st = s;
    st.hotseat = st.hotseat || { on: true, factions: [], idx: 0, names: {} };
    st.playerFaction = st.hotseat.factions[st.hotseat.idx] || st.playerFaction;
    var revolts = (st.pendingRevolts || []).slice();
    if (st.phase !== 'player' && !revolts.length) { st.phase = 'player'; st.pendingBattles = st.pendingBattles || []; }
    beginGame();
    saveGame(true);
    toast('🔥 패스 앤 플레이 저장본에서 이어서 시작합니다 — ' + st.year + '년 ' + st.month + '월');
    showHotseatCurtain(st.playerFaction, { resume: true, after: function () {
      if (revolts.length) showRevolts(revolts);
      else afterLoadChain();
    } });
    return true;
  }

  /* ---------- 턴 종료 ---------- */
  if ($('nextcity')) $('nextcity').onclick = function () { if (st && !st.ended) nextCity(); };
  /* 83차 H2 — 실제 달 넘김 (연타 잠금·확인 창을 통과한 뒤에만 부른다) */
  function advanceTurnNow() {
    if (!st || st.ended) return;
    if (st.mp && st.mp.on && window.SG3MP) { SG3MP.turnButton(); return; }
    if (st.phase !== 'player') return;
    monthBefore = factionGF();       /* 71차 — 달 넘김 수입(금·쌀) 비교 기준 */
    if (isHotseat()) { monthBefore = null; st.notices = []; }     /* 99차 — 앞사람 알림은 넘기지 않는다 */
    var r = SG3Engine.endTurn(st);
    if (!r.ok) { toast(r.msg); return; }
    advTrigger('turn');   /* 84차 — 군사의 조언: 달 넘김 단계 */
    if (r.battles && r.battles.length) {
      pendingQueue = r.battles.slice();
      var first = pendingQueue.shift();
      beginAIBattle(first);
      renderTop();
      return;
    }
    if (r.revolts && r.revolts.length) {
      showRevolts(r.revolts.slice());
      return;
    }
    afterTurn();
  }
  $('turnbtn').onclick = function () {
    if (!st || st.ended) return;
    /* 99차 — 패스 앤 플레이: [턴 넘기기]/[다음 달로] */
    if (isHotseat()) { hotseatTurnButton(); return; }
    /* 77차 — 같이하기: [턴 완료 (다음 달 대기)] · 전원 완료 시 방장이 달을 넘긴다 */
    if (st.mp && st.mp.on && window.SG3MP) { SG3MP.turnButton(); return; }
    if (st.phase !== 'player') return;
    /* 83차 H2 — 1초 연타 잠금: 두 번 눌러 두 달이 넘어가지 않게 */
    if (turnLocked()) return;
    turnLockUntil = Date.now() + TURN_LOCK_MS;
    markGuideDone();                 /* 83차 M3 — 달을 넘기면 첫 안내는 끝 */
    var leftN = SG3Engine.factionPlayableCount(st);
    if (leftN > 0 && turnConfirmOn) {
      /* 83차 H2 — 이번 달 행동 가능한 장수가 남아 있으면 확인 창 */
      var msg = '이번 달 행동 ' + leftN + '개가 남아 있습니다. 다음 달로 넘어갈까요?';
      openModal('다음 달로', '<div class="sub" style="line-height:1.7">' + msg + '</div>', [
        { label: '취소', onClick: function () { resetTurnLock(); } },
        { label: '다음 달로 ▶', cls: 'primary', onClick: function () { advanceTurnNow(); } }
      ], true);
      return;
    }
    advanceTurnNow();
  };

  function afterTurn() {
    /* 80차 — 전투·민란 대응이 모두 끝나 돌아온 자리: 플레이어 턴으로 반드시 복원 */
    if (st) { st.phase = 'player'; st.liveBattle = false; }
    renderAll();
    renderLegend();
    saveGame(true);
    if (isHotseat()) {
      if (st.ended) { monthFeedback(); afterTurnChain(); return; }
      clearToasts();
      /* 99차 — 새 달 첫 차례 플레이어 가림막 → [차례 시작] 뒤에 달 넘김 알림·역사 이벤트 */
      showHotseatCurtain(st.playerFaction, { month: true, after: function () { afterTurnChain(); } });
      return;
    }
    monthFeedback();                 /* 71차 — 달 넘김: 날짜 배지 강조 · 월초 수입 배너/효과음 */
    /* 84차 — 병사·승계 → 태수 반란 → 작위·헌제 → 역사 이벤트 순으로 알림 창을 띄운다 */
    afterTurnChain();
  }

  function afterTurnTail() {
    showNotices();
    if (st.ended === 'win') {
      showEnding();
    } else if (st.ended === 'lose') {
      bgmTheme('crisis');
      openModal('멸망', '<div style="text-align:center;padding:20px 0"><div style="font-family:var(--f-title);font-size:30px;color:#c98a7a">滅亡</div>' +
        '<div class="sub" style="margin-top:8px">세력이 멸망했습니다. 다시 천하에 도전해 보세요.</div></div>',
        [{ label: '새 게임', cls: 'primary', onClick: function () { freshNewGame(); } }], true);
    } else {
      bgmTheme('map');
    }
  }

  /* ============================================================
     천하통일 엔딩 크레딧
     통일 군주·세력·시작 시나리오·소요 기간·대표 명장·주요 전과를
     페이드·롤 연출과 함께 보여 주고, 마지막에 감동적인 통일 멘트를 남긴다.
     ============================================================ */
  function endMonths() {
    var m = (st.year - (typeof st.startYear === 'number' ? st.startYear : st.year)) * 12 +
      (st.month - (typeof st.startMonth === 'number' ? st.startMonth : 1)) + 1;
    return m > 0 ? m : 1;
  }
  /* 대표 명장 — 군주 먼저, 그다음 무력·지력·정치가 높은 순으로 5명 */
  function endGenerals(limit) {
    var f = st.factions[st.playerFaction] || {};
    var arr = [];
    Object.keys(st.officers).forEach(function (n) {
      var o = st.officers[n];
      if (!o || o.status !== 'active' || o.faction !== st.playerFaction) return;
      var b = SG3.OFF[n] || {};
      arr.push({ n: n, sc: (b.force || 0) * 1.1 + (b.intel || 0) + (b.pol || 0) * 0.7 });
    });
    arr.sort(function (a, c) { return c.sc - a.sc; });
    var out = [];
    if (f.ruler && st.officers[f.ruler] && st.officers[f.ruler].status === 'active') out.push(f.ruler);
    arr.forEach(function (x) { if (out.length < (limit || 5) && out.indexOf(x.n) < 0) out.push(x.n); });
    return out;
  }

  /* ============================================================
     78차 — 세력 연대기 · 올라가는 스태프롤 (엔딩 크레딧 개편)
     ============================================================ */
  var CHRON_META = {
    start: { ic: '🚩', cls: 'start' },
    capture: { ic: '⚔️', cls: 'capture' },
    battle: { ic: '🗡️', cls: 'battle' },
    recruit: { ic: '🤝', cls: 'recruit' },
    title: { ic: '🏛️', cls: 'title' },
    emperor: { ic: '👑', cls: 'emperor' },
    ally: { ic: '🛡️', cls: 'ally' },
    unify: { ic: '🏆', cls: 'unify' }
  };
  function chronItems(fid) {
    if (!st || !SG3Engine.chronicleOf) return [];
    var list = SG3Engine.chronicleOf(st, fid || st.playerFaction);
    return Object.prototype.toString.call(list) === '[object Array]' ? list : [];
  }
  function chronListHtml(list) {
    if (!list || !list.length) {
      return '<div class="empty">아직 기록된 세력 연대기가 없습니다.<br>다음 천하통일에서는 거병부터 통일까지의 발자취가 이곳에 남습니다.</div>';
    }
    var h = '<div class="chronlist">';
    list.forEach(function (e) {
      if (!e) return;
      var m = CHRON_META[e.kind] || { ic: '·', cls: 'etc' };
      h += '<div class="chrow k-' + esc(m.cls) + '" data-kind="' + esc(e.kind || '') + '">' +
        '<span class="chico" aria-hidden="true">' + m.ic + '</span>' +
        '<span class="chym">' + esc(e.ym || '') + '</span>' +
        '<span class="chtx">' + esc(e.text || '') + '</span></div>';
    });
    h += '</div>';
    return h;
  }
  /* 같이하기 — 참여한 사람 군주들의 공동 통일 이름 (솔로는 []) */
  function endingJointNames() {
    if (!st || !st.mp || !st.mp.on || !SG3Engine.humanFactions) return [];
    var hfs = SG3Engine.humanFactions(st);
    if (!hfs || hfs.length < 2) return [];
    return hfs.map(function (fid) {
      var ff = st.factions[fid] || {};
      return (ff.name || '') + '군(' + (ff.ruler || '') + ')';
    });
  }
  function endingRollInner(f, sc, gens, chron, offNames, nOff, months) {
    var h = '';
    h += '<div class="rtitle">『삼국지 : 패자의 길』</div>';
    h += '<div class="rbig">天下統一</div>';
    h += '<div class="rsub">' + esc(f.name || '') + '군 · ' + esc(f.ruler || '') + '</div>';
    h += '<div class="rsub2">' + esc(sc.title || '') + ' · ' + months + '개월의 대장정 · ' + st.year + '년 ' + st.month + '월</div>';
    h += '<div class="rsep">◆ ◆ ◆</div>';
    if (chron && chron.length) {
      h += '<div class="rsec">세력 연대기</div>';
      chron.forEach(function (e) {
        h += '<div class="rline"><span class="rym">' + esc(e.ym || '') + '</span> ' + esc(e.text || '') + '</div>';
      });
      h += '<div class="rsep">◆ ◆ ◆</div>';
    }
    if (gens && gens.length) {
      h += '<div class="rsec">대표 명장</div>';
      gens.forEach(function (n) {
        var b = SG3.OFF[n] || {};
        h += '<div class="rline big">' + esc(n) + '</div>' +
          '<div class="rsub2">무력 ' + (b.force || 0) + ' · 지력 ' + (b.intel || 0) + ' · 정치 ' + (b.pol || 0) + ' · 매력 ' + (b.charm || 0) + '</div>';
      });
      h += '<div class="rsep">◆ ◆ ◆</div>';
    }
    if (offNames && offNames.length) {
      h += '<div class="rsec">휘하 장수 ' + nOff + '명</div>';
      h += '<div class="rnames">' + offNames.map(function (n) { return esc(n); }).join(' · ') + '</div>';
      h += '<div class="rsep">◆ ◆ ◆</div>';
    }
    h += '<div class="rsec">제작</div>';
    h += '<div class="rcred">' +
      '<div>기획 · 총괄 — 괴단</div>' +
      '<div>개발 · 아트 · 사운드 — 괴단</div>' +
      '<div>기반 — 정통 턴제 전략 시뮬레이션</div>' +
      '<div>46성 · 600명</div></div>';
    h += '<div class="rsep">◆ ◆ ◆</div>';
    h += '<div class="rfin">천하통일을 축하합니다</div>';
    h += '<div class="rfin big">終</div>';
    return h;
  }
  /* 스태프롤 조작 — [스태프롤 보기] [일시정지] [다시 재생] · UI.endingRoll로 상태를 읽는다 */
  var endingRollApi = {
    active: null,
    state: function () {
      var a = endingRollApi.active;
      return a ? { started: a.state.started, paused: a.state.paused, done: a.state.done } : null;
    },
    play: function () { if (endingRollApi.active) endingRollApi.active.play(); },
    pause: function () { if (endingRollApi.active) endingRollApi.active.pause(); },
    resume: function () { if (endingRollApi.active) endingRollApi.active.resume(); },
    replay: function () { if (endingRollApi.active) endingRollApi.active.replay(); }
  };
  function cssVar(el, k, v) {
    if (!el || !el.style) return;
    if (typeof el.style.setProperty === 'function') el.style.setProperty(k, v);
    else el.style[k] = v;
  }
  function wireEndingRoll() {
    var view = $('end-roll-view'), track = $('end-roll-track');
    if (!view || !track) { endingRollApi.active = null; return; }
    var playBtn = $('end-roll-play'), pauseBtn = $('end-roll-pause'), replayBtn = $('end-roll-replay');
    var state = { started: false, paused: false, done: false };
    function measure() {
      var vh = view.clientHeight || 240;
      var th = track.scrollHeight || track.offsetHeight || 800;
      cssVar(track, '--rollh', vh + 'px');
      cssVar(track, '--rollend', (-th) + 'px');
      var dur = Math.max(14, Math.round(th / 30));
      cssVar(track, '--rolldur', dur + 's');
    }
    function reset() {
      track.classList.remove('run', 'paused');
      void track.offsetWidth;
      state.started = false; state.paused = false; state.done = false;
      view.classList.remove('playing', 'paused', 'done');
    }
    function start() {
      measure();
      reset();
      state.started = true;
      track.classList.add('run');
      view.classList.add('playing');
    }
    function pauseIt() {
      if (!state.started || state.done || state.paused) return;
      state.paused = true;
      track.classList.add('paused');
      view.classList.remove('playing');
      view.classList.add('paused');
    }
    function resumeIt() {
      if (!state.started || state.done || !state.paused) return;
      state.paused = false;
      track.classList.remove('paused');
      view.classList.add('playing');
      view.classList.remove('paused');
    }
    function playIt() {
      if (!state.started || state.done) {
        start();
        try { if (typeof view.scrollIntoView === 'function') view.scrollIntoView({ block: 'nearest' }); } catch (e) { /* 무시 */ }
      } else if (state.paused) resumeIt();
    }
    function replayIt() { start(); }
    if (playBtn) playBtn.onclick = function () { playIt(); };
    if (pauseBtn) pauseBtn.onclick = function () { pauseIt(); };
    if (replayBtn) replayBtn.onclick = function () { replayIt(); };
    if (typeof track.addEventListener === 'function') {
      track.addEventListener('animationend', function () {
        state.done = true;
        view.classList.remove('playing');
        view.classList.add('done');
      });
    }
    endingRollApi.active = { view: view, track: track, state: state, start: start, pause: pauseIt, resume: resumeIt, replay: replayIt, play: playIt, measure: measure };
  }

  function showEnding() {
    var f = st.factions[st.playerFaction] || {};
    var sc = SG3.scenario(st.scenario) || {};
    var months = endMonths();
    var gens = endGenerals(5);
    var cities = SG3Engine.citiesOf(st, st.playerFaction).length;
    var nOff = 0;
    var offNames = [];
    Object.keys(st.officers).forEach(function (n) {
      var o = st.officers[n];
      if (o && o.status === 'active' && o.faction === st.playerFaction) { nOff++; offNames.push(n); }
    });
    offNames.sort(function (a, c) {
      var A = SG3.OFF[a] || {}, C = SG3.OFF[c] || {};
      return ((C.force || 0) + (C.intel || 0) + (C.pol || 0)) - ((A.force || 0) + (A.intel || 0) + (A.pol || 0));
    });
    var pr = (st.stats && st.stats.captured) || 0;
    var battles = (st.stats && st.stats.battles) || 0;
    var wins = (st.stats && st.stats.wins) || 0;
    var chron = chronItems(st.playerFaction);
    var joint = endingJointNames();
    bgmTheme('victory');
    sfx('win');
    var h = '<div class="artbar">' + SG3Portrait.art('win') + '</div>';
    h += '<div class="endwrap">';
    h += '<div class="endcn">天下統一</div>';
    h += '<div class="endsub">' + esc(f.name || '') + ' · ' + esc(f.ruler || '') +
      ' — ' + esc(sc.title || '') + '에서 시작해 ' + st.year + '년 ' + st.month + '월</div>';
    h += '<div class="endroll">' +
      '<b>' + esc(f.ruler || '') + '</b>이(가) 세운 깃발 아래 <b>' + nOff + '명</b>의 장수가 모였고,<br>' +
      '성 <b>' + cities + '곳</b>과 <b>' + months + '개월</b>의 사투 끝에 천하는 하나가 되었다.<br>' +
      '출진 ' + months + '개월 · 전투 ' + battles + '회 · 승리 ' + wins + '회 · 포로 ' + pr + '명' +
      '</div>';
    if (gens.length) {
      h += '<div class="endgen">' + gens.map(function (n) {
        var b = SG3.OFF[n] || {};
        return '<div class="eg">' + por(n, 'md') + '<div class="en">' + esc(n) + '</div>' +
          '<div class="ek">무' + (b.force || 0) + ' 지' + (b.intel || 0) + '</div></div>';
      }).join('') + '</div>';
    }
    h += '<div class="endstat">' +
      stat('성', cities) + stat('장수', nOff) + stat('소요', months + '개월') + stat('전투', battles + '회') +
      '</div>';
    h += '<div class="endpoem">' +
      '피로 물든 들판에 다시 벼가 자라고, 꺼졌던 등불이 마을마다 하나씩 켜진다.<br>' +
      '성문을 닫지 않아도 되는 세상 — ' + months + '개월에 걸친 전쟁이 여기서 끝났다.<br>' +
      '이 천하는 한 사람의 것이 아니라, 함께 싸운 이들의 것이다.' +
      '<i>「天下大勢 分久必合」 — 나뉜 지 오래면 반드시 하나가 된다.</i>' +
      '</div></div>';
    /* ① 세력 연대기 — 거병부터 천하통일까지의 타임라인 */
    h += '<div class="endchron" id="end-chron">' +
      '<div class="endsec"><span>📜 세력 연대기</span><span class="endsecsub">거병에서 천하통일까지 · ' + chron.length + '장</span></div>' +
      (joint.length ? '<div class="endjoint">🤝 공동 천하통일 — ' + esc(joint.join(' · ')) + '</div>' : '') +
      chronListHtml(chron) + '</div>';
    /* ② 올라가는 스태프롤 — 자동 스크롤 크레딧 */
    h += '<div class="endcred" id="end-cred">' +
      '<div class="endsec"><span>🎬 스태프롤</span><span class="endsecsub">아래에서 위로 흐르는 고전 크레딧</span></div>' +
      '<div class="rollview" id="end-roll-view"><div class="rolltrack" id="end-roll-track">' +
      endingRollInner(f, sc, gens, chron, offNames, nOff, months) +
      '</div></div>' +
      '<div class="rollctl">' +
      '<button class="btn mini primary" id="end-roll-play">▶ 스태프롤 보기</button>' +
      '<button class="btn mini" id="end-roll-pause">⏸ 일시정지</button>' +
      '<button class="btn mini" id="end-roll-replay">↻ 다시 재생</button>' +
      '</div></div>';
    openModal('천하통일 — 엔딩', h, [
      { label: '명예의 전당', onClick: function () { setTimeout(function () { openGlory(); }, 0); } },
      { label: '확인', cls: 'primary' }
    ], true);
    wireEndingRoll();
  }

  function showNotices() {
    if (!st.notices || !st.notices.length) return;
    var list = st.notices.slice();
    st.notices = [];
    list.slice(0, 4).forEach(function (n, i) {
      setTimeout(function () { toast(n); }, i * 350);
    });
    if (list.length > 4) setTimeout(function () { toast('… 외 ' + (list.length - 4) + '건'); }, 1500);
  }

  function renderAll() {
    if (!st) return;
    renderTop();
    renderMap();
    renderPanel();
    updateNextCity();          /* 성을 얻거나 잃으면 [다음 성] 버튼도 함께 갱신 */
    syncSeason();              /* 달이 바뀌으면 지도 BGM 도 그 계절 선율로 */
    if (st.mp && st.mp.on && window.SG3MP) SG3MP.updateBar();
  }
  /* 달 → 계절 (3~5 봄 · 6~8 여름 · 9~11 가을 · 12~2 겨울) */
  function syncSeason() {
    if (!st) return;
    try { SG3BGM.setSeason(st.month); } catch (e) { /* 무시 */ }
  }

  function saveGame(silent) {
    if (!st) return;
    /* 77차 — 같이하기(멀티플레이): 로컬 슬롯 대신 방 동기화(mp.js) — 방장은 방 저장+전체 동기화, 게스트는 차이를 방장에게 */
    if (st.mp && st.mp.on && window.SG3MP) { if (SG3MP.onSaveGame) SG3MP.onSaveGame(); return; }
    /* 99차 — 패스 앤 플레이: 싱글 자동저장(·수동 슬롯)을 건드리지 않고 전용 칸에만 저장한다 */
    if (isHotseat()) {
      var okH = SG3Engine.hotseatSave(st);
      if (!silent && okH) toast('🔥 패스 앤 플레이 자동 저장했다.');
      if (!okH && !silent) toast('저장 실패');
      return;
    }
    /* 84차 — ⑧ 자동저장은 오직 [🔄 자동저장] 전용 칸에만 — 수동 슬롯 1~5는 건드리지 않는다 */
    var ok = SG3Engine.autosave(st);
    saveResume();
    if (!silent && ok) toast('자동 저장했다.');
    if (!ok && !silent) toast('저장 실패');
  }

  /* ---------- 메뉴 ---------- */
  function wire(id, fn) { var el = $(id); if (el) el.onclick = fn; return el; }
  $('btnmenu').onclick = showMenu;
  $('btn-save').onclick = function () { showSlotPicker('save'); };
  if ($('tb-title')) $('tb-title').onclick = function () { if (st) showFactionInfo(); };
  if ($('tb-emp')) $('tb-emp').onclick = function () { if (st) showFactionInfo(); };
  $('btn-helps').onclick = showHelp;
  $('p-close').onclick = function () { $('panel').classList.add('hidden'); };
  /* 86차 — 상단 고정 📋 위임 배지 → 위임 창 (우리 성이면 그 성, 다른 성을 보고 있으면 우리 성 기준) */
  var pdBtn = $('p-deleg');
  if (pdBtn) pdBtn.onclick = function (ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (st) showDelegationFromAnywhere();
  };
  /* [종료] — 상단바·빠른바·전투 상단 모두 같은 곳으로 */
  wire('exit-btn', askExit);
  wire('qb-exit', askExit);
  wire('bt-exit', askExit);

  /* ============================================================
     89차 N1 — 브라우저·안드로이드 뒤로가기 보호
     · 게임 중(시작 화면이 아닐 때) 뒤로가기를 누르면
       ① 열린 창(모달 · 컷신)이 있으면 가장 위 창만 닫고 게임을 유지한다.
       ② 열린 창이 없으면 "게임을 종료할까요?" 확인 창을 띄운다.
     · history.pushState 센티널 하나만 깔고(history.state.sg3back) 중복 적재하지 않는다.
       popstate 가 오면 처리 뒤 다시 센티널을 채워 다음 뒤로가기도 잡는다.
     ============================================================ */
  var backGuardOn = false;
  function inGameScreen() {
    var s = $('start');
    return !!(st && s && s.classList && s.classList.contains('hidden'));
  }
  function pushBackSentinel() {
    try {
      if (typeof history === 'undefined' || !history.pushState) return false;
      if (history.state && history.state.sg3back) return true;      // 이미 센티널 위 — 중복 적재 금지
      history.pushState({ sg3back: 1 }, '');
      return true;
    } catch (e) { return false; }
  }
  function armBackGuard() {
    if (backGuardOn) { pushBackSentinel(); return; }
    backGuardOn = true;
    pushBackSentinel();
    try {
      if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('popstate', onBackPop);
    } catch (e) { /* 무시 */ }
  }
  function disarmBackGuard() {
    if (!backGuardOn) return;
    backGuardOn = false;
    try {
      if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('popstate', onBackPop);
    } catch (e) { /* 무시 */ }
  }
  function showBackExitConfirm() {
    var h = '<div class="sub" style="line-height:1.7">진행 중인 판이 있습니다. 지금까지의 진행은 자동 저장되고, 처음 화면(타이틀·시나리오 선택)으로 돌아갑니다.<br><b>게임을 종료할까요?</b></div>';
    openModal('게임 종료', h, [
      { label: '계속 하기', cls: 'primary' },
      { label: '처음 화면으로', cls: 'danger', close: false, onClick: function () { closeModal(); disarmBackGuard(); exitToStart(); } }
    ], true);
  }
  function onBackPop() {
    if (!backGuardOn) return;
    if (!inGameScreen()) { disarmBackGuard(); return; }
    /* ① 열린 창이 있으면 가장 위 창만 닫는다 */
    if (cutinActive()) {
      finishCutin(false);
      pushBackSentinel();
      return;
    }
    if (isModalOpen()) {
      if (isModalLocked()) {
        toast('이 창은 닫을 수 없습니다 — 화면의 버튼을 눌러 주세요.');
        pushBackSentinel();
        return;
      }
      dismissModal();
      pushBackSentinel();
      return;
    }
    /* ② 열린 창이 없으면 종료 확인 창 */
    showBackExitConfirm();
    pushBackSentinel();
  }

  /* 저장하고 첫 화면으로 — 이때만 samgukji3_resume 를 지운다 */
  function exitToStart() {
    disarmBackGuard();
    hideHotseatCurtain(false);
    if (window.SG3MP && st && st.mp && st.mp.on) { try { SG3MP.leave(); } catch (e) { /* 무시 */ } }
    if (st) saveGame(true);
    dropResume();
    autoStop(true);                    /* 56차 — 자동전투 타이머 정리 */
    hideStrikeCard();
    if (battle) { $('battle').classList.add('hidden'); battle = null; bsel = null; }
    if (document.documentElement && document.documentElement.classList) document.documentElement.classList.remove('inbattle');
    animating = false;
    if (aiWarState || aiWarResState) aiWarStop(true);
    terrFxReset();
    st = null;
    startScreen = 'menu';
    $('start').classList.remove('hidden');
    $('topbar').classList.add('hidden');
    $('panel').classList.add('hidden');
    $('footbar').classList.add('hidden');
    if (isModalOpen()) closeModal();
    bgmTheme('title');
    renderStart();
    toast('자동 저장하고 첫 화면으로 나왔다.');
  }
  /* 65차 — 멸망(패배) 모달의 [새 게임] — 판을 접고 시나리오 선택(새로하기 1단계)으로 돌아간다.
     이탈 복구 기록(samgukji3_resume)도 지워, 시작하지 않고 닫아도 옛 판이 자동 복구되지 않게 한다. */
  function freshNewGame() {
    disarmBackGuard();
    hideHotseatCurtain(false);
    dropResume();
    autoStop(true);
    hideStrikeCard();
    if (battle) { $('battle').classList.add('hidden'); battle = null; bsel = null; }
    if (document.documentElement && document.documentElement.classList) document.documentElement.classList.remove('inbattle');
    animating = false;
    st = null;
    startScreen = 'newgame';
    newGameStep = 1;
    $('start').classList.remove('hidden');
    $('topbar').classList.add('hidden');
    $('panel').classList.add('hidden');
    $('footbar').classList.add('hidden');
    bgmTheme('title');
    renderStart();
  }
  function askExit() {
    if (!st) { exitToStart(); return; }
    if (battle && !battle.over) {
      openModal('종료', '<div class="sub"><b>🏠 처음 화면으로</b> — 전투 중입니다. 지금까지의 진행을 자동 저장하고 타이틀·시나리오 선택 화면으로 나갈까요?<br>나가면 이 전투는 이어서 할 수 없고, 출진 전 상태로 돌아갑니다.</div>', [
        { label: '계속 싸운다' },
        { label: '🏠 처음 화면으로 저장하고 종료', cls: 'danger', onClick: function () { exitToStart(); } }
      ], true);
      return;
    }
    exitToStart();
  }

  function showMenu() {
    var h = '';
    /* 84차 — ⑨ 처음 화면으로: 메뉴 맨 위에 한눈에 보이게 */
    h += '<button class="row" style="width:100%;text-align:left" data-m="home" id="menu-home"><div class="grow"><div class="nm" style="color:#f0d48a">🏠 처음 화면으로 (다른 시나리오)</div><div class="sub">자동 저장하고 타이틀·시나리오 선택 화면으로 나간다</div></div></button>';
    /* 86차 — 📋 전체 성 위임 바로가기: 어느 화면에 있든 메뉴에서 한 번에 우리 성 전체 위임 현황으로 */
    var dgList = st ? SG3Engine.delegationsOf(st) : [];
    var dgCnt = dgList.filter(function (x) { return x.mode !== 'direct'; }).length;
    h += '<button class="row" style="width:100%;text-align:left" data-m="delegation" id="menu-deleg"><div class="grow"><div class="nm" style="color:#cfe6c9">📋 전체 성 위임</div><div class="sub">' +
      (dgList.length ? '우리 성 ' + dgList.length + '곳 중 위임 ' + dgCnt + '곳 — 직할·내정·군사·보조를 한 화면에서 바꾼다' : '우리 성 전체 위임 현황') +
      '</div></div></button>';
    h += '<button class="row" style="width:100%;text-align:left" data-m="save"><div class="grow"><div class="nm">저장하기</div><div class="sub">수동 슬롯 1~5 중 골라 저장 — 매달 자동 저장은 🔄 자동저장 칸에 따로</div></div></button>';
    h += '<button class="row" style="width:100%;text-align:left" data-m="load"><div class="grow"><div class="nm">불러오기</div><div class="sub">🔄 자동저장 · 수동 슬롯 1~5 중에서 고른다</div></div></button>';
    h += '<button class="row" style="width:100%;text-align:left" data-m="officers"><div class="grow"><div class="nm">아군 장수 목록</div></div></button>';
    h += '<button class="row" style="width:100%;text-align:left" data-m="faction"><div class="grow"><div class="nm">세력 정보 — 작위 · 헌제 · 관직</div><div class="sub">' + esc(SG3Engine.factionTitle(st, st.playerFaction).n) + (SG3Engine.emperorInfo(st).isPlayer ? ' · 👑 헌제 옹립' : '') + '</div></div></button>';
    h += '<button class="row" style="width:100%;text-align:left" data-m="log"><div class="grow"><div class="nm">기록</div><div class="sub">최근 사건</div></div></button>';
    h += '<button class="row" style="width:100%;text-align:left" data-m="hist"><div class="grow"><div class="nm">역사 이벤트</div><div class="sub">' + esc((SG3Engine.HISTORY_EVENTS || []).map(function (e) { return e.name; }).join(' · ')) + ' — 겪은 이야기 다시 보기</div></div></button>';
    /* 83차 H2 — 설정: 이번 달 행동이 남았을 때 「다음 달로」 확인 창 켜기/끄기 */
    h += '<button class="row" style="width:100%;text-align:left" data-m="turnconfirm"><div class="grow"><div class="nm">다음 달 확인 창 — ' + (turnConfirmOn ? '켜짐' : '꺼짐') + '</div><div class="sub">행동 가능한 장수가 남으면 “이번 달 행동 N개가 남아 있습니다. 다음 달로 넘어갈까요?” 창을 띄운다</div></div></button>';
    /* 95차 — 설정: 다른 나라끼리 싸운 전투를 지도 위에 차례로 보여 줄지 */
    h += '<button class="row" style="width:100%;text-align:left" data-m="aiwaranim" id="menu-aiwar"><div class="grow"><div class="nm">⚔️ 타국 전쟁 연출 — ' + (aiWarOn ? '켜짐' : '끔') + '</div><div class="sub">다른 나라끼리 전쟁이 나면 지도 위에 진군 화살표·교전 불꽃과 승패 배너를 차례로 보여 준다 (기병 돌격 약 1.3초 · 버튼으로 계속, 닫기 가능)</div></div></button>';
    /* 84차 — 설정: 장수 수명(자연사) 켜기/끄기 + 군사의 조언 다시 보기 */
    h += '<button class="row" style="width:100%;text-align:left" data-m="lifespan"><div class="grow"><div class="nm">장수 수명(자연사) — ' + (st && st.lifespan === false ? '꺼짐' : '켜짐') + '</div><div class="sub">장수도 나이를 먹어 60~80세 전후로 병사한다 (군주는 후계자가 승계 · 설정에서 끌 수 있다)</div></div></button>';
    h += '<button class="row" style="width:100%;text-align:left" data-m="advguide"><div class="grow"><div class="nm">🧭 군사의 조언 다시 보기</div><div class="sub">첫 플레이 안내를 처음부터 다시 보여 준다</div></div></button>';
    /* 92차 — 설정: 명령 실행 전 군사·참모 조언 확인 (주요 / 전체 / 끔) */
    h += '<button class="row" style="width:100%;text-align:left" data-m="advconfirm" id="menu-advconfirm"><div class="grow"><div class="nm">🧭 조언 확인 — ' + ADVC_LABEL[advConfMode()] + '</div><div class="sub">' + ADVC_DESC[advConfMode()] + ' (누르면 주요 → 전체 → 끔)</div></div></button>';
    h += '<button class="row" style="width:100%;text-align:left" data-m="help"><div class="grow"><div class="nm">도움말 · 규칙</div></div></button>';
    h += '<button class="row" style="width:100%;text-align:left" data-m="new"><div class="grow"><div class="nm" style="color:#e0a090">처음부터 (새 게임)</div></div></button>';
    openModal('메뉴', h, [{ label: '닫기' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-m]'), function (b) {
      b.onclick = function () {
        var m = b.getAttribute('data-m');
        closeModal();
        if (m === 'delegation') { showDelegationFromAnywhere(); return; }
        if (m === 'save') showSlotPicker('save');
        if (m === 'load') showSlotPicker('load');
        if (m === 'officers') showOfficerList();
        if (m === 'faction') showFactionInfo();
        if (m === 'log') showLog();
        if (m === 'hist') openHistoryList();
        if (m === 'turnconfirm') { setTurnConfirm(!turnConfirmOn); toast('다음 달 확인 창 — ' + (turnConfirmOn ? '켜짐' : '꺼짐')); showMenu(); return; }
        if (m === 'aiwaranim') { setAiWar(!aiWarOn); toast('타국 전쟁 연출 — ' + (aiWarOn ? '켜짐' : '끔')); showMenu(); return; }
        if (m === 'lifespan') {
          var nowOn = SG3Engine.setLifespan(st, !(st && st.lifespan !== false));
          toast('장수 수명(자연사) — ' + (nowOn ? '켜짐' : '꺼짐') + (nowOn ? '' : ' (이제 장수는 수명으로 죽지 않는다)'));
          showMenu(); return;
        }
        if (m === 'advguide') { advisorGuideReset(); toast('군사의 조언을 처음부터 다시 보여 준다.'); return; }
        if (m === 'advconfirm') { var advNm = advConfCycle(); toast('조언 확인 — ' + ADVC_LABEL[advNm] + ': ' + ADVC_DESC[advNm]); showMenu(); return; }
        if (m === 'help') showHelp();
        if (m === 'home' || m === 'exit') { askExit(); }
        if (m === 'new') {
          openModal('새 게임', '<div class="sub">저장된 진행을 두고 처음부터 시작합니까?</div>', [
            { label: '취소' },
            { label: '새 게임', cls: 'danger', onClick: function () { disarmBackGuard(); dropResume(); st = null; startScreen = 'menu'; $('start').classList.remove('hidden'); renderStart(); } }
          ], true);
        }
      };
    });
  }

  function showLog() {
    var h = (st.log || []).slice(-80).reverse().map(function (l) {
      return '<div class="row"><div class="grow"><div class="sub" style="font-family:var(--f-num);font-size:10px">' + l.y + '/' + l.m + '</div><div class="nm" style="font-size:12.5px">' + esc(l.t) + '</div></div></div>';
    }).join('');
    openModal('기록', h || '<div class="empty">기록 없음</div>', [{ label: '닫기' }]);
  }

  /* ============================================================
     68차 — ② 세력 정보 · 관직 / ⑤ 설전 3합 / 승격·옹립 알림
     ============================================================ */
  function showFactionInfo() {
    if (!st) return;
    var fid = st.playerFaction, f = st.factions[fid];
    var ttl = SG3Engine.factionTitle(st, fid);
    var nt = SG3Engine.nextTitleInfo(st, fid);
    var bf = SG3Engine.factionBuff(st, fid);
    var emp = SG3Engine.emperorInfo(st);
    var strName = SG3Engine.strategistNameOf(st, fid);
    var genNames = SG3Engine.generalsOf(st, fid);
    var h = '<div class="factionbox"><div class="big">' + esc(f.name) + '군 · 「' + esc(ttl.n) + '」(' + esc(ttl.han) + ')</div>' +
      '<div>군주 <b>' + esc(f.ruler) + '</b> · 군사(軍師) ' + (strName ? '<b>' + esc(strName) + '</b>' : '공석') +
      ' · 보유 성 <b>' + nt.cities + '</b> · 세력 규모(병력+방어) <b>' + fmt(nt.power) + '</b></div>' +
      '<div class="sub">' + esc(ttl.desc) + '</div>' +
      '<div class="pr" id="fi-diff">난이도 <b>' + esc(SG3Engine.difficultyLabel(st)) + '</b>' +
        (rulerDiffInfo(SG3Engine.difficultyOf(st)) ? ' — ' + esc(rulerDiffInfo(SG3Engine.difficultyOf(st)).desc) : '') + '</div></div>';
    /* 72차 — 세력의 군사 · 장군 (인사 → 임명에서 앉힌다) */
    h += '<div class="factionbox"><b>🎖 군사 · 장군</b>' +
      '<div class="pr">군사(軍師) — ' + (strName
        ? esc(strName) + ' (지력 ' + SG3Engine.effStat(st, strName, 'intel') + ' · 정치 ' + SG3Engine.effStat(st, strName, 'pol') + ' · 병력 상한 ' + fmt(SG3Engine.officerCap(st, strName)) + ')'
        : '공석 — 인사 → 임명 → [군사 임명] (지력 ' + SG3Engine.STRATEGIST_INTEL + '↑ & 정치 ' + SG3Engine.STRATEGIST_POL + '↑)') + '</div>' +
      '<div class="pr">장군(將軍) ' + genNames.length + '명 — ' + (genNames.length ? esc(genNames.join(' · ')) : '없음 (무력 ' + SG3Engine.GENERAL_FORCE_MIN + '↑ 또는 무력+지력 ' + SG3Engine.GENERAL_SUM_MIN + '↑)') + '</div>' +
      '<div class="sub">직위별 병력 상한 — 일반 ' + fmt(SG3Engine.POST_CAP.none) + ' · 참모 ' + fmt(SG3Engine.POST_CAP.advisor) + ' · 장군 ' + fmt(SG3Engine.POST_CAP.general) +
      ' · 태수 ' + fmt(SG3Engine.POST_CAP.gov) + ' · 군사 ' + fmt(SG3Engine.POST_CAP.strategist) + ' · 군주 ' + fmt(SG3Engine.POST_CAP.ruler) + ' (조정 관직 증원은 더해진다)</div></div>';
    if (nt.next) {
      var okC = nt.cities >= nt.next.cities, okP = nt.power >= nt.next.power;
      var canNow = okC && okP;
      h += '<div class="factionbox"><b>다음 작위 — ' + esc(nt.next.n) + ' (' + esc(nt.next.han) + ')</b>' +
        '<div class="pr' + (okC ? '' : ' ng') + '">성 ' + nt.cities + ' / ' + nt.next.cities + (okC ? ' ✓' : '') +
        ' · 전력 ' + fmt(nt.power) + ' / ' + fmt(nt.next.power) + (okP ? ' ✓' : '') + '</div>' +
        '<div class="sub">' + esc(nt.next.desc) + (canNow ? ' — <b>조건 충족! 다음 달(또는 성 점령)에 승격한다.</b>' : '') + '</div></div>';
    } else {
      h += '<div class="factionbox"><b>이미 천하의 「황제」다.</b></div>';
    }
    h += '<div class="factionbox"><b>지금 세력 버프</b>' +
      '<div class="pr">등용 +' + bf.hire + '% · 세입 +' + Math.round(bf.tax * 100) + '% · 민충 +' + bf.order + '/월' +
      (bf.morale ? ' · 전투 사기 +' + bf.morale : '') + '</div></div>';
    if (emp.city) {
      h += '<div class="factionbox"><b>👑 헌제 (' + esc(emp.city) + ')</b>' +
        (emp.isPlayer
          ? '<div>지금 <b>우리가 헌제를 옹립</b>하고 있다. <span class="pr">등용 +' + emp.bonus.hire + '% · 세입 +' + Math.round(emp.bonus.tax * 100) + '% · 민충 +' + emp.bonus.order + '/월 · 호감도 +' + emp.bonus.diplo + '/월</span></div>'
          : (emp.factionName
            ? '<div><b>' + esc(emp.factionName) + '군</b>이 헌제를 옹립하고 있다. <b>' + esc(emp.city) + '</b>을(를) 점령하면 천자를 모실 수 있다.</div>'
            : '<div>아직 아무도 옹립하지 않았다 — <b>' + esc(emp.city) + '</b>을(를) 점령하라.</div>')) + '</div>';
    } else {
      h += '<div class="factionbox"><b>👑 헌제</b><div>이 시대에는 이미 한(漢)이 기울어 천자가 없다.</div></div>';
    }
    h += '<div class="secline2">관직 — 작위로 해금</div>';
    (SG3.OFFICES || []).forEach(function (o) {
      var unlocked = o.title <= SG3Engine.titleIdxOf(st, fid);
      var holder = SG3Engine.officeHolder(st, o.k);
      if (!unlocked) return;
      h += '<div class="offcard"><div class="hd"><span class="nm">' + esc(o.n) + '</span><span class="han">' + esc(o.han) + '</span>' +
        '<span class="hold' + (holder ? '' : ' none') + '">' + (holder ? esc(holder) : '공석') + '</span></div>' +
        '<div class="sub">' + esc(o.desc) + '</div></div>';
    });
    openModal('세력 정보 — ' + f.name + '군', h, [
      { label: '🎖 관직', close: false, onClick: function () { closeModal(); showOffice(); } },
      { label: '닫기' }
    ]);
  }

  function showOffice(preset) {
    if (!st) return;
    var fid = st.playerFaction;
    var rank = SG3Engine.titleIdxOf(st, fid);
    var ttl = SG3.FACTION_TITLES[rank];
    var ocity = (st.cities[selCity] && st.cities[selCity].owner === st.playerFaction) ? selCity : (((SG3Engine.citiesOf(st, fid)[0] || {}).name) || selCity);
    function applyOffice(params) {
      /* 92차 — 실행 전 조언 확인 (수여·해임 뒤 관직 화면을 다시 연다) */
      var offName2 = '';
      try { var od = SG3Engine.officeDef(params.office); offName2 = od ? od.n : ''; } catch (e) { offName2 = ''; }
      advConfirm('office', { city: params.city, target: params.target, office: params.office, officeName: offName2, title: (params.remove ? '관직 해임 — ' : '관직 수여 — ') + params.target }, function () {
        var r = SG3Engine.perform(st, 'office', params);
        toast(r.msg, r.ok ? null : 'warn');
        if (r.ok) { renderAll(); saveGame(true); }
        if (preset && params.target) showOffice(params.target); else showOffice();
      });
      return null;
    }
    if (preset) {
      var po = SG3Engine.officerObj(st, preset);
      var h = '<div class="factionbox"><div class="big">🎖 관직 수여 — ' + esc(preset) + '</div>' +
        '<div class="sub">작위 「' + esc(ttl.n) + '」로 해금된 관직을 맡긴다. 무료 · 행동 소모 없음.</div></div>';
      h += '<div class="row" style="align-items:center">' + por(preset, 'md') + '<div class="grow"><div class="nm">' + esc(preset) +
        ' <span class="tag">' + (po && po.office ? esc(po.office) : '관직 없음') + '</span></div><div class="sub">최대 병력 상한 ' + fmt(SG3Engine.officerCap(st, preset)) +
        ' · 맡은 병력 ' + fmt(SG3Engine.troopsOf(st, preset)) + '</div></div></div>';
      (SG3.OFFICES || []).forEach(function (o) {
        var unlocked = o.title <= rank;
        var holder = SG3Engine.officeHolder(st, o.k);
        var mine = holder === preset;
        var holdTxt = mine ? '지금 이 장수' : (holder ? esc(holder) + ' 맡음' : (unlocked ? '공석' : '🔒 ' + SG3.FACTION_TITLES[o.title].n + ' 필요'));
        h += '<button class="offcard' + (unlocked ? '' : ' lock') + '" data-ofc="' + o.k + '" data-lock="' + (unlocked ? '0' : '1') + '" style="width:100%;text-align:left;display:block' +
          (mine ? ';border-color:#f0d48a;background:rgba(201,162,75,.14)' : '') + '">' +
          '<div class="hd"><span class="nm">' + esc(o.n) + '</span><span class="han">' + esc(o.han) + '</span>' +
          '<span class="hold' + (holder ? '' : ' none') + '">' + holdTxt + '</span></div>' +
          '<div class="sub">' + esc(o.desc) + '</div></button>';
      });
      openModal('🎖 관직 수여 — ' + preset, h, [
        { label: '뒤로', close: false, onClick: function () { closeModal(); showOfficer(preset); } },
        { label: '닫기' }
      ]);
      Array.prototype.forEach.call($('m-body').querySelectorAll('[data-ofc]'), function (b) {
        b.onclick = function () {
          if (b.getAttribute('data-lock') === '1') { toast('작위가 낮아 아직 수여할 수 없다.', 'warn'); return; }
          var r = applyOffice({ city: ocity, target: preset, office: b.getAttribute('data-ofc') });
          if (r && r.ok) showOffice(preset);
        };
      });
      return;
    }
    var h2 = '<div class="factionbox"><div class="big">🎖 조정 관직 — 「' + esc(ttl.n) + '」(' + esc(ttl.han) + ')</div>' +
      '<div class="sub">관직은 세력 작위로 해금된다. 수여받은 장수는 <b>직위 상한에 더해</b> 병력 상한(일반 직위 ' + fmt(SG3Engine.OFFICER_CAP_BASE) + ')이 오르고 <b>충성</b>이 오른다. 무료 · 행동 소모 없음 · 한 관직에 한 명.' +
      '<br>※ 인사 → 임명의 직위 「군사(軍師)」(나라 1명 · 상한 ' + fmt(SG3Engine.POST_CAP.strategist) + ')와 이름이 같으나 <b>별개</b>다 — 조정 관직 「군사」는 병력 +2,500을 직위 상한에 더한다.</div></div>';
    (SG3.OFFICES || []).forEach(function (o) {
      var unlocked = o.title <= rank;
      var holder = SG3Engine.officeHolder(st, o.k);
      var hh = '<div class="offcard' + (unlocked ? '' : ' lock') + '"><div class="hd"><span class="nm">' + esc(o.n) + '</span><span class="han">' + esc(o.han) + '</span>' +
        '<span class="hold' + (holder ? '' : ' none') + '">' + (holder ? esc(holder) : (unlocked ? '공석' : '🔒 ' + esc(SG3.FACTION_TITLES[o.title].n) + ' 필요')) + '</span></div>' +
        '<div class="sub">' + esc(o.desc) + '</div>';
      if (unlocked) {
        hh += '<div style="display:flex;gap:5px;margin-top:5px">' +
          '<button class="btn mini gold" data-ofc="' + o.k + '">' + (holder ? '교체 수여' : '수여') + '</button>' +
          (holder ? '<button class="btn mini" data-ofx="' + o.k + '">해임</button>' : '') + '</div>';
      }
      h2 += hh + '</div>';
    });
    h2 += '<div class="sub" style="font-size:10.5px;color:#9a917d;line-height:1.5;margin-bottom:6px">수여하면 직위 상한에 관직 증원이 더해진다 — 예: 일반 장수(' + fmt(SG3Engine.POST_CAP.none) + ') + 표기장군(+1,500) = ' + fmt(SG3Engine.POST_CAP.none + 1500) + '. 장군·군사 같은 직위 상한은 인사 → 임명에서 올린다.</div>';
    openModal('🎖 관직 — ' + ttl.n, h2, [{ label: '닫기' }]);
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-ofc]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-ofc');
        var off = SG3Engine.officeDef(k);
        pickOfficer('「' + off.n + '」에 오를 장수', function (o) { return o.faction === st.playerFaction && o.status === 'active'; }, function (name) {
          applyOffice({ city: ocity, target: name, office: k });
          showOffice();
        }, null, '수여하면 최대 병력 상한 +' + fmt(off.maxTroops) + ' · 충성 +' + off.loyalty);
      };
    });
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-ofx]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-ofx');
        var holder = SG3Engine.officeHolder(st, k);
        if (!holder) return;
        applyOffice({ city: ocity, target: holder, remove: true });
        showOffice();
      };
    });
  }

  /* ---------- ⑤ 설전 3합 모달 ---------- */
  var debate = null;

  function startDebate(opts) {
    if (!st || !opts) return;
    var foeName = opts.kind === 'hire' ? opts.target : (st.factions[opts.fid] ? st.factions[opts.fid].ruler : null);
    var ds = SG3Engine.debateStart(st, { kind: opts.kind, myName: opts.envoy, foeName: foeName });
    if (!ds) { toast('설전을 벌일 상대가 없다.', 'warn'); return; }
    debate = { ds: ds, opts: opts };
    renderDebate();
  }

  /* 72차 — 설전 결과를 한눈에 읽히는 말로: 설전 대승 / 설전 승리 / 설전 무승부 / 설전 패배 / 설전 대패 */
  function debateOutcome(result, grade) {
    if (result === 'win') return grade === '대승' ? '대승' : '승리';
    if (result === 'lose') return grade === '대패' ? '대패' : '패배';
    return '무승부';
  }
  function debateBonusText(kind, ds) {
    var b = SG3Engine.debateBonusFor(kind, ds);
    if (!b.result) return '';
    var ol = '설전 ' + debateOutcome(b.result, b.grade);
    if (kind === 'hire') {
      if (b.instant) return '등용 설득 성공률이 <b>100% — 즉시 성사</b>로 오른다 (' + ol + ')';
      return '등용 설득 성공률 <b>' + (b.chance >= 0 ? '+' : '') + b.chance + '%</b> (' + ol + ')';
    }
    if (kind === 'ally') {
      if (b.instant) return '동맹 성공률이 <b>100% — 즉시 성사</b>로 오른다 (' + ol + ')';
      return '동맹 성공률 <b>' + (b.chance >= 0 ? '+' : '') + b.chance + '%</b> (' + ol + ')';
    }
    if (kind === 'truce' || kind === 'surrender') {
      var kn = kind === 'truce' ? '정전' : '항복 권고';
      if (b.instant) return kn + ' 성공률이 <b>100% — 즉시 성사</b>로 오른다 (' + ol + ')';
      return kn + ' 성공률 <b>' + (b.chance >= 0 ? '+' : '') + b.chance + '%</b> (' + ol + ')';
    }
    return '선물 호감도 <b>+' + b.relation + '</b> 추가 (' + ol + ')';
  }

  function renderDebate() {
    if (!debate) return;
    var ds = debate.ds, o = debate.opts;
    var foeName = ds.foeName;
    var info = SG3Engine.DEBATE_CARD_INFO;
    var h = '<div class="dbhead">' +
      '<div class="dbside me">' + por(ds.myName, 'xs') + '<div><div class="nm">' + esc(ds.myName) + '</div><div class="sub">지력 ' + ds.myIntel + ' · 매력 ' + ds.myCharm + '</div></div></div>' +
      '<span class="dbvs">VS</span>' +
      '<div class="dbside foe">' + por(foeName, 'xs') + '<div><div class="nm">' + esc(foeName) + '</div><div class="sub">지력 ' + ds.foeIntel + ' · 매력 ' + ds.foeCharm + '</div></div></div></div>';
    h += '<div class="dbpips"><span>' + Math.min(ds.round + (ds.over ? 0 : 1), ds.maxRounds) + '합 / ' + ds.maxRounds + '합</span>';
    for (var i = 1; i <= ds.maxRounds; i++) h += '<i class="' + (i <= ds.round ? 'on' : '') + '"></i>';
    h += '<span>점수 ' + ds.myScore + ' : ' + ds.foeScore + '</span></div>';
    var rr = ds.roundResult;
    if (!rr) {
      h += '<div class="dbsay"><b>' + esc(foeName) + '</b>' + esc(ds.foeLine) + '</div>';
      h += '<div class="sub" style="font-size:10.5px;color:#9a917d;line-height:1.5;margin-bottom:6px">대의(大義) &gt; 위압(威壓) &gt; 이해(利害) &gt; 대의 — 세 논리로 3합을 겨룬다. 지력·매력 차이(현재 보정 ' + (ds.edge >= 0 ? '+' : '') + ds.edge + ')가 매 합 점수에 더해진다.</div>';
    } else {
      h += '<div class="dbsay"><b>' + esc(foeName) + '</b>' + esc(rr.foeLine) + '</div>';
      h += '<div class="dbsay mine"><b>' + esc(ds.myName) + '</b>' + esc(rr.myLine) + '</div>';
      var wLab = rr.w > 0 ? '승' : (rr.w < 0 ? '패' : '무');
      h += '<div class="dblog"><div class="ln"><b>제' + rr.round + '합</b> — ' + esc(ds.myName) + ' <b>' + esc(rr.myCardInfo.n) + '</b> vs ' +
        esc(foeName) + ' <b>' + esc(rr.foeCardInfo.n) + '</b> · ' + wLab + ' (' + (rr.delta >= 0 ? '+' : '') + rr.delta + ')</div>' +
        (ds.history.length > 1 ? '<div class="sub" style="font-size:10px;color:#8d8676">지난 합 — ' + ds.history.slice(0, -1).map(function (x) { return esc(x.myCardInfo.n) + ' vs ' + esc(x.foeCardInfo.n) + ' ' + (x.w > 0 ? '승' : (x.w < 0 ? '패' : '무')); }).join(' · ') + '</div>' : '') +
        '</div>';
    }
    if (!ds.over) {
      h += '<div class="dbcards">';
      ds.cards.forEach(function (k) {
        var c = info[k];
        h += '<button class="dbcard" data-dc="' + k + '"><span class="e">' + c.e + '</span><div class="grow"><b>' + esc(c.n) + '</b><span class="han">' + esc(c.han) + '</span><i>' + esc(c.desc) + '</i></div></button>';
      });
      h += '</div>';
      openModal('💬 설전 — 3합', h, [{ label: '포기', close: false, onClick: function () { closeModal(); debate = null; } }]);
    } else {
      var outTxt = debateOutcome(ds.result, ds.grade);
      var resLab = '설전 ' + outTxt;
      var gapTxt = ds.margin === 0 ? '동점' : Math.abs(ds.margin) + '점 차';
      h += '<div class="dbresult"><div class="g">' + esc(resLab) + '</div>' +
        '<div class="sub">점수 ' + ds.myScore + ' : ' + ds.foeScore + ' (' + gapTxt + ')</div>' +
        '<div class="bonus">' + debateBonusText(o.kind, ds) + '</div></div>';
      var actLabel = o.kind === 'hire' ? '등용 시도' : (o.kind === 'ally' ? '동맹 시도' : (o.kind === 'truce' ? '정전 청하기' : (o.kind === 'surrender' ? '항복 권고' : '선물 보내기')));
      openModal('💬 설전 결과 — ' + outTxt, h, [
        { label: actLabel, cls: 'primary', close: false, onClick: doDebateAction },
        { label: '닫기', close: false, onClick: function () { closeModal(); debate = null; } }
      ]);
    }
    Array.prototype.forEach.call($('m-body').querySelectorAll('[data-dc]'), function (b) {
      b.onclick = function () {
        var r = SG3Engine.debatePlay(debate.ds, b.getAttribute('data-dc'));
        if (r.ok) sfx(r.over ? (r.result === 'win' ? 'ok' : (r.result === 'lose' ? 'fail' : 'ok')) : (r.round.w > 0 ? 'ok' : 'duel'));
        renderDebate();
      };
    });
  }

  function doDebateAction() {
    if (!debate) return;
    var o = debate.opts, ds = debate.ds;
    var dparam = { result: ds.result, grade: ds.grade, margin: ds.margin };
    closeModal();
    debate = null;
    var baseCity = (st.cities[selCity] && st.cities[selCity].owner === st.playerFaction) ? selCity : (((SG3Engine.citiesOf(st, st.playerFaction)[0] || {}).name) || selCity);
    var dFname = o.fid && st.factions[o.fid] ? st.factions[o.fid].name : '상대';
    /* 92차 — 설전 성과를 안고, 실제 실행 전에 군사·참모 조언 확인 */
    if (o.kind === 'hire') {
      advConfirm('hire', { city: baseCity, officer: o.envoy, target: o.target, method: 'persuade', debate: dparam, title: '등용 — ' + o.target + ' (설전)' }, function () {
        var r = SG3Engine.perform(st, 'hire', { city: baseCity, officer: o.envoy, target: o.target, method: 'persuade', debate: dparam });
        toast(r.msg, r.ok ? null : 'warn');
        afterAction(r);
        if (r.ok) renderPanel();
      });
    } else if (o.kind === 'ally') {
      advConfirm('ally', { city: baseCity, officer: o.envoy, faction: o.fid, debate: dparam, title: '동맹 — ' + dFname + ' (설전)' }, function () {
        var r2 = SG3Engine.perform(st, 'ally', { city: baseCity, officer: o.envoy, faction: o.fid, debate: dparam });
        toast(r2.msg, r2.ok ? null : 'warn');
        afterAction(r2);
        if (r2.ok) dipTargetPick('ally');
      });
    } else if (o.kind === 'truce' || o.kind === 'surrender') {
      /* 84차 — 정전·항복 권고 설전 결과로 청하기 */
      advConfirm(o.kind, { city: baseCity, officer: o.envoy, faction: o.fid, debate: dparam, title: (o.kind === 'truce' ? '정전' : '항복 권고') + ' — ' + dFname + ' (설전)' }, function () {
        var r4 = SG3Engine.perform(st, o.kind, { city: baseCity, officer: o.envoy, faction: o.fid, debate: dparam });
        toast(r4.msg, r4.ok ? null : 'warn');
        afterAction(r4);
        if (r4.ok) { if (o.backK) dipTargetPick(o.backK); else dipTargetPick(o.kind); }
      });
    } else if (o.kind === 'gift') {
      var g = o.gift;
      advConfirm('gift', { city: baseCity, officer: o.envoy, faction: o.fid, kind: g.kind, amount: g.amount, label: g.label, debate: dparam, title: '선물 — ' + dFname + ' ' + g.label + ' (설전)' }, function () {
        var r3 = SG3Engine.perform(st, 'gift', { city: baseCity, officer: o.envoy, faction: o.fid, kind: g.kind, amount: g.amount, debate: dparam });
        toast(r3.msg, r3.ok ? null : 'warn');
        afterAction(r3);
        if (r3.ok) { if (o.backK) dipTargetPick(o.backK); else showDiplomacy(); }
        else sfx('fail');
      });
    }
  }

  /* 84차 — 장수 병사·승계 알림 창 (한 번에 하나씩 차례로) */
  var pendDeathAfter = null;
  function showPendingDeaths(after) {
    if (!st || !st.pendingDeaths || !st.pendingDeaths.length) return false;
    pendDeathAfter = typeof after === 'function' ? after : null;
    nextPendingDeath();
    return true;
  }
  function nextPendingDeath() {
    if (!st || !st.pendingDeaths || !st.pendingDeaths.length) {
      var cb = pendDeathAfter; pendDeathAfter = null;
      if (cb) cb();
      return;
    }
    var d = SG3Engine.popPendingDeath(st);
    if (!d) { nextPendingDeath(); return; }
    var h = '<div class="deathcard" style="text-align:center;padding:6px 4px">' +
      '<div class="porimg lg" style="margin:0 auto 8px;width:110px;height:110px;border:2px solid #8a8f9a;border-radius:10px;overflow:hidden;filter:grayscale(.35)">' + por(d.name, 'lg') + '</div>' +
      '<div style="font-family:var(--f-title);font-size:22px;color:#d8d0bc">' + esc(d.name) + '</div>' +
      '<div class="sub" style="margin-top:4px;font-size:11.5px;line-height:1.7">' +
        (d.factionName ? esc(d.factionName) + '군 · ' : '') + '향년 ' + esc(String(d.age == null ? '' : d.age)) + '세 — 병으로 세상을 떠났다.' +
      '</div>';
    if (d.collapsed) {
      h += '<div style="margin-top:8px;color:#e0a090;font-family:var(--f-title);font-size:13px;line-height:1.5">☠ ' + esc(d.collapsedName || d.factionName) +
        ' — 뒤를 이을 자가 없어 세력이 흩어졌다.</div>';
    } else if (d.heir) {
      h += '<div style="margin-top:8px;color:#f0d48a;font-family:var(--f-title);font-size:13px;line-height:1.5">⚑ 후계자 ' + esc(d.heir) +
        '이(가) 뒤를 이어 군주에 오르다' + (d.heirKin ? ' (혈연·인연)' : ' (공적·충성)') + '</div>';
    }
    h += '<div class="sub" style="margin-top:8px;font-size:10px;color:#8d8676">기록과 세력 연대기에 남았다.</div></div>';
    var more = st.pendingDeaths.length;
    openModal('☠ 장수 병사 — ' + d.name, h, [
      { label: more ? '다음 ▸' : '계속', cls: 'primary', close: false, onClick: function () { closeModal(); nextPendingDeath(); } }
    ], true, function () { nextPendingDeath(); });
  }
  /* 84차 — 태수 독립·배반 알림 창 */
  var pendRebAfter = null;
  function showPendingRebellions(after) {
    if (!st || !st.pendingRebellions || !st.pendingRebellions.length) return false;
    pendRebAfter = typeof after === 'function' ? after : null;
    nextPendingRebellion();
    return true;
  }
  function nextPendingRebellion() {
    if (!st || !st.pendingRebellions || !st.pendingRebellions.length) {
      var cb = pendRebAfter; pendRebAfter = null;
      if (cb) cb();
      return;
    }
    var ev = SG3Engine.popPendingRebellion(st);
    if (!ev) { nextPendingRebellion(); return; }
    var isDefect = ev.type === 'defect';
    var title = isDefect ? '🏳 태수 배반 — ' + ev.city : '🚩 태수 독립 — ' + ev.city;
    var h = '<div style="text-align:center;padding:4px 0">' +
      '<div class="porimg lg" style="margin:0 auto 8px;width:104px;height:104px;border:2px solid #c9805a;border-radius:10px;overflow:hidden">' + por(ev.governor, 'lg') + '</div>' +
      '<div style="font-family:var(--f-title);font-size:19px;color:#ffd0a6">' + esc(ev.governor) + '</div>' +
      '<div class="sub" style="margin-top:4px;font-size:11px;color:#cbbd9a">' + esc(ev.fromName) + '군 · ' + esc(ev.city) + ' 태수 · 충성 ' + esc(String(ev.loyalty)) + '</div>' +
      '<div style="margin-top:8px;font-size:12px;line-height:1.7;color:#e2d7bd">' +
        (isDefect
          ? esc(ev.city) + '의 태수 <b>' + esc(ev.governor) + '</b>이(가) 성을 들고 <b>' + esc(ev.toName) + '</b>군에 바치고 배반했다!'
          : esc(ev.city) + '의 태수 <b>' + esc(ev.governor) + '</b>이(가) 독립하여 <b>' + esc(ev.toName) + '</b>을(를) 세웠다! (성 1개 · 병력 ' + fmt(ev.troops || 0) + '명)') +
      '</div>' +
      '<div class="sub" style="margin-top:8px;font-size:10.5px;color:#9a917d;line-height:1.6">' +
        (ev.fromFid === (st && st.playerFaction)
          ? '충성이 45 이하로 떨어진 태수는 달마다 등을 돌릴 수 있다 — 인사 → 포상으로 충성을 달래고, 불온한 기운 경고를 확인하라.'
          : '천하의 소식 — 한 성의 주인이 바뀌었다.') +
      '</div></div>';
    var more = st.pendingRebellions.length;
    openModal(title, h, [
      { label: more ? '다음 ▸' : '계속', cls: 'primary', close: false, onClick: function () { closeModal(); nextPendingRebellion(); } }
    ], true, function () { nextPendingRebellion(); });
  }
  /* 92차 — 1월 금 수확 · 7월 쌀 수확 안내 창 (수확분 자체의 금액·성별 내역) */
  function harvestNoticeHtml(n) {
    var isGold = n.kind === 'gold';
    var unit = isGold ? '금' : '석';
    var statLbl = isGold ? '상업' : '토지';
    var h = '<div class="hvn" data-harvest="' + n.kind + '">' +
      '<div class="hvn-hd">' + (isGold ? '💰 1월 금 수확' : '🌾 7월 쌀 수확') + '<span class="hvdate">' + n.year + '년 ' + n.month + '월</span></div>' +
      '<div class="hvn-total' + (isGold ? '' : ' food') + '" data-hvtotal="' + n.total + '">+' + fmt(n.total) + '<i>' + unit + '</i></div>' +
      '<div class="hvn-sub">성 ' + n.byCity.length + '곳 · 평균 세율 ' + n.avgRate + '%</div>' +
      '<div class="hvn-rows">';
    n.byCity.forEach(function (r) {
      h += '<div class="hvn-row" data-hvcity="' + esc(r.city) + '"><span class="nm">' + esc(r.city) + '</span>' +
        '<span class="meta">' + statLbl + ' ' + fmt(r.stat) + ' · 민충 ' + r.order + ' · 세율 ' + r.rate + '%</span>' +
        '<span class="amt">+' + fmt(r.amount) + ' ' + unit + '</span></div>';
    });
    h += '</div><div class="hvn-note">이번 달 수확분만의 금액입니다 — 매달 기본 세수·군량 소비와 별도로 들어왔습니다.</div></div>';
    return h;
  }
  function showHarvestNotice(after) {
    if (!st || !st.harvestNotice) return false;
    var n = st.harvestNotice;
    st.harvestNotice = null;
    var isGold = n.kind === 'gold';
    var done = function () { try { saveGame(true); } catch (eDo) { /* 무시 */ } if (after) after(); };
    openModal(isGold ? ('💰 ' + n.month + '월 금 수확 완료') : ('🌾 ' + n.month + '월 쌀 수확 완료'), harvestNoticeHtml(n), [
      { label: '확인', cls: 'primary', close: false, onClick: function () { closeModal(); done(); } }
    ], true, done);
    return true;
  }
  function afterTurnChain() {
    if (showPendingDeaths(function () {
      if (showPendingRebellions(function () { afterTurnChainC(); })) return;
      afterTurnChainC();
    })) return;
    afterTurnChainB();
  }
  function afterTurnChainB() {
    if (showPendingRebellions(function () { afterTurnChainC(); })) return;
    afterTurnChainC();
  }
  function afterTurnChainC() {
    var tail = function () {
      if (showPendingEvents(afterTurnTail)) return;
      afterTurnTail();
    };
    /* 95차 — 타국 전쟁 연출: 수확 안내(92차)를 닫은 뒤 이번 달 다른 나라끼리 싸운 기록을 지도에서 차례로 보여 주고,
       끝나면(또는 건너뛰면) 역사 이벤트·알림으로 이어진다 */
    var afterWar = function () {
      if (aiWarFromState(tail)) return;
      tail();
    };
    if (showPending68(function () {
      if (showHarvestNotice(afterWar)) return;       /* 92차 — 수확 안내 창 (1월 금 · 7월 쌀) */
      afterWar();
    })) return;
    if (showHarvestNotice(afterWar)) return;
    afterWar();
  }
  function afterLoadChain() {
    var tail = function () { showPendingEvents(); showHarvestNotice(); };
    if (showPendingDeaths(function () {
      if (showPendingRebellions(tail)) return;
      tail();
    })) return;
    if (showPendingRebellions(tail)) return;
    tail();
  }
  /* 84차 — 승격 · 헌제 옹립 알림 모달 (한 번에 하나씩 차례로) */
  var pend68Queue = [];
  var pend68After = null;
  function showPending68(after) {
    if (!st) { if (after) after(); return false; }
    pend68Queue = [];
    if (st.pendingTitle) pend68Queue.push('title');
    if (st.pendingEmperor) pend68Queue.push('emperor');
    pend68After = typeof after === 'function' ? after : null;
    if (!pend68Queue.length) { pend68After = null; return false; }
    nextPending68();
    return true;
  }
  function nextPending68() {
    if (!pend68Queue.length) {
      var cb = pend68After; pend68After = null;
      if (cb) cb();
      return;
    }
    var kind = pend68Queue.shift();
    if (kind === 'title') {
      var p = SG3Engine.popPendingTitle(st);
      if (!p) { nextPending68(); return; }
      var t = p.title;
      var bf = SG3Engine.factionBuff(st, st.playerFaction);
      var unlocked = SG3Engine.officesUnlocked(st, st.playerFaction).map(function (o) { return esc(o.n); }).join(' · ');
      var h = '<div class="promoart"><div class="big">' + esc(t.n) + '</div><div class="han">' + esc(t.han) + '</div>' +
        '<div class="sub">' + esc(t.desc) + '</div>' +
        '<div class="promobuf">🏛 세력 전체 버프 — 전 성 민충 +' + SG3Engine.TITLE_PROMO_ORDER + ' · 전 장수 충성 +' + SG3Engine.TITLE_PROMO_LOYAL +
        '<br>등용 +' + bf.hire + '% · 세입 +' + Math.round(bf.tax * 100) + '% · 민충 +' + bf.order + '/월' +
        (bf.morale ? ' · 전투 사기 +' + bf.morale : '') +
        (unlocked ? '<br>해금된 관직 — ' + unlocked : '') + '</div></div>';
      openModal('🏛 작위 승격', h, [{ label: '계속', cls: 'primary', close: false, onClick: function () { closeModal(); nextPending68(); } }], true, function () { nextPending68(); });
      return;
    }
    if (kind === 'emperor') {
      var pe = SG3Engine.popPendingEmperor(st);
      if (!pe) { nextPending68(); return; }
      var eb = SG3Engine.EMPEROR_BONUS;
      var h2 = '<div class="promoart"><div class="big">👑 헌제 옹립</div><div class="han">奉天子以令不臣</div>' +
        '<div class="sub">' + esc(pe.city) + '을(를) 차지해 <b>헌제</b>를 모시게 되었다. 천하의 명분과 조정이 우리 편이다.</div>' +
        '<div class="promobuf">등용 +' + eb.hire + '% · 세입 +' + Math.round(eb.tax * 100) +
        '% · 민충 +' + eb.order + '/월 · 다른 세력 호감도 +' + eb.diplo + '/월</div></div>';
      openModal('👑 헌제 옹립', h2, [{ label: '계속', cls: 'primary', close: false, onClick: function () { closeModal(); nextPending68(); } }], true, function () { nextPending68(); });
      return;
    }
    nextPending68();
  }

  function showHelp() {
    var h = '<div style="margin-bottom:8px"><button class="btn mini gold" id="help-adv">🧭 군사의 조언 처음부터 다시 보기</button></div>' +
      '<div style="font-size:12.5px;line-height:1.75;color:#d5cbb2">' +
      '<b style="color:#f0d48a">기본 진행</b><br>' +
      '· 매달 명령을 써서 내정·인사·계략을 하고 <b>다음 달</b>로 넘긴다.<br>' +
      '· 명령은 <b>내정·군사·인사·이동·외교·모략·상인·정보</b> 8개로 나뉜다. 가로 화면과 세로 화면의 메뉴가 같다. 가로 화면에서는 상태창을 누르면 도시 정보가 크게 열린다.<br>' +
      '· 우리 세력의 <b>현역 장수는 한 명당 한 달에 한 번</b> 행동한다(정통 턴제 전략 방식 — 행정력 한도 없음). 상단 배지에는 <b>이번 달 남은 행동 가능 장수 / 전체 현역 장수</b>가 보이고(장수 5명 중 2명이 행동했으면 <b>3/5</b>), 다중 장수 명령에 N명을 투입하면 그만큼 줄어든다(점은 최대 12개까지 비율로 표시). 전원 행동하면 상단 배지·[다음 성]·[다음 달로 ▶]이 붉게 바뀌어 <b>행동 가능 장수 없음</b>을 알리고, 성 정보에는 <b>행동 가능 N/M명</b>이 보인다. 무료 명령(수송·편제·병력 배치·세율·관직·상인 거래 등)은 그대로 쓸 수 있고, [다음 달로 ▶]으로 달을 넘기면 된다.<br>' +
      '· <b>1월에 금</b>(세금·상업), <b>7월에 쌀</b>(군량·농지)이 들어오고 매달 소액의 금이 들어온다(수확 창으로 수확량을 보여 준다). 병력 1,000명당 한 달에 군량 <b>' + SG3Engine.C.FOOD_PER_MONTH + '석</b>을 먹고, 병량이 바닥나면 병사가 탈영한다.<br>' +
      '· 성을 모두 잃으면 멸망, 천하의 모든 성을 차지하면 통일이다.<br><br>' +
      '<b style="color:#f0d48a">세율</b><br>' +
      '· 성 바의 <b>세율</b> 칩이나 내정 탭의 <b>세율</b>로 연다. 나라 전체(기본 50%)와 이 성만 따로 정할 수 있다.<br>' +
      '· 낮음 30% / 보통 50% / 높음 75% / 가혹 100% — 높을수록 1월 금·7월 쌀 수입이 비례해 늘고, 매달 민충이 떨어진다.<br>' +
      '· 세율 변경은 행동을 쓰지 않는다. 성 개별 세율이 나라 세율보다 우선한다.<br><br>' +
      '<b style="color:#f0d48a">내정</b><br>' +
      '· 개간(토지)·상업(금)·치수(홍수 방지)·<b>보수(성벽 방어)</b>·순찰(민충)은 장수의 정치·매력이 높을수록 효과가 크다.<br>' +
      '· 내정 한 번에 <b>최대 3명</b>을 함께 투입할 수 있다 — 첫 사람이 <b>주 담당(100%)</b>, 나머지는 <b>보조(50%씩)</b>로 힘을 보탠다. 보조 1명당 금이 더 든다(개간·상업·치수·보수 +' + SG3Engine.COSTS.GOLD_CREW + ', 순찰 +' + SG3Engine.COSTS.GOLD_PATROL_CREW + ').<br>' +
      '· <b>보수</b>는 성벽을 쌓아 <b>방어</b>를 올린다(최대 ' + fmt(SG3Engine.DEF_MAX) + '). 방어가 높으면 성문이 단단해지고 수비군이 유리하다.<br>' +
      '· 내정 상한 — 토지·상업·방어는 <b>최대 ' + fmt(SG3Engine.DEV_MAX) + '</b>까지, 치수는 <b>최대 ' + fmt(SG3Engine.FLOOD_MAX) + '</b>까지, 민충은 <b>' + SG3Engine.ORDER_MAX + '</b>까지 오른다.<br><br>' +
      '<b style="color:#f0d48a">인구</b><br>' +
      '· 성마다 <b>인구</b>가 있다. 많을수록 <b>세금(1월 금·7월 쌀)</b>이 늘고(<b>인구 20만 = ×1.0</b>, 13만 이하는 ×0.65, 31만 이상은 ×1.55), <b>한 번에 징병되는 병력</b>과 <b>최대 병력</b>(인구의 20%)도 커진다.<br>' +
      '· <b>순찰</b>에는 인구에 비례한 <b>쌀</b>이 든다(인구 10만당 1,500석, 최소 500석). 병량이 모자라면 있는 만큼만 풀어 효과가 줄어든다.<br>' +
      '· 징병하면 백성이 병사가 되어 <b>인구가 그만큼 줄어든다</b>(최소 1.5만은 남는다). 인구 2만 미만인 성은 징병할 수 없다.<br>' +
      '· 민충 70 이상으로 평화로우면 매달 <b>0.2~0.5%</b>씩 늘고, 재해·민란·전쟁으로는 줄어든다.<br><br>' +
      '<b style="color:#f0d48a">재야 인재</b><br>' +
      '· 성에 있는 <b>재야 인재</b>는 <b>수색</b>(무료 · 장수 1명 행동)으로 찾아내고 <b>등용</b>으로 맞아들인다.<br>' +
      '· 해가 바뀌어 <b>만 15세가 된 장수</b>는 자기 <b>연고 성</b>의 재야에 나타난다(매년 1월, 기록에 남는다). 우리 성에 나타나면 알림이 뜬다.<br>' +
      '· <b>재야 인재</b>는 <b>설득 · 금 제공 · 보물 증정</b> 중 골라 등용한다. <b>임명은 무료</b>, <b>포상은 금 ' + SG3Engine.COSTS.GOLD_REWARD + '</b>이다.<br>' +
      '· 이미 우리 휘하이거나 포로·처형된 장수는 다시 나타나지 않는다. AI 세력도 재야 인재를 수색·등용한다.<br><br>' +
      '<b style="color:#f0d48a">재해</b><br>' +
      '· <b>홍수</b>는 7~8월에 <b>강변 성</b>(황하·장강·한수·회수 연안)에 주로 든다. <b>치수</b>가 높으면 발생도 피해도 크게 줄고, 800 이상이면 제방이 버텨내 피해가 없다.<br>' +
      '· <b>병충해</b>(메뚜기떼)는 6~8월 평야 농업 지대에, <b>가뭄</b>은 4~5월에 든다. 가뭄·병충해도 치수(관개)로 피해를 줄인다.<br><br>' +
      '<b style="color:#f0d48a">주민반란</b><br>' +
      '· 성의 <b>민충이 30 이하</b>면 위험하다. <b>고세율(75% 이상)·최근 징병·재해 직후</b>가 겹치면 확률이 급상승한다.<br>' +
      '· 민란이 나면 <b>무력 진압</b>(병력·시설 피해, 민충 +8)과 <b>금·군량 방출</b>(자원 소모, 민충 +18, 피해 거의 없음) 중에 고른다. 자원이 모자라면 진압만 가능하다.<br><br>' +
      '<b style="color:#f0d48a">군사</b><br>' +
      '· 징병은 금·병량을 쓰고 민충을 떨어뜨린다. <b>훈련은 무료</b>(장수 1명 행동)이며 <b>장수 여럿을 한 번에</b> 조련할 수 있다(첫 사람 100%·보조 50%).<br>' +
      '· <b>병력 배치</b>: 성의 병력을 장수마다 나눠 맡긴다(행동 소모 없음). 장수가 맡은 병력을 이끌고 출진하며, 성에 남은 <b>예비병력</b>은 방어와 수송에 쓰인다.<br>' +
      '· <b>출진은 행동 여부를 가리지 않는다</b> — 이번 달 다른 명령을 마친 장수(행동 완료)도 그대로 출진해 전투에 나설 수 있다.<br>' +
      '· <b>병과 편제</b>: 병사 100명당 군마 1(기마)·노궁 1(노궁)·강노 1(강노)을 쓰며, 보병은 무기가 필요 없다.<br>' +
      '· 기마는 이동력 8로 빠르지만 성벽을 넘지 못한다. 노궁은 사거리 2, 강노는 사거리 3의 원거리 부대다.<br>' +
      '· 원거리 부대는 <b>훈련도</b>가 높을수록 화살을 많이 쓤다. 부대가 피해를 입으면 무기도 같이 소모된다.<br>' +
      '· <b>훈련도는 장수마다 따로</b> 있다(장수 목록 표의 <b>훈련</b> 열). 훈련을 내리면 고른 장수들의 부대 훈련도와 성의 <b>예비병력 훈련도</b>가 함께 오르고, 징병하면 새 병사(훈련 ' + SG3Engine.RECRUIT_TRAIN + ')가 예비에 섞여 흐려진다. 병력을 맡기거나 거두면 병력 수로 가중 평균된다.<br>' +
      '· 병력이 없는 장수(배정 0명)는 부대 훈련도 없이 <b>예비병 조련에만 참여</b>한다 — 예비병력 훈련도만 오른다. 예비병력도 0명이면 <b>합동 조련 보조</b>로 함께 조련해 병력 있는 부대의 훈련도를 +1~2 높여 준다(본인 훈련도는 그대로). 예비병력·배정 병력이 모두 0명이면 훈련할 수 없다.<br>' +
      '· 성 정보의 <b>훈련</b> 수치는 <b>배정 병력과 예비병력 훈련도를 병력 수로 가중평균</b>한 값이다(예: 병력 1,000명 훈련 60 + 3,000명 훈련 80 → 75 · 병력이 없으면 —). 예비병력 훈련도는 따로 관리되어 훈련·징병으로 변한다.<br>' +
      '· 훈련도는 부대 <b>전투력</b>에 바로 걸린다 — 훈련 50이 기준(×1.0), 100이면 ×1.2.<br><br>' +
      '<b style="color:#f0d48a">상인</b><br>' +
      '· 어느 성에서는 군량을 매입·매출하고 군마·노궁·강노를 살 수 있다. 시세는 매달 변한다.<br>' +
      '· 상인 거래는 명령을 쓰지 않는다.<br><br>' +
      '<b style="color:#f0d48a">태수 · 참모</b><br>' +
      '· 성마다 <b>태수</b>가 있다. 새 게임·성 점령·태수 공석 때 군주(그 성에 있으면) 또는 정치·지력이 가장 높은 장수가 앉는다. <b>인사 → 임명</b>에서 <b>[태수 임명]·[참모 임명]·[장군 임명]·[군사 임명]</b> 네 버튼으로 바꾸거나 앉힌다(장군·군사는 세력 전체에서 고른다).<br>' +
      '· <b>직위별 최대 병력 상한</b> — 일반 장수 ' + fmt(SG3Engine.POST_CAP.none) + ' · 참모 ' + fmt(SG3Engine.POST_CAP.advisor) + ' · 장군 ' + fmt(SG3Engine.POST_CAP.general) +
      ' · 태수 ' + fmt(SG3Engine.POST_CAP.gov) + ' · 군사 ' + fmt(SG3Engine.POST_CAP.strategist) + ' · 군주 ' + fmt(SG3Engine.POST_CAP.ruler) + '. 68차 조정 관직의 증원은 직위 상한에 더해지고, 여러 직위를 겸하면 가장 높은 직위 상한 하나만 쓴다.<br>' +
      '· <b>장군</b> — 무력 ' + SG3Engine.GENERAL_FORCE_MIN + ' 이상 또는 무력+지력 ' + SG3Engine.GENERAL_SUM_MIN + ' 이상(군주 제외). 조건을 갖추면 <b>여러 명</b> 임명할 수 있다.<br>' +
      '· <b>군사(軍師)</b> — 지력 ' + SG3Engine.STRATEGIST_INTEL + ' 이상 & 정치 ' + SG3Engine.STRATEGIST_POL + ' 이상(군주 제외). <b>나라 전체에 1명</b>이고, 다른 장수를 앉히면 교체된다. 세력 정보와 참모 조언(천하 형세)에서 활약이 드러난다(충성 +5).<br>' +
      '· <b>영토가 1개뿐이면 태수는 언제나 군주</b>다(바꿀 수 없다) — 나라를 하나뿐인 성에서 군주가 직접 다스린다.<br>' +
      '· 성이 여러 개면 군주가 있는 성이 <b>치소</b>다 — 군주가 직접 다스리거나 다른 장수를 태수로 앉힐 수 있다. 태수가 되면 민충 +4 · 충성 +8.<br>' +
      '· <b>참모</b>는 이 성의 우리 장수(군주 제외) 중 <b>지력 ' + SG3Engine.ADVISOR_INTEL + ' 이상</b>을 앉힌다(무료 · 명령 1). 자격자가 없으면 없다고 알려 준다.<br>' +
      '· <b>정보 → 💬 참모 조언</b>을 누르면 참모가 인재·외교·쌀 시세·내정 경보를 짚어 아뢴다(행동 소모 없음).<br>' +
      '· <b>정보 → 도시 정보</b>의 각 항목을 누르면 관련 명령으로 바로 가거나 그 수치의 쓰임을 알려 준다(토지→개간, 방어→보수, 병력→징병, 군마·노궁·강노→1점당 병력 100명).<br>' +
      '· 지도 아래 <b>다음 성 ▸</b>을 누르면 보유한 성을 차례로 돌며 본다(성이 하나면 숨는다).<br>' +
      '· <b>장수 목록</b>은 표로 보여 주며 열 제목을 누르면 정렬되고, 이름을 누르면 열전·보물·능력치 막대를 본다. 표에는 <b>훈련</b> 열(장수별 부대 훈련도)이 있고, 표 위 <b>[◀ 왼쪽] · [오른쪽 ▶]</b> 버튼으로 좌우로 넘긴다(꾹 누르면 계속 넘어간다).<br><br>' +
      '<b style="color:#f0d48a">태수 위임 (직할 · 내정 · 군사 · 보조)</b><br>' +
      '· 성이 많을 때는 <b>인사 → 📋 위임 설정</b>이나 성 바의 위임 배지로, 성의 운영을 태수에게 맡길 수 있다. 기본은 <b>직할</b>이다.<br>' +
      '· <b>내정 위주</b>: 치수 → 개간 → 상업 → 순찰, <b>군사 위주</b>: 징병 → 훈련 → 보수 → 인재 수색을 매달 1~2건 알아서 한다.<br>' +
      '· <b>보조 위주</b>: 정한 목표 성(국경·전선 성을 권장)으로 최소 방어선(금 ' + fmt(SG3Engine.DELEG_SUPPLY.gold) + ' · 병량 ' + fmt(SG3Engine.DELEG_SUPPLY.food) + ' · 예비병 ' + fmt(SG3Engine.DELEG_SUPPLY.troops) + ')을 남기고 금·병량 여유분의 50%, 병력 여유분의 40%를 매달 보낸다.<br>' +
      '· 위임은 <b>그 성의 금·군량</b>만 쓰고 <b>군주는 행동을 쓰지 않는다</b>. 위임 중에도 직접 명령을 내릴 수 있다.<br>' +
      '· 목표 성을 잃으면 보조 위임은 <b>직할로 돌아가고</b> 알림이 뜬다. 성을 빼앗기면 그 성의 위임도 풀린다. 매달 <b>기록</b>에 위임 보고가 남는다.<br><br>' +
      '<b style="color:#f0d48a">포로</b><br>' +
      '· 전투에서 이기면 적 장수를 포로로 잡는다. 결과 창에서 <b>등용·노획·석방·처형</b>을 고른다.<br>' +
      '· <b>등용</b>하면 그 장수가 지닌 <b>보물도 그대로 따라온다</b>. <b>노획</b>은 보물만 빼앗아 우리 보물고로 넣고, <b>처형</b>하면 보물도 노획된다.<br>' +
      '· 창을 지나쳤어도 <b>인사 → 포로 처리</b>에서 언제든 마저 처리할 수 있다.<br><br>' +
      '<b style="color:#f0d48a">보물 (명물)</b><br>' +
      '· 보물 17종 — 무기(방천화극·청룡언월도·장팔사모·의천검·청강검·자웅일대검·고정도·칠성보도), 명마(적토마·적로·절영), 병서·보물(태평요술서·맹덕신서·손자병법·학우선·전국옥새·청낭서).<br>' +
      '· 지닌 장수의 <b>능력치가 오르고</b>, 일기토(방천화극·언월도)·화계·계략(태평요술서·손자병법)·기동·퇴각(적토마·적로)·등용·외교(전국옥새)·순찰·인구(청낭서)에 보정이 붙는다. 장수 카드에는 <b>무력 95(+5)</b>처럼 표시된다.<br>' +
      '· 처음부터 역사적 주인이 지니고 있으며(여포의 방천화극·적토마, 관우의 청룡언월도, 조조의 의천검…), 그 시대에 없는 보물은 <b>미발견</b>으로 숨는다.<br>' +
      '· <b>수색</b>(' + SG3Engine.TRE_SEARCH_PCT + '%) · <b>순찰</b>(' + SG3Engine.TRE_PATROL_PCT + '%)로 미발견 보물을 찾으면 우리 보물고에 들어온다.<br>' +
      '· <b>포상</b> 창에서 보물고의 보물을 장수에게 <b>수여</b>(무료 · 충성 +20~25)하거나, 지닌 보물을 <b>회수</b>(충성 -12)할 수 있다.<br>' +
      '· <b>등용</b>은 <b>설득</b>(무료) · <b>금 제공</b>(금 ' + SG3Engine.COSTS.GOLD_HIRE_GOLD + ', 성공률 +' + SG3Engine.HIRE_GOLD_BONUS + ') · <b>보물 증정</b>(성공률 +' + SG3Engine.HIRE_TREASURE_BONUS + ', 성공하면 그 장수 것 · 실패하면 보물고로 반환) 중에서 고른다.<br>' +
      '· <b>정보 → 💎 보물 도감</b>에서 보물마다 지금 누가 지니고 있는지(또는 보물고·미발견) 한눈에 본다.<br><br>' +
      '<b style="color:#f0d48a">전투</b><br>' +
      '· 격자 전장에서 부대를 움직여 성문을 부수고 병량고를 점령한다.<br>' +
      '· <b>숲</b>에 불을 지르면(화계) 큰 피해를 준다. 맞닿은 적 장수와는 <b>일기토</b>가 가능하다.<br>' +
      '· <b>날씨와 바람</b> — 전장마다 맑음/비와 동·서·남·북 바람이 정해진다(상단 표시). 불은 <b>맑으면 3턴</b>, <b>비가 오면 1턴</b> 타고, 맑은 날에는 <b>바람이 부는 쪽 옆 칸</b>으로 번진다(강·늪·성벽은 붙지 않음).<br>' +
      '· <b>일기토</b>는 최대 <b>10합</b> — 무력으로 정한 체력 게이지가 먼저 0이 되는 쪽이 진다. 무력이 높아도 <b>회심의 일격</b>에 뒤집힐 수 있다.<br>' +
      '· <b>군주</b>가 포획되거나 성을 버리고 달아나면, 남은 부대·병량고와 상관없이 <b>그 전쟁은 바로 끝난다</b>(적 군주를 잡으면 성을 얻고, 아군 군주를 잃으면 성을 내준다).<br>' +
      '· 병종 상성: 기마 → 노궁·강노 → 보병 → 기마 (25% 우세)<br>' +
      '· <b>이동</b>은 목적지까지 한 칸씩 걸어간다. 칸을 누르면 가장 짧은 길로 움직이며, 이동한 부대는 그 턴에 또 움직이지 못한다.<br>' +
      '· <b>지형</b> — 평지(1칸) · 숲·구릉(2칸) · <b>늪(3칸)</b> · 강(수군만 통행) · 성벽(기마 불가)<br>' +
      '　숲 = 방어 +20%, 화계 가능 / 구릉 = 방어 +30% / <b>늪 = 방어 -14%, 이동 느림, 불놓기 불가</b><br>' +
      '　부대를 고르면 정보창에 그 자리 지형과 방어 유불리가 나온다.<br>' +
      '· <b>불화살</b>을 켜고 쏘면 화살을 2배 쓰지만 피해가 커지고 숲에 불이 붙는다.<br>' +
      '· <b>일제공격</b>은 사거리 안의 적에게 모든 부대가 한꺼번에 공격한다.<br>' +
      '· <b>낙석</b> — 구릉·성벽(고지대) 위나 그 옆의 적 부대에 바위를 굴린다(지력 성공률 · 큰 피해 + 확률 혼란).<br>' +
      '· <b>수계</b> — 강·늪 옆이거나 비가 오거나 수상 성 전장일 때 적 부대를 휩쓴다(지력 성공률 · 피해 + 사기 저하 + 그 칸 불길 진화).<br>' +
      '· <b>원군</b> — 전투당 1회, 인접 아군·동맹 성에 청해 2~3합 뒤 지원 부대 1~2부대를 전장 외곽에 합류시킨다(끝나면 제 성으로 복귀).<br>' +
      '· <b>습격</b> — 적 군량고(성 안 병량고)나 보급 진영(아군 진영 뒤)에 붙어 불을 지르면 적 군량 -60% · 적 전 부대 사기 -40. 적 부대가 그 칸에 올라서도 습격된다(1회).<br>' +
      '· <b>돌격</b>은 맞닿은 적에게 부딪치는 고위험·고화력 명령 — 피해가 일반 공격의 <b>1.4~1.5배</b>이지만 <b>반동</b>으로 아군도 크게 다친다. 공격·돌격이 닿으면 그 칸에 <b>두 자루의 검이 엇갈리며</b> 좌우로 흔들린다.<br>' +
      '· <b>전장 명령</b>은 세 갈래로 나뉜다 — <b>⚔️ 전투·공성</b>(공격·돌격·일제공격·일기토·성문·등성) / <b>🔥 계략·지형</b>(화계·불화살·혼란·낙석·수계·습격) / <b>🚩 책략·지원</b>(회유·반란·독려·군자금·원군).<br>' +
      '· 성벽은 활을 막는다. 기마는 성벽을 넘지 못한다.<br>' +
      '· 사기가 0이 되거나 부대가 전멸하면 궤주한다.<br>' +
      '· 천하를 통일하면 <b>엔딩 크레딧</b>이 올라간다 — 통일 군주·세력·소요 기간·대표 명장·전과를 한자리에 남긴다.<br><br>' +
      '<b style="color:#f0d48a">부상병</b><br>' +
      '· 전투에서 잃은 병력의 <b>' + Math.round(SG3Engine.WOUNDED_RATE * 100) + '%</b>는 전사하지 않고 그 성의 <b>부상병</b>으로 남는다 (공격군은 출발 성, 수비군은 지키던 성).<br>' +
      '· 매달 정산 때 부상병이 <b>예비병력</b>으로 돌아온다 — 회복률은 민충·태수 정치력에 비례해 15~60%, 아무리 적어도 <b>최소 ' + SG3Engine.WOUNDED_HEAL_MIN + '명</b>은 회복된다.<br>' +
      '· <b>정액법(81차)</b> — 회복량은 매달 <b>최초 발생 부상병(원금) × 회복률</b>로 고정된다. 부상병이 줄어도 회복량이 줄지 않아, 3,000명이면 매달 같은 수(예: 30%면 900명)씩 빠르게 낫는다. 부상병이 더 생기면 그 시점의 남은 부상병+신규가 새 원금이고, 0명이 되면 원금도 0으로 돌아간다.<br>' +
      '· 성 정보 창에는 성마다 값이 달라지는 <b>부상병·월 회복</b> 두 칸만 두고, 고정 규칙(손실의 30% · 최소 50명)은 부상병이 있을 때 안내 줄로 보여 준다. 자세한 쓰임은 <b>정보 → 도시 정보</b>의 부상병·월 회복 칸을 누르면 나온다.<br><br>' +
      '<b style="color:#f0d48a">헌제 · 작위 · 관직 (68차)</b><br>' +
      '· <b>헌제</b>는 시나리오마다 다른 성에 있다(190 낙양 · 194 장안 · 201·207·211 허창 · 221·234는 없음). 가상 시나리오는 Vol.1의 190이 낙양·200이 허창, Vol.2의 영웅집결은 장안에 있다. 그 성을 점령한 세력이 <b>헌제를 옹립</b>해 매달 등용 +10% · 세입 +5% · 민충 +1/월 · 다른 세력 호감도 +2/월을 얻는다.<br>' +
      '· 세력 <b>작위</b>는 보유 성 수와 세력 규모(병력+방어)로 오른다 — 자사 → 주목(3성·2만) → 대장군(5성·5만) → 승상(9성·10만) → 왕(14성·20만) → 황제(20성·35만). 승격하면 세력 전체 버프(전 성 민충 +5 · 전 장수 충성 +5)와 함께 등용·세입·전투 사기가 영구히 오른다.<br>' +
      '· <b>인사 → 🎖 관직 수여</b>(또는 장수 정보창)에서 작위로 해금되는 관직(표기장군·거기장군·진동장군·군사·태위·대장군)을 맡긴다(무료). 수여받은 장수는 <b>최대 병력 상한</b>(기본 ' + fmt(SG3Engine.OFFICER_CAP_BASE) + ' + 관직 증원)과 <b>충성</b>이 오른다.<br>' +
      '· 상단 배지(자사·헌제)를 누르면 <b>세력 정보</b>에서 다음 승격 조건과 버프를 볼 수 있다.<br><br>' +
      '<b style="color:#f0d48a">인연 · 원수 (68차)</b><br>' +
      '· 전장에서 같은 편의 <b>인연 장수</b>(도원결의·오호대장군·조씨 형제·강동의 쌍벽 등)가 인접하면 <b>공격·방어 시너지</b>가 발동하고 사기가 오른다. 인연 동료가 같은 적을 함께 칠 자리면 <b>협공</b> 보너스가 더해진다.<br>' +
      '· 적군의 <b>원수</b>(관우↔안량·문추·화웅, 장비↔여포, 주유↔제갈량 등)와 맞닿으면 전용 도발 대사가 터지고 사기(+8/−6)가 흔들리며, 원수끼리의 일기토는 양쪽 무력에 +6이 붙는다.<br>' +
      '· 장수 정보창의 <b>인연 · 원수</b>에서 그 장수의 관계를 확인할 수 있다.<br><br>' +
      '<b style="color:#f0d48a">장수 수명 · 세대교체 (84차)</b><br>' +
      '· 장수는 나이를 먹어 수명(기본 60~80세 · 명장은 +4년)에 이르면 병사한다. 사망 1~2개월 전 <b>건강이 나빠졌다</b>는 예고가 뜨고, 사망하면 알림 창·기록·세력 연대기에 남는다.<br>' +
      '· <b>군주가 죽으면</b> 혈연·인연(가문·친족·의형제·부부) → 같은 가문 → 공적·충성 높은 장수 순으로 <b>후계자</b>가 뒤를 잇는다. 후계자도 남은 장수도 없으면 세력이 흩어진다.<br>' +
      '· 새해 1월 15세가 된 인재가 연고 성에 재야로 나타나니, 오래 싸우면 장수들도 세대가 바뀐다.<br>' +
      '· 메뉴 → <b>장수 수명(자연사) — 켜짐/꺼짐</b>으로 이 규칙을 끌 수 있다(기본 켜짐).<br><br>' +
      '<b style="color:#f0d48a">외교 확장 — 정전 · 항복 권고 (84차)</b><br>' +
      '· <b>정전 청하기</b> — 금 ' + SG3Engine.COSTS.GOLD_TRUCE + '·사신. 성사하면 <b>' + SG3Engine.COSTS.TRUCE_MONTHS + '개월간</b> 서로 치지 않는다. 정전 중에는 상대 AI가 우리 성을 공격하지 않고, 깨고 치면 호감도 −35. 사신 매력·호감도·설전💬으로 성사한다.<br>' +
      '· <b>항복 권고</b> — 국경을 맞대고 국력이 상대의 <b>' + SG3Engine.COSTS.SURRENDER_RATIO + '배</b>(1성·고립 세력은 3배) 이상일 때 청할 수 있다. 성사하면 그 세력의 성·장수를 통째로 흡수한다. 사신 매력·정치·설전💬이 성패를 가른다.<br><br>' +
      '<b style="color:#f0d48a">의리 · 원수 — 포로 등용 (84차)</b><br>' +
      '· <b>의리</b> — 의형제·친족·부부·형제·자매로 맺어진 동료(도원결의의 관우·장비 ↔ 유비 등)가 다른 세력에서 살아 있는 한, 그 적에게 잡혀도 <b>등용을 거부</b>한다.<br>' +
      '· <b>원수</b> — 원수(마초↔조조, 관우↔황충 등)가 있는 세력에는 항복하지 않는다. 거부 사유와 대사가 포로 창에 그대로 보인다.<br>' +
      '· 같은 휘하에 인연 동료가 있으면 등용·합류 시 <b>충성 +10</b>(매달 +1, 최대 95), 원수가 함께 있으면 −15·매달 −2.<br><br>' +
      '<b style="color:#f0d48a">수전 — 배(전선) (84차)</b><br>' +
      '· 강·수상 타일에서 부대는 <b>🚢 배</b>를 탄다(수지 ' + SG3Battle.SHIP_MIN_WATER + '↑ 또는 수군 특기). 배 위에서는 <b>기동 +' + SG3Battle.SHIP_MP_BONUS + ' · 공격 +' + Math.round(SG3Battle.SHIP_ATK * 100 - 100) + '% · 방어 +' + Math.round(SG3Battle.SHIP_DEF * 100 - 100) + '%</b>이고 수지가 높을수록 더 강하다.<br>' +
      '· 배를 탄 적에게는 <b>불화살·화계·수계가 +25%</b> 피해(불화살은 배에 불이 붙어 사기 추가 하락). 배 없는 근접 부대의 공격·돌격은 약해진다.<br><br>' +
      '<b style="color:#f0d48a">내부 반란 — 태수 독립·배반 (84차)</b><br>' +
      '· 본거지가 아닌 성의 태수 충성이 <b>' + SG3Engine.GOV_REBEL_LOYAL + ' 이하</b>면 달마다 확률적으로 <b>독립</b>해 새 세력을 세우거나 인접 적 세력에 성을 바치고 <b>배반</b>한다.<br>' +
      '· 충성 ' + SG3Engine.GOV_WARN_LOYAL + ' 이하부터 패널에 <b>불온한 기운</b> 경고가 뜨고, 인사 → 포상·보물 수여로 충성을 올려 막을 수 있다.<br><br>' +
      '<b style="color:#f0d48a">설전 3합 (68차)</b><br>' +
      '· <b>등용</b>(설득) 모달의 <b>💬 설전 도전</b>, 외교의 <b>동맹·친선</b> 대상·금액 고르기 옆 <b>💬 설전</b>으로 들어간다. 3합 동안 <b>대의(大義) · 이해(利害) · 위압(威壓)</b> 중 하나를 고른다 — 대의 > 위압 > 이해 > 대의 상성.<br>' +
      '· 매 합 점수에 지력·매력 차이(±6)가 더해지고 3합 합산으로 승패를 가른다. 이기면 등용·동맹 성공률이 크게 오르고(설득 +' + SG3Engine.DEBATE_BONUS.hire.win + '% · 동맹 +' + SG3Engine.DEBATE_BONUS.ally.win + '%), 점수 차 18점 이상의 대승은 <b>즉시 성사</b>된다. 친선은 승리 시 호감도가 더 오른다. 결과는 설전 대승·승리·무승부·패배·대패로 보여 준다.<br><br>' +
      '<b style="color:#f0d48a">팁</b><br>' +
      '· 명령에서 장수를 고르는 창 맨 위의 <b>☑ 능력치순 / ☐ 병력 보유 우선</b>을 누르면 목록 정렬이 바로 바뀐다 — 기본은 그 명령에 쓰는 능력치가 높은 순이고, 병력 보유 우선을 켜면 병력을 맡은 장수가 맨 위로 모인다.<br>' +
      '· 지도는 드래그로 이동, 두 손가락으로 확대/축소. 아래 지역 버튼으로 빠르게 이동한다.<br>' +
      '· <b>🎯 현재 성</b> 버튼을 누르면 지금 명령 내리는 성으로 화면이 돌아온다.<br>' +
      '· 오른쪽 위 🔊 버튼으로 배경음악을 켜고 끈다. 시작·지도·전투·일기토·승리·민란에 따라 곡이 저절로 바뀐다.<br>' +
      '· 진행은 명령을 내릴 때마다 자동 저장된다.</div>';
    openModal('도움말', h, [{ label: '닫기' }]);
    var hab = $('help-adv');
    if (hab) hab.onclick = function () { closeModal(); advisorGuideReset(); toast('군사의 조언을 처음부터 다시 보여 준다 — 지도 위 카드를 보시오.'); };
  }

  /* ---------- 스크롤 (회전 모드 공용) ----------
     #app 을 90° 돌린 모드에서는 화면 위아래로 끄는 손짓이 브라우저에는 가로 이동(clientX)으로 보여
     overflow-y:auto 의 네이티브 스크롤이 전혀 움직이지 않는다(명령 장수 목록을 끌어도 그대로).
     게다가 그 '가로 스와이프'는 폰에서는 왼쪽 가장자리→오른쪽 손짓이라 **피클 앱의 사이드바(서랍)가 열린다**.
     그래서 세 겹으로 막는다.
       ① CSS: 회전 모드에서 html·body·스크롤 상자와 그 자손까지 touch-action:none (index.html)
       ② touchmove 첫 픽셀부터 preventDefault + stopPropagation — 웹뷰가 손짓을 넘겨받기 전에 잡는다
       ③ 그래도 앱이 손짓을 빼앗는 경우를 위해 넘치는 상자마다 ▲▼ 버튼(반 페이지씩)
     스크롤 양은 손짓을 그대로 옮긴다 — 콘텐츠 +y 는 화면 −x 이므로 scrollTop = 시작 + 화면 clientX 이동.
        · 6px 을 넘게 끌면 click 을 한 번 막아 스크롤 도중 장수 버튼이 눌리지 않게 한다(임계값은 이 판정에만).
        · 병력 배치 슬라이더(input[type=range]) 위에서 시작한 터치는 건드리지 않는다. */
  var TS_THRESHOLD = 6;
  var tsDrag = null;
  var tsBlockUntil = 0;
  /* 알려진 스크롤 상자 — 계산된 스타일을 못 읽거나 flex quirks 로 overflowY 를 못 찾을 때의 마지막 확인 */
  var TS_KNOWN = ['stin', 'start', 'm-body', 'm-left', 'm-right', 'p-body', 'blog'];

  function overflowYOf(el) {
    var v = '';
    try {
      if (typeof window !== 'undefined' && window.getComputedStyle && el) {
        var cs = window.getComputedStyle(el, null);
        if (cs) v = cs.overflowY || (cs.getPropertyValue ? cs.getPropertyValue('overflow-y') : '') || '';
      }
    } catch (e) { /* 무시 */ }
    if (!v && el && el.style) v = el.style.overflowY || '';
    return String(v);
  }
  function tsInside(node, el) {
    var n = node;
    while (n) { if (n === el) return true; n = n.parentNode; }
    return false;
  }
  /* 스크롤 가능한 조상 — 내용이 넘치는 overflow-y:auto/scroll 요소 */
  function tsScrollable(node) {
    var el = node;
    var body = document.body, root = document.documentElement;
    while (el && el !== body && el !== root) {
      if (el.scrollHeight - el.clientHeight > 2) {
        var oy = overflowYOf(el);
        if (oy === 'auto' || oy === 'scroll' || oy === 'overlay') return el;
      }
      el = el.parentNode;
    }
    /* overflowY 를 못 읽는 환경(구형 웹뷰) 대비 — 넘치는 알려진 상자면 그 상자로 본다 */
    for (var i = 0; i < TS_KNOWN.length; i++) {
      var k = $(TS_KNOWN[i]);
      if (k && k !== node && tsInside(node, k) && k.scrollHeight - k.clientHeight > 2) return k;
    }
    return null;
  }
  function tsIsRange(node) {
    var el = node;
    while (el && el !== document.body && el !== document.documentElement) {
      var tag = el.tagName ? String(el.tagName).toLowerCase() : '';
      if (tag === 'input') {
        var t = el.getAttribute ? String(el.getAttribute('type') || '') : '';
        if (t.toLowerCase() === 'range') return true;
      }
      if (el.getAttribute && el.getAttribute('data-noscroll') !== null) return true;
      el = el.parentNode;
    }
    return false;
  }
  function tsPoint(e) {
    if (!e) return null;
    if (e.touches && e.touches.length) return e.touches[0];
    if (e.changedTouches && e.changedTouches.length) return e.changedTouches[0];
    if (typeof e.clientX === 'number') return e;      /* 포인터·마우스 이벤트 */
    return null;
  }
  function tsStart(e) {
    tsDrag = null;
    if (!rot) return;                     // 세로·가로 모드의 네이티브 스크롤은 그대로 둔다
    var t = tsPoint(e);
    if (!t) return;
    if (tsIsRange(e.target)) return;
    var el = tsScrollable(e.target);
    if (!el) return;
    tsDrag = { el: el, x: t.clientX, y: t.clientY, top: el.scrollTop || 0, moved: false };
  }
  function tsMove(e) {
    if (!tsDrag) return;
    var t = tsPoint(e);
    if (!t) return;
    /* 첫 픽셀부터 기본 동작을 막는다 — 웹뷰/앱이 '가로 스와이프(사이드바)'로 가져가기 전에 잡아야 한다 */
    if (e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    var dx = t.clientX - tsDrag.x, dy = t.clientY - tsDrag.y;
    /* 회전 모드: 화면 가로 이동이 곧 콘텐츠 세로 이동 (오른쪽으로 끌면 아래로 스크롤) */
    var move = rot ? dx : dy;
    if (!tsDrag.moved && Math.abs(move) < TS_THRESHOLD) return;
    tsDrag.moved = true;
    tsDrag.el.scrollTop = tsDrag.top + move;
  }
  /* 회전 모드 휠(데스크톱 브라우저·마우스) — 같은 공식으로 내린다 */
  function tsWheel(e) {
    if (!rot) return;
    var el = tsScrollable(e.target);
    if (!el) return;
    var d = typeof e.deltaY === 'number' ? e.deltaY : 0;
    if (!d) return;
    if (e.preventDefault) e.preventDefault();
    el.scrollTop = (el.scrollTop || 0) + d;
    syncRotScroll();
  }
  function tsEnd() {
    if (tsDrag && tsDrag.moved) tsBlockUntil = Date.now() + 400;
    tsDrag = null;
  }
  /* 스크롤 직후의 click 한 번을 삼킨다 — 끌다 만 손가락이 장수 버튼을 누르지 않게 */
  function tsClick(e) {
    if (!tsBlockUntil) return;
    if (Date.now() > tsBlockUntil) { tsBlockUntil = 0; return; }
    tsBlockUntil = 0;
    if (e && e.stopPropagation) e.stopPropagation();
    if (e && e.preventDefault) e.preventDefault();
  }
  (function initTouchScroll() {
    try {
      var hasTouch = false;
      try {
        hasTouch = (typeof window !== 'undefined') &&
          (('ontouchstart' in window) || (window.navigator && window.navigator.maxTouchPoints > 0));
      } catch (e2) { hasTouch = false; }
      if (hasTouch) {
        document.addEventListener('touchstart', tsStart, { passive: true });
        document.addEventListener('touchmove', tsMove, { passive: false });
        document.addEventListener('touchend', tsEnd, { passive: true });
        document.addEventListener('touchcancel', tsEnd, { passive: true });
      } else if (typeof window !== 'undefined' && window.PointerEvent) {
        /* 손가락이 없는 환경은 포인터로만 — 터치와 겹쳐 두 번 적용되지 않게 한쪽만 건다 */
        document.addEventListener('pointerdown', tsStart, { passive: true });
        document.addEventListener('pointermove', tsMove, { passive: false });
        document.addEventListener('pointerup', tsEnd, { passive: true });
        document.addEventListener('pointercancel', tsEnd, { passive: true });
      }
      document.addEventListener('wheel', tsWheel, { passive: false });
      document.addEventListener('click', tsClick, true);
      document.addEventListener('scroll', tsScrollSync, true);
    } catch (e) { /* 무시 */ }
  })();

  /* ---------- ▲▼ 점프 버튼 (회전 모드 · 76차 콤팩트화) ----------
     76차: GitHub Pages 브라우저에서는 터치 스크롤이 잘 되므로 기존 큰 스크롤 버튼(48×58·반 페이지·꾹 누르기)을
     작고 아담한 ▲/▼ 아이콘 버튼으로 줄여 패널 공간을 확보했다.
     기능도 소폭 스크롤 대신 한 번에 점프 —
       ▲ = 맨 위(성 정보 최상단 = scrollTop 0)
       ▼ = 아래(명령 영역: 가로 패널의 .wcmdh/.wcmds/.wgrid, 없으면 맨 아래)
     상자(스크롤 영역)가 넘칠 때만 보이고, 위/아래 끝에서는 해당 버튼이 흐려진다. */
  var ROT_PAIRS = [
    { key: 'modal', sel: 'm-body', host: 'modal', cls: 'pair-modal',
      vis: function () { var w = $('modalwrap'); return !!w && !w.classList.contains('hidden'); } },
    { key: 'panel', sel: 'p-body', host: 'panel', cls: 'pair-panel',
      vis: function () { var p = $('panel'); return !!p && (wide || !p.classList.contains('hidden')); } },
    { key: 'start', sel: 'stin', host: 'stscroll', cls: 'pair-start',
      vis: function () { var s = $('start'); return !!s && !s.classList.contains('hidden'); } }
  ];
  var pairCache = {};

  function rotCfg(key) {
    for (var i = 0; i < ROT_PAIRS.length; i++) if (ROT_PAIRS[i].key === key) return ROT_PAIRS[i];
    return null;
  }
  /* 81차 — 회전(가로) 2단 모달: 모달 본문(#m-body)은 고정이고 좌·우 칸(#m-left · #m-right)이 각각 스크롤된다.
     ▲▼ 점프 버튼은 넘치는 칸(오른쪽 우선)을 대상으로 삼는다. 2단이 아니면 지금처럼 #m-body. */
  function rotScrollEl(key) {
    if (key === 'modal') {
      var r = $('m-right'), l = $('m-left');
      if (r && l) {
        var rOver = (r.scrollHeight - r.clientHeight) > 2;
        var lOver = (l.scrollHeight - l.clientHeight) > 2;
        if (rOver || lOver) return rOver ? r : l;
      }
    }
    var cfg = rotCfg(key);
    return cfg ? $(cfg.sel) : null;
  }
  function rotPair(cfg) {
    var host = $(cfg.host);
    if (!host) return null;
    var p = pairCache[cfg.key];
    if (p && p.box.parentNode === host) return p;
    var box = document.createElement('div');
    box.className = 'rotspair ' + cfg.cls;
    box.innerHTML = '<button type="button" class="up" data-noscroll aria-label="맨 위로 점프">▲</button>' +
      '<button type="button" class="dn" data-noscroll aria-label="명령 영역으로 점프">▼</button>';
    host.appendChild(box);
    var up = box.querySelector('.up'), dn = box.querySelector('.dn');
    up.onclick = rotTap(cfg.key, -1);
    dn.onclick = rotTap(cfg.key, 1);
    pairCache[cfg.key] = { box: box, up: up, dn: dn };
    return pairCache[cfg.key];
  }
  /* 한 번 탭 = 한 번에 점프 */
  function rotTap(key, dir) {
    return function (e) {
      if (e && e.preventDefault) e.preventDefault();
      if (e && e.stopPropagation) e.stopPropagation();
      tsJump(key, dir);
    };
  }
  /* 노드가 스크롤 상자(el) 안에서 차지하는 세로 위치 — offsetParent 사슬을 el 까지 더한다 */
  function nodeOffsetIn(el, node) {
    /* 83차 — getBoundingClientRect 로 스크롤 상자(el) 안의 세로 위치를 잰다.
       offsetParent 사슬은 #p-body 가 static 이면 #panel 에서 끊겨 늘 0 이 되었다.
       회전 모드(90° 시계방향)에서는 스테이지의 세로(y)가 화면 가로(x)로 매핑된다. */
    try {
      var r = el.getBoundingClientRect(), n = node.getBoundingClientRect();
      /* 90° 회전이면 스테이지 세로(y)가 화면 가로(x)로: 위{}로 갈수록 오른쪽(x) → r.right - n.left */
      var y = rot ? (r.right - n.left) : (n.top - r.top);
      if (isFinite(y)) return Math.max(0, Math.round(y + (el.scrollTop || 0)));
    } catch (e) { /* 아래 옛 방법 */ }
    var y2 = 0, cur = node, guard = 0;
    while (cur && cur !== el && guard++ < 40) { y2 += (cur.offsetTop || 0); cur = cur.offsetParent; }
    return cur === el ? y2 : 0;
  }
  /* 가로 패널의 '명령 영역' 첫 머리(.wcmdh → .wcmds → .wgrid) 노드를 찾는다 */
  function rotJumpNode(key, el) {
    if (key !== 'panel' || !el || !el.querySelector) return null;
    return el.querySelector('.wcmdh') || el.querySelector('.wcmds') || el.querySelector('.wgrid');
  }
  /* dir < 0 → 맨 위(성 정보 최상단), dir > 0 → 아래(명령 영역, 없으면 맨 아래)로 한 번에 점프 */
  function tsJump(key, dir) {
    var cfg = rotCfg(key);
    var el = cfg ? rotScrollEl(key) : null;
    if (!el) return;
    var max = Math.max(0, (el.scrollHeight || 0) - (el.clientHeight || 0));
    var to = 0;
    if (dir > 0) {
      to = max;
      var node = rotJumpNode(key, el);
      if (node) {
        var y = nodeOffsetIn(el, node);
        if (y > 0) to = Math.min(max, Math.max(0, y - 4));
      }
    }
    try { el.scrollTop = to; } catch (e) { /* 무시 */ }
    syncRotScroll();
  }
  function tsScrollSync() { if (rot) syncRotScroll(); }
  /* 넘치는 상자에만 버튼을 보이고 위/아래 끝 상태를 반영한다 */
  function syncRotScroll() {
    for (var i = 0; i < ROT_PAIRS.length; i++) {
      var cfg = ROT_PAIRS[i];
      var el = rotScrollEl(cfg.key);
      var p = pairCache[cfg.key];
      var over = !!(rot && el && cfg.vis() && (el.scrollHeight - el.clientHeight) > 2);
      if (!over) {
        if (p && p.box.classList) p.box.classList.remove('on');
        continue;
      }
      p = rotPair(cfg);
      if (!p) continue;
      p.box.classList.add('on');
      var top = el.scrollTop || 0;
      var max = el.scrollHeight - el.clientHeight;
      if (p.up) p.up.disabled = top <= 1;
      if (p.dn) p.dn.disabled = top >= max - 1;
    }
  }

  /* ---------- 초기화 ---------- */
  $('m-x').onclick = dismissModal;
  $('modalwrap').onclick = function (e) {
    if (!e || !e.target || e.target === $('modalwrap')) dismissModal();
  };

  var UI = {
    tmpScenario: 1,
    tmpFaction: 'cao',
    tmpDifficulty: 'normal',   /* 76차 — 하·중·상 난이도 (기본 중) */
    state: function () { return st; },
    select: function (n) { selectCity(n); },
    render: function () { renderAll(); },
    battle: function () { return battle; },
    renderBattle: renderBattle,
    blogRender: blogRender,
    /* 전장 격자 맞춤 (테스트·디버깅용) — 반환 { cell, w, h } */
    fitBattle: fitBattleGrid,
    tab: function (id) { tab = id; renderPanel(); },
    revolts: function (list) { showRevolts(list); },
    /* 전투 연출 (테스트·디버깅용) — anim.timed(true) 면 setTimeout 을 실제로 쓴다 */
    anim: {
      delay: ANIM_STEP_MS,
      turnDelay: ANIM_TURN_MS,
      busy: function () { return animating; },
      timed: function (on) { if (on !== undefined) animTimed = !!on; return animTimed; },
      sfx: sfx
    },
    /* 이탈 복구 (테스트·디버깅용) */
    resume: {
      key: RESUME_KEY,
      ttl: RESUME_MS,
      save: saveResume,
      read: readResume,
      drop: dropResume,
      age: ageOfResume,
      auto: autoResume,
      writes: function () { return resumeWrites; }
    },
    /* 일기토 10합 연출 (테스트·디버깅용) */
    duel: {
      state: function () { return duelState; },
      next: duelNext,
      auto: duelToggleAuto,
      fast: duelFast,
      finish: duelFinish,
      stepMs: function () { return DUEL_STEP_MS; }
    },
    /* 큰 연출 창 · 천하통일 엔딩 */
    flash: flashEvent,
    ending: showEnding,
    endingRoll: endingRollApi,
    battleResult: showBattleResult,
    /* 79차 — 전투 결과 요약 모달(모달 잠금 · 원군 선택 · 자동전투) 테스트·디버깅용 */
    battleSummary: {
      locked: function () { return isModalLocked(); },
      dismiss: dismissModal,
      close: closeModal,
      report: function () { return (battle && battle._report) || lastBattleReport; },
      open: function (b, res) {
        var out = res || { prisoners: [], wounded: null, reinforce: null, ambush: null };
        cacheResultOnBattle(b, out);
        showCachedBattleResult(b, function () { if (battle === b) closeBattle(); });
      },
      autoSortie: autoSortieBattle,
      defenseAlert: beginAIBattle,
      candidates: preBattleCandidates,
      reinfHtml: reinfHtml,
      /* 80차 — 포로 순차 처분 · 방어전 후퇴 (테스트·디버깅용) */
      captiveState: captiveQueueState,
      captiveNext: captiveNext,
      captiveMs: CAPTIVE_NEXT_MS,
      retreatCandidates: retreatCandidates
    },
    /* 지도 길목 이동 연출 (51차 — 테스트·디버깅용) */
    mapFx: {
      play: mapMarchFx,
      road: roadGeom,
      ms: function () { return MOVEFX_MS; },
      last: function () { return lastMarch; }
    },
    /* 공격 결과 큰 창 (테스트·디버깅용) */
    strike: {
      card: showStrikeCard,
      close: closeBattleResult,
      open: isStrikeOpen,
      /* 1초 자동 닫힘 (테스트·디버깅용) — 걸린 타이머가 있는지, 몇 ms 인지 */
      ms: function () { return STRIKE_AUTOCLOSE_MS; },
      pending: function () { return !!strikeTimer; },
      clearTimer: clearStrikeTimer,
      banner: strikeBanner,
      hideBanner: hideStrikeBanner,
      last: function () { return battle ? battle.lastAtk : null; },
      seq: function () { return strikeShownSeq; }
    },
    exit: askExit,
    exitNow: exitToStart,
    /* 숨기기·닫기 순간에 부르는 저장 */
    saveResume: saveResume,
    bgm: function () { return SG3BGM; },
    /* BGM 테마 바꾸기 (지도=map 은 계절 선율) — 테스트·디버깅용 */
    theme: function (t) { bgmTheme(t); },
    /* 지금 고른 성 — 테스트가 다음 성 순환을 확인할 때 쓴다 */
    selected: function () { return selCity; },
    /* 화면 모드 (테스트·디버깅용) */
    layout: function () { return { wide: wide, rot: rot, wcat: wcat, pc: isPcDesktop(), land: isLandscapeScreen() }; },
    /* 83차 H2 — 「다음 달로 ▶」 확인 창·연타 잠금·안내 문구 (테스트·디버깅용) */
    turnConfirm: {
      enabled: function () { return turnConfirmEnabled(); },
      set: function (on) { return setTurnConfirm(on); },
      lockMs: function () { return TURN_LOCK_MS; },
      locked: function () { return turnLocked(); },
      reset: function () { resetTurnLock(); },
      advance: advanceTurnNow
    },
    guide: {
      active: function () { return guideEl ? guideEl.textContent : null; },
      queued: function () { return guideQueue.slice(); },
      done: function () { return guideDone; },
      key: GUIDE_KEY,
      next: showGuideNext,
      hide: hideGuideToast
    },
    /* 84차 — 군사의 조언 (첫 플레이 안내) 테스트·디버깅용 */
    advisorGuide: {
      state: function () { var d = advLoad(); return { step: d.step, done: d.done, battle: d.battle, hidden: d.hidden }; },
      steps: ADV_STEPS,
      render: renderAdvisorGuide,
      trigger: advTrigger,
      reset: advisorGuideReset,
      hide: hideAdvisorGuide,
      visible: function () { var el = $('advguide'); return !!(el && !el.classList.contains('hidden')); },
      pendingDeaths: showPendingDeaths,
      pendingRebellions: showPendingRebellions
    },
    /* 93차 → 95차 — ☰ 메뉴 '조언 확인 — 주요(기본) / 전체 / 끔' (localStorage: samgukji3_advisor_confirm)
       · 95차 — 타국 전쟁 연출 토글: localStorage samgukji3_ai_war_anim (기본 켜짐) */
    /* 지도 타국 전쟁 연출 (95차 — 테스트·디버깅용) */
    aiWar: {
      KEY: AIWAR_KEY,
      ms: function () { return AIWAR_MS; },
      max: function () { return AIWAR_MAX; },
      enabled: aiWarEnabled,
      set: setAiWar,
      toggle: function () { return setAiWar(!aiWarOn); },
      play: aiWarPlay,
      next: aiWarNext,
      end: aiWarEndAll,
      fromState: aiWarFromState,
      label: aiWarLabel,
      active: function () { return !!aiWarState; },
      state: function () {
        var s = aiWarState;
        if (!s) return null;
        var cur = s.list[s.idx] || null;
        return { idx: s.idx, total: s.total, played: s.list.length, overflow: s.overflow, summary: s.summary,
          cur: cur, label: aiWarLabel(cur) };
      },
      layer: function () { var g = $('aiwarfx'); return g ? g.innerHTML : ''; },
      /* 101차 — 말 탄 장군(기병) 연출 (테스트·디버깅용) */
      moveMs: function () { return AIWAR_MOVE_MS; },
      rafActive: function () { return !!aiWarRaf; },
      rider: function () {
        var g = $('aiwarfx');
        if (!g) return null;
        var r = g.querySelector('[data-awrider="1"]');
        if (!r) return null;
        var bd = r.querySelector('[data-awbadge="1"]');
        var bt = bd ? bd.querySelector('.aw-badge-txt') : null;
        var body = r.querySelector('.aw-rider-body');
        var ds = g.querySelectorAll('.aw-dust-c');
        var dn = 0, i;
        for (i = 0; i < ds.length; i++) { if (parseFloat(ds[i].getAttribute('opacity') || '0') > 0) dn++; }
        var cl = g.querySelector('[data-awclash]');
        return {
          dir: r.getAttribute('data-awdir') || '',
          t: parseFloat(r.getAttribute('data-awt') || '0'),
          transform: r.getAttribute('transform') || '',
          badge: bt ? (bt.textContent || '') : '',
          badgeTransform: bd ? (bd.getAttribute('transform') || '') : '',
          bodyTransform: body ? (body.getAttribute('transform') || '') : '',
          dust: dn,
          hit: !!(cl && cl.getAttribute('class') && cl.getAttribute('class').indexOf('hit') >= 0),
          raf: !!aiWarRaf
        };
      },
      /* 102차 — 수동 넘김 여부(항상 false: 자동으로 넘어가지 않는다) */
      autoAdvance: false,
      banner: function () {
        var b = $('aiwarban');
        if (!b || b.className.indexOf('hidden') >= 0) return null;
        var sk = b.querySelector('.awb-skip'), nx = b.querySelector('.awb-next');
        return { text: (b.querySelector('.awb-txt') || {}).textContent || '', counter: (b.querySelector('.awb-n') || {}).textContent || '',
          cls: b.className, skip: !!sk, next: !!nx,
          skipTxt: sk ? (sk.textContent || '') : '', nextTxt: nx ? (nx.textContent || '') : '' };
      },
      /* 100차 — 타국 전쟁 결과 창 (102차부터 수동 넘김: 자동 넘김 시간 없음 = 0) */
      resMs: function () { return 0; },
      resActive: function () { return !!aiWarResState; },
      resNext: aiWarResNext,
      resSkip: aiWarResSkip,
      resState: function () {
        var s = aiWarResState;
        if (!s) return null;
        return { idx: s.idx, total: s.list.length, cur: s.list[s.idx] || null };
      },
      resCard: function () {
        var el = $('aiwarres');
        if (!el || el.className.indexOf('show') < 0) return null;
        var q = function (sel) { var x = el.querySelector(sel); return x ? x.textContent : ''; };
        var card = el.querySelector('.awr-card');
        return { count: q('[data-awr-count]'), from: q('[data-awr-from]'), to: q('[data-awr-to]'),
          atk: q('[data-awr-atk] .awr-badge'), atkRuler: q('[data-awr-atk] .awr-ruler'),
          def: q('[data-awr-def] .awr-badge'), defRuler: q('[data-awr-def] .awr-ruler'),
          verdict: q('[data-awr-verdict]'), sub: q('[data-awr-sub]'),
          result: card ? card.getAttribute('data-awr-result') : '', text: el.textContent,
          nextTxt: q('[data-awr-next]'), skipTxt: q('[data-awr-skip]'),
          hasNext: !!el.querySelector('[data-awr-next]'), hasSkip: !!el.querySelector('[data-awr-skip]'),
          progress: !!el.querySelector('[data-awr-prog]') };
      }
    },
    /* 100차 — 영토 색 전환 애니메이션 (테스트·디버깅용) */
    terrFx: {
      ms: function () { return TERR_ANIM_MS; },
      state: function (name) {
        if (name) { var f = TERR_FX[name]; if (!f) return null; return { state: f.state, from: f.from, to: f.to, ms: f.ms, elapsed: Math.max(0, Date.now() - f.t0) }; }
        var out = {};
        Object.keys(TERR_FX).forEach(function (n) { var q = TERR_FX[n]; out[n] = { state: q.state, from: q.from, to: q.to, ms: q.ms }; });
        return out;
      },
      hold: function () { return JSON.parse(JSON.stringify(TERR_HOLD)); },
      animate: function (name, from, to) { return terrFxStart(name, from, to, TERR_ANIM_MS); },
      rings: function () { var g = $('terrfx'); return g ? g.querySelectorAll('circle.terr-ring').length : 0; },
      reset: terrFxReset
    },
    /* 100차 — 3단계 소리 모드(🔊 소리 · 📳 진동 · 🔇 무음) 테스트·디버깅용 */
    soundMode: {
      KEY: 'samgukji3_sound_mode',
      mode: function () { return SG3BGM.mode(); },
      icon: function () { return SG3BGM.icon(); },
      cycle: cycleSoundMode,
      set: function (m) { var r = SG3BGM.setMode(m); updateBgmBtn(); return r; },
      modalSfx: modalSfx,
      play: function (kind, n) { sfx(kind, n); },
      vibLog: function () { return SG3BGM.vibLog(); },
      clearVibLog: function () { SG3BGM.clearVibLog(); },
      sfxLog: function () { return SG3BGM.sfxLog(); },
      clearSfxLog: function () { SG3BGM.clearSfxLog(); }
    },
    /* 92차 — 명령 실행 전 군사·참모 조언 확인 (테스트·디버깅용) */
    advisorConfirm: {
      KEY: ADVC_KEY,
      modes: ADVC_MODES,
      label: function (m) { return ADVC_LABEL[m || advConfMode()]; },
      desc: function (m) { return ADVC_DESC[m || advConfMode()]; },
      mode: advConfMode,
      setMode: advConfSetMode,
      cycle: advConfCycle,
      enabled: advConfEnabled,
      majorKinds: ADVC_MAJOR,
      speaker: function (cityName) { return advConfSpeaker(cityName); },
      preview: function (kind, ctx) {
        var sp = advConfSpeaker((ctx && ctx.city) || selCity);
        if (!sp) return null;
        return advConfBuild(kind, ctx || {}, sp);
      },
      last: function () { return advConfLast; },
      adjust: advConfAdjust,
      bandOf: advConfBand,
      confirm: advConfirm
    },
    /* 92차 — 수확 안내 창 (배치·검증용) */
    harvest: { show: showHarvestNotice, html: harvestNoticeHtml },
    fmtPop: function (n) { return fmtPop(n); },
    help: function () { showHelp(); },
    setRot: function (on) { rot = (isPcDesktop() || isLandscapeScreen()) ? false : !!on; applyLayout(); if (st) renderPanel(); },
    toggleRot: toggleRot,
    cat: function (k) { wcat = k; renderPanel(); },
    wideAct: function (a) { wideAct(a); },
    /* 태수 · 참모 · 포로 · 도시 정보 */
    governor: function (n) { var c = st && st.cities[n || selCity]; return c ? c.gov : null; },
    advisors: function () { return SG3Engine.advisorOf(st, selCity); },
    advice: function () { return SG3Engine.advice(st, selCity); },
    cityDetail: showCityDetail,
    prisoners: showPrisoners,
    /* 68차 — 세력 정보 · 관직 · 설전 3합 */
    factionInfo: showFactionInfo,
    office: showOffice,
    debateState: function () { return debate; },
    startDebate: startDebate,
    pending68: showPending68,
    /* 보물 (테스트·디버깅용) */
    treasureDex: showTreasureDex,
    recruit: showRecruit,
    /* 훈련·징병 결과 창 (52차, 테스트·디버깅용) — detail 이 있으면 창을 띄운다 */
    trainWin: trainRecruitWin,
    reward: showReward,
    treasures: function (n) { return st ? SG3Engine.treasuresOf(st, n) : []; },
    vault: function () { return st ? SG3Engine.vaultOf(st) : []; },
    treasureDoc: function () { return st ? SG3Engine.treasureDoc(st) : []; },
    /* 태수 위임 (테스트·디버그용) */
    delegation: function (cityName) { showDelegation(cityName); },
    delegations: function () { return SG3Engine.delegationsOf(st); },
    delegTag: function (n) { return SG3Engine.delegTag(st, st.cities[n || selCity]); },
    editing: function () { return dgEdit; },
    cats: function () {
      return CMDCATS.map(function (w) { return { k: w.k, n: w.n }; });
    },
    terr: function (name) { return terrOf(name); },
    hit: function (x, y) { return terrHit(x, y); },
    season: seasonOf,
    /* 시작 화면 — menu / newgame / custom / slots (테스트·딥링크용)
       56차 — newgame 은 항상 1단계(시나리오 선택)부터 */
    start: function (k) { startScreen = k || 'menu'; if (startScreen === 'newgame') newGameStep = 1; if (startScreen === 'hotseat') hsSetup = newHotseatSetup(); renderStart(); return startScreen; },
    startScreen: function () { return startScreen; },
    newGameStep: function () { return newGameStep; },
    /* 저장 칸 (테스트·디버깅용) */
    slots: function () { return SG3Engine.listSaves(); },
    /* 99차 — 패스 앤 플레이(한 폰 2~4인) 테스트·디버깅용 */
    hotseat: {
      on: function () { return isHotseat(); },
      setup: function () { return hsSetup; },
      curtain: function () {
        var el = $('hs-curtain');
        if (!el || el.classList.contains('hidden')) return null;
        return { fid: hsCurtain && hsCurtain.fid, kicker: $('hs-curtain-kicker').textContent, who: $('hs-curtain-who').textContent,
          sub: $('hs-curtain-sub').textContent, seq: $('hs-curtain-seq').textContent, go: $('hs-curtain-go').textContent,
          p: el.getAttribute('data-p'), bg: getComputedStyle(el).backgroundColor };
      },
      go: hsCurtainGo,
      open: openHotseatSetup,
      load: loadHotseatSave,
      turn: hotseatTurnButton,
      label: hotseatTurnLabel,
      saveInfo: function () { return SG3Engine.hotseatSaveInfo(); }
    },
    activeSlot: function () { return activeSlot; },
    setSlot: function (slot) {
      activeSlot = SG3Engine.setActiveSlot(slot);
      if (st) renderTop();
      return activeSlot;
    },
    picker: showSlotPicker,
    saveTo: saveToSlot,
    loadSlot: loadSlot,
    gallery: function () { return { open: openGallery, state: gal }; },
    /* 역사 이벤트 (테스트·딥링크용) */
    events: function () { return { pending: SG3Engine.pendingHistory(st), done: st ? SG3Engine.histDone(st) : {} }; },
    showEvents: showPendingEvents,
    eventStory: showHistoryStory,
    glory: openGlory,
    customs: function () { return SG3Engine.customs(); },
    draft: function () { return cdraft; },
    setDraft: function (p) {
      if (!cdraft) cdraft = newDraft();
      Object.keys(p || {}).forEach(function (k) { cdraft[k] = p[k]; });
      return cdraft;
    },
    /* 터치 드래그 스크롤 (회전 모드) — 테스트가 같은 핸들러를 직접 부를 수 있게 노출 */
    touchScroll: {
      start: tsStart, move: tsMove, end: tsEnd, click: tsClick, wheel: tsWheel,
      dragging: function () { return !!tsDrag; },
      blocked: function () { return tsBlockUntil > 0; }
    },
    /* ▲▼ 스크롤 버튼 (회전 모드) — 테스트가 직접 부를 수 있게 노출 */
    rotScroll: {
      sync: syncRotScroll,
      jump: tsJump,
      pair: function (k) { return pairCache[k] || null; },
      shown: function (k) { var p = pairCache[k]; return !!(p && p.box.classList.contains('on')); },
      scrollable: function (node) { var e = tsScrollable(node); return e ? (e.attrs && e.attrs.id) || e.id || null : null; },
      target: function (k) {
        var cfg = rotCfg(k), el = cfg && $(cfg.sel);
        var node = el ? rotJumpNode(k, el) : null;
        return node ? nodeOffsetIn(el, node) : 0;
      }
    },
    /* 장수 목록 표 ◀▶ 좌우 스크롤 버튼 — 테스트가 시간을 직접 넘기며 확인한다 */
    otScroll: {
      wrap: otWrapEl,
      sync: otSync,
      move: otMove,
      tap: otTap,
      press: function (dir) {
        var mb = $('m-body'), btn = null;
        if (mb) Array.prototype.forEach.call(mb.querySelectorAll('[data-otnav]'), function (b) {
          if (!btn && parseInt(b.getAttribute('data-otnav'), 10) === dir) btn = b;
        });
        otHoldStart(dir, btn);
        return !!otHold;
      },
      release: otHoldStop,
      pending: function () { return !!otHold; },
      holding: function () { return !!(otHold && otHold.fired); },
      held: function () { return !!(otHold && otHold.btn && otHold.btn.classList && otHold.btn.classList.contains('held')); },
      muted: function () { return otHoldMuteUntil > 0 && Date.now() < otHoldMuteUntil; },
      delay: function () { return OT_HOLD_DELAY; },
      tick: function () { return OT_HOLD_TICK; },
      speed: function () { return OT_HOLD_SPEED; }
    },
    /* ⚔️ 칼 교차 연출 (테스트·디버깅용) */
    clash: clashAt,
    clashSync: clashSync,
    clashAll: clashAll,
    /* 56차 — ⚡ 자동전투 전환 (테스트·디버깅용) */
    autoBattle: {
      on: function () { return autoBattle; },
      ms: function () { return AUTO_STEP_MS; },
      pending: function () { return !!autoTimer; },
      ticks: function () { return autoTicks; },
      stop: autoStop,
      tick: autoTick,
      btn: function () { return $('bt-auto'); }
    },
    /* 71차 — 중앙 결과 팝업 · 수치 반짝임 · 달 넘김 피드백 (테스트·디버깅용) */
    actionPop: {
      show: showActionPop,
      dismiss: dismissActionPop,
      showing: function () { var e = $('actionpop'); return !!(e && !e.classList.contains('hidden')); },
      last: function () { return actionPopCur; },
      ms: function () { return ACTIONPOP_MS; },
      outMs: function () { return ACTIONPOP_OUT_MS; }
    },
    statFlash: { apply: flashStatChg, ms: function () { return STATFLASH_MS; } },
    monthFx: { last: function () { return monthFxLast; }, ms: function () { return MONTHBANNER_MS; } },
    afterAction: afterAction,
    /* 출진 오프닝 컷인 (테스트·디버깅용) — 탭/함수로 즉시 스킵 */
    cutin: {
      active: cutinActive,
      skip: function () { return finishCutin(true); },
      line: function () { return cutinState ? cutinState.line : ''; },
      ms: function () { return CUTIN_MS; },
      show: startCutin
    },
    /* 77차 — 같이하기(mp.js)가 ui.js 내부 함숩를 쓰는 통로 */
    mp: {
      state: function () { return st; },
      setState: function (obj) { st = obj; },
      startScreen: function () { return startScreen; },
      renderStart: renderStart,
      startTop: startTop,
      wireStartTop: wireStartTop,
      begin: function (obj) { st = obj; activeSlot = 0; beginGame(); },
      commit: function () { renderAll(); saveGame(true); },
      renderAll: renderAll,
      applyRemote: function () { renderAll(); },
      toast: toast,
      esc: esc,
      por: por,
      fmt: fmt,
      setMonthBefore: function () { monthBefore = factionGF(); },
      monthChanged: function (y, m) { toast('📅 ' + y + '년 ' + m + '월 — 새 달이 시작되었다.'); },
      afterMonth: function (prevY, prevM, evs) {
        renderAll();
        renderLegend();
        if (evs && evs.length) evs.forEach(function (t, i) { setTimeout(function () { toast(t); }, i * 420); });
        monthFeedback();
        var tail = function () { afterTurnTail(); };
        if (showPending68(function () { if (!showPendingEvents(tail)) tail(); })) return;
        if (!showPendingEvents(tail)) tail();
      },
      ended: function (obj) {
        if (!obj || !obj.ended || mpEndedShown === obj.ended) return;
        mpEndedShown = obj.ended;
        if (obj.ended === 'win') {
          var alive = SG3Engine.aliveFactions(obj);
          var winF = alive.length === 1 ? obj.factions[alive[0].id] : null;
          if (winF && winF.id === obj.playerFaction) { showEnding(); return; }
          openModal('천하통일', '<div class="sub" style="padding:12px 0;text-align:center">★★★ ' + esc(winF ? winF.name : '') +
            '군이 천하를 평정했다 ★★★</div>', [{ label: '확인' }], true);
        } else {
          openModal('멸망', '<div class="sub" style="padding:12px 0;text-align:center">세력이 멸망했다… 다른 군주의 활약을 지켜보자.</div>',
            [{ label: '확인' }], true);
        }
      }
    }
  };
  window.UI = UI;

  /* 71차 — 누르는 느낌: 버튼·명령·장수 카드 등에 가벼운 클릭음 (🔇 이면 bgm.sfx 가 조용히 무시) */
  function tapHitOf(t) {
    var n = t;
    while (n && n.tagName) {
      var tg = String(n.tagName).toLowerCase();
      if (n.classList && n.classList.contains('sortchk')) return null;   /* 정렬 체크는 자체 step 소리 */
      if (tg === 'button' || tg === 'summary') return n;
      if (n.classList && (n.classList.contains('cmd') || n.classList.contains('wbtn') ||
          n.classList.contains('wcat') || n.classList.contains('officer') ||
          n.classList.contains('crewrow') || n.classList.contains('apbtn') ||
          n.classList.contains('trebtn') || n.classList.contains('hireb') ||
          n.classList.contains('dipopt') || n.classList.contains('gal-card') ||
          n.classList.contains('scard') || n.classList.contains('fcard') ||
          n.classList.contains('slotcard') || n.classList.contains('revopt') ||
          n.classList.contains('taxline') || n.classList.contains('delegchip') ||
          n.classList.contains('ttag') || n.classList.contains('dbcard') ||
          n.classList.contains('devlv'))) return n;
      n = n.parentNode;
    }
    return null;
  }
  function wireTapSfx() {
    if (typeof document === 'undefined' || !document.addEventListener) return;
    document.addEventListener('pointerdown', function (ev) {
      try {
        var hit = tapHitOf(ev && ev.target);
        if (!hit) return;
        if (hit.disabled) return;
        if (hit.getAttribute && hit.getAttribute('disabled') !== null) return;
        sfx('click');
      } catch (e) { /* 무시 */ }
    }, true);
  }

  initRot();
  wireQuickbar();
  wireTapSfx();

  function boot() {
    bgmInit();
    /* 1시간 안에 나갔던 판이 있으면 첫 화면을 건너뛰고 그 자리로 돌아간다 */
    var r = autoResume();
    if (r === 'map' || r === 'battle') return;
    /* 77차 — 같이하기 공유 링크(?room=XXXX)로 들어오면 바로 그 방에 참가한다 */
    if (window.SG3MP && typeof location !== 'undefined' && /[?&]room=[A-Za-z0-9]{4,8}/.test(location.search || '')) {
      startScreen = 'multi';
      renderStart();
      try { SG3MP.handleUrl(); } catch (e) { /* 무시 */ }
      return;
    }
    renderStart();
  }

  document.addEventListener('DOMContentLoaded', boot);
  if (document.readyState !== 'loading') { boot(); }

  /* 83차 H1 — 화면 크기·기기 방향이 바뀔 때:
     실제 가로↔세로 전환이면 90° 회전 상태를 자동 해제하고, 시작 화면의 🔄 버튼도 다시 그린다. */
  function onViewportChange() {
    var v = viewportSize();
    var land = v.w > v.h;
    var flipped = (lastViewportLand !== null && land !== lastViewportLand);
    if (flipped && rot) {
      rot = false;
      try { localStorage.setItem(ROT_KEY, '0'); } catch (e) { /* 무시 */ }
    }
    var was = wide;
    applyLayout();
    if (st) { applyView(); if (was !== wide) renderPanel(); }
    if (battle) fitBattleLater();
    var sEl = $('start');
    if (flipped && sEl && !sEl.classList.contains('hidden')) {
      try { renderStart(); } catch (e) { /* 무시 */ }
    }
  }
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);
})();
