/* ============================================================
   삼국지 : 패자의 길 — BGM (Web Audio API 자체 신디사이저)
   외부 음원·네트워크 없이 5음계(펜타토닉)로 동양풍 배경음악을 만든다.
   상황이 바뀌면 setTheme() 으로 부드럽게 갈아탄다 — 테마 6종.
     · title   시나리오·군주 선택 : 느린 저음 베이스 + 장중한 종·금관
     · map     전략맵·내정        : **계절마다 다르다** — setSeason(월) 로 봄·여름·가을·겨울 선율
                 봄 = 밝은 피리와 종 / 여름 = 활기찬 비파와 북 / 가을 = 낮고 쓸쓸한 피리 / 겨울 = 드문 종과 긴 여운
     · battle  전투               : 북·금관·빠른 선율
     · duel    일기토             : 날 선 쟁·비파 + 긴박한 북 연타
     · victory 승리·천하통일       : 높은 금관·종 화음의 개선가
     · crisis  주민반란·위기       : 낮은 북 + 불규칙 긴장 음형
   효과음 — step·attack·arrow·fire·gate·duel·win·lose + **ok(성공) · fail(실패)**.
   71차 — work(내정) · coin(금전) · drum(징병/훈련) · fanfare(등용/성공) · harvest(쌀 수확) ·
          turn(월 진행) · click(UI 클릭) 추가, SFX 볼륨 0.5 → 0.95 + 컴프레서.
   AudioContext 가 없는 기기(iPhone 웹뷰 등)에서는 조용히 비활성.

   ── 50차: 방법 2 동양풍 오케스트라 BGM 탑재 (HTML5 <audio loop>) ──
     · 지도·내정 화면(map 테마)은 mp3 트랙을 낸다 — 보유 성 3개 이하 = bgm_small.mp3,
       4개 이상 = bgm_grand.mp3 (setCities(n) 으로 자동 전환).
     · 승리·위기·첫 화면은 기존 Web Audio 신디사이저를 그대로 쓴다.

   ── 58차: 동양풍 오리지널 3곡으로 교체 + 전투 트랙 ──
     · small·grand 를 자체 제작 오리지널 곡(96k 모노)으로 갈고, 전투(battle 테마)에 bgm_battle.mp3 를 새로 붙였다.
     · 전투에 들어가면 bgm_battle.mp3 가 loop 재생되고, 전투가 끝나 지도·내정으로 돌아오면
       다시 보유 성 수에 맞는 bgm_small.mp3 / bgm_grand.mp3 로 넘어간다.
     · 일기토(duel)는 트랙을 끊지 않는다 — bgm_battle.mp3 는 그 자리에서 이어 흐르고
       (음량만 TRACK_VOL_DUCK 으로 낮춘다) 그 위에 신디사이저 결투 연주(쟁·비파·북 연타)가 얹힌다.
       그래서 일기토를 마치고 전투로 돌아와도 곡이 처음으로 되감기지 않는다.
     · <audio> 를 못 쓰는 기기에서는 전투도 예전처럼 신디사이저 battle 테마로 난다.
     · <audio> 는 사용자의 첫 터치(제스처) 뒤에만 재생을 시작한다 — unlock() 이 매 제스처마다 부른다.
     · 🔊/🔇 토글(on/off)은 트랙과 신디사이저 모두에 적용된다. 효과음은 Web Audio 쪽이라
       <audio> 와 상관없이 그대로 공존한다.
     · <audio> 를 못 쓰는 환경(테스트 스텁 등)에서는 map 도 예전처럼 신디사이저로 낸다.
   ============================================================ */
var SG3BGM = (function () {
  'use strict';

  var KEY = 'samgukji3_bgm';
  /* 100차 — 3단계 소리 모드: sound(🔊 소리) · vibrate(📳 진동) · mute(🔇 무음) */
  var MODE_KEY = 'samgukji3_sound_mode';
  var MODES = ['sound', 'vibrate', 'mute'];
  var MODE_ICON = { sound: '🔊', vibrate: '📳', mute: '🔇' };
  var MODE_LABEL = { sound: '소리', vibrate: '진동', mute: '무음' };
  var mode = 'sound';
  var VOL = 0.20;                        // 기본 음량 (75차 — MP3·효과음에 뭍히지 않게 0.34 → 0.20)
  var STEP = { title: 0.60, map: 0.46, battle: 0.155, duel: 0.135, victory: 0.30, crisis: 0.34 };
  /* 계절 — map 테마의 선율·음색·빠르기를 바꾼다 (0 봄 · 1 여름 · 2 가을 · 3 겨울) */
  var SEASON_NAME = ['봄', '여름', '가을', '겨울'];
  var SEASON_STEP = [0.46, 0.40, 0.50, 0.58];
  var SEASON_ALIAS = { map_spring: 0, map_summer: 1, map_autumn: 2, map_winter: 3 };
  var PENTA = [0, 2, 4, 7, 9];           // D 펜타토닉 (D E F# A B)
  var ROOT = 146.83;                     // D3

  /* ---------- 32스텝 선율 (값 = 음계 도수, null = 쉼) ---------- */
  /* 장엄하고 서사적인 오프닝 — 길게 끄는 음과 낮은 베이스 */
  var TITLE_LEAD = [
    0, null, null, null, 2, null, null, null, 3, null, 2, null, 0, null, null, null,
    2, null, null, null, 4, null, 3, null, 5, null, 4, null, 3, null, null, null
  ];
  /* 계절별 지도 선율 4종 — setSeason(월) 이 고른다 */
  var MAP_SPRING = [
    7, null, 9, 10, null, 9, null, 7,
    null, 5, 7, null, 9, null, null, null,
    10, null, 12, 10, null, 9, null, 7,
    5, null, 7, null, 4, null, null, null
  ];
  var MAP_SUMMER = [
    5, 7, 9, 7, 10, 9, 7, 5,
    7, 9, 10, 12, 10, 9, 7, 9,
    5, 7, 9, 7, 5, 4, 5, 7,
    9, 10, 9, 7, 5, null, null, null
  ];
  var MAP_AUTUMN = [
    4, null, 5, null, 4, 2, null, 0,
    null, 4, null, 5, 7, null, 5, null,
    4, null, 2, null, 0, null, null, 2,
    4, null, 2, 0, null, null, null, null
  ];
  var MAP_WINTER = [
    0, null, null, null, null, null, 2, null,
    null, null, null, null, 4, null, null, null,
    2, null, null, null, null, null, 0, null,
    null, null, -1, null, null, null, null, null
  ];
  var MAP_SEASON_LEAD = [MAP_SPRING, MAP_SUMMER, MAP_AUTUMN, MAP_WINTER];
  /* 지금 계절의 지도 선율 */
  function mapLead() { return MAP_SEASON_LEAD[season]; }
  /* 빠른 금관 선율 — 전투 */
  var BATTLE_LEAD = [
    0, null, 2, 4, 5, null, 4, 2,
    0, null, 2, 4, 7, null, 5, 4,
    5, null, 7, 9, 7, null, 5, 4,
    2, 4, 5, 7, 5, 4, 2, 0
  ];
  /* 날카롭게 몰아치는 결투 선율 — 일기토 */
  var DUEL_LEAD = [
    5, 4, 5, 7, 5, 4, 2, 4,
    5, 4, 5, 7, 9, 7, 5, 4,
    2, 4, 5, 7, 5, 4, 2, 0,
    2, 4, 5, 4, 2, 0, null, null
  ];
  /* 밝게 뻗어나가는 개선가 — 승리·천하통일 */
  var VICTORY_LEAD = [
    5, 7, 9, null, 10, 9, 7, null,
    9, 10, 12, null, 11, 10, 9, null,
    7, 9, 10, null, 12, null, 11, null,
    10, 9, 7, null, 9, null, null, null
  ];
  /* 어둡고 불규칙한 경고 음형 — 민란·위기 */
  var CRISIS_LEAD = [
    0, null, 1, null, 0, null, null, 2,
    1, null, 0, null, null, 1, null, null,
    0, null, 1, 0, null, 2, null, null,
    1, null, 0, null, 2, 1, null, null
  ];

  var on = true;
  var ctx = null, master = null, noiseBuf = null;
  var theme = 'map';
  var season = 0;                        // 0 봄 · 1 여름 · 2 가을 · 3 겨울
  var step = 0, nextAt = 0, timer = null;

  /* ---------- 오케스트라 트랙 (mp3 · HTML5 <audio loop>) ----------
     내정·지도 = 보유 성 수 <=3 small / >=4 grand · 전투 = battle (58차).
     일기토(duel)는 전투 트랙(battle)을 그대로 이어 두고 음량만 낮춘다 — 곡이 끊기지 않는다. */
  var TRACK = { small: 'bgm_small.mp3', grand: 'bgm_grand.mp3', battle: 'bgm_battle.mp3' };
  var TRACK_VOL = 0.20;                  /* 75차 — BGM 기본 음량 0.55 → 0.20 (효과음이 묻히지 않게 약 1/3 수준) */
  var TRACK_VOL_DUCK = 0.09;             /* 일기토 동안 전투 트랙을 낮추는 음량 */
  /* 75차 — 효과음 오디오 더킹: 효과음이 날 때 BGM 을 DUCK_RATIO 까지 낮춤 뒤 DUCK_HOLD_MS + DUCK_FADE_MS 에 걸쳐 부드럽게 되돌린다 */
  var DUCK_RATIO = 0.35;
  var DUCK_HOLD_MS = 820;
  var DUCK_FADE_MS = 300;
  var DUCK_STEP_MS = 60;
  var duckActive = false, duckElapsed = 0, duckTimer = null;
  var TRACK_THEMES = { map: 1, battle: 1, duel: 1 };   /* mp3 트랙을 쓰는 테마 */
  var cities = 0;
  var audio = null, audioKind = '', audioBroken = false, audioPlaying = false;
  function audioEl() {
    if (audio) return audio;
    if (audioBroken) return null;
    try {
      var a = null;
      if (typeof document !== 'undefined' && document && document.createElement) a = document.createElement('audio');
      else if (typeof Audio !== 'undefined') a = new Audio();
      if (!a || typeof a.play !== 'function' || typeof a.pause !== 'function') { audioBroken = true; return null; }
      try { a.loop = true; } catch (e) { /* 무시 */ }
      try { a.preload = 'auto'; } catch (e) { /* 무시 */ }
      try { if (a.setAttribute) a.setAttribute('loop', ''); } catch (e) { /* 무시 */ }
      audio = a;
      return audio;
    } catch (e) { audioBroken = true; return null; }
  }
  function audioSupported() { return !!audioEl(); }
  /* 전투·일기토 = battle 트랙 / 내정·지도 = 보유 성 3개 이하 small, 4개 이상 grand */
  function wantKind() {
    if (theme === 'battle' || theme === 'duel') return 'battle';
    return cities >= 4 ? 'grand' : 'small';
  }
  /* 일기토 동안은 낮게 — 전투로 돌아오면 제 음량으로 */
  function trackVolFor(t) { return t === 'duel' ? TRACK_VOL_DUCK : TRACK_VOL; }
  /* 더킹 중에는 현재 시간(duckElapsed)에 맞는 음량 — 아니면 테마 기본 음량 */
  function duckVolumeAt(el) {
    var base = trackVolFor(theme);
    if (el < DUCK_HOLD_MS) return base * DUCK_RATIO;
    if (el < DUCK_HOLD_MS + DUCK_FADE_MS) {
      return base * (DUCK_RATIO + (1 - DUCK_RATIO) * ((el - DUCK_HOLD_MS) / DUCK_FADE_MS));
    }
    return base;
  }
  function applyTrackVol() {
    if (!audio) return;
    try { audio.volume = duckActive ? duckVolumeAt(duckElapsed) : trackVolFor(theme); } catch (e) { /* 무시 */ }
  }
  function stopDuck() {
    duckActive = false; duckElapsed = 0;
    if (duckTimer) { try { if (typeof clearTimeout === 'function') clearTimeout(duckTimer); } catch (e) { /* 무시 */ } duckTimer = null; }
  }
  /* <audio> 트랙 더킹 — 60ms 씪을 잟아 부드럽게 낮쳤다가 되돌린다 (가짜 시계 테스트에서도 그대로 동작) */
  function duckStep() {
    duckTimer = null;
    if (!duckActive) return;
    duckElapsed += DUCK_STEP_MS;
    if (audio) { try { audio.volume = Math.max(0, Math.min(1, duckVolumeAt(duckElapsed))); } catch (e) { /* 무시 */ } }
    if (duckElapsed >= DUCK_HOLD_MS + DUCK_FADE_MS) { duckActive = false; applyTrackVol(); return; }
    try {
      if (typeof setTimeout === 'function') duckTimer = setTimeout(duckStep, DUCK_STEP_MS);
      else { duckActive = false; applyTrackVol(); }
    } catch (e) { duckActive = false; applyTrackVol(); }
  }
  /* 신디사이저 BGM 더킹 — master.gain 을 잠시 낮췄다가 되돌리는 스케줄 (트랙을 쓰는 테마에서는 소용없다) */
  function duckSynth() {
    if (!ctx || !master) return;
    try {
      var g = master.gain, t = now();
      var cur = (typeof g.value === 'number' && g.value > 0.001) ? g.value : VOL;
      if (g.cancelScheduledValues) g.cancelScheduledValues(t);
      if (g.setValueAtTime) g.setValueAtTime(cur, t);
      if (g.linearRampToValueAtTime) {
        g.linearRampToValueAtTime(Math.max(0.03, VOL * DUCK_RATIO), t + 0.04);
        g.linearRampToValueAtTime(VOL, t + (DUCK_HOLD_MS + DUCK_FADE_MS) / 1000);
      }
    } catch (e) { /* 무시 */ }
  }
  /* 효과음 하나가 날 때마다 BGM 을 잠시 낮춘다 (오디오 트랙 + 신디 양쪽) */
  function duckBgm() {
    duckActive = true; duckElapsed = 0;
    if (audio && audioPlaying) { try { audio.volume = Math.max(0, Math.min(1, duckVolumeAt(0))); } catch (e) { /* 무시 */ } }
    if (!duckTimer) {
      try { if (typeof setTimeout === 'function') duckTimer = setTimeout(duckStep, DUCK_STEP_MS); } catch (e) { /* 무시 */ }
    }
    duckSynth();
  }
  function trackSrc(kind) {
    var a = audioEl();
    if (!a) return '';
    var src = TRACK[kind] || TRACK.small;
    if (audioKind !== kind) {
      audioKind = kind;
      try { a.src = src; } catch (e) { /* 무시 */ }
      try { if (a.setAttribute) a.setAttribute('src', src); } catch (e) { /* 무시 */ }
      try { if (typeof a.load === 'function') a.load(); } catch (e) { /* 무시 */ }
      try { a.currentTime = 0; } catch (e) { /* 무시 */ }
    }
    return src;
  }
  function playTrack(kind) {
    var a = audioEl();
    if (!a) return false;
    trackSrc(kind);
    applyTrackVol();
    audioPlaying = true;
    try {
      var p = a.play();
      /* 자동재생이 막혀 있으면(첫 제스처 전) 거절된다 — 다음 제스처(unlock)에서 다시 시도한다 */
      if (p && typeof p.catch === 'function') p.catch(function () { audioPlaying = false; });
    } catch (e) { audioPlaying = false; return false; }
    return true;
  }
  function startTrack(force) {
    if (!on) return false;
    if (!audioSupported()) return false;
    /* 트랙을 쓰지 않는 테마(승리·위기·첫 화면)에서는 재생하지 않는다 */
    if (!TRACK_THEMES[theme]) return false;
    var kind = wantKind();
    /* 같은 곡이 이미 흐르고 있으면 건드리지 않는다 — 일기토를 오갈 때 곡이 되감기지 않는다 */
    if (!force && audioPlaying && audioKind === kind) { applyTrackVol(); return true; }
    return playTrack(kind);
  }
  function stopTrack() {
    audioPlaying = false;
    stopDuck();
    if (!audio) return;
    try { audio.pause(); } catch (e) { /* 무시 */ }
  }
  /* 보유 성 수 — 지도 화면에서 <=3 small / >=4 grand 로 자동 전환 */
  function setCities(n) {
    var before = wantKind();
    cities = (typeof n === 'number' && isFinite(n)) ? Math.max(0, Math.round(n)) : 0;
    var after = wantKind();
    if (after !== before && theme === 'map' && on && audioSupported()) startTrack(true);
    return after;
  }

  /* ---------- 설정 기억 (100차 — 3단계 소리 모드: sound 🔊 · vibrate 📳 · mute 🔇) ----------
     · samgukji3_sound_mode 에 'sound'|'vibrate'|'mute' 로 저장한다.
     · 예전 samgukji3_bgm('1'/'0')도 함께 갱신해 옛 코드와 호환한다 — 없던 예전 저장값은 '0'이면 mute, '1'이면 sound. */
  function store() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        var m = localStorage.getItem(MODE_KEY);
        if (m === 'sound' || m === 'vibrate' || m === 'mute') mode = m;
        else {
          var v = localStorage.getItem(KEY);
          mode = (v === '0') ? 'mute' : 'sound';
        }
      }
    } catch (e) { /* 무시 */ }
    on = (mode === 'sound');
  }
  function persist() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(KEY, on ? '1' : '0');
        localStorage.setItem(MODE_KEY, mode);
      }
    } catch (e) { /* 무시 */ }
  }
  /* 100차 — 모드 바꾸기: 소리면 BGM·효과음 재생, 진동이면 소리 끄고 가벼운 확인 진동, 무음이면 모두 끔 */
  function setMode(m) {
    if (MODES.indexOf(m) < 0) return mode;
    var wasOn = on;
    mode = m;
    on = (mode === 'sound');
    persist();
    if (mode === 'vibrate') vibDo('light');
    if (on && !wasOn) {
      if (TRACK_THEMES[theme] && audioSupported()) {
        startTrack(false);
        if (theme === 'duel') startSynth();
      } else {
        startSynth();
      }
    } else if (!on) {
      stopSynth();
      stopTrack();
    }
    return mode;
  }
  function cycleMode() {
    var i = MODES.indexOf(mode);
    return setMode(MODES[(i + 1) % MODES.length]);
  }

  /* ---------- 준비 ---------- */
  /* 83차 L4 — 첫 사용자 제스처 전에는 AudioContext 를 만들지 않는다.
     예전에는 첫 화면 그리기만 해도 isSupported() → ensure() 가 AudioContext 를 만들어
     브라우저가 "user gesture 가 있어야 AudioContext 를 시작할 수 있다" 경고를 반복해 냈다.
     이제 생성자는 첫 사용자 제스처(SG3BGM.unlock) 때 한 번만 초기화한다. */
  var userGestured = false;
  var audioCtor = null;
  function getAudioCtor() {
    if (audioCtor !== null) return audioCtor || null;
    try {
      audioCtor = (typeof window !== 'undefined' && window) ? (window.AudioContext || window.webkitAudioContext || null) : null;
    } catch (e) { audioCtor = null; }
    return audioCtor || null;
  }
  function ensure() {
    if (ctx) return ctx;
    if (!userGestured) return null;      /* 83차 L4 — 제스처 전 생성 금지 */
    var AC = getAudioCtor();
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = VOL;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; master = null; }
    return ctx;
  }
  /* 83차 L4 — 지원 여부는 생성자 존재로만 판단한다 (AudioContext 를 만들지 않는다) */
  function isSupported() { return !!getAudioCtor() || audioSupported(); }
  function hasAudioContext() { return !!ctx; }

  /* 안드로이드 웹뷰는 사용자 제스처 전까지 AudioContext 를 suspended 로 잡아 둔다.
     그래서 '잠금 해제'는 한 번이 아니라 제스처마다 불러 줘야 한다 (ui.js 가 붙인다). */
  function resumeCtx() {
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended' && ctx.resume) {
        var p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
      return true;
    } catch (e) { return false; }
  }
  function unlock() {
    /* 83차 L4 — 첫 사용자 제스처: 이 순간에만 AudioContext 를 초기화한다 (ensure 는 ctx 가 있으면 그대로 돌려준다) */
    userGestured = true;
    if (!on) return false;
    var ac = ensure();
    if (ac) resumeCtx();
    if (TRACK_THEMES[theme] && audioSupported()) {
      startTrack(false);
      /* 일기토는 트랙 위에 결투 신디를 함께 얹는다 */
      if (theme === 'duel' && ac && !timer) startSynth();
      return true;
    }
    if (!ac) return false;
    if (!timer) startSynth();
    return true;
  }

  function now() {
    try { return (ctx && typeof ctx.currentTime === 'number') ? ctx.currentTime : 0; } catch (e) { return 0; }
  }

  /* 도수 → 주파수 (5 = 한 옥타브 위, -5 = 한 옥타브 아래) */
  function f(deg) {
    var oct = Math.floor(deg / 5);
    var i = deg - oct * 5;
    if (i < 0) { i += 5; oct -= 1; }
    return ROOT * Math.pow(2, (PENTA[i] + oct * 12) / 12);
  }

  function noise() {
    if (noiseBuf) return noiseBuf;
    try {
      var len = Math.floor((ctx.sampleRate || 44100) * 0.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { noiseBuf = null; }
    return noiseBuf;
  }

  /* ---------- 악기 ---------- */
  /* 비파·쟁 — 뜯는 소리 */
  function pluck(t, hz, dur, vol) {
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    } catch (e) { /* 무시 */ }
  }
  /* 퉁소·피리 — 느린 관악기 */
  function flute(t, hz, dur, vol) {
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      var lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz * 0.995, t);
      o.frequency.linearRampToValueAtTime(hz, t + 0.12);
      lfo.frequency.setValueAtTime(5.2, t);
      lg.gain.setValueAtTime(hz * 0.007, t);
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.11);
      g.gain.linearRampToValueAtTime(vol * 0.72, t + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
      lfo.start(t); lfo.stop(t + dur + 0.05);
    } catch (e) { /* 무시 */ }
  }
  /* 종 — 맑게 울리는 편종 */
  function bell(t, hz, vol) {
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.6);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 1.7);
    } catch (e) { /* 무시 */ }
  }
  /* 큰 종(범종) — 장중한 울림 */
  function gong(t, hz, vol) {
    try {
      var ratios = [1, 1.01, 1.53, 2.71];
      ratios.forEach(function (mul, k) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(hz * mul, t);
        o.frequency.linearRampToValueAtTime(hz * mul * 0.984, t + 2.4);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * (k === 0 ? 1 : 0.40 / k), t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0004, t + 2.6);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + 2.7);
      });
    } catch (e) { /* 무시 */ }
  }
  /* 낮은 베이스 — 지속음 */
  function drone(t, hz, dur, vol) {
    try {
      [1, 1.5].forEach(function (mul, k) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(hz * mul, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * (k ? 0.55 : 1), t + dur * 0.28);
        g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + dur + 0.05);
      });
    } catch (e) { /* 무시 */ }
  }
  /* 금관·호른 — 장중한 관악 */
  function brass(t, hz, dur, vol) {
    try {
      var o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(hz * 0.992, t);
      o.frequency.linearRampToValueAtTime(hz, t + 0.08);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(4200, hz * 6), t);
      lp.Q.value = 0.9;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.09);
      g.gain.linearRampToValueAtTime(vol * 0.78, t + dur * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      o.connect(lp); lp.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.04);
      /* 한 옥타브 아래를 겹쳐 호른 합주처럼 두껍게 */
      var o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = 'sawtooth';
      o2.frequency.setValueAtTime(hz * 0.5, t);
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.linearRampToValueAtTime(vol * 0.34, t + 0.12);
      g2.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o2.connect(g2); g2.connect(master);
      o2.start(t); o2.stop(t + dur + 0.04);
    } catch (e) { /* 무시 */ }
  }
  /* 쟁·비파의 날 선 소리 — 일기토 */
  function pipa(t, hz, dur, vol) {
    try {
      var o = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(hz * 1.004, t);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(6000, hz * 2.4), t);
      bp.Q.value = 2.6;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o.connect(bp); bp.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) { /* 무시 */ }
  }
  /* 북 — 걸쭉한 저역 타격 */
  function drum(t, vol) {
    try {
      var nb = noise();
      if (!nb) return;
      var src = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      src.buffer = nb;
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(320, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.17);
      src.connect(lp); lp.connect(g); g.connect(master);
      src.start(t); src.stop(t + 0.2);
    } catch (e) { /* 무시 */ }
  }
  /* 작은북 — 높게 튀는 타격 */
  function tom(t, vol) {
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(78, t + 0.22);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.28);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 0.3);
    } catch (e) { /* 무시 */ }
  }
  /* 큰북의 심장박동 — 위기·개선 */
  function lowDrum(t, vol) {
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(96, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.34);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.42);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 0.45);
    } catch (e) { /* 무시 */ }
  }
  /* 군고(작은북)의 날카로운 연타 */
  function snare(t, vol) {
    try {
      var nb = noise();
      if (!nb) return;
      var src = ctx.createBufferSource(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
      src.buffer = nb;
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1800, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.09);
      src.connect(hp); hp.connect(g); g.connect(master);
      src.start(t); src.stop(t + 0.11);
    } catch (e) { /* 무시 */ }
  }

  /* 심발 — 전장의 쨍그랑 (금속이 부딪치는 고역) */
  function cymbal(t, vol) {
    try {
      var nb = noise();
      if (!nb) return;
      var src = ctx.createBufferSource(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
      src.buffer = nb;
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5400, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0004, t + 0.40);
      src.connect(hp); hp.connect(g); g.connect(master);
      src.start(t); src.stop(t + 0.44);
    } catch (e) { /* 무시 */ }
  }
  /* 북 연타 — 낮은 북을 짧게 두 번 */
  function drumRoll(t, vol) {
    drum(t, vol);
    drum(t + 0.055, vol * 0.72);
  }

  /* ---------- 테마별 한 스텝 ---------- */
  var PLAYERS = {
    /* 시나리오·군주 선택 — 장엄한 오프닝 */
    title: function (t, i) {
      var d = TITLE_LEAD[i];
      if (i % 8 === 0) drone(t, f(-5), 4.2, 0.06);
      if (i % 16 === 0) gong(t, f(0), 0.09);
      if (i % 16 === 8) gong(t, f(2), 0.055);
      if (d !== null && d !== undefined) {
        brass(t, f(d + 5), 1.6, 0.08);
        if (i % 8 === 0) bell(t, f(d + 10), 0.045);
      }
      if (i % 8 === 4) pluck(t, f(0), 1.3, 0.045);
    },

    /* 전략맵·내정 — 계절마다 선율·음색·빠르기가 다르다
       봄: 밝은 피리와 잔종 / 여름: 활기찬 비파와 북 / 가을: 낮고 쓸쓸한 피리 / 겨울: 드문 종과 긴 여운 */
    map: function (t, i) {
      var lead = mapLead();
      var m = lead[i];
      if (m !== null && m !== undefined) {
        if (season === 1) {                       // 여름 — 뜯는 비파가 앞에, 피리는 뒤에서 받친다
          pluck(t, f(m + 5), 0.42, 0.10);
          if (i % 4 === 0) flute(t, f(m + 5), 0.34, 0.055);
        } else if (season === 3) {                // 겨울 — 성긴 종과 길게 끄는 피리
          if (i % 6 === 0) bell(t, f(m + 5), 0.065);
          flute(t, f(m + 5), 1.15, 0.07);
        } else {                                  // 봄·가을 — 느린 피리
          flute(t, f(m + 5), season === 2 ? 0.86 : 0.66, season === 2 ? 0.10 : 0.12);
        }
      }
      if (i % 8 === 0) drone(t, f(season === 3 ? -5 : 0) / 2, season === 3 ? 3.0 : 2.0, 0.05);
      if (season === 1) {
        if (i % 2 === 0) drum(t, 0.07);
        if (i % 4 === 2) pluck(t, f((i / 4) % 2 ? 5 : 2), 0.42, 0.05);
      } else if (season === 0) {
        if (i % 4 === 2) pluck(t, f((i / 4) % 2 ? 5 : 2), 0.55, 0.05);
        if (i === 16) bell(t, f(14), 0.05);
      } else if (season === 2) {
        if (i % 4 === 0) pluck(t, f(0), 0.70, 0.055);
        if (i % 8 === 6) pluck(t, f(7), 0.40, 0.035);
      } else {
        if (i === 0 || i === 16) gong(t, f(0), 0.05);
        if (i % 8 === 4) pluck(t, f(-1), 1.40, 0.04);
      }
    },

    /* 전투 — 저음 북·심발·금관이 치받는 긴박한 전장 (0.155초 한 스텝) */
    battle: function (t, i) {
      var b = BATTLE_LEAD[i];
      if (b !== null && b !== undefined) {
        pluck(t, f(b + 5), 0.26, 0.18);
        if (i % 8 === 0) pluck(t, f(b), 0.34, 0.12);
      }
      /* 큰북이 박자를 매기고, 사이사이 잔타·군고·심발이 만들어진다 */
      if (i % 4 === 0) drum(t, 0.34);
      else if (i % 2 === 0) drum(t, 0.15);
      if (i % 8 === 6) drumRoll(t, 0.17);
      if (i % 4 === 2) snare(t, 0.065);
      if (i % 8 === 3 || i % 8 === 7) snare(t, 0.042);
      if (i % 16 === 8) tom(t, 0.22);
      if (i % 8 === 4) lowDrum(t, 0.20);
      if (i % 16 === 0) cymbal(t, 0.075);
      if (i % 8 === 4) drone(t, f(0) / 2, 0.7, 0.055);
      if (i % 16 === 12) brass(t, f(b === null || b === undefined ? 0 : b), 0.30, 0.05);
    },

    /* 일기토 — 날 선 쟁·비파와 긴박한 북 연타 (0.135초 한 스텝) */
    duel: function (t, i) {
      var d = DUEL_LEAD[i];
      if (d !== null && d !== undefined) pipa(t, f(d + 5), 0.12, 0.10);
      if (i % 2 === 0) pipa(t, f(0), 0.085, 0.045);
      drum(t, i % 4 === 0 ? 0.22 : 0.10);
      if (i % 4 === 0) lowDrum(t, 0.13);
      if (i % 8 === 2 || i % 8 === 6) snare(t, 0.075);
      if (i % 8 === 3) snare(t, 0.045);
      if (i % 8 === 5) drumRoll(t, 0.11);
      if (i % 16 === 0) tom(t, 0.18);
      if (i % 16 === 0) cymbal(t, 0.05);
      if (i % 16 === 0) pipa(t, f(9), 0.07, 0.07);
      if (i % 16 === 8 || i % 16 === 15) brass(t, f(9), 0.42, 0.05);
    },

    /* 승리·천하통일 — 높은 금관·종 화음의 개선가 */
    victory: function (t, i) {
      var v = VICTORY_LEAD[i];
      if (v !== null && v !== undefined) {
        brass(t, f(v + 5), 0.55, 0.085);
        if (i % 4 === 0) bell(t, f(v + 10), 0.05);
      }
      if (i % 8 === 0) drone(t, f(-5), 2.4, 0.05);
      if (i % 4 === 0) pluck(t, f(0), 0.4, 0.07);
      if (i % 8 === 0) tom(t, 0.17);
      if (i % 4 === 2) drum(t, 0.10);
      if (i % 16 === 12) { snare(t, 0.07); snare(t + 0.08, 0.055); }
      if (i === 0 || i === 16) gong(t, f(0), 0.075);
    },

    /* 주민반란·위기 — 낮은 북과 불규칙한 긴장 음형 */
    crisis: function (t, i) {
      var c = CRISIS_LEAD[i];
      if (i % 8 === 0) drone(t, f(-5), 2.6, 0.07);
      if (i % 5 === 0) lowDrum(t, 0.16);
      if (i % 7 === 3) lowDrum(t, 0.09);
      if (i % 4 === 3) drum(t, 0.07);
      if (c !== null && c !== undefined) {
        brass(t, f(c + 2), 0.9, 0.065);
        /* 반음이 부딪히는 불협 — 불안한 긴장 */
        if (i % 3 === 2) pipa(t, f(c + 2) * 1.0595, 0.12, 0.045);
      }
      if (i === 0 || i === 16) bell(t, f(1), 0.05);
    }
  };

  function scheduleStep(t, i) {
    var fn = PLAYERS[theme];
    if (!fn) return;
    fn(t, i);
  }

  function tick() {
    if (!ctx || !on) return;
    try {
      var t0 = now();
      var dur = theme === 'map' ? SEASON_STEP[season] : (STEP[theme] || 0.4);
      var guard = 0;
      while (nextAt < t0 + 0.35 && guard++ < 24) {
        scheduleStep(nextAt, step);
        step = (step + 1) % 32;
        nextAt += dur;
      }
    } catch (e) { /* 한 스텝 실패는 무시하고 계속 */ }
  }

  /* ---------- 재생 제어 ---------- */
  function startSynth() {
    if (!on) return false;
    if (!ensure()) return false;
    resumeCtx();
    if (timer) return true;
    step = 0;
    nextAt = now() + 0.12;
    try {
      if (typeof setInterval === 'function') timer = setInterval(tick, 140);
    } catch (e) { timer = null; }
    tick();
    return true;
  }
  function stopSynth() {
    try { if (timer && typeof clearInterval === 'function') clearInterval(timer); } catch (e) { /* 무시 */ }
    timer = null;
  }
  /* 지도·전투·일기토 = 오케스트라 트랙, 그 밖에는 기존 신디사이저.
     일기토는 트랙과 결투 신디를 함께 낸다. */
  function start() {
    if (!on) return false;
    if (TRACK_THEMES[theme] && audioSupported()) {
      startTrack(false);
      if (theme === 'duel') return startSynth();
      return true;
    }
    return startSynth();
  }
  function stop() {
    stopSynth();
    stopTrack();
  }
  function restart() {
    if (TRACK_THEMES[theme] && audioSupported()) {
      stopSynth();
      startTrack(true);
      if (theme === 'duel') startSynth();
      return;
    }
    if (timer) { stopSynth(); startSynth(); }
  }

  /* 예전 2단계 토글(호환용) — 소리 ↔ 무음 */
  function toggle() {
    return setMode(on ? 'mute' : 'sound') === 'sound';
  }

  /* ---------- 효과음 (SFX) ----------
     71차 — 볼륨 재조정: MP3 배경음악(0.55) 위에서도 또렷하게 들리도록 SFX 전용 버스(SFX_VOL 0.95)와
     가벼운 컴프레서를 거쳐 낸다. 종류도 성격별로 나눴다 —
       work(내정·도장/목재) · coin(금전 짤랑) · drum(징병/훈련 북·기합) · fanfare(등용/성공 팡파르) ·
       harvest(쌀 수확) · turn(월 진행 종) · click(가벼운 UI 클릭) + 기존 전투 효과음 그대로.
     🔇 로 끄면(on=false) 효과음도 함께 조용해진다. */
  var sfxBus = null, SFX_VOL = 1.15, SFX_MAKEUP = 1.08;
  function ensureSfx() {
    if (!ensure()) return null;
    if (sfxBus) return sfxBus;
    try {
      sfxBus = ctx.createGain();
      sfxBus.gain.value = SFX_VOL;
      /* 75차 — 겹쳐 울릴 때 귀가 아프지 않게 컴프레서를 거치고, 만회 게인(+8%)으로 더 또렸하게 */
      var comp = null;
      try { if (ctx.createDynamicsCompressor) comp = ctx.createDynamicsCompressor(); } catch (e1) { comp = null; }
      if (comp) {
        try {
          if (comp.threshold) comp.threshold.value = -14;
          if (comp.knee) comp.knee.value = 20;
          if (comp.ratio) comp.ratio.value = 8;
          if (comp.attack) comp.attack.value = 0.002;
          if (comp.release) comp.release.value = 0.18;
          var mk = null;
          try { mk = ctx.createGain(); mk.gain.value = SFX_MAKEUP; } catch (e4) { mk = null; }
          sfxBus.connect(comp);
          if (mk) { comp.connect(mk); mk.connect(ctx.destination); } else comp.connect(ctx.destination);
        } catch (e2) {
          try { sfxBus.disconnect(); } catch (e3) { /* 무시 */ }
          comp = null;
        }
      }
      if (!comp) sfxBus.connect(ctx.destination);
    } catch (e) { sfxBus = null; }
    return sfxBus;
  }
  /* 잡음 타격 — 발걸음·칼날·화염·성문 */
  function noiseHit(t, dur, vol, hz, type) {
    var out = ensureSfx();
    if (!out) return;
    try {
      var nb = noise();
      if (!nb) return;
      var src = ctx.createBufferSource(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
      src.buffer = nb;
      fl.type = type || 'lowpass';
      fl.frequency.setValueAtTime(hz, t);
      fl.Q.value = 1.1;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0004, t + dur);
      src.connect(fl); fl.connect(g); g.connect(out);
      src.start(t); src.stop(t + dur + 0.02);
    } catch (e) { /* 무시 */ }
  }
  /* 단음 — 높이를 훅 내리면 타격, 올리면 팡파르 */
  function tone(t, hz, dur, vol, type, to) {
    var out = ensureSfx();
    if (!out) return;
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(hz, t);
      if (to && to > 0) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.9);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0004, t + dur);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) { /* 무시 */ }
  }

  var SFX = {
    /* 71차 — 가벼운 UI 클릭 (버튼·명령·성 핀) — 짧고 부드러운 '톡' */
    click: function (t) {
      noiseHit(t, 0.035, 0.12, 2600, 'highpass');
      tone(t, 920, 0.045, 0.10, 'triangle', 640);
    },
    /* 한 칸 이동 — 짧게 밟는 소리 */
    step: function (t) {
      noiseHit(t, 0.10, 0.26, 900, 'lowpass');
      tone(t, 120, 0.09, 0.18, 'sine', 72);
    },
    /* 71차 — 내정 완료: 목재 '톡' + 도장 '쿵' + 서류 넘김 + 밝은 마무리 */
    work: function (t) {
      noiseHit(t, 0.09, 0.30, 620, 'lowpass');
      tone(t, 168, 0.12, 0.20, 'square', 96);
      noiseHit(t + 0.11, 0.07, 0.24, 300, 'lowpass');
      tone(t + 0.11, 96, 0.15, 0.20, 'sine', 64);
      noiseHit(t + 0.20, 0.08, 0.12, 3200, 'highpass');
      tone(t + 0.22, f(12), 0.24, 0.11, 'triangle');
    },
    /* 71차 — 금전/수입: 금화 세 닢이 짤랑거리는 소리 */
    coin: function (t) {
      [0, 0.055, 0.11].forEach(function (d, i) {
        tone(t + d, 1980 + i * 240, 0.14, 0.15 - i * 0.02, 'triangle', 2420 + i * 200);
        noiseHit(t + d, 0.035, 0.14, 5600, 'highpass');
      });
    },
    /* 71차 — 징병/훈련: 북소리 세 번 + 짧은 기합 */
    drum: function (t) {
      [[0, 0.32], [0.17, 0.24], [0.30, 0.18]].forEach(function (p) {
        noiseHit(t + p[0], 0.14, p[1], 190, 'lowpass');
        tone(t + p[0], 82, 0.16, p[1] * 0.70, 'sine', 48);
      });
      noiseHit(t + 0.06, 0.20, 0.20, 430, 'bandpass');
      tone(t + 0.06, 150, 0.18, 0.12, 'sawtooth', 112);
      noiseHit(t + 0.34, 0.10, 0.18, 1200, 'bandpass');
    },
    /* 71차 — 등용/성공: 밝게 올라가는 팡파르 */
    fanfare: function (t) {
      [5, 9, 12, 14, 17].forEach(function (d, i) {
        tone(t + i * 0.085, f(d), 0.30, 0.16, 'triangle');
        tone(t + i * 0.085, f(d + 5), 0.22, 0.05, 'square');
      });
      noiseHit(t, 0.12, 0.10, 5200, 'highpass');
    },
    /* 71차 — 쌀 수확: 곡식 스치는 소리 + 밝은 세 음 */
    harvest: function (t) {
      noiseHit(t, 0.16, 0.16, 2400, 'bandpass');
      [0, 4, 7].forEach(function (d, i) {
        tone(t + i * 0.09, f(7 + d), 0.26, 0.13, 'triangle');
      });
    },
    /* 71차 — 월 진행: 잔잔한 종소리 + 낮은 북 */
    turn: function (t) {
      tone(t, f(0), 0.55, 0.15, 'sine');
      tone(t, f(5), 0.42, 0.09, 'triangle');
      noiseHit(t, 0.10, 0.10, 280, 'lowpass');
    },
    /* 근접 공격 — 창검이 부딪치는 소리 */
    attack: function (t) {
      noiseHit(t, 0.13, 0.38, 2100, 'bandpass');
      tone(t, 190, 0.16, 0.24, 'square', 88);
    },
    /* ⚔ 칼 교차 — 병사들의 짧은 함성과 쇠 부딪히는 칼 소리가 함께 울린다.
       함성 : 낮은 잡음을 대역통과시켜 여러 목소리가 겹친 듯한 노이즈 + 낮은 사각파
       칼소리 : 서로 다른 높이의 금속성 배음 3개(비화성) + 아주 짧은 고역 타격 */
    clash: function (t, n) {
      /* n = 한꺼번에 교전하는 부대 수 (일제공격) — 수만큼 '쨍' 소리를 조금씩 늦춰 겹친다 */
      n = Math.max(1, Math.min(5, Math.round(n || 1)));
      /* 함성 */
      noiseHit(t, 0.22, 0.32 + 0.04 * (n - 1), 430, 'bandpass');
      tone(t, 150, 0.20, 0.16, 'sawtooth', 108);
      noiseHit(t + 0.03, 0.16, 0.18, 820, 'bandpass');
      /* 쇠가 부딪히는 소리 — 살짝 다른 시각에 '쨍' */
      for (var i = 0; i < n; i++) {
        var d = i * 0.055;
        noiseHit(t + 0.02 + d, 0.07, 0.32, 5600, 'highpass');
        tone(t + 0.02 + d, 2480 - i * 90, 0.16, 0.17, 'triangle', 1980);
        tone(t + 0.05 + d, 3320 + i * 70, 0.22, 0.13, 'triangle', 2760);
        tone(t + 0.10 + d, 1480 - i * 40, 0.26, 0.10, 'sine', 1180);
        noiseHit(t + 0.13 + d, 0.09, 0.20, 4600, 'highpass');
        tone(t + 0.14 + d, 2960, 0.20, 0.11, 'square', 2260);
      }
    },
    /* 💥 돌격 — 함성이 길고 낮게 깔리고, 북·발구름 다음에 칼이 부딪힌다 */
    charge: function (t) {
      noiseHit(t, 0.34, 0.36, 360, 'bandpass');          // 우르릉거리는 함성
      tone(t, 120, 0.30, 0.20, 'sawtooth', 88);
      tone(t, 68, 0.26, 0.28, 'sine', 44);               // 북·발구름
      noiseHit(t + 0.08, 0.30, 0.18, 1400, 'bandpass');  // 달려드는 발소리
      noiseHit(t + 0.22, 0.09, 0.36, 5400, 'highpass');  // 부딪히는 칼
      tone(t + 0.22, 2640, 0.20, 0.19, 'triangle', 1900);
      tone(t + 0.26, 3480, 0.26, 0.15, 'triangle', 2680);
      tone(t + 0.32, 1560, 0.30, 0.11, 'sine', 1120);
      noiseHit(t + 0.38, 0.14, 0.17, 900, 'lowpass');    // 마지막 둔탁한 여운
    },
    /* 📣 사기 독려 — 우렁찬 함성과 북소리 (53차) */
    cheer: function (t) {
      noiseHit(t, 0.30, 0.34, 430, 'bandpass');
      tone(t, 150, 0.26, 0.18, 'sawtooth', 300);
      noiseHit(t + 0.14, 0.26, 0.26, 900, 'bandpass');
      tone(t + 0.14, 220, 0.24, 0.15, 'triangle', 440);
      tone(t + 0.34, 392, 0.30, 0.12, 'triangle', 523);
      tone(t + 0.42, 523, 0.34, 0.10, 'triangle', 659);
    },
    /* 67차 — 낙석: 우르릉거리며 바위가 굴러떨어져 부딪히는 소리 */
    rock: function (t) {
      noiseHit(t, 0.42, 0.36, 260, 'lowpass');
      tone(t, 70, 0.40, 0.26, 'sine', 42);
      noiseHit(t + 0.12, 0.10, 0.32, 2200, 'bandpass');
      tone(t + 0.16, 180, 0.16, 0.20, 'square', 80);
      noiseHit(t + 0.26, 0.12, 0.34, 5200, 'highpass');
      tone(t + 0.30, 140, 0.28, 0.22, 'sine', 55);
    },
    /* 67차 — 수계: 물이 밀려와 휩쓰는 소리 */
    water: function (t) {
      noiseHit(t, 0.50, 0.34, 520, 'lowpass');
      noiseHit(t + 0.05, 0.40, 0.25, 1800, 'bandpass');
      tone(t, 62, 0.50, 0.20, 'sine', 40);
      noiseHit(t + 0.24, 0.30, 0.17, 3600, 'highpass');
      tone(t + 0.30, 320, 0.34, 0.11, 'triangle', 160);
    },
    /* 궁병 사격 — 시위를 놓는 소리 */
    arrow: function (t) {
      noiseHit(t, 0.09, 0.27, 5200, 'highpass');
      tone(t, 900, 0.10, 0.11, 'triangle', 420);
    },
    /* 화계·불화살 — 타닥거리며 번지는 소리 */
    fire: function (t) {
      noiseHit(t, 0.40, 0.30, 760, 'bandpass');
      tone(t, 72, 0.46, 0.12, 'sawtooth', 46);
      noiseHit(t + 0.12, 0.16, 0.17, 2600, 'highpass');
    },
    /* 성문 타격·파괴 — 나무가 터지는 둔중한 소리 */
    gate: function (t) {
      noiseHit(t, 0.32, 0.38, 420, 'lowpass');
      tone(t, 92, 0.34, 0.28, 'sine', 44);
      tone(t + 0.02, 1500, 0.12, 0.09, 'square', 700);
    },
    /* 일기토 — 쇠가 부딪히는 쾌걸 */
    duel: function (t) {
      noiseHit(t + 0.02, 0.10, 0.20, 4200, 'highpass');
      tone(t, 1180, 0.18, 0.19, 'triangle', 960);
      tone(t + 0.07, 1760, 0.22, 0.15, 'triangle', 1380);
    },
    /* 승리 — 올라가는 개선 화음 */
    win: function (t) {
      [0, 4, 7, 12].forEach(function (d, i) {
        tone(t + i * 0.11, f(d + 5), 0.34, 0.18, 'triangle');
      });
      noiseHit(t, 0.25, 0.13, 3000, 'highpass');
    },
    /* 패배 — 내려가는 낮은 음 */
    lose: function (t) {
      tone(t, f(2), 0.5, 0.20, 'sine', f(-2));
      tone(t + 0.18, f(0), 0.6, 0.18, 'sine', f(-3));
    },
    /* 성공 — 밝게 올라가는 화음 (계략·수색·기타 성공) */
    ok: function (t) {
      [0, 4, 7, 12].forEach(function (d, i) {
        tone(t + i * 0.075, f(d + 5), 0.30, 0.15, 'triangle');
      });
      tone(t + 0.30, f(14), 0.45, 0.10, 'sine');
      noiseHit(t, 0.10, 0.08, 4200, 'highpass');
    },
    /* 100차 — 창 열림(open): 짧고 깔끔한 '퐁' — 두 음이 위로 올라가는 맑은 종 */
    open: function (t) {
      tone(t, f(9), 0.16, 0.13, 'triangle');
      tone(t + 0.055, f(12), 0.22, 0.11, 'triangle');
      noiseHit(t, 0.05, 0.08, 4200, 'highpass');
    },
    /* 100차 — 타국 전쟁 결과 창(방어 성공): 낮은 북 한 번 + 짧게 내려가는 두 음 */
    warRep: function (t) {
      tone(t, 96, 0.20, 0.16, 'sine', 60);
      noiseHit(t, 0.10, 0.20, 620, 'lowpass');
      tone(t + 0.05, f(4), 0.24, 0.12, 'triangle', f(2));
    },
    /* 100차 — 타국 전쟁 결과 창(함락): 북 + 묵직한 종 + 올라가는 두 음 */
    warCap: function (t) {
      noiseHit(t, 0.14, 0.26, 300, 'lowpass');
      tone(t, 88, 0.26, 0.20, 'sine', 46);
      tone(t + 0.05, f(0), 0.55, 0.14, 'sine');
      tone(t + 0.10, f(7), 0.34, 0.12, 'triangle');
      tone(t + 0.20, f(12), 0.42, 0.11, 'triangle');
    },
    /* 실패 — 낮고 무겁게 가라앉는 소리 (거절·결렬·빈손) */
    fail: function (t) {
      tone(t, f(4), 0.34, 0.18, 'sine', f(2));
      tone(t + 0.16, f(1), 0.46, 0.16, 'sine', f(-2));
      tone(t + 0.34, f(-1), 0.60, 0.15, 'sine', f(-4));
      noiseHit(t + 0.02, 0.18, 0.10, 320, 'lowpass');
    }
  };

  /* 효과음 하나 — on 이 꾼지면 즉시 무음, 모르는 이름도 조용히 무시 */
  function sfx(kind, n) {
    if (mode !== 'sound' || !on) return false;
    /* 83차 L4 — 첫 제스처 전에는 소리를 만들지 않는다 (AudioContext 생성 경고 방지) */
    if (!userGestured) return false;
    if (!ensure()) return false;
    resumeCtx();
    var fn = SFX[kind];
    if (!fn) return false;
    /* 75차 — 효과음이 날 때 BGM 을 잠시 낮춘다 (짧은 UI 클릭 click 은 제외해 음악이 울렁이지 않게) */
    if (kind !== 'click') duckBgm();
    try { fn(now() + 0.004, n); } catch (e) { return false; }
    logSfx(kind);
    return true;
  }
  function sfxKinds() {
    var k = [];
    for (var n in SFX) { if (SFX.hasOwnProperty(n)) k.push(n); }
    return k;
  }

  /* ---------- 100차 — 햅틱 진동 · 창 열림 효과음 ----------
     · 📳 진동 모드(mode==='vibrate')일 때만 navigator.vibrate 를 부른다. 소리·무음 모드에서는 절대 부르지 않는다.
     · navigator.vibrate 가 없는 환경(데스크톱/iOS/headless)에서도 예외가 나지 않게 try/catch 로 감싼다.
     · 최근 진동·효과음 기록을 남겨 테스트가 호출 여부를 확인할 수 있다(SG3BGM.vibLog() · sfxLog()). */
  var VIB_PAT = { light: [15], hit: [35], major: [70, 40, 110] };
  var VIB_FOR_SFX = {
    clash: 'hit', attack: 'hit', charge: 'hit', arrow: 'hit', fire: 'hit', gate: 'hit', rock: 'hit', water: 'hit',
    duel: 'hit', cheer: 'hit', drum: 'hit',
    win: 'major', lose: 'major', fanfare: 'major',
    ok: 'light', fail: 'hit', turn: 'light', harvest: 'light', coin: 'light', work: 'light'
  };
  var vibLogArr = [], sfxLogArr = [];
  var LOG_MAX = 80;
  function logSfx(kind) {
    try {
      sfxLogArr.push({ kind: kind, at: Date.now() });
      if (sfxLogArr.length > LOG_MAX) sfxLogArr.shift();
    } catch (e) { /* 무시 */ }
  }
  function vibDo(kind) {
    var pat = VIB_PAT[kind] || VIB_PAT.light;
    try {
      vibLogArr.push({ kind: kind, pat: pat.slice(), at: Date.now() });
      if (vibLogArr.length > LOG_MAX) vibLogArr.shift();
    } catch (e) { /* 무시 */ }
    try { if (typeof navigator !== 'undefined' && navigator && typeof navigator.vibrate === 'function') navigator.vibrate(pat); } catch (e) { /* 무시 */ }
    return pat;
  }
  function vibrate(kind) {
    if (mode !== 'vibrate') return null;
    return vibDo(kind || 'light');
  }
  /* ui.js 의 sfx() 가 함께 부른다 — 📳 진동 모드에서 전투 충돌·타격은 [35], 승패·중요 이벤트는 [70,40,110] */
  function vibrateForSfx(kind) {
    if (mode !== 'vibrate') return null;
    var vk = VIB_FOR_SFX[kind];
    if (!vk) return null;
    return vibDo(vk);
  }
  /* 창 열림 효과음/진동 — 150ms 쿨다운(연속 렌더로 중복 재생 방지)
     kind: 'open' → 창 열림 소리(open) / 가벼운 진동([15])
           'war'  → 타국 전쟁 결과 창: strong(함락)=warCap·[70,40,110], 아니면 warRep·[35] */
  var MODAL_CD_MS = 150;
  var lastModalAt = 0;
  function modalSfx(kind, strong) {
    var t = Date.now();
    if (t - lastModalAt < MODAL_CD_MS) return false;
    lastModalAt = t;
    kind = kind || 'open';
    try {
      if (mode === 'sound') {
        var k = (kind === 'war') ? (strong ? 'warCap' : 'warRep') : 'open';
        return sfx(k);
      }
      if (mode === 'vibrate') {
        var vk = (kind === 'war') ? (strong ? 'major' : 'hit') : 'light';
        vibDo(vk);
        return true;
      }
    } catch (e) { /* 무시 */ }
    return false;
  }

  /* ---------- 테마 전환 ---------- */
  /* 지금 울리는 소리를 잠깐 죽였다가(0.1초) 새 테마로 올린다(0.55초).
     AudioParam 스케줄은 취소→현재값 고정→두 단계 램프 순으로 걸어야 꼬이지 않는다. */
  function fadeTo(t) {
    if (!ctx || !master) return;
    try {
      var g = master.gain;
      var cur = (typeof g.value === 'number' && g.value > 0.001) ? g.value : VOL;
      if (g.cancelScheduledValues) g.cancelScheduledValues(t);
      if (g.setValueAtTime) g.setValueAtTime(cur, t);
      if (g.linearRampToValueAtTime) {
        g.linearRampToValueAtTime(0.10, t + 0.10);
        g.linearRampToValueAtTime(VOL, t + 0.55);
      }
    } catch (e) { /* 무시 */ }
  }
  function setTheme(name) {
    /* 계절 이름(map_spring 등)으로 불러도 map 테마의 그 계절로 간다 */
    if (SEASON_ALIAS[name] !== undefined) {
      season = SEASON_ALIAS[name];
      name = 'map';
    }
    if (!PLAYERS[name]) return theme;
    var changed = name !== theme;
    theme = name;
    if (!on) return theme;
    /* 지도·내정(map) = 보유 성 수로 small/grand, 전투(battle) = battle 트랙,
       일기토(duel) = 그 전투 트랙을 이어 두고(음량만 낮춤) 신디 결투 연주를 위에 얹는다.
       <audio> 를 못 쓰는 환경이면 예전처럼 신디사이저 테마로 낸다. */
    if (TRACK_THEMES[name] && audioSupported()) {
      stopSynth();
      startTrack(false);
      if (name !== 'duel') return theme;
      if (!ensure()) return theme;
      resumeCtx();
      if (!timer) startSynth();
      else if (changed) {
        step = 0;
        nextAt = now() + 0.18;
      }
      return theme;
    }
    /* 승리·위기·첫 화면, 그리고 <audio> 를 못 쓰는 기기의 지도·전투·일기토
       = 기존 Web Audio 신디사이저 테마 */
    stopTrack();
    /* 전투·일기토로 넘어갈 때 소리가 아예 안 나던 문제 — 테마를 바꿀 때마다
       잠금 해제와 재생 시작을 보장한다 (타이머가 없으면 start, 있으면 램프). */
    if (!ensure()) return theme;
    resumeCtx();
    if (!timer) {
      startSynth();
    } else if (changed) {
      if (ctx) fadeTo(now());
      step = 0;
      nextAt = now() + 0.18;
    }
    return theme;
  }
  function icon() {
    if (mode === 'vibrate') return '📳';
    if (mode === 'mute' || !on) return '🔇';
    return isSupported() ? '🔊' : '🔇';
  }
  function themes() {
    var k = [];
    for (var n in PLAYERS) { if (PLAYERS.hasOwnProperty(n)) k.push(n); }
    return k;
  }
  /* ---------- 계절 (전략맵 BGM) ----------
     월을 넣으면 그 계절(3~5 봄 / 6~8 여름 / 9~11 가을 / 12~2 겨울)로 바꾸고,
     지도 테마가 울리는 중이면 이어지는 선율을 그 계절 것으로 갈아 끼운다. */
  function seasonOf(month) {
    var m = Math.round(month || 1);
    if (m >= 3 && m <= 5) return 0;
    if (m >= 6 && m <= 8) return 1;
    if (m >= 9 && m <= 11) return 2;
    return 3;
  }
  function setSeason(month) {
    var s = seasonOf(month);
    var changed = s !== season;
    season = s;
    if (changed && theme === 'map' && on && timer) {
      step = 0;
      nextAt = now() + 0.18;
    }
    return season;
  }
  function seasonName() { return SEASON_NAME[season]; }

  store();

  return {
    start: start,
    stop: stop,
    restart: restart,
    toggle: toggle,
    setTheme: setTheme,
    setCities: setCities,
    cities: function () { return cities; },
    trackKind: wantKind,
    trackSrc: function () { return TRACK[wantKind()]; },
    trackFiles: function () { return { small: TRACK.small, grand: TRACK.grand, battle: TRACK.battle }; },
    trackVol: function () { return trackVolFor(theme); },
    audioPlaying: function () { return !!audioPlaying; },
    audioSupported: audioSupported,
    audioContextCreated: hasAudioContext,
    gestured: function () { return !!userGestured; },
    themes: themes,
    setSeason: setSeason,
    seasonOf: seasonOf,
    season: function () { return season; },
    seasonName: seasonName,
    /* 지금 계절 지도 선율 (검사·미리보기용 — 복사본) */
    seasonLead: function () { return mapLead().slice(); },
    seasonLeads: function () {
      return MAP_SEASON_LEAD.map(function (a) { return a.slice(); });
    },
    stepOf: function () { return theme === 'map' ? SEASON_STEP[season] : (STEP[theme] || 0.4); },
    sfx: sfx,
    sfxKinds: sfxKinds,
    sfxVol: function () { return SFX_VOL; },
    duckRatio: function () { return DUCK_RATIO; },
    ducking: function () { return !!duckActive; },
    duckMs: function () { return DUCK_HOLD_MS + DUCK_FADE_MS; },
    unlock: unlock,
    resume: resumeCtx,
    isOn: function () { return on; },
    isSupported: isSupported,
    theme: function () { return theme; },
    playing: function () { return !!timer || !!audioPlaying; },
    state: function () { return ctx ? ctx.state : 'none'; },
    icon: icon,
    /* 100차 — 3단계 소리 모드 · 진동 · 창 열림 효과음 */
    MODE_KEY: MODE_KEY,
    modes: function () { return MODES.slice(); },
    mode: function () { return mode; },
    modeIcon: function (m) { return MODE_ICON[m || mode] || '🔊'; },
    modeLabel: function (m) { return MODE_LABEL[m || mode] || '소리'; },
    setMode: setMode,
    cycleMode: cycleMode,
    modalSfx: modalSfx,
    playOpenSfx: modalSfx,
    modalCdMs: function () { return MODAL_CD_MS; },
    vibrate: vibrate,
    vibrateForSfx: vibrateForSfx,
    vibPatterns: function () { var o = {}; Object.keys(VIB_PAT).forEach(function (k) { o[k] = VIB_PAT[k].slice(); }); return o; },
    vibLog: function () { return vibLogArr.slice(); },
    clearVibLog: function () { vibLogArr = []; },
    sfxLog: function () { return sfxLogArr.slice(); },
    clearSfxLog: function () { sfxLogArr = []; },
    KEY: KEY
  };
})();
