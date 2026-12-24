/* ============================================================
   77차 — 『삼국지 : 패자의 길』 같이하기 (2~4인 방 코드 턴제 멀티플레이)
   ------------------------------------------------------------
   · GitHub Pages 정적 웹 전용 — 서버 없음. 브라우저 내장 WebSocket 으로
     MQTT 3.1.1 패킷(CONNECT · SUBSCRIBE · PUBLISH · PINGREQ)을 직접 만들어
     공개 MQTT 브로커(WSS 443/8084)의 토픽 하나를 방 채널로 쓴다.
       1순위 wss://demo.tbmq.io/mqtt   (443 · 사용자 demo · 테스트 환경에서도 열림)
       2순위 wss://broker.emqx.io:8084/mqtt
       3순위 wss://broker.hivemq.com:8884/mqtt
       4순위 wss://mqtt.eclipseprojects.io/mqtt (443)
   · 호스트-게스트(Star Topology)
       - 방장(Host)이 정본 st 상태를 들고 있다.
       - 게스트는 자기 세력(st.playerFaction = 자기 세력)으로 로컬에서 명령을 실행하고
         '이전 동기화 상태(base) → 지금 st' 의 차이(패치)만 방장에게 보낸다(act).
       - 방장은 게스트 패치를 정본 st 에 적용하고, 자기 직전 방송 상태(base) → 새 st 의
         패치(sync · seq 증가)를 방 전체에 방송한다. 모든 기기는 base 에 패치를 적용해
         같은 상태가 된다. seq 가 어긋나면 full(전체 상태, gzip+base64) 로 재동기화.
   · 턴 진행
       - 각자 자기 세력 명령 → [턴 완료 (다음 달 대기)] → 내 턴 잠금(done) · 대기 배너.
       - 전원 done 이 되면 방장이 AI 턴 + endTurn()(월말 결산)을 실행해 다음 달로 넘기고
         방 전체에 동기화한다.
       - 전투(출진)는 방장/게스트 모두 잠금(lock)을 걸어 직렬화 — 다른 기기는
         "⚔️ {군주} 전투 진행 중..." 배너를 보며 기다린다.
   · 방 코드: 5자리(혼동 없는 32문자) + 세션 토큰(tok)으로 다른 방 간섭을 차단.
   · 외부 CDN·외부 스크립트 없음. ES5(순수 var/function) — 옛 웹뷰·quickjs 테스트 호환.
   ============================================================ */
var SG3MP = (function () {
  'use strict';

  var SAVE_KEY = 'samgukji3_mp_save';      /* 방장의 멀티플레이 슬롯(이어하기) */
  var NAME_KEY = 'sg3mp_name';             /* 닉네임 기억 */
  var PID_KEY = 'sg3mp_pid';               /* 탭(세션)마다 다른 참가자 id */
  var TOPIC_PREFIX = 'sg3mp/v77/';
  var MAX_CHUNK = 22000;                   /* 이보다 긴 메시지는 _c 조각으로 나눠 보낸다 */
  var HEARTBEAT_MS = 4000;
  var OFFLINE_MS = 20000;
  var BROKERS = [
    { id: 'tbmq',    url: 'wss://demo.tbmq.io/mqtt',             user: 'demo' },
    { id: 'emqx',    url: 'wss://broker.emqx.io:8084/mqtt',      user: null },
    { id: 'hivemq',  url: 'wss://broker.hivemq.com:8884/mqtt',   user: null },
    { id: 'eclipse', url: 'wss://mqtt.eclipseprojects.io/mqtt',  user: null }
  ];
  var CODE_ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  /* 게스트 → 방장 패치에서 빼는 최상위 키 (기기마다 다른 로컬 전용 값) */
  var SKIP_ACT = { playerFaction: 1, notices: 1, mpLocal: 1, mp: 1 };
  /* 방장 → 전체 sync 패치에서 빼는 최상위 키 (기기마다 다른 로컬 전용 값) */
  var SKIP_SYNC = { playerFaction: 1, notices: 1, mpLocal: 1 };

  var S = {
    booted: false, pid: null, name: '',
    role: null,                 /* 'host' | 'guest' | null */
    code: null, tok: null, room: null,
    link: null, net: 'connecting', netWasOpen: false,
    screen: 'home',             /* 'home' | 'joinwait' | 'issued' | 'lobby' */
    inGame: false, started: false,
    seq: 0, base: null,
    inflight: false, dirty: false, applyingRemote: false,
    inflightTimer: 0, joinTimer: 0, joinTries: 0, joinCode: null,
    lastSeen: {}, pingTimer: 0, watchTimer: 0,
    msgN: 0, chunks: {},
    formMax: 2, formScen: 1, formDiff: 'normal', formCode: '',
    forceNet: null, needFull: false
  };
  var ui = null;                /* ui.js 가 넘겨 주는 내부 함수 묶음(UI.mp) */

  /* ---------- 작은 도구 ---------- */
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function esc(s) { return ui && ui.esc ? ui.esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function cleanName(s) { return String(s == null ? '' : s).replace(/[<>"'&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8); }
  function ls() { try { return (typeof localStorage !== 'undefined' && localStorage) ? localStorage : null; } catch (e) { return null; } }
  function ss() { try { return (typeof sessionStorage !== 'undefined' && sessionStorage) ? sessionStorage : null; } catch (e) { return null; } }
  function randInt(n) {
    try {
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n;
      }
    } catch (e) { /* 무시 */ }
    return Math.floor(Math.random() * n);
  }
  function randChars(n, alpha) {
    var s = '';
    for (var i = 0; i < n; i++) s += alpha.charAt(randInt(alpha.length));
    return s;
  }
  function genCode(len) { return randChars(len || 5, CODE_ALPHA); }
  function genTok() { return randChars(12, '0123456789abcdef'); }
  function genPid() { return 'p' + Date.now().toString(36) + randChars(5, '0123456789abcdefghijklmnopqrstuvwxyz'); }
  function ensurePid() {
    if (S.pid) return S.pid;
    var s = ss(), pid = null;
    try { pid = s ? s.getItem(PID_KEY) : null; } catch (e) { pid = null; }
    if (!pid) { pid = genPid(); try { if (s) s.setItem(PID_KEY, pid); } catch (e) { /* 무시 */ } }
    S.pid = pid;
    return pid;
  }
  function storedName() {
    if (S.name) return S.name;
    var n = null;
    try { n = ss() ? ss().getItem(NAME_KEY) : null; } catch (e) { n = null; }
    if (!n) { try { n = ls() ? ls().getItem(NAME_KEY) : null; } catch (e) { n = null; } }
    S.name = cleanName(n) || '';
    return S.name;
  }
  function saveName(n) {
    try { if (ss() && n) ss().setItem(NAME_KEY, n); } catch (e) { /* 무시 */ }
    try { if (ls() && n) ls().setItem(NAME_KEY, n); } catch (e) { /* 무시 */ }
  }

  /* ============================================================
     A. MQTT 3.1.1 over WebSocket (순수 브라우저 내장 WebSocket)
     ============================================================ */
  function toBytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
      else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }
  function fromBytes(b) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(b);
    var s = '', i = 0;
    while (i < b.length) {
      var c = b[i++];
      if (c < 0x80) s += String.fromCharCode(c);
      else if (c < 0xE0) s += String.fromCharCode(((c & 31) << 6) | (b[i++] & 63));
      else s += String.fromCharCode(((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63));
    }
    return s;
  }
  function arrOfBytes(b) { var a = []; for (var i = 0; i < b.length; i++) a.push(b[i]); return a; }
  function pushStr(arr, s) { var b = toBytes(s); arr.push((b.length >> 8) & 255, b.length & 255); for (var i = 0; i < b.length; i++) arr.push(b[i]); }
  function pushVarint(arr, n) { do { var b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; arr.push(b); } while (n > 0); }
  /* firstByte: CONNECT 0x10 · PUBLISH 0x30 · SUBSCRIBE 0x82 · PINGREQ 0xC0 · DISCONNECT 0xE0 */
  function mqttPacket(firstByte, parts) {
    var body = [], i, j;
    for (i = 0; i < parts.length; i++) { for (j = 0; j < parts[i].length; j++) body.push(parts[i][j]); }
    var out = [firstByte & 255];
    pushVarint(out, body.length);
    for (i = 0; i < body.length; i++) out.push(body[i]);
    return new Uint8Array(out);
  }

  function MqttLink(topic, opts) {
    this.topic = topic; this.opts = opts || {};
    this.ws = null; this.state = 'connecting'; this.dead = false;
    this.brokerIdx = (this.opts.brokerIdx || 0);
    this.rx = []; this.pid = 1; this.subbed = false;
    this.pingTimer = 0; this.pingAt = 0; this.backTimer = 0; this.connTimer = 0;
    this.connectedOnce = false; this.tries = 0;
    this.onMsg = opts.onMsg; this.onStatus = opts.onStatus;
    this.connect();
  }
  MqttLink.prototype.setStatus = function (st) {
    if (this.state === st) return;
    this.state = st;
    try { if (this.onStatus) this.onStatus(st, this); } catch (e) { /* 무시 */ }
  };
  MqttLink.prototype.pickBroker = function () {
    if (S.forceNet) {
      for (var i = 0; i < BROKERS.length; i++) if (BROKERS[i].id === S.forceNet) return BROKERS[i];
    }
    return BROKERS[this.brokerIdx % BROKERS.length];
  };
  MqttLink.prototype.connect = function () {
    if (this.dead) return;
    var self = this;
    var br = this.pickBroker();
    this.broker = br;
    this.rx = []; this.subbed = false;
    var ws;
    try { ws = new WebSocket(br.url, ['mqtt']); } catch (e) { this.fail(); return; }
    this.ws = ws;
    try { ws.binaryType = 'arraybuffer'; } catch (e) { /* 무시 */ }
    this.setStatus(this.connectedOnce ? 'reconnecting' : 'connecting');
    clearTimeout(this.connTimer);
    this.connTimer = setTimeout(function () {
      if (self.ws === ws && !self.subbed) { try { ws.close(); } catch (e) { /* 무시 */ } self.fail(); }
    }, 4000);
    ws.onopen = function () {
      if (self.ws !== ws) return;
      var flags = 0x02 | (br.user ? 0x80 : 0);      /* clean session + (username) */
      var parts = [[0, 4], arrOfBytes(toBytes('MQTT')), [4, flags, 0, 30]];
      var cid = []; pushStr(cid, 'sg3_' + String(S.pid || 'x').slice(0, 10) + '_' + randChars(4, 'abcdefghijklmnopqrstuvwxyz0123456789'));
      parts.push(cid);
      if (br.user) { var un = []; pushStr(un, br.user); parts.push(un); }
      try { ws.send(mqttPacket(0x10, parts)); } catch (e) { /* 무시 */ }
    };
    ws.onmessage = function (ev) {
      if (self.ws !== ws) return;
      var arr;
      if (typeof ev.data === 'string') arr = toBytes(ev.data);
      else arr = new Uint8Array(ev.data);
      self.feed(arr);
    };
    ws.onerror = function () { if (self.ws === ws) { try { ws.close(); } catch (e) { /* 무시 */ } } };
    ws.onclose = function () { if (self.ws !== ws) return; self.fail(); };
  };
  MqttLink.prototype.fail = function () {
    if (this.dead) return;
    var self = this;
    clearTimeout(this.connTimer); this.connTimer = 0;
    clearInterval(this.pingTimer); this.pingTimer = 0;
    this.ws = null; this.subbed = false;
    this.tries++;
    this.brokerIdx++;
    /* 88차(배포용) — 한 번도 연결된 적 없이 브로커 4곳을 두 바퀴 모두 실패하면
       네트워크가 막힌 환경(피클 미니앱 등)으로 보고 재연결을 멈추고 안내한다 */
    if (!this.connectedOnce && this.tries >= BROKERS.length * 2) {
      this.setStatus('offline');
      return;
    }
    this.setStatus('reconnecting');
    clearTimeout(this.backTimer);
    this.backTimer = setTimeout(function () { self.connect(); }, this.connectedOnce ? 1500 : 400);
  };
  MqttLink.prototype.retry = function () {
    if (this.dead) return;
    this.tries = 0;
    clearTimeout(this.backTimer);
    this.connect();
  };
  MqttLink.prototype.feed = function (arr) {
    var i;
    for (i = 0; i < arr.length; i++) this.rx.push(arr[i]);
    while (this.rx.length >= 2) {
      var first = this.rx[0], type = first >> 4, flags = first & 15;
      var mult = 1, len = 0, idx = 1, b;
      do {
        if (idx >= this.rx.length) return;
        b = this.rx[idx++]; len += (b & 127) * mult; mult *= 128;
      } while (b & 128);
      if (this.rx.length < idx + len) return;
      var body = this.rx.slice(idx, idx + len);
      this.rx.splice(0, idx + len);
      this.packet(type, flags, body);
    }
  };
  MqttLink.prototype.packet = function (type, flags, body) {
    var self = this;
    if (type === 2) {                                 /* CONNACK */
      var rc = body.length > 1 ? body[1] : 1;
      if (rc !== 0) { this.fail(); return; }
      clearTimeout(this.connTimer); this.connTimer = 0;
      var sub = [(this.pid >> 8) & 255, this.pid & 255]; this.pid = (this.pid + 1) & 0xffff;
      pushStr(sub, this.topic); sub.push(0);          /* QoS 0 */
      this.subbed = true;
      try { this.ws.send(mqttPacket(0x82, [sub])); } catch (e) { /* 무시 */ }
    } else if (type === 9) {                          /* SUBACK */
      this.connectedOnce = true;
      this.setStatus('connected');
      this.startPing();
    } else if (type === 3) {                          /* PUBLISH */
      if (body.length < 2) return;
      var tl = (body[0] << 8) | body[1];
      var pos = 2 + tl;
      var qos = (flags >> 1) & 3;
      if (qos > 0) pos += 2;
      if (pos > body.length) return;
      var txt = fromBytes(new Uint8Array(body.slice(pos)));
      try { if (this.onMsg) this.onMsg(txt); } catch (e) { /* 무시 */ }
    } else if (type === 13) {                         /* PINGRESP */
      this.pingAt = 0;
    }
  };
  MqttLink.prototype.startPing = function () {
    var self = this;
    clearInterval(this.pingTimer);
    this.pingTimer = setInterval(function () {
      if (self.dead || !self.ws) return;
      if (self.pingAt && Date.now() - self.pingAt > 12000) { try { self.ws.close(); } catch (e) { /* 무시 */ } return; }
      self.pingAt = Date.now();
      try { self.ws.send(new Uint8Array([0xC0, 0x00])); } catch (e) { /* 무시 */ }
    }, 15000);
  };
  MqttLink.prototype.send = function (txt) {
    if (!this.ws || !this.subbed || this.state !== 'connected') return false;
    try {
      var parts = []; pushStr(parts, this.topic);
      var b = toBytes(txt); for (var i = 0; i < b.length; i++) parts.push(b[i]);
      this.ws.send(mqttPacket(0x30, [parts]));
      return true;
    } catch (e) { return false; }
  };
  MqttLink.prototype.close = function () {
    this.dead = true;
    clearTimeout(this.connTimer); clearTimeout(this.backTimer); clearInterval(this.pingTimer);
    var ws = this.ws; this.ws = null; this.subbed = false;
    if (ws) { try { ws.close(); } catch (e) { /* 무시 */ } }
    this.setStatus('closed');
  };

  /* ============================================================
     B. 상태 차이(패치) — base → new 를 [[경로], 값] 목록으로
     ============================================================ */
  function diffWalk(a, b, path, out) {
    if (a === b) return;
    var ta = typeof a, tb = typeof b;
    if (a === null || b === null || ta !== 'object' || tb !== 'object') { out.s.push([path, b]); return; }
    var aArr = Array.isArray(a), bArr = Array.isArray(b);
    if (aArr !== bArr) { out.s.push([path, b]); return; }
    var i;
    if (aArr) {
      var n = Math.min(a.length, b.length);
      for (i = 0; i < n; i++) diffWalk(a[i], b[i], path.concat([i]), out);
      if (b.length > a.length) { for (i = a.length; i < b.length; i++) out.s.push([path.concat([i]), b[i]]); }
      else if (b.length < a.length) out.c.push([path, b.length]);
    } else {
      var k;
      for (k in a) {
        if (!Object.prototype.hasOwnProperty.call(a, k)) continue;
        if (Object.prototype.hasOwnProperty.call(b, k)) diffWalk(a[k], b[k], path.concat([k]), out);
        else out.d.push(path.concat([k]));
      }
      for (k in b) {
        if (!Object.prototype.hasOwnProperty.call(b, k)) continue;
        if (!Object.prototype.hasOwnProperty.call(a, k)) out.s.push([path.concat([k]), b[k]]);
      }
    }
  }
  function diffPatch(a, b, skipTop) {
    var out = { s: [], c: [], d: [] };
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
      if (a !== b) out.s.push([[], b]);
      return (out.s.length || out.c.length || out.d.length) ? out : null;
    }
    skipTop = skipTop || {};
    var k;
    for (k in a) {
      if (!Object.prototype.hasOwnProperty.call(a, k) || skipTop[k]) continue;
      if (Object.prototype.hasOwnProperty.call(b, k)) diffWalk(a[k], b[k], [k], out);
      else out.d.push([k]);
    }
    for (k in b) {
      if (!Object.prototype.hasOwnProperty.call(b, k) || skipTop[k]) continue;
      if (!Object.prototype.hasOwnProperty.call(a, k)) out.s.push([[k], b[k]]);
    }
    return (out.s.length || out.c.length || out.d.length) ? out : null;
  }
  /* 83차 M8 — __proto__ · constructor · prototype 키 접근을 원천 차단한다 */
  var DANGER_KEYS = ['__proto__', 'constructor', 'prototype'];
  function badKey(k) {
    if (typeof k === 'number') return false;
    if (typeof k !== 'string') return true;
    return DANGER_KEYS.indexOf(k) >= 0;
  }
  /* 값 안에 숨은 위험 키도 제거하고 순수 JSON 값으로 복사한다 */
  function safeValue(v, depth) {
    if (v === null || typeof v !== 'object') return v;
    if ((depth || 0) > 40) return null;
    if (Array.isArray(v)) {
      var arr = [];
      for (var i = 0; i < v.length; i++) arr.push(safeValue(v[i], (depth || 0) + 1));
      return arr;
    }
    var out = {};
    for (var k in v) {
      if (!Object.prototype.hasOwnProperty.call(v, k)) continue;
      if (badKey(k)) continue;
      out[k] = safeValue(v[k], (depth || 0) + 1);
    }
    return out;
  }
  function hasDangerKey(v, depth) {
    if (v === null || typeof v !== 'object') return false;
    if ((depth || 0) > 40) return true;
    for (var k in v) {
      if (!Object.prototype.hasOwnProperty.call(v, k)) continue;
      if (badKey(k)) return true;
      if (hasDangerKey(v[k], (depth || 0) + 1)) return true;
    }
    return false;
  }
  function parentOf(root, path, create) {
    var cur = root;
    for (var i = 0; i < path.length - 1; i++) {
      var k = path[i];
      if (badKey(k)) return null;
      var own = Object.prototype.hasOwnProperty.call(cur, k);
      if (!own || cur[k] === undefined || cur[k] === null || typeof cur[k] !== 'object') {
        if (!create) return null;
        cur[k] = typeof path[i + 1] === 'number' ? [] : {};
      }
      cur = cur[k];
      if (cur === null || typeof cur !== 'object') return null;
    }
    return cur;
  }
  function safePath(path) {
    if (!Array.isArray(path) || !path.length) return false;
    for (var i = 0; i < path.length; i++) {
      var k = path[i];
      if (badKey(k)) return false;
      /* 89차 N10 — 배열 인덱스는 작은 음 아닌 정수만 허용한다(거대한 빈 배열 생성 차단) */
      if (typeof k === 'number' && (!isFinite(k) || k < 0 || Math.floor(k) !== k || k > 100000)) return false;
    }
    return true;
  }
  function applyPatch(obj, p) {
    var i;
    if (!p) return obj;
    if (p.d) for (i = 0; i < p.d.length; i++) {
      var dp = p.d[i]; if (!safePath(dp)) continue;
      var dpPar = parentOf(obj, dp, false); if (dpPar) delete dpPar[dp[dp.length - 1]];
    }
    if (p.c) for (i = 0; i < p.c.length; i++) {
      var cp = p.c[i]; if (!cp || !safePath(cp[0])) continue;
      var cpPar = parentOf(obj, cp[0], false);
      if (cpPar) { var ck = cp[0][cp[0].length - 1]; if (ck === undefined) { if (Array.isArray(cpPar)) cpPar.length = cp[1]; } else cpPar[ck].length = cp[1]; }
    }
    if (p.s) for (i = 0; i < p.s.length; i++) {
      var sp = p.s[i], path = sp[0], val = sp[1];
      if (!safePath(path)) continue;
      if (!path.length) { obj = safeValue(val); continue; }
      var par = parentOf(obj, path, true); if (!par) continue;
      var lastK = path[path.length - 1];
      if (badKey(lastK)) continue;
      par[lastK] = safeValue(val);
    }
    return obj;
  }

  /* ============================================================
     83차 M8 — 게스트(손님) 패치 검증
     · 게스트가 보낸 패치는 자기 세력과 관련된 경로만 수정할 수 있다.
       · cities[성]: 지금 자기 성이거나, 자기가 잡은 전투 잠금의 목표 성
       · officers[장수]: 자기 세력 장수 · 자기(또는 잠금 목표) 성에 있는 장수 · 그 성의 포로
       · factions[세력]: 자기 세력 (또는 잠금 목표 성의 옛 주인 — 함락으로 alive=false)
       · relations/allies/instigated: 키에 자기 세력 id 가 들어간 쌍만
       · offices[세력]: 자기 세력만 · treasures: 자기 보물/자기 장수가 지닌 것만
       · ambushes[성]: 자기 세력의 첩자만
       · turn·year·month·phase·pendingBattles·mp·playerFaction·notices·commandLeft·saveFoodScale 등은 거부
     · 경로·값 안에 __proto__ · constructor · prototype 이 있으면 통째로 거부한다.
     ============================================================ */
  var GUEST_ROOTS = ['cities', 'officers', 'factions', 'relations', 'allies', 'spies', 'instigated', 'ambushes',
    'treasures', 'offices', 'log', 'stats', 'pendingEvents', 'eventsDone', 'chronicle',
    'emperorCity', 'emperorFaction', 'pendingTitle', 'pendingEmperor', 'stratBonus', 'commandLeft', 'liveBattle'];
  var GUEST_SCALARS = ['emperorCity', 'emperorFaction', 'pendingTitle', 'pendingEmperor', 'stratBonus', 'commandLeft', 'liveBattle'];
  var GUEST_TOP_ARRAYS = ['log', 'chronicle', 'pendingEvents'];
  var GUEST_MAX_ENTRIES = 20000;
  /* 89차 N10 — 손님 패치 값의 방어적 상한 검사.
     친구끼리 정상 멀티플레이를 깨뜨리지 않도록 엔진이 실제로 쓰는 범위보다 넉넉하게 두고,
     유한수가 아닌 수(NaN·Infinity)·음수 금지 필드의 음수·명백하게 터무니없는 값을 막는다. */
  var GUEST_MAX_NUM = 1e12;
  function guestSaneDeep(v, depth, cap) {
    if (depth > 8) return false;
    if (v === null || v === undefined) return true;
    var t = typeof v;
    if (t === 'number') return isFinite(v) && Math.abs(v) <= GUEST_MAX_NUM;
    if (t === 'string') return v.length <= 20000;
    if (t === 'boolean') return true;
    if (t !== 'object') return false;
    var cnt = 0;
    if (Array.isArray(v)) {
      if (v.length > 20000) return false;
      for (var i = 0; i < v.length; i++) {
        if (!guestSaneDeep(v[i], depth + 1)) return false;
        if (++cnt > 5000) return false;
      }
      return true;
    }
    for (var k in v) {
      if (!Object.prototype.hasOwnProperty.call(v, k)) continue;
      if (badKey(k)) return false;
      if (!guestSaneDeep(v[k], depth + 1)) return false;
      if (++cnt > cap) return false;
    }
    return true;
  }
  function guestNumberOk(root, path, v) {
    if (typeof v !== 'number') return true;
    if (!isFinite(v)) return false;
    if (path.length === 1 && (root === 'stratBonus' || root === 'commandLeft')) return v >= 0 && v <= 1e6;
    if (root === 'cities' && path.length === 3) {
      var ck = path[2];
      if (ck === 'order' || ck === 'train') return v >= 0 && v <= 100;
      if (ck === 'land' || ck === 'comm' || ck === 'flood' || ck === 'def') return v >= 0 && v <= 1000;
      return v >= 0 && v <= 1e9;
    }
    if (root === 'officers' && path.length === 3) {
      var ok = path[2];
      if (ok === 'loyalty' || ok === 'train') return v >= 0 && v <= 100;
      return v >= 0 && v <= 1e9;
    }
    if (root === 'factions' && path.length === 3) {
      if (path[2] === 'taxRate' || path[2] === 'trust') return v >= 0 && v <= 100;
      return v >= -1e9 && v <= 1e9;
    }
    if (root === 'relations' && path.length === 3) return v >= -100 && v <= 100;
    if (root === 'allies' || root === 'instigated') return v >= 0 && v <= 1e9;
    return Math.abs(v) <= GUEST_MAX_NUM;
  }
  function guestValueSane(root, path, val) {
    if (val && typeof val === 'object' && path.length === 2 && root === 'log') {
      /* 기록 한 줄 {y,m,t} — 문자열과 작은 수만 */
      return guestSaneDeep(val, 0, 100) && (typeof val.y !== 'number' || Math.abs(val.y) <= 1e5) && (typeof val.m !== 'number' || Math.abs(val.m) <= 1e5);
    }
    if (!guestSaneDeep(val, 0, 5000)) return false;
    if (typeof val === 'number') return guestNumberOk(root, path, val);
    if (val && typeof val === 'object' && !Array.isArray(val) && path.length <= 3) {
      var keys = Object.keys(val);
      for (var j = 0; j < keys.length; j++) {
        if (typeof val[keys[j]] === 'number' && !guestNumberOk(root, path.concat([keys[j]]), val[keys[j]])) return false;
      }
    }
    return true;
  }
  function guestPatchError(st, patch, fid, pid, lockOverride) {
    if (!patch || typeof patch !== 'object') return 'empty';
    if (!fid) return 'fid';
    var lock = lockOverride || ((st.mp && st.mp.lock && st.mp.lock.by === pid) ? st.mp.lock : null);
    var lockedTo = (lock && lock.kind === 'battle' && lock.by === pid && lock.to && st.cities && st.cities[lock.to]) ? lock.to : null;
    function cityAllowed(cn) {
      if (typeof cn !== 'string' || !st.cities || !st.cities[cn]) return false;
      if (st.cities[cn].owner === fid) return true;
      if (lockedTo && cn === lockedTo) return true;
      return false;
    }
    function officerAllowed(on) {
      if (typeof on !== 'string' || !st.officers || !st.officers[on]) return false;
      var o = st.officers[on];
      if (o.faction === fid) return true;
      if (o.city && cityAllowed(o.city)) return true;
      if (o.prisonCity && cityAllowed(o.prisonCity)) return true;
      return false;
    }
    function treasureAllowed(tid, val, isSet) {
      var ex = st.treasures ? st.treasures[tid] : null;
      if (ex) {
        var exOk = ex.vault === fid || (ex.holder && officerAllowed(ex.holder));
        if (!exOk) return false;
      }
      if (isSet && val && typeof val === 'object') {
        if (val.vault && val.vault !== fid) return false;
        if (val.holder && !officerAllowed(val.holder)) return false;
      }
      return true;
    }
    function valueAllowed(root, path, val, isSet) {
      if (isSet && hasDangerKey(val)) return false;
      if (root === 'spies') {
        if (path.length !== 2) return false;
        return !!(st.cities && st.cities[path[1]]);
      }
      if (root === 'ambushes') {
        if (!(st.cities && st.cities[path[1]])) return false;
        var exA = st.ambushes && st.ambushes[path[1]];
        if (exA && exA.faction !== fid) return false;
        if (isSet && path.length === 2 && val && typeof val === 'object' && val.faction !== fid) return false;
        return true;
      }
      if (root === 'treasures') return treasureAllowed(path[1], isSet ? val : null, isSet);
      if (root === 'stats') return typeof val === 'number' || typeof val === 'boolean' || val === null || typeof val === 'string';
      if (root === 'offices') return path.length >= 2 && path[1] === fid;
      return true;
    }
    function pathAllowed(path, val, isSet, isCut) {
      if (!safePath(path)) return false;
      var root = path[0];
      if (GUEST_ROOTS.indexOf(root) < 0) return false;
      if (path.length === 1) {
        /* 최상위 스칼라(작위·헌제 대기·commandLeft 등)나 기록 배열의 길이 조정(cut)만 허용 */
        if (isCut) return GUEST_TOP_ARRAYS.indexOf(root) >= 0;
        if (isSet) return GUEST_SCALARS.indexOf(root) >= 0;
        return false;
      }
      switch (root) {
        case 'cities': if (!cityAllowed(path[1])) return false; break;
        case 'officers': if (!officerAllowed(path[1])) return false; break;
        case 'factions':
          if (path[1] !== fid) {
            if (!(lockedTo && st.cities[lockedTo] && st.cities[lockedTo].owner === path[1])) return false;
          }
          break;
        case 'relations':
        case 'allies':
        case 'instigated':
          if (String(path[1] || '').indexOf(fid) < 0) return false;
          break;
        case 'offices':
          if (path[1] !== fid) return false;
          break;
        default: break;
      }
      if (!valueAllowed(root, path, val, isSet)) return false;
      /* 배열은 끝 부분만 · 객체는 통째 교체 금지(최상위·2단계 객체 통째 쓰기는 거부) */
      if (root === 'cities' || root === 'officers' || root === 'factions' || root === 'offices'
        || root === 'relations' || root === 'allies' || root === 'instigated' || root === 'treasures' || root === 'ambushes' || root === 'spies') {
        if (path.length < 3 && root !== 'relations' && root !== 'allies' && root !== 'instigated' && root !== 'spies') return false;
      }
      return true;
    }
    var n = 0;
    var i, keep;
    if (patch.d) {
      for (i = 0; i < patch.d.length; i++) {
        if (!Array.isArray(patch.d[i])) return 'd'; 
        if (!pathAllowed(patch.d[i], null, false)) return 'd:' + patch.d[i].join('.');
        if (++n > GUEST_MAX_ENTRIES) return 'size';
      }
    }
    if (patch.c) {
      for (i = 0; i < patch.c.length; i++) {
        var cp = patch.c[i];
        if (!cp || !Array.isArray(cp[0])) return 'c';
        var clen = cp[1];
        /* 89차 N10 — 자를 길이는 0 이상 정수만, 현재 배열보다 늘리는 cut 은 거부 */
        if (typeof clen !== 'number' || !isFinite(clen) || clen < 0 || Math.floor(clen) !== clen || clen > 20000) return 'c';
        var cur = st, okCur = true;
        for (var ci = 0; ci < cp[0].length; ci++) {
          if (cur === null || cur === undefined || typeof cur !== 'object') { okCur = false; break; }
          cur = cur[cp[0][ci]];
        }
        if (okCur && Array.isArray(cur) && clen > cur.length) return 'c';
        if (!pathAllowed(cp[0], cp[1], false, true)) return 'c:' + cp[0].join('.');
        if (++n > GUEST_MAX_ENTRIES) return 'size';
      }
    }
    if (patch.s) {
      for (i = 0; i < patch.s.length; i++) {
        var sp = patch.s[i];
        if (!sp || !Array.isArray(sp[0])) return 's';
        if (!pathAllowed(sp[0], sp[1], true)) return 's:' + sp[0].join('.');
        if (!guestValueSane(sp[0][0], sp[0], sp[1])) return 's:val:' + sp[0][0];
        if (++n > GUEST_MAX_ENTRIES) return 'size';
      }
    }
    return null;
  }
  /* 잠금 메시지의 lock 객체도 정해진 필드만 · 길이 제한해 받아들인다 */
  function cleanLock(m, pid) {
    var l = (m && m.lock && typeof m.lock === 'object') ? m.lock : {};
    var out = { by: pid, kind: l.kind === 'battle' ? 'battle' : (l.kind === 'month' ? 'month' : 'battle'),
      fid: typeof l.fid === 'string' ? l.fid.slice(0, 16) : null,
      officer: typeof l.officer === 'string' ? l.officer.slice(0, 24) : '',
      text: typeof l.text === 'string' ? l.text.slice(0, 80) : '⚔️ 전투 진행 중...' };
    if (typeof l.from === 'string') out.from = l.from.slice(0, 16);
    if (typeof l.to === 'string') out.to = l.to.slice(0, 16);
    return out;
  }

  /* ============================================================
     C. 전체 상태 압축(gzip via CompressionStream, 없으면 raw JSON)
     ============================================================ */
  function b64(u8) { var s = '', i; for (i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
  function unb64(s) { var bin = atob(s), u8 = new Uint8Array(bin.length), i; for (i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; }
  function packState(obj) {
    var json = JSON.stringify(obj);
    if (typeof CompressionStream !== 'undefined' && typeof Blob !== 'undefined' && typeof Response !== 'undefined') {
      try {
        var cs = new CompressionStream('gzip');
        var stream = new Blob([json]).stream().pipeThrough(cs);
        return new Response(stream).arrayBuffer().then(function (buf) { return 'gz:' + b64(new Uint8Array(buf)); },
          function () { return 'js:' + json; });
      } catch (e) { /* 아래 raw */ }
    }
    return Promise.resolve('js:' + json);
  }
  function unpackState(data) {
    if (typeof data !== 'string') return Promise.reject(new Error('bad'));
    if (data.indexOf('js:') === 0) {
      try { return Promise.resolve(JSON.parse(data.slice(3))); } catch (e) { return Promise.reject(e); }
    }
    if (data.indexOf('gz:') === 0 && typeof DecompressionStream !== 'undefined') {
      try {
        var bin = unb64(data.slice(3));
        var ds = new DecompressionStream('gzip');
        var stream = new Blob([bin]).stream().pipeThrough(ds);
        return new Response(stream).text().then(function (t) { return JSON.parse(t); });
      } catch (e) { return Promise.reject(e); }
    }
    return Promise.reject(new Error('압축을 풀 수 없다'));
  }

  /* ============================================================
     D. 방 채널 — 메시지 보내기/받기(조각 _c 재조립 포함)
     ============================================================ */
  function splitChunks(text) {
    var out = [], i = 0;
    while (i < text.length) { out.push(text.slice(i, i + MAX_CHUNK)); i += MAX_CHUNK; }
    return out.length ? out : [''];
  }
  function sendRaw(obj) {
    if (!S.link) return false;
    return S.link.send(JSON.stringify(obj));
  }
  function sendObj(obj) {
    if (!S.link) return false;
    if (!obj.pid) obj.pid = S.pid;
    if (S.code && !obj.c) obj.c = S.code;
    if (S.tok && !obj.tok && obj.t !== 'join') obj.tok = S.tok;
    var text = JSON.stringify(obj);
    if (text.length <= MAX_CHUNK) return S.link.send(text);
    var id = S.pid + '-' + (++S.msgN) + '-' + Date.now().toString(36);
    var parts = splitChunks(text), ok = true;
    for (var i = 0; i < parts.length; i++) {
      var one = sendRaw({ t: '_c', pid: S.pid, c: S.code, tok: S.tok, id: id, i: i, n: parts.length, d: parts[i] });
      ok = one && ok;
    }
    return ok;
  }
  function onLinkMessage(txt) {
    var m;
    try { m = JSON.parse(txt); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === '_c') {
      var b = S.chunks[m.id];
      if (!b) { b = S.chunks[m.id] = { n: m.n, parts: [], got: 0, ts: Date.now() }; }
      if (b.parts[m.i] === undefined) { b.parts[m.i] = m.d; b.got++; }
      if (b.got < b.n) return;
      delete S.chunks[m.id];
      try { m = JSON.parse(b.parts.join('')); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
    }
    handleMsg(m);
  }
  function handleMsg(m) {
    if (!m || !m.t) return;
    if (m.pid === S.pid) return;                             /* 브로커가 되돌려 준 내 메시지 */
    if (m.to && m.to !== S.pid) return;
    if (S.code && m.c && m.c !== S.code) return;
    if (S.tok && m.tok && m.tok !== S.tok) return;
    if (S.role === 'host') hostMsg(m);
    else if (S.role === 'guest') guestMsg(m);
  }

  /* ============================================================
     E. 네트워크 연결 상태
     ============================================================ */
  function openLink(code, tok) {
    closeLink();
    S.tok = tok || null; S.netWasOpen = false; S.net = 'connecting';
    var topic = TOPIC_PREFIX + code;
    var opts = { onMsg: onLinkMessage, onStatus: onNetStatus };
    S.link = new MqttLink(topic, opts);
    updateNetUi();
  }
  function closeLink() {
    if (S.link) { try { S.link.close(); } catch (e) { /* 무시 */ } }
    S.link = null; S.net = 'closed';
  }
  function onNetStatus(st) {
    var was = S.net;
    S.net = st;
    if (st === 'connected') {
      if (S.netWasOpen) onReconnected();
      else if (S.needBroadcastFull && S.role === 'host' && S.inGame) { S.needBroadcastFull = false; sendFullTo(null); }
      S.netWasOpen = true;
    }
    updateNetUi();
  }
  function onReconnected() {
    if (S.role === 'host') {
      if (S.inGame) { sendFullTo(null); }
      else if (S.room) hostBroadcastRoom();
    } else if (S.role === 'guest') {
      if (S.screen === 'joinwait') {
        sendRaw({ t: 'join', pid: S.pid, name: S.name, c: S.code });
      } else {
        sendObj({ t: 'hello', pid: S.pid, name: S.name, c: S.code });
        if (S.inGame) sendObj({ t: 'fullReq', pid: S.pid, c: S.code, seq: S.seq });
      }
    }
  }
  function updateNetUi() {
    var on = S.net === 'connected';
    var off = S.net === 'offline';
    var label = on ? '🟢 연결됨' : (S.net === 'closed' ? '⚪ 끊김' : (off ? '⚪ 연결 불가' : '🟡 재연결 중'));
    try {
      var els = document.querySelectorAll('[data-mpnet]');
      for (var i = 0; i < els.length; i++) {
        els[i].textContent = label;
        els[i].className = els[i].className.replace(/\b(mpnet on|mpnet warn|mpnet off)\b/g, ' ') + ' ' + (on ? 'on' : ((S.net === 'closed' || off) ? 'off' : 'warn'));
      }
      var msgs = document.querySelectorAll('[data-mpnetmsg]');
      for (var j = 0; j < msgs.length; j++) msgs[j].style.display = off ? '' : 'none';
    } catch (e) { /* 무시 */ }
  }
  function retryLink() {
    if (!S.link) { if (S.code) openLink(S.code, S.tok); return; }
    S.net = 'connecting';
    S.link.retry();
    updateNetUi();
  }
  function mpNetMsgHtml() {
    return '<div class="mpnetnote" data-mpnetmsg style="display:none">🌐 인터넷에 연결할 수 없습니다 — 같이하기는 온라인 연결이 필요한 기능입니다. 연결을 확인한 뒤 ' +
      '<button type="button" class="mpretry" data-mpretry>다시 시도</button></div>';
  }

  /* ============================================================
     F. 방 문서(로비) — 방장이 관리하고 방송한다
     ============================================================ */
  function hostBroadcastRoom() {
    if (!S.room) return;
    sendObj({ t: 'room', pid: S.pid, c: S.code, tok: S.room.tok, room: S.room });
  }
  function roomCount() { return S.room && S.room.order ? S.room.order.length : 0; }
  function hostMsg(m) {
    if (m.t === 'join') { hostOnJoin(m); return; }
    if (m.t === 'pick') { hostOnPick(m); return; }
    if (m.t === 'ready') { hostOnReady(m); return; }
    if (m.t === 'leave') { hostOnLeave(m); return; }
    if (m.t === 'hello') {
      if (!S.started) { if (S.room) hostBroadcastRoom(); return; }
      var hs = ui.state();
      if (hs && hs.mp && hs.mp.players[m.pid]) { S.lastSeen[m.pid] = Date.now(); sendFullTo(m.pid); }
      return;
    }
    if (m.t === 'ping') { onPing(m); return; }
    if (m.t === 'fullReq') { if (S.inGame) sendFullTo(m.pid); return; }
    if (!S.inGame) return;
    if (m.t === 'act') { hostOnAct(m); return; }
    if (m.t === 'lock') { hostOnLock(m); return; }
    if (m.t === 'unlock') { hostOnUnlock(m); return; }
    if (m.t === 'done') { hostOnDone(m); return; }
  }
  function hostOnJoin(m) {
    if (!S.room) return;
    var name = cleanName(m.name) || '손님';
    S.lastSeen[m.pid] = Date.now();
    if (!S.started) {
      var p = S.room.players[m.pid];
      if (!p) {
        if (S.room.order.length >= S.room.max) {
          sendObj({ t: 'deny', pid: S.pid, c: S.code, tok: S.room.tok, to: m.pid, why: 'full' });
          return;
        }
        p = S.room.players[m.pid] = { pid: m.pid, name: name, fid: null, ready: false, online: true, host: false };
        S.room.order.push(m.pid);
      } else {
        p.name = name; p.online = true;
      }
      hostBroadcastRoom();
      renderMultiSafe();
      return;
    }
    var st = ui.state();
    if (!st || !st.mp || !st.mp.on) return;
    var pl = st.mp.players[m.pid];
    if (!pl) {
      /* 새로고침·기기 재접속 — 이름이 같고 접속이 끊긴 빈자리를 되찾는다 */
      var old = null;
      (st.mp.order || []).forEach(function (pid) {
        var q = st.mp.players[pid];
        if (!old && q && pid !== S.pid && q.online === false && q.name === name) old = pid;
      });
      if (!old) { sendObj({ t: 'deny', pid: S.pid, c: S.code, tok: S.tok, to: m.pid, why: 'started' }); return; }
      var q2 = st.mp.players[old]; delete st.mp.players[old];
      q2.pid = m.pid; q2.online = true; st.mp.players[m.pid] = q2;
      for (var i = 0; i < st.mp.order.length; i++) if (st.mp.order[i] === old) st.mp.order[i] = m.pid;
      if (S.room && S.room.players[old]) {
        delete S.room.players[old]; S.room.players[m.pid] = q2;
        for (var j = 0; j < S.room.order.length; j++) if (S.room.order[j] === old) S.room.order[j] = m.pid;
      }
      updateBlocked(st);
      hostBroadcastDiff(S.pid);
      writeMpSave();
      sendFullTo(m.pid);
      return;
    }
    if (pl.online === false) { pl.online = true; updateBlocked(st); hostBroadcastDiff(S.pid); writeMpSave(); }
    sendFullTo(m.pid);
  }
  function hostOnPick(m) {
    if (!S.room || S.room.started) return;
    applyPick(m.pid, m.fid);
  }
  function hostOnReady(m) {
    if (!S.room || S.room.started) return;
    var p = S.room.players[m.pid]; if (!p) return;
    p.ready = !!m.on;
    hostBroadcastRoom();
    renderMultiSafe();
  }
  function hostOnLeave(m) {
    if (!S.room) return;
    if (!S.room.started) {
      if (S.room.players[m.pid]) { delete S.room.players[m.pid]; S.room.order = S.room.order.filter(function (x) { return x !== m.pid; }); hostBroadcastRoom(); renderMultiSafe(); }
      return;
    }
    var st = ui.state();
    if (st && st.mp && st.mp.players[m.pid]) {
      st.mp.players[m.pid].online = false;
      if (st.mp.lock && st.mp.lock.by === m.pid) st.mp.lock = null;
      updateBlocked(st); ui.renderAll(); hostBroadcastDiff(S.pid); writeMpSave();
      checkAllDoneAndAdvance();
    }
  }
  function applyPick(pid, fid) {
    if (!S.room || S.room.started) return;
    var p = S.room.players[pid]; if (!p) return;
    var sc = SG3.scenario(S.room.scenario);
    var okF = false;
    if (sc) sc.factions.forEach(function (f) { if (f.id === fid) okF = true; });
    if (!okF) return;
    var owner = null;
    S.room.order.forEach(function (q) { var r = S.room.players[q]; if (r && r.fid === fid && q !== pid) owner = q; });
    if (owner) { ui.toast('이미 다른 사람이 고른 군주다.'); return; }
    p.fid = fid; p.ready = false;
    hostBroadcastRoom();
    renderMultiSafe();
  }

  /* ============================================================
     G. 게임 동기화 — 방장
     ============================================================ */
  function inGameState(st) { return !!(st && st.mp && st.mp.on && S.inGame); }
  function updateBlocked(st) {
    if (!st || !st.mp || !st.mp.on) return;
    var me = st.mp.players ? st.mp.players[S.pid] : null;
    var lock = st.mp.lock;
    var blocked = false, why = '';
    if (st.ended) { blocked = true; why = '천하가 평정되었다.'; }
    else if (st.mp.advancing) { blocked = true; why = '달 넘김 처리 중이다 — 잠시 기다려 주세요.'; }
    else if (lock && lock.by !== S.pid) { blocked = true; why = (lock.text || '다른 군주가 전투 중이다') + ' — 잠시 기다려 주세요.'; }
    else if (me && me.done) { blocked = true; why = '턴 완료를 눌렀다 — [턴 완료 취소]를 누른 뒤 명령하세요.'; }
    else if (S.role === 'guest' && S.inflight) { blocked = true; why = '방장과 동기화 중… 잠깐만.'; }
    st.mpLocal = { blocked: blocked, why: why };
  }
  function hostBroadcastDiff(actorPid) {
    var st = ui.state();
    if (!inGameState(st)) return;
    var p = diffPatch(S.base, st, SKIP_SYNC);
    st.mp.seq = (st.mp.seq || 0) + 1;
    S.seq = st.mp.seq;
    if (!p) p = { s: [], c: [], d: [] };
    p.s.push([['mp', 'seq'], st.mp.seq]);
    S.base = clone(st);
    if (S.base && S.base.mpLocal !== undefined) delete S.base.mpLocal;
    var ok = sendObj({ t: 'sync', pid: S.pid, c: S.code, tok: S.tok, seq: S.seq, patch: p, by: actorPid || S.pid });
    if (!ok) S.needFull = true;
  }
  function sendFullTo(pid) {
    var st = ui.state();
    if (!inGameState(st)) return;
    var clean = clone(st);
    if (clean.mpLocal !== undefined) delete clean.mpLocal;
    if (clean.notices !== undefined) delete clean.notices;
    var seqAt = st.mp.seq || 0;
    packState(clean).then(function (data) {
      var msg = { t: 'full', pid: S.pid, c: S.code, tok: S.tok, seq: seqAt, data: data };
      if (pid) msg.to = pid;
      sendObj(msg);
    });
  }
  function nack(pid, why) {
    var st = ui.state();
    sendObj({ t: 'nack', pid: S.pid, c: S.code, tok: S.tok, to: pid, seq: st && st.mp ? st.mp.seq : 0, why: why || '' });
  }
  function hostOnAct(m) {
    var st = ui.state();
    if (!inGameState(st)) return;
    if (st.mp.advancing) return;
    if (m.seq !== st.mp.seq) { nack(m.pid, 'seq'); return; }
    if (st.mp.lock && st.mp.lock.by !== m.pid) { nack(m.pid, 'lock'); return; }
    var p = st.mp.players[m.pid]; if (!p) return;
    /* 83차 M8 — 게스트 패치는 자기 세력 관련 경로만 */
    var bad = guestPatchError(st, m.patch, p.fid, m.pid);
    if (bad) { nack(m.pid, 'patch'); return; }
    S.applyingRemote = true;
    try { applyPatch(st, m.patch); } catch (e) { S.applyingRemote = false; nack(m.pid, 'seq'); return; }
    S.applyingRemote = false;
    updateBlocked(st);
    ui.renderAll();
    hostBroadcastDiff(m.pid);
    writeMpSave();
  }
  function hostOnLock(m) {
    var st = ui.state();
    if (!inGameState(st)) return;
    if (st.mp.advancing) return;
    if (m.seq !== st.mp.seq) { nack(m.pid, 'seq'); return; }
    if (st.mp.lock && st.mp.lock.by !== m.pid) { nack(m.pid, 'lock'); return; }
    var pl = st.mp.players[m.pid]; if (!pl || !pl.fid) return;
    var lk = cleanLock(m, m.pid);
    lk.fid = pl.fid;                              /* 잠금 세력은 게스트 자기 세력으로 고정 */
    if (!lk.from || !lk.to || !st.cities[lk.to]) { nack(m.pid, 'patch'); return; }
    if (st.cities[lk.from] && st.cities[lk.from].owner !== pl.fid) { nack(m.pid, 'patch'); return; }
    var badL = guestPatchError(st, m.patch, pl.fid, m.pid, lk);
    if (badL) { nack(m.pid, 'patch'); return; }
    S.applyingRemote = true;
    try { applyPatch(st, m.patch); } catch (e) { S.applyingRemote = false; nack(m.pid, 'seq'); return; }
    S.applyingRemote = false;
    st.mp.lock = lk;
    st.mp.lock.by = m.pid;
    updateBlocked(st);
    ui.renderAll();
    hostBroadcastDiff(m.pid);
    writeMpSave();
  }
  function hostOnUnlock(m) {
    var st = ui.state();
    if (!inGameState(st)) return;
    if (st.mp.advancing) return;
    if (m.seq !== st.mp.seq) { nack(m.pid, 'seq'); return; }
    var pl2 = st.mp.players[m.pid]; if (!pl2) return;
    /* 83차 M8 — 전투 중 잠금 대상 성과 자기 세력 경로만 */
    var badU = guestPatchError(st, m.patch, pl2.fid, m.pid);
    if (badU) { nack(m.pid, 'patch'); return; }
    S.applyingRemote = true;
    try { applyPatch(st, m.patch); } catch (e) { S.applyingRemote = false; nack(m.pid, 'seq'); return; }
    S.applyingRemote = false;
    if (st.mp.lock && st.mp.lock.by === m.pid) st.mp.lock = null;
    updateBlocked(st);
    ui.renderAll();
    hostBroadcastDiff(m.pid);
    writeMpSave();
    checkAllDoneAndAdvance();
  }
  function hostOnDone(m) {
    var st = ui.state();
    if (!inGameState(st)) return;
    if (st.mp.advancing) return;
    var p = st.mp.players[m.pid]; if (!p) return;
    if (!!p.done === !!m.on) return;
    if (m.on && st.mp.lock && st.mp.lock.by !== m.pid) { nack(m.pid, 'lock'); return; }
    p.done = !!m.on;
    updateBlocked(st);
    ui.renderAll();
    hostBroadcastDiff(m.pid);
    writeMpSave();
    if (m.on) checkAllDoneAndAdvance();
  }
  function activePlayers(st) {
    var out = [];
    if (!st || !st.mp) return out;
    (st.mp.order || []).forEach(function (pid) {
      var p = st.mp.players[pid];
      if (!p || !p.fid) return;
      var cs = SG3Engine.citiesOf(st, p.fid);
      if (cs.length > 0 || p.online !== false) out.push(pid);
    });
    return out;
  }
  function allDoneNow(st) {
    var act = activePlayers(st);
    if (act.length < 2) return false;
    return act.every(function (pid) {
      var p = st.mp.players[pid];
      return p && (p.done || p.online === false);
    });
  }
  function checkAllDoneAndAdvance() {
    if (S.role !== 'host' || !S.inGame) return;
    var st = ui.state();
    if (!inGameState(st) || st.ended) return;
    if (st.mp.advancing || st.mp.lock) return;
    if (!allDoneNow(st)) return;
    hostAdvanceMonth();
  }
  function autoPlayBattle(b, st) {
    b.playerSide = 'none';
    var guard = 0;
    while (!b.over && guard++ < 400) SG3Battle.endPhase(b, st);
    if (!b.over) {
      b.over = true;
      b.result = { attackerWins: SG3Battle.troopsLeft(b, 'atk') > SG3Battle.troopsLeft(b, 'def'), reason: '자동 전투 판정',
        atkLoss: 0, defLoss: 0, atkRemain: SG3Battle.troopsLeft(b, 'atk'), defRemain: SG3Battle.troopsLeft(b, 'def') };
    }
  }
  function hostAdvanceMonth() {
    var st = ui.state();
    if (!inGameState(st) || st.endingRun) return;
    if (st.mp.advancing || st.ended) return;
    st.mp.advancing = true;
    st.mp.lock = { by: S.pid, kind: 'month', fid: null, officer: '', text: '⚙️ 달 넘김 처리 중...' };
    updateBlocked(st);
    ui.renderAll();
    var prevY = st.year, prevM = st.month;
    var evs = [];
    if (ui.setMonthBefore) ui.setMonthBefore();
    var r = SG3Engine.endTurn(st) || { ok: false };
    if (r.ok) {
      var revolts = [];
      if (r.battles && r.battles.length) {
        r.battles.forEach(function (pb) {
          try {
            var atkName = st.factions[pb.attacker] ? st.factions[pb.attacker].name : '적';
            var defName = st.factions[pb.defender] ? st.factions[pb.defender].name : '수비';
            var b = SG3Battle.create(st, { from: pb.from, to: pb.to, attacker: pb.attacker, officers: pb.officers, playerSide: 'none' });
            autoPlayBattle(b, st);
            SG3Battle.toEngine(st, b);
            var win = !!(b.result && b.result.attackerWins);
            evs.push('⚔ ' + atkName + '군이 ' + pb.to + '을(를) 공격 — ' + defName + '군이 ' + (win ? '성을 잃었다' : '막아냈다'));
          } catch (e) { /* 무시 */ }
        });
        var r2 = SG3Engine.resumeAfterBattles(st) || {};
        revolts = r2.revolts || [];
      } else {
        revolts = r.revolts || [];
      }
      if (revolts.length) {
        revolts.slice().forEach(function (cn) {
          var rr = SG3Engine.resolveRevolt(st, cn, 'force');
          if (rr && rr.ok) evs.push('⚑ ' + cn + ' 민란 — 무력으로 진압했다.');
        });
        SG3Engine.resumeAfterRevolts(st);
      }
    }
    (st.mp.order || []).forEach(function (pid) { if (st.mp.players[pid]) st.mp.players[pid].done = false; });
    st.mp.advancing = false;
    st.mp.lock = null;
    updateBlocked(st);
    ui.renderAll();
    hostBroadcastDiff(S.pid);
    writeMpSave();
    if (evs.length) sendObj({ t: 'ev', pid: S.pid, c: S.code, tok: S.tok, msgs: evs });
    if (ui.afterMonth) ui.afterMonth(prevY, prevM, evs);
  }

  /* ============================================================
     H. 게임 동기화 — 게스트
     ============================================================ */
  function guestMsg(m) {
    if (m.t === 'room') { guestOnRoom(m); return; }
    if (m.t === 'deny') { guestOnDeny(m); return; }
    if (m.t === 'full') { guestOnFull(m); return; }
    if (m.t === 'sync') { guestOnSync(m); return; }
    if (m.t === 'nack') { guestOnNack(m); return; }
    if (m.t === 'ev') {
      (m.msgs || []).forEach(function (t, i) { setTimeout(function () { ui.toast(t); }, i * 450); });
      return;
    }
  }
  function guestOnRoom(m) {
    if (!m.room || m.room.code !== S.code) return;
    S.room = m.room;
    S.tok = m.room.tok;
    clearInterval(S.joinTimer); S.joinTimer = 0;
    if (S.inGame) return;
    if (S.screen === 'joinwait' || S.screen === 'home') S.screen = 'lobby';
    if (S.room.started) {
      /* 이미 시작한 방 — 곧 full 이 온다 */
      renderMultiSafe();
      return;
    }
    renderMultiSafe();
  }
  function guestOnDeny(m) {
    clearInterval(S.joinTimer); S.joinTimer = 0;
    var why = m.why === 'full' ? '방이 가득 찼다 (최대 인원 초과).' : (m.why === 'started' ? '이미 시작된 방이다.' : '방에 들어갈 수 없다.');
    ui.toast(why);
    closeLink();
    S.role = null; S.room = null; S.screen = 'home'; S.started = false; S.inGame = false;
    renderMultiSafe();
  }
  function guestOnFull(m) {
    unpackState(m.data).then(function (canon) {
      if (S.role !== 'guest' || !canon || !canon.mp) return;
      if (!S.inGame) {
        var pl = canon.mp.players ? canon.mp.players[S.pid] : null;
        if (!pl || !pl.fid) { ui.toast('이 방의 참가자가 아니다.'); S.screen = 'home'; renderMultiSafe(); return; }
        S.seq = typeof m.seq === 'number' ? m.seq : (canon.mp.seq || 0);
        S.base = clone(canon);
        if (S.base.mpLocal !== undefined) delete S.base.mpLocal;
        var obj = clone(canon);
        obj.playerFaction = pl.fid;
        obj.notices = [];
        S.inGame = true; S.started = true; S.tok = canon.mp.tok || S.tok;
        S.elimShown = false;
        if (S.room) S.room.started = true;
        S.applyingRemote = true;
        ui.begin(obj);
        S.applyingRemote = false;
        updateBlocked(obj);
        updateBar();
        var fn = canon.factions && canon.factions[pl.fid] ? canon.factions[pl.fid].name : '';
        ui.toast('🎮 ' + fn + '군으로 참전했다!');
      } else {
        S.seq = typeof m.seq === 'number' ? m.seq : (canon.mp.seq || 0);
        S.base = clone(canon);
        S.inflight = false; clearTimeout(S.inflightTimer); S.inflightTimer = 0; S.dirty = false;
        adoptState(canon);
        ui.toast('방 상태를 다시 맞췄다.');
      }
    }).catch(function () { ui.toast('방 상태를 풀지 못했다.'); });
  }
  function guestOnSync(m) {
    var st = ui.state();
    if (!S.inGame || !st) return;
    if (m.seq <= S.seq) return;
    if (m.seq !== S.seq + 1) { requestFull(); return; }
    var newBase;
    try { newBase = applyPatch(clone(S.base), m.patch); } catch (e) { requestFull(); return; }
    S.seq = m.seq;
    if (S.base && S.base.mpLocal !== undefined) delete S.base.mpLocal;
    S.base = newBase;
    if (m.by === S.pid) { S.inflight = false; clearTimeout(S.inflightTimer); S.inflightTimer = 0; S.dirty = false; }
    adoptState(newBase);
  }
  function guestOnNack(m) {
    S.inflight = false; clearTimeout(S.inflightTimer); S.inflightTimer = 0; S.dirty = false;
    if (m.why === 'lock') ui.toast('다른 군주가 전투 중이라 명령을 보낼 수 없다 — 상태를 다시 맞춘다.');
    else ui.toast('동시에 명령이 겹쳐 방장 상태로 다시 맞췄다.');
    requestFull();
  }
  function requestFull() {
    if (S.role !== 'guest') return;
    if (!S.link || S.net !== 'connected') { S.needFull = true; return; }
    sendObj({ t: 'fullReq', pid: S.pid, c: S.code, tok: S.tok, seq: S.seq });
  }
  /* 게스트: 정본(canon) 상태를 내 기기에 맞춰 갈아 끼운다 */
  function adoptState(canon) {
    if (!canon || !canon.mp) return;
    var cur = ui.state();
    var prevY = cur ? cur.year : null, prevM = cur ? cur.month : null;
    var pl = canon.mp.players ? canon.mp.players[S.pid] : null;
    var obj = clone(canon);
    obj.playerFaction = (S.role === 'guest' && pl && pl.fid) ? pl.fid : canon.playerFaction;
    obj.notices = (cur && cur.notices) ? cur.notices : [];
    if (S.base && S.base.mpLocal !== undefined) delete S.base.mpLocal;
    S.applyingRemote = true;
    ui.setState(obj);
    S.applyingRemote = false;
    updateBlocked(obj);
    ui.applyRemote();
    updateBar();
    if (prevY !== null && (prevY !== obj.year || prevM !== obj.month)) {
      if (ui.monthChanged) ui.monthChanged(obj.year, obj.month);
    }
    if (obj.ended && ui.ended) ui.ended(obj);
  }
  function flushGuest() {
    if (S.role !== 'guest' || !S.inGame) return;
    if (S.inflight) return;
    var st = ui.state();
    if (!st) return;
    var p = diffPatch(S.base, st, SKIP_ACT);
    if (!p) { S.dirty = false; updateBlocked(st); return; }
    S.inflight = true; S.dirty = false;
    updateBlocked(st);
    var ok = sendObj({ t: 'act', pid: S.pid, c: S.code, tok: S.tok, seq: S.seq, patch: p });
    if (!ok) { S.inflight = false; S.needFull = true; return; }
    clearTimeout(S.inflightTimer);
    S.inflightTimer = setTimeout(function () {
      if (S.inflight) { S.inflight = false; requestFull(); }
    }, 9000);
  }
  function markDirty() {
    S.dirty = true;
    if (!S.inflight) flushGuest();
  }

  /* ============================================================
     I. 게임 중 화면 갱신 — 턴 칩 · 대기/전투 배너 · 버튼 이름
     ============================================================ */
  function playerChipInfo(st, pid) {
    var p = st.mp.players[pid];
    var f = p && p.fid ? st.factions[p.fid] : null;
    var name = f ? f.name : (p ? p.name : '?');
    var lock = st.mp.lock;
    var state = '명령중', cls = 'wait', mark = '⏳';
    if (st.mp.advancing) { state = '처리중'; cls = 'wait'; mark = '⚙️'; }
    else if (p && p.online === false) { state = '끊김'; cls = 'off'; mark = '🔌'; }
    else if (lock && lock.by === pid) { state = '전투중'; cls = 'battle'; mark = '⚔️'; }
    else if (p && p.done) { state = '완료'; cls = 'done'; mark = '✅'; }
    return { pid: pid, fid: p ? p.fid : null, name: name, ruler: f ? f.ruler : '', cls: cls, mark: mark, state: state, me: pid === S.pid };
  }
  function checkMyElimination(st) {
    if (S.elimShown) return;
    if (!st || !st.mp || !st.mp.on || !st.mp.players) return;
    var me = st.mp.players[S.pid];
    if (!me || !me.fid) return;
    if (st.ended) return;
    var cs = SG3Engine.citiesOf(st, me.fid);
    if (cs.length === 0 && (st.mp.order || []).length > 1) {
      S.elimShown = true;
      if (ui && ui.ended) ui.ended({ ended: 'lose', playerFaction: me.fid });
    }
  }
  function updateBar() {
    if (!ui) return;
    var st = ui.state();
    var bar = document.getElementById('mpbar');
    var ban = document.getElementById('mpbanner');
    if (!bar) return;
    if (!st || !st.mp || !st.mp.on) {
      bar.classList.add('hidden');
      if (ban) ban.classList.add('hidden');
      return;
    }
    checkMyElimination(st);
    bar.classList.remove('hidden');
    var chips = [];
    (st.mp.order || []).forEach(function (pid) { if (st.mp.players[pid]) chips.push(playerChipInfo(st, pid)); });
    var chipsEl = document.getElementById('mp-chips');
    if (chipsEl) {
      chipsEl.innerHTML = chips.map(function (c) {
        return '<span class="mpchip ' + c.cls + (c.me ? ' me' : '') + '" data-pid="' + esc(c.pid) + '" data-state="' + c.cls + '">' +
          '<b>' + esc(c.name) + '</b>' + (c.me ? ' <i>나</i>' : '') + ' ' + c.mark + c.state + '</span>';
      }).join('');
    }
    var me = st.mp.players ? st.mp.players[S.pid] : null;
    var tb = document.getElementById('turnbtn');
    if (tb) {
      if (me && me.done) tb.textContent = '턴 완료 취소 (대기 중)';
      else tb.textContent = '턴 완료 (다음 달 대기)';
      tb.classList.toggle('mpdone', !!(me && me.done));
      tb.classList.toggle('mplock', !!(st.mp.lock && st.mp.lock.by !== S.pid));
    }
    if (!ban) return;
    var lock = st.mp.lock;
    var others = chips.filter(function (c) { return !c.me; });
    var pending = others.filter(function (c) { return c.cls !== 'done' && c.cls !== 'off'; });
    var txt = '', cls = '';
    if (st.ended) { txt = st.ended === 'win' ? '🏆 천하통일 — 게임이 끝났다' : '☠ 세력이 멸망했다'; cls = 'end'; }
    else if (st.mp.advancing) { txt = '⚙️ 전원 턴 완료 — 다음 달로 넘어가는 중…'; cls = 'month'; }
    else if (lock && lock.by !== S.pid) { txt = (lock.text || '⚔️ 전투 진행 중...') + ' — 잠시만 기다려 주세요'; cls = 'lock'; }
    else if (me && me.done && pending.length) {
      txt = '⏳ 턴 완료 — 다른 군주의 명령을 기다리는 중… (' + pending.map(function (c) { return c.name + ' ' + c.mark + c.state; }).join(' · ') + ')';
      cls = 'wait';
    } else if (me && me.done && !pending.length) {
      txt = '⏳ 전원 완료 — 곧 다음 달로 넘어간다…'; cls = 'wait';
    }
    if (txt) { ban.textContent = txt; ban.className = 'mpbanner ' + cls; }
    else { ban.className = 'mpbanner hidden'; }
    updateNetUi();
  }

  /* ============================================================
     J. UI — 첫 화면(같이하기) · 방 코드 발급 · 대기실
     ============================================================ */
  function renderMultiSafe() {
    try {
      if (ui && ui.startScreen && ui.startScreen() === 'multi') ui.renderStart();
    } catch (e) { /* 무시 */ }
  }
  function copyText(text, okMsg) {
    var done = function () { ui.toast(okMsg || '복사했다.'); };
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, okMsg); });
        return;
      }
    } catch (e) { /* 아래 */ }
    fallbackCopy(text, okMsg);
  }
  function fallbackCopy(text, okMsg) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-999px'; ta.style.top = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      ui.toast(ok ? (okMsg || '복사했다.') : '복사가 막혔다 — 코드를 직접 적어 주세요: ' + text);
    } catch (e) { ui.toast('복사가 막혔다 — 코드를 직접 적어 주세요: ' + text); }
  }
  function shareUrl() {
    var base = '';
    try {
      base = String(location.href || '').split('#')[0].split('?')[0];
    } catch (e) { base = ''; }
    return base + '?room=' + S.code;
  }
  function scenName(id) {
    var sc = SG3.scenario(id);
    return sc ? String(sc.title).replace(/^\d+년\s*·\s*/, '') : '';
  }
  function diffName(k) { return k === 'easy' ? '하' : (k === 'hard' ? '상' : '중'); }
  function renderHome() {
    var el = document.getElementById('start');
    if (!el) return;
    var saves = readMpSave();
    var max = S.formMax || 2, scen = S.formScen || 1, diff = S.formDiff || 'normal';
    var h = ui.startTop('← 이전');
    h += '<div class="mpwrap"><div class="mpcard mp-home">';
    h += '<div class="mpbrand"><div class="cn">🤝 같이하기</div>' +
      '<div class="en">2~4인 · 방 코드 턴제 멀티플레이</div>' +
      '<div class="sub">각자 다른 군주를 맡아 같은 달에 명령을 내리고, 참여한 모두가 <b>[턴 완료]</b>를 누르면 다음 달로 넘어갑니다.</div></div>';
    h += '<div class="mprow"><span class="mpk">닉네임</span><input id="mp-name" class="mpin" maxlength="8" placeholder="예: 아들" value="' + esc(S.name || '') + '"></div>';
    h += '<div class="mpsec">🏯 방 만들기 <i>(방장)</i></div>';
    h += '<div class="mprow"><span class="mpk">최대 인원</span><div class="mpchips" id="mp-max">' +
      [2, 3, 4].map(function (n) { return '<button type="button" class="mpchipb' + (n === max ? ' on' : '') + '" data-max="' + n + '">' + n + '인</button>'; }).join('') + '</div></div>';
    h += '<div class="mprow"><span class="mpk">시나리오</span><select id="mp-scen" class="mpsel">' +
      SG3.SCENARIOS.map(function (s) { return '<option value="' + s.id + '"' + (s.id === scen ? ' selected' : '') + '>' + esc(s.title) + '</option>'; }).join('') + '</select></div>';
    h += '<div class="mprow"><span class="mpk">난이도</span><div class="mpchips" id="mp-diff">' +
      [['easy', '하 (초급)'], ['normal', '중 (보통)'], ['hard', '상 (고급)']].map(function (d) {
        return '<button type="button" class="mpchipb' + (d[0] === diff ? ' on' : '') + '" data-diff="' + d[0] + '">' + esc(d[1]) + '</button>';
      }).join('') + '</div></div>';
    h += '<button type="button" class="mpbig gold" id="mp-create">방 만들기 — 방 코드 발급</button>';
    h += '<div class="mpsec">🚪 방 참가하기 <i>(손님)</i></div>';
    h += '<div class="mpjoinrow"><input id="mp-code" class="mpcodein" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="방 코드 5자리" value="' + esc(S.formCode || '') + '">' +
      '<button type="button" class="mpbig" id="mp-join">참가하기</button></div>';
    if (saves) {
      var sc2 = saves.state.mp && saves.state.mp.players ? Object.keys(saves.state.mp.players).length : 0;
      h += '<button type="button" class="mpbig mpresume" id="mp-resume">▶ 이어하기 — 방 ' + esc(saves.room.code) + ' · ' +
        saves.state.year + '년 ' + saves.state.month + '월 · ' + sc2 + '인</button>';
    }
    h += '<div class="mpnote">방 코드는 무작위 5자리입니다. 같이 할 사람은 같은 주소에서 코드를 넣거나 <b>[링크 복사]</b>로 보낸 링크를 열면 됩니다. ' +
      '연결은 공개 MQTT(WSS) 채널을 거치며, 방 코드·세션 토큰이 다른 방과 섞이지 않게 막습니다.</div>';
    h += '</div></div>';
    el.innerHTML = h;
    ui.wireStartTop();
    var nameEl = document.getElementById('mp-name');
    if (nameEl) nameEl.oninput = function () { S.name = cleanName(nameEl.value); };
    Array.prototype.forEach.call(el.querySelectorAll('#mp-max [data-max]'), function (b) {
      b.onclick = function () { S.formMax = parseInt(b.getAttribute('data-max'), 10) || 2; renderHome(); };
    });
    Array.prototype.forEach.call(el.querySelectorAll('#mp-diff [data-diff]'), function (b) {
      b.onclick = function () { S.formDiff = b.getAttribute('data-diff'); renderHome(); };
    });
    var scenEl = document.getElementById('mp-scen');
    if (scenEl) scenEl.onchange = function () { S.formScen = parseInt(scenEl.value, 10) || 1; };
    var codeEl = document.getElementById('mp-code');
    if (codeEl) codeEl.oninput = function () { S.formCode = String(codeEl.value || '').toUpperCase(); };
    var cr = document.getElementById('mp-create');
    if (cr) cr.onclick = function () { createRoom(S.formMax, S.formScen, S.formDiff, S.name); };
    var jn = document.getElementById('mp-join');
    if (jn) jn.onclick = function () {
      var v = String((document.getElementById('mp-code') || {}).value || S.formCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (v.length < 4) { ui.toast('방 코드를 확인하세요 (5자리).'); return; }
      joinRoom(v, S.name);
    };
    var rs = document.getElementById('mp-resume');
    if (rs) rs.onclick = function () { resumeHost(); };
  }
  function renderJoinWait() {
    var el = document.getElementById('start');
    if (!el) return;
    var h = ui.startTop('← 이전');
    h += '<div class="mpwrap"><div class="mpcard mp-issued"><div class="mptitle">🚪 방에 연결하는 중…</div>' +
      '<div class="mpcode" id="mp-code-big">' + esc(S.code || '') + '</div>' +
      '<div class="mpsub">방장이 있는 방을 찾고 있습니다… <span data-mpnet class="mpnet warn">🟡 재연결 중</span></div>' +
      mpNetMsgHtml() +
      '<div class="mpbtns"><button type="button" class="mpbig" id="mp-wait-cancel">← 취소</button></div></div></div>';
    el.innerHTML = h;
    ui.wireStartTop();
    var c = document.getElementById('mp-wait-cancel');
    if (c) c.onclick = function () { leave(); };
    updateNetUi();
  }
  function renderIssued() {
    var el = document.getElementById('start');
    if (!el) return;
    var r = S.room || {};
    var h = ui.startTop('← 이전');
    h += '<div class="mpwrap"><div class="mpcard mp-issued">';
    h += '<div class="mptitle">✅ 방 코드가 발급되었습니다</div>';
    h += '<div class="mpcode" id="mp-code-big">' + esc(r.code || S.code || '') + '</div>';
    h += '<div class="mpsub">최대 ' + (r.max || 2) + '인 · ' + esc(scenName(r.scenario)) + ' · 난이도 ' + esc(diffName(r.difficulty)) +
      ' <span data-mpnet class="mpnet warn">🟡</span></div>';
    h += mpNetMsgHtml();
    h += '<div class="mplinkbox" id="mp-link">' + esc(shareUrl()) + '</div>';
    h += '<div class="mpbtns">' +
      '<button type="button" class="mpbig" id="mp-copy">🔗 링크 복사</button>' +
      '<button type="button" class="mpbig" id="mp-copy-code">📋 코드 복사</button>' +
      '<button type="button" class="mpbig gold" id="mp-lobby-open">대기실 열기 ▶</button></div>';
    h += '<div class="mpnote">같이 할 사람에게 방 코드 <b>' + esc(r.code || S.code || '') + '</b> 또는 링크를 보내세요. 링크를 열면 자동으로 이 방에 들어갑니다.</div>';
    h += '</div></div>';
    el.innerHTML = h;
    ui.wireStartTop();
    var c1 = document.getElementById('mp-copy');
    if (c1) c1.onclick = function () { copyText(shareUrl(), '링크를 복사했다: ' + shareUrl()); };
    var c2 = document.getElementById('mp-copy-code');
    if (c2) c2.onclick = function () { copyText(String(S.code || ''), '방 코드를 복사했다: ' + S.code); };
    var op = document.getElementById('mp-lobby-open');
    if (op) op.onclick = function () { S.screen = 'lobby'; renderMultiSafe(); };
    updateNetUi();
  }
  function renderLobby() {
    var el = document.getElementById('start');
    if (!el) return;
    var r = S.room;
    if (!r) { S.screen = 'joinwait'; renderJoinWait(); return; }
    var sc = SG3.scenario(r.scenario);
    var isHost = S.role === 'host';
    var pids = r.order || Object.keys(r.players || {});
    var me = r.players ? r.players[S.pid] : null;
    var h = ui.startTop('← 이전');
    h += '<div class="mpwrap"><div class="mpcard mp-lobby">';
    h += '<div class="mptop"><div><div class="mptitle">🏯 대기실</div>' +
      '<div class="mpsub">방 코드 <b class="mpcodeinl" id="mp-room-code">' + esc(r.code) + '</b> · ' + esc(scenName(r.scenario)) +
      ' · 난이도 ' + esc(diffName(r.difficulty)) + ' · 최대 ' + r.max + '인 · ' +
      '<span data-mpnet class="mpnet warn">🟡</span></div></div></div>';
    h += mpNetMsgHtml();
    h += '<div class="mpbtns"><button type="button" class="mpbig" id="mp-copy">🔗 링크 복사</button>' +
      '<button type="button" class="mpbig" id="mp-copy-code">📋 코드 복사</button></div>';
    h += '<div class="mpsec">👥 참가자 <i>(' + pids.length + ' / ' + r.max + ')</i></div>';
    h += '<div class="mpplayers" id="mp-players">';
    pids.forEach(function (pid) {
      var p = r.players[pid]; if (!p) return;
      var f = p.fid && sc ? sc.factions.filter(function (x) { return x.id === p.fid; })[0] : null;
      h += '<div class="mpplayer' + (pid === S.pid ? ' me' : '') + (p.ready ? ' ready' : '') + '" data-pid="' + esc(pid) + '">' +
        '<span class="mpwho">' + (p.host ? '👑 ' : '') + esc(p.name) + (pid === S.pid ? ' <i>나</i>' : '') + '</span>' +
        '<span class="mpfid">' + (f ? '<b>' + esc(f.ruler) + '</b> · ' + esc(f.name) + '군' : '<span class="none">군주 미선택</span>') + '</span>' +
        '<span class="mpready">' + (p.ready ? '✅ 준비 완료' : '⏳ 준비 중') + '</span></div>';
    });
    h += '</div>';
    h += '<div class="mpsec">🎖 군주 선택 <i>— 이미 고른 군주는 다른 사람이 고를 수 없습니다</i></div>';
    h += '<div class="mprulers" id="mp-rulers">';
    (sc ? sc.factions : []).forEach(function (f) {
      var owner = null;
      pids.forEach(function (q) { var rp = r.players[q]; if (rp && rp.fid === f.id) owner = q; });
      var mine = me && me.fid === f.id;
      var taken = !!(owner && owner !== S.pid);
      h += '<button type="button" class="mpruler' + (mine ? ' mine' : '') + (taken ? ' taken' : '') + '" data-fid="' + esc(f.id) + '"' + (taken ? ' disabled' : '') + '>' +
        ui.por(f.ruler, 'sm') +
        '<span class="mr-t"><b>' + esc(f.name) + '군</b><i>' + esc(f.ruler) + ' · 성 ' + f.cities.length + '</i></span>' +
        (mine ? '<span class="mr-tag mine">내 군주 ✓</span>' : (taken ? '<span class="mr-tag taken">선택됨</span>' : '<span class="mr-tag">고르기</span>')) +
        '</button>';
    });
    h += '</div>';
    h += '<div class="mpactions">';
    h += '<button type="button" class="mpbig' + (me && me.ready ? ' on' : '') + '" id="mp-ready">' + (me && me.ready ? '✅ 준비 완료 — 누르면 취소' : '준비 완료 ✓') + '</button>';
    if (isHost) {
      var canStart = pids.length >= 2 && pids.every(function (pid) { var p = r.players[pid]; return p && p.fid && p.ready; });
      h += '<button type="button" class="mpbig gold" id="mp-startgame"' + (canStart ? '' : ' disabled') + '>천하 시작! ▶</button>';
      h += '<div class="mpstarthint" id="mp-starthint">' + (canStart ? '모두 준비됐다 — [천하 시작!]을 누르면 전원이 동시에 게임으로 들어간다.'
        : '2명 이상 · 전원 군주 선택 + 준비 완료 시 시작할 수 있다.') + '</div>';
    } else {
      h += '<div class="mpstarthint" id="mp-guestwait">방장이 [천하 시작!]을 누르면 게임이 시작된다…</div>';
    }
    h += '</div>';
    h += '<button type="button" class="mpback" id="mp-leave">← 방 나가기</button>';
    h += '</div></div>';
    el.innerHTML = h;
    ui.wireStartTop();
    var c1 = document.getElementById('mp-copy');
    if (c1) c1.onclick = function () { copyText(shareUrl(), '링크를 복사했다: ' + shareUrl()); };
    var c2 = document.getElementById('mp-copy-code');
    if (c2) c2.onclick = function () { copyText(String(S.code || ''), '방 코드를 복사했다: ' + S.code); };
    Array.prototype.forEach.call(el.querySelectorAll('#mp-rulers [data-fid]'), function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        var fid = b.getAttribute('data-fid');
        pickRuler(fid);
      };
    });
    var rb = document.getElementById('mp-ready');
    if (rb) rb.onclick = function () { toggleReady(); };
    var sb = document.getElementById('mp-startgame');
    if (sb) sb.onclick = function () { if (!sb.disabled) startGame(); };
    var lv = document.getElementById('mp-leave');
    if (lv) lv.onclick = function () { leave(); };
    updateNetUi();
  }
  function renderMulti() {
    if (!ui) return;
    if (S.screen === 'issued') renderIssued();
    else if (S.screen === 'lobby') renderLobby();
    else if (S.screen === 'joinwait') renderJoinWait();
    else renderHome();
  }

  /* ============================================================
     K. 방 만들기 · 참가 · 시작 · 이어하기
     ============================================================ */
  function createRoom(max, scenario, difficulty, name) {
    boot();
    leaveInternal(true);
    ensurePid();
    S.role = 'host';
    S.name = cleanName(name) || storedName() || '방장';
    saveName(S.name);
    S.code = genCode(5); S.tok = genTok();
    S.room = { code: S.code, tok: S.tok, host: S.pid, max: max || 2, scenario: scenario || 1,
      difficulty: difficulty || 'normal', started: false, players: {}, order: [] };
    S.room.players[S.pid] = { pid: S.pid, name: S.name, fid: null, ready: false, online: true, host: true };
    S.room.order.push(S.pid);
    S.screen = 'issued'; S.started = false; S.inGame = false; S.seq = 0; S.base = null;
    openLink(S.code, S.tok);
    renderMultiSafe();
    return S.room;
  }
  function joinRoom(code, name) {
    boot();
    ensurePid();
    leaveInternal(true);
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) { ui.toast('방 코드를 확인하세요.'); return false; }
    S.role = 'guest';
    S.name = cleanName(name) || storedName() || '손님';
    saveName(S.name);
    S.code = code; S.room = null; S.tok = null; S.screen = 'joinwait'; S.joinCode = code;
    S.inGame = false; S.started = false; S.seq = 0; S.base = null;
    openLink(code);
    renderMultiSafe();
    clearInterval(S.joinTimer);
    S.joinTries = 0;
    var trySend = function () {
      if (S.role !== 'guest' || S.room || S.inGame) return;
      S.joinTries++;
      if (S.net === 'connected' || !S.link) sendRaw({ t: 'join', pid: S.pid, name: S.name, c: S.code });
      if (S.joinTries > 14) {
        clearInterval(S.joinTimer); S.joinTimer = 0;
        if (!S.room && !S.inGame) {
          ui.toast('방을 찾지 못했다 — 코드와 연결 상태를 확인하세요.');
          closeLink(); S.role = null; S.screen = 'home'; renderMultiSafe();
        }
      }
    };
    trySend();
    S.joinTimer = setInterval(trySend, 1400);
    return true;
  }
  function pickRuler(fid) {
    if (!S.room || S.room.started) return;
    if (S.role === 'host') applyPick(S.pid, fid);
    else sendObj({ t: 'pick', pid: S.pid, c: S.code, tok: S.tok, fid: fid });
  }
  function toggleReady() {
    if (!S.room || S.room.started) return;
    var me = S.room.players ? S.room.players[S.pid] : null;
    var on = !(me && me.ready);
    if (S.role === 'host') { me.ready = on; hostBroadcastRoom(); renderMultiSafe(); }
    else sendObj({ t: 'ready', pid: S.pid, c: S.code, tok: S.tok, on: on });
  }
  function startGame() {
    if (S.role !== 'host' || !S.room || S.room.started) return;
    var ids = S.room.order.slice();
    if (ids.length < 2) { ui.toast('2명 이상이 모여야 시작할 수 있다.'); return; }
    var ok = ids.every(function (pid) { var p = S.room.players[pid]; return p && p.fid && p.ready; });
    if (!ok) { ui.toast('전원이 군주를 고르고 준비 완료해야 한다.'); return; }
    var hostFid = S.room.players[S.pid].fid;
    var st = SG3Engine.newGame(S.room.scenario, hostFid, S.room.difficulty || 'normal');
    var players = {};
    ids.forEach(function (pid) {
      var p = S.room.players[pid];
      players[pid] = { pid: pid, name: p.name, fid: p.fid, ready: true, done: false, online: true, host: pid === S.pid };
    });
    st.mp = { on: true, code: S.room.code, tok: S.room.tok, host: S.pid, max: S.room.max, scenario: S.room.scenario,
      players: players, order: ids.slice(), seq: 0, started: true, lock: null, advancing: false };
    st.playerFaction = hostFid;
    S.room.started = true;
    /* 방 문서의 참가자 정보를 정본과 맞춘다(재접속 빈자리 찾기용) */
    ids.forEach(function (pid) { if (S.room.players[pid]) S.room.players[pid].online = true; });
    S.tok = S.room.tok; S.code = S.room.code;
    S.started = true; S.inGame = true; S.seq = 0;
    S.elimShown = false;
    S.lastSeen = {};
    ids.forEach(function (pid) { S.lastSeen[pid] = Date.now(); });
    updateBlocked(st);
    S.base = clone(st); if (S.base.mpLocal !== undefined) delete S.base.mpLocal;
    S.applyingRemote = true;
    ui.begin(st);
    S.applyingRemote = false;
    writeMpSave();
    hostBroadcastRoom();
    sendFullTo(null);
    updateBar();
  }
  function turnButton() {
    var st = ui.state();
    if (!S.inGame || !st || !st.mp || !st.mp.on) return;
    if (st.ended) return;
    if (st.mp.advancing) { ui.toast('달 넘김 처리 중…'); return; }
    if (st.mp.lock && st.mp.lock.by !== S.pid) { ui.toast((st.mp.lock.text || '다른 군주가 전투 중이다') + ' — 잠시 기다려 주세요.'); return; }
    if (S.role === 'guest' && S.inflight) { ui.toast('방장과 동기화 중… 잠깐만.'); return; }
    var me = st.mp.players ? st.mp.players[S.pid] : null;
    if (!me) return;
    if (S.role === 'guest' && me.done) {
      /* 전원 완료로 넘어가는 중이면 취소 불가 */
      sendObj({ t: 'done', pid: S.pid, c: S.code, tok: S.tok, on: false });
      ui.toast('턴 완료를 취소했다.');
      return;
    }
    var on = !me.done;
    if (S.role === 'host') {
      me.done = on;
      updateBlocked(st);
      ui.renderAll();
      hostBroadcastDiff(S.pid);
      writeMpSave();
      if (on) checkAllDoneAndAdvance();
    } else {
      sendObj({ t: 'done', pid: S.pid, c: S.code, tok: S.tok, on: on });
      ui.toast(on ? '턴 완료 — 다른 군주의 명령을 기다린다.' : '턴 완료를 취소했다.');
    }
  }
  function onBattleStart(from, to, officers, playerSide, attackerFid) {
    if (!S.inGame) return;
    var st = ui.state();
    if (!inGameState(st)) return;
    var fid = attackerFid || st.playerFaction;
    var fname = st.factions[fid] ? st.factions[fid].name : '';
    var officer = (officers && officers[0]) || '';
    var lock = { by: S.pid, kind: 'battle', fid: fid, officer: officer, from: from, to: to,
      text: '⚔️ ' + fname + '군' + (officer ? ' ' + officer : '') + ' — ' + from + ' → ' + to + ' 전투 진행 중...' };
    if (S.role === 'host') {
      st.mp.lock = lock;
      updateBlocked(st);
      hostBroadcastDiff(S.pid);
      writeMpSave();
      updateBar();
    } else {
      var p = diffPatch(S.base, st, SKIP_ACT);
      S.inflight = true; S.dirty = false;
      clearTimeout(S.inflightTimer);
      S.inflightTimer = setTimeout(function () { if (S.inflight) { S.inflight = false; requestFull(); } }, 9000);
      sendObj({ t: 'lock', pid: S.pid, c: S.code, tok: S.tok, seq: S.seq, lock: lock, patch: p });
    }
  }
  function onBattleEnd() {
    if (!S.inGame) return;
    var st = ui.state();
    if (!inGameState(st)) return;
    if (S.role === 'host') {
      if (st.mp.lock && st.mp.lock.by === S.pid) { st.mp.lock = null; updateBlocked(st); }
      hostBroadcastDiff(S.pid);
      writeMpSave();
      updateBar();
    } else {
      var p = diffPatch(S.base, st, SKIP_ACT);
      S.inflight = true; S.dirty = false;
      clearTimeout(S.inflightTimer);
      S.inflightTimer = setTimeout(function () { if (S.inflight) { S.inflight = false; requestFull(); } }, 9000);
      sendObj({ t: 'unlock', pid: S.pid, c: S.code, tok: S.tok, seq: S.seq, patch: p });
    }
  }
  function onSaveGame() {
    if (S.applyingRemote) return;
    var st = ui.state();
    if (!st || !st.mp || !st.mp.on) return;
    if (S.role === 'host') {
      updateBlocked(st);
      if (S.inGame) { hostBroadcastDiff(S.pid); writeMpSave(); }
    } else if (S.role === 'guest' && S.inGame) {
      updateBlocked(st);
      markDirty();
    }
  }

  /* ---------- 멀티플레이 슬롯(방장 이어하기) ---------- */
  function readMpSave() {
    var l = ls(); if (!l) return null;
    try {
      var raw = l.getItem(SAVE_KEY); if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.room || !o.state || !o.state.mp) return null;
      return o;
    } catch (e) { return null; }
  }
  function writeMpSave() {
    if (S.role !== 'host' || !S.inGame) return;
    var l = ls(); if (!l) return;
    try {
      var st = ui.state(); if (!st) return;
      var clean = clone(st);
      if (clean.mpLocal !== undefined) delete clean.mpLocal;
      if (S.room) S.room.players = S.room.players || {};
      l.setItem(SAVE_KEY, JSON.stringify({ v: 1, savedAt: new Date().toISOString(), room: S.room, state: clean }));
    } catch (e) { /* 무시 */ }
  }
  function clearMpSave() { try { if (ls()) ls().removeItem(SAVE_KEY); } catch (e) { /* 무시 */ } }
  function resumeHost() {
    boot();
    ensurePid();
    var sv = readMpSave();
    if (!sv) { ui.toast('이어할 멀티플레이 저장이 없다.'); return false; }
    leaveInternal(true);
    S.role = 'host';
    S.room = sv.room; S.code = S.room.code; S.tok = S.room.tok;
    S.room.players = S.room.players || {};
    S.room.order = S.room.order || Object.keys(S.room.players);
    S.room.started = true;
    S.name = storedName() || '방장';
    var st = sv.state;
    if (SG3Engine.migrate) { try { st = SG3Engine.migrate(st); } catch (e) { /* 무시 */ } }
    /* 방장 신원 정리 — 저장 때의 방장 자리를 지금 탭의 pid 로 */
    var oldHost = st.mp.host;
    if (oldHost && oldHost !== S.pid) {
      if (st.mp.players[oldHost]) { st.mp.players[S.pid] = st.mp.players[oldHost]; delete st.mp.players[oldHost]; }
      for (var i = 0; i < st.mp.order.length; i++) if (st.mp.order[i] === oldHost) st.mp.order[i] = S.pid;
      if (S.room.players[oldHost]) { S.room.players[S.pid] = S.room.players[oldHost]; delete S.room.players[oldHost]; }
      for (var j = 0; j < S.room.order.length; j++) if (S.room.order[j] === oldHost) S.room.order[j] = S.pid;
    }
    st.mp.host = S.pid;
    st.mp.advancing = false; st.mp.lock = null;
    (st.mp.order || []).forEach(function (pid) { var p = st.mp.players[pid]; if (p) { p.done = false; p.online = pid === S.pid; p.host = pid === S.pid; } });
    if (S.room.players[S.pid]) S.room.players[S.pid].host = true;
    st.playerFaction = st.mp.players[S.pid] && st.mp.players[S.pid].fid ? st.mp.players[S.pid].fid : st.playerFaction;
    S.started = true; S.inGame = true; S.seq = st.mp.seq || 0;
    S.elimShown = false;
    S.lastSeen = {}; (st.mp.order || []).forEach(function (pid) { S.lastSeen[pid] = Date.now(); });
    updateBlocked(st);
    S.base = clone(st); if (S.base.mpLocal !== undefined) delete S.base.mpLocal;
    S.needBroadcastFull = true;
    openLink(S.code, S.room.tok);
    S.applyingRemote = true;
    ui.begin(st);
    S.applyingRemote = false;
    writeMpSave();
    updateBar();
    ui.toast('방 ' + S.code + '을(를) 다시 열었다 — 같이 하던 사람이 코드로 입장하면 이어진다.');
    return true;
  }

  /* ---------- 나가기 ---------- */
  function leaveInternal(silent) {
    clearInterval(S.joinTimer); S.joinTimer = 0;
    clearTimeout(S.inflightTimer); S.inflightTimer = 0;
    if (!silent && S.link) {
      try {
        if (S.role === 'guest' && (S.room || S.inGame)) sendObj({ t: 'leave', pid: S.pid, c: S.code, tok: S.tok });
      } catch (e) { /* 무시 */ }
    }
    closeLink();
    S.role = null; S.room = null; S.inGame = false; S.started = false;
    S.seq = 0; S.base = null; S.inflight = false; S.dirty = false; S.tok = null; S.code = null;
  }
  function leave() {
    leaveInternal(false);
    S.screen = 'home';
    renderMultiSafe();
  }

  /* ---------- URL ?room= 자동 참가 ---------- */
  function handleUrl() {
    if (typeof location === 'undefined') return false;
    var search = String(location.search || '');
    var m = /[?&]room=([A-Za-z0-9]{4,8})/.exec(search);
    if (!m) return false;
    var code = m[1].toUpperCase();
    boot();
    joinRoom(code, storedName() || '손님');
    return true;
  }

  /* ============================================================
     L. 초기화 · 타이머
     ============================================================ */
  function onPing(m) {
    S.lastSeen[m.pid] = Date.now();
    if (!S.inGame) return;
    var st = ui.state();
    if (!inGameState(st)) return;
    var p = st.mp.players ? st.mp.players[m.pid] : null;
    if (p && p.online === false) {
      p.online = true;
      updateBlocked(st); ui.renderAll(); hostBroadcastDiff(S.pid); writeMpSave();
    }
  }
  function boot() {
    if (S.booted) return;
    S.booted = true;
    ensurePid();
    storedName();
    try {
      var mm = /[?&]net=([a-z0-9]+)/.exec(String((typeof location !== 'undefined' && location.search) || ''));
      if (mm) S.forceNet = mm[1];
    } catch (e) { /* 무시 */ }
    startTimers();
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('click', function (ev) {
        var t = ev && ev.target;
        while (t && t !== document) {
          if (t.getAttribute && t.getAttribute('data-mpretry') !== null) { retryLink(); return; }
          t = t.parentNode;
        }
      });
    }
  }
  function startTimers() {
    if (S.pingTimer) return;
    S.pingTimer = setInterval(function () {
      if (S.role && S.net === 'connected' && S.code) {
        sendObj({ t: 'ping', pid: S.pid, c: S.code, tok: S.tok });
      }
    }, HEARTBEAT_MS);
    S.watchTimer = setInterval(function () {
      if (S.role !== 'host' || !S.inGame) return;
      var st = ui.state();
      if (!inGameState(st)) return;
      var now = Date.now(), changed = false;
      (st.mp.order || []).forEach(function (pid) {
        if (pid === S.pid) return;
        var p = st.mp.players[pid];
        if (!p || p.online === false) return;
        var t = S.lastSeen[pid] || 0;
        if (t && now - t > OFFLINE_MS) {
          p.online = false; changed = true;
          if (st.mp.lock && st.mp.lock.by === pid) st.mp.lock = null;
        }
      });
      if (changed) {
        updateBlocked(st);
        ui.renderAll();
        hostBroadcastDiff(S.pid);
        writeMpSave();
        checkAllDoneAndAdvance();
      }
    }, 5000);
  }
  function renderStart(el, uiApi) {
    ui = uiApi;
    boot();
    renderMulti();
  }

  /* ---------- 테스트·디버깅용 노출 ---------- */
  var API = {
    /* 내부 */
    diffPatch: diffPatch, applyPatch: applyPatch, clone: clone, packState: packState, unpackState: unpackState,
    /* 83차 M8 — 패치 검증 (테스트·디버깅용) */
    guestPatchError: guestPatchError, cleanLock: cleanLock, badKey: badKey,
    renderStart: renderStart, handleUrl: handleUrl,
    createRoom: createRoom, joinRoom: joinRoom, pickRuler: pickRuler, toggleReady: toggleReady,
    startGame: startGame, turnButton: turnButton, leave: leave, resumeHost: resumeHost,
    readMpSave: readMpSave, clearMpSave: clearMpSave, shareUrl: shareUrl,
    onSaveGame: onSaveGame, onBattleStart: onBattleStart, onBattleEnd: onBattleEnd, updateBar: updateBar,
    boot: boot, updateBlocked: updateBlocked, hostAdvanceMonth: hostAdvanceMonth,
    /* 상태 읽기 */
    state: function () {
      var st = ui ? ui.state() : null;
      return {
        pid: S.pid, role: S.role, code: S.code, tok: S.tok, net: S.net, screen: S.screen,
        inGame: S.inGame, started: S.started, seq: S.seq, inflight: S.inflight, dirty: S.dirty,
        room: S.room ? clone(S.room) : null,
        mp: st && st.mp ? clone(st.mp) : null,
        myFid: st ? st.playerFaction : null,
        baseSeq: S.base && S.base.mp ? S.base.mp.seq : null,
        broker: S.link && S.link.broker ? S.link.broker.id : null
      };
    },
    room: function () { return S.room ? clone(S.room) : null; },
    forceNet: function (id) { S.forceNet = id || null; return S.forceNet; },
    brokers: function () { return BROKERS.map(function (b) { return b.id; }); },
    _internals: S
  };
  return API;
})();
