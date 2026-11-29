/* Service worker: funzionamento offline. Aggiorna VERSION a ogni modifica dei file. */
const VERSION = 'archivio-esiti-v17';
const FILES = [
  './', './index.html', './style.css', './core.js', './app.js', './manifest.webmanifest',
  './vendor/xlsx.full.min.js', './icons/icon-192.png', './icons/icon-512.png',
  // moduli test
  './tests/dbas16.js', './tests/psqi.js', './tests/isi.js', './tests/anamnesi.js', './tests/ess.js', './tests/shi.js', './tests/meqr.js', './tests/msq.js', './tests/psas.js', './tests/qsd.js', './tests/fss.js', './tests/rusated.js', './tests/diario.js',
  './pannelli/ess-fss.js', './riepilogo.js', './ridotta.js',
];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
