/* sw.js — guarda os arquivos do app para ele abrir sem internet.
   SUBA A VERSÃO A CADA PUBLICAÇÃO: é isso que faz os aparelhos pegarem os arquivos novos. */
var VERSAO = 'cifras-v3';
var FONTES = 'cifras-fontes';
var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname);
var ARQUIVOS = [
  './',
  'index.html',
  'app.js',
  'lit.js',
  'manifest.webmanifest',
  'icones/icone-192.png',
  'icones/icone-512.png',
  'vendor/mammoth.browser.min.js',
  'vendor/pdf.min.js',
  'vendor/pdf.worker.min.js'
];

self.addEventListener('install', function (ev) {
  ev.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.map(function (n) {
      return n !== VERSAO && n !== FONTES ? caches.delete(n) : null;
    }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (ev) {
  var req = ev.request, url = new URL(req.url);
  if (req.method !== 'GET') return;

  // No computador de desenvolvimento (localhost): primeiro a rede, para ver as mudanças na hora;
  // sem servidor, cai para o que está guardado.
  if (url.origin === self.location.origin && LOCAL) {
    ev.respondWith(caches.open(VERSAO).then(function (c) {
      return fetch(req, { cache: 'no-store' }).catch(function () {
        return c.match(req, { ignoreSearch: true }).then(function (guardado) {
          return guardado || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
        });
      });
    }));
    return;
  }

  // Arquivos do app publicado: primeiro o que está guardado.
  if (url.origin === self.location.origin) {
    ev.respondWith(caches.open(VERSAO).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (guardado) {
        if (guardado) return guardado;
        return fetch(req).catch(function () {
          if (req.mode === 'navigate') return c.match('index.html');
          throw new Error('sem internet');
        });
      });
    }));
    return;
  }

  // Fontes do Google: guarda na primeira vez que carregar.
  if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    ev.respondWith(caches.open(FONTES).then(function (c) {
      return c.match(req).then(function (guardado) {
        return guardado || fetch(req).then(function (resp) {
          if (resp && (resp.ok || resp.type === 'opaque')) c.put(req, resp.clone());
          return resp;
        });
      });
    }));
  }
  // O resto (leituras do dia) vai direto à internet; o app guarda cada dia por conta própria.
});
