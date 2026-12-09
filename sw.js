// 우리반 알리미 서비스워커
// - 화면 파일: 항상 서버에서 최신본을 받음(브라우저 저장본 무시), 오프라인일 때만 저장본 사용
// - 나이스·날씨·관리자 데이터(supabase)는 저장하지 않음
const CACHE = 'alimi-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;   // 외부(API·글꼴)는 브라우저 기본 동작
  e.respondWith(
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })   // GitHub Pages의 10분 캐시를 건너뛰고 확인
      .then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
