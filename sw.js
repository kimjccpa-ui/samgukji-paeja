/* 삼국지 : 패자의 길 — 경량 서비스 워커 (79차 · PWA 앱 설치 지원)
   · index.html · *.js · manifest.webmanifest : Network-First — GitHub Pages 에 새 버전을 올리면
     다음 방문에 곧바로 최신 파일을 받는다(네트워크 실패 시 캐시로 오프라인 동작).
   · 이미지(png/webp/jpg/svg/ico) · 폰트(woff/woff2) · 음원(mp3) : 캐시 우선 — 한 번 받은 자원은 캐시에서.
   · 그 밖의 요청 : 네트워크 우선, 실패 시 캐시. */
var CACHE_NAME = 'samgukji-paeja-v103';
var CORE = [
  './', './index.html', './manifest.webmanifest',
  './data.js', './territory.js', './engine.js', './battle.js', './bgm.js', './portrait.js', './mp.js', './ui.js',
  './icon-192.png', './icon-512.png',
  /* 83차 M7 — 첫 진입·오프라인에 꼭 필요한 에셋: 시작 화면 그림 · 지도 그림 · 대표 BGM 1곡 · 도트 숫자 폰트 */
  './start_bg.webp', './start_bg_tall.webp', './map_terrain.webp', './bgm_small.mp3',
  './sprites_custom.webp',
  './Galmuri11-Digits.woff2', './Galmuri11-Digits.woff'
];

function isFreshRequest(req, url) {
  if (req.mode === 'navigate') return true;
  var p = url.pathname;
  if (p === '/' || p.charAt(p.length - 1) === '/') return true;
  return /\.(html|js|webmanifest)$/.test(p);
}
function isStaticAsset(url) {
  return /\.(png|webp|jpe?g|gif|svg|ico|woff2?|ttf|otf|mp3|ogg|wav)$/.test(url.pathname);
}

self.addEventListener('install', function (ev) {
  ev.waitUntil(
    caches.open(CACHE_NAME).then(function (c) {
      return c.addAll(CORE).catch(function () { /* 일부 파일이 없어도 설치는 계속한다 */ });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;   /* 외부 브로커·CDN 등은 건드리지 않는다 */

  /* ① 코드·문서 — Network-First (실패 시 캐시) */
  if (isFreshRequest(req, url)) {
    ev.respondWith(
      fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('', { status: 504, statusText: 'offline' });
        });
      })
    );
    return;
  }

  /* ② 이미지·폰트·음원 — 캐시 우선 */
  if (isStaticAsset(url)) {
    ev.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.status === 200) {
            var copy = res.clone();
            caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
          }
          return res;
        });
      })
    );
    return;
  }

  /* ③ 그 밖 — 네트워크 우선, 실패 시 캐시 */
  ev.respondWith(
    fetch(req).catch(function () { return caches.match(req); })
  );
});
