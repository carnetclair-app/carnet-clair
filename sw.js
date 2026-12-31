// Service worker de Carnet Clair : l'application s'ouvre aussi sans connexion.
// - Pages et fichiers de l'application : réseau d'abord (toujours la dernière version), copie gardée pour le hors connexion.
// - Bibliothèques et polices (adresses fixes, versionnées) : copie gardée d'abord.
// - Base de données Supabase : jamais mise en cache (les données passent par l'application).
var CACHE = 'carnet-clair-v2';
var SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () {}).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request; if (req.method !== 'GET') return;
  var u = new URL(req.url);
  if (/supabase\.co$/.test(u.hostname)) return;
  if (u.origin === location.origin) {
    // L'accueil a sa propre copie ; une autre page (cgu.html) garde la sienne et ne remplace plus l'accueil.
    var cle = req.mode !== 'navigate' ? req : /\/(index\.html)?$/.test(u.pathname) ? './' : u.origin + u.pathname;
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(cle, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(cle, { ignoreSearch: true }).then(function (r) {
        return r || caches.match('./index.html');
      }).then(function (r) {
        return r || new Response('Pas de connexion internet. Reconnectez-vous puis rechargez la page.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      });
    }));
    return;
  }
  if (u.protocol === 'https:' && /(^|\.)(jsdelivr\.net|googleapis\.com|gstatic\.com)$/.test(u.hostname)) {
    e.respondWith(caches.match(req).then(function (r) {
      return r || fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); } return res; });
    }));
  }
});
